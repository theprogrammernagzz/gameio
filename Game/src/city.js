// Builds the static metropolis into the scene: roads, lane markings,
// sidewalks, a height-zoned skyline (tall tiered towers downtown tapering to
// low-rise at the edges), glass skyscrapers, parks and street lamps.
// Side-effect module — building happens on import.
//
// Exports used elsewhere:
//   colliders   – building footprints for car collision
//   glowMats    – wall materials whose emissive ramps up at night
//   lampHeadMat – shared lamp-head material (brightened at night)

import * as THREE from 'three';
import { scene } from './scene.js';
import { lines, HALF, ROAD_W, BLOCK, GN, SPAN } from './config.js';
import { rnd, rrange, pick } from './rng.js';

export const colliders = [];   // { x, z, hw, hd }
export const glowMats = [];
export const lampLights = [];   // point lights at street lamps
export const windowLights = []; // point lights in building windows

/* ---------------------------------------------------------------- roads */
const roadMat = new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.98 });
const lineMat = new THREE.MeshStandardMaterial({ color: 0x16e0c0, emissive: 0x16e0c0, emissiveIntensity: 1.2 }); // teal glow lanes
const walkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e28, roughness: 0.9 });

const roadGroup = new THREE.Group();
scene.add(roadGroup);

for (const c of lines) {
  const vr = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, SPAN), roadMat);
  vr.rotation.x = -Math.PI / 2;
  vr.position.set(c, 0.02, 0);
  vr.receiveShadow = true;
  roadGroup.add(vr);
  const hr = new THREE.Mesh(new THREE.PlaneGeometry(SPAN, ROAD_W), roadMat);
  hr.rotation.x = -Math.PI / 2;
  hr.position.set(0, 0.021, c);
  hr.receiveShadow = true;
  roadGroup.add(hr);
}

// dashed centre lines, skipping intersections
const nearLine = (v) => lines.some((c) => Math.abs(v - c) < ROAD_W * 0.8);
const dashGeoV = new THREE.PlaneGeometry(0.5, 5);
const dashGeoH = new THREE.PlaneGeometry(5, 0.5);
for (const c of lines) {
  for (let p = -HALF; p <= HALF; p += 11) {
    if (nearLine(p)) continue;
    const dv = new THREE.Mesh(dashGeoV, lineMat);
    dv.rotation.x = -Math.PI / 2; dv.position.set(c, 0.04, p);
    roadGroup.add(dv);
    const dh = new THREE.Mesh(dashGeoH, lineMat);
    dh.rotation.x = -Math.PI / 2; dh.position.set(p, 0.04, c);
    roadGroup.add(dh);
  }
}

/* ----------------------------------------------- crosswalks at junctions */
function makeStripeTex(horizontal) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const x = cv.getContext('2d');
  x.clearRect(0, 0, 64, 64);
  x.fillStyle = '#f2f2f2';
  for (let i = 0; i < 6; i++) {
    if (horizontal) x.fillRect(6, 4 + i * 10, 52, 6);
    else            x.fillRect(4 + i * 10, 6, 6, 52);
  }
  return new THREE.CanvasTexture(cv);
}
const cwMatNS = new THREE.MeshStandardMaterial({ map: makeStripeTex(false), transparent: true, depthWrite: false, roughness: 1 });
const cwMatEW = new THREE.MeshStandardMaterial({ map: makeStripeTex(true), transparent: true, depthWrite: false, roughness: 1 });
const cwGeoNS = new THREE.PlaneGeometry(ROAD_W, 4.5);
const cwGeoEW = new THREE.PlaneGeometry(4.5, ROAD_W);
function crosswalk(x, z, axis) {
  const m = new THREE.Mesh(axis === 'ns' ? cwGeoNS : cwGeoEW, axis === 'ns' ? cwMatNS : cwMatEW);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.045, z);
  roadGroup.add(m);
}
const cwOff = ROAD_W / 2 + 2.4;
for (let i = 1; i < GN; i++) {
  for (let j = 1; j < GN; j++) {
    const x = lines[i], z = lines[j];
    crosswalk(x, z + cwOff, 'ns'); crosswalk(x, z - cwOff, 'ns');
    crosswalk(x + cwOff, z, 'ew'); crosswalk(x - cwOff, z, 'ew');
  }
}

/* ------------------------------------------------ wall textures (windows) */
// Each pair: a colour map (wall + glass) and a matching emissive map where
// only lit windows are bright — so buildings glow at night, walls don't.
// 'office' = pale concrete + scattered lit windows; 'glass' = blue curtain wall.
function makeWallTextures(style) {
  const glass = style === 'glass';
  const col = document.createElement('canvas'); col.width = col.height = 128;
  const emi = document.createElement('canvas'); emi.width = emi.height = 128;
  const cc = col.getContext('2d'), ec = emi.getContext('2d');
  cc.fillStyle = glass ? '#3f5f7e' : '#c8ccd4'; cc.fillRect(0, 0, 128, 128);
  ec.fillStyle = '#000000'; ec.fillRect(0, 0, 128, 128);
  const cols = 4, rows = 4, pad = 10, gap = glass ? 4 : 7;
  const w = (128 - pad * 2 - gap * (cols - 1)) / cols;
  const h = (128 - pad * 2 - gap * (rows - 1)) / rows;
  const litChance = glass ? 0.3 : 0.4;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = pad + i * (w + gap), y = pad + j * (h + gap);
    const lit = rnd() < litChance;
    cc.fillStyle = lit ? '#ffe9a8' : (glass ? '#557fa1' : '#5b7a99');
    cc.fillRect(x, y, w, h);
    ec.fillStyle = lit ? '#ffd070' : (glass ? '#0e1c2a' : '#0c1014');
    ec.fillRect(x, y, w, h);
  }
  const mk = (cv) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  };
  return { color: mk(col), emissive: mk(emi) };
}
const officePool = [];
for (let i = 0; i < 8; i++) officePool.push(makeWallTextures('office'));
const glassPool = [];
for (let i = 0; i < 6; i++) glassPool.push(makeWallTextures('glass'));

const roofMat = new THREE.MeshStandardMaterial({ color: 0x0d1520, roughness: 0.9 });
const spireMat = new THREE.MeshStandardMaterial({ color: 0x16e0c0, metalness: 0.8, roughness: 0.2, emissive: 0x16e0c0, emissiveIntensity: 0.5 });
const officeTints = [0x1a2030, 0x151e2a, 0x1c2235, 0x141c28, 0x1e2538, 0x12182a, 0x1a2030];
const glassTints  = [0x0d2040, 0x0a1c38, 0x0e2244, 0x0c1e3c, 0x10263e];


/* ----------------------------------------------------- neon / billboards */
// neonMats glow faintly by day and blaze at night (ramped in dayNight.js).
export const neonMats = [];
const neonColors = [0x16e0c0, 0x7c3aed, 0x00b4d8, 0x00f0ff, 0x9b5cff, 0x0af5e0, 0x5b21b6]; // Sakana palette


function neonBox(w, h, d, x, y, z, color) {
  const m = new THREE.MeshStandardMaterial({ color: 0x101014, emissive: color, emissiveIntensity: 0 });
  neonMats.push(m);
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z);
  scene.add(b);
}

// Glowing edge trim + vertical strips around the top of a tower.
function addNeonTrim(cx, cz, w, d, topY) {
  const color = pick(neonColors);
  const t = 0.3;
  neonBox(w + 0.25, t, t, cx, topY, cz + d / 2, color);
  neonBox(w + 0.25, t, t, cx, topY, cz - d / 2, color);
  neonBox(t, t, d, cx + w / 2, topY, cz, color);
  neonBox(t, t, d, cx - w / 2, topY, cz, color);
  const sh = topY * 0.6;
  neonBox(t, sh, t, cx + w / 2, sh / 2 + topY * 0.2, cz + d / 2, color);
  neonBox(t, sh, t, cx - w / 2, sh / 2 + topY * 0.2, cz - d / 2, color);
}

// A bright animated-looking advertising screen (always lit, blooms day+night).
function makeAdTexture() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 80;
  const x = cv.getContext('2d');
  x.fillStyle = '#08060f'; x.fillRect(0, 0, 128, 80);
  const cols = ['#00f0ff', '#ff2bd6', '#39ff14', '#ff7a00', '#fff200'];
  for (let i = 0; i < 7; i++) {
    x.fillStyle = cols[(rnd() * cols.length) | 0];
    x.globalAlpha = 0.7 + rnd() * 0.3;
    if (rnd() < 0.5) x.fillRect(rnd() * 100, rnd() * 64, 8 + rnd() * 30, 4 + rnd() * 10);
    else { x.beginPath(); x.arc(rnd() * 128, rnd() * 80, 4 + rnd() * 12, 0, Math.PI * 2); x.fill(); }
  }
  x.globalAlpha = 1;
  return new THREE.CanvasTexture(cv);
}
const adPool = [];
for (let i = 0; i < 6; i++) adPool.push(makeAdTexture());

function addBillboard(cx, cz, d, topY) {
  const bw = 6 + rnd() * 3, bh = bw * 0.62;
  const m = new THREE.MeshBasicMaterial({ map: pick(adPool) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), m);
  const front = rnd() < 0.5 ? 1 : -1;
  screen.position.set(cx, topY * (0.5 + rnd() * 0.3), cz + front * (d / 2 + 0.15));
  if (front < 0) screen.rotation.y = Math.PI;
  scene.add(screen);
}

// One box (a floor stack). Tiered towers call this several times.
function addStack(cx, cz, w, d, height, baseY, glass) {
  const pair = pick(glass ? glassPool : officePool);
  const rx = Math.max(1, Math.round(Math.max(w, d) / 6));
  const ry = Math.max(2, Math.round(height / 6));
  const map = pair.color.clone(); map.needsUpdate = true; map.repeat.set(rx, ry);
  const emap = pair.emissive.clone(); emap.needsUpdate = true; emap.repeat.set(rx, ry);
  const wallMat = new THREE.MeshStandardMaterial({
    map, color: pick(glass ? glassTints : officeTints), roughness: glass ? 0.35 : 0.7,
    metalness: glass ? 0.3 : 0, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 0,
  });
  glowMats.push(wallMat);
  
  const mats = [wallMat, wallMat, roofMat, roofMat, wallMat, wallMat]; // +x -x +y -y +z -z
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), mats);
  b.position.set(cx, baseY + height / 2, cz);
  b.castShadow = true;
  b.receiveShadow = true;
  scene.add(b);
}

function makeBuilding(cx, cz, w, d, height) {
  const glass = height > 50 && rnd() < 0.7;
  if (height < 55) {
    addStack(cx, cz, w, d, height, 0, glass);
    // ground-floor shop/restaurant sign that glows at night
    if (rnd() < 0.4) {
      neonBox(w * 0.8, 1.1, 0.3, cx, Math.min(height - 1, 4.5), cz + d / 2, pick(neonColors));
    }
  } else {
    // tiered tower: stacked, progressively narrower boxes
    const fr = height > 95 ? [0.5, 0.32, 0.18] : [0.62, 0.38];
    let y = 0, cw = w, cd = d;
    for (const f of fr) {
      const hh = height * f;
      addStack(cx, cz, cw, cd, hh, y, glass);
      y += hh;
      cw *= rrange(0.72, 0.84); cd *= rrange(0.72, 0.84);
    }
    if (height > 90) { // antenna/spire on the tallest towers
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.4, height * 0.16, 6), spireMat);
      spire.position.set(cx, y + height * 0.08, cz);
      spire.castShadow = true;
      scene.add(spire);
    }
    if (rnd() < 0.6) addNeonTrim(cx, cz, w, d, y);     // glowing edges
    if (rnd() < 0.3) addBillboard(cx, cz, d, y);       // ad screen
  }
  colliders.push({ x: cx, z: cz, hw: w / 2, hd: d / 2 });
}

/* --------------------------------------------------------- trees (parks) */
function makeTree(x, z, sc = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.8, 4, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4a2b })
  );
  trunk.position.y = 2; trunk.castShadow = true;
  const leaves = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 7, 8),
    new THREE.MeshStandardMaterial({ color: 0x2f7d38 })
  );
  leaves.position.y = 7; leaves.castShadow = true;
  g.add(trunk, leaves);
  g.scale.setScalar(sc);
  g.position.set(x, 0, z);
  scene.add(g);
}

/* ----------------------------------------------- fountain (plaza landmark) */
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb9b4a6, roughness: 0.85 });
const waterMat = new THREE.MeshStandardMaterial({
  color: 0x3aa6d6, emissive: 0x1d6e96, emissiveIntensity: 0.25,
  transparent: true, opacity: 0.85, roughness: 0.2,
});
function makeFountain(cx, cz) {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.4, 0.6, 22), stoneMat);
  base.position.set(cx, 0.3, cz); base.castShadow = true; base.receiveShadow = true;
  const water = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.4, 22), waterMat);
  water.position.set(cx, 0.55, cz);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.55, 1.4, 12), stoneMat);
  pillar.position.set(cx, 1.0, cz); pillar.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.3, 18), waterMat);
  bowl.position.set(cx, 1.7, cz);
  scene.add(base, water, pillar, bowl);
  colliders.push({ x: cx, z: cz, hw: 4.4, hd: 4.4 });
}

// Central monument: stepped pedestal + neon-banded obelisk + glowing orb.
function makeMonument(cx, cz) {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 1.2, 24), stoneMat);
  base.position.set(cx, 0.6, cz); base.castShadow = true; base.receiveShadow = true;
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3), stoneMat);
  pedestal.position.set(cx, 2.7, cz); pedestal.castShadow = true;
  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.4, 18, 6), stoneMat);
  obelisk.position.set(cx, 13, cz); obelisk.castShadow = true;
  scene.add(base, pedestal, obelisk);
  for (const y of [6, 10, 14]) {
    const m = new THREE.MeshStandardMaterial({ color: 0x101014, emissive: 0x00f0ff, emissiveIntensity: 0 });
    neonMats.push(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.13, 8, 22), m);
    ring.rotation.x = Math.PI / 2; ring.position.set(cx, y, cz);
    scene.add(ring);
  }
  const orbMat = new THREE.MeshStandardMaterial({ color: 0x101014, emissive: 0xff2bd6, emissiveIntensity: 0.4 });
  neonMats.push(orbMat);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 18, 14), orbMat);
  orb.position.set(cx, 23, cz);
  scene.add(orb);
  colliders.push({ x: cx, z: cz, hw: 6, hd: 6 });
}
let monumentPlaced = false;

/* ------------------------------------------------ street lamps at corners */
const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.5, roughness: 0.6 });
export const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffdf7a, emissiveIntensity: 0.4 });
// withLight=false builds only the pole+glowing head (cheap geometry). A real
// point light is expensive (forward-rendered against every fragment), so those
// are reserved for a subset of lamps whose wide range still covers the gaps.
function makeLamp(x, z, withLight = true) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6, 8), lampPoleMat);
  pole.position.y = 3; pole.castShadow = true;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.7), lampHeadMat);
  head.position.y = 6;
  g.add(pole, head);
  g.position.set(x, 0, z);
  scene.add(g);

  if (!withLight) return;
  // Wide range + gentle decay so the pool of light reaches the road and
  // overlaps neighbouring lamps, making the street network readable at night.
  const lampLight = new THREE.PointLight(0xffdf7a, 0, 75, 1.4);
  lampLight.position.set(x, 6.2, z);
  scene.add(lampLight);
  lampLights.push(lampLight);
}

/* --------------------------------------------------- generate the blocks */
// Height zoning: a "downtown" factor t (1 at the centre, 0 at the edges)
// drives building height and reduces parks in the core.
const RIVER_GJ = 4;   // this row of blocks is the river (roads become bridges)
for (let gi = 0; gi < GN; gi++) {
  for (let gj = 0; gj < GN; gj++) {
    if (gj === RIVER_GJ) continue;                 // leave it open for water
    const x0 = lines[gi], x1 = lines[gi + 1];
    const z0 = lines[gj], z1 = lines[gj + 1];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const inner = BLOCK - ROAD_W;

    const dist = Math.hypot(cx, cz);
    const t = Math.max(0, 1 - dist / (HALF * 0.95));   // downtown intensity

    const pad = new THREE.Mesh(new THREE.PlaneGeometry(inner, inner), walkMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, 0.015, cz);
    pad.receiveShadow = true;
    scene.add(pad);

    const central = dist < BLOCK * 1.3;                // central plaza landmark
    const isPark = central || rnd() < (0.08 + (1 - t) * 0.16); // more parks toward the edge
    if (isPark) {
      const grass = new THREE.Mesh(
        new THREE.PlaneGeometry(inner - 2, inner - 2),
        new THREE.MeshStandardMaterial({ color: 0x4f9c46 })
      );
      grass.rotation.x = -Math.PI / 2;
      grass.position.set(cx, 0.02, cz);
      grass.receiveShadow = true;
      scene.add(grass);
      const nt = (central ? 2 : 3) + ((rnd() * 4) | 0);
      for (let k = 0; k < nt; k++) {
        makeTree(cx + rrange(-inner / 3, inner / 3), cz + rrange(-inner / 3, inner / 3), rrange(0.7, 1.1));
      }
      if (central && !monumentPlaced) { makeMonument(cx, cz); monumentPlaced = true; }
      else if (central) makeFountain(cx, cz);
    } else {
      // downtown favours single big towers; suburbs subdivide into smaller lots
      const single = t > 0.55 && rnd() < 0.55;
      const nx = single ? 1 : (rnd() < 0.55 ? 2 : 1);
      const nz = single ? 1 : (rnd() < 0.55 ? 2 : 1);
      const lot = inner - 6;
      const cellX = lot / nx, cellZ = lot / nz;
      const base = 9 + Math.pow(t, 1.7) * 125;          // taller toward downtown
      for (let bi = 0; bi < nx; bi++) {
        for (let bj = 0; bj < nz; bj++) {
          if (nx * nz > 1 && rnd() < 0.12) continue;     // occasional gap/plaza
          const bx = cx - lot / 2 + cellX * (bi + 0.5);
          const bz = cz - lot / 2 + cellZ * (bj + 0.5);
          const w = cellX * rrange(0.72, 0.92);
          const d = cellZ * rrange(0.72, 0.92);
          const h = Math.max(8, base * rrange(0.55, 1.15));
          makeBuilding(bx, bz, w, d, h);
        }
      }
    }
  }
}

// A lamp pole at every intersection so every street is visibly lined with
// lamps. To keep the light count affordable, a real point light is only added
// on every other intersection — its wide range covers the lamps in between.
for (let i = 0; i < lines.length; i++) {
  for (let j = 0; j < lines.length; j++) {
    const lit = (i % 2 === 0) && (j % 2 === 0);
    makeLamp(lines[i] + ROAD_W / 2 + 1.5, lines[j] + ROAD_W / 2 + 1.5, lit);
  }
}

/* ------------------------------------------------------- river + bridges */
// A water surface across the river row, sitting below road level so the
// vertical roads read as bridges. Railings line each bridge.
const RIVER_Z = (lines[RIVER_GJ] + lines[RIVER_GJ + 1]) / 2;
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(SPAN, BLOCK + ROAD_W),
  new THREE.MeshStandardMaterial({
    color: 0x2f7fb0, emissive: 0x14506f, emissiveIntensity: 0.15,
    transparent: true, opacity: 0.9, roughness: 0.15, metalness: 0.2,
  })
);
water.rotation.x = -Math.PI / 2;
water.position.set(0, -0.25, RIVER_Z);
water.receiveShadow = true;
scene.add(water);

const railMat = new THREE.MeshStandardMaterial({ color: 0x8a8f98, metalness: 0.5, roughness: 0.5 });
for (const c of lines) {
  for (const sx of [-(ROAD_W / 2 + 0.25), ROAD_W / 2 + 0.25]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.7, BLOCK + ROAD_W), railMat);
    rail.position.set(c + sx, 0.45, RIVER_Z);
    rail.castShadow = true;
    scene.add(rail);
  }
}
