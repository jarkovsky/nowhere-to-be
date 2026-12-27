# The boat trailer: a galvanised one of today, one long beam with rollers along it for the keel, a
# post with the winch in front and guards over its two wheels; and on it a clinker rowing
# boat, varnished above and green below, which slides off into the water by itself.
# Blender -b --factory-startup -P models/boattrailer.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.trailers import *  # noqa: E402,F403

from mathutils import Vector  # noqa: E402

from kit.vehicle.skin import curve  # noqa: E402

# The ball, ahead of the axle and above the ground, and the wheels.
EYE, BALL = 2.60, 0.50
RADIUS, TRACK = 0.36, 0.98
GUARD = '#8a3340'

# The boat, about a place on its keel: how far that is from the axle and from the ground.
KEEL = (0, -0.40, 0.67)
STERN, STEM = -1.55, 1.86
# Along it: the height of its rail, the height of its keel, and half its width at the rail.
RAIL = curve((STERN, 0.52), (-0.8, 0.475), (0.0, 0.465), (0.9, 0.525), (1.5, 0.61), (STEM, 0.69))
FOOT = curve((STERN, 0.055), (-0.9, 0.01), (0.0, 0.0), (0.9, 0.0), (1.35, 0.045), (1.62, 0.15), (1.78, 0.33), (STEM, 0.60))
HALF = curve((STERN, 0.42), (-1.0, 0.545), (-0.2, 0.62), (0.5, 0.60), (1.1, 0.455), (1.5, 0.26), (1.75, 0.10), (STEM, 0.024))
# The planks of one side, from the keel to the rail: how far out and how far up the upper edge of
# each is, amidships where the bottom is flat, and at the bow where it is a V.
FULL = [(0.05, 0.0), (0.44, 0.075), (0.74, 0.235), (0.915, 0.465), (0.985, 0.73), (1.0, 1.0)]
SHARP = [(0.05, 0.0), (0.22, 0.17), (0.43, 0.37), (0.63, 0.57), (0.82, 0.78), (1.0, 1.0)]
FLOOR = 0.14
VARNISH, VARNISH_2, BOTTOM, INSIDE, ASH = '#cb8449', '#b36d39', '#64a37c', '#b07a4c', '#dfba86'


def plank_edges(y):
    """The edges of the planks of the right-hand side at `y` along the boat, from the keel up."""
    t = min(1.0, max(0.0, (y - 0.3) / 1.3))
    t = t * t * (3 - 2 * t)
    half, foot, rail = HALF(y), FOOT(y), RAIL(y)
    return [(half * (a + (c - a) * t), foot + (rail - foot) * (b + (d - b) * t)) for (a, b), (c, d) in zip(FULL, SHARP)]


def out_at(y, z):
    """How far out the outside of the right-hand side is at `y` along the boat and `z` up from its keel."""
    edges = plank_edges(y)
    for (x0, z0), (x1, z1) in zip(edges, edges[1:]):
        if z <= z1:
            return x0 + (x1 - x0) * (z - z0) / (z1 - z0)
    return edges[-1][0]


def floor_at(y):
    """How high the boat's floor is: solid up to there, it can float as deep as a boat does with no water showing in it."""
    return min(max(FLOOR, FOOT(y) + 0.03), RAIL(y) - 0.05)


def hull(far):
    """The boat's skin: outside every plank laps over the one below it, inside it is smooth down to a flat floor."""
    stations = [STERN, -0.6, 0.4, 1.2, STEM] if far else [STERN, -1.1, -0.5, 0.1, 0.65, 1.1, 1.42, 1.66, 1.8, STEM]
    rings = []
    for y in stations:
        edges = plank_edges(y)
        slim = min(1.0, HALF(y) / 0.12)
        outer = [edges[0]]
        for low, high in zip(edges, edges[1:]):
            if not far:
                outer.append((low[0] + 0.011 * slim, low[1] - 0.007 * slim))
            outer.append(high)
        thick = 0.022 * slim
        low = floor_at(y)
        middle_ = (low + edges[5][1]) / 2
        inner = [(max(0.004, edges[5][0] - thick), edges[5][1])] + [(max(0.003, out_at(y, z) - thick), z) for z in (middle_, low)]
        half = outer + inner + [(0.0, low)]
        ring = half + [(-x, z) for x, z in reversed(half[:-1])]
        rings.append([Vector((x, y, z)) for x, z in ring])
    solid = sweep(rings, INSIDE)
    if far:
        paint(solid, VARNISH, lambda at: abs(at.x) > 0.02)
        return solid
    # The planks take their colours by where they are: the outer face of each is the one that looks out.
    solid.normal_update()
    for face in solid.faces:
        at = face.calc_center_median()
        out = face.normal.x * (1 if at.x > 0 else -1)
        if abs(face.normal.y) > 0.95 or (out < 0.05 and face.normal.z > -0.15):
            continue
        edges = plank_edges(at.y)
        row = next((k for k in range(1, 6) if at.z < edges[k][1] - 0.002), 5)
        face.material_index = ink(BOTTOM if row < 3 else (VARNISH if row % 2 else VARNISH_2))
    return solid


def boat(m):
    """The boat as a part of its own, about the place on its keel."""
    solid = hull(m.far)
    # The stern board closes it behind, standing a little over the rail in the middle.
    edges = plank_edges(STERN)
    board = [(x, z) for x, z in edges[1:]] + [(0.30, 0.575), (0.0, 0.595)]
    board = [(0, edges[0][1])] + board + [(-x, z) for x, z in reversed(board[:-1])]
    join(solid, prism(board, STERN - 0.028, STERN + 0.012, VARNISH_2, FRONT))
    # The rail along both edges, and the stem it runs to.
    steps = [STERN - 0.02, -0.9, -0.1, 0.6, 1.1, 1.5, 1.75, STEM]
    rail = []
    for y in steps:
        x, z = HALF(y), RAIL(y)
        rail.append([Vector((x - 0.034 if x > 0.05 else 0.001, y, z - 0.018)), Vector((x + 0.024, y, z - 0.018)), Vector((x + 0.024, y, z + 0.016)), Vector((x - 0.034 if x > 0.05 else 0.001, y, z + 0.016))])
    join(solid, mirrored(sweep(rail, ASH)))
    stem = [(y, FOOT(y)) for y in (1.30, 1.50, 1.66, 1.78, STEM)] + [(STEM + 0.012, 0.735)]
    rings = []
    for (y, z), (ny, nz) in zip(stem, ((0.05, -0.02), (0.045, -0.03), (0.04, -0.035), (0.045, -0.02), (0.045, 0.0), (0.04, 0.0))):
        rings.append([Vector((sign * 0.018, y + by * ny, z + by * nz)) for sign, by in ((-1, 1), (1, 1), (1, -1), (-1, -1))])
    join(solid, sweep(rings, ASH))
    join(solid, box((0.03, 2.75, 0.045), (0, -0.12, -0.008 + 0.012), ASH))
    # Inside it: the boards on its floor, three seats, and the knees that hold these.
    join(solid, prism([(-0.17, -1.45), (0.17, -1.45), (0.25, -0.4), (0.24, 0.5), (0.10, 1.18), (-0.10, 1.18), (-0.24, 0.5), (-0.25, -0.4)], FLOOR - 0.01, FLOOR + 0.014, ASH, ABOVE))
    for y, deep in ((-1.30, 0.40), (-0.42, 0.22), (0.55, 0.22)):
        z = 0.315 if y > -1 else 0.33
        near, far_ = (out_at(at, z - 0.013) - 0.02 for at in (y - deep / 2, y + deep / 2))
        join(solid, prism([(-near, y - deep / 2), (near, y - deep / 2), (far_, y + deep / 2), (-far_, y + deep / 2)], z - 0.013, z + 0.013, '#c78f58', ABOVE))
    if not m.far:
        for y in (-0.85, 0.06, 0.95):
            # A rib, bent to the skin from the rail to the floor.
            line = [(out_at(y, z) - 0.034, y, z) for z in (RAIL(y) - 0.02, (FLOOR + RAIL(y)) / 2, FLOOR - 0.01)]
            join(solid, mirrored(pipe(line, 0.014, ASH, 4, turn=0.7853981634)))
        # The rowlocks, and the pair of oars laid in it, their blades ahead.
        for side in (-1, 1):
            join(solid, box((0.045, 0.10, 0.03), (side * (HALF(-0.05) - 0.005), -0.05, RAIL(-0.05) + 0.028), '#3b4144'))
            join(solid, pipe([(side * 0.20, -1.12, 0.372), (side * 0.12, 0.92, 0.372)], 0.02, '#e2c594', 5))
            join(solid, bar((side * 0.12, 0.90, 0.372), (side * 0.10, 1.34, 0.392), 0.10, 0.018, '#e2c594'))
    m.stand('boat', solid, KEEL, 34)


def under(x, y):
    """How high the outside of the boat's bottom is above the ground, `x` out and `y` along the trailer."""
    edges = plank_edges(y - KEEL[1])
    for (x0, z0), (x1, z1) in zip(edges, edges[1:]):
        if x <= x1:
            return KEEL[2] + z0 + (z1 - z0) * (x - x0) / (x1 - x0)
    return KEEL[2] + edges[-1][1]


def build(m):
    far = m.far
    # The beam down the middle, and the two that part from it to the axle and run on beside it.
    back = -1.98
    m.add('trim', box((0.08, EYE - 0.55 - back, 0.09), (0, (EYE - 0.55 + back) / 2, BALL - 0.01), GALVANISED))
    for side in (-1, 1):
        for start, end in (((0.05, 1.35), (0.60, 0.42)), ((0.60, 0.46), (0.60, back))):
            m.add('trim', bar((side * start[0], start[1], BALL - 0.005), (side * end[0], end[1], BALL - 0.005), 0.055, 0.075, GALVANISED))
    m.add('trim', box((TRACK * 2 - 0.12, 0.08, 0.08), (0, 0, RADIUS + 0.03), GALVANISED))
    if not far:
        for y in (0.42, -0.95):
            m.add('trim', box((1.24, 0.05, 0.06), (0, y, BALL - 0.055), GALVANISED))
        m.add('trim', mirrored(box((0.07, 0.22, 0.10), (0.60, 0, 0.43), ZINC)))
    coupling(m, EYE, BALL)
    jockey(m, EYE, 0.43, back=0.76, x=0.11)

    # Rollers for the keel along the beam, and pads on posts beside it for the bilges.
    if not far:
        for y in (0.75, -0.55, -1.86):
            z = KEEL[2] + FOOT(y - KEEL[1]) - 0.052
            solid = lathe([(0, -0.09), (0.058, -0.09), (0.036, 0.0), (0.058, 0.09), (0, 0.09)], 8, GUARD)
            m.add('trim', move(solid, (0, y, z)), 50)
            m.add('trim', mirrored(box((0.012, 0.05, z + 0.03 - BALL), (0.10, y, (z + 0.03 + BALL) / 2), ZINC)), SMOOTH)
            m.add('trim', box((0.21, 0.042, 0.012), (0, y, BALL + 0.036), ZINC), SMOOTH)
        for y in (-0.42, -1.45):
            top = under(0.41, y) - 0.012
            m.add('trim', mirrored(bar((0.60, y, BALL), (0.52, y, top - 0.06), 0.036, 0.036, ZINC, up=(0, 1, 0))), SMOOTH)
            m.add('trim', mirrored(bar((0.36, y, under(0.36, y) - 0.045), (0.55, y, under(0.50, y) - 0.05), 0.24, 0.05, GUARD, up=(0, 0, 1))), SMOOTH)
    # The post at the bow, leaning to the car, with the winch on it, its crank, the block the stem rests in and the strap to it.
    m.add('trim', bar((0, 1.60, BALL + 0.02), (0, 1.90, 1.25), 0.07, 0.10, GALVANISED, up=(0, 1, 0)))
    if not far:
        m.add('trim', bar((0, 1.76, 0.93), (0, 1.53, 1.10), 0.05, 0.06, GALVANISED))
        for side in (-1, 1):
            m.add('trim', bar((side * 0.012, 1.545, 1.115), (side * 0.085, 1.455, 1.115), 0.035, 0.12, GUARD))
        m.add('trim', mirrored(box((0.012, 0.15, 0.16), (0.062, 1.735, 1.16), ZINC)))
        m.add('trim', move(lathe([(0, -0.055), (0.055, -0.055), (0.055, 0.055), (0, 0.055)], 8, '#d9893b'), (0, 1.72, 1.17)))
        m.add('trim', bar((0, 1.68, 1.20), (0, KEEL[1] + STEM - 0.04, 1.16), 0.05, 0.008, '#3b4144'))
        m.add('trim', pipe([(0.06, 1.75, 1.13), (0.13, 1.75, 1.13), (0.15, 1.93, 1.17)], 0.013, ZINC, 5))
        m.add('trim', pipe([(0.12, 1.93, 1.17), (0.24, 1.93, 1.17)], 0.019, GRIP, 6))

    # The guards over the wheels on their brackets, and the lamps across the back.
    mudguard(m, (TRACK, 0.0, RADIUS), RADIUS + 0.075, 0.13, GUARD, 4, 176, 7, deep=0.045)
    if not far:
        m.add('trim', mirrored(bar((0.62, 0.0, 0.50), (0.90, 0.0, RADIUS + 0.415), 0.05, 0.03, ZINC, up=(0, 1, 0))), SMOOTH)
    lamp_bar(m, back - 0.09, 0.43, 0.57, 0.92, 0.73, depth=0.045, triangle=0.485, lamp_size=(0.25, 0.115))
    road_wheels(m, (0.0,), TRACK, RADIUS, rim=0.19)
    if not far:
        boat(m)
    m.point('ball', (0, EYE, BALL))


make('traffic', build, __file__, paintable=False)
