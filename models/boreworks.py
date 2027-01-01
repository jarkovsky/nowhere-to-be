# What the mine through the mountain's ridge is fitted out with, a kit of pieces that the game sets down by the dozen
# (src/world/landmarks/mtnmine.js) and lights itself: nothing in there is lit by the sun. Each is about its own origin.
#
# The timber set is the one drawn in every mining manual: two squared posts on footboards, a cap with its ends
# notched over them, wedges driven between the two and iron dogs across the joints. The rails are flat-bottomed ones
# spiked to half-round sleepers. The lamps are the cast bulkhead lamp behind a cage, the enamelled pit lamp on a long
# cable and the square floodlight. The plates are those of rock bolts: a square dished plate, its nut and the bolt's end.
#
#   set       a timber set, its posts either side of the way; the way runs along Z
#   mouth     the frame round a gallery's mouth, its floor at the origin
#   rail      0.8 m of the track from the origin to +Z, to be stretched along the line; far.rail, for those in the yard
#   pipe      1 m of the air pipe from the origin to +Z, cable, wire and rope the same: to be stretched
#   collar    what holds two lengths of the pipe together, the pipe along Z
#   arm       1 m of a steel bracket from the origin to +Z, where the rock is: the same
#   lamp      a caged lamp hanging from its bracket, its glass about the origin; its light is lamp.glow
#   pendant   the lamp on a cable, its rim at the origin, and pendant.glow
#   flood     a floodlight shining to +Z, and flood.glow
#   plate     a rock bolt's plate, looking to +Z
#   hole      a hole drilled in the rock, looking to +Z
#   lump      a lump of ore
#   ice.a b, amber.a b    crystals, 1 m long, growing up from the origin
#
# Blender -b --factory-startup -P models/boreworks.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.pit import nut, staple, timber  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

OAK, PINE, WEDGE, SAWN = '#6f543b', '#7a5c40', '#9a7a55', '#a98a62'
IRON, STEEL, RAIL, SLEEPER = '#4a4441', '#666d70', '#8d8a86', '#5c4736'
PIPE, FLANGE, CABLE, ENAMEL, WHITE = '#6f7b6f', '#566057', '#2f2f2f', '#39534a', '#e9e6da'
GLASS = '#ffffff'
# The bore (BORE in src/world/mineplan.js): half its width, the underside of a set's cap, and how far out its posts are.
HALF, CAP = 4.0, 4.75
POST = HALF - 0.17

start()
nodes = []


def done(house, name, reach=0.5, darkest=0.55, at=(0, 0, 0)):
    node = house.node(name, at)
    if reach:
        bake_shade([node], reach=reach, darkest=darkest)
    nodes.append(node)
    return node


# --- The timber set -----------------------------------------------------------------------------------------------------------------------
house = House()
for side in (-1, 1):
    x = side * POST
    house.box((x - 0.22, -0.1, -0.24), (x + 0.16 if side > 0 else x + 0.22, 0.1, 0.24), SLEEPER)
    timber(house, (x, 0.05, 0), (x, CAP - 0.03, 0), 0.32, 0.32, OAK, up=(0, 0, 1), salt=2 + side, steps=3)
    # The wedges between the post's head and the cap, driven from either side.
    for z, drive in ((-0.09, 1), (0.09, -1)):
        house.loft([[Vector((x - 0.25 * drive * s, CAP - 0.05, z + dz)) for dz in (-0.075, 0.075)] + [Vector((x - 0.25 * drive * s, CAP + h, z + dz)) for dz in (0.075, -0.075)] for s, h in ((1, 0.09), (-1, 0.02))], WEDGE)
    # The iron dogs, one on each face.
    for z in (-0.17, 0.17):
        staple(house, (x - side * 0.02, CAP - 0.34, z), (x - side * 0.3, CAP + 0.3, z), (0, 0, z), IRON)
timber(house, (-HALF, CAP + 0.27, 0), (HALF, CAP + 0.27, 0), 0.32, 0.34, OAK, salt=5, steps=4, end=SAWN)
# What holds the roof off the cap in its middle: two blocks and a plank.
for x in (-1.1, 0.0, 1.1):
    house.box((x - 0.14, CAP + 0.43, -0.13), (x + 0.14, CAP + 0.6, 0.13), toned(PINE, 0.95 + 0.1 * chance(x)))
house.beam((-1.5, CAP + 0.635, 0), (1.5, CAP + 0.635, 0), 0.26, 0.07, PINE, soft=False)
done(house, 'set', 0.7)

# --- The frame round a gallery's mouth ---------------------------------------------------------------------------------------------------
house = House()
for side in (-1, 1):
    timber(house, (side * 1.35, -0.02, 0), (side * 1.28, 2.24, 0), 0.26, 0.26, OAK, up=(0, 0, 1), salt=7 + side, steps=2)
    staple(house, (side * 1.28, 2.0, 0.135), (side * 1.02, 2.4, 0.155), (0, 0, 1), IRON)
timber(house, (-1.62, 2.38, 0), (1.62, 2.38, 0), 0.32, 0.3, OAK, salt=11, steps=2, end=SAWN)
done(house, 'mouth')

# --- The track ---------------------------------------------------------------------------------------------------------------------------
house = House()
for side in (-1, 1):
    ring = [(0.05, 0.0), (0.05, 0.012), (0.014, 0.022), (0.03, 0.044), (0.03, 0.062), (-0.03, 0.062), (-0.03, 0.044), (-0.014, 0.022), (-0.05, 0.012), (-0.05, 0.0)]
    top = toned(RAIL, 1.25)
    house.loft([[(side * 0.3 + x, y, z) for x, y in ring] for z in (0, 0.8)], [IRON, IRON, RAIL, RAIL, top, RAIL, RAIL, IRON, IRON, IRON])
    for x in (-0.075, 0.075):
        house.box((side * 0.3 + x - 0.018, 0.0, 0.0), (side * 0.3 + x + 0.018, 0.028, 0.036), IRON)
house.loft([[Vector((x, y, z)) for z, y in ((-0.1, -0.03), (-0.085, 0.006), (-0.04, 0.016), (0.06, 0.014), (0.1, 0.004), (0.11, -0.03))] for x in (-0.53, 0.0, 0.51)], [SLEEPER, toned(SLEEPER, 1.1), toned(SLEEPER, 1.2), SLEEPER, SLEEPER, SLEEPER], ends=SAWN)
done(house, 'rail', 0)

# --- The pipe and the cable --------------------------------------------------------------------------------------------------------------
house = House()
house.pipe([(0, 0, 0), (0, 0, 1)], 0.11, PIPE, 8)
done(house, 'pipe', 0)
house = House()
ring = lambda r, z, n=8: [Vector((r * math.cos(2 * math.pi * (k + 0.5) / n), r * math.sin(2 * math.pi * (k + 0.5) / n), z)) for k in range(n)]
for z0, z1 in ((-0.05, -0.008), (0.008, 0.05)):
    house.loft([ring(0.17, z0), ring(0.17, z1)], FLANGE)
for k in range(4):
    a = math.pi * (k + 0.5) / 2
    nut(house, (0.143 * math.cos(a), 0.143 * math.sin(a), 0.05), (0, 0, 1), 0.02, STEEL)
done(house, 'collar', 0)
house = House()
# It hangs 0.12 m in the middle.
house.pipe([(0, -0.48 * t * (1 - t), t) for t in (0, 0.2, 0.5, 0.8, 1)], 0.03, CABLE, 4, 180)
done(house, 'cable', 0)
house = House()
house.pipe([(0, 0, 0), (0, 0, 1)], 0.017, '#5b6063', 3, 180)
done(house, 'wire', 0)
house = House()
house.pipe([(0, 0, 0), (0, 0, 1)], 0.027, '#2c2f30', 5, 180)
done(house, 'rope', 0)
house = House()
house.loft([[Vector((x, y, z)) for x, y in ((-0.035, 0.035), (0.035, 0.035), (0.035, 0.02), (0.008, 0.02), (0.008, -0.035), (-0.008, -0.035), (-0.008, 0.02), (-0.035, 0.02))] for z in (0, 1)], STEEL)
done(house, 'arm', 0)

# --- The lamps ---------------------------------------------------------------------------------------------------------------------------
house, glow = House(), House()
house.lathe((0, 0.11, 0), [(0.15, 0.0), (0.165, 0.05), (0.13, 0.1), (0.05, 0.13), (0.05, 0.2)], ENAMEL, 10)
for k in range(4):
    a = math.pi * (k + 0.5) / 2
    c, s = math.cos(a), math.sin(a)
    house.pipe([(0.14 * c, 0.12, 0.14 * s), (0.14 * c, -0.1, 0.14 * s), (0.05 * c, -0.19, 0.05 * s)], 0.011, STEEL, 3, 180)
house.lathe((0, -0.05, 0), [(0.13, 0.0), (0.152, 0.0), (0.152, 0.022), (0.13, 0.022), (0.13, 0.0)][:4], STEEL, 10)
house.lathe((0, -0.2, 0), [(0.0, 0.0), (0.06, 0.0), (0.06, 0.018), (0.0, 0.018)], STEEL, 8)
done(house, 'lamp', 0)
glow.lathe((0, 0, 0), [(0.0, -0.17), (0.07, -0.15), (0.112, -0.06), (0.118, 0.115), (0.0, 0.12)], GLASS, 10)
done(glow, 'lamp.glow', 0)

house, glow = House(), House()
# An enamelled shade, white inside; under it the bulb.
house.lathe((0, 0, 0), [(0.47, 0.0, WHITE), (0.5, 0.0, ENAMEL), (0.5, 0.03), (0.36, 0.16), (0.17, 0.27), (0.1, 0.36), (0.1, 0.46), (0.04, 0.5), (0.0, 0.5)], ENAMEL, 14)
house.pipe([(0, 0.49, 0), (0, 0.56, 0.03), (0, 0.6, 0), (0, 0.56, -0.03), (0, 0.49, 0)][:3], 0.016, STEEL, 4)
done(house, 'pendant', 0)
glow.lathe((0, 0, 0), [(0.0, -0.09), (0.09, -0.075), (0.16, -0.01), (0.44, 0.004), (0.44, 0.012), (0.0, 0.012)], GLASS, 14)
done(glow, 'pendant.glow', 0)

house, glow = House(), House()
tip = lambda p: Vector((p[0], p[1] * math.cos(0.35) - p[2] * math.sin(0.35), p[1] * math.sin(0.35) + p[2] * math.cos(0.35)))
# Its housing leans forward; fins on its back; it hangs in a fork.
case = [[(-0.35, -0.25, 0.16), (0.35, -0.25, 0.16), (0.35, 0.25, 0.16), (-0.35, 0.25, 0.16)], [(-0.33, -0.23, -0.02), (0.33, -0.23, -0.02), (0.33, 0.23, -0.02), (-0.33, 0.23, -0.02)],
        [(-0.22, -0.15, -0.15), (0.22, -0.15, -0.15), (0.22, 0.15, -0.15), (-0.22, 0.15, -0.15)]]
house.loft([[tip(p) for p in ring_] for ring_ in case], '#4a5154')
for x in (-0.14, -0.05, 0.05, 0.14):
    house.loft([[tip((x + dx, y, z)) for y, z in ((-0.13, -0.14), (0.13, -0.14), (0.1, -0.2), (-0.1, -0.2))] for dx in (-0.012, 0.012)], '#3e4446')
house.loft([[tip(p) for p in r] for r in ([(-0.38, 0.24, 0.1), (0.38, 0.24, 0.1), (0.38, 0.27, 0.1), (-0.38, 0.27, 0.1)], [(-0.38, 0.27, 0.34), (0.38, 0.27, 0.34), (0.38, 0.3, 0.34), (-0.38, 0.3, 0.34)])], '#3e4446')
for side in (-1, 1):
    house.pipe([(side * 0.34, 0.0, 0.0), (side * 0.42, 0.0, 0.0), (side * 0.42, 0.3, 0.0), (0, 0.34, 0.0)], 0.022, STEEL, 4)
done(house, 'flood', 0)
glow.loft([[tip((x, y, z)) for x, y in ((-0.3, -0.2), (0.3, -0.2), (0.3, 0.2), (-0.3, 0.2))] for z in (0.14, 0.172)], GLASS)
done(glow, 'flood.glow', 0)

# --- What is in the rock ----------------------------------------------------------------------------------------------------------------
house = House()
house.loft([[(-0.1, -0.1, -0.02), (0.1, -0.1, -0.02), (0.1, 0.1, -0.02), (-0.1, 0.1, -0.02)], [(-0.1, -0.1, 0.012), (0.1, -0.1, 0.012), (0.1, 0.1, 0.012), (-0.1, 0.1, 0.012)], [(-0.04, -0.04, 0.035), (0.04, -0.04, 0.035), (0.04, 0.04, 0.035), (-0.04, 0.04, 0.035)]], '#a19e96')
house.pipe([(0, 0, 0.02), (0, 0, 0.13)], 0.022, '#7b7772', 5)
nut(house, (0, 0, 0.034), (0, 0, 1), 0.036, '#8a8680')
done(house, 'plate', 0)

house = House()
house.loft([ring(0.095, -0.1, 7), ring(0.085, 0.05, 7), ring(0.06, 0.06, 7)], '#37332f', ends='#121110')
done(house, 'hole', 0)

house = House()
lump = [(0.1, -0.06), (0.13, 0.01), (0.08, 0.08)]
house.loft([[Vector((r * (0.75 + 0.5 * chance(k, r)) * math.cos(2 * math.pi * k / 5 + y * 3), y * (0.8 + 0.5 * chance(k, y)), r * (0.75 + 0.5 * chance(k, r, 3)) * math.sin(2 * math.pi * k / 5 + y * 3))) for k in range(5)] for r, y in lump], ['#6c6a66', '#7a756d', '#5f5c58', '#8a7f6c', '#6c6a66'])
done(house, 'lump', 0)

# --- The crystals ----------------------------------------------------------------------------------------------------------------------------
# The two colours stand a metre apart, each about its own foot.
for name, aside, root, body, point in (('ice', 0.0, '#4f9cc4', '#9fdcff', '#e6f8ff'), ('amber', 1.0, '#b06c1c', '#ffb44d', '#ffe3ac')):
    for which, (fat, flat, tall) in (('a', (0.15, 0.82, 0.74)), ('b', (0.11, 0.7, 0.86))):
        house = House()
        salt = 3 if which == 'a' else 8
        six = lambda r, y: [Vector((aside + r * (0.86 + 0.28 * chance(k, salt)) * math.cos(math.pi * k / 3), y, r * flat * (0.86 + 0.28 * chance(k, salt)) * math.sin(math.pi * k / 3))) for k in range(6)]
        rings = [six(fat * 0.86, 0), six(fat, 0.3), six(fat * 0.9, tall)]
        faces = [(rings[0], root)]
        for n, (one, two) in enumerate(zip(rings, rings[1:])):
            for k in range(6):
                j = (k + 1) % 6
                faces.append(([one[k], one[j], two[j], two[k]], toned(body if n else root, 1 - 0.14 * (k % 3) + 0.1 * n)))
        # Its point is off to one side, as its faces have not grown alike.
        apex = Vector((aside + fat * 0.3, 1.0, -fat * 0.15))
        for k in range(6):
            faces.append(([rings[2][k], rings[2][(k + 1) % 6], apex], toned(point, 1 - 0.1 * (k % 3))))
        house.solid(faces)
        done(house, f'{name}.{which}', 0, at=(aside, 0, 0))

plain = House()
for side in (-1, 1):
    plain.box((side * 0.3 - 0.035, 0.0, 0.0), (side * 0.3 + 0.035, 0.062, 0.8), RAIL)
plain.box((-0.52, -0.03, -0.1), (0.52, 0.012, 0.1), SLEEPER)
far_rail = far_node(plain, 'far.rail')
seen_as([far_rail], [nodes[2]])
export('landmark', __file__)
