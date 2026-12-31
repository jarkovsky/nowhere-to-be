// Keeps models/far.json: `npm run far`. For every model that can be set down as a building (the kinds
// landmark and prop) and has a far shape that can stand in for it, the record has how far that far shape is
// from the near one at the most and how far its outline is, in metres (see "The far shape of a building" in
// models/README.md, and farOf in src/world/landmarks/homes.js, which works them out). The game reads them
// from the record, since working them out takes a tenth of a second a model; `npm test`
// (tests/models.test.js) fails when the record is not what the models measure.
//
//   npm run far              measures them all and writes the record again
//   npm run far -- --check   says which rows are behind and fails if any is, writing nothing
//
// Run it after `npm run models` has built a building again, and commit the record with the model.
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

/** What the record is to have: for each such model by name, in order, `{ apart, outline }`. */
export async function farMeasures() {
  const { farShapeOf } = await import('../src/world/landmarks/homes.js');
  const { models } = JSON.parse(await readFile(join(ROOT, 'models/manifest.json'), 'utf8'));
  const measures = {};
  for (const name of Object.keys(models).sort()) {
    if (!KINDS.includes(models[name].kind) || !models[name].far) continue;
    const { why, apart, outline } = farShapeOf(name);
    if (!why) measures[name] = { apart: rounded(apart), outline: rounded(outline) };
  }
  return measures;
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
