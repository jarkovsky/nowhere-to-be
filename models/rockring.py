# What is left of the walls of a rock castle, on the rim of its rock: four lengths of low broken wall that are laid one
# after another round the top, an end where the wall breaks down to the ground beside the way in, and the stump of a
# round tower, hollow, with one side of it left standing higher.
#
# Traced from the two rock castles of the Bohemian Paradise whose walls still stand on their sandstone:
#   https://commons.wikimedia.org/wiki/File:Frydstejn_-_mladsi_vez.jpg    (the younger tower of Frýdštejn)
#   https://commons.wikimedia.org/wiki/File:Hradby_skalního_hradu_Valečov.JPG    (the walls of Valečov, from below)
# What the photographs give:
#   - both are of the rock's own sandstone in level courses 0.2 m high, grey where the weather is and a warm ochre where
#     a stone is fresher, the joints washed out
#   - the tower's rim is level for a third of the way round; from there a tooth of wall goes up aslant to half as much
#     again and ends upright, and on the other side a second, lower one; its inside is hollow and its wall 1.1 m thick
#   - small square holes, where the scaffold stood, go round it in rows
#   - at its foot the wall spreads and is patched with paler mortar
# The tower there is 7 m across and 11 m high. This is 5.4 m across and its rim 3.4 m up: what the rock's top has room for.
#
# Every piece is a node made about the middle of its foot: X along the wall, Y up, Z out of the ring. The ring is 15.2 m
# in radius and each length a chord of it, its ends cut towards the ring's middle (see models/ringwall.py).
#
# Blender -b --factory-startup -P models/rockring.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House  # noqa: E402
from kit.lakestone import TURN, clear_of, crest, faceted, lump, ragged, scatter, stones, triangles, weather  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WALL, CORE, LINING, DAMP, DARK = '#9d927b', '#a09580', '#978b74', '#87806c', '#3a352d'
STONES = ['#beb39a', '#aa9e86', '#b9a882', '#a59e8d', '#b4a991']
RING, LONG, DOWN = 15.2, 2.96, -0.9

start()
house = House()


def half(y):
    """How thick the wall is to either side of its middle at a height."""
    return 0.55 - 0.05 * max(y, 0.0) + 0.05 * max(-y, 0.0)


def piece(name, x, stations, tops, budget, salt, loose=(), fallen=()):
    """A length of the wall as a node, with the stones left `loose` on it, (how far along, across, how wide, deep, high,
    turned), and those `fallen` beside it, (how far along, how far out, how wide, deep, high, turned)."""
    reach = math.sqrt(RING ** 2 - LONG ** 2 / 4)

    def face(u, y, side, sunk=0.0):
        w = half(y) - sunk if side > 0 else sunk - half(y) if side < 0 else 0.0
        return Vector((x + (u - LONG / 2) * (1 + w / reach), y, w))

    def rubble():
        for n, (u, w, wide, deep, high, turn) in enumerate(fallen):
            lump(house, (x + u - LONG / 2, 0.0, w), wide, deep, high, turn, STONES[(n + salt) % 5], tilt=(0.25, -0.2), sunk=0.5, salt=salt * 7 + n)

    top = crest(stations, tops)
    corners = clear_of(ragged(house, face, stations, [DOWN, 0.0], tops, WALL, CORE, rough=0.12, salt=salt))
    rubble()
    for n, (u, w, wide, deep, high, turn) in enumerate(loose):
        lump(house, face(u, top(u) - 0.12, 0) + Vector((0, 0, w)), wide, deep, high + 0.06, turn, STONES[(n + salt) % 5], tilt=(0.2 - 0.4 * (n % 2), 0.15), salt=salt + n)

    def where(u0, u1, y0, y1):
        return u0 > 0.05 and u1 < LONG - 0.05 and y1 < min(top(u0), top(u1), top((u0 + u1) / 2)) - 0.07 and corners(u0, u1, y0, y1)

    count = (budget - triangles(house)) // 6
    for side in (1, -1):
        stones(house, face, side, scatter(0.0, LONG, 0.03, 2.4, where, rise=(0.2, 0.28), block=(0.36, 0.72), salt=salt * 10 + side)[:count // 2], STONES, salt=salt * 10 + side)
    node = house.node(name, origin=(x, 0, 0))
    bake_shade([node], floor=False, reach=0.9, darkest=0.55)
    weather(node, lambda p: (p.x - x + LONG / 2, p.y), top, DAMP, strength=(0.4, 0.25), salt=salt)
    ragged(house, face, stations, [DOWN], tops, WALL, CORE, rough=0.0)
    rubble()
    far = far_node(house, 'far.' + name, origin=(x, 0, 0))
    seen_as([far], [node])


piece('high', -9.0, [0.0, 0.5, 0.95, 1.6, 2.2, LONG], [1.3, (1.34, 1.62), (1.9, 1.66), 1.5, (1.46, 1.24), 1.3], 470, 1, loose=[(1.85, 0.08, 0.42, 0.34, 0.18, 0.4), (0.3, -0.06, 0.36, 0.3, 0.16, 1.2)])
piece('even', -5.4, [0.0, 0.8, 1.45, 2.3, LONG], [1.3, (1.36, 1.2), 1.26, (1.4, 1.22), 1.3], 450, 2, loose=[(1.1, 0.1, 0.44, 0.32, 0.18, 0.2)])
piece('low', -1.8, [0.0, 0.6, 1.3, 2.05, 2.5, LONG], [1.3, (1.18, 1.0), 0.94, 1.0, (1.06, 1.26), 1.3], 430, 3, loose=[(2.72, 0.05, 0.36, 0.34, 0.16, 0.9)], fallen=[(1.5, -0.95, 0.56, 0.4, 0.24, 0.7)])
piece('gap', 1.8, [0.0, 0.55, 0.9, 1.5, 2.1, 2.45, LONG], [1.3, (1.22, 0.86), 0.66, 0.54, (0.7, 0.96), (1.1, 1.24), 1.3], 390, 4,
      fallen=[(1.2, 1.0, 0.7, 0.46, 0.26, 0.5), (1.9, -1.0, 0.5, 0.42, 0.3, 2.1), (1.5, 0.1, 0.5, 0.4, 0.74, 1.3)])
piece('end', 5.4, [0.0, 0.5, 0.85, 1.35, 1.75, 2.3, LONG], [1.3, (1.42, 1.2), 1.14, (1.0, 0.76), 0.66, (0.5, 0.34), 0.16], 330, 5,
      loose=[(0.3, 0.1, 0.42, 0.34, 0.2, 0.5)], fallen=[(2.5, 0.95, 0.6, 0.44, 0.3, 0.3), (2.75, -0.85, 0.46, 0.4, 0.22, 1.7)])

# --- The tower's stump ---------------------------------------------------------------------------------------------
X, RADIUS, THICK, FLOOR, RIM = 11.0, 2.55, 1.05, 2.3, 3.4
STATIONS = [math.radians(one) for one in (0, 22.5, 45, 67.5, 90, 110, 130, 150, 172.5, 195, 217.5, 240, 262.5, 285, 310, 335)]
TOPS = [RIM, 3.36, (3.42, 3.5), 3.95, (4.3, 4.5), 5.0, 5.5, (5.9, 5.2), (5.0, 4.2), 3.9, (3.8, 4.3), 4.55, (4.3, 3.9), (3.7, 3.45), 3.4, 3.38]


def tower(angle, y, side, sunk=0.0):
    spread = 0.15 * max(0.0, 1 - max(y, 0.0) / 1.1)
    reach = RADIUS + spread - sunk if side > 0 else RADIUS - THICK + sunk if side < 0 else RADIUS - THICK / 2
    return Vector((X + math.sin(angle) * reach, y, math.cos(angle) * reach))


def hole(i, low):
    """One of the square holes the scaffold stood in, in the piece of wall after station `i`."""
    middle = (STATIONS[i] + STATIONS[i + 1]) / 2
    return (i, low, low + 0.22, middle - 0.11 / RADIUS, middle + 0.11 / RADIUS, 0.35, LINING, DARK)


HOLES = [hole(0, 1.5), hole(2, 1.5), hole(4, 1.5), hole(6, 1.5), hole(8, 1.5), hole(10, 1.5), hole(12, 1.5), hole(14, 1.5), hole(5, 3.1), hole(7, 3.1)]
ROWS = [-1.0, 1.1, 2.6, 4.0]
corners = ragged(house, tower, STATIONS, lambda i, side: ROWS if side > 0 else [FLOOR, 4.0], TOPS, WALL, CORE, holes=HOLES, loop=True, floor=CORE,
                 tone=lambda i, low, high, side: LINING if side < 0 else WALL, rough=0.16, salt=11)
corners = clear_of(corners + [(u + TURN, y) for u, y in corners], per=RADIUS)
top = crest(STATIONS + [TURN], TOPS + [TOPS[0]])
for n, (degrees, back, size) in enumerate(((12, 0.5, 0.44), (78, 0.4, 0.4), (122, 0.6, 0.46), (232, 0.5, 0.42), (322, 0.6, 0.4))):
    angle = math.radians(degrees)
    lump(house, (X + math.sin(angle) * (RADIUS - back), top(angle) - 0.16, math.cos(angle) * (RADIUS - back)), size, size * 0.75, 0.3, angle + n, STONES[n], tilt=(0.2, -0.1), sunk=0.1, salt=n)


def open_wall(u0, u1, y0, y1):
    if y1 > min(top(u0), top(u1)) - 0.16 or not corners(u0, u1, y0, y1):
        return False
    return not any(u0 < one[4] + 0.03 and u1 > one[3] - 0.03 and y0 < one[2] + 0.05 and y1 > one[1] - 0.05 for one in HOLES)


count = (2500 - triangles(house)) // 6
stones(house, faceted(tower, STATIONS, loop=True), 1, scatter(0.0, TURN, -0.3, 5.8, open_wall, rise=(0.22, 0.3), block=(0.36, 0.76), per=RADIUS, salt=21)[:count], STONES, per=RADIUS, salt=21)
node = house.node('tower', origin=(X, 0, 0))
bake_shade([node], floor=False, reach=1.2, darkest=0.5)
weather(node, lambda p: ((math.atan2(p.x - X, p.z) % TURN) * RADIUS, p.y), lambda u: top(u / RADIUS), DAMP, strength=(0.4, 0.25), salt=9)
ragged(house, tower, STATIONS, lambda i, side: [-1.0, 1.1] if side > 0 else [FLOOR], TOPS, WALL, CORE, loop=True, floor=CORE,
       tone=lambda i, low, high, side: LINING if side < 0 else WALL, rough=0.0)
far = far_node(house, 'far.tower', origin=(X, 0, 0))
seen_as([far], [node])

# --- The pennant over the tower: a pole stood in its hollow, down through the stone, and a long cloth of red and white with a split end ---------
MAST, TOP = -15.5, 8.5
house.pipe([(MAST, -0.6, 0), (MAST, 5.4, 0.01), (MAST, TOP, 0)], 0.055, '#6b5138', 6)
house.lathe((MAST, TOP - 0.02, 0), [(0.02, -0.03), (0.085, 0.05), (0.07, 0.12), (0.0, 0.16)], '#b9a04f', 6)
for high, low, tone in ((TOP - 0.12, TOP - 0.38, '#efe8d8'), (TOP - 0.38, TOP - 0.64, '#c5422d')):
    rings = []
    for k in range(7):
        t = k / 6
        x, z, narrow = MAST + 0.05 + 1.85 * t, 0.13 * math.sin(t * 6.5) * t ** 0.5, 0.11 * t
        a, b = (high - narrow, low + (0.06 if t > 0.9 else 0.0)) if tone[1] == 'e' else (high - (0.06 if t > 0.9 else 0.0), low + narrow)
        rings.append([Vector((x, a - 0.1 * t, z - 0.012)), Vector((x, a - 0.1 * t, z + 0.012)), Vector((x, b - 0.1 * t, z + 0.012)), Vector((x, b - 0.1 * t, z - 0.012))])
    house.loft(rings, tone, 60)
node = house.node('pennant', origin=(MAST, 0, 0))
bake_shade([node], floor=False, reach=0.3, darkest=0.7)
house.pipe([(MAST, -0.6, 0), (MAST, TOP + 0.1, 0)], 0.07, '#6b5138', 3)
for high, low, tone in ((TOP - 0.14, TOP - 0.38, '#efe8d8'), (TOP - 0.38, TOP - 0.62, '#c5422d')):
    house.loft([[Vector((MAST + x, h - d, z)) for h, z in ((high, -0.02), (high, 0.02), (low, 0.02), (low, -0.02))] for x, d in ((0.05, 0), (1.85, 0.1))], tone)
far = far_node(house, 'far.pennant', origin=(MAST, 0, 0))
seen_as([far], [node])

export('landmark', __file__)
