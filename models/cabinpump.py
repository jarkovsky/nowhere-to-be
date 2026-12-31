# The wind pump and its tank: four legs of angle iron that lean in to a small platform, braced in crosses, 9 m to the
# hub, a wheel of eighteen curved blades 3 m across, and a broad tail with a break in its end. Beside it the round
# tank it fills, of galvanised sheet gone to rust along its seams, that the pronghorn come to. Traced from
# photographs of the American kind.
#
#   tower   the legs, the ladder and the rod of the pump down their middle
#   head    the gearbox and the tail: turns about its own upright line, front (the wheel's side) into the wind
#   wheel   on the head: turns about its axle, along Z
#   tank, water   the tank, about its own middle, and the water's surface in it
#   far     tower and tail from far off (the wheel and the tank go on being drawn)
#
# Blender -b --factory-startup -P models/cabinpump.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.wayside import rock  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STEEL, DULL, RUST, WOOD = '#b3b2aa', '#8e8d86', '#96603f', '#8b7259'
BLADE, WORN = '#c3c2b9', '#a88a70'
HIGH, FOOT, HEAD = 8.4, 1.15, 0.2
HUB = Vector((0, 9.05, 0.42))

start()
house = House()


def leg(sx, sz, y):
    reach = FOOT + (HEAD - FOOT) * y / HIGH
    return Vector((sx * reach, y, sz * reach))


CORNERS = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
LEVELS = [0.15, 2.3, 4.2, 5.85, 7.25]


def frame(slim, braces=True):
    for sx, sz in CORNERS:
        house.beam(leg(sx, sz, -0.4), leg(sx, sz, HIGH), slim, slim, STEEL, up=(0, 0, 1))
    for k in range(4):
        (ax, az), (bx, bz) = CORNERS[k], CORNERS[(k + 1) % 4]
        out = Vector((ax + bx, 0, az + bz)).normalized()
        for i, y in enumerate(LEVELS[1:]):
            y += 0.07 * (k % 2)
            house.beam(leg(ax, az, y), leg(bx, bz, y), slim * 0.7, slim * 0.8, DULL if (i + k) % 3 else RUST)
        if braces:
            for i, (y0, y1) in enumerate(zip(LEVELS, LEVELS[1:])):
                house.bar(leg(ax, az, y0), leg(bx, bz, y1), out, 0.03, 0.025, DULL)
                house.bar(leg(bx, bz, y0), leg(ax, az, y1), out, 0.03, 0.025, DULL)


frame(0.075)
# The platform a man oils it from, a board short, on two bearers, and the ladder up one leg's side.
for z in (-0.4, 0.4):
    house.box((-0.74, 7.17, z - 0.04), (0.74, 7.245, z + 0.04), DULL)
for k in range(5):
    x = -0.62 + k * 0.31
    if k != 3:
        house.box((x - 0.14, 7.24, -0.66), (x + 0.14, 7.29, 0.66 - 0.12 * chance(k, 2.0)), toned(WOOD, 0.85 + 0.3 * chance(k, 1.0)))
for x in (-0.17, 0.17):
    house.beam((x, 0.3, -FOOT * 0.965 - 0.05), (x, 7.6, -0.34), 0.035, 0.05, STEEL)
for k in range(16):
    y = 0.6 + k * 0.43
    z = -FOOT * 0.965 - 0.05 + (FOOT * 0.965 - 0.29) * (y - 0.3) / 7.3
    house.bar((-0.19, y, z), (0.19, y, z), (0, 0, -1), 0.035, 0.03, STEEL)
house.pipe([(0, -0.2, 0), (0, HIGH + 0.2, 0)], 0.028, WOOD, 4)
# The pump's head at the ground, and the pipe to the tank.
house.lathe((0, 0, 0), [(0.16, -0.2), (0.16, 0.12), (0.085, 0.16), (0.085, 0.75), (0.11, 0.78), (0.11, 0.9), (0.04, 0.95)], RUST, 8)
house.pipe([(0.06, 0.66, 0), (1.5, 0.74, 0.35), (2.1, 0.86, 0.5), (2.28, 0.8, 0.55)], 0.035, DULL, 5)
for k, (sx, sz) in enumerate(CORNERS):
    at = leg(sx, sz, 0)
    house.box((at.x - 0.2, -0.3, at.z - 0.2), (at.x + 0.2, 0.1, at.z + 0.2), '#a89a88', bevel=0.03)
house.lathe((0, HIGH - 0.1, 0), [(0.24, 0), (0.24, 0.06), (0.09, 0.1), (0.075, 0.45)], DULL, 8)
tower = house.node('tower')

# --- The head and the tail -------------------------------------------------------------------------------------
house.box((-0.14, 8.78, -0.3), (0.14, 9.18, 0.22), DULL, bevel=0.05)
house.lathe((0, 9.16, -0.06), [(0.15, 0), (0.12, 0.12), (0.03, 0.2)], STEEL, 8)
house.beam((0, 8.98, 0.1), (0, 9.05, 0.36), 0.11, 0.11, DULL)
for low, high in (((0, 8.85, -0.25), (0, 8.72, -2.0)), ((0, 9.1, -0.25), (0, 9.28, -2.0))):
    house.beam(low, high, 0.045, 0.05, STEEL)
# The tail: a sheet that broadens to its end, with a notch in it, ribbed.
vane = [(-1.35, 8.72), (-2.95, 8.4), (-2.72, 9.0), (-2.95, 9.62), (-1.35, 9.24)]
house.loft([[Vector((x, y, z)) for z, y in vane] for x in (-0.012, 0.012)], BLADE)
for y0, y1 in ((8.6, 8.55), (9.38, 9.42)):
    house.bar((0.012, y0, -1.4), (0.012, y1, -2.85), (1, 0, 0), 0.05, 0.02, RUST)
    house.bar((-0.012, y0, -1.4), (-0.012, y1, -2.85), (-1, 0, 0), 0.05, 0.02, RUST)
head = house.node('head', origin=(0, 8.5, 0))

# --- The wheel --------------------------------------------------------------------------------------------------
BLADES, INNER, OUTER = 18, 0.52, 1.5


def around(r, turn, z):
    return HUB + Vector((math.sin(turn) * r, math.cos(turn) * r, z))


for k in range(BLADES):
    turn = 2 * math.pi * k / BLADES
    tone = RUST if k == 5 else WORN if k in (2, 11, 12) else BLADE
    # Each blade is a sheet with a bend along it, turned across the wind, broader at its tip.
    rings = []
    for r, wide in ((INNER, 0.07), (OUTER if k != 11 else 1.22, 0.205)):
        out = around(1, turn, 0) - HUB
        side = Vector((math.cos(turn), -math.sin(turn), 0))
        a = side * wide * 0.84 + Vector((0, 0, wide * 0.56))
        belly = Vector((0, 0, -wide * 0.24)) + side * wide * 0.16
        mid = HUB + out * r
        thin = Vector((0, 0, 0.014))
        rings.append([mid - a, mid + belly, mid + a, mid + belly + thin])
    house.loft(rings, tone, 180)
for r, z in ((0.72, -0.05), (1.26, -0.09)):
    ring = [around(r, 2 * math.pi * k / BLADES, z) for k in range(BLADES)]
    for k in range(0, BLADES, 1):
        house.bar(ring[k], ring[(k + 1) % BLADES], (0, 0, -1), 0.035, 0.03, DULL)
for k in range(6):
    turn = 2 * math.pi * k / 6 + 0.17
    house.bar(around(0.05, turn, -0.03), around(1.27, turn, -0.07), (0, 0, -1), 0.045, 0.04, DULL)
rings = []
for z, r in ((-0.14, 0.09), (-0.1, 0.13), (0.06, 0.13), (0.13, 0.05)):
    rings.append([around(r, 2 * math.pi * k / 8, z) for k in range(8)])
house.loft(rings, DULL, 40)
wheel = house.node('wheel', origin=HUB, parent=head)

# --- The tank ----------------------------------------------------------------------------------------------------
AT = Vector((3.6, 0, 0.9))
SIDES, R = 20, 1.55
house.lathe(AT, [(R, -0.15, RUST), (R, 0.1, STEEL), (R, 0.3, DULL), (R + 0.03, 0.33, STEEL), (R, 0.36, STEEL), (R, 0.62, STEEL), (R + 0.045, 0.65, STEEL), (R - 0.01, 0.68, DULL), (R - 0.05, 0.62, '#6c6a5f'), (R - 0.05, 0.06, '#5b5a4c')],
            STEEL, SIDES, crease=50)
for k in range(5):
    turn = 2 * math.pi * (k + 0.5) / 5 + 0.2
    out = Vector((math.sin(turn), 0, math.cos(turn)))
    house.bar(AT + out * R * 0.99 + Vector((0, 0.02, 0)), AT + out * R * 0.99 + Vector((0, 0.64, 0)), out, 0.07, 0.03, RUST)
for k in range(9):
    turn = 2 * math.pi * k / 9 + 0.5 * chance(k, 4.0)
    size = 0.1 + 0.12 * chance(k, 1.5)
    rock(house, AT + Vector((math.sin(turn) * 1.72, 0.0, math.cos(turn) * 1.72)), (size, size * 0.7, size), ('#a4634c', '#b98a6c')[k % 2], salt=k, sides=5)
tank = house.node('tank', origin=AT)
house.lathe(AT, [(R - 0.055, 0.5), (R - 0.055, 0.53)], '#5c8583', SIDES, crease=60)
water = house.node('water', origin=AT + Vector((0, 0.53, 0)))

frame(0.1, braces=False)
house.beam((0, 9.0, 0.3), (0, 9.0, -1.4), 0.12, 0.14, DULL)
house.box((-0.2, 8.3, -0.2), (0.2, 9.0, 0.2), DULL)
house.loft([[Vector((x, y, z)) for z, y in vane] for x in (-0.02, 0.02)], BLADE)
far = house.node('far')

bake_shade([tower], reach=0.7, darkest=0.62)
bake_shade([head], reach=0.6, darkest=0.65, floor=False)
bake_shade([wheel], reach=0.4, darkest=0.72, floor=False)
bake_shade([tank], reach=0.9, darkest=0.5)
export('prop', __file__)
