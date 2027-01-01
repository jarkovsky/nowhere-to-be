# The boardwalk out over the bog, in pieces the code lays along its line: silvered planks with a kerb of split poles down
# either side and the trestles it stands on; and the post and the pole of the rail of its kind, which stands on the steep
# banks beside the forest's ways.
#
# Traced from the boardwalk to the lookout over the Jezerní slať in the Šumava (photographs "Jezerní Slať (05)", "(08)"
# and the one of the walk itself on Wikimedia Commons). What was measured from them, the rail being 1 m high:
#   the planks    0.14 m wide with gaps of 1 cm, grey, here and there a newer one
#   the kerb      a split pole of 0.09 m on each edge
#   the rail      posts of 0.13 m every 1.9 m, a round pole of 0.14 m lying on their heads, another between them half way up
# The walk is 1.3 m wide and not 1.6: the line it follows has no more room. The real
# one ends in a railed floor; here it runs up to the foot of a tower (see boglookout.py).
#
#   walk          0.6 m of it along Z, its top at the origin's height
#   trestle       a pair of piles with a beam across, the planks' top at the origin's height, 1.9 m down into the bog
#   post          one post of the rail, the ground at the origin's height
#   pole          2.4 m of pole along X, the origin in its middle, to be stretched to the next post
#   far.*         each from far off
#
# Blender -b --factory-startup -P models/bogwalk.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.forest import log as peeled  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PLANKS, FRESH = ['#a3998a', '#ada292', '#988e80', '#b2a590'], '#c0a67c'
BEAM, PILE = '#6f6352', ['#6a5d4c', '#75685a']
POLES, END = ['#8f8374', '#9a8d7c', '#857969'], '#bba98c'
HALF, THICK, DOWN = 0.65, 0.045, -1.9
RAIL = 1.02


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
    simple.box((s * (HALF - 0.06) - 0.045, -0.16, -0.295), (s * (HALF - 0.06) + 0.045, 0.09, 0.295), POLES[0])
near['walk'], far['walk'] = house, simple

house, simple = House(), House()
for s in (-1, 1):
    log(house, (s * 0.52, DOWN, 0), (s * 0.5, -0.2, 0), 0.075, s, 2, sides=6)
    simple.box((s * 0.51 - 0.065, DOWN, -0.065), (s * 0.51 + 0.065, -0.2, 0.065), PILE[0])
for h in (house, simple):
    h.box((-0.66, -0.3, -0.075), (0.66, -0.172, 0.075), BEAM)
near['trestle'], far['trestle'] = house, simple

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
