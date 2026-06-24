// Particle-based jet fire for the player car. A soft additive point cloud
// streams backward from the exhausts, rising and cooling from a white-hot
// core through yellow/orange to dim red — so it reads like real flame.

import * as THREE from 'three';

// Soft radial gradient sprite (white core -> warm -> transparent edge).
function makeFireTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0.0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,238,180,0.9)');
  grd.addColorStop(0.7, 'rgba(255,130,40,0.35)');
  grd.addColorStop(1.0, 'rgba(255,80,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const rand = (a, b) => a + Math.random() * (b - a);

// Attach a fire emitter to `parent` (the car group). Returns { update }.
export function createFire(parent) {
  const N = 160;                                   // particles (two nozzles)
  const exhausts = [[-0.5, 0.55, -2.4], [0.5, 0.55, -2.4]];

  const positions = new Float32Array(N * 3);
  const colors = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 1.0, map: makeFireTexture(), vertexColors: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  parent.add(points);

  const P = [];
  function spawn(i) {
    const e = exhausts[i % 2];
    P[i] = {
      x: e[0] + rand(-0.12, 0.12),
      y: e[1] + rand(-0.12, 0.12),
      z: e[2],
      vx: rand(-0.5, 0.5),
      vy: rand(0.4, 1.1),                          // heat rises
      vz: -rand(3, 7),                             // shoots out the back
      life: 0,
      maxLife: rand(0.22, 0.5),
    };
  }
  for (let i = 0; i < N; i++) { spawn(i); P[i].life = Math.random() * P[i].maxLife; }

  function hide(i) {
    positions[i * 3 + 1] = -9999;
    colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = 0;
  }

  // power 0..~1.4 (throttle + speed), on = should the flame show at all
  function update(dt, power, on) {
    points.visible = on;
    if (!on) return;
    for (let i = 0; i < N; i++) {
      const p = P[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        // bias respawns by power so the plume thins out when coasting
        if (Math.random() < 0.55 + power * 0.45) spawn(i);
        else { hide(i); continue; }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt * (0.4 + power);            // longer under throttle

      const t = p.life / p.maxLife;                // 0 hot core -> 1 cooled
      let r, g, b;
      if (t < 0.25)      { r = 1.0; g = 1.0;  b = 0.78; } // white-yellow
      else if (t < 0.6)  { r = 1.0; g = 0.55; b = 0.12; } // orange
      else               { r = 0.7; g = 0.12; b = 0.02; } // dim red
      const fade = 1 - t;                          // dims with age (additive)

      positions[i * 3]     = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      colors[i * 3]     = r * fade;
      colors[i * 3 + 1] = g * fade;
      colors[i * 3 + 2] = b * fade;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  return { update };
}
