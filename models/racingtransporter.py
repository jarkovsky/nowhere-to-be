# The racing transporter: a two-axle lorry with a flat bed, its ramps folded up at the tail,
# taking a single-seater racing car somewhere, strapped down by its wheels.
# Blender -b --factory-startup -P models/racingtransporter.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

NAVY, CREAM = '#3e5f7d', '#eee4c8'
RACER, STRAP = '#b8452f', '#d07a2c'
BOARDS = '#565a55'

FRONT_AXLE, REAR_AXLE = 3.025, -3.025
RADIUS, RIM = 0.5, 0.28
FRONT_OUT, FRONT_TYRE = 0.99, 0.3
REAR_OUT, REAR_TYRE = 0.93, 0.5

CAB = dict(
    front=4.225,
    back=2.325,
    half=1.15,
    foot=0.95,
    belt=1.92,
    roof=2.85,
    rake=0.16,
    corner=0.12,
    crest=0.26,
    pieces=3,
    axle=FRONT_AXLE,
    radius=RADIUS,
    arch=dict(half=0.61, rise=0.62, power=2.6),
)
WINDOWS = [
    [(4.07, 1.95, 0.05), (3.97, 2.65, 0.06), (3.2, 2.65, 0.05), (3.2, 1.95, 0.05)],
    oblong(2.58, 3.06, 1.95, 2.65),
]
DOOR = [[(4.09, 1.3), (4.09, 1.92), (3.99, 2.72), (3.12, 2.72)], [(3.12, 2.72), (3.12, 1.3), (4.09, 1.3)]]

# The bed: how high its deck is, its ends and half its width; and where the racing car's middle is.
DECK, BED_FRONT, TAIL, BED_HALF = 1.12, 2.1, -4.6, 1.18
LOAD = -1.2


def slick(radius, width, far):
    """One of the racing car's wide smooth tyres on its wheel."""
    out = width / 2
    hub = radius * 0.5
    if far:
        return box((width, radius * 1.7, radius * 1.7), (0, 0, 0), '#1d1f21')
    solid = lathe([(0, -out), (hub, -out), (radius, -out), (radius, out), (hub, out), (0, out)], 8, '#1d1f21', axis=0)
    return paint(solid, BRIGHT, lambda p: abs(p.x) > out - 0.001 and math.hypot(p.y, p.z) < hub)


def racer(m, y, z):
    """The racing car: a slim body from its nose to its tail, the air box over the driver's head, a pod either side, a wing at each end, and four wide wheels held down by straps."""
    far = m.far

    def ring(dy, half, low, high):
        mid = (low + high) / 2
        return [(-half * 0.8, y + dy, z + low), (-half, y + dy, z + mid), (-half * 0.8, y + dy, z + high), (half * 0.8, y + dy, z + high), (half, y + dy, z + mid), (half * 0.8, y + dy, z + low)]

    body = [(2.4, 0.08, 0.16, 0.26), (1.4, 0.17, 0.18, 0.5), (0.5, 0.28, 0.14, 0.64), (-0.3, 0.3, 0.14, 0.7), (-1.3, 0.16, 0.18, 0.46), (-1.9, 0.1, 0.24, 0.38)]
    m.add('trim', sweep([ring(*line_) for line_ in body], RACER), 50)
    for side in (-1, 1):
        for dy, radius, width, x in ((1.55, 0.33, 0.32, 0.78), (-1.4, 0.35, 0.4, 0.76)):
            m.add('trim', move(slick(radius, width, far), (side * x, y + dy, z + radius)), 50)
    if far:
        m.add('trim', box((1.3, 3.1, 0.08), (0, y + 0.07, z + 0.34), DARK))
        return
    box_ = [[(-a, y + dy, z + low), (-b, y + dy, z + high), (b, y + dy, z + high), (a, y + dy, z + low)] for dy, a, b, low, high in ((-0.25, 0.12, 0.1, 0.6, 1.0), (-0.6, 0.16, 0.09, 0.5, 1.02), (-1.75, 0.06, 0.02, 0.35, 0.7))]
    m.add('trim', sweep(box_, RACER), 50)
    m.add('trim', mirrored(box((0.42, 1.35, 0.32), (0.47, y - 0.35, z + 0.36), RACER)))
    m.add('trim', box((0.3, 0.56, 0.02), (0, y + 0.12, z + 0.69), DARK))
    # The wings: a low one across the nose and a high one behind, each between two plates.
    m.add('trim', box((1.8, 0.34, 0.03), (0, y + 2.4, z + 0.14), DARK))
    m.add('trim', mirrored(box((0.025, 0.46, 0.26), (0.9, y + 2.35, z + 0.22), RACER)))
    m.add('trim', box((1.0, 0.34, 0.04), (0, y - 2.0, z + 0.98), DARK))
    m.add('trim', mirrored(box((0.03, 0.42, 0.5), (0.5, y - 2.0, z + 0.82), RACER)))
    m.add('trim', box((0.1, 0.08, 0.64), (0, y - 1.9, z + 0.66), DARK))
    # The arms out to the front wheels, the hoop over the driver, and a strap over each tyre.
    for dy, radius, x in ((1.55, 0.33, 0.78), (-1.4, 0.35, 0.76)):
        if dy > 0:
            m.add('trim', mirrored(bar((0.12, y + dy, z + 0.36), (x - 0.1, y + dy, z + 0.36), 0.05, 0.05, DARK)))
        over = [(y + dy - radius - 0.14, z), (y + dy - radius * 0.72, z + radius * 1.72), (y + dy + radius * 0.72, z + radius * 1.72), (y + dy + radius + 0.14, z)]
        m.add('trim', mirrored(prism(stroke(over, 0.022), x - 0.05, x + 0.05, STRAP)), casts=False)
    m.add('trim', pipe([(-0.17, y - 0.1, z + 0.74), (-0.13, y + 0.02, z + 0.92), (0, y + 0.4, z + 0.93), (0.13, y + 0.02, z + 0.92), (0.17, y - 0.1, z + 0.74)], 0.022, DARK, 5), 70)


def build(m):
    far = m.far
    half = CAB['half']
    front_end(m, CAB, NAVY, WINDOWS, DOOR, (0.7, 1.18, 1.68), stripe=(1.72, 1.84, CREAM), step=4.015, lamps=((0.72, 0.7), (0.34, 0.17)))
    # A deflector on the cab's roof.
    wedge = prism(rounded([(3.8, CAB['roof'] - 0.02), (2.36, CAB['roof'] - 0.02), (2.36, 3.3), (2.7, 3.3, 0.12)], 2), -0.92, 0.92, NAVY)
    m.add('painted', wedge if far else soften(wedge, 0.05, 2))

    # The bed: its deck with a pale line along each side, a board behind the cab, and the two
    # ramps standing folded at the tail.
    length = BED_FRONT - TAIL
    deck = box((BED_HALF * 2, length, 0.11), (0, (BED_FRONT + TAIL) / 2, DECK - 0.055), NAVY)
    m.add('painted', paint(deck, BOARDS, lambda p: p.z > DECK - 0.001))
    m.add('painted', box((BED_HALF * 2 - 0.04, 0.07, 1.25), (0, BED_FRONT - 0.035, DECK + 0.625), NAVY))
    if not far:
        m.add('trim', mirrored(box((0.012, length - 0.3, 0.04), (BED_HALF + 0.004, (BED_FRONT + TAIL) / 2, DECK - 0.055), CREAM)), casts=False)
        for x in (-0.74, 0.74):
            m.add('trim', box((0.44, 0.06, 1.5), (x, TAIL + 0.05, DECK + 0.75), METAL))
        # A winch at the head of the bed to draw the car up by.
        m.add('trim', box((0.4, 0.3, 0.24), (0, BED_FRONT - 0.3, DECK + 0.12), FRAME))
        side_guard(m, 1.9, -2.2, 1.14, (0.68,), posts=2, soft=False)
        mud_flap(m, (REAR_OUT, REAR_AXLE - 0.62, DECK - 0.11), (0.5, 0.42))
    racer(m, LOAD, DECK)

    rails(m, CAB['back'] + 0.3, TAIL + 0.1, top=1.01, cross=())
    axle(m, FRONT_AXLE, 0.48, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    axle(m, REAR_AXLE, RADIUS, REAR_OUT - REAR_TYRE / 2 + 0.02, drive=True)
    back_end(m, TAIL, z=0.82, half=1.1)

    fit_axles(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM, **ROAD)


make('traffic', build, __file__, paintable=False)
