# The boathouse on the shore of the hamlet's lake: a low, wide shed of upright planks gone grey, every plank a
# shade of its own, under a shallow roof of wooden shingles that hangs far out all round on purlins whose ends
# show under its edges. The gable towards the land has a plank door on two long straps and a walkway of planks
# up to it; the one towards the water is open under its tie beam, for the boats inside on their two sleepers.
# Its floor is the shore's shingle, which goes on out of its mouth as far as the bank begins to fall, and from
# there a slip runs down into the water: a ramp of shingle built out from the bank between two rows of
# boulders, less steep than the bank is, with poles laid across it a long stride apart for a keel to slide on.
#
# Traced from the boathouse on the Obersee, above the Königssee in the Berchtesgaden Alps:
#   https://commons.wikimedia.org/wiki/File:Bootshaus_am_Obersee.jpg  (its landward gable square on, the door open)
#   https://commons.wikimedia.org/wiki/File:Obersee_mit_Bootshaus.jpg  (the same from the side, the door shut)
# What the photographs give, taking the door as 1.9 m tall:
#   - the gable is 6.3 m across and its eaves are 1.65 m above the walkway, lower than the top of the door
#   - the ridge is 3.5 m above the walkway: the roof rises 29 degrees
#   - the roof is 7.2 m across, so it hangs 0.45 m out over each wall, and as far out over the gable
#   - the planks are 0.2 to 0.35 m wide, butted, from pale grey to nearly black where the wet has stood in them
#   - the door is 0.95 m wide, in the middle, of five planks under two straps; the walkway is as wide as the door
#   - a block under the roof's edge at the ridge and near each eave: the ends of the purlins
# Neither shows how long it is or its side to the water. Here it is 7.0 m long, enough for a rowing boat of
# 4.4 m, and open to the water as boathouses on these lakes are; and it stands on the shore, not in the shallows.
# The slip is that of the boathouses on the shore at Geiranger, where every one has its own:
#   https://commons.wikimedia.org/wiki/File:Båtopptrekk,_Geiranger-1.JPG  (three of them, from the water)
#   https://commons.wikimedia.org/wiki/File:Båtopptrekk,_Geiranger.JPG  (the same slips, along the shore)
# What those give, taking a boathouse's doors as 1.8 m tall:
#   - no rails: bare poles a hand thick and 3 to 3.5 m long lie across the slip, on the shingle and half in it,
#     0.6 to 0.9 m apart, none quite square to it, from the doors down and on under the water
#   - a row of boulders down each side keeps the shingle in: 0.4 to 0.9 m long, knee high at the most
#   - nothing grows on it; the grass begins behind the boulders
#
# The slip is a node of its own, `slip`, made level about its upper end: the code tips it down to the water,
# one metre in six and a half. The bank under it falls twice as fast, so its bed and its boulders go deeper
# the further out they are, to stand in the ground all the way.
#
# Its places are those of src/world/landmarks/hamlet.js: X to the right as you stand at the water looking in,
# Y up, Z out of the open front towards the water (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import House, Place, chance, walls
from kit.lakeland import far_house, plank_wall
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

WIDE, LONG = 6.0, 7.0
W, L = WIDE / 2, LONG / 2
EAVE, SLOPE = 1.8, math.radians(28.7)
RIDGE = EAVE + W * math.tan(SLOPE)
OVER, VERGE, THICK = 0.5, 0.45, 0.07
#: How far the planks go into the ground, and the tie beam across the open front.
SUNK, TIE = 0.4, EAVE - 0.22
DOOR = (-0.475, 0.06, 0.475, 1.96)

PLANKS = ['#8b7c69', '#7a6c5b', '#97876f', '#6b5e50', '#857563', '#5b4f44']
INSIDE, BEAM = '#4d443b', '#6a5c4d'
SHINGLES, SHINGLE_UNDER, SHINGLE_EDGE = ['#8c867b', '#7e786e', '#979186', '#868075'], '#5a5148', '#6f695f'
VERGE_BOARD, STRAP = '#75695a', '#b3a791'
WALK = ['#a39683', '#94887a', '#ada08c']
SHINGLE, POLES = '#8f8777', ['#84786a', '#746a5e', '#91857a']
BOULDERS = ['#9c988d', '#928e84', '#a5a196']
#: How far out of the shed's middle the shingle goes before its mouth, where the slip begins, and how long that is.
APRON, SLIP = 4.8, 6.0
#: A pole of the slip: how thick, and how far apart they lie.
POLE, STRIDE = 0.06, 0.6
if PLAIN:
    PLANKS = [PLANKS[0]]
    SHINGLES = [SHINGLES[0]]


def under_roof(u):
    """How high a gable's planks go at `u` from its middle: to just under the shingles."""
    return EAVE + (RIDGE - EAVE) * (1 - abs(u) / W) - 0.05


start()
house = House()


def pole(k, z, y):
    """The slip's pole number `k`, across it at `z` with its middle `y` high: none is quite square or as long as the next."""
    reach = 1.35 + 0.22 * chance(k, 2.3)
    skew, shift = 0.14 * (chance(k, 5.9) - 0.5), 0.24 * (chance(k, 8.1) - 0.5)
    house.pipe([(shift - reach, y, z - skew), (shift + reach, y + 0.012 * (k % 3 - 1), z + skew)], POLE, POLES[k % 3])


def boulder(at, wide, long, high, sunk, colour, salt):
    """A boulder of the slip's rows, its foot `sunk` under `at`: five-sided, widest a little over the shingle and
    drawn in to a small crown, none of it level enough or broad enough to stand on."""
    x, y, z = at
    turn = math.tau * chance(salt, 1.3)

    def ring(height, by, rough):
        found = []
        for k in range(5):
            a = turn + math.tau * k / 5
            r = by * (1 - rough * chance(salt, k, 2.9))
            found.append(Vector((x + math.cos(a) * wide / 2 * r, y + height * (1 - 0.2 * rough * chance(salt, k, 6.1)), z + math.sin(a) * long / 2 * r)))
        return found

    house.loft([ring(-sunk, 0.95, 0.0), ring(0.5 * high, 1.0, 0.25), ring(high, 0.3, 0.45)], colour, crease=50)


# --- The walls: the two long ones, the gable to the land, and the gable over the open front ----------------------
for side, salt in ((-1, 1), (1, 2)):
    plank_wall(house, Place((side * W, 0, 0), (0, 0, -side)), L, -SUNK, lambda u: EAVE - 0.05, PLANKS, INSIDE, 0.29, THICK, salt)
# The gables stand a little in from the ends of the long walls, and run into them.
back = Place((0, 0, -L + 0.025), (-1, 0, 0))
plank_wall(house, back, W - 0.035, -SUNK, under_roof, PLANKS, INSIDE, 0.3, THICK, 3)
front = Place((0, 0, L - 0.025), (1, 0, 0))
plank_wall(house, front, W - 0.035, TIE + 0.04, under_roof, PLANKS, INSIDE, 0.3, THICK, 4)
# The tie beam under that gable, on a post at each corner.
house.box((-W + 0.03, TIE - 0.14, L - 0.21), (W - 0.03, TIE + 0.08, L - 0.05), BEAM)
for side in (-1, 1):
    x0, x1 = sorted((side * (W - 0.03), side * (W - THICK - 0.17)))
    house.box((x0, -SUNK, L - 0.22), (x1, TIE - 0.12, L - 0.04), BEAM)

# --- The roof: shingles in courses, a board along the ridge, boards up the verges, the purlins' ends -------------
roof = house.gable_roof(WIDE, LONG, EAVE, RIDGE, SHINGLES, 7, over=OVER, ends=VERGE, axis='z', pieces=3, thick=0.08, step=0.04,
                        under=SHINGLE_UNDER, edge=SHINGLE_EDGE, salt=6)
if not PLAIN:
    house.ridge_cap(roof, SHINGLE_EDGE, wide=0.2, thick=0.04, more=0.02)
    house.barge(roof, VERGE_BOARD, high=0.16, thick=0.04, up=0.03)
    for z0, z1 in ((-L - VERGE + 0.03, -L + 0.2), (L - 0.2, L + VERGE - 0.03)):
        for u in (-W + 0.1, 0.0, W - 0.1):
            y = EAVE + (RIDGE - EAVE) * (1 - abs(u) / W) - 0.06
            house.box((u - 0.08, y - 0.17, z0), (u + 0.08, y, z1), BEAM, soft=True)

    # --- The door to the land, shut, and the walkway up to it ---------------------------------------------------
    u0, v0, u1, v1 = DOOR
    house.box((u0, v0, -0.02), (u1, v1, 0.035), PLANKS[2], back)
    for v in (v0 + 0.32, v1 - 0.32):
        house.bar(back(u0 - 0.04, v, 0.035), back(u1 - 0.1, v, 0.035), back.out, 0.07, 0.02, STRAP)
    house.deck((-0.55, 0.06, -L - 2.7), (0.55, 0.06, -L + 0.01), WALK, 8, thick=0.14, gap=0.03)

    # --- Inside: the shingle floor, on out of the mouth, and the two sleepers the boats lie on --------------------
    house.box((-W + 0.07, -SUNK, -L + 0.07), (W - 0.07, 0.035, L + 0.02), SHINGLE)
    house.box((-1.9, -SUNK - 0.3, L - 0.2), (1.9, 0.025, APRON + 0.05), SHINGLE)
    for z in (-1.1, 1.3):
        house.box((-2.45, -0.1, z - 0.09), (2.45, 0.2, z + 0.09), BEAM)
    # The first two poles of the slip lie on the level shingle at the mouth.
    for k in range(2):
        pole(k, APRON + 0.3 + STRIDE * (k - 2), 0.06)

body = house.node('body')
bake_shade([body], reach=1.2, darkest=0.5)

# --- The slip: a bed of shingle, the poles across it and a row of boulders down each side -------------------------
# Its sides lean out, and it is deepest at its foot, where the bank is furthest under it.
house.loft([[Vector((x, y, z)) for x, y in ((-wide - 0.45, low), (wide + 0.45, low), (wide, 0.0), (-wide, 0.0))]
            for wide, low, z in ((1.7, -0.4, APRON - 0.1), (1.55, -1.3, APRON + SLIP))], SHINGLE)
if not PLAIN:
    for k in range(10):
        pole(k + 2, APRON + 0.3 + STRIDE * k, 0.035)
    for side in (-1, 1):
        z, n = APRON + 0.1, 0
        while z < APRON + SLIP - 0.25:
            salt = n + 10 * side
            long = 0.55 + 0.45 * chance(salt, 1.1)
            wide, high = 0.5 + 0.35 * chance(salt, 2.7), 0.24 + 0.2 * chance(salt, 4.3)
            x = side * (1.72 - 0.15 * (z - APRON) / SLIP + 0.5 * wide - 0.12 + 0.1 * chance(salt, 6.1))
            boulder((x, 0.0, z + long / 2), wide, long, high, 0.4 + 0.16 * (z - APRON), BOULDERS[n % 3], salt)
            z += long + 0.02 + 0.08 * chance(salt, 5.5)
            n += 1
slip = house.node('slip', origin=(0, 0, APRON))
bake_shade([slip], among=[slip], floor=False, reach=0.6, darkest=0.6)
if not PLAIN:
    darken_low(body, 0.0, 0.9, 0.14)

    # Far away: the walls and their gables as one block with its dark mouth and its door, the roof as two slabs, the
    # walkway and the shingle before the mouth; and the slip's bed with a row of stones down each side.
    far_house(house, walls(WIDE + 0.06, LONG), WIDE + 0.06, LONG, -SUNK, EAVE, PLANKS[0], RIDGE - 0.05, levels=(0.5, EAVE), axis='z',
              patches={'front': [(-W + 0.24, 0.0, W - 0.24, TIE - 0.14, INSIDE)], 'back': [(DOOR[0], DOOR[1], DOOR[2], DOOR[3])]})
    drop = (OVER + 0.02) * math.tan(SLOPE)
    for side in (-1, 1):
        house.loft([[Vector((side * x, y, z)) for x, y in ((0, RIDGE + 0.02), (W + OVER, EAVE - drop + 0.02), (W + OVER, EAVE - drop + 0.14), (0, RIDGE + 0.16))]
                    for z in (-L - VERGE, L + VERGE)], SHINGLES[0])
    house.box((-0.55, -0.08, -L - 2.7), (0.55, 0.06, -L + 0.01), WALK[0])
    house.box((-1.9, -SUNK - 0.3, L - 0.2), (1.9, 0.025, APRON + 0.05), SHINGLE)
    far_body = far_node(house, 'far.body')
    seen_as([far_body], [body])

    house.loft([[Vector((x, y, z)) for x, y in ((-wide - 0.45, low), (wide + 0.45, low), (wide, 0.0), (-wide, 0.0))]
                for wide, low, z in ((1.7, -0.4, APRON - 0.1), (1.55, -1.3, APRON + SLIP))], SHINGLE)
    for side in (-1, 1):
        house.loft([[Vector((side * (x - lean), y, z)) for x, y in ((1.62, low), (2.3, low), (2.3, 0.4 * low), (2.3, 0.1), (2.05, 0.28), (1.85, 0.28), (1.62, 0.1))]
                    for lean, low, z in ((0.0, -0.4, APRON + 0.1), (0.07, -0.85, APRON + 0.5 * SLIP), (0.15, -1.3, APRON + SLIP - 0.1 + 0.2 * side))], BOULDERS[0])
    far_slip = far_node(house, 'far.slip', origin=(0, 0, APRON))
    seen_as([far_slip], [slip])

export('prop', __file__)
