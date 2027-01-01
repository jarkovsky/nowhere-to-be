# Models

Everything in this world with a shape of its own is modelled in Blender, by a Python script, and this
folder holds those models: buildings, bridges, fences, furniture, signs, boats, vehicles, machines,
animals and people. Code makes the shape only of the land itself and of what grows by rule: the ground,
roads, water, snow, the sky, grass, crops and trees in their thousands, rock, smoke and fire, ropes.
`AGENTS.md` has the rule and where its line runs.

Much of the world was typed in code before that rule, as boxes and cylinders, and is being modelled
place by place. [The record of typed shapes](#the-record-of-typed-shapes) says what is left, and
`npm test` keeps it from growing.

| File               | What it is                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `<name>.py`        | The source: a Blender Python script that builds the model from nothing.                                                |
| `<name>.glb`       | What the script writes and the game loads. Committed, so that nobody needs Blender to run, test or build the game.     |
| `manifest.json`    | Written by `npm run models`: for each model the hash of its source, the Blender that built it, its size and its nodes. |
| `far.json`         | Written by `npm run far`: how far each building's far shape is from its near one (see "The far shape of a building").  |
| `kit/`             | The helpers every script is built with.                                                                                |
| `kit/vehicle/`     | The kit vehicles are written with, on top of those helpers. [Its page](kit/vehicle/README.md) says how.                |
| `kit/bush/`        | Small things of the savanna: turned, sawn and sewn shapes, birds on the wing and birds that stand.                     |
| `kit/canyonlands/` | What the canyonlands' rock shares: the beds and their heights, the same as in the rock built in code.                  |
| `kit/highlands/`   | Locks of long hair and freckles for the highland animals, and crags of broken stone.                                   |
| `kit/house/`       | The kit buildings are written with: walls with openings, roofs in courses, windows that light up at night.             |
| `kit/far/`         | Colours the surfaces of a building's far shape by what the building shows there.                                       |
| `kit/grand/`       | What the bigger buildings add to that: mouldings, roofs that turn corners, towers with domes.                          |
| `kit/mines/`       | What the mines' buildings add to it: corrugated iron, lying snow, the wheels a rope runs over.                         |
| `kit/valley/`      | What the valley's small places add to it: sawn posts and braces, palings, open steps, piles, rope, a boat's boards.    |
| `kit/village/`     | What the plastered houses of a village share: walls and a roof the game colours, each house in its own.                |
| `kit/farmyard/`    | What the timber outbuildings of a farm share: log walls on a stone footing, boarded ends, grey shingles.               |
| `kit/town/`        | What the houses round a small town's square share: hoods, mouldings, shop fronts, gables on the eaves, hipped roofs.   |
| `kit/iron/`        | What the houses clad in corrugated iron share: the folds up their walls, roofs of sheets, white casings and corners.   |
| `kit/peaks/`       | What the hills' buildings add: stone in courses, sheet roofs, snow, log walls; `far.py` tones a far shape after it.    |
| `kit/coast/`       | What the fjord's and the Lofoten shore's add to it: shingles that turn corners, lapped and upright boards, crosses.    |
| `kit/north/`       | What the northern animals share: the lynx's head, sitting or walking, and the swans, grown and young.                  |
| `kit/savanna/`     | Beasts of one skin that bends: shapes melted together, thinned, striped or patched, and hung on joints.                |
| `kit/small/`       | What the valley's small wild animals share: eyes, a coat of spines, a stork of any colour, a nest of sticks.           |
| `kit/swamp/`       | What the wading birds share: necks, beaks, folded and spread wings.                                                    |
| `kit/wild/`        | What the horned animals of the mountains share: thin legs on narrow hoofs, ears, eyes and noses.                       |
| `kit/yard/`        | What the paver, the forklift, the mixer lorry and the mower share, and a clean front for a lorry seen from far off.    |
| `kit/site/`        | What is going up is made with: walls of blocks with their holes and unfinished tops, and tubes.                        |
| `kit/works/`       | What the works machines are made with: tracks, rams, lamps and solids of their own.                                    |
| `kit/wayside/`     | What stands by the ways: posts packed round with stones, boards with rounded corners, iron straps, moss and snow.      |
| `swatch.py`        | A calibration model, and a complete example of a script. It is not in the game.                                        |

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

| Node                                                                                                 | What it is                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `painted`                                                                                            | Mesh. The panels that take the vehicle's paint. Their base colour is white, or a grey for a darker shade of the paint: the game multiplies it by the paint colour.                                                                                                                                                                          |
| `trim`                                                                                               | Mesh. Everything with a colour of its own: bumpers, arches, grille, underside, mirrors, racks, lamp housings.                                                                                                                                                                                                                               |
| `glass`                                                                                              | Mesh. Windows. Dark.                                                                                                                                                                                                                                                                                                                        |
| `lamp.head`, `lamp.tail`, `lamp.reverse`, `lamp.blue`, `lamp.amber`                                  | Meshes. Only the lit part of each kind of lamp, which the game makes glow.                                                                                                                                                                                                                                                                  |
| `wheel.fl`, `wheel.fr`, `wheel.rl`, `wheel.rr` (`wheel.ml`, `wheel.mr` on six wheels), `wheel.spare` | Mesh nodes whose **origin is the wheel's centre**, the axle along X. Tyre and rim in one mesh, which the wheels may share (`add_copy`). The game spins and steers them.                                                                                                                                                                     |
| moving parts: `boom`, `stick`, `bucket`, `bed`, `door.left`, `leg.fl`, `head` …                      | Mesh nodes whose **origin is the hinge**, each the child of what carries it (`upper` → `boom` → `stick` → `bucket`). In the file they stand at rest.                                                                                                                                                                                        |
| `cargo`, `coat`, others                                                                              | Further meshes a particular thing needs.                                                                                                                                                                                                                                                                                                    |
| points                                                                                               | Nodes with no mesh: `plate.front` and `plate.rear` (the middle of a flat upright patch at least 0.55 × 0.15 m, facing outward), `hitch`, `seat`, `rack`, `lamp.beam`, and a machine's working points (`bucket.tip`, `bed.middle`). Position and rotation both count.                                                                        |
| `far`                                                                                                | Mesh. The whole thing, wheels included, as one simple shape with the same outline, of at most 1,500 triangles: drawn from far away and into the shadow map. Where the thing takes paint, the painted panels are a second mesh, `far.painted`, and the two share the 1,500. A building's is held to more: see "The far shape of a building". |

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
- `_JOINT`, only on a `beast`: which joint a corner moves with, as its place in the file's list of
  joints (`joints` in the scene's extras, names of points in the file). 5.3 moves three parts in ten
  with the sixth and the rest with the fifth, so the skin bends between two neighbours in the list.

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
| `beast`: an animal of one skin that bends            | 8,000, less for a small one      | 290 kB   |
| `landmark`: a building or structure that stands once | 8,000 at most, 5,000 is better   | 360 kB   |
| `prop`: anything else small                          | 3,000                            | 150 kB   |

One wheel takes 700 triangles at most, and the far shape 1,500 on top of the rest. Spend triangles where the eye goes: the outline,
the wheels and their arches, the front. A flat panel needs two.

What is built into a place's one mesh is copied there for every time it stands: 1,000 triangles are some 30 kB on the graphics card
each time, so the plainest ones belong in what stands by the dozen. `npm run weight -- <place>` says what a place weighs.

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

`npm run sheet -- model <name>` draws it from six sides into `artifacts/sheets/model-<name>.png`, in a few
seconds and without a browser: front left, rear right, side, front, from above and its far shape, with an orange
post 1.75 m tall beside it to judge its size by. For a building it also says how far its far shape is from it,
and from how far off that takes over (see "The far shape of a building"). `npm run sheet -- place <id>` draws a place as the game builds
it, standing on its ground (`npm run sheet -- places` lists the ids, which are those of `src/dev/places.js`): its
four sides from a little above, and two from where a driver's camera would be, on sides where no hill stands in
the way. Where there are panes that light up at night, a third row shows them lit, at dusk.

To see what a change did, keep a picture from before it and draw again after it:

```
npm run sheet -- place hut --before     # keeps artifacts/sheets/place-hut.before.png
npm run sheet -- place hut              # draws it again, and both as one picture: place-hut.pair.png
```

`--beside <picture.png>` sets any other sheet above the new one in the same way, `--size 300` draws smaller
tiles and `--out <folder>` writes elsewhere. A sheet has one sun and a sky, without cast shadows, haze or glow,
and a place stands on bare ground without the roads, the water and the trees round it: it is for shapes,
proportions and colours, and the browser has the last word on the rest.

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

const offroader = model('offroader');
offroader.node('wheel.fl').geometry; // shared: clone it before changing it
offroader.node('plate.front').modelPosition;
```

`src/world/models.js` describes all of it. In a page the models of what is seen or driven as
the game starts arrive in one packed file before anything is built (`scripts/modelpack.mjs`), so
`model()` answers at once; where that file can't be fetched the page says so and asks for it again until
it comes (`src/core/insist.js`), and there is no game without it. The models only one of the far lands uses come in that land's pack instead, before any of
it is built. Which those are follows from the code: a model named, in quotes, only in the files of
`src/world/landmarks/` whose names begin with the land's id is that land's own.

The models that only places built once the game is under way ask for (`src/world/later.js`: the
landmarks far from where the game starts, and a few nearer ones behind its hills, which `BEHIND_HILLS` in
`src/world/landmarks/index.js` names) are not in the first file either, so giving such a
place a model does not add to what is fetched before the game can be played. Each comes in a
pack named after its place, or in `shared` if several such places ask for it
(`scripts/placepacks.mjs`), and a place is not built until its packs are here. One that can't be
had is asked for again, and the game goes on without the place meanwhile. Which those are follows from the code too. As the game is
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

The wild animals of the valley, the forest and the gorge that live out of sight of the start do too, each kind in a
pack of its own (`src/world/wildcensus.js`). That follows from where a kind is met, which its row in `KINDS`
(`src/world/critters.js`, and the like in `forestcritters.js` and `gorgecritters.js`) says with the function that
makes it: give a new one a row there, and have it ask for its models before it puts anything in the scene. One whose
model a far land has too comes in that land's pack as well, as a land waits for its own pack only.

A building that stands once is set down with `building(name)` (`src/world/landmarks/homes.js`):
`building('cabin').add(parts, { x, y, z, ry })` makes it part of the mesh of what it stands among. A
pane lights up at night if its glass is one of the kit's `PANES` colours (`kit/house`), each a turn
the windows come on in, and the glass of a lamp is `LAMP`: the colour is all that says so.

### The far shape of a building

A building set down with `building()` brings its far shape into the mesh of its place as well: the far
shapes lie at the end of that mesh, and from far off they are drawn in place of the near ones, building by
building, still in one draw call (`src/world/farshapes.js`). A building set down in pieces does the same a
piece at a time, if it is made for that (a kit, below). Into a shadow map whose dots are no finer than
the far shape's outline is off, the building casts with its far shape, near or far, so no shadow changes when
the far shape takes over: the furthest map's dots are 0.88 m, the middle one's 0.25 m.

How far off follows from how well the far shape is made. The game draws both as plain pictures from nine
sides, 200 dots to the building's length from corner to corner, and finds the widest place where one shows
something the other lacks, or shows it in another colour: the two are so many metres **apart**. The far shape
takes over where that is 1/540 of the picture's height, two dots of a picture 1080 high: 579 m off for each
metre apart through the usual lens, and never nearer than 45 m. Within 4% either side of that line whichever
of the two is drawn stays, so nothing flickers for a car stopped on it.

So the far shape of a building:

- is one closed shape, with no faces inside it and none twice, whether it is one node or several;
- has the building's outline from every side: the footing below the ground, the chimneys, the eaves, and
  whatever stands beside the building in the same model (a terrace, a stack of wood, the foot of a mast);
- has every surface in its own colour and shade: walls, roofs, plinth, doors, shutters, whatever is wider than
  the far shape may be apart. The script need not find out what those are: `seen_as` does (below);
- has no glass of its own. The game takes the panes of the near shape, sets each on the far shape's wall (out
  of a reveal, or back from a bay the far shape leaves out) and lights the same ones at night. Each pane
  needs a wall of the far shape within 1.5 m of it;
- has a node `far.<name>` for every node `<name>` the game paints (`far.walls` for `walls`), white in the file
  as that one is;
- is **within 0.35 m** of the near shape, or within **a fortieth of the building's length** from corner to
  corner if that is more. `tests/models.test.js` holds every model a place sets down with `building()` to
  this, whether the place names it in the call or in a table of its own.

A building made of pieces that repeat, a bay set down four times or a window fifty, is a **kit**: it has no
node `far`, and a far shape for each piece that is to change over instead, `far.<piece>` for the node
`<piece>`. All of the above holds for a piece as for a whole building, with the piece in the building's place:
its far shape is one closed shape with the piece's outline, colours and shade and no glass of its own, it is
measured against that piece alone, and it is within 0.35 m of it, or a fortieth of the piece's length. The
game sets the piece's own panes on it. A piece changes over by itself every time it is set down, about its own
middle, so the far end of a long building changes before the near end; pieces added in one call
(`add(parts, place, ['half', 'hall'])`) change over as one thing, as far apart as the worst of them. What the
far shape of a piece is goes by what the piece is:

- a stretch of the building (a bay, an end wall, a wing, a tower) has what a whole building's has: its walls,
  its roof and its plinth as a few closed solids, coloured after its piece alone, since its neighbours are no
  part of it; and a roof that is seen from below at an open end has its underside as a surface of its own;
- a small piece that repeats (a window in its frame, a dormer, a door) has one closed block, as big as its
  frame and its sill and in their colour. The game sets its panes on the block, so the window is there by day
  and lit at night. A window in a moulded frame is a fifth of a metre from its block, and changes from 125 m;
- a piece that a far shape would make no cheaper (a pier of twelve triangles, a lamp) has none, and is drawn
  as it is from any distance, alone or among pieces that change over. So is a piece that moves.

Its colours and shades are read off the near shape, by `seen_as` in `kit/far`: make the nodes of the far shape
with `far_node(house, name)` and, once the near ones have their shade, call `seen_as([far], [walls, roof])`.
It looks at the building square on to each surface of the far shape and gives that surface the colour and shade
most of it shows there, as the game's measure has it: four tiles come to one red, a cornice comes out as dark as
its eaves make it, with nothing typed. One far shape of several nodes goes in one call, each piece of a kit in a
call of its own. A surface has one colour, so what is to have another is a surface of its own; `npm run models`
says, for each model it builds, on which surfaces a good part is another colour. It looks 0.3 m before a
surface and a metre behind it (`proud`, `reach`), so a far wall within a metre of a deep reveal is told from
it, and a porch that stands further out is for the far shape to have. Older scripts bake the far shape by itself
instead and set its tones by hand: that is as good where the measure says so, and a far shape made anew takes
`seen_as`.

A far shape weighs in its file's budget with the near one, a corner 36 bytes, so it is made of few faces
rather than few solids. What stands a hand proud of a wall (its plinth, white corners, the band round a door)
is a course or a strip of the far wall itself in that colour, flush with it; the moulding under the eaves is
the skirt of the far roof; a round face is six-sided. A box for each of those costs three times as much
(`models/stationhouse.py`: 1,784 triangles as 222, in a tenth of the file).

`npm run sheet -- model <name>` says how far apart the two are, where the worst place is (in the file's own
frame, y up), how far their outlines are apart and from how far off the far shape takes over, for a kit of each
piece; its sixth tile is the far shape as the game draws it, glass and all.

The game does not measure a far shape as it puts a place up: that takes a tenth of a second each, and would
be felt. `npm run far` measures every landmark and prop that has a far shape, and whatever else a place sets
down with `building()`, and writes `models/far.json`: a row for a building by its name, and one for each piece
of a kit as `<model>/<piece>`. The game reads from there how far apart each is. **Run it after
`npm run models` has built a building again, and commit the record with the model**: `npm test` fails while
the record is not what the models measure (`npm run far -- --check` says which rows).

A building with no far shape, one that is not in the record and one painted on a node that its far shape has
no `far.<name>` for are drawn near from any distance. So is a building whose far shape is that of the whole,
a node `far`, where a place sets it down in pieces (`add(parts, place, names)`): that far shape stands for
all of the model at once, and a place gains by it only where it sets the model down whole, with
`add(parts, place)`. A model that is only ever set down in pieces is to be a kit.

A person (`src/world/people.js`) changes over in the same way, by themself, wherever `place` or `bothShapes` sets
them down. Their far shape is in blocks that turn at the same joints as they do, so it has whatever pose and
clothes they have; `geometriesApart` measures it, and `tests/people.test.js` holds every trade and pose to it.

What lies on the ground or is stretched is set down with `setDown` (`src/world/landmarks/setdown.js`), and
changes over by the same rule: its far shape is tilted and stretched with it, and is as many times further
apart as it is stretched. A mesh keeps track of the things in it that change over, a bay, a window or a whole
building alike, in a millionth of a second a frame for a hundred of them (`tests/homes.test.js` holds two
hundred to a twentieth of a millisecond), so a building may be as many pieces as it needs.

## The record of typed shapes

`models/typed.json` has, for every file under `src/` that still types shapes, how many. `npm test`
(`tests/typed.test.js`) fails when a file types more than the record has for it, or types shapes and is
not in the record. So what is typed can only shrink.

```
npm run typed                # every file that types shapes, by kind, with the totals
npm run typed -- hut farm    # each typed shape in the files with those words in their names, by line
npm run typed -- --lower     # lowers the record to what is typed now
```

**When you model a thing**, delete its typed shape in the same change, run `npm run typed -- --lower`
and commit the record with it. Lowering never raises a number and never adds a file. A number raised,
or a file added, is an edit by hand with the reason beside it (`why`), for a reviewer to question: a
thing is not made land by recording it as land.

A typed shape is a place in the code where a shape is made or asked for:

- `new THREE.BoxGeometry(…)`, or any other geometry of three.js but the bare `BufferGeometry`;
- corners handed over as a list: `.setAttribute('position', …)`, or `.setFromPoints(…)` on a new geometry;
- `parts.box(…)` and `parts.beam(…)`, on any builder;
- a call of a function, a method or a class written in `src/` that does any of these, however far
  down. A shape counts where it is asked for as well as where its helper is written, so moving boxes
  into a helper and calling it once more is still one more.

Each file is recorded as one kind:

| Kind    | What it is                                                   | Its count                        |
| ------- | ------------------------------------------------------------ | -------------------------------- |
| `thing` | Things, still typed.                                         | Held, and to reach 0.            |
| `mixed` | Land and things in one file; `why` says which part is which. | Held; the things' part is to go. |
| `land`  | The land itself and what grows by rule, with the reason.     | Not counted.                     |
| `tool`  | `src/dev/`: the tools for working on the game.               | Not counted.                     |

A thing that is modelled has no other shape, so there is no kind for a typed copy of one. `copies` lists the functions
that only put a model's own corners in another order (its lit panes together, its two halves): the
corners they set are not counted. A land file may use the builder (`src/world/build.js`); if it asks
for a shape made in a file of things, the test fails, since that thing is to be modelled.

What the count cannot see, so that a reviewer still has to:

- **How big a shape is.** One call in a loop, or over a list of sizes, is one typed shape however
  many boxes it draws; a list of corners pushed by hand is one, where it is handed to a geometry.
- **A function passed by name or looked up** (`BUILDERS[kind]()`, `things.map(build)`): only a call
  written out is followed.
- **A method of something whose class it cannot tell** (`kit.wall(…)` where `kit` was handed in),
  unless every class in `src/` with a method of that name makes shapes with it. A builder written
  as a plain object or a closure is followed only where it is called by its own name.
- **Room left in the record.** Where shapes were deleted and the record not lowered, as many can
  come back unnoticed.
- **Anything in a file recorded as land or as a tool**, and whether a `why` is true.

It counts places in the code, not triangles: the share of what is drawn that comes from models is
not measured here.
