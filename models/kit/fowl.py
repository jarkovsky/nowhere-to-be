"""The farmyard's chickens: the hen and the rooster are one bird with different numbers."""
from .forms import Shape, at

# The feathers are white and a pale grey, which the game multiplies by the bird's own colour.
COLOURS = ['#ffffff', '#dedede', '#c8302a', '#e0a942', '#1f1c19', '#2f5546', '#3e3a6b']
FEATHER, WING, COMB, BEAK, EYE, GREEN, BLUE = range(7)

#: Where the parts turn, on a hen: the base of the neck, the shoulders and the hips.
NECK = (0, 0.14, 0.46)
SHOULDER = (0.165, 0.12, 0.48)
HIP = (0.07, 0.02, 0.24)
#: A rooster is this much larger than a hen.
COCK = 1.2


def chicken(coarse, cock=False):
    """The shapes of a hen by node name, or of a rooster: larger, with a tall comb, long wattles
    and a tail of dark, arching feathers."""
    body = Shape(coarse)
    body.tube([
        at(-0.3, 0.46, 0.04),
        at(-0.24, 0.44, 0.11, 0.1, 0.11),
        at(-0.1, 0.39, 0.175, 0.16, 0.18),
        at(0.06, 0.37, 0.19, 0.17, 0.2),
        at(0.2, 0.39, 0.165, 0.16, 0.18),
        at(0.27, 0.42, 0.1, 0.1, 0.11),
        at(0.31, 0.43, 0.04),
    ], sides=8, sub=2, way=(0, 1, 0), start='point', end='point', far=(4, [0, 2, 4, 6]))
    plumes = Shape(coarse)
    if cock:
        # Sickle feathers: up from the rump, over and down again.
        plumes.tube([at(-0.16, 0.48, 0.04, 0.07), at(-0.36, 0.7, 0.035, 0.1), at(-0.52, 0.76, 0.03, 0.09),
                     at(-0.62, 0.66, 0.02, 0.05), at(-0.66, 0.56, 0.01, 0.01)],
                    sides=4, sub=2, slot=GREEN, start='cone', end='point', far=(3, [0, 2, 4]))
        if not coarse:
            plumes.tube([at(-0.18, 0.46, 0.03, 0.05), at(-0.36, 0.58, 0.03, 0.07), at(-0.5, 0.54, 0.02, 0.05),
                         at(-0.56, 0.44, 0.01, 0.01)], sides=4, slot=BLUE, start='cone', end='point')
    else:
        body.tube([at(-0.16, 0.46, 0.045, 0.08), at(-0.29, 0.58, 0.04, 0.1), at(-0.36, 0.66, 0.025, 0.07),
                   at(-0.4, 0.72, 0.01, 0.01)], sides=4, start='cone', end='point', far=(3, [0, 1, 3]))

    neck = Shape(coarse)
    neck.tube([
        at(0.13, 0.44, 0.11, 0.12, 0.12),
        at(0.2, 0.58, 0.085 if cock else 0.078, 0.085, 0.09),
        at(0.24, 0.69, 0.066, 0.066, 0.064),
        at(0.3, 0.72, 0.054, 0.054, 0.054),
    ], sides=6, sub=2, start='cone', end=('dome', 0.035), far=(3, [0, 2, 3]))
    face = Shape(coarse)
    face.tube([at(0.325, 0.717, 0.029, 0.027), at(0.415, 0.695, 0.004, 0.004)],
              sides=4, slot=BEAK, start='flat', end='point', far=(3, None))
    tall = 0.075 if cock else 0.04
    face.tube([at(0.2, 0.745, 0.01, 0.01), at(0.235, 0.765, 0.014, tall * 0.8, 0.03), at(0.29, 0.765, 0.014, tall, 0.03),
               at(0.335, 0.745, 0.01, 0.01)], sides=4, slot=COMB, start='point', end='point', far=(3, None))
    if not coarse:
        face.ball((0, 0.335, 0.66 if not cock else 0.645), (0.016, 0.02, 0.045 if cock else 0.028),
                  sides=4, rings=2, slot=COMB)
        face.add(Shape().ball((0.051, 0.285, 0.727), (0.008, 0.014, 0.014), sides=4, rings=2, slot=EYE).mirror())

    wing = Shape(coarse)
    wing.tube([at(0.18, 0.46, 0.01, x=0.165), at(0.1, 0.45, 0.03, 0.075, x=0.175), at(-0.03, 0.43, 0.034, 0.095, x=0.188),
               at(-0.16, 0.44, 0.026, 0.06, x=0.172), at(-0.25, 0.46, 0.01, x=0.14)],
              sides=6, slot=WING, start='point', end='point', far=(3, [0, 2, 4]))

    leg = Shape(coarse)
    leg.tube([at(0.02, 0.24, 0.022, x=0.07), at(0.02, 0.03, 0.017, x=0.07)],
             sides=4, slot=BEAK, start=('cone', 0.03), end='flat', far=(3, None))
    leg.tube([at(-0.03, 0.02, 0.022, 0.018, x=0.07), at(0.04, 0.016, 0.045, 0.014, x=0.07), at(0.105, 0.01, 0.01, 0.006, x=0.07)],
             sides=4, slot=BEAK, start='cone', end='point', far=(3, None))

    shapes = {'body.coat': body, 'head': face, 'head.coat': neck, 'wing.r.coat': wing, 'leg.r': leg}
    if cock:
        shapes['body'] = plumes
        for shape in shapes.values():
            shape.scaled(COCK)
    # The wing and the leg are built on the right and shown on the left too.
    shapes['wing.l.coat'] = Shape(coarse).add(wing).mirror_only()
    shapes['leg.l'] = Shape(coarse).add(leg).moved((-2 * HIP[0] * (COCK if cock else 1), 0, 0))
    return shapes


def joints(cock=False):
    """Where the nodes of a hen or a rooster turn, by node name."""
    k = COCK if cock else 1
    found = {'head': NECK, 'wing.r': SHOULDER, 'wing.l': (-SHOULDER[0], SHOULDER[1], SHOULDER[2]),
             'leg.r': HIP, 'leg.l': (-HIP[0], HIP[1], HIP[2])}
    return {name: tuple(v * k for v in spot) for name, spot in found.items()}
