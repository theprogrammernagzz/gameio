// Real 3D human characters. Loads one rigged, animated GLTF model, clones it
// per pedestrian (each with its own skeleton + animation mixer), and walks them
// along the sidewalks. They speed up and flee when the car gets close.
//
// The model is fetched from jsDelivr's GitHub mirror (CORS-friendly). If it
// fails to load, the city simply has no pedestrians (logged to console).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { scene } from './scene.js';
import { lines, DIRS, ROAD_W } from './config.js';
import { rnd, rrange, pick } from './rng.js';

export const people = [];

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Soldier.glb';
const MODEL_YAW = Math.PI;     // flip to 0 if characters walk backward
const FLEE_RADIUS = 9;

let template = null, walkClip = null, autoScale = 1, footY = 0;
let wanted = 0;

new GLTFLoader().load(MODEL_URL, (gltf) => {
  template = gltf.scene;
  const box = new THREE.Box3().setFromObject(template);
  autoScale = 1.8 / (box.max.y - box.min.y);          // normalise to ~1.8m tall
  footY = -box.min.y * autoScale;                     // keep feet on the ground
  walkClip = THREE.AnimationClip.findByName(gltf.animations, 'Walk')
    || gltf.animations[gltf.animations.length - 1];
  build();                                            // create any queued people
}, undefined, (e) => console.warn('Character model failed to load:', e));

const nodeVec = (gi, gj) => new THREE.Vector3(lines[gi], 0, lines[gj]);

function sidewalkOffset(dir, side) {     // onto the pavement, left or right
  const d = DIRS[dir], m = (ROAD_W / 2 + 2.5) * side;
  return { x: d.z * m, z: -d.x * m };
}

function advanceTarget(p) {
  const opts = [];
  for (let d = 0; d < 4; d++) {
    if (d === (p.dir ^ 1)) continue;     // no reversing
    const ngi = p.gi + DIRS[d].x, ngj = p.gj + DIRS[d].z;
    if (ngi < 0 || ngi >= lines.length || ngj < 0 || ngj >= lines.length) continue;
    opts.push({ d, ngi, ngj });
  }
  if (!opts.length) { p.dir ^= 1; p.tgi = p.gi + DIRS[p.dir].x; p.tgj = p.gj + DIRS[p.dir].z; return; }
  const c = pick(opts);
  p.dir = c.d; p.tgi = c.ngi; p.tgj = c.ngj;
}

// Queue n pedestrians; they're created once the model has loaded.
export function spawnPeople(n) {
  wanted += n;
  if (template) build();
}

function build() {
  while (people.length < wanted) {
    const mesh = cloneSkeleton(template);
    mesh.scale.setScalar(autoScale);
    mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    scene.add(mesh);

    const mixer = new THREE.AnimationMixer(mesh);
    const action = mixer.clipAction(walkClip);
    action.time = rnd() * walkClip.duration;          // desync the crowd
    action.play();

    const onX = rnd() < 0.5;
    const li = (rnd() * lines.length) | 0;
    const ni = (rnd() * lines.length) | 0;
    const dir = onX ? (rnd() < 0.5 ? 2 : 3) : (rnd() < 0.5 ? 0 : 1);
    const p = {
      mesh, mixer, action, pos: new THREE.Vector3(), dir,
      side: rnd() < 0.5 ? 1 : -1,
      gi: onX ? ni : li, gj: onX ? li : ni,
      tgi: 0, tgj: 0, speed: rrange(1.4, 2.8),
    };
    p.pos.copy(nodeVec(p.gi, p.gj));
    advanceTarget(p);
    people.push(p);
  }
}

export function updatePeople(dt, carPos) {
  for (const p of people) {
    const off = sidewalkOffset(p.dir, p.side);

    // panic if the car gets close: speed up and dart directly away
    let speedMul = 1;
    if (carPos) {
      const wx = p.pos.x + off.x, wz = p.pos.z + off.z;
      const fx = wx - carPos.x, fz = wz - carPos.z;
      const fd = Math.hypot(fx, fz);
      if (fd < FLEE_RADIUS && fd > 0.001) {
        speedMul = 3;
        const push = (FLEE_RADIUS - fd) / FLEE_RADIUS * 8 * dt;
        p.pos.x += (fx / fd) * push;
        p.pos.z += (fz / fd) * push;
      }
    }

    const tgt = nodeVec(p.tgi, p.tgj);
    const dx = tgt.x - p.pos.x, dz = tgt.z - p.pos.z;
    const dist = Math.hypot(dx, dz);
    const step = p.speed * speedMul * dt;
    if (dist <= step + 0.4) {
      p.pos.copy(tgt); p.gi = p.tgi; p.gj = p.tgj;
      advanceTarget(p);
    } else {
      p.pos.x += (dx / dist) * step;
      p.pos.z += (dz / dist) * step;
    }

    p.mesh.position.set(p.pos.x + off.x, footY, p.pos.z + off.z);
    p.mesh.rotation.y = Math.atan2(DIRS[p.dir].x, DIRS[p.dir].z) + MODEL_YAW;

    p.action.timeScale = 0.8 + speedMul * 0.5;   // faster strides while fleeing
    p.mixer.update(dt);
  }
}
