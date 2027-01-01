# The wayside shrine on the road over the pass in the mountains: a pillar of squared stones under a slab, on it a
# niche of boards with an arched front, a lantern standing in it and sprigs of fir to either side, and a steep shingled
# roof deep in snow with a small iron cross on its ridge. The flame in the lantern is lit in the game.
#
# Its places are those of shrine() in src/world/landmarks/wayside.js, its open side in front (see kit/house).
#
# Blender -b --factory-startup -P models/wayshrine.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, Place, chance, toned  # noqa: E402
from kit.mines import snow  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.wayside import IRON, SNOW, mound, plank_wall, squared  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONES = ['#a09a90', '#ada69a', '#918b82', '#b5ad9f']
SLAB, DARK = '#86817a', '#5a554e'
BOARDS, FRAME, SHINGLES = ['#74503a', '#664632', '#7f5a42'], '#50392a', ['#5c4a3d', '#695547', '#524237']
start()
house = House()


def course(low, top, wide, k, split=True):
    """A course of the pillar: two stones side by side, laid the other way from the course below, or one alone."""
    tones = [toned(STONES[int(chance(k, n) * 4)], 0.95 + 0.1 * chance(k, n, 2)) for n in (0, 1)]
    cut, h = 0.02, wide / 2
    if not split:
        house.loft([squared(0, y, 0, wide - by, wide - by, 0.03) for y, by in ((low, 0.03), (low + 0.03, 0), (top - 0.03, 0), (top, 0.03))], tones[0])
        return
    joint = (chance(k, 7) - 0.5) * wide * 0.36
    for n, (a, b) in enumerate(((-h, joint - 0.006), (joint + 0.006, h))):
        middle, size = (a + b) / 2, b - a
        rings = []
        for y, by in ((low, 0), (top - cut, 0), (top, cut)):
            section = squared(0, y, 0, size - by, wide - by, 0.025) if k % 2 else squared(0, y, 0, wide - by, size - by, 0.025)
            rings.append([p + (Vector((middle, 0, 0)) if k % 2 else Vector((0, 0, middle))) for p in section])
        house.loft(rings, tones[n])


course(-0.5, 0.2, 0.94, 0)
course(0.2, 0.45, 0.84, 1)
house.box((-0.21, 0.4, -0.21), (0.21, 2.38, 0.21), DARK)
for k in range(5):
    course(0.45 + k * 0.384, 0.45 + (k + 1) * 0.384 - 0.008, 0.52 - (0.02 if k % 2 else 0), k + 2)
house.loft([squared(0, y, 0, w, w - 0.1, 0.03) for y, w in ((2.36, 0.58), (2.44, 0.9), (2.53, 0.92))], SLAB)
# The niche: a floor, boarded sides and back, and a front board cut to an arch.
house.box((-0.4, 2.52, -0.33), (0.4, 2.58, 0.33), FRAME)
back = Place((0, 0, -0.27), (-1, 0, 0))
plank_wall(house, back, -0.4, 0.4, 2.56, 3.43, 5, 0.0, 0.05, BOARDS, level=False, gap=0.008)
house.plate(back, [(-0.42, 3.4), (0.42, 3.4), (0, 3.87)], -0.02, 0.05, BOARDS[1])
house.box((-0.35, 2.57, -0.275), (0.35, 3.43, -0.255), '#43302a')
for side in (-1, 1):
    wall = Place((side * 0.36, 0, 0), (0, 0, -side))
    plank_wall(house, wall, -0.31, 0.27, 2.56, 3.45, 4, -0.02, 0.03, BOARDS, level=False, gap=0.008, salt=side + 4)
    house.box((side * 0.37 - 0.045, 2.56, 0.255), (side * 0.37 + 0.045, 3.45, 0.335), FRAME)
front = Place((0, 0, 0.29), (1, 0, 0))
steps = 6
arch = [(0.33 * math.cos(math.pi * k / steps), 3.2 + 0.2 * math.sin(math.pi * k / steps)) for k in range(steps + 1)]
for one, two in zip(arch, arch[1:]):
    house.plate(front, [two, one, (one[0], 3.86 - abs(one[0]) * 1.02), (two[0], 3.86 - abs(two[0]) * 1.02)], 0.0, 0.03, BOARDS[0])
# The lantern the game lights: a foot, four bars and a lid with a ring.
house.lathe((0, 0, 0), [(0.085, 2.575), (0.085, 2.6), (0.06, 2.615)], IRON, 8)
for a in (-1, 1):
    for b in (-1, 1):
        house.box((a * 0.062 - 0.007, 2.6, b * 0.062 - 0.007), (a * 0.062 + 0.007, 2.81, b * 0.062 + 0.007), IRON)
house.lathe((0, 0, 0), [(0.095, 2.8), (0.09, 2.825), (0.03, 2.88), (0.03, 2.9)], IRON, 8)
for side in (-1, 1):
    for k in range(2):
        stem = Vector((side * (0.17 + 0.03 * k), 2.58, 0.13 - 0.07 * k))
        tip = stem + Vector((side * 0.05 * (k - 1), 0.3 - 0.05 * k, 0.05))
        house.pipe([stem, tip], 0.012, '#4a3b2c', 3)
        for n in range(3):
            at = stem.lerp(tip, 0.3 + 0.28 * n)
            out = 0.075 - 0.018 * n
            house.loft([[at + Vector((out * math.cos(t), -0.03, out * math.sin(t))) for t in (0.6 * n, 0.6 * n + 2.1, 0.6 * n + 4.2)],
                        [at + Vector((0.008 * math.cos(t), 0.075, 0.008 * math.sin(t))) for t in (0.6 * n, 0.6 * n + 2.1, 0.6 * n + 4.2)]], '#41603c')
# The roof, steep, and the snow on it.
roof = house.gable_roof(0.8, 0.7, 3.43, 3.87, SHINGLES, 4, over=0.2, ends=0.17, pieces=3, thick=0.03, step=0.016, under='#5a4231', edge=FRAME)
house.barge(roof, FRAME, 0.1, 0.03, up=0.01)
slopes = [(roof['start'], roof['along'], down, roof['length'], roof['reach'] + 0.2) for down in roof['down']]
snow(house, slopes, 0.04, 0.2, SNOW, slipped=0.1, count=5)
house.box((-0.024, 3.85, 0.17), (0.024, 4.36, 0.218), IRON)
house.box((-0.11, 4.17, 0.172), (0.11, 4.215, 0.216), IRON)
house.box((-0.03, 4.36, 0.164), (0.03, 4.385, 0.224), SNOW)
# Snow along the front of the slab, and drifted round the foot.
mound(house, (0.02, 2.565, 0.37), (0.4, 0.05, 0.08), SNOW, 3, 8)
mound(house, (0.15, 0.02, -0.25), (0.95, 0.42, 0.75), SNOW, 5, 11)
mound(house, (-0.35, 0.0, 0.3), (0.6, 0.2, 0.5), SNOW, 8, 9)
body = house.node('body')
bake_shade([body], reach=0.7, darkest=0.6)
# The far shape: the same in plain blocks, the pillar with a ring to each course and the niche open at the front, so
# that the lamp the game lights in it shows from far off as well. Each block takes its tones from the shrine itself.
simple = House()
simple.box((-0.47, -0.5, -0.47), (0.47, 0.2, 0.47), STONES[0])
simple.box((-0.42, 0.2, -0.42), (0.42, 0.45, 0.42), STONES[0])
simple.loft([[Vector((a * 0.26, 0.45 + k * 0.384, b * 0.26)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k in range(6)], STONES[0])
simple.box((-0.45, 2.37, -0.4), (0.45, 2.53, 0.4), SLAB)
simple.box((-0.4, 2.52, -0.33), (0.4, 2.58, 0.33), FRAME)
simple.box((-0.39, 2.58, -0.32), (0.39, 3.25, -0.25), BOARDS[1])
for side in (-1, 1):
    simple.box((side * 0.365 - 0.025, 2.58, -0.25), (side * 0.365 + 0.025, 3.25, 0.32), BOARDS[0])
simple.plate(Place((0, 0, -0.32), (1, 0, 0)), [(-0.39, 3.25), (0.39, 3.25), (0.39, 3.44), (0, 3.87), (-0.39, 3.44)], 0.0, 0.64, BOARDS[0])
simple.gable_roof(0.8, 0.7, 3.43, 3.87, [SNOW], 1, over=0.22, ends=0.17, pieces=1, thick=0.18, step=0.0, under='#5a4231')
mound(simple, (0.15, 0.02, -0.25), (0.95, 0.42, 0.75), SNOW, 5, 7, 2)
mound(simple, (-0.35, 0.0, 0.3), (0.6, 0.2, 0.5), SNOW, 8, 6, 2)
far = simple.node('far')
bake_shade([far], reach=0.7, darkest=0.6)
take_after(far, [body], grain=0.04, before=0.25, behind=0.6, finest=0.3)
export('prop', __file__)
