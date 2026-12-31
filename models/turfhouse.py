# A grass-roofed house of the fjord village, traced from the house Ivar Aasen was born in at Åsen in Ørsta as an old
# postcard has it: lapped boards under white corner boards, six-paned windows in white casings, and a roof of turf held
# at the eaves by a log on wooden hooks and at the gables by white boards that cross at the top. Photograph (Wikimedia
# Commons, kept while it was drawn in .probe/refs/turfhouse): "Ivar Aasens fødestad (6430317491)", from the front and a
# little to the left; the turf's edge and the casings looked at closer on the farmhouse at Hamsund in Hamarøy.
#
# What was taken from it, in metres, a six-paned window in its casing being 1.28 high:
#   the walls 7.2 long and 2.05 from their sill to the eaves, on a footing of dry stone half a metre high where the
#   ground is level; some 5.0 deep, by the pitch of its gable; the ridge 1.45 over the eaves: a roof at 30 degrees
#   eight boards up the wall, the windows from the second to the seventh: a pair left of the middle of the
#   front and one alone towards its right end; the chimney behind the ridge, left of the middle
#
#   walls            the boards, which are white: the game paints them the colour of each house
#   house            all the rest. Its front is the long side on the postcard; its door is round the right-hand end
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import lapped, sash, stone_foot  # noqa: E402
from kit.house import DARK, PANES, House, Place, chance, toned, walls  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D = 7.2, 5.0
FLOOR, EAVE, RIDGE = 0.5, 2.55, 4.0
#: How much of a board shows, and where the boards meet up a wall; the windows' casings run from SILL to HEAD.
LAP = (EAVE - FLOOR) / 8
ROWS = [FLOOR + LAP * k for k in range(9)]
SILL, HEAD = ROWS[2], ROWS[7]
#: Up a gable: the boards go on, to just under the ridge.
GABLE = [EAVE + LAP * k for k in range(6)] + [RIDGE - 0.02]

PAINT = ['#ffffff', '#f2f2f2', '#e6e6e6']
WHITE, DOOR, IRON = '#f1ede2', '#3d5b6b', '#3a3632'
TURF = ['#6f8a46', '#748f4a', '#6a8443', '#78924d']
GRASS, EARTH, BARK, LOG, UNDER = '#8ba558', '#4a3d2e', '#cfc5ad', '#75644f', '#7d6a52'
#: The chimney's stone, and the field stones of the footing: warm, no two alike.
STONE = ['#8e8f86', '#9b9b91', '#82837a', '#a3a297']
FIELD = ['#b5aa97', '#c4b79e', '#a59985', '#b09f87', '#bdb3a1', '#978a78']
SEAT = '#8a765c'


def half(v):
    """Half the width of a gable at the height `v`."""
    return D / 2 * (RIDGE - v) / (RIDGE - EAVE)


start()
house = House()
on = walls(W, D)

# --- The walls: lapped boards on all four and up the gables, the casings standing on them -----------------------
house.gabled(W, D, FLOOR - 0.04, EAVE - 0.01, RIDGE - 0.01, PAINT[1], {}, axis='x')
PAIR, ALONE = -1.26, 2.27
for salt, (name, long) in enumerate((('front', W), ('back', W), ('right', D), ('left', D))):
    lapped(house, on[name], -long / 2, long / 2, ROWS, PAINT, salt=salt)
#: The door in the right-hand end, towards the back, as wide as its casing.
ENTRY = (0.08, 1.12)
#: The little window up in each gable takes two boards' height.
ATTIC = LAP
for salt, name in enumerate(('left', 'right')):
    lapped(house, on[name], lambda v: -half(v), half, GABLE, PAINT, salt=5 + salt)
painted = house.node('walls')

# --- The windows and the door ---------------------------------------------------------------------------------------
middle = (SILL + HEAD) / 2
tall = HEAD - SILL - 0.18
for u, glass in ((PAIR - 0.37, PANES[0]), (PAIR + 0.37, PANES[0]), (ALONE, PANES[2])):
    sash(house, on['front'], u, middle, 0.56, tall, glass, WHITE)
for u, glass in ((-1.5, DARK), (1.6, PANES[1])):
    sash(house, on['back'], u, middle, 0.56, tall, glass, WHITE)
for name, glass in (('left', PANES[3]), ('right', DARK)):
    sash(house, on[name], 0, GABLE[2], ATTIC * 2 - 0.12, ATTIC * 2 - 0.12, glass, WHITE, bars=(1, 1), casing=0.06, lead=0.035)
entry = sum(ENTRY) / 2
sash(house, on['right'], entry, (FLOOR + 0.03 + EAVE - 0.09) / 2, ENTRY[1] - ENTRY[0] - 0.18, EAVE - 0.09 - FLOOR - 0.03, DOOR, WHITE, bars=(0, 0))
for u in (entry - 0.14, entry + 0.14):
    house.bar(on['right'](u, FLOOR + 0.06, 0.065), on['right'](u, EAVE - 0.12, 0.065), on['right'].out, 0.02, 0.012, toned(DOOR, 0.7))
house.box((entry + 0.26, 1.5, 0.06), (entry + 0.31, 1.62, 0.115), IRON, on['right'], soft=True)
house.lamp(on['right'], ENTRY[0] - 0.32, 2.02, IRON)
# Two slabs of stone up to the door.
z0, z1 = -ENTRY[1], -ENTRY[0]
house.box((W / 2 - 0.1, -0.3, z0 - 0.2), (W / 2 + 1.15, 0.2, z1 + 0.22), FIELD[0], bevel=0.03, top=FIELD[1])
house.box((W / 2 - 0.08, -0.28, z0 - 0.08), (W / 2 + 0.66, 0.43, z1 + 0.1), FIELD[3], bevel=0.03, top=FIELD[1])

# The corner boards.
for sx in (-1, 1):
    for sz in (-1, 1):
        x, z = sx * W / 2, sz * D / 2
        house.box((x - 0.075, FLOOR - 0.03, z - 0.075), (x + 0.075, EAVE, z + 0.075), WHITE)

# --- The roof: boards, birch bark showing pale at their edge, and turf on that ------------------------------------
boards = house.gable_roof(D, W, EAVE - 0.02, RIDGE - 0.02, [BARK], 1, axis='x', over=0.5, ends=0.3, pieces=1, thick=0.045, step=0,
                          under=UNDER, edge=BARK)
turf = house.gable_roof(D, W, EAVE, RIDGE, TURF, 4, axis='x', over=0.36, ends=0.3, pieces=4, thick=0.27, step=0.012, under=UNDER,
                        edge=EARTH, salt=3)
# The boards up the gables that keep the turf in, crossing over the ridge.
house.barge(turf, WHITE, high=0.31, thick=0.045, up=0.05, foot=0.17)
for at, way in ((turf['start'], -1), (turf['end'], 1)):
    peak = at + turf['along'] * way * 0.0125
    peak.y += turf['top'] - 0.14
    for down in turf['down']:
        house.beam(tuple(peak), tuple(peak - down * 0.5), 0.045, 0.2, WHITE, soft=False)
# The log along each eave that keeps it from sliding off, and the hooks the log lies in.
for down in turf['down']:
    out = turf['along'].cross(down)
    out = -out if out.y < 0 else out
    foot = turf['start'] + down * (turf['reach'] + 0.065) + out * 0.113
    house.pipe([foot + turf['along'] * 0.06, foot + turf['along'] * (turf['length'] - 0.06)], 0.085, LOG, sides=6)
    for k in range(4):
        hook = turf['start'] + turf['along'] * (turf['length'] * (k + 0.5) / 4) + down * (turf['reach'] + 0.14)
        house.beam(tuple(hook - out * 0.02), tuple(hook + out * 0.2), 0.06, 0.05, toned(LOG, 0.8), up=tuple(down))
# The long grass along the ridge, against the sky.
top = Place((-W / 2 - 0.26, RIDGE + turf['top'] - 0.07, 0), (1, 0, 0))
long = W + 0.52
blades = [(0, 0), (long, 0)]
TEETH = 13
for k in range(TEETH + 1):
    u = long * (1 - k / TEETH)
    blades.append((u, 0.07 + 0.05 * chance(k, 1)))
    if k < TEETH:
        blades.append((u - long * (0.35 + 0.3 * chance(k, 2)) / TEETH, 0.17 + 0.17 * chance(k, 3)))
house.plate(top, blades, -0.07, 0.07, GRASS)

# The chimney, of stone, behind the ridge.
CHIMNEY = (-0.9, -0.6, 4.88)
house.chimney(CHIMNEY[0], CHIMNEY[1], 3.2, CHIMNEY[2], 0.56, 0.56, STONE[0], STONE[2])

# --- The footing of field stones laid dry, deep enough for ground that falls away, and a bench in front ----------
house.box((-W / 2 - 0.02, -1.3, -D / 2 - 0.02), (W / 2 + 0.02, FLOOR, D / 2 + 0.02), toned(FIELD[5], 0.6))
foot = [(-W / 2 - 0.02, D / 2 + 0.02), (W / 2 + 0.02, D / 2 + 0.02), (W / 2 + 0.02, -D / 2 - 0.02), (-W / 2 - 0.02, -D / 2 - 0.02)]
# Round from the front: the ground is highest behind the house, where one course shows, set deep. Elsewhere small
# stones lie on bigger ones that stand in the ground, so that none hangs over a hollow in it.
stone_foot(house, foot, FLOOR - 0.005, lambda wall: [0.78] if wall == 2 else [0.36, 0.62], FIELD, salt=1, size=0.58, pairs=0.5)

house.box((PAIR - 0.8, 0.4, D / 2 + 0.22), (PAIR + 0.8, 0.46, D / 2 + 0.56), SEAT)
for u in (PAIR - 0.62, PAIR + 0.62):
    house.box((u - 0.04, -0.2, D / 2 + 0.26), (u + 0.04, 0.43, D / 2 + 0.52), toned(SEAT, 0.85))

body = house.node('house')
bake_shade([painted, body], reach=1.0, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.3, 1.6, 0.08)
print('NOTE', sum(len(f.vertices) - 2 for node in (painted, body) for f in node.data.polygons), 'chimney', CHIMNEY)

# --- From far away ---------------------------------------------------------------------------------------------------
simple = House()
simple.gabled(W + 0.1, D + 0.1, FLOOR, EAVE - 0.01, RIDGE - 0.01, PAINT[1], {}, axis='x')
plain = simple.node('far.walls')
simple.box((-W / 2 - 0.1, -1.3, -D / 2 - 0.1), (W / 2 + 0.1, FLOOR, D / 2 + 0.1), FIELD[2])
simple.gable_roof(D, W, EAVE, RIDGE, TURF[:1], 1, axis='x', over=0.45, ends=0.32, pieces=1, thick=0.3, step=0, under=UNDER, edge=WHITE)
simple.box((CHIMNEY[0] - 0.3, 3.4, CHIMNEY[1] - 0.3), (CHIMNEY[0] + 0.3, CHIMNEY[2], CHIMNEY[1] + 0.3), STONE[0])
bake_shade([plain, simple.node('far')], among=[painted, body], reach=1.0, darkest=0.5)

export('prop', __file__)
