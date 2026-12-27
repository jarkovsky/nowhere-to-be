# A four-furrow reversible plough on a tractor's three-point linkage: a slanting beam with four pairs of
# bodies, one set down in the soil turning it over to the right and the other up in the air, waiting for the
# beam to be swung over at the headland.
#
#   body       the headstock, the turnover shaft, the beam and the depth wheel
#   furrow.*   the bodies, which draw one shape: a leg, its mouldboard and share, and the skimmer before it
#
# It is built in the tractor's own frame: the ends of the lower links are at (0.44 either side, -2.36, 0.5).
# Blender -b --factory-startup -P models/plough.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix, Vector  # noqa: E402

from kit.vehicle.field import RUBBER, arm, sheet  # noqa: E402
from kit.works.base import add_copy, add_mesh, bake_shade, export, start  # noqa: E402
from kit.works.solids import SIDE, Shape, rounded  # noqa: E402

BLUE, DEEP = '#2f74c4', '#285f9f'
SHARE, STEEL, DARK = '#a9aca9', '#6d7274', '#2d3032'
RED, YELLOW = '#cf3a2c', '#e8c23a'

#: The height of the turnover shaft and the beam: halfway between the two sets of bodies.
BEAM = 0.84
#: Where the bodies stand, the front one furthest to the right: how far apart across is one furrow.
PLACES = [(1.11 - k * 0.74, -3.12 - k * 0.56) for k in range(4)]


def board(rows, columns, long=1.0):
    """The points of a mouldboard, its cutting edge at the bottom: it leans back in the middle of
    its height and winds over to the right as it goes back, which is what turns the slice over."""
    out = []
    for s in rows:
        row = []
        for t in columns:
            x = t * (0.37 + 0.2 * s ** 1.4)
            y = 0.3 - 0.3 * s + 0.24 * s * s - t * (0.46 + 0.26 * s) * long - 0.05 * math.sin(math.pi * t) * s
            row.append((x, y, -BEAM - 0.05 + 0.6 * s - 0.07 * s * t * t))
        out.append(row)
    return out


def furrow(shape):
    """One body under the beam, from the beam's middle down."""
    leg = [(0.09, 0.02), (-0.13, 0.02), (-0.12, -0.2), (-0.1, -0.4), (-0.06, -0.62), (0.02, -0.8), (0.14, -0.8), (0.06, -0.6), (0.03, -0.4), (0.05, -0.2)]
    if shape.simple:
        shape.prism([(0.09, 0), (-0.13, 0), (-0.06, -0.8), (0.12, -0.8)], -0.05, -0.005, BLUE, SIDE)
        sheet(shape, board((0, 1), (0, 1)), 0.03, BLUE)
        return
    # The two long edges of the leg are curves: soft from point to point.
    shape.prism([p + (i in (2, 3, 4, 7, 8, 9), i not in (0, 5)) for i, p in enumerate(leg)], -0.05, -0.005, BLUE, SIDE)
    sheet(shape, board((0.2, 0.45, 0.72, 1), (0, 0.33, 0.68, 1)), 0.022, BLUE, DEEP)
    sheet(shape, board((0, 0.22), (-0.04, 0.5, 0.96)), 0.034, SHARE)
    # The landside: the flat runner along the furrow's wall, which takes the sideways push.
    shape.box((-0.045, -0.24, -BEAM - 0.02), (-0.012, 0.08, -BEAM + 0.1), STEEL)
    # The skimmer pares off the turf ahead of it.
    small = [[(x * 0.5 + 0.02, 0.36 + y * 0.42, -0.5 + (z + BEAM) * 0.36) for x, y, z in row] for row in board((0, 1), (0, 0.5, 1))]
    sheet(shape, small, 0.018, BLUE, DEEP)
    arm(shape, [(0.0, 0.0, -0.04), (0.0, 0.3, -0.14), (0.0, 0.4, -0.38)], [(0.035, 0.07)] * 3, BLUE, soft=0)


def headstock(shape):
    y = -2.44
    # The tower between the links: two cheeks that lean together to the top link's pin.
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.06, s * 0.1))
        shape.prism(rounded([(y - 0.16, 0.44, 0.04), (y + 0.02, 0.44, 0.04), (-2.24, 0.93, 0.03), (-2.24, 1.03, 0.04), (y - 0.02, 1.16, 0.06), (y - 0.2, 0.98, 0.08)], 1), x0, x1, BLUE, SIDE)
        # The cross shaft and the cheeks that hold the lower links.
        for x in (0.37, 0.5):
            x0, x1 = sorted((s * (x - 0.018), s * (x + 0.018)))
            shape.prism([(y - 0.12, 0.4), (-2.34, 0.4), (-2.31, 0.44), (-2.31, 0.57), (y - 0.08, 0.68), (y - 0.16, 0.62)], x0, x1, BLUE, SIDE)
        shape.cylinder((s * 0.33, -2.36, 0.5), (s * 0.54, -2.36, 0.5), 0.024, STEEL, 6)
    shape.cylinder((-0.52, y - 0.08, 0.54), (0.52, y - 0.08, 0.54), 0.065, BLUE, 8)
    shape.cylinder((-0.12, -2.26, 0.98), (0.12, -2.26, 0.98), 0.022, STEEL, 6)
    # The turnover shaft in its housing, and the ram that swings the beam over.
    shape.lathe([(0.1, 0), (0.13, 0.03), (0.13, 0.3), (0.17, 0.33), (0.17, 0.42), (0.13, 0.45)], BLUE, 10, (0, -2.4, BEAM), (0, -1, 0))
    shape.cylinder((0.0, -2.62, 1.13), (0.26, -2.66, 0.94), 0.045, DARK, 8)
    shape.cylinder((0.26, -2.66, 0.94), (0.36, -2.68, 0.87), 0.022, SHARE, 6)
    # Hoses up to the tractor.
    for x in (-0.05, 0.05):
        shape.pipe([(x, -2.58, 1.1), (x * 1.3, -2.46, 1.34), (x * 1.7, -2.24, 1.34), (x * 2, -2.08, 1.2)], 0.014, DARK, 4)


def beam(shape):
    (x0, y0), (x1, y1) = PLACES[0], PLACES[3]
    way = Vector((x1 - x0, y1 - y0, 0)).normalized()
    a, b = Vector((x0, y0, BEAM)) - way * 0.24, Vector((x1, y1, BEAM)) + way * 0.26
    side = way.cross(Vector((0, 0, 1)))
    arm(shape, [a, b], [(0.13, 0.13)] * 2, BLUE, side=side, soft=0.12)
    if shape.simple:
        arm(shape, [(0, -2.5, BEAM), (0.02, -3.0, BEAM), Vector(PLACES[1] + (BEAM,)) + way * 0.2], [(0.14, 0.12)] * 3, BLUE)
        return
    # A yellow and red end to it, for whoever drives behind.
    arm(shape, [b - way * 0.002, b + way * 0.05], [(0.136, 0.136)] * 2, YELLOW, side=side)
    # The frame that carries the beam from the turnover shaft: a stout arm back, and a slewing arm and its
    # ram out to the front end, which set how wide it ploughs.
    arm(shape, [(0, -2.78, BEAM), (0.02, -3.02, BEAM), Vector(PLACES[1] + (BEAM,)) + way * 0.16], [(0.24, 0.16), (0.2, 0.15), (0.14, 0.12)], BLUE)
    arm(shape, [(0.02, -2.86, BEAM + 0.02), Vector((x0, y0, BEAM + 0.02)) - way * 0.12], [(0.12, 0.1)] * 2, BLUE, side=(0, 1, 0))
    for x, y in ((0.0, -2.9), tuple((Vector(PLACES[1]) + way.to_2d() * 0.16)), (x0 - way.x * 0.13, y0 - way.y * 0.13)):
        shape.cylinder((x, y, BEAM - 0.12), (x, y, BEAM + 0.12), 0.055, STEEL, 7)
    # The clamps that hold each pair of legs, with their bolts.
    for x, y in PLACES:
        with shape.at(Matrix.Translation((x, y, BEAM)) @ Matrix.Rotation(math.atan2(way.y, way.x), 4, 'Z')):
            shape.box((-0.15, -0.085, -0.085), (0.15, 0.085, 0.085), DEEP)


def depth_wheel(shape):
    at, radius = Vector((-1.0, -3.86, 0.33)), 0.34
    if shape.simple:
        shape.lathe([(radius, -0.11), (radius, 0.11)], RUBBER, 12, at)
        return
    shape.lathe([(0.2, -0.09), (0.28, -0.12, True), (0.335, -0.095, True), (0.335, 0.095, True), (0.28, 0.12, True), (0.2, 0.09)], RUBBER, 14, at, ring=True)
    shape.lathe([(0, -0.1), (0.06, -0.1), (0.07, -0.03), (0.16, -0.03), (0.205, -0.095), (0.205, 0.095), (0.16, 0.03), (0.07, 0.03), (0.06, 0.1), (0, 0.1)], RED, 10, at)
    # Its arm hangs from the beam and turns over with it.
    hang = Vector(PLACES[2]) - (Vector(PLACES[3]) - Vector(PLACES[2])) * 0.42
    arm(shape, [(hang.x - 0.02, hang.y, BEAM), (-0.5, -3.7, BEAM - 0.02), (-0.82, -3.76, 0.62), (-0.84, -3.86, 0.33)], [(0.09, 0.09), (0.08, 0.09), (0.07, 0.08), (0.06, 0.07)], BLUE, side=(0, 1, 0))
    shape.cylinder((-0.8, at.y, at.z), (-0.98, at.y, at.z), 0.03, STEEL, 6)


start()
shape = Shape()
headstock(shape)
beam(shape)
depth_wheel(shape)
body = add_mesh('body', shape)
shape = Shape()
furrow(shape)
furrows, places = [], []
for k, (x, y) in enumerate(PLACES):
    for name, turn in (('low', 0), ('high', math.pi)):
        # Swung half round the beam, the other set throws to the left.
        places.append(Matrix.Translation((x, y, BEAM)) @ Matrix.Rotation(turn, 4, 'Y'))
        name = 'furrow.%s.%d' % (name, k + 1)
        node = add_copy(name, furrows[0], (0, 0, 0)) if furrows else add_mesh(name, shape, frame=places[0])
        node.matrix_basis = places[-1]
        furrows.append(node)
bake_shade([body, furrows[0]], [body] + furrows)

shape = Shape(simple=True)
beam(shape)
depth_wheel(shape)
shape.box((-0.1, -2.6, 0.45), (0.1, -2.26, 1.12), BLUE)
shape.box((-0.5, -2.58, 0.48), (0.5, -2.44, 0.6), BLUE)
for at in places:
    with shape.at(at):
        furrow(shape)
bake_shade([add_mesh('far', shape)])
export('prop', __file__)
