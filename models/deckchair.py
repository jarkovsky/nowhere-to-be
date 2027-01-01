# A deckchair of two wooden frames and a strut, with a striped canvas hung between them.
#
# Traced from "Liegestuhl Strand Uwe (183891951).jpeg" on Wikimedia Commons, which shows one on the sand from the side
# and a little above, with the width of its frame, 0.6 m, as the measure. Taken from it:
#   - the long frame from the sand in front up to the head, 1.3 m, with a round bar across its head and a flat one at its foot
#   - the short frame inside it, crossing it low down, whose fore bar holds the canvas under the knees
#   - a strut from the middle of the long frame back to the sand, a bar between its feet
#   - the canvas hung slack, deepest a third of its way up from the knees
#   - its stripes: broad ones at the edges, two red ones, a green one down the middle, pale lines between
#
#   frame   the wood, and the stripes that keep their colour
#   cloth   the broad stripes at the edges, in white: the game paints them
#   far, far.cloth   the two from far off
# The one in it looks along +Z, Y up; the sand is at 0 (see kit/house).
#
# Blender -b --factory-startup -P models/deckchair.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WOOD, WHITE, PALE, RED, GREEN = '#6b4630', '#ffffff', '#efe8d6', '#c43f45', '#5fa08d'
HALF = 0.3
HEAD, TOE = (-0.56, 0.9), (0.5, -0.05)
KNEE, HEEL = (0.62, 0.45), (-0.46, 0.05)

start()
frame, cloth = House(), House()


def sag(t):
    """Where the canvas is, seen from the side, `t` of its way from the head to the knees."""
    z, y = HEAD[0] + (KNEE[0] - HEAD[0]) * t, HEAD[1] + (KNEE[1] - HEAD[1]) * t
    deep = 4 * t * (1 - t) * (0.72 + 0.56 * t)
    return z - 0.03 * deep, y - 0.25 * deep


def strip(house, x0, x1, colour, steps, thick=0.008):
    rings = []
    for k in range(steps + 1):
        z, y = sag(k / steps)
        before, after = sag(max(k - 1, 0) / steps), sag(min(k + 1, steps) / steps)
        along = Vector((0, after[1] - before[1], after[0] - before[0])).normalized()
        up = Vector((0, along.z, -along.y)) * (thick / 2)
        rings.append([Vector((x0, y, z)) - up, Vector((x1, y, z)) - up, Vector((x1, y, z)) + up, Vector((x0, y, z)) + up])
    house.loft(rings, colour, 50)


def along(line, t, x):
    (z0, y0), (z1, y1) = line
    return Vector((x, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t))


LONG, SHORT = (HEAD, TOE), (KNEE, HEEL)
for side in (-1, 1):
    frame.beam(along(LONG, -0.03, side * HALF), along(LONG, 1.0, side * HALF), 0.025, 0.05, toned(WOOD, 1 + 0.04 * side), soft=False)
    frame.beam(along(SHORT, -0.03, side * (HALF - 0.032)), along(SHORT, 1.0, side * (HALF - 0.032)), 0.025, 0.045, toned(WOOD, 1.06), soft=False)
    hinge = along(LONG, 0.4, side * (HALF + 0.027))
    foot = Vector((side * (HALF + 0.027), -0.04, HEEL[0] - 0.06))
    frame.beam(hinge + (hinge - foot).normalized() * 0.04, foot, 0.025, 0.045, toned(WOOD, 0.94), soft=False)
    frame.pipe([hinge - Vector((side * 0.045, 0, 0)), hinge + Vector((side * 0.018, 0, 0))], 0.014, '#8f9594', sides=6)
    cross = along(LONG, 0.66, side * HALF)
    frame.pipe([cross - Vector((side * 0.05, 0, 0)), cross + Vector((side * 0.018, 0, 0))], 0.012, '#8f9594', sides=6)
frame.pipe([along(LONG, 0, -HALF - 0.01), along(LONG, 0, HALF + 0.01)], 0.02, WOOD, sides=7)
frame.pipe([along(SHORT, 0, -HALF + 0.02), along(SHORT, 0, HALF - 0.02)], 0.02, WOOD, sides=7)
frame.beam(along(LONG, 0.93, -HALF), along(LONG, 0.93, HALF), 0.022, 0.045, toned(WOOD, 1.1), soft=False)
frame.beam(along(SHORT, 0.96, -HALF - 0.02), along(SHORT, 0.96, HALF + 0.02), 0.03, 0.04, toned(WOOD, 1.0), soft=False)
frame.beam((-HALF - 0.03, 0.06, HEEL[0] - 0.025), (HALF + 0.03, 0.06, HEEL[0] - 0.025), 0.022, 0.04, toned(WOOD, 0.95), soft=False)
WIDE = 0.25
marks = [(-1, -0.58, WHITE), (-0.57, -0.5, PALE), (-0.49, -0.22, RED), (-0.21, -0.14, PALE), (-0.13, 0.13, GREEN), (0.14, 0.21, PALE), (0.22, 0.49, RED), (0.5, 0.57, PALE), (0.58, 1, WHITE)]
for a, b, colour in marks:
    strip(cloth if colour == WHITE else frame, a * WIDE, b * WIDE, colour, 9)
near = [frame.node('frame'), cloth.node('cloth')]
bake_shade(near, reach=0.45, darkest=0.55)

for side in (-1, 1):
    frame.beam(along(LONG, -0.03, side * HALF), along(LONG, 1.0, side * HALF), 0.035, 0.055, WOOD, soft=False)
    frame.beam(along(SHORT, -0.03, side * (HALF - 0.03)), along(SHORT, 1.0, side * (HALF - 0.03)), 0.035, 0.05, WOOD, soft=False)
    frame.beam(along(LONG, 0.4, side * (HALF + 0.02)), Vector((side * (HALF + 0.02), -0.04, HEEL[0] - 0.06)), 0.035, 0.05, WOOD, soft=False)
for a, b, colour in ((-1, -0.54, WHITE), (-0.53, 0.53, RED), (0.54, 1, WHITE)):
    strip(cloth if colour == WHITE else frame, a * WIDE, b * WIDE, colour, 4, 0.02)
far = [far_node(frame, 'far'), far_node(cloth, 'far.cloth')]
bake_shade(far, reach=0.45, darkest=0.6)
export('prop', __file__)
