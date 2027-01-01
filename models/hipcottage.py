# The other timber cottage of the hamlet by the lake: a roubenka of the Orlické hory with a clipped gable. Low
# walls of hewn logs painted ochre, in thin courses over narrow chinking, with pale boards upright over their
# corners; on them a roof space taller than two storeys of wall, boarded upright in ox-blood red with a batten
# over every joint, whose gable is cut off at seven tenths of its height by a small hip in slate; the two long
# slopes are sheet metal in standing seams, and hang far out over the long walls. Windows of six panes in green
# casings stand right under the ledge at the gable's foot; the door is at the far end of the long wall, back in a
# porch under the roof, where the logs give way to a boarded store.
#
# Traced from house no. 51 at Sedloňov, below Šerlich in the Orlické hory, from the one photograph of it there is:
#   https://commons.wikimedia.org/wiki/File:Sedloňov_-_čp._51.jpg  (its clipped gable and its long wall, from the road)
# What the photograph gives, taking a ground window with its casing as 1.05 m tall:
#   - the gable wall is 6.8 m across; its logs show 1.55 m above the grass, the casings from 0.5 m to right under
#     the ledge; three windows, 0.82 m across with their casings, evenly along it; an upright board between each two
#   - the roof is 8.7 m across at its foot, so it hangs 0.95 m out over each long wall, and rises 4.9 m: 48 degrees
#   - the hip takes the top three tenths of that; its foot is 2.7 m across and its top 2.2 m back along the ridge
#   - in the gable two windows, 0.72 by 0.78 m, from 1.13 m above its foot, one more above and between them from
#     2.15 m, and beside the right one a plank hatch 1.1 m across from the foot up to 2.0 m
#   - a pale board cut in scallops under the edge of the roof up both sides of the gable, and one under the hip's foot
#   - the long wall, from that end: two windows in the first half of the logs, then a plain stretch, then the porch
#   - a low brick chimney on the ridge, over the far end of the logs
# The real house sits a course deeper in its grass than this one, whose footing shows; and its boarded end is
# longer: the hamlet's sites are levelled for 11 by 7 m, so this one is 9.2 m long, 7.0 m of it logs.
#
# Its places are those of a cottage in src/world/landmarks/hamlet.js: X to the right as you stand in front of
# it, Y up, Z out of the front, the long wall with the porch (see kit/house). `boards` (the gables and the store),
# `roof` (the sheet metal) and `door` are white, for the game to paint.
import math
import os
import sys
from types import SimpleNamespace

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import add_point, export, start
from kit.far import far_node, seen_as
from kit.house import DARK, PANES, TO_MODEL, House, Place, rect, walls
from kit.lakeland import casement, far_house, far_wall, log_ring, not_too_dark, slab
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

LENGTH, DEPTH, TIMBER = 9.2, 6.8, 7.0
X0, X1, D = -LENGTH / 2, LENGTH / 2, DEPTH / 2
#: Where the logs end and the boarded store begins, and how far back the porch goes in front of that.
JOIN, PORCH = X0 + TIMBER, 1.2
SILL, PITCH, LOG, COURSES, PROUD = 0.4, 0.25, 0.2, 8, 0.05
#: The roof space: its foot, how far it stands out past the logs at the gables and hangs over them at the eaves.
FOOT, OUT, EAVES, RISE = 2.2, 0.08, 0.95, 4.9
HALF, APEX = D + EAVES, FOOT + RISE
E0, E1 = X0 - OUT, X1 + OUT
#: The hip that clips the left gable: the height of its foot, half its width there, how far back its top is.
HIP, HIP_HALF, HIP_RUN = FOOT + 0.69 * RISE, 0.31 * HALF, 2.2
PEAK = E0 + HIP_RUN
#: The roof: how far it lies off the boards under it, how thick, and how far it runs on at the eaves and the gables.
GAP, THICK, OVER, VERGE0, VERGE1 = 0.03, 0.07, 0.14, 0.35, 0.3
SLOPE = math.atan2(RISE, HALF)
COS, SIN, TAN = math.cos(SLOPE), math.sin(SLOPE), math.tan(SLOPE)
XL, XR = E0 - VERGE0, E1 + VERGE1
#: The underside of the sheets: the ridge, the eaves, and where the hip meets the ridge and the left edge.
RIDGE = APEX + GAP / COS
REACH = (HALF + OVER) / COS
EAVE_Y, EAVE_Z = RIDGE - REACH * SIN, REACH * COS
TILT = math.atan2(APEX - HIP, HIP_RUN)
HIP_OUT = Vector((-math.sin(TILT), math.cos(TILT), 0))
HIP_AT = HIP_OUT.dot(Vector((E0, HIP, 0))) + GAP
TOP_X = (math.cos(TILT) * RIDGE - HIP_AT) / math.sin(TILT)
ARRIS_Y = (HIP_AT + math.sin(TILT) * XL) / math.cos(TILT)
ARRIS_Z = (RIDGE - ARRIS_Y) / TAN
CHIMNEY, TOP = (1.3, 0.0), APEX + 0.8
DOOR = (2.95, SILL, 3.85, 2.14)

LOGS = ['#c4a264', '#b9965a', '#cdac70', '#b08d56']
CHINK, PALE, EDGE = '#dfd6be', '#cfc4a6', '#d9d3c3'
GREEN, SASH, IRON = '#58755a', '#e6e8dc', '#3a3632'
STONE, STONE_TOP = '#a8a396', '#b8b3a5'
BRICK, BRICK_CAP = '#93503f', '#7d4536'
SLATE, SLATE_UNDER = ['#7c7973', '#6e6b66', '#86837c'], '#5d5a55'
POST = '#7a6650'
#: What the game paints: white, and greys for the darker shades of the paint.
BOARD, BATTEN, SOFFIT, HATCH = '#ffffff', '#e2e2e2', '#b4b4b4', '#f0f0f0'
SHEET, SEAM, SHEET_UNDER, SHEET_EDGE = '#ffffff', '#e6e6e6', '#a9a9a9', '#c9c9c9'
#: From far away: the logs and their chinking as one colour.
FAR_WALL = '#c2a56b'
if PLAIN:
    LOGS = [FAR_WALL]
    CHINK = STONE = STONE_TOP = FAR_WALL
    SLATE = [SLATE[0]]

courses = [(SILL + k * PITCH, SILL + k * PITCH + LOG) for k in range(COURSES)]
front, back = Place((0, 0, D), (1, 0, 0)), Place((0, 0, -D), (-1, 0, 0))
left = Place((X0, 0, 0), (0, 0, 1))
gables = {'left': Place((E0, 0, 0), (0, 0, 1)), 'right': Place((E1, 0, 0), (0, 0, -1))}
recess = Place((0, 0, D - PORCH), (1, 0, 0))


def roof_space(house, colour, soffit, levels=()):
    """The roof space as one solid: a gable at each end, the left one clipped by the hip; both cut across at `levels`."""
    peak = (PEAK, APEX, 0)
    faces = [
        [(E0, HIP, -HIP_HALF), (E0, HIP, HIP_HALF), peak],
    ]
    faces += [[(E0, FOOT, side * HALF), (E1, FOOT, side * HALF), (E1, APEX, 0), peak, (E0, HIP, side * HIP_HALF)] for side in (-1, 1)]
    made = far_wall(gables['left'], [(-HALF, FOOT), (HALF, FOOT), (HIP_HALF, HIP), (-HIP_HALF, HIP)], colour, levels)
    made += far_wall(gables['right'], [(-HALF, FOOT), (HALF, FOOT), (0, APEX)], colour, levels)
    made += [([Vector(p) for p in corners], colour) for corners in faces]
    made.append(([Vector(p) for p in ((E0, FOOT, -HALF), (E1, FOOT, -HALF), (E1, FOOT, HALF), (E0, FOOT, HALF))], soffit))
    return house.solid(made)


def sheets(house, colour, under, edge):
    """The two long slopes: (the corners of the underside, the way out of it) of each."""
    found = []
    for side in (-1, 1):
        corners = [(XL, EAVE_Y, side * EAVE_Z), (XR, EAVE_Y, side * EAVE_Z), (XR, RIDGE, 0), (TOP_X, RIDGE, 0), (XL, ARRIS_Y, side * ARRIS_Z)]
        found.append((corners, slab(house, corners, THICK, colour, under, edge)))
    return found


start()
house = House()

# --- The sheet metal of the long slopes, white for the game to paint ---------------------------------------------
slopes = sheets(house, SHEET, SHEET_UNDER, SHEET_EDGE)
if not PLAIN:
    for (corners, out), side in zip(slopes, (-1, 1)):
        lift = out * THICK
        x = XR - 0.32
        while x > XL + 0.2:
            # A seam runs from the ridge, or from the hip where that has cut the ridge off, down to the eaves.
            t = max(0.0, (TOP_X - x) / (TOP_X - XL))
            top = Vector((x, RIDGE + (ARRIS_Y - RIDGE) * t, side * ARRIS_Z * t))
            house.bar(top + lift, Vector((x, EAVE_Y, side * EAVE_Z)) + lift, out, 0.05, 0.045, SEAM)
            x -= 0.62
    # The folded cap along the ridge.
    crest = RIDGE + THICK / COS + 0.015
    rings = []
    for x in (TOP_X - 0.12, XR + 0.02):
        middle = Vector((x, crest, 0))
        a, b = (middle + Vector((0, -SIN, side * COS)) * 0.2 for side in (-1, 1))
        rings.append([a, middle, b, b + Vector((0, 0.045, 0)), middle + Vector((0, 0.045, 0)), a + Vector((0, 0.045, 0))])
    house.loft(rings, SEAM)
tin = house.node('roof')

# --- The boards of the roof space and of the store, white for the game to paint, with a batten over every joint --
#: The windows of each gable: (across, their middle above the gable's foot, wide, tall, the glass).
GABLE_WINDOWS = {'left': ((-0.9, 1.52, 0.72, 0.78, PANES[2]), (0.9, 1.52, 0.72, 0.78, DARK), (0.0, 2.53, 0.68, 0.76, DARK)),
                 'right': ((0.0, 1.7, 0.66, 0.74, DARK),)}
#: The hatch the hay went in by, beside the right window of the left gable.
HATCH_AT = (1.3, FOOT + 0.05, 2.4, FOOT + 2.03)
roof_space(house, BOARD, SOFFIT)
house.box((JOIN + 0.06, SILL - 0.05, -D - 0.04), (X1 + 0.04, FOOT + 0.05, D - PORCH), BOARD)
if not PLAIN:
    taken = {name: [SimpleNamespace(outer=rect(u - wide / 2, FOOT + v - tall / 2, u + wide / 2, FOOT + v + tall / 2)) for u, v, wide, tall, _ in at]
             for name, at in GABLE_WINDOWS.items()}
    taken['left'].append(SimpleNamespace(outer=rect(*HATCH_AT)))
    u0, v0, u1, v1 = HATCH_AT
    house.box((u0, v0, -0.02), (u1, v1, 0.04), HATCH, gables['left'])
    for v in (v0 + 0.3, v1 - 0.3):
        house.bar(gables['left'](u0 + 0.04, v, 0.04), gables['left'](u1 - 0.04, v, 0.04), gables['left'].out, 0.1, 0.025, BATTEN)
    house.boarded(gables['left'], HALF - 0.1, FOOT + 0.04, lambda u: min(HIP, FOOT + RISE * (1 - u / HALF)) - 0.09, taken['left'], BATTEN, 0.42, 0.06, 0.03)
    house.boarded(gables['right'], HALF - 0.1, FOOT + 0.04, lambda u: FOOT + RISE * (1 - u / HALF) - 0.09, taken['right'], BATTEN, 0.5, 0.06, 0.03)
    middle, wide = (JOIN + X1) / 2 + 0.05, (X1 - JOIN) / 2
    for place, half, holes in ((Place((middle, 0, -D - 0.04), (-1, 0, 0)), wide, []),
                               (Place((X1 + 0.04, 0, -PORCH / 2), (0, 0, -1)), D - PORCH / 2, []),
                               (Place((middle, 0, D - PORCH), (1, 0, 0)), wide, [SimpleNamespace(outer=rect(DOOR[0] - middle - 0.12, 0, DOOR[2] - middle + 0.12, 9))])):
        house.boarded(place, half, SILL, lambda u: FOOT - 0.02, holes, BATTEN, 0.55, 0.06, 0.03)
boards = house.node('boards')

# --- The walls: logs folded round the house in one, and what is nailed onto them ----------------------------------
log_ring(house, TIMBER, DEPTH, courses, LOGS, CHINK, x=X0 + TIMBER / 2, proud=PROUD, salt=5)
house.box((X0 - 0.14, -0.5, -D - 0.14), (X1 + 0.14, SILL, D + 0.14), STONE, bevel=0.04, top=STONE_TOP)
if not PLAIN:
    low, high = courses[2][0] + 0.1, courses[6][1] + 0.05
    middle, tall = (low + high) / 2, high - low
    for place, us, glasses in ((left, (-2.3, 0.0, 2.3), (PANES[1], DARK, PANES[3])), (front, (-3.2, -1.3), (PANES[0], PANES[2])),
                               (back, (2.9, 0.4), (DARK, PANES[1]))):
        for u, glass in zip(us, glasses):
            casement(house, place, u, middle, 0.82, tall, glass, GREEN, SASH, out=0.12)
    for name, at in GABLE_WINDOWS.items():
        for u, v, wide, tall, glass in at:
            casement(house, gables[name], u, FOOT + v, wide, tall, glass, GREEN, SASH, out=0.07, border=0.08, bars=(1, 1))

    # Pale boards upright over the corners of the logs, and over the ends of the walls inside.
    for x, z in ((X0, -D), (X0, D), (JOIN, -D), (JOIN, D)):
        a, b = (-1 if x == X0 else 1), (1 if z > 0 else -1)
        xs, zs = sorted((x - a * 0.15, x + a * 0.075)), sorted((z - b * 0.15, z + b * 0.075))
        house.box((xs[0], SILL + 0.02, zs[0]), (xs[1], FOOT - 0.02, zs[1]), PALE)
    for place, us in ((left, (-1.15, 1.15)), (front, (0.55,)), (back, (1.25,))):
        for u in us:
            house.box((u - 0.08, SILL + 0.02, 0.02), (u + 0.08, FOOT - 0.12, 0.075), PALE, place, soft=True)

    # The ledge along the foot of each gable, and the boards under the edges of the roof: up the left gable
    # cut in scallops, with one under the hip's foot.
    for place in gables.values():
        house.box((-HALF + 0.07, FOOT - 0.15, -0.03), (HALF - 0.07, FOOT + 0.03, 0.07), PALE, place)
    edge = Place((XL, 0, 0), (0, 0, 1))
    over, drop = (THICK + 0.025) / COS, 0.27 / COS

    def verge(z):
        return RIDGE - abs(z) * TAN + over

    teeth = 9
    for side in (-1, 1):
        a, b = ARRIS_Z - 0.02, EAVE_Z + 0.05
        outline = [(side * a, verge(a)), (side * b, verge(b))]
        for k in range(teeth * 2, -1, -1):
            z = a + (b - a) * k / (teeth * 2)
            outline.append((side * z, verge(z) - drop * (1.0 if k % 2 == 0 else 0.72)))
        house.plate(edge, outline, -0.03, 0.03, EDGE)
    house.box((XL - 0.03, ARRIS_Y - 0.17, -ARRIS_Z - 0.03), (XL + 0.03, ARRIS_Y + 0.11, ARRIS_Z + 0.03), EDGE)
    edge = Place((XR, 0, 0), (0, 0, -1))
    b = EAVE_Z + 0.05
    house.plate(edge, [(-b, verge(b)), (0, verge(0)), (b, verge(b)), (b, verge(b) - drop), (0, verge(0) - drop), (-b, verge(b) - drop)], -0.03, 0.03, EDGE)

# The hip, in slate.
reach = (TOP_X - XL) / math.cos(TILT)
house.slope((TOP_X, RIDGE, -ARRIS_Z), (0, 0, 1), (-math.cos(TILT), -math.sin(TILT), 0), 2 * ARRIS_Z, reach, SLATE, 4, pieces=2,
            thick=0.06, step=0.035, under=SLATE_UNDER, edge=SLATE_UNDER, salt=3, trim=lambda s: ARRIS_Z * (1 - s / reach))

# The chimney: brick, low on the ridge.
house.box((CHIMNEY[0] - 0.31, APEX - 0.7, -0.31), (CHIMNEY[0] + 0.31, TOP - 0.16, 0.31), BRICK)
if not PLAIN:
    house.box((CHIMNEY[0] - 0.37, TOP - 0.18, -0.37), (CHIMNEY[0] + 0.37, TOP, 0.37), BRICK_CAP, bevel=0.03)
    house.box((CHIMNEY[0] - 0.17, TOP - 0.05, -0.17), (CHIMNEY[0] + 0.17, TOP + 0.02, 0.17), '#2b2724')

    # --- The porch: the post that carries the corner of the roof, the door's frame, a lamp and a step ------------
    house.box((X1 - 0.2, SILL - 0.02, D - 0.2), (X1 - 0.04, FOOT + 0.02, D - 0.04), POST)
    house.beam((X1 - 0.12, FOOT - 0.07, D - PORCH - 0.02), (X1 - 0.12, FOOT - 0.07, D - 0.1), 0.12, 0.14, POST, soft=False)
    u0, v0, u1, v1 = DOOR
    for a, b in (((u0 - 0.05, v0), (u0 - 0.05, v1 + 0.05)), ((u1 + 0.05, v0), (u1 + 0.05, v1 + 0.05)), ((u0 - 0.1, v1 + 0.05), (u1 + 0.1, v1 + 0.05))):
        house.bar(recess(a[0], a[1], 0.0), recess(b[0], b[1], 0.0), recess.out, 0.11, 0.05, PALE)
    house.lamp(recess, u0 - 0.36, 1.72, IRON)
    house.box((JOIN + 0.3, -0.4, D + 0.12), (X1 - 0.3, 0.2, D + 0.52), STONE, bevel=0.03, top=STONE_TOP)
    # Gutters along both eaves.
    for side in (-1, 1):
        z = side * (EAVE_Z + 0.07)
        house.gutter((XL + 0.15, EAVE_Y + 0.03, z), (XR - 0.15, EAVE_Y + 0.03, z), (0, 0, side), '#c9c7bd', size=0.08)

body = house.node('body')
nodes = [body, tin, boards]

if not PLAIN:
    # --- The door, white for the game to paint: planks under two ledges and a brace --------------------------------
    u0, v0, u1, v1 = DOOR
    house.box((u0, v0, -0.03), (u1, v1, 0.035), '#ffffff', recess)
    for v in (v0 + 0.3, v1 - 0.3):
        house.bar(recess(u0 + 0.03, v, 0.035), recess(u1 - 0.03, v, 0.035), recess.out, 0.13, 0.025, '#e2e2e2')
    house.bar(recess(u0 + 0.1, v0 + 0.38, 0.035), recess(u1 - 0.1, v1 - 0.38, 0.035), recess.out, 0.11, 0.022, '#e2e2e2')
    nodes.append(house.node('door'))

# --- Shade, the simple shape for far away, and out ------------------------------------------------------------------
bake_shade(nodes, reach=1.0, darkest=0.55)
if not PLAIN:
    darken_low(body, 0.0, 1.2, 0.1)
    darken_low(tin, FOOT, APEX, 0.08)

    # Far away: the footing, the logs as one block, the hip and the chimney; and, each white for the game to paint,
    # the roof, the boards and the door.
    wide, deep, x = TIMBER + 2 * PROUD, DEPTH + 2 * PROUD, X0 + TIMBER / 2
    house.box((X0 - 0.14, -0.5, -D - 0.14), (X1 + 0.14, SILL, D + 0.14), STONE)
    far_house(house, walls(wide, deep, x), wide, deep, SILL - 0.02, FOOT + 0.02, FAR_WALL, x=x)
    slab(house, [(XL, ARRIS_Y, -ARRIS_Z), (XL, ARRIS_Y, ARRIS_Z), (TOP_X, RIDGE, 0)], 0.1, SLATE[0])
    house.box((CHIMNEY[0] - 0.35, APEX - 0.7, -0.35), (CHIMNEY[0] + 0.35, TOP, 0.35), BRICK)
    house.box((JOIN + 0.3, -0.4, D + 0.1), (X1 - 0.3, 0.2, D + 0.52), STONE)
    far = far_node(house, 'far')
    sheets(house, SHEET, SHEET_UNDER, SHEET_EDGE)
    far_roof = far_node(house, 'far.roof')
    roof_space(house, BOARD, SOFFIT, levels=(FOOT + 0.6, FOOT + 1.6, FOOT + 2.9))
    house.box((JOIN + 0.06, SILL - 0.01, -D - 0.04), (X1 + 0.04, FOOT + 0.05, D - PORCH), BOARD)
    far_boards = far_node(house, 'far.boards')
    house.box((u0, v0, -0.03), (u1, v1, 0.04), '#ffffff', recess)
    far_door = far_node(house, 'far.door')
    seen_as([far, far_roof, far_boards, far_door], nodes, painted=(far_roof, far_boards, far_door))
    not_too_dark([far_roof, far_boards, far_door])
    add_point('smoke', TO_MODEL @ Vector((CHIMNEY[0], TOP + 0.3, CHIMNEY[1])))

export('prop', __file__)
