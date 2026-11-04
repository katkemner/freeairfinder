// Builds the "Free air here" badges businesses can put on their websites (see /free-air-badge/).
// Run after changing the design:  node scripts/brand/make_badges.cjs   (uses the pre-installed Playwright)
//   public/badges/free-air-here.png       dark green, 440x176 (shown at 220x88)
//   public/badges/free-air-here-light.png white version for dark or busy pages
//   public/badges/free-bike-air-here(-light).png  bike versions (bike shops, campuses, trailheads with a public pump)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const font = fs.readFileSync(path.join(ROOT, 'public/fonts/barlow-condensed-800i-latin.woff2')).toString('base64');
const icons = { car: fs.readFileSync(path.join(__dirname, 'logo-small.svg'), 'utf8').trim(), bike: fs.readFileSync(path.join(__dirname, 'logo-bike.svg'), 'utf8').trim() };
const badge = (bg, fg, sub, border, kind) => `<html><head><style>
  @font-face { font-family: B; src: url(data:font/woff2;base64,${font}); font-style: italic; font-weight: 800; }
  html, body { margin: 0; background: transparent; }
  .b { width: 220px; height: 88px; box-sizing: border-box; border-radius: 14px; background: ${bg}; border: 2px solid ${border};
       display: flex; align-items: center; gap: 12px; padding: 0 14px; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  .b svg { width: 54px; height: 54px; flex: none; border-radius: 12px; }
  .t { display: flex; flex-direction: column; gap: 3px; }
  .h { font: italic 800 27px/0.95 B; text-transform: uppercase; color: ${fg}; letter-spacing: .01em; }
  .h span { color: #b8f53a; }
  .s { font-size: 11.5px; font-weight: 600; color: ${sub}; line-height: 1.2; }
</style></head><body><div class="b">${icons[kind]}<div class="t"><div class="h">Free <span>air</span> here</div><div class="s">${kind === 'bike' ? 'For bikes · listed on' : 'Listed on'}<br>freeairfortires.com</div></div></div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const light = (h) => h.replace('.h span { color: #b8f53a; }', '.h span { color: #0f3d2e; background: #b8f53a; padding: 0 3px; }');
  for (const [name, html] of [
    ['free-air-here', badge('#0f3d2e', '#ffffff', '#b9cfc3', '#0f3d2e', 'car')],
    ['free-air-here-light', light(badge('#ffffff', '#0f3d2e', '#4c6559', '#0f3d2e', 'car'))],
    ['free-bike-air-here', badge('#0f3d2e', '#ffffff', '#b9cfc3', '#0f3d2e', 'bike')],
    ['free-bike-air-here-light', light(badge('#ffffff', '#0f3d2e', '#4c6559', '#0f3d2e', 'bike'))],
  ]) {
    const p = await b.newPage({ viewport: { width: 220, height: 88 }, deviceScaleFactor: 2 });
    await p.setContent(html, { waitUntil: 'load' });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(ROOT, `public/badges/${name}.png`), omitBackground: true });
    await p.close();
  }
  await b.close();
  console.log('wrote 4 badges in public/badges/');
})();
