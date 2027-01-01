# What stands on the wall of the last house of a row, where no neighbour hides it: the covered stair of a gabled house in the
# courtyard behind Bryggen, the old German wharf in Bergen, up along the wall to a door on the first floor, and the windows
# that such a wall has. Photograph (Wikimedia Commons, kept while it was drawn in .probe/refs/bergen): "stredet" (Bryggestredet
# seen south from Bredsgården; "_stair" is cut out of it), and "waterfront" for the wall.
#
# What was taken from it, in metres, told at seven tenths as the houses are (models/wharfhouse.py), but for the headroom:
#   the stair    steep, a dozen open treads of bare grey planks between two strings, its foot at the near end of the wall
#   its side     a close railing of upright boards in the red of the house, as high as a man's hip, on posts
#   its roof     red tiles in a slope that runs down with the stair from under the roof over the landing to a man's height,
#                with a broad board along its outer edge
#   the landing  two strides long, railed with the same boards, under a roof of its own that leans on the wall and falls
#                outward; the cheek between the two roofs is boarded
#   the windows  the wall's own: two leaves of three panes under a drip board
# What is not Bryggen's: the door at the foot of the wall under the landing, which their stair hides, and its lamp;
# the boards under the treads.
#
#   walls, roof   white: the game paints them as the house they stand on (see kit/port)
#   stair         all the rest
# Its back is the wall's face, 8.6 m long with its middle at 0; the stair goes up from -X to +X.
#
# X to the right as you stand before the wall, Y up, Z out of the wall (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import lantern  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Place, toned  # noqa: E402
from kit.port import BOARDS, IRON, STEP, TILES, UNDER, no_darker, sash, window  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

WHITE, DOOR, PLANK = '#f2efe6', '#4a5a52', ['#8b8377', '#7d766b', '#958d80']
#: The stair: where its foot and its head are along the wall, how high the landing is and where it ends, and how far out it reaches.
FOOT, HEAD, LAND, END, OUT = -3.25, 0.3, 3.25, 2.15, 1.3
STEEP = LAND / (HEAD - FOOT)
TREADS = 12
RAIL = 0.92
#: The roof over the stair: how high it is at its head, and where it ends. The one over the landing: at the wall and at its eaves.
COVER, LOW_END = 5.2, -2.95
LEAN, EAVE, REACH = 5.9, 5.27, 1.62

wall = Place((0, 0, 0), (1, 0, 0))
side = wall.moved(0, 0, OUT)


def rise(x):
    """How high the stair is at `x`."""
    return STEEP * (x - FOOT)


start()
house, boards, cover = House(), House(), House()

# --- The stair: its strings, the treads, the landing ----------------------------------------------------------------------
for z in (0.14, OUT - 0.06):
    house.beam((FOOT - 0.05, -0.05, z), (HEAD + 0.03, LAND - 0.13, z), 0.06, 0.24, PLANK[1])
# Boarded underneath, so that the wall is not seen through it.
house.beam((FOOT + 0.06, -0.1, OUT / 2 + 0.04), (HEAD + 0.03, LAND - 0.24, OUT / 2 + 0.04), OUT - 0.24, 0.03, PLANK[0], up=(0, 1, 0))
for k in range(1, TREADS + 1):
    x, y = FOOT + (HEAD - FOOT) * k / (TREADS + 1), LAND * k / (TREADS + 1)
    house.box((x - 0.15, y - 0.045, 0.18), (x + 0.13, y, OUT - 0.1), PLANK[k % 3], soft=True)
house.deck((HEAD - 0.02, LAND, 0.02), (END, LAND, OUT + 0.02), PLANK, 5, thick=0.14)

# --- Its side: close boards on posts, and a hand rail over them --------------------------------------------------------------
LIFT = 0.12
for x0, x1, height in ((FOOT + 0.1, HEAD - 0.07, rise), (HEAD + 0.07, END - 0.07, lambda x: LAND)):
    boards.plate(side, [(x0, height(x0) + LIFT), (x1, height(x1) + LIFT), (x1, height(x1) + RAIL), (x0, height(x0) + RAIL)], -0.025, 0.02, BOARDS[1])
    count = max(2, round((x1 - x0) / 0.3))
    for k in range(count):
        x = x0 + (x1 - x0) * (k + 0.5) / count
        boards.bar(side(x, height(x) + LIFT + 0.03, 0.02), side(x, height(x) + RAIL - 0.03, 0.02), side.out, 0.2, 0.035, BOARDS[k % 3])
    boards.beam(side(x0 - 0.04, height(x0 - 0.04) + RAIL + 0.03), side(x1 + 0.04, height(x1 + 0.04) + RAIL + 0.03), 0.13, 0.07, BOARDS[0])
boards.plate(Place((END, 0, OUT), (0, 0, -1)), [(0.08, LAND + LIFT), (OUT, LAND + LIFT), (OUT, LAND + RAIL), (0.08, LAND + RAIL)], -0.03, 0.02, BOARDS[2])
# The posts: two carry the landing and its roof, one the low end of the stair's.
outer = lambda z: LEAN + (EAVE - LEAN) * z / REACH  # noqa: E731
for x, top in ((LOW_END + 0.12, COVER - STEEP * (HEAD - LOW_END - 0.12) + 0.02), (HEAD, outer(OUT) + 0.03), (END, outer(OUT) + 0.03)):
    boards.box((x - 0.07, -0.4, OUT - 0.08), (x + 0.07, top, OUT + 0.072), BOARDS[0], soft=True)
for x in (HEAD, END):
    boards.beam((x, LAND - 1.0, 0.02), (x, LAND - 0.16, OUT - 0.12), 0.09, 0.1, BOARDS[1])
boards.box((HEAD - 0.1, LAND - 0.3, OUT - 0.05), (END + 0.1, LAND - 0.13, OUT + 0.045), BOARDS[0])

# --- The two roofs, and the boarded cheek between them ------------------------------------------------------------------------
run = HEAD - LOW_END
down = Vector((-1, -STEEP, 0)).normalized()
cover.slope((HEAD + 0.04, COVER, 0.02), (0, 0, 1), down, OUT + 0.16, run / -down.x, TILES, 7, pieces=2, thick=0.07, step=0.04, under=UNDER, salt=3)
fall = Vector((0, EAVE - LEAN, REACH))
cover.slope((HEAD - 0.16, LEAN, 0.0), (1, 0, 0), fall, END - HEAD + 0.36, fall.length, TILES, 3, pieces=2, thick=0.07, step=0.04, under=UNDER, salt=8)
edge = wall.moved(0, 0, OUT + 0.19)
boards.plate(edge, [(LOW_END - 0.05, COVER - STEEP * (run + 0.05) - 0.06), (HEAD - 0.1, COVER - STEEP * 0.1 - 0.06), (HEAD - 0.1, COVER - STEEP * 0.1 + 0.2),
                    (LOW_END - 0.05, COVER - STEEP * (run + 0.05) + 0.2)], 0.0, 0.05, BOARDS[0])
for x in (HEAD - 0.185, END + 0.215):
    boards.beam((x, LEAN + 0.02, 0.02), (x, EAVE + 0.01, REACH + 0.02), 0.05, 0.2, BOARDS[0])


def cheek(to):
    """Boards up what is open between the stair's roof and the landing's."""
    to.loft([[Vector((x, y, z)) for z, y in ((0.0, COVER - 0.05), (OUT + 0.02, COVER - 0.05), (OUT + 0.02, outer(OUT) + 0.01), (0.0, LEAN + 0.01))]
             for x in (HEAD + 0.05, HEAD + 0.1)], BOARDS[1])


cheek(boards)

# --- The doors: to the landing, and the one under it with its lamp ----------------------------------------------------------------
sash(house, wall, 1.3, LAND + 1.0, 0.86, 1.92, DOOR, WHITE, bars=(0, 0), casing=0.09)
sash(house, wall, 1.25, 1.3, 1.1, 2.0, DOOR, WHITE, bars=(0, 0), casing=0.09)
for x, y in ((1.3, LAND + 0.98), (1.25, 1.3)):
    house.bar(wall(x, y - 0.92, 0.065), wall(x, y + 0.92, 0.065), wall.out, 0.03, 0.015, toned(DOOR, 0.75))
house.box((0.55, -0.6, 0.0), (1.95, 0.2, 0.5), STEP, bevel=0.03)
lantern(house, wall, 2.2, 2.2, IRON)

# --- The windows -----------------------------------------------------------------------------------------------------------------
LOW, HIGH, TALL = 4.35, 6.75, (0.84, 1.24)
LIGHTS = ((-2.45, LOW, PANES[0]), (3.3, LOW, PANES[2]), (-2.45, HIGH, PANES[3]), (-0.75, HIGH, DARK), (3.3, HIGH, PANES[1]), (3.3, 1.75, PANES[0]))
for u, v, glass in LIGHTS:
    window(house, boards, wall, u, v, *TALL, glass, WHITE, BOARDS[1])

painted, sheets, body = boards.node('walls'), cover.node('roof'), house.node('stair')
bake_shade([painted, sheets, body], reach=0.9, darkest=0.5)
for node in (painted, body):
    darken_low(node, 0.0, 1.5, 0.09)

# --- From far away: the strings and the treads as one slope of planks, the boards of its side, the roofs, the frames ----------------
simple = House()
simple.plate(side, [(FOOT + 0.08, rise(FOOT + 0.08) + LIFT), (HEAD, LAND + LIFT), (HEAD, LAND - 0.3), (END, LAND - 0.3), (END, LAND + RAIL + 0.06), (HEAD, LAND + RAIL + 0.06),
                    (FOOT + 0.08, rise(FOOT + 0.08) + RAIL + 0.06)],
             -0.03, 0.05, BOARDS[1], 180)
simple.box((END - 0.03, LAND - 0.13, 0.0), (END + 0.03, LAND + RAIL, OUT), BOARDS[2])
for x, top in ((LOW_END + 0.12, COVER - STEEP * (HEAD - LOW_END - 0.12)), (HEAD, outer(OUT)), (END, outer(OUT))):
    simple.box((x - 0.075, -0.4, OUT - 0.08), (x + 0.075, top, OUT + 0.06), BOARDS[0])
simple.plate(edge, [(LOW_END - 0.05, COVER - STEEP * (run + 0.05) - 0.06), (HEAD - 0.1, COVER - STEEP * 0.1 - 0.06), (HEAD - 0.1, COVER - STEEP * 0.1 + 0.2),
                    (LOW_END - 0.05, COVER - STEEP * (run + 0.05) + 0.2)], 0.0, 0.05, BOARDS[0], 180)
cheek(simple)
plain = far_node(simple, 'far.walls')
simple.slope((HEAD + 0.04, COVER, 0.02), (0, 0, 1), down, OUT + 0.16, run / -down.x, [TILES[2]], 1, pieces=1, thick=0.09, step=0, under=UNDER)
simple.slope((HEAD - 0.2, LEAN, 0.0), (1, 0, 0), fall, END - HEAD + 0.44, fall.length, [TILES[2]], 1, pieces=1, thick=0.09, step=0, under=UNDER)
over = far_node(simple, 'far.roof')
simple.loft([[Vector((FOOT, -0.05, z)), Vector((FOOT + 0.25, -0.05, z)), Vector((HEAD, LAND - 0.14, z)), Vector((END - 0.02, LAND - 0.14, z)), Vector((END - 0.02, LAND, z)),
              Vector((HEAD - 0.02, LAND, z))] for z in (0.14, OUT - 0.04)], PLANK[1], 180)
for u, v, _ in LIGHTS:
    simple.box((u - 0.52, v - 0.7, -0.02), (u + 0.52, v + 0.74, 0.08), WHITE)
simple.box((0.78, LAND, -0.02), (1.82, LAND + 2.05, 0.08), DOOR)
simple.box((0.61, 0.2, -0.02), (1.89, 2.39, 0.08), DOOR)
simple.box((0.55, -0.6, 0.0), (1.95, 0.2, 0.5), STEP)
seen_as([plain, over, far_node(simple, 'far')], [painted, sheets, body], painted=[plain, over])
no_darker([over, plain])

export('prop', __file__)
