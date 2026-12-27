# An alligator lying on its belly: a broad flat head with a rounded snout, eyes and nostrils standing up
# out of it, two rows of low keels down its back that run together into one on the tail, legs spread to
# either side. Its tail bends in three parts, and its legs swing at the shoulder and the hip.
#   Blender -b --factory-startup -P models/alligator.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

from mathutils import Vector

COLOURS = ['#54523f', '#3c3b2f', '#7d7759', '#d6cba2', '#c9a43c', '#191712', '#625f49']
HIDE, KEEL, FLANK, BELLY, EYE, DARK, SNOUT = range(7)

HEAD = (0, 0.94, 0.27)
TAIL = (0, -0.74, 0.25)
TAIL2 = (0, -1.42, 0.2)
TAIL3 = (0, -2.08, 0.16)
ARM = (0.27, 0.62, 0.22)
THIGH = (0.25, -0.58, 0.23)


def keel(shape, x, y, z, long, wide, high, lean=0.0):
    """One horny keel on the hide with its foot sunk in it: a low ridge that is highest towards the back."""
    base = len(shape.points)
    shape.points += [Vector(p) for p in (
        (x - wide, y - long * 0.42, z - 0.025), (x + wide, y - long * 0.42, z - 0.025), (x, y + long * 0.58, z - 0.025), (x + lean, y - long * 0.36, z + high),
    )]
    for face in ((0, 1, 3), (1, 2, 3), (2, 0, 3), (0, 2, 1)):
        shape.faces.append(tuple(base + i for i in face))
        shape.slots.append(KEEL)


def hide(low, high=70):
    """The colours round it: dark on top, paler down its sides and cream below."""
    return lambda u, angle, p: BELLY if angle > low else FLANK if angle > high else HIDE


def leg(coarse, stations, foot, toes):
    """A leg through `stations`, and its foot from `foot` on, `toes` long."""
    made = Shape(coarse)
    made.tube(stations, sides=5, start='cone', end='dome', far=(3, None), slot=HIDE)
    if not coarse:
        # A broad webbed foot, lying flat.
        x, y = foot
        made.tube([at(y - 0.03, 0.045, 0.036, 0.022, x=x), at(y + toes, 0.014, 0.085, 0.01, x=x + 0.03)], sides=4, start='flat', end='flat', slot=KEEL)
    return made


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.86, 0.25, 0.17), at(-0.72, 0.25, 0.215, 0.18, 0.19, n=2.4), at(-0.35, 0.265, 0.325, 0.205, 0.235, n=2.5), at(0.1, 0.265, 0.36, 0.21, 0.245, n=2.5),
        at(0.5, 0.265, 0.31, 0.2, 0.225, n=2.5), at(0.78, 0.275, 0.235, 0.17, 0.19, n=2.3), at(1.02, 0.27, 0.215, 0.14, 0.16, n=2.2),
    ], sides=8, start='cone', end='cone', way=(0, 1, 0), far=(4, [0, 1, 3, 6]), slot=hide(120))

    head = Shape(coarse)
    head.tube([
        at(0.9, 0.29, 0.2, 0.12, 0.1, n=2.2), at(1.1, 0.29, 0.262, 0.13, 0.1, n=2.5), at(1.3, 0.285, 0.25, 0.125, 0.09, n=2.6), at(1.45, 0.265, 0.2, 0.085, 0.07, n=2.6),
        at(1.68, 0.245, 0.175, 0.058, 0.055, n=2.7), at(1.95, 0.24, 0.182, 0.062, 0.05, n=2.6), at(2.08, 0.235, 0.13, 0.05, 0.045, n=2.3),
    ], sides=8, start='cone', end=('dome', 0.05), way=(0, 1, 0), far=(4, [0, 1, 6]),
        slot=lambda u, angle, p: BELLY if angle > 126 else FLANK if angle > 80 and u < 3.5 else SNOUT if u > 3 else HIDE)
    # The lower jaw, pale, a little narrower than the upper.
    head.tube([
        at(0.95, 0.2, 0.18, 0.09, 0.09), at(1.2, 0.185, 0.235, 0.08, 0.085, n=2.4), at(1.5, 0.175, 0.17, 0.055, 0.065, n=2.5), at(1.92, 0.18, 0.15, 0.04, 0.05, n=2.5), at(2.03, 0.185, 0.1, 0.03, 0.035),
    ], sides=6, start='cone', end=('dome', 0.04), way=(0, 1, 0), far=(3, [0, 2, 4]), slot=lambda u, angle, p: FLANK if angle < 100 else BELLY)
    if not coarse:
        side = Shape()
        side.ball((0.115, 1.35, 0.4), (0.062, 0.1, 0.055), sides=4, rings=3, slot=HIDE)
        side.ball((0.153, 1.37, 0.415), (0.034, 0.045, 0.034), sides=5, rings=3, slot=EYE)
        side.ball((0.18, 1.372, 0.416), (0.012, 0.012, 0.028), sides=4, rings=2, slot=DARK)
        side.ball((0.052, 2.02, 0.29), (0.04, 0.055, 0.03), sides=4, rings=2, slot=KEEL)
        head.add(side.mirror())

    tail, second, third = Shape(coarse), Shape(coarse), Shape(coarse)
    if coarse:
        # Far away it is all one, down to its tip.
        tail.tube([at(-0.66, 0.25, 0.19, 0.165, 0.175), at(-1.42, 0.2, 0.118, 0.15, 0.145), at(-2.82, 0.1, 0.004)], sides=4, start='cone', end='point', way=(0, 1, 0), slot=HIDE)
        front = leg(coarse, [at(0.58, 0.22, 0.09, 0.1, x=0.25), at(0.52, 0.12, 0.07, 0.07, x=0.48), at(0.68, 0.03, 0.06, 0.03, x=0.55)], None, 0)
        hind = leg(coarse, [at(-0.56, 0.23, 0.1, 0.13, x=0.25), at(-0.5, 0.13, 0.08, 0.08, x=0.52), at(-0.64, 0.03, 0.06, 0.03, x=0.56)], None, 0)
        return {'body': body, 'head': head, 'tail': tail, 'leg.fr': front, 'leg.fl': Shape(coarse).add(front).mirror_only(), 'leg.rr': hind, 'leg.rl': Shape(coarse).add(hind).mirror_only()}
    tail.tube([at(-0.66, 0.25, 0.19, 0.165, 0.175), at(-0.8, 0.25, 0.2, 0.175, 0.185, n=2.3), at(-1.12, 0.225, 0.155, 0.16, 0.165, n=2.2), at(-1.42, 0.2, 0.118, 0.15, 0.145)],
              sides=8, start='cone', end='dome', way=(0, 1, 0), slot=lambda u, angle, p: FLANK if angle > 100 else HIDE)
    second.tube([at(-1.4, 0.2, 0.112, 0.148, 0.142), at(-1.75, 0.175, 0.08, 0.13, 0.12), at(-2.08, 0.155, 0.056, 0.115, 0.1)],
                sides=6, start='dome', end='dome', way=(0, 1, 0), slot=HIDE)
    third.tube([at(-2.06, 0.155, 0.052, 0.112, 0.098), at(-2.4, 0.135, 0.032, 0.095, 0.075), at(-2.66, 0.115, 0.018, 0.06, 0.045), at(-2.82, 0.1, 0.004)],
               sides=6, start='dome', end='point', way=(0, 1, 0), slot=HIDE)
    for k in range(5):
        for x in (-0.095, 0.095):
            keel(body, x * (1 if k else 0.8), 0.66 - k * 0.3, 0.47 - (0.02 if k in (0, 4) else 0), 0.27, 0.052, 0.036)
    for k in range(2):
        for x in (-0.075, 0.075):
            keel(tail, x * (1 - 0.2 * k), -0.9 - k * 0.28, 0.4 - k * 0.028, 0.24, 0.034, 0.05, lean=x * 0.3)
    for k in range(3):
        keel(second, 0, -1.52 - k * 0.21, 0.33 - k * 0.022, 0.19, 0.02, 0.072)
    for k in range(2):
        keel(third, 0, -2.17 - k * 0.21, 0.255 - k * 0.03, 0.19, 0.015, 0.064 - k * 0.012)

    front = leg(coarse, [at(0.6, 0.23, 0.09, 0.1, x=0.22), at(0.54, 0.2, 0.075, 0.08, x=0.4), at(0.64, 0.055, 0.05, 0.04, x=0.53)],
                (0.53, 0.64), 0.16)
    hind = leg(coarse, [at(-0.6, 0.24, 0.1, 0.13, x=0.2), at(-0.5, 0.21, 0.095, 0.11, x=0.42), at(-0.5, 0.15, 0.075, 0.08, x=0.52), at(-0.7, 0.06, 0.05, 0.045, x=0.54)],
               (0.55, -0.66), 0.2)
    return {
        'body': body, 'head': head, 'tail': tail, 'tail.mid': second, 'tail.tip': third,
        'leg.fr': front, 'leg.fl': Shape(coarse).add(front).mirror_only(), 'leg.rr': hind, 'leg.rl': Shape(coarse).add(hind).mirror_only(),
    }


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', parents={'tail.mid': 'tail', 'tail.tip': 'tail.mid'},
         origins={'head': HEAD, 'tail': TAIL, 'tail.mid': TAIL2, 'tail.tip': TAIL3, 'leg.fr': ARM, 'leg.fl': left(ARM), 'leg.rr': THIGH, 'leg.rl': left(THIGH)},
         shade={one: dict(reach=0.3) for one in ('body', 'head', 'tail', 'tail.mid', 'tail.tip', 'leg.fr', 'leg.fl', 'leg.rr', 'leg.rl')})
