# The tanker: a three-axle fuel lorry, a short cab over the front wheels and a round tank on the
# frame behind it, in a livery of its own. Blender -b --factory-startup -P models/tanker.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

BLUE_PAINT, CREAM, GOLD = '#2f6f9a', '#e6e3d8', '#d0a23a'
SHADE = '#cfccc0'
GREY = '#8e8b80'

# The wheels: single in front, two twinned axles behind.
FRONT_AXLE, REAR_AXLES = 2.95, (-1.55, -2.95)
RADIUS, RIM = 0.52, 0.29
FRONT_OUT, FRONT_TYRE = 1.04, 0.32
REAR_OUT, REAR_TYRE = 1.0, 0.56

CAB = dict(
    front=4.0,
    back=2.1,
    half=1.2,
    foot=0.95,
    belt=1.95,
    roof=2.9,
    rake=0.16,
    corner=0.12,
    crest=0.26,
    pieces=3,
    axle=FRONT_AXLE,
    radius=RADIUS,
    arch=dict(half=0.62, rise=0.64, power=2.6),
)
WINDOWS = [
    [(3.84, 1.98, 0.05), (3.74, 2.7, 0.06), (2.95, 2.7, 0.05), (2.95, 1.98, 0.05)],
    oblong(2.36, 2.8, 1.98, 2.7),
]
DOOR = [[(3.86, 1.32), (3.86, 1.95), (3.76, 2.77), (2.87, 2.77)], [(2.87, 2.77), (2.87, 1.32), (3.86, 1.32)]]

# The tank: its ends, the height of its middle and its radius.
TANK_FRONT, TANK_BACK, TANK_Z, TANK_R = 1.7, -3.9, 2.2, 1.1
TAIL = -4.0
SEAMS = (-0.2, -2.05)


def tank_body(far):
    """The tank: round, its ends dished, a band of colour along either side and a seam between its compartments."""
    sides = 10 if far else 16
    solid = lathe(
        [
            (0, TANK_BACK),
            (0.62, TANK_BACK + 0.04),
            (0.98, TANK_BACK + 0.16),
            (TANK_R, TANK_BACK + 0.36),
            (TANK_R, TANK_FRONT - 0.36),
            (0.98, TANK_FRONT - 0.16),
            (0.62, TANK_FRONT - 0.04),
            (0, TANK_FRONT),
        ],
        sides,
        CREAM,
        axis=1,
        turn=math.pi / sides,
    )
    if not far:
        for y in SEAMS:
            slice_at(solid, 1, [y - 0.03, y + 0.03])
            paint(solid, SHADE, lambda p, y=y: abs(p.y - y) < 0.029)
    # The band lies on the facet that faces sideways.
    paint(solid, GOLD, lambda p: abs(p.z) < 0.1 and TANK_BACK + 0.36 < p.y < TANK_FRONT - 0.36 and abs(p.x) > 0.5)
    return move(solid, (0, 0, TANK_Z))


def build(m):
    far = m.far
    front_end(m, CAB, BLUE_PAINT, WINDOWS, DOOR, (0.72, 1.2, 1.72), stripe=(1.76, 1.86, CREAM), step=3.79)
    m.add('trim', tank_body(far), 40)
    top = TANK_Z + TANK_R
    if not far:
        # On top: the walkway, the lids of the compartments and a rail to hold on by.
        m.add('trim', box((0.62, 4.7, 0.03), (0, -1.1, top + 0.012), GREY))
        lid = lathe([(0, 0), (0.25, 0), (0.22, 0.1), (0, 0.1)], 8, GREY, axis=2)
        for y in (0.75, -1.1, -2.95):
            m.add('trim', move(copy(lid), (0, y, top + 0.02)), 50)
        lid.free()
        rail = [(0.34, 1.15, top), (0.34, 1.15, top + 0.3), (0.34, -3.35, top + 0.3), (0.34, -3.35, top)]
        m.add('trim', pipe(rail, 0.016, GREY, 5), 70)
        # A ladder up the back.
        for x in (0.42, 0.78):
            m.add('trim', bar((x, TANK_BACK - 0.03, 1.05), (x, TANK_BACK - 0.03, 2.75), 0.035, 0.035, GREY))
        for k in range(4):
            m.add('trim', box((0.36, 0.03, 0.03), (0.6, TANK_BACK - 0.03, 1.25 + 0.44 * k), GREY))
        # The cradles the tank lies in, the cupboards for its hoses and the pipes under them.
        for y in (1.2, -1.05, -3.3):
            m.add('trim', prism([(-0.7, 0.96), (0.7, 0.96), (0.8, 1.32), (-0.8, 1.32)], y - 0.06, y + 0.06, FRAME, FRONT))
        cupboard = box((0.5, 1.5, 0.56), (0.95, 0.0, 0.84), BLUE_PAINT)
        side, origin = side_plane(1.2, 0, 0)
        groove(cupboard, [(0, 0.6), (0, 1.08)], side, origin, both=False)
        m.add('painted', mirrored(cupboard))
        m.add('trim', mirrored(pipe([(0.9, -0.76, 0.7), (0.9, -0.98, 0.7)], 0.07, BRIGHT, 6)), 70)
    else:
        m.add('trim', box((1.4, 4.6, 0.4), (0, -1.05, 1.1), FRAME))

    # The frame, its tanks and axles, the mudguards over the back wheels and the lamps.
    rails(m, CAB['back'] + 0.3, TAIL, top=0.98, cross=(1.0, -0.6, TAIL + 0.05))
    axle(m, FRONT_AXLE, 0.5, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    for y in REAR_AXLES:
        axle(m, y, RADIUS, REAR_OUT - REAR_TYRE / 2 + 0.02, drive=True)
    if not far:
        tank(m, 0.92, 1.95, 1.0, 0.68, 0.27, segments=8, straps=False, both=False)
        for y in (1.25, 1.7):
            m.add('trim', box((0.36, 0.06, 0.06), (0.6, y, 0.8), FRAME))
    mudguard(m, sum(REAR_AXLES) / 2, 0.72, 1.3, RADIUS * 2 + 0.07, reach=1.36, drop=(0.34, 0.44))
    back_end(m, TAIL)

    axles = [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False)] + [(n, y, REAR_OUT, REAR_TYRE, True) for n, y in zip('mr', REAR_AXLES)]
    fit_axles(m, axles, RADIUS, RIM, **ROAD)


make('traffic', build, __file__, paintable=False)
