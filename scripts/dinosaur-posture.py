"""Author dinosaur bind-display and action corrections in Blender without repacking textures.

blender --background --factory-startup --python scripts/dinosaur-posture.py -- INPUT_DIR OUTPUT_DIR
INPUT_DIR contains the original game-ready GLBs, including their optimized textures.
"""
import json
import math
from pathlib import Path
import struct
import sys

import bpy
from mathutils import Quaternion

# Premultiply each targeted parent-space rotation. The imported joint axes of
# these two neutral rigs are glTF identity, with +Y up and no armature rotation.
CORRECTIONS = {
    "brachiosaurus": {"neck2": -9, "head": -43},
    "stegosaurus": {"neck1": -6, "head": -26},
}


def xyzw(q):
    return [q.x, q.y, q.z, q.w]


def corrected(offset, values):
    x, y, z, w = values
    return xyzw((offset @ Quaternion((w, x, y, z))).normalized())


def replace_rotations(gltf, binary, offsets, animation):
    tracks = animation["samplers"]
    for channel in animation["channels"]:
        target = channel["target"]
        offset = offsets.get(target["node"])
        if offset is None or target["path"] != "rotation":
            continue
        sampler = tracks[channel["sampler"]]
        source = gltf["accessors"][sampler["output"]]
        view = gltf["bufferViews"][source["bufferView"]]
        if source["type"] != "VEC4" or source["componentType"] != 5126 or "sparse" in source:
            raise ValueError(f"Unsupported rotation sampler in {animation['name']}")
        if sampler.get("interpolation") == "CUBICSPLINE":
            raise ValueError("Cubic quaternion tangents require separate correction")
        start = view.get("byteOffset", 0) + source.get("byteOffset", 0)
        stride = view.get("byteStride", 16)
        values = bytearray()
        for key in range(source["count"]):
            pose = struct.unpack_from("<4f", binary, start + key * stride)
            values.extend(struct.pack("<4f", *corrected(offset, pose)))
        index = len(gltf["bufferViews"])
        gltf["bufferViews"].append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(values)})
        binary.extend(values)
        accessor = len(gltf["accessors"])
        gltf["accessors"].append({"bufferView": index, "componentType": 5126, "count": source["count"], "type": "VEC4"})
        channel["sampler"] = len(tracks)
        tracks.append({**sampler, "output": accessor})


def author(source, output, corrections):
    raw = source.read_bytes()
    size, kind = struct.unpack_from("<I4s", raw, 12)
    assert kind == b"JSON"
    gltf = json.loads(raw[20:20+size])
    size_bin, kind = struct.unpack_from("<I4s", raw, 20+size)
    assert kind == b"BIN\x00"
    binary = bytearray(raw[28+size:28+size+size_bin])
    offsets = {i: Quaternion((0, 1, 0), math.radians(corrections[node["name"]]))
               for i, node in enumerate(gltf["nodes"]) if node.get("name") in corrections}
    assert len(offsets) == len(corrections)
    for i, offset in offsets.items():
        node = gltf["nodes"][i]
        node["rotation"] = corrected(offset, node.get("rotation", (0, 0, 0, 1)))
    for animation in gltf["animations"]:
        replace_rotations(gltf, binary, offsets, animation)
    # Keep source inverse binds and weights. Default scene rotations now express
    # the authored straightened pose relative to that same deformation reference.
    gltf["buffers"][0]["byteLength"] = len(binary)
    header = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode()
    header += b" " * (-len(header) % 4)
    output.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(header) + len(binary))
                       + struct.pack("<I4s", len(header), b"JSON") + header
                       + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(output))
    rigs = [obj for obj in bpy.context.scene.objects if obj.type == "ARMATURE"]
    assert len(rigs) == 1 and all(rigs[0].pose.bones.get(name) for name in corrections)
    assert sorted(action.name for action in bpy.data.actions) == ["Running", "Walking"]
    print(f"{output.name}: independently imported into Blender, {len(rigs[0].pose.bones)} joints")


if __name__ == "__main__":
    source, output = map(Path, sys.argv[sys.argv.index("--") + 1:])
    output.mkdir(parents=True, exist_ok=True)
    for name, corrections in CORRECTIONS.items():
        author(source / (name + ".glb"), (output / (name + "_corrected.glb")).resolve(), corrections)
