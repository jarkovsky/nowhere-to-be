// A pack for each place built after the start that has models of its own, and one for the models several such
// places share (see laterModels in modelpack.mjs): the models made in Blender that nothing asks for before the
// game can be played, each pack in one gzipped file, which the page fetches once it is under way (see
// src/world/placepacks.js). As a Vite plugin: while developing, a pack is made when the page asks for it, and made
// again once anything in it has changed; in a build they all go out with the rest. A place that is given a model
// gets its pack by itself.
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { keptModels } from './modelpack.mjs';
import { modelsApart } from '../src/world/modelpack.js';
import { pack } from '../src/world/pack.js';

/** Where the page asks for them while developing, with the pack's id for the *. */
const DEV_ADDRESS = '__place-*.bin';

/** The ids of the packs of the project at `root`, in order. */
export const placePackIds = async root => Object.keys((await keptModels(root)).places).sort();

/**
 * The pack called `id` of the project at `root`, gzipped as `source`, and its `stamp`, which is made of all
 * that is in it: the same for as long as nothing in it changes, however often the game is published.
 */
export async function stampedPlacePack(root, id) {
  const { places } = await keptModels(root);
  if (!places[id]) throw new Error(`No place is called ${id}, or it has no models of its own`);
  const held = { models: modelsApart(places[id]) };
  const stamp = createHash('sha256').update(pack(held)).digest('hex').slice(0, 12);
  return { stamp, source: gzipSync(pack({ stamp, ...held }), { level: 9 }) };
}

/** The gzipped pack alone. */
export const placePack = async (root, id) => (await stampedPlacePack(root, id)).source;

/** The Vite plugin: serves the packs while developing, and adds them to a build. */
export function placePacks() {
  let root;
  let built = [];
  return {
    name: 'place-packs',
    async config(config, { command }) {
      root = resolve(config.root ?? process.cwd());
      if (command !== 'build') return { define: { __PLACE_PACKS__: JSON.stringify(DEV_ADDRESS) } };
      const addresses = {};
      built = [];
      for (const id of await placePackIds(root)) {
        const { source, stamp } = await stampedPlacePack(root, id);
        // Asked for by a name that stays, as the far lands' packs are (see landpacks.mjs): a page that was
        // loaded before the game was published again still gets a pack, as it is now, where one named after
        // what was in it would be gone.
        const fileName = `assets/place-${id}.bin`;
        built.push({ source, fileName });
        addresses[id] = `${fileName}?${stamp}`;
      }
      return { define: { __PLACE_PACKS__: JSON.stringify(addresses) } };
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const id = /^\/__place-([A-Za-z0-9-]+)\.bin(\?|$)/.exec(request.url)?.[1];
        if (!id) return next();
        try {
          const source = await placePack(root, id);
          response.setHeader('Content-Type', 'application/octet-stream');
          response.setHeader('Cache-Control', 'no-store');
          response.end(source);
        } catch (error) {
          server.config.logger.error(`The pack of ${id} could not be made:\n${error.stderr ?? error.stack}`);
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
