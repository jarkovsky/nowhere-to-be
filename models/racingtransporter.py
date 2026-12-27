# The racing transporter: a tall long-haul cab on a two-axle lorry with a flat bed, its ramps
# folded up at the tail, taking a single-seater racing car somewhere, strapped down by its wheels.
# Blender -b --factory-startup -P models/racingtransporter.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import ALLOY, axle_blocks, box_tank, fit_road_wheels, highway_cab  # noqa: E402
from kit.vehicle.lorries import *  # noqa: E402,F403

NAVY, CREAM = '#3e5f7d', '#eee4c8'
RACER, STRAP = '#b8452f', '#d07a2c'
BOARDS = '#565a55'

FRONT_AXLE, REAR_AXLE = 3.025, -3.025
RADIUS, RIM = 0.52, 0.29
FRONT_OUT, FRONT_TYRE = 1.06, 0.32
REAR_OUT, REAR_TYRE = 0.95, 0.60

# The bed: how high its deck is, its ends and half its width; and where the racing car's middle is.
DECK, BED_FRONT, TAIL, BED_HALF = 1.16, 2.06, -4.6, 1.25
LOAD = -1.2


# The racing car, a single-seater of about 1990, from the middle between its axles and from the ground
# it stands on. Its body narrows from pods as wide as the wheels allow to a slim nose and a slimmer
# tail: (along, half its width at its widest, its foot, how high it is widest, its shoulder, half
# the width of its top, how high that is).
BODY = [
    (2.30, 0.045, 0.15, 0.185, 0.205, 0.025, 0.215),
    (1.92, 0.115, 0.125, 0.20, 0.265, 0.06, 0.295),
    (1.43, 0.165, 0.11, 0.26, 0.39, 0.10, 0.435),
    (0.98, 0.225, 0.09, 0.30, 0.48, 0.14, 0.56),
    (0.88, 0.25, 0.07, 0.30, 0.50, 0.17, 0.60),
    (0.76, 0.56, 0.06, 0.29, 0.47, 0.20, 0.625),
    (0.52, 0.675, 0.05, 0.28, 0.48, 0.23, 0.665),
    (0.10, 0.70, 0.05, 0.28, 0.49, 0.24, 0.70),
    (-0.35, 0.665, 0.05, 0.28, 0.51, 0.23, 0.71),
    (-0.80, 0.49, 0.05, 0.28, 0.50, 0.17, 0.655),
    (-1.25, 0.275, 0.07, 0.28, 0.46, 0.11, 0.55),
    (-1.72, 0.15, 0.12, 0.27, 0.37, 0.07, 0.43),
]
# The cover of its engine, down from the intake behind the driver: (along, half its foot, half its top, height).
COVER = [(0.03, 0.14, 0.085, 0.985), (-0.12, 0.165, 0.09, 1.02), (-0.45, 0.17, 0.07, 0.945), (-0.95, 0.13, 0.04, 0.745), (-1.45, 0.08, 0.025, 0.53)]
# Its wheels: (along, how far out, radius, width).
SLICKS = [(1.43, 0.90, 0.325, 0.30), (-1.43, 0.835, 0.335, 0.41)]
SLICK, WHEEL, INLET = '#1d1f21', '#7b8184', '#17191b'


def slick(radius, width, far):
    """One of the racing car's wide smooth tyres on its wheel, which lies deep in it."""
    out = width / 2
    if far:
        return box((width, radius * 1.7, radius * 1.7), (0, 0, 0), SLICK)
    rim = radius * 0.56
    solid = lathe([(0, -out), (radius, 0.02 - out), (radius, out - 0.05), (radius - 0.035, out), (rim, out - 0.012), (rim - 0.03, out - 0.075), (0, out - 0.04)], 10, SLICK, axis=0)
    return paint(solid, WHEEL, lambda p: p.x > 0 and math.hypot(p.y, p.z) < rim - 0.004)


def racer(m, y, z):
    """The racing car: its body with the cockpit let into it, the cover over its engine, its floor, a wing at each end, and four wide wheels held down by straps."""
    far = m.far
    at = Vector((0, y, z))

    def put(solid, sharper=100, **how):
        m.add('trim', move(solid, at), sharper, **how)

    def ring(dy, half, low, wide, shoulder, inner, top):
        side = [(half * 0.9, low), (half, wide), (half * 0.86 + inner * 0.14, shoulder), (inner, top)]
        return [(-x, dy, h) for x, h in side] + [(x, dy, h) for x, h in reversed(side)]

    body = sweep([ring(*station) for station in (BODY[::2] + BODY[-1:] if far else BODY)], RACER)
    if not far:
        # The mouths of the pods either side of the nose, and the cockpit.
        paint(body, INLET, lambda p: 0.76 < p.y < 0.88 and abs(p.x) > 0.3 and p.z > 0.1)
        cut(body, prism([(-0.13, 0.86), (0.13, 0.86), (0.205, 0.45), (0.19, -0.02), (-0.19, -0.02), (-0.205, 0.45)], 0.38, 1.0, INLET, ABOVE))
    put(body, 100 if far else 50)
    cover = [[(-a, dy, 0.40), (-(a * 0.55 + b * 0.55), dy, 0.36 + high * 0.5), (-b, dy, high), (b, dy, high), (a * 0.55 + b * 0.55, dy, 0.36 + high * 0.5), (a, dy, 0.40)] for dy, a, b, high in (COVER[::2] if far else COVER)]
    cover = sweep(cover, RACER)
    put(paint(cover, INLET, lambda p: p.y > COVER[0][0] - 1e-4), 100 if far else 60)
    for dy, x, radius, width in SLICKS:
        put(mirrored(move(slick(radius, width, far), (x, dy, radius))), 100 if far else 65)
    # The wings, black between their end plates: a low one under the nose and a tall one behind.
    put(box((1.44, 0.40, 0.03), (0, 1.99, 0.10), DARK))
    put(box((0.98, 0.42, 0.54 if far else 0.05), (0, -1.93, 0.72 if far else 0.93), DARK))
    if far:
        return
    put(mirrored(prism([(2.24, 0.05), (2.24, 0.12), (1.74, 0.29), (1.68, 0.29), (1.68, 0.05)], 0.715, 0.735, DARK)))
    put(box((1.44, 0.13, 0.02), (0, 1.74, 0.17), DARK))
    put(mirrored(prism([(-1.66, 0.60), (-1.66, 0.98), (-2.18, 1.0), (-2.18, 0.46), (-1.86, 0.46)], 0.49, 0.51, DARK)))
    put(box((0.98, 0.16, 0.02), (0, -2.08, 0.985), DARK))
    put(box((0.98, 0.18, 0.025), (0, -2.02, 0.50), DARK))
    put(mirrored(prism([(-1.55, 0.36), (-1.72, 0.36), (-1.98, 0.92), (-1.80, 0.92)], 0.05, 0.07, DARK)))
    # The floor, as wide as the pods to its end.
    put(prism([(-0.69, 0.40), (0.69, 0.40), (0.69, -0.95), (0.47, -1.15), (0.47, -1.85), (-0.47, -1.85), (-0.47, -1.15), (-0.69, -0.95)], 0.045, 0.065, DARK, ABOVE), casts=False)
    # What the driver leaves: his seat and the two mirrors.
    put(box((0.27, 0.05, 0.36), (0, 0.06, 0.56), '#c9b48c'))
    put(mirrored(box((0.13, 0.05, 0.065), (0.36, 0.56, 0.79), RACER)))
    put(mirrored(box((0.02, 0.025, 0.15), (0.34, 0.565, 0.70), DARK)))
    # The arms out to the wheels, and a strap over each tyre.
    for dy, x, radius, width in SLICKS:
        hub = (x - width / 2 + 0.04, dy, radius + 0.04)
        for along in (0.30, -0.26):
            put(mirrored(bar((0.13, dy + along, 0.33), hub, 0.045, 0.022, DARK)), casts=False)
        over = [(dy - radius - 0.165, 0), (dy - radius * 0.68, radius * 2 + 0.002), (dy + radius * 0.68, radius * 2 + 0.002), (dy + radius + 0.165, 0)]
        put(mirrored(prism(stroke(over, 0.022), x - 0.045, x + 0.045, STRAP)), casts=False)


def build(m):
    far = m.far
    cab = highway_cab(m, FRONT_AXLE, NAVY, plain=True)
    nose = cab.nose(0, 0.47)

    # The bed: its deck with a pale line along each side, a board behind the cab, and the two
    # ramps standing folded at the tail.
    length = BED_FRONT - TAIL
    deck = box((BED_HALF * 2, length, 0.11), (0, (BED_FRONT + TAIL) / 2, DECK - 0.055), NAVY)
    m.add('painted', paint(deck, BOARDS, lambda p: p.z > DECK - 0.001))
    m.add('painted', box((BED_HALF * 2 - 0.04, 0.07, 1.25), (0, BED_FRONT - 0.035, DECK + 0.625), NAVY), 100 if far else 40)
    if not far:
        m.add('trim', mirrored(box((0.012, length - 0.3, 0.04), (BED_HALF + 0.004, (BED_FRONT + TAIL) / 2, DECK - 0.055), CREAM)), 100, casts=False)
        for x in (-0.74, 0.74):
            m.add('trim', box((0.44, 0.06, 1.5), (x, TAIL + 0.05, DECK + 0.75), METAL), 100)
        # A winch at the head of the bed to draw the car up by.
        m.add('trim', box((0.4, 0.3, 0.24), (0, BED_FRONT - 0.3, DECK + 0.12), FRAME), 100)
        # Rails along the side between the wheels, on posts down from the deck.
        for z in (0.56, 0.84):
            m.add('trim', mirrored(box((0.035, 2.75, 0.09), (1.2, -0.825, z), ALLOY)))
        for y in (-2.02, 0.37):
            m.add('trim', mirrored(box((0.04, 0.05, 0.62), (1.164, y, 0.83), FRAME)), 100)
        mud_flap(m, (REAR_OUT, REAR_AXLE - 0.62, DECK - 0.11), (0.5, 0.42))
    racer(m, LOAD, DECK)

    box_tank(m, 1.95, 0.75, 0.40, 0.98, 1.2, 0.58, ALLOY, cap=False)
    rails(m, FRONT_AXLE + 0.9, TAIL + 0.1, top=1.04, cross=())
    m.add('trim', box((0.8, 1.3, 0.5), (0, FRONT_AXLE + 0.1, 0.95), FRAME), 100)
    axle(m, FRONT_AXLE, 0.48, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    axle_blocks(m, FRONT_AXLE, 0.48, 0.80)
    axle(m, REAR_AXLE, RADIUS, REAR_OUT - REAR_TYRE / 2 + 0.02, drive=True)
    back_end(m, TAIL, z=0.82, half=1.1)

    fit_road_wheels(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM, windows=6, sides=12, drawn=True)
    m.point('plate.front', (0, nose + 0.02, 0.47))
    m.point('lamp.beam', (0, nose + 0.02, 0.95))
    m.point('seat', (-0.55, FRONT_AXLE + 0.15, 2.45))


make('traffic', build, __file__, paintable=False)
