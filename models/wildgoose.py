# A grey goose on its way south: a long body, grey-brown above and pale below, a long neck stretched out before it with an orange
# bill, a white band over its tail and wings with pale fronts. Seven of them fly in a V high over the valley.
#
# Traced from photographs of five in flight from the side and from below (iNaturalist, under open licences): its neck and head are
# as long as its body; each wing is as long as the body with the neck, and bent at the wrist. Larger than life (2.6 m from tip to
# tip); it flies at 0.6 m here.
#
# Its nodes: body, neck, wing.r and wing.l out to the wrist with hand.r and hand.l.
#
#   Blender -b --factory-startup -P models/wildgoose.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.forms import Shape, at
from kit.small import flyer
from kit.swamp.birds import feathers, wing_pair

COLOURS = ['#8a8172', '#d8d1c1', '#6f6759', '#a9a69f', '#4b463e', '#e58a3a', '#f3f0e6', '#28241f', '#7a7062']
BACK, BELLY, NECKS, FRONT, QUILL, ORANGE, WHITE, DARK, COVERT = range(9)

HIGH = 0.6
NECK = (0, 0.42, HIGH + 0.02)
SHOULDER = (0.13, 0.24, HIGH + 0.07)
WRIST = (0.5, 0.38, HIGH + 0.1)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.58, z + 0.03, 0.05, 0.035), at(-0.4, z + 0.01, 0.13, 0.09, 0.12), at(-0.05, z, 0.195, 0.145, 0.18), at(0.28, z, 0.18, 0.135, 0.165), at(0.5, z + 0.02, 0.09)],
              sides=8, sub=1, start='cone', end='cone', far=(5, [0, 2, 4]), slot=lambda u, angle, p: WHITE if u < 1.05 else BELLY if angle > 110 else BACK)
    feathers(body, [[(-0.06, -0.5, z + 0.04), (0.06, -0.5, z + 0.04)], [(-0.15, -0.68, z + 0.035), (0.15, -0.68, z + 0.035)]], [QUILL], thick=0.008)
    neck = Shape(coarse)
    neck.tube([at(0.36, z + 0.015, 0.11), at(0.58, z + 0.045, 0.068), at(0.92, z + 0.06, 0.052)], sides=6, sub=1, start='cone', end='dome', far=(3, [0, 2]), slot=NECKS)
    neck.tube([at(0.86, z + 0.065, 0.05), at(0.97, z + 0.08, 0.074, 0.062), at(1.06, z + 0.07, 0.05, 0.045)], sides=6, start='dome', end='cone', far=(3, [0, 2]), slot=NECKS)
    neck.tube([at(1.05, z + 0.072, 0.043, 0.04), at(1.19, z + 0.045, 0.02, 0.012)], sides=5, start='flat', end='flat', far=(3, None), slot=ORANGE)
    if not coarse:
        neck.add(Shape().ball((0.06, 0.995, z + 0.095), (0.012, 0.014, 0.014), sides=5, rings=2, slot=DARK).mirror())
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, (1.3, 0.0), 0.42, [FRONT, COVERT, QUILL], [FRONT, QUILL], bow=0.05, fingers=2, below=[FRONT, BELLY, QUILL], hand_below=[FRONT, QUILL])
    return {'body': body, 'neck': neck, 'wing.r': wing, 'hand.r': hand}


flyer(__file__, COLOURS, build, shoulder=SHOULDER, wrist=WRIST, origins={'neck': NECK}, reach=0.25)
