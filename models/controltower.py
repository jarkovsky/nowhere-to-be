# The tower of a small airfield: an office of white render on a grey foot, a square stem up from its
# middle, and on top the cab, eight panes that lean outwards from their sills so that nothing is
# mirrored in them, under a flat roof with a red edge, with a rail round the walk outside it. Inside
# it desks run round under the panes. The mast of the beacon stands on the roof; the beacon is the
# game's. The door is towards +X and most windows look along +Y.
#
#   walls       everything that stands still
#   window, …   a frame of the office with its sill, and `tall` the window up the stem
#   side, …     an eighth of the cab's posts and rail, and `rung` one step of the ladder
#   glass.cab   its panes
#   glow, …     the lit panes and lamps; `glow.cab` the ceiling of the cab, which stays dim
#
# Blender -b --factory-startup -P models/controltower.py
import math
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

RENDER, FOOT, RED, ROOF, TRIM = '#efece0', '#a8a59a', '#c8432f', '#b4b6b0', '#c9ccc7'
FRAME, STEEL, DARK, PANE, GLASS = '#f4f1e8', '#8f999b', '#3a4245', '#4b5964', '#557682'
WOOD, DESK, LIT, DIM, BLIND, SCREEN = '#8a5f40', '#565f61', '#f4efdc', '#9aa19c', '#d8d3c3', '#7fb3a6'
SOFT = 50


def eight(radius):
    """The corners of the cab's eight sides, `radius` from its middle, a side towards each way."""
    return [(math.sin(a) * radius, math.cos(a) * radius) for a in (math.pi / 8 + math.pi / 4 * k for k in range(8))][::-1]


def cone(low, high, colour):
    """A solid between two (radius, height) with the cab's eight sides."""
    rings = [[Vector((x, y, z)) for x, y in eight(r)] for r, z in (low, high)]
    return sweep(rings, colour)


def office(b):
    b.add('walls', block((-3.62, 3.62), (-3.12, 3.12), (-0.5, 0.4), FOOT, soft=0.03, where=lambda e: middle(e).z > 0), SOFT)
    b.add('walls', slice_at(block((-3.5, 3.5), (-3.0, 3.0), (0.3, 3.6), RENDER, soft=0.05, where=upright_edges), 2, (1.0, 2.9)), SOFT)
    # Its roof: a slab with an edge of sheet metal and gravel within.
    x, y = 3.8, 3.3
    b.add('walls', block((-x, x), (-y, y), (3.52, 3.82), TRIM, soft=0.03), SOFT)
    b.add('walls', ring([(-x, -y), (x, -y), (x, y), (-x, y)], [(-x + 0.2, -y + 0.2), (x - 0.2, -y + 0.2), (x - 0.2, y - 0.2), (-x + 0.2, y - 0.2)], 3.8, 3.92, STEEL, ABOVE), casts=False)
    b.add('walls', block((-x + 0.15, x - 0.15), (-y + 0.15, y - 0.15), (3.7, 3.85), ROOF))
    # The windows: a frame with a bar, a sill, and a blind let half down behind the pane.
    width, low, high = 0.62, 1.62, 2.72
    frame = [
        ring([(-width, low), (width, low), (width, high), (-width, high)], [(-width + 0.08, low + 0.08), (width - 0.08, low + 0.08), (width - 0.08, high - 0.08), (-width + 0.08, high - 0.08)], -0.02, 0.06, FRAME),
        block((-0.03, 0.03), (0.0, 0.045), (low + 0.05, high - 0.05), FRAME),
        block((-width - 0.08, width + 0.08), (-0.02, 0.15), (low - 0.07, low), STEEL),
        block((-width + 0.06, width - 0.06), (0.0, 0.022), (high - 0.42, high - 0.05), BLIND),
    ]
    places = [(-2.2, 3, 0), (0, 3, 0), (2.2, 3, 0), (-1.8, -3, 0, 180), (1.8, -3, 0, 180), (-3.5, 0.6, 0, 90)]
    twins(b, 'window', frame, places=places, casts=False)
    twins(b, 'glow.pane', [block((-width + 0.04, width - 0.04), (-0.01, 0.015), (low + 0.04, high - 0.04), PANE)], places=places)
    # The door, with a step, a canopy over it and a lamp.
    b.add('walls', block((3.46, 3.55), (-1.6, -0.4), (0.18, 2.42), FRAME))
    b.add('walls', block((3.5, 3.57), (-1.5, -0.5), (0.2, 2.32), WOOD))
    b.add('walls', block((3.55, 3.585), (-1.36, -0.64), (1.35, 2.12), PANE), casts=False)
    b.add('walls', bar((3.62, -0.64, 0.95), (3.62, -0.64, 1.25), 0.035, 0.035, STEEL))
    b.add('walls', block((3.5, 4.35), (-1.75, -0.25), (-0.3, 0.2), FOOT, soft=0.02), SOFT)
    b.add('walls', block((3.45, 4.3), (-1.75, -0.25), (2.62, 2.74), TRIM, soft=0.025), SOFT)
    b.add('glow', block((3.7, 4.0), (-1.15, -0.85), (2.58, 2.63), LIT))
    # The box of an air conditioner at the back, and the rainwater pipe.
    b.add('walls', block((-0.45, 0.45), (-3.36, -3.02), (0.55, 1.2), TRIM, soft=0.03), SOFT)
    b.add('walls', move(turn(lathe([(0, 0), (0.24, 0), (0.24, 0.02), (0, 0.02)], 10, DARK, axis=2), 'X', 90), (0.12, -3.355, 0.87)), casts=False)
    b.add('walls', downpipe([(-3.3, 3.08, 3.6), (-3.3, 3.08, 0.2)], STEEL, 0.05))


def stem(b):
    b.add('walls', slice_at(block((-1.3, 1.3), (-1.3, 1.3), (3.7, 9.1), RENDER, soft=0.05, where=upright_edges), 2, (4.4, 8.2)), SOFT)
    # A narrow window up its height on two sides, with bars across it.
    tall = [block((-0.38, 0.38), (1.28, 1.35), (4.9, 8.3), FRAME)]
    tall += [block((-0.32, 0.32), (1.3, 1.375), (z - 0.03, z + 0.03), FRAME) for z in (5.75, 6.6, 7.45)]
    twins(b, 'tall', tall, casts=False)
    twins(b, 'glow.tall', [block((-0.3, 0.3), (1.3, 1.36), (4.98, 8.22), PANE)])
    # A ladder in hoops at the side without them.
    for x in (-0.22, 0.22):
        b.add('walls', bar((-1.5, x, 3.85), (-1.5, x, 9.3), 0.05, 0.03, STEEL))
    twins(b, 'rung', [bar((0, -0.22, 0), (0, 0.22, 0), 0.03, 0.03, STEEL)], places=[(-1.5, 0, 4.2 + k * 0.55) for k in range(9)], casts=False)


def cab(b):
    # The walk round it on a flared foot, with its rail.
    b.add('walls', cone((1.55, 8.75), (2.5, 9.3), TRIM), 20)
    b.add('walls', cone((3.0, 9.28), (3.0, 9.5), RENDER), 20)
    (x, y), (nx, ny) = eight(2.92)[:2]
    side = [bar((x, y, 9.45), (x, y, 10.47), 0.05, 0.05, STEEL)]
    side += [bar((x, y, z), (nx, ny, z), 0.045, 0.045, STEEL) for z in (10.0, 10.45)]
    # The wall below the panes: two rings, so the desks inside and the floor show.
    low, sill, top = 9.5, 10.15, 11.95
    # Red and white by turns, as an airfield paints what must be seen from the air.
    band = ring(eight(2.14), eight(1.98), low - 0.05, sill, RED, ABOVE)
    paint(band, FRAME, lambda at: at.xy.length > 1.8 and round(math.atan2(at.x, at.y) / (math.pi / 4)) % 2)
    b.add('walls', band, 20)
    b.add('walls', ring(eight(2.22), eight(1.9), sill - 0.02, sill + 0.06, FRAME, ABOVE), 20)
    b.add('walls', slab(eight(2.0), (low - 0.02, low + 0.05), DESK))
    # The panes lean out; a slim post at each corner.
    foot, head = [[Vector((x, y, z)) for x, y in eight(2.05 + (z - sill) * 0.24)] for z in (sill + 0.04, top)]
    a, c, d, e = foot[0], foot[1], head[1], head[0]
    side.append(bar(a - Vector((0, 0, 0.03)), e + Vector((0, 0, 0.03)), 0.09, 0.09, FRAME))
    # One of its eight sides is made, and the others are the same turned.
    round_it = [(0, 0, 45 * k) for k in range(1, 8)]
    twins(b, 'side', side, turns=round_it)
    twins(b, 'glass.cab', [pane(a, c, d, e)], turns=round_it)
    # The roof: a ceiling, a red edge that is deeper than it, and a shallow pitch up to the mast.
    b.add('walls', cone((2.62, top - 0.02), (2.95, top + 0.1), FRAME), 20)
    b.add('walls', cone((2.98, top + 0.06), (2.98, top + 0.36), RED), 20)
    b.add('walls', cone((3.03, top + 0.33), (3.0, top + 0.4), FRAME), 20)
    b.add('walls', cone((2.9, top + 0.38), (0.35, top + 0.62), ROOF), 20)
    b.add('walls', lathe([(0, 12.5), (0.2, 12.5), (0.2, 12.62), (0.09, 12.7), (0.075, 13.42), (0, 13.42)], 8, STEEL, axis=2), 46)
    for x, y, h in ((1.4, 0.8, 1.5), (-1.3, -1.0, 1.1), (0.9, -1.6, 0.9)):
        b.add('walls', bar((x, y, 12.4), (x, y, 12.5 + h), 0.035, 0.035, DARK, up=(0, 1, 0)))
    b.add('walls', block((-1.45, -1.15), (-1.15, -0.85), (12.4, 12.62), DARK), casts=False)
    # Within: a ceiling that is lit a little, desks round five sides with screens on them, and a chair.
    b.add('glow.cab', slab(eight(2.42), (top - 0.045, top - 0.015), DIM))
    b.add('walls', ring(eight(1.98), eight(1.35), 10.02, 10.09, WOOD, ABOVE), 20)
    b.add('walls', ring(eight(1.95), eight(1.75), 9.52, 10.03, DESK, ABOVE), 20)
    for turned in (-52, 0, 48, 180):
        body = join(block((-0.32, 0.32), (1.55, 1.62), (10.12, 10.52), DARK), block((-0.05, 0.05), (1.56, 1.6), (10.05, 10.15), DARK))
        b.add('walls', turn(body, 'Z', turned))
        b.add('walls', turn(block((-0.28, 0.28), (1.535, 1.553), (10.16, 10.48), SCREEN), 'Z', turned))
    b.add('walls', block((-0.25, 0.25), (0.55, 1.0), (9.95, 10.03), RED, soft=0.02), SOFT)
    b.add('walls', block((-0.24, 0.24), (0.52, 0.6), (10.03, 10.65), RED, soft=0.02), SOFT)
    b.add('walls', block((-0.05, 0.05), (0.72, 0.82), (9.52, 9.97), DARK))


def pane(a, c, d, e):
    """A flat pane between four corners, a finger thick."""
    out = (c - a).cross(e - a).normalized() * 0.012
    return sweep([[a - out, c - out, d - out, e - out], [a + out, c + out, d + out, e + out]], GLASS)


def build(b):
    office(b)
    stem(b)
    cab(b)


raise_up(build, __file__)
