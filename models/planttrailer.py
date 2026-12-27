# The plant trailer: a low flat trailer of today for a machine or any load on a farm, its folded
# galvanised sides cut up behind and before the wheels, low boards on it, and two ramps
# standing folded up at its tail. Blender -b --factory-startup -P models/planttrailer.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.trailers import *  # noqa: E402,F403

# The ball, ahead of the middle of the two axles and above the ground, and the wheels.
EYE, BALL = 2.95, 0.50
RADIUS, TRACK, AXLES = 0.30, 0.80, (0.33, -0.33)
# The deck: its ends, half its width, its top, and how high its boards are.
FRONT_END, BACK_END, HALF, DECK = 1.70, -1.27, 1.0, 0.70
BOARD, THICK = 0.30, 0.03
GREEN, PLY = '#6c9160', '#75604f'
# The ramps: how far out each stands, half its width, and how high it reaches folded up.
RAMP, RAMP_HALF, RAMP_TOP = 0.62, 0.23, 1.62


def ramp(m, x):
    """One ramp folded up at the tail: two channels with treads across them, hinged on the edge of the deck."""
    y, foot = BACK_END - 0.045, DECK - 0.05
    for side in (-1, 1):
        m.add('trim', box((0.045, 0.06, RAMP_TOP - foot), (x + side * (RAMP_HALF - 0.02), y, (foot + RAMP_TOP) / 2), GALVANISED))
    if m.far:
        m.add('trim', box((RAMP_HALF * 2 - 0.08, 0.03, RAMP_TOP - foot - 0.1), (x, y, (foot + RAMP_TOP) / 2), ZINC))
        return
    count = 7
    for k in range(count):
        z = foot + 0.10 + (RAMP_TOP - foot - 0.16) * k / (count - 1)
        m.add('trim', box((RAMP_HALF * 2 - 0.08, 0.036, 0.05), (x, y + 0.004, z), ZINC), SMOOTH)
    # The knuckle it turns on, and the spring that helps it up.
    m.add('trim', pipe([(x - RAMP_HALF - 0.05, y + 0.01, foot - 0.015), (x + RAMP_HALF + 0.05, y + 0.01, foot - 0.015)], 0.024, BLACK, 6))


def build(m):
    middle, length = (FRONT_END + BACK_END) / 2, FRONT_END - BACK_END
    # A deck of brown ply, ribbed not to be slippery.
    m.add('trim', box((HALF * 2 - 0.056, length - 0.04, 0.04), (0, middle, DECK - 0.02), PLY))
    if not m.far:
        for k in range(9):
            m.add('trim', box((HALF * 2 - 0.12, 0.022, 0.012), (0, BACK_END + 0.25 + k * 0.31, DECK + 0.001), '#635043'), SMOOTH, casts=False)
    # The sides, folded from one sheet: deep before and behind the wheels, cut up over them.
    low, high = 0.46, DECK + 0.012
    side = [(FRONT_END, high), (FRONT_END, high - 0.12), (FRONT_END - 0.22, low), (0.86, low), (0.70, DECK - 0.095), (-0.70, DECK - 0.095), (-0.86, low), (BACK_END, low), (BACK_END, high)]
    m.add('trim', mirrored(prism(side, HALF - 0.028, HALF, GALVANISED)))
    m.add('trim', box((HALF * 2 - 0.05, 0.05, 0.13), (0, FRONT_END - 0.022, DECK - 0.055), GALVANISED))
    if not m.far:
        for y in (1.25, 0.72, -0.72):
            m.add('trim', box((HALF * 2 - 0.06, 0.05, 0.07), (0, y, DECK - 0.074), ZINC))
        # Eyes to lash a load to, along the outside.
        for y in (1.35, 0.25, -0.25, -1.08):
            m.add('trim', mirrored(pipe([(HALF - 0.005, y - 0.045, DECK - 0.03), (HALF + 0.022, y - 0.032, DECK - 0.055), (HALF + 0.022, y + 0.032, DECK - 0.055), (HALF - 0.005, y + 0.045, DECK - 0.03)], 0.008, BLACK, 4)), 80)

    # Its low boards, and the tall one in front with a rail over it.
    for name in ('right', 'left'):
        at = HALF - THICK - 0.004
        board(m, name, at if name == 'right' else -at, BACK_END + 0.05, FRONT_END - 0.05, DECK + 0.008, BOARD, GREEN, THICK)
    board(m, 'front', FRONT_END - THICK, 0.05 - HALF, HALF - 0.05, DECK + 0.008, BOARD + 0.20, GREEN, THICK, flutes=3)
    # Between the ramps a low tailboard keeps a loose load in.
    board(m, 'back', BACK_END + THICK - 0.004, 0.05 - HALF, HALF - 0.05, DECK + 0.008, BOARD, GREEN, THICK)
    for y, top in ((FRONT_END - 0.026, DECK + BOARD + 0.24), (BACK_END + 0.024, DECK + BOARD + 0.05)):
        m.add('trim', mirrored(box((0.055, 0.055, top - DECK + 0.06), (HALF - 0.022, y, (top + DECK - 0.06) / 2), GALVANISED)))
    if not m.far:
        for y in (FRONT_END - 0.11, BACK_END + 0.11):
            m.add('trim', mirrored(box((0.02, 0.09, 0.035), (HALF + 0.006, y, DECK + BOARD - 0.05), BLACK)), SMOOTH)
        # The stays that hold the ramps up.
        for x in (-RAMP, RAMP):
            out = 1 if x > 0 else -1
            m.add('trim', bar((out * (HALF - 0.026), BACK_END + 0.02, DECK + BOARD + 0.02), (x + out * RAMP_HALF, BACK_END - 0.045, 1.32), 0.02, 0.02, BLACK), SMOOTH)
    for x in (-RAMP, RAMP):
        ramp(m, x)

    # Under it: the drawbar, the axles, and a guard over each pair of wheels.
    drawbar(m, EYE, BALL, 0.9, 0.5, 0.55, depth=0.11)
    coupling(m, EYE, BALL)
    jockey(m, EYE, 0.43, back=0.70)
    if not m.far:
        m.add('trim', mirrored(box((0.06, 1.9, 0.10), (0.5, -0.05, 0.56), ZINC)))
        for y in AXLES:
            m.add('trim', box((TRACK * 2 - 0.1, 0.07, 0.07), (0, y, RADIUS + 0.02), ZINC))
        mud_flap(m, (TRACK, -0.73, 0.58), (0.22, 0.30), BLACK)
        # The spare wheel's worth of toolbox on the drawbar.
        chest = soften(box((0.62, 0.26, 0.24), (0, EYE - 0.98, 0.70), '#3a4044'), 0.02, 1)
        m.add('trim', chest)
        m.add('trim', box((0.10, 0.02, 0.05), (0, EYE - 0.845, 0.76), GALVANISED))
    lamp_bar(m, BACK_END - 0.055, 0.46, 0.635, HALF - 0.01, 0.80, lamp_size=(0.24, 0.12))
    road_wheels(m, AXLES, TRACK, RADIUS, rim=0.165)
    m.point('ball', (0, EYE, BALL))


make('traffic', build, __file__, paintable=False)
