# A salmon in its spawning coat: a deep red body with a hump over it, a green head with a hooked jaw, and a tail
# as wide as it is deep. Its middle is on the model's origin, 0.3 m up.
#   Blender -b --factory-startup -P models/salmon.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

COLOURS = ['#c4483a', '#7f8a5c', '#dba48c', '#8f3a30', '#1f1c18']
RED, GREEN, PALE, FIN, BLACK = range(5)
UP = 0.3


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.46, UP, 0.025, 0.06), at(-0.3, UP, 0.055, 0.09), at(-0.02, UP + 0.02, 0.105, 0.19, 0.16), at(0.2, UP + 0.01, 0.105, 0.17, 0.15), at(0.34, UP, 0.085, 0.11, 0.12), at(0.48, UP - 0.02, 0.045, 0.055, 0.06),
        at(0.54, UP - 0.05, 0.02, 0.025),
    ], sides=8, sub=1, start='cone', end='dome', slot=lambda u, angle, p: GREEN if u > 4 else PALE if angle > 140 else RED, far=(4, [0, 2, 4, 6]))
    body.tube([at(-0.42, UP, 0.014, 0.05), at(-0.54, UP, 0.012, 0.13), at(-0.62, UP, 0.006, 0.19)], sides=4, start='flat', end='flat', slot=FIN)
    body.tube([at(0.04, UP + 0.18, 0.012, 0.02), at(-0.06, UP + 0.24, 0.01, 0.05), at(-0.16, UP + 0.2, 0.005, 0.03)], sides=4, start='flat', end='flat', slot=FIN)
    if not coarse:
        body.add(Shape().ball((0.068, 0.38, UP + 0.03), (0.012, 0.018, 0.018), sides=5, rings=3, slot=BLACK).mirror())
    return {'body': body}


assemble(__file__, COLOURS, build, kind='alone', origins={}, shade={'body': dict(floor=False)})
