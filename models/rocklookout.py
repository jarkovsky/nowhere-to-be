# The timber lookout on a sandstone rock: a boarded deck on four squared posts that go on up through it to carry a
# roof of boards, braced at every corner, with a rail round three sides, a bench along the outer one and a ladder up
# the side towards the rock. All of it is stained a dark red-brown but for the deck, which has gone grey.
#
# Traced from the shelter under the rock castle of Drábské světničky, in the Bohemian Paradise:
#   https://commons.wikimedia.org/wiki/File:Drábské_světničky_(06).jpg
# What the photograph gives, taking the rail as 1.05 m high:
#   - posts 0.16 m square and 2.3 m from deck to plate, the plate 0.2 m deep, its end standing out past the post
#   - at each post a brace 0.13 m thick each way, from 0.75 m below the plate to 0.7 m along it
#   - the roof falls a foot in two, of boards on rafters 0.7 m apart, and stands out 0.5 m at its foot
#   - the rail is one timber let in between the posts, 0.12 m high; the deck is of boards, grey where it is walked on
# There it leans on the rock; here, free on all sides, the same slope falls both ways from a ridge. The deck is 3.1 m
# up, as rock castles had theirs: the sockets for such posts are still to be seen cut in the stone.
#
# X to the right as you stand before the ladder, Y up, Z out of the ladder's side (see kit/house).
#
# Blender -b --factory-startup -P models/rocklookout.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402
from mathutils import Vector  # noqa: E402

AT, POST, SUNK, DECK = 1.4, 0.2, 0.9, 3.18
PLATE = DECK + 2.15
OVER, RIDGE = 0.5, PLATE + 0.95
STAIN, DARK, RED = '#83452c', '#673523', '#95533a'
BOARDS = ['#9c8b76', '#8f7f6c', '#a89781']
ROOF = ['#7b5340', '#6c4838', '#876050']
SIDES = ((-1, -1), (1, -1), (1, 1), (-1, 1))
ROUND = (('x', -1), ('x', 1), ('z', -1), ('z', 1))

start()
house = House()


def along(axis, side, u, y):
    """A point `u` along the side of the frame that runs along `axis`, at the height `y`."""
    return (u, y, side * AT) if axis == 'x' else (side * AT, y, u)


# The posts, from the rock to the plate.
for k, (x, z) in enumerate(SIDES):
    house.beam((x * AT, -SUNK, z * AT), (x * AT, PLATE + 0.02, z * AT), POST, POST, toned(STAIN, 0.95 + 0.04 * k), up=(0, 0, 1))
# Under the deck: two bearers across and three joists on them, their ends standing out past the posts.
for z in (-1, 1):
    house.beam((-AT - 0.26, DECK - 0.27, z * (AT - 0.02)), (AT + 0.26, DECK - 0.27, z * (AT - 0.02)), 0.13, 0.19, DARK)
for k in range(4):
    x = -1.02 + 0.68 * k
    house.beam((x, DECK - 0.12, -AT - 0.2), (x, DECK - 0.12, AT + 0.2), 0.1, 0.12, toned(DARK, 0.94 + 0.05 * (k % 2)))
house.deck((-AT - 0.22, DECK, -AT - 0.22), (AT + 0.22, DECK, AT + 0.22), BOARDS, 13, thick=0.055, gap=0.022)
# The braces: long ones under the deck on the two open sides and the outer, shorter ones under the plate.
for axis, side in ROUND:
    for end in (-1, 1):
        if (axis, side) != ('x', 1):
            house.beam(along(axis, side, end * (AT - 0.04), DECK - 1.25), along(axis, side, end * (AT - 0.92), DECK - 0.3), 0.11, 0.13, toned(STAIN, 0.93), up=(0, 1, 0))
        house.beam(along(axis, side, end * (AT - 0.04), PLATE - 0.78), along(axis, side, end * (AT - 0.72), PLATE - 0.04), 0.1, 0.13, toned(STAIN, 1.04), up=(0, 1, 0))
# The plates: along the eaves on top, across the gables let in between.
for side in (-1, 1):
    house.beam((-AT - 0.3, PLATE + 0.06, side * AT), (AT + 0.3, PLATE + 0.06, side * AT), 0.17, 0.19, RED)
    house.beam((side * AT, PLATE + 0.045, -AT + 0.06), (side * AT, PLATE + 0.045, AT - 0.06), 0.15, 0.15, toned(RED, 0.94))
    house.beam((side * AT, PLATE + 0.1, 0), (side * AT, RIDGE - 0.02, 0), 0.13, 0.13, STAIN, up=(0, 0, 1))
# The roof, its eaves over the ladder and over the outer side: boards on five pairs of rafters.
roof = house.gable_roof(AT * 2, AT * 2, PLATE + 0.25, RIDGE + 0.06, ROOF, 5, over=OVER, ends=0.4, axis='x', pieces=3, thick=0.035, step=0.022, under=toned(DARK, 1.05), edge=ROOF[1])
for k in range(5):
    x = -1.64 + 0.82 * k
    for side in (-1, 1):
        fall = (RIDGE - PLATE - 0.19) / AT
        house.beam((x, RIDGE - 0.005, side * 0.03), (x, RIDGE - 0.005 - fall * (AT + OVER - 0.06), side * (AT + OVER - 0.03)), 0.08, 0.11, toned(STAIN, 0.9 + 0.05 * (k % 3)))
house.ridge_cap(roof, ROOF[1], wide=0.17, thick=0.03, more=0.01)
# The rail round three sides, and a short piece of it each side of the ladder.
for y, high, deep in ((1.02, 0.12, 0.075), (0.54, 0.1, 0.045)):
    for axis, side in ROUND[:1] + ROUND[2:]:
        house.beam(along(axis, side, -AT + 0.07, DECK + y), along(axis, side, AT - 0.07, DECK + y), deep, high, RED if high > 0.1 else STAIN)
    for end in (-1, 1):
        house.beam((end * (AT - 0.07), DECK + y, AT), (end * 0.52, DECK + y, AT), deep, high, RED if high > 0.1 else STAIN)
for end in (-1, 1):
    house.beam((end * 0.52, DECK - 0.05, AT), (end * 0.52, DECK + 1.1, AT), 0.09, 0.09, STAIN, up=(0, 0, 1))
# The bench along the outer side.
house.box((-1.15, DECK + 0.42, -AT + 0.14), (1.15, DECK + 0.47, -AT + 0.48), toned(RED, 1.06), bevel=0.012)
for x in (-0.85, 0.85):
    house.box((x - 0.05, DECK - 0.02, -AT + 0.18), (x + 0.05, DECK + 0.43, -AT + 0.44), DARK)
# The ladder, its feet on the rock.
top, foot = Vector((0, DECK + 1.05, AT + 0.1)), Vector((0, -0.5, AT + 0.6))
for side in (-1, 1):
    across = Vector((side * 0.4, 0, 0))
    house.beam(top + across, foot + across, 0.055, 0.11, toned(STAIN, 1.05), up=(0, 0, 1))
for k in range(10):
    y = 0.22 + 0.3 * k
    at = foot + (top - foot) * ((y - foot.y) / (top.y - foot.y))
    house.beam(at - Vector((0.38, 0, 0)), at + Vector((0.38, 0, 0)), 0.075, 0.045, toned(BOARDS[k % 3], 0.9 + 0.1 * chance(k, 3.3)))
lookout = house.node('lookout')
bake_shade([lookout], reach=0.9, darkest=0.5)
darken_low(lookout, 0.0, 0.5, 0.12)

# From far off: the posts, the deck, the plates, the two slopes, the rail and the ladder as one thin board.
for x, z in SIDES:
    house.beam((x * AT, -SUNK, z * AT), (x * AT, PLATE + 0.1, z * AT), POST, POST, STAIN, up=(0, 0, 1))
house.box((-AT - 0.22, DECK - 0.3, -AT - 0.22), (AT + 0.22, DECK, AT + 0.22), DARK, top=BOARDS[0])
slant = math.hypot(AT, RIDGE - PLATE - 0.19)
for side in (-1, 1):
    fall = (RIDGE - PLATE - 0.19) / AT
    a, b = Vector((0, RIDGE + 0.12, 0)), Vector((0, RIDGE + 0.12 - fall * (AT + OVER), side * (AT + OVER)))
    w = Vector((AT + 0.4, 0, 0))
    down = Vector((0, -0.13, 0))
    house.loft([[a - w, b - w, b - w + down, a - w + down], [a + w, b + w, b + w + down, a + w + down]], ROOF[0])
for axis, side in ROUND[:1] + ROUND[2:]:
    house.beam(along(axis, side, -AT, DECK + 1.0), along(axis, side, AT, DECK + 1.0), 0.07, 0.16, RED)
house.box((-1.15, DECK + 0.36, -AT + 0.14), (1.15, DECK + 0.47, -AT + 0.48), RED)
for x in (-0.85, 0.85):
    house.box((x - 0.07, DECK - 0.02, -AT + 0.18), (x + 0.07, DECK + 0.37, -AT + 0.44), DARK)
for side in (-1, 1):
    across = Vector((side * 0.4, 0, 0))
    house.beam(top + across, foot + across, 0.08, 0.12, STAIN, up=(0, 0, 1))
far = far_node(house, 'far')
seen_as([far], [lookout])

export('prop', __file__)
