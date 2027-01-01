# A kingfisher: a great head with a dagger of a bill, orange below and on its cheeks, blue-green wings and crown, a stripe of bright blue down
# its back, a white throat and a white patch on its neck, and red feet. It sits on a branch over the water and darts along it.
#
# Traced from photographs of one on a log, one from behind and several in flight (iNaturalist, under open licences): the head with its
# bill is as long as the rest of it; the wings are short and broad, each as long as its body. Twice as large as life and more, or
# nobody would see it. It flies at 0.4 m here, and sits with its body tipped up and its feet 0.125 m under its middle.
#
# Its nodes: body, head, wing.r and wing.l out to the wrist with hand.r and hand.l, and fold and feet, which it sits with.
#
#   Blender -b --factory-startup -P models/kingfisher.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.forms import Shape, at
from kit.small import eyes, flyer
from kit.swamp.birds import feathers, wing_pair

COLOURS = ['#1f7f9c', '#39b6e0', '#dd7a2c', '#f2ecdc', '#262220', '#15607c', '#cf4a30', '#2a93ad']
TEAL, BRIGHT, ORANGE, WHITE, BILL, DARK, RED, SPARK = range(8)

HIGH = 0.4
NECK = (0, 0.1, HIGH + 0.015)
SHOULDER = (0.055, 0.07, HIGH + 0.025)
WRIST = (0.13, 0.11, HIGH + 0.035)
HIP = (0, -0.03, HIGH - 0.05)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.17, z + 0.005, 0.025, 0.018), at(-0.1, z, 0.058, 0.045, 0.05), at(0.0, z - 0.004, 0.08, 0.06, 0.075), at(0.09, z + 0.005, 0.072, 0.06, 0.066), at(0.14, z + 0.012, 0.05)],
              sides=8, sub=1, start='cone', end='cone', far=(4, [0, 2, 4]), slot=lambda u, angle, p: BRIGHT if angle < 40 else TEAL if angle < 68 else ORANGE)
    feathers(body, [[(-0.022, -0.14, z + 0.01), (0.022, -0.14, z + 0.01)], [(-0.035, -0.26, z + 0.006), (0.035, -0.26, z + 0.006)]], [DARK], thick=0.005)
    head = Shape(coarse)
    head.tube([at(0.06, z + 0.01, 0.062), at(0.13, z + 0.028, 0.076, 0.068), at(0.2, z + 0.026, 0.06, 0.05), at(0.235, z + 0.016, 0.03, 0.026)],
              sides=10, sub=1, start='cone', end='dome', far=(4, [0, 1, 3]), slot=lambda u, angle, p: SPARK if angle < 74 else ORANGE if angle < 118 and u > 1.1 else WHITE)
    head.tube([at(0.22, z + 0.018, 0.02, 0.018), at(0.31, z + 0.014, 0.013, 0.012), at(0.405, z + 0.008, 0.002)], sides=5, start='cone', end='point', far=(3, None), slot=BILL)
    if not coarse:
        eyes(head, (0.056, 0.19, z + 0.036), (0.01, 0.013, 0.013), BILL)
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, (0.3, -0.02), 0.13, [SPARK, TEAL, DARK], [TEAL, DARK], bow=0.02, fingers=2, below=[ORANGE, WHITE, DARK], hand_below=[ORANGE, DARK])
    fold = Shape(coarse)
    fold.tube([at(0.09, z + 0.012, 0.018, 0.03, x=0.06), at(0.0, z + 0.014, 0.022, 0.046, x=0.068), at(-0.1, z + 0.012, 0.014, 0.028, x=0.046), at(-0.19, z + 0.01, 0.004, 0.006, x=0.018)],
              sides=5, start='dome', end='point', far=(3, [0, 1, 3]), slot=lambda u, angle, p: DARK if u > 1.6 else TEAL)
    fold.mirror()
    feet = Shape(coarse)
    if not coarse:
        feet.tube([at(-0.03, z - 0.045, 0.012, x=0.025), at(-0.028, z - 0.115, 0.009, x=0.027)], sides=4, start='cone', end='flat', side=(1, 0, 0), slot=RED)
        for dx in (-0.012, 0.012):
            feet.tube([at(-0.05, z - 0.116, 0.007, x=0.027), at(0.018, z - 0.117, 0.005, x=0.027 + dx)], sides=4, start='cone', end='point', slot=RED)
        feet.mirror()
    shapes = {'body': body, 'head': head, 'wing.r': wing, 'hand.r': hand}
    return shapes if coarse else {**shapes, 'fold': fold, 'feet': feet}


flyer(__file__, COLOURS, build, shoulder=SHOULDER, wrist=WRIST, origins={'head': NECK, 'fold': (0, 0.03, HIGH), 'feet': HIP}, reach=0.1)
