# A modern combine harvester at work: a six-metre cutting table with its reel out in front, a glass cab over
# it, a white and green body on big front tyres with small steered ones behind, the lids of the grain tank
# standing open over a heap of wheat, and the unloading pipe folded back along the left side.
#
#   body, rear, header    all that stands still, in lengths that keep the points of each precise
#   glass                 the cab's panes
#   reel, reel.*          the reel: `reel` is its shaft and turns about its own X, the rest rides on it
#   wheel.fl ... wheel.rr the wheels: the front pair drives, the back pair steers
#
# The origin is on the ground, 0.9 m behind the front axle.
# Blender -b --factory-startup -P models/combine.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix, Vector  # noqa: E402

from kit.vehicle.field import arm, chevron_wheel, ladder  # noqa: E402
from kit.works.base import add_copy, add_mesh, bake_shade, darken_low, export, start  # noqa: E402
from kit.works.plant import AMBER, LENS  # noqa: E402
from kit.works.solids import ABOVE, SIDE, Shape, ink, rounded  # noqa: E402

GREEN, LEAF, WHITE = '#8fbf2f', '#7dab28', '#f1f0e8'
GREY, SILVER = '#a9aca8', '#c6c9c4'
DARK, BLACK, STEEL, WORN = '#3b4041', '#292c2d', '#5a6061', '#90938e'
RED, HUB, TAIL = '#dd4630', '#3a3d3e', '#c8382c'
GRAIN, PANE = '#e0b24c', '#34464f'

#: The wheels: how far out, where along, radius, width and rim of each pair.
DRIVE, STEER = (1.42, 0.9, 0.9, 0.62, 0.46), (1.3, -3.0, 0.67, 0.44, 0.34)
#: The middle of the reel, its radius to the bats, and half its length.
REEL, ROUND, REACH = Vector((0, 4.0, 1.5)), 0.6, 2.82
WIDE = 1.5


def plate(shape, points, low, high, colour, steps=2, bevel=0.0):
    """A plate seen from the side, its corners rounded unless it is for the far shape."""
    simple = shape.simple
    shape.prism([p[:2] for p in points] if simple else rounded(points, steps), low, high, colour, SIDE, 0 if simple else bevel)


def sides():
    yield 1
    yield -1


def flank(shape):
    """The two sides, right through the machine: white over green, where the green sweeps up to the back."""
    sweep = [(0.35, 2.0), (-0.45, 2.24), (-1.3, 2.46), (-2.1, 2.62), (-2.55, 2.78), (-2.8, 3.0), (-2.86, 3.28)]
    if shape.simple:
        sweep = sweep[::3]
    count = len(sweep)
    line = [(y, z, 0 < i < count - 1, i < count - 1) for i, (y, z) in enumerate(sweep)]
    shape.prism([(1.1, 2.04)] + line + [(1.1, 3.28)], -WIDE, WIDE, WHITE, SIDE, 0 if shape.simple else 0.03)
    back = [(p[0], p[1], p[2], 0 < count - 1 - i < count) for i, p in enumerate(reversed(line))]
    back = [(y, z, soft, i < count - 1) for i, (y, z, soft, _) in enumerate(back)]
    shape.prism([(-3.02, 3.28)] + back + [(0.02, 1.8), (-0.7, 1.27), (-3.02, 1.86)], -WIDE, WIDE, GREEN, SIDE, 0 if shape.simple else 0.03)
    # The dark chassis below, between the wheels.
    plate(shape, [(1.05, 0.75), (1.2, 1.5), (0.9, 2.1), (-3.4, 2.1), (-3.4, 0.95), (-1.6, 0.78)], -0.98, 0.98, DARK)
    if shape.simple:
        return
    for s in sides():
        guard = [(1.14, 1.93), (0.55, 1.97), (0.12, 1.84), (-0.3, 1.5), (-0.76, 1.16)]
        arm(shape, [(s * 1.4, y, z) for y, z in guard], [(0.36, 0.13)] * len(guard), BLACK, soft=0.3)
        # The drives that show between the wheels: a slanting guard, its two pulleys, a tank and a toolbox.
        x0, x1 = sorted((s * 0.97, s * 1.16))
        plate(shape, [(0.1, 0.95, 0.1), (0.1, 1.15, 0.1), (-1.5, 0.98, 0.14), (-1.5, 0.68, 0.14)], x0, x1, BLACK)
        for y, r in ((-1.36, 0.2), (-0.1, 0.13)):
            shape.cylinder((s * 1.15, y, 0.83 if r > 0.15 else 1.04), (s * 1.2, y, 0.83 if r > 0.15 else 1.04), r, WORN, 12, 0.01)
        x0, x1 = sorted((s * 0.97, s * 1.3))
        shape.box((x0, -2.25, 1.05), (x1, -1.65, 1.5), STEEL)
        # The seams of the panels, and a slim red line in the white.
        x0, x1 = sorted((s * (WIDE - 0.02), s * (WIDE + 0.004)))
        shape.box((x0, -0.36, 2.26), (x1, -0.345, 3.24), GREY)
        plate(shape, [(0.95, 2.62), (0.95, 2.7), (-1.2, 2.94), (-1.3, 2.94), (-1.16, 2.86)], *sorted((s * (WIDE - 0.02), s * (WIDE + 0.009))), RED, 0)
        # A step and a white rail beside the cab.
        shape.pipe([(s * 1.42, 1.18, 2.1), (s * 1.42, 1.18, 2.86), (s * 1.42, 1.26, 2.95), (s * 1.42, 1.4, 2.95), (s * 1.42, 1.48, 2.86), (s * 1.42, 1.48, 2.1)], 0.022, WHITE, 4)
        shape.pipe([(s * 1.42, 1.18, 2.52), (s * 1.42, 1.48, 2.52)], 0.018, WHITE, 4)


def tank(shape):
    """The grain tank: its casing over the body, the lids standing open round it, and the wheat."""
    casing = [(1.1, 3.27), (1.1, 3.9, 0.12), (-1.6, 3.95, 0.14), (-1.75, 3.27)]
    plate(shape, casing, -1.36, 1.36, WHITE, 2, 0.07)
    low, high, thick = (-1.35, 0.85, 1.0), (-1.55, 1.0, 1.42), 0.035
    base, brim, level = 3.92, 4.82, 4.45

    def around(share, inside):
        y0, y1, x = (a + (b - a) * share for a, b in zip(low, high))
        y0, y1, x = y0 + inside, y1 - inside, x - inside
        z = base + (brim - base) * share
        # Creased in at the corners, where a canvas joins the lids.
        c = 0.12 + 0.1 * share
        plan = [(x, y0 + c), (x, y1 - c), (x - c, y1), (-x + c, y1), (-x, y1 - c), (-x, y0 + c), (-x + c, y0), (x - c, y0)]
        return [(a, b, z) for a, b in plan]

    share = (level - base) / (brim - base)
    bands = shape.loft([around(0, 0), around(1, 0), around(1, thick), around(share, thick)], WHITE)
    for face in bands[2]:
        face.material_index = ink(SILVER)
    for face in bands[-1][1:]:
        face.material_index = ink(GRAIN)
    if shape.simple:
        return
    # The wheat heaped where the filling auger drops it.
    shape.lathe([(1.12, 0), (0.5, 0.26, True), (0, 0.36, True)], GRAIN, 14, (0, -0.28, level - 0.03), (0, 0, 1))
    for x in (-0.7, 0.7):
        # Ribs pressed into the front and back lids.
        shape.loft([[(x - 0.03, y, z), (x + 0.03, y, z), (x + 0.03, y + 0.03, z), (x - 0.03, y + 0.03, z)] for y, z in ((0.845, base + 0.02), (0.985, brim - 0.03))], SILVER)
    # A round screen on the right keeps the chaff out of the radiator behind it.
    shape.lathe([(0.5, 1.2), (0.5, 1.45), (0.46, 1.48), (0.07, 1.495), (0.05, 1.53), (0, 1.53)], WHITE, 20, (0, -2.24, 3.68))
    shape.box((0.2, -2.8, 3.26), (1.3, -1.7, 3.86), SILVER)


def pipe(shape):
    """The unloading pipe, folded back over the left side, with a dark spout past the tail."""
    x, z = -1.16, 3.86
    path = [(x + 0.3, -1.6, 3.4), (x + 0.02, -1.72, z - 0.16), (x, -1.95, z)]
    if shape.simple:
        shape.lathe([(0.17, 0), (0.17, 3.6)], GREY, 6, (x, -1.8, z), (0, -1, 0))
        return
    shape.pipe(path + [(x, -5.1, z)], 0.17, GREY, 10)
    shape.lathe([(0.2, 0), (0.2, 0.08)], STEEL, 10, (x, -2.06, z), (0, -1, 0))
    shape.pipe([(x, -5.02, z), (x, -5.42, z), (x, -5.68, z - 0.13), (x, -5.8, z - 0.42)], 0.21, BLACK, 9)
    # It rests in a cradle on the hood.
    shape.box((x - 0.24, -4.5, 3.44), (x + 0.24, -4.42, 3.74), DARK)


def rear(shape):
    """The hood over the straw, the rounded silver tail, and the chopper with its two spreaders below."""
    hood = [(-3.0, 1.87), (-3.0, 3.42, 0.03), (-5.3, 3.46), (-5.3, 2.42)]
    plate(shape, hood, -1.44, 1.44, GREEN, 1, 0.05)
    plate(shape, [(-3.39, 0.97), (-3.39, 2.2), (-4.6, 2.3), (-4.2, 1.5), (-3.7, 1.0)], -0.97, 0.97, DARK)
    # The tail, round at its corners, is drawn from above, one ring for each height.
    rings = []
    for z, back, half in ((2.42, -5.62, 1.38), (2.6, -5.72, 1.44), (3.2, -5.76, 1.44), (3.44, -5.6, 1.38)):
        plan = [(half, -5.29), (-half, -5.29), (-half, back, 0.34), (half, back, 0.34)]
        plan = plan if shape.simple else rounded(plan, 3)
        rings.append([(p[0], p[1], z) for p in plan])
    count = len(rings[0])
    curved = [0 < i for i in range(count)]
    shape.loft(rings[::3] if shape.simple else rings, SILVER, None if shape.simple else [i > 2 for i in range(count)], None if shape.simple else [False] * 2 + [True] * (count - 2), [False, True, True, False][: 2 if shape.simple else 4])
    plate(shape, [(-4.35, 2.3), (-4.35, 1.5, 0.06), (-4.75, 1.18, 0.06), (-5.5, 1.32, 0.05), (-5.62, 2.45)], -1.02, 1.02, DARK, 1)
    if shape.simple:
        shape.box((-0.9, -6.05, 1.22), (0.9, -5.45, 1.3), GREEN)
        return
    for s in sides():
        x0, x1 = sorted((s * 1.42, s * 1.446))
        plate(shape, [(-3.05, 2.5), (-3.05, 2.56), (-5.28, 2.86), (-5.28, 2.8)], x0, x1, LEAF, 0)
        # The spreaders: a disc under a green hood each side, which fling the chopped straw wide.
        shape.lathe([(0.42, 0), (0.42, 0.05), (0.3, 0.1, True), (0, 0.13, True)], GREEN, 12, (s * 0.5, -5.62, 1.24), (0, -0.22, 1))
        x0, x1 = sorted((s * 1.02, s * 1.06))
        plate(shape, [(-4.5, 1.6), (-4.5, 2.2), (-5.3, 2.2), (-5.45, 1.5), (-4.8, 1.36)], x0, x1, STEEL, 1)
        # The lamps, a red and an amber, and a reflector on an arm.
        for z, colour in ((3.02, TAIL), (2.86, AMBER)):
            shape.cylinder((s * 1.12, -5.7, z), (s * 1.12, -5.775, z), 0.065, colour, 7)
        shape.pipe([(s * 0.95, -5.5, 2.1), (s * 1.3, -5.75, 2.1)], 0.02, BLACK, 4)
        shape.box((s * 1.36 - 0.11, -5.78, 1.99), (s * 1.36 + 0.11, -5.74, 2.21), TAIL)
    # A white door in the middle of the tail, with the red triangle of slow traffic.
    shape.box((-0.72, -5.785, 2.66), (0.72, -5.7, 3.14), WHITE)
    with shape.at(Matrix.Translation((0, -5.8, 2.9))):
        shape.prism([(-0.17, -0.13), (0.17, -0.13), (0.0, 0.16)], -0.006, 0.03, TAIL, (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0))))
    # The engine under its cover, its exhaust, and the deck with a rail round it.
    shape.box((-0.85, -3.95, 3.4), (0.75, -3.05, 3.72), DARK, 0.05)
    for k in range(4):
        shape.box((-0.7, -3.85 + k * 0.2, 3.7), (0.6, -3.75 + k * 0.2, 3.735), BLACK)
    shape.cylinder((0.45, -4.2, 3.42), (0.45, -4.2, 3.98), 0.06, STEEL, 6)
    ladder(shape, (1.64, -3.42, 1.05), (1.52, -3.14, 3.46), (0, 0.4, 0), 6, WHITE, 0.024)
    for y in (-3.5, -2.86):
        shape.pipe([(1.4, y, 3.4), (1.4, y, 4.0), (1.36, y + (0.12 if y < -3 else -0.12), 4.1)] + ([(0.9, y + 0.12, 4.1), (0.84, y + 0.12, 3.44)] if y < -3 else [(1.36, y - 0.22, 4.0), (1.36, y - 0.22, 3.4)]), 0.02, WHITE, 4)
    # A beacon on its own short post.
    shape.cylinder((1.2, -4.25, 3.44), (1.2, -4.25, 3.98), 0.02, BLACK, 5)
    shape.lathe([(0.055, 0), (0.055, 0.1), (0, 0.13, True)], AMBER, 8, (1.2, -4.25, 3.96), (0, 0, 1))


def cab_plan(front, half, z, corner=0.3):
    """The cab from above at height z: square behind, bowed in front."""
    return [(half, 1.12, z), (half, front - 0.42, z), (half - corner, front - 0.06, z), (0, front, z), (-half + corner, front - 0.06, z), (-half, front - 0.42, z), (-half, 1.12, z)]


def cab(shape, glass):
    simple = shape.simple
    foot, head = cab_plan(2.0, 0.98, 2.2), cab_plan(2.34, 1.02, 3.7)
    (shape if simple else glass).loft([foot, head] if simple else [[(x * 0.985, y - 0.01, z) for x, y, z in ring] for ring in (foot, head)], PANE, [False, False, True, True, True, False, False], [False, False, True, True, False, False, False])
    # The floor, and the nose under the windscreen: white, with green corners that carry the headlamps.
    base = [(x * 1.03, y + (0.05 if y > 1.2 else 0), 2.21) for x, y, _ in foot]
    sill = [(x * 1.0, y - (0.1 if y > 1.2 else 0), 1.95) for x, y, _ in base]
    shape.loft([sill, base], WHITE, [False, False, True, True, True, False, False], [False, False, True, True, False, False, False])
    shape.box((-WIDE, 1.05, 1.96), (WIDE, 1.62, 2.09), GREEN, 0 if simple else 0.02)
    # The roof, its brim out over the windscreen.
    rings = []
    for z, grow, front in ((3.7, 0.02, 2.62), (3.8, 0.07, 2.68), (3.89, 0.03, 2.56), (3.96, -0.16, 2.3)):
        plan = cab_plan(front, 1.03 + grow, z, 0.34)
        rings.append([(x, y - (0.02 if y < 1.2 else 0), z + (0.02 * (y < 2.0) if z > 3.75 else 0)) for x, y, z in plan])
    shape.loft(rings[1::2] if simple else rings, WHITE, [False, False, True, True, True, False, False], [False, True, True, True, True, False, False], [False, True, True, False][: 2 if simple else 4])
    if simple:
        return
    # A dark strip of working lamps under the brim.
    lamps = [(x * 0.97, y - 0.05, 0) for x, y, _ in cab_plan(2.6, 1.0, 0, 0.34)][1:6]
    shape.loft([[(x, y, z) for x, y, _ in lamps] + [(-0.9, 2.05, z), (0.9, 2.05, z)] for z in (3.61, 3.71)], BLACK, None, [False, True, True, False, False, False, False])
    for x in (-0.6, -0.36, 0.36, 0.6):
        y = 2.55 - (abs(x) / 0.66) * 0.055
        shape.cylinder((x, y - 0.03, 3.66), (x, y + 0.012, 3.655), 0.045, LENS, 6)
    # The posts: slim and dark, two at the back, one behind each door and one each side of the windscreen.
    for s in sides():
        for (a, b, size) in ((0, 0, 0.09), (1, 1, 0.055), (2, 2, 0.05)):
            p, q = Vector(foot[a]), Vector(head[b])
            p.x, q.x = s * p.x, s * q.x
            if a == 0:
                p.y, q.y = p.y + 0.03, q.y + 0.03
            arm(shape, [p, q], [(size, size)] * 2, BLACK, soft=0)
        # Green corners, with the headlamps in them.
        shape.box((min(s * 0.8, s * 1.32), 1.5, 1.99), (max(s * 0.8, s * 1.32), 1.86, 2.2), GREEN)
        for x in (0.96, 1.16):
            shape.cylinder((s * x, 1.84, 2.095), (s * x, 1.875, 2.095), 0.062, LENS, 8)
        # A mirror hangs forward of each side on its arm.
        shape.pipe([(s * 0.95, 2.3, 3.74), (s * 1.3, 2.62, 3.72), (s * 1.34, 2.66, 3.6)], 0.018, BLACK, 4)
        shape.box((s * 1.34 - 0.1, 2.64, 3.2), (s * 1.34 + 0.1, 2.7, 3.62), BLACK)
    # The wiper.
    shape.pipe([(0.0, 2.02, 2.24), (-0.1, 2.21, 3.1)], 0.012, BLACK, 4)
    # The steps up to the door on the left, with their rails.
    ladder(shape, (-1.62, 1.28, 0.62), (-1.6, 1.28, 2.0), (0, 0.44, 0), 4, BLACK, 0.022, STEEL, treads=True)


def feeder(shape):
    """The throat that takes the cut wheat up from the table into the body, and the rams that lift it."""
    arm(shape, [(0, 0.95, 1.5), (0, 1.6, 1.3), (0, 2.78, 0.62)], [(1.3, 0.75), (1.3, 0.74), (1.3, 0.62)], GREEN, soft=0.1)
    if shape.simple:
        return
    for s in sides():
        shape.cylinder((s * 0.72, 1.1, 0.72), (s * 0.72, 1.9, 0.62), 0.06, BLACK, 8)
        shape.cylinder((s * 0.72, 1.86, 0.625), (s * 0.72, 2.6, 0.52), 0.035, WORN, 6)
        shape.box((min(s * 0.64, s * 0.8), 2.5, 0.42), (max(s * 0.64, s * 0.8), 2.72, 0.62), GREEN)


def header(shape):
    """The cutting table: a trough with an auger that draws the wheat to the middle, the knife along its
    front edge, white shields at both ends, green points that part the crop, and the arms of the reel."""
    simple = shape.simple
    half = 2.98
    trough = [(2.72, 0.16), (2.68, 1.0), (2.76, 1.02), (2.84, 0.5, 0.12), (3.0, 0.3, 0.16), (3.55, 0.22), (3.94, 0.17), (3.94, 0.12)]
    plate(shape, trough, -half, half, GREEN, 2)
    for s in sides():
        # The shield, and the point that runs out ahead of it along the ground.
        x0, x1 = sorted((s * half, s * (half + 0.08)))
        plate(shape, [(2.66, 0.28, 0.04), (2.66, 1.0, 0.08), (3.2, 1.04, 0.12), (3.72, 0.72, 0.1), (3.86, 0.3, 0.04)], x0, x1, WHITE, 2)
        points = [((s * (half - 0.03), 2.7, 0.2), (0.16, 0.18)), ((s * (half + 0.03), 3.7, 0.26), (0.2, 0.3)), ((s * (half + 0.02), 4.35, 0.2), (0.12, 0.2)), ((s * half, 4.75, 0.1), (0.03, 0.05))]
        if simple:
            points = points[::3]
        arm(shape, [p for p, _ in points], [size for _, size in points], GREEN, soft=0.25)
        # The arm from the back of the table that carries this end of the reel.
        beam = [(s * (half - 0.05), 2.74, 0.96), (s * (half - 0.05), 3.3, 1.22), (s * (half - 0.05), REEL.y + 0.1, REEL.z)]
        arm(shape, beam[::2] if simple else beam, [(0.07, 0.17), (0.07, 0.15), (0.07, 0.11)], GREEN, soft=0)
        if simple:
            continue
        shape.lathe([(0.17, 0), (0.17, 0.05), (0.13, 0.08), (0, 0.09)], WHITE, 12, (s * (half - 0.02), REEL.y, REEL.z), (s, 0, 0))
        shape.cylinder((s * (half - 0.05), 2.86, 0.8), (s * (half - 0.05), 3.4, 1.2), 0.03, WORN, 6)
        # The flights of the auger wind the other way on each side.
        for k in range(7):
            shape.lathe([(0, -0.03), (0.33, 0, True), (0, 0.03)], WORN, 11, (s * (0.52 + k * 0.38), 3.22, 0.62), (1, 0.2 * s, 0.24))
    if simple:
        return
    shape.cylinder((-2.97, 3.22, 0.62), (2.97, 3.22, 0.62), 0.19, STEEL, 10)
    # The fingers in the middle that feed the throat, the knife, and the rail over the back.
    for k in range(3):
        a = k * math.pi / 1.5 + 0.4
        shape.pipe([(-0.27 + k * 0.27, 3.22, 0.62), (-0.27 + k * 0.27, 3.22 + 0.36 * math.cos(a), 0.62 + 0.36 * math.sin(a))], 0.014, WORN, 3)
    shape.box((-half, 3.93, 0.125), (half, 4.0, 0.15), WORN)
    teeth = [(-2.9 + k * 5.8 / 24, 4.1 if k % 2 else 3.98) for k in range(25)]
    shape.prism([(-2.9, 3.95)] + teeth + [(2.9, 3.95)], 0.128, 0.147, STEEL, ABOVE)
    shape.box((-half, 2.66, 0.98), (half, 2.8, 1.08), LEAF)


def spider(shape):
    """One of the red frames the bats of the reel are bolted to, about the shaft: a six-sided hoop on spokes."""
    if shape.simple:
        shape.lathe([(ROUND, -0.02), (ROUND, 0.02)], RED, 6, ring=False)
        return
    shape.lathe([(ROUND - 0.05, -0.021), (ROUND + 0.01, -0.021), (ROUND + 0.01, 0.021), (ROUND - 0.05, 0.021)], RED, 6, ring=True)
    for k in range(3):
        way = Vector((0, math.sin(k * math.pi / 3), math.cos(k * math.pi / 3)))
        arm(shape, [way * -(ROUND - 0.03), way * (ROUND - 0.03)], [(0.02 + k * 0.006, 0.06)] * 2, RED, soft=0)


def bat(shape):
    """One bar of the reel, straight over the shaft, with the steel tines that comb the wheat in."""
    if shape.simple:
        shape.pipe([(-REACH, 0, ROUND), (REACH, 0, ROUND)], 0.04, RED, 3)
        return
    shape.pipe([(-REACH, 0, ROUND), (REACH, 0, ROUND)], 0.032, RED, 6)
    for k in range(15):
        x = -2.7 + k * 5.4 / 14
        shape.pipe([(x, 0.0, ROUND), (x, 0.09, ROUND + 0.19)], 0.011, RED, 3)


def turned(k):
    return Matrix.Translation(REEL) @ Matrix.Rotation(k * math.pi / 3, 4, 'X')


start()
glass = Shape()
nodes = []
for name, makers in (('body', (flank, tank, feeder)), ('rear', (rear, pipe)), ('header', (header,))):
    shape = Shape()
    for make in makers:
        make(shape)
    if name == 'body':
        cab(shape, glass)
    nodes.append(add_mesh(name, shape))
add_mesh('glass', glass)
body, back, table = nodes

shape = Shape()
shape.cylinder((-2.92, 0, 0), (2.92, 0, 0), 0.075, RED, 10)
reel = [add_mesh('reel', shape, frame=Matrix.Translation(REEL))]
for name, make, frames in (
        ('spider', spider, [Matrix.Translation(REEL + Vector((x, 0, 0))) for x in (-2.8, -1.4, 0, 1.4, 2.8)]), ('bat', bat, [turned(k) for k in range(6)])):
    shape, first = Shape(), None
    make(shape)
    for k, frame in enumerate(frames):
        called = 'reel.%s.%d' % (name, k + 1)
        # They ride on the shaft: their places are told from it.
        place = Matrix.Translation(-REEL) @ frame
        node = add_copy(called, first, (0, 0, 0), reel[0]) if first else add_mesh(called, shape, parent=reel[0], frame=frame)
        node.matrix_basis = place
        first = first or node
        reel.append(node)

wheels = []
for spec, names, lugs in ((DRIVE, ('wheel.fr', 'wheel.fl'), 10), (STEER, ('wheel.rr', 'wheel.rl'), 9)):
    across, along, radius, width, rim = spec
    shape = Shape()
    chevron_wheel(shape, radius, width, rim, RED, HUB, lugs=lugs, depth=0.06 if lugs > 9 else 0.045, dish=0.16, hub=0.15 if lugs > 9 else 0.11, sides=16 if lugs > 9 else 12, proud=0.03)
    first = add_mesh(names[0], shape, frame=Matrix.Translation((across, along, radius)))
    wheels += [first, add_copy(names[1], first, (-across, along, radius))]
solid = [body, back, table] + reel + wheels
bake_shade([body, back, table, reel[0], reel[1], reel[6], wheels[0], wheels[2]], solid)
for node in (body, back):
    darken_low(node, 0.5, 2.0, 0.12)

far = []
for name, makers, pairs in (('far', (flank, tank, feeder), (DRIVE,)), ('far.rear', (rear, pipe), (STEER,)), ('far.header', (header,), ())):
    shape = Shape(simple=True)
    for make in makers:
        make(shape)
    if name == 'far':
        cab(shape, None)
    for across, along, radius, width, rim in pairs:
        for s in sides():
            with shape.at(Matrix.Translation((s * across, along, radius))):
                chevron_wheel(shape, radius, width, rim, RED, HUB)
    far.append(add_mesh(name, shape))
shape = Shape(simple=True)
for x in (-2.8, 2.8):
    with shape.at(Matrix.Translation(REEL + Vector((x, 0, 0)))):
        spider(shape)
for k in range(6):
    with shape.at(turned(k)):
        bat(shape)
far.append(add_mesh('far.reel', shape))
bake_shade(far)
export('machine', __file__)
