// Keeps models/far.json: `npm run far`. For every model that can be set down as a building (the kinds
// landmark and prop, and whatever else a place sets down so) and has a far shape that can stand in for it, the
// record has how far that far shape is from the near one at the most and how far its outline is, in metres (see
// "The far shape of a building" in models/README.md, and farOf in src/world/landmarks/homes.js, which works them
// out). A model whose far shape is that of the whole has one row, called as it is; a kit of pieces has one for
// each piece that has a far shape, `<model>/<piece>`. The game reads them from the record, since working them out
// takes a tenth of a second each; `npm test` (tests/models.test.js) fails when the record is not what the
// models measure.
//
//   npm run far              measures them all and writes the record again
//   npm run far -- --check   says which rows are behind and fails if any is, writing nothing
//
// Run it after `npm run models` has built a building again, and commit the record with the model.
import { readdirSync, readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import '../tests/dom.js';

const here = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(here), '..');
export const RECORD = join(ROOT, 'models/far.json');
/** The kinds of model that `building()` sets down. */
const KINDS = ['landmark', 'prop'];
const rounded = metres => Math.round(metres * 1000) / 1000;

/**
 * The models the places set down as buildings: each named in a `building('<name>')`, and, in a file that hands
 * `building` a name it keeps in a table, each landmark or prop the file names anywhere but in a `model('<name>')`.
 * `models` is the manifest's list of them.
 */
export function setDownAsBuildings(models) {
  const places = join(ROOT, 'src/world/landmarks');
  const set = new Set();
  for (const file of readdirSync(places).filter(file => file.endsWith('.js'))) {
    const source = readFileSync(join(places, file), 'utf8');
    for (const [, name] of source.matchAll(/\bbuilding\('([a-z0-9]+)'\)/g)) set.add(name);
    if (!/(?<!function )\bbuilding\((?!['")])|\(building\)/.test(source)) continue;
    for (const [, name] of source.matchAll(/(?<!\b(?:model|fileOf)\()'([a-z0-9]+)'/g))
      if (KINDS.includes(models[name]?.kind)) set.add(name);
  }
  return set;
}

/** What the record is to have: for each far shape such a model is drawn with, by its row, in order, `{ apart, outline }`. */
export async function farMeasures() {
  const { farRowsOf } = await import('../src/world/landmarks/homes.js');
  const { models } = JSON.parse(await readFile(join(ROOT, 'models/manifest.json'), 'utf8'));
  const set = setDownAsBuildings(models);
  const measures = {};
  for (const name of Object.keys(models)) {
    if (!models[name].far || !(KINDS.includes(models[name].kind) || set.has(name))) continue;
    for (const [row, { why, apart, outline }] of farRowsOf(name))
      if (!why) measures[row] = { apart: rounded(apart), outline: rounded(outline) };
  }
  return Object.fromEntries(
    Object.keys(measures)
      .sort()
      .map(row => [row, measures[row]]),
  );
}

/** The rows of `record` that are not what `measures` has, and those it lacks or has too many of: a sentence each. */
export function behind(record, measures) {
  const said = row => (row ? `${row.apart} m apart, its outline ${row.outline} m` : 'nothing');
  return [...new Set([...Object.keys(record), ...Object.keys(measures)])]
    .sort()
    .filter(name => said(record[name]) !== said(measures[name]))
    .map(name => `${name}: the record has ${said(record[name])}, and it measures ${said(measures[name])}`);
}

if (process.argv[1] === here) {
  const measures = await farMeasures();
  const record = JSON.parse(await readFile(RECORD, 'utf8').catch(() => '{}'));
  const stale = behind(record, measures);
  for (const line of stale) console.log(line);
  if (process.argv.includes('--check')) {
    console.log(
      stale.length
        ? 'models/far.json is behind: `npm run far` writes it again.'
        : 'models/far.json is as the models measure.',
    );
    process.exit(stale.length ? 1 : 0);
  }
  const prettier = await import('prettier');
  const written = await prettier.format(JSON.stringify(measures), {
    ...(await prettier.resolveConfig(RECORD)),
    filepath: RECORD,
  });
  if (stale.length) await writeFile(RECORD, written);
  console.log(
    `${Object.keys(measures).length} far shapes measured; models/far.json ${stale.length ? 'written' : 'was right'}.`,
  );
  process.exit(0);
}
