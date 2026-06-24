// Grid-following AI traffic. Each car drives between intersection nodes and,
// on arrival, picks a new direction (no U-turns), keeping to the right lane.

import * as THREE from 'three';
import { scene } from './scene.js';
import { buildCar } from './car.js';
import { lines, DIRS } from './config.js';
import { rnd, rrange, pick } from './rng.js';

export const traffic = [];

const trafficColors = [0x2f6fd0, 0xf0a400, 0x29a36a, 0xb0b6bf, 0x8e44ad, 0xe2e2e2, 0x1f2933];
const nodeVec = (gi, gj) => new THREE.Vector3(lines[gi], 0, lines[gj]);

function laneOffset(dir) {            // shift to the right-hand lane of travel
  const d = DIRS[dir], m = 3.5;
  return { x: d.z * m, z: -d.x * m };
}

function advanceTarget(t) {
  const opts = [];
  for (let d = 0; d < 4; d++) {
    if (d === (t.dir ^ 1)) continue;  // no reverse (pairs 0/1, 2/3)
    const ngi = t.gi + DIRS[d].x, ngj = t.gj + DIRS[d].z;
    if (ngi < 0 || ngi >= lines.length || ngj < 0 || ngj >= lines.length) continue;
    opts.push({ d, ngi, ngj });
  }
  if (!opts.length) {                 // dead end: turn around
    t.dir ^= 1; t.tgi = t.gi + DIRS[t.dir].x; t.tgj = t.gj + DIRS[t.dir].z; return;
  }
  const c = pick(opts);
  t.dir = c.d; t.tgi = c.ngi; t.tgj = c.ngj;
}

export function spawnTraffic(n) {
  for (let k = 0; k < n; k++) {
    const onX = rnd() < 0.5;
    const li = (rnd() * lines.length) | 0;     // which avenue
    const ni = (rnd() * lines.length) | 0;     // starting node along it
    const dir = onX ? (rnd() < 0.5 ? 2 : 3) : (rnd() < 0.5 ? 0 : 1);
    const mesh = buildCar(pick(trafficColors));
    scene.add(mesh);
    const t = {
      mesh, pos: new THREE.Vector3(), dir,
      gi: onX ? ni : li, gj: onX ? li : ni,
      tgi: 0, tgj: 0, speed: rrange(14, 24),
    };
    t.pos.copy(nodeVec(t.gi, t.gj));
    advanceTarget(t);
    traffic.push(t);
  }
}

export function updateTraffic(dt) {
  for (const t of traffic) {
    const tgt = nodeVec(t.tgi, t.tgj);
    const dx = tgt.x - t.pos.x, dz = tgt.z - t.pos.z;
    const dist = Math.hypot(dx, dz);
    const step = t.speed * dt;
    if (dist <= step + 0.5) {
      t.pos.copy(tgt); t.gi = t.tgi; t.gj = t.tgj;
      advanceTarget(t);
    } else {
      t.pos.x += (dx / dist) * step;
      t.pos.z += (dz / dist) * step;
    }
    const off = laneOffset(t.dir);
    t.mesh.position.set(t.pos.x + off.x, 0, t.pos.z + off.z);
    t.mesh.rotation.y = Math.atan2(DIRS[t.dir].x, DIRS[t.dir].z);
  }
}
