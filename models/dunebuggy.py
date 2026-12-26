# The dune buggy: a sand rail, a frame of tube round two seats with a flat-four engine hung out
# behind, narrow wheels ahead and fat ones astern, and a plain sloping nose in paint.
# Blender -b --factory-startup -P models/dunebuggy.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403

PAINT = '#ffffff'
PALE = '#e9e2cf'
HUB = '#d9d3c0'

# The wheels: small and narrow ahead, tall and fat behind.
FRONT_AXLE, REAR_AXLE = 1.21, -1.21
FRONT = dict(x=0.82, radius=0.42, width=0.26, rim=0.21)
REAR = dict(x=0.84, radius=0.52, width=0.46, rim=0.25)
FRONT_TYRES, REAR_TYRES = dict(lugs=12, depth=0.018, land=0.7), dict(lugs=10, depth=0.05, land=0.5)
RIMS = dict(style='steel', colour=HUB, windows=6, dish=0.07, hub=0.08)

# The frame: its tube, half its width, the heights of the floor, the sides and the roof, and
# where the scuttle, the main hoop, the nose and the engine's cage are.
TUBE = 0.032
WIDE, NARROW = 0.56, 0.43
FLOOR, SIDES, ROOF = 0.36, 0.82, 1.42
DASH, HOOP, NOSE, CAGE = 0.5, -0.62, 1.75, -1.76
TAPER = 0.44


def narrowed(solid):
    """Draws a solid in towards the nose, as the frame is drawn in ahead of the scuttle."""
    return bend(solid, lambda x, y, z: (x * (1 - TAPER * max(0.0, y - DASH) / (NOSE - DASH)), y, z))


def build(m):
    far = m.far
    front = WIDE * (1 - TAPER)

    # The frame in paint: a rail low and a rail high each side from the nose to the main hoop,
    # the hoop, the pillars and the roof, and the cage that runs back round the engine.
    sides = [
        [(front, NOSE, 0.5), (0.52, 0.62, FLOOR), (0.52, HOOP, FLOOR), (0.42, -1.0, 0.48), (0.38, CAGE - 0.12, 0.56)],
        [(front, NOSE, 0.63), (WIDE, DASH, SIDES), (WIDE, HOOP, SIDES + 0.04)],
        [(WIDE, DASH, SIDES), (NARROW + 0.01, 0.08, ROOF - 0.04), (NARROW, HOOP, ROOF)],
        [(NARROW, HOOP, ROOF), (0.4, CAGE, 0.82), (0.38, CAGE - 0.12, 0.56)],
        [(WIDE, HOOP, SIDES + 0.04), (0.4, CAGE, 0.82)],
        [(WIDE, DASH, FLOOR), (WIDE, DASH, SIDES)],
        [(front, NOSE, 0.5), (front, NOSE, 0.63)],
    ]
    tubes(m, 'painted', sides, TUBE, PAINT, both=True)
    hoop = [(-WIDE, HOOP, FLOOR), (-WIDE, HOOP, ROOF - 0.2), (-NARROW, HOOP, ROOF), (NARROW, HOOP, ROOF), (WIDE, HOOP, ROOF - 0.2), (WIDE, HOOP, FLOOR)]
    across = [[(-x, y, z), (x, y, z)] for x, y, z in ((NARROW + 0.01, 0.08, ROOF - 0.04), (0.4, CAGE, 0.82), (front, NOSE, 0.63), (WIDE, DASH, SIDES))]
    tubes(m, 'painted', [hoop, [(-NARROW, 0.08, ROOF - 0.04), (NARROW, HOOP, ROOF)], [(-WIDE, HOOP, SIDES + 0.04), (WIDE, HOOP, ROOF - 0.2)]] + across, TUBE, PAINT)
    bumpers = [
        [(-front, NOSE, 0.5), (-0.26, NOSE + 0.13, 0.5), (0.26, NOSE + 0.13, 0.5), (front, NOSE, 0.5)],
        [(-0.38, CAGE - 0.12, 0.56), (-0.3, CAGE - 0.27, 0.56), (0.3, CAGE - 0.27, 0.56), (0.38, CAGE - 0.12, 0.56)],
    ]
    tubes(m, 'trim', bumpers, 0.036, STEEL)

    # The panels: the nose, a flank each side with a pale stripe along it, the floor, the dash.
    nose = prism([(DASH + 0.02, SIDES - 0.03), (DASH + 0.02, SIDES + 0.015), (NOSE + 0.01, 0.645), (NOSE + 0.01, 0.6)], -WIDE + 0.01, WIDE - 0.01, PAINT)
    # Sliced so that the frame's shade lies evenly on it.
    m.add('painted', narrowed(nose if far else soften(grid(nose, 0.21, axes=(0, 1)), 0.012, 1)))
    flank = prism([(NOSE, 0.5), (NOSE, 0.61), (DASH, SIDES - 0.02), (HOOP, SIDES + 0.02), (HOOP, FLOOR), (0.62, FLOOR)], WIDE - 0.035, WIDE - 0.012, PAINT)
    m.add('painted', mirrored(narrowed(flank)))
    m.add('trim', narrowed(prism([(NOSE - 0.02, 0.48), (NOSE - 0.02, 0.52), (0.62, FLOOR + 0.02), (HOOP, FLOOR + 0.02), (HOOP, FLOOR - 0.02), (0.62, FLOOR - 0.02)], -WIDE + 0.03, WIDE - 0.03, CHASSIS)))
    m.add('trim', box((WIDE * 2 - 0.08, 0.04, 0.6), (0, HOOP + 0.01, FLOOR + 0.3), DARK))
    if not far:
        m.add('trim', mirrored(box((0.012, 0.98, 0.07), (WIDE - 0.008, -0.06, 0.62), PALE)), casts=False)
        m.add('trim', box((WIDE * 2 - 0.1, 0.1, 0.15), (0, DASH - 0.06, SIDES - 0.085), HOLE))

    # Two seats and the wheel, and the tank across behind them.
    for x in (-0.27, 0.27):
        seat(m, (x, -0.28, FLOOR + 0.02), width=0.42, height=0.68, lean=18)
    steering_wheel(m, (-0.27, 0.14, SIDES + 0.02), 0.15, 24)
    if not far:
        m.add('trim', move(lathe([(0, -0.36), (0.13, -0.36), (0.15, -0.3), (0.15, 0.3), (0.13, 0.36), (0, 0.36)], 8, METAL, axis=0), (0, -0.84, 0.66)), 50)

    # The front axle: two tubes across the frame, an arm back to each wheel and a spring over it.
    for z in (0.37, 0.49):
        m.add('trim', pipe([(-0.62, FRONT_AXLE + 0.16, z), (0.62, FRONT_AXLE + 0.16, z)], 0.035, STEEL, 4 if far else 6), 70)
    if not far:
        arms = [[(0.62, FRONT_AXLE + 0.16, z), (0.69, FRONT_AXLE, z - 0.01)] for z in (0.37, 0.49)]
        tubes(m, 'trim', arms + [[(0.3, FRONT_AXLE - 0.14, 0.4), (0.66, FRONT_AXLE - 0.1, 0.4)]], 0.025, STEEL, both=True)
    coil_over(m, (0.37, FRONT_AXLE + 0.1, 0.72), (0.62, FRONT_AXLE + 0.05, 0.47), 0.05, 5)
    coil_over(m, (-0.37, FRONT_AXLE + 0.1, 0.72), (-0.62, FRONT_AXLE + 0.05, 0.47), 0.05, 5)

    # The lamps, in pods on the frame beside the nose, and four more on the roof's front tube.
    pod = lathe([(0, 0), (0.05, 0), (0.1, -0.1), (0.1, -0.14), (0, -0.14)], 8, DARK, axis=1)
    m.add('trim', mirrored(move(turn(pod, 'Z', 180), (0.37, 1.48, 0.8))), 50)
    round_lamp(m, 'lamp.head', (0.37, 1.615, 0.8), 0.1)
    if not far:
        m.add('trim', mirrored(box((0.04, 0.04, 0.1), (0.37, 1.52, 0.7), DARK)))
        for x in (-0.3, -0.1, 0.1, 0.3):
            spot = lathe([(0, 0), (0.06, 0), (0.08, 0.07), (0.08, 0.1), (0, 0.1)], 8, DARK, axis=1)
            m.add('trim', move(spot, (x, 0.04, ROOF + 0.07)), 50)
            m.add('lamp.head', move(lathe([(0, 0.1), (0.065, 0.1), (0.065, 0.112), (0, 0.112)], 8, WARM, axis=1), (x, 0.04, ROOF + 0.07)))

    # The engine behind: the gearbox between the wheels, the case, a bank of cylinders each
    # side under its cover, the fan's housing in paint, two air cleaners and two pipes.
    m.add('trim', move(lathe([(0, 0), (0.1, 0), (0.17, 0.2), (0.17, 0.42), (0, 0.42)], 8, METAL, axis=1), (0, -1.36, 0.52)), 50)
    m.add('trim', box((0.34, 0.5, 0.28), (0, -1.6, 0.6), METAL))
    banks = mirrored(box((0.2, 0.4, 0.16), (0.27, -1.6, 0.57), HOLE))
    m.add('trim', banks if far else soften(banks, 0.02, 1))
    m.add('painted', move(lathe([(0, 0), (0.24, 0), (0.27, 0.03), (0.27, 0.13), (0.24, 0.16), (0, 0.16)], 8 if far else 12, PAINT, axis=1), (0, -1.48, 0.9)), 50)
    if not far:
        m.add('trim', mirrored(soften(box((0.06, 0.44, 0.2), (0.4, -1.6, 0.57), STEEL), 0.02, 1)))
        m.add('trim', move(lathe([(0, 0.16), (0.11, 0.16), (0.11, 0.175), (0, 0.175)], 10, HOLE, axis=1), (0, -1.48, 0.9)))
        for sign in (-1, 1):
            m.add('trim', move(lathe([(0, 0), (0.075, 0), (0.075, 0.1), (0.05, 0.12), (0, 0.12)], 8, PALE, axis=2), (sign * 0.17, -1.68, 0.74)), 50)
            m.add('trim', pipe([(sign * 0.3, -1.76, 0.52), (sign * 0.3, -1.9, 0.52), (sign * 0.22, -1.97, 0.68), (sign * 0.18, -2.02, 0.94)], 0.038, METAL, 6), 70)
            m.add('trim', pipe([(sign * 0.15, REAR_AXLE, 0.52), (sign * 0.62, REAR_AXLE, 0.52)], 0.03, STEEL, 6), 70)
            m.add('trim', bar((sign * 0.5, HOOP, FLOOR + 0.03), (sign * 0.6, REAR_AXLE, 0.5), 0.05, 0.09, CHASSIS))
        m.add('trim', box((0.62, 0.66, 0.02), (0, -1.58, 0.43), STEEL))
    coil_over(m, (0.42, -1.02, 1.17), (0.58, REAR_AXLE + 0.03, 0.56), 0.06, 6)
    coil_over(m, (-0.42, -1.02, 1.17), (-0.58, REAR_AXLE + 0.03, 0.56), 0.06, 6)

    # The lamps at the back, on the cage's corners, and a mirror on the driver's pillar.
    square_lamp(m, 'lamp.tail', (0.4, CAGE - 0.03, 0.9), (0.09, 0.1), -1)
    square_lamp(m, 'lamp.reverse', (0.28, CAGE - 0.03, 0.9), (0.07, 0.07), -1, lens=WHITE)
    if not far:
        m.add('trim', pipe([(-0.5, 0.3, 1.1), (-0.66, 0.34, 1.14)], 0.012, DARK, 4))
        m.add('trim', soften(box((0.13, 0.03, 0.09), (-0.7, 0.34, 1.15), DARK), 0.012, 1))

    fit_wheels(m, [('f', FRONT_AXLE)], FRONT['x'], FRONT['radius'], FRONT['width'], FRONT['rim'], FRONT_TYRES, RIMS)
    fit_wheels(m, [('r', REAR_AXLE)], REAR['x'], REAR['radius'], REAR['width'], REAR['rim'], REAR_TYRES, RIMS)

    m.point('hitch', (0, CAGE - 0.31, 0.56), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.17, 0.5))
    m.point('lamp.beam', (0, 1.66, 0.8))
    m.point('seat', (-0.27, -0.28, 0.6))
    m.point('rack', (0, -0.27, ROOF + 0.04))
    # A quarter of the way up the rail from the tail to the hoop, so its pennant clears what is carried behind.
    m.point('flag', (-(0.4 + (WIDE - 0.4) / 4), CAGE + (HOOP - CAGE) / 4, 0.84 + (SIDES + 0.04 - 0.82) / 4))
    m.point('teddy', (0.27, -0.24, FLOOR + 0.15))


make('garage', build, __file__)
