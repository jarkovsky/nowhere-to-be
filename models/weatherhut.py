# The weather station on the summit: the observers' cabin with its mast, and the white screen for the thermometers.
#
# The cabin is traced from the upper storey of the weather station on Lysá hora in the Beskids (a photograph on
# Wikimedia Commons): walls hung with square pale tiles, each course over the one below, pairs of windows in dark brown
# frames, a low roof with a dark eave far out on all sides, and on it a small stage of steel with a rail, a dish, and the
# mast: dark and pegged for climbing in its lower half, white above, hung with white domes, the arm with the cups and the
# vane across its top. It stands on the ground here, on a low footing of stone as the storey below has there, and its
# roof is under snow. The screen is traced from the one on the Perla bog at Kvilda in the Šumava (two photographs there):
# a slatted box under a slanting roof of two boards on four tall legs, and white steps up to it.
#
#   hut    the cabin with the mast, and the screen to its left, the origin in the middle of its plot
#   cups   the cups, turning about the upright through their origin, where they are on the arm
#   vane   the vane, pointing to +Z, swinging about the upright through its origin
#   far.hut
#
# The door and the windows look to +Z. SUMMIT_TOP.station in src/world/alpine.js has the plot: 5.2 m by 4 m.
#
# Blender -b --factory-startup -P models/weatherhut.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.grand import block, offset  # noqa: E402
from kit.house import LAMP, PANES, House, Place, chance, rect, toned  # noqa: E402
from kit.peaks import masonry  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

TILES = ['#cdd4d6', '#d8dddd', '#c3cbce', '#d2d8d9', '#c9d0d3']
STONES = ['#8b8780', '#928d86', '#84807a', '#96918a']
FRAME, REVEAL, EAVE, BOARDS = '#5c3324', '#3a2822', '#33302f', '#6b4a35'
STEEL, WHITE, PALE, SNOW = '#4a4546', '#e6e9ea', '#a9b0b5', '#eef3f8'
X0, X1, BACK, FRONT = -0.95, 2.45, -1.55, 1.5
FOOT, TOP = 0.38, 2.72
MX, MZ, MAST = -0.1, -0.35, 8.95
ARM = MAST - 0.3
CUPS, VANE = (MX - 0.55, ARM + 0.05, MZ), (MX + 0.55, ARM + 0.05, MZ)
walls = [(X0, FRONT), (X1, FRONT), (X1, BACK), (X0, BACK)]


def tiled(house, outline, low, high, rows, wide, out=0.035):
    """A block hung with square tiles: every course stands off the one below it at its foot, its joints over the middles of
    that one's tiles, each tile a shade of its own."""
    wider = offset(outline, out)
    lift = (high - low) / rows
    faces = []
    count = len(outline)

    def along(ring, i, t, y):
        a, b = Vector(ring[i]), Vector(ring[(i + 1) % count])
        p = a.lerp(b, t)
        return Vector((p.x, y, p.y))

    for k in range(rows):
        y0, y1 = low + k * lift, low + (k + 1) * lift
        for i in range(count):
            long = (Vector(outline[i]) - Vector(outline[(i + 1) % count])).length
            n = round(long / wide)
            joints = [0.0] + [(m + (0.5 if k % 2 else 0.0)) / n for m in range(0 if k % 2 else 1, n)] + [1.0]
            faces.append(([along(outline, i, 0, y0), along(outline, i, 1, y0), along(wider, i, 1, y0), along(wider, i, 0, y0)], TILES[2]))
            for m, (t0, t1) in enumerate(zip(joints, joints[1:])):
                tone = TILES[int(chance(m * 1.7 + i, k * 2.3, 4.4) * len(TILES))]
                faces.append(([along(wider, i, t0, y0), along(wider, i, t1, y0), along(outline, i, t1, y1), along(outline, i, t0, y1)], tone))
    faces.append(([Vector((x, low, z)) for x, z in outline], TILES[0]))
    faces.append(([Vector((x, high, z)) for x, z in outline], TILES[0]))
    house.solid(faces)


def window(house, place, u, v, half=0.31, high=0.84, pick=0):
    """A casement of two leaves in a brown frame."""
    house.box((u - half - 0.04, v - 0.04, -0.02), (u + half + 0.04, v + high + 0.04, 0.06), FRAME, place)
    for a, b in ((u - half + 0.07, u - 0.05), (u + 0.05, u + half - 0.07)):
        house.plate(place, rect(a, v + 0.07, b, v + high - 0.07), 0.03, 0.075, REVEAL, face=PANES[pick])
    house.sill(place, u - half - 0.1, u + half + 0.1, v - 0.06, 0.12, PALE, thick=0.04)


def hipped(house, over, low, rise, colour, flat=0.55, crease=None, thick=0.0, round_=0.0):
    """A low roof of four slopes over the cabin, its eave `over` out of the walls and `low` high, `rise` up to a small flat
    top; with `round_`, snow, its edge rounded off."""
    rings = [(over, low), (over, low + thick - round_)]
    if round_:
        rings += [(over - round_ * 0.35, low + thick - round_ * 0.3), (over - round_ * 1.3, low + thick + 0.06)]
    rings += [(over - (1.55 + over - flat), low + thick + rise)]
    house.loft([[Vector((x, y, z)) for x, z in offset(walls, by)] for by, y in rings], colour, crease)


def ball(house, at, r, colour, sides=8):
    house.lathe(at, [(0.0, -r), (r * 0.75, -r * 0.66), (r, 0.0), (r * 0.75, r * 0.66), (0.0, r)], colour, sides, 60)


start()
house = House()
front = Place((0, 0, FRONT), (1, 0, 0))
right = Place((X1, 0, 0), (0, 0, -1))
left = Place((X0, 0, 0), (0, 0, 1))
back = Place((0, 0, BACK), (-1, 0, 0))

# --- The cabin ------------------------------------------------------------------------------------------------------------------
masonry(house, offset(walls, 0.1), [-1.0, 0.1, FOOT], STONES, pitch=0.85, salt=4, footing=3, top=STONES[1])
tiled(house, walls, FOOT - 0.01, TOP + 0.02, 5, 0.58)
for x, z in walls:
    house.box((x - 0.045, FOOT, z - 0.045), (x + 0.045, TOP, z + 0.045), TILES[2], soft=True)
window(house, front, 0.93, 1.3, pick=0)
window(house, front, 1.83, 1.3, pick=1)
window(house, right, -0.45, 1.3, pick=2)
window(house, right, 0.45, 1.3, pick=0)
window(house, left, -0.45, 1.3, pick=1)
window(house, back, -0.8, 1.3, pick=2)
# The door, its step, and the lamp beside it.
house.box((-0.66, FOOT - 0.02, -0.02), (0.3, 2.42, 0.06), REVEAL, front)
house.box((-0.58, FOOT, 0.02), (0.22, 2.34, 0.085), BOARDS, front)
for u in (-0.38, -0.18, 0.02):
    house.bar(front(u, FOOT + 0.05, 0.085), front(u, 2.3, 0.085), front.out, 0.03, 0.012, toned(BOARDS, 0.7))
house.box((0.1, 1.28, 0.08), (0.16, 1.42, 0.14), PALE, front, soft=True)
house.box((-0.85, -0.8, FRONT - 0.02), (0.5, 0.2, FRONT + 0.48), STONES[3], bevel=0.03)
house.lamp(front, 0.47, 2.15)
# The roof, its eave and the snow on it, and the drift against the back.
OVER = 0.34
hipped(house, OVER, TOP - 0.02, 0.5, EAVE, thick=0.13)
hipped(house, OVER - 0.03, TOP + 0.1, 0.36, SNOW, flat=0.7, crease=50, thick=0.36, round_=0.2)
house.loft([[Vector((x, y, z)) for y, z in ((-0.6, BACK + 0.2), (h, BACK + 0.2), (h * 0.8, BACK - 0.3), (h * 0.25, BACK - 0.75), (-0.6, BACK - 0.95))] for x, h in ((X0 + 0.1, 0.1), (X0 + 0.7, 0.62), (X0 + 2.0, 0.85), (X1 - 0.5, 0.5), (X1 - 0.05, 0.08))], SNOW, 60)

# --- The mast, the stage by it and the dishes -------------------------------------------------------------------------------------
house.pipe([(MX, TOP, MZ), (MX, 6.35, MZ)], 0.075, STEEL, 6)
house.pipe([(MX, 6.3, MZ), (MX, MAST, MZ)], 0.055, WHITE, 6)
for k in range(8):
    y = 4.0 + 0.42 * k
    house.bar((MX - 0.24, y, MZ), (MX + 0.24, y, MZ), (0, 0, 1), 0.035, 0.035, STEEL)
house.bar((MX - 0.66, ARM, MZ), (MX + 0.66, ARM, MZ), (0, 0, 1), 0.06, 0.05, WHITE)
for side in (-1, 1):
    house.beam((MX + side * 0.36, ARM - 0.01, MZ), (MX + side * 0.04, ARM - 0.34, MZ), 0.035, 0.035, WHITE)
house.pipe([(MX, MAST - 0.02, MZ), (MX, MAST + 0.06, MZ)], 0.1, STEEL, 6)
house.loft([[Vector((MX + math.cos(k * math.pi / 3) * 0.085, y, MZ + math.sin(k * math.pi / 3) * 0.085)) for k in range(6)] for y in (MAST + 0.05, MAST + 0.25)], LAMP)
house.pipe([(MX, MAST + 0.24, MZ), (MX, MAST + 0.3, MZ)], 0.11, STEEL, 6)
for y, x, z in ((6.05, -0.5, 0.1), (5.2, 0.45, 0.15)):
    house.beam((MX, y - 0.1, MZ), (MX + x, y - 0.1, MZ + z), 0.05, 0.05, STEEL)
    ball(house, (MX + x, y, MZ + z), 0.15, WHITE)
# The stage: a grating on legs that stand on the roof, its rail, and the steps.
S0, S1, SZ0, SZ1, STAGE = 0.15, 1.5, -0.75, 0.05, 3.85
house.box((S0, STAGE - 0.05, SZ0), (S1, STAGE, SZ1), STEEL)
for x in (S0 + 0.05, S1 - 0.05):
    for z in (SZ0 + 0.04, SZ1 - 0.04):
        house.box((x - 0.03, TOP + 0.2, z - 0.03), (x + 0.03, STAGE + (0.95 if z < -0.3 or x > 1 else -0.02), z + 0.03), STEEL, soft=True)
for y in (0.48, 0.93):
    house.bar((S0, STAGE + y, SZ0 + 0.04), (S1, STAGE + y, SZ0 + 0.04), (0, 0, 1), 0.035, 0.035, STEEL)
    house.bar((S1 - 0.05, STAGE + y, SZ0), (S1 - 0.05, STAGE + y, SZ1), (1, 0, 0), 0.035, 0.035, STEEL)
# A dish at the corner of the roof, turned down the valley, and a thin whip.
dish = Place((2.1, 3.95, 0.75), (0.75, 0, -0.66))
house.pipe([(2.1, TOP + 0.2, 0.7), (2.1, 4.0, 0.7)], 0.045, STEEL, 5)
house.loft([[dish(math.cos(2 * math.pi * k / 12) * r, math.sin(2 * math.pi * k / 12) * r, d) for k in range(12)] for r, d in ((0.16, 0.02), (0.36, 0.12), (0.37, 0.16), (0.2, 0.28))], WHITE, 40)
house.pipe([(2.2, TOP + 0.2, -1.2), (2.2, 5.9, -1.2)], 0.022, PALE, 3, 180)

# --- The screen -----------------------------------------------------------------------------------------------------------------------
SX, SZ, W = -2.0, 0.3, 0.3
LOW, HIGH = 1.45, 2.14
for a in (-1, 1):
    for b in (-1, 1):
        house.box((SX + a * W - 0.05, -0.5, SZ + b * W - 0.05), (SX + a * W + 0.05, HIGH + (0.16 if b > 0 else 0.06), SZ + b * W + 0.05), WHITE)
for y in (0.32, 0.98, LOW - 0.03):
    for a in (-1, 1):
        house.box((SX + a * W - 0.025, y, SZ - W), (SX + a * W + 0.025, y + 0.08, SZ + W), WHITE, soft=True)
        house.box((SX - W, y, SZ + a * W - 0.025), (SX + W, y + 0.08, SZ + a * W + 0.025), WHITE, soft=True)
house.box((SX - W + 0.05, LOW, SZ - W + 0.05), (SX + W - 0.05, HIGH + 0.05, SZ + W - 0.05), '#8f979b')
for k in range(6):
    y = LOW + 0.05 + k * 0.115
    house.loft([[Vector((SX + a * r, h, SZ + b * r)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for r, h in ((W + 0.03, y), (W - 0.04, y + 0.1))], WHITE)
for h, r in ((0.1, 0.42), (0.2, 0.5)):
    house.loft([[Vector((SX + a * r, HIGH + h + b * 0.06 + t, SZ + b * r)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for t in (0.0, 0.035)], WHITE)
house.loft([[Vector((SX + a * r, HIGH + 0.23 + b * 0.06 + t, SZ + b * r)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for r, t in ((0.48, 0.0), (0.47, 0.08), (0.37, 0.14))], SNOW, 60)
for k in range(2):
    house.box((SX - 0.26, -0.4, SZ + W + 0.05), (SX + 0.26, 0.56 - 0.28 * k, SZ + W + 0.28 + 0.24 * k), WHITE)
hut = house.node('hut')

# --- What the wind moves ---------------------------------------------------------------------------------------------------------------
x, y, z = CUPS
house.pipe([(x, y - 0.03, z), (x, y + 0.3, z)], 0.03, PALE, 6)
for k in range(3):
    a = 2 * math.pi * k / 3
    way, aside = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
    hub, end = Vector((x, y + 0.27, z)), Vector((x, y + 0.27, z)) + way * 0.36
    house.beam(hub, end, 0.022, 0.022, PALE)
    house.loft([[end + aside * d + (way * math.cos(m * math.pi / 3) + Vector((0, 1, 0)) * math.sin(m * math.pi / 3)) * r for m in range(6)] for r, d in ((0.03, -0.09), (0.085, -0.03), (0.1, 0.04))], STEEL, 60)
cups = house.node('cups', CUPS)
x, y, z = VANE
house.pipe([(x, y - 0.03, z), (x, y + 0.27, z)], 0.03, PALE, 6)
house.beam((x, y + 0.27, z - 0.42), (x, y + 0.27, z + 0.4), 0.03, 0.03, PALE)
house.pipe([(x, y + 0.27, z + 0.36), (x, y + 0.27, z + 0.5)], 0.045, STEEL, 6)
house.plate(Place((x, 0, z), (0, 0, 1)), [(-0.62, y + 0.1), (-0.3, y + 0.2), (-0.3, y + 0.34), (-0.62, y + 0.46)], -0.01, 0.01, STEEL)
vane = house.node('vane', VANE)

# --- The far shape -----------------------------------------------------------------------------------------------------------------------
plain = House()
block(plain, offset(walls, 0.1), -1.0, 0.1, STONES[0])
block(plain, offset(walls, 0.1), 0.1, FOOT, STONES[0])
block(plain, offset(walls, 0.02), FOOT - 0.01, TOP + 0.02, TILES[0])
hipped(plain, OVER, TOP - 0.02, 0.5, EAVE, thick=0.13)
hipped(plain, OVER - 0.06, TOP + 0.1, 0.36, SNOW, flat=1.3, thick=0.34, round_=0.1)
plain.plate(front, rect(-0.66, FOOT, 0.3, 2.42), -0.1, 0.06, BOARDS)
plain.box((-0.85, -0.8, FRONT - 0.02), (0.5, 0.18, FRONT + 0.48), STONES[3])
for place, us in ((front, (0.93, 1.83)), (right, (-0.45, 0.45)), (left, (-0.45,)), (back, (-0.8,))):
    for u in us:
        plain.plate(place, rect(u - 0.38, 1.23, u + 0.38, 2.21), -0.1, 0.04, FRAME)
plain.box((MX - 0.07, TOP, MZ - 0.07), (MX + 0.07, 6.35, MZ + 0.07), STEEL, soft=True)
plain.box((MX - 0.055, 6.3, MZ - 0.055), (MX + 0.055, MAST + 0.28, MZ + 0.055), WHITE, soft=True)
plain.box((MX - 0.66, ARM - 0.03, MZ - 0.03), (MX + 0.66, ARM + 0.03, MZ + 0.03), WHITE, soft=True)
plain.box((MX - 0.6, 5.85, MZ - 0.05), (MX - 0.1, 6.15, MZ + 0.2), WHITE, soft=True)
plain.box((MX + 0.05, 5.02, MZ), (MX + 0.58, 5.34, MZ + 0.25), WHITE, soft=True)
plain.box((S0, STAGE - 0.06, SZ0), (S1, STAGE, SZ1), STEEL, soft=True)
for xx in (S0 + 0.05, S1 - 0.05):
    plain.box((xx - 0.03, TOP + 0.2, SZ0 + 0.01), (xx + 0.03, STAGE + 0.95, SZ0 + 0.07), STEEL, soft=True)
plain.box((S0, STAGE + 0.9, SZ0 + 0.02), (S1, STAGE + 0.96, SZ0 + 0.06), STEEL, soft=True)
plain.loft([[dish(math.cos(2 * math.pi * k / 6) * r, math.sin(2 * math.pi * k / 6) * r, d) for k in range(6)] for r, d in ((0.38, 0.06), (0.3, 0.24))], WHITE)
plain.box((2.06, TOP + 0.2, 0.66), (2.14, 3.95, 0.74), STEEL, soft=True)
plain.loft([[Vector((x, y, z)) for y, z in ((-0.6, BACK + 0.2), (h, BACK + 0.2), (h * 0.8, BACK - 0.3), (-0.6, BACK - 0.9))] for x, h in ((X0 + 0.1, 0.1), (X0 + 1.2, 0.75), (X1 - 0.05, 0.08))], SNOW)
for a in (-1, 1):
    for b in (-1, 1):
        plain.box((SX + a * W - 0.05, -0.5, SZ + b * W - 0.05), (SX + a * W + 0.05, LOW, SZ + b * W + 0.05), WHITE, soft=True)
plain.box((SX - W - 0.03, LOW, SZ - W - 0.03), (SX + W + 0.03, HIGH + 0.12, SZ + W + 0.03), WHITE)
plain.loft([[Vector((SX + a * 0.5, HIGH + h + b * 0.06, SZ + b * 0.5)) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for h in (0.14, 0.33)], SNOW)
plain.loft([[Vector((x, y, SZ + W + z)) for y, z in ((-0.4, 0.05), (0.56, 0.05), (0.56, 0.2), (0.2, 0.5), (-0.4, 0.5))] for x in (SX - 0.26, SX + 0.26)], WHITE)
far = plain.node('far.hut')

bake_shade([hut], reach=0.9, darkest=0.58)
bake_shade([cups, vane], reach=0.1, darkest=0.85)
bake_shade([far], reach=1.0, darkest=0.62)
take_after(far, [hut], finest=1.4, within=18)
export('landmark', __file__)
