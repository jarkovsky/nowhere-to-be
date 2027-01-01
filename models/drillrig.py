# The drill rig parked at the face in the mountain's mine.
#
# Traced from a two-boom rig photographed before a quarry's wall in Kenya (commons.wikimedia.org/wiki/File:Mine_Site_3.jpg),
# the people beside it as the measure: a long low machine in orange-red, hinged in its middle; behind, the engine's
# housing, its underside cut up at the back, with the drum its cable winds on at the side; in the middle a stand for the driver
# under a flat roof on four posts with lamps along its front; and out over the front two booms, each carrying a long
# feed of pale metal with the drill and its rods on it, hoses hanging from them in loops down to the chassis.
#
#   rig        its back end at the origin, its front to +Z; the bits of the two drills end 8.72 m ahead, where the rock is
#   rig.glow   the glass of its lamps
#
# Blender -b --factory-startup -P models/drillrig.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.mines import spun  # noqa: E402
from kit.pit import nut, wheel  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

RED, DEEP, BLACK, RUBBER = '#d2472a', '#a53722', '#25282a', '#2b2c2e'
METAL, PALE, STEEL, HUB = '#a9adac', '#c6c9c5', '#7b8184', '#55707f'
HOSE, YELLOW, GLASS = '#1f2123', '#e0b23c', '#ffffff'
BIT = 8.72

start()
house, glow = House(), House()


def across(house, profile, x0, x1, tone, crease=None, ends=None):
    """A block whose side is drawn as (z, y) and runs from x0 to x1."""
    house.loft([[Vector((x, y, z)) for z, y in profile] for x in (x0, x1)], tone, crease, ends)


# --- Behind: the engine under its housing ----------------------------------------------------------------------------------------------------
across(house, [(0.05, 0.95), (0.05, 1.5), (0.18, 1.66), (2.0, 1.74), (2.2, 1.6), (2.2, 0.55), (0.72, 0.5)], -0.9, 0.9, RED, ends=DEEP)
# Doors along its sides with their handles and louvres, and the rails on its edge.
for side in (-1, 1):
    x = side * 0.9
    for z0, z1 in ((0.95, 1.5), (1.56, 2.1)):
        house.box((min(x, x + side * 0.025), 0.72, z0), (max(x, x + side * 0.025), 1.5, z1), toned(RED, 1.08))
        house.box((min(x, x + side * 0.05), 1.18, z1 - 0.12), (max(x, x + side * 0.05), 1.3, z1 - 0.07), BLACK)
        for k in range(3):
            house.box((min(x, x + side * 0.04), 0.84 + 0.1 * k, z0 + 0.08), (max(x, x + side * 0.04), 0.87 + 0.1 * k, z1 - 0.1), DEEP)
house.box((-0.5, 0.98, 0.0), (0.5, 1.42, 0.08), BLACK)
for k in range(5):
    house.box((-0.48, 1.02 + 0.08 * k, -0.02), (0.48, 1.05 + 0.08 * k, 0.06), STEEL)
# The air cleaner and the exhaust on top.
house.pipe([(-0.35, 1.9, 1.25), (-0.35, 1.9, 1.85)], 0.17, BLACK, 10)
house.pipe([(-0.35, 1.9, 1.9), (-0.35, 1.9, 1.22)][::-1], 0.1, STEEL, 8)
house.pipe([(0.45, 1.68, 1.5), (0.45, 2.02, 1.5), (0.45, 2.12, 1.38)], 0.05, STEEL, 6)
# The drum of cable in its guard at the left side, and the cable off it.
hub = Vector((1.06, 1.14, 0.5))
spun(house, hub, [(0.2, -0.14), (0.62, -0.14), (0.62, -0.1), (0.5, -0.09), (0.5, 0.09), (0.62, 0.1), (0.62, 0.14), (0.2, 0.14)], 16, [RED, DEEP, RED, HOSE, HOSE, HOSE, DEEP, RED][:8])
for k in range(3):
    a = math.pi * k / 3
    house.beam(hub + Vector((0.155, 0.56 * math.cos(a), 0.56 * math.sin(a))), hub - Vector((-0.155, 0.56 * math.cos(a), 0.56 * math.sin(a))), 0.07, 0.03, RED, up=(1, 0, 0), soft=False)
nut(house, hub + Vector((0.16, 0, 0)), (1, 0, 0), 0.07, STEEL)
house.pipe([(1.06, 0.62, 0.42), (1.05, 0.3, 0.1), (1.0, 0.05, -0.25), (0.8, 0.035, -0.6)], 0.035, HOSE, 5)
# --- The hinge and the front half ------------------------------------------------------------------------------------------------------------
house.box((-0.3, 0.62, 2.15), (0.3, 1.0, 2.55), BLACK)
house.pipe([(0, 0.5, 2.36), (0, 1.14, 2.36)], 0.12, STEEL, 8)
across(house, [(2.5, 0.52), (2.5, 1.12), (4.1, 1.12), (4.55, 0.98), (4.62, 0.5), (4.3, 0.42), (2.7, 0.42)], -0.72, 0.72, RED, ends=DEEP)
# The stand: a deck, a seat, the two desks with their levers, and the roof on its posts.
house.box((-0.86, 1.12, 2.3), (0.86, 1.19, 3.72), BLACK, bevel=0.01)
house.box((-0.22, 1.19, 2.46), (0.22, 1.56, 2.8), DEEP, bevel=0.03)
house.box((-0.24, 1.56, 2.45), (0.24, 1.64, 2.84), BLACK, bevel=0.02)
house.loft([[Vector((x, y, z)) for z, y in ((2.46, 1.64), (2.4, 2.1), (2.33, 2.1), (2.36, 1.64))] for x in (-0.22, 0.22)], BLACK)
for side in (-1, 1):
    a, b = sorted((side * 0.34, side * 0.8))
    across(house, [(3.1, 1.19), (3.02, 1.84), (3.3, 1.98), (3.55, 1.9), (3.55, 1.19)], a, b, RED, ends=DEEP)
    for k in range(4):
        x = side * (0.42 + 0.1 * k)
        house.pipe([(x, 1.88, 3.14), (x, 2.05, 3.1)], 0.012, BLACK, 3, 180)
        house.box((x - 0.02, 2.04, 3.08), (x + 0.02, 2.085, 3.12), YELLOW)
    # Its rail at the side, and a step.
    house.pipe([(side * 0.84, 1.19, 2.42), (side * 0.84, 1.95, 2.42), (side * 0.84, 1.95, 3.1)], 0.024, YELLOW, 4)
    house.box((min(side * 0.74, side * 0.96), 0.6, 2.72), (max(side * 0.74, side * 0.96), 0.65, 3.02), BLACK)
    for z in (2.24, 3.66):
        house.box((side * 0.78 - 0.055, 1.14, z - 0.055), (side * 0.78 + 0.055, 2.96, z + 0.055), RED, soft=False)
across(house, [(2.08, 2.95), (2.08, 3.03), (2.2, 3.08), (3.95, 3.02), (4.02, 2.94), (4.0, 2.9)], -0.94, 0.94, RED, ends=DEEP)
for x in (-0.72, -0.44, 0.44, 0.72):
    house.box((x - 0.1, 2.76, 3.86), (x + 0.1, 2.92, 4.0), BLACK)
    glow.box((x - 0.08, 2.775, 3.99), (x + 0.08, 2.9, 4.02), GLASS)
for side in (-1, 1):
    house.box((side * 0.58 - 0.1, 0.86, 4.5), (side * 0.58 + 0.1, 1.06, 4.62), BLACK)
    glow.box((side * 0.58 - 0.08, 0.89, 4.6), (side * 0.58 + 0.08, 1.03, 4.64), GLASS)
# The wheels, mudguards over the front ones, and the jacks that take its weight off them.
for side in (-1, 1):
    for z in (1.18, 3.5):
        wheel(house, (side * 1.0, 0.56, z), 0.56, 0.38, RUBBER, HUB, 16, out=side)
        house.pipe([(side * 0.6, 0.56, z), (side * 0.9, 0.56, z)], 0.14, BLACK, 6)
    guard = [(z, y) for z, y in ((2.86, 0.8), (3.02, 1.08), (3.34, 1.2), (3.66, 1.2), (3.98, 1.08), (4.14, 0.8))]
    inner = [(3.5 + (z - 3.5) * 0.93, y - 0.035) for z, y in reversed(guard)]
    across(house, guard + inner, *sorted((side * 0.7, side * 1.22)), RED)
    for z, reach in ((4.3, 1.02), (0.55, 0.72)):
        house.box((min(side * 0.5, side * (reach + 0.1)), 0.55, z - 0.09), (max(side * 0.5, side * (reach + 0.1)), 0.73, z + 0.09), DEEP)
        house.pipe([(side * reach, 0.9, z), (side * reach, 0.36, z)], 0.085, RED, 8)
        house.pipe([(side * reach, 0.4, z), (side * reach, 0.06, z)], 0.05, PALE, 8)
        house.loft([[Vector((side * reach + r * math.cos(math.pi * (k + 0.5) / 4), y, z + r * math.sin(math.pi * (k + 0.5) / 4))) for k in range(8)] for r, y in ((0.17, 0.0), (0.17, 0.035), (0.07, 0.08))], STEEL)

# --- The booms and their feeds ------------------------------------------------------------------------------------------------------------------
for side, high in ((-1, 1.75), (1, 2.95)):
    x = side * 0.84
    pivot, wrist = Vector((side * 0.42, 1.18, 4.42)), Vector((x - side * 0.1, high - 0.42, 6.5))
    way = (wrist - pivot).normalized()
    # A bracket, the boom in two tubes one in the other, and the ram under it.
    house.box((side * 0.42 - 0.17, 0.95, 4.2), (side * 0.42 + 0.17, 1.4, 4.56), DEEP, bevel=0.04)
    house.beam(pivot, pivot + way * 1.25, 0.26, 0.28, RED, soft=False)
    house.beam(pivot + way * 1.2, wrist, 0.19, 0.2, toned(RED, 1.1), soft=False)
    nut(house, pivot + Vector((side * 0.17, 0.02, 0)), (side, 0, 0), 0.08, STEEL)
    low = Vector((side * 0.42, 0.78, 4.6))
    house.pipe([low, low.lerp(pivot + way * 1.1 - Vector((0, 0.15, 0)), 0.6)], 0.075, DEEP, 7)
    house.pipe([low.lerp(pivot + way * 1.1 - Vector((0, 0.15, 0)), 0.55), pivot + way * 1.1 - Vector((0, 0.15, 0))], 0.04, PALE, 6)
    # The wrist that turns the feed, and the cradle it slides in.
    house.pipe([wrist - way * 0.1, wrist + Vector((0, 0.1, 0.16))], 0.16, DEEP, 9)
    house.box((x - 0.15, high - 0.34, 6.1), (x + 0.15, high - 0.17, 7.2), RED, bevel=0.03)
    # The feed: a channel of pale metal, its flanges at either edge, the drill's sledge on top of it.
    channel = [(-0.14, -0.16), (0.14, -0.16), (0.14, -0.11), (0.07, -0.09), (0.07, 0.0), (0.12, 0.02), (0.12, 0.06), (-0.12, 0.06), (-0.12, 0.02), (-0.07, 0.0), (-0.07, -0.09), (-0.14, -0.11)]
    house.loft([[(x + u, high - 0.16 + v, z) for u, v in channel] for z in (4.35, 8.2)], [METAL, METAL, STEEL, STEEL, METAL, METAL, PALE, METAL, METAL, STEEL, STEEL, METAL])
    house.box((x - 0.13, high - 0.14, 4.24), (x + 0.13, high + 0.02, 4.38), RED)
    house.box((x - 0.15, high - 0.08, 4.72), (x + 0.15, high + 0.1, 5.5), BLACK, bevel=0.04)
    house.box((x - 0.1, high + 0.08, 4.86), (x + 0.1, high + 0.15, 5.3), YELLOW, bevel=0.03)
    # Its rod through the two guides to the rock; the guides are the plates with a hook's shape at the feed's end.
    house.pipe([(x, high, 5.45), (x, high, 8.5)], 0.028, PALE, 6)
    house.pipe([(x, high, 8.48), (x, high, 8.55), (x, high, BIT)], 0.055, STEEL, 7)
    for z in (6.7, 8.12):
        house.loft([[(x + u, high + v, z + dz) for u, v in ((-0.16, -0.12), (0.16, -0.12), (0.17, 0.02), (0.1, 0.13), (-0.1, 0.13), (-0.17, 0.02))] for dz in (-0.04, 0.04)], RED if z > 7 else STEEL)
    # The two spare rods carried beside it.
    for k in (0, 1):
        house.pipe([(x + side * (0.21 + 0.07 * k), high - 0.03 + 0.05 * k, 4.95), (x + side * (0.21 + 0.07 * k), high - 0.03 + 0.05 * k, 7.9)], 0.02, toned(PALE, 0.9), 4)
    for z in (5.3, 7.5):
        house.box((min(x, x + side * 0.32), high - 0.09, z - 0.03), (max(x, x + side * 0.32), high - 0.055, z + 0.03), STEEL)
    # The hoses: three in loops from the drill, hanging under the feed, and back along the boom.
    for k in range(3):
        s = x + side * (0.1 - 0.1 * k)
        sag = high - 0.75 - 0.13 * k
        house.pipe([(s, high + 0.02, 4.85 - 0.04 * k), (s + side * 0.05, high - 0.3, 4.72 - 0.1 * k), (s, sag + 0.08, 4.98), (s - side * 0.08, sag, 5.4 + 0.1 * k), (s - side * 0.1, sag + 0.16, 5.9 + 0.12 * k), (wrist.x + side * 0.1 * (k - 1), wrist.y + 0.12, wrist.z - 0.12)], 0.03, HOSE, 5, 180)
for k in range(4):
    x = -0.24 + 0.16 * k
    house.pipe([(x, 1.0, 3.95), (x * 1.2, 1.32, 4.25), (x * 1.5, 1.3, 4.7), (x * 2.6, 1.42 + (0.25 if x > 0 else 0.0), 5.3)], 0.032, HOSE, 5, 180)

rig = house.node('rig')
lamps = glow.node('rig.glow')
bake_shade([rig], reach=0.6, darkest=0.5)
export('landmark', __file__)
