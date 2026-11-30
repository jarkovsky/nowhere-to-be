// Draws the title screen's car from the game's own off-roader (see src/dev/loadingcar.js) into
// public/loading/, and prints the sizes that the `.loading` rules in src/ui/style.css are set
// from. Run it again (`npm run loadingcar`) when the off-roader's model changes.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { startServer } from './server.mjs';

const OUT = 'public/loading';

const server = await startServer();
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  page.on('pageerror', error => console.log('  error:', error.message));
  // An empty page of the game's own, so its modules can be loaded into it.
  await page.route('**/empty.html', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto(`${server.url}empty.html`);
  const { body, wheel, sizes } = await page.evaluate(async () => {
    const { drawLoadingCar } = await import('/src/dev/loadingcar.js');
    return drawLoadingCar();
  });
  await mkdir(OUT, { recursive: true });
  for (const [name, url] of [
    ['car', body],
    ['wheel', wheel],
  ]) {
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    await writeFile(`${OUT}/${name}.webp`, bytes);
    console.log(`${OUT}/${name}.webp`, bytes.length, 'bytes');
  }
  console.log(JSON.stringify(sizes, null, 2));
} finally {
  await browser.close();
  await server.close();
}
