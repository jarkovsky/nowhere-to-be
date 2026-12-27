# The halt on the branch line: a shelter of yellow render over a rough grey foot, open to the train,
# under a roof that rises towards it on brown timber and is boarded below. A bench runs along its back
# wall under a lamp, with the timetable beside it. It faces the rails along +Y, and its floor, which
# is the top of the platform, is at height 0. Beside it in the file are the pieces the rest of the
# platform is laid from.
#
#   walls       the shelter
#   glow        the lamp under its roof, and `glow.pane` the window in its back wall
#   platform    two metres of platform, along X, its edge towards +Y at its own origin
#   post        one of the lamps on the platform, its arm towards +Y, and `glow.post` its lens
#
# Blender -b --factory-startup -P models/halt.py
import math
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

RENDER, ROUGH, CONCRETE, PAVING = '#e3b765', '#aaa69b', '#c1bdb1', '#a5a196'
TIMBER, BOARDS, SEAT, SHEET, STEEL = '#5a3f31', '#6d4d3b', '#b98a58', '#8f979a', '#59645f'
WHITE, BLUE, INK, PANE, LIT, RED = '#f2efe6', '#2f5f9e', '#8d9aa4', '#4b5964', '#f4efdc', '#c6493a'
SOFT = 50

# The inside of its walls, half its length, and the roof: its height over y = 0 and how it climbs to the front.
HALF, THICK, BACK, FRONT_END = 2.25, 0.22, -1.05, 0.75
OVER, CLIMB = 2.58, 0.17


def roof(y):
    """How high the underside of the roof is at `y`."""
    return OVER + CLIMB * y


def walls(b):
    # The base goes down behind the platform, and the walls stand on a rough foot.
    b.add('walls', block((-2.42, 2.42), (BACK - 0.12, 0.95), (-1.5, 0.03), CONCRETE, soft=0.03, where=lambda e: middle(e).z > 0), SOFT)
    inner = BACK + THICK
    window = (-1.05, -0.15, 1.12, 1.88)
    back = holed([(-HALF, 0), (HALF, 0), (HALF, roof(BACK) + 0.04), (-HALF, roof(BACK) + 0.04)], BACK, inner, [window], RENDER, WHITE)
    b.add('walls', slice_at(back, 2, (0.7, 2.0)))
    foot = [(-HALF - 0.03, -0.02), (HALF + 0.03, -0.02), (HALF + 0.03, 0.62), (-HALF - 0.03, 0.62)]
    b.add('walls', prism(foot, BACK - 0.03, inner + 0.02, ROUGH, FRONT))
    for s in (-1, 1):
        x = sorted((s * HALF, s * (HALF - THICK)))
        end = prism([(inner, 0), (FRONT_END, 0), (FRONT_END, roof(FRONT_END) + 0.03), (inner, roof(inner) + 0.03)], x[0], x[1], RENDER, SIDE)
        b.add('walls', slice_at(end, 2, (0.7, 2.0)))
        b.add('walls', block((x[0] - 0.03, x[1] + 0.03), (inner + 0.02, FRONT_END + 0.03), (-0.02, 0.62), ROUGH))
    # The window: a brown frame with a bar, and the sill outside.
    a0, a1, z0, z1 = window
    b.add('walls', ring([(a0 - 0.05, z0 - 0.05), (a1 + 0.05, z0 - 0.05), (a1 + 0.05, z1 + 0.05), (a0 - 0.05, z1 + 0.05)], [(a0 + 0.05, z0 + 0.05), (a1 - 0.05, z0 + 0.05), (a1 - 0.05, z1 - 0.05), (a0 + 0.05, z1 - 0.05)], BACK - 0.03, inner + 0.03, TIMBER), casts=False)
    b.add('walls', block(((a0 + a1) / 2 - 0.025, (a0 + a1) / 2 + 0.025), (BACK + 0.0, inner), (z0, z1), TIMBER), casts=False)
    b.add('walls', block((a0 - 0.12, a1 + 0.12), (BACK - 0.13, BACK + 0.02), (z0 - 0.11, z0 - 0.05), CONCRETE))
    # It shines out over the lane behind, so it is turned to look that way.
    twins(b, 'glow.pane', [block(((a0 - a1) / 2, (a1 - a0) / 2), (-0.03, 0.03), (z0, z1), PANE)], places=[((a0 + a1) / 2, BACK + THICK / 2, 0, 180)])


def cover(b):
    # The roof: boards below, a deep brown board round it, and ribbed metal on top.
    front, rear, wide = 1.3, BACK - 0.28, HALF + 0.35
    b.add('walls', prism([(rear, roof(rear)), (front, roof(front)), (front, roof(front) + 0.1), (rear, roof(rear) + 0.1)], -wide, wide, BOARDS, SIDE))
    for y in (-0.55, -0.1, 0.35, 0.8):
        b.add('walls', block((-wide + 0.05, wide - 0.05), (y - 0.008, y + 0.008), (roof(y) - 0.004, roof(y) + 0.02), TIMBER), casts=False)
    b.add('walls', prism([(front - 0.01, roof(front) - 0.1), (front + 0.05, roof(front) - 0.1), (front + 0.05, roof(front) + 0.19), (front - 0.01, roof(front) + 0.19)], -wide - 0.04, wide + 0.04, TIMBER, SIDE))
    for s in (-1, 1):
        x = sorted((s * (wide - 0.01), s * (wide + 0.04)))
        b.add('walls', prism([(rear, roof(rear) - 0.06), (front, roof(front) - 0.06), (front, roof(front) + 0.18), (rear, roof(rear) + 0.18)], x[0], x[1], TIMBER, SIDE))
    long = math.hypot(front - rear + 0.1, CLIMB * (front - rear + 0.1))
    way = Vector((0, 1, CLIMB)).normalized()
    b.add('walls', ribs((-wide - 0.06, wide + 0.06), 0.48, 0.045, lambda x: long, lambda x: 0.0, 0.05, SHEET, (Vector((1, 0, 0)), way, Vector((0, -way.z, way.y))), (0, rear - 0.05, roof(rear) + 0.21), rib=0.06))
    b.add('walls', gutter((-wide, rear - 0.06, roof(rear) + 0.08), (wide, rear - 0.06, roof(rear) + 0.08), SHEET, 0.12))
    b.add('walls', downpipe([(HALF - 0.2, rear - 0.05, roof(rear)), (HALF - 0.2, BACK - 0.08, roof(rear) - 0.3), (HALF - 0.2, BACK - 0.08, -1.2)], SHEET, 0.045), SOFT)
    # The timber that carries the front: a beam on two posts by the ends of the walls, with braces.
    y = 0.62
    b.add('walls', block((-HALF - 0.3, HALF + 0.3), (y - 0.08, y + 0.08), (roof(y) - 0.2, roof(y) - 0.005), TIMBER))
    for s in (-1, 1):
        b.add('walls', bar((s * 1.88, y, 0.12), (s * 1.88, y, roof(y) - 0.1), 0.15, 0.15, TIMBER, up=(0, 1, 0)))
        b.add('walls', block(sorted((s * 1.79, s * 1.97)), (y - 0.09, y + 0.09), (0.02, 0.14), STEEL))
        b.add('walls', bar((s * 1.88, y, roof(y) - 0.85), (s * 1.3, y, roof(y) - 0.12), 0.1, 0.12, TIMBER, up=(0, 1, 0)))


def furniture(b):
    wall = BACK + THICK
    # The bench: slats on three brackets.
    for y, z in ((wall + 0.16, 0.46), (wall + 0.31, 0.46), (wall + 0.46, 0.46)):
        b.add('walls', block((-1.75, 0.95), (y - 0.06, y + 0.06), (z - 0.04, z), SEAT))
    for z in (0.74, 0.92):
        b.add('walls', block((-1.75, 0.95), (wall + 0.05, wall + 0.09), (z - 0.06, z + 0.06), SEAT))
    for x in (-1.55, -0.4, 0.75):
        b.add('walls', prism([(wall, 0.95), (wall + 0.05, 0.95), (wall + 0.07, 0.42), (wall + 0.5, 0.42), (wall + 0.5, 0.37), (wall + 0.12, 0.3), (wall, 0.12)], x - 0.025, x + 0.025, STEEL, SIDE))
    # The timetable in its case, blue over white, and a red-rimmed clock over it.
    b.add('walls', block((1.1, 1.92), (wall - 0.01, wall + 0.05), (1.0, 1.95), BLUE))
    b.add('walls', block((1.17, 1.85), (wall + 0.04, wall + 0.058), (1.06, 1.72), WHITE), casts=False)
    for z, w in ((1.58, 0.52), (1.46, 0.4), (1.34, 0.52), (1.22, 0.46)):
        b.add('walls', block((1.24, 1.24 + w), (wall + 0.05, wall + 0.066), (z, z + 0.045), INK), casts=False)
    b.add('walls', block((-0.55, 0.35), (-0.18, -0.02), (roof(-0.1) - 0.09, roof(-0.1) + 0.01), STEEL))
    b.add('glow', block((-0.5, 0.3), (-0.16, -0.04), (roof(-0.1) - 0.12, roof(-0.1) - 0.08), LIT))
    # A round clock on the board over the opening, and a bin by the wall.
    face = lathe([(0, 0.0), (0.21, 0.0), (0.21, 0.07), (0.175, 0.07), (0.17, 0.055), (0, 0.055)], 14, STEEL, axis=2)
    paint(face, WHITE, lambda at: at.xy.length < 0.165 and at.z > 0.03)
    clock = [(face, 40), (turn(block((-0.012, 0.012), (-0.01, 0.13), (0.05, 0.07), INK), 'Z', 40), 40), (turn(block((-0.015, 0.015), (-0.01, 0.09), (0.05, 0.075), INK), 'Z', -70), 40)]
    for solid, sharper in clock:
        b.add('walls', move(turn(turn(solid, 'X', -90), 'Y', 0), (1.0, 1.34, roof(1.3) + 0.03)), sharper, casts=False)
    b.add('walls', block((-2.18, -1.86), (0.95, 1.2), (0.03, 0.72), STEEL, soft=0.04), SOFT)
    b.add('walls', block((-2.2, -1.84), (0.93, 1.22), (0.72, 0.8), RED, soft=0.03), SOFT)


def pieces(b):
    # Two metres of platform: a wall set back under big edge slabs with a white line, and paving behind.
    # It stands clear of the ground in the file, or its paving would be as dark as a cellar's floor.
    # It narrows a little to the back, so that lengths laid round a bend do not lie over each other.
    parts = [
        slab([(-0.984, -2.98), (0.984, -2.98), (0.994, -0.16), (-0.994, -0.16)], (-1.2, -0.125), ROUGH),
        slab([(-0.984, -3.0), (0.984, -3.0), (0.99, -0.89), (-0.99, -0.89)], (-0.12, -0.02), PAVING),
    ]
    for x in (-0.5, 0.5):
        parts.append((block((x - 0.492, x + 0.492), (-0.88, 0.0), (-0.17, 0.0), CONCRETE, soft=0.018, where=lambda e: middle(e).z > -0.01), SOFT))
    parts.append(block((-1, 1), (-0.34, -0.2), (-0.05, 0.012), WHITE))
    twins(b, 'platform', [part if isinstance(part, tuple) else (part, 40) for part in parts], places=[(8, 0, 1.2)])

    lamp = [
        (block((-0.17, 0.17), (-0.17, 0.17), (-0.3, 0.06), CONCRETE), 40),
        (lathe([(0, 0.05), (0.09, 0.05), (0.085, 0.75), (0.06, 0.8), (0.05, 3.55), (0, 3.55)], 8, STEEL, axis=2), 46),
        (pipe([(0, 0, 3.4), (0, 0.03, 3.7), (0, 0.18, 3.84), (0, 0.45, 3.86)], 0.04, STEEL, sides=6), SOFT),
        (soften(prism([(-0.12, 0.0), (0.12, 0.0), (0.09, 0.1), (-0.09, 0.1)], 0.36, 0.98, STEEL, FRONT, (0, 0, 3.8)), 0.02, segments=1), SOFT),
    ]
    twins(b, 'post', lamp, places=[(12, 0, 0)])
    twins(b, 'glow.post', [block((-0.09, 0.09), (0.42, 0.92), (3.765, 3.81), LIT)], places=[(12, 0, 0)])


def build(b):
    walls(b)
    cover(b)
    furniture(b)
    pieces(b)


raise_up(build, __file__, reach=1.6)
