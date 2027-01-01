# The gate into the yard behind a town house: a plastered wall that goes on from the front of the house, with a small
# round-topped door in it, a pillar, and an arched gateway under a top that swings up in the middle, closed by two
# leaves of boards with a row of turned bars over them.
#
# Traced from the gate of a farm at Slatina (Litoměřice District), straight from the front, in "Slatina (okres
# Litoměřice), vrata statku.JPG" on Wikimedia Commons; the back is as such a gate is built. Taken from it, with the
# small door's 2.0 m as the measure:
#   - 4.6 m from the corner of the one house to the other; here the far end, where that one's neighbour stands, has a
#     pillar as the one by the gate, which makes 4.8
#   - the gateway 2.65 m wide and 2.9 m high in the middle of its arch, the wall over it 3.3 m high, 3.85 in the middle
#   - the pillar 0.6 m wide and 3.6 m high, with a cap and a ball of stone on it to 4.15
#   - the small door 0.72 m wide in a wall 2.95 m high
#   - the leaves boarded to 2.0 m, over that bars a hand apart
# The left end is the one that stands against the house.
#
#   walls    the plaster, white: the game gives it the colour of the house it goes on from (see kit/village)
#   body     the rest
#
# Blender -b --factory-startup -P models/yardgate.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, walls as walls_of  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.village import PLASTER, planked, said, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

W, THICK = 4.8, 0.36
FOOT = -0.4                                      # it stands on level ground
TRIM, STONE = '#efe9da', '#a39d92'
WOOD = ['#6d5340', '#645042', '#745a46', '#604838']
IRON = '#2f2c29'
#: The gateway and the small door: middle, half the width, where the arch begins and its top.
GATE, DOOR = (0.58, 1.32, 2.15, 2.9), (-1.9, 0.36, 1.75, 2.0)
PILLARS = ((-1.07, 0.3), (2.17, 0.25))


def arch(u, half, low, high, steps):
    """The flat arch over an opening, from its right springing to its left."""
    rise = high - low
    radius = (half * half + rise * rise) / (2 * rise)
    reach = math.asin(half / radius)
    return [(u + radius * math.sin(reach - 2 * reach * k / steps), high - radius + radius * math.cos(reach - 2 * reach * k / steps)) for k in range(steps + 1)]


def swung(u):
    """How high the wall over the gateway is: level at its ends, up in an S to its middle."""
    near = 1 - min(1.0, abs(u - GATE[0]) / 1.15)
    return 3.3 + 0.55 * (3 * near ** 2 - 2 * near ** 3)


start()
walls, body = House(), House()
front = walls_of(W, THICK)['front']
back = -THICK
top = [GATE[0] + 1.3 * k / 4 for k in range(-4, 5)]

# --- The wall, in one piece round both openings ---------------------------------------------------------------------
outline = [(-W / 2, FOOT), (-W / 2, 2.85), (-1.07, 2.85), (-1.07, 3.3)]
outline += [(u, swung(u)) for u in top] + [(2.17, 3.3), (2.17, FOOT)]
for u, half, low, high in (GATE, DOOR):
    outline += [(u + half, FOOT), *arch(u, half, low, high, 6 if half > 1 else 4), (u - half, FOOT)]
walls.plate(front, outline, back, 0.0, PLASTER)

# --- Pillars with their caps, the mouldings along the top, a band round the arch and a keystone ------------------------
for u, half in PILLARS:
    body.box((u - half, FOOT, back - 0.06), (u + half, 3.5, 0.06), TRIM, front)
    body.box((u - half - 0.02, FOOT, back - 0.08), (u + half + 0.02, 0.4, 0.08), STONE, front)
    for low, high, out in ((3.5, 3.58, 0.05), (3.58, 3.68, 0.11)):
        body.box((u - half - out, low, back - 0.06 - out), (u + half + out, high, 0.06 + out), TRIM, front)
    rings = []
    for v, r in ((3.68, 0.17), (3.76, 0.1), (3.82, 0.1), (3.93, 0.19), (4.05, 0.17), (4.14, 0.04)):
        rings.append([front(u + r * math.cos(a), v, back / 2 + r * math.sin(a)) for a in (math.tau * k / 6 for k in range(6))])
    body.loft(rings, toned(STONE, 1.12))
line = [(u, swung(u)) for u in top]
for (u0, v0), (u1, v1) in zip(line, line[1:]):
    body.loft([[front(u, v + low, d) for low, d in ((-0.09, 0.07), (0.05, 0.1), (0.05, back - 0.1), (-0.09, back - 0.07))] for u, v in ((u0, v0), (u1, v1))], TRIM)
body.box((-W / 2 + 0.01, 2.83, back - 0.08), (-1.36, 2.95, 0.08), TRIM, front)
# A finger's breadth inside the gateway's own edge, so that the two are not in one plane.
ring = arch(GATE[0], GATE[1] - 0.01, GATE[2], GATE[3] - 0.01, 6)
outer = arch(GATE[0], GATE[1] + 0.13, GATE[2] + 0.02, GATE[3] + 0.14, 6)
for k in range(6):
    body.plate(front, [ring[k], outer[k], outer[k + 1], ring[k + 1]], -0.05, 0.04, TRIM)
body.plate(front, [(GATE[0] - 0.12, 2.85), (GATE[0] + 0.12, 2.85), (GATE[0] + 0.17, 3.68), (GATE[0] - 0.17, 3.68)], -0.03, 0.08, TRIM)
body.box((-2.3, FOOT, back - 0.03), (-1.5, 0.12, 0.05), STONE, front)

# --- The leaves ------------------------------------------------------------------------------------------------------
deep = front.moved(d=-0.16)
u, half, low, high = GATE
for side in (-1, 1):
    a, b = sorted((u + side * 0.012, u + side * (half - 0.01)))
    planked(body, deep, a, b, 0.07, 2.02, 0.05, WOOD, 6)
    body.box((a, 1.98, -0.06), (b, 2.1, 0.03), WOOD[3], deep)
    body.box((a, 0.14, -0.02), (b, 0.26, 0.03), WOOD[3], deep)
    for k in range(5):
        x = a + (b - a) * (k + 0.5) / 5
        rise = high - low
        radius = (half * half + rise * rise) / (2 * rise)
        head = high - radius + math.sqrt(radius ** 2 - (x - u) ** 2) + 0.03
        body.box((x - 0.028, 2.1, -0.05), (x + 0.028, head, 0.0), WOOD[1], deep, soft=True)
body.box((u - 0.05, 0.07, 0.0), (u + 0.05, 2.76, 0.05), WOOD[2], deep)
body.box((u + 0.1, 1.05, 0.0), (u + 0.24, 1.1, 0.06), IRON, deep)
leaf = [(DOOR[0] + DOOR[1] - 0.01, 0.12), *arch(DOOR[0], DOOR[1] + 0.01, DOOR[2], DOOR[3] + 0.01, 4), (DOOR[0] - DOOR[1] + 0.01, 0.12)]
body.plate(deep, leaf, -0.05, 0.0, WOOD[0])
body.beam(deep(-2.2, 0.3, 0.02), deep(-1.6, 1.65, 0.02), 0.09, 0.04, WOOD[3], up=(0, 0, 1))
body.box((-1.68, 1.0, 0.0), (-1.6, 1.12, 0.05), IRON, deep)

near = [walls.node('walls'), body.node('body')]
bake_shade(near, reach=0.8, darkest=0.6)

# --- From far away ----------------------------------------------------------------------------------------------------
wall, rest = House(), House()
u, half, low, high = GATE
wall.plate(front, outline[:4] + [(x, swung(x)) for x in top[::2]] + [(2.17, 3.3), (2.17, FOOT), (u + half, FOOT), *arch(*GATE, 3), (u - half, FOOT)], back, 0.0, PLASTER)
for u, half in PILLARS:
    rest.box((u - half - 0.02, FOOT, back - 0.07), (u + half + 0.02, 3.66, 0.07), TRIM, front)
    rest.box((u - half - 0.04, FOOT, back - 0.09), (u + half + 0.04, 0.4, 0.09), STONE, front)
    rest.box((u - 0.15, 3.66, back / 2 - 0.15), (u + 0.15, 4.1, back / 2 + 0.15), STONE, front)
rest.plate(front, [(GATE[0] - 1.34, 0.07), (GATE[0] + 1.34, 0.07), (GATE[0] + 1.34, 2.06), (GATE[0] - 1.34, 2.06)], -0.22, -0.13, WOOD[0])
rest.plate(front, [(-2.25, 0.12), (-1.55, 0.12), (-1.55, 1.9), (-2.25, 1.9)], back - 0.02, 0.02, WOOD[0])
rest.box((-2.3, FOOT, back - 0.03), (-1.5, 0.12, 0.05), STONE, front)
far = [far_node(wall, 'far.walls'), far_node(rest, 'far')]
seen_as(far, near, painted=far[:1])
for node in far:
    for corner in node.data.attributes[SHADE].data:
        corner.value = max(corner.value, 0.35)
said(near + far)
export('prop', __file__)
