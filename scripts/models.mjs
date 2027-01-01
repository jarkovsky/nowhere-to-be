// Builds the models made in Blender: `npm run models` runs Blender, without its window, on every
// models/<name>.py whose source (the script itself, with the shared helpers in models/kit/ and
// those of any package there that the script names, as the vehicles name kit.vehicle) has
// changed since models/manifest.json was written, checks each file it writes against the
// contract (see models/README.md and src/world/glb.js) and writes the manifest again: for each
// model the hash of its source, the Blender that built it, its size and its nodes.
// `npm run models -- offroader swatch` builds those whether they have changed or not, and
// `npm run models -- --all` every one.
//
// Blender is found from the BLENDER environment variable, or as `blender` on the path, or where
// it is usually installed. It is needed only here: the .glb files are in the repository, and
// neither the build nor the tests run this.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { readGlb } from '../src/world/glb.js';

const here = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(here), '..');

/**
 * The most a model of each kind may take: triangles drawn near, everything included, and the
 * bytes of its file. Today's vehicles built in code take 3,200 to 8,200 triangles.
 */
export const BUDGETS = {
  // A vehicle from the garage, which the player drives and sees closest.
  garage: { triangles: 16000, bytes: 600e3 },
  // One of those whose words and signs are painted on it as triangles: the first responders.
  livery: { triangles: 30000, bytes: 1150e3, wheel: 1300 },
  // A vehicle only ever seen in traffic.
  traffic: { triangles: 9000, bytes: 360e3 },
  // A works or farm machine.
  machine: { triangles: 10000, bytes: 400e3 },
  animal: { triangles: 2500, bytes: 100e3 },
  // A big one with a skin all in one piece that bends at its joints, seen from a few metres off: the savanna's.
  beast: { triangles: 8000, bytes: 290e3 },
  // A building or a structure that stands once and is driven up to: a mountain hut, a church, a lookout tower.
  landmark: { triangles: 8000, bytes: 360e3 },
  // Anything else small, the swatch among them.
  prop: { triangles: 3000, bytes: 150e3 },
};
/** The most the far shape may take, and one wheel unless its kind says otherwise. */
export const FAR_TRIANGLES = 1500;
export const WHEEL_TRIANGLES = 700;

const sha = bytes => createHash('sha256').update(bytes).digest('hex').slice(0, 16);
/** A source file's text with its line ends made the same on every system, so its hash is too. */
const text = async file => (await readFile(file, 'utf8')).replace(/\r\n/g, '\n');

/** The names of the models that have a script, in order. */
export async function modelSources(root = ROOT) {
  const names = await readdir(join(root, 'models'));
  return names
    .filter(name => name.endsWith('.py'))
    .map(name => name.slice(0, -3))
    .sort();
}

/**
 * The hash of everything the model called `name` is built from: its script, the shared helpers,
 * and the helpers of each package of the kit that its script names (`from kit.vehicle import`).
 */
export async function sourceHash(name, root = ROOT) {
  const script = await text(join(root, 'models', `${name}.py`));
  const packages = (await readdir(join(root, 'models/kit'), { withFileTypes: true }))
    .filter(entry => entry.isDirectory() && new RegExp(`\\bkit\\.${entry.name}\\b`).test(script))
    .map(entry => `kit/${entry.name}`)
    .sort();
  const hash = createHash('sha256');
  for (const folder of ['kit', ...packages]) {
    const helpers = (await readdir(join(root, 'models', folder))).filter(file => file.endsWith('.py')).sort();
    for (const file of helpers) hash.update(`${folder}/${file}`).update(await text(join(root, 'models', folder, file)));
  }
  return hash.update(`${name}.py`).update(script).digest('hex').slice(0, 16);
}

/** What the manifest says of a model file: its kind, its size and its nodes, each with its parent and its triangles. */
export function describeModel(bytes, file) {
  const { kind, nodes, meshes } = readGlb(bytes, file);
  const listed = nodes.map(node => ({
    name: node.name,
    parent: nodes[node.parent]?.name ?? null,
    triangles: node.mesh < 0 ? 0 : meshes[node.mesh].index.length / 3,
  }));
  const isFar = node => node.name === 'far' || node.name.startsWith('far.');
  const count = wanted => listed.filter(wanted).reduce((sum, node) => sum + node.triangles, 0);
  return {
    kind,
    file: sha(bytes),
    bytes: bytes.length,
    triangles: count(node => !isFar(node)),
    far: count(isFar),
    nodes: listed,
  };
}

/** The Blender to run, or null if there is none to be found. */
function findBlender() {
  const works = command => {
    try {
      execFileSync(command, ['--version'], { stdio: 'pipe' });
      return true;
    } catch {
      return false;
    }
  };
  if (process.env.BLENDER) return works(process.env.BLENDER) ? process.env.BLENDER : null;
  if (works('blender')) return 'blender';
  const usual = {
    darwin: ['/Applications/Blender.app/Contents/MacOS/Blender'],
    linux: ['/usr/bin/blender', '/usr/local/bin/blender', '/snap/bin/blender'],
    win32: (() => {
      const folder = 'C:\\Program Files\\Blender Foundation';
      if (!existsSync(folder)) return [];
      // The newest of the versions installed side by side.
      return readdirSync(folder)
        .sort()
        .reverse()
        .map(version => join(folder, version, 'blender.exe'));
    })(),
  }[process.platform];
  return (usual ?? []).find(path => existsSync(path) && works(path)) ?? null;
}

async function main(words) {
  const all = words.includes('--all');
  const named = words.filter(word => !word.startsWith('--'));
  const sources = await modelSources();
  const unknown = named.filter(name => !sources.includes(name));
  if (unknown.length) {
    console.error(`No such model: ${unknown.join(', ')}. The models are: ${sources.join(', ')}.`);
    process.exit(1);
  }
  const manifestFile = join(ROOT, 'models/manifest.json');
  const old = JSON.parse(await readFile(manifestFile, 'utf8').catch(() => '{"models":{}}'));

  // Which need building: the ones asked for, or those whose source or file is not what the manifest has.
  const hashes = Object.fromEntries(await Promise.all(sources.map(async name => [name, await sourceHash(name)])));
  const stale = [];
  for (const name of sources) {
    const row = old.models[name];
    const file = join(ROOT, 'models', `${name}.glb`);
    const fresh = row?.source === hashes[name] && existsSync(file) && sha(await readFile(file)) === row.file;
    if (all || named.includes(name) || (!named.length && !fresh)) stale.push(name);
  }
  const strays = (await readdir(join(ROOT, 'models')))
    .filter(name => name.endsWith('.glb') && !sources.includes(name.slice(0, -4)))
    .map(name => `models/${name}`);
  if (strays.length) console.warn(`No script builds ${strays.join(', ')}: a model file needs its source beside it.`);

  const models = {};
  for (const name of sources) if (old.models[name] && !stale.includes(name)) models[name] = old.models[name];
  if (stale.length) {
    const blender = findBlender();
    if (!blender) {
      console.error(
        process.env.BLENDER
          ? `BLENDER is set to ${process.env.BLENDER}, which does not run.`
          : 'Blender was not found. Install it (blender.org), or set the BLENDER environment variable to its program.',
      );
      console.error(`Not built: ${stale.join(', ')}.`);
      process.exit(1);
    }
    const version = execFileSync(blender, ['--version'], { encoding: 'utf8' }).match(/Blender (\d+\.\d+\.\d+)/)?.[1];
    // Each is written aside first, so a build that fails leaves the model that was there.
    const scratch = join(ROOT, 'node_modules/.cache/models');
    await mkdir(scratch, { recursive: true });
    // One that fails stops the run, but those built before it keep their rows.
    const fail = (name, said) => {
      console.error(said);
      process.exitCode = 1;
      for (const left of stale.splice(stale.indexOf(name))) if (old.models[left]) models[left] = old.models[left];
    };
    try {
      for (const name of [...stale]) {
        const started = performance.now();
        const made = join(scratch, `${name}.glb`);
        const script = join(ROOT, 'models', `${name}.py`);
        let notes;
        try {
          // A script that fails must fail the run, and leaves no compiled Python beside the sources.
          const { stdout } = await promisify(execFile)(
            blender,
            ['-b', '--factory-startup', '--python-exit-code', '1', '-P', script, '--', made],
            { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, maxBuffer: 64e6 },
          );
          notes = stdout.split('\n').filter(line => line.startsWith('NOTE '));
        } catch (error) {
          const said = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim().split('\n').slice(-25).join('\n');
          fail(name, `models/${name}.py failed:\n${said || error.message}`);
          break;
        }
        const bytes = await readFile(made);
        // Refused here, with the reason, if it is not to the contract.
        const row = describeModel(bytes, `models/${name}.glb`);
        const { kind, file, ...sizes } = row;
        const budget = BUDGETS[kind];
        if (!budget) {
          fail(
            name,
            `models/${name}.py says its model is a ${kind}: export(kind, __file__) takes one of ${Object.keys(BUDGETS).join(', ')}.`,
          );
          break;
        }
        models[name] = { kind, source: hashes[name], file, blender: version, ...sizes };
        await rename(made, join(ROOT, 'models', `${name}.glb`));
        const over = row.triangles > budget.triangles || row.bytes > budget.bytes;
        console.log(
          `${name}: ${row.triangles} triangles, ${Math.round(row.bytes / 1000)} kB, ${row.nodes.length} nodes, in ${((performance.now() - started) / 1000).toFixed(1)} s` +
            (over ? ` (over the ${budget.triangles} triangles or ${budget.bytes / 1000} kB a ${kind} may take)` : ''),
        );
        // What the script has to say of the model, as where its far shape is another colour than it (kit/far).
        for (const note of notes) console.log(`  ${note.slice(5)}`);
      }
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  }

  // Laid out as the rest of the repository is, so the formatting check passes it.
  const prettier = await import('prettier');
  const sorted = Object.fromEntries(
    Object.keys(models)
      .sort()
      .map(name => [name, models[name]]),
  );
  const written = await prettier.format(JSON.stringify({ models: sorted }), {
    ...(await prettier.resolveConfig(manifestFile)),
    filepath: manifestFile,
  });
  if (written !== (await readFile(manifestFile, 'utf8').catch(() => ''))) await writeFile(manifestFile, written);
  if (stale.length) console.log(`Built ${stale.join(', ')}.`);
  else if (!process.exitCode) console.log('Every model is up to date.');
}

// Run by itself: node scripts/models.mjs [names...] [--all].
if (process.argv[1] === here) await main(process.argv.slice(2));
