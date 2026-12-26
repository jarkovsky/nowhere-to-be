// Gathers the models made in Blender (models/*.glb, see models/README.md) into the one gzipped
// file a page fetches before it builds anything (see src/world/models.js), each cut down to
// what the game keeps of it (see src/world/modelpack.js). As a Vite plugin: while developing,
// the file is made when the page asks for it, and made again once a model has changed, when the
// page is also told to load again; in a build it goes out with the rest, named after what is in
// it, so a browser can keep it for good. Nothing here runs Blender: the .glb files are in the
// repository, and `npm run models` (scripts/models.mjs) is what makes them.
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readGlb } from '../src/world/glb.js';
import { packModel, packModels } from '../src/world/modelpack.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** Where the page asks for the file while developing. */
const DEV_ADDRESS = '__models.bin';

/** The model files of the project at `root`, by name, in order. */
export async function modelFiles(root = ROOT) {
  const folder = join(root, 'models');
  const names = (await readdir(folder).catch(() => [])).filter(name => name.endsWith('.glb')).sort();
  return names.map(name => ({ name: name.slice(0, -4), file: join(folder, name) }));
}

/** The gzipped file holding every model of the project at `root`. */
export async function packedModels(root = ROOT) {
  const models = {};
  for (const { name, file } of await modelFiles(root)) {
    models[name] = packModel(readGlb(await readFile(file), `models/${name}.glb`));
  }
  return gzipSync(packModels(models), { level: 9 });
}

/** The Vite plugin: serves the file while developing, and adds it to a build. */
export function modelPack() {
  let root = ROOT;
  let built = null;
  // The file as last made, and the model files it was made from, by their sizes and times.
  let made = { stamp: null, source: null };
  const current = async () => {
    const files = await modelFiles(root);
    const stats = await Promise.all(files.map(({ file }) => stat(file)));
    const stamp = files.map(({ name }, i) => `${name}:${stats[i].size}:${stats[i].mtimeMs}`).join('|');
    if (made.stamp !== stamp) made = { stamp, source: await packedModels(root) };
    return made.source;
  };
  return {
    name: 'model-pack',
    async config(config, { command }) {
      root = resolve(config.root ?? process.cwd());
      if (command !== 'build') return { define: { __MODEL_PACK__: JSON.stringify(DEV_ADDRESS) } };
      const source = await packedModels(root);
      const name = createHash('sha256').update(source).digest('hex').slice(0, 12);
      built = { source, fileName: `assets/models-${name}.bin` };
      return { define: { __MODEL_PACK__: JSON.stringify(built.fileName) } };
    },
    configureServer(server) {
      server.middlewares.use(`/${DEV_ADDRESS}`, async (_request, response) => {
        try {
          const source = await current();
          response.setHeader('Content-Type', 'application/octet-stream');
          response.setHeader('Cache-Control', 'no-store');
          response.end(source);
        } catch (error) {
          // The page builds everything in code instead (see src/world/models.js).
          server.config.logger.error(`The models could not be packed:\n${error.stack}`);
          response.statusCode = 500;
          response.end();
        }
      });
      // A model built again shows at once.
      server.watcher.add(join(root, 'models'));
      const reload = file => {
        if (file.endsWith('.glb') && dirname(file) === join(root, 'models')) server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', reload).on('change', reload).on('unlink', reload);
    },
    generateBundle() {
      if (built) this.emitFile({ type: 'asset', ...built });
    },
    // The game and the object viewer start fetching the file at once, alongside their scripts.
    transformIndexHtml(_html, { filename }) {
      if (!/(index|viewer)\.html$/.test(filename)) return [];
      const href = built ? built.fileName : DEV_ADDRESS;
      return [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', href, crossorigin: '' }, injectTo: 'head' }];
    },
  };
}
