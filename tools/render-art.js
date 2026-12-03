// Renders the game key art to assets/art/*.webp.
// Usage: serve the repo root on :8123 (python3 -m http.server 8123), then: node tools/render-art.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const out = path.join(__dirname, '..', 'assets', 'art');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  await page.goto('http://localhost:8123/tools/render-art.html');
  await page.waitForFunction(() => window.ready);
  const jobs = [['gilded', 1800, 1200], ['summit', 1200, 800], ['canopy', 1200, 800], ['secret', 1200, 800]];
  for (const [name, w, h] of jobs) {
    const url = await page.evaluate(([n, w, h]) => window.renderArt(n, w, h), [name, w, h]);
    const file = path.join(out, `${name}.webp`);
    fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', file, Math.round(fs.statSync(file).size / 1024) + 'KB');
  }
  await browser.close();
})();
