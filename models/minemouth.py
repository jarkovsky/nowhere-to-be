# The two mouths of the mine through the mountain's ridge, a kit of two pieces that stand against the rock.
#
# The south one is the old one, of heavy timber: two great squared posts on stones, a cap as thick as a man is
# broad with a knee under either end of it, and boards from the cap up into the curve of the rock. Snow lies on the
# cap. The north one is new: a collar of concrete cast against the rock, the lines of its shuttering across it, a
# gutter's pipe down one side and a lamp over its crown.
#
#   timber     its front to +Z, its feet on the way's floor, the rock's face 0.3 m behind the origin; far.timber
#   concrete   the same, the rock's face 0.25 m behind; far.concrete
#
# The bore behind is BORE in src/world/mineplan.js: nothing here stands within its width or under its caps but the knees.
#
# Blender -b --factory-startup -P models/minemouth.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import LAMP, House, chance, toned  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.pit import nut, staple, timber  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

OAK, BOARD, SAWN, SNOW = '#6b5038', '#7d6146', '#a98a62', '#eef3f8'
STONE, IRON, STEEL = '#8b857b', '#46413e', '#5f6669'
CONCRETE, WET = '#b4b0a5', '#98948a'
HALF, WALL, CROWN, CAP = 4.0, 4.0, 6.4, 4.75


def arch(h):
    """Half the width of the bore at a height over its walls."""
    return HALF * math.sqrt(max(0.0, 1 - ((h - WALL) / (CROWN - WALL)) ** 2))


def shade(house, glass, at, out):
    """A lamp under an enamelled shade at the end of a bent pipe, hung out from the wall."""
    x, y, z = at
    house.pipe([(x, y + 0.34, z - out), (x, y + 0.5, z - out * 0.6), (x, y + 0.5, z - 0.12), (x, y + 0.42, z), (x, y + 0.2, z)], 0.032, STEEL, 6)
    house.box((x - 0.1, y + 0.2, z - out - 0.03), (x + 0.1, y + 0.48, z - out + 0.02), STEEL)
    house.lathe((x, y, z), [(0.25, -0.02), (0.28, -0.02), (0.27, 0.05), (0.12, 0.17), (0.07, 0.24), (0.0, 0.24)], '#37493f', 12)
    glass.lathe((x, y, z), [(0.0, -0.14), (0.09, -0.11), (0.12, -0.02), (0.12, 0.02), (0.0, 0.02)], LAMP, 8)


start()
# --- The timber one -----------------------------------------------------------------------------------------------------------------------
house = House()
for side in (-1, 1):
    x = side * (HALF + 0.27)
    house.loft([[Vector((x + sx * (0.48 - by), y, sz * (0.44 - by))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, by in ((-0.3, 0.0), (0.1, 0.0), (0.16, 0.06))], STONE)
    timber(house, (x, 0.14, 0), (x, CAP + 0.02, 0), 0.54, 0.58, OAK, up=(0, 0, 1), salt=side + 3, steps=4, cut=0.1)
    # The knee, let into the post and the cap.
    timber(house, (side * (HALF + 0.04), CAP - 0.94, 0), (side * (HALF - 0.95), CAP + 0.06, 0), 0.26, 0.24, toned(OAK, 1.1), up=(0, 0, 1), salt=side + 8)
    for y in (CAP - 0.42, CAP - 0.72):
        nut(house, (x, y, 0.29), (0, 0, 1), 0.05, IRON)
    staple(house, (x - side * 0.08, CAP - 0.3, 0.29), (x - side * 0.3, CAP + 0.26, 0.33), (0, 0, 1), IRON, 0.045)
timber(house, (-HALF - 0.72, CAP + 0.31, 0), (HALF + 0.72, CAP + 0.31, 0), 0.66, 0.6, OAK, salt=6, steps=6, cut=0.1, end=SAWN)
# The boards over it, sawn to the curve of the rock, and two battens behind which they are nailed.
y, k = CAP + 0.6, 0
while y < CROWN - 0.12:
    high = min(0.3, CROWN - 0.03 - y)
    low, top = arch(y + 0.01) + 0.05, arch(min(CROWN - 0.01, y + high)) + 0.05
    proud = 0.05 + 0.03 * (k % 2)
    a, b = y + 0.012, y + high - 0.012
    house.loft([[Vector((-low, a, z)), Vector((low, a, z)), Vector((max(top, 0.25), b, z)), Vector((-max(top, 0.25), b, z))] for z in (-0.12, proud)], toned(BOARD, 0.9 + 0.2 * chance(k, 4)))
    y, k = y + 0.3, k + 1
for x in (-2.2, 0.0, 2.2):
    top = CROWN - 0.16 if x == 0 else CAP + 1.28
    house.box((x - 0.09, CAP + 0.6, 0.0), (x + 0.09, top, 0.13), toned(BOARD, 0.8))
    for h in (0.76, 1.06):
        nut(house, (x, CAP + h, 0.13), (0, 0, 1), 0.03, IRON)
# The snow on the cap, thicker in the middle.
rings = []
for i in range(9):
    x = -HALF - 0.66 + (2 * HALF + 1.32) * i / 8
    high = 0.08 + 0.09 * math.sin(math.pi * i / 8) + 0.04 * chance(i, 9)
    y0 = CAP + 0.59
    rings.append([Vector((x, y0, 0.08)), Vector((x, y0, 0.31)), Vector((x, y0 + high * 0.55, 0.35)), Vector((x, y0 + high, 0.24)), Vector((x, y0 + high + 0.03, 0.08))])
house.loft(rings, SNOW, 60)
shade(house, house, (0.0, CAP + 1.0, 0.62), 0.5)
timber_node = house.node('timber')

# --- The concrete one --------------------------------------------------------------------------------------------------------------------------
house = House()
BACK, FRONT, THICK = -0.15, 0.65, 0.9


def line(by, steps=12):
    """The collar's edge `by` out from the bore's, from its foot on the right over the crown to the left."""
    points = [(HALF + by, -0.9), (HALF + by, 0.12), (HALF + by, WALL * 0.5), (HALF + by, WALL)]
    points += [((HALF + by) * math.cos(math.pi * k / steps), WALL + (CROWN - WALL + by) * math.sin(math.pi * k / steps)) for k in range(1, steps)]
    return points + [(-x, y) for x, y in points[:4][::-1]]


inner, outer, lip = line(0.02), line(THICK), line(0.1)
back = [(Vector((*a, BACK)), Vector((*b, BACK))) for a, b in zip(inner, outer)]
faces = []
for i in range(len(inner) - 1):
    # A shuttering's width of it after another, cast in paler and darker batches; the edge of the mouth is cut off at a slant.
    tone = toned(CONCRETE, 0.95 + 0.09 * chance(i, 2)) if 0 < i < len(inner) - 2 else WET
    j = i + 1
    at = lambda p, z: Vector((p[0], p[1], z))
    faces += [([at(inner[i], FRONT - 0.09), at(inner[j], FRONT - 0.09), at(lip[j], FRONT), at(lip[i], FRONT)], toned(tone, 1.06)), ([at(lip[i], FRONT), at(lip[j], FRONT), at(outer[j], FRONT), at(outer[i], FRONT)], tone),
              ([at(outer[i], FRONT), at(outer[j], FRONT), at(outer[j], BACK), at(outer[i], BACK)], toned(tone, 1.04)), ([at(inner[i], FRONT - 0.09), at(inner[j], FRONT - 0.09), at(inner[j], BACK), at(inner[i], BACK)], toned(tone, 0.9)),
              ([at(inner[i], BACK), at(inner[j], BACK), at(outer[j], BACK), at(outer[i], BACK)], tone)]
for i in (0, -1):
    faces.append(([Vector((*inner[i], BACK)), Vector((*inner[i], FRONT - 0.09)), Vector((*lip[i], FRONT)), Vector((*outer[i], FRONT)), Vector((*outer[i], BACK))], WET))
house.solid(faces)
# The ribs where one length of the shuttering met the next, and the holes of its ties.
for i in range(3, len(inner) - 3):
    a, b = Vector((*lip[i], FRONT - 0.006)), Vector((*outer[i], FRONT - 0.006))
    house.bar(a, b, (0, 0, 1), 0.05, 0.022, toned(CONCRETE, 0.84))
    if i < len(inner) - 4:
        for t in (0.3, 0.72):
            c = (Vector((*lip[i], 0)) + Vector((*lip[i + 1], 0))).lerp(Vector((*outer[i], 0)) + Vector((*outer[i + 1], 0)), t) / 2
            c.z = FRONT + 0.002
            house.loft([[c + Vector((r * math.cos(math.pi * k / 3), r * math.sin(math.pi * k / 3), d)) for k in range(6)] for r, d in ((0.05, -0.01), (0.04, 0.006))], '#6f6c64')
# The rain's pipe down one side and the cable up the other.
house.pipe([(HALF + 0.72, 4.6, FRONT + 0.07), (HALF + 0.72, 0.5, FRONT + 0.07), (HALF + 0.72, 0.2, FRONT + 0.2)], 0.06, STEEL, 8)
for y in (0.9, 2.6, 4.3):
    house.box((HALF + 0.63, y, FRONT - 0.01), (HALF + 0.81, y + 0.05, FRONT + 0.15), STEEL)
house.box((-HALF - 0.62, 1.3, FRONT - 0.01), (-HALF - 0.28, 1.86, FRONT + 0.13), '#7f8a7e', bevel=0.02)
house.pipe([(-HALF - 0.45, 1.84, FRONT + 0.03), (-HALF - 0.45, WALL - 0.1, FRONT + 0.03)] + [((HALF + 0.45) * math.cos(a), WALL + (CROWN - WALL + 0.45) * math.sin(a), FRONT + 0.03) for a in (math.pi * k / 12 for k in range(11, 6, -1))] + [(-0.1, CROWN + 0.5, FRONT + 0.03)], 0.022, IRON, 4, 180)
# The snow on its crown.
rings = []
for i in range(7):
    a = math.pi * (0.5 + 0.27 * (i - 3) / 3)
    x, y = (HALF + THICK) * math.cos(a), WALL + (CROWN - WALL + THICK) * math.sin(a) - 0.03
    high = 0.04 + 0.15 * math.sin(math.pi * i / 6) + 0.03 * chance(i, 5)
    rings.append([Vector((x, y, BACK + 0.1)), Vector((x, y, FRONT - 0.03)), Vector((x, y + high * 0.6, FRONT + 0.01)), Vector((x, y + high, FRONT - 0.18)), Vector((x, y + high, BACK + 0.1))])
house.loft(rings, SNOW, 60)
shade(house, house, (0.0, CROWN + 0.14, FRONT + 0.42), 0.42)
concrete_node = house.node('concrete')
bake_shade([timber_node], reach=0.8, darkest=0.5)
bake_shade([concrete_node], reach=0.8, darkest=0.6)

# --- From far off ----------------------------------------------------------------------------------------------------------------------------------
plain = House()
for side in (-1, 1):
    x = side * (HALF + 0.27)
    plain.box((x - 0.3, 0.1, -0.3), (x + 0.3, CAP + 0.02, 0.3), OAK)
    plain.box((x - 0.47, -0.3, -0.43), (x + 0.47, 0.15, 0.43), STONE)
    plain.beam((side * (HALF + 0.04), CAP - 0.94, 0), (side * (HALF - 0.95), CAP + 0.06, 0), 0.24, 0.22, OAK, soft=False)
plain.box((-HALF - 0.72, CAP + 0.01, -0.32), (HALF + 0.72, CAP + 0.64, 0.33), OAK, top=SNOW)
steps = [(arch(CAP + 0.6) + 0.05, CAP + 0.6), (arch(5.9), 5.9), (1.0, CROWN - 0.05)]
plain.loft([[Vector((x, y, z)) for x, y in steps + [(-x, y) for x, y in steps[::-1]]] for z in (-0.12, 0.07)], BOARD)
plain.box((-0.05, CAP + 1.18, 0.0), (0.05, CAP + 1.32, 0.66), STEEL)
plain.lathe((0, CAP + 1.0, 0.62), [(0.27, 0.0), (0.1, 0.18), (0.0, 0.3)], '#37493f', 6)
far_timber = plain.node('far.timber')
plain = House()
a, b = line(0.02, 6), line(THICK, 6)
pick = [0, 3, 4, 5, 6, 7, 8, 9, 12]
faces = []
for i, j in zip(pick, pick[1:]):
    for p, q, z0, z1 in ((a, b, FRONT, FRONT), (b, b, FRONT, BACK), (a, a, FRONT, BACK), (a, b, BACK, BACK)):
        faces.append(([Vector((*p[i], z0)), Vector((*p[j], z0)), Vector((*q[j], z1)), Vector((*q[i], z1))], CONCRETE))
for i in (pick[0], pick[-1]):
    faces.append(([Vector((*a[i], BACK)), Vector((*a[i], FRONT)), Vector((*b[i], FRONT)), Vector((*b[i], BACK))], WET))
plain.solid(faces)
plain.box((-0.05, CROWN + 0.32, FRONT - 0.1), (0.05, CROWN + 0.46, FRONT + 0.46), STEEL)
plain.lathe((0, CROWN + 0.14, FRONT + 0.42), [(0.27, 0.0), (0.1, 0.18), (0.0, 0.3)], '#37493f', 6)
far_concrete = plain.node('far.concrete')
bake_shade([far_timber, far_concrete], reach=0.8, darkest=0.6)
take_after(far_timber, [timber_node], within=8)
take_after(far_concrete, [concrete_node], within=8)
export('landmark', __file__)
