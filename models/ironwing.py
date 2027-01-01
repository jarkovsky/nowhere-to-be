# The other house of the island's harbour town, in the same corrugated iron: a storey and a half under a roof as steep as
# they come, a wing with its own low gable at one end, the door in the corner between the two, and a gable on the eaves
# of the long side.
#
# Traced from the red house on the valley floor at Seyðisfjörður, Iceland, from a photograph on Wikimedia Commons kept
# while it was drawn in .probe/refs/ironhouse (seyd4: three-quarter, the long side, the wing and the gable over it), with
# seyd5, a neighbour seen from the front, beside it. Taken from it, the door's 2.05 m being the measure:
#   - the house 6.2 m along by 5.4 m, the iron from 0.35 m to the eaves at 3.5 m, the ridge at 7.0 m: 52 degrees
#   - the wing 2.6 m long and 3.2 m wide, set back 2.1 m from the front, its eaves at 3.4 m and its ridge at 5.35 m
#   - the gable on the eaves 2.1 m wide, its eaves at 5.15 m, its ridge at 6.4 m
#   - a broad window of three lights and a narrower one on the long side, one in the gable over them; in the wing's end
#     one over the other; in the house's own end a window beside the wing's roof and a slit right up under the ridge
#   - the door in the wing's side, two concrete steps up, a lamp over it; a low chimney of dark concrete on the ridge
# What is assumed: the back and the far end, which are on no photograph, have windows like those of the front.
#
#   walls, roof   white: the game paints them the colours of each house
#   house         the rest. Its front is the long side with the gable, the wing at its left
#
# X to the right as you stand in front of it, Y up, Z out of the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.coast import far_node, lantern, sash, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, toned, walls  # noqa: E402
from kit.iron import CONCRETE, TRIM, corner, light, pipe, ribs, sheets  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

L, D = 6.2, 5.4                                  # the house
X0, X1 = -1.8, 4.4
MX = (X0 + X1) / 2
WING = (-4.4, -2.6, 0.6)                         # the wing: its end, its back and its front
WZ, WD, WL = (WING[1] + WING[2]) / 2, WING[2] - WING[1], X0 - WING[0]
FLOOR, EAVE, RIDGE = 0.4, 3.5, 7.0
WEAVE, WRIDGE = 3.4, 5.35
HALF, GEAVE, GRIDGE, GX = 1.05, 5.15, 6.4, 1.6  # the gable on the eaves, and where it stands
OVER, ENDS = 0.22, 0.2
IRON_WALL, IRON_ROOF = ['#ffffff', '#f2f2f2'], ['#ffffff', '#f0f0f0']
DOOR, METAL, STACK_TONE = '#5b3029', '#37393a', '#6f6a63'
STEEP, WSTEEP = (RIDGE - EAVE) / (D / 2), (WRIDGE - WEAVE) / (WD / 2)


def gable(u):
    return RIDGE - abs(u) * STEEP


def over(u):
    return GRIDGE - abs(u - GX) * (GRIDGE - GEAVE) / HALF


start()
house = House()
on = walls(L, D, MX, 0)
# Every wall is drawn from the model's own middle: u along X at the front and the back, along Z at the ends.
front, back = (on[name].moved(u=-MX * sign) for name, sign in (('front', 1), ('back', -1)))
left, right = on['left'], on['right']
wing = walls(WL + 0.3, WD, WING[0] + (WL + 0.3) / 2, WZ)
end, side, rear = wing['left'], wing['front'], wing['back']
SIDE = WING[0] + (WL + 0.3) / 2

# --- The walls ------------------------------------------------------------------------------------------------------------
house.gabled(L, D, FLOOR - 0.03, EAVE, RIDGE, IRON_WALL[1], {}, x=MX, axis='x')
house.gabled(HALF * 2, 2.3, EAVE, GEAVE, GRIDGE, IRON_WALL[1], {}, x=GX, z=D / 2 - 1.15, axis='z')
house.gabled(WL + 0.3, WD, FLOOR - 0.035, WEAVE, WRIDGE, IRON_WALL[1], {}, x=SIDE, z=WZ, axis='x')
for a, b in ((X0, GX - HALF), (GX - HALF, GX + HALF), (GX + HALF, X1)):
    ribs(house, front, a, b, FLOOR - 0.03, over if a == GX - HALF else EAVE, IRON_WALL[0])
ribs(house, back, -X1, -X0, FLOOR - 0.03, EAVE, IRON_WALL[0])
ribs(house, right, -D / 2, D / 2, FLOOR - 0.03, gable, IRON_WALL[0])
# The house's own end: full height beside the wing, and over its roof.
ribs(house, left, WING[2], D / 2, FLOOR - 0.03, gable, IRON_WALL[0])
ribs(house, left, WING[1], WING[2], lambda z: WRIDGE - abs(z - WZ) * WSTEEP, gable, IRON_WALL[0])
ribs(house, end, -WD / 2, WD / 2, FLOOR - 0.03, lambda u: WRIDGE - abs(u) * WSTEEP, IRON_WALL[0])
ribs(house, side, WING[0] - SIDE, X0 - SIDE, FLOOR - 0.03, WEAVE, IRON_WALL[0])
ribs(house, rear, SIDE - X0, SIDE - WING[0], FLOOR - 0.03, WEAVE, IRON_WALL[0])
painted = house.node('walls')

# --- The roofs ------------------------------------------------------------------------------------------------------------
LENGTH = L + ENDS * 2
CUT = (GX - HALF - 0.1 - X0 + ENDS, GX + HALF + 0.1 - X0 + ENDS)


def roofs(to):
    main = sheets(to, (X0 - ENDS, RIDGE, 0), (1, 0, 0), D / 2, RIDGE - EAVE, LENGTH, OVER, IRON_ROOF[0],
                  {1: [(0.0, CUT[0], 1.0), (CUT[0], CUT[1], 0.42), (CUT[1], LENGTH, 1.0)]})
    small = sheets(to, (GX, GRIDGE, 0.3), (0, 0, 1), HALF, GRIDGE - GEAVE, D / 2 - 0.3 + ENDS, 0.18, IRON_ROOF[0])
    low = sheets(to, (WING[0] - ENDS, WRIDGE, WZ), (1, 0, 0), WD / 2, WRIDGE - WEAVE, WL + ENDS + 0.1, 0.2, IRON_ROOF[0])
    return main, small, low


main, small, low = roofs(house)
for part in (main, small, low):
    house.ridge_cap(part, IRON_ROOF[1], wide=0.18, thick=0.03, more=0.0)
covered = house.node('roof')

# --- The windows and the door ---------------------------------------------------------------------------------------------
LOW = FLOOR + 0.85
light(house, front, -0.1, LOW, 1.3, 1.25, PANES[0], bars=(2, 1))
light(house, front, 3.1, LOW, 0.95, 1.25, PANES[1], bars=(1, 1))
light(house, front, GX, EAVE + 0.2, 0.85, 1.3, DARK, bars=(1, 1))
light(house, end, 0.0, LOW, 0.75, 1.25, PANES[2], bars=(1, 1))
light(house, end, 0.0, 3.15, 0.7, 1.1, DARK, bars=(1, 1))
light(house, left, 1.45, 3.3, 0.7, 1.15, PANES[3], bars=(1, 1))
light(house, left, 0.0, 5.75, 0.32, 0.62, DARK, bars=(0, 0))
for u, glass in ((-1.35, DARK), (1.35, PANES[0])):
    light(house, right, u, LOW, 0.95, 1.25, glass, bars=(1, 1))
light(house, right, 0.0, EAVE + 0.35, 0.85, 1.25, PANES[2], bars=(1, 1))
for u, glass in ((-3.0, PANES[1]), (-0.2, DARK)):
    light(house, back, u, LOW, 0.95, 1.25, glass, bars=(1, 1))
ENTRY = X0 - 0.75 - SIDE
sash(house, side, ENTRY, FLOOR + 1.04, 0.85, 2.05, DOOR, TRIM, bars=(0, 0), casing=0.1)
sash(house, side, ENTRY, FLOOR + 1.45, 0.24, 0.75, PANES[1], toned(DOOR, 0.8), bars=(0, 0), casing=0.05, out=0.095, deep=0.085)
house.box((ENTRY - 0.16, FLOOR + 0.72, 0.05), (ENTRY + 0.16, FLOOR + 0.78, 0.09), '#b9a877', side)
house.sill(side, ENTRY - 0.62, ENTRY + 0.62, FLOOR + 2.26, 0.2, TRIM, thick=0.06, back=0.0)
lantern(house, side, ENTRY, FLOOR + 2.5, METAL)

# --- The footing, and the steps in the corner --------------------------------------------------------------------------------
house.box((X0 - 0.03, -1.0, -D / 2 - 0.03), (X1 + 0.03, FLOOR, D / 2 + 0.03), CONCRETE[1], bevel=0.03, top=CONCRETE[0])
house.box((WING[0] - 0.03, -1.0, WING[1] - 0.03), (X0 + 0.2, FLOOR - 0.005, WING[2] + 0.03), CONCRETE[1], bevel=0.03, top=CONCRETE[0])
step = SIDE + ENTRY
house.box((step - 0.72, -0.6, WING[2]), (X0 + 0.01, FLOOR - 0.08, WING[2] + 0.75), CONCRETE[0], bevel=0.03)
house.box((step - 0.7, -0.6, WING[2] + 0.5), (X0 - 0.02, 0.16, WING[2] + 1.1), CONCRETE[1], bevel=0.03)

# --- Its white boards, gutters and pipes, and the chimney ------------------------------------------------------------------------
for x, sx in ((X0, -1), (X1, 1)):
    for sz in (-1, 1):
        if sx > 0 or sz > 0:
            corner(house, x, sz * D / 2, sx, sz, FLOOR - 0.01, EAVE - 0.02)
for sx in (-1, 1):
    corner(house, GX + sx * HALF, D / 2, sx, 1, EAVE + 0.02, GEAVE - 0.02, wide=0.1, out=0.05)
for z, sz in ((WING[1], -1), (WING[2], 1)):
    corner(house, WING[0], z, -1, sz, FLOOR - 0.01, WEAVE - 0.02, wide=0.11, out=0.055)
house.barge(main, TRIM, high=0.18, thick=0.045, up=0.02)
house.barge(small, TRIM, high=0.16, thick=0.045, up=0.02, back=False)
# The wing has one gable: the other end of its roof is in the wall of the house.
along = low['along']
way = dict(low, start=low['end'], end=low['start'], along=-along)
house.barge(way, TRIM, high=0.16, thick=0.045, up=0.02, back=False)
edge = EAVE - OVER * STEEP + 0.03
for a, b in ((X0 - 0.1, GX - HALF - 0.12), (GX + HALF + 0.12, X1 + 0.1)):
    house.gutter((a, edge, D / 2 + OVER), (b, edge, D / 2 + OVER), (0, 0, 1), '#d8d6ce', 0.06)
house.gutter((X0 - 0.1, edge, -D / 2 - OVER), (X1 + 0.1, edge, -D / 2 - OVER), (0, 0, -1), '#d8d6ce', 0.06)
pipe(house, front, X1 - 0.27, 0.1, edge, '#d8d6ce')
pipe(house, back, -X1 + 0.27, 0.1, edge, '#d8d6ce')
STACK = (0.2, 0.0, RIDGE + 0.75)
house.chimney(STACK[0], STACK[1], RIDGE - 0.9, STACK[2], 0.75, 0.55, STACK_TONE, toned(STACK_TONE, 0.85))

body = house.node('house')
bake_shade([painted, covered, body], reach=1.0, darkest=0.55)
darken_low(body, 0.0, 0.6, 0.12)
for corner_shade in body.data.attributes[SHADE].data:
    corner_shade.value = max(corner_shade.value, 0.35)

# --- From far away ---------------------------------------------------------------------------------------------------------------
simple = House()
simple.gabled(L + 0.04, D + 0.04, FLOOR - 0.03, EAVE, RIDGE, IRON_WALL[1], {}, x=MX, axis='x', levels=(EAVE - 0.6,))
simple.gabled(HALF * 2 + 0.05, 2.3, EAVE - 0.3, GEAVE, GRIDGE, IRON_WALL[1], {}, x=GX, z=D / 2 - 1.1, axis='z')
simple.gabled(WL + 0.3, WD + 0.04, FLOOR - 0.035, WEAVE, WRIDGE, IRON_WALL[1], {}, x=SIDE - 0.02, z=WZ, axis='x')
plain = far_node(simple, 'far.walls')
simple.gable_roof(D, L, EAVE, RIDGE, IRON_ROOF, 1, x=MX, axis='x', over=OVER, ends=ENDS, pieces=1, thick=0.09, step=0, under=IRON_ROOF[1])
simple.gable_roof(HALF * 2, D / 2 - 0.3, GEAVE, GRIDGE, IRON_ROOF, 1, x=GX, z=(D / 2 + 0.3) / 2, axis='z', over=0.18, ends=0.0, front=ENDS,
                  pieces=1, thick=0.09, step=0, under=IRON_ROOF[1])
simple.gable_roof(WD, WL, WEAVE, WRIDGE, IRON_ROOF, 1, x=WING[0] + WL / 2, z=WZ, axis='x', over=0.2, ends=ENDS, front=0.1,
                  pieces=1, thick=0.09, step=0, under=IRON_ROOF[1])
cover = far_node(simple, 'far.roof')
simple.box((X0 - 0.03, -1.0, -D / 2 - 0.03), (X1 + 0.03, FLOOR, D / 2 + 0.03), CONCRETE[1])
simple.box((WING[0] - 0.03, -1.0, WING[1] - 0.03), (X0 + 0.2, FLOOR - 0.005, WING[2] + 0.03), CONCRETE[1])
simple.box((step - 0.72, -0.6, WING[2]), (X0 + 0.01, FLOOR - 0.15, WING[2] + 1.0), CONCRETE[0])
simple.box((STACK[0] - 0.43, RIDGE - 0.9, STACK[1] - 0.33), (STACK[0] + 0.43, STACK[2], STACK[1] + 0.33), STACK_TONE)
simple.box((ENTRY - 0.5, FLOOR, 0.02), (ENTRY + 0.5, FLOOR + 2.15, 0.1), DOOR, side)
seen_as([plain, cover, far_node(simple, 'far')], [painted, covered, body], painted=[plain, cover])

export('prop', __file__)
