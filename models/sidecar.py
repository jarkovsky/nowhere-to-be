# The motorcycle and sidecar: an old touring machine with a flat twin engine and wire wheels,
# a sidecar like a small boat on its right, the rider in a pale helmet and a dog sitting up
# in the sidecar. Blender -b --factory-startup -P models/sidecar.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.odd import *  # noqa: E402,F403

GREEN = '#456353'
CREAM = '#e9e1cb'
SADDLE = '#3a2a22'
ALLOY = '#8e9490'
CHROME = '#b8bcb5'
FRAME = '#2a2e30'
SCREEN = '#9db7b6'
BLANKET = '#8a7a5c'
COAT = '#6b5a43'
TROUSERS = '#46525e'
SKIN = '#d6a585'
HELMET = '#efe8d6'
BOOT = '#2d2420'
DOG = '#8a5f3c'
EAR = '#6b4629'
MUZZLE = '#e6d8bd'
SCARF = '#b5433a'

# The motorcycle's middle and the sidecar's, and the three wheels: across, along, radius, width.
BIKE, CAR = -0.42, 0.42
LEADING = (BIKE, 0.71, 0.35, 0.13)
DRIVING = (BIKE, -0.71, 0.35, 0.14)
THIRD = (0.86, -0.21, 0.33, 0.13)
# Where the rider sits and where the dog does.
SEAT = (BIKE, -0.32, 0.9)
PLACE = (CAR, -0.1, 0.78)

TANK = [
    key(0.39, 0.05, 0.82, 0.93, x=BIKE),
    key(0.33, 0.12, 0.76, 0.98, x=BIKE),
    key(0.18, 0.16, 0.73, 1.0, x=BIKE),
    key(-0.02, 0.145, 0.74, 0.97, x=BIKE),
    key(-0.16, 0.09, 0.78, 0.92, x=BIKE),
]
PAD = [
    key(-0.06, 0.05, 0.83, 0.88, x=BIKE),
    key(-0.16, 0.09, 0.83, 0.895, x=BIKE),
    key(-0.36, 0.15, 0.84, 0.91, 2.6, x=BIKE),
    key(-0.48, 0.16, 0.85, 0.93, 2.6, x=BIKE),
    key(-0.53, 0.1, 0.87, 0.93, x=BIKE),
]
# The sidecar's body from its nose to its tail.
SHELL = [
    key(1.1, 0.035, 0.45, 0.52, x=CAR),
    key(1.04, 0.1, 0.4, 0.58, x=CAR),
    key(0.86, 0.19, 0.34, 0.66, x=CAR),
    key(0.5, 0.285, 0.3, 0.745, 2.5, 2.6, x=CAR),
    key(0.1, 0.32, 0.29, 0.785, 2.6, 2.8, x=CAR),
    key(-0.4, 0.32, 0.29, 0.8, 2.6, 2.8, x=CAR),
    key(-0.68, 0.27, 0.32, 0.775, 2.5, 2.6, x=CAR),
    key(-0.82, 0.17, 0.4, 0.7, x=CAR),
    key(-0.86, 0.08, 0.47, 0.63, x=CAR),
]
OPENING = [(CAR - 0.22, -0.42, 0.06), (CAR + 0.22, -0.42, 0.06), (CAR + 0.22, 0.24, 0.14), (CAR - 0.22, 0.24, 0.14)]


def cylinder():
    """One of the engine's two cylinders, standing out to the right: four fins and a bright cover."""
    profile = [(0, 0.34, CHROME), (0.05, 0.34, CHROME), (0.078, 0.31, CHROME), (0.078, 0.25, ALLOY)]
    for k in range(3):
        profile += [(0.092, 0.235 - k * 0.047, ALLOY), (0.062, 0.195 - k * 0.047, ALLOY)]
    return spun(profile + [(0.062, 0.08, ALLOY), (0, 0.08, ALLOY)], 8)


def motorcycle(m):
    far = m.far
    m.add('trim', hull(TANK, GREEN, 12, 2, far=far), 60)
    if not far:
        m.add('trim', hull(PAD, SADDLE, 8, 2), 60)
    case = box((0.22, 0.4, 0.3), (BIKE, 0.08, 0.47), ALLOY)
    m.add('trim', case if far else soften(case, 0.04, 2))
    for side in (-1, 1):
        # The fork: a dark leg up from the axle and a bright tube above it.
        x = BIKE + side * 0.088
        if far:
            m.add('trim', bar((x, 0.71, 0.35), (x, 0.455, 0.97), 0.04, 0.04, FRAME, up=(0, 1, 0)))
            continue
        m.add('trim', pipe([(x, 0.71, 0.35), (x, 0.6, 0.62)], 0.027, FRAME, 6), 50)
        m.add('trim', pipe([(x, 0.6, 0.62), (x, 0.455, 0.97)], 0.02, CHROME, 5), 50)
    if far:
        m.add('trim', box((0.6, 0.1, 0.12), (BIKE, 0.07, 0.47), ALLOY))
        return

    # The frame: one loop round the engine, the stays back to the axle and the steering head.
    m.add('trim', pipe([(BIKE, 0.44, 0.92), (BIKE, 0.36, 0.33), (BIKE, -0.3, 0.3), (BIKE, -0.22, 0.78)], 0.02, FRAME, 6, loop=True), 50)
    for side in (-1, 1):
        x = BIKE + side * 0.075
        m.add('trim', pipe([(x, -0.22, 0.78), (x, -0.71, 0.35), (x, -0.3, 0.3)], 0.015, FRAME, 5), 50)
    m.add('trim', pipe([(BIKE, 0.475, 0.82), (BIKE, 0.43, 1.0)], 0.03, FRAME, 6), 50)
    for y, z in ((0.455, 0.97), (0.5, 0.86)):
        m.add('trim', box((0.22, 0.05, 0.03), (BIKE, y, z), FRAME))

    # The engine: a cylinder out to each side, the round cover on its front, the gearbox and the shaft.
    for solid in (cylinder(), left(cylinder())):
        m.add('trim', move(solid, (BIKE, 0.09, 0.47)), 50)
    m.add('trim', move(lathe([(0, 0), (0.105, 0), (0.105, 0.03), (0.07, 0.05), (0, 0.05)], 10, ALLOY, axis=1), (BIKE, 0.27, 0.48)), 50)
    m.add('trim', soften(box((0.18, 0.24, 0.22), (BIKE, -0.24, 0.45), ALLOY), 0.03, 1))
    m.add('trim', pipe([(BIKE + 0.09, -0.34, 0.37), (BIKE + 0.09, -0.71, 0.35)], 0.022, FRAME, 6), 50)
    m.add('trim', move(spun([(0, 0.135, ALLOY), (0.06, 0.135, ALLOY), (0.085, 0.11, ALLOY), (0.085, 0.07, ALLOY), (0, 0.07, ALLOY)], 8), (BIKE, -0.71, 0.35)), 50)
    for side in (-1, 1):
        # The exhaust: down from the cylinder, back under it and into a long silencer.
        x = BIKE + side * 0.17
        m.add('trim', pipe([(BIKE + side * 0.21, 0.17, 0.42), (BIKE + side * 0.21, 0.25, 0.32), (x, 0.12, 0.25), (x, -0.42, 0.25)], 0.02, CHROME, 6), 50)
        silencer = lathe([(0, -1.04), (0.03, -1.04), (0.05, -0.92), (0.05, -0.5), (0.022, -0.4), (0, -0.4)], 8, CHROME, axis=1)
        m.add('trim', move(silencer, (x, 0, 0.26)), 50)
    m.add('trim', pipe([(BIKE - 0.27, -0.17, 0.31), (BIKE + 0.27, -0.17, 0.31)], 0.016, FRAME, 5), 50)

    # The headlamp in its shell, the handlebars and their grips.
    shell = lathe([(0, -0.16), (0.05, -0.14), (0.094, -0.03), (0.094, 0), (0, 0)], 10, GREEN, axis=1)
    m.add('trim', move(shell, (BIKE, 0.6, 0.93)), 50)
    round_lamp(m, 'lamp.head', (BIKE, 0.6, 0.93), 0.082, 1, bezel=CHROME, proud=0.02, both=False)
    bars = [(0.36, 0.3, 1.05), (0.2, 0.37, 1.07), (0.07, 0.44, 1.0)]
    m.add('trim', pipe([(BIKE - x, y, z) for x, y, z in bars] + [(BIKE + x, y, z) for x, y, z in reversed(bars)], 0.013, CHROME, 6), 50)
    for side in (-1, 1):
        m.add('trim', pipe([(BIKE + side * 0.37, 0.296, 1.049), (BIKE + side * 0.26, 0.344, 1.062)], 0.02, FRAME, 6), 50)

    # A pale panel on each side of the tank, its cap, and the saddle's springs.
    for side in (-1, 1):
        oval = [(0.15 + 0.115 * math.cos(a), 0.862 + 0.05 * math.sin(a)) for a in [math.pi * k / 6 for k in range(12)]]
        inner, outer = sorted((BIKE + side * 0.12, BIKE + side * 0.159))
        m.add('trim', prism(oval, inner, outer, CREAM), casts=False)
        m.add('trim', stack([(0, 0), (0.024, 0), (0.024, 0.1), (0, 0.1)], 6, FRAME, (BIKE + side * 0.09, -0.45, 0.76)), 50)
    m.add('trim', stack([(0, 0), (0.035, 0), (0.035, 0.018), (0, 0.026)], 8, CHROME, (BIKE, 0.2, 0.995)), 50)

    # The mudguards, a carrier behind the saddle and the lamp on the tail.
    m.add('trim', guard((BIKE, 0.71, 0.35), 0.385, 48, 168, 0.075, GREEN, 5), 50)
    m.add('trim', guard((BIKE, -0.71, 0.35), 0.385, 50, 205, 0.08, GREEN), 50)
    m.add('trim', pipe([(BIKE - 0.1, -0.58, 0.8), (BIKE - 0.1, -1.0, 0.8), (BIKE + 0.1, -1.0, 0.8), (BIKE + 0.1, -0.58, 0.8)], 0.012, FRAME, 5), 50)
    for side in (-1, 1):
        m.add('trim', pipe([(BIKE + side * 0.1, -0.98, 0.8), (BIKE + side * 0.075, -0.71, 0.35)], 0.01, FRAME, 4), 50)
    square_lamp(m, 'lamp.tail', (BIKE, -1.085, 0.56), (0.06, 0.05), -1, housing=FRAME, proud=0.05, rim=0.008, both=False)


def rider(far):
    """The rider, sitting forward to the bars, round the place where he sits."""
    x = BIKE
    torso = bar((x, -0.33, 1.02), (x, -0.14, 1.5), 0.36, 0.2, COAT, up=(0, 1, 0))
    head = ball(0.125, (x, -0.085, 1.7), HELMET, (1, 1.08, 0.76), 6 if far else 8, 3 if far else 5)
    if far:
        solid = join(torso, head)
        for side in (-1, 1):
            join(solid, bar((x + side * 0.12, -0.3, 0.94), (x + side * 0.2, -0.1, 0.38), 0.12, 0.12, TROUSERS, up=(0, 1, 0)))
            join(solid, bar((x + side * 0.2, -0.14, 1.45), (x + side * 0.32, 0.31, 1.07), 0.09, 0.09, COAT))
        join(solid, ball(0.1, (x, -0.07, 1.63), SKIN, (0.95, 1.0, 1.1), 6, 3))
        return move(solid, [-v for v in SEAT])
    solid = soften(torso, 0.06, 1)
    join(solid, soften(box((0.3, 0.26, 0.18), (x, -0.33, 0.985), TROUSERS), 0.05, 1))
    join(solid, ball(0.1, (x, -0.07, 1.63), SKIN, (0.95, 1.0, 1.1), 6, 4))
    join(solid, head)
    # His goggles and their strap.
    join(solid, box((0.15, 0.04, 0.04), (x, 0.014, 1.63), SADDLE))
    join(solid, stack([(0, 0), (0.106, 0), (0.106, 0.02), (0, 0.02)], 8, SADDLE, (x, -0.078, 1.62)))
    join(solid, soften(box((0.23, 0.2, 0.07), (x, -0.13, 1.5), COAT), 0.03, 1))
    for side in (-1, 1):
        limbs = (
            ((x + side * 0.19, -0.14, 1.46), (x + side * 0.29, 0.09, 1.23), 0.1, COAT, (0, 0, 1)),
            ((x + side * 0.29, 0.07, 1.245), (x + side * 0.32, 0.31, 1.07), 0.085, COAT, (0, 0, 1)),
            ((x + side * 0.1, -0.32, 0.96), (x + side * 0.2, 0.08, 0.83), 0.135, TROUSERS, (0, 0, 1)),
            ((x + side * 0.2, 0.07, 0.86), (x + side * 0.21, -0.15, 0.4), 0.105, TROUSERS, (0, 1, 0)),
        )
        for start, end, thick, colour, up in limbs:
            limb = bar(start, end, thick, thick, colour, up=up)
            join(solid, soften(limb, thick * 0.3, 1) if colour == COAT else limb)
        join(solid, ball(0.05, (x + side * 0.32, 0.32, 1.062), BOOT, (1, 1, 1), 6, 4))
        join(solid, soften(box((0.1, 0.25, 0.1), (x + side * 0.21, -0.1, 0.36), BOOT), 0.03, 1))
    return move(solid, [-v for v in SEAT])


def dog(far):
    """The dog sitting up in the sidecar with a scarf round its neck, round the place where it sits."""
    x = CAR
    chest = turn(box((0.25, 0.24, 0.42), (x, -0.12, 0.84), DOG), 'X', -8, (x, -0.12, 0.7))
    head = ball(0.105, (x, -0.03, 1.13), DOG, (1, 1.12, 0.95), 6 if far else 8, 3 if far else 5)
    if far:
        return move(join(chest, head), [-v for v in PLACE])
    solid = join(soften(chest, 0.07, 1), head)
    join(solid, ball(0.062, (x, 0.1, 1.095), MUZZLE, (0.95, 1.5, 0.85), 8, 4))
    join(solid, ball(0.024, (x, 0.19, 1.11), BOOT, (1, 1, 1), 6, 3))
    join(solid, stack([(0, 0), (0.115, 0), (0.125, 0.027), (0.115, 0.055), (0, 0.055)], 8, SCARF, (x, -0.075, 0.99)))
    join(solid, bar((x + 0.08, -0.13, 1.02), (x + 0.17, -0.38, 1.07), 0.075, 0.018, SCARF))
    for side in (-1, 1):
        ear = soften(box((0.03, 0.1, 0.15), (x + side * 0.108, -0.05, 1.105), EAR), 0.012, 1)
        join(solid, turn(ear, 'Y', side * 12, (x + side * 0.1, -0.05, 1.18)))
        join(solid, ball(0.015, (x + side * 0.048, 0.062, 1.168), BOOT, (1, 1, 1), 6, 3))
        join(solid, ball(0.042, (x + side * 0.085, 0.225, 0.8), DOG, (1, 1.25, 0.7), 6, 3))
    return move(solid, [-v for v in PLACE])


def car(m):
    far = m.far
    body = hull(SHELL, GREEN, 12, 2, far=far)
    if not far:
        cut(body, prism(rounded(OPENING, 3), 0.42, 1.2, SADDLE, ABOVE))
    m.add('trim', body, 60)
    # Its wheel's mudguard and the tubes that join it to the motorcycle.
    m.add('trim', guard(THIRD[:3], 0.365, 15, 175, 0.08, GREEN, 3 if far else 6), 50)
    for y in (0.3, -0.45):
        m.add('trim', pipe([(BIKE + 0.04, y, 0.34), (CAR + 0.25, y, 0.268)], 0.022, FRAME, 5), 50)
    if far:
        return
    m.add('trim', pipe([(CAR - 0.1, -0.21, 0.3), (THIRD[0] - 0.05, -0.21, 0.33)], 0.025, FRAME, 6), 50)
    m.add('trim', pipe([(BIKE + 0.05, -0.2, 0.74), (CAR - 0.34, -0.3, 0.3)], 0.016, FRAME, 5), 50)

    # A padded roll round the opening, a small screen ahead of it and a bright bead along each side.
    edge = [(x, y, over(SHELL, y, x) + 0.004) for x, y in rounded(OPENING, 2)]
    m.add('trim', pipe(edge, 0.02, SADDLE, 4, loop=True), 60)
    screen = prism(rounded([(CAR - 0.21, 0), (CAR + 0.21, 0), (CAR + 0.17, 0.25, 0.07), (CAR - 0.17, 0.25, 0.07)], 2), -0.007, 0.007, SCREEN, FRONT)
    m.add('glass', move(turn(screen, 'X', 28), (0, 0.34, 0.71)))
    section = curves(SHELL)
    for side in (-1, 1):
        bead = []
        for k in range(7):
            y, half, low, high, _, _, waist, x = section(0.96 - k * 0.285)
            bead.append((x + side * (half + 0.003), y, low + (high - low) * waist))
        m.add('trim', pipe(bead, 0.01, CHROME, 3), 60, casts=False)

    # A rolled blanket strapped on the tail, and the lamps on the mudguard.
    roll = lathe([(0, -0.19), (0.075, -0.19), (0.085, -0.17), (0.085, 0.17), (0.075, 0.19), (0, 0.19)], 8, BLANKET)
    m.add('trim', move(roll, (CAR, -0.66, 0.855)), 50)
    for side in (-1, 1):
        m.add('trim', box((0.03, 0.18, 0.18), (CAR + side * 0.1, -0.66, 0.855), SADDLE))
    m.add('trim', ball(0.03, (THIRD[0], 0.09, 0.6), CREAM, (1, 1.5, 1), 6, 4), 70)
    square_lamp(m, 'lamp.tail', (THIRD[0], -0.6, 0.46), (0.05, 0.045), -1, housing=FRAME, proud=0.04, rim=0.008, both=False)


def build(m):
    motorcycle(m)
    car(m)
    # The riders stand as parts of their own, so a machine left parked can be shown without them.
    m.stand('rider', rider(m.far), SEAT, 62)
    m.stand('passenger', dog(m.far), PLACE, 62)
    for part, (x, y, radius, width) in (('wheel.fl', LEADING), ('wheel.rl', DRIVING), ('wheel.rr', THIRD)):
        # Shaded round, so that the spokes look like wire and not like strips.
        m.stand(part, wire_wheel(radius, width, radius - 0.075, plain=m.far), (x, y, radius), 95)

    # It is too small to carry a plate of the size the others wear.
    m.point('lamp.beam', (BIKE, 0.63, 0.93))
    m.point('seat', SEAT)


make('traffic', build, __file__, paintable=False)
