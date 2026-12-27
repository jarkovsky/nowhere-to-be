# A mine's ore cart: a riveted steel tub with a round belly on a low iron frame, with four small flanged
# wheels close together under it, for rails 62 cm apart.
#
#   painted, painted.strap.*   the tub and its riveted straps, which take whatever colour they are given: rust, or old grey paint
#   trim, trim.*   the frame, and the handles and the hooks at its two ends, bare iron
#   wheel.fl ... wheel.rr   the wheels, which draw one shape
#   load      the ore heaped in it, for a cart that is loaded
#
# It stands with its wheels' treads at height 0, where the top of the rails is.
# Blender -b --factory-startup -P models/orecart.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix, Vector  # noqa: E402

from kit.vehicle.field import rivet, sheet  # noqa: E402
from kit.works.base import add_copy, add_mesh, bake_shade, darken_low, export, start  # noqa: E402
from kit.works.solids import ABOVE, FRONT, ROUND, SIDE, Shape, ink, rounded  # noqa: E402

TUB, STRAP, INSIDE = '#ffffff', '#d6d6d6', '#8d8d8d'
IRON, WORN, DARK = '#403d3a', '#77736c', '#2b2927'
EARTH = '#6b655b'
STONES = ['#8a867c', '#6c6a63', '#9c9684', '#b09a62', '#7a766d', '#a4a094']

GAUGE = 0.62
WHEEL_Y, TREAD, FLANGE = 0.31, 0.165, 0.198
LONG, WIDE, RIM = 0.79, 0.435, 1.2
#: The tub from its belly up: how high, half its width there and half its length.
BELLY = [(0.335, 0.15, 0.755), (0.365, 0.235, 0.762), (0.42, 0.312, 0.774), (0.5, 0.376, 0.782), (0.6, 0.418, 0.788), (0.72, WIDE, LONG), (RIM - 0.03, WIDE + 0.004, LONG)]


def round_plan(wide, long, corner, steps):
    return [(p[0], p[1]) for p in rounded([(wide, -long, corner), (wide, long, corner), (-wide, long, corner), (-wide, -long, corner)], steps)]


def tub(shape):
    """The tub, open at the top: up its outside, over the rim and down inside."""
    steps = 1 if shape.simple else 2
    levels = [BELLY[0], BELLY[3], BELLY[5], BELLY[6]] if shape.simple else BELLY
    rings = [[(x, y, z) for x, y in round_plan(w, l, min(0.1, w * 0.6), steps)] for z, w, l in levels]
    outside = len(rings)
    if not shape.simple:
        # The lip rolled round the rim.
        for z, out in ((RIM - 0.03, 0.022), (RIM, 0.022)):
            rings.append([(x, y, z) for x, y in round_plan(WIDE + out, LONG + out, 0.115, steps)])
    lip = len(rings)
    for z, w, l in [(RIM, WIDE - 0.022, LONG - 0.022)] + [(z, w - 0.03, l - 0.03) for z, w, l in ((BELLY[5],) if shape.simple else (BELLY[5], BELLY[3]))]:
        rings.append([(x, y, z + (0.02 if z < 0.6 else 0)) for x, y in round_plan(w, l, 0.08, steps)])
    count = len(rings[0])
    across = [0 < j < outside - 1 or j == len(rings) - 2 for j in range(len(rings))]
    curved = [True] * count
    bands = shape.loft(rings, TUB, [True] * count, curved, across)
    for band in bands[lip:-1] + [bands[-1][1:]]:
        for face in band:
            face.material_index = ink(INSIDE)


def strap(shape, y):
    """A strap riveted round the belly from rim to rim, at `y` along the tub, and its rivets."""
    half = [(w, z) for z, w, _ in BELLY]
    half[-1] = (WIDE + 0.004, RIM - 0.035)
    path = [(-x, z) for x, z in reversed(half)] + half
    out = 0.013
    outer, inner = [], []
    for i, (x, z) in enumerate(path):
        a, b = Vector(path[max(i - 1, 0)]), Vector(path[min(i + 1, len(path) - 1)])
        way = (b - a).normalized()
        off = Vector((way.y, -way.x))
        outer.append((x + off.x * out, z + off.y * out))
        inner.append((x - off.x * out, z - off.y * out))
    ends = len(path)
    outline = [p + (0 < i < ends - 1, i < ends - 1) for i, p in enumerate(outer)] + [p + (0 < i < ends - 1, i < ends - 1) for i, p in enumerate(reversed(inner))]
    shape.prism(outline, y - 0.045, y + 0.045, STRAP, FRONT)
    for s in (-1, 1):
        for z in (0.7, 0.85, 1.0, 1.13):
            rivet(shape, (s * (WIDE + 0.014), y, z), (s, 0, 0), 0.02, 0.016, STRAP)
        # Two more where it goes round under the belly.
        for (z0, w0, _), (z1, w1, _) in ((BELLY[3], BELLY[4]), (BELLY[2], BELLY[3])):
            facing = Vector((z1 - z0, 0, -(w1 - w0))).normalized()
            rivet(shape, (s * ((w0 + w1) / 2 + facing.x * 0.012), y, (z0 + z1) / 2 + facing.z * 0.012), (s * facing.x, 0, facing.z), 0.02, 0.016, STRAP)


def wheel(shape):
    """A cast wheel round the origin, its outer side to +X: the tread, the flange inside the rail, a
    web with ribs, and a round cap."""
    out = (1, 0, 0)
    if shape.simple:
        shape.lathe([(TREAD, -0.03), (TREAD, 0.05)], IRON, 14, (0, 0, 0), out)
        return
    bands = shape.lathe([
        (FLANGE, -0.05), (FLANGE - 0.012, -0.026, True), (TREAD, -0.02), (TREAD, 0.05), (TREAD - 0.024, 0.05), (TREAD - 0.034, 0.012), (0.062, 0.012),
        (0.052, 0.066, True), (0, 0.08, True)], IRON, 12, (0, 0, 0), out)
    for face in bands[2] + bands[3]:
        face.material_index = ink(WORN)
    for k in range(3):
        a = math.pi * k / 1.5 + 0.3
        way, side = Vector((0, math.cos(a), math.sin(a))), Vector((0, -math.sin(a), math.cos(a)))
        shape.loft([[way * r + side * w + Vector((h, 0, 0)) for w, h in ((-0.017, 0.005), (0.017, 0.005), (0.011, 0.04), (-0.011, 0.04))] for r in (0.045, TREAD - 0.026)], IRON)


def frame(shape):
    """The two sills, deepest between the wheels, the axles, and at each end a cast horn and a hook."""
    sill = [(-0.8, 0.2, 0.03), (-0.62, 0.12, 0.05), (0.62, 0.12, 0.05), (0.8, 0.2, 0.03), (0.8, 0.335), (-0.8, 0.335)]
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.195, s * 0.235))
        shape.prism([p[:2] for p in sill] if shape.simple else rounded(sill, 1), x0, x1, IRON, SIDE)
        # The angle iron the belly rests on.
        if not shape.simple:
            x0, x1 = sorted((s * 0.18, s * 0.275))
            shape.box((x0, -0.8, 0.33), (x1, 0.8, 0.352), IRON)
        if shape.simple:
            for y in (-WHEEL_Y, WHEEL_Y):
                with shape.at(Matrix.Translation((s * GAUGE / 2, y, TREAD))):
                    wheel(shape)
            continue
        for y in (-0.71, 0.71):
            rivet(shape, (s * 0.235, y, 0.27), (s, 0, 0), 0.02, 0.016, IRON)
    if shape.simple:
        return
    for y in (-WHEEL_Y, WHEEL_Y):
        shape.cylinder((-0.29, y, TREAD), (0.29, y, TREAD), 0.032, IRON, 6)


def fittings(shape):
    """What is on the front end, and on the back one turned about: a cast horn before the belly, the
    coupling, and two slanting handles to push it by."""
    horn = [(-0.24, 0.2, 0.02), (0.24, 0.2, 0.02), (0.22, 0.34, 0.05), (0.1, 0.43, 0.05), (-0.1, 0.43, 0.05), (-0.22, 0.34, 0.05)]
    shape.prism(rounded(horn, 1), 0.79, 0.835, IRON, FRONT)
    shape.box((-0.03, 0.83, 0.255), (0.03, 0.9, 0.3), WORN)
    shape.pipe([(0, 0.885, 0.3), (0.035, 0.905, 0.265), (0.03, 0.915, 0.17), (-0.03, 0.915, 0.17), (-0.035, 0.905, 0.265), (0, 0.885, 0.3)], 0.012, WORN, 4)
    out = Vector((0, 0.055, 0))
    for s in (-1, 1):
        a, b = Vector((s * 0.12, 0.79, 0.93)), Vector((s * 0.24, 0.79, 1.06))
        shape.pipe([a - out * 0.3, a + out, b + out, b - out * 0.3], 0.013, IRON, 5)


def stone(shape, at, size, turn, colour):
    """A lump of ore: a block with every corner knocked off, no two alike."""
    a, b = turn, turn * 1.7 + 0.6
    corners = [(1, 0.1), (0.45, 0.85), (-0.5, 0.8), (-1, -0.1), (-0.4, -0.9), (0.6, -0.75)]

    def ring(scale, height, shift):
        out = []
        for i, (p, q) in enumerate(corners):
            uneven = scale * (1 + 0.22 * math.sin(i * 2.3 + b))
            x, y = p * uneven, q * uneven * 0.85
            out.append(Vector(at) + Vector((
                (x * math.cos(a) - y * math.sin(a)) * size, (x * math.sin(a) + y * math.cos(a)) * size,
                (height + 0.18 * math.sin(i * 1.9 + a) + shift * x) * size)))
        return out

    shape.loft([ring(0.72, -0.62, 0.1), ring(1.0, 0.0, -0.1), ring(0.6, 0.6, 0.2)], colour)


def load(shape):
    """The heap: earth and small stuff rounded up over the rim, and lumps of ore lying on it."""
    rings = []
    for scale, z in ((0.99, RIM - 0.2), (0.985, RIM - 0.05), (0.8, RIM + 0.07), (0.42, RIM + 0.15)):
        plan = round_plan((WIDE - 0.022) * scale, (LONG - 0.022) * scale, 0.14 * scale, 1 if shape.simple else 2)
        rings.append([(x, y, z + (0.03 * math.sin(i * 2.7 + z * 40) if RIM < z else 0)) for i, (x, y) in enumerate(plan)])
    count = len(rings[0])
    for face in shape.loft(rings, EARTH, [True] * count, [True] * count, [False, True, True, True])[-1][1:]:
        face[shape.weight] = ROUND
    lumps = [
        (0.02, 0.05, 0.2, 0.17), (-0.18, -0.3, 0.12, 0.15), (0.2, -0.24, 0.1, 0.13), (-0.17, 0.33, 0.12, 0.16), (0.2, 0.36, 0.09, 0.13),
        (-0.02, 0.55, 0.06, 0.12), (0.05, -0.52, 0.08, 0.13), (-0.27, 0.03, 0.06, 0.11)]
    for k, (x, y, z, size) in enumerate(() if shape.simple else lumps[:5]):
        stone(shape, (x, y, RIM + z), size, k * 1.3, STONES[k % len(STONES)])


start()
shape = Shape()
tub(shape)
# A row of rivets under the rim all the way round.
for s in (-1, 1):
    for k in range(4):
        rivet(shape, (s * (WIDE + 0.003), -0.36 + k * 0.24, RIM - 0.075), (s, 0, 0), 0.019, 0.015, STRAP)
    for x in (-0.24, 0.0, 0.24):
        rivet(shape, (x, s * LONG, RIM - 0.075), (0, s, 0), 0.019, 0.015, STRAP)
painted = add_mesh('painted', shape)
shape = Shape()
strap(shape, 0.6)
straps = [add_mesh('painted.strap.front', shape)]
straps.append(add_copy('painted.strap.back', straps[0], (0, -1.2, 0)))
shape = Shape()
fittings(shape)
ends = [add_mesh('trim.front', shape)]
ends.append(add_copy('trim.back', ends[0], (0, 0, 0)))
ends[1].matrix_basis = Matrix.Rotation(math.pi, 4, 'Z')
shape = Shape()
frame(shape)
trim = add_mesh('trim', shape)
# One wheel drawn four times, turned about for the left side.
shape = Shape()
wheel(shape)
wheels = []
for name, x, y in (('wheel.fr', 1, 1), ('wheel.rr', 1, -1), ('wheel.fl', -1, 1), ('wheel.rl', -1, -1)):
    at = (x * GAUGE / 2, y * WHEEL_Y, TREAD)
    wheels.append(add_copy(name, wheels[0], at) if wheels else add_mesh(name, shape, frame=Matrix.Translation(at)))
    if x < 0:
        wheels[-1].matrix_basis = Matrix.Translation(at) @ Matrix.Rotation(math.pi, 4, 'Z')
shape = Shape()
load(shape)
ore = add_mesh('load', shape)
bake_shade([painted, trim, straps[0], ends[0], wheels[0]], [painted, trim] + straps + ends + wheels, reach=0.6)
bake_shade([ore], [ore, painted], reach=0.4)
darken_low(painted, 0.33, 0.8, 0.12)

shape = Shape(simple=True)
tub(shape)
tubs = add_mesh('far.painted', shape)
shape = Shape(simple=True)
frame(shape)
irons = add_mesh('far', shape)
shape = Shape(simple=True)
load(shape)
ores = add_mesh('far.load', shape)
bake_shade([tubs, irons], reach=0.6)
bake_shade([ores], [ores, tubs], reach=0.4)
export('prop', __file__)
