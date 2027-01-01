# A peregrine falcon, flying and sitting: slate above and barred below, a dark hood with a moustache down its cheek, a
# yellow ring at its bill and its eye and yellow feet, and long wings drawn out to one point.
#
# Traced from photographs of one gliding overhead and of another on a post (iNaturalist, under open licences): from wing
# tip to wing tip it is two and a third times as long as from bill to tail, each wing half as deep as it is long from the
# body to the wrist; sitting, its wing tips reach the end of its tail. Larger than life. It flies at 1 m here; it sits
# with its body tipped up and its feet straight down.
#
# Its nodes: body, head, tail, wing.r and wing.l out to the wrist with hand.r and hand.l, which it flies with, and fold
# (both wings folded) and feet, which it sits with.
#
#   Blender -b --factory-startup -P models/falcon.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes
from kit.swamp.birds import feathers, left, wing_pair

COLOURS = ['#566070', '#3d4551', '#ece4d4', '#a89f92', '#262a32', '#e8b63a', '#15151a', '#9aa2ab', '#c9c0b1']
SLATE, DEEP, CREAM, BAR, HOOD, YELLOW, DARK, PALE, UNDER = range(9)

HIGH = 1.0
NECK = (0, 0.25, HIGH + 0.02)
TAIL = (0, -0.3, HIGH)
SHOULDER = (0.08, 0.15, HIGH + 0.04)
WRIST = (0.46, 0.27, HIGH + 0.05)
WINGTIP = (1.12, -0.2)
HIP = (0, -0.06, HIGH - 0.06)


def coat(u, angle, p):
    if angle < 74:
        return SLATE
    # White on the breast, and barred across from there to the tail.
    return CREAM if u > 2.9 or int(u * 3) % 2 else BAR


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.36, z, 0.045, 0.035), at(-0.24, z - 0.005, 0.085, 0.06, 0.075), at(-0.06, z - 0.01, 0.125, 0.09, 0.115), at(0.12, z, 0.132, 0.095, 0.115), at(0.24, z + 0.015, 0.1, 0.08, 0.09), at(0.3, z + 0.02, 0.07)],
              sides=10, sub=3, start='cone', end='cone', far=(5, [0, 2, 3, 5]), slot=coat)

    head = Shape(coarse)
    head.tube([at(0.22, z + 0.018, 0.085, 0.075, 0.08), at(0.33, z + 0.035, 0.088, 0.076, 0.074), at(0.41, z + 0.035, 0.074, 0.06, 0.06), at(0.46, z + 0.025, 0.045, 0.036, 0.04)],
              sides=10, sub=2, start='cone', end='dome', far=(4, [0, 1, 3]), slot=lambda u, angle, p: HOOD if angle < 92 or 1.1 < u < 1.75 and angle < 132 else CREAM)
    head.tube([at(0.445, z + 0.03, 0.034, 0.03), at(0.478, z + 0.026, 0.028, 0.026)], sides=6, start='flat', end='flat', slot=YELLOW)
    head.tube([at(0.475, z + 0.025, 0.027, 0.025), at(0.515, z + 0.014, 0.017, 0.02), at(0.522, z - 0.024, 0.004)], sides=6, start='flat', end='point', slot=DARK, far=(3, None))
    if not coarse:
        eyes(head, (0.067, 0.395, z + 0.052), (0.014, 0.024, 0.024), YELLOW, sides=7)
        eyes(head, (0.073, 0.398, z + 0.053), (0.013, 0.017, 0.017), DARK)

    tail = Shape(coarse)
    feathers(tail, [
        [(0.0, -0.28, z + 0.012), (0.035, -0.28, z + 0.01), (0.06, -0.28, z + 0.004)],
        [(0.0, -0.5, z + 0.01), (0.055, -0.5, z + 0.006), (0.1, -0.49, z)],
        [(0.0, -0.64, z + 0.008), (0.065, -0.635, z + 0.004), (0.122, -0.615, z - 0.004)],
        [(0.0, -0.7, z + 0.006), (0.07, -0.692, z + 0.002), (0.128, -0.665, z - 0.006)],
    ], [SLATE, DEEP, PALE], thick=0.012, below=[BAR, DEEP, CREAM])
    tail.mirror()

    wing, hand = wing_pair(coarse, SHOULDER, WRIST, WINGTIP, 0.29, [SLATE, SLATE, DEEP], [DEEP, DEEP], bow=0.04, fingers=2, below=[CREAM, UNDER, BAR], hand_below=[UNDER, BAR])

    fold = Shape(coarse)
    # Folded along its back, the long tips crossing over its tail.
    fold.tube([at(0.19, z + 0.02, 0.03, 0.04, x=0.098), at(0.1, z + 0.025, 0.045, 0.085, x=0.115), at(-0.14, z + 0.025, 0.04, 0.085, x=0.105), at(-0.42, z + 0.03, 0.022, 0.05, x=0.06), at(-0.66, z + 0.03, 0.008, 0.012, x=0.014)],
              sides=6, sub=2, start='dome', end='point', slot=lambda u, angle, p: DEEP if u > 2.2 else SLATE, far=(4, [0, 2, 4]))
    fold.mirror()

    feet = Shape(coarse)
    if not coarse:
        # Feathered thighs, and short yellow shanks with four toes each.
        feet.tube([at(-0.05, z - 0.03, 0.052, x=0.055), at(-0.045, z - 0.14, 0.04, x=0.055), at(-0.04, z - 0.2, 0.02, x=0.055)], sides=6, start='cone', end='cone', side=(1, 0, 0), slot=CREAM)
        feet.tube([at(-0.04, z - 0.17, 0.017, x=0.055), at(-0.04, z - 0.27, 0.016, x=0.055)], sides=5, start='cone', end='cone', side=(1, 0, 0), slot=YELLOW)
        for x, y in ((0.03, 0.05), (0.06, 0.058), (0.09, 0.045), (0.052, -0.1)):
            feet.tube([at(-0.04, z - 0.265, 0.014, x=0.055), at(y - 0.005, z - 0.277, 0.011, x=x), at(y + (0.018 if y > 0 else -0.018), z - 0.285, 0.003, x=x)], sides=4, start='cone', end='point', slot=lambda u, angle, p: DARK if u > 1 else YELLOW)
        feet.mirror()
    shapes = {
        'body': body, 'head': head, 'tail': tail, 'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(),
        'hand.r': hand, 'hand.l': Shape(coarse).add(hand).mirror_only(),
    }
    return shapes if coarse else {**shapes, 'fold': fold, 'feet': feet}


assemble(__file__, COLOURS, build, kind='alone', parents={'hand.r': 'wing.r', 'hand.l': 'wing.l'},
         origins={'head': NECK, 'tail': TAIL, 'fold': (0, 0.1, HIGH), 'feet': HIP, 'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'hand.r': WRIST, 'hand.l': left(WRIST)},
         shade={one: dict(reach=0.2, floor=False) for one in ('body', 'head', 'tail', 'fold', 'feet', 'wing.r', 'wing.l', 'hand.r', 'hand.l')})
