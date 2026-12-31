# The ring wall of the castle ruin on the island in the lake, as the pieces it is laid from: three lengths of it,
# standing to three heights, a broken end, the pier at a corner, the jamb of the gateway, and the flat stones
# that lie fallen in the yard. src/world/landmarks/castle.js sets them down one after another round the knoll,
# each running a little into the next.
#
# Traced from the ring wall of the castle of Michalovice by Mladá Boleslav, whose round tower is this ruin's
# (models/roundtower.py), as it stands on the rock under the palace:
#   https://commons.wikimedia.org/wiki/File:Michalovice_1.jpg    (from below, the tower behind)
#   https://commons.wikimedia.org/wiki/File:Michalovice_castle_01.JPG    (the same side, nearer)
# What the photographs give, with the tower's width as 1:
#   - the wall is small rubble of sandstone laid in level courses, some 17 of them in 0.8 of the tower's width,
#     so 0.05 each. It is all of one warm grey-beige: no stone is more than a step lighter or darker than the
#     mortar it lies in, and from thirty metres the wall is one face with a fine speckle
#   - it is darker and duller low down, where the damp rises, and under its broken top
#   - its top is broken off ragged, nowhere level for more than a few stones: aslant for the most part and
#     upright here and there; where the palace wall stood on it, teeth of that are left
#   - at its corner a pier of it stands higher than the rest and spreads towards its foot
#   - the openings left in it are narrow and upright, a long stone over each
# The tower here is 6.1 m across, which makes a course 0.3 m; the stones drawn here are 0.17 to 0.25 m high and
# 0.24 to 0.5 m long. Each piece is one shell in the tone of the mortar (kit/lakestone), and of its stones one in
# three or four is drawn, standing a little proud of it in a tone a step off. The wall is 1.1 m thick at the
# ground, as the one typed in code was, and narrows upwards. The gateway's jamb is not in the photographs, which
# show no gate: it is the wall's end in cut stone, on a plinth.
#
# Every piece is a node of its own, made about the middle of its foot: X along the wall, Y up, Z across it, out
# of the ring. The ground is at 0 where its middle is and each goes on 1.2 m down, since the knoll falls away
# under the wall. The ring is 12.3 m in radius, and each piece is a chord of it with its ends cut towards the
# ring's middle, so that one meets the next face to face whatever their lengths.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.house import House, toned
from kit.lakestone import clear_of, crest, lump, ragged, scatter, stone, stones, triangles, weather
from kit.works.base import bake_shade

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

# The sandstone of the tower (models/roundtower.py): the wall's face in the tone of its mortar, the stones that
# are drawn a step off it either way, the broken core a step darker, and what the damp turns them all towards.
WALL, CORE, DAMP = '#b1a289', '#a09480', '#8c836e'
STONES = ['#bcad93', '#b5a68c', '#a5977f', '#aa9c84']
CUT, LINING, FAR = '#bdb098', '#998d76', '#aa9c85'
if PLAIN:
    WALL = CORE = DAMP = CUT = LINING = '#a09d8f'
    STONES = ['#a09d8f']

#: How far from the castle's middle the wall's line runs (RING in castle.js).
RING = 12.3
#: How far the wall goes down under the ground at its middle, and the heights at which its shell has corners.
DOWN = -1.2
LEVELS = [DOWN, 0.9]


def half(y):
    """How thick the wall is to either side of its middle at a height: wider in the ground, narrower upwards."""
    return 0.57 - 0.044 * max(y, 0.0) + 0.042 * max(-y, 0.0)


def chord(x, long):
    """Where the points of a piece go that is `long` metres long with its middle at `x`: (how far along it, how
    high, how far out from the wall's line). Its ends point at the middle of the ring."""
    reach = math.sqrt(RING ** 2 - long ** 2 / 4)
    return lambda u, y, w: Vector((x + (u - long / 2) * (1 + w / reach), y, w))


def sheet(x, long, out=half, inside=half):
    """The faces of a piece, as kit/lakestone asks for them: its front looks out of the ring."""
    at = chord(x, long)

    def face(u, y, side, sunk=0.0):
        if side > 0:
            return at(u, y, out(y) - sunk)
        if side < 0:
            return at(u, y, sunk - inside(y))
        return at(u, y, (out(y) - inside(y)) / 2)

    return face


start()
house = House()


def piece(name, x, long, stations, tops, budget, salt, holes=(), levels=LEVELS, clear=(), loose=(), ends=None, more=None, **faces):
    """A piece of wall `long` metres long with its middle at `x`, as the node `name`, made about the middle of its
    foot: its shell, what `more` adds to it, the stones left `loose` on its top, each (how far along, how far
    across, how wide, how deep, how high, turned), and as many drawn stones in its two faces as bring it to
    `budget` triangles, none of them in the places `clear`: (from, to, from how high, to how high)."""
    face = sheet(x, long, **faces)
    top = crest(stations, tops)
    corners = clear_of(ragged(house, face, stations, levels, tops, WALL, CORE, ends, holes, rough=0.15, salt=salt))
    if not PLAIN:
        if more:
            more(face)
        for n, (u, w, wide, deep, high, turn) in enumerate(loose):
            lump(house, face(u, top(u) - 0.14, 0) + Vector((0, 0, w)), wide, deep, high + 0.08, turn, STONES[(n + salt) % 4],
                 tilt=(0.25 - 0.5 * (n % 2), 0.2), salt=salt + n)
        kept = list(clear) + [(hole[3], hole[4], hole[1], hole[2]) for hole in holes]

        def where(u0, u1, y0, y1):
            if u0 < 0.07 or u1 > long - 0.07 or y1 > min(top(u0), top(u1), top((u0 + u1) / 2)) - 0.24 or not corners(u0, u1, y0, y1):
                return False
            return not any(u0 < b + 0.1 and u1 > a - 0.1 and y0 < d + 0.08 and y1 > c - 0.08 for a, b, c, d in kept)

        count = (budget - triangles(house)) // 6
        for side, share in ((1, count - count // 2), (-1, count // 2)):
            stones(house, face, side, scatter(0.0, long, -0.3, 4.0, where, salt=salt * 10 + side)[:share], STONES, salt=salt * 10 + side)
    node = house.node(name, origin=(x, 0, 0))
    # Shaded by itself alone, since its neighbours are set down by the code.
    bake_shade([node], floor=False, reach=1.1, darkest=0.55)
    if not PLAIN:
        weather(node, lambda p: (p.x - x + long / 2, p.y), top, DAMP, strength=(0.35, 0.25), salt=salt)
    return node


def block(face, start, end, low, high, colour, proud=0.03):
    """A cut stone that goes through the wall from face to face and stands a little proud of both, and of the
    wall's end where it is at one."""
    ring = []
    for y in (low, high):
        ring.append([face(start, y, 1, -proud), face(end, y, 1, -proud), face(end, y, -1, -proud), face(start, y, -1, -proud)])
    house.loft(ring, colour)


# --- The tall length: the wall at its full height, a slit through it under a long stone, a tooth left on it -------
def lintel(face):
    for side in (1, -1):
        stone(house, face, side, 1.1, 2.1, 1.87, 2.2, CUT, proud=0.05, salt=side)


piece('tall', -7.6, 3.2, [0.0, 0.42, 1.2, 2.0, 2.45, 2.85, 3.2], [3.3, (3.34, 3.7), (3.52, 3.36), 3.3, (3.36, 3.0), 2.9, 2.96], 516, 1,
      holes=[(2, 1.16, 1.84, 1.42, 1.78, None, LINING, None)], clear=[(1.1, 2.1, 1.87, 2.2)], more=lintel,
      levels=lambda i, side: [DOWN, 0.9, 2.3] if i in (2, 3) else LEVELS,
      loose=[(1.72, 0.12, 0.5, 0.34, 0.2, 0.3), (2.7, -0.1, 0.42, 0.36, 0.22, -0.4), (0.2, -0.05, 0.36, 0.3, 0.16, 1.1)])

# --- The middle length: two thirds as high, with a tooth left of what stood on it -------------------------------
piece('mid', -3.9, 2.6, [0.0, 0.7, 1.0, 1.45, 1.6, 2.1, 2.3, 2.6], [2.62, (2.56, 2.3), 2.22, 2.3, (2.42, 2.96), (2.9, 2.5), 2.3, 2.26], 392, 2,
      loose=[(1.2, -0.15, 0.42, 0.32, 0.18, 0.5), (2.44, 0.1, 0.32, 0.3, 0.16, -0.2), (0.3, 0.12, 0.4, 0.3, 0.14, 2.0)])

# --- The low length: breaking down from the middle one's height to a course or two ------------------------------
def low_fallen(face):
    for n, (u, w, wide, deep, high, turn) in enumerate(((2.75, 0.1, 0.62, 0.4, 0.24, 0.5), (2.2, -0.75, 0.5, 0.36, 0.2, 2.2))):
        lump(house, (-0.7 - 1.3 + u, 0.0, w), wide, deep, high, turn, STONES[n + 1], tilt=(0.3, -0.2), sunk=0.7, salt=30 + n)


piece('low', -0.7, 2.6, [0.0, 0.6, 0.75, 1.45, 1.75, 1.95, 2.3, 2.6], [1.84, (1.8, 1.5), 1.46, 1.2, (0.8, 1.14), 1.1, (0.78, 0.5), 0.4], 244, 3,
      loose=[(1.1, 0.1, 0.4, 0.3, 0.16, 0.8)], more=low_fallen)

# --- The broken end: from the full height down to the ground, sloping here and upright there --------------------
def end_fallen(face):
    for n, (u, w, wide, deep, high, turn) in enumerate(((2.8, -0.12, 0.7, 0.42, 0.2, -0.4), (2.4, 0.8, 0.46, 0.34, 0.22, 1.9))):
        lump(house, (2.5 - 1.3 + u, 0.0, w), wide, deep, high, turn, STONES[n], tilt=(-0.3, 0.2), sunk=0.7, salt=40 + n)


piece('end', 2.5, 2.6, [0.0, 0.36, 0.95, 1.1, 1.6, 1.75, 2.0, 2.3, 2.6], [3.34, (3.3, 2.98), 2.8, (2.7, 2.2), 1.9, (1.8, 1.4), (1.2, 1.5), (1.38, 1.05), 0.74],
      372, 4, loose=[(1.36, 0.14, 0.36, 0.3, 0.18, 0.7), (0.66, -0.1, 0.4, 0.3, 0.16, -0.5)], more=end_fallen)


# --- The pier at a corner: of thicker wall, its outer face spreading to its foot ----------------------------------
def pier_out(y):
    return 1.0 - 0.13 * max(y, 0.0) + 0.113 * max(-y, 0.0)


def pier_in(y):
    return 0.6 - 0.025 * max(y, 0.0) + 0.048 * max(-y, 0.0)


piece('corner', 5.6, 1.5, [0.0, 0.22, 0.7, 1.32, 1.5], [2.45, (2.5, 2.9), (3.0, 3.32), (3.2, 2.85), 2.8], 248, 5, levels=[-1.24, 0.96],
      out=pier_out, inside=pier_in, loose=[(1.0, 0.2, 0.44, 0.34, 0.2, 0.4)])


# --- The gateway's jamb: the wall's end in cut stone on a plinth, highest at the gate, which is its first end -----
def jamb_half(y):
    return half(y) + (0.17 if y < 0.43 else 0.07)


def quoins(face):
    """The cut stones of the gate's side, a long one and a short one turn about, a finger's breadth between them."""
    y, k = 0.52, 0
    while y < 3.3:
        tall = 0.24 + 0.05 * (k % 3)
        block(face, 0.0, 0.5 if k % 2 else 0.3, y, y + tall - 0.02, toned(CUT, 0.96 + 0.04 * (k % 2)), proud=0.025)
        y, k = y + tall, k + 1


piece('jamb', 8.2, 1.4, [0.0, 0.86, 1.24, 1.4], [3.7, (3.62, 3.3), (3.1, 2.75), 2.62], 344, 6, levels=[DOWN, 0.42, 0.5],
      out=jamb_half, inside=jamb_half, ends=(CUT, CORE), more=quoins, clear=[(0.0, 0.66, 0.5, 3.4), (0.0, 1.4, -0.3, 0.52)])

# --- The stones fallen flat in the yard: only their tops show, a hand's breadth out of the grass ------------------
SLABS = [('slab', -1.6, 0.95, 0.6, 0.3), ('slab.b', 0.2, 0.7, 0.52, 1.1), ('slab.c', 2.0, 1.15, 0.5, -0.5)]
for i, (name, x, wide, deep, turn) in enumerate(SLABS):
    across = Vector((math.cos(turn), 0, -math.sin(turn)))
    along = Vector((math.sin(turn), 0, math.cos(turn)))

    def ring(y, by, x=x, wide=wide, deep=deep, across=across, along=along):
        return [Vector((x, y, 3.0)) + across * u * (wide / 2 - by) + along * w * (deep / 2 - by) for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1))]

    low, edge, top = ring(-0.3, 0.0), ring(0.03, 0.0), ring(0.075, 0.05)
    colour = STONES[(i * 3 + 1) % len(STONES)]
    faces = [(low, colour), (top, toned(colour, 1.04))]
    for one, two in ((low, edge), (edge, top)):
        faces += [([one[j], one[(j + 1) % 4], two[(j + 1) % 4], two[j]], colour) for j in range(4)]
    house.solid(faces)
    house.node(name, origin=(x, 0, 3.0))

# --- The simple shape for far away, and out -----------------------------------------------------------------------
if not PLAIN:
    for x, long, high, thick in ((-7.6, 3.2, 3.3, 0.5), (-3.9, 2.6, 2.3, 0.5), (-0.7, 2.6, 1.2, 0.52), (2.5, 2.6, 1.9, 0.5), (5.6, 1.5, 3.0, 0.75), (8.2, 1.4, 3.6, 0.6)):
        at = chord(x, long)
        house.loft([[at(0.0, y, thick), at(long, y, thick), at(long, y, -thick), at(0.0, y, -thick)] for y in (DOWN, high)], FAR, ends=CORE)
    house.node('far')

export('landmark', __file__)
