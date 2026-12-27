# A harbour tug of twenty-four metres, of the short broad kind that pushes with its bow as well as it pulls: the bow is
# nearly as round as half a barrel and wears a rubber roll as thick as a man, with yellow straps round it; the bulwark
# drops behind it to a low open deck. The house stands well forward, under a wheelhouse that is glass from the floor to
# the roof on all eight sides; behind that come two exhausts, and over it a tall white mast.
#
# Its origin is on the water, in the middle of its length; it is 24 m long and 9 m broad.
#
#   trim         all of it but the windows
#   glass        its windows
#
# Blender -b --factory-startup -P models/tug.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import *  # noqa: E402,F403

HULL, INSIDE, BOOT, RUBBER, STRAP = '#2c343a', '#59646a', '#93402f', '#1f2325', '#dba936'
WHITE, SHADE, BLUE, RED, GREY = '#f3efe4', '#d3d3cb', '#33507e', '#b8443a', '#8f989b'
DECK, STEEL, BLACK, GLASS, ORANGE = '#7d5a4c', '#aeb4b1', '#23282b', '#355059', '#e2632e'
SOFT = 180

MIDDLE, AFT = 3.0, -11.75
#: The open deck aft, the deck behind the round bow, and the deck the wheelhouse stands on.
LOW, FORE, UPPER = 1.15, 2.55, 4.55


def rail(y):
    """How high the bulwark reaches: low along the open deck, and up to the round bow in one slope."""
    return line((-12, 2.10), (-9, 1.98), (3.6, 2.12), (5.9, 3.55), (12, 3.80))(y)


#: Each line along the hull: how high it is, where its stem is, its half breadth and how full its bow is.
KEEL = (lambda y: -1.5, 8.6, 3.2, 1.9)
WATER = (lambda y: 0.40, 10.5, 4.25, 2.3)
BELT = (lambda y: 1.10, 11.1, 4.36, 2.5)
TOP = (rail, 11.7, 4.42, 2.7)
ALONG = [1, 0.975, 0.90, 0.78, 0.62, 0.333, 0.07, -0.35, -0.75, -0.93, -1]


def half(y, front, full, fine):
    if y > MIDDLE:
        return full * max(0.0, 1 - ((y - MIDDLE) / (front - MIDDLE)) ** fine) ** 0.55
    return full * (1 - 0.13 * ((MIDDLE - y) / (MIDDLE - AFT)) ** 7)


def spot(line_, t):
    height, front, full, fine = line_
    y = MIDDLE + t * (front - MIDDLE if t > 0 else MIDDLE - AFT)
    return (half(y, front, full, fine), y, height(y))


def within(low, high, inside, floor, back):
    """Where the inside of the bulwark meets a deck: as far in from the hull's side as at the top, for that side leans out."""
    k = (high[2] - floor) / (high[2] - low[2])
    return (max(0.0, inside[0] - (high[0] - low[0]) * k), inside[1] - (high[1] - low[1]) * k - back, floor)


def hull(m):
    along = [1, 0.90, 0.62, 0.333, 0.07, -0.75, -1] if m.far else ALONG
    m.add('trim', loft([[spot(line_, t) for line_ in (KEEL, WATER, BELT)] for t in along], [BOOT, HULL]), 50)
    # The bulwark, its inside, and the decks within it.
    rows = []
    for t in along:
        x, y, z = spot(TOP, t)
        inside = (max(0.0, x - 0.2), y - (0.2 if t == 1 else -0.2 if t == -1 else 0))
        for k, floor in enumerate([FORE, LOW] if t == 0.333 else [FORE] if t > 0.333 else [LOW]):
            rows.append([spot(BELT, t), (x, y, z), (*inside, z), within(spot(BELT, t), (x, y, z), inside, floor, 0.02 * k)])
    top = loft(rows, [HULL, INSIDE, INSIDE])
    for f in top.faces:
        at = f.calc_center_median()
        if abs(f.normal.z) > 0.8 and BELT[0](0) + 0.02 < at.z < rail(at.y) - 0.4:
            f.material_index = ink(DECK)
    m.add('trim', top, 50)


def round_bow(m):
    """The rubber roll round the bow, held by its yellow straps, and the lower one along the sides."""
    sides = 5 if m.far else 8
    places = []
    steps = 9 if m.far else 17
    for k in range(steps):
        a = math.pi * k / (steps - 1)
        # Round the bow as a flattened half circle, from the slope of the bulwark on one side to that on the other.
        x, y = math.cos(a), math.sin(a)
        y = 5.6 + 6.3 * y ** 0.82
        places.append((math.copysign(min(4.58, half(y, 11.95, 4.58, 2.7)) if abs(x) > 1e-6 else 0, x), y, 3.16 + 0.035 * (y - 5.6)))
    m.add('trim', pipe(places, 0.52, RUBBER, sides), SOFT if m.far else 60)
    if not m.far:
        def strap(k):
            k.add('trim', lathe([(0.47, -0.17), (0.575, 0), (0.47, 0.17)], 8, STRAP, axis=0), SOFT, casts=False)
        turns = []
        for k in range(2, steps - 1, 2):
            before, at, after = (Vector(places[i]) for i in (k - 1, k, k + 1))
            way = after - before
            turns.append((tuple(at), (0, 0, math.degrees(math.atan2(way.y, way.x)))))
        several(m, 'strap', strap, turns)
    if m.far:
        return
    belt = [4.6, 2.0, -6.0, -10.6, -11.6]
    m.add('trim', strake(belt, lambda y: half(y, *BELT[1:]) + 0.03, 0.92, 1.42, 0.2, RUBBER, slope=0.1), 91)
    m.add('trim', box((7.5, 0.34, 0.6), (0, AFT - 0.10, 1.2), RUBBER), 40)


def house(m):
    """The white house on the deck, its front blue and sloped, with two stripes under the blue."""
    side = [(-4.3, LOW - 0.1), (6.7, LOW - 0.1), (6.7, 3.35), (5.3, 4.30), (3.6, UPPER), (-4.3, UPPER)]
    body = prism(side, -2.75, 2.75, WHITE)
    if not m.far:
        soften(body, 0.16, 2, where=lambda e: abs(e.calc_face_angle(0)) > 0.9 and all(v.co.z > LOW for v in e.verts))
    paint(body, BLUE, lambda p: p.y > 5.35 and p.z > FORE)
    m.add('trim', body, 35)
    # Blue down the sides to the front, with a red and a grey stripe that step down under it.
    for low, high, colour, out in ((0.0, 0, BLUE, 0.022), (0.34, 0.16, RED, 0.026), (0.68, 0.18, GREY, 0.024)):
        if m.far and colour != BLUE:
            continue
        if colour == BLUE:
            shape = [(0.5, UPPER - 0.2), (1.35, 3.62), (6.5, 3.12), (6.62, 3.36), (5.25, 4.24), (3.6, UPPER - 0.2)]
        else:
            edge = [(0.5 - low * 0.75, UPPER - 0.2), (1.35 - low * 0.5, 3.62 - low * 0.9), (6.5, 3.12 - low * 0.9)]
            shape = edge + [(6.5, 3.12 - low * 0.9 + high), (1.35 - low * 0.5 + high * 0.4, 3.62 - low * 0.9 + high), (0.5 - low * 0.75 + high * 1.25, UPPER - 0.2)]
        for s in (1, -1):
            m.add('trim', prism(shape, *sorted((s * 2.7, s * (2.75 + out))), colour), 40, casts=False)
    # The deck above reaches out past the house, with its rail.
    m.add('trim', prism(oval(-3.1, 3.1, -4.5, 4.4, 0.5, 1), UPPER - 0.02, UPPER + 0.14, SHADE, ABOVE), 40)
    if m.far:
        return
    several(m, 'port', lambda k: k.add('glass', pane((0, 0, 0), *FACE, 0.42, 0.42, 0.13, 0.02, GLASS), SOFT), [wall((s * 2.75, y, 2.5), (0, s, 0)) for s in (1, -1) for y in (0.2, 1.5)])
    several(m, 'door', lambda k: (k.add('trim', pane((0, 0, 0), *FACE, 0.86, 1.86, 0.14, 0.035, SHADE), SOFT, casts=False), k.add('glass', pane((0, 0, 0.45), *FACE, 0.34, 0.34, 0.1, 0.05, GLASS), SOFT)),
            [wall((-1.5, -4.3, LOW + 1.1), (1, 0, 0))] + [wall((s * 2.75, -3.3, LOW + 1.1), (0, s, 0)) for s in (1, -1)])
    treads = [(s * 3.25, -3.9 + 3.0 * k / 7, LOW + (UPPER + 0.05 - LOW) * k / 7) for s in (1, -1) for k in range(1, 7)]
    several(m, 'tread', lambda k: k.add('trim', box((0.62, 0.26, 0.05), (0, 0, 0), STEEL), SOFT, casts=False), treads)
    # The stairs from the open deck up to the wheelhouse's, one each side.
    for s in (1, -1):
        foot, head = Vector((s * 3.25, -3.9, LOW)), Vector((s * 3.25, -0.9, UPPER + 0.05))
        for x in (-0.33, 0.33):
            away = Vector((x, 0, 0))
            m.add('trim', bar(foot + away, head + away, 0.06, 0.24, WHITE), SOFT, casts=False)
            m.add('trim', pipe([tuple(p + away + Vector((0, 0, up))) for p, up in ((foot, 0), (foot, 0.95), (head, 0.95), (head, 0))], 0.03, WHITE, 3), SOFT, casts=False)


#: The wheelhouse seen from above: eight sides, the front and the back broader than the corners.
PLAN = [(2.30, -1.5), (2.30, 1.7), (1.25, 3.0), (-1.25, 3.0), (-2.30, 1.7), (-2.30, -1.5), (-1.35, -2.6), (1.35, -2.6)]
FLOOR, WAIST, BROW, ROOF = UPPER + 0.14, UPPER + 0.62, UPPER + 2.42, UPPER + 3.05


def ring(z, out=0.0):
    middle = 0.2
    return [Vector((x + out * x / 2.3, y + out * (y - middle) / 2.8, z)) for x, y in PLAN]


def wheelhouse(m):
    """Glass all round between white posts: the big panes lean out to the top, the small ones over them lean back in."""
    m.add('trim', sweep([ring(FLOOR - 0.05, -0.1), ring(WAIST, 0.0)], WHITE), 30)
    m.add('glass', sweep([ring(WAIST - 0.02, -0.03), ring(BROW, 0.33), ring(ROOF, -0.35)], GLASS), 30)
    m.add('trim', sweep([ring(ROOF - 0.06, -0.25), ring(ROOF + 0.06, -0.25), ring(ROOF + 0.2, -0.6)], WHITE), 30)
    if m.far:
        return
    low, high, top = ring(WAIST, 0.02), ring(BROW, 0.37), ring(ROOF, -0.31)
    for k in range(8):
        m.add('trim', bar(low[k] - Vector((0, 0, 0.04)), high[k], 0.13, 0.13, WHITE), SOFT, casts=False)
        m.add('trim', bar(high[k], top[k], 0.11, 0.11, WHITE), SOFT, casts=False)
        a, b = high[k], high[(k + 1) % 8]
        m.add('trim', bar(a, b, 0.10, 0.12, WHITE), SOFT, casts=False)
    # A post in the middle of the long sides and of the front.
    for k in (0, 2, 4):
        m.add('trim', bar((low[k] + low[(k + 1) % 8]) / 2, (high[k] + high[(k + 1) % 8]) / 2, 0.09, 0.09, WHITE), SOFT, casts=False)


def exhausts(m):
    for s in (1, -1):
        m.add('trim', box((0.95, 1.7, 2.1), (s * 2.1, -3.45, UPPER + 1.05), WHITE), 40)
        m.add('trim', pipe([(s * 2.1, -3.45, UPPER + 2.0), (s * 2.1, -3.55, UPPER + 3.0), (s * 2.1, -4.05, UPPER + 3.95)], 0.27, GREY, 4 if m.far else 8), 50)
        if not m.far:
            m.add('trim', pipe([(s * 2.1, -4.03, UPPER + 3.90), (s * 2.1, -4.09, UPPER + 4.03)], 0.22, BLACK, 6), SOFT)


def mast(m):
    base = ROOF + 0.12
    m.add('trim', sweep([[Vector((x * w, y * w - 0.5, z)) for x, y in ((0.55, -0.7), (0.55, 0.7), (-0.55, 0.7), (-0.55, -0.7))] for z, w in ((base - 0.05, 1.5), (base + 1.0, 0.75))], WHITE), 40)
    m.add('trim', pipe([(0, -0.5, base + 0.9), (0, -0.5, 15.2)], 0.2, WHITE, 4 if m.far else 6), 60)
    if m.far:
        return
    for z, wide in ((base + 2.4, 1.7), (base + 3.9, 1.1), (base + 5.3, 1.7)):
        m.add('trim', box((wide, 0.36, 0.09), (0, -0.5, z), WHITE), SOFT, casts=False)
    several(m, 'lamp', lambda k: k.add('trim', box((0.2, 0.2, 0.28), (0, 0, 0.16), BLACK), SOFT, casts=False), [(x, -0.5, z) for x, z in ((-0.7, base + 2.44), (0.7, base + 2.44), (-0.42, base + 3.94), (0.42, base + 3.94), (0, 15.2))])
    m.add('trim', box((0.3, 0.3, 0.2), (0, 0.42, base + 1.05), WHITE), 40)
    m.add('trim', bar((0, -0.1, base + 0.9), (0, 0.5, base + 0.95), 0.2, 0.1, WHITE), 40)
    m.add('trim', box((1.9, 0.12, 0.15), (0, 0.42, base + 1.24), '#3c62a4'), SOFT)
    for x in (-0.95, 0.95):
        m.add('trim', pipe([(x, -1.2, base), (x, -1.2, base + 4.2 - x)], 0.02, STEEL, 3), SOFT, casts=False)
    for s in (1, -1):
        floodlight(m, (s * 1.0, 1.6, ROOF + 0.26), (0, 1, -0.1))


def fittings(m):
    """The winch on the foredeck, the towing gear aft, and the rail round the deck above."""
    if m.far:
        return
    m.add('trim', box((3.0, 1.5, 1.0), (0, 8.4, FORE + 0.45), STEEL), 40)
    m.add('trim', move(lathe([(0, -1.0), (0.78, -1.0), (0.55, -0.85), (0.55, 0.85), (0.78, 1.0), (0, 1.0)], 10, BLACK, axis=0), (0, 8.4, FORE + 1.15)), 91)
    several(m, 'cheek', lambda k: k.add('trim', prism([(7.75, FORE), (9.05, FORE), (8.7, FORE + 1.55), (8.1, FORE + 1.55)], -0.1, 0.1, WHITE), 40), [(x, 0, 0) for x in (-1.2, 1.2)])
    # The bitt in the bow that the line runs through: two posts and a bar.
    several(m, 'bitt', lambda k: k.add('trim', box((0.3, 0.3, 1.9), (0, 0, 0), BLACK), 40), [(x, 10.3, FORE + 0.9) for x in (-0.6, 0.6)])
    m.add('trim', box((1.75, 0.34, 0.26), (0, 10.3, FORE + 1.62), BLACK), 40)
    # Aft: a low bow of steel over the deck that keeps the line off it, the hook and the bollards.
    m.add('trim', pipe([(-4.2, -7.4, LOW + 0.5), (-3.6, -7.4, LOW + 1.5), (3.6, -7.4, LOW + 1.5), (4.2, -7.4, LOW + 0.5)], 0.11, BLACK, 5), SOFT)
    m.add('trim', box((0.9, 1.3, 0.9), (0, -5.6, LOW + 0.42), BLACK), 40)
    m.add('trim', box((1.8, 1.2, 0.55), (-1.6, -9.4, LOW + 0.25), GREY), 40)
    several(m, 'bitts', lambda k: [k.add('trim', box((0.24, 0.24, 0.75), (0, y, 0.36), BLACK), 40) for y in (-0.35, 0.35)], [(s * 3.7, y, z) for s in (1, -1) for y, z in ((-9.6, LOW), (0.8, LOW))])
    # The rail.
    z = UPPER + 0.12
    path = [(2.98, -0.6), (2.98, 1.8), (2.98, 3.9), (1.2, 4.28), (-1.2, 4.28), (-2.98, 3.9), (-2.98, 1.8), (-2.98, -0.6)]
    back = [(2.98, -4.4), (0, -4.4), (-2.98, -4.4)]
    several(m, 'post', lambda k: k.add('trim', bar((0, 0, -0.03), (0, 0, 1.0), 0.05, 0.05, WHITE, up=(0, 1, 0)), SOFT, casts=False), [(x, y, z) for x, y in path + back])
    for up in (0.52, 1.0):
        for run in (path, back):
            m.add('trim', pipe([(x, y, z + up) for x, y in run], 0.032, WHITE, 3), SOFT, casts=False)
    several(m, 'lifebuoy', buoy, [wall((s * 3.03, 2.85, z + 0.55), (0, s, 0)) for s in (1, -1)])
    m.add('trim', move(lathe([(0, -0.62), (0.28, -0.62), (0.34, -0.5), (0.34, 0.5), (0.28, 0.62), (0, 0.62)], 8, WHITE, axis=1), (2.55, 3.1, z + 0.35)), 91)


def buoy(k):
    """A lifebuoy hung on a rail, with four white bands."""
    rings = []
    for n in range(8):
        a = 2 * math.pi * (n + 0.5) / 8
        way = Vector((math.cos(a), 0, math.sin(a)))
        rings.append([way * 0.42, way * 0.31 - Vector((0, 0.11, 0)), way * 0.20])
    ring_ = sweep(rings, ORANGE, loop=True)
    paint(ring_, WHITE, lambda p: min(abs(p.x), abs(p.z)) < 0.06)
    k.add('trim', ring_, SOFT, casts=False)


def build(m):
    if m.far:
        # Seen from so far, creases are not worth their corners.
        near = m.add
        m.add = lambda part, solid, sharper=40, casts=True: near(part, solid, max(sharper, 91), casts)
    hull(m)
    round_bow(m)
    house(m)
    wheelhouse(m)
    exhausts(m)
    mast(m)
    fittings(m)


make('machine', build, __file__)
