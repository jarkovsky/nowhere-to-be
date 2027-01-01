# A cormorant: a long black body with a bronze sheen on its wings, a snake of a neck, a hooked grey bill with yellow skin and a white
# cheek behind it, a stiff wedge of a tail and black webbed feet. It stands on a dead tree and holds its wings out to dry, flies with its
# neck stretched out, and swims low with its neck up.
#
# Traced from photographs of one drying its wings on a post, one on a rock and one in flight from below (iNaturalist, under open
# licences): the neck with the head is as long as the body; spread, each wing is as long as the two; the tail half as long as the body.
# Larger than life (1.75 m from bill to tail). It flies at 0.6 m here, and stands with its body tipped up.
#
# Its nodes: body, neck and on it head, wing.r and wing.l out to the wrist with hand.r and hand.l, and fold and feet, which it
# stands with. Its neck is straight out before it here.
#
#   Blender -b --factory-startup -P models/cormorant.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.forms import Shape, at
from kit.small import eyes, flyer
from kit.swamp.birds import feathers, wing_pair

COLOURS = ['#25282c', '#4a4234', '#1b1c1e', '#e8e3d4', '#6a655c', '#dfae3c', '#3fa68c', '#33363a']
BLACK, BRONZE, QUILL, WHITE, BILL, YELLOW, EYE, SHEEN = range(8)

HIGH = 0.6
NECK = (0, 0.33, HIGH + 0.02)
HEAD = (0, 0.74, HIGH + 0.03)
SHOULDER = (0.1, 0.24, HIGH + 0.05)
WRIST = (0.44, 0.36, HIGH + 0.07)
HIP = (0, -0.26, HIGH - 0.08)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.46, z, 0.06, 0.04), at(-0.3, z - 0.01, 0.12, 0.09, 0.11), at(0.0, z - 0.015, 0.155, 0.115, 0.145), at(0.24, z, 0.135, 0.105, 0.12), at(0.38, z + 0.02, 0.075)],
              sides=9, sub=1, start='cone', end='cone', far=(5, [0, 2, 4]), slot=lambda u, angle, p: BRONZE if angle < 42 and u > 1 else BLACK)
    feathers(body, [[(-0.05, -0.42, z + 0.01), (0.05, -0.42, z + 0.01)], [(-0.11, -0.78, z), (0.11, -0.78, z)]], [QUILL], thick=0.01)
    neck = Shape(coarse)
    neck.tube([at(0.27, z + 0.01, 0.095), at(0.42, z + 0.025, 0.066), at(0.6, z + 0.03, 0.05), at(0.76, z + 0.03, 0.05)], sides=7, sub=1, start='cone', end='dome', far=(3, [0, 3]), slot=SHEEN)
    head = Shape(coarse)
    head.tube([at(0.7, z + 0.03, 0.05), at(0.8, z + 0.045, 0.062, 0.056), at(0.89, z + 0.035, 0.038, 0.034)], sides=7, sub=1, start='dome', end='cone', far=(3, [0, 2]), slot=lambda u, angle, p: WHITE if angle > 104 and u > 0.8 else BLACK)
    head.tube([at(0.865, z + 0.03, 0.032, 0.028), at(0.91, z + 0.027, 0.025, 0.022)], sides=5, start='flat', end='flat', slot=YELLOW)
    head.tube([at(0.905, z + 0.03, 0.021, 0.018), at(1.02, z + 0.024, 0.012, 0.014), at(1.035, z - 0.008, 0.003)], sides=5, start='flat', end='point', far=(3, None), slot=BILL)
    if not coarse:
        eyes(head, (0.05, 0.84, z + 0.055), (0.01, 0.012, 0.012), EYE, sides=5)
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, (1.08, 0.04), 0.34, [BRONZE, BRONZE, QUILL], [BRONZE, QUILL], bow=0.05, fingers=4, below=[BLACK, BLACK, QUILL], hand_below=[BLACK, QUILL])
    fold = Shape(coarse)
    fold.tube([at(0.27, z + 0.02, 0.035, 0.05, x=0.105), at(0.05, z + 0.025, 0.045, 0.1, x=0.13), at(-0.25, z + 0.03, 0.03, 0.07, x=0.095), at(-0.5, z + 0.03, 0.008, 0.012, x=0.03)],
              sides=6, start='dome', end='point', far=(3, [0, 1, 3]), slot=lambda u, angle, p: QUILL if u > 1.8 else BRONZE)
    fold.mirror()
    feet = Shape(coarse)
    if not coarse:
        feet.tube([at(-0.26, z - 0.06, 0.04, x=0.07), at(-0.25, z - 0.17, 0.022, x=0.075), at(-0.24, z - 0.24, 0.02, x=0.075)], sides=5, start='cone', end='flat', side=(1, 0, 0), slot=QUILL)
        feathers(feet, [[(0.06, -0.27, z - 0.238), (0.09, -0.27, z - 0.238)], [(0.015, -0.1, z - 0.243), (0.14, -0.1, z - 0.243)]], [QUILL], thick=0.008)
        feet.mirror()
    shapes = {'body': body, 'neck': neck, 'head': head, 'wing.r': wing, 'hand.r': hand}
    return shapes if coarse else {**shapes, 'fold': fold, 'feet': feet}


flyer(__file__, COLOURS, build, shoulder=SHOULDER, wrist=WRIST, parents={'head': 'neck'}, origins={'neck': NECK, 'head': HEAD, 'fold': (0, 0.1, HIGH), 'feet': HIP})
