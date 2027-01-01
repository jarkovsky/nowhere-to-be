# A sheep of the highlands, unshorn at the end of summer: a long fleece that hangs in locks to its knees and hides
# most of its legs, a bare pale face with a dark nose, ears held out sideways, and ringed horns that curl back over
# the ears and round to the cheeks. Larger than life, like every animal here (1.15 m to the top of its back).
# The fleece and face are white and creams, which the game multiplies by the sheep's own colour.
#   Blender -b --factory-startup -P models/hornedsheep.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import curtain, joints, lock

COLOURS = ['#ffffff', '#ded7c9', '#f1e4d2', '#2b2622', '#b59a74', '#937957', '#d8c3ab', '#4a4038']
FLEECE, HEM, SKIN, DARK, HORN, RING, SHANK, HOOF = range(8)

NECK = (0, 0.42, 0.98)
ELBOW = (0.155, 0.32, 0.6)
STIFLE = (0.165, -0.34, 0.62)


def build(coarse):
    fleece = Shape(coarse)
    fleece.tube([
        at(-0.6, 0.86, 0.06),
        at(-0.55, 0.84, 0.23, 0.2, 0.3, n=2.2),
        at(-0.36, 0.81, 0.34, 0.3, 0.42, n=2.4),
        at(-0.02, 0.8, 0.36, 0.33, 0.43, n=2.4),
        at(0.28, 0.81, 0.34, 0.35, 0.41, n=2.4),
        at(0.48, 0.86, 0.26, 0.32, 0.36, n=2.2),
        at(0.6, 0.86, 0.06),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(6, [0, 2, 4, 6]),
        slot=lambda u, angle, p: HEM if angle > 125 else FLEECE)
    if not coarse:
        # The long fleece parts along the back and hangs in pleats from shoulder to rump and round behind, its hem all points.
        for side in (1, -1):
            count = 21
            # Evenly spaced along the way round it.
            way = [(math.sin(a) ** 0.62, math.copysign(abs(math.cos(a)) ** 0.62, math.cos(a))) for a in (math.radians(38 + 140 * k / 400) for k in range(401))]
            gone = [0.0]
            for (x, y), (nx, ny) in zip(way, way[1:]):
                gone.append(gone[-1] + math.hypot((nx - x) * 0.385, (ny - y) * 0.66))
            spots = [way[min(range(401), key=lambda i: abs(gone[i] - gone[-1] * k / (count - 1)))] for k in range(count)]
            rows = []
            for r, (high, out, ahead) in enumerate(((1.09, 0.1, 0.42), (0.95, 0.325, 0.62), (0.74, 0.385, 0.66), (0.54, 0.385, 0.665), (0.36, 0.33, 0.62))):
                row = []
                for k, (x, y) in enumerate(spots):
                    pleat = 1 + (0.07 if k % 2 else -0.04) * 0.42 * r
                    long = (0.075 if k % 2 else -0.045) + 0.045 * math.sin(k * 2.3 + side) if r == 4 else 0.02 * math.sin(k * 1.9 + r) if r > 1 else 0
                    row.append((side * out * x * pleat, y * ahead * pleat - 0.02, high - long - (0.05 if k > count - 5 else 0)))
                rows.append(row)
            curtain(fleece, rows, FLEECE, 0.03)
        fleece.tube([at(-0.54, 1.0, 0.06, 0.05), at(-0.665, 0.93, 0.065, 0.04), at(-0.7, 0.72, 0.02, 0.015)], sides=5, start='cone', end='point', slot=FLEECE)

    wool = Shape(coarse)
    wool.tube([
        at(0.32, 0.92, 0.3, 0.3, 0.4), at(0.5, 1.03, 0.265, 0.25, 0.37), at(0.62, 1.17, 0.205, 0.19, 0.28), at(0.68, 1.28, 0.14, 0.12, 0.15),
    ], sides=9, start='cone', end='cone', far=(4, [0, 1, 3]), slot=FLEECE)
    if not coarse:
        for k in range(5):
            turn = math.radians(-60 + 30 * k)
            root = (0.2 * math.sin(turn), 0.6 - 0.05 * math.cos(turn), 1.12 - 0.2 * math.cos(turn))
            lock(wool, root, (root[0] * 1.25, root[1] + 0.03, root[2] - 0.12), (root[0] * 1.05, root[1] - 0.03, root[2] - 0.27), 0.09, FLEECE, 0.03, sides=3)
    skin = Shape(coarse)
    skin.tube([
        at(0.62, 1.32, 0.09, 0.085, 0.12), at(0.72, 1.35, 0.105, 0.09, 0.13), at(0.81, 1.3, 0.095, 0.08, 0.115), at(0.89, 1.225, 0.076, 0.062, 0.082), at(0.94, 1.18, 0.064, 0.05, 0.058),
    ], sides=8, start='cone', end=('dome', 0.03), slot=SKIN, far=(4, [0, 1, 4]))
    small = Shape(coarse)
    horn = Shape(coarse)
    # Back from the brow, out and down behind the ear, and round forward to the cheek.
    turns = [(0.045, 0.7, 1.42), (0.085, 0.62, 1.5), (0.15, 0.53, 1.49), (0.205, 0.49, 1.4), (0.225, 0.53, 1.29), (0.22, 0.62, 1.22), (0.215, 0.7, 1.22)]
    thick = [0.038, 0.04, 0.038, 0.034, 0.027, 0.018, 0.005]
    horn.tube([at(y, z, w, x=x) for (x, y, z), w in zip(turns, thick)], sides=6, sub=2, start='flat', end='point',
              slot=lambda u, angle, p: RING if int(u * 2) % 2 else HORN, far=(3, [0, 2, 4, 6]))
    small.add(horn.mirror())
    if not coarse:
        ear = Shape()
        ear.tube([at(0.665, 1.36, 0.03, 0.018, x=0.09), at(0.655, 1.355, 0.042, 0.018, x=0.18), at(0.65, 1.33, 0.008, 0.008, x=0.255)],
                 sides=4, start='flat', end='point', side=(0, 0.7, 0.7), slot=SKIN)
        skin.add(ear.mirror())
        small.add(Shape().ball((0.093, 0.78, 1.345), (0.013, 0.024, 0.02), sides=5, rings=3, slot=DARK).mirror())
        small.ball((0, 0.965, 1.195), (0.034, 0.018, 0.024), sides=5, rings=2, slot=DARK)

    x, y, top = ELBOW
    front = Shape(coarse)
    front.tube([
        at(y, top, 0.075, 0.09, 0.09, x=x), at(y, 0.4, 0.05, 0.056, 0.056, x=x), at(y, 0.3, 0.046, 0.054, 0.046, x=x), at(y, 0.2, 0.034, 0.036, 0.039, x=x),
        at(y + 0.005, 0.08, 0.04, 0.044, 0.046, x=x, hard=True), at(y + 0.02, 0.0, 0.052, 0.066, 0.048, x=x),
    ], sides=6, slot=lambda u, angle, p: HOOF if u > 4 else SHANK if u > 1 else HEM, start=('cone', 0.05), end='flat', far=(3, [0, 5]))
    x, y, top = STIFLE
    hind = Shape(coarse)
    hind.tube([
        at(y, top, 0.085, 0.11, 0.11, x=x), at(y - 0.05, 0.42, 0.056, 0.066, 0.066, x=x), at(y - 0.1, 0.31, 0.043, 0.046, 0.056, x=x), at(y - 0.095, 0.22, 0.036, 0.038, 0.042, x=x),
        at(y - 0.08, 0.08, 0.04, 0.044, 0.046, x=x, hard=True), at(y - 0.065, 0.0, 0.052, 0.066, 0.048, x=x),
    ], sides=6, slot=lambda u, angle, p: HOOF if u > 4 else SHANK if u > 1 else HEM, start=('cone', 0.05), end='flat', far=(3, [0, 2, 5]))
    return {'body.coat': fleece, 'head.coat': wool.add(skin), 'head': small, 'leg.fr': front, 'leg.rr': hind}


assemble(__file__, COLOURS, build, shadow=(0.3, 0.52, 0.2), **joints(ELBOW, STIFLE, head=NECK))
