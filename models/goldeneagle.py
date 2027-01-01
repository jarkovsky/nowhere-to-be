# A golden eagle on the wing: dark brown, its nape and crown gold, long broad wings with a pale bar over them, each ending in five
# fingers, a tail as long as its wing is broad, paler at its root, and a hooked bill, yellow where it meets the face. The same bird
# with a pale head and a white tail is the sea eagle (see `eagle` in src/world/soaring.js).
#
# Traced from photographs of two flying over snow and of another from below (iNaturalist, under open licences): from tip to tip it
# is two and a half times as long as from bill to tail, its wing a quarter as broad as it is long. Twice as large as life; it
# flies at 1.2 m here.
#
# Its nodes: body, head, tail, wing.r and wing.l out to the wrist with hand.r and hand.l.
#
#   Blender -b --factory-startup -P models/goldeneagle.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.forms import Shape, at
from kit.small import eyes, flyer
from kit.swamp.birds import feathers, wing_pair

COLOURS = ['#5e4632', '#473526', '#37291e', '#b0864c', '#7d5c3c', '#8c7860', '#4a382a', '#e0b649', '#33343a', '#e8b24a', '#15120f', '#8a6c4a', '#6d5138']
BROWN, DARK, FINGER, GOLD, CROWN, ROOT, BAND, CERE, BILL, IRIS, BLACK, BAR, BREAST = range(13)

HIGH = 1.2
NECK = (0, 0.5, HIGH + 0.03)
TAIL = (0, -0.52, HIGH)
SHOULDER = (0.15, 0.3, HIGH + 0.06)
WRIST = (0.92, 0.46, HIGH + 0.09)
WINGTIP = (2.15, 0.06)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.6, z, 0.08, 0.05), at(-0.4, z - 0.01, 0.15, 0.1, 0.13), at(-0.05, z - 0.01, 0.215, 0.15, 0.19), at(0.28, z, 0.215, 0.15, 0.18), at(0.48, z + 0.02, 0.155, 0.125, 0.135), at(0.58, z + 0.03, 0.11)],
              sides=10, sub=2, start='cone', end='cone', far=(5, [0, 2, 3, 5]), slot=lambda u, angle, p: BROWN if angle < 92 else BREAST)
    head = Shape(coarse)
    head.tube([at(0.44, z + 0.02, 0.14, 0.115, 0.125), at(0.6, z + 0.05, 0.125, 0.1, 0.105), at(0.74, z + 0.055, 0.112, 0.088, 0.088), at(0.83, z + 0.04, 0.07, 0.056, 0.06)],
              sides=10, sub=1, start='cone', end='dome', far=(4, [0, 1, 3]), slot=lambda u, angle, p: GOLD if angle < 96 and u < 2.1 else CROWN)
    head.tube([at(0.8, z + 0.045, 0.054, 0.048), at(0.875, z + 0.04, 0.043, 0.042)], sides=6, start='flat', end='flat', slot=CERE)
    head.tube([at(0.87, z + 0.04, 0.041, 0.04), at(0.945, z + 0.022, 0.025, 0.03), at(0.965, z - 0.06, 0.006)], sides=6, start='flat', end='point', slot=BILL, far=(3, None))
    if not coarse:
        eyes(head, (0.085, 0.755, z + 0.075), (0.02, 0.026, 0.024), IRIS)
        eyes(head, (0.094, 0.759, z + 0.076), (0.016, 0.017, 0.016), BLACK)
    tail = Shape(coarse)
    feathers(tail, [
        [(0.0, -0.48, z + 0.02), (0.06, -0.48, z + 0.015), (0.11, -0.48, z)],
        [(0.0, -0.78, z + 0.016), (0.13, -0.775, z + 0.01), (0.25, -0.75, z - 0.006)],
        [(0.0, -1.0, z + 0.012), (0.17, -0.99, z + 0.006), (0.33, -0.945, z - 0.012)],
        [(0.0, -1.12, z + 0.008), (0.17, -1.1, z), (0.34, -1.04, z - 0.016)],
    ], [ROOT, ROOT, BAND], thick=0.016)
    tail.mirror()
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, WINGTIP, 0.62, [BROWN, BAR, DARK], [DARK, FINGER], bow=0.09, fingers=5, below=[BREAST, BROWN, DARK], hand_below=[DARK, FINGER])
    return {'body': body, 'head': head, 'tail': tail, 'wing.r': wing, 'hand.r': hand}


flyer(__file__, COLOURS, build, shoulder=SHOULDER, wrist=WRIST, origins={'head': NECK, 'tail': TAIL}, reach=0.35)
