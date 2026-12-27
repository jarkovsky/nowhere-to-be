# A panther, the long tawny cat of the swamp: low and long, higher behind than in front, with a small
# round head, a cream muzzle marked dark at its sides and a heavy tail that hangs nearly to the ground and curls
# up at a dark tip. Its legs bend at the shoulder or the hip and again half way down, its tail in two parts.
# Larger than life, like every animal here.
#   Blender -b --factory-startup -P models/panther.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#b38a60', '#ead9b8', '#9c754f', '#4a3527', '#241b17', '#c8a24a', '#b4776a']
TAWNY, CREAM, BACK, BROWN, DARK, EYE, NOSE = range(7)

NECK = (0, 0.6, 0.8)
SHOULDER = (0.12, 0.46, 0.68)
ELBOW = (0.13, 0.45, 0.36)
HIP = (0.12, -0.5, 0.72)
HOCK = (0.13, -0.6, 0.33)
TAIL = (0, -0.68, 0.8)
TIP = (0, -1.05, 0.36)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.76, 0.78, 0.05), at(-0.68, 0.76, 0.14, 0.12, 0.16), at(-0.46, 0.74, 0.18, 0.165, 0.2, n=2.2), at(-0.1, 0.69, 0.165, 0.15, 0.19),
        at(0.22, 0.67, 0.18, 0.16, 0.22, n=2.2), at(0.48, 0.7, 0.18, 0.18, 0.23, n=2.2), at(0.68, 0.76, 0.1),
    ], sides=10, way=(0, 1, 0), start='point', end='cone', far=(4, [0, 1, 2, 5, 6]),
        slot=lambda u, angle, p: CREAM if angle > 142 else BACK if angle < 36 else TAWNY)

    head = Shape(coarse)
    head.tube([
        at(0.46, 0.74, 0.145, 0.14, 0.18), at(0.66, 0.84, 0.125, 0.115, 0.145), at(0.79, 0.915, 0.138, 0.112, 0.128), at(0.9, 0.925, 0.134, 0.1, 0.12),
        at(0.98, 0.9, 0.096, 0.07, 0.095), at(1.045, 0.885, 0.074, 0.056, 0.075),
    ], sides=10, start='cone', end=('dome', 0.03), far=(4, [0, 2, 3, 5]),
        slot=lambda u, angle, p: CREAM if angle > 125 or (u > 4 and angle > 60) else TAWNY)
    if not coarse:
        head.ball((0, 1.072, 0.918), (0.034, 0.018, 0.022), sides=6, rings=3, slot=NOSE)
        side = Shape()
        side.ball((0.074, 1.02, 0.895), (0.03, 0.036, 0.034), sides=6, rings=3, slot=BROWN)
        side.ball((0.07, 0.96, 0.965), (0.02, 0.018, 0.017), sides=6, rings=3, slot=EYE)
        side.ball((0.075, 0.973, 0.966), (0.012, 0.012, 0.012), sides=4, rings=2, slot=DARK)
        side.ball((0.098, 0.79, 1.01), (0.045, 0.022, 0.062), sides=6, rings=4, slot=BROWN)
        head.add(side.mirror())

    front = Shape(coarse)
    x, y, top = SHOULDER
    front.tube([at(y + 0.02, top + 0.06, 0.085, 0.14, 0.13, x=x), at(y, 0.52, 0.07, 0.095, 0.09, x=x + 0.005), at(y - 0.01, 0.35, 0.05, 0.056, 0.056, x=x + 0.01)],
               sides=7, start='cone', end='dome', far=(3, None), slot=TAWNY)
    fore = Shape(coarse)
    x, y, top = ELBOW
    fore.tube([at(y - 0.01, top, 0.049, 0.055, 0.055, x=x), at(y, 0.16, 0.04, 0.043, 0.043, x=x), at(y + 0.01, 0.06, 0.05, 0.055, 0.048, x=x), at(y + 0.05, 0.035, 0.056, 0.034, 0.034, x=x)],
              sides=6, start='dome', end=('dome', 0.045), far=(3, [0, 3]), slot=lambda u, angle, p: CREAM if u > 1.6 else TAWNY)
    hind = Shape(coarse)
    x, y, top = HIP
    hind.tube([at(y - 0.02, top + 0.05, 0.08, 0.15, 0.15, x=x), at(y + 0.02, 0.56, 0.074, 0.12, 0.115, x=x + 0.005), at(y - 0.03, 0.43, 0.054, 0.066, 0.07, x=x + 0.01), at(y - 0.1, 0.33, 0.04, 0.044, 0.05, x=x + 0.01)],
              sides=7, start='cone', end='dome', far=(3, [0, 1, 3]), slot=TAWNY)
    shank = Shape(coarse)
    x, y, top = HOCK
    shank.tube([at(y, top, 0.04, 0.044, 0.05, x=x), at(y + 0.03, 0.17, 0.036, 0.038, 0.038, x=x), at(y + 0.05, 0.06, 0.048, 0.054, 0.046, x=x), at(y + 0.09, 0.034, 0.054, 0.032, 0.033, x=x)],
               sides=6, start='dome', end=('dome', 0.045), far=(3, [0, 3]), slot=lambda u, angle, p: CREAM if u > 1.6 else TAWNY)

    tail = Shape(coarse)
    tail.tube([at(-0.64, 0.8, 0.07), at(-0.8, 0.72, 0.056), at(-0.94, 0.55, 0.05), at(-1.05, 0.37, 0.047)], sides=6, start='cone', end='dome', far=(3, [0, 3]), slot=TAWNY)
    tip = Shape(coarse)
    tip.tube([at(-1.05, 0.37, 0.047), at(-1.16, 0.24, 0.048), at(-1.32, 0.19, 0.05), at(-1.47, 0.24, 0.048), at(-1.54, 0.32, 0.034)], sides=6, start='dome', end='dome', far=(3, [0, 2, 4]),
             slot=lambda u, angle, p: BROWN if u > 2 else TAWNY)
    return {'body': body, 'head': head, 'leg.fr': front, 'leg.fr.low': fore, 'leg.rr': hind, 'leg.rr.low': shank, 'tail': tail, 'tail.tip': tip}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shadow=(0.4, 0.66, 0.14),
         parents={'leg.fr.low': 'leg.fr', 'leg.rr.low': 'leg.rr', 'leg.fl.low': 'leg.fl', 'leg.rl.low': 'leg.rl', 'tail.tip': 'tail'},
         copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr', 'leg.fl.low': 'leg.fr.low', 'leg.rl.low': 'leg.rr.low'},
         origins={'head': NECK, 'leg.fr': SHOULDER, 'leg.fl': left(SHOULDER), 'leg.fr.low': ELBOW, 'leg.fl.low': left(ELBOW),
                  'leg.rr': HIP, 'leg.rl': left(HIP), 'leg.rr.low': HOCK, 'leg.rl.low': left(HOCK), 'tail': TAIL, 'tail.tip': TIP})
