// Real-time low poly hero: a golden-hour island with a lighthouse, a faceted sea,
// a sailboat, birds, drifting clouds, a floating gilded crystal, and bloom.
import {
  THREE, rng, makeIsland, makePine, makeRoundTree, makePalm, makeRock, makeBoat, makeLighthouse,
  makeCloud, makeCrystal, makeSky, makeStars, makeSun, makeSea, dotTexture, makeRenderer, makeComposer,
} from './lowpoly.js';

export function initHero(canvas, { onReady } = {}) {
  let renderer;
  try { renderer = makeRenderer(canvas); } catch (e) { return null; }
  const lowPower = window.innerWidth < 720 || navigator.hardwareConcurrency <= 4;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.25 : 1.5));
  const r = rng(7);

  const scene = new THREE.Scene();
  const HORIZON = '#ff9a72';
  scene.fog = new THREE.Fog(HORIZON, 45, 140);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  const lookAt = new THREE.Vector3();

  scene.add(makeSky({ zenith: '#140c34', mid: '#6a3a96', horizon: HORIZON }));
  const stars = makeStars(450, r, 0.6);
  scene.add(stars);

  const sun = makeSun(7.5);
  sun.position.set(-48, 6, -115);
  scene.add(sun);

  // Lighting: warm low sun, cool sky fill, violet rim
  scene.add(new THREE.HemisphereLight('#c4b0ff', '#ff9e7a', 0.75));
  const sunLight = new THREE.DirectionalLight('#ffc590', 2.8);
  sunLight.position.set(-16, 14, -12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 1, far: 70 });
  sunLight.shadow.bias = -0.0012;
  sunLight.shadow.normalBias = 0.02;
  scene.add(sunLight);
  const rim = new THREE.DirectionalLight('#8f7bff', 1.1);
  rim.position.set(-12, 8, 16);
  scene.add(rim);

  const world = new THREE.Group();
  scene.add(world);
  sunLight.target = world;

  // Main island
  const island = makeIsland(9, 3.7, 52, 0.52);
  world.add(island);
  const hAt = island.userData.heightFn;

  // Islets
  [[3.4, 11.1, -16, -7], [2.4, 27.4, 15, -10], [1.9, 5.9, 12, 7]].forEach(([rad, seed, x, z]) => {
    const m = makeIsland(rad, seed, 22, 0.55);
    m.position.set(x, 0, z);
    world.add(m);
    const pk = m.userData.peak;
    const palm = makePalm(0.9 + r() * 0.4);
    palm.position.set(x + pk.x, pk.y - 0.05, z + pk.z);
    palm.rotation.y = r() * 6;
    world.add(palm);
  });

  // Vegetation
  for (let i = 0, placed = 0; i < 800 && placed < 48; i++) {
    const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * 7.8;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad, h = hAt(x, z);
    if (h > 0.55 && h < 3.2) {
      const t = r() > 0.45 ? makePine(0.65 + r() * 0.6, r) : makeRoundTree(0.6 + r() * 0.5, r);
      t.position.set(x, h - 0.05, z);
      t.rotation.y = r() * 6;
      world.add(t); placed++;
    } else if (h > 0.08 && h <= 0.5 && r() > 0.55) {
      const p = makePalm(0.75 + r() * 0.35);
      p.position.set(x, h - 0.05, z);
      p.rotation.y = r() * 6;
      world.add(p);
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, rad = 4 + r() * 6;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const rock = makeRock(0.4 + r() * 0.9, r() > 0.5 ? '#b58a74' : '#9a7aa8', r);
    rock.position.set(x, Math.max(hAt(x, z), -0.35), z);
    rock.rotation.y = r() * 6;
    world.add(rock);
  }

  // Lighthouse on a shoulder of the island, facing the camera side
  let lhSpot = { x: 4.5, z: 3.5, h: -1 };
  for (let i = 0; i < 300; i++) {
    const a = 0.2 + r() * 1.4, rad = 4 + r() * 3;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad, h = hAt(x, z);
    if (h > 0.6 && h < 2.2 && h > lhSpot.h) lhSpot = { x, z, h };
  }
  const lighthouse = makeLighthouse();
  lighthouse.position.set(lhSpot.x, lhSpot.h - 0.1, lhSpot.z);
  lighthouse.scale.setScalar(0.85);
  world.add(lighthouse);

  // Gilded crystal
  const peak = island.userData.peak;
  const crystal = makeCrystal();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.035, 4, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.8, 1.1) }));
  ring.rotation.x = Math.PI / 2;
  crystal.add(ring);
  crystal.add(new THREE.PointLight('#ffb347', 30, 12, 2));
  world.add(crystal);

  // Glowing sparkles / fireflies
  const sparkCount = 120;
  const sparkBase = new Float32Array(sparkCount * 4);
  const sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) sparkBase.set([r() * Math.PI * 2, 1 + r() * 7, r() * 5, 0.15 + r() * 0.5], i * 4);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: new THREE.Color(2.4, 1.8, 0.8), size: 0.28, map: dotTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  world.add(sparks);

  // Sea
  const sea = makeSea({ color: '#2f84d2', opacity: 0.9 });
  scene.add(sea.mesh);

  // Boat
  const boat = makeBoat();
  boat.scale.setScalar(0.9);
  scene.add(boat);

  // Clouds sit in the band above the horizon
  const clouds = [];
  for (let i = 0; i < 11; i++) {
    const c = makeCloud(r);
    c.position.set(-80 + r() * 160, 6 + r() * 7, -45 - r() * 45);
    c.scale.setScalar(1.3 + r() * 1.6);
    c.userData.speed = 0.3 + r() * 0.5;
    scene.add(c);
    clouds.push(c);
  }

  // Birds
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: '#2a1d55', side: THREE.DoubleSide });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.6, 0, 0.15, 0, 0, 0.35], 3));
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Group();
    const wl = new THREE.Mesh(wingGeo, birdMat), wr = new THREE.Mesh(wingGeo, birdMat);
    wr.scale.x = -1;
    b.add(wl, wr);
    b.userData = { wl, wr, r: 9 + r() * 7, h: 6.5 + r() * 3, off: r() * 6, sp: 0.15 + r() * 0.1 };
    scene.add(b);
    birds.push(b);
  }

  const { composer, bloom } = makeComposer(renderer, scene, camera, { strength: 0.5, radius: 0.4, threshold: 0.9 });

  // ---------- interaction ----------
  const mouse = new THREE.Vector2(), mouseTarget = new THREE.Vector2();
  window.addEventListener('pointermove', (e) => {
    mouseTarget.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  }, { passive: true });
  let scrollY = window.scrollY;
  window.addEventListener('scroll', () => { scrollY = window.scrollY; }, { passive: true });

  let layout = { ox: 0, lookY: 2.2, dist: 24, height: 6.5 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    const portrait = w / h < 1;
    camera.fov = portrait ? 58 : 42;
    camera.updateProjectionMatrix();
    layout = portrait
      ? { ox: 0, lookY: -5.5, dist: 30, height: 8 }
      : { ox: w > 1200 ? 7.5 : w > 900 ? 5.5 : 2, lookY: 2.2, dist: 27, height: 7 };
  }
  window.addEventListener('resize', resize);
  resize();

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clock = new THREE.Clock();
  let intro = 0, readyFired = false;

  function frame() {
    requestAnimationFrame(frame);
    if (!visible) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime * (reduceMotion ? 0.2 : 1);
    intro = Math.min(intro + dt * 0.4, 1);
    const ease = 1 - Math.pow(1 - intro, 4);
    mouse.lerp(mouseTarget, 0.05);

    sea.update(t);
    const ox = layout.ox;
    world.position.x = ox;
    world.rotation.y = -0.5 + t * 0.035 + mouse.x * 0.12;

    crystal.position.set(peak.x, peak.y + 1.9 + Math.sin(t * 1.6) * 0.3, peak.z);
    crystal.userData.gem.rotation.y = t * 1.2;
    ring.rotation.z = t * 0.8;
    ring.rotation.x = Math.PI / 2 + Math.sin(t) * 0.25;
    lighthouse.userData.beam.rotation.y = t * 0.9;

    for (let i = 0; i < sparkCount; i++) {
      const a = sparkBase[i * 4] + t * sparkBase[i * 4 + 3];
      const rad = sparkBase[i * 4 + 1];
      sparkPos[i * 3] = Math.cos(a) * rad;
      sparkPos[i * 3 + 1] = 0.6 + ((sparkBase[i * 4 + 2] + t * 0.35) % 5) + Math.sin(t * 2 + i) * 0.15;
      sparkPos[i * 3 + 2] = Math.sin(a) * rad;
    }
    sparkGeo.attributes.position.needsUpdate = true;

    const ba = t * 0.1 + 1.2;
    const bx = ox + Math.cos(ba) * 14, bz = Math.sin(ba) * 10 + 3;
    boat.position.set(bx, sea.wave(bx, bz, t) + 0.05, bz);
    boat.rotation.set(Math.cos(t * 1.1) * 0.05, -ba - Math.PI, Math.sin(t * 1.3) * 0.08);

    clouds.forEach((c) => { c.position.x += c.userData.speed * dt; if (c.position.x > 85) c.position.x = -85; });
    birds.forEach((b) => {
      const u = b.userData, a = t * u.sp + u.off;
      b.position.set(ox + Math.cos(a) * u.r, u.h + Math.sin(t * 0.7 + u.off) * 0.6, Math.sin(a) * u.r);
      b.rotation.y = -a;
      const flap = Math.sin(t * 9 + u.off) * 0.6;
      u.wl.rotation.z = flap; u.wr.rotation.z = -flap;
    });
    sun.rotation.z = t * 0.03;
    stars.material.opacity = 0.55 + Math.sin(t * 2) * 0.2;

    // Camera: cinematic intro sweep + parallax + scroll dive
    const s = Math.min(scrollY / window.innerHeight, 1.2);
    const swing = (1 - ease) * 0.9;
    camera.position.set(
      ox * 0.35 + Math.sin(swing) * layout.dist + mouse.x * 2,
      layout.height + (1 - ease) * 9 - mouse.y * 1.1 + s * 5,
      Math.cos(swing) * layout.dist + (1 - ease) * 12 - s * 7
    );
    lookAt.set(ox * 0.6, layout.lookY - s * 1.5, 0);
    camera.lookAt(lookAt);

    composer.render();
    if (!readyFired) { readyFired = true; onReady && onReady(); }
  }
  frame();
  return { renderer, scene };
}
