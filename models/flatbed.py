# The flatbed: a rigid plant lorry on three axles. A plain day cab, white with a grey bumper and
# grey arches, its grille black under a bright chevron; a long deck of boards on a steel frame, a
# headboard of blue tubes with mesh close behind the cab, side guards along the frame, and two
# ramps folded up at the back. The deck carries a load.
# Blender -b --factory-startup -P models/flatbed.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import ALLOY, axle_blocks, box_tank, city_cab, fit_road_wheels  # noqa: E402
from kit.vehicle.lorries import axle, rails, side_guard  # noqa: E402

PAINT = '#ffffff'
GREY = '#565d63'
CREAM = '#eee4c8'
FRAME = '#26292b'
BOARDS = ('#a97f4c', '#b58a56')
STEEL = '#3d6a9a'
RUNG = '#8b948c'
BLOCK_RED = '#b8452f'

# The wheels: one axle under the cab and two under the back of the deck, whose wheels are twinned.
# The lorry stands with its middle halfway between the front axle and the middle of the back two.
FRONT_AXLE, BACK_AXLES = 3.025, (-2.375, -3.675)
RADIUS, RIM = 0.52, 0.29
# The cab: how much higher it sits than on the smallest lorry that wears it, and how far forward.
LIFT, SHIFT = 0.47, 0.15
NOSE = FRONT_AXLE + SHIFT + 1.27
ROOF = 2.49 + LIFT

# The deck: where its boards begin and end, their top, and half its width over the side beams.
DECK_FRONT, DECK_BACK, DECK, DECK_HALF = 2.52, -5.525, 1.56, 1.26


def ramp(m, x, y, lean=7.0, tall=2.2):
    """A ramp folded up at the back of the deck, leaning forward a little: two beams, the boards between them and rungs across."""
    solid = mirrored(box((0.08, 0.14, tall), (0.26, 0, tall / 2), STEEL))
    join(solid, box((0.46, 0.05, tall - 0.16), (0, 0.02, tall / 2), '#6b4f35'))
    for k in range(6):
        join(solid, box((0.46, 0.05, 0.05), (0, -0.03, 0.2 + k * 0.36), RUNG))
    m.add('trim', move(turn(solid, 'X', lean), (x, y, DECK)))


def deck(m):
    """Boards laid lengthways on a frame of two side beams and cross members."""
    far = m.far
    length, middle_y = DECK_FRONT - DECK_BACK, (DECK_FRONT + DECK_BACK) / 2
    if far:
        m.add('trim', box((DECK_HALF * 2, length, 0.24), (0, middle_y, DECK - 0.12), BOARDS[0]))
        m.add('trim', box((2.3, 0.1, 1.5), (0, DECK_FRONT - 0.1, DECK + 0.75), STEEL))
        m.add('trim', box((1.4, 0.14, 2.2), (0, DECK_BACK + 0.24, DECK + 1.1), STEEL))
        return
    for k in range(8):
        m.add('trim', box((0.283, length - 0.01, 0.1), ((k - 3.5) * 0.2875, middle_y, DECK - 0.05), BOARDS[k % 2]))
    m.add('trim', box((2.3, length - 0.02, 0.05), (0, middle_y, DECK - 0.115), FRAME))
    m.add('trim', mirrored(soften(box((0.12, length, 0.20), (DECK_HALF - 0.06, middle_y, DECK - 0.085), STEEL), 0.02, 1)))
    for k in range(7):
        m.add('trim', box((2.24, 0.10, 0.16), (0, DECK_FRONT - 0.45 - k * 1.2, DECK - 0.21), FRAME))
    # Rings along the edges to strap a load to, and marker lamps along the side beams.
    for y in (1.125, -0.075, -1.275, -2.475, -3.675, -4.875):
        m.add('trim', mirrored(box((0.05, 0.12, 0.05), (DECK_HALF + 0.02, y, DECK - 0.06), RUNG)))
    for y in (1.6, -0.4, -2.4, -4.4):
        m.add('trim', mirrored(box((0.02, 0.14, 0.06), (DECK_HALF + 0.006, y, DECK - 0.12), AMBER)), casts=False)
    # The headboard: a frame of tubes with a mesh of thin rods in it, boarded at its foot.
    head = DECK_FRONT - 0.10
    for x in (-1.15, 0, 1.15):
        m.add('trim', box((0.09, 0.09, 1.55), (x, head, DECK + 0.775), STEEL))
    for z in (0.62, 1.51):
        m.add('trim', box((2.30, 0.08, 0.08), (0, head, DECK + z), STEEL))
    m.add('trim', box((2.24, 0.05, 0.58), (0, head, DECK + 0.29), '#6b4f35'))
    for side in (-1, 1):
        for k in range(1, 4):
            m.add('trim', box((0.018, 0.018, 0.84), (side * (k * 0.285), head, DECK + 1.06), STEEL), casts=False)
        for z in (0.84, 1.06, 1.28):
            m.add('trim', box((1.10, 0.018, 0.018), (side * 0.575, head, DECK + z), STEEL), casts=False)
    for x in (-0.38, 0.38):
        ramp(m, x, DECK_BACK + 0.1)


def under(m):
    """The frame and what hangs on it, and the panel of lamps under the tail."""
    far = m.far
    rails(m, FRONT_AXLE + 1.1, DECK_BACK - 0.05, top=1.10, depth=0.28, cross=(1.6, -0.6, -1.6, -3.0, -4.6))
    for y in (FRONT_AXLE, *BACK_AXLES):
        axle(m, y, RADIUS, 0.85, y < 0)
    axle_blocks(m, FRONT_AXLE, RADIUS, 0.82)
    m.add('trim', box((0.8, 1.5, 0.5), (0, FRONT_AXLE + 0.2, 1.0), FRAME))
    if not far:
        m.add('trim', mirrored(box((0.10, DECK_FRONT - DECK_BACK - 0.2, 0.18), (0.42, (DECK_FRONT + DECK_BACK) / 2, 1.20), FRAME)))
    box_tank(m, 1.75, 0.65, 0.42, 0.98, 1.17, 0.55, ALLOY, 2, sides=(-1,))
    # The irons that carry the tank and the tool box on the frame's rails.
    for y in (1.2,) if far else (0.93, 1.47):
        m.add('trim', mirrored(box((0.27, 0.08, 0.10), (0.565, y, 0.89), FRAME)), 100 if far else 40)
    tool = box((0.5, 1.0, 0.5), (0.92, 1.2, 0.70), GREY)
    m.add('trim', tool if far else soften(tool, 0.03, 1))
    if not far:
        side_guard(m, 0.45, -1.62, 1.17, (0.56, 0.86), ALLOY, posts=3)
    m.add('trim', box((2.1, 0.2, 0.2), (0, DECK_BACK - 0.06, DECK - 0.18), FRAME))
    m.add('trim', box((2.1, 0.12, 0.3), (0, DECK_BACK - 0.25, 0.89), FRAME))
    m.add('trim', box((2.1, 0.12, 0.14), (0, DECK_BACK - 0.23, 0.49), FRAME))
    m.add('trim', mirrored(box((0.06, 0.4, 0.5), (0.5, DECK_BACK - 0.1, 0.72), FRAME)))
    if not far:
        for k in range(-4, 5, 2):
            m.add('trim', box((0.3, 0.02, 0.1), (k * 0.22, DECK_BACK - 0.296, 0.49), BLOCK_RED if k % 4 else CREAM), casts=False)
    back = DECK_BACK - 0.31
    square_lamp(m, 'lamp.tail', (0.9, back, 0.89), (0.2, 0.14), -1, proud=0.02)
    square_lamp(m, 'lamp.reverse', (0.62, back, 0.89), (0.14, 0.12), -1, lens=WHITE, proud=0.02)
    # A guard over the back wheels on each side, with a flap behind.
    span = (BACK_AXLES[0] + 0.72, BACK_AXLES[1] - 0.72)
    guard = prism([(span[0] + 0.1, 0.82), (span[0], 0.98), (span[0] - 0.14, 1.12), (span[1] + 0.14, 1.12), (span[1], 0.98), (span[1] - 0.1, 0.82), (span[1] - 0.13, 0.84), (span[1] - 0.03, 1.02), (span[1] + 0.12, 1.155), (span[0] - 0.12, 1.155), (span[0] + 0.03, 1.02), (span[0] + 0.13, 0.84)], 0.64, 1.27, FRAME)
    m.add('trim', mirrored(box((0.63, span[0] - span[1], 0.1), (0.955, sum(span) / 2, 1.13), FRAME) if far else guard))
    mud_flap(m, (0.96, span[1] - 0.12, 0.86), (0.58, 0.45))


def build(m):
    far = m.far
    city_cab(m, FRONT_AXLE, PAINT, low=0.36, lift=LIFT, shift=SHIFT, back=-0.52, radius=RADIUS, bumper=GREY)
    deck(m)
    under(m)

    # The two beacons on the cab's roof and the aerial between them.
    for x in (-0.82, 0.82):
        if far:
            m.add('lamp.amber', box((0.14, 0.14, 0.27), (x, FRONT_AXLE + 0.55, ROOF + 0.10), AMBER))
            continue
        at = (x, FRONT_AXLE + 0.55, ROOF - 0.03)
        m.add('trim', move(lathe([(0, 0), (0.10, 0), (0.075, 0.10), (0, 0.10)], 12, FRAME, axis=2), at), 50)
        m.add('lamp.amber', move(lathe([(0, 0.09), (0.075, 0.09), (0.075, 0.24), (0.05, 0.27), (0, 0.27)], 12, AMBER, axis=2), at), 50)
    aerial(m, (0.35, FRONT_AXLE + 0.62, ROOF - 0.01), 0.6)

    fit_road_wheels(m, [('f', FRONT_AXLE, 1.02, 0.32, False), ('m', BACK_AXLES[0], 0.95, 0.60, True), ('r', BACK_AXLES[1], 0.95, 0.60, True)], RADIUS, RIM)

    m.add('trim', box((0.56, 0.03, 0.15), (0, NOSE - 0.012, 0.82), PLATE_DARK))
    m.point('plate.front', (0, NOSE + 0.005, 0.82))
    m.point('plate.rear', (0, DECK_BACK - 0.311, 0.79), (0, 0, 180))
    m.point('hitch', (0, DECK_BACK - 0.59, 0.77), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.03, 0.44))
    m.point('lamp.beam', (0, NOSE + 0.02, 0.95))
    m.point('seat', (-0.55, FRONT_AXLE + 0.35, 1.95))
    m.point('rack', (0, FRONT_AXLE + 0.05, ROOF + 0.005))
    m.point('flag', (0.82, FRONT_AXLE - 0.20, ROOF - 0.03))
    m.point('teddy', (-0.35, FRONT_AXLE + 0.45, ROOF - 0.01))
    m.point('bed.middle', (0, -1.925, DECK))


PLATE_DARK = '#23272a'

make('garage', build, __file__)
