// The game built to be measured and driven along a route in a browser, for the scripts that measure
// it there (bench.mjs, popin.mjs). The routes and the driver are in routes.mjs.
import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
import { CRUISE_SPEEDS } from '../src/core/driving.js';
import { ROUTES, createDriver, lineOf } from './routes.mjs';

export const SCREENS = {
  laptop: { viewport: { width: 1728, height: 1117 }, deviceScaleFactor: 2 },
  desk: { viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 2 },
  ipad: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

/** The fastest a route is driven, in m/s: with the pedal down, and on cruise control at its fastest. */
export const PACES = { pedal: 60, cruise: CRUISE_SPEEDS.at(-1) };

/** Reads the script's own arguments: `flag('name')` for `--name`, `option('name', otherwise)` for `--name=value`. */
export const flag = name => process.argv.includes(`--${name}`);
export const option = (name, otherwise) =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3) ?? otherwise;

/** The routes named by `--routes=`, or `usual`; stops the script if there is no such one. */
export function chosenRoutes(usual) {
  const asked = option('routes');
  const names = asked === 'all' ? Object.keys(ROUTES) : (asked?.split(',') ?? usual);
  const unknown = names.filter(name => !(name in ROUTES));
  if (!unknown.length) return names;
  console.error(`No such route: ${unknown.join(', ')}. The routes are: ${Object.keys(ROUTES).join(', ')}.`);
  process.exit(1);
}

/** Builds the game as it is published but for its hooks and its names, unless told not to, and serves it. */
export async function serveGame({ outDir = 'dist-bench', building = true } = {}) {
  if (building) {
    await build({ mode: 'bench', logLevel: 'error', build: { outDir, minify: false, emptyOutDir: true } });
  }
  const server = await preview({
    logLevel: 'error',
    build: { outDir },
    preview: { port: 0, host: '127.0.0.1', strictPort: false },
  });
  return {
    url: `http://127.0.0.1:${server.httpServer.address().port}/`,
    close: () => new Promise(resolve => server.httpServer.close(resolve)),
  };
}

export const openBrowser = (args = []) => chromium.launch({ channel: 'chrome', args });

/** Puts what drives a route in the page, as `window.__routes`. For a page's init script. */
export const drivingSource = `window.__routes = {
  ROUTES: { ${Object.entries(ROUTES)
    .map(([name, legs]) => `${name}: ${legs}`)
    .join(',\n')} },
  lineOf: ${lineOf},
  createDriver: ${createDriver},
};`;
