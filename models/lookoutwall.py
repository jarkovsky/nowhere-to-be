# The parapet round the gorge's lookout: a low wall of squared sandstone in three courses on a plinth course
# of long blocks, under a coping of long slabs with their upper edges cut away, in lengths that are laid end to
# end round the lookout's edge, and the heavier pier that such a wall ends in.
#
# Traced from the parapet of the stone road bridge over the Divoká Orlice at Zemská brána, in the Orlické hory:
#   https://commons.wikimedia.org/wiki/File:Zemská_brána_-_svodidlo.JPG  (its whole length, from the road)
# What it gives, taking the man leaning on it as 1.75 m tall:
#   - it is 1.05 m high and 0.55 m thick; the coping is 0.17 m of that and oversails the wall by a hand each side
#   - under the coping three courses of rock-faced blocks 0.2 m high and 0.3 to 0.55 m long, brown and ochre,
#     all of one stone, each standing out of pale joints two fingers wide with its edges rounded back to them
#   - under those a course of long blocks 0.3 m high that stands out a little, darker where the wet stays
#   - it ends in a pier a hand wider than the wall, of bigger blocks, that the coping runs out over
# Its top is level all round the lookout, so its foot goes 1.6 m down, to where the ground falls away under it.
# A length here is 2.54 m along its middle and its ends are cut aslant, so that fourteen of them make the arc
# of the lookout (10.2 m from its middle, a quarter of a radian each) with no gap between them. The face towards
# the drop, which nobody stands before, has longer blocks and fewer.
#
#   wall    a length, about the middle of its foot: X along it, Y up, +Z its face towards the lookout, which is
#           the shorter one. Its mirror image, end for end, is the next length, so that no two neighbours match
#   pier    the pier at an end, about the middle of its foot, the wall running off along its -X
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh
from mathutils import Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import TO_MODEL, House, chance, toned
from kit.lakestone import bond
from kit.works.base import bake_shade, darken_low

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

#: How long a length is along its middle, how far its ends are turned, half its thickness, and how far down it goes.
LONG, MITRE, HALF, DOWN = 2.543, 0.125, 0.275, -1.6
PLINTH, COURSE, WALL_TOP, TOP = 0.3, 0.2, 0.9, 1.07
BLOCKS = ['#a38a5f', '#a99166', '#9b8359', '#b0986c', '#a1865a']
JOINT, FOOT, COPING = '#bdb6a3', '#86755a', ['#8b8371', '#938b79']


def end(z):
    """How far from its middle a length ends at `z` through it: its ends are cut towards the lookout's middle."""
    return LONG / 2 - z * math.tan(MITRE)


def face(u, y, side, sunk=0.0):
    """A point of a length's face: `side` 1 towards the lookout, -1 away from it."""
    return Vector((u, y, side * (HALF - sunk)))


def slab(x0, x1, outline, colour, cut=(True, True), short=0.0):
    """A block of the wall from `x0` to `x1` with `outline` (z, y) for its section, its ends cut aslant where `cut`,
    and `short` of the cut by that much."""
    rings = []
    for x, aslant in ((x0, cut[0]), (x1, cut[1])):
        rings.append([Vector((math.copysign(end(z) - short, x) if aslant else x, y, z)) for z, y in outline])
    house.loft(rings, colour)


def block(face, side, start, stop, low, high, colour, salt, proud=0.03, edge=0.03):
    """A squared block with a rock face: its front standing proud of the joints, flat, and its edges rounded back
    to them. Its back is a finger inside the wall."""
    out = proud * (0.7 + 0.6 * chance(salt, 1.3))
    back = [face(u, y, side, 0.008) for u, y in ((start, low), (stop, low), (stop, high), (start, high))]
    rim = ((start + edge, low + edge), (stop - edge, low + edge), (stop - edge, high - edge), (start + edge, high - edge))
    front = [face(u, y, side, -out) for u, y in rim]
    shape = house.shape
    b = [shape.verts.new(TO_MODEL @ corner) for corner in back]
    f = [shape.verts.new(TO_MODEL @ corner) for corner in front]
    made = [shape.faces.new(f), shape.faces.new(b[::-1])]
    made += [shape.faces.new((b[k], b[(k + 1) % 4], f[(k + 1) % 4], f[k])) for k in range(4)]
    slot = house._slot(colour)
    for one in made:
        one.material_index = slot
        one.smooth = True
    bmesh.ops.recalc_face_normals(shape, faces=made)
    for one in made[:2]:
        for line in one.edges:
            line.smooth = False


def tone(n, salt=0):
    """One of the blocks' tones, a shade off."""
    return toned(BLOCKS[int(chance(n, salt, 3.3) * len(BLOCKS))], 0.96 + 0.08 * chance(n, salt, 5.1))


start()
house = House()

# --- A length: the body in the joints' pale mortar, and the plinth course that stands out from under it ----------
# Its ends are a hair short of the cut, so that they lie in no plane of the plinth's or the coping's.
slab(-1, 1, ((-HALF, PLINTH - 0.02), (HALF, PLINTH - 0.02), (HALF, WALL_TOP), (-HALF, WALL_TOP)), JOINT if not PLAIN else BLOCKS[0], short=0.004)
out = HALF + 0.045
# Under the ground it spreads, as a wall's footing does: where the ground falls away from under it, that shows.
section = ((-out - 0.07, DOWN), (out + 0.07, DOWN), (out, -0.12), (out, PLINTH - 0.025), (out - 0.03, PLINTH), (-out + 0.03, PLINTH), (-out, PLINTH - 0.025), (-out, -0.12))
joints = [-1, -0.31, 0.47, 1]
for k, (a, b) in enumerate(zip(joints, joints[1:])):
    x0, x1 = (a if a == -1 else a + 0.012), (b if b == 1 else b - 0.012)
    slab(x0, x1, section, toned(FOOT, 0.96 + 0.08 * chance(k, 3.7)), (a == -1, b == 1))
# The coping: two slabs, their upper edges cut away.
c = HALF + 0.085
section = ((-c, WALL_TOP - 0.01), (c, WALL_TOP - 0.01), (c, TOP - 0.06), (c - 0.06, TOP), (-c + 0.06, TOP), (-c, TOP - 0.06))
for k, (x0, x1, cut) in enumerate(((-1, 0.21, (True, False)), (0.226, 1, (False, True)))):
    slab(x0, x1, section, COPING[k], cut)
if not PLAIN:
    # The blocks of the three courses: towards the lookout as they are, towards the drop longer and fewer.
    for side, long in ((1, (0.3, 0.55)), (-1, (0.62, 0.95))):
        reach = end(side * HALF) - 0.012
        for k in range(3):
            low = PLINTH + 0.012 + k * COURSE
            marks = bond(k, -reach, reach, long, 3 + 10 * side)
            marks = [m for m in marks if -reach + 0.2 < m < reach - 0.2]
            marks = [-reach] + marks + [reach]
            for i, (a, b) in enumerate(zip(marks, marks[1:])):
                n = k * 100 + i + 1000 * (side > 0)
                block(face, side, a + 0.012, b - 0.012, low, low + COURSE - 0.024, tone(n), n)
wall = house.node('wall')
bake_shade([wall], floor=False, reach=0.5, darkest=0.62)
darken_low(wall, 0.0, 0.5, 0.12)

if not PLAIN:
    # --- The pier at an end: a hand wider than the wall, of bigger blocks, under a slab of the coping ------------
    p = HALF + 0.1
    house.box((-p, DOWN, -p), (p, PLINTH - 0.02, p), toned(FOOT, 0.97))
    house.box((-p + 0.02, PLINTH - 0.04, -p + 0.02), (p - 0.02, WALL_TOP + 0.02, p - 0.02), JOINT)
    cap = ((p + 0.07, WALL_TOP + 0.01), (p + 0.07, TOP - 0.03), (p + 0.01, TOP + 0.03))
    house.loft([[Vector((x * s, y, z * s)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, y in cap], COPING[0])
    for which, turn in ((1, 0), (-1, 0), (1, 1)):

        def flat(u, y, side, sunk=0.0, turn=turn):
            at = side * (p - 0.02 - sunk)
            return Vector((at, y, -u)) if turn else Vector((u, y, at))

        for k in range(3):
            low = PLINTH - 0.008 + k * 0.2
            marks = [-p + 0.02] + ([0.16 * (1 if (k + which + turn) % 2 else -1)] if (k + turn) % 2 == 0 else []) + [p - 0.02]
            for i, (a, b) in enumerate(zip(marks, marks[1:])):
                n = k * 10 + i + 100 * turn + 50 * (which > 0)
                block(flat, which, a + 0.01, b - 0.01, low + 0.012, low + 0.2 - 0.012, tone(n, 7), n + 7)
    pier = house.node('pier')
    bake_shade([pier], floor=False, reach=0.5, darkest=0.62)
    darken_low(pier, 0.0, 0.5, 0.12)

    # Far away, a length and the pier each as one block: the foot, the courses and the coping.
    h = HALF + 0.02
    side = ((out + 0.07, DOWN), (out, -0.12), (out, PLINTH), (h, PLINTH), (h, WALL_TOP), (c, WALL_TOP), (c, TOP))
    section = [*side, *((-z, y) for z, y in reversed(side))]
    ends = [[Vector((math.copysign(end(z), x), y, z)) for z, y in section] for x in (-1, 1)]
    faces = [([ends[0][i], ends[0][i - 1], ends[1][i - 1], ends[1][i]], BLOCKS[0]) for i in range(len(section))]
    # Each end is three surfaces, for what the wall is made of from its foot up.
    faces += [([one[i] for i in of], BLOCKS[0]) for one in ends for of in ((0, 1, 2, -3, -2, -1), (3, 4, -5, -4), (5, 6, -7, -6))]
    house.solid(faces)
    far_wall = far_node(house, 'far.wall')
    house.loft([[Vector((x * s, y, z * s)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                for s, y in ((p, DOWN), (p, -0.1), (p, PLINTH), (p, WALL_TOP), (p + 0.07, WALL_TOP + 0.01), (p + 0.03, TOP + 0.03))], BLOCKS[0])
    far_pier = far_node(house, 'far.pier')
    seen_as([far_wall], [wall])
    seen_as([far_pier], [pier])

export('prop', __file__)
