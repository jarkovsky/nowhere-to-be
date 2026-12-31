# Models

Most of this world is built in code, out of boxes and cylinders. A few things are too round, or
have too many surfaces, to type in that way: vehicles, machines, animals. Such a thing can be
modelled in Blender instead, by a Python script, and this folder holds those models.

| File            | What it is                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `<name>.py`     | The source: a Blender Python script that builds the model from nothing.                                                |
| `<name>.glb`    | What the script writes and the game loads. Committed, so that nobody needs Blender to run, test or build the game.     |
| `manifest.json` | Written by `npm run models`: for each model the hash of its source, the Blender that built it, its size and its nodes. |
| `kit/`          | The helpers every script is built with.                                                                                |
| `kit/vehicle/`  | The kit vehicles are written with, on top of those helpers. [Its page](kit/vehicle/README.md) says how.                |
| `kit/house/`    | The kit buildings are written with: walls with openings, roofs in courses, windows that light up at night.             |
| `kit/grand/`    | What the bigger buildings add to that: mouldings, roofs that turn corners, towers with domes.                          |
| `kit/mines/`    | What the mines' buildings add to it: corrugated iron, lying snow, the wheels a rope runs over.                         |
| `kit/north/`    | What the northern animals share: the lynx's head, sitting or walking, and the swans, grown and young.                  |
| `kit/swamp/`    | What the wading birds share: necks, beaks, folded and spread wings.                                                    |
| `kit/wild/`     | What the horned animals of the mountains share: thin legs on narrow hoofs, ears, eyes and noses.                       |
| `kit/yard/`     | What the paver, the forklift, the mixer lorry and the mower share, and a clean front for a lorry seen from far off.    |
| `swatch.py`     | A calibration model, and a complete example of a script. It is not in the game.                                        |

There are no `.blend` files, no textures and no materials: a model is its shapes, a colour and a
shade at every corner, and a few named points. Names are plain words for the thing (`offroader`,
`excavator`, `deer`), in lower case, letters and digits only.

## Building

```
npm run models                 # builds every model whose script, or the kit, has changed
npm run models -- offroader    # builds that one whatever has changed
npm run models -- --all
```

This needs [Blender](https://www.blender.org) (5.2 is what the files here were built with). It is
found from the `BLENDER` environment variable, or as `blender` on the path, or where it is usually
installed. Nothing else runs Blender: not the tests, not `npm run build`.

A script can also be run by hand, which writes the `.glb` beside it but leaves the manifest alone,
so finish with `npm run models`:

```
blender -b --factory-startup -P models/swatch.py
```

A script is deterministic: it reads no files but the kit, and building it twice gives the same
bytes. `tests/models.test.js` checks every file against its manifest row, the contract below and
its budget.

## The file

Binary glTF 2.0, in metres. In Blender **Z is up, the front of the thing points along +Y and its
right side along +X**; the export turns that into glTF's axes, **+Y up, front towards −Z, right
towards +X**, which are the game's.

The ground is at height 0: wheels and feet stand on it. A vehicle's origin is on the ground, on
its centre line, midway between its first and last axle.

A file is a small tree of named nodes. A name is lower-case words joined by dots.

| Node                                                                                                 | What it is                                                                                                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `painted`                                                                                            | Mesh. The panels that take the vehicle's paint. Their base colour is white, or a grey for a darker shade of the paint: the game multiplies it by the paint colour.                                                                                                         |
| `trim`                                                                                               | Mesh. Everything with a colour of its own: bumpers, arches, grille, underside, mirrors, racks, lamp housings.                                                                                                                                                              |
| `glass`                                                                                              | Mesh. Windows. Dark.                                                                                                                                                                                                                                                       |
| `lamp.head`, `lamp.tail`, `lamp.reverse`, `lamp.blue`, `lamp.amber`                                  | Meshes. Only the lit part of each kind of lamp, which the game makes glow.                                                                                                                                                                                                 |
| `wheel.fl`, `wheel.fr`, `wheel.rl`, `wheel.rr` (`wheel.ml`, `wheel.mr` on six wheels), `wheel.spare` | Mesh nodes whose **origin is the wheel's centre**, the axle along X. Tyre and rim in one mesh, which the wheels may share (`add_copy`). The game spins and steers them.                                                                                                    |
| moving parts: `boom`, `stick`, `bucket`, `bed`, `door.left`, `leg.fl`, `head` …                      | Mesh nodes whose **origin is the hinge**, each the child of what carries it (`upper` → `boom` → `stick` → `bucket`). In the file they stand at rest.                                                                                                                       |
| `cargo`, `coat`, others                                                                              | Further meshes a particular thing needs.                                                                                                                                                                                                                                   |
| points                                                                                               | Nodes with no mesh: `plate.front` and `plate.rear` (the middle of a flat upright patch at least 0.55 × 0.15 m, facing outward), `hitch`, `seat`, `rack`, `lamp.beam`, and a machine's working points (`bucket.tip`, `bed.middle`). Position and rotation both count.       |
| `far`                                                                                                | Mesh. The whole thing, wheels included, as one simple shape with the same outline, of at most 1,500 triangles: drawn from far away and into the shadow map. Where the thing takes paint, the painted panels are a second mesh, `far.painted`, and the two share the 1,500. |

Mesh data is triangles with four attributes and nothing else:

- `POSITION`.
- `NORMAL`, which the game lights by: smooth across a panel, split along every crease that is
  meant to be crisp.
- `COLOR_0`, the **base colour**: the exact palette colour of each surface, with no shading in
  it. glTF colours are linear, so `paint()` converts `'#c8553d'` on the way in. It is written
  as 16 bits a channel (a byte would band in the darks).
- `_SHADE`, the **baked shade**: one number a corner, 1 in the open, down to about 0.5 in the
  deepest crease and under the body. It is ambient occlusion baked in Blender with its noise
  taken out, plus any gentle gradient painted on top.

The game draws base × shade, and keeps the base colours for whatever repaints a model by colour.

No UVs, tangents, materials, images, skins, shape keys, animations, cameras or lights. The
loader (`src/world/glb.js`) reads exactly this and refuses anything else, saying which file and
why.

Every mesh is one or more closed solids: no open edges, no faces seen from behind, nothing
see-through from below (wheel arches are closed pockets). Parts touch or overlap what carries
them, so nothing floats. Two faces of different colours never lie in the same plane, where they
would flicker: leave 3 mm between them, or cut the face.

The file also says what kind of thing it is, which sets its budget:

| Kind                                                 | Triangles drawn near             | File     |
| ---------------------------------------------------- | -------------------------------- | -------- |
| `garage`: a vehicle the player drives                | 16,000 at most, 12,000 is better | 600 kB   |
| `livery`: a first responder, its signs painted on    | 30,000 at most                   | 1,150 kB |
| `traffic`: a vehicle only ever seen in traffic       | 9,000                            | 360 kB   |
| `machine`: a works or farm machine                   | 10,000                           | 400 kB   |
| `animal`                                             | 2,500                            | 100 kB   |
| `landmark`: a building or structure that stands once | 8,000 at most, 5,000 is better   | 360 kB   |
| `prop`: anything else small                          | 3,000                            | 150 kB   |

One wheel takes 700 triangles at most, and the far shape 1,500 on top of the rest. The vehicles
built in code take 3,200 to 8,200 triangles. Spend triangles where the eye goes: the outline,
the wheels and their arches, the front. A flat panel needs two.

## Writing a script

`swatch.py` is the shortest complete one. A script starts clean, builds each node where it
stands at rest, paints it, bakes the shade, makes the far shape and exports:

```python
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh
from kit import add_copy, add_mesh, add_point, bake_shade, darken_low, export, far_shape, paint, start

start()
body = add_mesh('painted', body_shape())            # a bmesh, built in model space
paint(body, '#ffffff')
trim = add_mesh('trim', trim_shape())
paint(trim, ['#303a35', '#c9cdc6'])                 # by the slot of each face
wheel = add_mesh('wheel.fl', wheel_shape(), origin=(-0.8, 1.3, 0.36))
add_copy('wheel.fr', wheel, origin=(0.8, 1.3, 0.36))
add_point('plate.front', (0, 2.05, 0.5))

bake_shade([body, trim, wheel])
darken_low(body, 0.2, 0.7)
far_shape([body], 'far.painted', triangles=500)
far_shape([trim, wheel], 'far', triangles=1000)
export('garage', __file__)
```

| Helper                                     | What it does                                                                                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `start()`                                  | Empties Blender.                                                                                                                              |
| `add_mesh(name, shape, origin, parent)`    | A mesh node from a bmesh built in model space. `origin` is the point the game turns it about.                                                 |
| `add_copy(name, of, origin, parent)`       | Another node drawing the same mesh: the other wheels.                                                                                         |
| `add_point(name, at, rotation, parent)`    | A point.                                                                                                                                      |
| `paint(node, colour, faces)`               | Base colours: one for the whole node, a list by slot (each face's material index, set while the shape is built), or one for the faces chosen. |
| `bake_shade(nodes, darkest, reach, floor)` | Bakes the ambient shade of all of them together, with the ground under them, and takes the noise out.                                         |
| `darken_low(node, low, high, by)`          | A gentle gradient: darker low on the body.                                                                                                    |
| `far_shape(nodes, name, triangles)`        | The simple shape for far away, thinned from copies of the nodes.                                                                              |
| `check_solid(nodes)`, `faults(node)`       | Whether meshes are closed solids, and what is wrong where they are not.                                                                       |
| `export(kind, __file__)`                   | Checks the scene against the contract and writes the `.glb`. The one way a model leaves Blender.                                              |

A vehicle is written with [`kit/vehicle/`](kit/vehicle/README.md) instead, which does all of that
and has the wheels, arches, windows, lamps and bumpers ready: `offroader.py` and `rv.py` are the
two to read first.

Keep to the palette of the vehicles in `src/vehicles/car.js`, and draw no badges or lettering.

## Looking at a model

`npm run dev`, then `/viewer.html`: every model in the manifest is listed under **Model files**,
as the file has it, with its points marked and its far shape as an entry of its own. The viewer
runs the same checks as `npm run check -- file.<name>` and `npm test`: parts left floating, open
surfaces, faces that flicker.

The swatch is there to measure with. Its tiles are the palette, and `swatch parts in one mesh
with parts built in code` sets each beside a tile of the same colour built in code: they must
come out the same on the screen. Its sphere must be smooth beside its crisp box, its arm must
turn about its two hinges and its wheels about their centres.

## In the game

```js
import { model } from './world/models.js';

const offroader = model('offroader'); // or null: build it in code instead
offroader.node('wheel.fl').geometry; // shared: clone it before changing it
offroader.node('plate.front').modelPosition;
```

`src/world/models.js` describes all of it. In a page the models of what is seen or driven as
the game starts arrive in one packed file before anything is built (`scripts/modelpack.mjs`), so
`model()` answers at once; where that file can't be fetched, `model()` gives `null` and whoever
asked falls back to shapes built in code. The models only one of the far lands uses come in that land's pack instead, before any of
it is built. Which those are follows from the code: a model named, in quotes, only in the files of
`src/world/landmarks/` whose names begin with the land's id is that land's own.

The models that only places built once the game is under way ask for (`src/world/later.js`: the
landmarks far from where the game starts) are not in the first file either, so giving such a
place a model does not add to what is fetched before the game can be played. Each comes in a
pack named after its place, or in `shared` if several such places ask for it
(`scripts/placepacks.mjs`), and a place is not built until its packs are here: there is nothing
typed to build it from meanwhile. Which those are follows from the code too. As the game is
built every landmark is built once and heard asking for its models, and a model waits if only
landmarks that wait asked for it, and its name is in quotes only in files of
`src/world/landmarks/` that nothing outside that folder uses. So ask for a model by its name in
quotes, as the place is built and not later, and whatever remembers what it made of a model asks
for the model before it looks (as `animalKit` does), or the second place to want it is never
heard. `tests/later.test.js` and `tests/placepacks.test.js` hold this.

The vehicles nobody sees or drives as the game starts follow the first file as well: each car of
the garage in a pack of its own (`car-<id>`), and the kinds of traffic of each road in a pack
named after the road (`road-<name>`). Which those are is heard as the game is built
(`src/vehicles/census.js`): a model waits if it is a garage vehicle's or a kind of traffic's,
nothing asked for it outright, and no place built before Play asks for it. What stays is the car
the game starts in, the first kind of each stretch of the road past the start and the camp, and
whatever is made of vehicles as the game starts. A vehicle whose model is not here is not drawn
at all, and nothing is built from blocks in its place: its tile in the garage shows a ring and
cannot be chosen, and the traffic is drawn from the kinds that are here. So whatever makes a
vehicle at the start and can do without it for a moment asks inside `ifHere`
(`src/world/models.js`) or makes it with `onceHere` (`src/world/latecomers.js`), which makes it
at once if its model is here and otherwise once it has come: a slice at a time in what is left
of the frames, one thing after another, so that nothing arrives with a hitch. For that the long
part of making it must be a builder written in slices (`src/core/slices.js`) and asked for
through `whole`, as `traveller`, `vehicleParts` and the emergency vehicles' builder are.
Whatever asks outright keeps its model in the first file, as long as the census hears it:
`atTheStart` there makes what `src/game.js` makes of vehicles as it starts, and something new
made at the start belongs in both. `tests/vehiclepacks.test.js` holds this, and
`tests/placepacks.test.js` what the first file may weigh.
