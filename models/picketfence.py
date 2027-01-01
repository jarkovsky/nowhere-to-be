# A village picket fence, in pieces that the game sets end to end along the road side of a plot: sawn palings
# cut off square nailed to the road side of two rails, on square posts that stand behind them.
#
# Traced from the fence before the timbered cottage at Štěpanice (Úbislavice) in the foothills of the Giant
# Mountains, photographed in June 2012: commons.wikimedia.org/wiki/File:Štěpanice_(Úbislavice),_roubenka_za_plotem.jpg
# (one photograph, three-quarter from the road; the back is as such a fence is built). The posts every 2.4 m or so
# are as at Biskoupky: commons.wikimedia.org/wiki/File:Biskoupky,_plaňkový_plot.jpg. Taken from them, with the
# palings' 1.15 m as the measure (they reach the sills of the cottage's windows):
#   a paling     0.105 m wide and a little more between two, so four to a metre; 1.08 m long, its foot a hand off
#                the grass, its head sawn off square and never quite level; no two the same height or shade
#   the rails    two, 0.09 m high and 0.045 m through, 0.27 and 0.87 m off the ground, behind the palings
#   a post       0.11 m square behind the rails where two bays meet, a little lower than the palings, its head
#                cut to shed the rain
#   the gate     a leaf of five palings on two ledges and a brace from the foot of the hinge side up to the
#                latch, a hand higher off the ground than the fence, on two strap hinges
#   the stain    one dark brown coat over everything, posts and all, which the game gives: the timber is white
#                here
#
# The fence follows the ground: the game leans a bay along the slope, so that the rails run with the road and the
# palings stay upright. A paling is flat to the road and its back is drawn to a point behind its middle, thin to
# nothing at its edges, and so is a rail: a board's 24 mm does not show from a car, and a paling is six triangles
# where it would be twelve. The village's eight fences are in the fullest view the valley has.
#
#   bay      2.4 m of fence from its left end, as seen from the road, at the ground
#   short    half a bay, 1.2 m, to make up a length
#   gate     the leaf, in a gap of 1.2 m; `latch` is its ironwork
#   post     a post, at the left end of a bay or the right end of the last
# Far off, where a paling is thinner than a pixel, a length is one strip at the height of the rails, about half as high as
# the palings: as much of it as one sees of them against the grass between.
# In the file they stand as a run: a bay, the gate, a short bay, and the post at the start.
#
# Seen from the road: X to the right, Y up, Z out towards the road (see kit/house).
#
# Blender -b --factory-startup -P models/picketfence.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: A bay's length, and from the middle of one paling to the next.
BAY, PITCH = 2.4, 0.24
#: A paling: its width, its foot and its head off the ground, how far its head may be out of level, and how far its
#: face stands off the rails.
WIDE, FOOT, HEAD, ASLANT, FACE = 0.105, 0.07, 1.15, 0.016, 0.024
#: The rails: their middles off the ground, their height and how far through they are.
RAILS, RAIL_HIGH, RAIL_DEEP = (0.27, 0.87), 0.09, 0.045
#: A post: its side, its head, how far it goes into the ground.
POST, POST_HEAD, SUNK = 0.11, 1.04, 1.0
#: Timber before the game stains it, and the gate's iron.
WHITE, IRON = '#ffffff', '#2f2c29'


def paling(house, x, salt, foot=FOOT, head=HEAD):
    """A paling with its middle at `x`: flat to the road, its back drawn to a point that is let a hair into the
    rails."""
    head -= 0.022 * chance(salt, 3.1)
    lean = ASLANT * (chance(salt, 8.3) - 0.5)
    tone = toned(WHITE, 0.84 + 0.16 * chance(salt, 5.7))
    left, right = x - WIDE / 2, x + WIDE / 2
    a0, b0 = Vector((left, foot, FACE)), Vector((right, foot, FACE))
    a1, b1 = Vector((left, head - lean, FACE)), Vector((right, head + lean, FACE))
    back = Vector((x, (foot + head) / 2, -0.004))
    house.solid([
        ([a0, b0, b1, a1], tone),
        ([a0, a1, back], toned(tone, 0.86)),
        ([b1, b0, back], toned(tone, 0.86)),
        ([a1, b1, back], toned(tone, 1.05)),
        ([b0, a0, back], toned(tone, 0.7)),
    ])


def rail(house, x0, x1, height, tone, high=RAIL_HIGH, deep=RAIL_DEEP, face=0.0):
    """A rail from `x0` to `x1`: flat to the palings, its back drawn to a point behind its middle, so that it has no
    face underneath and is thin where it meets a post."""
    low, top = height - high / 2, height + high / 2
    a0, b0, b1, a1 = Vector((x0, low, face)), Vector((x1, low, face)), Vector((x1, top, face)), Vector((x0, top, face))
    back = Vector(((x0 + x1) / 2, height, face - deep))
    house.solid([
        ([a0, b0, b1, a1], tone),
        ([a1, b1, back], toned(tone, 1.08)),
        ([b0, a0, back], toned(tone, 0.8)),
        ([a0, a1, back], toned(tone, 0.9)),
        ([b1, b0, back], toned(tone, 0.9)),
    ])


def rails(house, x0, x1, salt):
    """The two rails of a run."""
    for k, height in enumerate(RAILS):
        rail(house, x0, x1, height, toned(WHITE, 0.78 + 0.08 * chance(salt, k, 1.3)))


def run(house, x0, length, salt):
    """Palings and rails from `x0` for `length`."""
    count = round(length / PITCH)
    for k in range(count):
        paling(house, x0 + PITCH * (k + 0.5), salt * 31 + k)
    rails(house, x0, x0 + length, salt)


def shaded(node):
    # Palings stand a hand apart: lit as boards in the open are, with only the ground's shade low down.
    bake_shade([node], reach=0.35, darkest=0.72)
    darken_low(node, 0.0, 0.3, 0.1)
    return node


def strip(near, x0, x1, at=0.0, low=0.36, high=0.92, tone=WHITE, painted=True):
    """The far shape of the piece `near`, whose origin is at `at`: a strip from `x0` to `x1`, three-sided."""
    plain = House()
    plain.loft([[Vector((x, y, z)) for y, z in ((low, FACE), (high, FACE), ((low + high) / 2, -0.05))] for x in (x0, x1)], tone)
    node = far_node(plain, 'far.' + near.name, origin=(at, 0, 0))
    seen_as([node], [near], painted=[node] if painted else ())


start()

house = House()
run(house, 0.0, BAY, 1)
strip(shaded(house.node('bay')), 0.0, BAY)

GATE = BAY
leaf = House()
for k in range(5):
    paling(leaf, GATE + 0.2 + 0.2 * k, 200 + k, foot=0.11, head=HEAD + 0.01)
for k, height in enumerate(RAILS):
    rail(leaf, GATE + 0.12, GATE + 1.08, height, toned(WHITE, 0.8), high=0.08, deep=0.04)
# The brace, from the foot of the hinge side up to the latch: what keeps the leaf from dropping.
leaf.beam((GATE + 0.17, RAILS[0] + 0.075, -0.02), (GATE + 1.03, RAILS[1] - 0.075, -0.02), 0.038, 0.075, toned(WHITE, 0.76), up=(0, 0, 1), soft=False)
strip(shaded(leaf.node('gate', origin=(GATE, 0, 0))), GATE + 0.12, GATE + 0.98, GATE)
iron = House()
for height in RAILS:
    iron.box((GATE + 0.035, height - 0.02, FACE), (GATE + 0.34, height + 0.02, FACE + 0.008), IRON)
iron.box((GATE + 0.98, RAILS[1] - 0.017, FACE), (GATE + 1.165, RAILS[1] + 0.017, FACE + 0.012), IRON)
latch = iron.node('latch', origin=(GATE, 0, 0))
bake_shade([latch], reach=0.3, darkest=0.8)
strip(latch, GATE + 0.98, GATE + 1.165, GATE, RAILS[1] - 0.03, RAILS[1] + 0.03, IRON, False)

SHORT = GATE + BAY / 2
half = House()
run(half, SHORT, BAY / 2, 2)
strip(shaded(half.node('short', origin=(SHORT, 0, 0))), SHORT, SHORT + BAY / 2, SHORT)

stake = House()
h, back = POST / 2, -RAIL_DEEP - POST
tone = toned(WHITE, 0.74)
stake.solid([
    ([Vector((-h, -SUNK, back)), Vector((h, -SUNK, back)), Vector((h, -SUNK, -RAIL_DEEP)), Vector((-h, -SUNK, -RAIL_DEEP))], tone),
    ([Vector((-h, -SUNK, -RAIL_DEEP)), Vector((h, -SUNK, -RAIL_DEEP)), Vector((h, POST_HEAD, -RAIL_DEEP)), Vector((-h, POST_HEAD, -RAIL_DEEP))], tone),
    ([Vector((-h, -SUNK, back)), Vector((-h, POST_HEAD - 0.04, back)), Vector((h, POST_HEAD - 0.04, back)), Vector((h, -SUNK, back))], toned(tone, 0.9)),
    ([Vector((-h, -SUNK, back)), Vector((-h, -SUNK, -RAIL_DEEP)), Vector((-h, POST_HEAD, -RAIL_DEEP)), Vector((-h, POST_HEAD - 0.04, back))], toned(tone, 0.94)),
    ([Vector((h, -SUNK, back)), Vector((h, POST_HEAD - 0.04, back)), Vector((h, POST_HEAD, -RAIL_DEEP)), Vector((h, -SUNK, -RAIL_DEEP))], toned(tone, 0.94)),
    # The head, cut to fall to the back.
    ([Vector((-h, POST_HEAD, -RAIL_DEEP)), Vector((h, POST_HEAD, -RAIL_DEEP)), Vector((h, POST_HEAD - 0.04, back)), Vector((-h, POST_HEAD - 0.04, back))], toned(tone, 1.2)),
])
post = stake.node('post')
bake_shade([post], reach=0.35, darkest=0.72)
darken_low(post, 0.0, 0.25, 0.14)
export('prop', __file__)
