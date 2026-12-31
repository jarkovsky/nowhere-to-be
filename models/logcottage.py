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
# it, Y up, Z out of the front, the long wall with the door (see kit/house). What changes from one cottage to the
# next is in nodes of its own: `roof`, `door` and `shutters` are white, for the game to paint; `steps`, or else
# `porch` with `porch.roof`; `shed` with `shed.roof`, `bench` and `woodpile`; and a post and a length of rails
# for a fence.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import add_point, export, start
from kit.house import DARK, PANES, TO_MODEL, House, Opening, Place, rect, walls, window
from kit.lakeland import attic, log_wall, split_wood, storey, stump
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
BARK, SAWN, SAWN_SHADE = ['#5a4636', '#4e3c2e', '#66503c'], ['#c9a875', '#bd9a66', '#d2b382'], ['#a38458', '#96784f']
POST, PLANK = '#6a5340', ['#a58a66', '#9a7f5c', '#b0956f']
if PLAIN:
    PAINT = [BOARD]
    PAINT_UNDER = PAINT_EDGE = CHINK = STONE = STONE_TOP = STACK = CAP = UNDER = BOARD

long_courses = [(SILL + k * PITCH, SILL + k * PITCH + LOG) for k in range(COURSES)]
#: The logs of the end walls lie half a course higher, across those of the long walls.
end_courses = [(v0 + PITCH / 2, v1 + PITCH / 2) for v0, v1 in long_courses]

start()
house = House()

# --- The roof, white for the game to paint ------------------------------------------------------------------------
roof = house.gable_roof(2 * RUN, 2 * ENDS, FOOT, RIDGE, PAINT, 11, over=OVER, ends=0.32, axis='x', pieces=3, thick=0.09, step=0.05,
                        under=PAINT_UNDER, edge=PAINT_EDGE, salt=4)
if not PLAIN:
    house.ridge_cap(roof, '#dcdcdc', wide=0.3, thick=0.05, more=0.03)
tiles = house.node('roof')

# --- The walls: chinking, with the windows and the door let into it, and the logs over it ----------------------
chinking = {name: [] for name in ('front', 'back', 'left', 'right')}
finish = []
on = walls(LENGTH - 2 * PROUD, DEPTH - 2 * PROUD)
front = on['front']


def light(name, u, courses, glass, small=False):
    """A window in a log wall, its casing from the top of one log to the foot of the top one."""
    place = on[name]
    low, high = courses[3 if small else 2][1], courses[5][0]
    wide = 0.52 if small else 0.66
    frame, casing = (0.035, 0.05) if small else (0.04, 0.06)
    inset = frame + casing
    hole, bars = window(place, u, (low + high) / 2, wide - 2 * inset, high - low - 2 * inset, glass, WHITE, frame,
                        casing=(casing, GREEN), out=0.085, deep=0.1, bars=(1, 0) if small else (1, 2), plain=small)
    chinking[name].append(hole)
    finish.append(bars)
    finish.append(lambda made: made.sill(place, u - wide / 2 - 0.03, u + wide / 2 + 0.03, low + 0.02, 0.15, WHITE, thick=0.06))


if not PLAIN:
    light('front', -3.6, long_courses, PANES[2])
    light('front', -1.5, long_courses, PANES[0])
    light('front', 3.4, long_courses, DARK, small=True)
    light('back', -2.2, long_courses, PANES[1])
    light('back', 2.0, long_courses, DARK)
    for u, glass in ((-2.0, PANES[3]), (0.0, DARK), (2.0, PANES[1])):
        light('left', u, end_courses, glass)
    chinking['front'].append(Opening(rect(*DOOR), [
        (0.12, 0, GREEN), (0.12, 0.085, GREEN), (0.03, 0.085, GREEN), (0.03, -0.07, WHITE), (0, -0.07, WHITE)], '#2a2521', foot=False))

storey(house, LENGTH - 2 * PROUD, DEPTH - 2 * PROUD, SILL - 0.05, FOOT + 0.1, CHINK, chinking, levels=(1.2,))
if not PLAIN:
    for done in finish:
        done(house)
    for name, courses, salt in (('front', long_courses, 1), ('back', long_courses, 2), ('left', end_courses, 3), ('right', end_courses, 4)):
        half = (LENGTH if name in ('front', 'back') else DEPTH) / 2 - PROUD
        log_wall(house, on[name], half, courses, chinking[name], LOGS, PAST, PROUD, grain=GRAIN, salt=salt)
    # The uprights that clamp the logs together, bolted through between the windows.
    for name, us in (('front', (-2.55, 2.45)), ('back', (-0.1,)), ('left', (-1.0, 1.0)), ('right', (-1.4, 1.4))):
        low = (long_courses if name in ('front', 'back') else end_courses)[0][0] + 0.06
        for u in us:
            house.box((u - 0.065, low, PROUD - 0.02), (u + 0.065, FOOT - 0.03, PROUD + 0.05), LOGS[1], on[name], soft=True)

# The footing: whitewashed stone, higher under the end walls, whose first logs lie across those of the long ones.
house.box((-LENGTH / 2 - OUT, -0.5, -Z), (LENGTH / 2 + OUT, SILL, Z), STONE, bevel=0.04, top=STONE_TOP)
if not PLAIN:
    for side in (-1, 1):
        x0, x1 = sorted((side * (LENGTH / 2 - 0.28), side * (LENGTH / 2 + OUT)))
        house.box((x0, SILL - 0.05, -DEPTH / 2 + 0.24), (x1, end_courses[0][0], DEPTH / 2 - 0.24), STONE)

# --- The roof space, boarded at both ends -----------------------------------------------------------------------
boarding = {'left': [], 'right': []}
gables = {'left': Place((-ENDS, 0, 0), (0, 0, 1)), 'right': Place((ENDS, 0, 0), (0, 0, -1))}
after = []
if not PLAIN:
    for name, lit in (('left', (PANES[1], DARK)), ('right', (DARK, PANES[3]))):
        place = gables[name]
        for u, glass in zip((-0.95, 0.95), lit):
            hole, bars = window(place, u, 3.98, 0.46, 0.62, glass, WHITE, 0.04, casing=(0.05, GREEN), out=0.035, deep=0.09, bars=(1, 2))
            boarding[name].append(hole)
            after.append(bars)
            # A board over it, to throw the rain clear.
            after.append(lambda made, place=place, u=u: made.loft(
                [[place(at, v, d) for d, v in ((-0.01, 4.47), (0.15, 4.42), (0.15, 4.45), (-0.01, 4.52))] for at in (u - 0.4, u + 0.4)], BATTEN))
            after.append(lambda made, place=place, u=u: made.sill(place, u - 0.36, u + 0.36, 3.6, 0.12, WHITE, thick=0.05))
        hole, bars = window(place, 0, 5.56, 0.28, 0.28, DARK, WHITE, 0.035, casing=(0.04, GREEN), out=0.03, deep=0.07, plain=True)
        boarding[name].append(hole)

attic(house, 2 * ENDS, HALF, FOOT, APEX, BOARD, boarding, UNDER, levels=(JOINT,))
if not PLAIN:
    for done in after:
        done(house)
    crown = HALF * (APEX - JOINT) / (APEX - FOOT)
    for name, place in gables.items():
        # Battens over the joints of the boards, up to the joint across the gable; above it the boards stand out.
        house.boarded(place, HALF, FOOT + 0.2, lambda u: min(JOINT, FOOT + (APEX - FOOT) * (1 - u / HALF)) - 0.02, boarding[name], BATTEN, 0.42, 0.07, 0.03)
        house.plate(place, [(-crown, JOINT), (crown, JOINT), (0, APEX - 0.02)], -0.02, 0.05, BOARD)
        house.loft([[place(u, v, d) for d, v in ((-0.01, JOINT - 0.1), (0.09, JOINT - 0.06), (0.09, JOINT - 0.02), (-0.01, JOINT + 0.03))]
                    for u in (-crown - 0.03, crown + 0.03)], BATTEN)
        for k in (-1, 0, 1):
            house.bar(place(k * 0.42, JOINT + 0.02, 0.05), place(k * 0.42, APEX - 0.1 - abs(k) * 0.52, 0.05), place.out, 0.07, 0.03, BATTEN)
        # The board along the foot of the gable.
        house.box((-HALF + 0.02, FOOT + 0.02, -0.02), (HALF - 0.02, FOOT + 0.19, 0.075), GREEN, place)
    # The ends of the beams that carry the eaves, under the boards.
    for z0, z1 in ((-HALF + 0.06, -DEPTH / 2 + 0.1), (DEPTH / 2 - 0.1, HALF - 0.06)):
        for x in (-4.2, -2.1, 0.0, 2.1, 4.2):
            house.box((x - 0.08, FOOT - 0.17, z0), (x + 0.08, FOOT + 0.02, z1), UNDER, soft=True)
    # The boards up the verges.
    house.barge(roof, BATTEN, high=0.24, thick=0.05, up=0.03)

# --- The chimney, on the ridge, under its pair of arches --------------------------------------------------------
house.chimney(CHIMNEY[0], CHIMNEY[1], RIDGE - 0.9, TOP, 0.62, 0.62, STACK, CAP)
if not PLAIN:
    hood = Place((CHIMNEY[0], TOP - 0.01, -0.3), (1, 0, 0))
    for at in (-0.155, 0.155):
        arch = [(at + math.cos(t) * r, 0.02 + math.sin(t) * r * 1.25) for r, turns in ((0.15, range(5)), (0.09, range(4, -1, -1)))
                for t in (math.pi * q / 4 for q in turns)]
        house.plate(hood, arch, 0, 0.6, CAP, crease=50)

    # --- What hangs on the walls ----------------------------------------------------------------------------------
    house.lamp(front.moved(d=PROUD), 0.2, 2.02, IRON)
    house.box((1.4, 1.3, -0.02), (1.47, 1.44, 0.03), IRON, front, soft=True)
    for u in (-3.6, -1.5):
        house.box((u - 0.3, 1.14, 0.07), (u + 0.3, 1.28, 0.22), BATTEN, front)
        house.box((u - 0.27, 1.26, 0.09), (u + 0.27, 1.37, 0.2), '#c4473b', front, soft=True)
    # Gutters along both eaves, of the kind hollowed from half a trunk.
    for side in (-1, 1):
        z = side * (RUN + OVER + 0.08)
        house.gutter((-ENDS - 0.2, FOOT - DROP + 0.05, z), (ENDS + 0.2, FOOT - DROP + 0.05, z), (0, 0, side), '#6f5a47', size=0.09)

body = house.node('body')
nodes, extras = [body, tiles], []

if not PLAIN:
    # --- The door, white for the game to paint: ledged and braced ---------------------------------------------------
    u0, v0, u1, v1 = DOOR
    middle = (v0 + v1) / 2
    house.box((u0, v0, -0.06), (u1, v1, -0.02), '#ffffff', front)
    for v in (v0 + 0.22, middle, v1 - 0.22):
        house.box((u0 + 0.03, v - 0.07, -0.03), (u1 - 0.03, v + 0.07, 0.0), '#e2e2e2', front)
    for a, b in ((v0 + 0.3, middle - 0.08), (middle + 0.08, v1 - 0.3)):
        house.bar(front(u1 - 0.1, a, -0.02), front(u0 + 0.1, b, -0.02), front.out, 0.12, 0.022, '#e2e2e2')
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

    # --- The steps to the door, where there is no porch -------------------------------------------------------------
    house.box((0.3, -0.4, Z - 0.02), (1.9, 0.2, Z + 0.78), STONE, bevel=0.03, top=STONE_TOP)
    house.box((0.45, 0.0, Z - 0.02), (1.75, 0.4, Z + 0.4), STONE, bevel=0.03, top=STONE_TOP)
    extras.append(house.node('steps'))

    # --- Or the porch: a boarded floor before the door, and two posts under a little roof of its own, whose ridge
    # runs back into the slope of the big one ---------------------------------------------------------------------
    middle, reach = (DOOR[0] + DOOR[2]) / 2, 1.3
    house.box((middle - 1.05, -0.4, Z - 0.02), (middle + 1.05, 0.3, Z + reach - 0.06), STONE)
    house.deck((middle - 1.12, 0.41, Z - 0.02), (middle + 1.12, 0.41, Z + reach), PLANK, 7, thick=0.11)
    house.box((middle - 0.6, -0.4, Z + reach - 0.02), (middle + 0.6, 0.2, Z + reach + 0.4), STONE, bevel=0.03, top=STONE_TOP)
    eave, ridge = 2.62, 3.36
    for side in (-1, 1):
        x = middle + side * 0.98
        house.box((x - 0.06, 0.4, Z + reach - 0.2), (x + 0.06, eave - 0.1, Z + reach - 0.08), POST)
        house.beam((x, eave - 0.62, Z + reach - 0.14), (x - side * 0.45, eave - 0.14, Z + reach - 0.14), 0.07, 0.07, POST)
        house.beam((x, eave - 0.09, Z + reach - 0.14), (x, eave - 0.09, HALF - 0.1), 0.1, 0.1, POST, soft=False)
        house.beam((x, 1.3, Z + reach - 0.14), (x, 1.3, Z - 0.02), 0.06, 0.08, POST)
    house.beam((middle - 1.16, eave - 0.04, Z + reach - 0.14), (middle + 1.16, eave - 0.04, Z + reach - 0.14), 0.1, 0.12, POST, soft=False)
    gable = Place((middle, 0, Z + reach - 0.1), (1, 0, 0))
    house.plate(gable, [(-1.02, eave + 0.02), (1.02, eave + 0.02), (0, ridge - 0.06)], -0.02, 0.02, BOARD)
    house.boarded(gable, 1.0, eave + 0.03, lambda u: eave + 0.02 + (ridge - eave - 0.1) * (1 - u / 1.02), [], BATTEN, 0.34, 0.06, 0.028)
    extras.append(house.node('porch'))
    deep = Z + reach + 0.05 - (HALF - 0.75)
    house.gable_roof(2.2, deep, eave, ridge, PAINT, 4, x=middle, z=HALF - 0.75 + deep / 2, over=0.16, ends=0.0, front=0.12, axis='z',
                     pieces=2, thick=0.06, step=0.04, under=PAINT_UNDER, edge=PAINT_EDGE, salt=21)
    extras.append(house.node('porch.roof'))

    # --- A bench against the wall under the living room's windows: a plank on two lengths of trunk -------------------
    for x in (-3.15, -1.95):
        stump(house, x, Z + 0.2, -0.3, 0.42, 0.15, BARK[0], SAWN[1], salt=x)
    house.box((-3.5, 0.42, Z + 0.02), (-1.6, 0.48, Z + 0.4), PLANK[0], bevel=0.012, top=PLANK[2])
    extras.append(house.node('bench'))

    # --- Split wood stacked against the back wall, between two stakes -----------------------------------------------
    pile = Place((4.5, 0, -Z - 0.52), (-1, 0, 0))
    split_wood(house, pile, 0.0, 2.3, 0.05, 5, 0.5, BARK, SAWN, SAWN_SHADE, salt=2)
    for u in (-0.06, 2.36):
        house.box((u - 0.045, -0.4, -0.3), (u + 0.045, 1.1, -0.21), POST, pile, soft=True)
    house.box((0.06, -0.3, -0.45), (2.24, 0.05, -0.05), POST, pile)
    extras.append(house.node('woodpile'))

    # --- The lean-to against the far end, where the wood is kept dry: posts, a boarded back, and its own roof --------
    X, wide = ENDS, 2.45
    high, low = FOOT - 0.16, FOOT - 0.16 - wide * 0.27
    for z in (-2.25, 1.85):
        house.box((X + wide - 0.24, -0.4, z - 0.07), (X + wide - 0.1, low + 0.02, z + 0.07), POST)
    house.beam((X + wide - 0.17, low - 0.05, -2.5), (X + wide - 0.17, low - 0.05, 2.1), 0.12, 0.14, POST, soft=False)
    house.beam((X + 0.06, high - 0.14, -2.5), (X + 0.06, high - 0.14, 2.1), 0.1, 0.14, POST, soft=False)
    for z in (-2.25, -0.2, 1.85):
        house.beam((X + 0.02, high - 0.02, z), (X + wide - 0.1, low + 0.06, z), 0.08, 0.1, POST)
    back = Place((X + wide / 2, 0, -2.3), (-1, 0, 0))
    house.box((-wide / 2 + 0.17, 0.08, -0.05), (wide / 2 - 0.02, low - 0.1, 0.0), BOARD, back)
    house.boarded(back, wide / 2 - 0.1, 0.1, lambda u: low - 0.12, [], BATTEN, 0.32, 0.06, 0.028)
    stack = Place((X + wide - 0.45, 0, 1.6), (0, 0, -1))
    split_wood(house, stack, 0.0, 2.8, 0.05, 6, 0.6, BARK, SAWN, SAWN_SHADE, salt=7)
    house.box((0.06, -0.3, -0.55), (2.74, 0.05, -0.05), POST, stack)
    # The block the wood is split on, an axe left standing in it.
    stump(house, X + 0.8, 1.8, -0.3, 0.5, 0.24, BARK[1], SAWN[1], sides=8, salt=3)
    house.beam((X + 0.76, 0.52, 1.78), (X + 0.5, 1.12, 1.9), 0.035, 0.045, PLANK[1])
    house.box((X + 0.7, 0.47, 1.7), (X + 0.82, 0.62, 1.86), IRON, soft=True)
    extras.append(house.node('shed'))
    slant = (wide + 0.25) * math.hypot(1, 0.27)
    house.slope((X - 0.02, high, -2.62), (0, 0, 1), (1, -0.27, 0), 4.84, slant, PAINT, 5, pieces=3, thick=0.06, step=0.045,
                under=PAINT_UNDER, edge=PAINT_EDGE, salt=11)
    extras.append(house.node('shed.roof'))

    # --- A post and a length of rails for the fence along the garden, which the game lays over the ground ------------
    FX, FZ = -8.2, 5.2
    house.loft([[Vector((FX + math.cos(t) * r, y, FZ + math.sin(t) * r)) for t in (math.pi * (2 * k + 1) / 5 for k in range(5))]
                for r, y in ((0.09, -0.45), (0.085, 1.02), (0.05, 1.1))], BARK[0], 50, ends=SAWN[1])
    extras.append(house.node('fence.post', (FX, 0, FZ)))
    for y, sag, tone in ((0.86, 0.02, BARK[2]), (0.46, -0.015, BARK[1])):
        section = [(-0.05, -0.035), (0.05, -0.045), (0.015, 0.05)]
        house.loft([[Vector((FX + u, y + v + (sag if k == 1 else 0), FZ + 0.03 + w)) for w, v in section]
                    for k, u in enumerate((-0.12, 1.05, 2.22))], tone, 40, ends=SAWN[0])
    extras.append(house.node('fence.rail', (FX, 0, FZ)))

# --- Shade, the simple shape for far away, and out ------------------------------------------------------------------
bake_shade(nodes, reach=1.0, darkest=0.55)
if not PLAIN:
    for extra in extras:
        bake_shade([extra], among=[extra, body, tiles], reach=1.0, darkest=0.55)
    darken_low(body, 0.0, 1.3, 0.1)
    darken_low(tiles, FOOT - 0.3, RIDGE, 0.1)

    # Far away the logs and the chinking are one colour, and the roof two plain slabs.
    house.box((-LENGTH / 2, SILL, -DEPTH / 2), (LENGTH / 2, FOOT, DEPTH / 2), FAR_WALL)
    house.box((-LENGTH / 2 - OUT, -0.5, -Z), (LENGTH / 2 + OUT, SILL, Z), STONE)
    attic(house, 2 * ENDS, HALF, FOOT, APEX, BOARD, {}, UNDER)
    house.box((CHIMNEY[0] - 0.33, RIDGE - 0.9, -0.33), (CHIMNEY[0] + 0.33, TOP, 0.33), STACK)
    far = house.node('far')
    for side in (-1, 1):
        house.loft([[Vector((x, y, side * z)) for z, y in ((0, RIDGE + 0.02), (RUN + OVER, FOOT - DROP), (RUN + OVER, FOOT - DROP + 0.16), (0, RIDGE + 0.2))]
                    for x in (-ENDS - 0.32, ENDS + 0.32)], PAINT[1])
    far_roof = house.node('far.roof')
    bake_shade([far, far_roof], reach=1.0, darkest=0.6)
    add_point('smoke', TO_MODEL @ Vector((CHIMNEY[0], TOP + 0.3, CHIMNEY[1])))

export('landmark', __file__)
