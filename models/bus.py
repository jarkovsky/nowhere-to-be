# The bus: a single-deck service bus with a flat front, its engine at the back, a door ahead of
# the front wheels and another amidships, both on the right. Cream with an orange band.
# Blender -b --factory-startup -P models/bus.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

CREAM, ORANGE, ROOF, BOARD, GREY = '#efe6cc', '#d0773b', '#e2d7b8', '#2f3430', '#8e8b80'
HATCH = '#cfc4a6'

# The wheels. The back axle stands well ahead of the tail, as a bus's does.
FRONT_AXLE, REAR_AXLE = 2.6, -2.6
RADIUS, RIM = 0.52, 0.29
FRONT_OUT, FRONT_TYRE = 1.05, 0.3
REAR_OUT, REAR_TYRE = 0.96, 0.52

BODY = dict(
    front=4.3,
    back=-5.1,
    half=1.225,
    foot=0.36,
    belt=1.42,
    roof=3.2,
    rake=0.1,
    tuck=0.08,
    corner=0.16,
    crest=0.3,
    arch=dict(half=0.66, rise=0.6, power=2.6),
    axles=[(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)],
)
NOSE, TAIL, HALF, TOP = BODY['front'], BODY['back'], BODY['half'], BODY['roof']
SILL, HEAD = 1.62, 2.62
# Seven windows a side; on the right the fourth gives way to the middle door.
ROW = dict(first=3.12, pitch=1.14, width=1.05, count=7, sill=SILL, head=HEAD)
GLAZING = dict(
    both=bays(**ROW, skip=(3,)),
    right=[oblong(3.36, 3.67, 0.8, 2.6), oblong(3.73, 4.04, 0.8, 2.6), oblong(-1.31, -0.86, 0.8, 2.6), oblong(-0.8, -0.35, 0.8, 2.6)],
    left=[oblong(3.3, 4.06, 1.5, HEAD), oblong(-1.35, -0.3, SILL, HEAD)],
)
LINES = dict(right=door_lines(3.3, 4.1, 0.42, 2.7) + door_lines(-1.38, -0.27, 0.42, 2.7))
TONES = [(1.26, 1.48, ORANGE), (2.86, 9, ROOF)]
SCREEN = [([(0.05, 1.5, 0.04), (1.03, 1.5, 0.08), (1.03, 2.6, 0.08), (0.05, 2.6, 0.04)], True)]
REAR = [(oblong(-0.95, 0.95, 1.78, 2.6, 0.08), False)]


def body_cuts(solid):
    """The board over the windscreen that says where the bus is going, the grille under it, and the engine's louvres behind."""
    front, origin, length = raked_plane((NOSE, BODY['belt']), (NOSE - BODY['rake'], TOP), 1)
    scale = length / (TOP - BODY['belt'])
    board = [(x, (z - BODY['belt']) * scale, 0.03) for x, z in ((-0.66, 2.69), (0.66, 2.69), (0.66, 2.88), (-0.66, 2.88))]
    window(solid, board, front, origin, 0.02, both=False, steps=2, colour=BOARD)
    window(solid, oblong(-0.42, 0.42, 0.84, 1.06, 0.03), FRONT, (0, NOSE, 0), 0.04, both=False, steps=2, colour=GRILLE)
    back, back_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    window(solid, oblong(-0.72, 0.72, 0.86, 1.3, 0.03), back, back_origin, 0.04, both=False, steps=2, colour=GRILLE)


def build(m):
    far = m.far
    saloon(m, BODY, CREAM, TONES, SCREEN, REAR, GLAZING, LINES, body_cuts)
    # The lamps: two round ones either side in front, upright ones behind.
    for x in (0.92, 0.68):
        round_lamp(m, 'lamp.head', (x, NOSE, 0.95), 0.1, proud=0.03)
    square_lamp(m, 'lamp.tail', (1.0, TAIL, 1.08), (0.15, 0.3), -1)
    bumper(m, NOSE - 0.02, 0.12, 0.42, 0.2, HALF - 0.02, GREY, corner=0.1)
    bumper(m, TAIL + 0.02, 0.12, 0.42, 0.2, HALF - 0.02, GREY, facing=-1, corner=0.1)
    if not far:
        m.add('trim', mirrored(box((0.14, 0.03, 0.07), (0.98, NOSE + 0.004, 1.17), AMBER)), casts=False)
        m.add('trim', mirrored(box((0.15, 0.03, 0.09), (1.0, TAIL - 0.004, 1.32), AMBER)), casts=False)
        for z in (0.97, 1.08, 1.19):
            m.add('trim', box((1.36, 0.03, 0.035), (0, TAIL + 0.022, z), GREY))
        # On the roof: two hatches and the lid over the engine's air.
        for y in (1.6, -2.2):
            m.add('painted', soften(box((0.8, 0.9, 0.06), (0, y, TOP + 0.02), HATCH), 0.02, 1))
        m.add('painted', soften(box((1.3, 0.7, 0.1), (0, -4.35, TOP + 0.03), HATCH), 0.03, 1))
        mirror(m, (HALF - 0.02, NOSE - 0.2, 2.3), 0.24, (0.17, 0.32))
        front, origin, _ = raked_plane((NOSE, BODY['belt']), (NOSE - BODY['rake'], TOP), 1)
        wipers(m, front, origin + front[1] * 0.1, 1.0)
        # Handles to the doors, and a step under each.
        for y in (3.7, -0.825):
            m.add('trim', box((0.05, 0.8, 0.04), (HALF - 0.03, y, 0.4), GREY))

    fit_axles(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM, **ROAD)

    m.point('plate.front', (0, NOSE + 0.001, 0.72))
    m.point('plate.rear', (0, TAIL - 0.001, 0.72), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.05, 0.95))
    m.point('seat', (-0.72, 3.65, 1.75))


make('traffic', build, __file__, paintable=False)
