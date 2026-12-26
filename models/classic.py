# The classic: a grand prix car of the 1930s in bare silver, a long cigar of a body with a pointed
# tail on tall wire wheels that stand clear of it, its exhaust along one side, and its driver
# sitting up in the open with a leather cap, goggles and a scarf.
# Blender -b --factory-startup -P models/classic.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import *  # noqa: E402,F403

PAINT = '#ffffff'
SILVER = '#8f979c'
BLACK = '#1b1d20'
IRON = '#3a3e42'
BRIGHT = '#b4babb'
BRASS = '#c2a15a'
LEATHER = '#8a5a38'
OVERALL = '#efe8d6'
PIPE = '#6f6a62'
GLASS = '#16232a'

# The wheels: the back ones are taller and stand a little wider.
FRONT_AXLE, REAR_AXLE = 1.36, -1.36
FRONT_WHEELS = dict(x=0.74, radius=0.41, width=0.17, rim=0.3)
REAR_WHEELS = dict(x=0.76, radius=0.44, width=0.22, rim=0.32)
TYRES = dict(segments=20, grooves=0, shoulder=0.05, wall=0.5)

# The body: its two ends, its greatest half width, and the cockpit's opening.
NOSE, TAIL = 2.02, -2.23
BEAM = 0.43
PIT = dict(front=-0.04, back=-0.66, half=0.3, floor=0.56)
STATIONS = (2.02, 1.92, 1.7, 1.36, 1.0, 0.5, 0.0, -0.4, -0.8, -1.2, -1.5, -1.8, -2.05, -2.23)
SIDES = 16


def section(y):
    """The body's half width, low and high at a place along it."""
    ahead = max(0.0, (y - 0.3) / (NOSE - 0.3))
    astern = max(0.0, (-0.4 - y) / (-0.4 - TAIL))
    half = BEAM - 0.2 * ahead**1.6 - 0.38 * astern**1.8
    low = 0.3 + 0.12 * ahead**2 + 0.24 * astern**1.8
    fore = max(0.0, (y - 0.5) / (NOSE - 0.5))
    aft = max(0.0, (-0.64 - y) / (-0.64 - TAIL))
    high = 1.06 - 0.26 * fore**1.5 - 0.02 * step(0.3, -0.64, y) - 0.42 * aft**1.6
    return half, low, high


def skin(y, around):
    """A place on the body's skin: `around` is 0 at its right side and 0.25 on top."""
    half, low, high = section(y)
    a = 2 * math.pi * around
    c, s = math.cos(a), math.sin(a)
    x = math.copysign(abs(c) ** (2 / 2.4), c) * half
    z = (low + high) / 2 + math.copysign(abs(s) ** (2 / 2.4), s) * (high - low) / 2
    return Vector((x, y, z))


def build(m):
    far = m.far
    body = loft([(y, *section(y)) for y in (STATIONS[::2] + STATIONS[-1:] if far else STATIONS)], SILVER, 8 if far else SIDES)
    if not far:
        # The cockpit, and the louvres along the bonnet.
        pit = [(-PIT['half'], PIT['back'], 0.14), (PIT['half'], PIT['back'], 0.14), (PIT['half'], PIT['front'], 0.1), (-PIT['half'], PIT['front'], 0.1)]
        window(body, pit, ABOVE, (0, 0, 1.2), 1.2 - PIT['floor'], both=False, colour=BLACK)
        side, origin = side_plane(0.5, 0, 0)
        for k in range(7):
            y = 0.72 + 0.12 * k
            window(body, [(y, 0.62), (y + 0.035, 0.62), (y + 0.035, 0.84), (y, 0.84)], side, origin, 0.5 - section(y)[0] + 0.05, steps=1, colour=BLACK)
    m.add('coat', body, 60)

    # The driver's colour: a ring round the grille, a band behind the bonnet and one round the tail.
    m.add('painted', band(section, 1.93, NOSE + 0.012, PAINT, 0.012, 8 if far else SIDES))
    if not far:
        m.add('painted', band(section, 0.42, 0.56, PAINT, 0.005, SIDES), casts=False)
        m.add('painted', band(section, -1.62, -1.5, PAINT, 0.005, SIDES), casts=False)
        # The grille, with upright bars, and a strap over the bonnet.
        half, low, high = section(NOSE)
        m.add('trim', loft([(NOSE, half - 0.03, low + 0.03, high - 0.03), (NOSE + 0.03, half - 0.04, low + 0.04, high - 0.04)], BLACK, SIDES))
        for x in (-0.12, -0.06, 0.0, 0.06, 0.12):
            m.add('trim', box((0.014, 0.014, high - low - 0.1), (x, NOSE + 0.034, (low + high) / 2), BRIGHT))
        m.add('trim', band(section, 1.18, 1.23, LEATHER, 0.007, SIDES), casts=False)
        m.add('trim', move(lathe([(0, 0), (0.05, 0), (0.05, 0.03), (0.03, 0.045), (0, 0.045)], 8, BRASS, axis=2), (0, 1.6, section(1.6)[2] - 0.006)))

        # The fairing behind the driver's head, and the filler's cap on the tail.
        m.add('coat', loft([(-0.6, 0.17, 0.9, 1.22), (-0.9, 0.15, 0.88, 1.17), (-1.3, 0.09, 0.84, 1.02), (-1.7, 0.03, 0.74, 0.8)], SILVER, 10), 60)
        m.add('trim', move(lathe([(0, 0), (0.06, 0), (0.06, 0.03), (0.035, 0.05), (0, 0.05)], 8, BRIGHT, axis=2), (0.0, -1.95, section(-1.95)[2] - 0.008)))

        # A little screen ahead of the cockpit, and the wheel to steer by.
        screen = prism(rounded([(-0.24, 1.03), (-0.2, 1.2, 0.07), (0.2, 1.2, 0.07), (0.24, 1.03)], 3), 0.0, 0.016, GLASS, FRONT)
        m.add('glass', turn(screen, 'X', 24, (0, 0.0, 1.04)))
        steering_wheel(m, (0, -0.16, 0.99), 0.19, 18, BLACK, BRIGHT, 0.26)
        m.add('trim', soften(box((0.5, 0.1, 0.42), (0, PIT['back'] + 0.07, 0.8), LEATHER), 0.04, 2))

        # The driver: a cream overall, a leather cap, goggles, and a scarf in the driver's colour.
        hips = (0, -0.42, 0.62)
        sitter(m, hips, OVERALL, SKIN, None, LEATHER, hands=(0, -0.18, 0.99), part='driver')
        m.add('driver', soften(box((0.2, 0.05, 0.055), (0, hips[1] + 0.11, hips[2] + 0.71), BLACK), 0.015, 1))
        m.add('driver.painted', move(lathe([(0, 0), (0.085, 0), (0.09, 0.03), (0.085, 0.06), (0, 0.06)], 8, PAINT, axis=2), (0, hips[1], hips[2] + 0.5)))
        m.add('driver.painted', bar((0.05, hips[1] - 0.06, hips[2] + 0.54), (0.1, hips[1] - 0.42, hips[2] + 0.6), 0.09, 0.02, PAINT))

        # The exhaust: four stubs out of the bonnet into one long pipe down the left side, from behind
        # the front wheel, which turns in to where it starts.
        run = [(-0.45, 0.9, 0.6), (-0.5, 0.5, 0.57), (-0.52, -0.6, 0.55), (-0.48, -1.55, 0.56), (-0.44, -1.75, 0.56)]
        m.add('trim', pipe(run, 0.042, PIPE, 8), 70)
        for k in range(4):
            y = 0.88 - 0.14 * k
            m.add('trim', pipe([tuple(skin(y, 0.5) + Vector((0.03, 0, 0.02))), (-0.47 - 0.01 * k, y - 0.06, 0.6)], 0.024, PIPE, 6), 70)

        # The axles and what holds them: a beam across at the front with a spring and a rod back
        # to the body on each side, and the same at the back.
        for axle, wheels, back in ((FRONT_AXLE, FRONT_WHEELS, -1), (REAR_AXLE, REAR_WHEELS, 1)):
            reach, height = wheels['x'] - 0.04, wheels['radius']
            m.add('trim', pipe([(-reach, axle, height), (reach, axle, height)], 0.028, IRON, 6), 70)
            # At the front the rod runs close in, clear of the wheel at full lock.
            hold = 0.36 if back < 0 else 0.5
            for sign in (-1, 1):
                inner = section(axle + back * 0.62)[0]
                m.add('trim', bar((sign * hold, axle - back * 0.1, height - 0.03), (sign * (inner - 0.02), axle + back * 0.62, height + 0.02), 0.045, 0.02, IRON))
                m.add('trim', pipe([(sign * (reach - 0.06), axle, height + 0.02), (sign * (section(axle)[0] - 0.03), axle + back * 0.05, height + 0.2)], 0.016, IRON, 5), 70)
                drum = lathe([(0, -0.03), (0.13, -0.03), (0.13, 0.03), (0, 0.03)], 10, IRON, axis=0)
                m.add('trim', move(drum, (sign * (wheels['x'] - wheels['width'] / 2 - 0.02), axle, height)))

        # A mirror on a stalk.
        m.add('trim', pipe([tuple(skin(-0.02, 0.2)), (0.36, 0.0, 1.14)], 0.01, BRIGHT, 5), 70)
        m.add('trim', move(lathe([(0, -0.012), (0.055, -0.012), (0.045, 0.02), (0, 0.03)], 8, BRIGHT, axis=1), (0.36, 0.01, 1.16)))

    if far:
        # From far off the driver is a block and a head.
        m.add('trim', box((0.38, 0.24, 0.5), (0, -0.42, 0.9), OVERALL))
        m.add('trim', box((0.22, 0.24, 0.26), (0, -0.41, 1.3), LEATHER))

    # The lamps: two on stalks beside the nose, two small ones on the tail.
    round_lamp(m, 'lamp.head', (0.31, 1.9, 0.5), 0.085, 1, BRIGHT, WARM, 0.05)
    riding_lamp(m, 'lamp.tail', (0.13, -2.02, 0.6), 0.04, -1, BRIGHT, RED, 0.03)
    if not far:
        for sign in (-1, 1):
            m.add('trim', pipe([(sign * 0.31, 1.88, 0.5), (sign * 0.2, 1.8, 0.52)], 0.016, BRIGHT, 5), 70)

    for letter, axle, wheels in (('f', FRONT_AXLE, FRONT_WHEELS), ('r', REAR_AXLE, REAR_WHEELS)):
        stand_wheels(m, [(letter, axle)], wheels['x'], wheels['radius'], wheels['width'], wheels['rim'], TYRES, wire_rim, colour=BRIGHT, spokes=14, nut=BRASS, segments=14)

    m.point('hitch', (0, TAIL - 0.02, 0.56), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.06, 0.42))
    m.point('lamp.beam', (0, NOSE + 0.05, 0.5))
    m.point('seat', (0, -0.42, 0.62))
    m.point('flag', (0.1, -1.5, section(-1.5)[2] - 0.01))
    m.point('teddy', (0, -1.0, 1.13))


make('garage', build, __file__)
