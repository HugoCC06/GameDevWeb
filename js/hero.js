// Real-time low poly hero scene: a golden island at sunset, a faceted sea,
// a little sailboat, drifting clouds and a floating "gilded" crystal.
import * as THREE from '../vendor/three.module.min.js';

const PALETTE = {
  zenith: new THREE.Color('#120d2b'),
  mid: new THREE.Color('#5b3489'),
  horizon: new THREE.Color('#ff8f6b'),
  sea: new THREE.Color('#2b6fb3'),
  sand: new THREE.Color('#ffcf73'),
  grass: new THREE.Color('#5fbf7f'),
  grass2: new THREE.Color('#3f9a62'),
  rock: new THREE.Color('#8a6aa8'),
  peak: new THREE.Color('#ffe7b0'),
};

// ---------- tiny deterministic noise ----------
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y) {
  let total = 0, amp = 0.5, freq = 1;
  for (let i = 0; i < 4; i++) { total += noise(x * freq, y * freq) * amp; amp *= 0.5; freq *= 2; }
  return total;
}
const smooth = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };

// ---------- builders ----------
function islandHeight(x, z, radius, seed) {
  const r = Math.hypot(x, z);
  const fall = 1 - smooth(radius * 0.25, radius, r);
  const n = fbm(x * 0.16 + seed, z * 0.16 - seed);
  return (n * 1.1 + 0.3) * fall * radius * 0.5 - 1.6 + fall * 0.4;
}

function makeIsland(radius, seed, segs = 44) {
  const size = radius * 2.4;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const step = size / segs;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i);
    x += (hash(x + seed, z) - 0.5) * step * 0.7;
    z += (hash(z - seed, x) - 0.5) * step * 0.7;
    pos.setXYZ(i, x, islandHeight(x, z, radius, seed), z);
  }
  const flat = geo.toNonIndexed();
  const p = flat.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  let peak = new THREE.Vector3(0, -99, 0);
  for (let i = 0; i < p.count; i += 3) {
    const h = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    const top = radius * 0.5;
    const t = h / top;
    if (h < 0.35) c.copy(PALETTE.sand);
    else if (t < 0.45) c.copy(hash(i, seed) > 0.5 ? PALETTE.grass : PALETTE.grass2);
    else if (t < 0.75) c.copy(PALETTE.rock);
    else c.copy(PALETTE.peak);
    c.offsetHSL(0, 0, (hash(i * 0.37, seed) - 0.5) * 0.06);
    for (let k = 0; k < 3; k++) {
      colors.set([c.r, c.g, c.b], (i + k) * 3);
      if (p.getY(i + k) > peak.y) peak.set(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
    }
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  flat.computeVertexNormals();
  const mesh = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.peak = peak;
  return mesh;
}

function makeTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.6, 5),
    new THREE.MeshStandardMaterial({ color: '#7a4a3a', flatShading: true })
  );
  trunk.position.y = 0.3;
  g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: Math.random() > 0.5 ? '#4fb877' : '#7fe0a0', flatShading: true });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55 - i * 0.13, 0.7, 6), leafMat);
    cone.position.y = 0.75 + i * 0.38;
    cone.rotation.y = Math.random() * Math.PI;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

function makePalm(scale = 1) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#a0673f', flatShading: true });
  let y = 0, x = 0;
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.32, 5), trunkMat);
    x += 0.05 * i;
    seg.position.set(x, y + 0.16, 0);
    seg.rotation.z = -0.12 * i;
    g.add(seg);
    y += 0.3;
  }
  const leafMat = new THREE.MeshStandardMaterial({ color: '#5fbf7f', flatShading: true, side: THREE.DoubleSide });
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
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function makeRock(scale = 1) {
  const geo = new THREE.DodecahedronGeometry(0.4, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, pos.getX(i) * (0.8 + Math.random() * 0.4), pos.getY(i) * 0.7, pos.getZ(i) * (0.8 + Math.random() * 0.4));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#7c6198', flatShading: true }));
  m.scale.setScalar(scale);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function makeBoat() {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.9, 0.25);
  hullShape.lineTo(1.1, 0.25);
  hullShape.lineTo(0.7, -0.2);
  hullShape.lineTo(-0.7, -0.2);
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.6, bevelEnabled: false });
  hullGeo.translate(0, 0, -0.3);
  const hull = new THREE.Mesh(hullGeo, new THREE.MeshStandardMaterial({ color: '#e85d75', flatShading: true }));
  g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 4), new THREE.MeshStandardMaterial({ color: '#5a3a2a' }));
  mast.position.y = 1.1;
  g.add(mast);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0); sailShape.lineTo(0, 1.4); sailShape.lineTo(0.95, 0); sailShape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), new THREE.MeshStandardMaterial({ color: '#fff4e0', side: THREE.DoubleSide, flatShading: true }));
  sail.position.set(0.06, 0.4, 0);
  g.add(sail);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 3), new THREE.MeshBasicMaterial({ color: '#ffb347' }));
  flag.rotation.z = -Math.PI / 2;
  flag.position.set(0.18, 1.95, 0);
  g.add(flag);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function makeCloud() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffe3ea', flatShading: true, emissive: '#6a3d8f', emissiveIntensity: 0.25 });
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 + Math.random() * 0.8, 0), mat);
    puff.position.set(i * 1.1 - n * 0.5, Math.random() * 0.5, Math.random() * 0.8);
    puff.scale.y = 0.7;
    g.add(puff);
  }
  return g;
}

// ---------- scene ----------
export function initHero(canvas, { onReady } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(PALETTE.horizon, 30, 110);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
  const camBase = new THREE.Vector3(0, 6.5, 24);
  const lookAt = new THREE.Vector3(0, 2.2, 0);

  // Sky dome with vertical gradient (matches fog at the horizon)
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(200, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { zenith: { value: PALETTE.zenith }, mid: { value: PALETTE.mid }, horizon: { value: PALETTE.horizon } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 zenith; uniform vec3 mid; uniform vec3 horizon; varying vec3 vP;
        void main(){ float h = max(vP.y, 0.0);
          vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
          c = mix(c, zenith, smoothstep(0.18, 0.6, h));
          gl_FragColor = vec4(c, 1.0); }`,
    })
  );
  scene.add(sky);

  // Stars
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 400; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.random() * 0.8 + 0.6;
    starPos.push(Math.cos(th) * Math.cos(ph) * 180, Math.sin(ph) * 180, Math.sin(th) * Math.cos(ph) * 180);
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.9, fog: false, transparent: true, opacity: 0.8 }));
  scene.add(stars);

  // Sun
  const sunGroup = new THREE.Group();
  sunGroup.position.set(40, 6, -110);
  const sun = new THREE.Mesh(new THREE.IcosahedronGeometry(9, 0), new THREE.MeshBasicMaterial({ color: '#ffe08a', fog: false, toneMapped: false }));
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(13, 0), new THREE.MeshBasicMaterial({ color: '#ffb347', fog: false, transparent: true, opacity: 0.3, toneMapped: false }));
  sunGroup.add(sun, halo);
  scene.add(sunGroup);

  // Lights
  scene.add(new THREE.HemisphereLight('#b9a3ff', '#ff9a6b', 0.9));
  const sunLight = new THREE.DirectionalLight('#ffc48a', 2.4);
  sunLight.position.set(14, 16, -16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  Object.assign(sunLight.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
  sunLight.shadow.bias = -0.0015;
  scene.add(sunLight);
  const rim = new THREE.DirectionalLight('#7a6bff', 0.8);
  rim.position.set(12, 6, 14);
  scene.add(rim);

  // World group (rotates slowly)
  const world = new THREE.Group();
  scene.add(world);

  const island = makeIsland(9, 3.7);
  world.add(island);

  // Satellite islets
  const islets = [
    { r: 3.2, seed: 11.1, x: -15, z: -6 },
    { r: 2.4, seed: 27.4, x: 14, z: -9 },
    { r: 1.8, seed: 5.9, x: 11, z: 6 },
  ];
  islets.forEach(({ r, seed, x, z }) => {
    const m = makeIsland(r, seed, 20);
    m.position.set(x, 0, z);
    world.add(m);
    const palm = makePalm(0.9 + Math.random() * 0.4);
    const pk = m.userData.peak;
    palm.position.set(x + pk.x, pk.y - 0.05, z + pk.z);
    world.add(palm);
  });

  // Scatter trees & rocks on the main island
  for (let i = 0, placed = 0; i < 400 && placed < 34; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 7.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = islandHeight(x, z, 9, 3.7);
    if (h > 0.5 && h < 3.6) {
      const t = makeTree(0.7 + Math.random() * 0.6);
      t.position.set(x, h - 0.05, z);
      world.add(t);
      placed++;
    } else if (h > 0.1 && h <= 0.5 && Math.random() > 0.6) {
      const p = makePalm(0.8 + Math.random() * 0.3);
      p.position.set(x, h - 0.05, z);
      p.rotation.y = Math.random() * Math.PI * 2;
      world.add(p);
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const rock = makeRock(0.5 + Math.random() * 0.9);
    rock.position.set(x, Math.max(islandHeight(x, z, 9, 3.7), -0.3), z);
    rock.rotation.y = Math.random() * 6;
    world.add(rock);
  }

  // Gilded crystal floating over the peak
  const peak = island.userData.peak;
  const crystal = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshStandardMaterial({ color: '#ffcf4a', emissive: '#ff9a2a', emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.25, flatShading: true })
  );
  gem.scale.y = 1.5;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.04, 4, 24), new THREE.MeshBasicMaterial({ color: '#ffe7b0', transparent: true, opacity: 0.7 }));
  ring.rotation.x = Math.PI / 2;
  crystal.add(gem, ring);
  crystal.position.set(peak.x, peak.y + 1.9, peak.z);
  const gemLight = new THREE.PointLight('#ffb347', 25, 12, 2);
  crystal.add(gemLight);
  world.add(crystal);

  // Sparkles around the crystal
  const sparkCount = 90;
  const sparkGeo = new THREE.BufferGeometry();
  const sparkBase = new Float32Array(sparkCount * 4);
  const sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) sparkBase.set([Math.random() * Math.PI * 2, 1.5 + Math.random() * 5, Math.random() * 5, 0.2 + Math.random() * 0.6], i * 4);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: '#ffe08a', size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  world.add(sparks);

  // Ocean: faceted, animated on the CPU
  const SEA = 150, SEGS = 70;
  const seaGeoIdx = new THREE.PlaneGeometry(SEA, SEA, SEGS, SEGS);
  seaGeoIdx.rotateX(-Math.PI / 2);
  {
    const p = seaGeoIdx.attributes.position, st = SEA / SEGS;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setX(i, x + (hash(x, z) - 0.5) * st * 0.8);
      p.setZ(i, z + (hash(z, x) - 0.5) * st * 0.8);
    }
  }
  const seaGeo = seaGeoIdx.toNonIndexed();
  const seaPos = seaGeo.attributes.position;
  const seaBase = Float32Array.from(seaPos.array);
  const sea = new THREE.Mesh(seaGeo, new THREE.MeshStandardMaterial({ color: PALETTE.sea, flatShading: true, roughness: 0.75, metalness: 0, transparent: true, opacity: 0.9 }));
  sea.receiveShadow = true;
  scene.add(sea);
  const wave = (x, z, t) => Math.sin(x * 0.28 + t * 1.1) * 0.22 + Math.cos(z * 0.33 + t * 0.9) * 0.2 + Math.sin((x + z) * 0.6 + t * 1.7) * 0.07;

  // Boat
  const boat = makeBoat();
  boat.scale.setScalar(0.9);
  scene.add(boat);

  // Clouds
  const clouds = [];
  for (let i = 0; i < 9; i++) {
    const c = makeCloud();
    c.position.set(-60 + Math.random() * 120, 13 + Math.random() * 8, -40 - Math.random() * 40);
    c.scale.setScalar(1 + Math.random() * 1.4);
    c.userData.speed = 0.4 + Math.random() * 0.6;
    scene.add(c);
    clouds.push(c);
  }

  // Birds (little low poly chevrons)
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: '#2a1d55', side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group();
    const wingGeo = new THREE.BufferGeometry();
    wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.6, 0, 0.15, 0, 0, 0.35], 3));
    const wl = new THREE.Mesh(wingGeo, birdMat), wr = new THREE.Mesh(wingGeo, birdMat);
    wr.scale.x = -1;
    b.add(wl, wr);
    b.userData = { wl, wr, r: 10 + Math.random() * 6, h: 7 + Math.random() * 3, off: Math.random() * 6, sp: 0.15 + Math.random() * 0.1 };
    scene.add(b);
    birds.push(b);
  }

  // ---------- interaction ----------
  const mouse = new THREE.Vector2(), mouseTarget = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => {
    mouseTarget.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  }, { passive: true });

  let scrollY = 0;
  window.addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Pull back on narrow screens so the island fits
    camera.fov = w / h < 1 ? 60 : 45;
    camera.updateProjectionMatrix();
    // Shift the island right on wide screens so it sits beside the headline
    world.userData.offsetX = w > 1200 ? 7 : w > 900 ? 5 : 0;
    world.userData.lookY = w / h < 1 ? -3.2 : 2.2;
  }
  window.addEventListener('resize', resize);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 }).observe(canvas);

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  let intro = 0, readyFired = false;

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime * (reduceMotion ? 0.2 : 1);
    intro = Math.min(intro + dt * 0.45, 1);
    const ease = 1 - Math.pow(1 - intro, 3);

    mouse.lerp(mouseTarget, 0.05);

    // Ocean
    const arr = seaPos.array;
    for (let i = 0; i < arr.length; i += 3) arr[i + 1] = wave(seaBase[i], seaBase[i + 2], t);
    seaPos.needsUpdate = true;
    seaGeo.computeVertexNormals();

    // World motion
    const ox = world.userData.offsetX || 0;
    world.position.x = ox;
    world.rotation.y = t * 0.04 + mouse.x * 0.15;
    crystal.position.y = peak.y + 1.9 + Math.sin(t * 1.6) * 0.3;
    gem.rotation.y = t * 1.2;
    ring.rotation.z = t * 0.8;
    ring.rotation.x = Math.PI / 2 + Math.sin(t) * 0.25;

    for (let i = 0; i < sparkCount; i++) {
      const a = sparkBase[i * 4] + t * sparkBase[i * 4 + 3];
      const r = sparkBase[i * 4 + 1];
      sparkPos[i * 3] = crystal.position.x + Math.cos(a) * r;
      sparkPos[i * 3 + 1] = crystal.position.y - 2 + ((sparkBase[i * 4 + 2] + t * 0.4) % 5);
      sparkPos[i * 3 + 2] = crystal.position.z + Math.sin(a) * r;
    }
    sparkGeo.attributes.position.needsUpdate = true;

    // Boat sails around the island
    const ba = t * 0.12;
    const bx = ox + Math.cos(ba) * 15, bz = Math.sin(ba) * 11 + 2;
    boat.position.set(bx, wave(bx, bz, t) + 0.05, bz);
    boat.rotation.y = -ba - Math.PI;
    boat.rotation.z = Math.sin(t * 1.3) * 0.08;
    boat.rotation.x = Math.cos(t * 1.1) * 0.05;

    clouds.forEach((c) => {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 70) c.position.x = -70;
    });
    birds.forEach((b) => {
      const u = b.userData, a = t * u.sp + u.off;
      b.position.set(ox + Math.cos(a) * u.r, u.h + Math.sin(t * 0.7 + u.off) * 0.6, Math.sin(a) * u.r);
      b.rotation.y = -a;
      const flap = Math.sin(t * 9 + u.off) * 0.6;
      u.wl.rotation.z = flap; u.wr.rotation.z = -flap;
    });

    sun.rotation.z = t * 0.05;
    halo.rotation.z = -t * 0.03;
    halo.scale.setScalar(1 + Math.sin(t * 0.8) * 0.04);
    stars.material.opacity = 0.6 + Math.sin(t * 2) * 0.2;

    // Camera: intro fly-in + mouse parallax + scroll dive
    const s = Math.min(scrollY / window.innerHeight, 1.2);
    camera.position.set(
      camBase.x + mouse.x * 2.2,
      camBase.y + (1 - ease) * 10 - mouse.y * 1.2 + s * 6,
      camBase.z + (1 - ease) * 22 - s * 6
    );
    lookAt.set(ox * 0.55, (world.userData.lookY ?? 2.2) - s * 1.5, 0);
    camera.lookAt(lookAt);

    renderer.render(scene, camera);
    if (!readyFired) { readyFired = true; onReady && onReady(); }
  }
  frame();
  return { renderer, scene };
}
