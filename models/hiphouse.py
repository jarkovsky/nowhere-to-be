# A tall house of the foothill villages with its gable to the road: plaster walls on a high plinth of stone, white
# bands up its corners, round its windows and along the edge of its gable, a roof that breaks to a gentler fall
# half way up and is clipped to a small hip over each gable, with a half-round window under it. Along one side a
# verandah of dark timber under a roof of its own, geraniums on its rail; at the
# back of the other a low wing with the door, a lantern beside it.
#
# Traced from house No. 69 at Dobřany in the Orlické hory (Rychnov nad Kněžnou District), from two photographs on
# Wikimedia Commons: "Dobřany (v Orlických horách) - čp. 69.jpg", square on to its gable, and "Dobřany (RK), č. p.
# 69.jpg", from below the side with the verandah:
#   - the gable 9 m wide (a window of 0.92 m is a tenth of it), the house 12 m long; a plinth of 0.7 m on level ground
#     (it stands on a slope, 0.2 to 1.2 m of it showing); 3.7 m of plaster to the band at the foot of the gable, 3.4 m here
#   - the roof comes down to that band 0.65 m outside the wall, its eaves boxed in plaster; it climbs at 50 degrees to
#     a break 3.05 m from the middle and 2.5 m up, then at 39 degrees; the hip cuts the gable 1.2 m from the middle
#   - ground floor windows 0.92 by 1.37 m, 3.9 m apart, their sills 1.23 m over the plinth; upper ones 0.84 by 1.25 m,
#     1.95 m apart, their middles 1.93 m over the band; the half-round one 0.6 m wide, 3.3 m over it; bands 0.2 m
#   - the verandah 1.6 m deep along the front 55 % of the left side, boarded at the end to the road
#   - the wing 3.2 m wide at the back of the right side, its roof falling away from the house from 3.35 m to 2.55 m,
#     its door to the road; the chimney beside the ridge behind the middle, plastered, under an arched hood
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
from kit.house import walls as walls_of  # noqa: E402
from kit.village import (DARK, EDGE, FAR_TILES, PANES, PLASTER, TILES, UNDER, Home, Place, cascade, cowl, far_shape, grown, planked, rect,  # noqa: E402
                         said, shell, toned, verge)

W, D, BASE, EAVE = 9.0, 12.0, 0.7, 4.1
w, d = W / 2, D / 2
LOWER, UPPER, HIP = (math.radians(angle) for angle in (50, 39, 50))
OVER, BOX, ENDS = 0.65, 0.5, 0.35
KNEE = 3.05
BREAK = EAVE + (w + OVER - KNEE) * math.tan(LOWER)
RIDGE = BREAK + KNEE * math.tan(UPPER)
# The hips start at a course of the roof: the second of five down the upper slope.
CLIP = KNEE * 2 / 5
HIPS = RIDGE - CLIP * math.tan(UPPER)
L = d + ENDS
SET = (RIDGE - HIPS) / math.tan(HIP)
WHITE, STONE, FRAME, DOOR = '#f4efe2', '#9d998d', '#4a3227', '#5a3d2b'
TIMBER, FASCIA, GUTTER = '#4e382a', '#4a352b', '#5e3f31'
BOARDS = [TIMBER, toned(TIMBER, 0.84), toned(TIMBER, 1.16)]
STACK, COWL = '#e6e1d5', '#2f2b28'
BAND = (0.2, WHITE, 0.03)
#: The plaster under the roof: the wall, out under the eaves, up to the break and on to the foot of the hip.
PROFILE = [(BASE, w), (EAVE, w), (EAVE + 0.002, w + BOX), (BREAK - 0.02, KNEE), (HIPS - 0.02, CLIP)]

start()
home = Home()
on = walls_of(W, D)
holes, body = home.holes, home.body
LEFT, RIGHT, FRONT = on['left'], on['right'], on['front']


def window(name, u, glass, v=BASE + 1.915, width=0.92, height=1.37, bars=(1, 0)):
    home.light(on[name], holes[name], u, v, width, height, glass, FRAME, band=BAND, bars=bars)


# The gable to the road: two windows, two over them, and the half-round one under the hip.
for u, glass in ((-1.95, PANES[0]), (1.95, DARK)):
    window('front', u, glass, bars=(1, 1))
for u, glass in ((-0.975, DARK), (0.975, PANES[2])):
    window('front', u, glass, v=EAVE + 1.93, width=0.84, height=1.25, bars=(1, 1))
LOW = EAVE + 3.08
lunette = [(-0.3, LOW), (0.3, LOW)] + [(0.3 * math.cos(math.pi * k / 4), LOW + 0.07 + 0.3 * math.sin(math.pi * k / 4)) for k in range(5)]
home.light(FRONT, holes['front'], 0, 0, 0, 0, DARK, FRAME, band=(0.13, WHITE, 0.03), bars=(0, 0), outline=lunette, arch=True)
# The side of the verandah: a window onto it, and two behind it.
for u, glass in ((2.6, PANES[1]), (-3.0, DARK), (-4.7, PANES[3])):
    window('left', u, glass, bars=(1 if u > 0 else 0, 0))
for u, glass in ((-3.6, PANES[2]), (-0.6, DARK)):
    window('right', u, glass, bars=(0, 0))
window('back', 1.95, PANES[1], bars=(0, 0))
shell(home.walls, W, D, PROFILE, PLASTER, holes)

# --- The plinth and the white of it: bands at the foot, up the corners, under the eaves, along the edge of the gables --
body.box((-w - 0.08, -1.0, -d - 0.08), (w + 0.08, BASE + 0.02, d + 0.08), STONE)
body.box((-w + 0.02, BASE, -d - 0.03), (w + 0.03, BASE + 0.28, d + 0.03), WHITE)
body.box((-w - 0.03, EAVE - 0.3, -d - 0.03), (w + 0.03, EAVE, d + 0.03), WHITE)
for sx in (-1, 1):
    for sz in (-1, 1):
        (x0, x1), (z0, z1) = sorted((sx * (w - 0.4), sx * (w + 0.04))), sorted((sz * (d - 0.4), sz * (d + 0.04)))
        body.box((x0, BASE, z0), (x1, EAVE - 0.3, z1), WHITE)
gable = [(-w - BOX, EAVE), (w + BOX, EAVE)] + [(half, v) for v, half in PROFILE[3:]] + [(-half, v) for v, half in PROFILE[:2:-1]]
inner = grown(gable, -0.3)
# Its inner edge runs straight on down to the band at the foot of the gable.
(a, b), (c, e) = inner[1], inner[2]
reach = a + (EAVE - b) * (c - a) / (e - b)
inner[0], inner[1] = (-reach, EAVE), (reach, EAVE)
for name in ('front', 'back'):
    body.plate(on[name], gable[1:] + [gable[0], inner[0]] + inner[:0:-1], 0.0, 0.03, WHITE)

# --- The roof: steep to the break, gentler above it, a hip over each gable -----------------------------------
THICK, STEP = 0.09, 0.045
along = Vector((0, 0, 1))
steep = [Vector((side * math.cos(LOWER), -math.sin(LOWER), 0)) for side in (-1, 1)]
gentle = [Vector((side * math.cos(UPPER), -math.sin(UPPER), 0)) for side in (-1, 1)]
upper = KNEE / math.cos(UPPER)
clip = upper * 2 / 5
for k, side in enumerate((-1, 1)):
    home.roof.slope(Vector((side * KNEE, BREAK, -L)), along, steep[k], 2 * L, (w + OVER - KNEE) / math.cos(LOWER), TILES, 4, 3, THICK, STEP, UNDER, EDGE, k)
    home.roof.slope(Vector((0, RIDGE, -L)), along, gentle[k], 2 * L, clip, TILES, 2, 2, THICK, STEP, UNDER, EDGE, k + 2, trim=lambda s: SET * (1 - s / clip))
    # It stands out a little over the steep slope beneath it.
    home.roof.slope(Vector((side * CLIP, HIPS, -L)), along, gentle[k], 2 * L, upper - clip + 0.08, TILES, 3, 3, THICK, STEP, UNDER, EDGE, k + 4)
for end in (-1, 1):
    reach = SET / math.cos(HIP)
    home.roof.slope(Vector((-CLIP, RIDGE, end * (L - SET))), Vector((1, 0, 0)), Vector((0, -math.sin(HIP), end * math.cos(HIP))), 2 * CLIP, reach, TILES, 1, 1,
                    THICK, STEP, UNDER, EDGE, end + 8, trim=lambda s: CLIP * (1 - s / reach))
    for side in (-1, 1):
        home.roof.beam((side * (CLIP + 0.05), HIPS + 0.1, end * (L + 0.03)), (0, RIDGE + 0.13, end * (L - SET - 0.03)), 0.24, 0.07, TILES[2])
top = (THICK + STEP * 0.3) / math.cos(UPPER)
home.roof.ridge_cap(dict(start=Vector((0, RIDGE, -(L - SET))), along=along, down=gentle, length=2 * (L - SET), top=top), TILES[2], wide=0.3)
edge = [(-w - OVER, EAVE), (-KNEE, BREAK), (-CLIP, HIPS), (CLIP, HIPS), (KNEE, BREAK), (w + OVER, EAVE)]
for name in ('front', 'back'):
    verge(body, on[name].moved(d=ENDS - 0.02), edge, FASCIA, 0.15, high=0.2, steep=1.45)
for side in (-1, 1):
    x = side * (w + OVER + 0.03)
    body.gutter((x, EAVE + 0.05, -L), (x, EAVE + 0.05, L), (side, 0, 0), GUTTER)
x, z = w + OVER + 0.09, d - 0.15
body.pipe([(x, EAVE, z), (x, EAVE - 0.15, z), (w + 0.1, EAVE - 0.62, z), (w + 0.1, 0.1, z)], 0.05, GUTTER, 3)
x, z, top = -0.6, -0.9, RIDGE + 0.75
body.box((x - 0.375, RIDGE - 1.3, z - 0.3), (x + 0.375, top - 0.12, z + 0.3), STACK)
body.box((x - 0.44, top - 0.12, z - 0.365), (x + 0.44, top, z + 0.365), toned(STACK, 0.8))
cowl(body, x, z, top, 0.62, 0.5, COWL)
# A window in the roof over the verandah: drawn on a place that lies along the ridge and stands out of the slope.
sky = Place((-KNEE - 1.0, BREAK - math.tan(LOWER), 1.6), (0, 0, 1), (-math.sin(LOWER), math.cos(LOWER), 0))
body.box((-0.42, 0.05, -0.6), (0.42, 0.19, 0.6), FASCIA, sky, top=PANES[1])

# --- The verandah along the left side: a floor on posts, a boarded rail, its own roof under the eaves ---------------
U0, U1, DEEP, RAIL = -1.2, d - 0.5, 1.6, 1.75
FALL = math.radians(12)


def under(out):
    """How high the underside of the verandah's roof is `out` from the wall."""
    return 3.72 - (out - 0.03) * math.tan(FALL)


body.box((U0, 0.5, 0.0), (U1, BASE, DEEP), toned(TIMBER, 0.9), LEFT)
beam = under(DEEP - 0.12) - 0.01
for k in range(4):
    u = U0 + 0.08 + (U1 - U0 - 0.16) * k / 3
    body.box((u - 0.07, -1.0, DEEP - 0.19), (u + 0.07, beam - 0.14, DEEP - 0.05), TIMBER, LEFT)
body.box((U0 - 0.1, beam - 0.14, DEEP - 0.2), (U1 + 0.1, beam, DEEP - 0.04), TIMBER, LEFT)
planked(body, LEFT.moved(d=DEEP), U0, U1, BASE + 0.02, RAIL, 0.05, BOARDS, 9)
body.box((U0, RAIL, DEEP - 0.1), (U1, RAIL + 0.06, DEEP + 0.03), toned(TIMBER, 1.2), LEFT)
# Its end to the road is boarded up to the roof; the other has the rail.
planked(body, Place((-w - DEEP / 2, 0, U1 + 0.02), (1, 0, 0)), -DEEP / 2 - 0.02, DEEP / 2, 0.48, lambda u: under(DEEP / 2 - u) - 0.01, 0.06, BOARDS, 4)
body.box((-DEEP / 2, BASE + 0.02, -0.05), (DEEP / 2, RAIL, 0.0), BOARDS[1], Place((-w - DEEP / 2, 0, U0), (-1, 0, 0)))
home.roof.slope(LEFT(U0 - 0.2, under(0.03), 0.03), along, Vector((-math.cos(FALL), -math.sin(FALL), 0)), U1 - U0 + 0.3, (DEEP + 0.27) / math.cos(FALL), TILES, 2, 2,
                0.07, STEP, UNDER, EDGE, 12)
x = -w - DEEP - 0.32
body.gutter((x, under(DEEP + 0.3) + 0.05, U0 - 0.17), (x, under(DEEP + 0.3) + 0.05, U1 + 0.07), (-1, 0, 0), GUTTER)
for u in (U0 + 1.25, (U0 + U1) / 2, U1 - 1.25):
    cascade(body, LEFT.moved(d=DEEP + 0.03), u, RAIL + 0.06, 1.3, drop=0.7)

# --- The wing at the back of the right side: plaster like the house, its door to the road ----------------------------
WX, WZ, FOOT, HIGH, LOWEST = 3.2, 4.5, 0.3, 3.35, 2.55
x0, x1, z0, z1 = w - 0.05, w + WX, -d + 0.1, -d + 0.1 + WZ
wide = x1 - x0
face, flank, rear = Place((x0, 0, z1), (1, 0, 0)), Place((x1, 0, z1), (0, 0, -1)), Place((x1, 0, z0), (-1, 0, 0))
entry, small = [], []
home.light(face, entry, 0, 0, 0, 0, DOOR, toned(DOOR, 1.25), band=(0.16, WHITE, 0.03), deep=0.14, bars=(0, 0), outline=rect(0.85, FOOT, 1.75, FOOT + 2.0), foot=False)
home.light(flank, small, 2.3, 1.75, 0.6, 0.7, PANES[3], FRAME, band=(0.12, WHITE, 0.03), bars=(0, 0))
faces = []
home.walls.surface(faces, face, [(FOOT, 0, wide), (LOWEST, 0, wide), (HIGH, 0, 0)], entry, PLASTER, ())
home.walls.surface(faces, flank, [(FOOT, 0, WZ), (LOWEST, 0, WZ)], small, PLASTER, ())
home.walls.surface(faces, rear, [(FOOT, 0, wide), (LOWEST, 0, wide), (HIGH, wide, wide)], [], PLASTER, ())
faces.append(([(x0, FOOT, z0), (x0, FOOT, z1), (x0, HIGH, z1), (x0, HIGH, z0)], PLASTER))
faces.append(([(x0, FOOT, z0), (x1, FOOT, z0), (x1, FOOT, z1), (x0, FOOT, z1)], PLASTER))
faces.append(([(x0, HIGH, z0), (x0, HIGH, z1), (x1, LOWEST, z1), (x1, LOWEST, z0)], PLASTER))
home.walls.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])
body.box((w, -1.0, z0 - 0.05), (x1 + 0.05, FOOT + 0.02, z1 + 0.05), STONE)
slant = math.atan2(HIGH - LOWEST, wide)
fall = Vector((math.cos(slant), -math.sin(slant), 0))
home.roof.slope(Vector((w, HIGH + 0.005, z0 - 0.15)), along, fall, WZ + 0.45, (WX + 0.3) / math.cos(slant), TILES, 2, 2, 0.07, STEP, UNDER, EDGE, 15)
body.beam(Vector((w, HIGH + 0.03, z1 + 0.31)), Vector((w, HIGH + 0.03, z1 + 0.31)) + fall * ((WX + 0.32) / math.cos(slant)), 0.05, 0.24, FASCIA, soft=False)
# Its step and the lantern beside the door.
body.box((0.5, -1.0, 0.0), (2.1, FOOT - 0.12, 0.7), toned(STONE, 0.94), face)
body.lamp(face, 2.25, 2.05)

made = home.nodes([(BASE, 0.82), (BASE + 1.915 - 0.685 - 0.188, 1), (BASE + 1.915 + 0.685 + 0.188, 1), (EAVE, 0.7)])


def plain(house):
    tone = [FAR_TILES]
    for k, side in enumerate((-1, 1)):
        house.slope(Vector((side * KNEE, BREAK, -L)), along, steep[k], 2 * L, (w + OVER - KNEE) / math.cos(LOWER), tone, 1, 1, 0.14, 0.0, UNDER, EDGE)
        house.slope(Vector((0, RIDGE, -L)), along, gentle[k], 2 * L, clip, [toned(FAR_TILES, 0.94 if k == 0 else 1.0)], 1, 1, 0.14, 0.0, UNDER, EDGE, trim=lambda s: SET * (1 - s / clip))
        house.slope(Vector((side * CLIP, HIPS, -L)), along, gentle[k], 2 * L, upper - clip + 0.05, tone, 1, 1, 0.14, 0.0, UNDER, EDGE)
    for end in (-1, 1):
        house.slope(Vector((-CLIP, RIDGE, end * (L - SET))), Vector((1, 0, 0)), Vector((0, -math.sin(HIP), end * math.cos(HIP))), 2 * CLIP, SET / math.cos(HIP), tone,
                    1, 1, 0.14, 0.0, UNDER, EDGE, trim=lambda s: CLIP * (1 - s * math.cos(HIP) / SET))
    # The roofs of the verandah and of the wing.
    house.slope(LEFT(U0 - 0.2, under(0.03), 0.03), along, Vector((-math.cos(FALL), -math.sin(FALL), 0)), U1 - U0 + 0.3, (DEEP + 0.27) / math.cos(FALL), tone, 1, 1, 0.11, 0.0, UNDER, EDGE)
    house.slope(Vector((w, HIGH + 0.005, z0 - 0.15)), along, fall, WZ + 0.45, (WX + 0.3) / math.cos(slant), tone, 1, 1, 0.11, 0.0, UNDER, EDGE)


def wing(walls):
    walls.loft([[Vector((a, y, z)) for a, y in ((x0, FOOT), (x1, FOOT), (x1, LOWEST), (x0, HIGH))] for z in (z0, z1)], PLASTER)


def beside(house):
    """What is not plaster: the chimney, the verandah with its flowers, the wing's footing, step and door."""
    house.box((-0.6 - 0.41, RIDGE - 1.3, -0.9 - 0.33), (-0.6 + 0.41, RIDGE + 1.0, -0.9 + 0.33), STACK)
    house.box((-w - 0.03, EAVE - 0.3, -d - 0.03), (w + 0.03, EAVE, d + 0.03), WHITE)
    house.box((U0, 0.5, 0.0), (U1, RAIL, DEEP + 0.03), TIMBER, LEFT)
    house.box((U1 - 0.04, 0.48, 0.0), (U1 + 0.04, under(DEEP / 2), DEEP + 0.02), TIMBER, LEFT)
    for u in (U0 + 1.25, (U0 + U1) / 2, U1 - 1.25):
        house.box((u - 0.62, RAIL - 0.5, DEEP - 0.05), (u + 0.62, RAIL + 0.2, DEEP + 0.26), '#c8382f', LEFT)
    house.box((w, -1.0, z0 - 0.05), (x1 + 0.05, FOOT + 0.02, z1 + 0.05), STONE)
    house.box((0.5, -1.0, 0.0), (2.1, FOOT - 0.12, 0.7), STONE, face)
    house.box((0.85, FOOT, -0.1), (1.75, FOOT + 2.0, 0.03), DOOR, face)


far = far_shape(made, W, D, PROFILE, 'z', plain, STONE, extras=[beside], plaster=[wing])
said(made + far)
export('prop', __file__)
