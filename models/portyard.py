# What stands about the houses of the port town, each a piece of its own that the game sets down against their walls: pots for
# lobsters, as they lie stacked on a quay of the North Sea coast, and the plants of the lanes of Bergen. Photographs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/bergen): "teiner" (Lobster traps, Björholmen, May 2025),
# "kno-13b" (the hydrangea that grows out over the lane), "kno-29" (the glazed tubs before a door).
#
# What was taken from them, in metres:
#   pot     a box of net 0.9 long, 0.48 wide and 0.44 high, its frame bound round with turquoise rope, one frame more across
#           its middle, and in the side of each half the ring the lobster goes in by
#   rose    a hydrangea a metre across and not quite as high: dark leaves, its round heads of pink blossom all over its top
#   tub     a blue glazed tub knee high, and in it a plant of long leaves that hang over
# They stand apart in the file, each about its own origin.
#
# X to the right, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

ROPE, NET, RING = '#4fb39a', '#3c6158', '#9fc9b4'
LEAVES, BLOOMS = ['#4d6e3a', '#44633a', '#58793f'], ['#cf5f8c', '#d97fa2', '#bd4f80']
GLAZE, SOIL, BLADES = '#3d6c9e', '#4b3a2c', ['#6d9148', '#5b8040', '#7ca052']
AT = {'pot': -1.4, 'rose': 0.0, 'tub': 1.4}

start()
house = House()

# --- The pot ----------------------------------------------------------------------------------------------------------------
X = AT['pot']
L, W, H = 0.45, 0.24, 0.44
house.box((X - L, 0.03, -W), (X + L, H, W), NET)
for x in (-L, 0, L):
    for a, b in (((-W, 0.03), (-W, H)), ((0.025 - W, H), (W - 0.025, H)), ((W, H), (W, 0.03))):
        house.beam((X + x, a[1], a[0]), (X + x, b[1], b[0]), 0.05, 0.05, ROPE, up=(1, 0, 0))
for y, z in ((0.03, -W), (0.03, W), (H, -W), (H, W)):
    house.beam((X - L - 0.04, y, z), (X + L + 0.04, y, z), 0.055, 0.055, ROPE)
for side in (-1, 1):
    for x in (-L / 2, L / 2):
        ring = [[Vector((X + x + math.cos(2 * math.pi * k / 7) * r, 0.24 + math.sin(2 * math.pi * k / 7) * r, side * (W + d))) for k in range(7)]
                for r, d in ((0.1, -0.01), (0.085, 0.02))]
        house.loft(ring, RING, 60, ends=toned(NET, 0.45))
pot = house.node('pot', (X, 0, 0))


# --- The hydrangea -----------------------------------------------------------------------------------------------------------
def leaves(to, sides):
    for k, (x, z, r, high) in enumerate(((0.0, 0.05, 0.5, 0.8), (-0.32, -0.08, 0.38, 0.62), (0.33, -0.05, 0.4, 0.68), (0.05, 0.3, 0.34, 0.55))):
        to.lathe((AT['rose'] + x, 0, z), [(r * 0.6, -0.08), (r, high * 0.35), (r * 0.9, high * 0.68), (r * 0.5, high * 0.93), (0.0, high)], LEAVES[k % 3], sides=sides,
                 crease=70, phase=k * 0.7)


leaves(house, 7)
HEADS = [(0.0, 0.85, 0.05), (0.26, 0.77, 0.24), (-0.24, 0.76, 0.22), (0.08, 0.62, 0.46), (-0.3, 0.5, 0.42), (0.42, 0.56, 0.32), (0.56, 0.6, -0.02), (-0.5, 0.57, 0.06),
         (-0.66, 0.34, 0.1), (0.68, 0.34, 0.14), (0.2, 0.36, 0.6), (-0.16, 0.34, 0.6), (0.28, 0.76, -0.22), (-0.24, 0.73, -0.25), (0.02, 0.6, -0.42), (-0.55, 0.45, -0.3), (0.58, 0.5, -0.34)]


def blossom(to, sides):
    for k, (x, y, z) in enumerate(HEADS):
        r = 0.1 + 0.035 * chance(k, 2.2)
        to.lathe((AT['rose'] + x, y, z), [(r * 0.5, -r * 0.6), (r, 0.0), (r * 0.7, r * 0.6), (0, r * 0.85)], BLOOMS[k % 3], sides=sides, crease=180, phase=k)


blossom(house, 5)
rose = house.node('rose', (AT['rose'], 0, 0))

# --- The tub -----------------------------------------------------------------------------------------------------------------
house.lathe((AT['tub'], 0, 0), [(0.15, 0.0), (0.24, 0.16), (0.26, 0.34), (0.22, 0.4), (0.25, 0.44), (0.21, 0.44), (0.2, 0.38, SOIL)], GLAZE, sides=9, crease=50)
for k in range(9):
    a = 2 * math.pi * k / 9 + 0.3
    way, side = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
    far, high = 0.3 + 0.12 * chance(k, 1), 0.38 + 0.25 * chance(k, 4)
    spine = [(0.04, 0.36, 0.03), (far * 0.45, 0.42 + high, 0.05), (far, 0.36 + high * 0.75, 0.008)]
    rings = []
    for d, y, w in spine:
        at = Vector((AT['tub'], y, 0)) + way * d
        rings.append([at - side * w, at + side * w, at + Vector((0, 0.03, 0))])
    house.loft(rings, BLADES[k % 3], 180)
tub = house.node('tub', (AT['tub'], 0, 0))

made = [pot, rose, tub]
for node in made:
    bake_shade([node], reach=0.5, darkest=0.5)

# --- From far away -------------------------------------------------------------------------------------------------------------
simple = House()
simple.box((X - L - 0.02, 0.01, -W - 0.02), (X + L + 0.02, H + 0.02, W + 0.02), ROPE)
seen_as([far_node(simple, 'far.pot', origin=(X, 0, 0))], [pot], reach=0.3, proud=0.1)
leaves(simple, 5)
for k, (x, y, z) in enumerate(HEADS):
    r = 0.11
    simple.lathe((AT['rose'] + x, y, z), [(r, -0.03), (0, r * 0.85)], BLOOMS[0], sides=3, phase=k)
far_node(simple, 'far.rose', origin=(AT['rose'], 0, 0))
simple.lathe((AT['tub'], 0, 0), [(0.15, 0.0), (0.26, 0.25), (0.24, 0.44)], GLAZE, sides=6)
simple.lathe((AT['tub'], 0, 0), [(0.1, 0.4), (0.3, 0.72), (0.0, 0.8)], BLADES[0], sides=6)
far_node(simple, 'far.tub', origin=(AT['tub'], 0, 0))

export('prop', __file__)
