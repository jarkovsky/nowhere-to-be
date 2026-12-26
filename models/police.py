# The police car: the big family SUV of the emergency services in silver, dressed as the Czech
# police dress theirs. A blue band runs along its shoulder with the force's motto on the front
# door; on the front wing it breaks into yellow and blue blocks that turn down ahead of the
# wheel, and tall slanted ones climb the rear door. POLICIE stands on the doors, the bonnet
# and the tailgate, under the force's star on the bonnet, and a push bar guards the nose.
# Blender -b --factory-startup -P models/police.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import push_bar, slanted  # noqa: E402
from kit.vehicle.livery import on_side, rays, round_spot, word  # noqa: E402
from kit.vehicle.suv import NOSE, suv  # noqa: E402

SILVER, BLUE_PAINT, FLUO = '#c6cacb', '#1f5fae', '#dcea2a'
BLACK, WHITE_PAINT, RED_LENS = '#15171a', '#f1f4f2', '#d22a1e'

# The band along the shoulder, and how far its blocks lean back for every metre up.
LOW, HIGH = 0.93, 1.088
SLOPE = 0.55


def from_ahead(pieces, y):
    """Pieces drawn upright round (0, 0), laid on the bonnet at `y` to be read from ahead."""
    return [([(-a, y - b) for a, b in outline], colour) for outline, colour in pieces]


def livery(body, cabin, far):
    # The tall blocks on the rear door, cut off ahead of the wheel.
    for k in range(4):
        front = -0.02 - 0.24 * k
        outline = clipped(slanted(front, front - 0.241, 0.45, LOW - 0.012, SLOPE), (-1.05, 0.4), (-0.13, 1.2))
        body.print(outline, 'side', (FLUO, BLUE_PAINT)[k % 2], facing=0.4)
    # The band, then the blocks it breaks into along the wing.
    body.print(slanted(1.02, -2.02, LOW, HIGH, SLOPE), 'side', BLUE_PAINT, facing=0.4)
    for k in range(3):
        front = 1.24 + 0.225 * k
        body.print(slanted(front, front - 0.226, LOW - 0.02 * k, HIGH - 0.045 * k - 0.02, SLOPE), 'side', (FLUO, BLUE_PAINT)[k % 2], facing=0.4)
    # Ahead of the wheel they turn down to the bumper.
    for k in range(3):
        low = 0.44 + 0.125 * k
        body.print([(1.90, low), (2.12, low + 0.05), (2.12, low + 0.176), (1.90, low + 0.126)], 'side', (BLUE_PAINT, FLUO)[k % 2], facing=0.4)
    if far:
        return
    for sign, outline, colour in on_side(word('POLICIE', 0.21, (0.39, 0.72), BLACK, weight=0.2)) + on_side(word('POMÁHAT A CHRÁNIT', 0.066, (0.52, 1.013), WHITE_PAINT, weight=0.18)):
        body.print(outline, 'side' if sign > 0 else 'left', colour, both=False)
    # On the bonnet, read from ahead: the word, and the force's star over it.
    crest = rays((0, 0), 12, 0.19, 0.13, '#f7faf7') + rays((0, 0), 8, 0.135, 0.09, '#8fa9b6', 0.39) + round_spot((0, 0), 0.072, BLUE_PAINT, 12) + round_spot((0, 0), 0.034, '#eef3f0', 8)
    for outline, colour in from_ahead(word('POLICIE', 0.22, (0, 0), BLACK, weight=0.2), 1.88) + from_ahead(crest, 1.47):
        body.print(outline, 'top', colour, both=False)
    for outline, colour in word('POLICIE', 0.10, (0, 1.125), BLACK, weight=0.2):
        body.print(outline, 'back', colour, both=False)


def guard(m):
    """The push bar, with the number plate on a holder under it."""
    push_bar(m, NOSE + 0.17, 0.62, 0.62, (0.78, NOSE - 0.12, 0.66), BLACK, uprights=0.3, tall=0.42)
    if not m.far:
        m.add('trim', box((0.53, 0.03, 0.125), (0, NOSE + 0.205, 0.53), '#24272a'))
    m.point('plate.front', (0, NOSE + 0.221, 0.53))
    m.point('winch', (0, NOSE + 0.2, 0.42))


def build(m):
    suv(m, SILVER, livery, lenses=(RED_LENS, BLUE), guard=guard)


make('livery', build, __file__, paintable=False)
