// Builds a low, wide sports-car mesh group. Used for the player and traffic.
// Returns a THREE.Group with:
//   userData.wheels  – [frontL, frontR, rearL, rearR] (front two steer)
//   userData.headMat – headlight material (brightened by day/night)

import * as THREE from 'three';

export function buildCar(color = 0x16e0c0) {  // Sakana teal

  const car = new THREE.Group();

  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.2, emissive: color, emissiveIntensity: 0.08 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x050a12, metalness: 0.6, roughness: 0.1 });
  const trim  = new THREE.MeshStandardMaterial({ color: 0x0d1520, metalness: 0.5, roughness: 0.4 });


  // wide, low chassis
  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.45, 4.6), paint);
  lower.position.y = 0.5; lower.castShadow = true; car.add(lower);

  // body waistline (slightly narrower, sits on the chassis)
  const mid = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.4, 3.7), paint);
  mid.position.set(0, 0.85, -0.1); mid.castShadow = true; car.add(mid);

  // long low hood, tilted down at the nose
  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.28, 1.8), paint);
  hood.position.set(0, 0.84, 1.5); hood.rotation.x = -0.11; hood.castShadow = true; car.add(hood);

  // short rear deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.3, 1.2), paint);
  deck.position.set(0, 0.9, -1.7); deck.rotation.x = 0.07; deck.castShadow = true; car.add(deck);

  // low cabin canopy
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.48, 2.0), glass);
  cabin.position.set(0, 1.2, -0.15); cabin.castShadow = true; car.add(cabin);

  // raked windshield + rear glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.62, 0.1), glass);
  windshield.position.set(0, 1.18, 0.9); windshield.rotation.x = -0.62; car.add(windshield);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.55, 0.1), glass);
  rearGlass.position.set(0, 1.18, -1.18); rearGlass.rotation.x = 0.6; car.add(rearGlass);

  // rear wing on two supports
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.52), trim);
  wing.position.set(0, 1.18, -2.2); wing.castShadow = true; car.add(wing);
  for (const dx of [-0.85, 0.85]) {
    const support = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.32, 0.12), trim);
    support.position.set(dx, 1.0, -2.15); car.add(support);
  }

  // sleek headlights — teal glow matching Sakana brand
  const headMat = new THREE.MeshStandardMaterial({ color: 0x16e0c0, emissive: 0x16e0c0, emissiveIntensity: 2.5 });
  for (const dx of [-0.72, 0.72]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.12), headMat);
    light.position.set(dx, 0.78, 2.36); car.add(light);
  }
  // purple taillight strip
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0x7c3aed, emissiveIntensity: 2.0 });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.1), tailMat);
  tail.position.set(0, 0.82, -2.32); car.add(tail);


  // wheels: a tire + a shiny hub, grouped so the game can spin (x) and steer (y)
  const tireGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.42, 18);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x060b12, roughness: 0.9 });
  const hubGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.44, 8);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x16e0c0, metalness: 0.9, roughness: 0.15, emissive: 0x16e0c0, emissiveIntensity: 0.4 });

  const wheels = [];
  const offs = [[-1.16, 1.5], [1.16, 1.5], [-1.16, -1.5], [1.16, -1.5]]; // FL FR RL RR
  for (const [dx, dz] of offs) {
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.rotation.z = Math.PI / 2;
    wheel.add(tire, hub);
    wheel.position.set(dx, 0.55, dz);
    car.add(wheel);
    wheels.push(wheel);
  }

  car.userData.wheels = wheels;
  car.userData.headMat = headMat;
  return car;
}
