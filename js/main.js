import { initHero } from './hero.js';
import { initGem } from './gem.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(pointer: fine)').matches;

// ---------- preloader + hero ----------
const loader = $('#loader');
const hideLoader = () => {
  document.body.classList.add('loaded');
  setTimeout(() => loader && loader.remove(), 900);
};
const hero = initHero($('#hero-canvas'), { onReady: () => setTimeout(hideLoader, 350) });
if (!hero) {
  document.body.classList.add('no-webgl');
  hideLoader();
}
setTimeout(hideLoader, 4000); // never block the page

// ---------- split headline into letters ----------
$$('[data-split]').forEach((el) => {
  let i = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((word) => {
          if (!word) return;
          if (/^\s+$/.test(word)) { frag.append(document.createTextNode(' ')); return; }
          const w = document.createElement('span');
          w.className = 'word';
          [...word].forEach((ch) => {
            const s = document.createElement('span');
            s.className = 'char';
            s.textContent = ch;
            s.style.setProperty('--i', i++);
            w.append(s);
          });
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
    });
  };
  walk(el);
});

// ---------- nav + scroll progress ----------
const nav = $('.nav');
const progress = $('.progress');
const onScroll = () => {
  const y = window.scrollY;
  nav.classList.toggle('scrolled', y > 40);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
};
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

const menuBtn = $('.menu-btn');
menuBtn.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menuBtn.setAttribute('aria-expanded', open);
});
$$('.nav nav a').forEach((a) => a.addEventListener('click', () => {
  document.body.classList.remove('menu-open');
  menuBtn.setAttribute('aria-expanded', 'false');
}));

// ---------- reveal on scroll ----------
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  });
}, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
$$('.reveal').forEach((el) => io.observe(el));

// ---------- count-up stats ----------
const countIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    countIO.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, suffix = el.dataset.suffix || '';
    if (reduceMotion) { el.textContent = end + suffix; return; }
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min((now - t0) / 1400, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}, { threshold: 0.6 });
$$('[data-count]').forEach((el) => countIO.observe(el));

// ---------- 3D tilt + glare on cards ----------
if (finePointer && !reduceMotion) {
  $$('[data-tilt]').forEach((card) => {
    const max = +card.dataset.tilt || 8;
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.style.setProperty('--rx', `${(0.5 - py) * max}deg`);
      card.style.setProperty('--ry', `${(px - 0.5) * max}deg`);
      card.style.setProperty('--gx', `${px * 100}%`);
      card.style.setProperty('--gy', `${py * 100}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });

  // Magnetic buttons
  $$('.btn').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.translate = `${(e.clientX - r.left - r.width / 2) * 0.18}px ${(e.clientY - r.top - r.height / 2) * 0.25}px`;
    });
    b.addEventListener('pointerleave', () => { b.style.translate = ''; });
  });
}

// ---------- Studio gem ----------
initGem($('#gem-canvas'));

// ---------- low poly canvas backgrounds ----------
function lowPoly(canvas, colors) {
  const ctx = canvas.getContext('2d');
  let tris = [], w = 0, h = 0, light = { x: 0.5, y: 0.3 }, target = { x: 0.5, y: 0.3 };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const stops = colors.map(hex);
  const grad = (t) => {
    const s = Math.min(Math.max(t, 0), 0.999) * (stops.length - 1);
    const i = Math.floor(s);
    return mix(stops[i], stops[i + 1], s - i);
  };
  function build() {
    const dpr = Math.min(window.devicePixelRatio, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cell = Math.max(70, w / 16);
    const cols = Math.ceil(w / cell) + 2, rows = Math.ceil(h / cell) + 2;
    const pts = [];
    for (let y = 0; y < rows; y++) {
      pts.push([]);
      for (let x = 0; x < cols; x++) {
        const edgeX = x === 0 || x === cols - 1, edgeY = y === 0 || y === rows - 1;
        pts[y].push([
          (x - 0.5) * cell + (edgeX ? 0 : (Math.random() - 0.5) * cell * 0.8),
          (y - 0.5) * cell + (edgeY ? 0 : (Math.random() - 0.5) * cell * 0.8),
        ]);
      }
    }
    tris = [];
    for (let y = 0; y < rows - 1; y++) {
      for (let x = 0; x < cols - 1; x++) {
        const a = pts[y][x], b = pts[y][x + 1], c = pts[y + 1][x], d = pts[y + 1][x + 1];
        const flip = Math.random() > 0.5;
        tris.push(flip ? [a, b, d] : [a, b, c], flip ? [a, d, c] : [b, d, c]);
      }
    }
    tris.forEach((t) => {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3;
      t.c = [cx, cy];
      t.base = grad(cx / w * 0.35 + cy / h * 0.65);
      t.n = Math.random();
    });
  }
  function draw() {
    light.x += (target.x - light.x) * 0.06;
    light.y += (target.y - light.y) * 0.06;
    ctx.clearRect(0, 0, w, h);
    const lx = light.x * w, ly = light.y * h, reach = Math.max(w, h) * 0.6;
    tris.forEach((t) => {
      const d = Math.hypot(t.c[0] - lx, t.c[1] - ly);
      const glow = Math.max(0, 1 - d / reach) * 0.55;
      const shade = (t.n - 0.5) * 0.18 + glow;
      const c = t.base.map((v) => Math.round(Math.min(255, Math.max(0, v + (shade > 0 ? (255 - v) * shade * 0.6 : v * shade)))));
      ctx.fillStyle = `rgb(${c})`;
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(...t[0]); ctx.lineTo(...t[1]); ctx.lineTo(...t[2]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    });
  }
  let active = false;
  (function loop() {
    requestAnimationFrame(loop);
    if (active) draw();
  })();
  new IntersectionObserver(([e]) => { active = e.isIntersecting; }).observe(canvas);
  canvas.parentElement.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    target = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  });
  window.addEventListener('resize', () => { build(); draw(); });
  build(); draw();
}
$$('canvas.lowpoly').forEach((c) => lowPoly(c, c.dataset.colors.split(',')));

// ---------- signup form ----------
$('#signup').addEventListener('submit', (e) => {
  e.preventDefault();
  e.target.innerHTML = '<p class="thanks">▲ You\'re on the crew. Watch your inbox!</p>';
});

$('#yr').textContent = new Date().getFullYear();
