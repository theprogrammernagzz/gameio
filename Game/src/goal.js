// Delivery objective: a glowing beam + ring marker placed at a random
// intersection. game.js animates it and detects arrival.

import * as THREE from 'three';
import { scene } from './scene.js';
import { lines } from './config.js';
import { rnd } from './rng.js';

const goalMat = new THREE.MeshStandardMaterial({
  color: 0x16e0c0, emissive: 0x16e0c0, emissiveIntensity: 2.5,
  transparent: true, opacity: 0.5, depthWrite: false,
});
const goalRingMat = new THREE.MeshStandardMaterial({
  color: 0x7c3aed, emissive: 0x7c3aed, emissiveIntensity: 2.0,
  transparent: true, opacity: 0.6, depthWrite: false,
});

export const goal = new THREE.Group();
const goalBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 50, 24, 1, true), goalMat);
goalBeam.position.y = 25;
export const goalRing = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.35, 8, 32), goalMat);
goalRing.rotation.x = -Math.PI / 2; goalRing.position.y = 0.4;
// Outer sonar ring (purple, larger)
const outerRing = new THREE.Mesh(new THREE.TorusGeometry(7.0, 0.25, 8, 32), goalRingMat);
outerRing.rotation.x = -Math.PI / 2; outerRing.position.y = 0.3;
goal.add(goalBeam, goalRing, outerRing);
scene.add(goal);


export const goalPos = new THREE.Vector3();

// Choose a new intersection at least 90m from `fromPos`.
export function pickGoal(fromPos) {
  let gi, gj;
  do {
    gi = (rnd() * lines.length) | 0;
    gj = (rnd() * lines.length) | 0;
  } while (Math.hypot(lines[gi] - fromPos.x, lines[gj] - fromPos.z) < 90);
  goalPos.set(lines[gi], 0, lines[gj]);
  goal.position.set(goalPos.x, 0, goalPos.z);
}
