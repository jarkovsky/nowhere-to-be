# Vehicles

This folder is the kit a vehicle's script is written with. It sits on top of the helpers in
`models/kit/` and does everything between a description of the vehicle and its `.glb`: the
solids, their colours, the shade, the far shape, the checks and the export. Read
[`models/README.md`](../../README.md) first for what a model file holds and how it is built;
this page is what you need to write a vehicle.

`models/offroader.py` and `models/ambulance.py` are two finished vehicles. The first is a plain
body of panels with many fittings, the second a rounded body made as [a smooth skin](#a-body-as-a-smooth-skin),
in a livery. A short whole script is [further down](#a-whole-script).

## How a vehicle is described

A vehicle is a few closed solids, never a skin of loose faces. Its body is one, two or three
**panels**: the lower body, the cabin, perhaps a bonnet or a roof. A panel is made in six steps,
always in this order, and `panel()` does all six:

1. **Drawn from the side.** Its outline is a list of `(y, z)` points, nose to the right, going
   up the nose, back over the top, down the tail and forward underneath. A third number rounds
   that corner: `(y, z, radius)`.
2. **Pushed across** the vehicle, from `-half` to `+half`. It is now a slab with flat sides.
3. **Rounded** along its edges, and more boldly at the corners you name.
4. **Cut**, while it is still straight and easy to measure: wheel arches, windows, the grooves
   round doors and lids, the lines of a livery. Each is drawn flat, on the side or on the plane
   of a windscreen, and sunk in.
5. **Sliced** where it is going to bend.
6. **Shaped**: narrowed to the nose (`plan`), leaned in towards the roof (`lean`), swollen over
   the wheels (`swell`), crowned along the middle (`crown`), bowed at nose or tail (`bow`). The
   cuts go with it.

Everything else is a small solid of its own, standing on a panel or sunk a little into it:
lamps, bumpers, mirrors, a rack. The kit has the common ones as **fittings**; anything it lacks
is a `box`, a `prism`, a `lathe` or a `pipe`. A piece that has to lie on a shaped panel is made
on the straight one and then shaped the same way, with `rides()`.

A colour is a string, `'#rrggbb'`, given to the solid as it is made. Panels that take the
vehicle's paint are white, `'#ffffff'`, or a grey for a darker shade of that paint.

### The script

A script has three parts: the vehicle's measurements as constants, a function `build(m)` that
adds every solid to the model `m`, and one last line that makes the file.

```python
make('garage', build, __file__)
```

`build` is run twice: once for the model and once, with `m.far` true, for the plain shape drawn
far away. The kit's own parts make themselves plainer when `m.far` is set (a panel is not
rounded or sliced, a wheel becomes a drum, small fittings add nothing). A script only has to
leave out its own small things: `if not far:`.

Lengths are metres. **Z is up, the front points along +Y, the right side along +X.** The
ground is at 0 and the origin is on it, on the centre line, midway between the first and last
axle. Solids are made for the right-hand side and mirrored (`mirrored()`, or `both=True`).

### What the kit checks

`make()` prints one line, `BUILT smallvan: 4526 triangles, far 664, 0 open edges, in 1.4 s`, and
before it a `NOTE` for every edge that is not shared by exactly two faces, with the part and the
two ends of the edge. A model with such an edge is refused. Then run `npm run models`,
`npm run check -- file.<name>` and `npm test`: two faces of different colours within 2 mm of
the same plane are a fault (they flicker), so stand a fitting 3 mm or more proud of what it
lies on, or sink it in.

## A body as a smooth skin

A rounded car of today is not a box with soft edges, and panels do not make it. Its body is one
**skin**, drawn through curves (`skin.py`; `suv.py` and `models/ambulance.py` use it):

1. **Choose one real vehicle** and find photographs of it taken square from the side, the front
   and the back. Read its measurements off them, in metres: the wheelbase is the scale. The
   photographs stay out of the repository, and no maker's badge goes on the model.
2. **Lay belts round it**, from the sill up: each a line of points `(x, y, z)` on the right half,
   from the middle of the nose to the middle of the tail. `shell()` joins them into a cage with a
   lid on top, and the body is the smooth surface that cage pulls into shape. A belt marked
   sharp makes a fold.
3. **Look at it bare**, in one colour, from where the photographs were taken, before anything is
   printed on it. If the bare shape does not look like the car, no livery will help.
4. **Print on it**: `print()`, `seam()` and `region()` take an outline as it is seen from the side,
   the front, the back or the top. Do all the flat printing first, then cut the `arches()`, and only then
   `sink()` or `glaze()` the windows and the grille and `lift()` the lamps and trims. What wraps round a
   corner is drawn in two views and found with `corner()`.

Add each skin to `m.skins`: its faces are then lit as the fine smooth surface, not as the few
flat triangles that stand for it. `thinned()` makes the far shape.

## A whole script

This is all of a small van. Saved as `models/smallvan.py`, it builds with `npm run models`.

```python
# A small van: the shortest whole vehicle. Blender -b --factory-startup -P models/smallvan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403

PAINT, GLASS = '#ffffff', '#16232a'

# The wheels: where the axles are, how far out the wheels stand, and their size.
FRONT_AXLE, REAR_AXLE, TRACK = 1.25, -1.25, 0.78
RADIUS, TYRE, RIM = 0.33, 0.22, 0.2
ARCH = dict(half=0.42, rise=0.43)

# The body: half its width, the heights of its sill, its belt and its roof, and its two ends.
HALF, SILL, BELT, ROOF = 0.9, 0.3, 1.1, 1.95
NOSE, TAIL = 2.0, -2.1
SCREEN_FOOT, SCREEN_TOP = (1.55, 1.08), (1.02, ROOF - 0.04)
# Its outline from the side, nose to the right: up the nose, back over the roof, down the tail
# and forward along the sill. A third number rounds a corner.
BODY = [
    (NOSE, 0.42, 0.06),
    (NOSE, 0.92, 0.08),
    SCREEN_FOOT,
    (*SCREEN_TOP, 0.12),
    (TAIL, ROOF, 0.06),
    (TAIL, 0.42, 0.05),
    (TAIL + 0.1, SILL),
    (NOSE - 0.12, SILL),
]
# Where it bends: across for the roof's crown, along for the nose, and at the belt.
SLICES = {0: [-0.45, 0.0, 0.45], 1: [1.35, 1.7], 2: [BELT]}
SHAPE = dict(
    plan=ease((1.0, HALF), (NOSE, HALF - 0.08)),  # narrower at the nose
    lean=lambda z: 0.07 * step(BELT, ROOF, z),  # the sides lean in above the belt
    crown=lambda y: 0.04,  # the roof and bonnet rise along the middle
)


def windows():
    """Each window: its outline, the plane it is drawn on, and whether there is one on each side."""
    side, origin = side_plane(HALF, 0, 0)
    screen, screen_origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    back, back_origin, _ = raked_plane((TAIL, BELT), (TAIL, ROOF), -1)
    return [
        ([(1.3, 1.16, 0.03), (0.95, 1.74, 0.05), (0.3, 1.74, 0.04), (0.3, 1.16, 0.04)], side, origin, True),
        ([(-0.7, 0.1, 0.05), (0.7, 0.1, 0.05), (0.66, length - 0.12, 0.06), (-0.66, length - 0.12, 0.06)], screen, screen_origin, False),
        ([(-0.6, 0.12, 0.05), (0.6, 0.12, 0.05), (0.6, 0.62, 0.05), (-0.6, 0.62, 0.05)], back, back_origin, False),
    ]


def cuts(solid, far):
    """What is cut into the body while it is still straight."""
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.45, far=far, **ARCH)
    for outline, frame, origin, both in windows():
        window(solid, outline, frame, origin, both=both, far=far)
    if not far:
        side, origin = side_plane(HALF, 0, 0)
        groove(solid, [(0.22, 0.42), (0.22, 1.8)], side, origin)  # the back edge of the door
        groove(solid, [(1.42, 0.86), (1.42, 1.1)], side, origin)  # and its front edge


def build(m):
    far = m.far
    m.add('painted', panel(BODY, HALF, PAINT, far, cuts=lambda solid: cuts(solid, far), slices=SLICES, pitch=0, **SHAPE))
    if not far:  # from far off a window is dark of itself
        for outline, frame, origin, both in windows():
            glass = pane(outline, frame, origin, GLASS, both=both, slices=SLICES)
            m.add('glass', rides(glass, HALF, **SHAPE))

    # Bumpers, lamps, mirrors and handles.
    bumper(m, NOSE - 0.02, 0.12, 0.36, 0.16, 0.86)
    bumper(m, TAIL + 0.02, 0.1, 0.36, 0.16, 0.86, facing=-1)
    round_lamp(m, 'lamp.head', (0.6, NOSE - 0.012, 0.72), 0.1)
    square_lamp(m, 'lamp.tail', (0.7, TAIL, 0.86), (0.12, 0.24), -1)
    mirror(m, (HALF - 0.03, 1.22, 1.2), 0.12, (0.14, 0.2))
    handle(m, (HALF + 0.012, 0.36, 1.0))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(tread='road'), dict(style='steel', colour='#d9d9d2'))

    # The plates lie on the bumpers' flat faces.
    m.point('plate.front', (0, NOSE + 0.101, 0.44))
    m.point('plate.rear', (0, TAIL - 0.081, 0.44), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.1, 0.34), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.03, 0.72))
    m.point('seat', (-0.42, 0.75, 0.95))


make('traffic', build, __file__)
```

## Parts and points

`m.add(part, solid)` puts a solid into the part of that name. Each part becomes one node of the
file.

| Part                         | What goes in it                                                                                                                                                                                                                                                              |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `painted`                    | The panels that take the paint. A vehicle in a livery of its own has none: say `make(..., paintable=False)` and what the script adds to `painted` joins `trim`.                                                                                                              |
| `trim`                       | Everything with a colour of its own: bumpers, arches, grille, underside, mirrors, racks, the housings of lamps.                                                                                                                                                              |
| `glass`                      | The windows. Dark, and solid: nothing shows through.                                                                                                                                                                                                                         |
| `lamp.head`                  | The lit faces of the head lamps, and of spot lamps.                                                                                                                                                                                                                          |
| `lamp.tail`                  | The lit faces of the tail lamps.                                                                                                                                                                                                                                             |
| `lamp.reverse`               | The lit faces of the reversing lamps.                                                                                                                                                                                                                                        |
| `lamp.amber`                 | Beacons and indicators that the game lights.                                                                                                                                                                                                                                 |
| `lamp.blue.a`, `lamp.blue.b` | Flashing lamps, in two banks that take turns. Each bank is all blue or all red, and the game lights it in its colour. On a light bar the left lens is `a` and the right `b`; small lamps elsewhere are shared out so that each end of the vehicle shows both (see `suv.py`). |
| `cargo`                      | Luggage on a rack, which the game can leave off.                                                                                                                                                                                                                             |
| `wheel.fl`, `wheel.fr`, …    | Made by `fit_wheels`: front, middle (`ml`, `mr`) and rear, left and right. Each node's origin is the middle of the wheel. `wheel.spare` is made by `fit_spare`.                                                                                                              |
| `far`, `far.painted`         | Made by the kit from the second run of `build`.                                                                                                                                                                                                                              |

Only the lit face of a lamp goes in a `lamp.` part; its housing is `trim`. The kit's lamps do
this by themselves.

`m.point(name, at, turn)` leaves a named place for the game. Unturned, a point faces the front
of the vehicle; `turn` is in degrees about X, Y and Z, so a point facing back is
`(0, 0, 180)`.

| Point         | Where it is                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| `plate.front` | The middle of the front number plate: on a flat upright patch at least 0.55 × 0.15 m, 1 mm in front of it.      |
| `plate.rear`  | The same at the back, turned to face back.                                                                      |
| `lamp.beam`   | Where the head lamps' beam starts: on the centre line, at the height of the head lamps, just ahead of the nose. |
| `seat`        | Where the driver's head is, for the camera inside.                                                              |
| `hitch`       | Where a trailer is coupled, turned to face back.                                                                |
| `winch`       | Where a winch is mounted on the front. Garage vehicles.                                                         |
| `rack`        | The middle of the roof's load: where a roof tent or a carrier sits. Garage vehicles.                            |
| `flag`        | The foot of a flag's pole. Garage vehicles.                                                                     |
| `teddy`       | Where a mascot sits on the roof. Garage vehicles.                                                               |

A trailer carries `kingpin` where it sits on the `hitch` of what pulls it.

### Parts that move

A part that moves is stood with `m.stand`, its origin on its hinge, and hangs from what carries it
by `parent`. A name that ends in `.painted` takes the paint, so a painted part that moves is
`<name>.painted`, hung from the part it belongs to. These are the names in use:

| Part                                              | What it is                                                                                                                                                 |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `popup.left`, `popup.right`                       | The boxes of lamps that fold down into a bonnet, with their lids `popup.left.painted` and lenses `lamp.head.left` (`roadster`). They stand up in the file. |
| `boom`, with the point `boom.hook`                | A crane's boom, turning about its foot (`towtruck`).                                                                                                       |
| `lift`, `lift.painted`, `lift.slide`, `lift.fork` | A wheel-lift: the arm, what slides out of it, and the place of the lifted tyres (`towtruck`).                                                              |
| `lamp.amber.a`, `lamp.amber.b`                    | Beacons that turn, each about its own upright axis (`towtruck`).                                                                                           |
| `monitor`, `monitor.barrel`, `monitor.nozzle`     | The water cannon on a roof: it turns on its foot, the barrel tips, and the water leaves at the nozzle, a point (`fireengine`).                             |

`driver` (with `driver.painted`), `people`, `rider` and `passenger` are the figures in the open
vehicles, which the game can leave out. `coat` is bodywork in a colour of its own that shines as
the paint does (`classic`, `gt`). The point `bed.middle` is the middle of a load bed's floor.

## The kit

Every name below arrives with `from kit.vehicle import *`. An argument shown with a value may be
left out.

### Making the file

| Function                                                                       | What it does                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `make(kind, build, source, paintable=True)`                                    | Builds the vehicle and writes its file. `kind` is `'garage'`, `'livery'` or `'traffic'`; `source` is `__file__`.                                                                                                                                                                                                                                                                             |
| `m.far`                                                                        | True on the second run of `build`, for the far shape.                                                                                                                                                                                                                                                                                                                                        |
| `m.add(part, solid, sharper=40, casts=True)`                                   | Adds a solid to a part. Edges sharper than `sharper` degrees shade as creases; the rest shade smooth. A thin piece lying on a panel (a stripe, a badge) is added with `casts=False`, so that it does not darken the panel round it.                                                                                                                                                          |
| `m.stand(part, solid, at, sharper=40, like=None, turn=(0, 0, 0), parent=None)` | A part with a place of its own, which the game turns: the solid is made round the origin and stands `at`, turned by `turn` degrees about X, Y and Z. With `like`, the name of a part already standing, it shares that part's mesh and `solid` is `None`. With `parent`, the name of a standing part, it hangs from that and moves with it, and `at` and `turn` are in that part's own frame. |
| `m.point(name, at, turn=(0, 0, 0), parent=None)`                               | A named point; `parent` as for `m.stand`.                                                                                                                                                                                                                                                                                                                                                    |
| `fit_wheels(m, axles, x, radius, width, rim, tyre_like, rim_like)`             | Stands the wheels. `axles` is a list of (letter, y) from the front, `[('f', 1.3), ('r', -1.3)]`, with `'m'` for a middle axle; `x` is how far out the middle of each wheel is. See [wheels](#wheels) for the last two.                                                                                                                                                                       |
| `fit_spare(m, at, radius, width, rim, tyre_like, rim_like)`                    | A spare wheel with its middle `at`, facing back.                                                                                                                                                                                                                                                                                                                                             |

### Panels and what is cut into them

| Function                                                                                                                                  | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `panel(profile, half, colour, far, edge=0.025, corners=(), cuts=None, slices=None, pitch=0.3, axes=(1, 2), steps=4, ...)`                 | A panel, by the six steps above. `edge` is how far its edges are rounded; `corners` is a list of (which edges, how far, in how many pieces) for bolder ones; `cuts(solid)` is your function that cuts into it; `slices` is {axis: places}, axis 0 across, 1 along, 2 up; `pitch` slices it evenly along `axes` as well (0 for not at all).                                                                                                                                        |
| the shaping, given to `panel` and `rides` by name                                                                                         | `plan(y)`: half the width at each place along. `lean(z)` or `lean(y, z)`: how far the sides stand in. `swell(y, z)`: how far they stand out again. `crown(y)`: how far the top rises along the middle, falling to nothing at the sides, or `crown(u, y)` for the rise at each place across, `u` from -1 on the left to 1 on the right. `bow(u, y, z)`: how far a place is pushed ahead. `span=(foot, top)`: the heights between which the crown fades in, if not the panel's own. |
| `ease((at, value), ...)`, `line((at, value), ...)`, `step(low, high, t)`                                                                  | Functions for the shaping: a smooth run through knots, a straight one, and a smooth step from 0 to 1.                                                                                                                                                                                                                                                                                                                                                                             |
| `wings(wheels, reach, out, crest=None, top=None)`                                                                                         | A `swell`: the sides stand `out` further over each axle in `wheels`, easing to nothing `reach` ahead and behind, and, if given, from the height `crest` up to `top`.                                                                                                                                                                                                                                                                                                              |
| `arches(solids, wheels, half, rise, power=2.6, inner=0.5, steps=10, far=False)`                                                           | Cuts the wheel arches, as closed pockets. `wheels` is a list of (y, height of the axle); the opening is `half` wide either side and `rise` above the axle; `power` squares it off; the pocket reaches in to `inner` from the centre line.                                                                                                                                                                                                                                         |
| `flare(y, z, half, rise, thick, inside, outside, colour, power=2.6, steps=10, feet=(0, 0), edge=0.018, far=False, lip=0.014, droop=None)` | The flare round one arch, on the right: a band `thick` round the same opening, from `inside` out to `outside`, its legs coming down to the heights `feet`. `droop=(fall, reach)` lets its top fall towards its outer edge, as a wing's does. Mirror it.                                                                                                                                                                                                                           |
| `side_plane(half, foot, lean)`                                                                                                            | The plane of a side, for drawing on: gives (frame, origin). Outlines on it are (y, height above `foot`).                                                                                                                                                                                                                                                                                                                                                                          |
| `raked_plane(foot, top, facing=1)`                                                                                                        | The plane of a windscreen, or of a back window with `facing=-1`, from `foot` to `top`, each (y, z): gives (frame, origin, length). Outlines on it are (x, distance up the glass).                                                                                                                                                                                                                                                                                                 |
| `FRONT`, `SIDE`, `ABOVE`                                                                                                                  | Frames for drawing on an upright face across the vehicle, on its side and on a level one. With `FRONT` and an origin `(0, y, 0)` an outline is (x, z).                                                                                                                                                                                                                                                                                                                            |
| `window(solid, outline, frame, origin, depth=0.03, both=True, steps=3, colour=SEAL, far=False)`                                           | Sinks a window, or any recess, `depth` into the solid. `both` cuts it on the left as well. With a `colour` and a small depth it is a patch of livery. Cut the windows in the `far` shape too, saying so: the corners are then square and the floor as dark as glass, and the glass itself is left out.                                                                                                                                                                            |
| `pane(outline, frame, origin, colour, sunk=0.012, both=True, steps=3, margin=0.004, deep=0.2, slices=None)`                               | The glass for a window cut with the same outline, frame and origin, lying `sunk` below the surface. Give it the panel's `slices`, then shape it as the panel: `rides(pane(...), half, **shape)`.                                                                                                                                                                                                                                                                                  |
| `groove(solid, points, frame, origin, width=0.014, depth=0.012, both=True, colour=SEAM)`                                                  | A thin dark groove along a line of points: the edge of a door or a lid.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `chequers(solid, half, rows, columns, colour, start=0, around=True)`                                                                      | A livery's chequers on both sides: `rows` are heights, `columns` places along, `colour` one colour or one a row. The rows are cut all round the panel unless `around` is false.                                                                                                                                                                                                                                                                                                   |
| `stripes(low, high, width, pitch, slant=1.0)`                                                                                             | The outlines of slanted warning stripes filling a box on a plane, each to be sunk with `window`.                                                                                                                                                                                                                                                                                                                                                                                  |
| `star(arms, reach, half, turn=0.0)`, `clipped(outline, low, high)`, `grown(outline, by)`, `stroke(points, width)`                         | Outlines: a star of straight arms, an outline cut down to a box, one moved outwards all round, a line drawn wide.                                                                                                                                                                                                                                                                                                                                                                 |
| `upright(edge)`                                                                                                                           | For `corners`: the edges that stand upright, which are the body's corners seen from above.                                                                                                                                                                                                                                                                                                                                                                                        |

### What rides on a shaped panel

| Function                                                          | What it does                                                                                                                                                                                       |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rides(solid, half, slices=None, ...)`                            | Shapes a solid the way a panel was shaped: give it the panel's `half`, its slices and its shaping.                                                                                                 |
| `region(outline, inside, outside, frame=SIDE, origin, both=True)` | A stretch of space: an outline on a frame, from `inside` to `outside` along the frame's third direction.                                                                                           |
| `patch(body, regions, proud, colour)`                             | The skin of a straight panel inside every one of the regions, standing `proud`: a lamp or an insert that wraps round a corner. Make it from a second, unshaped copy of the panel, then `rides` it. |
| `badge(outline, frame, origin, at, proud, colour, thick=0.004)`   | A thin flat shape standing just proud of a plane, drawn round `at` on it. For the marks of a livery; no maker's badges or lettering.                                                               |

### Solids

| Function                                                                    | What it does                                                                                                                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `box(size, at, colour)`                                                     | A box of `size` (x, y, z) with its middle `at`.                                                                                                                                                  |
| `prism(outline, low, high, colour, frame=SIDE, origin=(0, 0, 0))`           | An outline pushed through from `low` to `high` along the frame's third direction.                                                                                                                |
| `bar(start, end, width, height, colour, up=(0, 0, 1))`                      | A straight bar between two points.                                                                                                                                                               |
| `pipe(points, radius, colour, sides=8, loop=False)`                         | A round tube along a line of points.                                                                                                                                                             |
| `lathe(profile, segments, colour, axis=0, turn=0.0)`                        | A profile of (radius, along) points turned round an axis through the origin.                                                                                                                     |
| `sweep(rings, colour, loop=False)`                                          | A solid through a row of rings of the same number of places.                                                                                                                                     |
| `rounded(points, steps=4, loop=True)`                                       | An outline with its corners rounded, from (a, b) and (a, b, radius) points.                                                                                                                      |
| `placed(points, frame=SIDE, origin=(0, 0, 0), depth=0.0)`                   | The points of an outline as places in the vehicle, for `pipe`.                                                                                                                                   |
| `soften(solid, width, segments=2, sharper=30, where=None, profile=0.5)`     | Rounds a solid's edges, or those `where(edge)` accepts.                                                                                                                                          |
| `cut(solid, cutter, colour=None, operation='DIFFERENCE')`                   | Cuts one solid out of another. The faces the cut leaves take the cutter's colour.                                                                                                                |
| `settled(solid)`                                                            | The same solid with its corners on a fine grid and everything in a fixed order. `cut` does this by itself; do it after any other Blender operation whose result is not the same from run to run. |
| `join(solid, *others)`, `mirrored(solid)`, `copy(solid)`                    | Several solids as one; a solid and its mirror image as one; a second copy.                                                                                                                       |
| `move(solid, by)`, `turn(solid, axis, angle, about)`, `flip(solid, axis=1)` | Moves, turns by degrees about `'X'`, `'Y'` or `'Z'`, or turns to face the other way.                                                                                                             |
| `shrink(solid, distance)`                                                   | Moves the whole surface inwards.                                                                                                                                                                 |
| `paint(solid, colour, where=None)`                                          | Colours a solid's faces, or those whose middle `where(at)` accepts.                                                                                                                              |
| `slice_at(solid, axis, positions, where=None)`, `grid(solid, pitch, axes)`  | Slices a solid, so that it can bend or change colour there: all its faces, or those `where(face)` accepts.                                                                                       |
| `shape(solid, half, ...)`, `bend(solid, move)`, `tidy(solid)`               | What `panel` and `rides` use: the shaping itself, any other move of every corner, and the joining of faces left flat.                                                                            |

### Fittings

Each adds itself to the model, both sides at once unless it says otherwise, and leaves the far
shape alone or adds a plainer piece to it.

| Function                                                                                                       | What it adds                                                                                                          |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `round_lamp(m, part, at, radius, facing=1, bezel=DARK, lens=WARM, proud=0.035, both=True, sides=12)`           | A round lamp on an upright face: a bezel in `trim` and a domed lens in `part`. `facing=-1` on a face that looks back. |
| `square_lamp(m, part, at, size, facing=1, housing=DARK, lens=RED, proud=0.03, rim=0.022, both=True)`           | A lamp with corners: a housing in `trim` and a lens of `size` (width, height) in `part`.                              |
| `bumper(m, y, depth, z, height, half, colour=STEEL, facing=1, corner=0.08, edge=0.018, part='trim', pieces=1)` | A bar bumper from `y` out by `depth`, its foot at `z`.                                                                |
| `bull_bar(m, y, foot, top, half, colour=STEEL, radius=0.03, lamps=0.3, lamp_radius=0.095)`                     | A hoop of tube on the front bumper, with two spot lamps `lamps` either side of the middle (0 for none).               |
| `mirror(m, at, reach=0.2, size=(0.2, 0.26), colour=DARK, glass=SILVERED, shell=None)`                          | Door mirrors: an arm from `at` and a head. `shell=('painted', colour)` puts the head's case in the paint.             |
| `handle(m, at, length=0.17, colour=DARK, across=False, both=True)`                                             | A door handle.                                                                                                        |
| `wipers(m, frame, origin, half, colour, shaped=None)`                                                          | Two wipers at the foot of a windscreen; `shaped` is the function that bends them with it.                             |
| `rack(m, front, back, half, z, roof, colour=DARK, rail=0.12, bars=5, legs=3)`                                  | A roof rack with its floor at `z`, standing on the roof's edge at height `roof`.                                      |
| `roof_rails(m, points, x, colour=DARK, radius=0.02)`                                                           | Rails along the roof's edges through (y, z) `points`, `x` out.                                                        |
| `duffel(m, at, size)`, `crate(m, at, size)`                                                                    | Luggage, in `cargo`: `at` is the middle of its foot.                                                                  |
| `jerry_can(m, at, colour, facing=-1)`                                                                          | A fuel can against an upright face.                                                                                   |
| `snorkel(m, points, head, colour=DARK, radius=0.045)`                                                          | An air intake up the windscreen pillar, on the right.                                                                 |
| `mud_flap(m, at, size=(0.36, 0.34), colour=RUBBER)`                                                            | Mud flaps: `at` is the middle of the top edge.                                                                        |
| `exhaust(m, start, end, radius=0.045, colour=METAL)`                                                           | An exhaust pipe to its open end.                                                                                      |
| `light_bar(m, at, half, colour=DARK, lens=BLUE, height=0.1, depth=0.27)`                                       | A light bar across the roof. Its left lens is `lamp.blue.a`, its right `lamp.blue.b`.                                 |
| `aerial(m, at, height=0.6, lean=12, colour)`                                                                   | A whip aerial.                                                                                                        |

The colours the fittings use are there by name: `DARK`, `STEEL`, `METAL`, `RUBBER`, `AMBER`,
`WARM`, `RED`, `WHITE`, `BLUE`, `SILVERED`, and `SEAM`, `WELL`, `SEAL` for the dark of a groove,
an arch and a window's edge.

### Wheels

`fit_wheels` makes each wheel from the size you give and two sets of choices.

| `tyre_like`                                                            | What it gives                                                                                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `dict(lugs=14, depth=0.035, land=0.56, bulge=True, shoulder=0.06)`     | An off-road tyre: `lugs` blocks round the tread, `depth` deep, each `land` of the way to the next. The outline shows them. |
| `dict(tread='road', grooves=2, sides=20, shoulder=0.03, groove=0.012)` | A road tyre: a smooth tread with dark grooves running round it. For cars, vans and lorries.                                |

| `rim_like`                                                                         | What it gives                                                                     |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `dict(style='steel', colour, windows=8, dish=0.085, hub=0.1, sunk=0.04, slot=0.4)` | A pressed steel wheel: a deep dish with a ring of windows.                        |
| `dict(style='spoked', colour, spokes=5, twin=True, dish=0.07, hub=0.07)`           | An alloy wheel: spokes over a dark dish, single or in pairs.                      |
| `dict(style='alloy', colour, spokes=5)`                                            | A broad-armed alloy wheel of today, with forked spokes and the brake behind them. |

`radius` is how high the middle of the wheel stands: the tyre rests on the ground on its lowest
corner. `width` is the tyre's, `rim` the radius of the rim. One wheel may take 700 triangles,
and all but `'alloy'` stay inside that; it is for the first responders, whose wheels may take 1,300.

## The families' helpers

More files hold what a family of vehicles shares, and `skin.py` makes [a body as a smooth skin](#a-body-as-a-smooth-skin). They are not part of
`from kit.vehicle import *`: a script asks for the one it wants, as in
`from kit.vehicle.lorries import *`. Each function says in its own note what it makes and what its
numbers are. Look here before you write a cab, a load bed or an unusual wheel, and add to these
files what a second vehicle will need. A few names (`axle`, `ladder`, `wing`, `pane`) stand for
different things in different files, so when you take from two, name what you take.

| File            | What it holds                                                                                                                                                                      | Used by                                                                                                           |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `fourbyfour.py` | Four-wheel-drive vehicles: the ladder frame and axles, separate wings, load beds, what an expedition carries.                                                                      | `armycar`, `crawler`, `dunebuggy`, `expedition`, `mountaintruck`, `offroader`, `shorty`, `sixwheeler`             |
| `cars.py`       | Road and racing cars: hub-capped and wire wheels, road tyres, fittings that ride on a shaped body, open cars' seats and people, wings, seams over a rounded shoulder, stripes.     | `classic`, `convertible`, `dunebuggy`, `formula`, `gt`, `racingcar`, `rallycar`, `roadster`, `saloon`, `towtruck` |
| `emergency.py`  | Emergency vehicles and vans: light bars, push bars, liveries of blocks and chequers, roller shutters, a ladder, and two whole builders: `camper` and `canoe`.                      | `fireengine`, `police`                                                                                            |
| `suv.py`        | The family SUV of the police and the rescue service, whole but for its livery: `suv(m, colour, livery, lenses, guard)`.                                                            | `police`, `rv`                                                                                                    |
| `livery.py`     | What a livery is made of: words (`word`), the star of life, a crest's rays, and `on_side` for what must read the right way on both sides.                                          | `ambulance`, `fireengine`, `police`, `rv`                                                                         |
| `lorries.py`    | Lorries and buses: twinned wheels, the cab over the front wheels, the frame and all that hangs on it, the body of a bus.                                                           | `flatbed`, `horsebox`, `lorry`, `lorrytrailer`, `racingtransporter`, `recoverytruck`, `tanker`, `timberlorry`     |
| `odd.py`        | Tractor and motorcycle wheels, mudguards, bodies drawn as a row of cross-sections, wings, balls for figures.                                                                       | `formula`, `haytrailer`, `sidecar`, `tractor`                                                                     |
| `pickups.py`    | Pickups and small lorries: the load bed and what lines it, roll bars, the frame under it, bales, churns.                                                                           | `farmpickup`, `haypickup`, `horsebox`, `pickup`, `recoverytruck`, `towtruck`                                      |
| `buses.py`      | Buses, coaches and racing cars whose bodies are smooth skins (see `skin.py`): windows in rubber seals, folding doors, gutters, the lips of arches; scoops, fins and spoked wheels. | `bus`, `classic`, `countrybus`, `formula`, `gt`, `oldcoach`, `racingcar`, `rallycar`                              |
| `cabover.py`    | Lorries with the cab over the front wheels, the cab a smooth skin: `Cab`, a whole cab of today's long hauls (`highway_cab`), their wheels, and what hangs on the frame.            | `fireengine`, `flatbed`, `horsebox`, `lorry`, `racingtransporter`, `recoverytruck`, `tanker`, `timberlorry`       |
| `platecab.py`   | The heavy off-road lorry of an army or a fire service: its cab of flat plates in an older and a newer shape, the bumper like a plough, its tall single tyres.                      |
| `smallcars.py`  | Small road cars of last century: a body and a cabin from their outline and a few belts, the wheels of their day, and the bright and dark pieces that lie on a skin.                | `convertible`, `recoverytruck`, `roadster`, `saloon`                                                              |
| `trail.py`      | Square little four-by-fours: a roof as a row of sections, rubber round a window, a face set in black, a fine cross-country tread.                                                  | `crawler`, `offroader`, `shorty`                                                                                  |
| `trucks.py`     | Pickups of the forties to the seventies, each a few smooth skins: a hull from nose to cab, the cabin on it, and the bed.                                                           | `farmpickup`, `haypickup`, `pickup`, `towtruck`                                                                   |
| `upright.py`    | What is folded from flat sheet: slatted grilles, hoops round a lamp, chevron tyres, cabs that are a frame round their glass.                                                       | `armycar`, `expedition`, `mountaintruck`, `sixwheeler`, `tractor`                                                 |
| `vans.py`       | Vans as smooth skins: `one_box`, a rounded camper of the sixties, and `LoadVan`, a high-roofed panel van of today.                                                                 | `campervan`, `canoecamper`, `deliveryvan`, `postvan`, `van`                                                       |
| `singles.py`    | Single-seaters and the motorcycle with its sidecar: a skin drawn as a row of cross-sections, rows of slits, grooved racing wheels and wire wheels with drums.                      | `classic`, `formula`, `sidecar`                                                                                   |
| `opentop.py`    | Open cars for rough ground: sheet metal with an opening through it, leaf springs, and a moulded shell drawn by the lines that run along it.                                        | `crawler`, `dunebuggy`                                                                                            |
| `field.py`      | Machines of field and forest, for the works kit's shapes: tyres with deep swept bars, thin curved plates, arms welded from sheet, rivets, ladders, warning boards.                 | `combine`, `mower`, `orecart`, `plough`, `skidder`                                                                |

## Keeping the count down

A garage vehicle should come to 9,000 triangles or fewer, wheels included. What costs most, in
order: the wheels (five on an off-roader are 3,500), cuts with rounded corners, pieces that
ride on a panel and are sliced with it, rounded edges on small fittings.

- Slice a panel only where it bends, and only the faces that bend: give `slices` by hand and
  `pitch=0`, and use `slice_at(solid, axis, places, where)` inside `cuts` for slices that only
  the sides or the top need.
- A slice that crosses a window, a groove or a livery line cuts that too. Keep slices clear of
  them where you can.
- On a skin, lay large plain blocks before small letters, and keep outlines from almost touching:
  each parts the faces under it, and near misses leave slivers.
- Leave out of the far shape whatever is smaller than a hand.
- `m.triangles()` gives the count of each part so far.
