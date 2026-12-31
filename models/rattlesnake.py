# A rattlesnake asleep in the sun: a loop and a half of a thick dusty pink body with darker blotches down its back,
# the coils lying on each other, its broad head laid on the topmost, its tail standing out of the middle with a
# pale rattle on it. Larger than life, like every animal here: the coil is 0.65 m across.
#
#   body     the coils
#   head     lifts and turns about its neck
#   rattle   the tail's end: shakes about its foot
#
#   Blender -b --factory-startup -P models/rattlesnake.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#c4977c', '#9a6a55', '#d9b79e', '#5d4238', '#e0cda6', '#2a211d', '#b08468']
SAND, BLOTCH, PALE, BROWN, HORN, DARK, SIDE = range(7)

#: The body's middle line from the neck back to the tail: the way round in degrees, how far out, how high, how thick.
LINE = [(-28, 0.085, 0.165, 0.030), (20, 0.13, 0.158, 0.040), (75, 0.175, 0.15, 0.048), (130, 0.2, 0.14, 0.053), (185, 0.215, 0.12, 0.056), (240, 0.24, 0.09, 0.058),
        (295, 0.26, 0.062, 0.06), (350, 0.265, 0.056, 0.06), (45, 0.265, 0.055, 0.059), (100, 0.26, 0.054, 0.057), (155, 0.24, 0.052, 0.054), (210, 0.2, 0.05, 0.05),
        (265, 0.16, 0.046, 0.041), (325, 0.105, 0.046, 0.034), (30, 0.07, 0.07, 0.026), (85, 0.045, 0.12, 0.021), (110, 0.04, 0.17, 0.017)]


def spot(turn, reach, high):
    angle = math.radians(turn)
    return math.sin(angle) * reach, math.cos(angle) * reach, high


def build(coarse):
    body = Shape(coarse)
    stations = []
    for turn, reach, high, thick in LINE:
        x, y, z = spot(turn, reach, high)
        stations.append(at(y, z, thick, thick * 0.92, thick * 0.86, x=x))

    def coat(u, angle, p):
        if u > 14:
            return BROWN if int(u * 4) % 2 else PALE
        # How near the ridge of the back it is, whichever way the coil lies there.
        k = min(int(u), len(LINE) - 2)
        high, thick = (LINE[k][n] + (LINE[k + 1][n] - LINE[k][n]) * (u - k) for n in (2, 3))
        up = (p[2] - high) / thick
        if up > 0.25:
            return BLOTCH if (u * 1.5) % 1 < 0.6 else SAND
        return SIDE if up > -0.45 else PALE

    body.tube(stations, sides=8, sub=3, start='cone', end='cone', side=(0, 0, 1), turn=2.0, slot=coat, far=(4, [0, 3, 5, 7, 9, 11, 13, 16]))

    # The head, laid along the top coil: broad at the jaws, a narrow neck, a blunt snout.
    head = Shape(coarse)
    x, y, z = spot(LINE[0][0], LINE[0][1], LINE[0][2])
    ways = [(-0.012, 0.0, 0.028, 0.026), (0.03, 0.012, 0.031, 0.026), (0.062, 0.018, 0.05, 0.03), (0.09, 0.02, 0.054, 0.032), (0.125, 0.018, 0.04, 0.029), (0.155, 0.013, 0.027, 0.022)]
    turn = math.radians(LINE[0][0] - 90 - 12)
    dx, dy = math.sin(turn), math.cos(turn)
    head.tube([at(y + dy * s, z + lift, w, h, h * 0.8, x=x + dx * s, n=2.4) for s, lift, w, h in ways], sides=8, start='cone', end=('dome', 0.012),
              side=(dy, -dx, 0), far=(4, [0, 3, 5]), slot=lambda u, angle, p: PALE if angle > 118 else BLOTCH if angle < 40 and 0.6 < u < 3.4 else SAND)
    if not coarse:
        for side in (-1, 1):
            head.add(Shape().ball((x + dx * 0.118 + dy * side * 0.036, y + dy * 0.118 - dx * side * 0.036, z + 0.034), (0.009, 0.009, 0.009), sides=5, rings=2, slot=DARK))
    rattle = Shape(coarse)
    x, y, z = spot(*LINE[-1][:3])
    beads = []
    for k in range(6):
        size = 0.02 - 0.0016 * k
        beads += [at(y + 0.004 * k, z + 0.021 * k, size * 0.62, size * 0.5, x=x + 0.004 * k, hard=True), at(y + 0.004 * k, z + 0.021 * k + 0.01, size, size * 0.72, x=x + 0.004 * k, hard=True)]
    rattle.tube(beads, sides=6, start='flat', end=('dome', 0.01), slot=lambda u, angle, p: HORN if int(u) % 2 == 0 else SIDE, far=(3, [0, 11]))
    return {'body': body, 'head': head, 'rattle': rattle}


assemble(__file__, COLOURS, build, kind='alone', shade={'body': {'reach': 0.16}, 'head': {'reach': 0.05}, 'rattle': {'reach': 0.03}},
         origins={'head': spot(LINE[0][0], LINE[0][1], LINE[0][2]), 'rattle': spot(*LINE[-1][:3])})
