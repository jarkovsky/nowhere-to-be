// Gathers the models made in Blender (models/*.glb, see models/README.md) into the one gzipped
// file a page fetches before it builds anything (see src/world/models.js), each cut down to
// what the game keeps of it (see src/world/modelpack.js). Those that only a far land uses are left
// out: they go in that land's pack (see ownModels, and landpacks.mjs). As a Vite plugin: while developing,
// the file is made when the page asks for it, and made again once a model has changed, when the
// page is also told to load again; in a build it goes out with the rest, named after what is in
// it, so a browser can keep it for good. Nothing here runs Blender: the .glb files are in the
// repository, and `npm run models` (scripts/models.mjs) is what makes them.
import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { readGlb } from '../src/world/glb.js';
import { packModel, packModels } from '../src/world/modelpack.js';
import { sources } from './sources.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
/** Where the page asks for the file while developing. */
const DEV_ADDRESS = '__models.bin';

/** The model files of the project at `root`, by name, in order. */
export async function modelFiles(root = ROOT) {
  const folder = join(root, 'models');
  const names = (await readdir(folder).catch(() => [])).filter(name => name.endsWith('.glb')).sort();
  return names.map(name => ({ name: name.slice(0, -4), file: join(folder, name) }));
}

const farLands = root => import(pathToFileURL(join(root, 'src/world/farlands.js')).href);

/** The ids of the far lands, in order: those that are open. */
export async function landIds(root = ROOT) {
  const { FAR_LANDS } = await farLands(root);
  return FAR_LANDS.map(land => land.id);
}

/** The ids of the lands that are closed (see OPEN in src/world/farlands.js), of which nothing is to be fetched. */
export async function closedIds(root = ROOT) {
  const { OPEN } = await farLands(root);
  return Object.keys(OPEN).filter(id => !OPEN[id]);
}

/**
 * Who names each model, in quotes, in the project's code: `lands`, the ids of the far lands in whose files
 * it is, `closed`, those of the closed ones, and `others`, the rest of the game's files that do. A land's files are
 * those in src/world/landmarks whose names begin with its id. The object viewer in src/dev isn't counted, as it has
 * every pack.
 */
export async function whoNames(root = ROOT) {
  const closed = await closedIds(root);
  const ids = [...(await landIds(root)), ...closed];
  const named = new Map((await modelFiles(root)).map(({ name }) => [name, { lands: [], closed: [], others: [] }]));
  const folder = join(root, 'src/world/landmarks') + sep;
  const viewer = join(root, 'src/dev') + sep;
  for (const file of await sources(join(root, 'src'))) {
    if (file.startsWith(viewer)) continue;
    const land = file.startsWith(folder) ? ids.find(id => basename(file).startsWith(id)) : undefined;
    const quoted = new Set((await readFile(file, 'utf8')).match(/(?<=(['"`]))[a-z0-9]+(?=\1)/g));
    for (const name of quoted) {
      const who = named.get(name);
      if (!who) continue;
      const list = closed.includes(land) ? who.closed : who.lands;
      if (!land) who.others.push(relative(root, file));
      else if (!list.includes(land)) list.push(land);
    }
  }
  return named;
}

/**
 * Which models are a far land's own, by name: the ids of the lands whose packs they go in. It follows
 * from the code, as a model is asked for by its name: one that only lands' files name is theirs. Any
 * other is there from the start, so a name that is made up as the game runs, or happens to be a word
 * somewhere else, costs a little of the first download and nothing worse.
 */
export async function ownModels(root = ROOT) {
  const named = [...(await whoNames(root))].filter(([, { lands, others }]) => lands.length && !others.length);
  return Object.fromEntries(named.map(([name, { lands }]) => [name, lands]));
}

/** The models that only closed lands use, by name: they go nowhere. */
export async function leftOut(root = ROOT) {
  const named = [...(await whoNames(root))];
  return named
    .filter(([, { lands, closed, others }]) => closed.length && !lands.length && !others.length)
    .map(([name]) => name);
}

/** What was last read of each project's models, and the files it was read from, by their sizes and times. */
const read = new Map();

/**
 * Every model of the project at `root` as the game keeps it, by where it goes: `start` is there before
 * anything is built, `lands` has those of each far land by its id, and `elsewhere` says of each of
 * these which lands it is in (see ownModels). One that only closed lands use is in none of them. Read again only once a model or the code has changed.
 */
export async function keptModels(root = ROOT) {
  const files = await modelFiles(root);
  const watched = [...files.map(({ file }) => file), ...(await sources(join(root, 'src')))];
  const stats = await Promise.all(watched.map(file => stat(file)));
  const stamp = watched.map((file, i) => `${file}:${stats[i].size}:${stats[i].mtimeMs}`).join('|');
  const last = read.get(root);
  if (last?.stamp === stamp) return last.kept;
  const elsewhere = await ownModels(root);
  const out = await leftOut(root);
  const kept = { start: {}, lands: {}, elsewhere };
  for (const { name, file } of files) {
    if (out.includes(name)) continue;
    const model = packModel(readGlb(await readFile(file), `models/${name}.glb`));
    if (!elsewhere[name]) kept.start[name] = model;
    for (const id of elsewhere[name] ?? []) (kept.lands[id] ??= {})[name] = model;
  }
  read.set(root, { stamp, kept });
  return kept;
}

/** The gzipped file holding the models a page starts with, of the project at `root`. */
export async function packedModels(root = ROOT) {
  const { start, elsewhere } = await keptModels(root);
  return gzipSync(packModels(start, elsewhere), { level: 9 });
}

/** The Vite plugin: serves the file while developing, and adds it to a build. */
export function modelPack() {
  let root = ROOT;
  let built = null;
  // The file as last made, and what it was made of.
  let made = { kept: null, source: null };
  const current = async () => {
    const kept = await keptModels(root);
    if (made.kept !== kept) made = { kept, source: await packedModels(root) };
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
