// Builds the site icons and the social share image from the logo files in this folder.
// Run once after changing the logo:  node scripts/brand/make_assets.cjs   (uses the pre-installed Playwright)
//   public/favicon.svg          browser tab (simplified logo, reads at 16 px)
//   public/apple-touch-icon.png 180 px, full-bleed (iOS rounds the corners)
//   public/icon-192.png, icon-512.png  app icons; 512 is "maskable", so the drawing sits in the middle 80%
//   public/og.png               1200 x 630 share image
// The header logo in src/layouts/Base.astro is an inline copy of logo.svg.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const logo = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').trim();
const small = fs.readFileSync(path.join(__dirname, 'logo-small.svg'), 'utf8').trim();
const LIME = '#b8f53a';
// Square, no rounded corners, drawing scaled into the middle `pad` share.
const square = (svg, pad = 1) => svg
  .replace(/<rect width="100" height="100" rx="22" fill="[^"]+"\/>/, '')
  .replace('viewBox="0 0 100 100"', `viewBox="${-50 / pad + 50} ${-50 / pad + 50} ${100 / pad} ${100 / pad}"`)
  .replace('<svg ', `<svg style="background:${LIME}" `);

(async () => {
  fs.writeFileSync(path.join(ROOT, 'public/favicon.svg'), small + '\n');
  const b = await chromium.launch();
  const shot = async (html, w, h, out) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html, { waitUntil: 'load' });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(ROOT, out) });
    await p.close();
  };
  const icon = (svg, s) => `<body style="margin:0">${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}</body>`;
  await shot(icon(square(logo), 180), 180, 180, 'public/apple-touch-icon.png');
  await shot(icon(square(logo, 0.92), 192), 192, 192, 'public/icon-192.png');
  await shot(icon(square(logo, 0.8), 512), 512, 512, 'public/icon-512.png');

  // Share image: same layout as before, with the new logo.
  const font = fs.readFileSync(path.join(ROOT, 'public/fonts/barlow-condensed-800i-latin.woff2')).toString('base64');
  const machine = fs.readFileSync(path.join(ROOT, 'public/img/free-air-machine-640.webp')).toString('base64');
  const og = `<html><head><style>
    @font-face { font-family: B; src: url(data:font/woff2;base64,${font}); font-style: italic; font-weight: 800; }
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
      background: radial-gradient(circle at 85% 20%, #2a5e3b 0%, #164a34 35%, #0f3d2e 70%); color: #fff; }
    .brand { position: absolute; left: 70px; top: 56px; display: flex; align-items: center; gap: 16px; }
    .brand svg { width: 72px; height: 72px; }
    .word { display: flex; flex-direction: column; line-height: .9; font: italic 800 38px B; } .word b { color: ${LIME}; font-weight: 800; }
    .word small { font: 600 14px system-ui; letter-spacing: .16em; opacity: .75; margin-top: 6px; font-style: normal; }
    h1 { position: absolute; left: 68px; top: 186px; margin: 0; font: italic 800 150px/.9 B; text-transform: uppercase; letter-spacing: .01em; }
    h1 span { color: ${LIME}; display: block; }
    p { position: absolute; left: 72px; top: 476px; margin: 0; font-size: 30px; font-weight: 500; }
    img { position: absolute; right: 60px; top: 70px; height: 490px; filter: drop-shadow(0 20px 30px rgba(0,0,0,.35)); }
    .checker { position: absolute; left: 0; right: 0; bottom: 0; height: 24px;
      background: conic-gradient(#fff 25%, #0f3d2e 0 50%, #fff 0 75%, #0f3d2e 0) 0 0 / 24px 24px; }
  </style></head><body>
    <div class="brand">${logo}<span class="word"><span>FREE <b>AIR</b></span><small>FOR TIRES</small></span></div>
    <h1>Free air<span>for tires</span></h1>
    <p>Find a free air pump near you, open now.</p>
    <img src="data:image/webp;base64,${machine}" alt="">
    <div class="checker"></div>
  </body></html>`;
  await shot(og, 1200, 630, 'public/og.png');
  await b.close();
  console.log('wrote favicon.svg, apple-touch-icon.png, icon-192.png, icon-512.png, og.png');
})();
