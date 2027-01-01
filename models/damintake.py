# The pipes that bring the water to the power station under the gorge's great dam: out of a block of concrete on the dam's
# face, down over their saddles and into the back wall of its hall (damstation.py).
#
# Traced from two in Norway: the pair of pipes above the power station at Hakavik and the one at Brattvåg.
#   https://commons.wikimedia.org/wiki/File:Hakavika_turbinrør_-_panoramio.jpg
#   https://commons.wikimedia.org/wiki/File:Brattvåg_Kraftverk_rørgate_1.jpg
# What the photographs give:
#   - the two lie side by side, a good pipe's width apart, and run into a block of plain concrete much wider than they are
#   - each is riveted from rings of plate, with a collar at every joint, thicker where it may slide
#   - on top of a pipe sits a round cover, as wide as half of it, on a collar of its own with bolts all round
#   - low piers of concrete hold it by its lower half
# The concrete is that of the walls by the dam over Brno (see kit/damworks).
#
# In the frame of the hall: about the middle of its plan, on its floor, X to the right as you stand before its front, Y up,
# Z out of it. The block is 12 m behind the hall, and as much over its floor.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.damworks import CONCRETE, COPING, DAMP, LIME, ran, streak  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, Place  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PIPE, PIPE_DARK = '#5a6f67', '#46574f'


#: How high the dam's face is over the hall's floor, `z` metres before its middle.
def slope(z):
    return 24.0 - (24.0 + z) / 0.72


def penstocks(distant):
    house = House()
    start_z, end_z, end_y = -16.5, -4.6, 6.5
    start_y = slope(start_z) + 0.45

    def along(t):
        return start_y + (end_y - start_y) * t, start_z + (end_z - start_z) * t

    # The block they come out of: on the face, its front leaning back, with a slab on it.
    top, z0, z1, x0, x1 = slope(-15.9) + 1.75, -17.4, -14.4, -7.9, 5.7
    foot = slope(z1) - 1.0
    front = Place((0, 0, z1), (1, 0, 0))
    house.loft([[Vector((x0, foot, z0)), Vector((x1, foot, z0)), Vector((x1, foot, z1 + 0.2)), Vector((x0, foot, z1 + 0.2))],
                [Vector((x0, top, z0)), Vector((x1, top, z0)), Vector((x1, top, z1)), Vector((x0, top, z1))]], CONCRETE[0], 20)
    house.box((x0 + 0.02, top - 0.01, z0 + 0.02), (x1 - 0.02, top + 0.22, z1 - 0.02), COPING)

    def face(u, y, proud):
        return front(u, y, proud + 0.2 * (top - y) / (top - foot))

    spots = ((-6.6, 2.4, 0.5, LIME), (-5.3, 1.5, 1.2, DAMP), (-1.9, 3.0, 0.9, DAMP), (-2.5, 2.2, 0.36, LIME), (1.9, 2.8, 0.4, LIME), (3.4, 2.2, 1.3, DAMP))
    for n, (u, long, wide, paint) in enumerate(spots):
        if not distant or wide > 0.45:
            streak(house, face, ran(u, top - 0.02, long, wide, n + 40, steps=2 if distant else 4), paint, 0.012 if paint == DAMP else 0.024)
    for x in (-3.9, 0.0):
        a, b = along(0.0), along(1.0)
        sides = 7 if distant else 12
        house.pipe([(x, *a), (x, *b)], 0.5, PIPE, sides)
        rings = ((0.19, 0.64, 0.05), (0.3, 0.57, 0.02), (0.42, 0.57, 0.01), (0.52, 0.66, 0.035), (0.62, 0.57, 0.02), (0.75, 0.57, 0.01), (0.87, 0.57, 0.01), (0.985, 0.72, 0.012))
        for t, radius, long in rings:
            if not distant or radius > 0.6:
                p, q = along(t - long / 2), along(t + long / 2)
                house.pipe([(x, *p), (x, *q)], radius, PIPE_DARK, sides)
        if not distant:
            # The cover on top of it, where a man can climb in, a third of the way down.
            way = Vector((0, b[0] - a[0], b[1] - a[1])).normalized()
            up = Vector((1, 0, 0)).cross(way)
            up = up if up.y > 0 else -up
            y, z = along(0.24)
            side = Vector((1, 0, 0))
            for low, high, radius in ((0.4, 0.6, 0.24), (0.6, 0.66, 0.32)):
                rings = [[Vector((x, y, z)) + up * h + (side * math.cos(t) + way * math.sin(t)) * radius for t in (math.pi * k / 4 for k in range(8))] for h in (low, high)]
                house.loft(rings, PIPE if high < 0.63 else PIPE_DARK, 40)
        # Its saddles: a pier out of the face with a collar that holds the pipe by its lower half.
        for t in (0.3, 0.62):
            y, z = along(t)
            low = slope(z) - 0.9
            house.loft([[Vector((x + sx * wide, h, z + sz * 0.34)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for h, wide in ((low, 0.95), (y - 0.05, 0.72))], CONCRETE[2], 20)
    return house


start()
nodes = []
for distant in (False, True):
    house = penstocks(distant)
    if distant:
        far = far_node(house, 'far')
        seen_as([far], nodes)
        not_too_dark([far])
    else:
        near = house.node('penstocks')
        bake_shade([near], floor=False, reach=1.2, darkest=0.5)
        nodes.append(near)

export('landmark', __file__)
