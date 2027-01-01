# The white wooden church of the Lofoten shore, traced from the chapel at Sildpollnes by the Austnesfjord (1891): white
# upright boards, red sheets on the roofs, a square tower in the middle of its front with a dark spire, a low room to
# either side of the tower, pointed windows along the nave and a canted chancel. Photographs (Wikimedia Commons, kept
# while it was drawn in .probe/refs/hvitkirke): "sildpollnes-front" (square on, the measure for every height),
# "sildpollnes-front34", "sildpollnes-north" (the long side and the chancel), "sildpollnes-evening".
#
# What was taken from them, in metres, a leaf of the door being 2.1 high:
#   the front 8.1 wide, its eaves 2.6 and its ridge 5.15 above the grass; the tower 2.4 wide, flush with the front,
#   7.2 to its eaves, its roof 3.1 wide, flaring at the foot into eight sides, its point at 10.5 and the spike above it
#   the nave's roof parallel to the front's and about 0.9 over it, hanging over little; white boards up the gables
#   on each long side four windows 0.9 wide with a pointed head, one upright bar and one level one where the head
#   begins, and two sloping boards over them as a little roof; one more such window on each side of the chancel
#   the door of two leaves with three panels each, up black steps between iron rails; a board over it, a lamp on that,
#   a square window above; a small window with a board over it on each side of the tower
# What is not as it stands there: the nave is 9.8 long, not the 11 it seems to be, and its windows 2.3 apart and not
# 2.5, for the level ground it gets; the chapel's memorial stone and its flags are left out.
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import banded, blend, lantern, sash, stone_foot  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Place, even_walls, grown, rect, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

FLOOR = 0.3
FRONT = 7.2                                            # the face of the tower and of the front
W, EAVE, RIDGE = 8.1, 3.4, 6.05                        # the nave
Z0, Z1 = -4.4, 5.4
PW, PEAVE, PRIDGE = 7.8, 2.6, 5.15                     # the low front, the same slope
TW, TOWER = 2.4, 7.2
CW, CEAVE, CRIDGE = 6.0, 3.4, 5.3                     # the chancel: straight to CZ, canted to END
CZ, END, CANT = -7.0, -8.4, 1.5
SPIRE = 10.5

WHITE, TRIM, SHADED = '#efebe0', '#f7f4ec', '#e3decf'
# The same white for the front, the tower and the chancel, each a shade of a shade off it, so that each has its own shade.
FACE, STEEPLE, APSE = '#eeebe0', '#efeadf', '#efebdf'
CORNER = '#f6f3eb'                                     # the corner boards, for the same reason
RED = ['#94402f', '#983f33', '#8f3b2e', '#9a4536']
SLATE = ['#3b3d40', '#45474a']
IRON = '#2f3032'
FIELD = ['#8f8577', '#9d9382', '#857b6e', '#a59a87', '#948a7c', '#7c7267']
CORE = toned(FIELD[5], 0.6)


def batten(place, u, v0, v1, shaded):
    """A batten from `v0` to `v1`, with corners half a metre short of its top where that is `shaded` by a roof, so that the
    shade there ends and does not run down the whole of it."""
    rows = [v0, v1] if not shaded or v1 - v0 < 1.0 else [v0, v1 - 0.5, v1]
    house.loft([[place(u - 0.035, v, -0.012), place(u + 0.035, v, -0.012), place(u, v, 0.03)] for v in rows], TRIM, 180)


def battens(place, u0, u1, top, holes=(), pitch=0.34, base=FLOOR - 0.03):
    """A batten over every joint of a boarded wall from `u0` to `u1`, up to `top(u)`, broken at each of `holes`, (u0, v0, u1, v1)."""
    count = max(1, round((u1 - u0) / pitch))
    for k in range(count):
        u = u0 + (u1 - u0) * (k + 0.5) / count
        v, end = base, top(u)
        for a, b, c, d in holes:
            if a - 0.05 < u < c + 0.05 and b < end:
                if b - v > 0.15:
                    batten(place, u, v, b, False)
                v = max(v, d)
        if end - v > 0.15:
            batten(place, u, v, end, True)


SILL, SPRING, APEX, HALF = FLOOR + 0.95, FLOOR + 2.15, FLOOR + 2.66, 0.43


def lancet(place, u, glass):
    """A window with a pointed head: glass in a white casing, its bars, its sill and the two boards over its head."""
    inner = [(u - HALF, SILL), (u + HALF, SILL), (u + HALF, SPRING), (u + HALF * 0.5, SPRING + (APEX - SPRING) * 0.62), (u, APEX),
             (u - HALF * 0.5, SPRING + (APEX - SPRING) * 0.62), (u - HALF, SPRING)]
    outer = grown(inner, 0.09)
    count = len(inner)
    faces = [([place(*at, 0.05) for at in inner], glass), ([place(*at, -0.015) for at in outer], TRIM)]
    for i in range(count):
        j = (i + 1) % count
        faces.append(([place(*outer[i], 0.1), place(*outer[j], 0.1), place(*inner[j], 0.1), place(*inner[i], 0.1)], TRIM))
        faces.append(([place(*outer[i], -0.015), place(*outer[j], -0.015), place(*outer[j], 0.1), place(*outer[i], 0.1)], TRIM))
        faces.append(([place(*inner[i], 0.05), place(*inner[j], 0.05), place(*inner[j], 0.1), place(*inner[i], 0.1)], toned(TRIM, 0.86)))
    house.solid(faces)
    house.bar(place(u, SILL - 0.02, 0.05), place(u, APEX + 0.02, 0.05), place.out, 0.05, 0.035, TRIM)
    house.bar(place(u - HALF - 0.02, SPRING - 0.06, 0.05), place(u + HALF + 0.02, SPRING - 0.06, 0.05), place.out, 0.05, 0.03, TRIM)
    house.sill(place, u - HALF - 0.16, u + HALF + 0.16, SILL - 0.08, 0.16, TRIM, thick=0.06, back=0.0)
    hood(house, place, u)


def hood(to, place, u):
    """The two sloping boards over a window's head."""
    low, high, wide = SPRING + 0.12, APEX + 0.24, HALF + 0.22
    ring = [(u - wide, low), (u, high - 0.07), (u + wide, low), (u + wide, low + 0.07), (u, high), (u - wide, low + 0.07)]
    to.loft([[place(*at, 0.0) for at in ring], [place(*at, 0.19) for at in ring]], SHADED)


#: What a window takes up of the battens.
def taken(u):
    return (u - HALF - 0.12, SILL - 0.15, u + HALF + 0.12, APEX + 0.3)


start()
house = House()

# --- The walls --------------------------------------------------------------------------------------------------------
NAVE = (0.0, (Z0 + Z1) / 2)
PORCH = (0.0, (Z1 - 0.4 + FRONT) / 2)
on = walls(W, Z1 - Z0, *NAVE)
low = walls(PW, FRONT - Z1 + 0.4, *PORCH)
up = walls(TW, TW, 0.0, FRONT + 0.02 - TW / 2)


def nave(to, more=0.0, **how):
    to.gabled(W + more, Z1 - Z0 + more, FLOOR - 0.03, EAVE, RIDGE, WHITE, {}, *NAVE, **how)


def porch(to, more=0.0, **how):
    to.gabled(PW + more, FRONT - Z1 + 0.4 + more, FLOOR - 0.06, PEAVE, PRIDGE, FACE, {}, *PORCH, **how)


def apse(by=0.0, way=0.0):
    """The outline of the chancel, walked with it on the left from its corner at the nave's right: `by` further out."""
    return [(CW / 2 + by, Z0 + 0.3), (CW / 2 + by, CZ - by * 0.4), (CANT + by * 0.5, END - by), (-CANT - by * 0.5, END - by),
            (-CW / 2 - by, CZ - by * 0.4), (-CW / 2 - by, Z0 + 0.3)]


# Rows of corners where the dark at the foot ends and where the shade of the roof begins: the walls between are in the open.
nave(house, levels=(FLOOR + 0.5, EAVE - 0.5))
porch(house, levels=(FLOOR + 0.5, PEAVE - 0.5))
banded(house, apse(), [FLOOR - 0.02, FLOOR + 0.5, CEAVE - 0.5, CEAVE + 0.1], [APSE] * 3)
banded(house, [(-TW / 2, FRONT + 0.02), (TW / 2, FRONT + 0.02), (TW / 2, FRONT + 0.02 - TW), (-TW / 2, FRONT + 0.02 - TW)],
       [FLOOR - 0.09, FLOOR + 0.5, PRIDGE - 0.5, TOWER - 0.6, TOWER], [STEEPLE] * 4)

SLOPE = (RIDGE - EAVE) / (W / 2)
ROWS = [3.95, 1.65, -0.65, -2.95]                      # where the windows stand along the nave
mid = NAVE[1]
battens(on['right'], -(Z1 - Z0) / 2 + 0.1, (Z1 - Z0) / 2 - 0.1, lambda u: EAVE - 0.05, [taken(mid - z) for z in ROWS])
battens(on['left'], -(Z1 - Z0) / 2 + 0.1, (Z1 - Z0) / 2 - 0.1, lambda u: EAVE - 0.05, [taken(z - mid) for z in ROWS])
for z, u in zip(ROWS, range(4)):
    lancet(on['right'], mid - z, PANES[(u * 3) % 4])
    lancet(on['left'], z - mid, PANES[(u * 3 + 1) % 4])
# The gables: what of the nave's stands over the front's roof, and over the chancel's.
for side in (-1, 1):
    battens(on['front'], min(side * TW / 2, side * W / 2) + 0.1, max(side * TW / 2, side * W / 2) - 0.1,
            lambda u: RIDGE - abs(u) * SLOPE, base=PEAVE + 0.2)
    battens(on['back'], min(side * CW / 2, side * W / 2) + 0.06, max(side * CW / 2, side * W / 2) - 0.1, lambda u: RIDGE - abs(u) * SLOPE)
battens(on['back'], -CW / 2, CW / 2, lambda u: RIDGE - abs(u) * SLOPE, base=CEAVE + 0.2)

# The low front: a small window to each side of the tower, a board over each.
LOW = FLOOR + 1.3
for side in (-1, 1):
    battens(low['front'], min(side * TW / 2, side * PW / 2) + 0.06, max(side * TW / 2, side * PW / 2) - 0.1,
            lambda u: PRIDGE - abs(u) * SLOPE, [(side * 2.5 - 0.42, LOW - 0.64, side * 2.5 + 0.42, LOW + 0.68)], base=FLOOR - 0.06)
    sash(house, low['front'], side * 2.5, LOW, 0.55, 0.98, DARK if side < 0 else PANES[2], TRIM, bars=(0, 0), casing=0.08)
    house.sill(low['front'], side * 2.5 - 0.46, side * 2.5 + 0.46, LOW + 0.65, 0.17, TRIM, thick=0.05, back=0.0)
    house.sill(low['front'], side * 2.5 - 0.44, side * 2.5 + 0.44, LOW - 0.57, 0.15, TRIM, thick=0.05, back=0.0)
    wall = low['right' if side > 0 else 'left']
    span = (FRONT - Z1 + 0.4) / 2
    battens(wall, -span + 0.1 if side > 0 else -span + 0.45, span - 0.45 if side > 0 else span - 0.1, lambda u: PEAVE - 0.05, base=FLOOR - 0.06)

# The tower: battens, the window over the door, a louvre on either side.
HIGH = 5.25
for name in ('front', 'back', 'left', 'right'):
    base = {'front': FLOOR - 0.09, 'back': RIDGE - 0.9, 'left': 4.3, 'right': 4.3}[name]
    holes = {'front': [(-0.98, 0.0, 0.98, 2.95), (-0.56, HIGH - 0.68, 0.56, HIGH + 0.74)],
             'back': [], 'left': [(-0.24, 5.85, 0.24, 6.6)], 'right': [(-0.24, 5.85, 0.24, 6.6)]}[name]
    battens(up[name], -TW / 2 + 0.1, TW / 2 - 0.1, lambda u: TOWER - 0.04, holes, pitch=0.3, base=base)
for name in ('left', 'right'):
    house.box((-0.21, 5.88, -0.01), (0.21, 6.57, 0.045), SHADED, up[name])
    for k in range(4):
        house.bar(up[name](-0.17, 5.98 + k * 0.16, 0.045), up[name](0.17, 5.98 + k * 0.16, 0.045), up[name].out, 0.07, 0.03, toned(SHADED, 0.72))
front = up['front']
sash(house, front, 0.0, HIGH, 0.8, 1.05, PANES[1], TRIM, bars=(0, 0), casing=0.09)
house.sill(front, -0.58, 0.58, HIGH + 0.71, 0.18, TRIM, thick=0.055, back=0.0)
house.sill(front, -0.56, 0.56, HIGH - 0.62, 0.16, TRIM, thick=0.055, back=0.0)

# The chancel: the straight sides with a window each, then the canted ones and the end.
ring = apse()
sides = [Place((ring[i][0], 0, ring[i][1]), (ring[i + 1][0] - ring[i][0], 0, ring[i + 1][1] - ring[i][1])) for i in range(5)]
long = [math.dist(ring[i], ring[i + 1]) for i in range(5)]
IN = {0: 1.55, 4: long[4] - 1.55}
for i, wall in enumerate(sides):
    battens(wall, 0.1 if i else 0.35, long[i] - (0.35 if i == 4 else 0.1), lambda u: CEAVE, [taken(IN[i])] if i in IN else [])
    if i in IN:
        lancet(wall, IN[i], PANES[i % 3])

# Corner boards.
CORNERS = [(W / 2, Z1, EAVE), (W / 2, Z0, EAVE), (PW / 2, FRONT, PEAVE), (TW / 2, FRONT + 0.02, TOWER), (TW / 2, FRONT + 0.02 - TW, TOWER)]
for x, z, top in CORNERS:
    for sx in (-1, 1):
        sz = 1 if z > 4.9 else -1
        base = FLOOR - 0.05 if z != FRONT + 0.02 - TW else 4.3
        house.box((min(sx * (x - 0.13), sx * (x + 0.045)), base, min(z - sz * 0.13, z + sz * 0.045)),
                  (max(sx * (x - 0.13), sx * (x + 0.045)), top, max(z - sz * 0.13, z + sz * 0.045)), CORNER, soft=True)

# --- The roofs: red sheets -------------------------------------------------------------------------------------------------


def roofs(to, tones, courses, pieces, near):
    """Puts the three red roofs on the house `to`. Returns the nave's (see gable_roof)."""
    main = to.gable_roof(W, Z1 - Z0, EAVE, RIDGE, tones, courses, *NAVE, over=0.25, ends=0.22, pieces=pieces, thick=0.08, step=0.012, under=SHADED,
                         edge=RED[2], salt=2)
    # The front's: a slope to each side of the tower, which stands in the middle of it.
    fall = math.hypot(PW / 2, PRIDGE - PEAVE)
    for side in (-1, 1):
        down = Vector((side * PW / 2, PEAVE - PRIDGE, 0)) / fall
        x0 = TW / 2 - 0.02
        to.slope((side * x0, PRIDGE - x0 * (PRIDGE - PEAVE) / (PW / 2), Z1 + 0.02), (0, 0, 1), down, FRONT - Z1 + 0.2, (PW / 2 + 0.28 - x0) * fall / (PW / 2),
                 tones, 1, 2 if near else 1, 0.08, 0.012, SHADED, RED[2], 5 + side)
    # The chancel's: two slopes and three hips that meet where the ridge ends, as one shell with its boards under it.
    rim = apse(0.28)
    rim[0] = (rim[0][0], Z0)
    rim[5] = (rim[5][0], Z0)
    drop = CEAVE - 0.28 * (CRIDGE - CEAVE) / (CW / 2)
    peak, back = Vector((0, CRIDGE, CZ + 0.35)), Vector((0, CRIDGE, Z0))
    under = [Vector((x, drop, z)) for x, z in rim]
    lift = Vector((0, 0.1, 0))
    over = [at + lift for at in under]
    red = [tones[k % len(tones)] for k in range(5)]
    faces = [([over[0], over[1], peak + lift, back + lift], red[0]), ([over[1], over[2], peak + lift], red[1]), ([over[2], over[3], peak + lift], red[2]),
             ([over[3], over[4], peak + lift], red[3]), ([over[4], over[5], back + lift, peak + lift], red[0]),
             (under, SHADED), ([under[5], under[0], over[0], back + lift, over[5]], SHADED)]
    for i in range(5):
        faces.append(([under[i], under[i + 1], over[i + 1], over[i]], RED[2]))
    to.solid(faces)
    return main


main = roofs(house, RED, 2, 10, True)
house.ridge_cap(main, RED[2], wide=0.3, thick=0.03)
house.barge(main, TRIM, high=0.24, thick=0.045, up=0.02)


def verges(to):
    """The boards along the front's two roofs, on the house `to`."""
    steep = (PRIDGE - PEAVE) / (PW / 2)
    for side in (-1, 1):
        ring = [(side * x, PRIDGE - x * steep + by) for x, by in ((TW / 2 - 0.02, -0.12), (PW / 2 + 0.28, -0.12), (PW / 2 + 0.28, 0.13), (TW / 2 - 0.02, 0.13))]
        to.loft([[(x, y, z) for x, y in ring] for z in (FRONT + 0.2, FRONT + 0.255)], TRIM)


verges(house)
for x in (-1, 1):
    house.gutter((x * (W / 2 + 0.27), EAVE - 0.16, Z0 - 0.15), (x * (W / 2 + 0.27), EAVE - 0.16, Z1 + 0.12), (x, 0, 0), SHADED, 0.06)
    # A downpipe at the front corner of the nave, which the front's roof ends against.
    house.pipe([(x * (W / 2 + 0.26), EAVE - 0.2, Z1 - 0.3), (x * (W / 2 + 0.09), EAVE - 0.42, Z1 - 0.3), (x * (W / 2 + 0.09), 0.12, Z1 - 0.3)], 0.04, SHADED)
# The hips and the ridge of the chancel.
for x, z in ((CW / 2 + 0.28, CZ - 0.11), (CANT + 0.14, END - 0.28), (-CANT - 0.14, END - 0.28), (-CW / 2 - 0.28, CZ - 0.11)):
    house.beam((0, CRIDGE + 0.1, CZ + 0.35), (x, CEAVE - 0.08, z), 0.12, 0.03, toned(RED[1], 1.1), soft=False)
house.beam((0, CRIDGE + 0.1, CZ + 0.3), (0, CRIDGE + 0.1, Z0 - 0.02), 0.2, 0.05, RED[2])

# --- The spire ---------------------------------------------------------------------------------------------------------------
MID = FRONT + 0.02 - TW / 2


def spire(to, cornice):
    """The tower's roof on the house `to`: flaring from a square with its corners hardly cut into eight sides, up to a point."""
    def octagon(half, cut, y):
        inner = half * (1 - cut)
        return [Vector((x, y, MID + z)) for x, z in ((-inner, half), (inner, half), (half, inner), (half, -inner), (inner, -half), (-inner, -half),
                                                     (-half, -inner), (-half, inner))]
    rings = [octagon(1.56, 0.03, TOWER + 0.02), octagon(1.56, 0.03, TOWER + 0.09), octagon(0.72, 0.5, TOWER + 0.66), octagon(0.035, 0.586, SPIRE)]
    to.loft(rings, [SLATE[0], SLATE[1]] * 4)
    if cornice:
        to.box((-1.5, TOWER - 0.1, MID - 1.5), (1.5, TOWER + 0.03, MID + 1.5), TRIM)


spire(house, True)
# The spike, a ball under it, and its four scrolls of iron.
house.lathe((0, SPIRE - 0.15, MID), [(0.04, 0), (0.035, 0.28), (0.075, 0.36), (0.035, 0.44), (0.022, 0.5), (0.012, 1.75)], IRON, sides=5)
for k in range(4):
    a = math.pi / 2 * k
    x, z = math.cos(a), math.sin(a)
    points = [(0.01, 0.5), (0.13, 0.46), (0.17, 0.56), (0.07, 0.72), (0.0, 0.78)]
    house.pipe([(x * r, SPIRE - 0.15 + h, MID + z * r) for r, h in points], 0.013, IRON, sides=3)

# --- The door, the steps, the lamp ------------------------------------------------------------------------------------------------
SILLY = FLOOR + 0.2
for side in (-1, 1):
    place = front.moved(side * 0.415, 0, 0)
    house.box((-0.405, SILLY, -0.01), (0.405, SILLY + 2.1, 0.06), TRIM, place, soft=True)
    for v0, v1 in ((0.16, 0.66), (0.8, 1.06), (1.2, 1.94)):
        a, b = rect(-0.27, SILLY + v0, 0.27, SILLY + v1), rect(-0.22, SILLY + v0 + 0.05, 0.22, SILLY + v1 - 0.05)
        house.loft([[place(*at, 0.05) for at in a], [place(*at, 0.085) for at in b]], SHADED, ends=toned(SHADED, 0.93))
house.box((0.06, SILLY + 0.95, 0.055), (0.1, SILLY + 1.13, 0.11), IRON, front, soft=True)
for side in (-1, 1):
    house.box((min(side * 0.83, side * 0.95), SILLY - 0.02, -0.01), (max(side * 0.83, side * 0.95), SILLY + 2.2, 0.09), TRIM, front, soft=True)
house.box((-0.95, SILLY + 2.11, -0.01), (0.95, SILLY + 2.22, 0.085), TRIM, front, soft=True)
house.sill(front, -1.02, 1.02, SILLY + 2.3, 0.22, TRIM, thick=0.06, back=0.0)
lantern(house, front, 0.0, SILLY + 2.72, IRON)


def steps(to, soft=True):
    """The landing before the door and the two steps down from it, on the house `to`."""
    to.box((-1.0, SILLY - 0.1, FRONT), (1.0, SILLY - 0.03, FRONT + 0.75), IRON, soft=soft)
    for k in (1, 2):
        to.box((-1.0, SILLY - 0.1 - k * 0.15, FRONT + 0.72 + (k - 1) * 0.28), (1.0, SILLY - 0.04 - k * 0.15, FRONT + 0.75 + k * 0.28), IRON, soft=soft)
    for side in (-1, 1):
        to.beam((side * 0.94, -0.4, FRONT + 0.68), (side * 0.94, SILLY - 0.05, FRONT + 0.68), 0.07, 0.07, IRON, up=(0, 0, 1))
        to.beam((side * 0.94, SILLY - 0.14, FRONT + 0.55), (side * 0.94, -0.04, FRONT + 1.36), 0.05, 0.13, IRON)
        to.beam((side * 0.94, -0.4, FRONT + 1.24), (side * 0.94, 0.1, FRONT + 1.24), 0.06, 0.06, IRON, up=(0, 0, 1))


steps(house)
for side in (-1, 1):
    x = side * 0.94
    top = [(x, SILLY + 0.86, FRONT + 0.03), (x, SILLY + 0.86, FRONT + 0.7), (x, SILLY + 0.44, FRONT + 1.3)]
    house.pipe(top, 0.022, IRON, sides=5)
    for z, foot, head in ((0.12, -0.05, 0.86), (0.28, -0.05, 0.86), (0.48, -0.05, 0.86), (0.7, -0.05, 0.86), (0.9, -0.24, 0.73), (1.08, -0.35, 0.6), (1.28, -0.45, 0.46)):
        house.beam((x, SILLY + foot, FRONT + z), (x, SILLY + head, FRONT + z), 0.022, 0.022, IRON, up=(0, 0, 1))

# --- The footing: low under the nave, and the rubble base under the chancel, where the ground falls away ------------------------------
FOOT = [(-PW / 2, FRONT), (PW / 2, FRONT), (PW / 2, Z1), (W / 2, Z1), (W / 2, Z0), (CW / 2, Z0), (CW / 2, CZ), (CANT, END), (-CANT, END), (-CW / 2, CZ),
        (-CW / 2, Z0), (-W / 2, Z0), (-W / 2, Z1), (-PW / 2, Z1)]
banded(house, grown(FOOT[::-1], -0.02), [-1.3, FLOOR - 0.01], [CORE])
stone_foot(house, FOOT, FLOOR - 0.015, lambda i: [0.42, 0.45] if 4 < i < 11 or i in (5, 9) else [0.5], FIELD, salt=3, size=0.85, pairs=0.35, out=0.05)

church = house.node('church')
bake_shade([church], reach=1.2, darkest=0.5)
# The walls by their height alone: their corners are inside the corner boards, where it is dark.
for colour, low, eave, more in ((WHITE, FLOOR, EAVE, [(RIDGE, 0.84)]), (FACE, FLOOR, PEAVE, [(PRIDGE, 0.88)]), (STEEPLE, FLOOR, TOWER, []),
                                (APSE, FLOOR, CEAVE, [])):
    even_walls(church, colour, [(low - 0.1, 0.82), (low + 0.5, 1.0), (eave - 0.5, 1.0), (eave, 0.8), *more])
even_walls(church, CORNER, [(FLOOR - 0.1, 0.86), (TOWER, 0.96)])
darken_low(church, 0.3, 1.4, 0.06)

# --- From far away ---------------------------------------------------------------------------------------------------------------------
simple = House()
nave(simple, 0.05, levels=(EAVE - 0.7, EAVE - 0.35))
porch(simple, 0.05, levels=(PEAVE - 0.6, PEAVE - 0.3))
banded(simple, apse(0.025), [FLOOR - 0.02, CEAVE - 0.6, CEAVE - 0.3, CEAVE + 0.1], [WHITE] * 3)
half = TW / 2 + 0.025
banded(simple, [(-half, MID + half), (half, MID + half), (half, MID - half), (-half, MID - half)], [FLOOR - 0.09, 3.0, TOWER - 0.6, TOWER - 0.3, TOWER], [WHITE] * 4)
cover = roofs(simple, [blend(RED)], 1, 1, False)
spire(simple, True)
verges(simple)
simple.barge(cover, TRIM, high=0.24, thick=0.045, up=0.02)
simple.lathe((0, SPIRE - 0.15, MID), [(0.05, 0), (0.05, 0.4), (0.012, 1.75)], IRON, sides=3)
banded(simple, grown(FOOT[::-1], 0.05), [-1.3, -0.5, -0.1, FLOOR], [CORE, blend(FIELD), blend(FIELD)])
simple.box((-0.83, SILLY, -0.01), (0.83, SILLY + 2.1, 0.07), TRIM, front)
steps(simple, False)
seen_as([far_node(simple, 'far')], [church], reach=1.0)

export('landmark', __file__)
