# A tree frog, crouched on whatever it has under it: a leaf-green back, great red eyes with an
# upright slit of a pupil, blue along its flanks, cream underneath, and orange hands
# and feet with a round pad on every toe. Many times larger than life, or nobody would see it.
#   Blender -b --factory-startup -P models/treefrog.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#74bd38', '#ede6c0', '#3a6fb8', '#e07a2c', '#d43a24', '#1b1512', '#5da32f']
GREEN, CREAM, BLUE, ORANGE, RED, DARK, LEAF = range(7)


def toes(limb, wrist, tips):
    """The toes of a hand or a foot, spread flat from the wrist, each to the pad at its end."""
    x, y, z = wrist
    for tx, ty in tips:
        limb.tube([at(y, z, 0.022, 0.014, x=x), at(ty, 0.016, 0.013, 0.012, x=tx)], sides=4, slot=ORANGE,
                  start='flat', end='flat', far=(3, None))
        limb.ball((tx, ty, 0.018), (0.03, 0.03, 0.018), sides=6, rings=2, slot=ORANGE)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.25, 0.09, 0.03),
        at(-0.19, 0.115, 0.085, 0.06, 0.06),
        at(-0.05, 0.16, 0.135, 0.085, 0.1),
        at(0.09, 0.205, 0.128, 0.08, 0.115),
        at(0.19, 0.235, 0.13, 0.07, 0.1),
        at(0.29, 0.225, 0.098, 0.05, 0.066),
        at(0.36, 0.205, 0.05, 0.03, 0.035),
    ], sides=10, sub=2, start='point', end=('dome', 0.03), far=(5, [0, 2, 3, 4, 6]),
        slot=lambda u, angle, p: CREAM if angle > 118 else BLUE if angle > 88 and 0.8 < u < 3.2 else GREEN)
    if coarse:
        return {'body': body}
    eyes = Shape()
    for lump in (
        ((0.1, 0.18, 0.285), (0.056, 0.064, 0.062), GREEN),
        ((0.124, 0.19, 0.29), (0.06, 0.056, 0.056), RED),
    ):
        eyes.ball(*lump[:2], sides=8, rings=5, slot=lump[2])
    eyes.ball((0.174, 0.2, 0.293), (0.014, 0.014, 0.038), sides=4, rings=3, slot=DARK)

    hind = Shape()
    hind.tube([at(-0.16, 0.1, 0.05, x=0.07), at(-0.04, 0.12, 0.052, 0.058, x=0.17), at(0.08, 0.13, 0.036, x=0.235)],
              sides=6, sub=2, slot=lambda u, angle, p: BLUE if p.x < 0.2 and p.z < 0.115 else GREEN, start='cone', end='dome', side=(0, 1, 0))
    hind.tube([at(0.07, 0.12, 0.034, x=0.24), at(-0.06, 0.08, 0.034, x=0.262), at(-0.17, 0.04, 0.024, x=0.235)],
              sides=6, slot=LEAF, start='cone', end='dome')
    hind.tube([at(-0.17, 0.034, 0.024, 0.018, x=0.235), at(-0.05, 0.022, 0.026, 0.014, x=0.285)], sides=4, slot=ORANGE)
    toes(hind, (0.285, -0.05, 0.022), [(0.29, 0.1), (0.37, 0.06), (0.4, -0.02)])
    fore = Shape()
    fore.tube([at(0.12, 0.16, 0.036, x=0.1), at(0.1, 0.1, 0.03, x=0.18), at(0.15, 0.035, 0.022, x=0.2)],
              sides=6, sub=2, slot=lambda u, angle, p: BLUE if u < 0.7 else GREEN, start='cone', end='dome')
    toes(fore, (0.2, 0.155, 0.024), [(0.15, 0.27), (0.215, 0.29), (0.285, 0.23)])
    body.add(eyes.mirror()).add(hind.mirror()).add(fore.mirror())
    return {'body': body}


assemble(__file__, COLOURS, build, {}, kind='alone', shade={'body': dict(reach=0.25)})
