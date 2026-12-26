# A dairy cow: a deep, square body on short legs, a level back with the hips showing, a broad head
# carried low, short horns, and dark patches on a pale hide. Larger than life, like every animal
# here (2 m to the top of its back). Its legs are one shape used four times.
#   Blender -b --factory-startup -P models/cow.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

# The hide is white and its patches a dark grey: the game multiplies both by the cow's own colour.
COLOURS = ['#ffffff', '#40403f', '#e9b3a4', '#e3d6b4', '#2f2b26', '#1c1a18']
HIDE, PATCH, PINK, HORN, HOOF, EYE = range(6)

NECK = (0, 1.0, 1.56)
TAIL = (0, -1.18, 1.9)
HIP = 0.98
LEGS = {'fl': (-0.3, 0.82), 'fr': (0.3, 0.82), 'rl': (-0.3, -0.82), 'rr': (0.3, -0.82)}

# The patches, as eggs in space: the hide is dark where it passes through one.
PATCHES = [
    ((-0.52, 0.3, 1.6), (0.3, 0.46, 0.4)),
    ((-0.5, -0.8, 1.46), (0.3, 0.3, 0.34)),
    ((0.52, -0.3, 1.56), (0.3, 0.5, 0.4)),
    ((0.46, 0.84, 1.58), (0.3, 0.26, 0.32)),
]


def patched(point):
    return any(((point.x - cx) / rx) ** 2 + ((point.y - cy) / ry) ** 2 + ((point.z - cz) / rz) ** 2 < 1
               for (cx, cy, cz), (rx, ry, rz) in PATCHES)


def build(coarse):
    hide = Shape(coarse)
    hide.tube([
        at(-1.24, 1.62, 0.1),
        at(-1.17, 1.58, 0.3, 0.38, 0.4, n=2.4),
        at(-0.92, 1.5, 0.48, 0.51, 0.48, n=2.8),
        at(-0.5, 1.44, 0.5, 0.52, 0.5, n=2.5),
        at(0.0, 1.4, 0.54, 0.55, 0.6, n=2.4),
        at(0.5, 1.42, 0.49, 0.54, 0.55, n=2.4),
        at(0.88, 1.48, 0.4, 0.5, 0.54, n=2.3),
        at(1.1, 1.46, 0.29, 0.36, 0.46),
        at(1.22, 1.4, 0.1),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(6, [0, 2, 4, 6, 8]))
    hide.patch(patched, PATCH)
    fixed = Shape(coarse)
    if not coarse:
        fixed.ball((0, -0.62, 0.92), (0.22, 0.27, 0.19), sides=5, rings=3, slot=PINK)

    head = Shape(coarse)
    head.tube([
        at(0.96, 1.54, 0.28, 0.36, 0.4),
        at(1.2, 1.64, 0.24, 0.29, 0.38),
        at(1.42, 1.77, 0.21, 0.19, 0.26),
        at(1.6, 1.74, 0.22, 0.165, 0.24),
        at(1.82, 1.55, 0.175, 0.13, 0.16),
        at(1.94, 1.43, 0.16, 0.12, 0.13),
    ], sides=8, start='cone', end='flat', far=(4, [0, 3, 5]),
        slot=lambda u, angle, p: PATCH if 2.5 < u < 4.2 and 35 < angle < 150 else HIDE)
    face = Shape(coarse)
    face.tube([
        at(1.91, 1.46, 0.16, 0.12, 0.135),
        at(1.98, 1.39, 0.175, 0.125, 0.135),
        at(2.04, 1.32, 0.16, 0.11, 0.12),
    ], sides=8, slot=PINK, start='flat', end=('dome', 0.05), far=(4, [0, 2]))
    if not coarse:
        ear = Shape()
        ear.tube([at(1.44, 1.8, 0.06, 0.035, x=0.17), at(1.41, 1.79, 0.085, 0.035, x=0.34), at(1.38, 1.75, 0.02, 0.01, x=0.48)],
                 sides=4, slot=PATCH, start='flat', end='point', side=(0, 1, 0))
        head.add(ear.mirror())
        horn = Shape()
        horn.tube([at(1.46, 1.9, 0.045, x=0.14), at(1.48, 1.97, 0.036, x=0.25), at(1.52, 2.07, 0.01, x=0.28)],
                  sides=4, slot=HORN, start='flat', end='point', side=(0, 1, 0))
        face.add(horn.mirror())
        eye = Shape().ball((0.183, 1.66, 1.75), (0.02, 0.035, 0.032), sides=4, rings=2, slot=EYE)
        face.add(eye.mirror())

    leg = Shape(coarse)
    hoof = Shape(coarse)
    x, y = LEGS['fl']
    leg.tube([
        at(y, 1.28, 0.09, 0.11, 0.11, x=x * 0.85),
        at(y, HIP, 0.125, 0.15, 0.15, x=x),
        at(y, 0.6, 0.088, 0.098, 0.102, x=x),
        at(y, 0.5, 0.094, 0.114, 0.098, x=x),
        at(y + 0.015, 0.0 if coarse else 0.11, 0.078, 0.084, 0.084, x=x),
    ], sides=6, start=('cone', 0.1), end='flat', far=(3, [1, 4]))
    if not coarse:
        hoof.tube([
            at(y + 0.015, 0.12, 0.084, 0.092, 0.09, x=x),
            at(y + 0.03, 0.0, 0.104, 0.13, 0.094, x=x),
        ], sides=6, slot=HOOF, start='flat', end='flat')

    tail = Shape(coarse)
    tail.tube([at(-1.16, 1.92, 0.05), at(-1.3, 1.82, 0.04), at(-1.34, 1.3, 0.032), at(-1.33, 0.95, 0.03)],
              sides=4, start='cone', end='flat', far=(3, [0, 1, 3]))
    tuft = Shape(coarse)
    tuft.tube([at(-1.33, 1.0, 0.035), at(-1.33, 0.8, 0.075), at(-1.32, 0.52, 0.02)],
              sides=5, slot=HOOF, start='point', end='point', far=(3, None))

    shapes = {'body': fixed, 'body.coat': hide, 'head': face, 'head.coat': head, 'leg.fl.coat': leg,
              'tail': tuft, 'tail.coat': tail}
    if not coarse:
        shapes['leg.fl'] = hoof
    return shapes


origins = {'head': NECK, 'tail': TAIL}
copies = {}
for corner, (x, y) in LEGS.items():
    origins['leg.' + corner] = (x, y, HIP)
    if corner != 'fl':
        copies['leg.' + corner] = 'leg.fl'
        copies['leg.%s.coat' % corner] = 'leg.fl.coat'

assemble(__file__, COLOURS, build, origins, copies, shadow=(0.6, 0.95, 0.14))
