# Working on Nowhere to Be

## Shapes are modelled, not typed

A shape is **modelled** when a Blender script in `models/` builds it and the game loads its `.glb`. It is **typed** when JavaScript makes it: `new THREE.BoxGeometry`, `parts.box(…)`, a list of corners.

**Everything with a shape of its own is modelled**: buildings, bridges, towers, walls, fences, furniture, signs, boats, vehicles, machines, animals, people, and every small thing that stands beside them. The game's code places a model, repeats it, paints it, moves its parts and lights it. It does not make its shape. A thing has one shape, its model, and no typed copy of it is kept.

Typed shapes are for what is the land itself or grows by rule, and for nothing else:

- the ground, roads and tracks, water, snow and ice, the sky and the weather
- grass, crops, trees, bushes and the other plants that stand in thousands
- rock: boulders, crags, cliffs, mountains
- smoke, fire, spray, glow, tyre marks, lines painted flat on the ground
- ropes, wires and cables that hang between points that move
- the tools in `src/dev/`

Something that must follow the ground or span a gap of any length (a fence, a rail, a bridge, a quay) is modelled as pieces, and the code lays the pieces out.

So, when a task adds or changes a thing:

1. **New thing:** write its model first. A typed stand-in is never merged.
2. **Thing that is still typed:** model it as part of the task, and delete the typed shape in the same change.
3. **In doubt whether it is land or a thing:** if a person could have built it or carried it there, it is a thing.

`npm test` holds this: `tests/typed.test.js` fails when a file types more shapes than `models/typed.json` records for it, or types shapes and is not in it. That record only ever goes down: `npm run typed` shows where it stands, and `npm run typed -- --lower` takes it down after typed shapes are deleted. See "The record of typed shapes" in `models/README.md` before touching it.

## Before writing or changing a model

Read, in this order:

- `models/README.md`: the file a script must write, the kits, the budgets, how a model gets into the game.
- `models/LOOK.md`: the bar a model is judged by, and the order of work that reaches it. A model that passes every test and misses that bar is not done.

Look at every model you make with `npm run sheet -- model <name>`, and at the place it stands in with `npm run sheet -- place <id>`, before and after. Both draw without a browser: a model in a few seconds, a place in well under a minute.

After building a landmark or a prop that has a far shape, run `npm run far` and commit `models/far.json` with it: the game reads from there how far off the far shape takes over, and `npm test` fails while it is behind.

## What a change must not cost

- The first download and the frame: `tests/models.test.js`, `tests/budget.test.js`, `tests/weight.test.js` and `tests/growth.test.js` hold them; `npm run weight` says what the world's shapes weigh, by place. Geometry whose corners move after it is built says so, by a dynamic usage or `geometry.userData.moves`, or it stands still once it is drawn. "Measuring how it runs" in `README.md` says how to judge a change.
- The name of any maker, brand, game or film, in code, commits and pull requests.
