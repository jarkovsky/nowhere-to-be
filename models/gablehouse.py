# A house of the foothill villages with its gable to the road: plaster walls on a plinth of red clinker, and over them
# a steep gable of dark boards with battens over their joints, its upper part standing out over the lower, a small
# window of pale wood in it. On the long side with the door the roof runs on, less steeply, over a flagged walk
# on four posts, where the firewood is stacked against the wall and a lantern hangs by the door.
#
# Traced from house No. 19 at Dobřany in the Orlické hory (Rychnov nad Kněžnou District), from the photograph
# "Dobřany (RK), č. p. 19.jpg" on Wikimedia Commons, taken from below its gable with the long side of the door to the left:
#   - the gable 7.6 m wide, the house 11 m long; 2.6 m of plaster over a plinth of 0.45 m; the roof at 52 degrees
#   - two windows 0.8 by 1.15 m in the gable wall, 3.2 m apart, brown in narrow grey bands, their sills 0.95 m over the plinth
#   - the boards step out at 44 % of the gable's height, and the window in them hangs just under that step
#   - the door 60 % of the way back along the left side, the lantern beyond it; the downpipe at the right corner of the gable
#   - on that side the roof breaks to a gentler fall at the wall and runs on 1.75 m beyond it
#   - the chimney on the ridge a little behind the middle, a lightning rod before it
#
#   walls, roof   white: the game gives each house its colours (see kit/village)
#   body          the rest
#
# Its front is the gable to the road (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import walls as walls_of, window  # noqa: E402
from kit.village import DARK, EDGE, PANES, PLASTER, TILES, UNDER, Home, Opening, far_shape, firewood, rect, said, shell, toned, verge  # noqa: E402

W, D, BASE, EAVE = 7.6, 11.0, 0.45, 3.05
PITCH = math.tan(math.radians(52))
RIDGE = EAVE + W / 2 * PITCH
TIER = EAVE + 0.44 * (RIDGE - EAVE)
CLINKER, STONE, GREY = '#804836', '#a9a598', '#9a9a94'
FRAME, DOOR, PALE = '#5a3d2b', '#6a4a33', '#c08a45'
BOARDS, BATTEN, TIMBER = '#3d302a', '#5d4a3e', '#6d5139'
ZINC, STACK, CAP = '#8d8f8c', '#a5a199', '#3a3835'
BAND = (0.09, GREY, 0.015)
SILL, HEAD = 1.4, 2.55

start()
home = Home()
on = walls_of(W, D)
holes, body = home.holes, home.body


def light(name, u, glass):
    home.light(on[name], holes[name], u, (SILL + HEAD) / 2, 0.8, HEAD - SILL, glass, FRAME, band=BAND, sill=GREY)


for u, glass in ((-1.6, PANES[0]), (1.6, DARK)):
    light('front', u, glass)
for u, glass in ((3.4, DARK), (-3.7, PANES[2])):
    light('left', u, glass)
for u, glass in ((-3.4, PANES[1]), (0.0, DARK), (3.4, DARK)):
    light('right', u, glass)
light('back', 2.2, PANES[3])
# The door, on the long side to the left of the gable.
DOOR_AT = -0.6
pane = Opening(rect(DOOR_AT - 0.24, BASE + 1.2, DOOR_AT + 0.24, BASE + 1.8), [(0.05, 0.0, toned(DOOR, 1.25)), (0.0, -0.03, toned(DOOR, 1.25))], PANES[1])
home.light(on['left'], holes['left'], DOOR_AT, 0, 0, 0, DOOR, toned(DOOR, 1.25), band=BAND, deep=0.16, border=0.08, bars=(0, 0),
           outline=rect(DOOR_AT - 0.5, BASE, DOOR_AT + 0.5, HEAD), foot=False, inner=[pane])
shell(home.walls, W, D, [(BASE, W / 2), (EAVE, W / 2)], PLASTER, holes)
body.box((-W / 2 - 0.05, -1.0, -D / 2 - 0.05), (W / 2 + 0.05, BASE + 0.02, D / 2 + 0.05), CLINKER, bevel=0.03)


# --- The gables of boards --------------------------------------------------------------------------------
def roofline(across):
    """How high the underside of the roof is `across` from the middle of a gable, less a little."""
    return EAVE + (W / 2 - across) * PITCH - 0.04


for name, glass in (('front', DARK), ('back', PANES[2])):
    low, high = on[name].moved(d=0.05), on[name].moved(d=0.12)
    small, bars = window(low, 0.0, TIER - 0.62, 0.84, 0.86, glass, PALE, 0.055, casing=(0.08, PALE), out=0.03, deep=0.07, bars=(1, 1), plain=True)
    reach = (RIDGE - 0.04 - TIER) / PITCH
    body.slab_wall(low, [(EAVE - 0.1, -W / 2 + 0.01, W / 2 - 0.01), (EAVE, -W / 2 + 0.01, W / 2 - 0.01), (TIER + 0.05, -reach - 0.02, reach + 0.02)], [small], BOARDS)
    body.slab_wall(high, [(TIER, -reach, reach), (RIDGE - 0.04, 0, 0)], [], BOARDS, thick=0.3)
    bars(body)
    body.boarded(low, W / 2, EAVE - 0.1, lambda a: min(TIER, roofline(a)), [small], BATTEN, pitch=0.54, wide=0.08)
    body.boarded(high, reach, TIER, roofline, [], BATTEN, pitch=0.54, wide=0.08)
    # A board along the foot of the gable, to throw the rain off the plaster.
    home.band(on[name], -W / 2 + 0.01, W / 2 - 0.01, [(0.0, EAVE - 0.2), (0.13, EAVE - 0.17), (0.13, EAVE - 0.1), (0.0, EAVE - 0.04)], BATTEN)

# --- The roof: steep, and on the side of the door carried on out over the walk at a gentler fall --------------
OVER, ENDS, FLARE, FALL = 0.5, 0.42, 1.75, 0.5
THICK, STEP = 0.09, 0.045
run, rise = W / 2, RIDGE - EAVE
slant = math.hypot(run, rise)
along, across = Vector((0, 0, 1)), Vector((1, 0, 0))
length = D + 2 * ENDS
middle = Vector((0, RIDGE, -D / 2 - ENDS))
ways = [(across * side * run - Vector((0, rise, 0))) / slant for side in (-1, 1)]
home.roof.slope(middle, along, ways[0], length, slant * (run + 0.12) / run, TILES, 8, 3, THICK, STEP, UNDER, EDGE, -1)
home.roof.slope(middle, along, ways[1], length, slant * (run + OVER) / run, TILES, 9, 3, THICK, STEP, UNDER, EDGE, 1)
home.roof.slope(Vector((-run, EAVE - 0.03, -D / 2 - ENDS)), along, Vector((-1, -FALL, 0)), length, FLARE * math.hypot(1, FALL), TILES, 3, 3, 0.07, STEP,
                UNDER, EDGE, 7)
top = (THICK + STEP * 0.3) * slant / run
roof = dict(start=middle, end=middle + along * length, along=along, down=ways, reach=slant, length=length, across=across, steep=slant / run, top=top)
home.roof.ridge_cap(roof, TILES[2], wide=0.3)
edge = [(-run - FLARE, EAVE - 0.03 - FLARE * FALL), (-run, EAVE), (0, RIDGE), (run + OVER, EAVE - OVER * PITCH)]
# The boards up the gables follow the roof round its bend.
verge(body, on['front'].moved(d=ENDS - 0.02), edge, BOARDS, top + 0.02, steep=slant / run)
verge(body, on['back'].moved(d=ENDS - 0.02), [(-u, v) for u, v in edge[::-1]], BOARDS, top + 0.02, steep=slant / run)
low = EAVE - OVER * PITCH
body.gutter((run + OVER + 0.02, low + 0.08, -D / 2 - ENDS), (run + OVER + 0.02, low + 0.08, D / 2 + ENDS), (1, 0, 0), ZINC)
walk = EAVE - 0.03 - FLARE * FALL
body.gutter((-run - FLARE - 0.02, walk + 0.08, -D / 2 - ENDS), (-run - FLARE - 0.02, walk + 0.08, D / 2 + ENDS), (-1, 0, 0), ZINC)
# The downpipe, down the right corner of the gable to the road.
x, z = run + OVER + 0.08, D / 2 - 0.2
body.pipe([(x, low + 0.05, z), (x, low - 0.12, z), (run + 0.08, low - 0.55, z), (run + 0.08, 0.1, z)], 0.05, ZINC, 4)
body.chimney(0.0, -1.0, RIDGE - 0.7, RIDGE + 0.95, 0.62, 0.62, STACK, CAP)
body.pipe([(0.0, RIDGE - 0.1, 1.9), (0.0, RIDGE + 2.3, 1.9)], 0.022, CAP, 3)

# --- The walk along the side of the door, under that roof: flagstones, four posts and the beam on them ----------
LEFT = on['left']
POSTS = FLARE - 0.25
body.box((-D / 2, -1.0, 0.0), (D / 2, 0.12, FLARE - 0.05), STONE, LEFT, bevel=0.04)
beam = EAVE - 0.03 - (POSTS + 0.08) * FALL - 0.01
for u in (-4.7, -1.75, 1.2, 4.7):
    body.box((u - 0.07, 0.1, POSTS - 0.07), (u + 0.07, beam - 0.14, POSTS + 0.07), TIMBER, LEFT)
    turn = 0.45 if u < 0 else -0.45
    body.beam(LEFT(u, beam - 0.55, POSTS), LEFT(u + turn, beam - 0.12, POSTS), 0.07, 0.08, TIMBER)
body.box((-D / 2 - 0.1, beam - 0.15, POSTS - 0.08), (D / 2 + 0.1, beam, POSTS + 0.08), TIMBER, LEFT)
body.box((DOOR_AT - 0.75, 0.1, 0.0), (DOOR_AT + 0.75, 0.29, 0.5), toned(STONE, 0.92), LEFT, bevel=0.03)
body.lamp(LEFT, DOOR_AT - 0.95, 2.1)
body.box((DOOR_AT + 0.28, BASE + 1.0, -0.17), (DOOR_AT + 0.36, BASE + 1.12, -0.09), '#3a3632', LEFT, soft=True)
# Firewood stacked along the wall there, between the door and the window.
firewood(body, LEFT, 0.35, 2.75, 0.1, 1.3, 0.4, across=8, up=4)

made = home.nodes([(BASE, 0.82), (SILL - 0.078, 1), (HEAD + 0.078, 1), (EAVE, 0.7)])


def gables(house):
    for name in ('front', 'back'):
        house.plate(on[name], [(-W / 2, EAVE - 0.1), (W / 2, EAVE - 0.1), (0, RIDGE - 0.04)], -0.3, 0.08, BOARDS)
    house.box((-0.31, RIDGE - 0.7, -1.31), (0.31, RIDGE + 0.95, -0.69), STACK)
    house.box((-D / 2, -0.5, 0.0), (D / 2, 0.12, FLARE - 0.05), STONE, LEFT)


def plain(house):
    # Each slope in one piece, as near to: two pieces of one slope would lie in each other where they meet.
    house.slope(middle, along, ways[0], length, slant * (run + 0.12) / run, [TILES[1]], 1, 1, 0.14, 0.0, UNDER)
    house.slope(middle, along, ways[1], length, slant * (run + OVER) / run, [TILES[1]], 1, 1, 0.14, 0.0, UNDER)
    house.slope(Vector((-run, EAVE - 0.03, -D / 2 - ENDS)), along, Vector((-1, -FALL, 0)), length, FLARE * math.hypot(1, FALL), [TILES[1]], 1, 1, 0.14, 0.0, UNDER)


far = far_shape(W, D, [(BASE, W / 2), (EAVE, W / 2)], 'z', plain, CLINKER, extras=[gables])
said(made + far)
export('prop', __file__)
