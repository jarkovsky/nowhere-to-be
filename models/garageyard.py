# What stands before the village garage: a small canopy with rounded corners on two round posts, over
# the island of its one pump, a round sign on a post for the road, and a stack of tyres. Each stands
# round its own origin. The pump, the drums and the air hose are from models/fuelpump.py.
#
#   canopy      the roof and the island, the pump at the origin
#   post, …     one of its two posts
#   lamp, …     a lamp's frame, and `glow.lamp` its lens
#   sign        the round sign, looking both ways along X, and `face` what is on it
#   tyre, …     the stack of tyres
#
# Blender -b --factory-startup -P models/garageyard.py
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

RED, TRIM, SHEET, STEEL = '#c8402f', '#f3eee0', '#aeb4ae', '#98a1a1'
WHITE, RUBBER, KERB, LIT = '#f2efe6', '#2f3334', '#d6d2c5', '#f4efdc'
SOFT = 50


def canopy(b):
    at = Vector((0, 0, 0))
    parts = []
    outline = lambda x, y, r: rounded([(-x, -y, r), (x, -y, r), (x, y, r), (-x, y, r)], 3)
    parts += [
        (slab(outline(3.2, 2.1, 0.7), (3.36, 3.74), RED), 30),
        (slab(outline(3.12, 2.02, 0.65), (3.3, 3.5), TRIM), 30),
        (ring(outline(3.25, 2.15, 0.73), outline(3.0, 1.9, 0.6), 3.7, 3.82, TRIM, ABOVE), 30),
        (slab(outline(3.05, 1.95, 0.6), (3.7, 3.77), SHEET), 30),
        (slab(rounded([(-3.2, -0.65, 0.6), (3.2, -0.65, 0.6), (3.2, 0.65, 0.6), (-3.2, 0.65, 0.6)], 3), (-0.3, 0.19), KERB, soft=0.03, where=lambda e: middle(e).z > 0.1 and abs(e.verts[0].co.z - e.verts[1].co.z) < 0.01), SOFT),
    ]
    twins(b, 'canopy', parts, places=[at])
    post = [
        (lathe([(0, 0.15), (0.2, 0.15), (0.2, 0.36), (0.12, 0.4), (0.1, 0.44), (0.09, 2.95), (0.24, 3.34), (0, 3.34)], 12, TRIM, axis=2), 36),
        (lathe([(0.09, 0.95), (0.105, 0.95), (0.105, 1.2), (0.09, 1.2)], 12, RED, axis=2), 36),
    ]
    twins(b, 'post', post, places=[at + Vector((-2.7, 0, 0)), at + Vector((2.7, 0, 0))])
    spots = [at + Vector((x, y, 3.3)) for x in (-1.3, 1.3) for y in (-1.1, 1.1)]
    twins(b, 'lamp', [ring([(-0.4, -0.2), (0.4, -0.2), (0.4, 0.2), (-0.4, 0.2)], [(-0.33, -0.13), (0.33, -0.13), (0.33, 0.13), (-0.33, 0.13)], -0.03, 0.02, STEEL, ABOVE)], places=spots, casts=False)
    twins(b, 'glow.lamp', [block((-0.34, 0.34), (-0.14, 0.14), (-0.015, 0.02), LIT)], places=spots)


def sign(b):
    at = (6, 0, 0)
    disc = lathe([(0, -0.06), (0.95, -0.06), (0.98, -0.03), (0.98, 0.03), (0.95, 0.06), (0, 0.06)], 24, TRIM, axis=2)
    pole = [
        (move(turn(disc, 'Y', 90), (0, 0, 6.2)), 40),
        (lathe([(0, -0.3), (0.12, -0.3), (0.1, 1.2), (0.075, 1.25), (0.07, 5.3), (0, 5.3)], 8, STEEL, axis=2), 40),
        (lathe([(0, -0.4), (0.32, -0.4), (0.3, 0.12), (0, 0.16)], 8, KERB, axis=2), 40),
    ]
    twins(b, 'sign', pole, places=[at])
    red = move(turn(lathe([(0, 0.05), (0.84, 0.05), (0.84, 0.075), (0, 0.075)], 24, RED, axis=2), 'Y', 90), (0, 0, 6.2))
    out = 0.072
    lift = lambda points: [(a * 0.88 + 0.06, 6.2 + (c - 5.93) * 0.88) for a, c in points]
    face = [
        red,
        prism(lift([(-0.42, 5.28), (0.24, 5.28), (0.24, 5.36), (0.17, 5.36), (0.17, 6.5), (0.09, 6.58), (-0.27, 6.58), (-0.35, 6.5), (-0.35, 5.36), (-0.42, 5.36)]), out, out + 0.025, WHITE, SIDE),
        prism(lift([(-0.24, 6.06), (0.06, 6.06), (0.06, 6.4), (-0.24, 6.4)]), out, out + 0.038, RED, SIDE),
        prism(lift(stroke([(0.15, 5.85), (0.33, 5.85), (0.33, 5.5), (0.47, 5.5), (0.47, 6.12), (0.3, 6.4)], 0.08)), out, out + 0.025, WHITE, SIDE),
    ]
    twins(b, 'face', face, places=[at, (*at, 180)], casts=False)
    # Five tyres in a stack that is not quite straight.
    tyre = lathe([(0.2, 0.03), (0.37, 0.0), (0.45, 0.05), (0.45, 0.2), (0.37, 0.25), (0.2, 0.22)], 12, RUBBER, axis=2)
    twins(b, 'tyre', [(tyre, 60)], places=[(10 + dx, dy, k * 0.25, k * 11) for k, (dx, dy) in enumerate(((0, 0), (0.04, 0.02), (-0.03, 0.03), (0.02, -0.04), (0.05, 0.03)))])


def build(b):
    canopy(b)
    sign(b)


raise_up(build, __file__)
