import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { batch } from './batch';
import { AIM_YAW, type BodyPose, FACING_LAMP } from './bodyTimeline';
import { createChair } from './chair';
import type { BoardHand } from './chessBoard';
import { type Foot, type Side, findBody } from './footsteps';
import { type Vec3, bar, cylinder, deform, joint, loft, mesh, roundedBox, splitLoft } from './geometry';
import { CHAIR, LAMP, REMOTE, TRIXIE } from './layout';
import { createLegs, getHipReach } from './legs';
import type { Materials } from './materials';
import { clamp, createRandom, damp, lerp, shortestTurn, smoothstep } from './math';
import { createOutline } from './outline';
import type { RemotePose } from './remoteTimeline';
import { createFuzzTexture } from './textures';

/*
 * Everything here is relative to the floor beneath the chair, facing the desk (-z).
 */
const SEATED_HIP = 0.5;
const STANDING_HIP = 0.982;
const SHOULDER: Vec3 = [0.166, 0.468, -0.005];
const UPPER_ARM = 0.27;
const FOREARM = 0.25;
const HEAD_SCALE = 1.14;

const REMOTE_ON_DESK = new THREE.Vector3(REMOTE.x - CHAIR.x, REMOTE.y, REMOTE.z - CHAIR.z);
/** How the remote lies on the desk, and so how his hand has to be turned to pick it up. */
const REMOTE_TURN = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.18);
/** Where the remote is in his hand: under the palm and to the thumb's side, with the red button beneath his thumb. */
const REMOTE_IN_HAND = new THREE.Vector3(-0.045, -0.025, -0.048);
const REACH_WRIST = REMOTE_ON_DESK.clone().sub(REMOTE_IN_HAND.clone().applyQuaternion(REMOTE_TURN));
/** Trixie's back, relative to the chair. Off to one side so that his arm passes beside her head. */
const TRIXIE_BACK = new THREE.Vector3(TRIXIE.x - 0.05 - CHAIR.x, TRIXIE.y + 0.2, TRIXIE.z - CHAIR.z);
/** The way to the lamp from his shoulder, once he has turned to face it. */
const TO_LAMP = new THREE.Vector3(LAMP.x - CHAIR.x, LAMP.y - SEATED_HIP - SHOULDER[1], LAMP.z - CHAIR.z)
  .applyAxisAngle(new THREE.Vector3(0, 1, 0), -AIM_YAW)
  .normalize();
/** How far his upper arm hangs below that, which bends his elbow. */
const ELBOW_BEND = 0.75;

export function createPerson(materials: Materials) {
  const group = new THREE.Group();
  group.position.set(CHAIR.x, 0, CHAIR.z);

  const cloth = {
    hoodie: new THREE.MeshStandardMaterial({
      color: '#a0947a',
      roughness: 0.95,
      bumpMap: createFuzzTexture([4, 4], 11),
      bumpScale: 0.6,
    }),
    ribbing: new THREE.MeshStandardMaterial({ color: '#8c8169', roughness: 1 }),
    jeans: new THREE.MeshStandardMaterial({ color: '#1f2536', roughness: 0.9 }),
    socks: new THREE.MeshStandardMaterial({ color: '#4a4b4d', roughness: 1 }),
    skin: new THREE.MeshStandardMaterial({ color: '#e6b496', roughness: 0.65 }),
  };

  const chair = createChair(materials);
  const legs = createLegs(cloth);
  /** Everything that gets up and walks. The chair and the remote stay behind. */
  const body = new THREE.Group();
  group.add(chair.group, body);
  body.add(legs.group);

  const { group: torso, moving: hoodie, setHem } = createTorso(cloth, materials);
  const head = createHead(cloth.skin, materials);
  head.group.position.set(0, 0.725, -0.035);
  torso.add(head.group);
  body.add(torso);

  const left = createArm(cloth, -1);
  const right = createArm(cloth, 1);
  body.add(left.group, right.group);
  batch(body, [torso, ...hoodie, ...head.moving, ...left.moving, ...right.moving, ...legs.moving]);

  const remote = createRemote(materials);
  group.add(remote.group);

  const random = createRandom(4);
  const wrist = new THREE.Vector3();
  const handRotation = new THREE.Quaternion();
  /** Palm down, just as he picked it up. */
  const aimRotation = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().lookAt(new THREE.Vector3(), TO_LAMP, new THREE.Vector3(0, 1, 0))
  );
  const aimWrist = new THREE.Vector3();
  const shoulder = new THREE.Vector3();
  let typing = 1;
  let glance = 0;
  let nextGlance = 6;
  let nextBlink = 2;

  /** Everything about walking that follows on from where his feet are, a moment behind them so that it flows. */
  const gait = { height: SEATED_HIP, spread: 0, armSpread: 0, sway: 0, turning: 0, speed: 0 };
  let previous = { x: 0, z: 0, yaw: 0 };
  const hips = new THREE.Object3D();
  const euler = new THREE.Euler();
  const restingWrist = new THREE.Vector3();
  const restingHand = new THREE.Quaternion();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const lapWrist = new THREE.Vector3();
  const aboveHead = new THREE.Vector3();
  const strokingWrist = new THREE.Vector3();
  const pieceWrist = new THREE.Vector3();
  /** 0 = hand in his lap, 1 = hand on his chin while he works out a move. */
  let pondering = 0;
  const turnedHand = new THREE.Quaternion();
  const chinWrist = new THREE.Vector3();

  /** Turns a footprint in the room into one relative to his body. */
  function toBody(foot: Foot): Foot {
    const { x, z } = body.position;
    const yaw = body.rotation.y;
    return {
      ...foot,
      x: (foot.x - x) * Math.cos(yaw) - (foot.z - z) * Math.sin(yaw),
      z: (foot.x - x) * Math.sin(yaw) + (foot.z - z) * Math.cos(yaw),
      yaw: shortestTurn(yaw, foot.yaw),
    };
  }

  function updateGait(feet: { left: Foot; right: Foot }, { x, z, yaw, stand }: BodyPose, delta: number) {
    const standingHeight = Math.min(STANDING_HIP, getHipReach(feet));
    const { left: leftFoot, right: rightFoot } = feet;
    // How far the left foot is ahead of the right one. His hips turn with it and his shoulders and arms against it.
    const spread = clamp((rightFoot.z - leftFoot.z) / 0.5, -1.2, 1.2) * smoothstep(0.7, 1, stand);
    // His weight moves over whichever foot is on the floor.
    const sway = Math.sin(leftFoot.swing * Math.PI) - Math.sin(rightFoot.swing * Math.PI);
    const turned = shortestTurn(previous.yaw, yaw);
    const moved = Math.hypot(x - previous.x, z - previous.z);
    previous = { x, z, yaw };

    // Rises gently, but always drops in time to keep both feet on the floor.
    gait.height = Math.min(standingHeight, damp(gait.height, standingHeight, 18, delta));
    gait.spread = damp(gait.spread, spread, 20, delta);
    gait.armSpread = damp(gait.armSpread, spread, 8, delta);
    gait.sway = damp(gait.sway, sway * stand, 11, delta);
    if (delta === 0) return;
    gait.turning = damp(gait.turning, clamp(turned / delta, -3, 3) * stand, 7, delta);
    gait.speed = damp(gait.speed, (moved / delta) * stand, 6, delta);
  }

  /** Swings an arm from the shoulder, opposite the leg on the same side, with the elbow folding as it comes forward. */
  function hangArm(side: Side) {
    const forward = gait.armSpread * side;
    const upper = 0.04 + forward * (forward > 0 ? 0.36 : 0.44);
    const lower = upper + 0.14 + Math.max(0, forward) * 0.42 + gait.speed * 0.1;
    placeShoulder(side);
    restingWrist.set(
      shoulder.x + side * 0.055 - side * Math.max(0, forward) * 0.05,
      shoulder.y - (Math.cos(upper) * UPPER_ARM + Math.cos(lower) * FOREARM) * 0.985,
      shoulder.z - (Math.sin(upper) * UPPER_ARM + Math.sin(lower) * FOREARM) * 0.985
    );
    // The hand trails slightly behind the forearm.
    const drag = (gait.spread - gait.armSpread) * side * 0.35;
    restingHand.setFromEuler(euler.set(lower - Math.PI / 2 - drag, 0, side * -1.2));
  }

  /** Points his forearm straight at the lamp, so that his hand and the remote carry on in a line from it. */
  function aimAtLamp() {
    placeShoulder(1);
    const drop = aimWrist.copy(right.pole).addScaledVector(TO_LAMP, -right.pole.dot(TO_LAMP)).normalize();
    drop.multiplyScalar(UPPER_ARM * Math.sin(ELBOW_BEND)).add(shoulder);
    return drop.addScaledVector(TO_LAMP, UPPER_ARM * Math.cos(ELBOW_BEND) + FOREARM);
  }

  /** Moves a hand from the desk to wherever it belongs while he is doing something else. */
  function moveHandAway(side: Side, { stand, armsUp, stroke }: BodyPose, away: number, time: number) {
    if (away === 0) return;

    hangArm(side);
    if (stand < 1) {
      const onLap = lapWrist.set(side * 0.125, hips.position.y + 0.14, -0.25);
      restingWrist.lerp(onLap, 1 - stand);
      restingHand.slerp(turnedHand.setFromEuler(euler.set(-0.2, 0, 0)), 1 - stand);
    }

    if (armsUp > 0) {
      // Out to the sides on the way up, rather than through his face.
      const outwards = Math.sin(armsUp * Math.PI) * 0.16;
      restingWrist.lerp(aboveHead.set(side * 0.25, hips.position.y + 0.9, -0.05), armsUp);
      restingWrist.x += side * outwards;
      restingHand.slerp(turnedHand.setFromEuler(euler.set(1.35, 0, side * -0.25)), armsUp);
    }

    wrist.lerp(restingWrist, away);
    wrist.y += Math.sin(away * Math.PI) * 0.05;
    handRotation.slerp(restingHand, away);

    if (side === 1 && stroke > 0) {
      // Along her back with the fur, then lifted back to the start.
      const sweep = time * 4.4;
      strokingWrist.copy(TRIXIE_BACK).sub(body.position).applyAxisAngle(upAxis, -body.rotation.y);
      strokingWrist.y += Math.max(0, -Math.sin(sweep)) * 0.03 + Math.sin(stroke * Math.PI) * 0.08;
      strokingWrist.z += 0.065 - Math.cos(sweep) * 0.05;
      wrist.lerp(strokingWrist, stroke);
      handRotation.slerp(turnedHand.setFromEuler(euler.set(-0.12 - Math.cos(sweep) * 0.12, -0.1, 0)), stroke);
    }
  }

  /** Finds where his wrist has to be for his fingers to be around a chess piece. */
  function aimAtPiece({ point }: BoardHand) {
    body.updateWorldMatrix(true, false);
    body.worldToLocal(pieceWrist.copy(point));
    pieceWrist.y += 0.05;
    pieceWrist.z += 0.125;
  }

  /** While he is at the chessboard, his hands are in his lap, on his chin or moving a piece. */
  function moveHandAtBoard(side: Side, { atBoard }: BodyPose, boardHand: BoardHand) {
    if (atBoard === 0) return;
    if (side === 1 && pondering > 0.001) {
      wrist.lerp(chinWrist.set(0.06, hips.position.y + 0.585, -0.235), pondering * atBoard);
      handRotation.slerp(turnedHand.setFromEuler(euler.set(0.95, 0.5, 0.5)), pondering * atBoard);
    }
    if (side === boardHand.side && boardHand.amount > 0) {
      wrist.lerp(pieceWrist, boardHand.amount);
      handRotation.slerp(turnedHand.setFromEuler(euler.set(-0.42, 0, 0)), boardHand.amount);
    }
  }

  function placeBody(pose: BodyPose, delta: number) {
    const { yaw, chairYaw, bounce, stand, feetUp } = pose;
    const width = 1 / Math.sqrt(1 + bounce);
    chair.seat.rotation.y = chairYaw;
    chair.seat.scale.set(width, 1 + bounce, width);
    const { x, z } = findBody(pose);
    body.position.set(x, 0, z);
    body.rotation.y = yaw;
    body.scale.set(width, 1 + bounce, width);

    const feet = { left: toBody(pose.feet.left), right: toBody(pose.feet.right) };
    updateGait(feet, pose, delta);
    hips.position.set(gait.sway * 0.022, lerp(SEATED_HIP, gait.height, stand), 0.03);
    // The hip above the swinging leg moves forwards and drops a little.
    hips.rotation.set(0, gait.spread * -0.13, gait.sway * 0.05);
    legs.update({ feet, hips, stand, feetUp });
    torso.position.copy(hips.position);
  }

  function placeShoulder(side: Side) {
    shoulder.set(SHOULDER[0] * side, SHOULDER[1], SHOULDER[2]);
    torso.updateMatrix();
    shoulder.applyMatrix4(torso.matrix);
  }

  function placeArm(arm: typeof left, side: Side) {
    placeShoulder(side);
    arm.reachFor(shoulder, wrist, handRotation);
  }

  return {
    group,
    chair,
    remote,
    /** Called for every character that appears on the monitor. */
    pressKey() {
      const hand = random() > 0.5 ? left : right;
      hand.pressFinger(Math.floor(random() * 4));
    },
    update(
      time: number,
      delta: number,
      isTyping: boolean,
      pose: RemotePose,
      bodyPose: BodyPose,
      chess: { hand: BoardHand; isThinking: boolean }
    ) {
      typing = damp(typing, isTyping ? 1 : 0.15, 6, delta);
      const { reach, raise, press, holding } = pose;
      const { yaw, away, stand, stroke, armsUp, atBoard } = bodyPose;
      placeBody(bodyPose, delta);
      pondering = damp(pondering, chess.isThinking ? 1 : 0, 7, delta);
      const reaching = chess.hand.amount * atBoard;
      if (reaching > 0) aimAtPiece(chess.hand);
      // Leans over the table by as much as his arm falls short of the piece.
      const shortfall = clamp((-pieceWrist.z - UPPER_ARM - FOREARM + 0.05) / SHOULDER[1], 0, 0.6);
      const leanToBoard = atBoard * 0.1 + reaching * Math.asin(shortfall);

      // Now and then John checks the frontend on the right hand side of the monitor.
      if (time > nextGlance) {
        glance = glance ? 0 : 1;
        nextGlance = time + (glance ? 1.6 : 5 + random() * 5);
      }

      const lookingAtLamp = Math.max(raise, 0);
      torso.rotation.set(
        lerp(lerp(-0.07, -0.02, armsUp), 0.03, stand) -
          reach * (1 - raise) * 0.1 +
          Math.sin(time * 1.4) * 0.006 -
          // Leaning forwards to get up, sit down and reach Trixie.
          Math.sin(stand * Math.PI) * 0.45 -
          stroke * 0.23 -
          leanToBoard,
        // His shoulders turn against his hips as he walks, and lead the way into a turn.
        gait.armSpread * 0.15 +
          gait.turning * 0.05 -
          raise * 0.2 -
          reach * 0.05 +
          // Brings the shoulder of whichever hand he is using forwards.
          reaching * chess.hand.side * 0.22,
        // Leaning into the turn, with his shoulders staying more level than his hips.
        gait.sway * -0.02 + gait.turning * gait.speed * 0.025 - raise * 0.03
      );
      setHem(stand, -torso.rotation.x);
      torso.scale.set(1, 1 + Math.sin(time * 1.4) * 0.004, 1 + Math.sin(time * 1.4) * 0.012);

      const typingNod = Math.sin(time * 2.1) * 0.012 * typing;
      // He looks where he is going: ahead of a turn, and straight on while his shoulders swing.
      const turnHead = gait.turning * 0.16 - gait.armSpread * 0.13 - stroke * 0.12;
      const headYaw = lerp(lerp(lerp(0.1, -0.16, glance), -0.5, reach), turnHead, away);
      const headPitch = lerp(
        lerp(-0.02 + typingNod, -0.3, reach),
        armsUp * 0.25 - stroke * 0.12 - atBoard * 0.34 + leanToBoard * 0.5,
        away
      );
      head.group.rotation.y = damp(
        head.group.rotation.y,
        lerp(headYaw, shortestTurn(yaw + torso.rotation.y, FACING_LAMP), lookingAtLamp),
        9,
        delta
      );
      // Held over his shoulders when he is up, rather than towards the monitor.
      head.group.position.z = lerp(-0.035, -0.012, stand);
      head.group.rotation.z = gait.sway * 0.015;
      head.group.rotation.x = damp(head.group.rotation.x, lerp(headPitch, 0.1, lookingAtLamp), 9, delta);

      if (time > nextBlink) nextBlink = time + 2.5 + random() * 3;
      head.setBlink(smoothstep(0.14, 0.07, nextBlink - time) * 1);

      // Left hand stays on the keyboard while the right one uses the remote.
      wrist.set(-0.145 + Math.sin(time * 0.9) * 0.012, 0.805 + Math.sin(time * 9) * 0.0025 * typing, -0.405);
      handRotation.setFromEuler(new THREE.Euler(0.05, -0.16, 0.04));
      moveHandAway(-1, bodyPose, away, time);
      moveHandAtBoard(-1, bodyPose, chess.hand);
      left.update(delta, chess.hand.side === -1 ? chess.hand.grip * 0.55 : 0);
      placeArm(left, -1);

      // Right hand moves keyboard → remote → aimed at the lamp and back.
      wrist.set(0.095 + Math.sin(time * 0.7 + 2) * 0.018, 0.805 + Math.sin(time * 8 + 1) * 0.0025 * typing, -0.405);
      wrist.lerp(REACH_WRIST, reach);
      wrist.y += Math.sin(Math.min(1, reach) * Math.PI) * 0.04;
      wrist.lerp(aimAtLamp(), raise);
      handRotation.setFromEuler(euler.set(0.05, 0.16, -0.04)).slerp(REMOTE_TURN, reach);
      handRotation.slerp(aimRotation, raise);
      // This hand stays with the remote.
      moveHandAway(1, bodyPose, away * (1 - reach), time);
      moveHandAtBoard(1, bodyPose, chess.hand);
      // There is only room for his fingers to close once the remote is off the desk.
      const remoteGrip = holding ? lerp(0.15, 1, smoothstep(0, 0.3, raise)) : 0;
      const pieceGrip = chess.hand.side === 1 ? chess.hand.grip * 0.55 : 0;
      right.update(delta, Math.max(remoteGrip, pieceGrip), { isOnRemote: holding, press });
      placeArm(right, 1);

      remote.setPressed(press);
      if (holding) {
        right.hand.updateWorldMatrix(true, false);
        remote.group.position.copy(REMOTE_IN_HAND).applyMatrix4(right.hand.matrix).applyMatrix4(body.matrix);
        remote.group.quaternion.copy(body.quaternion).multiply(right.hand.quaternion);
      } else {
        remote.group.position.copy(REMOTE_ON_DESK);
        remote.group.quaternion.copy(REMOTE_TURN);
      }
    },
  };
}

export type Cloth = Record<'hoodie' | 'ribbing' | 'jeans' | 'socks' | 'skin', THREE.MeshStandardMaterial>;

/** Where the hoodie starts to bunch up, from his hips. */
const WAIST = 0.24;

function createTorso({ hoodie, ribbing, skin }: Cloth, { whitePaint }: Materials) {
  const torso = new THREE.Group();
  const [below, above] = splitLoft(
    [
      { at: [0, -0.03, 0.01], rx: 0.17, rz: 0.125 },
      { at: [0, 0.08, 0.012], rx: 0.18, rz: 0.13 },
      { at: [0, WAIST, 0.012], rx: 0.178, rz: 0.122 },
      { at: [0, 0.39, 0.015], rx: 0.196, rz: 0.12 },
      { at: [0, 0.485, 0.012], rx: 0.182, rz: 0.098 },
      { at: [0, 0.54, 0], rx: 0.1, rz: 0.075 },
    ],
    2,
    // Flat at the bottom, so that nothing hangs out below the hem.
    { squareness: 2.35, radial: 32, dome: [0, 0.8] }
  );
  /** Everything below his waist, which bunches up when he sits. The front pocket goes with it. */
  const lower = joint(
    mesh(below, hoodie),
    mesh(roundedBox(0.23, 0.13, 0.02, 0.01), hoodie, { position: [0, 0.1, -0.115] })
  );
  const hem = joint(
    mesh(
      loft(
        [
          { at: [0, -0.036, -0.001], rx: 0.17, rz: 0.122 },
          { at: [0, 0.036, 0.001], rx: 0.18, rz: 0.134 },
        ],
        { squareness: 2.35, radial: 32, dome: 0.1 }
      ),
      ribbing
    )
  );
  torso.add(lower, hem, mesh(above, hoodie), mesh(cylinder(0.05, 0.056, 0.13), skin, { position: [0, 0.59, -0.01] }));

  // The hood: open at the throat, thick and slouched at the back.
  const collar = deform(new THREE.TorusGeometry(0.09, 0.03, 16, 48).rotateX(Math.PI / 2), (point) => {
    const back = smoothstep(-0.05, 0.12, point.z);
    const radius = Math.hypot(point.x, point.z);
    const outward = 1 + (radius - 0.09) * back * 6 * 0.6 + back * 0.12;
    point.x *= outward;
    point.z *= outward;
    point.y = point.y * (1 + back * 0.55) - (1 - back) * 0.018 + back * 0.012;
  });
  torso.add(
    mesh(collar, hoodie, { position: [0, 0.555, 0] }),
    mesh(
      loft(
        [
          { at: [0, 0.565, 0.115], rx: 0.1, rz: 0.03 },
          { at: [0, 0.49, 0.142], rx: 0.112, rz: 0.042 },
          { at: [0, 0.405, 0.142], rx: 0.07, rz: 0.03 },
        ],
        { dome: 0.7 }
      ),
      hoodie
    )
  );

  // Drawstrings.
  [-1, 1].forEach((side) => {
    const end = side === 1 ? 0.33 : 0.29;
    torso.add(
      mesh(bar([side * 0.035, 0.52, -0.1], [side * 0.042, end, -0.124], 0.0045, 6), ribbing),
      mesh(bar([side * 0.042, end, -0.124], [side * 0.042, end - 0.016, -0.124], 0.0055, 6), whitePaint)
    );
  });

  return {
    group: torso,
    moving: [lower, hem],
    /** Below his hips when he stands, and resting on his lap when he sits, higher at the front than at the back. */
    setHem(stand: number, lean: number) {
      const length = lerp(0.575, 1, stand);
      lower.scale.y = length;
      lower.position.y = WAIST * (1 - length);
      hem.position.set(0, lerp(0.091, -0.026, stand), 0.009);
      // Stays level around his hips when he leans over, rather than riding up behind him.
      hem.rotation.x = lerp(0.235, clamp(lean * 0.7, 0, 0.17), stand);
      hem.scale.setScalar(lerp(1.03, 1, stand));
    },
  };
}

/** Turns a point on a unit sphere into a point on a head that is facing -z. */
function shapeHead(point: THREE.Vector3) {
  const { x, y, z } = point;
  const below = Math.max(0, -y);
  point.set(x * 0.077 * (1 - below * below * 0.26), y * 0.112, z * 0.094);
  if (z > 0) point.z *= 1 - below * 0.35;
  else point.z -= below * 0.008;
}

function createHead(skin: THREE.MeshStandardMaterial, { ebony, whitePaint }: Materials) {
  const group = new THREE.Group();
  group.scale.setScalar(HEAD_SCALE);
  group.rotation.order = 'YXZ';

  const hairMaterial = new THREE.MeshStandardMaterial({ color: '#211a17', roughness: 0.62 });
  const lips = new THREE.MeshStandardMaterial({ color: '#b87468', roughness: 0.7 });

  group.add(
    mesh(createFace(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })),
    mesh(createHair(), hairMaterial)
  );

  const features = new THREE.Group();
  [-1, 1].forEach((side) => {
    features.add(
      mesh(new THREE.SphereGeometry(1, 16, 12), skin, {
        position: [side * 0.077, -0.004, 0.008],
        scale: [0.011, 0.027, 0.018],
        rotation: [0.1, side * 0.35, 0],
      }),
      mesh(roundedBox(0.032, 0.0085, 0.012, 0.004, 3), hairMaterial, {
        position: [side * 0.031, 0.031, -0.085],
        rotation: [0, side * -0.35, side * -0.08],
      })
    );
  });
  features.add(
    mesh(
      loft(
        [
          { at: [0, 0.018, -0.088], rx: 0.007 },
          { at: [0, -0.004, -0.098], rx: 0.0085 },
          { at: [0, -0.02, -0.103], rx: 0.0125, rz: 0.01 },
        ],
        { radial: 14 }
      ),
      skin
    ),
    mesh(bar([-0.016, -0.05, -0.0838], [0.016, -0.05, -0.0838], 0.0042), lips)
  );
  group.add(features);

  const eyes = new THREE.Group();
  [-1, 1].forEach((side) =>
    eyes.add(
      mesh(new THREE.SphereGeometry(0.0115, 16, 12), whitePaint, {
        position: [side * 0.03, 0, 0],
        scale: [1.15, 0.8, 0.6],
        castShadow: false,
      }),
      mesh(new THREE.SphereGeometry(0.0074, 14, 10), ebony, {
        position: [side * 0.029, 0, -0.0045],
        scale: [1, 1, 0.5],
        castShadow: false,
      })
    )
  );
  eyes.position.set(0, 0.01, -0.0815);
  group.add(eyes);

  return {
    group,
    moving: [group, eyes],
    setBlink(amount: number) {
      eyes.scale.y = 1 - amount * 0.92;
    },
  };
}

function createFace() {
  const geometry = new THREE.SphereGeometry(1, 48, 36);
  const positions = geometry.getAttribute('position');
  const skin = new THREE.Color('#e6b496');
  const stubble = new THREE.Color('#9a7763');
  const flush = new THREE.Color('#df9a83');
  const colour = new THREE.Color();
  const colours: number[] = [];

  for (let i = 0; i < positions.count; i++) {
    const [x, y, z] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    const jaw = smoothstep(-0.2, -0.45, y) * smoothstep(0.35, -0.1, z);
    const cheek = Math.exp(-((Math.abs(x) - 0.5) ** 2 + (y + 0.12) ** 2) * 14) * smoothstep(0, -0.4, z);
    colour
      .copy(skin)
      .lerp(flush, cheek * 0.55)
      .lerp(stubble, jaw * 0.85);
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return deform(geometry, shapeHead);
}

/** Dark, tousled hair: a shell that dips under the skin to form the hairline, topped with loose locks. */
function createHair() {
  const shell = deform(new THREE.SphereGeometry(1, 60, 44), (point) => {
    const { x, y, z } = point;
    const hairline = z < 0 ? lerp(0.02, 0.56, smoothstep(0.15, 0.75, -z)) : lerp(0.02, -0.5, smoothstep(0.05, 0.6, z));
    const cover = smoothstep(hairline - 0.05, hairline + 0.07, y);
    const waves = Math.sin(x * 19 + Math.sin(z * 11) * 2) * Math.cos(z * 15 + y * 9) * 0.5 + 0.5;
    const volume = lerp(0.07, 0.24, smoothstep(0.15, 0.85, y)) + waves * lerp(0.03, 0.09, smoothstep(0.2, 0.7, y));
    shapeHead(point);
    point.multiplyScalar(lerp(0.9, 1 + volume, cover));
  });

  const random = createRandom(12);
  const locks: THREE.BufferGeometry[] = [];
  const root = new THREE.Vector3();
  for (let i = 0; i < 260; i++) {
    const angle = random() * Math.PI * 2;
    const y = 0.45 + random() * 0.52;
    const spread = Math.sqrt(1 - y * y);
    root.set(Math.cos(angle) * spread, y, Math.sin(angle) * spread);
    const outward = root.clone();
    shapeHead(root);
    root.multiplyScalar(1.13);
    // Swept forwards and over to one side, with some disorder.
    const sweep = new THREE.Vector3(0.45 + (random() - 0.5) * 1.1, 0.1, -0.65 + (random() - 0.5) * 1.1);
    const length = 0.03 + random() * 0.018;
    const middle = root
      .clone()
      .addScaledVector(outward, 0.012)
      .addScaledVector(sweep, length * 0.5);
    const tip = middle
      .clone()
      .addScaledVector(outward, -0.013)
      .addScaledVector(sweep, length * 0.55);
    const thickness = 0.0065 + random() * 0.004;
    locks.push(
      loft(
        [
          { at: root.toArray(), rx: thickness, rz: thickness * 0.7 },
          { at: middle.toArray(), rx: thickness * 0.85, rz: thickness * 0.6 },
          { at: tip.toArray(), rx: 0.0015 },
        ],
        { radial: 5, steps: 2, across: [outward.z, 0.1, -outward.x] }
      )
    );
  }
  const merged = mergeGeometries([shell, ...locks]);
  [shell, ...locks].forEach((geometry) => geometry.dispose());
  return merged;
}

function createRemote(materials: Materials) {
  const group = new THREE.Group();
  const { whitePaint, greyPlastic, redPlastic } = materials;
  // Much larger than the remote, which is only a few pixels across.
  const touchArea = new THREE.Mesh(new THREE.SphereGeometry(0.11), new THREE.MeshBasicMaterial({ visible: false }));
  const light = new THREE.MeshBasicMaterial({ color: '#3a1512', userData: { changes: true } });
  const button = joint(mesh(cylinder(0.009, 0.009, 0.006, 18), redPlastic));
  button.position.set(0, 0.009, -0.03);
  group.add(
    mesh(roundedBox(0.042, 0.016, 0.13, 0.007, 3), whitePaint),
    button,
    mesh(new THREE.SphereGeometry(0.005, 10, 8), light, { position: [0, 0.002, -0.066], castShadow: false })
  );
  for (let row = 0; row < 3; row++) {
    for (let column = -1; column <= 1; column += 2) {
      group.add(
        mesh(cylinder(0.0055, 0.0055, 0.004, 12), greyPlastic, {
          position: [column * 0.009, 0.0085, -0.002 + row * 0.018],
          castShadow: false,
        })
      );
    }
  }
  const outline = createOutline(batch(group, [button]).filter(({ material }) => material !== light));
  group.add(touchArea);
  return {
    group,
    touchArea,
    outline,
    setPressed(amount: number) {
      button.position.y = 0.009 - amount * 0.003;
      light.color.set(amount > 0.5 ? '#ff4a36' : '#3a1512');
    },
  };
}

function createArm({ hoodie, ribbing, skin }: Cloth, side: 1 | -1) {
  const group = new THREE.Group();
  const upper = joint(
    mesh(
      loft([
        { at: [0, 0.012, 0], rx: 0.071, rz: 0.076 },
        { at: [0, -UPPER_ARM * 0.5, 0], rx: 0.061 },
        { at: [0, -UPPER_ARM, 0], rx: 0.055 },
      ]),
      hoodie
    )
  );
  const lower = new THREE.Group();
  lower.add(
    mesh(
      loft([
        { at: [0, 0, 0], rx: 0.055 },
        { at: [0, -FOREARM * 0.5, 0], rx: 0.053 },
        { at: [0, -FOREARM * 0.82, 0], rx: 0.045 },
      ]),
      hoodie
    ),
    mesh(
      loft(
        [
          { at: [0, -FOREARM * 0.8, 0], rx: 0.039 },
          { at: [0, -FOREARM * 0.98, 0], rx: 0.036 },
        ],
        { dome: 0.2 }
      ),
      ribbing
    )
  );

  const hand = new THREE.Group();
  hand.add(
    mesh(
      loft(
        [
          { at: [0, 0, 0.02], rx: 0.024, rz: 0.018 },
          { at: [0, 0.002, -0.03], rx: 0.036, rz: 0.017 },
          { at: [0, 0, -0.07], rx: 0.036, rz: 0.013 },
        ],
        { squareness: 2.6 }
      ),
      skin
    )
  );
  const fingers = [-0.027, -0.009, 0.009, 0.027].map((x, index) => {
    const finger = new THREE.Group();
    const length = [0.026, 0.031, 0.029, 0.021][side === 1 ? index : 3 - index];
    finger.position.set(x, 0, -0.074);
    const tip = new THREE.Group();
    tip.position.z = -length;
    tip.add(mesh(bar([0, 0, 0], [0, 0, -length * 0.8], 0.0082, 8), skin));
    finger.add(mesh(bar([0, 0, 0], [0, 0, -length], 0.0088, 8), skin), tip);
    hand.add(finger);
    return { finger, tip, press: 0 };
  });
  const thumb = new THREE.Group();
  thumb.position.set(-side * 0.03, -0.004, -0.028);
  thumb.add(mesh(bar([0, 0, 0], [-side * 0.012, 0, -0.05], 0.01, 8), skin));
  hand.add(thumb);
  group.add(upper, lower, hand);

  /** 0 = thumb free, 1 = thumb over the remote's button. */
  let onRemote = 0;
  const elbow = new THREE.Vector3();
  const pole = new THREE.Vector3(side * 0.55, -1, 0.35);
  const direction = new THREE.Vector3();
  const bend = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);

  return {
    group,
    moving: [upper, lower, hand, thumb, ...fingers.flatMap(({ finger, tip }) => [finger, tip])],
    hand,
    /** Which way the elbow points. */
    pole,
    pressFinger(index: number) {
      fingers[index].press = 1;
    },
    update(delta: number, grip: number, thumbPose = { isOnRemote: false, press: 0 }) {
      fingers.forEach((digit) => {
        digit.press = Math.max(0, digit.press - delta * 9);
        const relaxed = -0.38 - Math.sin(digit.press * Math.PI) * 0.35;
        digit.finger.rotation.x = damp(digit.finger.rotation.x, lerp(relaxed, -1.05, grip), 30, delta);
        digit.tip.rotation.x = lerp(-0.55, -1.25, grip);
      });
      // Either round whatever he is holding, or along the top of the remote and down on to its button.
      onRemote = damp(onRemote, thumbPose.isOnRemote ? 1 : 0, 14, delta);
      thumb.rotation.set(
        lerp(lerp(-0.25, -0.75, grip), 0.2 - thumbPose.press * 0.2, onRemote),
        side * lerp(-0.35 * grip, 0.15, onRemote),
        0
      );
    },
    /** Two bone inverse kinematics from the shoulder to the wrist. */
    reachFor(shoulder: THREE.Vector3, wrist: THREE.Vector3, rotation: THREE.Quaternion) {
      direction.copy(wrist).sub(shoulder);
      const distance = Math.min(direction.length(), (UPPER_ARM + FOREARM) * 0.998);
      direction.normalize();
      const along = (UPPER_ARM ** 2 - FOREARM ** 2 + distance ** 2) / (2 * distance);
      const out = Math.sqrt(Math.max(0, UPPER_ARM ** 2 - along ** 2));
      bend.copy(pole).addScaledVector(direction, -pole.dot(direction)).normalize();
      elbow.copy(shoulder).addScaledVector(direction, along).addScaledVector(bend, out);

      upper.position.copy(shoulder);
      upper.quaternion.setFromUnitVectors(down, bend.copy(elbow).sub(shoulder).normalize());
      hand.position.copy(shoulder).addScaledVector(direction, distance);
      lower.position.copy(elbow);
      lower.quaternion.setFromUnitVectors(down, bend.copy(hand.position).sub(elbow).normalize());
      hand.quaternion.copy(rotation);
      hand.updateMatrix();
    },
  };
}
