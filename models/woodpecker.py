# A black woodpecker: all black, a crown of bright red from its bill to its nape, a pale eye, a long ivory bill like a chisel, and a stiff tail to
# lean on. It lies along +Y here with its belly down, and the game stands it up against a trunk.
#
# Traced from photographs of it on trunks, from the side, and of one in flight (iNaturalist, under open licences): its bill is as long
# as its head, its tail a third of its body, and its neck thin between the two. Larger than life (0.66 m from bill to tail). Its
# middle is at 0.3 m, and its claws 0.13 m under that.
#
# Its nodes: body and head.
#
#   Blender -b --factory-startup -P models/woodpecker.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.small import eyes
from kit.swamp.birds import feathers

COLOURS = ['#26262a', '#1a1a1d', '#cf2f2c', '#e2dbc2', '#f1edda', '#6f6c68', '#33343a']
BLACK, QUILL, RED, BILL, EYE, CLAW, SHEEN = range(7)

HIGH = 0.3
NECK = (0, 0.14, HIGH + 0.01)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.24, z, 0.035, 0.025), at(-0.14, z, 0.07, 0.055, 0.06), at(0.0, z - 0.004, 0.084, 0.066, 0.075), at(0.1, z + 0.002, 0.07, 0.058, 0.062), at(0.17, z + 0.01, 0.042)],
              sides=9, sub=1, start='cone', end='cone', far=(5, [0, 2, 4]), slot=BLACK)
    # Its wings, folded over its back.
    wing = Shape(coarse).tube([at(0.1, z + 0.016, 0.022, 0.035, x=0.055), at(-0.02, z + 0.02, 0.026, 0.05, x=0.06), at(-0.18, z + 0.018, 0.014, 0.026, x=0.035), at(-0.29, z + 0.014, 0.004, 0.006, x=0.012)],
                              sides=5, start='dome', end='point', far=(3, [0, 3]), slot=lambda u, angle, p: QUILL if u > 1.5 else SHEEN)
    body.add(wing.mirror())
    feathers(body, [[(-0.03, -0.2, z + 0.004), (0.03, -0.2, z + 0.004)], [(-0.05, -0.32, z - 0.018), (0.05, -0.32, z - 0.018)], [(-0.014, -0.42, z - 0.055), (0.014, -0.42, z - 0.055)]], [QUILL, QUILL], thick=0.007)
    if not coarse:
        for y in (0.045, -0.07):
            leg = Shape().tube([at(y - 0.02, z - 0.05, 0.02, x=0.04), at(y, z - 0.105, 0.012, x=0.055)], sides=5, start='cone', end='cone', side=(1, 0, 0), slot=CLAW)
            for dx in (-0.018, 0.02):
                leg.tube([at(y - 0.005, z - 0.108, 0.01, x=0.055), at(y + 0.05, z - 0.126, 0.004, x=0.055 + dx)], sides=4, start='cone', end='point', slot=CLAW)
            body.add(leg.mirror())
    head = Shape(coarse)
    head.tube([at(0.1, z + 0.004, 0.05), at(0.17, z + 0.02, 0.04), at(0.235, z + 0.034, 0.052, 0.047), at(0.295, z + 0.028, 0.03, 0.026)], sides=8, sub=1, start='cone', end='cone', far=(4, [0, 1, 3]), slot=lambda u, angle, p: RED if angle < 62 and u > 1.3 else BLACK)
    head.tube([at(0.28, z + 0.028, 0.02, 0.017), at(0.37, z + 0.024, 0.012, 0.01), at(0.415, z + 0.022, 0.003)], sides=5, start='cone', end='point', far=(3, None), slot=BILL)
    if not coarse:
        eyes(head, (0.043, 0.253, z + 0.042), (0.008, 0.012, 0.012), EYE)
        eyes(head, (0.047, 0.255, z + 0.042), (0.007, 0.006, 0.006), QUILL, sides=5)
    return {'body': body, 'head': head}


assemble(__file__, COLOURS, build, kind='alone', origins={'head': NECK}, shade={one: dict(reach=0.15, floor=False) for one in ('body', 'head')})
