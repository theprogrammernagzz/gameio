// Entry point: player car driven by the cannon-es physics vehicle, rendered
// through the bloom composer. Wires together scene, city, traffic, people,
// goal, fire and HUD.

import * as THREE from 'three';
import { renderer, scene, camera, sun, composer, setSize } from './scene.js';
import { HALF, MAX_SPEED } from './config.js';
import './city.js';                               // side-effect: builds the city
import { buildCar } from './car.js';
import { createFire } from './fire.js';
import { traffic, spawnTraffic, updateTraffic } from './traffic.js';
import { spawnPeople, updatePeople } from './people.js';
import { goal, goalRing, goalPos, pickGoal } from './goal.js';
import { keys } from './controls.js';
import { applyDayNight, setHeadMat } from './dayNight.js';
import { drawMinimap } from './minimap.js';
import { chassisBody, stepVehicle, resetVehicle } from './physics.js';
import { callDispatcher, initSettingsUI, typeWriter } from './api.js';

// Initialize Settings UI
initSettingsUI();


/* ----------------------------------------------------------------- car */
const car = buildCar();
scene.add(car);
setHeadMat(car.userData.headMat);
const fire = createFire(car);                     // particle jet-exhaust flames

spawnTraffic(30);
spawnPeople(50);

/* ------------------------------------------------------------- physics */
const START = new THREE.Vector3(0, 0, -HALF + 8);
resetVehicle(START.x, START.z);

// derived each frame from the physics body, for camera/HUD/goal/minimap
const state = { pos: START.clone(), heading: 0, speed: 0 };
const RIDE_OFFSET = 0.8;                          // chassis centre height above ground
const carQuat = new THREE.Quaternion();
const carUp = new THREE.Vector3();
const tmpEuler = new THREE.Euler();

/* ----------------------------------------------------------------- HUD */
const speedEl  = document.getElementById('speed');
const gearEl   = document.getElementById('gear');
const scoreEl  = document.getElementById('score-count'); // updated for new UI
const toastEl  = document.getElementById('toast');

let deliveries = 0;
let toastT = 0;
function showToast() { toastT = 1.4; toastEl.style.opacity = '1'; }

pickGoal(state.pos);

/* ------------------------------------------------------------- step */
function update(dt) {
  const controls = {
    throttle: keys['KeyW'] || keys['ArrowUp'],
    brake: keys['KeyS'] || keys['ArrowDown'],
    left: keys['KeyA'] || keys['ArrowLeft'],
    right: keys['KeyD'] || keys['ArrowRight'],
    handbrake: keys['Space'],
  };
  const { speed, steer } = stepVehicle(dt, controls);

  if (keys['KeyR']) resetVehicle(START.x, START.z);

  // Read the body back into the scene using the INTERPOLATED transform.
  // The world steps at a fixed 60 Hz, so the raw position only changes on
  // step boundaries — reading it directly makes the car visibly jump/stutter
  // forward between steps. interpolatedPosition/Quaternion smooth that out.
  const ip = chassisBody.interpolatedPosition;
  const iq = chassisBody.interpolatedQuaternion;
  carQuat.set(iq.x, iq.y, iq.z, iq.w);
  carUp.set(0, 1, 0).applyQuaternion(carQuat);
  car.position.set(ip.x, ip.y, ip.z).addScaledVector(carUp, -RIDE_OFFSET);
  car.quaternion.copy(carQuat);

  tmpEuler.setFromQuaternion(carQuat, 'YXZ');
  state.heading = tmpEuler.y;
  state.pos.set(ip.x, 0, ip.z);
  state.speed = speed;

  // cosmetic wheel spin + steer
  const [fl, fr] = car.userData.wheels;
  const spin = (speed * dt) / 0.55;
  for (const w of car.userData.wheels) w.rotation.x += spin;
  fl.rotation.y = fr.rotation.y = steer;

  // jet exhaust fire (particle plume)
  const flameOn = controls.throttle || Math.abs(speed) > 2;
  const power = (controls.throttle ? 0.85 : 0) + Math.min(1, Math.abs(speed) / MAX_SPEED) * 0.55;
  fire.update(dt, power, flameOn);

  updateTraffic(dt);
  updatePeople(dt, state.pos);

  // delivery goal
  goal.rotation.y += dt * 1.2;
  goalRing.rotation.z += dt * 1.6;
  if (Math.hypot(state.pos.x - goalPos.x, state.pos.z - goalPos.z) < 7) {
    deliveries++;
    scoreEl.textContent = '📦 Delivered: ' + deliveries;
    showToast();
    pickGoal(state.pos);

    // AI Dispatcher with typewriter
    const hud   = document.getElementById('ai-hud');
    const msgEl = document.getElementById('ai-message');
    hud.classList.remove('hidden');
    typeWriter(msgEl, 'Connecting to HQ...');

    callDispatcher(Math.round(Math.abs(speed) * 3.6), deliveries).then(msg => {
      typeWriter(msgEl, msg).then(() => {
        // Auto-hide after 18 seconds
        setTimeout(() => hud.classList.add('hidden'), 18000);
      });
    });

  }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) toastEl.style.opacity = '0'; }

  applyDayNight(dt);

  // chase camera
  const camDist = 11, camHeight = 5.5;
  const camTarget = new THREE.Vector3(
    state.pos.x - Math.sin(state.heading) * camDist,
    camHeight,
    state.pos.z - Math.cos(state.heading) * camDist
  );
  camera.position.lerp(camTarget, Math.min(1, 4 * dt));
  camera.lookAt(state.pos.x + Math.sin(state.heading) * 6, 1.2, state.pos.z + Math.cos(state.heading) * 6);

  sun.position.set(state.pos.x + 60, 140, state.pos.z + 40);
  sun.target.position.set(state.pos.x, 0, state.pos.z);

  const kmh = Math.round(Math.abs(speed) * 3.6);
  speedEl.firstChild.nodeValue = kmh;
  gearEl.textContent = speed < -0.5 ? 'R' : 'D';

  drawMinimap(state, goalPos);
}

/* ------------------------------------------------------------- loop */
function resize() { setSize(innerWidth, innerHeight); }
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
