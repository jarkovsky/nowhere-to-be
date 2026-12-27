# The caravan: a small one of today with a tall flat side and a great round nose, a dark band of
# glass up over it, the lid of the gas locker below, a door on the right and its lamps in a
# moulded bar across the back. Blender -b --factory-startup -P models/caravan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.trailers import *  # noqa: E402,F403

import math  # noqa: E402

from mathutils import Vector  # noqa: E402

from kit.vehicle.body import flare  # noqa: E402

# The ball, ahead of the axle and above the ground, and the wheels.
EYE, BALL = 3.10, 0.55
RADIUS, TRACK = 0.32, 0.875
ARCH = dict(half=0.41, rise=0.40, power=2.5)
# The body: its nose and tail, half its width, its sill and its roof.
NOSE, TAIL, HALF, SILL, ROOF = 2.05, -2.25, 1.02, 0.37, 2.62
WHITE_SIDE, CREAMY, RAIL, TEAL, SAND, ORANGE = '#efeee8', '#e4e2d8', '#99a2a3', '#4f8f8a', '#d5d6d0', '#d9893b'
FRAME, GLASS, PLASTIC = '#1d2224', '#26353d', '#aeb3b0'

# Its outline from the side: up the nose, over a quarter of an oval to the roof, down the back.
OVAL = [(0.92 + 1.13 * math.cos(a), 1.16 + (ROOF - 1.16) * math.sin(a)) for a in [math.pi / 2 * k / 9 for k in range(10)]]
OUTLINE = [(1.90, SILL, 0.03), (2.035, 0.56, 0.08)] + OVAL + [(-2.02, ROOF - 0.05, 0.20), (TAIL + 0.02, 1.75, 0.6), (TAIL, 0.70, 0.1), (TAIL + 0.10, SILL, 0.03)]


def bow(u, y, z):
    """The nose and the tail stand out a little along the middle."""
    return 0.075 * (1 - u * u) * step(0.9, 1.9, y) - 0.03 * (1 - u * u) * step(-1.9, -2.2, y) if y > 0 else -0.03 * (1 - u * u) * step(1.9, 2.2, -y)


SHAPE = dict(bow=bow)
ACROSS = [-0.55, 0.0, 0.55]


def along(low, high):
    """The outline from the height `low` to the height `high` up the nose, or up the back if they are given as (z, 'back'), as places with the way out."""
    back = isinstance(low, tuple)
    low, high = (low[0], high[0]) if back else (low, high)
    line = rounded(OUTLINE, 3)
    points = [p for p in line if (p[0] < -1.5) == back and (back or p[0] > 0.4)]
    points.sort(key=lambda p: (p[1], -p[0] if not back else p[0]))
    kept = []

    def at(z):
        for a, b in zip(points, points[1:]):
            if a[1] <= z <= b[1] and b[1] > a[1]:
                t = (z - a[1]) / (b[1] - a[1])
                return (a[0] + (b[0] - a[0]) * t, z)
        return points[-1]

    kept = [at(low)] + [p for p in points if low + 0.015 < p[1] < high - 0.015] + [at(high)]
    out = []
    for i, p in enumerate(kept):
        a, b = kept[max(0, i - 1)], kept[min(len(kept) - 1, i + 1)]
        run = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        way = Vector((run.y, -run.x)) * (-1 if back else 1)
        out.append((Vector(p), way))
    return out


def sheet(low, high, half, proud, colour, thick=0.02, taper=0.0):
    """A sheet lying round the nose or the back between two heights (see `along`), `half` wide to each side and
    standing `proud`, narrower by `taper` at its top."""
    rings = []
    row = along(low, high)
    for i, (p, way) in enumerate(row):
        wide = half - taper * i / (len(row) - 1)
        a, b = p - way * thick, p + way * proud
        rings.append([Vector((x, q.x, q.y)) for x, q in ((-wide, a), (wide, a), (wide, b), (-wide, b))])
    solid = sweep(rings, colour)
    return rides(solid, HALF, slices={0: ACROSS}, **SHAPE)


def pane_on_side(m, side, low, high, foot, top, corner=0.055, proud=0.0):
    """A window on one side: a dark frame standing out of the wall, and the glass in it a little further."""
    if m.far:
        return
    for inset, out, part, colour in ((0.0, 0.014, 'trim', FRAME), (0.034, 0.021, 'glass', GLASS)):
        r = corner - inset / 2
        outline = rounded([(low + inset, foot + inset, r), (high - inset, foot + inset, r), (high - inset, top - inset, r), (low + inset, top - inset, r)], 2 if part == 'trim' else 1)
        m.add(part, prism(outline, side * (HALF - 0.012), side * (HALF + proud + out), colour), SMOOTH, casts=False)


def stripe(m, side, points, colour, proud=0.0035):
    """A flat piece of colour lying on a side."""
    m.add('trim', prism(points, side * (HALF - 0.006), side * (HALF + proud), colour), SMOOTH, casts=False)


def build(m):
    far = m.far
    # The body, one shape from end to end, with the wheels let up into it.
    body = panel(OUTLINE, HALF, WHITE_SIDE, far, edge=0, cuts=lambda solid: arches([solid], [(0.0, RADIUS)], inner=0.66, far=far, **ARCH), slices={0: ACROSS}, pitch=0, steps=3, **({} if far else SHAPE))
    m.add('trim', body, 32)
    # The rail along both edges of the roof and the nose, where the sides meet them.
    if not far:
        line = [p for p in rounded(OUTLINE, 3) if p[1] > SILL + 0.02]
        rail = pipe([(HALF - 0.004, y, z) for y, z in line], 0.019, RAIL, 4, turn=0.7853981634)
        m.add('trim', mirrored(rail), SMOOTH, casts=False)
        edge = flare(0.0, RADIUS, ARCH['half'], ARCH['rise'], 0.055, HALF - 0.05, HALF + 0.018, CREAMY, power=ARCH['power'], steps=8, feet=(SILL, SILL), edge=0)
        m.add('trim', mirrored(edge))
    # The sill, in two pieces either side of the wheel.
    for low, high in ((-2.10, -0.44), (0.44, 1.88)) if not far else ():
        m.add('trim', mirrored(box((0.05, high - low, 0.075), (HALF - 0.012, (low + high) / 2, SILL + 0.02), RAIL)))

    # The stripes on its sides, under the windows.
    for side in (-1, 1):
        if not far:
            stripe(m, side, [(-2.16, 1.27), (0.30, 1.27), (0.30, 1.86), (-2.13, 1.86)], SAND, 0.003)
        stripe(m, side, rounded([(-2.18, 0.985), (1.62, 0.985, 0.05), (1.62, 1.095, 0.05), (-2.18, 1.095)], 2) if not far else [(-2.18, 0.985), (1.60, 0.985), (1.60, 1.095), (-2.18, 1.095)], TEAL)
        if not far:
            stripe(m, side, rounded([(-2.18, 0.915), (1.10, 0.915, 0.018), (1.10, 0.953, 0.018), (-2.18, 0.953)], 1), ORANGE)

    # The windows: a big one ahead and behind on both sides, one more by the kitchen on the left.
    for side in (-1, 1):
        pane_on_side(m, side, 1.10, 1.70, 1.26, 1.83)
        pane_on_side(m, side, -1.86, -0.86, 1.26, 1.86)
    pane_on_side(m, -1, -0.35, 0.20, 1.40, 1.86)
    # The windows' glass is drawn from far off as well (the lamp is lit behind it), so the far shape has none of its own.
    # The nose: a dark band from the locker up over the curve, with a window in it and a skylight over that.
    if not far:
        m.add('trim', sheet(1.225, 2.545, 0.66, 0.008, FRAME, taper=0.05), 50, casts=False)
        m.add('glass', sheet(1.285, 1.945, 0.585, 0.018, GLASS, taper=0.02), 80, casts=False)
        m.add('glass', sheet(2.02, 2.50, 0.54, 0.018, GLASS, taper=0.02), 80, casts=False)
    # The locker's lid under it, with its catch, a grab handle either side, and the little lamps at the nose's foot.
    if not far:
        m.add('trim', sheet(0.615, 1.165, 0.62, 0.013, CREAMY), 50)
        m.add('trim', box((0.16, 0.03, 0.04), (0, 2.135, 0.69), RAIL))
        for side in (-1, 1):
            m.add('trim', bar((side * 0.72, 2.085, 1.13), (side * 0.93, 2.055, 1.13), 0.05, 0.03, PLASTIC), SMOOTH)
            m.add('trim', box((0.14, 0.03, 0.045), (side * 0.84, 2.045, 0.545), WHITE))
            m.add('trim', box((0.018, 0.09, 0.04), (side * (HALF + 0.003), 1.78, 0.56), AMBER), SMOOTH)
            m.add('trim', box((0.018, 0.09, 0.04), (side * (HALF + 0.003), -1.92, 0.56), AMBER), SMOOTH)

    # The door on the right ahead of the wheel: its edge, its own window, its handle and the step.
    if not far:
        x = HALF
        edge = rounded([(0.47, 0.47, 0.07), (1.03, 0.47, 0.07), (1.03, 2.14, 0.07), (0.47, 2.14, 0.07)], 2)
        m.add('trim', prism(edge, x - 0.02, x + 0.008, '#4a5154'), SMOOTH, casts=False)
        door = rounded([(0.484, 0.484, 0.06), (1.016, 0.484, 0.06), (1.016, 2.126, 0.06), (0.484, 2.126, 0.06)], 2)
        m.add('trim', prism(door, x - 0.02, x + 0.017, CREAMY), SMOOTH, casts=False)
        pane = rounded([(0.60, 1.46, 0.04), (0.90, 1.46, 0.04), (0.90, 1.98, 0.04), (0.60, 1.98, 0.04)], 2)
        m.add('trim', prism(pane, x - 0.02, x + 0.024, FRAME), SMOOTH, casts=False)
        pane = rounded([(0.625, 1.485, 0.03), (0.875, 1.485, 0.03), (0.875, 1.955, 0.03), (0.625, 1.955, 0.03)], 1)
        m.add('glass', prism(pane, x - 0.02, x + 0.030, GLASS), SMOOTH, casts=False)
        m.add('trim', box((0.045, 0.13, 0.17), (x + 0.012, 0.565, 1.28), '#3a4145'))
        m.add('trim', box((0.026, 0.10, 0.028), (x + 0.046, 0.575, 1.30), RAIL))
        m.add('trim', soften(box((0.24, 0.48, 0.035), (x - 0.02, 0.75, 0.345), '#3a4145'), 0.01, 1))
        # On the left the hatch to the space under the bed, the water's flap, and the heater's vents.
        for low, high, foot, top in ((0.62, 1.22, 0.52, 0.86), (-1.05, -0.72, 0.50, 0.84)):
            for inset, out, colour in ((0, 0.007, RAIL), (0.014, 0.012, WHITE_SIDE)):
                plate = [(low + inset, foot + inset), (high - inset, foot + inset), (high - inset, top - inset), (low + inset, top - inset)]
                m.add('trim', prism(plate, -(x - 0.02), -(x + out), colour), SMOOTH, casts=False)
        for y in (-0.62, 0.48):
            m.add('trim', box((0.02, 0.16, 0.20), (-x - 0.002, y, 2.10), PLASTIC), SMOOTH, casts=False)

    # The awning rolled up in its case along the right of the roof.
    case = box((0.115, 3.3, 0.125), (HALF + 0.048, -0.10, 2.475), PLASTIC)
    m.add('trim', case if far else soften(case, 0.035, 2, where=lambda e: runs(e, 1)))
    if not far:
        m.add('trim', box((0.03, 3.22, 0.03), (HALF + 0.066, -0.10, 2.412), ORANGE))
        # On the roof: two hatches, a sheet of solar cells and the heater's flue.
        for y, wide in ((0.62, 0.62), (-1.62, 0.42)):
            m.add('trim', box((wide + 0.06, wide * 0.8 + 0.06, 0.05), (0, y, ROOF + 0.012), PLASTIC), casts=False)
            m.add('glass', box((wide, wide * 0.8, 0.05), (0, y, ROOF + 0.045), GLASS), casts=False)
        m.add('trim', box((1.10, 0.95, 0.03), (0.18, -0.62, ROOF + 0.02), '#24364a'), SMOOTH, casts=False)
        for k in (-1, 1):
            m.add('trim', box((0.012, 0.93, 0.006), (0.18 + k * 0.184, -0.62, ROOF + 0.036), '#6f8596'), SMOOTH, casts=False)
        m.add('trim', move(lathe([(0, 0), (0.05, 0), (0.05, 0.24), (0.085, 0.25), (0.05, 0.32), (0, 0.32)], 7, '#c8cbc6', axis=2), (-0.60, -1.40, ROOF - 0.04)))

    # Behind: the window, the moulded bar with the lamps in it, grab handles over that, and a brake lamp high up.
    if not far:
        m.add('trim', sheet((1.245, 'back'), (1.95, 'back'), 0.70, 0.012, FRAME, taper=0.02), 50, casts=False)
        m.add('glass', sheet((1.285, 'back'), (1.91, 'back'), 0.655, 0.02, GLASS, taper=0.02), 80, casts=False)
        for side in (-1, 1):
            m.add('trim', pipe([(side * 0.74, TAIL, 1.18), (side * 0.74, TAIL - 0.07, 1.18), (side * 0.93, TAIL - 0.055, 1.18), (side * 0.93, TAIL, 1.18)], 0.02, PLASTIC, 3), SMOOTH)
        m.add('lamp.tail', box((0.42, 0.03, 0.035), (0, TAIL - 0.005, 2.12), RED), SMOOTH, casts=False)
        shape = [(0.70, 0.52), (0.85, 0.52), (0.775, 0.65)]
        m.add('trim', mirrored(prism(shape, TAIL - 0.012, TAIL + 0.10, '#a8281f', FRONT)), SMOOTH, casts=False)
    bar_ = box((HALF * 2 - 0.02, 0.17, 0.25), (0, TAIL - 0.005, 0.81), CREAMY)
    m.add('trim', bar_ if far else soften(bar_, 0.035, 2, where=lambda e: middle(e).y < TAIL - 0.02))
    tail_lamp(m, (0.80, TAIL - 0.092, 0.81), (0.32, 0.145), housing='#a92a20')
    if not far:
        m.add('trim', box((0.54, 0.02, 0.135), (0, TAIL - 0.093, 0.81), BLACK), SMOOTH, casts=False)
        m.add('trim', box((0.51, 0.012, 0.108), (0, TAIL - 0.102, 0.81), '#e6e6dd'), SMOOTH, casts=False)
        # The line of the band round the back, as on the sides.
        m.add('trim', sheet((0.985, 'back'), (1.095, 'back'), HALF - 0.03, 0.005, TEAL), casts=False)

    # Under it: the drawbar with its cover, the axle, and the four steadies wound up under the corners.
    drawbar(m, EYE, BALL, 1.2, 0.55, 0.46, depth=0.11)
    coupling(m, EYE, BALL, grip='#3a4145')
    jockey(m, EYE, 0.48, back=0.80, x=0.17, grip='#3a4145')
    m.add('trim', box((1.7, 3.6, 0.10), (0, -0.1, 0.385), '#4a5154'))
    if not far:
        m.add('trim', prism([(-0.14, EYE - 0.62), (0.14, EYE - 0.62), (0.50, 1.96), (-0.50, 1.96)], BALL + 0.045, BALL + 0.075, PLASTIC, ABOVE))
        for y, way in ((1.62, -1), (-1.95, 1)):
            for side in (-1, 1):
                m.add('trim', bar((side * 0.84, y, 0.335), (side * 0.80, y + way * 0.46, 0.29), 0.055, 0.045, ZINC), SMOOTH)
    road_wheels(m, (0.0,), TRACK, RADIUS, width=0.185, rim=0.185, windows=7)
    m.point('ball', (0, EYE, BALL))


make('traffic', build, __file__, paintable=False)
