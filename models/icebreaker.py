# The icebreaker that carries a car across the frozen sea: a polar ship of the 1970s with a broad round bow, a
# red hull with a slanting white band and a blue line, a tall white house whose curved front runs up without a
# break to the windows of the bridge, a black mast with a lookout's cabin on it, two buff funnels one behind the
# other and buff cranes. Its foredeck is open for the cars, and they drive in over the stern, under the house.
#
# Everything a car meets is where the game has it (see ICE_HULL in src/core/ferry.js): the deck 1.7 m over the
# water and 54 m long, clear for 5 m either side of the middle between deep bulwarks 1.25 m high, and the house on
# two legs with 5.2 m of room under it. At the water the hull is `hullAt` of src/world/icebreaker.js, which breaks
# the ice.
#
#   trim                    the ship
#   glass                   its windows
#   gate.bow, gate.stern    the lengths of bulwark that sink into the hull, their feet on their own origins
#   plate                   the steel plate that slides out from under the deck, lying out ahead of its hinge
#   radar                   the bar turning on the mast
#
# Blender -b --factory-startup -P models/icebreaker.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import *  # noqa: E402,F403

RED, BOOT, BELT = '#b5382b', '#33292a', '#5d2620'
WHITE, SHADE, BLUE, BUFF, BLACK = '#f3f0e7', '#d9d8d0', '#2f6695', '#c98f45', '#24282a'
DECK, WALK, STEEL, RIB, YELLOW = '#66756d', '#838f86', '#5e676b', '#4f575b', '#e2a93a'
GLASS, DOOR, ORANGE = '#31474f', '#8b9694', '#e2632e'
SOFT = 180

L, B, LANES, FLOOR = 27.0, 8.4, 5.0, 1.68
RAIL = 2.95
#: Where the bow starts to round, how far it reaches at the water and at the deck, and how far out the gate in it goes.
FROM, TIP, HEAD, GATE = 18.0, 28.9, 28.0, 5.6
#: The room for cars under the house, the boat deck, the foot of the bridge's windows and its roof.
UNDER, BOATS, SILL, HEADROOM = 7.02, 9.64, 12.5, 13.45


def round_(share, power):
    return max(0.0, 1 - share**power) ** (1 / power)


#: How far along the round of the bow the bulwark gives way to the gate.
GAP = (1 - (GATE / B) ** 3) ** (1 / 3)


def hull(m):
    """The hull from under the water up to the bulwarks, the deck between them, and the white band across its side."""
    stern = [-1, -0.965, -0.90, -0.815]
    bow = [0.0, 0.16, 0.32, 0.47, 0.60, 0.72, 0.82, GAP, 0.95, 0.985, 1.0]
    if m.far:
        stern, bow = [-1, -0.83], [0.0, 0.4, 0.7, GAP, 1.0]

    def row(t, open_=False):
        """A cross-section: `t` below 0 is a share of the way to the stern, above it of the way round the bow."""
        if t < 0:
            back = max(0.0, (-t * L - L + 5) / 5) ** 2
            water, edge, places = B * (1 - 0.1 * back), B * (1 - 0.06 * back), [t * L] * 3
        else:
            water, edge = B * round_(t, 2.2), B * round_(t, 3)
            places = [FROM + (end - FROM) * t for end in (L - 5, TIP, HEAD)]
        deep = water * (0.9 if t < 0 else 0.9 - 0.28 * t)
        mid = [(p + (q - p) * k) for p, q, k in ((water, edge, 0.2), (places[1], places[2], 0.2))]
        high = FLOOR if open_ else RAIL
        inner = min(LANES, edge)
        path = [
            (deep, places[0], -3), (water, places[1], -0.25), (*mid, 0.28), (edge, places[2], FLOOR), (edge, places[2], high),
            (inner, places[2], high), (inner, places[2], FLOOR),
        ]
        return path

    rows = [row(-1, True)] + [row(t) for t in stern] + [row(t) for t in bow if t <= GAP] + [row(t, True) for t in bow if t >= GAP]
    solid = loft(rows, [BELT, BOOT, RED, RED, SHADE, WHITE])
    # The slanting band, as far as the white of the bulwark's top.
    side = lambda f: abs(f.normal.x) > 0.7 and f.calc_center_median().z > 0.28 and abs(f.calc_center_median().x) > B - 0.4  # noqa: E731
    for y in (8.6, 9.7, 10.3, 15.2):
        slash(solid, y, 0.28, 1.15, side)
    for f in solid.faces:
        if side(f):
            at = f.calc_center_median()
            ahead = at.y - 1.15 * (at.z - 0.28)
            if 8.6 < ahead < 9.7:
                f.material_index = ink(BLUE)
            elif 10.3 < ahead < 15.2:
                f.material_index = ink(WHITE)
            elif 9.7 < ahead < 10.3:
                f.material_index = ink(WHITE)
    # What is walked on: the deck between the bulwarks, and the tops of those.
    for f in solid.faces:
        if f.normal.z > 0.9:
            f.material_index = ink(DECK if f.calc_center_median().z < FLOOR + 0.1 else WALK)
        elif f.normal.y < -0.9 and f.calc_center_median().z > 0.3:
            f.material_index = ink(RED)
    m.add('trim', solid, 38)
    if m.far:
        m.add('trim', box((2 * LANES, 0.2, 1.3), (0, -L + 0.14, RAIL - 0.65), RED))
        return
    # The slots the ropes run out through, the posts they are made fast to, and an anchor in its pocket.
    aft = lambda y: B * (1 - 0.06 * max(0.0, (-y - L + 5) / 5) ** 2)  # noqa: E731
    several(m, 'slot', lambda k: k.add('trim', pane((0, 0, 0), *FACE, 0.74, 0.30, 0.10, 0.03, BLACK), SOFT), [wall((side * aft(y), y, 2.52), (0, side, 0)) for side in (1, -1) for y in (17.4, 3.0, -21.6, -24.9)])
    several(m, 'bollards', lambda k: bollards(k, (0, 0, 0), BLACK, 0.62, 0.5, 0.13), [(side * 6.7, y, RAIL - 0.01) for side in (1, -1) for y in (17.4, -20.6, -24.2)])

    def anchor(k):
        k.add('trim', pane((0, 0, 0), *FACE, 1.05, 1.05, 0.2, 0.03, BLACK, steps=2), SOFT)
        k.add('trim', bar((0, -0.10, -0.42), (0, -0.10, 0.43), 0.13, 0.13, STEEL), SOFT)
        k.add('trim', pipe([(-0.38, -0.12, -0.12), (0, -0.12, -0.45), (0.38, -0.12, -0.12)], 0.085, STEEL, 5), 60)

    y = 21.6
    x = B * round_((y - FROM) / (HEAD - FROM), 3) - 0.015
    several(m, 'anchor', anchor, [wall((side * x, y, 1.72), (-0.13, side, 0)) for side in (1, -1)])
    for side in (1, -1):
        m.add('trim', box((0.16, 2 * L - 1.4 - 2.2, 0.12), (side * (LANES - 0.05), -1.0, FLOOR + 0.24), YELLOW), SOFT, casts=False)


def gates(m):
    """The two lengths of bulwark that sink out of the way: one curved round with the bow, one straight across the stern."""
    if m.far:
        return
    high = RAIL - FLOOR + 0.02
    steps, thick = 14, 0.22
    rings = []
    for k in range(steps + 1):
        x = -GATE + 2 * GATE * k / steps
        y = FROM + (HEAD - FROM) * round_(abs(x) / B, 3)
        rings.append([Vector((x, y, 0)), Vector((x, y, high)), Vector((x, y - thick, high)), Vector((x, y - thick, 0))])
    bow = sweep(rings, RED)
    paint(bow, WHITE, lambda p: p.y < FROM + (HEAD - FROM) * round_(min(1, abs(p.x) / B), 3) - thick * 0.6)
    paint(bow, SHADE, lambda p: p.z > high - 0.01)
    m.stand('gate.bow', bow, (0, 0, FLOOR), 40)
    wide = LANES + 0.13
    stern = box((2 * wide, 0.2, high), (0, 0, high / 2), RED)
    paint(stern, WHITE, lambda p: p.y > 0.09)
    paint(stern, SHADE, lambda p: p.z > high - 0.01)
    for k in range(6):
        # Stiffeners on the side of the cars, and slanting stripes low on the outside for whoever waits on the quay.
        join(stern, box((0.12, 0.07, high - 0.12), (-4.2 + 1.68 * k, 0.12, high / 2 - 0.02), SHADE))
    for k in range(9):
        x = -4.6 + 1.15 * k
        join(stern, prism([(x - 0.42, 0.12), (x + 0.02, 0.12), (x + 0.34, 0.52), (x - 0.10, 0.52)], -0.112, -0.09, WHITE, FRONT))
    m.stand('gate.stern', stern, (0, -L + 0.14, FLOOR), 40)
    plate = prism([(0, 0), (2.6, 0), (2.6, -0.09), (2.2, -0.16), (0, -0.16)], -LANES + 0.05, LANES - 0.05, STEEL)
    slice_at(plate, 0, [-LANES + 0.27, LANES - 0.27])
    paint(plate, YELLOW, lambda p: abs(p.x) > LANES - 0.27)
    for k in range(1, 9):
        join(plate, prism([(-0.035, -0.01), (0.035, -0.01), (0.0, 0.02)], -LANES + 0.4, LANES - 0.4, RIB, origin=(0, 2.6 * k / 9.3, 0)))
    m.stand('plate', plate, (0, L, FLOOR + 0.02), 40)


def front(x, bow=0.62):
    """How far ahead the front of the house is: it bows out in the middle."""
    return -4.62 + bow * (1 - (x / 8.0) ** 2)


def tower_plan(half, back, few, grow=0.0):
    """The plan of the part of the house the bridge stands on: a curved front, round corners, a straight back."""
    count = 4 if few else 8
    corner = 0.45
    points = []
    for k in range(count + 1):
        x = (half - corner) * (1 - 2 * k / count)
        points.append((x, front(x) + grow))
    y = front(half)
    if few:
        return [(half, y - corner), *points, (-half, y - corner), (-half, back - grow), (half, back - grow)]
    turn_ = [(half, y - corner), (half - 0.06, y - 0.17), (half - 0.2, y - 0.02)]
    return [(half, back - grow), *turn_, *points[1:-1], *[(-a, b) for a, b in reversed(turn_)], (-half, back - grow)]


def house(m):
    """The house: two legs beside the cars, a deck across them, the tall front with the bridge on it, and the lower part aft."""
    few = m.far
    legs = prism(rounded([(LANES, -4.42), (LANES, -17.7), (8.1, -17.7, 0.4), (8.1, -5.0, 0.55), (7.5, -4.45, 0.3)], 1 if few else 2), RAIL - 0.005, UNDER, WHITE, ABOVE)
    m.add('trim', mirrored(legs), 40)
    # The lower deck across: seen from below as the cars pass under it.
    low = prism(rounded([(8.1, -17.7, 0.4), (8.1, -9.4), (-8.1, -9.4), (-8.1, -17.7, 0.4)], 1 if few else 2), UNDER, BOATS, WHITE, ABOVE)
    m.add('trim', low, 40)
    plan = tower_plan(8.1, -9.4, few)
    tower = prism(plan, UNDER, SILL, WHITE, ABOVE)
    if not few:
        slice_at(tower, 2, [BOATS])
    # Its sides lean in a little on their way up.
    lean = lambda z: 1 - 0.035 * step(BOATS - 0.01, SILL, z)  # noqa: E731
    for v in tower.verts:
        v.co.x *= lean(v.co.z)
    m.add('trim', tower, 30)
    # The bridge: a band of windows the whole way round, leaning out, and the roof over it.
    top = [(x * lean(SILL), y) for x, y in plan]
    inner = [(x * 0.994, y - 0.03 if y > -8 else y) for x, y in top]
    posts = []
    if not few:
        for k in range(11):
            x = -6.9 + 1.38 * k
            posts.append((x, front(x / lean(SILL)) - 0.03, 0.10 * x / 8, 1))
        for y in (-5.3, -6.6, -7.9, -9.2):
            posts += [(7.78, y, 1, 0), (-7.78, y, -1, 0)]
    screen(m, inner, SILL - 0.01, HEADROOM, 0.12, GLASS, WHITE, posts, 0.13, 0.06)
    roof = prism(bulge(top, 0.32), HEADROOM - 0.01, HEADROOM + 0.2, WHITE, ABOVE)
    if not few:
        soften(roof, 0.06, 1)
    m.add('trim', roof, 40)
    if not few:
        m.add('trim', prism(bulge(top, 0.05), HEADROOM + 0.18, HEADROOM + 0.23, WALK, ABOVE), 40)
        # The line under the windows, and the deck's edge aft, painted for walking on.
        m.add('trim', prism(bulge(top, 0.035), SILL - 0.12, SILL - 0.02, SHADE, ABOVE), 30, casts=False)
        m.add('trim', box((15.7, 8.0, 0.05), (0, -13.55, BOATS + 0.01), WALK), 40)
    aft = prism(oval(-6.0, 6.0, -16.6, -9.2, (0, 0, 0.4, 0.4), 1 if few else 2), BOATS, 11.75, WHITE, ABOVE)
    m.add('trim', aft, 40)
    lid = prism(oval(-6.25, 6.25, -16.9, -9.3, (0, 0, 0.4, 0.4), 1 if few else 2), 11.74, 11.9, SHADE, ABOVE)
    m.add('trim', lid, 40)


def panes(m):
    """The windows and doors of the house, and the lamps, beams and yellow edges where the cars pass under it."""
    if m.far:
        return
    # The windows of the cabins stand in rows round the house, in the front of it turned as it curves.
    cabins = [((x * k, front(x) - 0.005, z), (-1, 0.155 * x / 8, 0)) for x in (-6.0, -3.0, 0, 3.0, 6.0) for k, z in ((1, 8.55), (0.982, 10.95))]
    cabins += [((side * 8.1, y, 8.55), (0, side, 0)) for side in (1, -1) for y in (-6.3, -9.2, -12.1, -15.0)]
    cabins += [((side * 8.1 * (1 - 0.0177), y, 10.95), (0, side, 0), 5.65) for side in (1, -1) for y in (-6.3, -8.2)]
    cabins += [((x, -17.7, 8.6), (1, 0, 0)) for x in (-5.4, 0, 5.4)]
    several(m, 'cabin', lambda k: window(k, (0, 0, 0), *FACE, 0.98, 0.84, GLASS, 0.2, None, steps=2), [wall(*p) for p in cabins])
    several(m, 'port', lambda k: porthole(k, (0, 0, 0), *FACE, 0.25, GLASS, SHADE, 8), [wall((side * 8.1, y, 5.0), (0, side, 0)) for side in (1, -1) for y in (-6.3, -10.6, -15.0)])
    # Beside the cars: doors, a hose in its box, air, and yellow where the legs begin and end.
    inside = lambda z, *ys: [wall((side * LANES, y, z), (0, -side, 0)) for side in (1, -1) for y in ys]  # noqa: E731
    several(m, 'door', lambda k: door(k, (0, 0, 0), (1, 0, 0), DOOR, 0.9, 1.95, GLASS), [*inside(FLOOR, -7.4, -14.6), wall((-3.6, -16.6, BOATS + 0.02), (1, 0, 0))])

    def hose(k):
        k.add('trim', pane((0, 0, 0), *FACE, 0.62, 0.66, 0.06, 0.13, '#c23a2c'), SOFT)
        k.add('trim', pane((0, 0, 0), *FACE, 0.36, 0.36, 0.11, 0.145, '#e9e4d6'), SOFT)

    several(m, 'hose', hose, inside(2.7, -11.0))
    several(m, 'air', lambda k: louvre(k, (0, 0, 0), *FACE, 2.2, 1.0, SHADE, BLACK, 5), inside(5.2, -11.0))
    for side in (1, -1):
        for y in (-4.62, -17.5):
            m.add('trim', box((0.05, 0.36, 5.2), (side * (LANES - 0.012), y, 4.3), YELLOW), SOFT, casts=False)
    for y in (-6.4, -9.2, -12.0, -14.8):
        m.add('trim', box((2 * LANES, 0.18, 0.24), (0, y, UNDER - 0.10), SHADE), SOFT)
        for x in (-2.4, 2.4):
            m.add('trim', box((1.1, 0.16, 0.05), (x, y + 1.3, UNDER - 0.02), '#f6efd2'), SOFT, casts=False)
    m.add('trim', box((2 * LANES, 0.05, 0.30), (0, -17.725, UNDER + 0.18), YELLOW), SOFT, casts=False)


def topside(m):
    """What stands on the house: the funnels, the boats, the mast with its lookout, domes and lamps."""
    few = m.far
    for y, high, long_, wide in ((-11.3, 15.6, 2.7, 1.9), (-15.2, 14.6, 2.3, 1.7)):
        plan = oval(-wide / 2, wide / 2, y - long_ / 2, y + long_ / 2, wide * 0.42, 1 if few else 3)
        stack = prism(plan, 11.85, high, BUFF, ABOVE)
        slice_at(stack, 2, [high - 0.75])
        paint(stack, BLACK, lambda p, top=high - 0.75: p.z > top)
        for v in stack.verts:
            # They lean back a little, and narrow.
            k = (v.co.z - 11.85) / (high - 11.85)
            v.co.y = y + (v.co.y - y) * (1 - 0.10 * k) - 0.22 * k
            v.co.x *= 1 - 0.08 * k
        if not few:
            soften(stack, 0.05, 1, where=lambda e, top=high: min(v.co.z for v in e.verts) > top - 0.01)
        m.add('trim', stack, 40)
        if few:
            continue
        for by in (-0.5, 0.35):
            m.add('trim', pipe([(0, y - 0.22 + by, high - 0.05), (0, y - 0.24 + by, high + 0.32)], 0.2, '#4b4f50', 7), 60)
        louvre(m, (0, y - long_ / 2 - 0.045, 12.7), (1, 0, 0), (0, -0.06, 1), wide * 0.6, 0.6, '#a5723a', BLACK, 4)
    boats = [(side * 7.22, -12.9, BOATS + 0.42) for side in (1, -1)]
    if few:
        for at in boats:
            lifeboat(m, at, 5.2, 1.68, 1.72, ORANGE)
    several(m, 'lifeboat', lambda k: lifeboat(k, (0, 0, 0), 5.2, 1.68, 1.72, ORANGE, None, WHITE, GLASS), boats)

    def cradle(k):
        davit(k, (-0.94, 0, 0), (0.95, 0), 2.6, WHITE, 0.15)
        k.add('trim', box((0.9, 0.12, 0.44), (0, 0, 0.24), SHADE), SOFT)

    several(m, 'davit', cradle, [((side * 7.22, y, BOATS), (0, 0, 0 if side > 0 else 180)) for side in (1, -1) for y in (-11.3, -14.5)])
    several(m, 'raft', lambda k: raft(k, (0, 0, 0), 1.25, 0.32, axis=0), [(side * 7.1, -9.95, BOATS) for side in (1, -1)])
    several(m, 'vent', lambda k: vent(k, (0, 0, 0), 1.0, 0.17), [(side * 5.0, y, 11.85) for side in (1, -1) for y in (-10.2, -15.9)])
    several(m, 'dome', lambda k: k.add('trim', dome(0.42, 0.96, WHITE, 10), 60), [(side * 5.4, -7.9, HEADROOM + 0.2) for side in (1, -1)])
    for side in (1, -1):
        if few:
            continue
        floodlight(m, (side * 7.4, -5.35, HEADROOM + 0.45), (side * 0.25, 1, -0.2), size=0.4)
        m.add('trim', pipe([(side * 7.4, -5.4, HEADROOM + 0.2), (side * 7.4, -5.4, HEADROOM + 0.4)], 0.06, STEEL, 5), 100)
        m.add('trim', pipe([(side * 3.9, -8.9, HEADROOM + 0.2), (side * 3.9, -9.0, HEADROOM + 3.1)], 0.02, BLACK, 4), 100, casts=False)
    # The mast: a black column with the lookout's cabin part of the way up it, yards and lamps over that.
    y, foot = -8.0, HEADROOM + 0.15
    if few:
        m.add('trim', bar((0, y, foot), (0, y, 20.1), 0.4, 0.4, BLACK))
        m.add('trim', box((1.5, 1.5, 1.2), (0, y, 17.3), BLACK))
        return
    m.add('trim', pipe([(0, y, foot), (0, y, 16.7)], 0.34, BLACK, 8), 60)
    for x in (-0.75, 0.75):
        m.add('trim', pipe([(x, y - 0.9, foot), (x * 0.4, y - 0.2, 16.6)], 0.07, BLACK, 5), 60)
    ring = [(math.cos(math.pi * (k + 0.5) / 4) * 0.88, y + math.sin(math.pi * (k + 0.5) / 4) * 0.88) for k in range(8)]
    m.add('trim', prism(ring, 16.6, 17.2, BLACK, ABOVE), 30)
    screen(m, bulge(ring, -0.03), 17.19, 17.72, 0.05, GLASS, BLACK, [(a * 0.97, y + (b - y) * 0.97, a, b - y) for a, b in ring], 0.09, 0.05)
    m.add('trim', prism(bulge(ring, 0.16), 17.7, 17.82, BLACK, ABOVE), 40)
    m.add('trim', pipe([(0, y, 17.8), (0, y, 20.15)], 0.07, BLACK, 6), 60)
    for z, half in ((18.5, 1.25), (19.25, 0.7)):
        m.add('trim', box((2 * half, 0.09, 0.09), (0, y, z), BLACK), SOFT)
        for x in (-half, half):
            m.add('trim', pipe([(x, y, z), (x, y, z + 0.28)], 0.06, '#e9e4cf' if z > 19 else BLACK, 5), 100)
    # The radar on its bracket ahead of the mast.
    m.add('trim', box((0.5, 1.5, 0.10), (0, y + 0.95, 15.55), BLACK), SOFT)
    m.add('trim', pipe([(0, y + 1.45, 15.6), (0, y + 1.45, 15.86)], 0.17, WHITE, 8), 60)
    m.stand('radar', soften(box((3.0, 0.20, 0.22), (0, 0, 0), WHITE), 0.05, 1), (0, y + 1.45, 15.98), 40)


def foredeck(m):
    """The crane on the port bulwark with its boom lying aft, and what is lashed down opposite."""
    x = -6.7
    if m.far:
        m.add('trim', box((1.2, 1.4, 3.2), (x, 9.4, RAIL + 1.6), BUFF))
        m.add('trim', bar((x, 9.4, RAIL + 3.1), (x, -0.8, RAIL + 2.6), 0.4, 0.5, BUFF))
        return
    post = lathe([(0, 0), (0.82, 0), (0.82, 0.14), (0.60, 0.22), (0.52, 1.95), (0.70, 2.05), (0.70, 2.25), (0, 2.25)], 12, BUFF, axis=2)
    m.add('trim', move(post, (x, 9.4, RAIL - 0.01)), 40)
    head = soften(prism([(8.55, RAIL + 2.22), (10.15, RAIL + 2.22), (10.15, RAIL + 2.9), (9.55, RAIL + 3.55), (8.9, RAIL + 3.55)], x - 0.42, x + 0.42, BUFF), 0.07, 1)
    m.add('trim', head, 40)
    m.add('trim', soften(box((0.72, 1.05, 1.2), (x + 0.75, 9.55, RAIL + 2.75), WHITE), 0.08, 1), 40)
    m.add('glass', pane((x + 0.75, 10.075, RAIL + 2.95), (-1, 0, 0), (0, 0, 1), 0.56, 0.62, 0.08, 0.015, GLASS), SOFT)
    for side in (1,):
        m.add('glass', pane((x + 0.75 + side * 0.36, 9.6, RAIL + 2.95), (0, side, 0), (0, 0, 1), 0.72, 0.62, 0.08, 0.015, GLASS), SOFT)
    # The boom in two lengths, thinner ahead, with the ram that lifts it.
    boom = sweep([[Vector((x + dx * w, y, z + dz * h)) for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, z, w, h in ((9.5, RAIL + 3.25, 0.17, 0.20), (6.6, RAIL + 3.18, 0.24, 0.34), (3.4, RAIL + 2.98, 0.22, 0.27))], BUFF)
    m.add('trim', boom, 40)
    m.add('trim', bar((x, 3.7, RAIL + 2.99), (x, -0.9, RAIL + 2.70), 0.30, 0.34, YELLOW), 40)
    m.add('trim', pipe([(x, 8.75, RAIL + 2.5), (x, 7.4, RAIL + 2.68)], 0.13, BLACK, 7), 60)
    m.add('trim', pipe([(x, 7.5, RAIL + 2.66), (x, 6.3, RAIL + 2.84)], 0.07, '#c9cdc8', 6), 60)
    m.add('trim', pipe([(x, -0.8, RAIL + 2.7), (x, -0.8, RAIL + 1.9)], 0.025, BLACK, 4), 100, casts=False)
    m.add('trim', soften(box((0.30, 0.30, 0.42), (x, -0.8, RAIL + 1.75), RED), 0.05, 1), SOFT)
    # A rest for the end of the boom.
    for dx in (-0.28, 0.28):
        m.add('trim', bar((x + dx * 1.5, -2.3 + 2.0, RAIL), (x + dx * 0.6, -0.3, RAIL + 2.5), 0.10, 0.10, SHADE), SOFT)
    # To starboard: a small steel container, crates under a net, a coil of rope, a winch.
    x = 6.7
    m.add('trim', soften(box((1.5, 2.5, 1.35), (x, 10.6, RAIL + 0.70), '#3f6f8f'), 0.04, 1), 40)
    for y in (9.7, 10.3, 10.9, 11.5):
        m.add('trim', box((1.56, 0.12, 1.16), (x, y, RAIL + 0.70), '#4b7d9d'), SOFT, casts=False)
    m.add('trim', box((1.3, 1.3, 0.85), (x, 7.9, RAIL + 0.42), '#8f7a56'), 40)
    m.add('trim', turn(box((1.0, 0.9, 0.6), (x, 7.85, RAIL + 1.14), '#a48c62'), 'Z', 12, (x, 7.85, 0)), 40)
    coil = lathe([(0.28, 0), (0.52, 0), (0.56, 0.12), (0.52, 0.26), (0.28, 0.26)], 11, '#c9b98f', axis=2)
    m.add('trim', move(coil, (x, 5.6, RAIL - 0.01)), 50)
    drum = lathe([(0, -0.52), (0.44, -0.52), (0.44, -0.44), (0.27, -0.44), (0.27, 0.44), (0.44, 0.44), (0.44, 0.52), (0, 0.52)], 10, STEEL)
    m.add('trim', move(drum, (x, 14.4, RAIL + 0.55)), 40)
    m.add('trim', box((1.24, 0.72, 0.16), (x, 14.4, RAIL + 0.07), STEEL), 40)
    for dx in (-0.6, 0.6):
        m.add('trim', prism([(14.0, RAIL + 0.1), (14.8, RAIL + 0.1), (14.55, RAIL + 0.75), (14.25, RAIL + 0.75)], x + dx - 0.05, x + dx + 0.05, BUFF), 40)


def build(m):
    hull(m)
    gates(m)
    house(m)
    panes(m)
    topside(m)
    foredeck(m)


make('traffic', build, __file__, paintable=False)
