# A herring gull, gliding and sitting: white, with a grey back and grey wings that end in black with a white spot, a yellow bill with a red
# spot, and pink legs. They follow a plough, glide along the beach and stand about the quays, several at a time.
#
# Traced from photographs of two in the air, of one from behind and of three standing (iNaturalist, under open licences): each wing is
# as long as the bird from bill to tail and a quarter as broad; sitting, the black tips reach past its tail. Larger than life (1.9 m
# from tip to tip). It flies at 0.5 m here, and stands with its feet 0.29 m under its middle.
#
# Its nodes: body, head, wing.r and wing.l out to the wrist with hand.r and hand.l, which it flies with, and fold and feet, which it
# stands with.
#
#   Blender -b --factory-startup -P models/gull.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.forms import Shape, at
from kit.small import eyes, flyer
from kit.swamp.birds import feathers, wing_pair

COLOURS = ['#f6f4ee', '#a4abb1', '#24272b', '#eec04a', '#c9442e', '#e0a396', '#8d959c', '#dfe2e2']
WHITE, GREY, BLACK, BILL, RED, PINK, EDGE, SHADE = range(8)

HIGH = 0.5
NECK = (0, 0.2, HIGH + 0.03)
SHOULDER = (0.07, 0.12, HIGH + 0.04)
WRIST = (0.36, 0.23, HIGH + 0.07)
HIP = (0, -0.03, HIGH - 0.08)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.34, z + 0.02, 0.03, 0.02), at(-0.2, z, 0.085, 0.06, 0.075), at(0.02, z - 0.005, 0.12, 0.085, 0.105), at(0.18, z + 0.01, 0.1, 0.08, 0.09), at(0.26, z + 0.03, 0.06)],
              sides=8, sub=1, start='cone', end='cone', far=(4, [0, 2, 4]), slot=lambda u, angle, p: GREY if angle < 46 and 1.2 < u < 3.2 else WHITE)
    feathers(body, [[(-0.05, -0.27, z + 0.025), (0.05, -0.27, z + 0.025)], [(-0.12, -0.46, z + 0.02), (0.12, -0.46, z + 0.02)]], [WHITE], thick=0.006)
    head = Shape(coarse)
    head.tube([at(0.18, z + 0.02, 0.075), at(0.28, z + 0.06, 0.07, 0.064), at(0.37, z + 0.06, 0.045, 0.04)], sides=7, sub=1, start='cone', end='dome', far=(3, [0, 2]), slot=WHITE)
    head.tube([at(0.38, z + 0.058, 0.022, 0.02), at(0.455, z + 0.05, 0.016, 0.018), at(0.485, z + 0.03, 0.004)], sides=5, start='cone', end='point', far=(3, None), slot=BILL)
    if not coarse:
        head.ball((0, 0.452, z + 0.036), (0.012, 0.013, 0.008), sides=5, rings=2, slot=RED)
        eyes(head, (0.052, 0.325, z + 0.078), (0.009, 0.011, 0.011), BLACK, sides=5)
    wing, hand = wing_pair(coarse, SHOULDER, WRIST, (0.94, -0.06), 0.23, [GREY, GREY, WHITE], [GREY, BLACK], bow=0.05, fingers=1, below=[WHITE, WHITE, SHADE], hand_below=[WHITE, EDGE])
    if not coarse:
        # Only the outer half of its hand is black above.
        for k, face in enumerate(hand.faces):
            if hand.slots[k] == BLACK and sum(hand.points[c].x for c in face) / len(face) < 0.6:
                hand.slots[k] = GREY
    fold = Shape(coarse)
    fold.tube([at(0.15, z + 0.02, 0.03, 0.05, x=0.09), at(-0.05, z + 0.025, 0.035, 0.07, x=0.1), at(-0.3, z + 0.03, 0.022, 0.035, x=0.06), at(-0.52, z + 0.035, 0.006, 0.008, x=0.015)],
              sides=5, start='dome', end='point', far=(3, [0, 1, 3]), slot=lambda u, angle, p: BLACK if u > 2 else GREY)
    fold.mirror()
    feet = Shape(coarse)
    if not coarse:
        feet.tube([at(-0.03, z - 0.06, 0.024, x=0.045), at(-0.03, z - 0.13, 0.012, x=0.045), at(-0.025, z - 0.28, 0.011, x=0.045)], sides=5, start='cone', end='flat', side=(1, 0, 0), slot=PINK)
        feathers(feet, [[(0.035, -0.045, z - 0.279), (0.055, -0.045, z - 0.279)], [(0.005, 0.07, z - 0.283), (0.085, 0.07, z - 0.283)]], [PINK], thick=0.005)
        feet.mirror()
    shapes = {'body': body, 'head': head, 'wing.r': wing, 'hand.r': hand}
    return shapes if coarse else {**shapes, 'fold': fold, 'feet': feet}


flyer(__file__, COLOURS, build, shoulder=SHOULDER, wrist=WRIST, origins={'head': NECK, 'fold': (0, 0.05, HIGH), 'feet': HIP})
