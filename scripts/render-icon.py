"""Render NYET's authored Blender character for the installed app icon.

Run Blender in background mode with the packed Nyet source scene, then pass an output directory
after --. The source scene is read only. The editable studio and both masters go to that directory.
"""
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
rig = bpy.data.objects["SmartRigArmature"]
monkey = bpy.data.objects["output_unwrapped"]
for obj in list(scene.objects):
    if obj not in {rig, monkey}:
        bpy.data.objects.remove(obj, do_unlink=True)
rig.animation_data_clear()
for bone in rig.pose.bones:
    bone.matrix_basis = Matrix.Identity(4)
scene.frame_set(1)

def point_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()

def area(name, position, colour, power, radius):
    data = bpy.data.lights.new(name, type="AREA")
    data.energy, data.color, data.shape, data.size = power, colour, "DISK", radius
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = position
    point_at(obj, (0, 0, .74))

camera_data = bpy.data.cameras.new("Icon portrait")
camera = bpy.data.objects.new("Icon portrait", camera_data)
scene.collection.objects.link(camera)
scene.camera = camera
camera_data.type = "ORTHO"
camera.location = (.077, -2.15, .865)
point_at(camera, (0, 0, .74))

# An opaque green gradient sits behind the character independent of studio lighting.
bpy.ops.mesh.primitive_plane_add(size=1.5, location=camera.location + camera.rotation_euler.to_matrix() @ Vector((0, 0, -3.1)))
backdrop = bpy.context.object
backdrop.name = "Opaque botanical gradient"
backdrop.rotation_euler = camera.rotation_euler
mat = bpy.data.materials.new("Leaf green gradient")
mat.use_nodes = True
nodes, links = mat.node_tree.nodes, mat.node_tree.links
nodes.clear()
uv = nodes.new("ShaderNodeTexCoord")
falloff = nodes.new("ShaderNodeVectorMath")
falloff.operation = "DISTANCE"
falloff.inputs[1].default_value = (.49, .57, 0)
links.new(uv.outputs["UV"], falloff.inputs[0])
ramp = nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = .015
ramp.color_ramp.elements[0].color = (.55, .78, .28, 1)
ramp.color_ramp.elements[1].position = .42
ramp.color_ramp.elements[1].color = (.055, .225, .084, 1)
links.new(falloff.outputs["Value"], ramp.inputs[0])
emit = nodes.new("ShaderNodeEmission")
links.new(ramp.outputs["Color"], emit.inputs[0])
output = nodes.new("ShaderNodeOutputMaterial")
links.new(emit.outputs[0], output.inputs["Surface"])
backdrop.data.materials.append(mat)

world = bpy.data.worlds.new("Studio ambient")
world.use_nodes = True
background = next(node for node in world.node_tree.nodes if node.type == "BACKGROUND")
background.inputs["Color"].default_value = (.69, .78, .65, 1)
background.inputs["Strength"].default_value = .28
scene.world = world
area("Warm softbox", (-.76, -1.04, 1.64), (1, .91, .79), 62, .83)
area("Cool fill", (.78, -.71, 1.08), (.82, .94, 1), 38, .96)
area("Golden edge", (-.45, .33, 1.50), (1, .88, .66), 52, .77)
area("Eye catchlight", (.02, -1.02, .82), (1, .97, .87), 12, .42)

scene.render.engine = "CYCLES"
scene.cycles.samples = 24
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 1024
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.image_settings.compression = 44
scene.view_settings.view_transform = "AgX"

for name, scale in (("icon-master", .56), ("maskable-master", .74)):
    camera_data.ortho_scale = scale
    scene.render.filepath = str(out / f"{name}.png")
    bpy.ops.render.render(write_still=True)

camera_data.ortho_scale = .56
scene.render.filepath = "//icon-master.png"
bpy.ops.wm.save_as_mainfile(filepath=str(out / "NYET_PWA_Icon.blend"))
