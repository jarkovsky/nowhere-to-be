# A timber cottage of the hamlet by the lake: a roubenka of the Orlické hory. Dark hewn logs lie in six courses
# over broad white chinking, every one running on past the corner of the house; a whitewashed stone footing is
# under them and a tall steep roof over them, whose whole triangle is boarded upright at each end, down to the
# eaves that the roof beams carry out past the walls. Small white windows in green casings, three of them in the end
# of the living room; a ledged door in the long wall; a chimney on the ridge under a pair of arches.
#
# Traced from house no. 113 at Sedloňov, below Šerlich in the Orlické hory, from the one photograph of it there is:
#   https://commons.wikimedia.org/wiki/File:Sedloňov_-_čp._113.jpg  (its gable end and its long front, from the road)
# with the front of a house of the same kind at Orlické Záhoří for a long wall seen square on:
#   https://commons.wikimedia.org/wiki/File:Starý_dům,_Orlické_Záhoří,_okres_Rychnov_nad_Kněžnou.jpg
# What the photograph gives, taking a window with its casing as 0.82 m tall:
#   - the log wall is six courses, 2.2 m, on a footing of 0.45 m; a course is 0.36 m, of which the chinking is 0.10 m
#   - the windows stand high in it: their casings from the top of the third log to the foot of the sixth
#   - the roof rises 6.0 m over a gable 10 m across at its foot (8.4 m of wall and the eaves): 50 degrees
#   - the gable's foot is level with the top of the log wall, and as wide as the roof: the eaves are boarded under
#   - in the gable two windows at a fifth to a third of its height, a small one at six tenths, and at seven
#     tenths a joint, above which the boards stand out a little
#   - the chimney is on the ridge, six tenths of the way along from the end with the three windows
#   - the long wall, from that end: two windows, the door, a small window
# The real house is 8.4 m across and about 17 m long with the shed at its far end. The hamlet's sites are
# levelled for 11 by 7 m, so this one is 7.0 m across and 10.4 m long: its storey, windows, door, logs and the
# pitch of its roof are the real ones, and its gable is narrower and less tall with them.
#
# Its places are those of a cottage in src/world/landmarks/hamlet.js: X to the right as you stand in front of
# it, Y up, Z out of the front, the long wall with the door (see kit/house). `roof`, `door` and `shutters` are
# white, for the game to paint. What is built on to one cottage or another, its steps or its porch and its bench
# among it, is in models/cottageyard.py.
#
# It is built lean, for it stands more than once: each wall is one sheet folded along its courses, and its windows
# are nailed onto it (see kit/lakeland).
import math
import os
import sys
from types import SimpleNamespace

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import add_point, export, start
from kit.far import far_node, seen_as
from kit.house import DARK, PANES, TO_MODEL, House, Place, rect, walls
from kit.lakeland import attic, casement, far_house, log_slab, not_too_dark
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

LENGTH, DEPTH = 10.4, 7.0
SILL, PITCH, LOG, COURSES = 0.45, 0.36, 0.26, 6
PROUD, PAST = 0.055, 0.2
#: The roof space: how far it stands out past the logs at the gables and at the eaves, its foot and its slope.
GABLE_OUT, EAVES, FOOT, SLOPE = 0.06, 0.52, 2.5, math.radians(51)
HALF = DEPTH / 2 + EAVES
RUN = HALF + 0.04
RIDGE = FOOT + RUN * math.tan(SLOPE)
APEX = RIDGE - 0.05
ENDS = LENGTH / 2 + GABLE_OUT
#: How far the tiles hang out past the boards under the eaves, and how far their edge is below the roof's foot.
OVER = 0.12
DROP = OVER * math.tan(SLOPE)
#: The joint across a gable, above which its boards stand out.
JOINT = FOOT + 0.71 * (RIDGE - FOOT)
#: The footing stands this far out from the logs, and its front face is this far from the middle.
OUT = 0.12
Z = DEPTH / 2 + OUT
DOOR = (0.62, 0.42, 1.58, 2.37)
CHIMNEY, TOP = (1.05, 0.0), RIDGE + 1.05

LOGS = ['#46352b', '#3e3027', '#4c3b2d', '#423227']
GRAIN, CHINK = '#80644a', '#ece6d6'
BOARD, BATTEN, UNDER = '#49392d', '#5b4737', '#6b5340'
GREEN, WHITE, IRON = '#4f6a58', '#f1ede2', '#3a3632'
STONE, STONE_TOP = '#b9b3a4', '#c7c1b2'
#: A log wall from far away: seven parts of log to three of chinking.
FAR_WALL = '#756658'
STACK, CAP = '#9a958a', '#7d796f'
#: What the game paints: white, and greys for the darker shades of the paint.
PAINT, PAINT_UNDER, PAINT_EDGE = ['#ffffff', '#f1f1f1', '#e4e4e4', '#f8f8f8'], '#a9a9a9', '#c9c9c9'
if PLAIN:
    PAINT = [BOARD]
    PAINT_UNDER = PAINT_EDGE = CHINK = GRAIN = STONE = STONE_TOP = STACK = CAP = UNDER = BOARD

long_courses = [(SILL + k * PITCH, SILL + k * PITCH + LOG) for k in range(COURSES)]
#: The logs of the end walls lie half a course higher, across those of the long walls.
end_courses = [(v0 + PITCH / 2, v1 + PITCH / 2) for v0, v1 in long_courses]

start()
house = House()

# --- The roof, white for the game to paint ------------------------------------------------------------------------
roof = house.gable_roof(2 * RUN, 2 * ENDS, FOOT, RIDGE, PAINT, 9, over=OVER, ends=0.32, axis='x', pieces=2, thick=0.09, step=0.05,
                        under=PAINT_UNDER, edge=PAINT_EDGE, salt=4)
if not PLAIN:
    house.ridge_cap(roof, '#dcdcdc', wide=0.3, thick=0.05, more=0.03)
tiles = house.node('roof')

# --- The walls: each a sheet of logs that runs on past the corners, with its windows nailed onto it ---------------
on = walls(LENGTH - 2 * PROUD, DEPTH - 2 * PROUD)
front = on['front']
for name, courses, salt in (('front', long_courses, 1), ('back', long_courses, 2), ('left', end_courses, 3), ('right', end_courses, 4)):
    half = (LENGTH if name in ('front', 'back') else DEPTH) / 2 - PROUD
    log_slab(house, on[name], half, courses, LOGS, CHINK, GRAIN, PAST, PROUD, salt=salt)


def light(name, u, courses, glass, small=False):
    """A window on a log wall, its casing from the top of one log to the foot of the top one."""
    low, high = courses[3 if small else 2][1], courses[5][0]
    casement(house, on[name], u, (low + high) / 2, 0.52 if small else 0.66, high - low, glass, GREEN, WHITE, out=0.12,
             border=0.05 if small else 0.06, bars=(1, 0) if small else (1, 2))


if not PLAIN:
    light('front', -3.6, long_courses, PANES[2])
    light('front', -1.5, long_courses, PANES[0])
    light('front', 3.4, long_courses, DARK, small=True)
    light('back', -2.2, long_courses, PANES[1])
    light('back', 2.0, long_courses, DARK)
    for u, glass in ((-2.0, PANES[3]), (0.0, DARK), (2.0, PANES[1])):
        light('left', u, end_courses, glass)
    # The door's frame.
    u0, v0, u1, v1 = DOOR
    for a, b in (((u0 - 0.06, SILL + 0.02), (u0 - 0.06, v1 + 0.06)), ((u1 + 0.06, SILL + 0.02), (u1 + 0.06, v1 + 0.06)), ((u0 - 0.12, v1 + 0.06), (u1 + 0.12, v1 + 0.06))):
        house.bar(front(a[0], a[1], 0.06), front(b[0], b[1], 0.06), front.out, 0.12, 0.07, GREEN)
    # The uprights that clamp the logs together, bolted through between the windows.
    for name, us in (('front', (-2.55, 2.45)), ('back', (-0.1,)), ('left', (-1.0, 1.0)), ('right', (-1.4, 1.4))):
        low = (long_courses if name in ('front', 'back') else end_courses)[0][0] + 0.06
        for u in us:
            house.box((u - 0.065, low, PROUD - 0.02), (u + 0.065, FOOT - 0.03, PROUD + 0.05), LOGS[1], on[name], soft=True)

# The footing: whitewashed stone, higher under the end walls, whose first logs lie across those of the long ones.
house.box((-LENGTH / 2 - OUT, -0.5, -Z), (LENGTH / 2 + OUT, SILL, Z), STONE, bevel=0.04, top=STONE_TOP)
if not PLAIN:
    for side in (-1, 1):
        x0, x1 = sorted((side * (LENGTH / 2 - 0.28), side * (LENGTH / 2 + OUT - 0.03)))
        house.box((x0, SILL - 0.05, -DEPTH / 2 + 0.24), (x1, end_courses[0][0], DEPTH / 2 - 0.24), STONE)

# --- The roof space, boarded at both ends -----------------------------------------------------------------------
gables = {'left': Place((-ENDS, 0, 0), (0, 0, 1)), 'right': Place((ENDS, 0, 0), (0, 0, -1))}
attic(house, 2 * ENDS, HALF, FOOT, APEX, BOARD, {}, UNDER)
if not PLAIN:
    crown = HALF * (APEX - JOINT) / (APEX - FOOT)
    for name, lit in (('left', (PANES[1], DARK)), ('right', (DARK, PANES[3]))):
        place = gables[name]
        taken = [casement(house, place, u, 3.98, 0.64, 0.8, glass, GREEN, WHITE, out=0.07, border=0.05, inset=0.03, bars=(1, 1))
                 for u, glass in zip((-0.95, 0.95), lit)]
        casement(house, place, 0, 5.56, 0.43, 0.43, DARK, GREEN, WHITE, out=0.06, border=0.045, inset=0.03, bars=(0, 0))
        # Battens over the joints of the boards, up to the joint across the gable, and a few above it.
        house.boarded(place, HALF, FOOT + 0.2, lambda u: min(JOINT, FOOT + (APEX - FOOT) * (1 - u / HALF)) - 0.02, taken, BATTEN, 0.5, 0.07, 0.03)
        house.loft([[place(u, v, d) for d, v in ((-0.01, JOINT - 0.1), (0.09, JOINT - 0.06), (0.09, JOINT - 0.02), (-0.01, JOINT + 0.03))]
                    for u in (-crown - 0.03, crown + 0.03)], BATTEN)
        for k in (-1, 1):
            house.bar(place(k * 0.3, JOINT + 0.02, 0.0), place(k * 0.3, APEX - 0.5, 0.0), place.out, 0.07, 0.03, BATTEN)
        # The board along the foot of the gable.
        house.box((-HALF + 0.02, FOOT + 0.02, -0.02), (HALF - 0.02, FOOT + 0.19, 0.075), GREEN, place)
    # The ends of the beams that carry the eaves, under the boards.
    for z0, z1 in ((-HALF + 0.06, -DEPTH / 2 + 0.1), (DEPTH / 2 - 0.1, HALF - 0.06)):
        for x in (-4.2, 0.0, 4.2):
            house.box((x - 0.08, FOOT - 0.17, z0), (x + 0.08, FOOT + 0.02, z1), UNDER, soft=True)
    # The boards up the verges.
    house.barge(roof, BATTEN, high=0.24, thick=0.05, up=0.03)

# --- The chimney, on the ridge, under its pair of arches --------------------------------------------------------
x = CHIMNEY[0]
house.box((x - 0.31, RIDGE - 0.9, -0.31), (x + 0.31, TOP - 0.1, 0.31), STACK)
house.box((x - 0.42, TOP - 0.12, -0.42), (x + 0.42, TOP, 0.42), CAP, bevel=0.035)
if not PLAIN:
    hood = Place((CHIMNEY[0], TOP - 0.01, -0.3), (1, 0, 0))
    for at in (-0.155, 0.155):
        arch = [(at + math.cos(t) * r, 0.02 + math.sin(t) * r * 1.25) for r, turns in ((0.15, range(4)), (0.09, range(3, -1, -1)))
                for t in (math.pi * q / 3 for q in turns)]
        house.plate(hood, arch, 0, 0.6, CAP, crease=50)

    # --- What hangs on the walls ----------------------------------------------------------------------------------
    house.lamp(front.moved(d=PROUD), 0.2, 2.02, IRON)
    for u in (-3.6, -1.5):
        house.box((u - 0.3, 1.14, 0.1), (u + 0.3, 1.28, 0.25), BATTEN, front)
        house.box((u - 0.27, 1.26, 0.12), (u + 0.27, 1.37, 0.23), '#c4473b', front, soft=True)
    # Gutters along both eaves, of the kind hollowed from half a trunk.
    for side in (-1, 1):
        z = side * (RUN + OVER + 0.08)
        house.gutter((-ENDS - 0.2, FOOT - DROP + 0.05, z), (ENDS + 0.2, FOOT - DROP + 0.05, z), (0, 0, side), '#6f5a47', size=0.09)

body = house.node('body')
nodes = [body, tiles]

if not PLAIN:
    # --- The door, white for the game to paint: ledged and braced ---------------------------------------------------
    u0, v0, u1, v1 = DOOR
    middle = (v0 + v1) / 2
    house.box((u0, v0, 0.02), (u1, v1, 0.1), '#ffffff', front)
    for v in (v0 + 0.22, v1 - 0.22):
        house.bar(front(u0 + 0.03, v, 0.1), front(u1 - 0.03, v, 0.1), front.out, 0.14, 0.03, '#e2e2e2')
    house.bar(front(u1 - 0.1, v0 + 0.3, 0.1), front(u0 + 0.1, v1 - 0.3, 0.1), front.out, 0.12, 0.022, '#e2e2e2')
    door = house.node('door')

    # --- Shutters to the two windows of the living room, white for the game to paint --------------------------------
    low, high = long_courses[2][1], long_courses[5][0]
    for u in (-3.6, -1.5):
        for side in (-1, 1):
            a, b = sorted((u + side * 0.35, u + side * 0.65))
            house.box((a, low + 0.02, PROUD + 0.005), (b, high - 0.02, PROUD + 0.045), '#ffffff', front)
            for v in (low + 0.16, high - 0.16):
                house.bar(front(a + 0.02, v, PROUD + 0.045), front(b - 0.02, v, PROUD + 0.045), front.out, 0.09, 0.022, '#dedede')
    shutters = house.node('shutters')
    nodes += [door, shutters]

# --- Shade, the simple shape for far away, and out ------------------------------------------------------------------
bake_shade(nodes, reach=1.0, darkest=0.55)
if not PLAIN:
    darken_low(body, 0.0, 1.3, 0.1)
    darken_low(tiles, FOOT - 0.3, RIDGE, 0.1)

    # Far away: the footing, the logs and their chinking in one colour, the roof space and the chimney; and, each
    # white for the game to paint, the roof as two plain slabs, the door and the shutters.
    house.box((-LENGTH / 2 - OUT, -0.5, -Z), (LENGTH / 2 + OUT, SILL, Z), STONE)
    far_house(house, on, LENGTH - 2 * PROUD, DEPTH - 2 * PROUD, SILL - 0.02, FOOT + 0.02, FAR_WALL)
    attic(house, 2 * ENDS, HALF, FOOT, APEX, BOARD, {}, UNDER)
    x = CHIMNEY[0]
    house.box((x - 0.34, RIDGE - 0.9, -0.34), (x + 0.34, TOP + 0.1, 0.34), STACK)
    far = far_node(house, 'far')
    for side in (-1, 1):
        # Its upper side in three, for the shade comes down it.
        top = [((RUN + OVER) * t, RIDGE + 0.2 + (FOOT - DROP - RIDGE - 0.04) * t) for t in (1, 0.85, 0.55, 0)]
        house.loft([[Vector((x, y, side * z)) for z, y in ((0, RIDGE + 0.02), (RUN + OVER, FOOT - DROP), *top)] for x in (-ENDS - 0.32, ENDS + 0.32)], PAINT[1])
    far_roof = far_node(house, 'far.roof')
    house.box((DOOR[0], DOOR[1], -0.1), (DOOR[2], DOOR[3], 0.11), '#ffffff', front)
    far_door = far_node(house, 'far.door')
    for u in (-3.6, -1.5):
        for side in (-1, 1):
            a, b = sorted((u + side * 0.35, u + side * 0.65))
            house.box((a, low + 0.02, -0.05), (b, high - 0.02, PROUD + 0.05), '#ffffff', front)
    far_shutters = far_node(house, 'far.shutters')
    seen_as([far, far_roof, far_door, far_shutters], nodes, painted=(far_roof, far_door, far_shutters))
    not_too_dark([far_roof, far_door, far_shutters])
    add_point('smoke', TO_MODEL @ Vector((CHIMNEY[0], TOP + 0.3, CHIMNEY[1])))

export('prop', __file__)
