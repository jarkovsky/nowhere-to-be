# The emergency entrance of the new town's hospital, the bay in the middle of its long front: its wall
# with two rows of windows and, at its foot, a lobby behind
# clear glass with sliding doors in a red frame, its desk, chairs and lit back wall to be seen inside, and
# over the bay before it a deep white canopy hung on steel ties from the wall above, with a red edge and the
# star of life on it. The wall of the building
# behind it has a hole for the lobby. It looks at the forecourt along +Y, the wall's face at y = 0.
#
#   walls       everything that has a colour of its own
#   sill        what else there is of its windows
#   glass       the clear panes
#   glow        the lamps of the lobby, `glow.room` its back wall and `glow.a` its windows
#
# Blender -b --factory-startup -P models/hospitalfront.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403
from kit.vehicle.facade import *  # noqa: E402,F403

WHITE, RED, BLUE, SOFFIT, STEEL, FRAME = '#efece3', '#c03a32', '#2f5fc4', '#dcd9cf', '#8b9097', '#454b51'
ROOM, FLOOR, BACK, LIT, GLASS, WOOD = '#dedbd0', '#9fb0ac', '#c9d3c6', '#f6f2e2', '#5d7f8c', '#b98b5c'
GREEN, PLANT, POT, PANEL = '#a9c4a8', '#5d7f45', '#8d6a55', '#d9d6cb'
SOFT = 50

#: The lobby: half its width, how high its glass is, and how far back it goes.
HALF, HEAD, ROOM_DEEP = 6.0, 3.3, 4.0
#: The canopy: half as wide as it is, how far out it reaches, and the height of its underside.
WIDE, OUT, UNDER = 8.0, 13.0, 4.6


#: The bay itself: how far it stands out of the building, half as wide as it is, and how high.
BAY, SPAN, TOP = 0.1, 8.7, 11.1


def bay(b):
    wall = holed([(-SPAN, 0.0), (SPAN, 0.0), (SPAN, TOP), (-SPAN, TOP)], -0.3, BAY, [(-HALF, HALF, 0.06, HEAD)], WHITE)
    windows = Windows(b)
    front = Facade(windows, (0, 1), BAY)
    for k in range(4):
        for foot, high in ((5.65, 1.4), (7.75, 1.7)):
            front.window(-3.9 + k * 2.6, foot, 2.0, high)
    front.let_into(wall)
    windows.hang()
    b.add('walls', slice_at(wall, 2, (4.1,), where=lambda f: f.normal.y > 0.9))
    # Fields between the windows of each row, a plinth, and a capping over all.
    for foot, high in ((5.65, 1.4), (7.75, 1.7)):
        for u in (-2.6, 0.0, 2.6):
            b.add('walls', block((u - 0.29, u + 0.29), (0.0, BAY + 0.02), (foot, foot + high), GREEN), casts=False)
    for s in (-1, 1):
        b.add('walls', block(sorted((s * (HALF + 0.5), s * (SPAN + 0.03))), (-0.28, BAY + 0.03), (-0.2, 0.35), '#77756f'))
    b.add('walls', block((-SPAN - 0.06, SPAN + 0.06), (-0.34, BAY + 0.07), (TOP - 0.03, TOP + 0.07), FRAME))


def lobby(b):
    # A box open at the front, its walls as thick as those of the building, standing in the hole for it.
    body = block((-HALF - 0.2, HALF + 0.2), (-ROOM_DEEP - 0.2, 0.0), (-0.02, HEAD + 0.25), ROOM)
    cut(body, block((-HALF, HALF), (-ROOM_DEEP, 0.5), (0.08, HEAD), ROOM))
    paint(body, FLOOR, lambda at: abs(at.z - 0.08) < 0.01)
    b.add('walls', body)
    # The surround: smooth panels in red over the glass and down its sides, standing out of the render.
    outer = [(-HALF - 0.55, -0.2), (HALF + 0.55, -0.2), (HALF + 0.55, HEAD + 0.75), (-HALF - 0.55, HEAD + 0.75)]
    inner = [(-HALF + 0.02, 0.06), (HALF - 0.02, 0.06), (HALF - 0.02, HEAD - 0.02), (-HALF + 0.02, HEAD - 0.02)]
    b.add('walls', ring(outer, inner, -0.05, 0.17, PANEL))
    b.add('walls', block((-HALF - 0.6, HALF + 0.6), (0.08, 0.3), (HEAD + 0.12, HEAD + 0.62), RED, soft=0.04), SOFT)
    # The glass in its uprights, the doors in the middle: two leaves that slide in front of it.
    for x in (-HALF + 0.06, -4.2, -2.35, 2.35, 4.2, HALF - 0.06):
        b.add('walls', block((x - 0.05, x + 0.05), (-0.12, 0.05), (0.06, HEAD), FRAME))
    for z in (0.12, 2.6, HEAD - 0.05):
        b.add('walls', block((-HALF, HALF), (-0.1, 0.03), (z - 0.045, z + 0.045), FRAME))
    b.add('glass', block((-HALF + 0.02, HALF - 0.02), (-0.05, -0.03), (0.14, HEAD - 0.05), GLASS), casts=False)
    for x in (-1.16, 1.16):
        b.add('walls', ring([(x - 1.14, 0.09), (x + 1.14, 0.09), (x + 1.14, 2.52), (x - 1.14, 2.52)], [(x - 1.0, 0.26), (x + 1.0, 0.26), (x + 1.0, 2.4), (x - 1.0, 2.4)], 0.04, 0.12, RED))
        b.add('walls', block((x - 1.02, x + 1.02), (0.05, 0.1), (1.06, 1.16), WHITE), casts=False)
    b.add('walls', block((-2.3, 2.3), (0.12, 1.5), (-0.2, 0.045), '#6b6f70'))


def inside(b):
    b.add('glow.room', block((-HALF + 0.03, HALF - 0.03), (-ROOM_DEEP - 0.05, -ROOM_DEEP + 0.03), (0.3, HEAD - 0.1), BACK))
    for x in (-3.4, 0.0, 3.4):
        b.add('glow', block((x - 0.9, x + 0.9), (-1.9, -1.5), (HEAD - 0.05, HEAD + 0.02), LIT))
    # The desk with its screen, and behind it a green field on the wall and a door through to the wards.
    b.add('walls', block((1.6, 4.9), (-2.9, -2.2), (0.08, 1.12), WHITE))
    b.add('walls', block((1.5, 5.0), (-3.0, -2.1), (1.12, 1.2), WOOD))
    b.add('walls', block((1.62, 4.88), (-2.22, -2.17), (0.3, 0.75), GREEN), casts=False)
    b.add('walls', block((3.5, 4.1), (-2.7, -2.62), (1.28, 1.7), FRAME))
    b.add('walls', block((3.75, 3.85), (-2.7, -2.62), (1.18, 1.3), FRAME))
    b.add('walls', block((1.7, 4.8), (-3.98, -3.93), (1.9, 2.8), GREEN), casts=False)
    b.add('walls', block((-0.75, 0.75), (-3.98, -3.92), (0.08, 2.4), STEEL))
    b.add('walls', block((-0.03, 0.03), (-3.93, -3.9), (0.1, 2.36), FRAME), casts=False)
    # Chairs along the wall, a wheelchair's stretch of floor kept clear, and a plant in the corner.
    chair = [
        block((-0.27, 0.27), (-0.25, 0.25), (0.4, 0.47), BLUE),
        block((-0.27, 0.27), (-0.3, -0.24), (0.44, 0.95), BLUE),
        block((-0.22, 0.22), (-0.2, -0.14), (0.0, 0.42), STEEL),
        block((-0.22, 0.22), (0.14, 0.2), (0.0, 0.42), STEEL),
    ]
    twins(b, 'chair', chair, places=[(x, -3.55, 0.08) for x in (-4.9, -4.25, -3.6, -2.95, -2.3)])
    b.add('walls', move(lathe([(0, 0), (0.2, 0), (0.26, 0.45), (0, 0.45)], 8, POT, axis=2), (-5.4, -1.0, 0.08)), SOFT)
    b.add('walls', move(lathe([(0, 0), (0.42, 0.35), (0.34, 0.85), (0, 1.25)], 7, PLANT, axis=2), (-5.4, -1.0, 0.5)), 20)


def canopy(b):
    # The slab: it thins towards its edge, white above and below, on two ribs that run out from the wall.
    outline = [(0.0, UNDER), (OUT, UNDER), (OUT, UNDER + 0.42), (0.4, UNDER + 0.5), (0.0, UNDER + 0.5)]
    solid = prism(outline, -WIDE, WIDE, WHITE, SIDE)
    paint(solid, SOFFIT, lambda at: at.z < UNDER + 0.01)
    b.add('walls', slice_at(solid, 1, (1.2, 4.0), where=lambda f: f.normal.z < -0.9))
    # The red edge round its three sides, deeper than the slab.
    for s in (-1, 1):
        b.add('walls', block(sorted((s * (WIDE - 0.02), s * (WIDE + 0.08))), (0.02, OUT - 0.02), (UNDER - 0.05, UNDER + 0.6), RED))
    b.add('walls', block((-WIDE - 0.08, WIDE + 0.08), (OUT - 0.02, OUT + 0.1), (UNDER - 0.05, UNDER + 0.6), RED))
    b.add('walls', block((-WIDE - 0.1, WIDE + 0.1), (OUT + 0.06, OUT + 0.115), (UNDER - 0.07, UNDER + 0.02), WHITE), casts=False)
    # It hangs from two brackets high on the wall, by a pair of ties each that reach its middle and its edge.
    for x in (-5.6, 5.6):
        b.add('walls', block((x - 0.2, x + 0.2), (0.0, 0.2), (8.35, 9.35), STEEL))
        b.add('walls', prism([(0.1, 8.5), (0.42, 8.8), (0.42, 9.0), (0.1, 9.2)], x - 0.05, x + 0.05, STEEL, SIDE))
        for y in (5.4, OUT - 0.9):
            b.add('walls', bar((x, 0.32, 8.9), (x, y, UNDER + 0.48), 0.09 if y > 6 else 0.075, 0.09, STEEL))
            b.add('walls', block((x - 0.14, x + 0.14), (y - 0.3, y + 0.2), (UNDER + 0.4, UNDER + 0.62), STEEL))
    # The star of life in the middle of its edge, on a white field.
    z = UNDER + 0.27
    b.add('walls', block((-0.72, 0.72), (OUT + 0.02, OUT + 0.15), (z - 0.68, z + 0.68), WHITE, soft=0.05), SOFT)
    star = []
    for k in range(6):
        a = math.pi * k / 3 + math.pi / 2
        for r, turned in ((0.2 / math.cos(math.pi / 6) , -math.pi / 6), (math.hypot(0.54, 0.115), -math.atan2(0.115, 0.54)), (math.hypot(0.54, 0.115), math.atan2(0.115, 0.54))):
            star.append((math.cos(a + turned) * r, math.sin(a + turned) * r + z))
    b.add('walls', prism(star, OUT + 0.12, OUT + 0.19, BLUE, FRONT))
    b.add('walls', block((-0.022, 0.022), (OUT + 0.17, OUT + 0.205), (z - 0.34, z + 0.34), WHITE), casts=False)
    b.add('walls', pipe([(0.09, OUT + 0.195, z - 0.2), (-0.09, OUT + 0.195, z - 0.07), (0.09, OUT + 0.195, z + 0.09), (-0.05, OUT + 0.195, z + 0.24)], 0.02, WHITE, sides=4), casts=False)


def guards(b):
    # Rails to lean a hand on and to keep a trolley off the glass, and a red box for a fire hose.
    for s in (-1, 1):
        x = s * 4.2
        for u in (-1.4, 1.4):
            b.add('walls', bar((x + u, 0.55, -0.1), (x + u, 0.55, 0.92), 0.07, 0.07, STEEL, up=(0, 1, 0)))
        b.add('walls', block((x - 1.5, x + 1.5), (0.5, 0.6), (0.88, 0.97), STEEL))
    b.add('walls', block((-7.55, -6.95), (0.05, 0.28), (1.0, 1.9), RED))
    b.add('walls', block((7.0, 7.7), (0.05, 0.16), (1.2, 2.1), BLUE))


def build(b):
    bay(b)
    lobby(b)
    inside(b)
    canopy(b)
    guards(b)


raise_up(build, __file__)
