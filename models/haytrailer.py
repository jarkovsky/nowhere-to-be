# The hay trailer: a flat farm trailer on one axle, a plank deck on a steel frame with a rack
# at each end, a drawbar forward to the tractor's hitch, and a load of small bales roped down.
# Blender -b --factory-startup -P models/haytrailer.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.odd import *  # noqa: E402,F403

STEEL_RED = '#8c4636'
IRON = '#2f3430'
CREAM = '#d8d2bf'
PLANKS = ('#9a7a52', '#8d6f49', '#a3835a')
HAY = ('#e0c46a', '#d6b85c', '#e8cf7a', '#dbbf62')
TWINE = '#b3923f'
ROPE = '#6f6248'

# The deck, from its front edge to its back, and the wheels: the model's middle is the axle.
DECK_FRONT, DECK_BACK, DECK_HALF, DECK_TOP = 2.0, -2.6, 1.05, 1.1
WHEEL = dict(x=0.86, radius=0.46, width=0.3, rim=0.24)
# The eye of the drawbar, where it drops over the tractor's pin.
EYE = (0, 3.2, 0.78)
# A bale: across the trailer, along it and high. The rows are a little apart.
BALE = (1.0, 0.52, 0.44)
PITCH = 0.54


def chance(k):
    """A number from 0 to 1 that is always the same for the same `k`."""
    return (math.sin(k * 12.9898) * 43758.5453) % 1.0


def bale(at, k, along=False):
    """One bale with its two strings, lying across the trailer or `along` it, a little askew."""
    wide, deep, high = BALE
    solid = soften(box((wide, deep, high), (0, 0, 0), HAY[int(chance(k) * 4) % 4]), 0.035, 1, sharper=50)
    for x in (-0.24, 0.24):
        join(solid, box((0.014, deep + 0.008, high + 0.008), (x, 0, 0), TWINE))
    turn(solid, 'Z', (90 if along else 0) + (chance(k + 0.5) - 0.5) * 3.0)
    return move(solid, (at[0] + (chance(k + 0.25) - 0.5) * 0.02, at[1], at[2]))


def load(m):
    """The bales: two layers across the deck and a short third one along its middle."""
    wide, deep, high = BALE
    if m.far:
        m.add('trim', box((2.02, 8 * PITCH, high), (0, 1.6 - 3.5 * PITCH, DECK_TOP + high / 2), HAY[0]))
        m.add('trim', box((2.02, 7 * PITCH, high), (0, 1.5 - 3 * PITCH, DECK_TOP + high * 1.5), HAY[1]))
        m.add('trim', box((1.06, 3.04, high), (0, -0.27, DECK_TOP + high * 2.5), HAY[2]))
        return
    k = 0
    for level in range(2):
        for side in (-1, 1):
            for row in range(8 - level):
                k += 1
                m.add('trim', bale((side * 0.505, 1.6 - level * 0.1 - row * PITCH, DECK_TOP + high * (level + 0.5)), k), 50)
    for side in (-1, 1):
        for row in range(3):
            k += 1
            m.add('trim', bale((side * 0.265, 0.75 - row * 1.02, DECK_TOP + high * 2.5), k, along=True), 50)
    # Two ropes over the load, from one side of the deck to the other.
    for y in (0.95, -1.45):
        over = [(1.062, y, 0.99), (1.03, y, DECK_TOP + high * 2 + 0.012), (0.55, y, DECK_TOP + high * 3 + 0.014)]
        m.add('trim', pipe(over + [(-x, y, z) for x, y, z in reversed(over)], 0.012, ROPE, 5), casts=False)


def rack(m, y, lean):
    """The rack at one end of the deck: two posts leaning out by `lean` at the top, and the rails across them."""
    foot, top = DECK_TOP - 0.1, 2.56
    for side in (-1, 1):
        m.add('trim', bar((side * 0.97, y, foot), (side * 0.97, y + lean, top), 0.055, 0.055, STEEL_RED, up=(0, 1, 0)))
    for z in (1.5, 1.92, 2.34) if not m.far else ():
        t = (z - foot) / (top - foot)
        m.add('trim', box((1.9, 0.035, 0.06), (0, y + lean * t, z), STEEL_RED))
    m.add('trim', box((2.0, 0.05, 0.06), (0, y + lean, top), STEEL_RED))


def build(m):
    far = m.far
    length, middle = DECK_FRONT - DECK_BACK, (DECK_FRONT + DECK_BACK) / 2

    # The deck: seven planks from end to end inside a steel edge.
    if far:
        m.add('trim', box((DECK_HALF * 2, length, 0.15), (0, middle, DECK_TOP - 0.075), PLANKS[0]))
    else:
        for k in range(7):
            m.add('trim', box((0.276, length - 0.1, 0.05), (-0.84 + k * 0.28, middle, DECK_TOP - 0.025), PLANKS[(k * 2) % 3]))
        m.add('trim', mirrored(box((0.07, length, 0.14), (DECK_HALF - 0.035, middle, DECK_TOP - 0.05), STEEL_RED)))
        for y in (DECK_FRONT - 0.03, DECK_BACK + 0.03):
            m.add('trim', box((DECK_HALF * 2 - 0.14, 0.06, 0.14), (0, y, DECK_TOP - 0.05), STEEL_RED))
        # Under it, two long beams and the bearers across them.
        m.add('trim', mirrored(box((0.08, length - 0.1, 0.16), (0.4, middle, 0.87), STEEL_RED)))
        for k in range(6):
            m.add('trim', box((DECK_HALF * 2 - 0.14, 0.07, 0.07), (0, DECK_FRONT - 0.3 - k * 0.8, 0.985), STEEL_RED))

    # The axle on its two springs.
    m.add('trim', box((WHEEL['x'] * 2 - 0.2, 0.09, 0.09), (0, 0, WHEEL['radius']), IRON))
    if not far:
        spring = plate([(0.56, 0.77), (0.24, 0.535, 0.4), (-0.24, 0.535, 0.4), (-0.56, 0.77)], 0.045, 0.365, 0.435, IRON, edge=0)
        m.add('trim', mirrored(spring))
        m.add('trim', mirrored(box((0.1, 0.14, 0.12), (0.4, 0, 0.5), IRON)))

    # The drawbar: two beams drawn together to the eye, a brace across them and a prop to stand it on.
    for side in (-1, 1):
        m.add('trim', bar((side * 0.4, DECK_FRONT - 0.2, 0.87), (side * 0.045, EYE[1] - 0.16, EYE[2]), 0.07, 0.1, STEEL_RED))
    if not far:
        m.add('trim', box((0.5, 0.06, 0.08), (0, 2.5, 0.84), STEEL_RED))
        m.add('trim', box((0.13, 0.2, 0.05), (0, EYE[1] - 0.12, EYE[2]), IRON))
        ring = [(EYE[0] + 0.055 * math.sin(a), EYE[1] + 0.055 * math.cos(a), EYE[2]) for a in [2 * math.pi * k / 10 for k in range(10)]]
        m.add('trim', pipe(ring, 0.02, IRON, 6, loop=True))
        m.add('trim', stack([(0, 0), (0.07, 0), (0.07, 0.015), (0.028, 0.03), (0.028, 0.72), (0, 0.72)], 8, IRON, (0.19, 2.62, 0.4)))
        m.add('trim', pipe([(0.19, 2.62, 1.1), (0.19, 2.62, 1.16), (0.29, 2.62, 1.16), (0.29, 2.62, 1.11)], 0.012, IRON, 5))
        m.add('trim', box((0.2, 0.05, 0.06), (0.11, 2.62, 0.86), IRON))

    rack(m, DECK_FRONT - 0.04, 0.1)
    rack(m, DECK_BACK + 0.05, -0.06)
    load(m)

    # The board under the tail with the lamps, two warning triangles and room for a plate.
    back = DECK_BACK - 0.005
    m.add('trim', box((1.96, 0.05, 0.22), (0, back + 0.025, 0.86), IRON))
    square_lamp(m, 'lamp.tail', (0.84, back, 0.86), (0.13, 0.12), -1, housing=IRON, proud=0.02, rim=0.014)
    if not far:
        triangle = prism([(0.5, 0.79), (0.68, 0.79), (0.59, 0.945)], back - 0.008, back + 0.01, RED, FRONT)
        m.add('trim', mirrored(triangle), casts=False)
        m.add('trim', mirrored(box((0.05, 0.04, 0.12), (0.4, back + 0.04, 0.99), IRON)))

    stand_wheels(m, 'r', 0, WHEEL['x'], WHEEL['radius'], lambda plain: ribbed_wheel(WHEEL['radius'], WHEEL['width'], WHEEL['rim'], CREAM, plain=plain))

    m.point('kingpin', EYE)
    m.point('plate.rear', (0, back - 0.001, 0.86), (0, 0, 180))


make('traffic', build, __file__, paintable=False)
