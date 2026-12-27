# The tipping trailer: a three-way tipper of today, its steel body of high boards, two to a side,
# standing on a frame of its own over two close axles, with the pump that lifts it on the
# drawbar. Blender -b --factory-startup -P models/tippertrailer.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.trailers import *  # noqa: E402,F403

# The ball, ahead of the middle of the two axles and above the ground, and the wheels.
EYE, BALL = 3.05, 0.55
RADIUS, TRACK, AXLES = 0.33, 0.76, (0.36, -0.36)
# The body: its ends, half its width, its floor, and how high each of its two rows of boards is.
FRONT_END, BACK_END, HALF, FLOOR = 1.80, -1.65, 1.02, 0.87
BOARD, THICK = 0.34, 0.032
ORANGE, STRIPE, STEEL_FLOOR = '#d2622c', '#ece3cf', '#969d9b'


def build(m):
    middle, length = (FRONT_END + BACK_END) / 2, FRONT_END - BACK_END
    far = m.far
    # The floor of the body in its deep edge, and the ribs under it.
    m.add('trim', box((HALF * 2 - 0.05, length - 0.05, 0.03), (0, middle, FLOOR - 0.015), STEEL_FLOOR))
    m.add('trim', mirrored(box((0.045, length, 0.10), (HALF - 0.02, middle, FLOOR - 0.055), GALVANISED)))
    for y in (FRONT_END - 0.02, BACK_END + 0.02):
        m.add('trim', box((HALF * 2 - 0.045, 0.045, 0.10), (0, y, FLOOR - 0.055), GALVANISED))
    if not far:
        for k in range(3):
            m.add('trim', box((HALF * 2 - 0.1, 0.045, 0.06), (0, 1.35 - k * 1.2, FLOOR - 0.06), ZINC))

    # Two rows of boards all round, a pale stripe along the upper one.
    for row in (0, 1):
        foot = FLOOR + 0.002 + row * BOARD
        for name in ('right', 'left'):
            at = HALF - THICK
            board(m, name, at if name == 'right' else -at, BACK_END + 0.055, FRONT_END - 0.055, foot, BOARD, ORANGE, THICK, stripe=STRIPE if row else None)
        for name, at in (('front', FRONT_END - THICK), ('back', BACK_END + THICK)):
            board(m, name, at, 0.055 - HALF, HALF - 0.055, foot, BOARD, ORANGE, THICK, stripe=STRIPE if row and name == 'back' else None)
    # The headboard stands higher, a frame of tube with mesh in it.
    top = FLOOR + BOARD * 2
    for y, up in ((FRONT_END - 0.028, 0.27), (BACK_END + 0.028, 0.045)):
        m.add('trim', mirrored(box((0.06, 0.06, top + up - FLOOR + 0.09), (HALF - 0.028, y, (top + up + FLOOR - 0.09) / 2), GALVANISED)))
    m.add('trim', box((HALF * 2 - 0.11, 0.045, 0.045), (0, FRONT_END - 0.028, top + 0.245), GALVANISED))
    if not far:
        for k in range(7):
            m.add('trim', box((0.022, 0.022, 0.23), (-0.75 + k * 0.25, FRONT_END - 0.028, top + 0.112), GALVANISED), SMOOTH)
        # The pins the boards swing on at the heads of the corner posts, and behind the levers that free them.
        for y in (FRONT_END - 0.028, BACK_END + 0.028):
            m.add('trim', mirrored(box((0.055, 0.036, 0.036), (HALF + 0.017, y, top - 0.05), ZINC)), SMOOTH)
        for z in (FLOOR + 0.03, top - 0.05):
            m.add('trim', mirrored(box((0.034, 0.045, 0.034), (HALF - 0.10, BACK_END - 0.02, z), ZINC)), SMOOTH)
        m.add('trim', mirrored(bar((HALF - 0.10, BACK_END - 0.035, FLOOR + 0.05), (HALF - 0.16, BACK_END - 0.035, FLOOR + 0.23), 0.02, 0.014, BLACK, up=(0, 1, 0))), SMOOTH)
        # Hooks for a net along the foot of the sides, and the latches between the two rows.
        for k in range(3):
            m.add('trim', mirrored(box((0.022, 0.05, 0.05), (HALF + 0.012, 1.1 - k * 1.05, FLOOR - 0.045), BLACK)), SMOOTH)
        for y in (1.1, -0.95):
            m.add('trim', mirrored(box((0.018, 0.055, 0.12), (HALF + 0.003, y, FLOOR + BOARD + 0.004), GALVANISED)), SMOOTH)

    # The frame it lifts from: two deep beams, with the pivots at their ends, and the ram between them.
    m.add('trim', mirrored(box((0.075, length - 0.1, 0.13), (0.48, middle, 0.635), GALVANISED)))
    if not far:
        for y in (1.62, 0.85, -0.85, -1.52):
            m.add('trim', box((0.9, 0.08, 0.09), (0, y, 0.64), ZINC))
        for y in (1.62, -1.52):
            m.add('trim', mirrored(box((0.20, 0.07, 0.06), (0.62, y, 0.73), BLACK)))
        m.add('trim', move(lathe([(0, 0), (0.085, 0), (0.085, 0.24), (0.065, 0.25), (0.065, 0.36), (0, 0.36)], 8, BLACK, axis=2), (0, 0.62, 0.44)))
        for y in AXLES:
            m.add('trim', box((TRACK * 2 - 0.1, 0.07, 0.07), (0, y, RADIUS + 0.03), ZINC))
        # Black guards ahead of the wheels and behind them, as they are when there is no room over them.
        for way, y in ((1, AXLES[0]), (-1, AXLES[1])):
            for (a, b), (c, d), wide in (((0.20, 0.36), (0.36, 0.20), 0.23), ((0.35, 0.21), (0.395, 0.02), 0.22)):
                m.add('trim', mirrored(bar((TRACK, y + way * a, RADIUS + b), (TRACK, y + way * c, RADIUS + d), wide, 0.022, BLACK)), SMOOTH)
        # The pump and its battery in their box, and its hoses.
        chest = soften(box((0.42, 0.24, 0.28), (0.0, EYE - 0.99, 0.755), '#33393c'), 0.025, 1)
        m.add('trim', chest)
        m.add('trim', box((0.45, 0.27, 0.035), (0.0, EYE - 0.99, 0.905), '#4a5255'))
    drawbar(m, EYE, BALL, 1.15, 0.48, 0.60, depth=0.12)
    coupling(m, EYE, BALL)
    jockey(m, EYE, 0.48, back=0.70)
    lamp_bar(m, BACK_END + 0.0, 0.49, 0.71, HALF - 0.08, 0.76, depth=0.06, lamp_size=(0.26, 0.14))
    if not far:
        m.add('trim', mirrored(box((0.07, 0.22, 0.10), (0.48, BACK_END + 0.12, 0.62), GALVANISED)))
        for y in (1.45, -1.3):
            m.add('trim', mirrored(box((0.012, 0.09, 0.04), (HALF + 0.006, y, FLOOR - 0.055), AMBER)), SMOOTH, casts=False)
    road_wheels(m, AXLES, TRACK, RADIUS)
    m.point('ball', (0, EYE, BALL))


make('traffic', build, __file__, paintable=False)
