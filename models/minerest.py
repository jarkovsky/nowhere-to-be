# The miners' corner in the mountain's mine: where they eat and hang their things, in the one dry place against the
# rock. A wall of planks on two posts, a bench before it with their jackets and helmets on the hooks over it, a table
# with a spirit stove, the kettle and two mugs on it, a chest of tools, and a shovel and a pick leaning at the end.
# Traced from what stands in the mines that are shown to visitors: the kettle is an enamelled one, the helmets are hard
# hats with a brim and a lamp on a clip.
#
#   corner        its back to the rock at Z 0, its front to +Z; the bench from X -1.6 to 0.6, the table right of it
#   corner.glow   the glass of the lamp over the bench
#
# Blender -b --factory-startup -P models/minerest.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.pit import prop, timber  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PLANKS, POST, TABLE = ['#8a6a48', '#80613f', '#917351'], '#5c442f', '#9a7850'
STEEL, IRON, BLACK, RED, CREAM = '#6d7376', '#45423f', '#26282a', '#c9473a', '#ece6d8'
ORANGE, BLUE, GREEN = '#d8702c', '#43607e', '#56694a'

start()
house, glow = House(), House()
# --- The planks on their posts -------------------------------------------------------------------------------------------------------------
for k in range(9):
    x = -1.7 + 0.378 * k
    house.box((x + 0.008, 0.03 + 0.03 * chance(k, 1), 0.02), (x + 0.37, 2.52 + 0.1 * chance(k, 2), 0.06 + 0.012 * (k % 2)), PLANKS[int(chance(k, 3) * 3)])
for x in (-1.62, 1.62):
    timber(house, (x, 0, 0.14), (x, 2.72, 0.14), 0.13, 0.13, POST, up=(0, 0, 1), salt=x)
for y in (0.34, 2.38):
    house.box((-1.72, y, 0.06), (1.74, y + 0.11, 0.1), POST)
timber(house, (-1.78, 2.76, 0.14), (1.78, 2.76, 0.14), 0.15, 0.1, POST, salt=4)

# --- The bench ------------------------------------------------------------------------------------------------------------------------------
for z in (0.3, 0.53):
    house.box((-1.6, 0.42, z - 0.105), (0.6, 0.47, z + 0.105), toned(TABLE, 1 + (z - 0.4) * 0.5), bevel=0.01)
for x in (-1.4, 0.4):
    house.loft([[Vector((x + dx, y, z)) for z, y in ((0.2, 0.42), (0.63, 0.42), (0.6, 0.0), (0.5, 0.0), (0.46, 0.16), (0.36, 0.16), (0.32, 0.0), (0.22, 0.0))] for dx in (-0.03, 0.03)], POST)
house.box((-1.38, 0.17, 0.39), (0.38, 0.24, 0.43), POST)

# --- The hooks, the jackets and the helmets ----------------------------------------------------------------------------------------------------
house.box((-1.5, 1.86, 0.1), (0.56, 1.98, 0.13), toned(POST, 1.2))


def jacket(x, tone, trim, salt):
    """A work jacket hanging from a hook by its collar, its sleeves down at its sides, two bands across it."""
    y = 1.86
    line = [(0.0, 0.06, 0.05), (0.05, 0.16, 0.07), (0.16, 0.235, 0.085), (0.46, 0.25, 0.1), (0.53, 0.25, 0.1), (0.72, 0.265, 0.09), (0.76, 0.24, 0.06)]
    rings, tones = [], []
    for drop, half, deep in line:
        sway = 0.02 * (chance(drop, salt) - 0.5)
        rings.append([Vector((x + sway + half * a, y - drop, 0.13 + deep * b)) for a, b in ((-1, 0.1), (-0.5, 0.95), (-0.08, 1.15), (0.08, 0.9), (0.55, 1.0), (1, 0.1), (0.5, 0.0), (-0.5, 0.0))])
    faces = [(rings[0], tone), (rings[-1], tone)]
    for n, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(8):
            j = (k + 1) % 8
            faces.append(([one[k], one[j], two[j], two[k]], trim if n == 3 else toned(tone, 0.92) if k == 2 else tone))
    house.solid(faces, 65)
    for side in (-1, 1):
        house.pipe([(x + side * 0.19, y - 0.13, 0.19), (x + side * 0.26, y - 0.36, 0.2), (x + side * 0.27, y - 0.66, 0.2)], 0.058, toned(tone, 0.94), 6, 180)
        house.pipe([(x + side * 0.27, y - 0.56, 0.2), (x + side * 0.27, y - 0.61, 0.2)], 0.064, trim, 6, 180)


def helmet(x, y, z, tone, turn=0.0):
    """A hard hat on a hook: a dome with a ridge along it, a brim all round, longer before, and a lamp on a clip."""
    c, s = math.cos(turn), math.sin(turn)
    at = lambda u, v, w: Vector((x + u * c + w * s, y + v, z - u * s + w * c))
    rings = []
    for r, v in ((1.22, -0.012), (1.24, 0.008), (1.0, 0.016), (0.97, 0.07), (0.78, 0.13), (0.36, 0.165)):
        rings.append([at(0.135 * r * math.cos(2 * math.pi * k / 12), v, 0.16 * (r + (0.16 if r > 1.1 and k in (2, 3, 4) else 0)) * math.sin(2 * math.pi * k / 12)) for k in range(12)])
    house.loft(rings, tone, 50)
    house.loft([[at(u, v, w) for v, w in ((0.02, 0.155), (0.085, 0.145), (0.158, 0.07), (0.178, 0.0), (0.158, -0.07), (0.085, -0.145), (0.02, -0.155))] for u in (-0.016, 0.016)], toned(tone, 1.06))
    house.loft([[at(0.035 * math.cos(math.pi * k / 3), 0.06 + 0.035 * math.sin(math.pi * k / 3), w) for k in range(6)] for w in (0.15, 0.2)], BLACK, ends=CREAM)


for x in (-1.34, -0.72, -0.1, 0.42):
    house.pipe([(x, 1.93, 0.12), (x, 1.9, 0.24), (x, 1.95, 0.27)], 0.012, IRON, 4)
jacket(-1.34, ORANGE, CREAM, 2)
jacket(-0.1, BLUE, '#d9cf8a', 5)
helmet(-0.72, 1.86, 0.27, '#e8b630')
helmet(0.42, 1.86, 0.27, '#f0ede4', 0.2)
# The third one lies on the bench, with its belt of batteries beside it.
helmet(-1.1, 0.482, 0.42, '#e07a2f', 0.7)
house.box((-0.72, 0.47, 0.34), (-0.54, 0.6, 0.46), BLACK, bevel=0.015)
house.pipe([(-0.63, 0.59, 0.4), (-0.72, 0.62, 0.42), (-0.84, 0.5, 0.46), (-0.95, 0.53, 0.5)], 0.01, BLACK, 4, 180)

# --- The table ---------------------------------------------------------------------------------------------------------------------------------
for k in range(3):
    house.box((0.76, 0.73, 0.2 + 0.2 * k), (1.66, 0.77, 0.394 + 0.2 * k), [TABLE, toned(TABLE, 0.94), toned(TABLE, 1.05)][k])
for x in (0.84, 1.58):
    for z in (0.26, 0.73):
        house.box((x - 0.03, 0.0, z - 0.03), (x + 0.03, 0.73, z + 0.03), POST)
    house.box((x - 0.02, 0.62, 0.26), (x + 0.02, 0.73, 0.73), POST)
house.box((0.84, 0.64, 0.68), (1.58, 0.73, 0.71), POST)
# The stove: a brass tank on three legs with a ring over its flame; the kettle; the mugs, a lunch tin and a bottle.
SX, SZ = 1.02, 0.46
house.lathe((SX, 0.77, SZ), [(0.05, 0.0), (0.1, 0.015), (0.1, 0.055), (0.04, 0.075), (0.025, 0.11), (0.04, 0.125), (0.0, 0.125)], '#c79a3f', 10)
for k in range(3):
    a = 2 * math.pi * k / 3 + 0.3
    house.pipe([(SX + 0.13 * math.cos(a), 0.77, SZ + 0.13 * math.sin(a)), (SX + 0.1 * math.cos(a), 0.925, SZ + 0.1 * math.sin(a))], 0.009, IRON, 4)
house.lathe((SX, 0.915, SZ), [(0.07, 0.0), (0.12, 0.0), (0.12, 0.014), (0.07, 0.014)], IRON, 10)
K = 0.93
house.lathe((SX, K, SZ), [(0.11, 0.0), (0.125, 0.02), (0.118, 0.1), (0.07, 0.155), (0.066, 0.165, toned(RED, 0.85)), (0.03, 0.185), (0.014, 0.195, BLACK), (0.018, 0.22), (0.0, 0.228)], RED, 12)
house.loft([[Vector((SX + a * r, K + y + b * r, SZ + z)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, z, r in ((0.05, 0.1, 0.026), (0.1, 0.17, 0.018), (0.16, 0.205, 0.013))], RED, 180)
house.pipe([(SX, K + 0.13, SZ - 0.1), (SX, K + 0.25, SZ - 0.075), (SX, K + 0.28, SZ), (SX, K + 0.25, SZ + 0.075), (SX, K + 0.13, SZ + 0.09)], 0.01, BLACK, 4, 180)
for x, z, tone in ((1.36, 0.58, CREAM), (1.5, 0.44, BLUE)):
    house.lathe((x, 0.77, z), [(0.038, 0.0), (0.042, 0.01), (0.042, 0.09), (0.035, 0.09, BLACK), (0.034, 0.075), (0.0, 0.075)], tone, 9)
    house.pipe([(x + 0.038, 0.845, z), (x + 0.075, 0.84, z), (x + 0.075, 0.795, z), (x + 0.038, 0.79, z)], 0.008, tone, 4, 180)
house.box((1.3, 0.77, 0.24), (1.54, 0.85, 0.38), STEEL, bevel=0.02)
house.lathe((0.86, 0.77, 0.3), [(0.045, 0.0), (0.045, 0.17), (0.02, 0.23), (0.02, 0.27), (0.0, 0.27)], GREEN, 8)

# --- The chest of tools, and what leans beside it ------------------------------------------------------------------------------------------------
for k in range(3):
    house.box((-2.42, 0.04 + 0.13 * k, 0.16), (-1.86, 0.165 + 0.13 * k, 0.58), PLANKS[k])
house.box((-2.45, 0.43, 0.13), (-1.83, 0.48, 0.61), toned(PLANKS[2], 1.06), bevel=0.012)
for x in (-2.34, -1.96):
    house.box((x - 0.025, 0.02, 0.145), (x + 0.025, 0.43, 0.595), IRON)
house.box((-2.19, 0.33, 0.58), (-2.09, 0.44, 0.6), IRON)
prop(house, (2.0, 0.34, 0.34), (1.98, 1.5, 0.11), 0.02, TABLE, sides=6, thin=0.9)
house.loft([[Vector((2.0 + x, y, z + d)) for x, y, z in ((-0.12, 0.34, 0.33), (0.12, 0.34, 0.33), (0.13, 0.12, 0.38), (0.0, 0.0, 0.42), (-0.13, 0.12, 0.38))] for d in (-0.008, 0.012)], STEEL)
prop(house, (2.28, 0.0, 0.36), (2.26, 0.96, 0.1), 0.022, TABLE, sides=6, thin=1.1)
for side in (-1, 1):
    house.loft([[Vector((2.262 + side * x + 0, 0.9 - drop + b * h, 0.117 + a * w)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for x, drop, w, h in ((-0.03, 0.0, 0.026, 0.03), (0.2, 0.035, 0.018, 0.02), (0.36, 0.12, 0.006, 0.008))], IRON)

# --- The lamp over the bench -------------------------------------------------------------------------------------------------------------------------
house.pipe([(-0.5, 2.78, 0.14), (-0.5, 3.1, 0.16), (-0.5, 3.12, 0.38), (-0.5, 3.05, 0.44)], 0.024, STEEL, 5)
house.lathe((-0.5, 2.86, 0.44), [(0.21, 0.0, CREAM), (0.235, 0.0, '#39534a'), (0.22, 0.05), (0.09, 0.15), (0.05, 0.2), (0.0, 0.2)], '#39534a', 12)
glow.lathe((-0.5, 2.86, 0.44), [(0.0, -0.1), (0.07, -0.08), (0.09, 0.0), (0.2, 0.004), (0.2, 0.012), (0.0, 0.012)], '#ffffff', 12)

corner = house.node('corner')
glow.node('corner.glow')
bake_shade([corner], reach=0.5, darkest=0.5)
export('landmark', __file__)
