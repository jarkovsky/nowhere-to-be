// Counts the shapes that are typed in code, file by file, and holds them against the record in models/typed.json.
// AGENTS.md has the rule: a thing with a shape of its own is modelled in Blender, and typed shapes are for the land.
//
//   npm run typed                  where the world stands: every file that types shapes, by kind, and the totals
//   npm run typed -- hut farm      each typed shape in the files whose names have one of the words, by line
//   npm run typed -- --lower       lowers the record to what is there now; it never raises it, and adds nothing
//
// A typed shape is a place in the source where a shape is made:
//
//   new THREE.BoxGeometry(…)       any geometry of three.js but the bare BufferGeometry, which only holds corners
//   .setAttribute('position', …)   corners handed to a geometry as a list, and .setFromPoints(…)
//   parts.box(…), parts.beam(…)    a builder's box
//   roof(…), faces.wall(…)         a call of a function or a method written in src/ that does any of these, however
//                                  far down: so a shape is counted where it is asked for, as well as where its
//                                  helper is written
//
// A call is followed by its name: through the file's imports, `this`, an object or a class the name is bound to. A
// method called on something whose class cannot be told (`faces.wall(…)` where `faces` was handed in) is counted
// when every method of that name in src/ makes shapes and nothing of JavaScript's or three.js's own has the name.
//
// Nothing in a file the record gives as land is counted, nor a call from elsewhere of what such a file makes; nor
// the corners set in a function the record lists under `copies`, which only puts a model's own corners in order.
// A land file that asks for a shape made in a file of things is at fault: the thing is to be modelled.
//
// What this cannot see is listed in models/README.md, under "The record of typed shapes".
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
// The parser the build uses: the bundler's own.
import { parseAst } from 'rollup/parseAst';

const here = fileURLToPath(import.meta.url);
const ROOT = resolve(dirname(here), '..');

/** Where the record is kept, and the folder whose files are counted. */
export const RECORD = 'models/typed.json';
const SOURCES = 'src';

/** The kinds a file with typed shapes can be recorded as, and what each means, in the order they are listed. */
export const KINDS = {
  thing: 'things still typed: each count is to reach 0',
  mixed: 'land and things in one file: the part that is a thing is to go',
  fallback: 'typed copies of what is modelled already, built only when the models cannot be fetched',
  land: 'the land itself and what grows by rule: typed for good, and not counted',
  tool: 'tools for those who work on the game: not counted',
};
/** The kinds whose shapes are counted and held. */
const HELD = ['thing', 'mixed', 'fallback'];

/** The builder's methods that make a box, whatever the builder. */
const BOXES = new Set(['box', 'beam']);

/** The names that the objects of JavaScript and of three.js have: a method called by one of them is anybody's. */
const COMMON = new Set(
  [
    Object,
    Function,
    Array,
    Map,
    Set,
    String,
    Number,
    Promise,
    Float32Array,
    THREE.Object3D,
    THREE.Mesh,
    THREE.InstancedMesh,
    THREE.BufferGeometry,
    THREE.BufferAttribute,
    THREE.Material,
    THREE.Vector2,
    THREE.Vector3,
    THREE.Quaternion,
    THREE.Matrix4,
    THREE.Color,
    THREE.Box3,
    THREE.Sphere,
    THREE.Shape,
    THREE.Curve,
  ].flatMap(Kind => {
    const names = [];
    for (let one = Kind.prototype; one; one = Object.getPrototypeOf(one))
      names.push(...Object.getOwnPropertyNames(one));
    return names;
  }),
);

// --- Reading a file ----------------------------------------------------------------------------------------------

const isFunction = node =>
  node?.type === 'FunctionDeclaration' ||
  node?.type === 'FunctionExpression' ||
  node?.type === 'ArrowFunctionExpression';

/** The names a pattern binds: `{ a, b: [c] }` binds a and c. */
function namesIn(pattern) {
  switch (pattern?.type) {
    case 'Identifier':
      return [pattern.name];
    case 'ObjectPattern':
      return pattern.properties.flatMap(one => namesIn(one.type === 'RestElement' ? one.argument : one.value));
    case 'ArrayPattern':
      return pattern.elements.flatMap(namesIn);
    case 'AssignmentPattern':
      return namesIn(pattern.left);
    case 'RestElement':
      return namesIn(pattern.argument);
    default:
      return [];
  }
}

/** The name a call goes by: `roof` in roof(…), `box` in parts.box(…), `BoxGeometry` in new THREE.BoxGeometry(…). */
const nameOf = callee =>
  callee.type === 'Identifier'
    ? callee.name
    : callee.type === 'MemberExpression' && !callee.computed
      ? callee.property.name
      : null;

/** Whether `this` is named anywhere in `node`. */
function mentionsThis(node) {
  if (node.type === 'ThisExpression') return true;
  for (const child of childrenOf(node)) if (mentionsThis(child)) return true;
  return false;
}

/** Every node under `node` that is a node itself, in turn. */
function* childrenOf(node) {
  for (const key in node) {
    const value = node[key];
    if (Array.isArray(value)) {
      for (const one of value) if (typeof one?.type === 'string') yield one;
    } else if (typeof value?.type === 'string') yield value;
  }
}

/**
 * What the count needs to know of one file: its functions (`units`: every function, method and the file's own top
 * level, each with the names it binds and the unit it lies in), the calls in it (`sites`), and what it hands out.
 */
function read(file, text) {
  const program = parseAst(text);
  const top = { file, name: '', node: program, parent: null, bindings: new Map(), owner: null };
  const found = { file, text, top, units: [top], sites: [], owners: [], exports: new Map(), stars: [] };
  const sourceOf = from => (from.startsWith('.') ? posix.normalize(posix.join(posix.dirname(file), from)) : null);
  const units = new Map();

  const unitOf = (node, name, parent, owner = null, method = null) => {
    if (units.has(node)) return units.get(node);
    const unit = { file, name, node, parent, bindings: new Map(), owner, method };
    units.set(node, unit);
    found.units.push(unit);
    return unit;
  };

  /** A class, or an object written out with functions in it: what its methods are, by name. */
  const ownerOf = (node, name, parent) => {
    if (units.has(node)) return units.get(node);
    const owner = { file, name, methods: new Map(), isClass: node.type !== 'ObjectExpression' };
    units.set(node, owner);
    found.owners.push(owner);
    const members = owner.isClass ? node.body.body : node.properties;
    for (const member of members) {
      if (member.computed || !isFunction(member.value)) continue;
      const key = member.key.name ?? member.key.value;
      const unit = unitOf(member.value, `${name}.${key}`, parent, owner, key);
      // What is read or set like a field is not called, so no call is taken for it.
      if (member.kind === 'get' || member.kind === 'set') unit.method = null;
      else owner.methods.set(key, unit);
    }
    return owner;
  };

  /** What a name stands for where it is given `value`. */
  const boundTo = (value, name, unit) => {
    if (isFunction(value)) return { unit: unitOf(value, name, unit) };
    if (value?.type === 'ObjectExpression' || value?.type === 'ClassExpression') {
      return { owner: ownerOf(value, name, unit) };
    }
    if (value?.type === 'NewExpression' && value.callee.type === 'Identifier') return { made: value.callee.name };
    return {};
  };

  /** Takes down the names that the body of `unit` binds, without going into the functions inside it. */
  const declare = (unit, node) => {
    switch (node.type) {
      case 'FunctionDeclaration':
        if (node.id) unit.bindings.set(node.id.name, { unit: unitOf(node, node.id.name, unit) });
        return;
      case 'ClassDeclaration':
        if (node.id) unit.bindings.set(node.id.name, { owner: ownerOf(node, node.id.name, unit) });
        return;
      case 'VariableDeclaration':
        for (const { id, init } of node.declarations) {
          if (id.type === 'Identifier') unit.bindings.set(id.name, boundTo(init, id.name, unit));
          else for (const name of namesIn(id)) unit.bindings.set(name, {});
        }
        break;
      case 'ImportDeclaration':
        for (const one of node.specifiers) {
          const from = sourceOf(node.source.value);
          const name = one.type === 'ImportDefaultSpecifier' ? 'default' : one.imported?.name;
          unit.bindings.set(one.local.name, one.type === 'ImportNamespaceSpecifier' ? { all: from } : { from, name });
        }
        return;
      case 'ExportNamedDeclaration':
        if (node.declaration) {
          declare(unit, node.declaration);
          const names =
            node.declaration.type === 'VariableDeclaration'
              ? node.declaration.declarations.flatMap(one => namesIn(one.id))
              : [node.declaration.id.name];
          for (const name of names) found.exports.set(name, { local: name });
        }
        for (const one of node.specifiers) {
          found.exports.set(
            one.exported.name,
            node.source ? { from: sourceOf(node.source.value), name: one.local.name } : { local: one.local.name },
          );
        }
        return;
      case 'ExportDefaultDeclaration': {
        const value = node.declaration;
        if (value.type === 'Identifier') found.exports.set('default', { local: value.name });
        else {
          unit.bindings.set('default', value.id ? {} : boundTo(value, 'default', unit));
          if (value.id) declare(unit, value);
          found.exports.set('default', { local: value.id?.name ?? 'default' });
        }
        return;
      }
      case 'ExportAllDeclaration':
        found.stars.push(sourceOf(node.source.value));
        return;
      default:
        if (isFunction(node) || node.type === 'ClassExpression') return;
    }
    for (const child of childrenOf(node)) declare(unit, child);
  };

  /** Goes through `unit`, taking down its calls and going into the functions inside it. */
  const enter = unit => {
    const { node } = unit;
    if (node.type !== 'Program') for (const name of node.params.flatMap(namesIn)) unit.bindings.set(name, {});
    for (const child of childrenOf(node)) declare(unit, child);
    const visit = inner => {
      if (isFunction(inner)) return enter(unitOf(inner, '', unit));
      if (inner.type === 'ClassDeclaration' || inner.type === 'ClassExpression' || inner.type === 'ObjectExpression') {
        ownerOf(inner, inner.id?.name ?? '', unit);
      }
      if (inner.type === 'CallExpression' || inner.type === 'NewExpression') found.sites.push({ node: inner, unit });
      for (const child of childrenOf(inner)) visit(child);
    };
    for (const child of childrenOf(node)) visit(child);
  };
  enter(top);
  return found;
}

// --- Counting ----------------------------------------------------------------------------------------------------

/** The kind the record gives `file`, with what it says of it: by its own name, or by a folder it lies in. */
export function recordedAs(record, file) {
  for (const kind of Object.keys(KINDS)) {
    const files = record[kind] ?? {};
    if (file in files) return { kind, entry: files[file] };
    const folder = Object.keys(files).find(name => name.endsWith('/') && file.startsWith(name));
    if (folder) return { kind, entry: files[folder] };
  }
  return { kind: null, entry: null };
}

/** How many shapes the record allows a file whose entry is `entry`: a number, or { shapes } with what is said of it. */
const allowed = entry => (typeof entry === 'number' ? entry : (entry?.shapes ?? 0));

/**
 * The typed shapes in `sources` (a Map of each file's name to its text), given what `record` says is land, a tool
 * or a copy: a Map of each file that has any to the list of them, each { line, what, fallback }, in the order they
 * stand. `fallback` is the name of the function it lies in, where the record lists that as a typed copy of a model.
 */
export function typedShapes(sources, record = {}) {
  const files = new Map([...sources].map(([file, text]) => [file, read(file, text)]));
  const kindOf = new Map([...sources.keys()].map(file => [file, recordedAs(record, file).kind]));
  /** Whether what a file makes is counted where it is asked for: not the land, and not the tools. */
  const counted = file => kindOf.get(file) !== 'land' && kindOf.get(file) !== 'tool';
  /** The function among those `listed` by name that `unit` is, or lies in: its name, or null. */
  const within = (listed, unit) => {
    for (let one = unit; listed && one; one = one.parent) if (Object.hasOwn(listed, one.name)) return one.name;
    return null;
  };
  const copies = (file, unit) => within(record.copies?.[file], unit) !== null;
  const fileOf = from => (files.has(from) ? from : files.has(`${from}.js`) ? `${from}.js` : null);

  /** What a file hands out as `name`: { unit }, { owner } or nothing. */
  const handedOut = (file, name, seen = new Set()) => {
    const found = files.get(file);
    if (!found || seen.has(`${file} ${name}`)) return {};
    seen.add(`${file} ${name}`);
    const out = found.exports.get(name);
    if (out?.from) return handedOut(fileOf(out.from), out.name, seen);
    if (out) return meant(found.top.bindings.get(out.local), found.top, seen);
    for (const star of found.stars) {
      const through = handedOut(fileOf(star), name, seen);
      if (through.unit || through.owner) return through;
    }
    return {};
  };
  /** What a binding stands for in the end, followed through the files it was brought in from. */
  const meant = (binding, unit, seen = new Set()) => {
    if (!binding) return {};
    if (binding.from !== undefined) return binding.from ? handedOut(fileOf(binding.from), binding.name, seen) : {};
    if (binding.made) {
      const { owner } = meant(lookup(unit, binding.made), unit, seen);
      return owner?.isClass ? { instanceOf: owner } : {};
    }
    return binding;
  };
  const lookup = (unit, name) => {
    for (let one = unit; one; one = one.parent) if (one.bindings.has(name)) return one.bindings.get(name);
    return null;
  };
  const classAround = unit => {
    for (let one = unit; one; one = one.parent) if (one.owner) return one.owner;
    return null;
  };

  // What each call is, as far as its name tells.
  for (const found of files.values()) {
    for (const site of found.sites) {
      const { callee, type } = site.node;
      const member = callee.type === 'MemberExpression' && !callee.computed ? callee.property.name : null;
      const called = nameOf(callee);
      if (type === 'NewExpression') {
        if (called && /Geometry$/.test(called) && !/^(Instanced)?BufferGeometry$/.test(called)) {
          site.shape = `new ${called}`;
        } else if (callee.type === 'Identifier') {
          // Making one of a class runs its constructor.
          const { owner } = meant(lookup(site.unit, called), site.unit);
          site.target = owner?.methods.get('constructor') ?? null;
          site.what = `new ${called}`;
        }
        continue;
      }
      if (callee.type === 'Identifier') {
        site.target = meant(lookup(site.unit, called), site.unit).unit ?? null;
        site.what = `${called}()`;
        continue;
      }
      if (!member) continue;
      // A sphere and a box are set from points too: only a geometry made on the spot is taken for one.
      const { object } = callee;
      const strung =
        member === 'setFromPoints' && object.type === 'NewExpression' && /Geometry$/.test(nameOf(object.callee) ?? '');
      if ((member === 'setAttribute' && site.node.arguments[0]?.value === 'position') || strung) {
        if (copies(found.file, site.unit)) continue;
        site.shape = strung ? 'corners (points)' : 'corners';
        // Corners a class has collected in itself: it is a builder (see below).
        site.collected = mentionsThis(site.node.arguments.at(-1));
        continue;
      }
      site.what = `.${member}()`;
      if (BOXES.has(member)) site.box = true;
      const through =
        object.type === 'ThisExpression'
          ? { owner: classAround(site.unit) }
          : object.type === 'Identifier'
            ? meant(lookup(site.unit, object.name), site.unit)
            : {};
      if (through.all !== undefined) site.target = handedOut(fileOf(through.all), member).unit ?? null;
      else site.target = (through.owner ?? through.instanceOf)?.methods.get(member) ?? null;
      // Whose method it is cannot be told: it is taken by its name alone, unless it is something of the browser's
      // or the language's own (`console.log`), which no file binds.
      const unknown = !site.target && !through.owner && !through.instanceOf && through.all === undefined;
      const outside = object.type === 'Identifier' && !lookup(site.unit, object.name);
      if (unknown && !outside) site.method = member;
    }
  }

  // A function makes shapes if a shape is made anywhere inside it; a call of it is then a typed shape too, which
  // makes a maker of the function that call stands in, and so on until nothing changes.
  const methods = new Map();
  for (const found of files.values()) {
    if (kindOf.get(found.file) === 'tool') continue;
    for (const unit of found.units) {
      if (unit.method && unit.owner.isClass) methods.set(unit.method, [...(methods.get(unit.method) ?? []), unit]);
    }
  }
  const makes = unit => unit.makes && counted(unit.file) && !copies(unit.file, unit);
  let byName = new Set();
  for (let changed = true; changed; ) {
    changed = false;
    for (const found of files.values()) {
      for (const site of found.sites) {
        if (site.counts) continue;
        // The land's own shapes are not counted, nor what it asks of a builder that serves the land as well
        // (a mixed file): but a thing it asks for from a file of things is a thing still.
        const land = !counted(found.file);
        const own = !land && (site.shape || site.box);
        const asked = land
          ? site.target && makes(site.target) && kindOf.get(site.target.file) !== 'mixed'
          : (site.target && makes(site.target)) || (site.method && byName.has(site.method));
        if (!own && !asked) continue;
        site.counts = changed = true;
        for (let unit = site.unit; unit; unit = unit.parent) unit.makes = true;
        // A class that hands the corners it has collected to a geometry is a builder: each of its other methods
        // is taken to add to them, so a call of one is a shape.
        const owner = site.collected ? classAround(site.unit) : null;
        if (owner?.isClass) for (const [name, unit] of owner.methods) if (name !== 'constructor') unit.makes = true;
      }
    }
    const next = new Set(
      [...methods].filter(([name, units]) => !COMMON.has(name) && units.every(makes)).map(([name]) => name),
    );
    if (next.size !== byName.size) changed = true;
    byName = next;
  }

  const typed = new Map();
  for (const found of files.values()) {
    if (kindOf.get(found.file) === 'tool') continue;
    const lineAt = at => found.text.slice(0, at).split('\n').length;
    const shapes = found.sites
      .filter(site => site.counts)
      .sort((a, b) => a.node.start - b.node.start)
      .map(site => ({
        line: lineAt(site.node.start),
        what: site.shape ?? site.what,
        fallback: within(record.fallbackIn?.[found.file], site.unit),
      }));
    if (shapes.length) typed.set(found.file, shapes);
  }
  return typed;
}

/** Every .js file under `folder` of `root`, as a Map of its name from the root, with forward slashes, to its text. */
export function sourcesIn(root = ROOT, folder = SOURCES) {
  const sources = new Map();
  const walk = at => {
    for (const name of readdirSync(at).sort()) {
      const path = join(at, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith('.js')) sources.set(relative(root, path).split(sep).join('/'), readFileSync(path, 'utf8'));
    }
  };
  walk(join(root, folder));
  return sources;
}

export const readRecord = (root = ROOT) => JSON.parse(readFileSync(join(root, RECORD), 'utf8'));

/**
 * How what is typed stands against the record: `rows`, one for each file that types shapes or is recorded, as
 * { file, kind, shapes, allowed, entry, fallbacks }, where `fallbacks` has how many of its shapes lie in each
 * function the record lists as a typed copy of a model; and `faults`, a sentence for each thing a change has to
 * put right.
 */
export function standing(sources, record) {
  const typed = typedShapes(sources, record);
  const rows = [];
  const faults = [];
  const instead = file =>
    `Model it in Blender instead (AGENTS.md, "Shapes are modelled, not typed"); ` +
    `\`npm run typed -- ${posix.basename(file)}\` lists what is counted.`;
  for (const file of new Set([...typed.keys(), ...HELD.flatMap(kind => Object.keys(record[kind] ?? {}))])) {
    const { kind, entry } = recordedAs(record, file);
    const shapes = typed.get(file)?.length ?? 0;
    const fallbacks = {};
    for (const { fallback } of typed.get(file) ?? [])
      if (fallback) fallbacks[fallback] = (fallbacks[fallback] ?? 0) + 1;
    const row = { file, kind, shapes, allowed: allowed(entry), entry, fallbacks };
    rows.push(row);
    if (!sources.has(file)) continue;
    if (kind === 'land') {
      faults.push(
        `${file} is recorded as land, and asks for ${shapes} typed shape${shapes === 1 ? '' : 's'} made elsewhere ` +
          `(line ${typed.get(file)[0].line}). ${instead(file)}`,
      );
    } else if (!kind) {
      faults.push(
        `${file} types ${shapes} shape${shapes === 1 ? '' : 's'} and is not in ${RECORD}. ${instead(file)} ` +
          `If it is land (ground, water, sky, plants in thousands, rock, effects, ropes), record it under "land" with the reason.`,
      );
    } else if (shapes > row.allowed) {
      faults.push(
        `${file} types ${shapes} shapes, ${shapes - row.allowed} more than the ${row.allowed} that ${RECORD} records for it. ${instead(file)}`,
      );
    }
  }
  for (const kind of Object.keys(KINDS)) {
    for (const [file, entry] of Object.entries(record[kind] ?? {})) {
      const there = file.endsWith('/') ? [...sources.keys()].some(name => name.startsWith(file)) : sources.has(file);
      if (!there) continue;
      const reason = typeof entry === 'string' ? entry : (entry?.why ?? '');
      if (kind !== 'thing' && reason.trim().length < 3) {
        faults.push(`${file} is recorded as ${kind} with no reason: say in ${RECORD} why it is.`);
      }
    }
  }
  for (const [list, as] of [
    ['copies', 'a copy'],
    ['fallbackIn', 'a fallback'],
  ]) {
    for (const [file, names] of Object.entries(record[list] ?? {})) {
      for (const [name, reason] of Object.entries(names)) {
        if (String(reason).trim().length < 3) faults.push(`${file}: ${name} is recorded as ${as} with no reason.`);
      }
    }
  }
  rows.sort((a, b) => b.shapes - a.shapes || a.file.localeCompare(b.file));
  return { rows, faults, typed };
}

/**
 * The record lowered to what is typed now: a smaller number where shapes have gone, and no entry for a file that
 * has none left or is no longer there. Nothing is raised and nothing added. Gives the new record and what changed.
 */
export function lowered(sources, record) {
  const typed = typedShapes(sources, record);
  const next = structuredClone(record);
  const changes = [];
  for (const kind of HELD) {
    for (const [file, entry] of Object.entries(record[kind] ?? {})) {
      const shapes = typed.get(file)?.length ?? 0;
      const was = allowed(entry);
      if (!sources.has(file) || shapes === 0) {
        delete next[kind][file];
        changes.push(`${file}: ${was} -> ${sources.has(file) ? 'none left' : 'the file is gone'}`);
      } else if (shapes < was) {
        next[kind][file] = typeof entry === 'number' ? shapes : { ...entry, shapes };
        changes.push(`${file}: ${was} -> ${shapes}`);
      }
    }
  }
  // A land file, a tool or a copy that is gone needs no entry either, nor a fallback that has been deleted.
  for (const kind of ['land', 'tool', 'copies', 'fallbackIn']) {
    for (const file of Object.keys(record[kind] ?? {})) {
      const there = file.endsWith('/') ? [...sources.keys()].some(name => name.startsWith(file)) : sources.has(file);
      if (there) continue;
      delete next[kind][file];
      changes.push(`${file}: gone, and no longer recorded under ${kind}`);
    }
  }
  for (const [file, names] of Object.entries(next.fallbackIn ?? {})) {
    const left = new Set((typed.get(file) ?? []).map(shape => shape.fallback));
    for (const name of Object.keys(names)) {
      if (left.has(name)) continue;
      delete names[name];
      changes.push(`${file}: ${name} types nothing now, and is no longer listed as a fallback`);
    }
    if (!Object.keys(names).length) delete next.fallbackIn[file];
  }
  return { record: next, changes };
}

// --- Saying where the world stands -------------------------------------------------------------------------------

const count = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;

/** The table `npm run typed` prints, as lines. */
export function table(sources, record) {
  const { rows, faults } = standing(sources, record);
  const lines = [];
  const of = kind => rows.filter(row => row.kind === kind);
  const sum = list => list.reduce((total, row) => total + row.shapes, 0);
  let inOthers = 0;
  for (const kind of HELD) {
    const list = of(kind);
    if (!list.length) continue;
    lines.push('', `${kind}: ${KINDS[kind]}`, `  ${'shapes'.padStart(6)}  ${'record'.padStart(6)}  file`);
    for (const { file, shapes, allowed: most, entry } of list) {
      const why = typeof entry === 'object' && entry?.why ? `   ${entry.why}` : '';
      const mark = shapes > most ? '  OVER' : shapes < most ? '  can be lowered' : '';
      lines.push(`  ${String(shapes).padStart(6)}  ${String(most).padStart(6)}  ${file}${mark}${why}`);
    }
    lines.push(`  ${String(sum(list)).padStart(6)}  ${''.padStart(6)}  in ${count(list.length, 'file')}`);
    if (kind !== 'fallback') continue;
    // The typed copies that stand among other things, in files of the kinds above, where they are counted.
    lines.push('', '  and in the files above, function by function:');
    const others = rows.filter(row => row.kind !== 'fallback').sort((a, b) => a.file.localeCompare(b.file));
    for (const { file, fallbacks } of others) {
      for (const [name, shapes] of Object.entries(fallbacks)) {
        lines.push(
          `  ${String(shapes).padStart(6)}  ${''.padStart(6)}  ${file}: ${name}   ${record.fallbackIn[file][name]}`,
        );
        inOthers += shapes;
      }
    }
    lines.push(`  ${String(inOthers).padStart(6)}`);
    if (record.until) lines.push('', `  A fallback can be deleted when ${record.until}.`);
  }
  const unrecorded = rows.filter(row => !row.kind);
  if (unrecorded.length) {
    lines.push('', 'not in the record:');
    for (const { file, shapes } of unrecorded)
      lines.push(`  ${String(shapes).padStart(6)}  ${''.padStart(6)}  ${file}`);
  }
  for (const kind of ['land', 'tool']) {
    const names = Object.keys(record[kind] ?? {});
    lines.push('', `${kind}: ${KINDS[kind]}`, `  ${names.length} recorded, each with its reason in ${RECORD}`);
  }
  const held = rows.filter(row => HELD.includes(row.kind) || !row.kind);
  const now = sum(held);
  const percent = (part, whole) => `${(whole ? Math.max(0, part / whole) * 100 : 0).toFixed(1)}%`;
  lines.push('', `Typed shapes that are held: ${now.toLocaleString('en')}, in ${count(held.length, 'file')}.`);
  const spare = sum(of('fallback')) + inOthers;
  lines.push(
    `Modelled already, with a typed copy kept: ${spare.toLocaleString('en')} of them (${percent(spare, now)}). ` +
      `Still to model: ${(now - spare).toLocaleString('en')}.`,
  );
  const start = record.start;
  if (start?.shapes) {
    const gone = Math.max(0, start.shapes - now);
    lines.push(
      `On ${start.on} there were ${start.shapes.toLocaleString('en')}: ${count(gone, 'shape')} gone since, ${percent(gone, start.shapes)}.`,
    );
  }
  const models = modelNames();
  if (models) lines.push(`Models built in Blender, in models/: ${models}.`);
  if (faults.length) lines.push('', ...faults.map(fault => `FAULT  ${fault}`));
  return { lines, faults };
}

/** How many models there are, or null where the folder can't be read. */
function modelNames(root = ROOT) {
  try {
    return readdirSync(join(root, 'models')).filter(name => name.endsWith('.glb')).length;
  } catch {
    return null;
  }
}

/** The record as it is written to its file: laid out as prettier lays it out, so that the formatting check passes. */
async function written(record, root = ROOT) {
  const { format, resolveConfig } = await import('prettier');
  const file = join(root, RECORD);
  return format(JSON.stringify(record), { ...(await resolveConfig(file)), filepath: file });
}

async function main(args) {
  const record = readRecord();
  const sources = sourcesIn();
  if (args.includes('--lower')) {
    const { record: next, changes } = lowered(sources, record);
    if (!changes.length) return console.log(`Nothing to lower: ${RECORD} already says what is typed.`);
    writeFileSync(join(ROOT, RECORD), await written(next));
    console.log(changes.join('\n'));
    return console.log(`\n${RECORD} lowered in ${count(changes.length, 'place')}.`);
  }
  const words = args.filter(arg => !arg.startsWith('--'));
  if (words.length) {
    const typed = typedShapes(sources, record);
    const wanted = [...sources.keys()].filter(file => words.some(word => file.includes(word)));
    for (const file of wanted) {
      const shapes = typed.get(file) ?? [];
      const { kind, entry } = recordedAs(record, file);
      const said = kind ? `${kind}${HELD.includes(kind) ? `, ${allowed(entry)} recorded` : ''}` : 'not in the record';
      console.log(`${file}: ${count(shapes.length, 'typed shape')} (${said})`);
      for (const { line, what, fallback } of shapes) {
        console.log(`  ${String(line).padStart(5)}  ${what}${fallback ? `   (a fallback: ${fallback})` : ''}`);
      }
    }
    if (!wanted.length) console.log(`No file under ${SOURCES}/ has ${words.join(' or ')} in its name.`);
    return;
  }
  const { lines, faults } = table(sources, record);
  console.log(lines.join('\n'));
  if (faults.length) process.exitCode = 1;
}

if (process.argv[1] === here) {
  if (!existsSync(join(ROOT, RECORD))) throw new Error(`${RECORD} is not there`);
  await main(process.argv.slice(2));
}
