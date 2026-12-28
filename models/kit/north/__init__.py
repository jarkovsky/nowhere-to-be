"""What some animals of the north are in two files of: the head of a lynx, which has one file for
walking and one for sitting, and a swan, which has one for the grown bird and one for its young."""
from kit.forms import Shape, at

#: The lynx's coat, by slot.
LYNX = ['#c09a6c', '#f0e4cc', '#a9835a', '#7b5a3c', '#2a231d', '#d2ab4e', '#b07a68']
TAWNY, CREAM, BACK, SPOT, DARK, EYE, NOSE = range(7)


def lynx_head(coarse, y, z):
    """A lynx's head and the neck it turns on, the middle of its skull at (`y`, `z`): a broad short face
    with a ruff hanging from each cheek and a black tuft standing on each ear."""
    head = Shape(coarse)
    head.tube([
        at(-0.27, -0.15, 0.12, 0.11, 0.15), at(-0.12, -0.03, 0.125, 0.11, 0.15), at(0, 0.015, 0.142, 0.115, 0.13),
        at(0.09, 0.01, 0.128, 0.095, 0.11), at(0.155, -0.02, 0.088, 0.06, 0.08), at(0.205, -0.034, 0.062, 0.044, 0.058),
    ], sides=10, start='cone', end=('dome', 0.03), far=(4, [0, 2, 4, 5]),
        slot=lambda u, angle, p: CREAM if u > 3.6 and angle > 50 or angle > 132 else TAWNY)
    # The ruff: a pointed beard down each cheek.
    ruff = Shape()
    ruff.tube([at(-0.02, 0.0, 0.05, 0.03, x=0.115), at(-0.01, -0.1, 0.066, 0.034, x=0.135), at(0.0, -0.235, 0.01, 0.01, x=0.12)],
              sides=5, start='cone', end='point', side=(0, 1, 0), slot=CREAM)
    if not coarse:
        head.add(ruff.mirror())
    ear = Shape(coarse)
    ear.tube([at(-0.02, 0.08, 0.055, 0.03, x=0.085), at(-0.03, 0.165, 0.038, 0.02, x=0.108), at(-0.035, 0.215, 0.014, 0.01, x=0.117), at(-0.04, 0.285, 0.005, x=0.124)],
             sides=5, start='flat', end='point', slot=lambda u, angle, p: DARK if u > 1.2 else BACK, far=(3, [0, 3]))
    head.add(ear.mirror())
    if not coarse:
        head.ball((0, 0.232, -0.012), (0.03, 0.016, 0.02), sides=6, rings=3, slot=NOSE)
        side = Shape()
        side.ball((0.066, 0.128, 0.042), (0.024, 0.02, 0.019), sides=6, rings=3, slot=EYE)
        side.ball((0.069, 0.142, 0.043), (0.012, 0.012, 0.014), sides=5, rings=2, slot=DARK)
        head.add(side.mirror())
    return head.moved((0, y, z))


#: A swan's colours, by slot: its feathers, the shade of them under a wing, its bill, the black at the root of it.
SWAN = ['#fbf8f0', '#e6e0d4', '#e4813a', '#2b2723']
CYGNET = ['#b7a998', '#a29483', '#6b645c', '#3b3631']
WHITE, SHADED, BILL, BLACK = range(4)


def swan(coarse, young=False):
    """A swan afloat, 0.12 m of it under the water, which is at that height: a boat of a body with its wings
    folded high over the back, a tail that turns up, and its neck in an S with the bill held a little down.
    A `young` one is rounder, with a shorter neck, and small wings."""
    body = Shape(coarse)
    body.tube([
        at(-0.98, 0.62, 0.03, 0.02), at(-0.82, 0.5, 0.17, 0.11, 0.14), at(-0.5, 0.36, 0.33, 0.24, 0.27, n=2.2), at(-0.05, 0.32, 0.4, 0.28, 0.32, n=2.3),
        at(0.38, 0.36, 0.34, 0.26, 0.32, n=2.1), at(0.62, 0.44, 0.2, 0.18, 0.24), at(0.74, 0.5, 0.08),
    ], sides=12, sub=2, way=(0, 1, 0), start='point', end='point', far=(6, [0, 2, 3, 4, 6]), slot=lambda u, angle, p: SHADED if angle > 120 else WHITE)
    wing = Shape(coarse)
    high = 0.5 if young else 0.56
    wing.tube([
        at(0.42, high - 0.08, 0.03, 0.1, x=0.23), at(0.2, high, 0.1, 0.2, 0.2, x=0.26), at(-0.2, high + 0.04, 0.12, 0.22, 0.2, x=0.25),
        at(-0.62, high + 0.09, 0.08, 0.13, 0.12, x=0.17), at(-0.98, high + 0.16, 0.012, 0.02, x=0.05),
    ], sides=8, sub=2, start='cone', end='point', way=(0, 1, 0), far=(4, [0, 2, 4]), slot=WHITE)
    body.add(wing.mirror())
    neck = Shape(coarse)
    if young:
        line = [at(0.5, 0.46, 0.15, 0.16), at(0.66, 0.68, 0.085), at(0.66, 0.9, 0.066), at(0.7, 1.06, 0.075, 0.07), at(0.8, 1.13, 0.082, 0.07, 0.066), at(0.9, 1.1, 0.055, 0.05)]
    else:
        line = [at(0.48, 0.46, 0.17, 0.2), at(0.7, 0.7, 0.1), at(0.68, 1.04, 0.075), at(0.6, 1.36, 0.07), at(0.63, 1.62, 0.072), at(0.75, 1.74, 0.085, 0.072, 0.07), at(0.88, 1.7, 0.06, 0.052)]
    last = len(line) - 1
    neck.tube(line, sides=9, sub=2, start='cone', end=('dome', 0.02), slot=WHITE, far=(4, [0, 1, 3, last]))
    tip = line[last]['p']
    neck.tube([at(tip.y, tip.z + 0.004, 0.05, 0.044), at(tip.y + 0.055, tip.z - 0.02, 0.043, 0.036)], sides=6, start='flat', end='flat', slot=BLACK, far=(3, None))
    neck.tube([at(tip.y + 0.05, tip.z - 0.018, 0.042, 0.034), at(tip.y + 0.15, tip.z - 0.062, 0.036, 0.016), at(tip.y + 0.21, tip.z - 0.088, 0.024, 0.01)],
              sides=6, start='flat', end=('dome', 0.015), slot=BILL, far=(3, None))
    if not coarse:
        neck.add(Shape().ball((0.066, tip.y - 0.045, tip.z + 0.024), (0.012, 0.014, 0.014), sides=5, rings=3, slot=BLACK).mirror())
    return {'body': body, 'head': neck}
