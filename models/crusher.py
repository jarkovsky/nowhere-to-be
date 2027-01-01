# The quarry's crusher: a jaw crusher on crawler tracks, set down for the summer beside the haul road. The truck
# backs up to a low, wide hopper of ribbed plate; a sloping feeder carries the rock up out of it into the jaws,
# between two flywheels under cream covers; the engine stands behind in a housing with louvres; and from under
# the jaws a long belt on a lattice carries the crushed stone out sideways, up to over a cone of gravel.
#
# The front, +Y, is where the truck tips; the origin is on the ground in the middle of the hopper, as
# FOOTWORK.quarry.hopper is, and the jaws and the belt are where src/world/landmarks/quarry.js has them. The rim on
# the truck's side is no higher than 1.72 m, or the bed would strike it. Everything is one node, `body`: nothing
# on it is seen to move. `far` is how it is drawn from far off.
#
# Blender -b --factory-startup -P models/crusher.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import _set_shade, _shade_of, add_mesh, bake_shade  # noqa: E402
from kit.works.plant import pin, track  # noqa: E402
from kit.works.solids import FRONT, SIDE, Shape, capsule, rounded  # noqa: E402

PAINT, EDGE, CREAM = '#5d8262', '#4c6d52', '#e4dcc4'
FRAME, STEEL, DARK, PIT = '#454b49', '#7d827f', '#2f3433', '#262927'
RUBBER, RAIL = '#353a39', '#d6a53a'
STONE = ['#a39b8a', '#9a9384', '#aaa291', '#8f8979']
GRAVEL = '#9c988e'

start()
shape = Shape()


def mixed(k, salt=0.0):
    """A number between 0 and 1 that is the same every time for the same `k` and `salt`."""
    value = math.sin(k * 12.9898 + salt * 78.233) * 43758.5453
    return value - math.floor(value)


def slab(corners, thick, colour, soft=False):
    """A plate over four corners, `thick` towards the side they are seen going round clockwise from."""
    corners = [Vector(c) for c in corners]
    out = (corners[1] - corners[0]).cross(corners[2] - corners[0]).normalized() * thick
    return shape.loft([corners, [c + out for c in corners]], colour)


def lump(low, high, colour):
    """A block with no crisp edge, for the many small things: it costs a third of what a crisp one does."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    rings = [[(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)] for x in (x0, x1)]
    shape.loft(rings, colour, [True] * 4, [True] * 4, [True, True])


def rod(points, radius, colour, sides=4):
    """A thin bar through `points`, soft all over in the same way."""
    points = [Vector(p) for p in points]
    rings = []
    for i, at in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        side = way.cross(Vector((0, 0, 1)) if abs(way.z) < 0.95 else Vector((0, 1, 0))).normalized()
        up = way.cross(side)
        rings.append([at + (side * math.cos(a) + up * math.sin(a)) * radius for a in (2 * math.pi * (k + 0.5) / sides for k in range(sides))])
    shape.loft(rings, colour, [True] * sides, [True] * sides, [True] * len(points))


def rock(at, size, k):
    """A broken stone: three rings of five, no two alike, flat on every side."""
    rings = []
    for level, wide in ((-0.38, 0.62), (0.02, 1.0), (0.36, 0.55)):
        ring = []
        for j in range(5):
            a = 2 * math.pi * (j + 0.35 * mixed(k * 5 + j, level)) / 5 + k
            r = size * 0.55 * wide * (0.8 + 0.35 * mixed(k * 7 + j, 2 + level))
            ring.append(Vector(at) + Vector((r * math.cos(a), r * math.sin(a), level * size)))
        rings.append(ring)
    bands = shape.loft(rings, STONE[k % 4], [True] * 5, [False] * 5, [True] * 3)
    return bands


# --- The hopper and its feeder --------------------------------------------------------------------
SLOPE = 0.35


def bed(y):
    """How high the floor of the feeder is at `y`."""
    return 0.42 + (1.5 - y) * SLOPE


def rim(y):
    """How high the rim of the hopper is: low on the truck's side, and rising from there."""
    return 1.62 if y > 1.2 else 1.62 + (1.2 - y) * 0.3


INNER, OUTER = 0.95, 2.36
FRONT_Y, BACK_Y = 2.42, -2.2
THICK = 0.07
low_front, low_back = (1.5, bed(1.5)), (BACK_Y, bed(BACK_Y))
slab([(-INNER, 1.5, bed(1.5)), (INNER, 1.5, bed(1.5)), (OUTER, FRONT_Y, 1.62), (-OUTER, FRONT_Y, 1.62)][::-1], THICK, PAINT)
for s in (-1, 1):
    way = -1 if s > 0 else 1
    side = [(s * INNER, 1.5, bed(1.5)), (s * OUTER, FRONT_Y, 1.62), (s * OUTER, 1.2, 1.62), (s * INNER, 1.2, bed(1.2))]
    slab(side[::-way], THICK, PAINT)
    side = [(s * INNER, 1.2, bed(1.2)), (s * OUTER, 1.2, 1.62), (s * OUTER, BACK_Y, rim(BACK_Y)), (s * INNER, BACK_Y, bed(BACK_Y))]
    slab(side[::-way], THICK, PAINT)
    # Behind, the flare is closed down to the width of the feeder.
    side = [(s * (INNER + 0.02), BACK_Y, bed(BACK_Y) - 0.02), (s * OUTER, BACK_Y, rim(BACK_Y)), (s * (INNER + 0.02), BACK_Y, rim(BACK_Y))]
    a, b, c = (Vector(p) for p in side)
    shape.loft([[a, b, c], [p + Vector((0, -THICK, 0)) for p in (a, b, c)]], PAINT)
    # A rolled edge along the top, and ribs down the outside to the frame.
    low, high = sorted((s * (OUTER - 0.05), s * (OUTER + 0.1)))
    shape.prism(rounded([(2.5, 1.56), (2.5, 1.72, 0.03), (1.2, 1.72), (BACK_Y - 0.1, rim(BACK_Y) + 0.1, 0.03), (BACK_Y - 0.1, rim(BACK_Y) - 0.06), (1.2, 1.56)], 1), low, high, EDGE, SIDE, 0.025)
    for y in (1.25, 0.1, -1.05):
        foot, top = bed(min(y, 1.45)), rim(y) - 0.02
        points = [(s * (INNER - 0.02), foot - 0.3), (s * (INNER - 0.02), foot - 0.04), (s * (OUTER - 0.02), top), (s * (OUTER + 0.07), top), (s * (OUTER + 0.07), top - 0.2), (s * (INNER + 0.16), foot - 0.3)]
        shape.prism(points, y - 0.045, y + 0.045, EDGE, FRONT)
    # The trough on, up into the jaws.
    low, high = sorted((s * INNER, s * (INNER + 0.08)))
    shape.prism([(BACK_Y + 0.05, bed(BACK_Y) - 0.12), (BACK_Y + 0.05, bed(BACK_Y) + 0.95), (-4.0, bed(-4.0) + 0.85), (-4.0, bed(-4.0) - 0.12)], low, high, PAINT, SIDE, 0.02)
    # The sledge under the hopper, which carries it and the feeder.
    low, high = sorted((s * 0.66, s * 0.9))
    shape.prism(rounded([(1.75, -0.12), (1.75, 0.34, 0.1), (1.5, bed(1.5) - 0.02), (-3.3, bed(-3.3) - 0.03), (-3.3, 0.85), (-2.3, 0.78, 0.2), (-1.0, 0.12, 0.2), (-0.8, -0.12)], 1), low, high, FRAME, SIDE, 0.02)
for s in (-1, 1):
    # A leg under the far end of the sledge, where it stands clear of the ground.
    shape.box((s * 0.78 - 0.08, -2.85, 0.02), (s * 0.78 + 0.08, -2.69, 0.95), RAIL)
    shape.box((s * 0.78 - 0.2, -2.97, -0.1), (s * 0.78 + 0.2, -2.57, 0.05), FRAME)
shape.box((-OUTER - 0.09, FRONT_Y - 0.03, 1.55), (OUTER + 0.09, FRONT_Y + 0.11, 1.71), EDGE, 0.03)
shape.box((-0.7, 0.9, 0.02), (0.7, 1.2, 0.3), FRAME)
# The feeder's floor, of plates that lap, and its bars at the top where the fine stuff falls through.
steps = 7
for k in range(steps):
    y0, y1 = 1.5 - 5.9 * k / steps, 1.5 - 5.9 * (k + 1) / steps
    shape.prism([(y0, bed(y0) - 0.1), (y0, bed(y0)), (y1 - 0.05, bed(y1) + 0.05), (y1 - 0.05, bed(y1) - 0.1)], -INNER - 0.01, INNER + 0.01, STEEL if k % 2 else '#737875')
# The rock in it: a bank of rubble against the walls, and the big ones on top.
bank = []
for level, reach in ((0.1, 0.55), (0.62, 0.98), (0.86, 0.6)):
    ring = []
    for j in range(10):
        a = 2 * math.pi * j / 10
        x, y = 1.42 * reach * math.cos(a), 0.45 + 1.45 * reach * math.sin(a)
        ring.append((x, y, bed(y) * 0.55 + level + (0.14 * mixed(j, level) if level > 0.5 else 0)))
    bank.append(ring)
shape.loft(bank, '#8d8778', [True] * 10, [False] * 10, [True] * 3)
for k, (x, y, z, size) in enumerate([
        (-0.75, 0.9, 1.35, 0.85), (0.55, 0.35, 1.5, 0.95), (0.1, 1.45, 1.22, 0.62), (-0.35, -0.45, 1.72, 0.8), (0.95, 1.25, 1.2, 0.55),
        (0.3, -1.75, 1.8, 0.62), (-0.35, -2.7, 2.1, 0.5), (0.3, -3.35, 2.3, 0.42)]):
    rock((x, y, z), size, k)

# --- The jaws ---------------------------------------------------------------------------------------
JAW_Y, JAW_Z = -5.2, 2.58
for s in (-1, 1):
    low, high = sorted((s * 1.0, s * 1.2))
    shape.prism(rounded([(-3.95, 1.75), (-3.95, 3.2, 0.12), (-4.3, 3.42, 0.12), (-5.7, 3.42, 0.2), (-6.1, 2.9, 0.1), (-6.1, 1.75)], 1), low, high, PAINT, SIDE, 0.03)
    # What it stands on: the rails of the chassis and the posts between.
    low, high = sorted((s * 0.92, s * 1.16))
    shape.prism(rounded([(-2.6, 0.8), (-2.6, 1.1, 0.05), (-8.9, 1.1, 0.05), (-8.9, 0.8)], 1), low, high, FRAME, SIDE, 0.02)
    low, high = sorted((s * 0.935, s * 1.145))
    shape.prism([(-4.35, 1.05), (-4.35, 1.8), (-6.05, 1.8), (-5.75, 1.05)], low, high, FRAME)
shape.box((-1.01, -4.4, 1.75), (1.01, -4.1, 2.4), EDGE)
shape.prism(rounded([(-4.95, 1.75), (-4.75, 3.05, 0.15), (-5.1, 3.55, 0.15), (-5.95, 3.4, 0.15), (-5.95, 1.75)], 1), -0.99, 0.99, PAINT, SIDE, 0.03)
shape.box((-1.0, -5.0, 1.72), (1.0, -4.3, 1.84), PIT)
shape.prism([(-4.4, 1.9), (-4.42, 2.4), (-4.36, 2.4), (-4.36, 1.9)], -0.9, 0.9, DARK)
# The covers over the flywheels and their belts to the engine, with louvres.
for s in (-1, 1):
    outline = capsule((JAW_Y, JAW_Z), (-6.75, 2.15), 0.8, 0.52, 12)
    low, high = s * 1.16, s * 1.68
    shape.prism(outline, low, high, CREAM, SIDE, 0.09)
    for k in range(5):
        z = JAW_Z - 0.42 + k * 0.2
        half = 0.42 - 0.05 * abs(k - 2)
        x0, x1 = sorted((s * 1.66, s * 1.705))
        lump((x0, JAW_Y - half, z - 0.045), (x1, JAW_Y + half, z + 0.045), FRAME)

# --- The engine behind ------------------------------------------------------------------------------
HALF = 1.44
lower = [(-6.05, 0.92), (-6.05, 2.02), (-9.2, 2.02), (-9.2, 1.62, 0.12), (-8.45, 0.86, 0.16), (-6.3, 0.86, 0.1)]
shape.prism(rounded(lower, 1), -HALF, HALF, CREAM, SIDE, 0.07)
upper = [(-6.12, 1.98), (-6.12, 3.02, 0.14), (-6.45, 3.2, 0.14), (-8.35, 3.2, 0.25), (-9.12, 2.82, 0.2), (-9.12, 1.98)]
shape.prism(rounded(upper, 2), -HALF + 0.04, HALF - 0.04, PAINT, SIDE, 0.08)
shape.box((-HALF - 0.015, -9.215, 1.96), (HALF + 0.015, -6.04, 2.05), FRAME)
for s in (-1, 1):
    x = s * (HALF - 0.04)
    shape.pane([(x, -7.55, 2.2), (x, -8.8, 2.2), (x, -8.8, 2.72), (x, -8.4, 2.95), (x, -7.55, 2.95)][::s], (s, 0, 0), PIT, 0.008)
    for k in range(5):
        z = 2.24 + k * 0.14
        end = -8.76 if k < 4 else -8.45
        x0, x1 = sorted((x - s * 0.02, x + s * 0.045))
        lump((x0, end, z), (x1, -7.59, z + 0.07), EDGE)
    # A door in the lower half, with its handle.
    x0, x1 = sorted((s * (HALF - 0.02), s * (HALF + 0.022)))
    shape.prism(rounded([(-7.2, 1.12, 0.05), (-7.2, 1.84, 0.05), (-8.25, 1.84, 0.05), (-8.25, 1.12, 0.05)], 1), x0, x1, '#d9d0b6', SIDE, 0.012)
    x0, x1 = sorted((s * (HALF + 0.015), s * (HALF + 0.05)))
    lump((x0, -7.42, 1.42), (x1, -7.34, 1.6), DARK)
shape.pane([(-1.05, -9.12, 2.14), (1.05, -9.12, 2.14), (1.05, -9.12, 2.72), (-1.05, -9.12, 2.72)], (0, -1, 0), PIT, 0.008)
for k in range(4):
    z = 2.17 + k * 0.14
    lump((-1.02, -9.165, z), (1.02, -9.1, z + 0.07), EDGE)
shape.cylinder((-0.75, -6.85, 3.12), (-0.75, -6.85, 3.34), 0.2, FRAME, 10, 0.02)
shape.pipe([(-0.75, -6.85, 3.3), (-0.75, -6.85, 3.82), (-0.75, -7.02, 3.98)], 0.075, DARK, 8)
shape.box((0.2, -8.0, 3.16), (1.0, -7.0, 3.28), EDGE, 0.03)
# Its tracks, with their frames and rollers, and the jacks it is propped on at the back.
for s in (-1, 1):
    track(shape, s * 1.25, 0.46, (-3.75, 0.415), (-6.95, 0.415), 0.38, shoes=17, thick=0.06, bar=0.035, colour=DARK, bar_colour='#565c5a')
    low, high = sorted((s * 1.06, s * 1.44))
    shape.prism(rounded([(-3.95, 0.24), (-3.8, 0.42), (-3.95, 0.6), (-6.75, 0.6), (-6.9, 0.42), (-6.75, 0.24)], 1), low, high, FRAME, SIDE, 0.02)
    for y in (-3.75, -6.95):
        pin(shape, (y, 0.415), s * 1.04, s * 1.46, 0.25, FRAME, 10, 0.02)
        pin(shape, (y, 0.415), s * 1.4, s * 1.49, 0.1, STEEL, 8, 0.012)
    shape.box((s * 0.98 - 0.13, -5.9, 0.4), (s * 0.98 + 0.13, -4.7, 0.85), FRAME)
    shape.box((s * 1.04 - 0.09, -8.72, 0.02), (s * 1.04 + 0.09, -8.54, 1.0), RAIL)
    shape.box((s * 1.04 - 0.22, -8.85, -0.1), (s * 1.04 + 0.22, -8.41, 0.05), FRAME)

# --- The platform beside the jaws, on the side away from the belt -------------------------------------
DECK = 1.62
shape.box((-2.0, -4.1, DECK - 0.07), (-1.0, -2.45, DECK), STEEL)
lump((-1.98, -4.08, DECK - 0.17), (-1.9, -2.47, DECK - 0.06), FRAME)
for y in (-3.95, -2.6):
    rod([(-1.92, y, DECK - 0.1), (-1.1, y, 0.98)], 0.045, FRAME, 4)
for y in (-4.05, -3.28, -2.5):
    rod([(-1.94, y, DECK - 0.05), (-1.94, y, DECK + 1.0)], 0.038, RAIL, 4)
for z in (0.5, 1.0):
    rod([(-1.94, -4.07, DECK + z), (-1.94, -2.5, DECK + z), (-1.0, -2.5, DECK + z)], 0.028, RAIL, 4)
for x in (-1.82, -1.38):
    rod([(x, -4.12, DECK + 0.9), (x, -4.12, DECK), (x, -4.38, -0.05)], 0.028, RAIL, 4)
for k in range(5):
    z = 0.28 + k * 0.29
    lump((-1.82, -4.12 - 0.26 * (DECK - z) / DECK - 0.03, z), (-1.38, -4.12 - 0.26 * (DECK - z) / DECK + 0.03, z + 0.035), RAIL)

# --- The belt ----------------------------------------------------------------------------------------
FOOT, RUN, RISE = Vector((2.0, -3.6, 1.6)), 11.8, 3.1
along = Vector((RUN, 0, RISE)).normalized()
tilt = Matrix.Translation(FOOT) @ Matrix((along, Vector((0, 1, 0)), along.cross(Vector((0, 1, 0))))).transposed().to_4x4()
TAIL, HEAD = -2.1, 12.2
with shape.at(tilt):
    # Pushed through along the belt, from an outline across it.
    ACROSS = (Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)))
    trough = [(-0.44, 0.13), (-0.2, 0.02), (0.2, 0.02), (0.44, 0.13), (0.44, 0.165), (0.2, 0.055), (-0.2, 0.055), (-0.44, 0.165)]
    shape.prism(trough, TAIL + 0.05, HEAD - 0.05, RUBBER, ACROSS)
    shape.box((TAIL + 0.05, -0.4, -0.2), (HEAD - 0.05, 0.4, -0.17), RUBBER)
    for s in (-1, 1):
        shape.box((TAIL, s * 0.53 - 0.035, -0.1), (HEAD, s * 0.53 + 0.035, 0.12), PAINT)
        # The lattice under it, coming to one chord along the middle.
        bays = 6
        for k in range(bays):
            a, b = 1.5 + 9.0 * k / bays, 1.5 + 9.0 * (k + 1) / bays
            top, foot = (Vector((x, s * 0.5, -0.06)) for x in (a, b)), Vector(((a + b) / 2, s * 0.02, -0.68))
            for at in top:
                rod([at, foot], 0.03, PAINT, 3)
        shape.box((TAIL + 0.1, s * 0.47 - 0.03, 0.1), (4.2, s * 0.47 + 0.03, 0.34), EDGE)
    shape.box((1.9, -0.05, -0.75), (10.1, 0.05, -0.63), PAINT)
    for x, radius in ((TAIL + 0.02, 0.19), (HEAD, 0.21)):
        shape.cylinder((x, -0.48, -0.02), (x, 0.48, -0.02), radius, STEEL, 12)
    for k in range(5):
        x = 1.6 + k * 2.2
        rod([(x, -0.5, -0.02), (x, 0.5, -0.02)], 0.05, STEEL, 6)
    # Its motor by the head, and the hood that throws the stone down.
    shape.cylinder((HEAD - 0.12, 0.56, 0.0), (HEAD - 0.12, 0.98, 0.0), 0.15, CREAM, 10, 0.02)
    shape.prism([(HEAD - 0.5, 0.1), (HEAD - 0.5, 0.42), (HEAD + 0.2, 0.42), (HEAD + 0.42, 0.1), (HEAD + 0.42, -0.35), (HEAD + 0.36, -0.35), (HEAD + 0.34, 0.08), (HEAD + 0.16, 0.36), (HEAD - 0.44, 0.36), (HEAD - 0.44, 0.1)],
                -0.52, 0.52, EDGE, (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0))))
    # The stone on its way up.
    rings = []
    for k in range(15):
        x = -1.2 + (HEAD + 0.9) * k / 14
        wide, high = 0.2 + 0.08 * mixed(k, 1.3), 0.1 + 0.09 * mixed(k, 4.7)
        rings.append([(x, -wide, 0.05), (x, -wide * 0.5, 0.055 + high * 0.8), (x, wide * 0.3, 0.055 + high), (x, wide, 0.05)])
    shape.loft(rings, GRAVEL, [True] * 4, [False] * 4, [True] * 15)
# Its legs, and the stays that hang it from the crusher.
at = tilt @ Vector((7.0, 0, -0.06))
for s in (-1, 1):
    y = FOOT.y + s * 0.52
    rod([(at.x, y, at.z), (at.x - 0.55, FOOT.y + s * 0.95, 0.0)], 0.06, FRAME, 4)
    rod([(at.x, y, at.z), (at.x + 0.55, FOOT.y + s * 0.95, 0.0)], 0.06, FRAME, 4)
    shape.box((at.x - 0.8, FOOT.y + s * 0.95 - 0.12, -0.12), (at.x + 0.8, FOOT.y + s * 0.95 + 0.12, 0.06), FRAME)
    up = tilt @ Vector((2.6, s * 0.53, 0.05))
    rod([(1.08, -3.95 if s < 0 else -3.2, 3.0 if s < 0 else 2.75), tuple(up)], 0.035, FRAME, 4)
rod([(at.x - 0.27, FOOT.y - 0.74, at.z / 2), (at.x - 0.27, FOOT.y + 0.74, at.z / 2)], 0.04, FRAME, 4)
rod([(at.x + 0.27, FOOT.y - 0.74, at.z / 2), (at.x + 0.27, FOOT.y + 0.74, at.z / 2)], 0.04, FRAME, 4)

body = add_mesh('body', shape)
bake_shade([body], reach=0.9, darkest=0.5)

# --- From far off -----------------------------------------------------------------------------------
shape = Shape()
THICK = 0.12
slab([(-INNER, 1.5, bed(1.5)), (INNER, 1.5, bed(1.5)), (OUTER, FRONT_Y, 1.7), (-OUTER, FRONT_Y, 1.7)][::-1], THICK, PAINT)
for s in (-1, 1):
    way = -1 if s > 0 else 1
    slab([(s * INNER, 1.5, bed(1.5)), (s * OUTER, FRONT_Y, 1.7), (s * OUTER, 1.2, 1.7), (s * INNER, 1.2, bed(1.2))][::-way], THICK, PAINT)
    slab([(s * INNER, 1.2, bed(1.2)), (s * OUTER, 1.2, 1.7), (s * OUTER, BACK_Y, rim(BACK_Y) + 0.08), (s * INNER, BACK_Y, bed(BACK_Y))][::-way], THICK, PAINT)
    slab([(s * INNER, BACK_Y, bed(BACK_Y)), (s * OUTER, BACK_Y, rim(BACK_Y) + 0.05), (s * INNER, BACK_Y, rim(BACK_Y)), (s * INNER, BACK_Y, bed(BACK_Y) + 0.4)][::-way], 0.08, PAINT)
    low, high = sorted((s * INNER, s * (INNER + 0.08)))
    shape.prism([(BACK_Y + 0.05, bed(BACK_Y) - 0.12), (BACK_Y + 0.05, bed(BACK_Y) + 0.95), (-4.0, bed(-4.0) + 0.85), (-4.0, bed(-4.0) - 0.12)], low, high, PAINT)
    low, high = sorted((s * 0.66, s * 0.9))
    shape.prism([(1.75, -0.12), (1.75, 0.34), (1.5, bed(1.5) - 0.02), (-3.3, bed(-3.3) - 0.03), (-3.3, 0.85), (-2.3, 0.78), (-1.0, 0.12), (-0.8, -0.12)], low, high, FRAME)
    shape.box((s * 0.78 - 0.14, -2.9, -0.1), (s * 0.78 + 0.14, -2.64, 0.95), RAIL)
shape.prism([(1.5, bed(1.5) - 0.1), (1.5, bed(1.5)), (-4.4, bed(-4.4)), (-4.4, bed(-4.4) - 0.1)], -INNER - 0.01, INNER + 0.01, STEEL)
shape.loft([[(wide * math.cos(a), 0.45 + wide * math.sin(a), bed(0.45 + wide * math.sin(a)) * 0.55 + up) for a in (math.pi * k / 3 for k in range(6))] for wide, up in ((0.8, 0.1), (1.35, 0.64), (0.95, 1.12))], '#8d8778')
# The jaws, the covers of their wheels, the engine, and the chassis on its tracks.
shape.prism([(-4.0, 1.75), (-4.0, 3.05), (-4.35, 3.4), (-5.9, 3.42), (-6.1, 2.9), (-6.1, 1.75)], -1.2, 1.2, PAINT)
shape.box((-1.16, -8.9, 0.8), (1.16, -2.6, 1.1), FRAME)
shape.box((-1.1, -6.0, 1.05), (1.1, -4.4, 1.8), FRAME)
for s in (-1, 1):
    low, high = sorted((s * 1.16, s * 1.68))
    shape.prism(capsule((JAW_Y, JAW_Z), (-6.75, 2.15), 0.8, 0.52, 8), low, high, CREAM)
    low, high = sorted((s * 1.02, s * 1.48))
    shape.prism([(-3.5, 0.0), (-3.33, 0.42), (-3.55, 0.8), (-7.15, 0.8), (-7.37, 0.42), (-7.2, 0.0)], low, high, DARK)
    shape.box((s * 1.04 - 0.14, -8.77, -0.1), (s * 1.04 + 0.14, -8.49, 1.0), RAIL)
shape.prism([(-6.05, 0.88), (-6.05, 2.0), (-9.2, 2.0), (-9.2, 1.6), (-8.45, 0.88)], -HALF, HALF, CREAM)
shape.prism([(-6.12, 2.0), (-6.12, 3.06), (-6.45, 3.2), (-8.35, 3.2), (-9.12, 2.82), (-9.12, 2.0)], -HALF + 0.04, HALF - 0.04, PAINT)
for s in (-1, 1):
    low, high = sorted((s * (HALF - 0.08), s * (HALF + 0.005)))
    shape.prism([(-7.55, 2.2), (-8.8, 2.2), (-8.8, 2.72), (-8.4, 2.95), (-7.55, 2.95)], low, high, PIT)
shape.box((-1.05, -9.16, 2.14), (1.05, -9.06, 2.72), PIT)
shape.box((-0.83, -7.0, 3.12), (-0.67, -6.8, 3.95), DARK)
# The platform and its rail.
shape.box((-2.0, -4.1, DECK - 0.14), (-1.0, -2.45, DECK), STEEL)
for z in (0.5, 1.0):
    rod([(-1.94, -4.07, DECK + z), (-1.94, -2.5, DECK + z)], 0.045, RAIL, 3)
for y in (-4.05, -2.5):
    rod([(-1.94, y, DECK - 0.05), (-1.94, y, DECK + 1.0)], 0.05, RAIL, 3)
for x in (-1.82, -1.38):
    rod([(x, -4.12, DECK + 0.9), (x, -4.38, -0.05)], 0.045, RAIL, 3)
with shape.at(tilt):
    shape.box((TAIL, -0.565, -0.2), (HEAD, 0.565, 0.1), PAINT)
    shape.prism([(-0.36, 0.05), (-0.2, 0.2), (0.2, 0.2), (0.36, 0.05)], TAIL + 0.05, HEAD - 0.4, RUBBER, ACROSS)
    for k in range(6):
        a, b = 1.5 + 1.5 * k, 3.0 + 1.5 * k
        rod([(a, 0, -0.1), ((a + b) / 2, 0, -0.68)], 0.05, PAINT, 3)
        rod([((a + b) / 2, 0, -0.68), (b, 0, -0.1)], 0.05, PAINT, 3)
    rod([(1.9, 0, -0.69), (10.1, 0, -0.69)], 0.07, PAINT, 3)
    for s in (-1, 1):
        shape.box((TAIL + 0.1, s * 0.47 - 0.05, 0.08), (4.2, s * 0.47 + 0.05, 0.34), EDGE)
    shape.prism([(HEAD - 0.5, 0.05), (HEAD - 0.5, 0.42), (HEAD + 0.2, 0.42), (HEAD + 0.42, 0.1), (HEAD + 0.42, -0.35), (HEAD, -0.2)], -0.52, 0.52, EDGE, (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0))))
    shape.box((HEAD - 0.27, 0.5, -0.15), (HEAD + 0.03, 0.98, 0.15), CREAM)
for s in (-1, 1):
    y = FOOT.y + s * 0.52
    for lean in (-0.55, 0.55):
        rod([(at.x, y, at.z), (at.x + lean, FOOT.y + s * 0.95, -0.1)], 0.075, FRAME, 3)
    shape.box((at.x - 0.8, FOOT.y + s * 0.95 - 0.12, -0.12), (at.x + 0.8, FOOT.y + s * 0.95 + 0.12, 0.06), FRAME)
    up = tilt @ Vector((2.6, s * 0.53, 0.05))
    rod([(1.08, -3.95 if s < 0 else -3.2, 3.0 if s < 0 else 2.75), tuple(up)], 0.05, FRAME, 3)
far = add_mesh('far', shape)
bake_shade([far], reach=0.9, darkest=0.5)
take_after(far, [body])
# No corner darker than the game allows.
_set_shade(far.data, [max(value, 0.302) for value in _shade_of(far.data)])
export('machine', __file__)
