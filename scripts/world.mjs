// Works out the parts of the world that are plain data ahead of time (see src/world/compile.js)
// and hands them to the page as one gzipped file, so a visit loads them rather than working them
// out again, with where each landmark lies (see landmarkCensus in src/world/landmarks/index.js).
// As a Vite plugin: while developing, the file is made when the page asks for it and made again
// once anything it is worked out from has changed; in a build it goes out with the rest, named
// after what is in it, so a browser can keep it for good. The file is worked out in a
// Node process of its own each time, which starts with nothing left over from the time before.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';

const here = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(here), '..');
/** Where the page asks for the file while developing, and for the one with the far lands' ground. */
const DEV_ADDRESS = '__world.bin';
const DEV_LANDS = '__lands.bin';

/** Every file under `folder` whose name ends in `ending`, in a settled order. */
async function sources(folder, ending = '.js') {
  const entries = await readdir(folder, { withFileTypes: true });
  const found = await Promise.all(
    entries.map(entry => {
      const path = join(folder, entry.name);
      return entry.isDirectory() ? sources(path, ending) : entry.name.endsWith(ending) ? [path] : [];
    }),
  );
  return found.flat().sort();
}

/** A name for the world as it stands: it changes when anything the file is worked out from does. */
export async function fingerprint(root) {
  const files = [
    ...(await sources(join(root, 'src/world'))),
    ...(await sources(join(root, 'src/core'))),
    // The landmarks' machines and trains, which count towards how far each landmark reaches.
    ...(await sources(join(root, 'src/vehicles'))),
    // And the models made in Blender that any of them is built from (see src/world/models.js).
    ...(await sources(join(root, 'models'), '.glb')),
    join(root, 'tests/dom.js'),
    join(root, 'package-lock.json'),
    here,
  ];
  const hash = createHash('sha256');
  for (const file of files) hash.update(file.slice(root.length)).update(await readFile(file));
  return hash.digest('hex').slice(0, 12);
}

/** The file with the far lands' ground, which is made along with the world's and kept beside it. */
const landsBeside = file => join(dirname(file), basename(file).replace(/^world-/, 'lands-'));

/** Works the world out and writes it, gzipped, to `file`, and the far lands' ground beside it. */
async function write(root, file) {
  const from = path => import(pathToFileURL(join(root, path)).href);
  // The landmarks' signs are painted on canvases, which Node doesn't have: it is given stand-ins.
  await from('tests/dom.js');
  const [{ compileFarLands, compileWorld }, { pack }, { landmarkCensus }] = await Promise.all([
    from('src/world/compile.js'),
    from('src/world/pack.js'),
    from('src/world/landmarks/index.js'),
  ]);
  await mkdir(dirname(file), { recursive: true });
  // And where each landmark lies, so the page can leave those far from the start until it has started.
  const world = { ...compileWorld(), landmarks: landmarkCensus() };
  await writeFile(landsBeside(file), gzipSync(pack(compileFarLands()), { level: 9 }));
  await writeFile(file, gzipSync(pack(world), { level: 9 }));
  // The ones made for the world as it was before are no use any more.
  for (const name of await readdir(dirname(file))) {
    const path = join(dirname(file), name);
    if (/^(world|lands)-/.test(name) && path !== file && path !== landsBeside(file)) await rm(path);
  }
}

const making = new Map();

/**
 * The path of the file holding the world of the project at `root` as it stands now. It is kept
 * from one run to the next, and only worked out again once its sources have changed.
 */
export async function compiledWorldFile(root = ROOT) {
  const file = join(root, 'node_modules/.cache/world', `world-${await fingerprint(root)}.bin`);
  if (existsSync(file) && existsSync(landsBeside(file))) return file;
  // Asked for again while it is being made, the same making answers both.
  if (!making.has(file)) {
    const run = promisify(execFile)(process.execPath, [here, root, file]).then(() => file);
    making.set(
      file,
      run.finally(() => making.delete(file)),
    );
  }
  return making.get(file);
}

/** The Vite plugin: serves the file while developing, and adds it to a build. */
export function compiledWorld() {
  let root = ROOT;
  let built = null;
  let lands = null;
  return {
    name: 'compiled-world',
    async config(config, { command }) {
      root = resolve(config.root ?? process.cwd());
      if (command !== 'build') {
        return { define: { __WORLD_PACK__: JSON.stringify(DEV_ADDRESS), __LANDS_PACK__: JSON.stringify(DEV_LANDS) } };
      }
      // Named after what is in it: while the world stays as it is, so does the name, whatever else changes.
      const file = await compiledWorldFile(root);
      const asset = async (kind, path) => {
        const source = await readFile(path);
        const name = createHash('sha256').update(source).digest('hex').slice(0, 12);
        return { source, fileName: `assets/${kind}-${name}.bin` };
      };
      built = await asset('world', file);
      lands = await asset('lands', landsBeside(file));
      return {
        define: { __WORLD_PACK__: JSON.stringify(built.fileName), __LANDS_PACK__: JSON.stringify(lands.fileName) },
      };
    },
    configureServer(server) {
      const serve = pick => async (_request, response) => {
        try {
          const source = await readFile(pick(await compiledWorldFile(root)));
          response.setHeader('Content-Type', 'application/octet-stream');
          response.setHeader('Cache-Control', 'no-store');
          response.end(source);
        } catch (error) {
          // The page works the world out for itself instead (see src/world/compiled.js).
          server.config.logger.error(
            `The world could not be worked out ahead of time:\n${error.stderr ?? error.stack}`,
          );
          response.statusCode = 500;
          response.end();
        }
      };
      server.middlewares.use(
        `/${DEV_ADDRESS}`,
        serve(file => file),
      );
      server.middlewares.use(`/${DEV_LANDS}`, serve(landsBeside));
    },
    generateBundle() {
      for (const asset of [built, lands]) if (asset) this.emitFile({ type: 'asset', ...asset });
    },
    // The game and the object viewer start fetching the file at once, alongside their scripts.
    transformIndexHtml(_html, { filename }) {
      if (!/(index|viewer)\.html$/.test(filename)) return [];
      const href = built ? built.fileName : DEV_ADDRESS;
      return [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', href, crossorigin: '' }, injectTo: 'head' }];
    },
  };
}

// Run by itself: node scripts/world.mjs <project folder> <file to write>.
if (process.argv[1] === here) {
  const [root = ROOT, file] = process.argv.slice(2);
  if (!file) throw new Error('Usage: node scripts/world.mjs <project folder> <file to write>');
  await write(resolve(root), resolve(file));
}
