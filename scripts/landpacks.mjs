// A pack for each far land (see src/world/farlands.js): the land's ground as it is worked out ahead of
// time (see world.mjs) and the models made in Blender that only it uses (see ownModels in modelpack.mjs),
// in one gzipped file, which the page fetches when the car is on its way there (see src/world/landpacks.js).
// As a Vite plugin: while developing, a pack is made when the page asks for it, and made again once
// anything in it has changed; in a build they all go out with the rest. A new land gets its pack by itself.
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { closedIds, keptModels, landIds } from './modelpack.mjs';
import { compiledWorldFile, groundFile } from './world.mjs';
import { modelsFile } from '../src/world/modelpack.js';
import { pack, unpack } from '../src/world/pack.js';

/** Where the page asks for them while developing, with the land's id for the *. */
const DEV_ADDRESS = '__land-*.bin';

/**
 * The pack of the land called `id` of the project at `root`, gzipped as `source`, and its `stamp`, which is made of
 * all that is in it: the same for as long as nothing in it changes, however often the game is published.
 */
export async function stampedPack(root, id) {
  const world = await compiledWorldFile(root);
  const [file, { lands }] = await Promise.all([readFile(groundFile(world, id)), keptModels(root)]);
  const held = { ground: unpack(gunzipSync(file)), models: modelsFile(lands[id] ?? {}) };
  const stamp = createHash('sha256').update(pack(held)).digest('hex').slice(0, 12);
  return { stamp, source: gzipSync(pack({ stamp, ...held }), { level: 9 }) };
}

/** The gzipped pack of a land alone. */
export const landPack = async (root, id) => (await stampedPack(root, id)).source;

/** The Vite plugin: serves the packs while developing, and adds them to a build. */
export function landPacks() {
  let root;
  let built = [];
  return {
    name: 'land-packs',
    async config(config, { command }) {
      root = resolve(config.root ?? process.cwd());
      if (command !== 'build') return { define: { __LAND_PACKS__: JSON.stringify(DEV_ADDRESS) } };
      const addresses = {};
      built = [];
      for (const id of await landIds(root)) {
        const { source, stamp } = await stampedPack(root, id);
        // A page may be open for days before anyone drives to a land. Named after what is in it, as the rest
        // are, the pack that page knows of would be gone once the game had been published again, and the page
        // couldn't tell that from a file that is only missing for now. Asked for like this it gets the pack as it is
        // now, whose stamp says for certain whether it is the one the page was built with (see src/world/landpacks.js),
        // and a browser can still keep each for good.
        const fileName = `assets/land-${id}.bin`;
        built.push({ source, fileName });
        addresses[id] = `${fileName}?${stamp}`;
      }
      return { define: { __LAND_PACKS__: JSON.stringify(addresses) } };
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const id = /^\/__land-([a-z0-9]+)\.bin(\?|$)/.exec(request.url)?.[1];
        if (!id) return next();
        try {
          const source = await landPack(root, id);
          response.setHeader('Content-Type', 'application/octet-stream');
          response.setHeader('Cache-Control', 'no-store');
          response.end(source);
        } catch (error) {
          server.config.logger.error(`The pack of the ${id} could not be made:\n${error.stderr ?? error.stack}`);
          response.statusCode = 500;
          response.end();
        }
      });
    },
    generateBundle() {
      for (const asset of built) this.emitFile({ type: 'asset', ...asset });
    },
  };
}

/**
 * The Vite plugin that leaves the code of the closed lands (see OPEN in src/world/farlands.js) out of a build. Nothing
 * asks for what is in their files then, but they work things out as they load, and a build keeps a file for that
 * unless it is told that nothing else minds.
 */
export function closedLands() {
  let closed = [];
  return {
    name: 'closed-lands',
    apply: 'build',
    async config(config) {
      closed = await closedIds(resolve(config.root ?? process.cwd()));
    },
    transform(code, id) {
      if (!/\/src\/world\/(landmarks\/)?[^/]+\.js$/.test(id)) return null;
      if (!closed.some(land => basename(id).startsWith(land))) return null;
      return { code, map: null, moduleSideEffects: false };
    },
  };
}
