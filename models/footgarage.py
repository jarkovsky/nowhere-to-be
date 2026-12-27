# The village garage's workshop: cream render under a gable roof of grey sheet, its gables boarded,
# with its two doors rolled apart, and inside it a lift, a bench with tools over it and shelves
# against a back wall that is lit at night. The car on the lift is one of the cars. What stands
# before it is in models/garageyard.py. Its front looks along +Y.
#
#   walls       the workshop and what stands still in it
#   half, …     one slope of its roof, with the boards of its gable
#   leaf, …     one of its two doors
#   window, …   a frame, and `glow.pane` its pane
#   glow.back   the back wall of the room, and `glow.room` the lamps
#
# Blender -b --factory-startup -P models/footgarage.py
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

CREAM, STONE, SHEET, BOARD, TRIM = '#ece3cc', '#a29e92', '#8b9691', '#8a6540', '#f3eee0'
RED, BLUE, STEEL, DARK, IRON = '#c8402f', '#3b6e96', '#98a1a1', '#33383a', '#4c5457'
ROOM, FLOOR, BACK, WOOD, PANE, LIT = '#d3cbb6', '#99978f', '#b9b09a', '#a9825a', '#4b5964', '#f4efdc'
YELLOW, GREEN, WHITE, BRICK, KERB = '#e0b23c', '#4f8f5f', '#f2efe6', '#a9614a', '#d6d2c5'
SOFT = 50

WIDE, DEEP, EAVE, RIDGE = 4.7, 2.5, 3.4, 4.7
PITCH = (RIDGE - EAVE) / DEEP
DOOR = (-1.4, 2.2)
HEAD = 2.8


def gable(wide, eave, floor):
    """The outline of a cut through the building, `wide` half its depth."""
    return [(-wide, floor), (wide, floor), (wide, eave), (0, eave + PITCH * wide), (-wide, eave)]


def workshop(b):
    body = prism(gable(DEEP, EAVE, 0.0), -WIDE, WIDE, CREAM, SIDE)
    cut(body, prism(gable(DEEP - 0.2, EAVE - 0.12, 0.14), -WIDE + 0.2, WIDE - 0.2, ROOM, SIDE))
    cut(body, block(DOOR, (2.0, 3.0), (0.14, HEAD), TRIM))
    paint(body, FLOOR, lambda at: abs(at.z - 0.14) < 0.01)
    b.add('walls', slice_at(body, 2, (0.9, 2.6)))
    # A rough foot, and a ramp in at the door.
    foot = block((-WIDE - 0.07, WIDE + 0.07), (-DEEP - 0.07, DEEP + 0.07), (-0.4, 0.42), STONE)
    cut(foot, block((-WIDE + 0.1, WIDE - 0.1), (-DEEP + 0.1, DEEP - 0.1), (0.1, 1), STONE))
    cut(foot, block((DOOR[0] - 0.02, DOOR[1] + 0.02), (2.0, 3.0), (0.13, 1), STONE))
    b.add('walls', foot)
    b.add('walls', prism([(DEEP - 0.1, -0.3), (DEEP + 0.8, -0.3), (DEEP + 0.8, 0.0), (DEEP - 0.1, 0.145)], DOOR[0] - 0.1, DOOR[1] + 0.1, FLOOR, SIDE))
    # The frame of the opening, and the rail its doors hang from with a board over it.
    b.add('walls', prism(gate(0.12), DEEP - 0.12, DEEP + 0.04, TRIM, FRONT))
    b.add('walls', block((-3.55, 4.35), (DEEP + 0.03, DEEP + 0.2), (HEAD + 0.13, HEAD + 0.28), RED, soft=0.02), SOFT)
    for x in (-3.4, 4.2):
        b.add('walls', block((x - 0.04, x + 0.04), (DEEP, DEEP + 0.16), (HEAD - 0.02, HEAD + 0.14), IRON))
    leaf = [
        block((0.045, 1.855), (DEEP + 0.07, DEEP + 0.14), (0.215, HEAD + 0.085), BLUE),
        *(block(x, (DEEP + 0.1, DEEP + 0.17), z, '#4d82ab') for x, z in (((0.03, 0.15), (0.2, 2.9)), ((1.75, 1.87), (0.2, 2.9)), ((0.15, 1.75), (0.2, 0.36)), ((0.15, 1.75), (1.5, 1.62)), ((0.15, 1.75), (2.74, 2.9)))),
        block((0.93, 0.97), (DEEP + 0.13, DEEP + 0.16), (1.62, 2.74), '#4d82ab'),
        block((0.15, 1.75), (DEEP + 0.13, DEEP + 0.146), (1.7, 2.66), PANE),
        bar((0.2, DEEP + 0.145, 0.42), (1.7, DEEP + 0.145, 1.46), 0.1, 0.03, '#4d82ab', up=(0, 1, 0)),
    ]
    twins(b, 'leaf', leaf, places=[(-3.33, 0, 0), (2.27, 0, 0)])
    # A window in the front, one at the back over the bench, one in each end.
    window = [
        ring([(-0.5, 1.2), (0.5, 1.2), (0.5, 2.3), (-0.5, 2.3)], [(-0.42, 1.28), (0.42, 1.28), (0.42, 2.22), (-0.42, 2.22)], -0.02, 0.05, TRIM),
        block((-0.025, 0.025), (0.0, 0.035), (1.24, 2.26), TRIM),
        block((-0.45, 0.45), (0.0, 0.035), (1.73, 1.78), TRIM),
        block((-0.57, 0.57), (-0.02, 0.13), (1.13, 1.2), STONE),
    ]
    places = [(-4.0, DEEP, 0), (2.6, -DEEP, 0, 180), (-2.4, -DEEP, 0, 180), (WIDE, 0, 0, -90), (-WIDE, 0, 0, 90)]
    twins(b, 'window', window, places=places, casts=False)
    twins(b, 'glow.pane', [block((-0.44, 0.44), (-0.01, 0.018), (1.26, 2.24), PANE)], places=places)


def gate(width):
    a, c = DOOR
    return [(a - width, 0.0), (a, 0.0), (a, HEAD), (c, HEAD), (c, 0.0), (c + width, 0.0), (c + width, HEAD + width), (a - width, HEAD + width)]


def roof(b):
    # One slope of ribbed sheet, the board along its two ends, the gutter and the boarded gable of one end.
    wide, out = WIDE + 0.45, DEEP + 0.5
    way = Vector((0, -1, PITCH)).normalized()
    up = Vector((0, PITCH, 1)).normalized()
    low = EAVE + 0.09 + PITCH * (DEEP - out)
    long = out / -way.y
    pieces = [(ribs((-wide, wide), 0.7, 0.045, lambda x: long, lambda x: 0.0, 0.07, SHEET, (Vector((1, 0, 0)), way, up), (0, out, low + 0.05), rib=0.05), 40)]
    for s in (-1, 1):
        x = sorted((s * (wide - 0.02), s * (wide + 0.04)))
        pieces.append(prism([(0, low + PITCH * out + 0.06), (0, low + PITCH * out - 0.17), (out, low - 0.17), (out, low + 0.06)], x[0], x[1], TRIM, SIDE))
    pieces.append(gutter((-wide, out + 0.05, low - 0.03), (wide, out + 0.05, low - 0.03), IRON, 0.12))
    pieces.append((pipe([(WIDE - 0.15, out + 0.03, low - 0.05), (WIDE - 0.15, DEEP + 0.07, low - 0.4), (WIDE - 0.15, DEEP + 0.07, 0.1)], 0.045, IRON, sides=6), SOFT))
    # Boards upright on the gable at +X, every other one a little proud.
    boards = prism([(-DEEP, EAVE - 0.05), (DEEP, EAVE - 0.05), (0, EAVE - 0.05 + PITCH * DEEP)], WIDE, WIDE + 0.03, BOARD, SIDE)
    pieces.append(boards)
    for k in range(-3, 4):
        y = k * 0.62
        pieces.append(block((WIDE + 0.02, WIDE + 0.055), (y - 0.035, y + 0.035), (EAVE - 0.05, EAVE - 0.06 + PITCH * (DEEP - abs(y))), BOARD))
    pieces.append(block((WIDE, WIDE + 0.07), (-DEEP - 0.02, DEEP + 0.02), (EAVE - 0.12, EAVE - 0.02), TRIM))
    twins(b, 'half', pieces)
    top = low + PITCH * out
    b.add('walls', prism([(-0.2, top - 0.02), (0, top + 0.02), (0.2, top - 0.02), (0.18, top + 0.06), (0, top + 0.16), (-0.18, top + 0.06)], -wide - 0.05, wide + 0.05, IRON, SIDE))
    # The chimney: brick, with a plinth of lead, a cap and a pot.
    b.add('walls', block((-3.3, -2.7), (-1.3, -0.7), (3.6, 5.45), BRICK))
    b.add('walls', block((-3.36, -2.64), (-1.36, -0.64), (5.36, 5.5), KERB, soft=0.02), SOFT)
    b.add('walls', move(lathe([(0, 0), (0.15, 0), (0.12, 0.34), (0.14, 0.36), (0.14, 0.4), (0, 0.4)], 8, BRICK, axis=2), (-3.0, -1.0, 5.48)), SOFT)


def room(b):
    # The back wall is lit at night, with a bench before it and tools hung up over that.
    y = -DEEP + 0.2
    b.add('glow.back', block((-4.45, 4.45), (y - 0.02, y + 0.03), (0.95, 3.0), BACK))
    b.add('glow.room', block((-1.0, 1.8), (0.35, 0.65), (3.3, 3.36), LIT))
    b.add('walls', block((-1.05, 1.85), (0.3, 0.7), (3.35, 3.44), STEEL))
    # The tie beam it hangs from.
    b.add('walls', block((-WIDE + 0.1, WIDE - 0.1), (0.42, 0.58), (3.43, 3.6), WOOD))
    b.add('walls', block((-4.4, -0.9), (y, y + 0.65), (0.92, 1.0), WOOD))
    for x, c in ((-4.35, RED), (-3.2, WOOD), (-2.05, WOOD)):
        b.add('walls', block((x, x + 1.05), (y + 0.05, y + 0.58), (0.14, 0.92), c))
    for z in (0.42, 0.67):
        b.add('walls', block((-4.25, -3.4), (y + 0.57, y + 0.6), (z, z + 0.03), DARK), casts=False)
    b.add('walls', block((-1.45, -1.15), (y + 0.3, y + 0.6), (1.0, 1.24), IRON))
    b.add('walls', block((-3.4, -1.2), (y + 0.02, y + 0.06), (1.35, 2.4), '#6f8f86'))
    for x, w, z, h, c in ((-3.2, 0.07, 1.7, 0.5, RED), (-2.98, 0.07, 1.8, 0.4, DARK), (-2.76, 0.07, 1.88, 0.32, STEEL), (-2.45, 0.32, 1.95, 0.25, YELLOW), (-1.95, 0.08, 1.6, 0.6, WOOD), (-1.7, 0.3, 1.62, 0.12, STEEL)):
        b.add('walls', block((x, x + w), (y + 0.05, y + 0.085), (z, z + h), c), casts=False)
    # Shelves of tins to the other side, and a gas bottle.
    for z in (0.7, 1.3, 1.9):
        b.add('walls', block((2.75, 4.4), (y, y + 0.4), (z, z + 0.05), IRON))
    for x, z, h, c in ((2.85, 0.75, 0.32, BLUE), (3.3, 0.75, 0.26, YELLOW), (3.8, 0.75, 0.36, GREEN), (2.95, 1.35, 0.3, RED), (3.45, 1.35, 0.36, WHITE), (3.95, 1.35, 0.24, BLUE), (3.0, 1.95, 0.24, GREEN), (3.6, 1.95, 0.34, RED)):
        b.add('walls', block((x, x + 0.36), (y + 0.06, y + 0.34), (z, z + h), c))
    for x in (2.75, 4.36):
        b.add('walls', block((x, x + 0.04), (y, y + 0.4), (0.14, 2.3), IRON))
    # The lift: two posts with a foot each and arms under the car.
    for s in (-1, 1):
        x = 0.4 + s * 1.3
        b.add('walls', block((x - 0.13, x + 0.13), (-0.16, 0.16), (0.14, 2.75), YELLOW, soft=0.03, where=upright_edges), SOFT)
        b.add('walls', block((x - 0.25, x + 0.25), (-0.35, 0.35), (0.13, 0.19), IRON))
        b.add('walls', block((x - 0.17, x + 0.17), (-0.19, 0.19), (1.28, 1.62), IRON))
        for t in (-1, 1):
            b.add('walls', bar((x - s * 0.05, t * 0.1, 1.38), (x - s * 0.62, t * 1.0, 1.38), 0.12, 0.09, IRON))
    # A lamp on a bent arm over the door.
    b.add('walls', pipe([(0.4, DEEP, 3.06), (0.4, DEEP + 0.5, 3.0)], 0.03, DARK, sides=5), SOFT)
    b.add('walls', move(lathe([(0, 0.18), (0.06, 0.18), (0.19, 0.03), (0.19, 0.0), (0, 0.0)], 10, DARK, axis=2), (0.4, DEEP + 0.5, 2.88)), SOFT)
    b.add('glow.room', move(lathe([(0, 0.02), (0.14, 0.02), (0.1, -0.05), (0, -0.05)], 8, LIT, axis=2), (0.4, DEEP + 0.5, 2.87)))


def build(b):
    workshop(b)
    roof(b)
    room(b)


raise_up(build, __file__)
