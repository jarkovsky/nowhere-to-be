# The hay trailer: a flat trailer of today for hay and everything else on a farm, its plank deck over
# two close axles, boards of pressed sheet round it between galvanised posts, and a rack at each
# end for the bales to lean on. Blender -b --factory-startup -P models/hayflat.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.trailers import *  # noqa: E402,F403

# The ball, ahead of the middle of the two axles and above the ground, and the wheels.
EYE, BALL = 3.0, 0.63
RADIUS, TRACK, AXLES = 0.335, 0.80, (0.365, -0.365)
# The deck: its ends, half its width, its top, and how high its boards are.
FRONT_END, BACK_END, HALF, DECK = 2.40, -2.10, 1.02, 0.81
BOARD, THICK = 0.44, 0.03
RED_PAINT = '#a5503c'


def rack(m, y, top, rails, uprights):
    """The rack at one end: a hoop of square tube on the posts at its corners, `rails` across it and `uprights` between."""
    x = HALF - 0.035
    m.add('trim', pipe([(-x, y, DECK - 0.1), (-x, y, top), (x, y, top), (x, y, DECK - 0.1)], 0.032, GALVANISED, 4, turn=0.7853981634))
    if m.far:
        return
    for z in rails:
        m.add('trim', box((x * 2, 0.03, 0.042), (0, y, z), GALVANISED))
    for at in uprights:
        m.add('trim', box((0.03, 0.026, top - DECK - BOARD), (at, y + 0.006, (top + DECK + BOARD) / 2), ZINC), SMOOTH)


def build(m):
    middle, length = (FRONT_END + BACK_END) / 2, FRONT_END - BACK_END
    planks(m, HALF - 0.02, FRONT_END - 0.02, BACK_END + 0.02, DECK, 8)
    # The edge of the deck, a deep galvanised channel all round, with the bearers across under the planks.
    m.add('trim', mirrored(box((0.05, length, 0.13), (HALF - 0.022, middle, DECK - 0.075), GALVANISED)))
    m.add('trim', box((HALF * 2 - 0.05, 0.05, 0.13), (0, FRONT_END - 0.022, DECK - 0.075), GALVANISED))
    m.add('trim', mirrored(box((0.06, length - 0.1, 0.13), (0.46, middle, DECK - 0.105), GALVANISED)))
    if not m.far:
        for y in (1.75, 1.05, -1.05, -1.7):
            m.add('trim', box((HALF * 2 - 0.1, 0.05, 0.07), (0, y, DECK - 0.078), ZINC))

    # The boards: two to each side with a post between them, one across each end.
    for side in ('right', 'left'):
        for low, high in ((BACK_END + 0.05, middle - 0.03), (middle + 0.03, FRONT_END - 0.05)) if not m.far else ((BACK_END, FRONT_END),):
            board(m, side, HALF - THICK if side == 'right' else THICK - HALF, low, high, DECK - 0.006, BOARD, RED_PAINT, THICK)
    for side, at in (('front', FRONT_END - THICK), ('back', BACK_END + THICK)):
        board(m, side, at, 0.055 - HALF, HALF - 0.055, DECK - 0.006, BOARD + (0.1 if side == 'front' else 0), RED_PAINT, THICK)
    if not m.far:
        # The posts between the boards, the latches that hold these to them, and the hinges at their feet.
        m.add('trim', mirrored(box((0.045, 0.056, BOARD + 0.1), (HALF - 0.016, middle, DECK + BOARD / 2 - 0.045), GALVANISED)))
        for y in (BACK_END + 0.13, middle - 0.11, middle + 0.11, FRONT_END - 0.13):
            m.add('trim', mirrored(box((0.02, 0.10, 0.035), (HALF + 0.004, y, DECK + BOARD - 0.065), BLACK)), SMOOTH)
        for y in (-1.5, -0.55, 0.85, 1.8):
            m.add('trim', mirrored(box((0.016, 0.06, 0.07), (HALF + 0.006, y, DECK - 0.012), ZINC)), SMOOTH)
        for x in (0.6, -0.6):
            m.add('trim', box((0.06, 0.016, 0.07), (x, BACK_END - 0.006, DECK - 0.012), ZINC), SMOOTH)
        m.add('trim', mirrored(box((0.10, 0.02, 0.035), (HALF - 0.13, BACK_END - 0.004, DECK + BOARD - 0.065), BLACK)), SMOOTH)
    rack(m, FRONT_END - 0.034, 2.02, (1.58, 1.80), (-0.5, 0.0, 0.5))
    rack(m, BACK_END + 0.034, 1.66, (1.46,), ())

    # Under the deck: the drawbar's two beams, the axles, and a guard over each pair of wheels with a flap behind it.
    drawbar(m, EYE, BALL, 1.2, 0.46, BALL + 0.0)
    coupling(m, EYE, BALL)
    jockey(m, EYE, 0.55)
    if not m.far:
        m.add('trim', mirrored(box((0.05, 1.2, 0.10), (0.46, 0.0, 0.52), ZINC)))
        for y in AXLES:
            m.add('trim', box((TRACK * 2 - 0.1, 0.07, 0.07), (0, y, RADIUS + 0.02), ZINC))
        mud_flap(m, (TRACK, -0.77, 0.67), (0.22, 0.36), BLACK)
    lamp_bar(m, BACK_END - 0.03, 0.50, 0.70, HALF - 0.02, 0.80)
    if not m.far:
        m.add('trim', mirrored(box((0.06, 0.5, 0.10), (0.46, BACK_END + 0.25, 0.60), GALVANISED)))
        for y in (1.6, -1.3):
            m.add('trim', mirrored(box((0.012, 0.09, 0.04), (HALF + 0.006, y, DECK - 0.085), AMBER)), SMOOTH, casts=False)
    road_wheels(m, AXLES, TRACK, RADIUS)
    m.point('ball', (0, EYE, BALL))


make('traffic', build, __file__, paintable=False)
