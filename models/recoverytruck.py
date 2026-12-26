# The recovery truck: a lorry in mustard with its cab over the front wheels and two amber lamps
# on its roof, carrying a small pale blue car on a flat steel bed whose end slopes down to the road.
# Blender -b --factory-startup -P models/recoverytruck.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import *  # noqa: E402,F403

PAINT = '#d9a63a'
BED = '#8e9490'
RAIL = '#5c615e'
FRAME = '#26292b'
CAR = '#8fb3c9'
CAR_GLASS = '#16232a'
BRIGHT = '#b8bcb5'
STRAP = '#d07a2c'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 2.425, -2.425, 1.0
RADIUS, TYRE, RIM = 0.52, 0.34, 0.3
TYRES = dict(lugs=12, depth=0.02, land=0.64)
RIMS = dict(style='steel', colour=BRIGHT, windows=5)

# The cab.
FACE, CAB_BACK, CAB_HALF = 3.675, 1.575, 1.15
FLOOR, BELT, TOP = 1.02, 1.86, 2.86

# The bed: where it begins and ends, the top of its deck and half its width.
BED_FRONT, BED_BACK, DECK, BED_HALF = 1.435, -4.165, 1.24, 1.18
CAR_AT = -1.625


def carried_car(m, y, deck):
    """A small saloon standing on the deck with its middle at `y`, a strap over each of its tyres."""
    far = m.far
    at = (0, y, deck)
    if far:
        m.add('trim', box((1.6, 3.3, 0.8), (0, y, deck + 0.4), CAR))
        m.add('trim', box((1.4, 1.7, 0.5), (0, y - 0.2, deck + 1.05), CAR))
        return
    half, wheels, radius = 0.8, (1.05, -1.05), 0.3

    def body_cuts(solid):
        arches([solid], [(w, radius) for w in wheels], half=0.37, rise=0.39, inner=0.4)

    body = panel(
        [(1.6, 0.26), (1.66, 0.46, 0.05), (1.62, 0.72, 0.07), (0.72, 0.82), (-1.0, 0.82), (-1.62, 0.76, 0.07), (-1.66, 0.46, 0.05), (-1.6, 0.26)],
        half,
        CAR,
        edge=0.03,
        cuts=body_cuts,
        pitch=0,
        lean=flank(0.26, 0.7, 0.82, tuck=0.03, tip=0.02),
    )
    m.add('cargo', move(body, at))
    cabin_half, foot, roof = 0.74, 0.8, 1.3
    shape = dict(lean=line((foot, 0.0), (roof, 0.1)), span=(foot, roof))
    screen, screen_origin, screen_length = raked_plane((0.7, foot), (0.3, roof), 1)
    rear, rear_origin, rear_length = raked_plane((-1.12, foot), (-0.8, roof), -1)

    def cabin_cuts(solid):
        side, origin = side_plane(cabin_half, foot, 0)
        window(solid, [(-0.6, 0.07, 0.04), (0.6, 0.07, 0.04), (0.58, screen_length - 0.1, 0.05), (-0.58, screen_length - 0.1, 0.05)], screen, screen_origin, 0.025, both=False, colour=CAR_GLASS)
        window(solid, [(-0.58, 0.08, 0.04), (0.58, 0.08, 0.04), (0.56, rear_length - 0.1, 0.05), (-0.56, rear_length - 0.1, 0.05)], rear, rear_origin, 0.025, both=False, colour=CAR_GLASS)
        window(solid, [(0.56, 0.07, 0.03), (0.3, 0.4, 0.05), (-0.22, 0.4, 0.03), (-0.22, 0.07, 0.03)], side, origin, 0.025, colour=CAR_GLASS)
        window(solid, [(-0.32, 0.07, 0.03), (-0.32, 0.4, 0.03), (-0.76, 0.4, 0.05), (-0.98, 0.07, 0.03)], side, origin, 0.025, colour=CAR_GLASS)

    cabin = panel([(0.7, foot), (0.3, roof, 0.07), (-0.8, roof, 0.09), (-1.12, foot)], cabin_half, CAR, edge=0.03, cuts=cabin_cuts, pitch=0, **shape)
    m.add('cargo', move(cabin, at))
    for end, facing in ((1.66, 1), (-1.66, -1)):
        bar_ = box((1.62, 0.1, 0.12), (0, end + facing * 0.02, 0.4), BRIGHT)
        m.add('cargo', move(soften(bar_, 0.02, 1), at))
    m.add('cargo', move(mirrored(box((0.2, 0.03, 0.1), (0.55, 1.652, 0.6), WARM)), at))
    m.add('cargo', move(mirrored(box((0.2, 0.03, 0.1), (0.55, -1.652, 0.62), RED)), at))
    for w in wheels:
        tyre_ = lathe([(0, -0.1), (radius, -0.1), (radius, 0.1), (0, 0.1)], 10, RUBBER, axis=0)
        join(tyre_, lathe([(0, 0.09), (0.17, 0.09), (0.15, 0.115), (0, 0.115)], 8, BRIGHT, axis=0))
        m.add('cargo', move(mirrored(move(tyre_, (0.7, w, radius))), at), 50)
        strap = prism([(w - 0.32, 0.0), (w - 0.3, 0.0), (w - 0.14, radius * 2 + 0.012), (w + 0.14, radius * 2 + 0.012), (w + 0.3, 0.0), (w + 0.32, 0.0), (w + 0.15, radius * 2 + 0.03), (w - 0.15, radius * 2 + 0.03)], 0.62, 0.78, STRAP)
        m.add('cargo', move(mirrored(strap), at))


def build(m):
    far = m.far
    cab_over(m, PAINT, FACE, CAB_BACK, CAB_HALF, FLOOR, BELT, TOP, FRONT_AXLE, RADIUS, stripe=None, bright=BRIGHT, lamps=0.86, visor=False, horns=False, corner=0.12, bar=DARK, step=3.27, fine=False)

    # The bar on the roof with an amber lamp at each end.
    m.add('trim', box((1.4, 0.3, 0.1), (0, 2.975, TOP + 0.03), '#3a3f3c'))
    for side in (-1, 1):
        lamp = box((0.34, 0.22, 0.13), (side * 0.45, 2.975, TOP + 0.14), AMBER)
        m.add('lamp.amber', lamp if far else soften(lamp, 0.03, 1))

    # The frame, and the bed on it: a steel deck with a rail along each side behind a headboard,
    # its end sloping down to the road for loading, and a winch at its front.
    chassis(m, FACE - 0.3, BED_BACK + 0.1, 0.62, 1.06, half=0.56, colour=FRAME, rake=0.3)
    length, middle_y = BED_FRONT - BED_BACK, (BED_FRONT + BED_BACK) / 2
    m.add('trim', box((BED_HALF * 2, length, 0.18), (0, middle_y, DECK - 0.09), BED))
    slope = prism([(BED_BACK + 0.02, DECK), (BED_BACK - 0.82, DECK - 0.32), (BED_BACK - 0.84, DECK - 0.44), (BED_BACK + 0.02, DECK - 0.16)], -BED_HALF + 0.005, BED_HALF - 0.005, BED)
    m.add('trim', slope)
    head = box((BED_HALF * 2 - 0.06, 0.1, 1.0), (0, BED_FRONT + 0.0, DECK + 0.5), BED)
    m.add('trim', head if far else soften(head, 0.03, 1))
    if not far:
        m.add('trim', mirrored(box((0.08, length - 0.012, 0.14), (BED_HALF - 0.03, middle_y, DECK + 0.06), RAIL)))
        for z in (0.3, 0.62):
            m.add('trim', box((BED_HALF * 2 - 0.3, 0.03, 0.12), (0, BED_FRONT - 0.058, DECK + z), RAIL))
        m.add('trim', move(lathe([(0, -0.35), (0.16, -0.35), (0.16, 0.35), (0, 0.35)], 8, DARK, axis=0), (0, BED_FRONT - 0.3, DECK + 0.18)))
        m.add('trim', mirrored(box((0.05, 0.3, 0.3), (0.38, BED_FRONT - 0.3, DECK + 0.14), RAIL)))
        # Cross members under the deck.
        for y in (0.6, -0.9, -3.3):
            m.add('trim', box((BED_HALF * 2 - 0.2, 0.12, 0.14), (0, y, DECK - 0.24), RAIL))
    m.add('trim', box((BED_HALF * 2, 0.2, 0.22), (0, -3.925, 0.7), RAIL))
    if not far:
        m.add('trim', mirrored(box((0.08, 0.3, 0.4), (0.5, -3.9, 0.86), FRAME)))
    plain_lamp(m, 'lamp.tail', (0.95, -4.03, 0.7), 0.07, -1)
    mud_flap(m, (TRACK, REAR_AXLE - RADIUS - 0.14, DECK - 0.16), (0.4, 0.62))

    carried_car(m, CAR_AT, DECK)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, FACE + 0.111, 0.86))
    m.point('plate.rear', (0, -4.026, 0.7), (0, 0, 180))
    m.point('lamp.beam', (0, FACE + 0.2, 0.86))
    m.point('seat', (-0.55, 2.9, 1.75))
    m.point('bed.middle', (0, middle_y, DECK))


make('traffic', build, __file__, paintable=False)
