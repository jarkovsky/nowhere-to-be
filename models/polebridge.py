# A footbridge of poles from a rock castle to the rock beside it: two long logs with split poles laid close across
# them, a rail of peeled poles down each side on posts that start under the walk, and a raking pole outside every
# other post to hold it upright.
#
# Traced from the bridge over the ditch to the gate of the castle of Pravda, by Louny:
#   https://commons.wikimedia.org/wiki/File:Pravda,_vstupní_lávka_(01).jpg    (along it, towards the gate)
#   https://commons.wikimedia.org/wiki/File:Pravda,_vstupní_lávka_(02).jpg    (from the side)
# What the photographs give, taking the rail as 1.05 m high:
#   - the walk is 1.5 m wide, of split poles 0.13 m thick, no two ending in one line, round side up and bark left on
#   - the two logs under it are 0.24 m thick and stand in by 0.25 m from its edges
#   - two rails on posts 2.4 m apart: posts and rails of peeled poles 0.08 m thick, the upper rail lying on the posts
#   - from a cross pole under the walk a brace rises outside to every other post
# There a trestle stands in the ditch in the middle; here, where a car can come by underneath, two raking struts
# from the rock on either side carry the logs in its place.
#
# It is 10.02 m long. Its origin is in the middle on top of the walk; it runs along Z, X is across it, Y up (see
# kit/house).
#
# Blender -b --factory-startup -P models/polebridge.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, HALF, BEAM = 10.02, 0.75, 0.5
COUNT = 72
BARK = ['#7a5c47', '#866750', '#6e5340', '#8f725a']
PEELED, LOG, OLD = '#a98a63', '#7d6249', '#94795a'
POSTS = [-4.7, -2.35, 0.0, 2.35, 4.7]

start()
house = House()


def pole(a, b, r, colour, sides=6, thin=0.85):
    """A round pole from `a` to `b`, a little thinner at its far end and bent a little in the middle."""
    middle = [(p + q) / 2 + 0.02 * (chance(a[0], b[2], n) - 0.5) for n, (p, q) in enumerate(zip(a, b))]
    house.pipe([a, middle, b], r, colour, sides)


# The two logs, and the split poles over them.
for side in (-1, 1):
    pole((side * BEAM, -0.25, -LONG / 2), (side * BEAM, -0.25, LONG / 2), 0.12, toned(LOG, 0.96 + 0.06 * side), 7)
each = LONG / COUNT
for k in range(COUNT):
    z = -LONG / 2 + each * (k + 0.5)
    left, right = HALF + 0.14 * (chance(k, 1.3) - 0.4), HALF + 0.14 * (chance(k, 2.9) - 0.4)
    skew = 0.03 * (chance(k, 7.1) - 0.5)
    # Every other one a hair lower, so that no two share a plane where they lap.
    low = -0.135 - 0.008 * (k % 2)
    house.bar((-left, low, z - skew), (right, low, z + skew), (0, 1, 0), each * 1.02, 0.128 + 0.016 * chance(k, 5.7), toned(BARK[int(chance(k, 9.1) * 4)], 0.94 + 0.12 * chance(k, 4.4)))
# The rails.
RAIL = HALF - 0.02
for side in (-1, 1):
    for n, z in enumerate(POSTS):
        pole((side * RAIL, -0.42, z), (side * (RAIL + 0.02), 1.03, z + 0.03 * (n % 2)), 0.042, toned(PEELED, 0.9 + 0.05 * (n % 3)), 6)
        if n % 2 == 0:
            pole((side * (RAIL + 0.52), -0.3, z + 0.1), (side * (RAIL + 0.03), 0.86, z + 0.1), 0.034, toned(OLD, 0.95), 5)
    for y, r in ((1.05, 0.042), (0.53, 0.034)):
        for a, b in ((-LONG / 2 + 0.1, 0.12), (-0.08, LONG / 2 - 0.1)):
            lift = 0.03 if a < -1 else 0.0
            pole((side * (RAIL + (0.0 if y > 1 else -0.06)), y + lift, a), (side * (RAIL + (0.0 if y > 1 else -0.06)), y - lift * 0.5, b), r, toned(PEELED, 1.04 if y > 1 else 0.94), 6)
# The cross poles the braces stand on.
for z in POSTS[::2]:
    pole((-RAIL - 0.62, -0.42, z + 0.1), (RAIL + 0.62, -0.42, z + 0.1), 0.05, LOG, 6)
# The struts under it, from the rock on either side, and the pole across their heads.
for end in (-1, 1):
    for side in (-1, 1):
        pole((side * (BEAM + 0.12), -2.35, end * 4.25), (side * BEAM, -0.3, end * 1.3), 0.085, toned(LOG, 1.08), 6)
    pole((-BEAM - 0.3, -0.4, end * 1.36), (BEAM + 0.3, -0.4, end * 1.36), 0.06, OLD, 6)
    pole((-BEAM - 0.1, -1.5, end * 2.82), (BEAM + 0.1, -1.5, end * 2.82), 0.05, OLD, 6)
bridge = house.node('bridge')
bake_shade([bridge], floor=False, reach=0.5, darkest=0.55)

# From far off: the walk with its logs as one slab, the rails with their posts, the struts.
house.box((-HALF - 0.03, -0.14, -LONG / 2), (HALF + 0.03, -0.01, LONG / 2), LOG, top=BARK[1])
house.box((-BEAM - 0.1, -0.35, -LONG / 2 + 0.01), (BEAM + 0.1, -0.13, LONG / 2 - 0.01), LOG)
for side in (-1, 1):
    for y in (1.05, 0.53):
        house.pipe([(side * RAIL, y, -LONG / 2 + 0.1), (side * RAIL, y, LONG / 2 - 0.1)], 0.055, PEELED, 3)
    for n, z in enumerate(POSTS):
        house.pipe([(side * RAIL, -0.3, z), (side * RAIL, 1.05, z)], 0.055, PEELED, 3)
        if n % 2 == 0:
            house.pipe([(side * (RAIL + 0.55), -0.4, z + 0.1), (side * RAIL, 0.86, z + 0.1)], 0.05, OLD, 3)
    for end in (-1, 1):
        house.pipe([(side * (BEAM + 0.12), -2.35, end * 4.25), (side * BEAM, -0.25, end * 1.3)], 0.1, LOG, 4)
far = far_node(house, 'far')
seen_as([far], [bridge])

export('prop', __file__)
