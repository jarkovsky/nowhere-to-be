# A shipping container of forty feet, as they stand in the stacks on the quay in Belfast: a frame of posts and rails with a
# casting at each corner, sides and ends of steel folded up and down, and at one end two doors with their bars. Photographs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/cranes): "boxes1" (a stack three high from the corner, the doors
# of a dozen square on and three whole sides) and "boxes2" (two stacks along a road, yellow, orange, white and dark red).
#
# What was taken from them, a container being 12.2 m by 2.44 m by 2.6 m the world over:
#   the sides   folded steel a hand's depth within the frame; rust that runs down from the top rail and up from the bottom one
#   the doors   two leaves with four level folds each; two bars to a leaf from top to bottom, held by brackets and turned by
#               a handle at a third of the height; small white plates with what it weighs, and a yellow sign
#   the lines   no names: a broad and a narrow upright band, or the small marks at the top right of a side
# The folds are twice as broad as a real one's, so that they can be made out from a car.
#
# One container, drawn a wall at a time, for in a stack most walls are close behind another's and are not drawn. It stands on
# the ground with its middle over the origin and its doors to the front.
#   side, doors, end, roof, floor     its walls, white: the game paints them; `side` is the right one, and the left one too, turned
#                     half round, as is what is on it
#   gear              the bars, the handles and the plates on the doors
#   bands, marks      on a side: two upright bands, and the small marks at its top right
#   rust.a, rust.b, rust.doors     where it has rusted: a side in two ways, and the doors
#   cooler            what a container for cold goods has at the other end instead of `end`: its machine
#   far.side, far.doors and so on     the plain boards they are from far off
#
# X to the right, Y up, Z out of the doors (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, Place, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WIDE, HIGH, LONG = 2.44, 2.6, 12.2
POST, FOOT, HEAD = 0.16, 0.17, 0.13
#: How far behind the frame's face the ridges of the folds lie, and the hollows behind those.
SET, DEEP = 0.014, 0.085
WHITE, FRAME, HOLLOW = '#ffffff', '#f0f0f0', '#e4e4e4'
BAR, PLATE, SIGN = '#b9bcb6', '#e9e6dc', '#d9a83a'
RUST = ['#875640', '#94664b', '#7a5041']
FOLDS = 20

#: The walls, each seen from outside: its middle low down, and how long it is.
WALLS = {
    'side': (Place((WIDE / 2, 0, 0), (0, 0, -1)), LONG),
    'doors': (Place((0, 0, LONG / 2), (1, 0, 0)), WIDE),
    'end': (Place((0, 0, -LONG / 2), (-1, 0, 0)), WIDE),
}


def fold(k):
    """How far out the line of the folded steel is at its `k`th bend."""
    return -SET if k % 2 else -SET - DEEP


def folded(house, place, half, folds, bends, low, high, colour, out=0.0, back=0.14):
    """Steel folded up and down in `folds` folds from -half to half, from the bend bends[0] to bends[1] of it and from `low` to
    `high`, each a height or a function of how far along; `out` in front of where the wall's own is."""
    low, high = (h if callable(h) else (lambda u, h=h: h) for h in (low, high))
    line = [(-half + 2 * half * k / (folds * 2), fold(k) + out) for k in range(bends[0], bends[1] + 1)]
    ring = line + [(line[-1][0], -back), (line[0][0], -back)]
    house.loft([[place(u, h(u), d) for u, d in ring] for h in (low, high)], colour, 20)


def framed(house, place, long, castings=False):
    """The posts at either end of a wall and the rails along its foot and its head, with the castings at the corners."""
    half = long / 2
    for s in (-1, 1):
        u0, u1 = sorted((s * half, s * (half - POST)))
        house.box((u0, 0.0, -0.14), (u1, HIGH, 0.0), FRAME, place)
    house.box((-half + POST, 0.02, -0.14), (half - POST, FOOT, 0.0), FRAME, place)
    house.box((-half + POST, HIGH - HEAD, -0.14), (half - POST, HIGH - 0.01, 0.0), FRAME, place)
    if castings:
        for s in (-1, 1):
            for v in (0.0, HIGH - 0.14):
                u0, u1 = sorted((s * (half + 0.012), s * (half - 0.19)))
                house.box((u0, v - 0.004, -0.2), (u1, v + 0.144, 0.014), HOLLOW, place)
                house.box((s * (half - 0.09) - 0.035, v + 0.035, 0.0), (s * (half - 0.09) + 0.035, v + 0.105, 0.0165), '#6a6a6a', place)


def side(house):
    place, long = WALLS['side']
    framed(house, place, long)
    half = long / 2 - POST + 0.02
    folded(house, place, half, FOLDS, (0, FOLDS * 2), FOOT - 0.03, HIGH - HEAD + 0.03, WHITE)


def end(house):
    place, long = WALLS['end']
    framed(house, place, long, True)
    folded(house, place, long / 2 - POST + 0.02, 4, (0, 8), FOOT - 0.03, HIGH - HEAD + 0.03, WHITE)


BARS = (0.27, 0.8)


def doors(house):
    place, long = WALLS['doors']
    framed(house, place, long, True)
    wide = long / 2 - POST
    for s in (-1, 1):
        # A leaf: flat round its edge, its four folds level.
        u0, u1 = sorted((s * 0.012, s * (wide + 0.01)))
        step = (HIGH - HEAD - FOOT + 0.02) / 9
        line = []
        for k in range(10):
            v = FOOT - 0.01 + step * k
            d = -0.065 if k in (2, 4, 6, 8) else -0.02
            line.append((v, d))
        ring = [(v, d) for v, d in line] + [(HIGH - HEAD + 0.01, -0.14), (FOOT - 0.01, -0.14)]
        house.loft([[place(u, v, d) for v, d in ring] for u in (u0, u1)], WHITE, 20)


def gear(house):
    place, _ = WALLS['doors']
    for s in (-1, 1):
        for at in BARS:
            u = s * at
            house.box((u - 0.022, 0.05, 0.004), (u + 0.022, HIGH - 0.05, 0.046), BAR, place, soft=True)
            # The cams at its ends and the brackets that hold it.
            for v in (0.08, HIGH - 0.16, 0.95, 1.75):
                house.box((u - 0.07, v, -0.02), (u + 0.07, v + 0.08, 0.055), toned(BAR, 0.86), place)
            house.box((min(u, u - s * 0.36), 0.86 + 0.1 * (at > 0.5), 0.03), (max(u, u - s * 0.36), 0.9 + 0.1 * (at > 0.5), 0.07), BAR, place)
    # The plates: what it weighs on the right leaf, the sign on the left.
    for u, v, w, h in ((0.52, 2.1, 0.34, 0.07), (0.52, 1.98, 0.26, 0.06), (0.52, 1.55, 0.3, 0.22), (-0.56, 2.08, 0.2, 0.07), (-0.54, 0.45, 0.24, 0.16)):
        house.box((u - w / 2, v, -0.03), (u + w / 2, v + h, -0.008), PLATE, place)
    house.plate(place, [(-0.66, 1.5), (-0.42, 1.5), (-0.54, 1.72)], -0.03, -0.008, SIGN)


def banded(house):
    """Two upright bands on a side, across its folds as paint is."""
    place, long = WALLS['side']
    half = long / 2 - POST + 0.02
    for start, wide in ((22, 6), (30, 2)):
        for k in range(start, start + wide):
            folded(house, place, half, FOLDS, (k, k + 1), FOOT + 0.02, HIGH - HEAD - 0.02, PLATE, 0.004, 0.13)


def small(house):
    """The marks at the top right of a side: its number, and under it what it may carry."""
    place, long = WALLS['side']
    half = long / 2 - POST + 0.02
    for k, v, h in ((33, 2.14, 0.11), (34, 2.14, 0.11), (35, 2.14, 0.11), (37, 2.14, 0.11), (35, 1.96, 0.08), (36, 1.96, 0.08), (37, 1.96, 0.08)):
        folded(house, place, half, FOLDS, (k, k + 1), v, v + h, PLATE, 0.004, 0.13)


def rusted(house, salt):
    """Rust on a side: down from the top rail, and up from the bottom one, each streak as broad as the face of a fold."""
    place, long = WALLS['side']
    half = long / 2 - POST + 0.02
    for n in range(6):
        k = int(chance(n, salt, 1) * (FOLDS * 2 - 1))
        tall = 0.35 + 1.0 * chance(n, salt, 2)
        tone = RUST[n % 3]
        # Longer on one side of the fold than on the other, as water runs.
        u = -half + half * k / FOLDS
        run = lambda at, u=u: (at - u) / (half / FOLDS) if n % 2 else 1 - (at - u) / (half / FOLDS)  # noqa: E731
        if n % 3 == 2:
            folded(house, place, half, FOLDS, (k, k + 1), FOOT - 0.02, lambda at: FOOT + tall * (0.15 + 0.4 * run(at)), tone, 0.003, 0.13)
        else:
            folded(house, place, half, FOLDS, (k, k + 1), lambda at: HIGH - HEAD - tall * (0.2 + 0.8 * run(at)), HIGH - HEAD + 0.02, tone, 0.003, 0.13)
    for n in range(2):
        u, w = (chance(n, salt, 4) - 0.5) * (long - 2.6), 0.5 + 0.8 * chance(n, salt, 5)
        v = 0.03 if n else HIGH - HEAD + 0.012
        house.box((u - w / 2, v, -0.05), (u + w / 2, v + 0.1, 0.003), RUST[n], place)


def rusty_doors(house):
    place, _ = WALLS['doors']
    for u, v0, v1 in ((-0.93, 0.16, 0.62), (0.08, 0.16, 0.44), (0.94, 0.16, 0.8), (-0.16, 2.2, 2.44)):
        house.box((u - 0.07, v0, -0.05), (u + 0.07, v1, -0.0165), RUST[0], place)
    house.box((-0.9, 0.03, -0.05), (0.1, 0.12, 0.003), RUST[1], place)


def roof(house):
    """The roof, folded across in low folds within its rails."""
    on = Place((0, HIGH, 0), (0, 0, -1), (-1, 0, 0))
    half, across = LONG / 2 - 0.12, WIDE / 2 - 0.1
    count = 11
    line = [(-half + 2 * half * k / (count * 2), -0.016 if k % 2 else -0.045) for k in range(count * 2 + 1)]
    ring = line + [(half, -0.12), (-half, -0.12)]
    house.loft([[on(u, v, d) for u, d in ring] for v in (-across, across)], WHITE, 20)
    for s in (-1, 1):
        a, b = sorted((s * WIDE / 2, s * (WIDE / 2 - 0.11)))
        house.box((-LONG / 2, a, -0.1), (LONG / 2, b, -0.005), FRAME, on)
        a, b = sorted((s * LONG / 2, s * (LONG / 2 - 0.13)))
        house.box((a, -WIDE / 2 + 0.11, -0.1), (b, WIDE / 2 - 0.11, -0.005), FRAME, on)


def floor(house):
    house.box((-WIDE / 2 + 0.01, 0.01, -LONG / 2 + 0.01), (WIDE / 2 - 0.01, 0.12, LONG / 2 - 0.01), HOLLOW)


def cooler(house):
    """The machine of a container for cold goods: a white front with two grilles, a fan behind one of them, and a panel."""
    place, long = WALLS['end']
    half = long / 2
    house.box((-half + 0.01, 0.01, -0.14), (half - 0.01, HIGH - 0.01, -0.03), '#e9e8e2', place)
    for s in (-1, 1):
        u0, u1 = sorted((s * half, s * (half - 0.13)))
        house.box((u0, 0.0, -0.14), (u1, HIGH, 0.0), '#dddcd5', place)
    for u0, v0, u1, v1, tone in ((-0.95, 0.25, 0.95, 1.05, '#3b4144'), (-0.95, 1.85, 0.95, 2.4, '#d3d2cb'), (0.15, 1.15, 0.95, 1.75, '#c3c6c2')):
        house.box((u0, v0, -0.05), (u1, v1, -0.012), tone, place)
    for k in range(5):
        v = 0.36 + 0.145 * k
        house.box((-0.9, v, -0.03), (0.9, v + 0.05, 0.004), '#6a7174', place, soft=True)
    ring = [[place(-0.42 + r * math.cos(math.pi * k / 5), 1.45 + r * math.sin(math.pi * k / 5), d) for k in range(10)] for r, d in ((0.34, -0.05), (0.34, -0.004), (0.3, 0.004))]
    house.loft(ring, '#454c50', 40)
    house.box((0.28, 1.3, -0.03), (0.62, 1.6, 0.0), '#50606a', place)


def board(name, low=0.0, high=HIGH, inside=0.0):
    """The plain shape of a wall: a board as large as it is, as far out as its folds are on the whole."""
    place, long = WALLS[name]
    return lambda house: house.box((-long / 2 + inside, low, -0.14), (long / 2 - inside, high, -0.03), WHITE, place)


def cooler_far(house):
    board('end')(house)
    place, _ = WALLS['end']
    house.box((-0.95, 0.25, -0.1), (0.95, 1.05, -0.01), WHITE, place)
    house.box((-0.74, 1.14, -0.1), (-0.1, 1.76, -0.01), WHITE, place)
    house.box((0.15, 1.15, -0.1), (0.95, 1.75, -0.012), WHITE, place)


def bands_far(house):
    place, long = WALLS['side']
    half = long / 2 - POST + 0.02
    at = lambda k: -half + half * k / FOLDS  # noqa: E731
    for start, wide in ((22, 6), (30, 2)):
        house.box((at(start), FOOT + 0.02, -0.13), (at(start + wide), HIGH - HEAD - 0.02, -0.02), PLATE, place)


PIECES = [
    ('side', side, board('side')), ('doors', doors, board('doors')), ('end', end, board('end')), ('cooler', cooler, cooler_far),
    ('roof', roof, lambda h: h.box((-WIDE / 2, HIGH - 0.1, -LONG / 2), (WIDE / 2, HIGH - 0.012, LONG / 2), WHITE)),
    ('floor', floor, None), ('bands', banded, bands_far),
    ('gear', gear, None), ('marks', small, None), ('rust.a', lambda h: rusted(h, 3), None), ('rust.b', lambda h: rusted(h, 8), None), ('rust.doors', rusty_doors, None),
]

start()
for name, draw, plain in PIECES:
    house = House()
    draw(house)
    near = house.node(name)
    bake_shade([near], floor=False, reach=0.5, darkest=0.72)
    if plain:
        house = House()
        plain(house)
        seen_as([far_node(house, 'far.' + name)], [near])
export('prop', __file__)
