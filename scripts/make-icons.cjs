// Erzeugt App-Icons und Splash-Bilder aus scripts/icon.svg (benötigt Playwright).
// Aufruf: node scripts/make-icons.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const res = path.join(root, 'android/app/src/main/res');
const svg = fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8');
const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
const defs = inner.match(/<defs>[\s\S]*?<\/defs>/)[0];
const background = inner.match(/<g id="background">[\s\S]*?<\/g>/)[0];
const emblem = inner.match(/<g id="emblem">[\s\S]*<\/g>/)[0];

function page(w, h, body, bg = 'transparent') {
  return `<html><body style="margin:0;background:${bg}"><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs}${body}</svg></body></html>`;
}

const legacy = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const fg = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
const splash = {
  'drawable': [480, 320], 'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920], 'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480],
  'drawable-land-xhdpi': [1280, 720], 'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280],
};

(async () => {
  const browser = await chromium.launch();
  const p = await browser.newPage();
  async function render(file, w, h, body, bg) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(page(w, h, body, bg));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await p.screenshot({ path: file, omitBackground: bg === 'transparent', clip: { x: 0, y: 0, width: w, height: h } });
  }
  const full = (s) => `<g transform="scale(${s / 512})">${background}${emblem}</g>`;
  for (const [d, s] of Object.entries(legacy)) {
    await render(`${res}/mipmap-${d}/ic_launcher.png`, s, s, `<clipPath id="r"><rect width="${s}" height="${s}" rx="${s * 0.18}"/></clipPath><g clip-path="url(#r)">${full(s)}</g>`, 'transparent');
    await render(`${res}/mipmap-${d}/ic_launcher_round.png`, s, s, `<clipPath id="c"><circle cx="${s / 2}" cy="${s / 2}" r="${s / 2}"/></clipPath><g clip-path="url(#c)">${full(s)}</g>`, 'transparent');
  }
  for (const [d, s] of Object.entries(fg)) {
    // Sicherer Bereich adaptiver Icons: ca. 61 % in der Mitte
    const k = (s * 0.62) / 512;
    const off = (s - 512 * k) / 2;
    await render(`${res}/mipmap-${d}/ic_launcher_foreground.png`, s, s, `<g transform="translate(${off} ${off + s * 0.02}) scale(${k})">${emblem}</g>`, 'transparent');
  }
  for (const [d, [w, h]] of Object.entries(splash)) {
    const size = Math.min(w, h) * 0.45;
    const k = size / 512;
    await render(`${res}/${d}/splash.png`, w, h, `<rect width="${w}" height="${h}" fill="#120f18"/><g transform="translate(${(w - size) / 2} ${(h - size) / 2}) scale(${k})">${background}${emblem}</g>`, '#120f18');
  }
  // Icon für README / Web
  await render(path.join(root, 'public/icon-512.png'), 512, 512, full(512), 'transparent');
  await browser.close();
  console.log('Icons erzeugt.');
})();
