# The lorry's trailer: a box van body on three axles, which sits on the plate behind the lorry's
# cab by the pin under its nose (the point `kingpin`). It takes the lorry's paint.
# Blender -b --factory-startup -P models/lorrytrailer.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

PAINT = '#ffffff'
# A darker shade of the paint, for the rails round the body and the frame of its doors.
SHADE = '#b2b2b2'

# The wheels: three axles, the middle one under the origin.
AXLES = (1.05, 0.0, -1.05)
RADIUS, RIM, TYRE, OUT = 0.47, 0.27, 0.42, 0.98

# The pin is this far ahead of the middle axle and this high; the body runs from 1.25 m ahead of
# it to 8.75 m behind.
KINGPIN, PIN_HEIGHT = 6.85, 1.08
NOSE, TAIL = KINGPIN + 1.25, KINGPIN - 8.75
HALF = 1.25
FLOOR, TOP = 1.14, 3.88
SEAMS = [TAIL + 1.25 * k for k in range(1, 8)]


def body_cuts(solid):
    """The seams between the body's panels, down its sides and across its roof, and the gap between its two doors."""
    side, origin = side_plane(HALF, 0, 0)
    back, back_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    for y in SEAMS:
        groove(solid, [(y, FLOOR + 0.12), (y, TOP - 0.1)], side, origin, 0.016, 0.01)
        groove(solid, [(-HALF + 0.06, y), (HALF - 0.06, y)], ABOVE, (0, 0, TOP), 0.016, 0.01, both=False)
    groove(solid, [(0, FLOOR + 0.1), (0, TOP - 0.1)], back, back_origin, 0.02, 0.014, both=False)


def build(m):
    far = m.far
    length = NOSE - TAIL
    middle_y = (NOSE + TAIL) / 2
    body = panel([(NOSE, FLOOR), (NOSE, TOP), (TAIL, TOP), (TAIL, FLOOR)], HALF, PAINT, far, edge=0.035, cuts=None if far else body_cuts, pitch=0)
    m.add('painted', body)
    if not far:
        # A rail round the foot of the body and one round its roof, and the frame the doors hang in.
        for z, height, proud in ((FLOOR + 0.03, 0.14, 0.014), (TOP - 0.035, 0.09, 0.01)):
            rail = box((HALF * 2 + proud * 2, length + proud * 2, height), (0, middle_y, z), SHADE)
            m.add('painted', soften(rail, 0.012, 1))
        for x in (-HALF + 0.035, HALF - 0.035):
            m.add('painted', box((0.09, 0.05, TOP - FLOOR - 0.1), (x, TAIL - 0.004, (TOP + FLOOR) / 2), SHADE))
        # The bars that lock the doors, each in its keepers with a handle, and the hinges.
        for x in (-0.86, -0.3, 0.3, 0.86):
            m.add('trim', pipe([(x, TAIL - 0.035, FLOOR + 0.1), (x, TAIL - 0.035, TOP - 0.1)], 0.017, BRIGHT, 6), 70)
            for z in (FLOOR + 0.25, (FLOOR + TOP) / 2, TOP - 0.25):
                m.add('trim', box((0.07, 0.05, 0.05), (x, TAIL - 0.02, z), METAL))
            m.add('trim', bar((x, TAIL - 0.045, FLOOR + 0.62), (x + (0.2 if x < 0 else -0.2), TAIL - 0.045, FLOOR + 0.56), 0.02, 0.035, METAL, up=(0, 1, 0)))
        for z in (FLOOR + 0.3, (FLOOR + TOP) / 2, TOP - 0.3):
            m.add('trim', mirrored(box((0.035, 0.07, 0.11), (HALF + 0.005, TAIL + 0.01, z), METAL)))
        # Marker lamps: amber along the foot of each side, red at the top of the back.
        for y in (NOSE - 0.5, 5.2, 2.7, TAIL + 0.6):
            m.add('trim', mirrored(box((0.02, 0.13, 0.045), (HALF + 0.016, y, FLOOR + 0.03), AMBER)), casts=False)
        m.add('trim', mirrored(box((0.12, 0.02, 0.045), (HALF - 0.2, TAIL - 0.012, TOP - 0.035), RED)), casts=False)

    # Under the floor: the plate round the pin, the two beams, the legs, the side guards, the
    # axles under their mudguards, and at the back the lamps and the bar.
    m.add('trim', box((HALF * 2 - 0.04, length - 0.04, 0.06), (0, middle_y, FLOOR - 0.025), FRAME))
    beam = prism([(4.85, FLOOR - 0.04), (4.45, 0.8), (TAIL + 0.05, 0.8), (TAIL + 0.05, FLOOR - 0.04)], 0.44, 0.56, FRAME)
    m.add('trim', mirrored(beam))
    legs(m, 4.45, 0.9, FLOOR - 0.04, 0.235)
    side_guard(m, 4.2, 1.75, 1.21, (0.86, 0.62))
    for y in AXLES:
        axle(m, y, RADIUS, OUT - TYRE / 2 + 0.02)
        if not far:
            m.add('trim', mirrored(box((0.1, 0.5, 0.3), (0.5, y + 0.12, 0.66), FRAME)))
    mudguard(m, 0, OUT - TYRE / 2 - 0.02, OUT + TYRE / 2 + 0.02, RADIUS * 2 + 0.05, reach=AXLES[0] + 0.62, drop=(0.3, 0.42), flap=0.34)
    if not far:
        m.add('trim', box((2.4, 0.06, 0.2), (0, TAIL + 0.035, 0.99), FRAME))
        m.add('trim', box((0.6, 0.02, 0.17), (0, TAIL - 0.004, 0.99), UNDER))
    m.add('trim', mirrored(box((0.08, 0.06, 0.36), (0.5, TAIL + 0.07, 0.72), FRAME)))
    tail_lamps(m, TAIL - 0.01, 0.92, 0.99, (0.42, 0.14), reverse=True, bracket=False)
    under_run(m, TAIL + 0.07, 0.6, 1.15, 0.14, blocks=6)

    fit_axles(m, [(letter, y, OUT, TYRE, False) for letter, y in zip('fmr', AXLES)], RADIUS, RIM, windows=6)

    m.point('kingpin', (0, KINGPIN, PIN_HEIGHT))
    m.point('plate.rear', (0, TAIL - 0.015, 0.99), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.15, 0.66), (0, 0, 180))


make('garage', build, __file__)
