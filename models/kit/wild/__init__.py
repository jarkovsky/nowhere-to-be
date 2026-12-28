"""What the horned animals of the mountains share, the mouflon, the ibex and the chamois: thin legs on
narrow hoofs, and a goat's head on the neck it turns on. Each has a body, horns and a coat of its own."""
from kit.forms import Shape, at


def legs(coarse, elbow, stifle, stout, slots):
    """A fore leg and a hind one, on the animal's right side, from the shoulder at `elbow` and the hip at
    `stifle`, `stout` times as thick as they are long. `slots` are the colours from the top down: the
    shoulder, the leg below it, the pastern and the hoof."""
    fur, shank, sock, hoof = slots
    x, y, top = elbow
    t = stout * top

    def ring(ahead, up, w, front=None, back=None, inward=1.0, hard=False):
        return at(y + ahead * top, up * top, w * t, (front or w) * t, (back or front or w) * t, x=x * inward, hard=hard)

    fore = Shape(coarse)
    fore.tube([
        ring(0.02, 1.32, 0.07, 0.14, 0.13, inward=0.72), ring(0.01, 1.02, 0.1, 0.145, 0.135), ring(0, 0.75, 0.08, 0.095, 0.092),
        ring(0, 0.52, 0.064, 0.074, 0.064), ring(0, 0.42, 0.05, 0.052, 0.056), ring(0, 0.18, 0.05, 0.05, 0.054),
        ring(0.01, 0.09, 0.06, 0.064, 0.066, hard=True), ring(0.034, 0, 0.078, 0.1, 0.072),
    ], sides=6, slot=lambda u, angle, p: hoof if u > 6 else sock if u > 3.6 else shank if u > 1.4 else fur,
        start=('cone', 0.05), end='flat', far=(3, [1, 7]))
    x, y, top = stifle
    t = stout * top
    hind = Shape(coarse)
    hind.tube([
        ring(-0.01, 1.28, 0.08, 0.18, 0.18, inward=0.8), ring(-0.02, 0.9, 0.105, 0.15, 0.15), ring(-0.12, 0.68, 0.07, 0.08, 0.086),
        ring(-0.2, 0.52, 0.054, 0.058, 0.07), ring(-0.19, 0.42, 0.05, 0.052, 0.058), ring(-0.165, 0.18, 0.05, 0.05, 0.054),
        ring(-0.15, 0.09, 0.06, 0.064, 0.066, hard=True), ring(-0.125, 0, 0.078, 0.1, 0.072),
    ], sides=6, slot=lambda u, angle, p: hoof if u > 6 else sock if u > 3.6 else shank if u > 0.9 else fur,
        start=('cone', 0.05), end='flat', far=(3, [0, 3, 7]))
    return fore, hind


def details(ear, eye, nose, slots):
    """The small things of a head, left off far away: an ear held out from its root at `ear` (x, y, z), and how
    long it is; an eye and the end of the nose. `slots` are the colours of the ear and of the dark things."""
    fur, dark = slots
    (x, y, z), length = ear
    small = Shape()
    small.tube([at(y, z, 0.035, 0.022, x=x), at(y - 0.03, z + 0.18 * length, 0.05, 0.022, x=x + 0.5 * length),
                at(y - 0.06, z + 0.3 * length, 0.01, 0.008, x=x + length)],
               sides=4, start='flat', end='point', side=(0, 0.6, 0.8), slot=fur)
    small.ball(eye, (0.013, 0.026, 0.023), sides=5, rings=2, slot=dark)
    return small.mirror().ball(nose, (0.034, 0.018, 0.024), sides=5, rings=2, slot=dark)


def left(spot):
    """The same place on the animal's left side."""
    return (-spot[0], spot[1], spot[2])


def joints(neck, elbow, stifle, **others):
    """Where the parts turn, and which legs are the mirror of which, as `assemble` wants them."""
    return dict(
        origins=dict({'head': neck, 'leg.fr': elbow, 'leg.fl': left(elbow), 'leg.rr': stifle, 'leg.rl': left(stifle)}, **others),
        copies={'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'})
