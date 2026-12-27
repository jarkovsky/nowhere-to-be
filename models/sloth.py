# A sloth on its back under a branch, which is at 2 m: a long barrel of shaggy fur gone green with
# what grows in it, four long arms each ending in hooks, and a round pale face with dark bands
# through its eyes. The head is modelled the right way up, as it holds it when it looks round.
#   Blender -b --factory-startup -P models/sloth.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#b09a74', '#96815f', '#868a5c', '#e0d0a8', '#4d3a2a', '#171210', '#d8cba6']
FUR, SHADE, GREEN, FACE, BAND, DARK, CLAW = range(7)

BAR = 2.0
NECK = (0, 0.5, BAR - 0.72)
FORE = (0.16, 0.36, BAR - 0.66)
HIND = (0.15, -0.4, BAR - 0.66)


def build(coarse):
    z = BAR
    body = Shape(coarse)
    body.tube([
        at(-0.66, z - 0.76, 0.06),
        at(-0.56, z - 0.78, 0.2, 0.19, 0.2),
        at(-0.3, z - 0.81, 0.275, 0.23, 0.29),
        at(0.05, z - 0.82, 0.285, 0.22, 0.3),
        at(0.35, z - 0.79, 0.24, 0.2, 0.24),
        at(0.54, z - 0.74, 0.16, 0.15, 0.17),
        at(0.62, z - 0.72, 0.06),
    ], sides=10, sub=2, start='cone', end='cone', way=(0, 1, 0), far=(5, [0, 2, 4, 6]),
        slot=lambda u, angle, p: GREEN if angle > 140 and 1 < u < 4.4 else SHADE if angle > 100 else FUR)
    if not coarse:
        # The fur hangs in points along its back, which is the side that is down.
        for i, (y, x, long) in enumerate([
            (-0.5, 0.0, 0.16), (-0.42, 0.13, 0.17), (-0.4, -0.14, 0.15), (-0.26, 0.04, 0.2), (-0.2, 0.2, 0.18), (-0.18, -0.19, 0.2),
            (-0.05, 0.02, 0.22), (0.08, 0.22, 0.19), (0.1, -0.21, 0.18), (0.14, 0.02, 0.21), (0.26, 0.12, 0.18),
            (0.28, -0.12, 0.18), (0.4, 0.01, 0.14),
        ]):
            top = z - 1.0 - 0.1 * (1 - abs(x) / 0.3) * (1 - abs(y) * 0.9) + abs(x) * 0.25
            body.tube([at(y + 0.04, top + 0.07, 0.085, 0.09, x=x), at(y - 0.06, top - long + 0.09, 0.004, x=x * 1.12)], sides=4,
                      slot=SHADE if i % 3 else GREEN, start='cone', end='point', turn=0.5)

    head = Shape(coarse)
    head.tube([
        at(0.42, z - 0.76, 0.15), at(0.56, z - 0.7, 0.185, 0.18, 0.17), at(0.7, z - 0.69, 0.185, 0.175, 0.16),
        at(0.79, z - 0.7, 0.14, 0.13, 0.12),
    ], sides=10, sub=2, start='cone', end=('dome', 0.03), far=(5, [0, 2, 3]),
        slot=lambda u, angle, p: FACE if u > 2 else FUR)
    if not coarse:
        head.ball((0, 0.825, z - 0.755), (0.07, 0.055, 0.05), sides=8, rings=4, slot=FACE)
        head.ball((0, 0.874, z - 0.742), (0.036, 0.018, 0.024), sides=6, rings=3, slot=DARK)
        side = Shape()
        side.ball((0.084, 0.806, z - 0.69), (0.06, 0.03, 0.034), sides=6, rings=4, slot=BAND, turn=0.3)
        side.ball((0.07, 0.832, z - 0.688), (0.02, 0.012, 0.02), sides=5, rings=3, slot=DARK)
        # The fringe that stands out round its face.
        for x, up in ((0.18, -0.03), (0.17, 0.09), (0.08, 0.16)):
            side.tube([at(0.62, z - 0.7 + up * 0.8, 0.05, x=x * 0.85), at(0.68, z - 0.7 + up * 1.38, 0.005, x=x * 1.32)], sides=4, slot=FUR,
                      start='cone', end='point')
        head.add(side.mirror())

    def limb(spot):
        shape = Shape(coarse)
        x, y, high = spot
        shape.tube([
            at(y, high - 0.1, 0.09, x=x), at(y + 0.02, high + 0.08, 0.088, 0.1, x=x + 0.05), at(y + 0.07, high + 0.33, 0.064, 0.07, x=x + 0.075),
            at(y + 0.03, high + 0.55, 0.056, x=x + 0.01), at(y, z + 0.02, 0.042, x=x - 0.07),
        ], sides=6, start='cone', end='dome', far=(3, [0, 2, 4]), slot=lambda u, angle, p: SHADE if u > 2 else FUR)
        if not coarse:
            for dy in (-0.035, 0.035):
                shape.tube([at(y + dy, z + 0.0, 0.017, x=x - 0.03), at(y + dy, z + 0.12, 0.018, x=x - 0.06), at(y + dy, z + 0.145, 0.016, x=x - 0.14),
                            at(y + dy, z + 0.06, 0.005, x=x - 0.24)], sides=4, slot=CLAW, start='cone', end='point', side=(0, 1, 0))
        return shape

    fore, hind = limb(FORE), limb(HIND)
    return {'body': body, 'head': head, 'arm.r': fore, 'leg.r': hind,
            'arm.l': Shape(coarse).add(fore).mirror_only(), 'leg.l': Shape(coarse).add(hind).mirror_only()}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', shade={one: dict(floor=False, reach=0.4) for one in ('body', 'arm.r', 'arm.l', 'leg.r', 'leg.l')},
         origins={'head': NECK, 'arm.r': FORE, 'arm.l': left(FORE), 'leg.r': HIND, 'leg.l': left(HIND)})
