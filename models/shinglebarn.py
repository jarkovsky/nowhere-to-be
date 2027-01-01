# The barn of a farm of the highlands: low walls of dark hewn logs under a great steep roof of grey shingles that
# comes down to a man's height. Its ends are boarded upright, set back under the roof, with a skirt of shingles
# below them that turns the corners into the eaves; in one long side the great doors stand twice as high as the
# walls, and the roof lifts over them in a brow and sweeps down again to the eaves at either side.
#
# Traced from the barn of the farm from the Hlinsko country in the open-air museum at Veselý Kopec (Chrudim
# District), one photograph on Wikimedia Commons, three-quarter from the side of the doors and the left end:
# "Overview of Stodola of Usedlost z Hlinecka in Muzeum v přírodě Vysočina in Veselý Kopec, Vysočina, Chrudim
# District.jpg". One photograph: the back is taken to be a plain slope and the right end to be as the left. Taken
# from it, with the doors' leaves, 3.2 m high, as the measure:
#   - 11 m long by 8.6 m over the logs; the log wall 1.45 m, five courses of 0.27 m and half a one, on stones
#   - the roof at 50 degrees, its eaves half a metre out at 1.6 m from the ground and its ridge at 7.5 m; thirteen
#     courses of shingles
#   - the ends boarded upright 1.3 m in from the end walls, the roof's verge 0.55 m out over them; below, a
#     skirt of shingles at 43 degrees from the boards out to 0.45 m past the wall, hipped into the eaves
#   - the doors in the middle of one long side, 3.2 m wide between posts, both leaves open; the brow over them
#     leaves the roof two fifths of the way down and ends level over the doors' head, 0.35 m out; the roof sweeps
#     from its corners down to the eaves 2.3 m to either side
#
# The doors are the front: X to the right as one stands before them, Y up, Z out of the front (see kit/house). Its
# footing and its door posts go a metre into the ground, for a yard that slopes.
#
# Blender -b --factory-startup -P models/shinglebarn.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.farmyard import DARKNESS, EDGE, SHINGLES, UNDER, footing, gable_boards, log_walls, said  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.lakeland import storey  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

LENGTH, DEPTH = 11.0, 8.6
SILL, PITCH, LOG, COURSES = 0.25, 0.27, 0.24, 5
EAVES, SLOPE = 0.5, math.radians(50)
HALF = DEPTH / 2 + EAVES
RUN = HALF + 0.04
#: The boarded ends: how far in from the end walls, how far the verge hangs out over them; the skirt below them:
#: how far it comes out past the wall, and its slope.
INSET, VERGE, SKIRT_OUT, SKIRT = 1.3, 0.55, 0.45, math.radians(43)
XB = LENGTH / 2 - INSET
XV = XB + VERGE
XE = LENGTH / 2 + SKIRT_OUT
#: The doors: half the way between the posts, the head, how far the brow reaches out over it, and how far to
#: either side the roof sweeps down from it.
DOOR, HEAD, BROW, SWEEP = 1.6, 3.42, 0.35, 2.3
DW = DOOR + 0.15
#: A roof of shingles: how thick, how far a course stands out over the next, how far it hangs over the eaves, how
#: many courses a slope has, and how many of them are above the brow.
THICK, STEP, OVER, ROWS, ABOVE = 0.07, 0.04, 0.12, 13, 5
LOGS, SEAM, SAWN = ['#574839', '#4c3f33', '#5f4f3e', '#53453a'], '#382e27', '#8a6f55'
STONE, STONE_TOP = '#8f877a', '#9c9486'
BOARDS = ['#6b6058', '#61574f', '#746a60', '#675d55']
POST, LEAF, LEDGE = '#5a4d40', '#574c42', '#40382f'
#: From far away: the logs and the shingles each in one colour.
FAR_LOGS, FAR_SHINGLES = toned(LOGS[0], 0.7), toned(SHINGLES[0], 0.9)

start()
house = House()

# --- The walls ---------------------------------------------------------------------------------------------------
on, TOP = log_walls(house, LENGTH, DEPTH, SILL, PITCH, LOG, COURSES, LOGS, SEAM, SAWN, {}, past=0.16, salt=9)
footing(house, LENGTH, DEPTH, SILL, STONE, STONE_TOP)

RIDGE = TOP + RUN * math.tan(SLOPE)
APEX = RIDGE - 0.05
rise = RIDGE - TOP
slant = math.hypot(RUN, rise)
reach = slant * (RUN + OVER) / RUN
sin_m, cos_m = rise / slant, RUN / slant
#: The edge of the eaves, on the underside of the roof.
EAVE_Y, EAVE_Z = RIDGE - reach * sin_m, reach * cos_m
along = Vector((1, 0, 0))
ways = {-1: Vector((0, -sin_m, -cos_m)), 1: Vector((0, -sin_m, cos_m))}
#: Where the brow leaves the roof, on its underside, and where it ends over the doors.
each = reach / ROWS
LEAVES = Vector((0, RIDGE - each * ABOVE * sin_m, each * ABOVE * cos_m))
BROW_Y, BROW_Z = HEAD + 0.08, DEPTH / 2 + BROW
brow_reach = math.hypot(BROW_Z - LEAVES.z, LEAVES.y - BROW_Y)
brow_down = Vector((0, BROW_Y - LEAVES.y, BROW_Z - LEAVES.z)) / brow_reach
brow_out = Vector((0, BROW_Z - LEAVES.z, LEAVES.y - BROW_Y)) / brow_reach
#: Where the skirt meets the boards, and where its hip meets the verge.
SKIRT_TOP = EAVE_Y + (XE - XB) * math.tan(SKIRT)
HIP_Y = EAVE_Y + (XE - XV) * math.tan(SKIRT)


def across(height):
    """How far from the ridge the underside of the roof is at that height."""
    return (RIDGE - height) / math.tan(SLOPE)


def roof_space(made, ends):
    """The roof space, cut back between the door posts so that the doors can stand as high as they do. Three
    lengths of it, each reaching into the next."""
    whole = [(-HALF, TOP), (HALF, TOP), (0, APEX)]
    back = DEPTH / 2 - 0.45
    # The middle one a finger smaller all round, so that no face of it lies in one of its neighbours'.
    cut = [(-HALF + 0.03, TOP + 0.012), (back, TOP + 0.012), (back, TOP + (HALF - back) * (APEX - TOP) / HALF - 0.02), (0, APEX - 0.02)]
    for x0, x1, section in ((-XB, -DW + 0.05, whole), (DW - 0.05, XB, whole), (-DW - 0.05, DW + 0.05, cut)):
        tones = [UNDER] + [BOARDS[0]] * (len(section) - 1)
        made.loft([[Vector((x, y, z)) for z, y in section] for x in (x0, x1)], tones, ends=ends)


def doors(made, plain=False):
    """The dark of the barn between its posts, the posts and the beam on them, the boards over that under the
    brow, and the two leaves standing open."""
    z = DEPTH / 2
    made.box((-DOOR, 0.2, z - 0.4), (DOOR, HEAD, z + 0.012), DARKNESS)
    for side in (-1, 1):
        x0, x1 = sorted((side * (DOOR - 0.02), side * (DOOR + 0.2)))
        made.box((x0, -1.0, z - 0.1), (x1, HEAD + 0.04, z + 0.1), POST)
    made.box((-DOOR - 0.22, HEAD - 0.14, z - 0.12), (DOOR + 0.22, HEAD + 0.06, z + 0.12), POST)
    # Under the brow, whose underside climbs back from the doors' head.
    climb = -brow_down.y / brow_down.z
    under = lambda at: BROW_Y + (BROW_Z - at) * climb - 0.02  # noqa: E731
    made.plate(Place((-DW + 0.06, 0, 0), (0, 0, 1)), [(z - 0.3, HEAD - 0.03), (z + 0.03, HEAD - 0.03), (z + 0.03, under(z + 0.03)), (z - 0.3, under(z - 0.3))],
               -2 * DW + 0.12, 0.0, BOARDS[1])
    # The leaves, hung on the posts: the left one swung right round, the right one not so far.
    for side, turn in ((-1, 100), (1, 75)):
        swing = math.radians(turn)
        leaf = Place((side * (DOOR + 0.02), 0, z + 0.1), (-side * math.cos(swing), 0, math.sin(swing)))
        made.box((-0.03, 0.12, -0.03), (DOOR - 0.04, HEAD - 0.2, 0.03), LEAF, leaf)
        if plain:
            continue
        for v in (0.45, 1.65, 2.85):
            made.box((0.02, v, -0.075 if side < 0 else 0.02), (DOOR - 0.08, v + 0.14, -0.02 if side < 0 else 0.075), LEDGE, leaf, soft=True)


def roofs(made, tones, plain=False):
    """All of the roof: the back slope, the front one in three lengths about the brow, the brow, the two sweeps
    down from it, the skirts at the ends and the corners where they turn into the eaves."""
    pieces = 1 if plain else 3

    def slope(x, length, side, count, salt, lift=0.0):
        normal = Vector((0, cos_m, side * sin_m))
        made.slope(Vector((x, RIDGE, 0)) + normal * lift, along, ways[side], length, each * count, tones, 1 if plain else count,
                   pieces if length > 6 else 1, THICK, STEP, UNDER, EDGE, salt)

    slope(-XV, 2 * XV, -1, ROWS, 1)
    slope(-XV, XV - DW, 1, ROWS, 2)
    slope(DW, XV - DW, 1, ROWS, 3)
    # The length above the brow lies a hair higher than its neighbours and reaches into them.
    slope(-DW - 0.03, 2 * DW + 0.06, 1, ABOVE, 4, lift=0.02 if plain else 0.006)
    made.slope(LEAVES - along * DW, along, brow_down, 2 * DW, brow_reach, tones, 1 if plain else 5, 1, THICK, STEP, UNDER, EDGE, 6)
    # The sweeps: from the brow's corner down to the eaves, each a wedge lying on the roof.
    normal = Vector((0, cos_m, sin_m))
    strips = 1 if plain else 6
    for side in (-1, 1):
        x = side * (DW - 0.03)
        top = Vector((x, LEAVES.y, LEAVES.z)) + normal * (THICK + STEP * 0.5)
        brow = Vector((x, BROW_Y, BROW_Z)) + brow_out * (THICK + STEP)
        eave = Vector((x, EAVE_Y, EAVE_Z)) + normal * (THICK + STEP * 0.5)
        foot = Vector((side * (DW + SWEEP), EAVE_Y, EAVE_Z)) + normal * (THICK + STEP * 0.5)
        up = [top.lerp(brow, k / strips) for k in range(strips + 1)]
        out = [top.lerp(foot, k / strips) for k in range(strips + 1)]
        faces = [([top, up[1], out[1]], tones[0])]
        for k in range(1, strips):
            faces.append(([up[k], up[k + 1], out[k + 1], out[k]], tones[(k + (side > 0)) % len(tones)]))
        faces.append((up + [eave], UNDER))
        faces.append(([brow, eave, foot], UNDER))
        faces.append((out + [eave], UNDER))
        made.solid(faces)
    # The skirts, cut at both ends along the hips, and the corner of the long slope that comes down beside each.
    top_half = across(SKIRT_TOP)
    skirt_reach = (XE - XB) / math.cos(SKIRT)
    for side in (-1, 1):
        made.slope(Vector((side * XB, SKIRT_TOP, -EAVE_Z)), Vector((0, 0, 1)), Vector((side * math.cos(SKIRT), -math.sin(SKIRT), 0)), 2 * EAVE_Z,
                   skirt_reach, tones, 1 if plain else 4, 1 if plain else 2, THICK, STEP, UNDER, EDGE, 7 + side,
                   trim=lambda s: (EAVE_Z - top_half) * (1 - s / skirt_reach))
        for face in (-1, 1):
            normal = Vector((0, cos_m, face * sin_m))
            # Its edge is a hair further down than the long slope's.
            low = ways[face] * 0.015 + Vector((0, EAVE_Y, face * EAVE_Z))
            corner = [low + along * side * (XV - 0.03), low + along * side * XE,
                      Vector((side * (XV - 0.03), HIP_Y, face * across(HIP_Y)))]
            made.loft([[p + normal * by for p in corner] for by in (-0.01, THICK + STEP + (0.03 if plain else 0.012))], tones[(side + face) % len(tones)], ends=tones[1 % len(tones)])


def hips(made):
    """The boards over the hips, where the skirts turn into the long slopes."""
    for side in (-1, 1):
        for face in (-1, 1):
            foot, head = Vector((side * XE, EAVE_Y, face * EAVE_Z)), Vector((side * (XV - 0.03), HIP_Y, face * across(HIP_Y)))
            lift = Vector((0, (THICK + STEP) * 1.35, 0))
            made.beam(foot + lift, head + lift, 0.16, 0.06, SHINGLES[1], up=(side * 0.5, 1, face * 0.5))


def under_skirts(made):
    """What fills the space under the skirts, from the boards out over the end walls."""
    for side in (-1, 1):
        rings = []
        for x in (XB - 0.05, LENGTH / 2 + 0.25):
            high = EAVE_Y + (XE - x) * math.tan(SKIRT) - 0.03
            foot, head = min(HALF - 0.1, across(TOP) - 0.05), across(high) - 0.05
            rings.append([Vector((side * x, y, z)) for z, y in ((-foot, TOP - 0.02), (foot, TOP - 0.02), (head, high), (-head, high))])
        made.loft(rings, UNDER)


# --- The roof space, its boarded ends, the doors ------------------------------------------------------------------
roof_space(house, BOARDS[0])
under_skirts(house)
for place in (Place((-XB, 0, 0), (0, 0, 1)), Place((XB, 0, 0), (0, 0, -1))):
    gable_boards(house, place, HALF, TOP, APEX, BOARDS, width=0.3)
doors(house)
body = house.node('body')

roofs(house, SHINGLES)
ridge = dict(start=Vector((-XV, RIDGE, 0)), along=along, length=2 * XV, top=(THICK + STEP * 0.3) * slant / RUN, down=[ways[-1], ways[1]])
house.ridge_cap(ridge, SHINGLES[1], wide=0.26, thick=0.05)
hips(house)
tiles = house.node('roof')

bake_shade([body, tiles], reach=1.2, darkest=0.55)
darken_low(body, 0.0, 1.0, 0.1)

# --- Far away: the logs one colour, the shingles another, every slope in one piece ----------------------------------
storey(house, LENGTH, DEPTH, SILL - 0.03, TOP + 0.05, FAR_LOGS, {}, levels=(SILL + 0.45, TOP - 0.45))
house.box((-LENGTH / 2 - 0.08, -1.0, -DEPTH / 2 - 0.08), (LENGTH / 2 + 0.08, SILL, DEPTH / 2 + 0.08), STONE)
roof_space(house, BOARDS[0])
under_skirts(house)
doors(house, plain=True)
roofs(house, [FAR_SHINGLES], plain=True)
far = house.node('far')
bake_shade([far], reach=1.2, darkest=0.55)
darken_low(far, 0.0, 1.0, 0.1)

said([body, tiles, far])
export('prop', __file__)
