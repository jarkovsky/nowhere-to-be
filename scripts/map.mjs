// Paints the ground and the water of the map's pictures ahead of time (see mapPieces and
// regionPixels in src/ui/mapart.js), a file for each piece, as they take a page many seconds. As a
// Vite plugin, like the compiled world's (see world.mjs): while developing, they are painted when
// the map is first opened and again once anything they are painted from has changed; a build has
// them in a folder named after what is in them. The page fetches a piece when it is about to be seen.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { png } from './png.mjs';
import { fingerprint } from './world.mjs';

const here = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(here), '..');
/** Where the page asks for the files while developing. */
const DEV_ADDRESS = '__map/';
/** What the folders the files are kept in are called. */
const OURS = /^painted-map-[0-9a-f]{12}(\.\d+)?$/;

/** Paints every piece of the map and writes each to its file in `folder`. */
async function write(root, folder) {
  const from = path => import(pathToFileURL(join(root, path)).href);
  const [{ mapPieces, regionPixels }, { pack }] = await Promise.all([
    from('src/ui/mapart.js'),
    from('src/world/pack.js'),
  ]);
  // Under another name until all of them are there, so half a map is never taken for a whole one.
  const making = `${folder}.${process.pid}`;
  await mkdir(making, { recursive: true });
  for (const piece of mapPieces()) {
    const work = regionPixels(piece);
    let step = work.next();
    while (!step.done) step = work.next();
    const { ground, water } = step.value;
    const image = picture => new Uint8Array(png(picture));
    const file = pack({
      ground: image(ground),
      water: water.map(tile => ({ x: tile.x, y: tile.y, png: image(tile) })),
    });
    await writeFile(join(making, `${piece.id}.bin`), file);
  }
  await rm(folder, { recursive: true, force: true });
  await rename(making, folder);
  // The ones painted of the world as it was before are no use any more. Nothing else there is touched.
  for (const name of await readdir(dirname(folder))) {
    if (OURS.test(name) && name !== basename(folder))
      await rm(join(dirname(folder), name), { recursive: true, force: true });
  }
}

const making = new Map();

/** The folder with the pictures of the map of the project at `root` as it stands now, painted only once its sources have changed. */
export async function paintedMapFolder(root = ROOT) {
  const hash = createHash('sha256').update(await fingerprint(root));
  for (const file of ['src/ui/mapart.js', 'scripts/map.mjs', 'scripts/png.mjs']) {
    hash.update(await readFile(join(root, file)));
  }
  const folder = join(root, 'node_modules/.cache', `painted-map-${hash.digest('hex').slice(0, 12)}`);
  if (existsSync(folder)) return folder;
  if (!making.has(folder)) {
    const run = promisify(execFile)(process.execPath, [here, root, folder]).then(() => folder);
    making.set(
      folder,
      run.finally(() => making.delete(folder)),
    );
  }
  return making.get(folder);
}

/** The Vite plugin: serves the files while developing, and adds them to a build. */
export function paintedMap() {
  let root = ROOT;
  let built = [];
  return {
    name: 'painted-map',
    async config(config, { command }) {
      root = resolve(config.root ?? process.cwd());
      if (command !== 'build') return { define: { __MAP_PICTURES__: JSON.stringify(DEV_ADDRESS) } };
      const folder = await paintedMapFolder(root);
      const names = (await readdir(folder)).sort();
      const sources = await Promise.all(names.map(name => readFile(join(folder, name))));
      const hash = createHash('sha256');
      for (const source of sources) hash.update(source);
      const address = `assets/map-${hash.digest('hex').slice(0, 12)}/`;
      built = sources.map((source, k) => ({ source, fileName: `${address}${names[k]}` }));
      return { define: { __MAP_PICTURES__: JSON.stringify(address) } };
    },
    configureServer(server) {
      server.middlewares.use(`/${DEV_ADDRESS}`, async (request, response) => {
        try {
          const name = basename(new URL(request.url, 'http://localhost').pathname);
          const source = await readFile(join(await paintedMapFolder(root), name));
          response.setHeader('Content-Type', 'application/octet-stream');
          response.setHeader('Cache-Control', 'no-store');
          response.end(source);
        } catch (error) {
          // The page paints the piece for itself instead (see src/ui/mapart.js).
          server.config.logger.error(`The map could not be painted ahead of time:\n${error.stderr ?? error.stack}`);
          response.statusCode = 500;
          response.end();
        }
      });
    },
    generateBundle() {
      for (const file of built) this.emitFile({ type: 'asset', ...file });
    },
  };
}

// Run by itself: node scripts/map.mjs <project folder> <folder to write>.
if (process.argv[1] === here) {
  const [root = ROOT, folder] = process.argv.slice(2);
  if (!folder) throw new Error('Usage: node scripts/map.mjs <project folder> <folder to write>');
  await write(resolve(root), resolve(folder));
}
