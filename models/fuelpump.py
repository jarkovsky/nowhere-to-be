# A petrol pump of today, tall and narrow: a red cabinet on a plinth with a pale head that holds the
# display, a dark post up each end and a nozzle hung on each face. Both petrol stations have it, and
# with it, each standing by itself in the file, what stands about on a forecourt.
#
#   pump      the cabinet, with a display, buttons, a sight glass and an empty holster on both faces
#   hung      a nozzle in the holster of the front with its hose, for a face no car stops at
#   nozzle    the nozzle a car is filled with: its grip at the origin, its spout along +Y
#   bin       a litter bin
#   air       the post with air and water for tyres, a coiled hose on its side
#   drum      an oil drum, white, to be painted
#   bollard   a hoop of pipe that keeps cars off
#
# Blender -b --factory-startup -P models/fuelpump.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

RED, WHITE = '#c8402f', '#f2efe6'
DARK, BLACK, GREY, STEEL = '#33383a', '#232628', '#9aa3a5', '#b9c0c0'
SCREEN, LINES, GREEN, YELLOW, BLUE = '#41616b', '#cfe0dc', '#3f8f5a', '#e0b23c', '#2f6bb8'
SOFT = 50

# Half its width without the posts at its ends, and half its depth.
WIDE, DEEP = 0.4, 0.25


def pump():
    parts = [
        block((-0.44, 0.44), (-0.28, 0.28), (0.0, 0.27), GREY),
        block((-WIDE, WIDE), (-DEEP, DEEP), (0.12, 1.28), RED, soft=0.035),
        # The head is a little proud of the cabinet, and rounded over.
        block((-WIDE - 0.02, WIDE + 0.02), (-DEEP - 0.03, DEEP + 0.03), (1.28, 1.92), WHITE, soft=0.06),
        # A cap over all, with the arm the hoses come from.
        block((-0.5, 0.5), (-0.17, 0.17), (1.88, 1.98), DARK, soft=0.03),
    ]
    for s in (-1, 1):
        # The posts, which hold the lamps the game lights.
        parts.append(block(sorted((s * 0.385, s * 0.465)), (-0.23, 0.23), (0.1, 1.9), DARK, soft=0.02, where=upright_edges))
    made = [(part, SOFT) for part in parts]
    for s in (-1, 1):
        face = s * (DEEP + 0.03)
        near, out = sorted((face - s * 0.02, face + s * 0.012)), sorted((face, face + s * 0.018))
        # The display and its three rows of figures; which way round they read does not show.
        x = -s
        made.append(block(sorted((x * 0.34, x * 0.06)), near, (1.38, 1.80), BLACK))
        for z in (1.68, 1.56, 1.44):
            made.append(block(sorted((x * 0.31, x * 0.09)), out, (z, z + 0.075), LINES if z > 1.5 else SCREEN))
        # The keys beside it: green, yellow and black for what comes out.
        for z, c in ((1.68, GREEN), (1.56, YELLOW), (1.44, BLACK)):
            made.append(block(sorted((x * 0.0, x * -0.17)), near, (z, z + 0.08), c))
        # A pale band across the cabinet, and the seam of its door.
        made.append(block((-0.36, 0.36), sorted((s * 0.2, s * 0.256)), (0.42, 0.46), WHITE))
        # The holster on the right as one faces it: a dark cup with its back plate.
        cup = -x * 0.2
        made.append((prism([(cup - 0.09, 0.62), (cup + 0.09, 0.62), (cup + 0.11, 1.2), (cup - 0.11, 1.2)], *sorted((s * 0.2, s * 0.262)), DARK, FRONT), 30))
        made.append((prism([(0.25, 0.66), (0.34, 0.7), (0.34, 0.98), (0.25, 1.06)] if s > 0 else [(-0.25, 0.66), (-0.34, 0.7), (-0.34, 0.98), (-0.25, 1.06)], cup - 0.085, cup + 0.085, BLACK, SIDE), 30))
        # The sight glass: a dark window in a ring, where the game's wheel turns while petrol flows.
        glass = lathe([(0, 0.0), (0.17, 0.0), (0.175, 0.03), (0.14, 0.03), (0.135, 0.008), (0, 0.008)], 12, STEEL, axis=2)
        paint(glass, BLACK, lambda at: at.xy.length < 0.13 and at.z > 0.005)
        made.append((move(turn(glass, 'X', -90 * s), (x * 0.2, s * 0.246, 1.12)), 40))
    return made


def nozzle():
    """The grip hangs down from the origin; the hose joins its foot, the spout leaves its top along +Y."""
    grip = [(-0.075, -0.13), (-0.02, -0.14), (0.0, 0.02), (0.13, 0.06), (0.15, 0.1), (0.13, 0.155), (-0.05, 0.155), (-0.09, 0.09)]
    guard = [(0.0, -0.1), (0.02, -0.12), (0.12, -0.03), (0.12, 0.08), (0.095, 0.08), (0.095, -0.02)]
    return [
        soften(prism(grip, -0.035, 0.035, RED, SIDE), 0.012, segments=1),
        prism(guard, -0.012, 0.012, DARK, SIDE),
        pipe([(0, 0.1, 0.12), (0, 0.3, 0.12), (0, 0.45, 0.075)], 0.019, STEEL, sides=6),
        pipe([(0, 0.13, 0.12), (0, 0.17, 0.12)], 0.042, BLACK, sides=8),
    ]


def build(b):
    twins(b, 'pump', pump(), turns=())
    # The nozzle in the front holster: turned to hang spout down, and its hose up to the arm in the cap.
    hung = [turn(solid, 'X', -83) for solid in nozzle()]
    hung = [(move(turn(solid, 'Z', 0), (0.2, 0.31, 1.03)), SOFT) for solid in hung]
    hose = [(0.34, 0.1, 1.94), (0.35, 0.3, 1.94), (0.36, 0.38, 1.85), (0.37, 0.4, 1.3), (0.37, 0.4, 0.6), (0.35, 0.41, 0.43), (0.3, 0.42, 0.37), (0.24, 0.42, 0.44), (0.22, 0.41, 0.62), (0.2, 0.4, 0.95), (0.2, 0.36, 1.14)]
    hung.append((pipe(hose, 0.025, BLACK, sides=6), SOFT))
    twins(b, 'hung', hung, turns=())
    twins(b, 'nozzle', [(solid, SOFT) for solid in nozzle()], places=[(2, 0, 0.14)])

    # A bin: a square tub in slats with a hood over its mouth.
    tub = [block((-0.24, 0.24), (-0.24, 0.24), (0.0, 0.78), DARK, soft=0.05), block((-0.26, 0.26), (-0.26, 0.26), (0.78, 0.84), STEEL, soft=0.02),
           block((-0.2, 0.2), (-0.2, 0.2), (0.84, 0.98), BLACK), block((-0.27, 0.27), (-0.27, 0.27), (0.98, 1.06), GREEN, soft=0.035)]
    twins(b, 'bin', [(solid, SOFT) for solid in tub], places=[(4, 0, 0)])

    # Air and water: a post with a pressure dial, a hose looped over its hook, and a can on its foot.
    air = [
        block((-0.3, 0.3), (-0.22, 0.22), (0.0, 0.08), GREY),
        block((-0.2, 0.2), (-0.14, 0.14), (0.06, 1.35), BLUE, soft=0.04),
        block((-0.215, 0.215), (-0.155, 0.155), (1.35, 1.44), WHITE, soft=0.03),
        block((-0.12, 0.12), (0.1, 0.146), (0.82, 0.9), DARK),
        move(turn(lathe([(0, 0.0), (0.12, 0.0), (0.12, 0.035), (0.1, 0.045), (0, 0.045)], 12, WHITE, axis=2), 'X', -90), (0, 0.135, 1.14)),
        block((-0.008, 0.008), (0.17, 0.188), (1.14, 1.23), RED),
        pipe([(0.2, 0, 1.0), (0.27, 0, 0.98), (0.27, 0, 0.92)], 0.02, STEEL, sides=5),
    ]
    coil = []
    for k in range(12):
        a = 2 * math.pi * k / 12
        coil.append((0.25, math.sin(a) * 0.17, 0.77 + math.cos(a) * 0.2))
    air.append(pipe(coil, 0.034, BLACK, sides=5, loop=True))
    twins(b, 'air', [(solid, SOFT) for solid in air], places=[(6, 0, 0)])

    drum = lathe([(0, 0.9), (0.26, 0.9), (0.27, 0.93), (0.3, 0.93), (0.3, 0.63), (0.315, 0.61), (0.3, 0.59), (0.3, 0.33), (0.315, 0.31), (0.3, 0.29), (0.3, 0.0), (0, 0.0)], 12, '#ffffff', axis=2)
    twins(b, 'drum', [(drum, 46)], places=[(8, 0, 0)])

    hoop = rounded([(-0.35, -0.25), (-0.35, 0.66, 0.14), (0.35, 0.66, 0.14), (0.35, -0.25)], 3, loop=False)
    hoop = pipe([(a, 0, c) for a, c in hoop], 0.045, YELLOW, sides=8)
    twins(b, 'bollard', [(hoop, SOFT)], places=[(10, 0, 0)])


raise_up(build, __file__, reach=0.8)
