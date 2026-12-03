// A draggable, breathing low poly gem used in the Studio section.
import * as THREE from '../vendor/three.module.min.js';

export function initGem(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (e) {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.set(0, 0, 7.5);

  const geo = new THREE.IcosahedronGeometry(1.6, 1);
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array);
  const colors = new Float32Array(pos.count * 3);
  const palette = ['#ffb347', '#ff7a59', '#e85d75', '#ffd36e', '#a77bff', '#6a5acd'].map((c) => new THREE.Color(c));
  for (let i = 0; i < pos.count; i += 3) {
    const c = palette[(i / 3) % palette.length];
    for (let k = 0; k < 3; k++) colors.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const gem = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.2 }));
  scene.add(gem);

  const wire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.3, 0),
    new THREE.MeshBasicMaterial({ color: '#ffe7b0', wireframe: true, transparent: true, opacity: 0.25 })
  );
  scene.add(wire);

  scene.add(new THREE.HemisphereLight('#c9b6ff', '#3b2a6b', 1.2));
  const key = new THREE.DirectionalLight('#ffd1a1', 2.5);
  key.position.set(3, 4, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#7a6bff', 1.5);
  fill.position.set(-4, -2, 2);
  scene.add(fill);

  // Drag to spin, with inertia
  let dragging = false, lastX = 0, lastY = 0, velX = 0.006, velY = 0.003;
  canvas.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    velY = (e.clientX - lastX) * 0.004; velX = (e.clientY - lastY) * 0.004;
    lastX = e.clientX; lastY = e.clientY;
  });
  const end = () => { dragging = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);

  const clock = new THREE.Clock();
  (function frame() {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = clock.getElapsedTime();
    gem.rotation.y += velY; gem.rotation.x += velX;
    if (!dragging) { velX += (0.003 - velX) * 0.02; velY += (0.006 - velY) * 0.02; }
    wire.rotation.y -= 0.004; wire.rotation.z += 0.002;
    // Breathing facets: push each face out along its normal
    const a = pos.array;
    for (let i = 0; i < a.length; i += 9) {
      const nx = (base[i] + base[i + 3] + base[i + 6]) / 3;
      const ny = (base[i + 1] + base[i + 4] + base[i + 7]) / 3;
      const nz = (base[i + 2] + base[i + 5] + base[i + 8]) / 3;
      const d = Math.max(0, Math.sin(t * 2 + nx * 2 + ny * 3)) * 0.09;
      for (let k = 0; k < 9; k += 3) {
        a[i + k] = base[i + k] + nx * d;
        a[i + k + 1] = base[i + k + 1] + ny * d;
        a[i + k + 2] = base[i + k + 2] + nz * d;
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    renderer.render(scene, camera);
  })();
  return renderer;
}
