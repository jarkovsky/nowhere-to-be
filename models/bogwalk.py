# The boardwalk out over the bog, in pieces the code lays along its line: silvered planks with a kerb of split poles down
# either side, the trestles it stands on, the lookout at its end with a rail of round poles, and the post and the pole of
# that rail for themselves, which the steep banks beside the forest's ways have too.
#
# Traced from the boardwalk to the lookout over the Jezerní slať in the Šumava (photographs "Jezerní Slať (05)", "(08)"
# and the one of the walk itself on Wikimedia Commons). What was measured from them, the rail being 1 m high:
#   the planks    0.14 m wide with gaps of 1 cm, grey, here and there a newer one
#   the kerb      a split pole of 0.09 m on each edge
#   the lookout   a level floor wider than the walk, railed on three sides, the rail running back along the walk for two
#                 posts on either side
#   the rail      posts of 0.13 m every 1.9 m, a round pole of 0.14 m lying on their heads, another between them half way up
# The walk is 1.3 m wide and not 1.6: the line it follows has no more room. The bench is the plain one of the same trail.
#
#   walk          0.6 m of it along Z, its top at the origin's height
#   trestle       a pair of piles with a beam across, the planks' top at the origin's height, 1.9 m down into the bog
#   lookout       4.4 m square, its top at the origin's height, the walk coming in from -Z; piles as long
#   post          one post of the rail, the ground at the origin's height
#   pole          2.4 m of pole along X, the origin in its middle, to be stretched to the next post
#   far.*         each from far off
#
# Blender -b --factory-startup -P models/bogwalk.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.forest import log as peeled  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PLANKS, FRESH = ['#a3998a', '#ada292', '#988e80', '#b2a590'], '#c0a67c'
BEAM, PILE = '#6f6352', ['#6a5d4c', '#75685a']
POLES, END = ['#8f8374', '#9a8d7c', '#857969'], '#bba98c'
HALF, THICK, DOWN = 0.65, 0.045, -1.9
SIDE, RAIL, MID = 2.2, 1.02, 0.55


def log(house, a, b, radius, *salt, **how):
    peeled(house, a, b, radius, POLES, END, *salt, **how)


def planks(house, x0, x1, z0, count, salt, ups):
    """`count` planks across from `z0` on, at the heights `ups` in turn: no two that can come to lie over each other are level."""
    for k in range(count):
        a = z0 + k * 0.15 + 0.005
        up = ups[k % len(ups)]
        tone = FRESH if chance(k, salt, 3) < 0.07 else PLANKS[int(chance(k, salt, 5) * 4)]
        house.box((x0 - 0.02 * chance(k, salt, 6), up - THICK, a), (x1 + 0.02 * chance(k, salt, 7), up, a + 0.14), toned(tone, 0.95 + 0.1 * chance(k, salt, 8)))


start()
near, far = {}, {}

house, simple = House(), House()
planks(house, -HALF, HALF, -0.3, 4, 3, (0.0, 0.009, -0.006, 0.012))
for s in (-1, 1):
    house.box((s * 0.45 - 0.05, -0.17, -0.305), (s * 0.45 + 0.05, -THICK + 0.002, 0.305), BEAM)
    log(house, (s * (HALF - 0.06), 0.045, -0.31), (s * (HALF - 0.06), 0.045, 0.31), 0.05, s, 1, sides=6, thin=0.88)
simple.box((-HALF, -0.05, -0.3), (HALF, 0.0, 0.3), PLANKS[0])
for s in (-1, 1):
    simple.box((s * (HALF - 0.06) - 0.045, -0.16, -0.3), (s * (HALF - 0.06) + 0.045, 0.09, 0.3), POLES[0])
near['walk'], far['walk'] = house, simple

house, simple = House(), House()
for s in (-1, 1):
    log(house, (s * 0.52, DOWN, 0), (s * 0.5, -0.2, 0), 0.075, s, 2, sides=6)
    simple.box((s * 0.51 - 0.065, DOWN, -0.065), (s * 0.51 + 0.065, -0.2, 0.065), PILE[0])
for h in (house, simple):
    h.box((-0.66, -0.3, -0.075), (0.66, -0.172, 0.075), BEAM)
near['trestle'], far['trestle'] = house, simple

# --- The lookout.
house, simple = House(), House()
planks(house, -SIDE, SIDE, -SIDE + 0.02, 29, 11, (0.0045, -0.0095, 0.016))
for k, x in enumerate((-1.9, -0.95, 0.0, 0.95, 1.9)):
    house.box((x - 0.06, -0.2, -SIDE + 0.06), (x + 0.06, -THICK + 0.002, SIDE - 0.03), toned(BEAM, 0.95 + 0.03 * k))
for z in (-1.8, 0.0, 1.8):
    house.box((-SIDE + 0.03, -0.34, z - 0.07), (SIDE - 0.03, -0.198, z + 0.07), BEAM)
    for x in (-1.85, 0.0, 1.85):
        log(house, (x, DOWN, z), (x, -0.338, z), 0.09, x, z, sides=6)
house.box((-SIDE - 0.02, -0.19, SIDE - 0.02), (SIDE + 0.02, 0.03, SIDE + 0.03), PLANKS[1])
simple.box((-SIDE, -0.194, -SIDE), (SIDE, 0.005, SIDE), PLANKS[0])
for x in (-1.85, 0.0, 1.85):
    for z in (-1.8, 0.0, 1.8):
        simple.box((x - 0.08, DOWN, z - 0.08), (x + 0.08, -0.18, z + 0.08), PILE[0])
EDGE = SIDE - 0.1
POSTS = [(-EDGE, -EDGE), (-EDGE, 0), (-EDGE, EDGE), (0, EDGE), (EDGE, EDGE), (EDGE, 0), (EDGE, -EDGE)]
IN = HALF + 0.1
LINES = [POSTS, [(-EDGE, -EDGE), (-IN, -EDGE), (-IN, -EDGE - 1.7)], [(EDGE, -EDGE), (IN, -EDGE), (IN, -EDGE - 1.7)]]
done = set()
for n, line in enumerate(LINES):
    for k, (x, z) in enumerate(line):
        if (x, z) in done:
            continue
        done.add((x, z))
        low = -0.15 if z > -EDGE - 1 else -0.9
        log(house, (x, low, z), (x, RAIL - 0.05, z), 0.066, n, k, sides=7, thin=1)
        simple.box((x - 0.06, low, z - 0.06), (x + 0.06, RAIL, z + 0.06), POLES[0])
RUNS = [((-EDGE, -EDGE), (-EDGE, EDGE)), ((-EDGE, EDGE), (EDGE, EDGE)), ((EDGE, EDGE), (EDGE, -EDGE)), ((-EDGE, -EDGE), (-IN, -EDGE)), ((EDGE, -EDGE), (IN, -EDGE)),
        ((-IN, -EDGE), (-IN, -EDGE - 1.7)), ((IN, -EDGE), (IN, -EDGE - 1.7))]
LEVEL = (0, 1, 2, 1, 1, 0, 0)      # where two of them meet, one lies a little higher
for k, (a, b) in enumerate(RUNS):
    a, b = Vector((a[0], 0, a[1])), Vector((b[0], 0, b[1]))
    along = (b - a).normalized()
    for h, r, past in ((RAIL + 0.01 + 0.014 * LEVEL[k], 0.07, 0.1), (MID + 0.012 * LEVEL[k], 0.05, -0.02)):
        up = Vector((0, h, 0))
        log(house, a - along * past + up, b + along * past + up, r, k, h, sides=7)
        simple.beam(a - along * past + up, b + along * past + up, r * 1.8, r * 1.8, POLES[1], soft=False)
# The bench, its back to the walk.
for h in (house, simple):
    h.box((-0.85, 0.42, 0.62), (0.85, 0.48, 0.98), FRESH)
    for s in (-1, 1):
        h.box((s * 0.6 - 0.13, -0.02, 0.68), (s * 0.6 + 0.13, 0.425, 0.92), POLES[1])
near['lookout'], far['lookout'] = house, simple

# --- The rail's own pieces.
house, simple = House(), House()
log(house, (0, -0.5, 0), (0, RAIL - 0.04, 0), 0.068, 31, sides=7, thin=1)
simple.box((-0.06, -0.5, -0.06), (0.06, RAIL - 0.04, 0.06), POLES[0])
near['post'], far['post'] = house, simple
house, simple = House(), House()
log(house, (-1.26, 0, 0), (1.26, 0.012, 0), 0.068, 33, sides=7, thin=0.9)
simple.box((-1.26, -0.058, -0.058), (1.26, 0.058, 0.058), POLES[1])
near['pole'], far['pole'] = house, simple

nodes = {name: house.node(name) for name, house in near.items()}
bake_shade(list(nodes.values()), reach=0.7, darkest=0.55)
for name, simple in far.items():
    seen_as([far_node(simple, f'far.{name}')], [nodes[name]])
export('prop', __file__)
