# A grey crowned crane, 1.1 m high: slate grey with long loose neck feathers, white and chestnut in its folded wings, a black
# velvet cap, white cheeks, a red wattle, and a stiff crown of gold.
#   Blender -b --factory-startup -P models/crownedcrane.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise, smooth
from kit.savanna.still import sheet
from kit.savanna.twolegs import TwoLegs, plume

GREY, PALE, SLATE, WHITE, CHESTNUT, GOLD, STRAW, BLACK, RED = '#7f858b', '#a9adb0', '#565c64', '#ece7da', '#7a3a22', '#d6a63c', '#e6cf86', '#1d1b1d', '#b5332a'

bird = TwoLegs((-0.22, -0.5, 0.42), (0.22, 0.6, 1.25), neck=[(0.18, 0.72), (0.27, 0.86), (0.265, 0.98), (0.27, 1.06), (0.42, 1.04)], fine=0.008, reach=0.08,
               leg=dict(hip=(0.05, 0.0, 0.58), knee=(0.05, -0.035, 0.29), foot=(0.05, 0.0, 0.03)))
bird.tube('body', [at(-0.36, 0.57, 0.02, 0.02, 0.02), at(-0.26, 0.6, 0.07, 0.06, 0.06), at(-0.08, 0.635, 0.115, 0.1, 0.105), at(0.08, 0.66, 0.108, 0.095, 0.1), at(0.18, 0.69, 0.07, 0.065, 0.07)], 0, way=(0, 1, 0))
bird.tube('neck', [at(0.08, 0.68, 0.07), at(0.18, 0.74, 0.058), at(0.25, 0.83, 0.044), at(0.27, 0.92, 0.033), at(0.265, 1.0, 0.026), at(0.268, 1.05, 0.026)], 0.05)
bird.tube('head', [at(0.24, 1.065, 0.028), at(0.285, 1.085, 0.036, 0.034, 0.034), at(0.33, 1.077, 0.028, 0.024, 0.026), at(0.352, 1.07, 0.017, 0.015, 0.016)], 0.015, way=(0, 1, 0))

# The folded wing, a shell on each side that hangs over the thigh and down behind.
bird.tube('wing', [at(0.14, 0.68, 0.025, 0.05, 0.05, x=0.08), at(0.04, 0.66, 0.036, 0.085, 0.095, x=0.1), at(-0.14, 0.61, 0.036, 0.09, 0.1, x=0.095), at(-0.3, 0.54, 0.028, 0.075, 0.075, x=0.06), at(-0.43, 0.455, 0.014, 0.035, 0.035, x=0.03)], 0.018, mirror=True, way=(0, 1, 0))


def low(points):
    """How far under the top of the wing a place is, its line falling to the tail."""
    return 0.705 + 0.36 * numpy.minimum(points[:, 1] - 0.04, 0) - points[:, 2]


def panel(front, back):
    """The part of the wing's side between two places along it."""
    def inside(points):
        side = numpy.minimum(low(points) - 0.02 - 0.12 * smooth(points[:, 1], 0.0, 0.14), 0.135 - low(points))
        along = points[:, 1] + 0.35 * (points[:, 2] - 0.6)
        out = numpy.minimum(side, numpy.minimum(front - along, along - back)) + 0.01 * noise(points, 0.045)
        return numpy.where((numpy.abs(points[:, 0]) < 0.05) & (points[:, 1] > -0.22), -0.1, out)
    return inside


def coat(points, normals):
    x, y, z = points.T
    colour = mixed(GREY, PALE, numpy.clip(0.3 + 0.8 * noise(points * (1, 1, 0.4), 0.09) + 0.4 * smooth(z, 0.72, 0.95), 0, 1))
    colour = mixed(colour, WHITE, 0.95 * smooth(numpy.abs(x), 0.014, 0.02) * smooth(z, 1.045, 1.055) * smooth(y, 0.25, 0.265))
    colour = mixed(colour, SLATE, 0.8 * smooth(-y, 0.0, 0.2) * smooth(-low(points), -0.03, 0.02))
    colour = mixed(colour, CHESTNUT, smooth(-y - 0.3 * (z - 0.5), 0.31, 0.34))
    return mixed(colour, BLACK, smooth(z + 0.12 * (y - 0.28), 1.092, 1.099) + smooth(y, 0.315, 0.325) * smooth(z, 1.0, 1.02))


bird.skin(1300, coat, lambda p: 0.45 + 0.4 * smooth(p[:, 2], 1.0, 1.05), far=220,
          far_colour=lambda p, n: numpy.where((panel(0.1, -0.14)(p) > -0.015)[:, None], mixed(WHITE, WHITE, p[:, 0] * 0), numpy.where((panel(-0.14, -0.26)(p) > -0.01)[:, None], mixed(STRAW, STRAW, p[:, 0] * 0), coat(p, n))),
          marks=[(panel(0.09, -0.14), WHITE), (panel(-0.14, -0.26), STRAW), (panel(-0.26, -0.5), CHESTNUT)])
bird.legs(0.0105, ['#2c2a2c'] * 3, [(0, 0.085, 0.012), (40, 0.075, 0.011), (-40, 0.075, 0.011), (180, 0.04, 0.01)], joint=1.7, thigh=0.014,
          plumed=([at(0.0, 0.62, 0.042, 0.055, x=0.05), at(-0.002, 0.55, 0.034, 0.045, x=0.05), at(-0.006, 0.48, 0.02, 0.024, x=0.05), at(-0.012, 0.43, 0.011, x=0.05)], SLATE))
bird.set(Shape().tube([at(0.345, 1.073, 0.015, 0.015), at(0.39, 1.06, 0.01, 0.011), at(0.425, 1.045, 0.003)], sides=6, start='cone', end='cone'), BLACK, 'head', far=Shape().tube([at(0.34, 1.073, 0.016), at(0.425, 1.045, 0.004)], sides=3))
bird.set(Shape().ball((0.0335, 0.3, 1.09), (0.006, 0.008, 0.008), sides=6, rings=3).mirror(), '#a9c4d2', 'head')
bird.set(Shape().ball((0, 0.305, 1.022), (0.012, 0.016, 0.034), sides=6, rings=4), RED, 'head')
# The crown: a fan of stiff straws, each from the back of the cap.
crown = Shape()

chance = numpy.random.default_rng(6)
for k in range(64):
    up, side = chance.uniform(-0.35, 1.25), chance.uniform(-0.75, 0.75)
    way = numpy.array((numpy.sin(side), -numpy.sin(up) * numpy.cos(side), numpy.cos(up) * numpy.cos(side)))
    root = numpy.array((0, 0.262, 1.098))
    tip = root + way * chance.uniform(0.125, 0.155)
    crown.tube([at(root[1], root[2], 0.002, x=root[0]), at(tip[1], tip[2], 0.0036, x=tip[0])], sides=3, side=(0.6, 0.5, 0.3), start='flat', end='flat', slot=int(chance.integers(0, 2)))
# Far off it is two thin fans, one along the head and one across it.
ROOT, LONG = numpy.array((0, 0.262, 1.098)), 0.142
fans = sheet([ROOT, *(ROOT + LONG * numpy.array((0, -numpy.sin(a), numpy.cos(a))) for a in (-0.35, 0.2, 0.75, 1.25))], (0.012, 0, 0)).add(
    sheet([ROOT, *(ROOT + LONG * numpy.array((numpy.sin(a), -0.42 * numpy.cos(a), 0.9 * numpy.cos(a))) for a in (-0.75, -0.25, 0.25, 0.75))], (0, 0.011, 0.005)))
bird.set(crown, [GOLD, STRAW], 'head', far=fans)
# Long loose feathers from the neck down over the breast and the shoulders, and a few on each colour of the wing.
breast = Shape()
chance = numpy.random.default_rng(8)
for ring, (y, z, count, long) in enumerate(((0.262, 0.9, 7, 0.15), (0.245, 0.83, 9, 0.17), (0.2, 0.765, 10, 0.18))):
    for k in range(count):
        turn = (k - (count - 1) / 2) / count * 4.6 + chance.uniform(-0.1, 0.1)
        root = bird.on_skin((0, y, z), (numpy.sin(turn), numpy.cos(turn), 0.1))
        bird.lay(breast, root, (0.25 * numpy.sin(turn), -0.35 + 0.35 * numpy.cos(turn), -1 + 0.45 * (numpy.cos(turn) < 0)), long * chance.uniform(0.85, 1.15), 0.028, thick=0.2, lift=1.6, slot=int(chance.integers(0, 2)))
bird.set(breast, [GREY, PALE], 'along', crease=80)
feathers = Shape()
for side in (-1, 1):
    for k in range(6):
        y = 0.09 - 0.062 * k
        root = bird.on_skin((0, y, 0.7 + 0.34 * min(y - 0.04, 0)), (side, 0, 0.7))
        bird.lay(feathers, root, (side * 0.1, -1, -0.42), 0.17, 0.042, thick=0.13, slot=(0, 5)[k % 2])
    for k, slot in enumerate((2, 2, 2, 3, 3, 4, 4)):
        y = 0.04 - 0.055 * k
        root = bird.on_skin((0, y, 0.625 + 0.36 * min(y - 0.04, 0)), (side, 0, 0))
        bird.lay(feathers, root, (0, -1, -0.6), 0.12, 0.045, thick=0.12, slot=slot)
    for k in range(3):
        feathers.add(plume((side * 0.035, -0.33, 0.52 - 0.02 * k), (side * (0.012 + 0.02 * k), -0.47 + 0.015 * k, 0.385 + 0.01 * k), 0.034, 0.008, slot=4))
bird.set(feathers, [GREY, PALE, WHITE, STRAW, CHESTNUT, SLATE], 'body', far=Shape().tube([at(0.12, 0.67, 0.12, 0.05), at(-0.15, 0.62, 0.115, 0.05)], sides=4, way=(0, 1, 0), slot=2, end='flat').tube([at(-0.15, 0.62, 0.1, 0.05), at(-0.43, 0.51, 0.03, 0.02)], sides=4, way=(0, 1, 0), slot=4, start='flat'))
bird.finish(__file__)
