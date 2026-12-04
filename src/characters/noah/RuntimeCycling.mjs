import { AnimationMixer, Quaternion, Vector3 } from 'three';

const TAU = 2 * Math.PI;
const MAX = 23 * Math.PI / 180;
const FRONT = 0.15;
const REAR = 0.125;
const TRACK_HALF = 0.238;
const WHEELBASE = 0.634;
const spinAxis = new Vector3(1, 0, 0);
const steerAxis = new Vector3(0, 1, 0);
const wrap = x => ((x % TAU) + TAU) % TAU;

export const cyclingGeometry = Object.freeze({ maxSteer: MAX, frontRadius: FRONT, rearRadius: REAR,
  halfTrack: TRACK_HALF, wheelbase: WHEELBASE });

export function createCyclingRig(gltf, centerClip = 'Pedal_Loop') {
  const root = gltf.scene.getObjectByName('Noah_Cycling_Root');
  if (!root) throw new Error('Noah_Cycling_Root is missing');
  const mixer = new AnimationMixer(root);
  const joint = name => {
    const node = root.getObjectByName(name);
    if (!node) throw new Error(`Missing node ${name}`);
    return [node, node.quaternion.clone()];
  };
  const front = joint('Front_Wheel');
  const rearLeft = joint('Rear_Wheel_L');
  const rearRight = joint('Rear_Wheel_R');
  const steering = joint('Steering_Pivot');
  const crank = joint('Pedal_Crank');
  const pedalLeft = joint('Pedal_L');
  const pedalRight = joint('Pedal_R');
  const action = name => {
    const clip = gltf.animations.find(item => item.name === name);
    if (!clip) throw new Error(`Missing animation ${name}`);
    const result = mixer.clipAction(clip).play();
    result.paused = true;
    return result;
  };
  const center = action(centerClip);
  const left = action('Pedal_Loop_Left_Max');
  const right = action('Pedal_Loop_Right_Max');
  const sit = action('Sit_Idle');
  const bone = name => {
    const object = root.getObjectByName('mixamorig'+name);
    if (!object) throw new Error('Missing bone '+name);
    return object;
  };
  const handle = root.getObjectByName('Handlebar');
  if (!handle) throw new Error('Missing node Handlebar');
  const wristOffsets = [new Vector3(.155,.2835,-.1785), new Vector3(-.145,.279,-.181)];
  const wristRotations = new Map();
  const contacts = ['Left','Right'].flatMap((side, i) => {
    const sign = i === 0 ? 1 : -1;
    return [
      [bone(side+'Arm'), bone(side+'ForeArm'), bone(side+'Hand'),
        handle, wristOffsets[i]],
      [bone(side+'UpLeg'), bone(side+'Leg'), bone(side+'Foot'),
        (i === 0 ? pedalLeft : pedalRight)[0], new Vector3(-sign*.004,.090,-.049)]
    ];
  });
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const goal = new Vector3();
  const axis = new Vector3();
  const bend = new Vector3();
  const elbow = new Vector3();
  const from = new Vector3();
  const to = new Vector3();
  const origin = new Vector3();
  const current = new Quaternion();
  const delta = new Quaternion();
  const parentWorld = new Quaternion();
  const endWorld = new Quaternion();

  function setWorldRotation(object, rotation) {
    object.parent.getWorldQuaternion(parentWorld);
    object.quaternion.copy(parentWorld.normalize().invert()).multiply(rotation).normalize();
    object.updateWorldMatrix(false, true);
  }

  function aim(object, fromDirection, toDirection) {
    delta.setFromUnitVectors(fromDirection.normalize(), toDirection.normalize());
    object.getWorldQuaternion(current);
    setWorldRotation(object, current.premultiply(delta));
  }

  function solveContact([upper, lower, end, target, offset]) {
    upper.getWorldPosition(a);
    lower.getWorldPosition(b);
    end.getWorldPosition(c);
    target.localToWorld(goal.copy(offset));
    const fixedGrip = wristRotations.get(end);
    if (fixedGrip) {
      target.getWorldQuaternion(endWorld).normalize().multiply(fixedGrip).normalize();
    } else {
      end.getWorldQuaternion(endWorld);
    }
    if (c.distanceToSquared(goal) < 1e-8) {
      if (fixedGrip) setWorldRotation(end, endWorld);
      return;
    }
    const firstLength = a.distanceTo(b);
    const secondLength = b.distanceTo(c);
    axis.subVectors(goal, a);
    const distance = Math.min(axis.length(), firstLength + secondLength - 1e-6);
    axis.normalize();
    const extension = (firstLength ** 2 - secondLength ** 2 + distance ** 2) / (2 * distance);
    bend.subVectors(b, a).addScaledVector(axis, -bend.dot(axis)).normalize();
    elbow.copy(a).addScaledVector(axis, extension)
      .addScaledVector(bend, Math.sqrt(Math.max(0, firstLength ** 2 - extension ** 2)));
    aim(upper, from.subVectors(b, a), to.subVectors(elbow, a));
    lower.getWorldPosition(origin);
    end.getWorldPosition(c);
    aim(lower, from.subVectors(c, origin), to.subVectors(goal, origin));
    setWorldRotation(end, endWorld);
  }

  let phase = 0;
  let leftAngle = 0;
  let rightAngle = 0;

  const rotate = ([object, neutral], axis, angle) => {
    object.quaternion.copy(neutral);
    object.rotateOnAxis(axis, angle);
  };

  function pose(steer = 0, idleTime) {
    const turn = Math.max(-MAX, Math.min(MAX, steer));
    const weight = turn / MAX;
    const useIdle = idleTime !== undefined;
    for (const sample of [center, left, right]) {
      sample.time = phase / TAU * sample.getClip().duration;
    }
    sit.time = ((idleTime ?? 0) % sit.getClip().duration + sit.getClip().duration) % sit.getClip().duration;
    sit.setEffectiveWeight(Number(useIdle));
    center.setEffectiveWeight(useIdle ? 0 : 1 - Math.abs(weight));
    left.setEffectiveWeight(useIdle ? 0 : Math.max(0, weight));
    right.setEffectiveWeight(useIdle ? 0 : Math.max(0, -weight));
    mixer.update(0);
    rotate(steering, steerAxis, turn);
    rotate(front, spinAxis, phase);
    rotate(crank, spinAxis, phase);
    rotate(pedalLeft, spinAxis, -phase);
    rotate(pedalRight, spinAxis, -phase);
    rotate(rearLeft, spinAxis, leftAngle);
    rotate(rearRight, spinAxis, rightAngle);
    root.updateMatrixWorld(true);
    for (const contact of contacts) solveContact(contact);
  }

  pose(0, 0);
  for (const [, , end, target] of contacts) {
    if (target === handle) {
      const relative = target.getWorldQuaternion(new Quaternion()).normalize().invert()
        .multiply(end.getWorldQuaternion(new Quaternion()).normalize()).normalize();
      wristRotations.set(end, relative);
    }
  }

  return {
    root,
    get phase() { return phase; },
    poseSitIdle(time = 0) {
      phase = 0;
      pose(0, time);
    },
    samplePhase(radians, steer = 0) {
      phase = wrap(radians);
      pose(steer);
    },
    update(seconds, frontSpeed, steer = 0, sample = true) {
      const turn = Math.max(-MAX, Math.min(MAX, steer));
      const travel = frontSpeed * seconds;
      const yaw = travel * Math.sin(turn) / WHEELBASE;
      const rearTravel = travel * Math.cos(turn);
      phase = wrap(phase + travel / FRONT);
      leftAngle = wrap(leftAngle + (rearTravel - yaw * TRACK_HALF) / REAR);
      rightAngle = wrap(rightAngle + (rearTravel + yaw * TRACK_HALF) / REAR);
      if (sample) pose(turn);
      return { rearTravel, yaw };
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
    }
  };
}
