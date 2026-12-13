// Draws the title screen's view of the world, as the game's first frame draws it, into
// public/title/: one picture for screens wider than they are tall and one for the others. The page
// shows the picture behind the title before any script has run, and the world fades in over it at
// the same view once it is built (see index.html and src/ui/title.js). Run it again
// (`npm run titleview`) when anything in that view changes, and set the page's background, which
// stands in for the picture where it can't be shown, from the colours it prints.
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { startServer } from './server.mjs';

const OUT = 'public/title';
/**
 * Each picture is as wide for its height as the widest screen it is for, or wider: the page fits it
 * to the screen's height and cuts its sides off, which leaves just what the game shows there. So a
 * landscape picture serves every landscape screen up to 2.4 times as wide as it is tall.
 */
const PICTURES = [
  { name: 'landscape', width: 1680, height: 700, quality: 0.72 },
  { name: 'portrait', width: 660, height: 880, quality: 0.72 },
];

const server = await startServer();
const browser = await chromium.launch({ channel: 'chrome' });
await mkdir(OUT, { recursive: true });
try {
  for (const { name, width, height, quality } of PICTURES) {
    // Drawn at a higher resolution and made smaller, so its edges are smooth.
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    page.on('pageerror', error => console.log('  error:', error.message));
    // The game's first frame is taken as it is drawn, before the title screen goes on to the next.
    await page.addInitScript(() => {
      window.__titleView = new Promise(resolve => {
        addEventListener('DOMContentLoaded', () => {
          const play = document.getElementById('play');
          new MutationObserver((_changes, observer) => {
            if (play.disabled) return;
            observer.disconnect();
            const canvas = document.getElementById('world');
            const picture = document.createElement('canvas');
            picture.width = canvas.width;
            picture.height = canvas.height;
            picture.getContext('2d').drawImage(canvas, 0, 0);
            resolve(picture);
          }).observe(play, { attributes: true });
        });
      });
    });
    await page.goto(server.url);
    const { url, top, bottom } = await page.evaluate(
      async ({ width, height, quality }) => {
        const drawn = await window.__titleView;
        const small = document.createElement('canvas');
        Object.assign(small, { width, height });
        const context = small.getContext('2d');
        context.imageSmoothingQuality = 'high';
        context.drawImage(drawn, 0, 0, width, height);
        /** The average colour of a band across the picture, as a CSS colour. */
        const average = (y0, y1) => {
          const { data } = context.getImageData(0, y0, width, y1 - y0);
          const sum = [0, 0, 0];
          for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += data[i + k];
          const hex = sum.map(value =>
            Math.round(value / (data.length / 4))
              .toString(16)
              .padStart(2, '0'),
          );
          return `#${hex.join('')}`;
        };
        return {
          url: small.toDataURL('image/webp', quality),
          top: average(0, Math.round(height * 0.12)),
          bottom: average(Math.round(height * 0.85), height),
        };
      },
      { width, height, quality },
    );
    const bytes = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    await writeFile(`${OUT}/${name}.webp`, bytes);
    console.log(`${OUT}/${name}.webp`, `${width}x${height}`, bytes.length, 'bytes', 'top', top, 'bottom', bottom);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
