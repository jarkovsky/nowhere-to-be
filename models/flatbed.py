# The flatbed: a rigid lorry on three axles with its cab over the front wheels and a long deck
# of boards on a steel frame, a headboard of tubes behind the cab and two ramps folded up at
# the back. The deck carries a load.
# Blender -b --factory-startup -P models/flatbed.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#eee4c8'
FRAME = '#26292b'
BOARDS = ('#a97f4c', '#b58a56')
TUBE = '#737e73'
RUNG = '#8b948c'
BLOCK_RED = '#b8452f'

# The wheels: one axle under the cab and two under the back of the deck, whose wheels are wide.
# The lorry stands with its middle halfway between the front axle and the middle of the back two.
FRONT_AXLE, BACK_AXLES, FRONT_TRACK, BACK_TRACK = 3.025, (-2.375, -3.675), 1.02, 0.98
RADIUS, FRONT_TYRE, BACK_TYRE, RIM = 0.52, 0.36, 0.56, 0.3
TYRES = dict(lugs=12, depth=0.022, land=0.62)
RIMS = dict(style='steel', colour=CHROME, windows=6)

# The cab.
FACE, CAB_BACK, CAB_HALF = 3.875, 1.575, 1.22
FLOOR, BELT, TOP, CAP = 0.94, 2.08, 3.33, 3.8

# The deck: where its boards begin and end, their top, and half its width over the side beams.
DECK_FRONT, DECK_BACK, DECK, DECK_HALF = 1.475, -5.525, 1.56, 1.26


def ramp(m, x, y, lean=7.0, tall=2.2):
    """A ramp folded up at the back of the deck, leaning forward a little: two beams and the rungs between them."""
    solid = mirrored(box((0.09, 0.14, tall), (0.3, 0, tall / 2), TUBE))
    for k in range(7):
        join(solid, box((0.6, 0.07, 0.06), (0, 0, 0.1 + k * 0.335), RUNG))
    m.add('trim', move(turn(solid, 'X', lean), (x, y, DECK)))


def build(m):
    far = m.far
    cab_over(m, PAINT, FACE, CAB_BACK, CAB_HALF, FLOOR, BELT, TOP, FRONT_AXLE, RADIUS, cap=CAP, stripe=CREAM)

    # The frame under it all, and what hangs from it behind the cab: a tank and a battery box.
    chassis(m, FACE - 0.25, DECK_BACK - 0.2, 0.52, 0.92, half=0.59, colour=FRAME, rake=0.3)
    m.add('trim', move(lathe([(0, -0.5), (0.3, -0.5), (0.3, 0.5), (0, 0.5)], 6 if far else 12, CHROME, axis=1), (-0.98, 0.325, 0.66)), 50)
    tool = box((0.5, 0.9, 0.5), (0.98, 0.325, 0.66), DARK)
    m.add('trim', tool if far else soften(tool, 0.03, 1))
    m.add('trim', mirrored(box((0.3, 0.5, 0.12), (0.66, 0.325, 0.78), DARK)))
    if not far:
        for y in (0.05, 0.6):
            m.add('trim', box((0.04, 0.06, 0.64), (-0.98 - 0.29, y, 0.66), DARK))

    # The deck: boards laid lengthways on a frame of two side beams and cross members.
    length, middle_y = DECK_FRONT - DECK_BACK, (DECK_FRONT + DECK_BACK) / 2
    if far:
        m.add('trim', box((DECK_HALF * 2, length, 0.34), (0, middle_y, DECK - 0.17), BOARDS[0]))
    else:
        for k in range(8):
            m.add('trim', box((0.283, length - 0.01, 0.1), ((k - 3.5) * 0.2875, middle_y, DECK - 0.05), BOARDS[k % 2]))
        m.add('trim', box((2.3, length - 0.02, 0.05), (0, middle_y, DECK - 0.115), FRAME))
        m.add('trim', mirrored(soften(box((0.16, length, 0.26), (1.18, middle_y, DECK - 0.11), DARK), 0.02, 1)))
        y = DECK_FRONT - 0.45
        while y > DECK_BACK:
            m.add('trim', box((2.24, 0.12, 0.2), (0, y, DECK - 0.22), DARK))
            m.add('trim', mirrored(box((0.2, 0.2, 0.3), (0.5, y, DECK - 0.46), DARK)))
            y -= 1.2
        # Rings along the edges to strap a load to, and marker lamps along the side beams.
        for y in (-0.075, -1.275, -2.475, -3.675, -4.875):
            m.add('trim', mirrored(box((0.06, 0.12, 0.06), (DECK_HALF + 0.025, y, DECK - 0.1), TUBE)))
        for y in (0.325, -1.675, -3.675):
            m.add('trim', mirrored(box((0.025, 0.3, 0.07), (DECK_HALF + 0.008, y, DECK - 0.2), AMBER)))
        m.add('trim', mirrored(box((0.025, 0.3, 0.07), (DECK_HALF + 0.008, -5.325, DECK - 0.2), BLOCK_RED)))

    # The headboard behind the cab: a frame of tubes that stops a load sliding forward.
    head = DECK_FRONT - 0.12
    if far:
        m.add('trim', box((2.3, 0.1, 1.5), (0, head, DECK + 0.75), TUBE))
    else:
        for x in (-1.1, -0.55, 0, 0.55, 1.1):
            m.add('trim', box((0.1, 0.1, 1.5), (x, head, DECK + 0.75), TUBE))
        for z in (0.3, 0.75, 1.2, 1.46):
            m.add('trim', box((2.28, 0.09, 0.09), (0, head, DECK + z), TUBE))

    # The ramps, the cross member they rest on, the panel the lamps are on and the bar under it.
    if far:
        m.add('trim', box((1.5, 0.14, 2.2), (0, DECK_BACK + 0.24, DECK + 1.1), TUBE))
    else:
        for x in (-0.4, 0.4):
            ramp(m, x, DECK_BACK + 0.1)
    m.add('trim', box((2.1, 0.2, 0.2), (0, DECK_BACK - 0.06, DECK - 0.18), DARK))
    m.add('trim', box((2.1, 0.12, 0.4), (0, DECK_BACK - 0.25, 0.89), DARK))
    m.add('trim', box((2.1, 0.12, 0.14), (0, DECK_BACK - 0.23, 0.49), DARK))
    m.add('trim', mirrored(box((0.06, 0.4, 0.5), (0.5, DECK_BACK - 0.1, 0.72), DARK)))
    if not far:
        for k in range(-4, 5, 2):
            m.add('trim', box((0.3, 0.02, 0.1), (k * 0.22, DECK_BACK - 0.296, 0.49), BLOCK_RED if k % 4 else CREAM))
    back = DECK_BACK - 0.31
    square_lamp(m, 'lamp.tail', (0.9, back, 0.89), (0.2, 0.14), -1, proud=0.02)
    square_lamp(m, 'lamp.reverse', (0.62, back, 0.89), (0.14, 0.12), -1, lens=WHITE, proud=0.02)

    # A guard over the back wheels on each side, hung from the deck, with a flap behind.
    span = (BACK_AXLES[0] + 0.72, BACK_AXLES[1] - 0.72)
    guard = prism([(span[0] + 0.1, 0.92), (span[0], 1.02), (span[0] - 0.12, 1.14), (span[1] + 0.12, 1.14), (span[1], 1.02), (span[1] - 0.1, 0.92), (span[1] - 0.1, 0.97), (span[1] + 0.1, 1.19), (span[0] - 0.1, 1.19), (span[0] + 0.1, 0.97)], 0.68, 1.3, DARK)
    m.add('trim', mirrored(guard))
    if not far:
        for y in BACK_AXLES:
            m.add('trim', mirrored(box((0.12, 0.12, 0.16), (1.12, y, 1.24), DARK)))
    mud_flap(m, (0.98, span[1] - 0.09, 0.95), (0.58, 0.5))

    # The beacon on the cab roof.
    at = (-0.9, CAB_BACK + 0.3, CAP)
    m.add('trim', move(lathe([(0, 0), (0.17, 0), (0.15, 0.06), (0, 0.06)], 6 if far else 10, DARK, axis=2), at))
    m.add('lamp.amber', move(lathe([(0, 0.055), (0.13, 0.055), (0.1, 0.22), (0, 0.23)], 6 if far else 10, AMBER, axis=2), at))

    for letter, y, x, width in (('f', FRONT_AXLE, FRONT_TRACK, FRONT_TYRE), ('m', BACK_AXLES[0], BACK_TRACK, BACK_TYRE)):
        fit_wheels(m, [(letter, y)] + ([('r', BACK_AXLES[1])] if letter == 'm' else []), x, RADIUS, width, RIM, TYRES, RIMS)

    m.point('plate.front', (0, FACE + 0.111, 0.68))
    m.point('plate.rear', (0, DECK_BACK - 0.311, 0.79), (0, 0, 180))
    m.point('hitch', (0, DECK_BACK - 0.59, 0.77), (0, 0, 180))
    m.point('winch', (0, FACE + 0.21, 0.29))
    m.point('lamp.beam', (0, FACE + 0.2, 0.76))
    m.point('seat', (-0.6, 3.0, 2.0))
    m.point('rack', (0, 2.575, CAP))
    m.point('flag', (0.95, 1.825, CAP))
    m.point('teddy', (-0.45, 3.0, CAP))
    m.point('bed.middle', (0, -1.925, DECK))


make('garage', build, __file__)
