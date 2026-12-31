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
#   - the wall is laid in level courses of roughly squared sandstone, much smaller than the tower's: some 17
#     courses in 0.8 of the tower's width, so 0.05 each; long stones and short ones mixed, with no bond kept
#   - it is ochre and grey, a rusty stone here and there, darker low down and where the weather runs off it
#   - its top is broken off ragged, nowhere level for more than a few stones; where the palace wall stood on
#     it, teeth of that are left, each a stone or two wide and a course or two high
#   - at its corner a pier of it stands higher than the rest and spreads towards its foot
#   - the openings left in it are narrow and upright, a long stone over each
# The tower here is 6.1 m across, which makes a course 0.3 m; these are 0.3 to 0.44 m, with stones 0.5 to 1.1 m
# long, a little larger than the real ones, as the tower's are. The wall is 1.1 m thick at the ground, as the
# one typed in code was, and narrows by a finger's breadth at every course. The gateway's jamb is not in the
# photographs, which show no gate: it is the wall's end in cut stone, on a plinth.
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
from kit.house import House, chance, toned
from kit.lakestone import length
from kit.works.base import bake_shade, darken_low

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

# The sandstone of the tower (models/roundtower.py).
STONES = ['#b3a88c', '#a69b80', '#bbb096', '#aaa18a']
WARM = ['#bea27c', '#b3947c', '#b7a47f']
WORN = ['#959080', '#8b8677']
MOSS = ['#8a9070', '#7f8767']
JOINT, CORE, LINING, TOPS = '#7a7466', '#8f8571', '#8e8775', '#8d9072'
CUT = ['#c6bca0', '#bfb69c']
if PLAIN:
    STONES = WARM = WORN = MOSS = CUT = ['#a09d8f']
    JOINT = CORE = LINING = TOPS = '#a09d8f'

#: How far from the castle's middle the wall's line runs (RING in castle.js).
RING = 12.3
#: How many courses are under the ground, and how high each course is from the lowest up.
FOOT = 2
RISE = [0.6, 0.6, 0.42, 0.34, 0.40, 0.30, 0.38, 0.44, 0.32, 0.36, 0.40, 0.34]
LEVELS = [sum(RISE[:k]) - sum(RISE[:FOOT]) for k in range(len(RISE) + 1)]
#: Those of the pier at the corner, which is of bigger stone.
PIER_RISE = [0.62, 0.62, 0.5, 0.46, 0.52, 0.44, 0.5, 0.48, 0.42]
PIER_LEVELS = [sum(PIER_RISE[:k]) - sum(PIER_RISE[:2]) for k in range(len(PIER_RISE) + 1)]


def half(k):
    """How thick course `k` is to either side of the wall's middle: wider in the ground, and a little less with
    every course above it."""
    if k < FOOT:
        return 0.62 - 0.025 * k
    c = k - FOOT
    return 0.555 - 0.0135 * c - 0.006 * chance(c, 4.7)


def stones(k):
    """How long the stones of course `k` are: longer in the foot."""
    return (0.9, 1.6) if k < FOOT else (0.5, 1.1)


def stone(piece, foot=FOOT):
    """The colour of a block by where it is in a piece: moss on some near the ground, more of it on one face
    than the other, and the weather's grey on more of them high up."""
    def pick(k, i, side):
        roll = chance(k, i, side, piece + 11.3)
        if k < foot + 2 and chance(i, k, piece + side * 2.3, 6.1) < (0.3 if side < 0 else 0.13):
            tone = MOSS[int(roll * len(MOSS))]
        elif roll < 0.14:
            tone = WARM[int(roll / 0.14 * len(WARM))]
        elif roll < 0.23 + 0.03 * max(k - foot - 3, 0):
            tone = WORN[int(chance(i, k, side, 1.9) * len(WORN))]
        else:
            tone = STONES[int(chance(i, k, side, piece + 3.3) * len(STONES))]
        return toned(tone, 0.95 + 0.1 * chance(piece, i, k, side))
    return pick


def chord(x, long):
    """Where the points of a piece go that is `long` metres long with its middle at `x`: (how far along it, how
    high, how far out from the wall's line). Its ends point at the middle of the ring."""
    reach = math.sqrt(RING ** 2 - long ** 2 / 4)
    return lambda u, y, w: Vector((x + (u - long / 2) * (1 + w / reach), y, w))


start()
house = House()


def piece(name, x, long, above, salt, wider=0.0, **more):
    """A piece of wall `long` metres long with its middle at `x`: the courses of its foot, and `above` them
    those that show, each as where it stands along the piece."""
    runs = [(0.0, long)] * FOOT + above
    halves = [half(k) + (wider(k) if callable(wider) else wider) for k in range(len(runs))]
    length(house, chord(x, long), runs, LEVELS[:len(runs) + 1], halves, stone(salt), TOPS,
           JOINT, CORE, LINING, block=stones, salt=salt, **more)


def fallen(x, z, wide, deep, high, turn, tilt, colour, on=0.0, sunk=0.7):
    """A stone fallen from the wall, lying half in the ground at (x, z): turned, and tipped over to one side. Or
    one left loose on the wall, `on` the top of a course and `sunk` a little into it, so that the two share no face."""
    across = Vector((math.cos(turn), 0, -math.sin(turn)))
    along = Vector((math.sin(turn), 0, math.cos(turn)))
    up = Vector((0, 1, 0))

    def at(u, v, w):
        return Vector((x, on, z)) + across * u + up * (v + u * tilt) + along * w

    low = [at(-wide / 2, -sunk, -deep / 2), at(wide / 2, -sunk, -deep / 2), at(wide / 2, -sunk, deep / 2), at(-wide / 2, -sunk, deep / 2)]
    top = [at(-wide / 2, high, -deep / 2), at(wide / 2, high, -deep / 2), at(wide / 2, high, deep / 2), at(-wide / 2, high, deep / 2)]
    faces = [(low, colour), (top, colour)] + [([low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i]], colour) for i in range(4)]
    house.solid(faces)


def loose(piece, stones):
    """Stones left lying on a piece's top: (how far along it, how far across, on which level, how wide, deep and high, turned)."""
    if PLAIN:
        return
    x, long = piece
    for i, (u, w, level, wide, deep, high, turn) in enumerate(stones):
        fallen(x - long / 2 + u, w, wide, deep, high, turn, 0.0, (STONES + WORN)[(i * 2 + int(u * 7)) % 6], on=LEVELS[level], sunk=0.03)


def finish(name, x, low=LEVELS[0]):
    """What has been made so far as the node `name`, about the middle of its foot at `x`: shaded by itself alone, since
    its neighbours are set down by the code, and darker towards the ground."""
    node = house.node(name, origin=(x, 0, 0))
    bake_shade([node], floor=False, reach=1.1, darkest=0.55)
    darken_low(node, low, 0.9, 0.16)


# --- The tall length: the wall at its full height, a slit in it under a long stone, its top broken off ------------
TALL = (-7.6, 3.2)
piece('tall', *TALL, [
    (0.0, 3.2), (0.0, 3.2), (0.0, 3.2),
    [(0.0, 1.42), (1.78, 3.2)], [(0.0, 1.42), (1.78, 3.2)],
    (0.0, 3.2), (0.0, 3.08), (0.0, 3.2),
    (0.0, 2.45),
    (0.4, 1.25),
], salt=1, longs={} if PLAIN else {FOOT + 5: [(1.08, 2.14, CUT[0])]})
loose(TALL, [(1.9, 0.16, FOOT + 9, 0.5, 0.34, 0.24, 0.3), (2.74, -0.13, FOOT + 8, 0.42, 0.36, 0.26, -0.4)])
finish('tall', TALL[0])

# --- The middle length: two thirds as high, with two teeth left of what stood on it ------------------------------
MID = (-3.9, 2.6)
piece('mid', *MID, [
    (0.0, 2.6), (0.0, 2.6), (0.0, 2.6), (0.0, 2.6), (0.0, 2.6), (0.0, 2.6),
    [(0.0, 0.72), (1.42, 2.22)],
    (1.5, 2.1),
], salt=2)
loose(MID, [(1.06, -0.17, FOOT + 6, 0.42, 0.32, 0.22, 0.5), (2.42, 0.12, FOOT + 6, 0.3, 0.3, 0.2, -0.2)])
finish('mid', MID[0])

# --- The low length: breaking down from the middle one's height to a course or two ------------------------------
LOW = (-0.7, 2.6)
piece('low', *LOW, [
    (0.0, 2.6),
    (0.0, 2.42),
    [(0.0, 1.55), (1.9, 2.3)],
    (0.0, 1.45),
    (0.0, 0.62),
], salt=3)
if not PLAIN:
    for i, (u, w, wide, deep, high, turn, tilt) in enumerate(((2.75, 0.1, 0.62, 0.4, 0.24, 0.5, 0.18), (2.2, -0.2, 0.5, 0.36, 0.98, 2.2, -0.22))):
        fallen(LOW[0] - LOW[1] / 2 + u, w, wide, deep, high, turn, tilt, (STONES + WARM)[i + 2])
finish('low', LOW[0])

# --- The broken end: from the full height down to the ground, no two steps of it alike --------------------------
END = (2.5, 2.6)
piece('end', *END, [
    (0.0, 2.6), (0.0, 2.6),
    (0.0, 2.38),
    [(0.0, 1.72), (1.98, 2.3)],
    (0.0, 1.6),
    (0.0, 1.05),
    (0.0, 0.98),
    (0.0, 0.9),
    (0.0, 0.36),
], salt=4)
if not PLAIN:
    for i, (u, w, wide, deep, high, turn, tilt) in enumerate(((2.8, -0.12, 0.7, 0.42, 0.2, -0.4, 0.2), (2.35, 0.22, 0.46, 0.34, 0.96, 1.9, 0.25))):
        fallen(END[0] - END[1] / 2 + u, w, wide, deep, high, turn, tilt, (WARM + STONES)[i + 1])
loose(END, [(1.36, 0.18, FOOT + 5, 0.36, 0.3, 0.2, 0.7)])
finish('end', END[0])

# --- The pier at a corner: of bigger stone, its outer face spreading to its foot ---------------------------------
PIER = (5.6, 1.5)
pier_runs = [(0.0, 1.5), (0.0, 1.5), (0.0, 1.5), (0.0, 1.5), (0.0, 1.5), (0.0, 1.5), (0.0, 1.5), (0.22, 1.5), (0.7, 1.32)]
pier_halves = [(0.66, 1.14), (0.64, 1.08)] + [(0.6 - 0.012 * c, 1.0 - 0.062 * c - 0.012 * chance(c, 2.9)) for c in range(7)]
length(house, chord(*PIER), pier_runs, PIER_LEVELS, pier_halves, stone(5, 2), TOPS, JOINT, CORE, LINING,
       block=(0.55, 1.0), salt=5)
finish('corner', PIER[0], PIER_LEVELS[0])

# --- The gateway's jamb: the wall's end in cut stone on a plinth, highest at the gate, which is its first end -----
JAMB = (8.2, 1.4)
piece('jamb', *JAMB, [
    (0.0, 1.4), (0.0, 1.4), (0.0, 1.4), (0.0, 1.4), (0.0, 1.4), (0.0, 1.4), (0.0, 1.4),
    (0.0, 1.24),
    (0.0, 1.32),
    (0.0, 0.86),
], salt=6, wider=lambda k: 0.17 if k <= FOOT else 0.07, dressed={0: CUT})
finish('jamb', JAMB[0])

# --- The stones fallen flat in the yard: only their tops show, a hand's breadth out of the grass ------------------
SLABS = [('slab', -1.6, 0.95, 0.6, 0.3), ('slab.b', 0.2, 0.7, 0.52, 1.1), ('slab.c', 2.0, 1.15, 0.5, -0.5)]
for i, (name, x, wide, deep, turn) in enumerate(SLABS):
    across = Vector((math.cos(turn), 0, -math.sin(turn)))
    along = Vector((math.sin(turn), 0, math.cos(turn)))

    def ring(y, by, x=x, wide=wide, deep=deep, across=across, along=along):
        return [Vector((x, y, 3.0)) + across * u * (wide / 2 - by) + along * w * (deep / 2 - by) for u, w in ((-1, -1), (1, -1), (1, 1), (-1, 1))]

    low, edge, top = ring(-0.3, 0.0), ring(0.03, 0.0), ring(0.075, 0.05)
    colour = (STONES + WARM)[(i * 3 + 1) % len(STONES + WARM)]
    faces = [(low, colour), (top, toned(colour, 1.04))]
    for one, two in ((low, edge), (edge, top)):
        faces += [([one[j], one[(j + 1) % 4], two[(j + 1) % 4], two[j]], colour) for j in range(4)]
    house.solid(faces)
    house.node(name, origin=(x, 0, 3.0))

# --- The simple shape for far away, and out -----------------------------------------------------------------------
if not PLAIN:
    FAR = '#aca38c'
    for (x, long), high, thick in ((TALL, 3.3, 0.5), (MID, 2.3, 0.5), (LOW, 1.2, 0.52), (END, 1.9, 0.5), (PIER, 3.0, 0.75), (JAMB, 3.6, 0.6)):
        length(house, chord(x, long), [(0.0, long)], [LEVELS[0], high], [thick], lambda k, i, side: FAR,
               TOPS, FAR, FAR, block=(99, 99))
    house.node('far')

export('landmark', __file__)
