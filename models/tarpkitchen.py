# The kitchen of a climbers' camp: a blue tarp tied to four poles, higher before than behind, each pole held by a
# guy rope to a peg; under it a table of planks on crossed legs with a bench along it, a two-burner stove with a
# kettle, mugs, a bowl and a loaf, and a box of tins and one of potatoes pushed in underneath.
#
# As such kitchens are put up, with a tarp of 4.3 by 2.9 m as the measure: the eyelets along its hems are tied every
# metre or so, the cloth hangs in a shallow belly between the poles and is drawn in at its hems, and the rain runs
# off behind. The table is a trestle table 2.1 m long and 0.78 m high, the bench 0.45 m.
#
#   frame   poles, ropes, pegs, table, bench and all that stands on and under them
#   tarp    the cloth; far is both from far off
# The cook stands before the stove at +Z, X to the right as one comes to it from there, Y up (see kit/house).
#
# Blender -b --factory-startup -P models/tarpkitchen.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PALE, PLANK, LEG, ROPE, IRON, TIN = '#c5a272', ['#93703f', '#86633e', '#9c7a4a'], '#7a5837', '#d8ccae', '#3a3d3c', '#c3c7c4'
TARP, UNDER = '#4f7f9a', '#3d6780'
POLES = ((-1.9, 1.15, 2.52), (1.9, 1.15, 2.52), (-1.9, -1.15, 1.97), (1.9, -1.15, 1.97))

start()
house, cloth = House(), House()


def tarp_at(u, v):
    """The cloth's middle at a share `u` from left to right and `v` from front to back."""
    mid, over = 4 * u * (1 - u), 4 * v * (1 - v)
    x = (u * 4.3 - 2.15) * (1 - 0.035 * over)
    z = (1.42 - v * 2.84) * (1 - 0.06 * mid)
    fold = 0.018 * math.sin(u * 19) * over
    return Vector((x, 2.545 - v * 0.55 - 0.13 * mid - 0.1 * over * (0.35 + 0.65 * mid) + fold, z))


def skin(house, across, back, thick):
    grid = [[tarp_at(i / across, k / back) for i in range(across + 1)] for k in range(back + 1)]
    low = Vector((0, thick, 0))
    faces = []
    for k in range(back):
        for i in range(across):
            a, b, c, d = grid[k][i], grid[k][i + 1], grid[k + 1][i + 1], grid[k + 1][i]
            tone = 1.04 if (i * 4 // across) % 2 else 0.97
            faces.append(([a, b, c, d], toned(TARP, tone)))
            faces.append(([a - low, d - low, c - low, b - low], UNDER))
    edge = [grid[0][i] for i in range(across + 1)] + [grid[k][across] for k in range(1, back + 1)]
    edge += [grid[back][i] for i in range(across - 1, -1, -1)] + [grid[k][0] for k in range(back - 1, 0, -1)]
    for a, b in zip(edge, edge[1:] + edge[:1]):
        faces.append(([a, a - low, b - low, b], toned(TARP, 0.8)))
    house.solid(faces, 60)


skin(cloth, 12, 6, 0.014)
# The poles, a knot of rope at the head of each, the guy rope and its peg.
for k, (x, z, top) in enumerate(POLES):
    house.pipe([(x * 1.02, -0.3, z * 1.03), (x * 1.008, top * 0.5, z * 1.0 + 0.012), (x, top + 0.13, z)], 0.04, toned(PALE, 0.95 + 0.04 * k), sides=7)
    house.lathe((x, top - 0.005, z), [(0.047, -0.03), (0.056, 0), (0.047, 0.03)], ROPE, sides=7, crease=80)
    peg = Vector((x * 1.42, 0, z * 1.9))
    house.pipe([(x, top, z), peg + Vector((0, 0.07, 0))], 0.0085, ROPE, sides=3)
    lean = Vector((x, 0, z)).normalized() * 0.05
    house.pipe([peg - lean * 2 - Vector((0, 0.3, 0)), peg + lean + Vector((0, 0.13, 0))], 0.018, LEG, sides=5)
# Short ties from the eyelets of the hem to the line between the poles.
for v, y in ((0.0, 2.52), (1.0, 1.97)):
    for u in (0.3, 0.5, 0.7):
        p = tarp_at(u, v)
        house.pipe([p + Vector((0, -0.005, 0)), p + Vector((0.02, -0.1, 0.01))], 0.006, ROPE, sides=3)
# The table.
house.deck((-1.05, 0.78, -0.9), (1.05, 0.78, -0.1), PLANK, 4, thick=0.045, gap=0.012)
for x in (-0.82, 0.82):
    house.beam((x, -0.25, -0.98), (x, 0.735, -0.18), 0.06, 0.075, LEG)
    house.beam((x + 0.062, -0.25, -0.02), (x + 0.062, 0.735, -0.82), 0.06, 0.075, toned(LEG, 1.08))
house.beam((-0.84, 0.3, -0.5), (0.92, 0.3, -0.5), 0.045, 0.07, LEG)
# The bench.
house.deck((-1.0, 0.45, 0.2), (1.0, 0.45, 0.5), PLANK, 2, thick=0.045, gap=0.012)
for x in (-0.78, 0.78):
    house.box((x - 0.03, -0.2, 0.23), (x + 0.03, 0.405, 0.47), LEG)
house.beam((-0.78, 0.25, 0.35), (0.78, 0.25, 0.35), 0.03, 0.08, LEG)
# The stove: a flat case with its lid stood up against the wind, two burners with grids over them, and the kettle.
house.box((0.27, 0.78, -0.72), (0.83, 0.9, -0.34), '#5a7466', bevel=0.012)
house.box((0.28, 0.9, -0.745), (0.82, 1.2, -0.727), '#526b5e')
for x in (0.41, 0.69):
    house.lathe((x, 0.9, -0.53), [(0.06, 0), (0.06, 0.018), (0.03, 0.026)], IRON, sides=8)
    for turn in (0, 1):
        d = Vector((0.1, 0, 0.1 if turn else -0.1))
        house.beam(Vector((x, 0.938, -0.53)) - d, Vector((x, 0.938, -0.53)) + d, 0.012, 0.014 + 0.004 * turn, IRON)
    house.pipe([(x, 0.84, -0.34), (x, 0.84, -0.318)], 0.022, IRON, sides=7)
KX, KY, KZ = 0.69, 0.948, -0.53
house.lathe((KX, KY, KZ), [(0.1, 0), (0.118, 0.02), (0.112, 0.1), (0.07, 0.152), (0.066, 0.158), (0.05, 0.17), (0.012, 0.178), (0.018, 0.2), (0.0, 0.208)], TIN, sides=12, crease=45)
house.pipe([(KX - 0.1, KY + 0.055, KZ), (KX - 0.155, KY + 0.095, KZ), (KX - 0.185, KY + 0.15, KZ)], 0.016, TIN, sides=6)
house.pipe([(KX - 0.07, KY + 0.145, KZ), (KX - 0.065, KY + 0.235, KZ), (KX, KY + 0.27, KZ), (KX + 0.065, KY + 0.235, KZ), (KX + 0.07, KY + 0.145, KZ)], 0.008, IRON, sides=4)
# A pan on the other burner.
house.lathe((0.41, 0.948, -0.53), [(0.085, 0), (0.1, 0.055), (0.092, 0.055), (0.08, 0.012)], IRON, sides=12)
house.beam((0.41 - 0.07, 1.0, -0.46), (0.41 - 0.2, 1.02, -0.33), 0.022, 0.012, IRON)
# Mugs, a bowl, a board with a loaf and a knife.
for x, z, colour, way in ((-0.72, -0.33, '#c95a3c', 0.4), (-0.47, -0.4, '#e6dfcd', 2.2), (0.02, -0.27, '#3f78a6', -0.6)):
    house.lathe((x, 0.78, z), [(0.036, 0), (0.042, 0.088), (0.036, 0.088), (0.033, 0.014)], colour, sides=9)
    out = Vector((math.cos(way), 0, math.sin(way)))
    house.pipe([Vector((x, 0.853, z)) + out * 0.038, Vector((x, 0.845, z)) + out * 0.07, Vector((x, 0.805, z)) + out * 0.066, Vector((x, 0.798, z)) + out * 0.037], 0.006, colour, sides=4)
house.lathe((-0.2, 0.78, -0.68), [(0.07, 0), (0.15, 0.085), (0.142, 0.085), (0.062, 0.014)], '#e6dfcd', sides=12)
house.box((-0.9, 0.781, -0.8), (-0.48, 0.8, -0.56), toned(PALE, 1.05))
house.loft([[Vector((x, 0.8 + up * y, -0.68 + deep * z)) for y, z in ((0, -1), (0.6, -1), (1, -0.5), (1, 0.5), (0.6, 1), (0, 1))]
            for x, up, deep in ((-0.86, 0.045, 0.045), (-0.8, 0.09, 0.07), (-0.68, 0.1, 0.075), (-0.6, 0.085, 0.066))], '#b27a43', 60, ends='#e0c08c')
# Under the table: a tin box, and a slatted one of potatoes.
house.box((-0.74, 0.0, -0.74), (-0.24, 0.29, -0.34), '#a5503c', bevel=0.015)
house.box((-0.53, 0.2, -0.34), (-0.45, 0.255, -0.322), TIN)
for y in (0.02, 0.1, 0.18):
    for z in (-0.72, -0.34):
        house.box((-0.02, y, z - 0.009), (0.46, y + 0.065, z + 0.009), PLANK[int(y * 100) % 3])
    for x in (-0.011, 0.451):
        house.box((x - 0.009, y, -0.711), (x + 0.009, y + 0.065, -0.349), PLANK[1])
house.box((0.0, 0.01, -0.7), (0.44, 0.03, -0.36), LEG)
for k in range(13):
    x, z = 0.07 + 0.1 * (k % 4) + 0.02 * chance(k, 1.1), -0.64 + 0.11 * (k // 4) + 0.02 * chance(k, 2.2)
    r = 0.046 + 0.012 * chance(k, 3.3)
    house.lathe((x, 0.17 + 0.03 * chance(k, 4.4), z), [(0, -r), (r, -r * 0.3), (r * 0.9, r * 0.4), (0, r * 0.8)], toned('#b08d57', 0.9 + 0.2 * chance(k, 5.5)), sides=6, crease=80)
# A hook for the lantern, on a cord under the middle of the cloth.
house.pipe([(0, 2.012, -0.1), (0, 1.93, -0.1)], 0.006, IRON, sides=3)
near = [house.node('frame'), cloth.node('tarp')]
bake_shade(near, reach=1.1, darkest=0.5)

# From far off: the cloth, the poles and the table with what is on it as blocks.
skin(house, 4, 2, 0.03)
for x, z, top in POLES:
    house.pipe([(x * 1.02, -0.3, z * 1.03), (x, top + 0.1, z)], 0.045, PALE, sides=3)
house.box((-1.05, 0.73, -0.9), (1.05, 0.785, -0.1), PLANK[0])
for x in (-0.82, 0.86):
    house.box((x - 0.06, -0.2, -0.6), (x + 0.06, 0.735, -0.4), LEG)
house.box((-1.0, 0.4, 0.2), (1.0, 0.45, 0.5), PLANK[0])
for x in (-0.78, 0.78):
    house.box((x - 0.03, -0.2, 0.25), (x + 0.03, 0.405, 0.45), LEG)
house.box((0.27, 0.78, -0.72), (0.83, 0.93, -0.34), '#5a7466')
house.box((-0.74, 0.0, -0.74), (-0.24, 0.29, -0.34), '#a5503c')
house.box((-0.02, 0.0, -0.72), (0.46, 0.245, -0.34), PLANK[1])
far = far_node(house, 'far')
bake_shade([far], reach=1.1, darkest=0.55)
export('prop', __file__)
