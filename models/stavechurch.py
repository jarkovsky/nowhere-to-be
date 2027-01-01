# The stave church above the fjord village, traced from the one at Borgund in Lærdal, built about 1180 and
# standing as it was: tarred pine under shingles, roof over roof. Photographs (Wikimedia Commons, kept while it
# was drawn in .probe/refs/stavechurch): "Borgund Stave Church in Lærdalen, 2013 June" (from the south-west),
# "Borgund stavkyrkje 2022c" (from the south-east), "Borgund Stavkyrkje 01" (the west front),
# "Norway-Drone-20160727-0022" (from above), "Borgund stavkirke 2016" (the turret), "Borgund stave church exterior
# 20230926-2" (a dragon's head).
#
# What was taken from them, in metres, a grown person reaching the eaves of the gallery:
#   the gallery's eaves 1.75, the roof over the gallery up to 3.7, the roof over the aisles 3.85 to 5.85,
#   the nave's walls to 7.3 and its ridge 10.6, the tip of the spire 17.5: the ridge is six times the gallery's
#   eaves, and the turret stands a little more than the length of the ridge over it
#   the nave's raised middle 4.0 by 5.4, the aisles 1.2 wide round it, the gallery 1.0 round those: 8.4 by 9.7
#   the chancel 2.5 wide, its ridge 8.9; the apse a round tower behind it, its cap at 8.1
#   every roof at 51 to 59 degrees; 16.9 long with its porches, 10.0 wide
#   its shingles weathered grey and lighter than the tarred walls between the roofs; a footing of field stones
#
#   church           all of it. Its front is the west door; the south door, the one most seen, is on its right
#
# X to the right as you stand in front of the west door, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import arc, banded, blend, clad, cross, far_node, moved, planks, rise, seen_as, skirt, stone_foot  # noqa: E402
from kit.grand import block, disc, edges_of  # noqa: E402
from kit.house import PANES, House, Opening, Place, rect, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: Shingles weather grey, and the tarred walls under them stay dark: a step apart, to tell roof from wall by.
SHINGLES = ['#786d60', '#827668', '#6e6458', '#8a7d6d']
WORN = ['#63432e', '#6c4a33', '#5a3c29']
BOARDS = ['#6e482c', '#784f31', '#624027']
TAR, TRIM, UNDER = '#463428', '#3a2b22', '#2e221a'
DOOR, PORTAL, IRON = '#7d5230', '#5a3b25', '#2b2724'
#: The field stones of its footing: warm, no two alike.
FIELD = ['#b5aa97', '#c4b79e', '#a59985', '#b09f87', '#bdb3a1', '#978a78']

FLOOR = 0.35
#: The eaves and the top of the roof over the gallery, and of the one over the aisles.
E1, H1, E2, H2 = 1.75, 3.7, 3.85, 5.85
#: Half the width and the length of the nave's raised middle, where its walls end and its ridge; the same of the aisles round it.
NAVE, LONG, WALL, RIDGE = 2.0, 2.7, 7.3, 10.6
AISLE, FRONT = 3.2, 3.85
#: Half the width of the chancel, its walls and its ridge, where it ends, and the middle and the radius of the apse behind it.
CHOIR, CHOIR_WALL, CHOIR_RIDGE, CHOIR_END, APSE, ROUND = 1.25, 6.9, 8.9, -6.45, -7.2, 1.95
RAIL, POSTS, PLATE = 1.15, 1.26, 1.95

start()
house = House()

# --- The plan: the walls of the aisles and the apse, which the gallery goes round -----------------------------
AISLES = ([(-AISLE, FRONT), (AISLE, FRONT), (AISLE, -FRONT), (ROUND, -FRONT)] + arc((0, APSE), ROUND, 0, -180, 8)
          + [(-ROUND, -FRONT), (-AISLE, -FRONT)])
#: Which of its walls are round the apse, and those of the chancel with them: there the gallery is wider.
BENT = range(4, 12)
EAST = range(3, 13)
MIDDLE = [(-NAVE, LONG), (NAVE, LONG), (NAVE, -LONG), (CHOIR, -LONG), (CHOIR, CHOIR_END), (-CHOIR, CHOIR_END), (-CHOIR, -LONG),
          (-NAVE, -LONG)]
GALLERY = moved(AISLES, [1.2 if i in EAST else 1.0 for i in range(15)])
#: Where the two doors are, along the west wall and along the south one.
WEST, SOUTH = 0.0, 0.4

# The footing: field stones laid dry round a dark core, but not where the two porches' steps stand against it.
FOOT = moved(GALLERY, 0.12)
block(house, FOOT, -1.4, FLOOR, toned(FIELD[5], 0.6), roof=FIELD[2])
stone_foot(house, FOOT, FLOOR - 0.005, [0.55], FIELD, salt=3, size=0.8, pairs=0.22,
           clear=[(WEST, FRONT + 1.12, 1.25), (AISLE + 1.12, SOUTH, 1.15)])


def door(u):
    return Opening(rect(u - 0.5, FLOOR, u + 0.5, 2.25), [
        (0.3, 0, PORTAL), (0.3, 0.07, PORTAL), (0.06, 0.07, PORTAL), (0.06, -0.05, PORTAL), (0, -0.05, DOOR)], DOOR, foot=False)


block(house, AISLES, FLOOR - 0.05, 4.5, TAR, {0: [door(AISLE + WEST)], 1: [door(FRONT - SOUTH)]})
west, south = edges_of(AISLES)[0][0], edges_of(AISLES)[1][0]
for place, u in ((west, AISLE + WEST), (south, FRONT - SOUTH)):
    for v in (0.85, 1.75):
        house.bar(place(u - 0.44, v, -0.05), place(u + 0.3, v, -0.05), place.out, 0.07, 0.03, IRON)

# --- The gallery: boards below, a row of small posts under the eaves, and nothing but boards round the apse ----
for i, (place, length) in enumerate(edges_of(GALLERY)):
    if i in BENT:
        planks(house, place, 0, length, FLOOR, PLATE + 0.3, BOARDS, wide=0.62, salt=i)
        house.bar(place(0, FLOOR, 0.0), place(0, PLATE + 0.3, 0.0), place.out, 0.16, 0.07, TRIM)
        continue
    gap = {0: (length / 2 + WEST, 1.05), 1: (FRONT + 1.0 - SOUTH, 0.95)}.get(i)
    spans = [(0.1, gap[0] - gap[1]), (gap[0] + gap[1], length - 0.1)] if gap else [(0.1, length - 0.1)]
    for a, b in spans:
        planks(house, place, a, b, FLOOR, RAIL, BOARDS, wide=0.6, salt=i)
        house.box((a, RAIL, -0.1), (b, POSTS, 0.06), TRIM, place, soft=True)
        count = max(1, round((b - a) / 0.78))
        for k in range(1, count):
            u = a + (b - a) * k / count
            house.loft([[place(u + side, v, d) for side, d in ((-0.06, -0.07), (0.06, -0.07), (0, 0.04))] for v in (POSTS, PLATE)], TAR, 180)
    house.box((0, PLATE, -0.14), (length, PLATE + 0.31, 0.05), TRIM, place, soft=True)
    # A stout post at each corner and beside each door.
    for u in [0.0] + ([gap[0] - gap[1], gap[0] + gap[1]] if gap else []):
        house.box((u - 0.11, FLOOR, -0.13), (u + 0.11, PLATE + 0.02, 0.09), TRIM, place, soft=True)

# --- The roof over the gallery, and the one over the aisles ----------------------------------------------------
eaves = moved(AISLES, [1.75 if i in EAST else 1.45 for i in range(15)])
skirt(house, eaves, AISLES, rise(E1, H1, 6), SHINGLES, [2, 2, 1, 1] + [1] * 8 + [1, 1, 2], step=0.045, under=UNDER,
      edge=toned(SHINGLES[2], 0.8), salt=1, crease=33)
for i in (0, 1, 2, 14):
    house.beam((eaves[i][0], E1 + 0.1, eaves[i][1]), (AISLES[i][0], H1 + 0.08, AISLES[i][1]), 0.16, 0.09, TRIM)
higher = moved(MIDDLE, [1.55, AISLE - NAVE + 0.4, 1.55, ROUND - CHOIR + 0.1, 0.06, ROUND - CHOIR + 0.1, 1.55, AISLE - NAVE + 0.4])
skirt(house, higher, MIDDLE, rise(E2, H2, 6), SHINGLES, [2, 2, 1, 1, 1, 1, 1, 2], step=0.045, under=UNDER, edge=toned(SHINGLES[2], 0.8),
      salt=2, crease=33)
for i in (0, 1, 2, 7):
    house.beam((higher[i][0], E2 + 0.1, higher[i][1]), (MIDDLE[i][0], H2 + 0.08, MIDDLE[i][1]), 0.16, 0.09, TRIM)

# --- The nave's raised middle: shingled walls, a steep roof, a comb along its ridge and a dragon at each end ---
on = house.gabled(NAVE * 2, LONG * 2, 5.0, WALL, RIDGE, TAR, {})
UP = [H2, 6.35, 6.85, WALL]


def gable(half, wall, ridge):
    return lambda v: half - 0.02 if v <= wall else (half - 0.02) * (ridge - v) / (ridge - wall)


clad(house, on['front'], gable(NAVE, WALL, RIDGE), UP + [7.96, 8.62, 9.28, 9.94, RIDGE], WORN, salt=1)
clad(house, on['back'], gable(NAVE, WALL, RIDGE), [WALL, 7.96, 8.62, 9.28, 9.94, RIDGE], WORN, salt=2)
for name in ('right', 'left'):
    clad(house, on[name], lambda v: LONG - 0.02, UP, WORN, salt=3 + (name == 'left'))
    # The small round holes that let the light out, high under the eaves.
    for k, u in enumerate((-1.6, 0.0, 1.6)):
        disc(house, on[name].moved(u, 6.27), 0.16, 0.03, 0.085, TRIM, 6, face=PANES[(k + (name == 'left')) % 4], crease=70)

roof = house.gable_roof(NAVE * 2, LONG * 2, WALL, RIDGE, SHINGLES, 10, over=0.4, ends=0.32, pieces=2, thick=0.1, step=0.045, under=UNDER,
                        edge=toned(SHINGLES[2], 0.8), salt=3)
house.barge(roof, TRIM, high=0.26, thick=0.06, up=0.04)
house.ridge_cap(roof, TRIM, wide=0.2, thick=0.05)
CREST = RIDGE + roof['top'] + 0.06

#: A dragon's head from the side: its neck from the ridge, its lower jaw, its mouth, the snout curling up, its brow and its ear.
DRAGON = [(-0.1, -0.3), (0.16, -0.3), (0.2, 0.3), (0.3, 0.7), (0.46, 0.98), (0.64, 1.07), (0.98, 1.12), (0.96, 1.22), (0.68, 1.25),
          (0.98, 1.4), (1.16, 1.56), (1.2, 1.74), (1.08, 1.64), (0.86, 1.54), (0.62, 1.54), (0.5, 1.7), (0.4, 1.5), (0.26, 1.14),
          (0.08, 0.74), (0.0, 0.3)]
SMALL = [(-0.1, -0.3), (0.16, -0.3), (0.26, 0.6), (0.5, 1.0), (0.98, 1.12), (0.68, 1.25), (1.16, 1.56), (1.2, 1.74), (0.62, 1.54),
         (0.5, 1.7), (0.3, 1.2), (0.0, 0.3)]


def dragon(x, y, z, way, size=1.0):
    """A dragon's head on the end of a ridge at `z`, rearing out along Z the `way` given."""
    place = Place((x, y, z), (0, 0, way))
    house.plate(place, [(u * size, v * size) for u, v in (DRAGON if size == 1 else SMALL)], -0.05, 0.05, TRIM, crease=50)


def comb(z0, z1, y, teeth):
    """The carved comb that stands along a ridge."""
    place = Place((0, y, z0), (0, 0, 1))
    length = z1 - z0
    top = [(length * k / teeth, 0.24 if k % 2 else 0.13) for k in range(teeth, -1, -1)]
    house.plate(place, [(0, -0.06), (length, -0.06)] + top, -0.03, 0.03, TRIM, crease=50)


for way in (-1, 1):
    dragon(0, CREST - 0.05, way * 2.85, way)
    comb(*sorted((way * 1.2, way * 2.75)), CREST, 6)

# Over the west door, high in the gable, a little window under a roof of its own.
house.plate(on['front'], rect(-0.24, 6.75, 0.24, 7.25), 0.05, 0.3, TAR, face=PANES[1])
house.gable_roof(0.62, 0.34, 7.25, 7.7, SHINGLES, 2, z=2.87, over=0.12, ends=0, front=0.1, pieces=1, thick=0.05, step=0.03, under=UNDER)

# --- The chancel, lower and narrower, with a cross on its gable -------------------------------------------------
choir = house.gabled(CHOIR * 2, 3.95, 5.0, CHOIR_WALL, CHOIR_RIDGE, TAR, {}, z=CHOIR_END + 1.975)
clad(house, choir['back'], gable(CHOIR, CHOIR_WALL, CHOIR_RIDGE), [6.4, CHOIR_WALL, 7.55, 8.2, CHOIR_RIDGE], WORN, salt=5)
for name in ('right', 'left'):
    clad(house, choir[name], lambda v: 1.95, [H2, 6.4, CHOIR_WALL], WORN, salt=6 + (name == 'left'))
low = house.gable_roof(CHOIR * 2, 3.95, CHOIR_WALL, CHOIR_RIDGE, SHINGLES, 6, z=CHOIR_END + 1.975, over=0.35, ends=0.3, front=0, pieces=1,
                       thick=0.09, step=0.045, under=UNDER, edge=toned(SHINGLES[2], 0.8), salt=4)
house.barge(low, TRIM, high=0.22, thick=0.06, up=0.04)
house.ridge_cap(low, TRIM, wide=0.18, thick=0.05)
cross(house, (0, CHOIR_RIDGE + low['top'], CHOIR_END - 0.24), 0.75, 0.24, TRIM)

# --- The apse: a round tower behind the chancel, its roof in two tiers and a cap -------------------------------
def courses(r0, y0, r1, y1, count, swell=0.0):
    """The profile of a round roof laid in courses, from its eaves in to its top."""
    out = [(r0, y0 - 0.08, UNDER)]
    for k in range(count):
        t0, t1 = k / count, (k + 1) / count
        out.append((r0 + (r1 - r0) * t0 + swell * (t0 * (1 - t0)) * 4, y0 + (y1 - y0) * t0 + 0.05))
        out.append((r0 + (r1 - r0) * t1 + swell * (t1 * (1 - t1)) * 4, y0 + (y1 - y0) * t1))
    return out


house.lathe((0, 0, APSE), courses(ROUND + 0.12, E2, 1.12, 6.0, 5, swell=0.12), SHINGLES[0], 10, 40, tones=SHINGLES)
house.lathe((0, 0, APSE), [(1.1, 5.8), (1.06, 6.88)], WORN[0], 10, 40)
house.lathe((0, 0, APSE), courses(1.27, 6.82, 0.08, 8.1, 3, swell=0.08), SHINGLES[0], 10, 40, tones=SHINGLES)
cross(house, (0, 8.1, APSE), 0.72, 0.23, TRIM)

# --- The turret astride the ridge: a carved box, a roof with two more dragons, and a spire in two steps --------
house.gabled(1.34, 1.78, 9.3, 11.14, 12.68, WORN[0], {})
for x in (-0.7, 0.7):
    for z in (-0.92, 0.92):
        house.box((x - 0.08, 9.0, z - 0.08), (x + 0.08, 11.17, z + 0.08), TRIM, soft=True)
cap = house.gable_roof(1.4, 1.84, 11.15, 12.7, SHINGLES, 4, over=0.3, ends=0.3, pieces=1, thick=0.07, step=0.045, under=UNDER,
                       edge=toned(SHINGLES[2], 0.8), salt=6)
house.barge(cap, TRIM, high=0.18, thick=0.05, up=0.03)
for way in (-1, 1):
    dragon(0, 12.7 + cap['top'], way * 1.02, way, 0.7)


def square(half):
    return [(-half, half), (half, half), (half, -half), (-half, -half)]


house.box((-0.31, 11.8, -0.31), (0.31, 13.25, 0.31), WORN[1])
skirt(house, square(0.74), square(0.3), rise(13.2, 14.3, 3, bell=0.12), SHINGLES, flat=True, under=UNDER, salt=7)
house.box((-0.25, 14.2, -0.25), (0.25, 14.75, 0.25), WORN[0])
skirt(house, square(0.47), square(0.07), rise(14.7, 15.9, 3, bell=0.12), SHINGLES, flat=True, under=UNDER, salt=8)
house.lathe((0, 15.82, 0), [(0.075, 0), (0.06, 0.55), (0.11, 0.62), (0.05, 0.72), (0.035, 1.45), (0.075, 1.52), (0.0, 1.68)], TRIM, 4, 40)

# --- The two porches, each with a gable of its own in the roof above it ------------------------------------------
def porch(x, z, axis):
    """The porch at a door: `x`, `z` the middle of the gallery's wall there, its ridge along `axis`."""
    out = (0, 0, 1) if axis == 'z' else (1, 0, 0)
    front = Place((x + out[0] * 0.6, 0, z + out[2] * 0.6), (1, 0, 0) if axis == 'z' else (0, 0, -1))
    half = 1.05 if axis == 'z' else 0.95
    # Two slabs of stone for steps, two posts out in front and a beam across them.
    # Neither's top nor foot is level with the footing's, nor one's side in the other's.
    house.box((-half - 0.2, -1.37, -0.7), (half + 0.2, FLOOR - 0.012, 0.16), FIELD[0], front, top=FIELD[1])
    house.box((-half + 0.1, -1.34, 0.1), (half - 0.1, 0.17, 0.5), FIELD[3], front, top=FIELD[1])
    for side in (-1, 1):
        house.box((side * (half - 0.1) - 0.09, FLOOR, -0.09), (side * (half - 0.1) + 0.09, 2.1, 0.09), TRIM, front, soft=True)
    house.box((-half - 0.05, 2.0, -0.08), (half + 0.05, 2.18, 0.08), TRIM, front)
    middle = dict(x=x + out[0] * -0.1, z=z + out[2] * -0.1)
    lower = house.gable_roof(half * 2, 1.8, 2.1, 3.6, SHINGLES, 3, over=0.2, ends=0, front=0.25, axis=axis, pieces=1, thick=0.08,
                             step=0.045, under=UNDER, edge=toned(SHINGLES[2], 0.8), salt=9, **middle)
    house.barge(lower, TRIM, high=0.2, thick=0.06, up=0.04, back=False)
    house.plate(front, [(-half, 2.14), (half, 2.14), (0, 3.6)], -0.02, 0.05, TAR)
    for side in (-1, 1):
        house.bar(front(side * half * 0.62, 2.18, 0.05), front(-side * half * 0.3, 3.08, 0.05), front.out, 0.07, 0.03, WORN[1])
    top = front(0, 3.6 + lower['top'], 0.32)
    cross(house, tuple(top), 0.7, 0.22, TRIM, across=front.right)
    if axis == 'x':
        house.lamp(front, half - 0.1, 1.62, IRON)
    # The gable above it, in the roof over the aisles: a lattice in a dark peak.
    back = dict(x=x - out[0] * 1.35, z=z - out[2] * 1.35)
    upper = house.gable_roof(1.7, 1.5, 4.4, 5.65, SHINGLES, 3, over=0.18, ends=0, front=0.2, axis=axis, pieces=1, thick=0.07,
                             step=0.045, under=UNDER, edge=toned(SHINGLES[2], 0.8), salt=10, **back)
    house.barge(upper, TRIM, high=0.18, thick=0.05, up=0.03, back=False)
    peak = Place((x - out[0] * 0.66, 0, z - out[2] * 0.66), front.right)
    house.plate(peak, [(-0.85, 3.9), (0.85, 3.9), (0.85, 4.42), (0, 5.65), (-0.85, 4.42)], -0.3, 0.0, TAR)
    for side in (-1, 1):
        house.bar(peak(side * 0.5, 4.46, 0), peak(-side * 0.25, 5.18, 0), peak.out, 0.07, 0.03, WORN[1])
    return upper, peak


porch(WEST, FRONT + 1.0, 'z')
upper, peak = porch(AISLE + 1.0, SOUTH, 'x')
cross(house, tuple(peak(0, 5.65 + upper['top'], 0.14)), 0.6, 0.2, TRIM, across=peak.right)

church = house.node('church')
bake_shade([church], reach=1.2, darkest=0.56)
darken_low(church, 0.2, 2.4, 0.1)

# --- From far away: the same walls and roofs, plain, each surface in the colour the church shows there ---------------
# Its roofs go round the apse in half as many sides, and every gabled part is one solid, roof and all.
simple = House()
STONES, SHINGLE, WALLS, PLANKS = blend(FIELD), blend(SHINGLES), blend(WORN), blend(BOARDS)
plan = ([(-AISLE, FRONT), (AISLE, FRONT), (AISLE, -FRONT), (ROUND, -FRONT)] + arc((0, APSE), ROUND, 0, -180, 4)
        + [(-ROUND, -FRONT), (-AISLE, -FRONT)])
east, bent = range(3, 9), range(4, 8)
gallery = moved(plan, [1.2 if i in east else 1.0 for i in range(11)])
# The footing and the gallery on it: stones over their dark core, boards, and the dark of the arcade up to the eaves;
# round the apse, boards all the way up.
banded(simple, gallery, [-1.4, -0.2, FLOOR, POSTS, E1], [toned(FIELD[5], 0.6), STONES, PLANKS, lambda i: PLANKS if i in bent else TAR])
skirt(simple, moved(plan, [1.75 if i in east else 1.45 for i in range(11)]), plan, rise(E1, H1 + 0.1, 1), [SHINGLE], step=0, thick=0,
      under=UNDER, flat=True)
skirt(simple, higher, MIDDLE, rise(E2, H2, 1), [SHINGLE], step=0, thick=0, under=UNDER, flat=True)
simple.gabled(NAVE * 2, LONG * 2, H2 - 0.3, WALL, RIDGE, WALLS, {}, levels=(WALL - 0.5,))
simple.gabled(CHOIR * 2, 3.95, H2 - 0.3, CHOIR_WALL, CHOIR_RIDGE, WALLS, {}, z=CHOIR_END + 1.975)
simple.lathe((0, 0, APSE), [(ROUND + 0.12, E2 - 0.12), (1.12, 6.0), (1.08, 6.8), (1.27, 6.82), (0.08, 8.1)], SHINGLE, 6, 40)
# The turret, and its spire in two steps as one solid.
simple.gabled(1.34, 1.78, 9.75, 11.14, 12.68, WORN[0], {}, levels=(10.4,))
simple.lathe((0, 0, 0), [(0.44, 12.5), (0.44, 13.2), (1.047, 13.2), (0.424, 14.3), (0.35, 14.7), (0.665, 14.7), (0.1, 15.9)], SHINGLE, 4, 40,
             phase=math.pi / 4)


def far_porch(x, z, axis):
    """What a porch is from far off: its steps, the dark under its roof, that roof, and the gable above it in the roof
    over the aisles."""
    out = (0, 0, 1) if axis == 'z' else (1, 0, 0)
    front = Place((x + out[0] * 0.6, 0, z + out[2] * 0.6), (1, 0, 0) if axis == 'z' else (0, 0, -1))
    half = 1.05 if axis == 'z' else 0.95
    simple.box((-half - 0.2, -1.37, -0.7), (half + 0.2, FLOOR - 0.012, 0.5), FIELD[0], front, top=FIELD[1])
    # The doorway in the gallery shows the door deep inside it, which is lit from straight before it and dark from either
    # side: half way between the two. The porch before it is open, and only its roof is here.
    box = [(at.x, at.z) for at in (front(u, 0, d) for u, d in ((-half, -0.55), (half, -0.55), (half, -1.6), (-half, -1.6)))]
    banded(simple, box, [FLOOR - 0.05, 2.1], [lambda i: toned(DOOR, 0.5) if i == 0 else UNDER])
    simple.plate(front, [(-half, 2.1), (half, 2.1), (0, 3.6)], -1.6, 0.2, TAR)
    peak = Place((x - out[0] * 0.66, 0, z - out[2] * 0.66), front.right)
    simple.plate(peak, [(-0.85, 3.9), (0.85, 3.9), (0.85, 4.42), (0, 5.65), (-0.85, 4.42)], -1.4, 0.0, TAR)


far_porch(WEST, FRONT + 1.0, 'z')
far_porch(AISLE + 1.0, SOUTH, 'x')
plain = far_node(simple, 'far')
seen_as([plain], [church], reach=1.3)
export('landmark', __file__)
