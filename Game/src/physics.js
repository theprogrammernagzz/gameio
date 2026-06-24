// Real car physics with cannon-es. A RaycastVehicle (sprung wheels, grip,
// weight transfer) drives a dynamic chassis through a world full of static
// building boxes, so you can crash, bounce and drift.
//
// If throttle drives the wrong way or steering is reversed in your browser,
// flip THROTTLE_SIGN / STEER_SIGN below — axis conventions can vary.

import * as CANNON from 'cannon-es';
import { colliders } from './city.js';

const THROTTLE_SIGN = -1;  // -1: W/↑ drives toward the headlights (+Z)
const STEER_SIGN = 1;      // +1: A steers left

export const world = new CANNON.World();
world.gravity.set(0, -9.82, 0);
world.broadphase = new CANNON.SAPBroadphase(world);
world.defaultContactMaterial.friction = 0.2;

const groundMat = new CANNON.Material('ground');
const wheelMat = new CANNON.Material('wheel');
world.addContactMaterial(new CANNON.ContactMaterial(wheelMat, groundMat, {
  friction: 0.35, restitution: 0, contactEquationStiffness: 1000,
}));

// infinite ground plane
const ground = new CANNON.Body({ mass: 0, material: groundMat, shape: new CANNON.Plane() });
ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(ground);

// every building footprint becomes a tall static box (the car crashes into it)
for (const b of colliders) {
  const body = new CANNON.Body({ mass: 0, material: groundMat });
  body.addShape(new CANNON.Box(new CANNON.Vec3(b.hw, 25, b.hd)));
  body.position.set(b.x, 25, b.z);
  world.addBody(body);
}

/* ---------------------------------------------------------------- chassis */
export const chassisBody = new CANNON.Body({ mass: 150 });
chassisBody.addShape(new CANNON.Box(new CANNON.Vec3(1.1, 0.35, 2.2)));
// HIGH angular damping kills the flip-and-tumble instability at speed
chassisBody.angularDamping = 0.92;
chassisBody.linearDamping  = 0.02;


export const vehicle = new CANNON.RaycastVehicle({
  chassisBody, indexRightAxis: 0, indexUpAxis: 1, indexForwardAxis: 2,
});

const wheelOpts = {
  radius: 0.55,
  directionLocal: new CANNON.Vec3(0, -1, 0),
  suspensionStiffness: 45,       // stiffer = less body roll
  suspensionRestLength: 0.3,
  frictionSlip: 1.4,
  dampingRelaxation: 3.5,
  dampingCompression: 4.8,
  maxSuspensionForce: 100000,
  rollInfluence: 0.0,            // ZERO: disables lateral roll from wheel forces
  axleLocal: new CANNON.Vec3(-1, 0, 0),
  chassisConnectionPointLocal: new CANNON.Vec3(),
  maxSuspensionTravel: 0.3,
  customSlidingRotationalSpeed: -30,
  useCustomSlidingRotationalSpeed: true,
};

// FL, FR, RL, RR
const corners = [[-1.0, 1.5], [1.0, 1.5], [-1.0, -1.5], [1.0, -1.5]];
for (const [x, z] of corners) {
  wheelOpts.chassisConnectionPointLocal.set(x, -0.1, z);
  vehicle.addWheel(wheelOpts);
}
vehicle.addToWorld(world);

/* ---------------------------------------------------------------- control */
const MAX_FORCE  = 1400;
const MAX_STEER  = 0.55;
const HANDBRAKE  = 60;
let steer = 0;

// ---- Flip / upright tracking ----
const UP = new CANNON.Vec3(0, 1, 0);
const localUp = new CANNON.Vec3();
let flipTimer = 0;          // seconds the car has been upside-down
const FLIP_RESET_DELAY = 2; // auto-reset after 2 s of being flipped


const fwd = new CANNON.Vec3();

export function stepVehicle(dt, c) {
  let force = 0;
  if (c.throttle) force = THROTTLE_SIGN * MAX_FORCE;
  else if (c.brake) force = -THROTTLE_SIGN * MAX_FORCE * 0.55;
  vehicle.applyEngineForce(force, 2);   // rear-wheel drive
  vehicle.applyEngineForce(force, 3);

  // steering eases in, and tightens less at speed for stability
  const speed = currentSpeed();
  const steerLimit = MAX_STEER * (1 - Math.min(0.55, Math.abs(speed) / 70));
  let target = 0;
  if (c.left)  target += STEER_SIGN * steerLimit;
  if (c.right) target -= STEER_SIGN * steerLimit;
  steer += (target - steer) * Math.min(1, dt * 8);
  vehicle.setSteeringValue(steer, 0);
  vehicle.setSteeringValue(steer, 1);

  const brake = c.handbrake ? HANDBRAKE : 0;
  for (let i = 0; i < 4; i++) vehicle.setBrake(brake, i);

  // ---- Active upright stabiliser ----
  // Get the car's world-up vector; if it tilts, apply a restoring torque.
  chassisBody.quaternion.vmult(UP, localUp);
  const tiltX = -localUp.z;   // lean in Z → torque around X
  const tiltZ =  localUp.x;   // lean in X → torque around Z
  const UPRIGHT = 120;         // Nm of corrective torque — tweak if needed
  chassisBody.torque.x += tiltX * UPRIGHT;
  chassisBody.torque.z += tiltZ * UPRIGHT;

  // ---- Auto-reset if fully flipped ----
  const uprightDot = localUp.y;  // 1 = upright, -1 = fully inverted
  if (uprightDot < -0.2) {        // tipped past ~100° — consider it flipped
    flipTimer += dt;
    if (flipTimer >= FLIP_RESET_DELAY) {
      // Snap upright in place (keep X/Z position, reset rotation)
      const p = chassisBody.position;
      resetVehicle(p.x, p.z);
      flipTimer = 0;
    }
  } else {
    flipTimer = 0;  // reset counter as soon as car is rightside-up again
  }

  world.step(1 / 120, dt, 8);
  return { speed, steer };
}


function currentSpeed() {
  chassisBody.quaternion.vmult(new CANNON.Vec3(0, 0, 1), fwd);
  return chassisBody.velocity.dot(fwd);
}

export function resetVehicle(x, z) {
  chassisBody.position.set(x, 1.4, z);
  chassisBody.velocity.setZero();
  chassisBody.angularVelocity.setZero();
  chassisBody.quaternion.set(0, 0, 0, 1);
  steer = 0;
}
