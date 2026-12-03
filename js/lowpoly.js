// Shared low poly building blocks: noise, terrain, props, sky, bloom.
import * as THREE from 'three';
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js';

export { THREE };

// ---------- deterministic randomness ----------
export function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4) {
  let t = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { t += noise(x * f, y * f) * a; a *= 0.5; f *= 2; }
  return t;
}
export const smooth = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };
const C = (c) => new THREE.Color(c);

// ---------- terrain ----------
// heightFn(x, z) -> y ; colorFn(avgHeight, faceIndex, slope) -> THREE.Color
export function makeTerrain({ size, segs, heightFn, colorFn, jitter = 0.7, seed = 1, rough = 0.9 }) {
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, step = size / segs;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i);
    x += (hash(x + seed, z) - 0.5) * step * jitter;
    z += (hash(z - seed, x) - 0.5) * step * jitter;
    pos.setXYZ(i, x, heightFn(x, z), z);
  }
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  const p = flat.attributes.position, n = flat.attributes.normal;
  const colors = new Float32Array(p.count * 3);
  let peak = new THREE.Vector3(0, -1e9, 0);
  for (let i = 0; i < p.count; i += 3) {
    const h = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const c = colorFn(h, i / 3, 1 - n.getY(i)).clone();
    c.offsetHSL(0, 0, (hash(i * 0.37, seed) - 0.5) * 0.05);
    for (let k = 0; k < 3; k++) {
      colors.set([c.r, c.g, c.b], (i + k) * 3);
      if (p.getY(i + k) > peak.y) peak.set(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
    }
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: rough }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.peak = peak;
  mesh.userData.heightFn = heightFn;
  return mesh;
}

export function islandHeightFn(radius, seed, tall = 0.5) {
  return (x, z) => {
    const r = Math.hypot(x, z);
    const fall = 1 - smooth(radius * 0.25, radius, r);
    const n = fbm(x * 0.16 + seed, z * 0.16 - seed);
    return (n * 1.1 + 0.3) * fall * radius * tall - 1.6 + fall * 0.4 - smooth(radius * 0.85, radius * 1.15, r) * 3;
  };
}

const ISLAND = { sand: C('#ffd27a'), sand2: C('#f6bf5e'), grass: C('#6fd08c'), grass2: C('#4fb877'), rock: C('#c98f6b'), cliff: C('#a8705a'), peak: C('#ffe9c2'), shallow: C('#4fb8c8'), deep: C('#1d5c9e') };
export function makeIsland(radius, seed, segs = 44, tall = 0.5) {
  const top = radius * tall;
  return makeTerrain({
    size: radius * 2.4, segs, seed,
    heightFn: islandHeightFn(radius, seed, tall),
    colorFn: (h, i, slope) => {
      const t = h / top;
      if (h < -0.6) return ISLAND.deep;
      if (h < -0.15) return ISLAND.shallow;
      if (h < 0.3) return hash(i, seed) > 0.5 ? ISLAND.sand : ISLAND.sand2;
      if (slope > 0.45 && t > 0.25) return ISLAND.cliff;
      if (t < 0.55) return hash(i, seed) > 0.5 ? ISLAND.grass : ISLAND.grass2;
      if (t < 0.8) return ISLAND.rock;
      return ISLAND.peak;
    },
  });
}

// ---------- props ----------
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });
const shadowed = (g) => { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; };

export function makePine(scale = 1, r = Math.random, colors = ['#4fb877', '#6fd08c', '#3e9e68']) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 5), std('#7a4a3a'));
  trunk.position.y = 0.3;
  g.add(trunk);
  const mat = std(colors[Math.floor(r() * colors.length)]);
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55 - i * 0.13, 0.7, 6), mat);
    cone.position.y = 0.75 + i * 0.38;
    cone.rotation.y = r() * Math.PI;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return shadowed(g);
}

export function makeRoundTree(scale = 1, r = Math.random, colors = ['#7fd36a', '#5fbf5f', '#a6dd6a']) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.8, 5), std('#80503a'));
  trunk.position.y = 0.4;
  g.add(trunk);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), std(colors[Math.floor(r() * colors.length)]));
  crown.position.y = 1.15;
  crown.scale.y = 1.15;
  crown.rotation.set(r(), r(), r());
  g.add(crown);
  g.scale.setScalar(scale);
  return shadowed(g);
}

export function makePalm(scale = 1) {
  const g = new THREE.Group();
  const trunkMat = std('#a0673f');
  let y = 0, x = 0;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.32, 5), trunkMat);
    x += 0.05 * i;
    seg.position.set(x, y + 0.16, 0);
    seg.rotation.z = -0.12 * i;
    g.add(seg);
    y += 0.3;
  }
  const leafMat = std('#5fc77f', { side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.1, 3), leafMat);
    leaf.scale.set(1, 1, 0.25);
    leaf.position.set(x + 0.1, y + 0.05, 0);
    leaf.rotation.y = (i / 6) * Math.PI * 2;
    leaf.rotateX(1.25);
    leaf.translateY(0.5);
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return shadowed(g);
}

export function makeRock(scale = 1, color = '#b58a74', r = Math.random) {
  const geo = new THREE.DodecahedronGeometry(0.4, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * (0.8 + r() * 0.4), pos.getY(i) * 0.7, pos.getZ(i) * (0.8 + r() * 0.4));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, std(color));
  m.scale.setScalar(scale);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function makeBoat() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.9, 0.25); s.lineTo(1.1, 0.25); s.lineTo(0.7, -0.2); s.lineTo(-0.7, -0.2); s.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false });
  hullGeo.translate(0, 0, -0.3);
  g.add(new THREE.Mesh(hullGeo, std('#e85d75')));
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.5), std('#c98a5a'));
  deck.position.y = 0.26;
  g.add(deck);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 4), std('#5a3a2a'));
  mast.position.y = 1.1;
  g.add(mast);
  const ss = new THREE.Shape();
  ss.moveTo(0, 0); ss.lineTo(0, 1.4); ss.lineTo(0.95, 0); ss.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(ss), std('#fff4e0', { side: THREE.DoubleSide }));
  sail.position.set(0.06, 0.4, 0);
  g.add(sail);
  const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.2, 1) }));
  lamp.position.set(-0.8, 0.5, 0);
  g.add(lamp);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 3), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
  flag.rotation.z = -Math.PI / 2;
  flag.position.set(0.18, 1.95, 0);
  g.add(flag);
  return shadowed(g);
}

export function makeLighthouse() {
  const g = new THREE.Group();
  const red = std('#e85d75'), white = std('#fff1e0');
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.34 - (i + 1) * 0.04, 0.34 - i * 0.04, 0.45, 8), i % 2 ? white : red);
    seg.position.y = 0.225 + i * 0.45;
    g.add(seg);
  }
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 8), std('#3b2a6b'));
  deck.position.y = 1.83;
  g.add(deck);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.2) }));
  lamp.position.y = 2;
  g.add(lamp);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.32, 8), red);
  roof.position.y = 2.29;
  g.add(roof);
  // Rotating light beam
  const beamGeo = new THREE.ConeGeometry(0.9, 7, 12, 1, true);
  beamGeo.translate(0, -3.5, 0);
  beamGeo.rotateZ(Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#ffe7a0', transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.y = 2;
  beam.visible = false; // kept for scenes that want it; additive cones read as solid on some GPUs
  g.add(beam);
  g.userData.beam = beam;
  const light = new THREE.PointLight('#ffcf80', 8, 6, 2);
  light.position.y = 2;
  g.add(light);
  shadowed(g);
  beam.castShadow = false;
  return g;
}

export function makeCloud(r = Math.random, color = '#fff0ea', emissive = '#ff9a8a') {
  const g = new THREE.Group();
  const mat = std(color, { emissive, emissiveIntensity: 0.18, roughness: 1 });
  const n = 3 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const s = 0.7 + r() * 0.7 + (i > 0 && i < n - 1 ? 0.35 : 0);
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), mat);
    puff.position.set(i * 1.05 - n * 0.5, (i > 0 && i < n - 1 ? 0.3 : 0) + r() * 0.2, r() * 0.6);
    puff.scale.y = 0.75;
    puff.rotation.set(r(), r(), r());
    g.add(puff);
  }
  return g;
}

export function makeCrystal(color = '#ffcf4a', glow = [3, 2, 0.6], size = 0.75) {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(size, 0),
    new THREE.MeshStandardMaterial({ color, emissive: new THREE.Color(...glow), emissiveIntensity: 0.55, metalness: 0.3, roughness: 0.2, flatShading: true })
  );
  gem.scale.y = 1.5;
  g.add(gem);
  g.userData.gem = gem;
  return g;
}

// ---------- sky ----------
export function makeSky({ zenith, mid, horizon, radius = 200 }) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { zenith: { value: C(zenith) }, mid: { value: C(mid) }, horizon: { value: C(horizon) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 zenith; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP;
        void main(){ float h = max(vP.y, 0.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.2, h));
          c = mix(c, zenith, smoothstep(0.2, 0.65, h));
          gl_FragColor = vec4(c, 1.0); }`,
    })
  );
}

export function makeStars(count = 400, r = Math.random, minElev = 0.55) {
  const geo = new THREE.BufferGeometry();
  const pos = [];
  for (let i = 0; i < count; i++) {
    const th = r() * Math.PI * 2, ph = minElev + r() * (1.5 - minElev);
    pos.push(Math.cos(th) * Math.cos(ph) * 180, Math.sin(ph) * 180, Math.sin(th) * Math.cos(ph) * 180);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.8, fog: false, transparent: true, opacity: 0.8, sizeAttenuation: true }));
}

// Glowing low poly sun: bright core + a few soft facet halos
export function makeSun(radius = 8, core = [3.2, 2.3, 1.1]) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(...core), fog: false })));
  for (let i = 0; i < 2; i++) {
    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(radius * (1.6 + i * 0.9), 6),
      new THREE.MeshBasicMaterial({ color: '#ffb36b', transparent: true, opacity: 0.14 - i * 0.05, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    halo.position.z = -1 - i;
    halo.rotation.z = i * 0.5;
    g.add(halo);
  }
  return g;
}

// Glowing particle sprites (soft round texture so bloom looks nice)
let dotTex;
export function dotTexture() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

// ---------- renderer + bloom ----------
export function makeRenderer(canvas, { alpha = false, preserve = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance', preserveDrawingBuffer: preserve });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  return renderer;
}

export function makeComposer(renderer, scene, camera, { strength = 0.7, radius = 0.55, threshold = 0.82 } = {}) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), strength, radius, threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return { composer, bloom };
}

// Faceted animated sea
export function makeSea({ size = 150, segs = 70, color = '#3a8fd6', opacity = 0.84 } = {}) {
  const idx = new THREE.PlaneGeometry(size, size, segs, segs);
  idx.rotateX(-Math.PI / 2);
  const p = idx.attributes.position, st = size / segs;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setX(i, x + (hash(x, z) - 0.5) * st * 0.8);
    p.setZ(i, z + (hash(z, x) - 0.5) * st * 0.8);
  }
  const geo = idx.toNonIndexed();
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.95, metalness: 0, transparent: true, opacity }));
  mesh.receiveShadow = true;
  // Deep seabed so the translucent water reads as blue, not sky
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: '#123a7a' }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -3.5;
  mesh.add(bed);
  const wave = (x, z, t) => Math.sin(x * 0.28 + t * 1.1) * 0.2 + Math.cos(z * 0.33 + t * 0.9) * 0.18 + Math.sin((x + z) * 0.6 + t * 1.7) * 0.07;
  const update = (t) => {
    const a = pos.array;
    for (let i = 0; i < a.length; i += 3) a[i + 1] = wave(base[i], base[i + 2], t);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
  update(0);
  return { mesh, wave, update };
}
