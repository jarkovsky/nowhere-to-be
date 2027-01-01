"""A hare of any colour, sitting up (see ../../hare.py and ../../snowhare.py)."""
from ..animal import assemble
from ..forms import Shape, at
from . import eyes

#: What each of its colours is of, in the order a hare gives them.
FUR, WHITE, RUST, BLACK, GRIZZLE, PALE, AMBER, INSIDE = range(8)

NECK = (0, 0.14, 0.7)
ELBOW = (0.078, 0.19, 0.47)
HIP = (0.115, -0.22, 0.33)
EAR = (0.055, 0.19, 0.99)


def coat(u, angle, p):
    return GRIZZLE if angle < 58 else WHITE if angle > 150 and 1 < u < 4 else RUST if u > 4.2 else FUR


def hare(coarse, ears=1.0, scut=BLACK):
    """Its shapes by node name, in the slots above. `ears` is how long its ears are, as a share of a brown hare's, and
    `scut` the colour of the top of its tail."""
    body = Shape(coarse)
    body.tube([
        at(-0.4, 0.2, 0.05), at(-0.36, 0.26, 0.15, 0.17, 0.15), at(-0.22, 0.4, 0.19, 0.2, 0.2), at(-0.04, 0.53, 0.165, 0.17, 0.18),
        at(0.09, 0.63, 0.15, 0.15, 0.2), at(0.155, 0.74, 0.125, 0.125, 0.15), at(0.175, 0.83, 0.085),
    ], sides=12, sub=2, start='cone', end='cone', far=(5, [0, 2, 4, 6]), slot=coat)
    # The scut: white, and a brown hare's has a black top.
    body.tube([at(-0.37, 0.22, 0.05), at(-0.45, 0.235, 0.062), at(-0.52, 0.29, 0.02)], sides=6, start='cone', end='dome', far=(3, None),
              slot=lambda u, angle, p: scut if angle < 70 else WHITE)

    head = Shape(coarse)
    head.tube([at(0.1, 0.68, 0.12, 0.12, 0.13), at(0.165, 0.81, 0.112, 0.115, 0.125), at(0.215, 0.9, 0.115, 0.11, 0.135), at(0.315, 0.92, 0.116, 0.1, 0.128), at(0.405, 0.885, 0.096, 0.088, 0.1), at(0.46, 0.855, 0.072, 0.068, 0.072)],
              sides=12, start='cone', end=('dome', 0.036), far=(5, [0, 2, 3, 5]),
              slot=lambda u, angle, p: PALE if angle > 134 and u > 2 else RUST if u < 1.6 else GRIZZLE if angle < 46 else FUR)
    if not coarse:
        eyes(head, (0.1, 0.322, 0.95), (0.016, 0.034, 0.032), AMBER, sides=8, rings=4)
        eyes(head, (0.108, 0.325, 0.951), (0.012, 0.024, 0.024), BLACK)
        head.ball((0, 0.497, 0.872), (0.024, 0.016, 0.018), sides=6, rings=3, slot=BLACK)
        # The pale patch of each cheek.
        head.add(Shape().ball((0.05, 0.42, 0.85), (0.046, 0.058, 0.04), sides=6, rings=4, slot=PALE).mirror())

    # A long ear, a leaf open to the front and a little outward.
    ear = Shape(coarse)
    x, y, z = EAR
    ear.tube([at(y, z - 0.03, 0.024, 0.02, x=x), at(y - 0.02, z + 0.08, 0.064, 0.02, x=x + 0.018), at(y - 0.045, z + 0.2, 0.076, 0.018, x=x + 0.036),
              at(y - 0.075, z + 0.33, 0.056, 0.015, x=x + 0.05), at(y - 0.1, z + 0.44, 0.008, 0.006, x=x + 0.058)],
             sides=6, start='flat', end='point', side=(0.8, -0.6, 0), far=(3, [0, 2, 4]), slot=lambda u, angle, p: BLACK if u > 2.9 else INSIDE if angle > 90 else FUR)

    if ears != 1:
        for p in ear.points:
            p.z = z + (p.z - z) * ears
            p.y = y + (p.y - y) * ears

    fore = Shape(coarse)
    x, y, top = ELBOW
    fore.tube([at(y - 0.03, top + 0.12, 0.055, 0.09, 0.09, x=x * 0.75), at(y - 0.01, top - 0.05, 0.04, 0.05, 0.05, x=x), at(y, 0.2, 0.028, 0.032, 0.03, x=x), at(y + 0.005, 0.06, 0.026, 0.028, 0.028, x=x), at(y + 0.035, 0.0, 0.032, 0.062, 0.03, x=x)],
              sides=6, start='cone', end='flat', far=(3, [0, 2, 4]), slot=lambda u, angle, p: RUST)
    # The haunch, and the long foot flat on the ground.
    hind = Shape(coarse)
    x, y, top = HIP
    hind.tube([at(y - 0.02, top + 0.1, 0.07, 0.17, 0.15, x=x * 0.8), at(y + 0.01, top - 0.05, 0.08, 0.15, 0.14, x=x), at(y - 0.01, 0.17, 0.052, 0.08, 0.09, x=x), at(y - 0.1, 0.085, 0.032, 0.036, 0.042, x=x), at(y - 0.09, 0.03, 0.03, 0.03, 0.034, x=x)],
              sides=8, start='cone', end='cone', far=(3, [0, 2, 4]), slot=lambda u, angle, p: FUR if u < 1.7 else RUST)
    hind.tube([at(y - 0.15, 0.034, 0.034, 0.034, x=x), at(y + 0.06, 0.028, 0.04, 0.028, x=x), at(y + 0.2, 0.02, 0.034, 0.02, x=x)], sides=6, start='dome', end='dome', far=(3, [0, 2]), slot=PALE)
    return {'body': body, 'head': head, 'ear.r': ear, 'ear.l': Shape(coarse).add(ear).mirror_only(), 'leg.fr': fore, 'leg.rr': hind}


def left(spot):
    return (-spot[0], spot[1], spot[2])


def write(file, colours, ears=1.0, scut=BLACK):
    """Writes the model of a hare in these `colours` (see hare above)."""
    assemble(file, colours, lambda coarse: hare(coarse, ears, scut), kind='alone', shadow=(0.3, 0.5, 0.12), copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'}, parents={'ear.r': 'head', 'ear.l': 'head'},
             origins={'head': NECK, 'ear.r': EAR, 'ear.l': left(EAR), 'leg.fr': ELBOW, 'leg.fl': left(ELBOW), 'leg.rr': HIP, 'leg.rl': left(HIP)},
             shade={'body': dict(reach=0.4), 'head': dict(reach=0.25), 'ear.r': dict(reach=0.12), 'ear.l': dict(reach=0.12)})
