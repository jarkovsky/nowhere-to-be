# A beach sunshade: eight panels of canvas by turns in colour and in white over thin ribs, a valance round its hem, on
# a white pole stuck in the sand.
#
# Traced from the sunshades before the rock in "Blue and white beach umbrellas below the caves at Matala - 2014-08-14 -
# DSC2459.jpg" on Wikimedia Commons, with a person beside one, 1.75 m, as the measure. Taken from it:
#   - 2.9 m across and 2.35 m high, its hem at 1.85 m, a low cone whose panels are drawn in a little between the ribs
#   - panels by turns blue and white, a short valance that hangs in a curve from rib to rib
#   - a pole in two lengths with a collar where they meet
#
#   shade   the pole, the ribs and the white panels
#   panels  the other four, in white: the game paints them
#   far, far.panels   the two from far off
# Y up; the sand is at 0 (see kit/house).
#
# Blender -b --factory-startup -P models/sunshade.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WHITE, CREAM, POLE, METAL = '#ffffff', '#f2ecde', '#dedbd0', '#a9adab'
TOP, HEM, REACH, FLAP = 2.35, 1.87, 1.45, 0.13

start()
shade, panels = House(), House()


def point(turn, out):
    """A place on the canvas: `turn` in panels round, `out` from the middle to the hem."""
    part = turn % 1
    between = 4 * part * (1 - part)
    a = 2 * math.pi * turn / 8
    # Straight from rib to rib, and hollow between them.
    flat = math.cos(math.pi / 8) / math.cos(math.pi / 8 * (2 * part - 1))
    r = REACH * out * flat
    y = TOP - (TOP - HEM) * out ** 1.12 - 0.05 * between * out * (1.6 - out)
    return Vector((math.sin(a) * r, y, math.cos(a) * r))


def panel(house, k, colour, across, rings, thick=0.007):
    """One panel with its piece of the valance, as thin cloth."""
    top = []
    for n in range(rings + 1):
        out = 0.03 + 0.97 * n / rings
        top.append([point(k + 0.004 + 0.992 * i / across, out) for i in range(across + 1)])
    hem = []
    for i, p in enumerate(top[-1]):
        part = i / across
        drop = FLAP * (0.62 + 0.38 * 4 * part * (1 - part))
        hem.append(p + Vector((p.x, 0, p.z)).normalized() * 0.012 - Vector((0, drop, 0)))
    top.append(hem)
    faces, low = [], []
    for n, row in enumerate(top):
        inward = [(-Vector((p.x, 0, p.z)).normalized() * thick * (1 if n > rings - 1 else 0.3) - Vector((0, 0 if n > rings else thick, 0))) for p in row]
        low.append([p + d for p, d in zip(row, inward)])
    for n in range(len(top) - 1):
        for i in range(across):
            tone = toned(colour, 0.9 if n == rings else 1.0)
            faces.append(([top[n][i], top[n][i + 1], top[n + 1][i + 1], top[n + 1][i]], tone))
            faces.append(([low[n][i], low[n + 1][i], low[n + 1][i + 1], low[n][i + 1]], toned(colour, 0.86)))
    edge = [(0, i) for i in range(across + 1)] + [(n, across) for n in range(1, len(top))]
    edge += [(len(top) - 1, i) for i in range(across - 1, -1, -1)] + [(n, 0) for n in range(len(top) - 2, 0, -1)]
    for (n, i), (m, j) in zip(edge, edge[1:] + edge[:1]):
        faces.append(([top[n][i], low[n][i], low[m][j], top[m][j]], toned(colour, 0.92)))
    house.solid(faces, 35)


for k in range(8):
    panel(panels if k % 2 == 0 else shade, k, WHITE if k % 2 == 0 else CREAM, 4, 3)
shade.pipe([(0, -0.4, 0), (0, 1.05, 0)], 0.026, POLE, sides=9)
shade.pipe([(0, 1.0, 0), (0, TOP - 0.01, 0)], 0.02, POLE, sides=8)
shade.lathe((0, 1.0, 0), [(0.032, 0), (0.034, 0.07), (0.024, 0.08)], METAL, sides=8)
shade.pipe([(0.03, 1.035, 0), (0.075, 1.035, 0)], 0.008, METAL, sides=5)
shade.lathe((0, TOP - 0.02, 0), [(0.06, 0), (0.05, 0.03), (0.018, 0.04), (0.024, 0.075), (0, 0.1)], METAL, sides=8)
shade.lathe((0, 1.72, 0), [(0.034, 0), (0.04, 0.03), (0.034, 0.06)], METAL, sides=8)
for k in range(8):
    end, mid = point(k, 0.99) - Vector((0, 0.02, 0)), point(k, 0.5) - Vector((0, 0.022, 0))
    shade.pipe([Vector((0, TOP - 0.03, 0)) + (end - Vector((0, TOP, 0))) * 0.03, mid, end], 0.006, METAL, sides=3)
    shade.pipe([Vector((0, 1.75, 0)) + Vector((mid.x, 0, mid.z)).normalized() * 0.03, mid], 0.005, METAL, sides=3)
near = [shade.node('shade'), panels.node('panels')]
bake_shade(near, reach=1.0, darkest=0.6)
for k in range(8):
    panel(panels if k % 2 == 0 else shade, k, WHITE if k % 2 == 0 else CREAM, 1, 1, 0.02)
shade.pipe([(0, -0.3, 0), (0, TOP + 0.05, 0)], 0.03, POLE, sides=4)
far = [far_node(shade, 'far'), far_node(panels, 'far.panels')]
bake_shade(far, reach=1.0, darkest=0.65)
export('prop', __file__)
