# The country bus: a small rounded bus of the kind that served villages, its driver beside the
# engine at the front, one door on the right behind the front wheels. Red below, cream above.
# Blender -b --factory-startup -P models/countrybus.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

RED_PAINT, CREAM, ROOF = '#a8442f', '#efe6cc', '#e2d7b8'
STRIP = '#cfc9b8'

# The wheels. The back axle stands ahead of the tail, as a bus's does.
FRONT_AXLE, REAR_AXLE = 2.0, -2.0
RADIUS, RIM = 0.48, 0.27
FRONT_OUT, FRONT_TYRE = 0.95, 0.26
REAR_OUT, REAR_TYRE = 0.86, 0.44

BODY = dict(
    front=3.25,
    back=-3.75,
    half=1.1,
    foot=0.42,
    belt=1.4,
    roof=2.92,
    rake=0.34,
    tuck=0.3,
    corner=0.2,
    crest=0.44,
    crest_back=0.52,
    arch=dict(half=0.6, rise=0.54, power=2.6),
    axles=[(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)],
)
NOSE, TAIL, HALF, TOP = BODY['front'], BODY['back'], BODY['half'], BODY['roof']
SILL, HEAD = 1.58, 2.36
# Six windows a side; on the right the second gives way to the door.
ROW = dict(first=2.55, pitch=1.0, width=0.9, count=6, sill=SILL, head=HEAD)
GLAZING = dict(
    both=bays(**ROW, skip=(1,)),
    right=[oblong(0.68, 0.97, 0.86, HEAD), oblong(1.03, 1.32, 0.86, HEAD)],
    left=[oblong(0.65, 1.55, SILL, HEAD)],
)
LINES = dict(right=door_lines(0.62, 1.38, 0.48, 2.46))
TONES = [(-1, 1.42, RED_PAINT), (1.42, 1.48, STRIP), (2.62, 9, ROOF)]
SCREEN = [([(0.05, 1.52, 0.03), (0.84, 1.52, 0.1), (0.84, 2.38, 0.1), (0.05, 2.38, 0.03)], True)]
REAR = [(oblong(-0.78, 0.78, 1.62, 2.3, 0.1), False)]


def body_cuts(solid):
    """The grille in the bus's face."""
    window(solid, [(-0.36, 0.82, 0.04), (0.36, 0.82, 0.04), (0.42, 1.22, 0.08), (-0.42, 1.22, 0.08)], FRONT, (0, NOSE, 0), 0.04, both=False, steps=2, colour=GRILLE)


def build(m):
    far = m.far
    saloon(m, BODY, CREAM, TONES, SCREEN, REAR, GLAZING, LINES, body_cuts)
    round_lamp(m, 'lamp.head', (0.76, NOSE, 1.0), 0.11, bezel=BRIGHT, proud=0.035)
    round_lamp(m, 'lamp.tail', (0.84, TAIL, 1.05), 0.065, -1, lens=RED, proud=0.025)
    bumper(m, NOSE - 0.02, 0.1, 0.5, 0.13, HALF - 0.06, BRIGHT, corner=0.08)
    bumper(m, TAIL + 0.02, 0.1, 0.5, 0.13, HALF - 0.06, BRIGHT, facing=-1, corner=0.08)
    if not far:
        for k in range(4):
            m.add('trim', box((0.74 + 0.025 * k, 0.03, 0.03), (0, NOSE - 0.02, 0.89 + 0.085 * k), BRIGHT))
        m.add('trim', mirrored(box((0.1, 0.03, 0.06), (0.8, NOSE + 0.004, 1.24), AMBER)), casts=False)
        m.add('trim', mirrored(box((0.09, 0.03, 0.06), (0.84, TAIL - 0.004, 1.2), AMBER)), casts=False)
        # Two ventilators on the roof.
        vent = lathe([(0, 0), (0.1, 0), (0.1, 0.05), (0.19, 0.07), (0.16, 0.11), (0, 0.12)], 8, ROOF, axis=2)
        for y in (0.9, -1.7):
            m.add('painted', move(copy(vent), (0, y, TOP - 0.01)), 50)
        vent.free()
        mirror(m, (HALF - 0.04, 2.72, 2.0), 0.2, (0.14, 0.22))
        front, origin, _ = raked_plane((NOSE, BODY['belt']), (NOSE - BODY['rake'], TOP), 1)
        wipers(m, front, origin + front[1] * 0.15, 0.8)
        m.add('trim', box((0.05, 0.7, 0.04), (HALF - 0.03, 1.0, 0.46), DARK))
        handle(m, (HALF + 0.012, 0.74, 1.3), 0.14, BRIGHT, both=False)

    fit_axles(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM, colour=CREAM, **ROAD)

    m.point('plate.front', (0, NOSE + 0.001, 0.725))
    m.point('plate.rear', (0, TAIL - 0.001, 0.8), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.0))
    m.point('seat', (-0.55, 2.35, 1.6))


make('traffic', build, __file__, paintable=False)
