// Renderer, scene, camera, lights and ground — the rendering core.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { WORLD } from './config.js';

export const canvas = document.getElementById('app');

export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;   // cinematic HDR rolloff
renderer.toneMappingExposure = 1.0;

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060b12);  // deep ocean night
scene.fog = new THREE.FogExp2(0x060b12, 0.0012); // exponential fog for depth


export const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);

export const hemi = new THREE.HemisphereLight(0x1a4060, 0x0a0820, 0.6);  // cool teal-blue sky, dark ground
scene.add(hemi);


export const sun = new THREE.DirectionalLight(0x5588aa, 0.5);  // cool moonlight
sun.position.set(60, 140, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const s = 200;
sun.shadow.camera.left = -s; sun.shadow.camera.right = s;
sun.shadow.camera.top = s; sun.shadow.camera.bottom = -s;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 500;
scene.add(sun, sun.target);


const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(WORLD, WORLD),
  new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.95 }) // dark wet asphalt
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);


/* --------------------------------------------------------- post-processing */
// Bloom makes bright things (jet fire, lit windows, lamps, water) glow.
// threshold keeps daytime surfaces from over-blooming; strength/radius tune
// the halo. OutputPass applies tone mapping + sRGB at the end of the chain.
export const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
export const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.6,   // strength — cranked for full neon glow
  0.6,   // radius
  0.18,  // threshold — very low so all emissive geometry blooms
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());


export function setSize(w, h) {
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
