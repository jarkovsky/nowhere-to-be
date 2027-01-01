# The walls of a house on the day its ground floor is half up.
#
# Traced from a house of big white blocks on a new estate at Efferen near Cologne, photographed in September 2020: blocks a metre
# long and 60 cm high on a narrow first course and a grey plinth, every window open to the sky so far, the walls'
# ends standing in steps of whole blocks, the long low hole under each window for its heater, and inside it
# the small post crane two people lay the blocks with, one on its hook, and their trestle.
#
# 11 m long and 9.5 m deep round the origin, its front to +Z, its floor 0.3 m up, its walls 2.85 m at the highest.
#
#   walls   the plinth, the walls so far and what stands in them
#
# Blender -b --factory-startup -P models/blockwalls.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, chance, toned, walls  # noqa: E402
from kit.site import block_wall, tube  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WHITE, CONCRETE, PALE, BLUE = '#e9e6df', '#b4b1a8', '#c6c2b7', '#5f9fc4'
TONES = [WHITE, toned(WHITE, 0.84), toned(WHITE, 1.05), toned(WHITE, 0.92)]
ZINC, DARK, GREEN, PLANK, RED, TUB = '#a8adb0', '#3d4347', '#3f7d5f', '#b48c55', '#c2483a', '#4d5459'
W, D = 11.0, 9.5
ROWS = [0.3, 0.48, 1.05, 1.65, 2.25, 2.85]
start()
sides = walls(W, D)
inside = walls(W, D - 0.6)
def steps(*marks):
    """How high a wall is so far: each mark is (how far along it ends, its height)."""
    return lambda u: next((high for end, high in marks if u < end), marks[-1][1])


SILL, TOP = ROWS[2], ROWS[5]
house_walls = {
    # Left to right as seen from outside.
    'front': ([(-3.8, SILL, -1.9, TOP, None), (-0.5, ROWS[0], 0.75, TOP, None), (2.1, SILL, 4.0, TOP, None)], steps((-3.9, TOP), (1.2, 2.25), (4.1, TOP), (9, TOP))),
    'right': ([(-0.85, SILL, 0.85, TOP, None)], steps((-1.2, TOP), (2.2, 2.25), (3.2, 1.65), (9, 2.25))),
    'back': ([(-1.9, ROWS[0], 2.0, TOP, None)], steps((-4.4, 2.25), (-2.4, 1.65), (2.5, 1.05), (3.5, 1.65), (9, 2.25))),
    'left': ([(-0.85, SILL, 0.85, TOP, None)], steps((-2.6, 1.65), (-0.8, 2.25), (9, TOP))),
}


def walls_of(house, tones):
    """The plinth and the walls so far; from far off in one tone."""
    house.box((-W / 2 - 0.06, -0.15, -D / 2 - 0.06), (W / 2 + 0.06, 0.3, D / 2 + 0.06), CONCRETE, top=PALE)
    # Blue boards against the plinth at one corner, where the heat would go out.
    house.box((0.6, -0.05, 0.05), (W / 2 + 0.05, 0.27, 0.13), BLUE, sides['front'])
    house.box((-D / 2 - 0.05, -0.05, 0.05), (0.8, 0.27, 0.13), BLUE, sides['right'])
    for k, (name, (holes, top)) in enumerate(house_walls.items()):
        half = W / 2 if name in ('front', 'back') else (D - 0.6) / 2
        place = sides[name] if name in ('front', 'back') else inside[name]
        block_wall(house, place, half, ROWS, tones, holes, top, long=1.0, seed=k)
        # The grey panel in the hole for the heater, under each window.
        for a, foot, b, _, _ in holes:
            if foot == SILL:
                house.box((a + 0.22, 0.36, -0.02), (b - 0.22, 0.9, 0.012), toned(CONCRETE, 1.05), place)
    # The first courses of a wall inside.
    block_wall(house, inside['front'].moved(0, 0, -4.1), W / 2 - 0.3, ROWS, tones, [(0.9, ROWS[0], 1.9, TOP, None)], steps((-2.0, 1.65), (-1.0, 1.05), (9, 0.48)), thick=0.18, seed=9)


house = House()
walls_of(house, TONES)

# --- The post crane inside, with a block on its hook -----------------------------------------------------------------------------------------------------
foot = Vector((2.2, 0.3, -2.3))
house.box(tuple(foot + Vector((-0.75, 0, -0.75))), tuple(foot + Vector((0.75, 0.12, 0.75))), TUB)
house.box(tuple(foot + Vector((-0.1, 0.1, -0.1))), tuple(foot + Vector((0.1, 4.0, 0.1))), ZINC)
head = foot + Vector((0, 4.1, 0))
way = Vector((-0.72, 0.0, 0.69)).normalized()
house.beam(head - way * 0.8, head + way * 3.6, 0.13, 0.22, ZINC, soft=False)
house.beam(foot + Vector((0, 3.1, 0)), head + way * 1.1, 0.07, 0.09, ZINC)
hook = head + way * 2.7
house.box(tuple(hook + Vector((-0.14, -0.42, -0.14))), tuple(hook + Vector((0.14, -0.1, 0.14))), BLUE)
tube(house, hook + Vector((0, -0.4, 0)), hook + Vector((0, -1.5, 0)), DARK, 0.02)
side = way.cross(Vector((0, 1, 0)))
house.beam(hook + Vector((0, -1.52, 0)) - way * 0.35, hook + Vector((0, -1.52, 0)) + way * 0.35, 0.34, 0.06, DARK)
house.beam(hook + Vector((0, -1.84, 0)) - way * 0.5, hook + Vector((0, -1.84, 0)) + way * 0.5, 0.3, 0.58, TONES[2], soft=False)
# Two trestles with a board across, a tub of mortar on the floor and blocks set down ready.
for x in (-3.9, -2.3):
    for z in (1.9, 2.5):
        tube(house, (x - 0.25, 0.3, z), (x, 1.15, z), RED, 0.03)
        tube(house, (x + 0.25, 0.3, z), (x, 1.15, z), RED, 0.03)
    house.beam((x, 1.15, 1.8), (x, 1.15, 2.6), 0.08, 0.08, RED)
house.box((-4.4, 1.18, 1.85), (-1.8, 1.24, 2.55), PLANK)
house.loft([[Vector((x * s - 0.6, y, z * s + 2.0)) for x, z in ((-0.55, -0.35), (0.55, -0.35), (0.55, 0.35), (-0.55, 0.35))] for s, y in ((0.8, 0.3), (1.0, 0.66))], TUB, ends=CONCRETE)
for k, (x, y, z) in enumerate(((3.6, 0.3, 1.6), (3.65, 0.9, 1.6), (3.6, 0.3, 2.05), (-4.3, 0.3, -1.6), (-4.3, 0.3, -2.05))):
    house.box((x - 0.5, y, z - 0.18), (x + 0.5, y + 0.58, z + 0.18), TONES[k % 4])
body = house.node('walls')
bake_shade([body], reach=0.9, darkest=0.55)

# --- From far off ------------------------------------------------------------------------------------------------------------------------------------
plain = House()
walls_of(plain, [WHITE])
plain.box(tuple(foot + Vector((-0.75, 0, -0.75))), tuple(foot + Vector((0.75, 0.12, 0.75))), TUB)
plain.pipe([foot, foot + Vector((0, 4.0, 0))], 0.12, ZINC, 3, 180)
plain.beam(head - way * 0.8, head + way * 3.6, 0.13, 0.22, ZINC)
plain.beam(hook + Vector((0, -1.84, 0)) - way * 0.5, hook + Vector((0, -1.84, 0)) + way * 0.5, 0.3, 0.62, WHITE)
plain.pipe([hook + Vector((0, 0.05, 0)), hook + Vector((0, -1.6, 0))], 0.04, DARK, 3, 180)
plain.box((-4.4, 1.14, 1.85), (-1.8, 1.24, 2.55), PLANK)
for x in (-3.9, -2.3):
    plain.box((x - 0.1, 0.28, 1.95), (x + 0.1, 1.16, 2.45), RED)
plain.box((-1.15, 0.3, 1.65), (-0.05, 0.66, 2.35), TUB, top=CONCRETE)
plain.box((3.1, 0.3, 1.42), (4.1, 0.88, 2.23), WHITE)
plain.box((3.15, 0.86, 1.42), (4.15, 1.48, 1.78), WHITE)
plain.box((-4.8, 0.3, -2.23), (-3.8, 0.88, -1.42), WHITE)
far = far_node(plain, 'far')
seen_as([far], [body])
not_too_dark([far])
export('landmark', __file__)
