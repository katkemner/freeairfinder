// Builds the free printable "5-minute tire check" card from tire-check-card.html in this folder.
// Run after changing the card:  node scripts/brand/make_printable.cjs   (uses the pre-installed Playwright)
//   public/printables/tire-check-card.pdf   one US Letter page
//   public/printables/tire-check-card.png   preview image for the download page
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const font = fs.readFileSync(path.join(ROOT, 'public/fonts/barlow-condensed-800i-latin.woff2')).toString('base64');
const logo = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8').trim();
const qr = fs.readFileSync(path.join(__dirname, 'qr-find-free-air.svg'), 'utf8').replace(/<\?xml[^>]*>\s*/, '')
  .replace(/width="[^"]*mm" height="[^"]*mm"/, '');
const html = fs.readFileSync(path.join(__dirname, 'tire-check-card.html'), 'utf8')
  .replace('__FONT__', `data:font/woff2;base64,${font}`).replace('__LOGO__', logo).replace('__QR__', qr);
(async () => {
  fs.mkdirSync(path.join(ROOT, 'public/printables'), { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 816, height: 1056 }, deviceScaleFactor: 2 });
  await p.setContent(html, { waitUntil: 'load' });
  await p.waitForTimeout(400);
  await p.pdf({ path: path.join(ROOT, 'public/printables/tire-check-card.pdf'), format: 'Letter', printBackground: true, preferCSSPageSize: true });
  await p.screenshot({ path: path.join(ROOT, 'public/printables/tire-check-card.png'), fullPage: false });
  await b.close();
  // Smaller preview for the download page.
  require('child_process').execFileSync('python3', ['-c', "from PIL import Image; im=Image.open('public/printables/tire-check-card.png').convert('RGB'); im.resize((800, int(im.height*800/im.width)), Image.LANCZOS).save('public/printables/tire-check-card-preview.webp','WEBP',quality=82)"], { cwd: ROOT });
  console.log('wrote public/printables/tire-check-card.pdf, .png and -preview.webp');
})();
