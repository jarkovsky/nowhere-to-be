# The formula racing car: a modern single-seater with open wheels on broad slick tyres, a long
# nose over a front wing, the driver low in the tub under a hoop, an air intake over his head,
# pods at the sides and a wing behind. Blender -b --factory-startup -P models/formula.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.odd import *  # noqa: E402,F403

PAINT = '#ffffff'
CARBON = '#33383d'
LINING = '#2a2e33'
CREAM = '#efe8d6'
BAND = '#e8c84a'
INLET = '#17191b'

# The wheels: where the axles are, and each pair's distance out, radius and width.
FRONT_AXLE, REAR_AXLE = 1.55, -1.55
STEERED = dict(x=0.8, radius=0.36, width=0.34)
DRIVEN = dict(x=0.79, radius=0.38, width=0.42)
RIM = 0.235

# The tub and the nose in one, from the tip back to the gearbox.
TUB = [
    key(2.56, 0.03, 0.225, 0.265, 2.2, 2.2),
    key(2.53, 0.07, 0.2, 0.29, 2.2, 2.2),
    key(2.44, 0.105, 0.185, 0.335, 2.3, 2.4),
    key(2.05, 0.15, 0.185, 0.435, 2.4, 2.6),
    key(1.55, 0.2, 0.19, 0.55, 2.6, 3.0),
    key(1.0, 0.265, 0.16, 0.63, 3.0, 3.4, 0.46),
    key(0.6, 0.31, 0.135, 0.665, 3.6, 3.6, 0.44),
    key(0.15, 0.345, 0.12, 0.69, 4.0, 3.6, 0.44),
    key(-0.35, 0.36, 0.12, 0.72, 4.0, 3.6, 0.44),
    key(-0.95, 0.32, 0.13, 0.62, 3.0, 3.2, 0.46),
    key(-1.4, 0.2, 0.16, 0.48, 2.6, 2.8),
    key(-1.85, 0.12, 0.21, 0.4, 2.4, 2.6),
]
# The cover over the engine, from the intake above the driver's head down to a fin at the back.
COVER = [
    key(-0.24, 0.095, 0.66, 1.01, 2.2, 2.4, 0.5),
    key(-0.33, 0.15, 0.58, 1.055, 2.1, 2.4, 0.46),
    key(-0.56, 0.2, 0.5, 1.07, 1.9, 2.6, 0.36),
    key(-1.0, 0.18, 0.42, 0.96, 1.7, 2.6, 0.3),
    key(-1.5, 0.11, 0.36, 0.8, 1.6, 2.4, 0.28),
    key(-1.93, 0.035, 0.36, 0.66, 1.6, 2.2, 0.3),
]
# The right-hand pod: a deep inlet at the front, cut under at its foot and drawn in to the back.
POD = [
    key(0.27, 0.23, 0.34, 0.64, 3.4, 2.6, 0.6, 0.51),
    key(0.03, 0.25, 0.27, 0.665, 3.2, 2.4, 0.62, 0.53),
    key(-0.5, 0.24, 0.2, 0.625, 3.0, 2.3, 0.62, 0.51),
    key(-1.0, 0.17, 0.17, 0.52, 2.6, 2.3, 0.6, 0.39),
    key(-1.42, 0.1, 0.16, 0.42, 2.4, 2.3, 0.55, 0.22),
]
# The floor from above, its right-hand edge from the front round to the back.
FLOOR = [(0.12, 1.02), (0.46, 0.98, 0.08), (0.74, 0.54, 0.15), (0.83, 0.26, 0.1), (0.83, -0.9, 0.08), (0.62, -1.08, 0.1), (0.54, -1.3, 0.1), (0.52, -2.0)]
COCKPIT = (0.42, -0.32)


def tub(far):
    solid = hull(TUB, PAINT, far=far)
    if not far:
        front, back = COCKPIT
        opening = [(-0.235, back), (0.235, back), (0.235, front, 0.16), (-0.235, front, 0.16)]
        cut(solid, prism(rounded(opening, 3), 0.36, 1.2, LINING, ABOVE))
    return solid


def pod(far):
    solid = hull(POD, PAINT, 14, far=far)
    if not far:
        window(solid, [(0.34, 0.385, 0.03), (0.69, 0.385, 0.04), (0.69, 0.6, 0.05), (0.34, 0.6, 0.03)], FRONT, (0, 0.27, 0), 0.12, both=False, colour=INLET)
        # The outlet at its back, where the air leaves.
        paint(solid, INLET, lambda at: at.y < POD[-1][0] + 1e-4)
    return mirrored(solid)


def cover(far):
    solid = hull(COVER, PAINT, 14, far=far)
    if not far:
        window(solid, [(-0.06, 0.77, 0.03), (0.06, 0.77, 0.03), (0.05, 0.96, 0.04), (-0.05, 0.96, 0.04)], FRONT, (0, COVER[0][0], 0), 0.1, both=False, colour=INLET)
    return solid


def suspension(m, y, wheel, root, top, low):
    """The wishbones, the rod between them and the brake's drum of the two wheels of an axle."""
    if m.far:
        return
    hub = wheel['x'] - wheel['width'] / 2 + 0.01
    radius = wheel['radius']
    for side in (-1, 1):
        for end in (0.3, -0.22):
            m.add('trim', bar((side * root, y + end, top), (side * hub, y, radius + 0.12), 0.05, 0.018, CARBON))
            m.add('trim', bar((side * root, y + end, low), (side * hub, y, radius - 0.14), 0.05, 0.018, CARBON))
        rod = ((low + 0.02, radius + 0.08) if y > 0 else (top + 0.04, radius - 0.1))
        m.add('trim', bar((side * root, y - 0.05, rod[0]), (side * hub, y - 0.05, rod[1]), 0.03, 0.03, CARBON))
        m.add('trim', move(lathe([(0, -0.06), (0.13, -0.06), (0.13, 0.06), (0, 0.06)], 10, LINING), (side * (hub - 0.04), y, radius)))


def build(m):
    far = m.far

    m.add('painted', tub(far), 60)
    m.add('painted', cover(far), 60)
    m.add('painted', pod(far), 60)
    if not far:
        # A pale stripe along the top of the nose, from its tip to the cockpit.
        m.add('trim', stripe(TUB, 2.44, 0.45, 0.04, 0.003, CREAM), casts=False)

    # The floor, wide between the wheels and drawn in ahead of the back ones, its raised edges,
    # and the diffuser sweeping up behind.
    outline = rounded(FLOOR + [(-x, y, *r) for x, y, *r in reversed(FLOOR)], 1 if far else 3)
    m.add('trim', prism(outline, 0.075, 0.11, CARBON, ABOVE))
    m.add('trim', prism([(-1.72, 0.085), (-2.12, 0.27), (-2.12, 0.3), (-1.72, 0.115)], -0.5, 0.5, CARBON))
    if not far:
        m.add('trim', mirrored(box((0.02, 1.1, 0.07), (0.82, -0.32, 0.13), CARBON)))
        # A board standing on the floor either side of the tub, ahead of the pods.
        m.add('trim', mirrored(prism(rounded([(1.0, 0.1), (0.96, 0.27, 0.06), (0.62, 0.41, 0.1), (0.42, 0.4), (0.42, 0.1)], 3), 0.435, 0.452, CARBON)))
        for x in (0.06, 0.27, 0.48):
            m.add('trim', mirrored(prism([(-1.74, 0.09), (-2.124, 0.1), (-2.124, 0.28), (-1.74, 0.11)], x - 0.009, x + 0.009, LINING)))

    # The front wing: a plane right across under the nose, swept back to its tips, two flaps
    # over it on each side, an end plate at each tip and the two posts it hangs from.
    m.add('trim', blade([(x, 2.67 - 0.3 * abs(x) ** 1.6, 0.15, 2.36 - 0.2 * abs(x) ** 1.6, 0.165, 0.03) for x in (-0.93, -0.6, -0.3, 0, 0.3, 0.6, 0.93)], CARBON))
    for part, colour, inner, outer in (
        ('trim', CARBON, (2.44, 0.215, 2.24, 0.275), (2.26, 0.215, 2.11, 0.275)),
        ('painted', PAINT, (2.3, 0.29, 2.14, 0.37), (2.18, 0.28, 2.04, 0.35)),
    ):
        m.add(part, mirrored(blade([(0.14, *inner, 0.016), (0.93, *outer, 0.016)], colour)))
    tip = prism(rounded([(2.46, 0.115), (2.44, 0.19), (2.2, 0.345, 0.08), (2.0, 0.37), (2.0, 0.115)], 1 if far else 3), 0.925, 0.948, PAINT)
    m.add('painted', mirrored(tip))
    if not far:
        m.add('trim', mirrored(prism([(2.52, 0.165), (2.52, 0.215), (2.4, 0.2), (2.4, 0.165)], 0.05, 0.07, CARBON)))

    # The rear wing: two planes between end plates that reach down to the diffuser, a small
    # plane under them, the post that carries it all and the crash box with the rain lamp.
    m.add('trim', blade([(x, -1.97, 0.835, -2.21, 0.88, 0.03) for x in (-0.5, 0.5)], CARBON))
    m.add('painted', blade([(x, -2.17, 0.91, -2.32, 1.03, 0.028) for x in (-0.5, 0.5)], PAINT))
    m.add('trim', blade([(x, -2.05, 0.44, -2.21, 0.48, 0.03) for x in (-0.5, 0.5)], CARBON))
    end = prism(rounded([(-1.93, 0.97), (-1.98, 1.07, 0.03), (-2.34, 1.07, 0.03), (-2.34, 0.62), (-2.08, 0.62), (-1.97, 0.72)], 2), 0.495, 0.52, PAINT)
    m.add('painted', mirrored(end))
    m.add('trim', mirrored(prism([(-2.335, 0.64), (-2.27, 0.3), (-2.13, 0.3), (-2.085, 0.64)], 0.498, 0.517, CARBON)))
    m.add('trim', prism([(-1.78, 0.4), (-1.99, 0.84), (-2.09, 0.84), (-1.93, 0.4)], -0.018, 0.018, CARBON))
    crash = box((0.16, 0.42, 0.14), (0, -2.02, 0.36), CARBON)
    m.add('trim', crash if far else soften(crash, 0.02, 1))
    square_lamp(m, 'lamp.tail', (0, -2.232, 0.37), (0.06, 0.07), -1, housing=LINING, proud=0.02, rim=0.012, both=False)
    square_lamp(m, 'lamp.reverse', (0.062, -2.232, 0.37), (0.028, 0.05), -1, housing=LINING, lens=WHITE, proud=0.02, rim=0.008)

    # Small lamps in pods against the nose.
    if not far:
        lamp_pod = lathe([(0, -0.13), (0.028, -0.09), (0.04, 0), (0.04, 0.05), (0.03, 0.062), (0, 0.062)], 8, CARBON, axis=1)
        m.add('trim', mirrored(move(lamp_pod, (0.172, 2.0, 0.33))), 60)
    m.add('lamp.head', mirrored(move(lathe([(0, 0.05), (0.029, 0.05), (0.029, 0.066), (0, 0.074)], 8, WARM, axis=1), (0.172, 2.0, 0.33))))

    suspension(m, FRONT_AXLE, STEERED, 0.17, 0.5, 0.28)
    suspension(m, REAR_AXLE, DRIVEN, 0.14, 0.38, 0.22)

    if not far:
        # The driver: shoulders, arms to the wheel and a helmet with the paint's stripe over it.
        shoulders = box((0.4, 0.2, 0.2), (0, -0.17, 0.59), CREAM)
        m.add('trim', soften(shoulders, 0.05, 2))
        for side in (-1, 1):
            m.add('trim', bar((side * 0.17, -0.13, 0.6), (side * 0.11, 0.19, 0.6), 0.08, 0.08, CREAM))
        m.add('trim', box((0.26, 0.03, 0.13), (0, 0.23, 0.62), LINING))
        m.add('trim', ball(0.15, (0, -0.15, 0.82), CREAM, (1, 1.1, 1)))
        m.add('trim', ball(0.146, (0, -0.116, 0.832), LINING, (1, 1.1, 0.42)))
        m.add('painted', move(lathe([(0.12, -0.03), (0.158, -0.03), (0.158, 0.03), (0.12, 0.03)], 12, PAINT), (0, -0.156, 0.82)))
        # The padding round his head.
        m.add('trim', soften(box((0.36, 0.09, 0.16), (0, -0.33, 0.74), LINING), 0.03, 1))
        m.add('trim', mirrored(soften(box((0.075, 0.4, 0.1), (0.2, -0.12, 0.7), LINING), 0.03, 1)))

        # The hoop over the cockpit, on its post ahead of the driver.
        hoop = [(-0.255, -0.39, 0.74), (-0.272, -0.13, 0.885)]
        hoop += [(0.272 * math.sin(a), 0.09 + 0.27 * math.cos(a), 0.905 + 0.01 * math.cos(a)) for a in [math.radians(-90 + 22.5 * k) for k in range(9)]]
        hoop += [(0.272, -0.13, 0.885), (0.255, -0.39, 0.74)]
        m.add('trim', pipe(hoop, 0.027, CARBON, 8), 70)
        m.add('trim', bar((0, 0.6, 0.64), (0, 0.345, 0.9), 0.03, 0.09, CARBON, up=(1, 0, 0)))

        # Mirrors on their stalks, the camera on top and the exhaust.
        m.add('trim', mirrored(bar((0.3, 0.5, 0.62), (0.57, 0.42, 0.75), 0.03, 0.02, CARBON)))
        head = box((0.2, 0.07, 0.09), (0.62, 0.41, 0.77), PAINT)
        m.add('painted', mirrored(soften(head, 0.02, 1)))
        m.add('trim', mirrored(box((0.16, 0.012, 0.06), (0.62, 0.372, 0.77), SILVERED)))
        m.add('trim', box((0.1, 0.2, 0.035), (0, -0.6, 1.085), CARBON))
        exhaust(m, (0, -1.8, 0.5), (0, -1.99, 0.535), 0.04)

        # Three slots in the top of each pod to let the heat out.
        top = curves(POD)
        for y in (-0.5, -0.6, -0.7):
            _, half, _, high, *_, x = top(y)
            m.add('trim', mirrored(box((half * 0.9, 0.04, 0.012), (x - 0.02, y, high - 0.002), INLET)), casts=False)

    for letter, y, wheel in (('f', FRONT_AXLE, STEERED), ('r', REAR_AXLE, DRIVEN)):
        stand_wheels(m, letter, y, wheel['x'], wheel['radius'], lambda plain, w=wheel: slick_wheel(w['radius'], w['width'], RIM, BAND, plain=plain))

    # A racing car wears no number plates.
    m.point('hitch', (0, -2.49, 0.3), (0, 0, 180))
    m.point('winch', (0, 2.69, 0.22))
    m.point('lamp.beam', (0, 2.08, 0.33))
    m.point('seat', (0, -0.1, 0.5))
    m.point('rack', (0, -2.14, 1.075))
    m.point('flag', (0.51, -2.27, 1.07))
    m.point('teddy', (0.52, -0.23, 0.66))


make('garage', build, __file__)
