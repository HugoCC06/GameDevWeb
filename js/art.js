// Diorama scenes for each game's key art. Rendered once to images by tools/render-art.html.
import {
  THREE, rng, fbm, noise, smooth, hash, makeTerrain, makeIsland, makePine, makeRoundTree, makePalm, makeRock,
  makeBoat, makeLighthouse, makeCloud, makeCrystal, makeSky, makeStars, makeSun, makeSea, dotTexture,
} from './lowpoly.js';

const C = (c) => new THREE.Color(c);
function glowPoints(count, r, spread, color, size = 0.25) {
  const pos = [];
  for (let i = 0; i < count; i++) pos.push((r() - 0.5) * spread.x, spread.y0 + r() * spread.y, (r() - 0.5) * spread.z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map: dotTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
}
function sunLightAt(scene, color, intensity, pos, span = 16) {
  const l = new THREE.DirectionalLight(color, intensity);
  l.position.copy(pos);
  l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048);
  Object.assign(l.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 80 });
  l.shadow.bias = -0.001;
  l.shadow.normalBias = 0.02;
  scene.add(l);
  return l;
}

// ---------- Gilded Islands ----------
function gilded() {
  const r = rng(21);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#ff9f7a', 45, 130);
  scene.add(makeSky({ zenith: '#2a1758', mid: '#8a4aa0', horizon: '#ffa47a' }));
  scene.add(makeStars(200, r, 0.75));
  const sun = makeSun(6, [2, 1.45, 0.75]);
  sun.position.set(-26, 7, -100);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight('#c9b6ff', '#ffa47a', 0.7));
  sunLightAt(scene, '#ffc78f', 2.8, new THREE.Vector3(-14, 12, -10));
  const rim = new THREE.DirectionalLight('#8f7bff', 0.9); rim.position.set(10, 6, 14); scene.add(rim);

  const island = makeIsland(7, 9.2, 46, 0.5);
  scene.add(island);
  const h = island.userData.heightFn;
  for (let i = 0, n = 0; i < 600 && n < 30; i++) {
    const a = r() * 6.28, rad = Math.sqrt(r()) * 6;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = h(x, z);
    if (y > 0.5 && y < 2.6) { const t = r() > 0.5 ? makePine(0.6 + r() * 0.5, r) : makeRoundTree(0.55 + r() * 0.4, r); t.position.set(x, y - 0.05, z); scene.add(t); n++; }
    else if (y > 0.05 && y < 0.45 && r() > 0.5) { const p = makePalm(0.8 + r() * 0.3); p.position.set(x, y - 0.05, z); p.rotation.y = r() * 6; scene.add(p); }
  }
  const lh = makeLighthouse();
  let best = { x: 3, z: 3, y: -1 };
  for (let i = 0; i < 300; i++) { const a = 0.3 + r() * 1.2, rad = 3 + r() * 2.5, x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = h(x, z); if (y > 0.5 && y < 1.8 && y > best.y) best = { x, z, y }; }
  lh.position.set(best.x, best.y - 0.1, best.z);
  lh.userData.beam.rotation.y = 2.2;
  scene.add(lh);
  const pk = island.userData.peak;
  const cr = makeCrystal(); cr.position.set(pk.x, pk.y + 1.6, pk.z); cr.userData.gem.rotation.y = 0.5;
  cr.add(new THREE.PointLight('#ffb347', 25, 10, 2));
  scene.add(cr);
  // Treasure chest on the beach
  const chest = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.4), new THREE.MeshStandardMaterial({ color: '#8a4a2a', flatShading: true }));
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 5, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#a85a32', flatShading: true }));
  lid.rotation.z = Math.PI / 2; lid.position.y = 0.17;
  const gold = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 0.6) }));
  gold.position.set(0, 0.3, 0);
  chest.add(box, lid, gold);
  chest.position.set(Math.cos(1.1) * 5.6, Math.max(h(Math.cos(1.1) * 5.6, Math.sin(1.1) * 5.6), 0) + 0.15, Math.sin(1.1) * 5.6);
  chest.rotation.y = 0.6;
  scene.add(chest);
  [[2.2, 4.4, -11, -5], [1.6, 8.8, 10, -8]].forEach(([rad, seed, x, z]) => {
    const m = makeIsland(rad, seed, 18, 0.55); m.position.set(x, 0, z); scene.add(m);
    const p = makePalm(1); const k = m.userData.peak; p.position.set(x + k.x, k.y, z + k.z); scene.add(p);
  });
  const sea = makeSea({ color: '#2a78c8', opacity: 0.86, size: 200, segs: 90 });
  sea.update(2.3);
  scene.add(sea.mesh);
  const boat = makeBoat(); boat.position.set(8.5, 0.05, 1.5); boat.rotation.y = 0.5; scene.add(boat);
  for (let i = 0; i < 7; i++) { const c = makeCloud(r); c.position.set(-50 + r() * 100, 6 + r() * 6, -40 - r() * 30); c.scale.setScalar(1.3 + r() * 1.3); scene.add(c); }
  scene.add(glowPoints(60, r, { x: 14, y: 5, y0: 0.5, z: 14 }, new THREE.Color(2.4, 1.8, 0.8), 0.22));
  return { scene, cam: [[14, 5.5, 15], [-0.5, 1.6, 0]], fov: 38, bloom: [0.6, 0.5, 0.9] };
}

// ---------- Project Summit ----------
function summit() {
  const r = rng(5);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#3a3a8a', 22, 85);
  scene.add(makeSky({ zenith: '#070722', mid: '#1f1f5e', horizon: '#4a4aa0' }));
  scene.add(makeStars(700, r, 0.3));
  const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.8), fog: false }));
  moon.position.set(22, 26, -90);
  scene.add(moon);
  scene.add(new THREE.HemisphereLight('#8fa0ff', '#2a1d55', 1.1));
  sunLightAt(scene, '#cfd8ff', 2.0, new THREE.Vector3(14, 20, -12), 22);
  const warm = new THREE.DirectionalLight('#ff9fd0', 0.6); warm.position.set(-14, 6, 12); scene.add(warm);

  const peakAt = (x, z, px, pz, ht, w) => ht * Math.max(0, 1 - Math.hypot(x - px, z - pz) / w);
  const heightFn = (x, z) => {
    let y = 0;
    y = Math.max(y, peakAt(x, z, 0, -4, 11, 9));
    y = Math.max(y, peakAt(x, z, -9, -9, 8, 8));
    y = Math.max(y, peakAt(x, z, 9, -10, 9, 8));
    y = Math.max(y, peakAt(x, z, -14, 1, 5, 7));
    y = Math.max(y, peakAt(x, z, 13, 1, 5.5, 7));
    return y + fbm(x * 0.3, z * 0.3) * 1.6 - 0.4;
  };
  const cols = { snow: C('#f4f2ff'), snow2: C('#dcd8ff'), rock: C('#6a5acd'), rock2: C('#5848b0'), grass: C('#3a7a8a'), grass2: C('#2f6a7a') };
  const terrain = makeTerrain({
    size: 50, segs: 64, seed: 3, heightFn, jitter: 0.6,
    colorFn: (h, i, slope) => {
      if (h > 6.5 && slope < 0.55) return hash(i, 1) > 0.5 ? cols.snow : cols.snow2;
      if (h > 2 || slope > 0.35) return hash(i, 2) > 0.5 ? cols.rock : cols.rock2;
      return hash(i, 3) > 0.5 ? cols.grass : cols.grass2;
    },
  });
  scene.add(terrain);
  // Glowing crystals on the slopes
  for (let i = 0; i < 22; i++) {
    const x = (r() - 0.5) * 26, z = -2 + (r() - 0.5) * 14, y = heightFn(x, z);
    if (y < 0.5) continue;
    if (r() > 0.6) continue;
    const c = makeCrystal('#8ff6ff', [0.25, 1.1, 1.5], 0.25 + r() * 0.35);
    c.position.set(x, y + 0.2, z);
    c.rotation.set((r() - 0.5) * 0.6, r() * 6, (r() - 0.5) * 0.6);
    scene.add(c);
    if (i % 4 === 0) { const l = new THREE.PointLight('#7fe9ff', 10, 6, 2); l.position.set(x, y + 0.8, z); scene.add(l); }
  }
  for (let i = 0, n = 0; i < 400 && n < 26; i++) {
    const x = (r() - 0.5) * 34, z = 2 + r() * 10, y = heightFn(x, z);
    if (y < 1.6) { const t = makePine(0.6 + r() * 0.5, r, ['#2f7a6a', '#3a8a7a', '#26655a']); t.position.set(x, y - 0.05, z); scene.add(t); n++; }
  }
  // Camp: tent + lantern
  const camp = new THREE.Group();
  const tent = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.9, 4), new THREE.MeshStandardMaterial({ color: '#ff7a59', flatShading: true }));
  tent.position.y = 0.45; tent.rotation.y = Math.PI / 4;
  const fire = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.6) }));
  fire.position.set(1, 0.18, 0.4);
  const fl = new THREE.PointLight('#ffa040', 14, 6, 2); fl.position.set(1, 0.6, 0.4);
  camp.add(tent, fire, fl);
  camp.position.set(3, heightFn(3, 5) - 0.05, 5);
  scene.add(camp);
  scene.add(glowPoints(160, r, { x: 40, y: 12, y0: 1, z: 20 }, new THREE.Color(1.4, 1.6, 2.4), 0.12));
  for (let i = 0; i < 6; i++) { const c = makeCloud(r, '#bfc4ff', '#4a4aa0'); c.position.set(-40 + r() * 80, 7 + r() * 5, -20 - r() * 25); c.scale.setScalar(1.4 + r()); scene.add(c); }
  return { scene, cam: [[2, 6, 21], [0, 4.4, -2]], fov: 46, bloom: [0.6, 0.5, 0.85] };
}

// ---------- Project Canopy ----------
function canopy() {
  const r = rng(13);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#9fe0b8', 16, 60);
  scene.add(makeSky({ zenith: '#2d7a8a', mid: '#6cc0a8', horizon: '#c8f0c0' }));
  const sun = makeSun(5, [3, 2.8, 1.6]); sun.position.set(10, 16, -70); scene.add(sun);
  scene.add(new THREE.HemisphereLight('#d8fff0', '#3a6a3a', 1.1));
  sunLightAt(scene, '#fff0c0', 2.6, new THREE.Vector3(8, 16, -10), 20);

  const heightFn = (x, z) => {
    const valley = Math.min(Math.abs(x + Math.sin(z * 0.25) * 2) * 0.35, 4.5);
    return valley + fbm(x * 0.2 + 3, z * 0.2) * 2.2 - 1.3;
  };
  const cols = { g1: C('#7fd36a'), g2: C('#5fbf5f'), g3: C('#9fdf6a'), dirt: C('#c9a06a'), rock: C('#7a8a7a') };
  const terrain = makeTerrain({
    size: 56, segs: 64, seed: 8, heightFn,
    colorFn: (h, i, slope) => (h < -0.2 ? cols.dirt : slope > 0.4 ? cols.rock : [cols.g1, cols.g2, cols.g3][Math.floor(hash(i, 4) * 3)]),
  });
  scene.add(terrain);
  // River
  const river = new THREE.Mesh(new THREE.PlaneGeometry(56, 56, 30, 30), new THREE.MeshStandardMaterial({ color: '#4fc3e8', flatShading: true, roughness: 0.3, transparent: true, opacity: 0.85 }));
  river.rotation.x = -Math.PI / 2; river.position.y = -0.35;
  { const p = river.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (hash(p.getX(i), p.getY(i)) - 0.5) * 0.12); river.geometry.computeVertexNormals(); }
  river.receiveShadow = true;
  scene.add(river);
  // Forest
  for (let i = 0, n = 0; i < 2000 && n < 170; i++) {
    const x = (r() - 0.5) * 50, z = -26 + r() * 40, y = heightFn(x, z);
    if (y < 0.1) continue;
    const t = r() > 0.4 ? makePine(0.8 + r() * 0.9, r, ['#3fae6c', '#2f8f5b', '#4fbf7a']) : makeRoundTree(0.8 + r() * 0.8, r);
    t.position.set(x, y - 0.05, z); t.rotation.y = r() * 6; scene.add(t); n++;
  }
  // Ancient tree
  const big = makeRoundTree(3.4, r, ['#ffb347']);
  big.position.set(-1.5, heightFn(-1.5, 2), 2);
  scene.add(big);
  // Glowing mushrooms
  for (let i = 0; i < 14; i++) {
    const x = -3 + r() * 6, z = r() * 6, y = heightFn(x, z);
    if (y < 0) continue;
    const m = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25, 5), new THREE.MeshStandardMaterial({ color: '#fff0e0', flatShading: true }));
    stem.position.y = 0.12;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.14, 6), new THREE.MeshStandardMaterial({ color: '#ff5a7a', emissive: '#ff3a6a', emissiveIntensity: 0.6, flatShading: true }));
    cap.position.y = 0.3;
    m.add(stem, cap);
    m.position.set(x, y, z); m.scale.setScalar(1 + r());
    scene.add(m);
  }
  // Little critter
  const critter = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshStandardMaterial({ color: '#ff9a4a', flatShading: true }));
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 3), body.material); earL.position.set(-0.12, 0.3, 0);
  const earR = earL.clone(); earR.position.x = 0.12;
  critter.add(body, earL, earR);
  critter.position.set(1.8, heightFn(1.8, 6) + 0.28, 6);
  critter.rotation.y = -0.5;
  scene.add(critter);
  scene.add(glowPoints(140, r, { x: 26, y: 5, y0: 0.3, z: 20 }, new THREE.Color(2.4, 2.6, 0.8), 0.18));
  // Sunbeams
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.6 + r(), 30), new THREE.MeshBasicMaterial({ color: '#fff6c0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(-6 + i * 4, 8, -4 - r() * 6); beam.rotation.z = 0.35; scene.add(beam);
  }
  return { scene, cam: [[3, 7.5, 18], [-0.5, 2.6, 0]], fov: 46, bloom: [0.6, 0.6, 0.85] };
}

// ---------- Classified ----------
function secret() {
  const r = rng(99);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#3a0f2a', 8, 42);
  scene.add(makeSky({ zenith: '#0a0412', mid: '#2a0a22', horizon: '#5a1630' }));
  scene.add(new THREE.HemisphereLight('#8a3a6a', '#1a0612', 0.8));
  const key = sunLightAt(scene, '#ff6a6a', 1.6, new THREE.Vector3(-8, 10, 6), 14);
  const ground = makeTerrain({
    size: 50, segs: 48, seed: 4, heightFn: (x, z) => fbm(x * 0.15, z * 0.15) * 2.2 - 1 + smooth(6, 22, Math.hypot(x, z)) * 3,
    colorFn: (h, i) => (hash(i, 9) > 0.5 ? C('#3a1630') : C('#2e1028')),
  });
  scene.add(ground);
  // Monolith
  const mono = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 7, 5), new THREE.MeshStandardMaterial({ color: '#1c0b1c', flatShading: true, roughness: 0.6, metalness: 0.3 }));
  mono.position.set(0, 3, 0); mono.rotation.y = 0.3; mono.castShadow = true;
  scene.add(mono);
  const sigilShape = new THREE.Shape(); sigilShape.moveTo(0, 0.7); sigilShape.lineTo(0.6, -0.35); sigilShape.lineTo(-0.6, -0.35); sigilShape.closePath();
  const hole = new THREE.Path(); hole.moveTo(0, 0.35); hole.lineTo(-0.3, -0.18); hole.lineTo(0.3, -0.18); hole.closePath(); sigilShape.holes.push(hole);
  const sigil = new THREE.Mesh(new THREE.ShapeGeometry(sigilShape), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.4, 0.9) }));
  sigil.position.set(0.25, 3.8, 1.08); sigil.rotation.y = 0.3;
  scene.add(sigil);
  const glow = new THREE.PointLight('#ff4a5a', 40, 14, 2); glow.position.set(0.4, 3.8, 2.4); scene.add(glow);
  // Floating shards
  for (let i = 0; i < 18; i++) {
    const s = makeRock(0.3 + r() * 0.8, '#4a1a3a', r);
    const a = r() * 6.28, rad = 2.5 + r() * 6;
    s.position.set(Math.cos(a) * rad, 1.5 + r() * 6, Math.sin(a) * rad - 2);
    s.rotation.set(r() * 3, r() * 3, r() * 3);
    scene.add(s);
  }
  // Ring of standing stones
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.28;
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6 + r() * 1.4, 0.4), new THREE.MeshStandardMaterial({ color: '#2a0e22', flatShading: true }));
    st.position.set(Math.cos(a) * 6, 0.4, Math.sin(a) * 6); st.rotation.set((r() - 0.5) * 0.3, -a, (r() - 0.5) * 0.3);
    st.castShadow = true; scene.add(st);
  }
  scene.add(glowPoints(200, r, { x: 20, y: 10, y0: 0, z: 20 }, new THREE.Color(3, 1.2, 0.6), 0.14));
  return { scene, cam: [[0, 3.2, 13.5], [0, 3.4, 0]], fov: 48, bloom: [1.0, 0.7, 0.7] };
}

export const SCENES = { gilded, summit, canopy, secret };
