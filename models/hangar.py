# The flying club's hangar: a shed of ribbed metal on portal frames under a low gable, white over a
# row of blue sliding doors, which stand open in two stacks at the corners. Inside are its frames and
# lamps, a strip of windows high in the back wall, and what every such place has along its walls: a
# bench with tools over it, shelves, drums, a spare wing. The middle of the floor is clear.
#
#   walls         everything with a colour of its own but the parts below
#   half, half.b  one long wall with its slope of the roof, and the other
#   frame, …      the frames that carry the roof
#   leaves, …     the leaves of the doors in each corner
#   window, …     the frames in the back wall, and `glass` their panes
#   glow, …       the lamps
#
# Blender -b --factory-startup -P models/hangar.py
import os
import sys

import bmesh
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

SHEET, WHITE, INSIDE = '#b9c1c0', '#efeee6', '#cfd3cd'
BLUE, DEEP = '#2f6bb8', '#24508c'
STEEL, GALV, CONCRETE, KERB = '#8b9599', '#aab2b2', '#aaa79c', '#97948a'
DARK, WOOD, RED, YELLOW, GLASS = '#33383a', '#a9825a', '#c6493a', '#dfb445', '#5d7f8c'

# Half its width, which is half its length too, and the heights of its eaves, its ridge and its door.
HALF = 9.0
EAVE, RIDGE, HEAD = 6.35, 8.6, 5.9
SLOPE = (RIDGE - EAVE) / HALF
SOFT = 50


def square(x, z):
    return [(-x, -z), (x, -z), (x, z), (-x, z)]


def under(x):
    """How high the underside of the roof is `x` from the middle."""
    return RIDGE - abs(x) * SLOPE


def pressed(x, z, y, rise):
    """A panel whose middle stands out by `rise`, so that its diagonals catch the light."""
    solid = bmesh.new()
    foot = [solid.verts.new((a, y, c)) for a, c in ((x[0], z[0]), (x[1], z[0]), (x[1], z[1]), (x[0], z[1]))]
    tip = solid.verts.new(((x[0] + x[1]) / 2, y + rise, (z[0] + z[1]) / 2))
    solid.faces.new(foot)
    for k in range(4):
        solid.faces.new((foot[k], foot[(k + 1) % 4], tip))
    return closed(solid, BLUE)


def half(b):
    """A long wall with its slope of the roof, its gutter and pipes, and the rails inside that carry the sheets."""
    pieces = [
        ribs((-9.0, 9.0), 2.0, 0.09, lambda y: EAVE + 0.02, lambda y: 0.3, 0.1, WHITE, SIDE, (8.96, 0, 0), rib=0.13),
        block((8.72, 9.12), (-9.12, 9.12), (-0.4, 0.34), KERB),
    ]
    way = Vector((HALF, 0, EAVE - RIDGE)).normalized()
    up = Vector((-way.z, 0, way.x))
    length = (HALF + 0.35) / way.x
    pieces.append(ribs((-9.35, 9.35), 1.7, 0.09, lambda y: length, lambda y: 0.0, 0.1, SHEET, (Vector((0, 1, 0)), way, up), (0, 0, RIDGE + 0.1), rib=0.12))
    # Half of the cap on the ridge, and the boards up the gables.
    pieces.append(prism([(-0.02, RIDGE + 0.08), (0.45, RIDGE + 0.02), (0.45, RIDGE + 0.12), (0, RIDGE + 0.28), (-0.02, RIDGE + 0.28)], -9.43, 9.43, GALV, FRONT))
    e = HALF + 0.38
    for y in (-9.42, 9.33):
        pieces.append(prism([(0, RIDGE + 0.21), (e, under(e) + 0.21), (e, under(e) - 0.18), (0, RIDGE - 0.18)], y, y + 0.09, WHITE, FRONT))
    x = HALF + 0.45
    pieces.append(gutter((x, -9.38, EAVE - 0.1), (x, 9.38, EAVE - 0.1), GALV, 0.19))
    for y in (-8.7, 8.7):
        pieces.append((downpipe([(x, y, EAVE - 0.16), (HALF + 0.17, y, EAVE - 0.5), (HALF + 0.17, y, 0.1)], GALV, 0.06, 4), SOFT))
    for x in (2.7, 5.7):
        pieces.append(bar((x, -8.86, under(x) - 0.07), (x, 8.9, under(x) - 0.07), 0.09, 0.14, GALV))
    # A lamp hung from the rails.
    z = under(4.1) - 0.45
    for y in (-2.2, 2.2):
        pieces.append(block((3.95, 4.25), (y - 0.75, y + 0.75), (z, z + 0.09), WHITE))
        pieces.append(block((4.09, 4.11), (y - 0.01, y + 0.01), (z + 0.05, under(4.1)), DARK))
    twins(b, 'half', pieces)
    twins(b, 'glow.hall', [block((3.99, 4.21), (y - 0.7, y + 0.7), (z - 0.03, z + 0.01), '#f4f1e4') for y in (-2.2, 2.2)])


def frames(b):
    post = [(8.88, 0.05), (8.55, 0.05), (8.4, EAVE - 0.8), (6.4, under(6.4) - 0.34), (0, RIDGE - 0.4), (0, RIDGE - 0.02), (8.88, under(8.88) - 0.02)]
    whole = post[:5] + [(-x, z) for x, z in reversed(post[:4])] + [(-8.88, under(8.88) - 0.02), (0, RIDGE - 0.02), post[6]]
    twins(b, 'frame', [prism(whole, -0.09, 0.09, STEEL, FRONT)], places=[(0, y, 0) for y in (-4.4, 0.0, 4.4, 8.5)])


def front(b):
    # The gable over the doors, and under it the posts at the corners and the rail the leaves hang from.
    b.add('walls', ribs((-9.0, 9.0), 1.5, 0.08, under, lambda x: HEAD, 0.12, WHITE, FRONT, (0, 8.98, 0), rib=0.1))
    b.add('walls', block((-9.02, 9.02), (8.72, 9.38), (HEAD - 0.03, HEAD + 0.24), WHITE))
    b.add('walls', block((-8.66, 8.66), (8.86, 9.33), (0.0, 0.075), STEEL))  # the track in the ground
    twins(b, 'post', [(block((-0.19, 0.19), (8.6, 9.2), (-0.3, HEAD), WHITE, soft=0.03, where=upright_edges), SOFT)], places=[(-8.87, 0, 0), (8.87, 0, 0)])
    # Three leaves to a side, each a little short of the one before it, the first with its panels pressed.
    pieces, top = [], HEAD - 0.02
    for k, y in enumerate((9.27, 9.11, 8.95)):
        x0 = 6.52 + 0.13 * k
        pieces.append(block((x0, x0 + 2.2), (y - 0.05, y + 0.02), (0.1, top), DEEP))
    for row in range(3):
        z0 = 0.16 + (top - 0.2) * row / 3
        pieces.append((pressed((6.58, 8.66), (z0, z0 + (top - 0.2) / 3 - 0.07), 9.282, 0.1), 2))
    pieces.append(bar((6.64, 9.33, 1.05), (6.64, 9.33, 1.5), 0.05, 0.08, GALV))
    twins(b, 'leaves', pieces, places=[(0, 0, 0), (-15.5, 0, 0)])
    # A lamp on a bent arm in the middle of the gable.
    z = 7.35
    b.add('walls', pipe([(0, 9.0, z), (0, 9.4, z + 0.3), (0, 9.95, z + 0.22)], 0.04, GALV, sides=4), SOFT)
    b.add('walls', move(lathe([(0, 0.2), (0.1, 0.2), (0.32, 0.0), (0, 0.0)], 8, GALV, axis=2), (0, 10.0, z)), 30)
    b.add('glow', move(lathe([(0, 0.02), (0.22, 0.02), (0.14, -0.07), (0, -0.07)], 8, '#f6f0dc', axis=2), (0, 10.0, z)), SOFT)


def back(b):
    # A wall to the sills, the strip of windows, and the gable over it. It is sliced so that the shade
    # under the roof and along the ground lies in even bands.
    wall = holed([(-9, 0.3), (9, 0.3), (9, EAVE), (0, RIDGE), (-9, EAVE)], -9.02, -8.86, [(-7.4, -2.6, 3.9, 5.3), (-2.4, 2.4, 3.9, 5.3), (2.6, 7.4, 3.9, 5.3)], WHITE, INSIDE)
    slice_at(wall, 2, (1.5, 3.9, 5.3))
    slice_at(wall, 0, (-7.4, -2.5, 2.5, 7.4))
    b.add('walls', wall)
    b.add('walls', block((-8.72, 8.72), (-9.12, -8.72), (-0.4, 0.34), KERB))
    frame = ring(*(square(2.4 - w, 0.7 - w) for w in (0.0, 0.08)), -9.06, -8.84, GALV)
    bars = [block((x - 0.03, x + 0.03), (-9.01, -8.86), (-0.63, 0.63), GALV) for x in (-0.8, 0.8)]
    places = [(x, 0, 4.6) for x in (-5, 0, 5)]
    twins(b, 'window', [frame, *bars], places=places, casts=False)
    twins(b, 'glass', [block((-2.36, 2.36), (-8.95, -8.93), (-0.66, 0.66), GLASS)], places=places)
    # A door to the field.
    b.add('walls', block((5.2, 6.3), (-9.08, -8.98), (0.1, 2.3), BLUE))


def inside(b):
    b.add('walls', grid(block((-8.8, 8.8), (-8.8, 9.0), (-0.3, 0.06), CONCRETE), 4.5, axes=(0, 1), where=lambda f: f.normal.z > 0.9))
    # Along the back: the bench with its drawers, and a board of tools over it.
    b.add('walls', block((-6.2, -2.4), (-8.84, -8.1), (0.86, 0.95), WOOD))
    for x in (-6.1, -2.6):
        b.add('walls', block((x, x + 0.1), (-8.78, -8.16), (0.05, 0.87), DARK))
    b.add('walls', block((-4.3, -3.2), (-8.78, -8.18), (0.12, 0.8), RED, soft=0.03), SOFT)
    b.add('walls', block((-6.0, -2.7), (-8.87, -8.82), (1.35, 2.45), DEEP))
    for x, w, h, c in ((-5.6, 0.12, 0.7, GALV), (-5.1, 0.36, 0.34, YELLOW), (-4.2, 0.1, 0.5, RED)):
        b.add('walls', block((x, x + w), (-8.83, -8.78), (2.25 - h, 2.25), c))
    # Shelves with boxes and cans.
    for x in (3.0, 4.86):
        b.add('walls', block((x, x + 0.06), (-8.8, -8.25), (0.05, 2.1), DEEP))
    for k, z in enumerate((0.55, 1.45)):
        b.add('walls', block((3.03, 4.89), (-8.78, -8.27), (z, z + 0.05), GALV))
        for x, w, h, c in ((3.15, 0.6, 0.38, WOOD), (3.95, 0.3, 0.44, RED), (4.3, 0.45, 0.3, YELLOW))[k % 2:]:
            b.add('walls', block((x, x + w), (-8.7, -8.3), (z + 0.05, z + 0.05 + h), c))
    # Drums in the corner.
    drum = move(lathe([(0, 0.92), (0.27, 0.92), (0.3, 0.88), (0.3, 0.0), (0, 0.0)], 8, BLUE, axis=2), (0, 0, 0.06))
    twins(b, 'drum', [(drum, 46)], places=[(7.55, -8.2, 0), (8.15, -7.55, 0)])
    # A spare wing along one wall on two padded trestles, and a propeller hung over it.
    b.add('walls', wing(), 35)
    trestle = [(-8.6, 0.05), (-8.45, 0.05), (-8.35, 0.5), (-8.1, 0.5), (-8.0, 0.05), (-7.85, 0.05), (-7.75, 0.74), (-8.7, 0.74)]
    twins(b, 'trestle', [prism(trestle, -0.05, 0.05, WOOD, FRONT)], places=[(0, -5.2, 0), (0, -1.6, 0)])
    blade = [(-0.02, 0.0), (0.11, 0.28), (0.13, 0.7), (0.04, 1.0), (-0.05, 1.0), (-0.1, 0.6), (-0.1, 0.25)]
    for s in (-1, 1):
        b.add('walls', turn(prism([(a * s, c * s) for a, c in blade], -8.86, -8.8, WOOD, SIDE, (0, -2.6, 2.3)), 'X', 28, (0, -2.6, 2.3)), 30)
    # A fire extinguisher by the doors.
    b.add('walls', move(lathe([(0, 0.6), (0.05, 0.6), (0.1, 0.44), (0.1, 0.0), (0, 0.0)], 6, RED, axis=2), (8.78, 4.75, 1.0)), SOFT)


def wing():
    """A wing lying along the wall, its root towards the back, its tip red."""
    rings = []
    for y, chord, thick in ((-6.6, 1.0, 0.16), (-1.0, 0.8, 0.12), (-0.55, 0.74, 0.11), (-0.35, 0.4, 0.05)):
        middle_x, z = -8.22, 0.84
        section = [(-0.5, 0.0), (-0.36, 0.5), (0.0, 0.55), (0.5, 0.05), (0.5, -0.05), (0.0, -0.45), (-0.36, -0.45)]
        rings.append([(middle_x + a * chord, y, z + c * thick) for a, c in section])
    return paint(sweep(rings, WHITE), RED, lambda at: at.y > -1.0)


def build(b):
    half(b)
    frames(b)
    front(b)
    back(b)
    inside(b)


raise_up(build, __file__)
