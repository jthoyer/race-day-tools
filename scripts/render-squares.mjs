// Renders truism cards as 1080 by 1080 images for a Substack note, from the card pages and css/truisms.css (the .feed rules).
// Run: node scripts/render-squares.mjs OUT_DIR [pattern]    (needs Playwright with Chromium; pattern is a regex on the card's file name)
// Writes OUT_DIR/<card>-square.png. Makes no request, changes nothing in the repo, and keeps no figure: the words are the card page's.
// Each card gets the largest --fit (1.2 down to 0.6) at which it fits the square. A card that cannot fit with the sentences under
// its labels is drawn without them (class "brief") and the script says so, because that leaves words off the image.
import { readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [outDir, pattern = '.'] = process.argv.slice(2);
if (!outDir) { console.error('usage: node scripts/render-squares.mjs OUT_DIR [pattern]'); process.exit(2); }
mkdirSync(outDir, { recursive: true });

const DIR = join(fileURLToPath(new URL('.', import.meta.url)), '..', 'public', 'truisms');
const cards = readdirSync(DIR).filter((f) => /^d\d\d-.*\.html$/.test(f) && new RegExp(pattern).test(f));
const SIDE = 1080;

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: SIDE, height: 1500 }, deviceScaleFactor: 1 })).newPage();
let failed = 0;
for (const f of cards) {
  await page.goto(pathToFileURL(join(DIR, f)).href);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.querySelector('.frame').classList.add('feed'));
  let fit = null;
  for (const brief of [false, true]) {
    await page.evaluate((b) => document.querySelector('.frame').classList.toggle('brief', b), brief);
    for (let x = 1.2; x >= 0.6; x -= 0.03) {
      await page.evaluate((v) => document.querySelector('.frame').style.setProperty('--fit', v.toFixed(2)), x);
      const h = await page.locator('.canvas').evaluate((e) => e.scrollHeight);
      if (h <= SIDE) { fit = { x, brief }; break; }
    }
    if (fit) break;
  }
  const name = f.replace(/\.html$/, '-square.png');
  if (!fit) { console.log(`${f}: DOES NOT FIT`); failed++; continue; }
  await page.locator('.canvas').screenshot({ path: join(outDir, name) });
  console.log(`${f}: fit ${fit.x.toFixed(2)}${fit.brief ? ', sentences under the labels left out' : ''}`);
}
await browser.close();
process.exit(failed ? 1 : 0);
