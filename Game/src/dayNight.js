// Day/night transform. Press N to toggle; nightT (0..1) eases the whole mood
// between a clean daytime "future city" and full neon cyberpunk: sky/fog shift
// to deep indigo, neon trim/signs/billboards blaze, windows + lamps + the car's
// headlights light up, and bloom cranks for that glowing-night look.

import * as THREE from 'three';
import { scene, sun, hemi, bloomPass } from './scene.js';
import { glowMats, lampHeadMat, neonMats, lampLights, windowLights } from './city.js';
import { keys } from './controls.js';

// Game starts in NIGHT mode (the Sakana aesthetic IS the night).
// Press N to toggle between night and a dimmer "dusk" mode.
let night = true, nightT = 1.0, prevN = false;
let headMat = null;


const dayBg = new THREE.Color(0x1a2a40);     // "dusk" when night is off
const nightBg = new THREE.Color(0x060b12);   // full deep-ocean night
const dayHemiSky = new THREE.Color(0x1a4060);
const nightHemiSky = new THREE.Color(0x0a1428); // deep indigo at full night

const tmp = new THREE.Color();

// Register the player's headlight material so it brightens at night.
export function setHeadMat(m) { headMat = m; }

export function applyDayNight(dt) {
  const n = !!keys['KeyN'];
  if (n && !prevN) night = !night;   // edge-triggered toggle
  prevN = n;
  nightT += ((night ? 1 : 0) - nightT) * Math.min(1, 3 * dt);

  tmp.copy(dayBg).lerp(nightBg, nightT);
  scene.background.copy(tmp);
  scene.fog.color.copy(tmp);

  sun.intensity = 1.5 * (1 - nightT) + 0.05 * nightT;
  hemi.intensity = 0.85 * (1 - nightT) + 0.35 * nightT;
  hemi.color.copy(dayHemiSky).lerp(nightHemiSky, nightT);

  for (const m of glowMats) m.emissiveIntensity = 0.9 * nightT;
  for (const m of neonMats) m.emissiveIntensity = 0.15 + 1.15 * nightT; // neon: faint day, blazing night
  lampHeadMat.emissiveIntensity = 0.4 + 0.9 * nightT;
  if (headMat) headMat.emissiveIntensity = 0.6 + 1.6 * nightT;

  // Control point lights from street lamps and building windows
  for (const light of lampLights) light.intensity = 5 * nightT;
  for (const light of windowLights) light.intensity = 0.6 * nightT;

  bloomPass.strength = 1.2 + 0.8 * nightT;   // blazing at full night, still glowing at dusk

}
