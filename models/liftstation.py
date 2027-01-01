# The stations of the chair lift, in pieces: the wheel's mast under its roof, the deck the skiers get on or off at, the
# ramp of snow they slide off down, and the liftman's shed.
#
# Traced from the top station of the chair lift from Ráztoka up to Pustevny in the Beskids (two photographs on
# Wikimedia Commons): a mast of welded plate, wide at its foot, that leans back from the line and carries the wheel on
# its head, with two small wheels on arms that lead the cable in; beside it a low shed of dark boards under a red roof
# of sheet that comes far out over its front. The wheel itself is in liftchair.py. The roof over it on four posts, as
# older lifts have them, the deck and the ramp are the game's: its snow is deep.
#
#   station   the mast, the slab under it and the roof over it
#   deck      the deck, under the line to the right, its stairs at the back
#   ramp      the snow at the end of the deck, where that is the top of the lift
#   shed      the shed, to the left, its window to the line
#   far.station, far.shed
#
# They stand as they do in the game at the top, the middle of the wheel over the origin and the line going out to +Z: at
# the bottom the lot is set down as its own mirror image.
#
# LIFT in src/world/alpine.js has the cable 4.4 m over the ground here and a chair's seat 2.45 m under it.
#
# Blender -b --factory-startup -P models/liftstation.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import PANES, House, Place, chance, rect, toned  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STEEL, PALE, DARK, TYRE = '#a3aab0', '#b3babf', '#6d7378', '#303336'
CONCRETE, SNOW = '#a29e94', '#eef3f8'
SHEET, UNDER, BOARD, TIMBER = '#8c3f30', '#8a7358', '#553c2d', '#7a5a42'
HIGH, R = 4.4, 2.3
DECK = HIGH - 2.45 - 0.5


def four(x, y, z, wide, deep):
    return [Vector((x + sx * wide / 2, y, z + sz * deep / 2)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))]


def gable(house, half, eave, ridge, over, back, front, low, high, colour, under=None, round_=0.0, x=0.0):
    """A roof of two slopes in one piece, its ridge along Z from `back` to `front`, `low` to `high` over the line from
    the eaves, `half` + `over` out, up to the ridge; with `round_`, snow, its edges rounded off."""
    steep = (ridge - eave) / half
    out = half + over

    def at(u, by):
        return x + u, ridge - steep * abs(u) + by

    if round_:
        ring = [at(-out, low), at(-out, high - round_), at(-out + 0.25, high), at(0, high + 0.03), at(out - 0.25, high), at(out, high - round_), at(out, low), at(0, low)]
    else:
        ring = [at(-out, low), at(-out, high), at(0, high), at(out, high), at(out, low), at(0, low)]
    tones = [colour] * (len(ring) - 2) + [under or colour] * 2
    house.loft([[Vector((a, b, z)) for a, b in ring] for z in (back, front)], tones, 42 if round_ else None, ends=colour)


start()
house = House()
# --- The station: a slab, the mast and its head ---------------------------------------------------------------------------------
house.box((-3.9, -1.2, -3.5), (3.9, 0.2, 4.7), CONCRETE, bevel=0.06)
house.loft([four(0, 0.15, 1.15, 1.25, 1.7), four(0, 0.3, 1.15, 1.25, 1.7)], DARK)
house.loft([four(0, 0.25, 1.1, 0.95, 1.3), four(0, 2.2, 0.6, 0.74, 0.9), four(0, 3.75, 0.16, 0.56, 0.7)], PALE, 30)
for side in (-1, 1):
    house.loft([[Vector((side * 0.47, 0.28, 1.75)), Vector((side * 0.47, 0.28, 0.5)), Vector((side * 0.36, 1.6, 0.75))], [Vector((side * 0.62, 0.28, 1.6)), Vector((side * 0.62, 0.28, 0.65)), Vector((side * 0.37, 1.55, 0.8))]], STEEL)
house.box((-0.42, 3.62, -0.5), (0.42, 4.12, 0.6), STEEL, bevel=0.04)
house.lathe((0, 0, 0), [(0.2, 4.05), (0.2, 4.44)], DARK, 8, 50)
house.pipe([(0, 3.3, -0.25), (0, 3.9, -0.55)], 0.2, DARK, 8, 60)
# The arms with the wheels that lead the cable in.
for side in (-1, 1):
    house.beam((side * 0.3, 3.95, 0.4), (side * (R - 0.16), 4.12, 2.3), 0.12, 0.16, PALE)
    house.pipe([(side * (R - 0.2), 4.17, 2.3), (side * (R + 0.05), 4.17, 2.3)], 0.2, TYRE, 8, 180)
# The roof: four posts with braces, the beams on them, and the snow.
EAVE, RIDGE, HALF, BACK, FRONT = 5.7, 7.3, 4.0, -3.75, 2.85
for x in (-3.7, 3.7):
    for z in (-3.3, 2.5):
        house.box((x - 0.14, 0.1, z - 0.14), (x + 0.14, EAVE + 0.05, z + 0.14), STEEL)
        inward = 1 if z < 0 else -1
        house.pipe([(x, EAVE - 0.95, z), (x, EAVE - 0.1, z + inward * 0.85)], 0.06, STEEL, 4, 180)
        house.pipe([(x, EAVE - 0.95, z), (x - (0.85 if x > 0 else -0.85), EAVE - 0.1, z)], 0.06, STEEL, 4, 180)
    house.box((x - 0.13, EAVE - 0.16, BACK - 0.2), (x + 0.13, EAVE + 0.1, FRONT + 0.2), STEEL)
for z in (-3.3, 2.5):
    house.box((-3.8, EAVE - 0.18, z - 0.1), (3.8, EAVE + 0.06, z + 0.1), STEEL)
steep = (RIDGE - EAVE) / HALF
for z, facing in ((BACK + 0.35, -1), (FRONT - 0.3, 1)):
    here = Place((0, 0, z), (facing, 0, 0))
    house.plate(here, [(-HALF + 0.1, EAVE - 0.02), (HALF - 0.1, EAVE - 0.02), (0, RIDGE - 0.06)], -0.08, 0.0, BOARD)
    for k in range(-6, 7):
        u = k * 0.56
        top = RIDGE - 0.14 - steep * (abs(u) + 0.06)
        if top - EAVE > 0.15:
            house.bar(here(u, EAVE + 0.02), here(u, top), here.out, 0.16, 0.045, toned(BOARD, 1.05 + 0.3 * chance(k, facing)))
gable(house, HALF, EAVE, RIDGE, 0.5, BACK - 0.35, FRONT + 0.35, 0.0, 0.1, SHEET, under=UNDER)
gable(house, HALF, EAVE, RIDGE, 0.44, BACK - 0.28, FRONT + 0.28, 0.08, 0.58, SNOW, round_=0.25)
for x in (-2.0, 2.0):
    house.box((x - 0.07, RIDGE - steep * 2.0 - 0.18, BACK), (x + 0.07, RIDGE - steep * 2.0 + 0.02, FRONT), TIMBER)
house.lamp(Place((-3.7, 0, 2.64), (1, 0, 0)), 0.0, 3.1)
station = house.node('station')

# --- The deck: boards on a frame, trodden snow on it, stairs up its back ------------------------------------------------------------
Z0, Z1, WIDE = -0.6, 4.6, 1.2
house.box((R - WIDE, DECK - 0.16, Z0), (R + WIDE, DECK, Z1), TIMBER)
house.box((R - WIDE + 0.12, -0.8, Z0 + 0.12), (R + WIDE - 0.12, DECK - 0.15, Z1 - 0.12), BOARD)
for z in (Z0 + 0.08, 0.9, 2.4, Z1 - 0.1):
    for side in (-1, 1):
        house.box((R + side * (WIDE - 0.1) - 0.08, -0.8, z - 0.08), (R + side * (WIDE - 0.1) + 0.08, DECK - 0.1, z + 0.08), TIMBER, soft=True)
house.loft([[Vector((R + sx * s, y, 2.0 + sz * (s + 1.3))) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for s, y in ((WIDE - 0.04, DECK - 0.02), (WIDE - 0.05, DECK + 0.05), (WIDE - 0.14, DECK + 0.1))], SNOW, 60)
for k in range(5):
    y = DECK * (1 - (k + 1) / 6)
    z = Z0 - 0.34 * k
    house.box((R - 1.05, y - 0.07, z - 0.4), (R + 1.05, y, z + 0.02), TIMBER)
for side in (-1, 1):
    x = R + side * 1.1
    house.beam((x, DECK - 0.15, Z0 + 0.05), (x, -0.25, Z0 - 2.05), 0.08, 0.26, BOARD)
    house.beam((x, DECK + 0.85, Z0 + 0.05), (x, 0.9, Z0 - 1.75), 0.07, 0.09, TIMBER)
    house.box((x - 0.05, -0.3, Z0 - 1.8), (x + 0.05, 0.95, Z0 - 1.7), TIMBER, soft=True)
    house.box((x - 0.05, DECK - 0.1, Z0 + 0.0), (x + 0.05, DECK + 0.92, Z0 + 0.1), TIMBER, soft=True)
deck = house.node('deck')

# The ramp: packed snow from the end of the deck down to the slope, a little hollow down its middle.
rows = []
for z, high, half in ((Z1 - 0.02, DECK + 0.06, 1.25), (Z1 + 1.2, DECK * 0.8, 1.3), (Z1 + 2.8, DECK * 0.42, 1.4), (Z1 + 4.2, DECK * 0.12, 1.5), (Z1 + 5.0, -0.12, 1.55)):
    rows.append([Vector((R + u, y, z)) for u, y in ((-half - 0.45, -0.8), (half + 0.45, -0.8), (half + 0.22, max(-0.3, high - 0.35)), (half - 0.1, high + 0.04), (0, high - 0.05), (-half + 0.1, high + 0.04), (-half - 0.22, max(-0.3, high - 0.35)))])
house.loft(rows, SNOW, 60)
ramp = house.node('ramp')

# --- The liftman's shed -----------------------------------------------------------------------------------------------------------
W, D, LOW, TOP = 1.3, 1.2, 2.2, 3.15


def turned(name):
    """The node of what was drawn about the origin with its front to +Z, in its place beside the line and facing it."""
    there = Matrix.Translation((5.3, 0.4, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z')  # in Blender's own axes: left, front, up
    bmesh.ops.transform(house.shape, matrix=there, verts=house.shape.verts[:])
    return house.node(name)


front = Place((0, 0, D), (1, 0, 0))
house.box((-W - 0.1, -1.1, -D - 0.1), (W + 0.1, 0.12, D + 0.5), CONCRETE)
body = [(-W, 0.1), (W, 0.1), (W, LOW), (0, TOP), (-W, LOW)]
house.plate(front, body, -2 * D, 0.0, BOARD)
for n, place in enumerate((front, Place((W, 0, D), (0, 0, -1)), Place((0, 0, -D), (-1, 0, 0)), Place((-W, 0, -D), (0, 0, 1)))):
    for k in range(6):
        u = -W + 0.14 + k * 0.465 if n % 2 == 0 else 0.1 + k * 0.44
        top = LOW + (TOP - LOW) * (1 - abs(u) / W) - 0.1 if n % 2 == 0 else LOW - 0.02
        if not (n == 0 and -0.75 < u < 0.95) and not (n == 1 and 0.5 < u < 1.7):
            house.bar(place(u, 0.14), place(u, top), place.out, 0.12, 0.035, toned(BOARD, 1.1 + 0.25 * chance(k, n)))
# A broad window to the line, the door in the side.
house.box((-0.78, 0.98, -0.02), (0.88, 2.02, 0.06), TIMBER, front)
house.plate(front, rect(-0.68, 1.08, 0.78, 1.92), 0.0, 0.075, TIMBER, face=PANES[0])
house.bars(front, -0.68, 1.08, 0.78, 1.92, (2, 0), 0.075, TIMBER, wide=0.06)
house.sill(front, -0.86, 0.96, 0.98, 0.2, TIMBER)
side = Place((W, 0, D), (0, 0, -1))
house.box((0.55, 0.12, -0.02), (1.6, 2.1, 0.06), TIMBER, side)
house.box((0.63, 0.14, 0.02), (1.52, 2.03, 0.1), toned(BOARD, 1.35), side)
gable(house, W, LOW, TOP, 0.3, -D - 0.3, D + 1.0, 0.0, 0.08, SHEET, under=UNDER)
gable(house, W, LOW, TOP, 0.25, -D - 0.24, D + 0.94, 0.06, 0.4, SNOW, round_=0.16)
for s in (-1, 1):
    house.beam((s * W * 0.94, 1.5, D), (s * W * 0.94, 2.16, D + 0.75), 0.08, 0.08, TIMBER)
shed = turned('shed')

# --- The far shapes ---------------------------------------------------------------------------------------------------------------
house.box((-3.9, -1.2, -3.5), (3.9, 0.2, 4.7), CONCRETE)
house.loft([four(0, 0.15, 1.1, 1.0, 1.35), four(0, 3.75, 0.16, 0.56, 0.7)], PALE)
house.box((-0.42, 3.6, -0.55), (0.42, 4.44, 0.6), STEEL, soft=True)
for side in (-1, 1):
    house.beam((side * 0.3, 3.95, 0.4), (side * (R + 0.02), 4.15, 2.4), 0.16, 0.26, PALE)
for x in (-3.7, 3.7):
    for z in (-3.3, 2.5):
        house.box((x - 0.15, 0.1, z - 0.15), (x + 0.15, EAVE + 0.05, z + 0.15), STEEL, soft=True)
    house.box((x - 0.13, EAVE - 0.16, BACK - 0.2), (x + 0.13, EAVE + 0.1, FRONT + 0.2), STEEL, soft=True)
for z, facing in ((BACK + 0.35, -1), (FRONT - 0.3, 1)):
    house.plate(Place((0, 0, z), (facing, 0, 0)), [(-HALF + 0.1, EAVE - 0.18), (HALF - 0.1, EAVE - 0.18), (HALF - 0.1, EAVE), (0, RIDGE - 0.06), (-HALF + 0.1, EAVE)], -0.1, 0.03, BOARD)
gable(house, HALF, EAVE, RIDGE, 0.5, BACK - 0.35, FRONT + 0.35, 0.0, 0.1, SHEET, under=UNDER)
gable(house, HALF, EAVE, RIDGE, 0.42, BACK - 0.28, FRONT + 0.28, 0.08, 0.54, SNOW)
far_station = house.node('far.station')
house.box((-W - 0.1, -1.1, -D - 0.1), (W + 0.1, 0.12, D + 0.5), CONCRETE)
house.plate(front, body, -2 * D, 0.02, BOARD)
gable(house, W, LOW, TOP, 0.3, -D - 0.3, D + 1.0, 0.0, 0.08, SHEET, under=UNDER)
gable(house, W, LOW, TOP, 0.25, -D - 0.24, D + 0.94, 0.06, 0.36, SNOW)
far_shed = turned('far.shed')

bake_shade([station], reach=1.2, darkest=0.55)
bake_shade([deck], reach=0.7, darkest=0.6)
bake_shade([ramp], reach=0.8, darkest=0.8)
bake_shade([shed], reach=0.8, darkest=0.6)
for far, near in ((far_station, station), (far_shed, shed)):
    bake_shade([far], reach=1.0, darkest=0.6)
    take_after(far, [near], finest=2.0)
export('landmark', __file__)
