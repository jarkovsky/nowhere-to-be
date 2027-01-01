# The round tower of the castle ruin on the island in the lake: a keep of rubble stone, hollow at its top, its wall
# more than half its radius thick. Its rim is level most of the way round, with a tooth of wall left standing higher
# on one side; under the tooth it is torn from the ground up, the piece that came away leaning off beside it, and
# it leans the other way itself. A doorway under a long lintel looks into the yard.
#
# Traced from the Putna, the round tower of the castle of Michalovice by Mladá Boleslav, which was dug under in
# the nineteenth century, so that it tore in two and the parts lean apart:
#   https://commons.wikimedia.org/wiki/File:Michalovice_vez_putna_od_jv.jpg    (from the south-east, where it is torn)
#   https://commons.wikimedia.org/wiki/File:Michalovice,_hrad,_věž_Putna_(1).jpg    (from the other side)
#   https://commons.wikimedia.org/wiki/File:Michalovice_1.jpg    (the castle from below: the stone and its colour)
# What the photographs give, with the tower's width as 1:
#   - the rim is level round three fifths of it, 1.8 above the ground where the ground is highest
#   - round the rest a tooth of wall stands 0.4 higher: upright where it ends, at the back, and broken down the
#     other way round to the rim, aslant, in a line that is nowhere level and nowhere a stair
#   - it is small rubble of sandstone, all of one warm grey-beige: no stone is more than a step lighter or darker
#     than the mortar it lies in, and from thirty metres the wall is one face with a fine speckle. It is darker
#     and duller at its foot, where the damp rises, and under its broken top
#   - a square opening high in the tooth, another under the rim, a slit between; stones standing out at the rim
#   - the piece that came away is nearly two thirds of the tower wide at its foot and three quarters as tall as
#     the rim, narrowing upwards and broken off aslant, and leans some 12 degrees off; the tear it left is a
#     bite out of the round, not through to the hollow, and closes a little above it
#   - the tower itself leans 6.5 degrees the other way (as measured in 2026)
# This one is 6.1 m across, which is what the top of the knoll has room for, and 10.9 m to its rim. Its wall is one
# shell in the tone of the mortar (kit/lakestone), with one stone in three or four drawn on it, each standing a
# little proud in a tone a step off. The doorway at the ground is the castle's own: the real tower was entered
# high up. The torn piece is a little narrower than the real one, to stand clear of the ring wall that runs into
# the tower's side.
#
# Its places are those of src/world/landmarks/castle.js: X to the right as you stand in front of it, Y up, Z out
# of its front, which looks into the yard; its ground is the yard's, and the knoll falls away behind it, so it
# goes on 2 m down. Angles go round from the front by the right.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import House, Place
from kit.lakestone import TURN, clear_of, crest, faceted, leaning, lump, ragged, scatter, stone, stones, triangles, weather
from kit.works.base import bake_shade

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'
#: How many triangles the whole may come to: what is left of them when the shell is made goes on drawn stones.
BUDGET = 4448

RADIUS, BATTER, WALL = 3.05, 0.14, 1.8
#: How far it goes down under the yard's ground, where it begins to lean, the floor of its hollow top, its rim.
BOTTOM, FOOT, FLOOR, RIM = -2.1, 0.42, 10.08, 10.92
#: Which way it leans, and how far over it is for every metre up.
LEAN, OVER = math.radians(60), math.tan(math.radians(6.5))
#: Where it is torn, how far to either side of that the shell is made for it, and up to where the tear is open.
TEAR, ZONE, TORN = math.radians(230), math.radians(35), 8.82
#: The piece that came away: how tall it is, and how far it leans off.
SHARD, SHARD_LEAN = 7.98, math.radians(12)

# The wall's face in the tone of its mortar, the stones that are drawn a step off it either way, the broken core
# and the inside of the hollow top a step darker, and what the damp turns them all towards.
MORTAR, CORE, LINING, DAMP = '#b1a289', '#a09480', '#998d76', '#8c836e'
STONES = ['#bcad93', '#b5a68c', '#a5977f', '#aa9c84']
CUT, DARK, FAR = '#bdb098', '#2e2a25', '#aa9c85'
if PLAIN:
    MORTAR = CORE = LINING = DAMP = CUT = DARK = '#a09d8f'
    STONES = ['#a09d8f']


def out(y):
    """How far out the face is at a height: wider towards the ground, and spreading under it, so that where the
    ground falls away from the foot nothing of it hangs in the air."""
    down = 1 - (min(max(y, FOOT), RIM) - BOTTOM) / (RIM - BOTTOM)
    return RADIUS + BATTER * down ** 1.5 + 0.1 * min(max((FOOT - y) / (FOOT - BOTTOM), 0.0), 1.0)


def over(y):
    """Where the tower's middle is at a height, the tower leaning from its foot up."""
    reach = max(y - FOOT, 0.0) * OVER
    return math.sin(LEAN) * reach, math.cos(LEAN) * reach


def ground(angle):
    """About where the ground is at the foot of the wall: the yard's in front, and falling away from it round the
    back and most of all to the right, as the knoll does where the tower stands."""
    return -0.6 * (1 - math.cos(angle)) - 0.37 * math.sin(angle) - 0.235 * (1 - math.cos(2 * angle))


def wide(y):
    """How wide the tear is at a height, in metres, and how deep: widest and deepest near the ground."""
    t = (y - BOTTOM) / (TORN - BOTTOM)
    return max(3.9 - 1.5 * t if t < 0.6 else 3.0 - 6.0 * (t - 0.6), 0.6), 1.35 - 0.7 * min(t, 1.0)


# The shell's corners stand at these angles. The doorway has a piece of wall to itself, in front; where the tear
# is, six of them follow its two edges and its back up to where it closes, and stand in the round above that.
DEGREES = [-11.5, 11.5, 29.1, 46.7, 64.3, 81.9, 99.5, 117.2, 134.8, 152.4, 170.0, 182.5, 195.0, 205.0, 215.0, 225.0,
           235.0, 245.0, 255.0, 265.0, 281.7, 298.4, 315.1, 331.8]
STATIONS = [math.radians(one) for one in DEGREES]
TORN_AT = {round(STATIONS[13 + j], 6): j for j in range(6)}
#: How high the wall stands at each: the rim, a stone gone from it near the front, and the tooth, upright at the
#: back and broken down aslant the other way round.
TOPS = [RIM, (10.9, 10.52), (10.6, 10.96), 10.98, 10.86, 10.95, 10.78, 10.92, 10.97, 10.9, (RIM, 13.72), 13.86, 13.8, (13.7, 13.3),
        13.35, 13.2, (13.1, 12.7), 12.75, 12.5, (12.3, 12.0), 11.9, (11.6, 11.3), 11.1, 10.95]
OUTSIDE = [BOTTOM, 0.9, 2.6, 4.4, 6.2, 8.1, 9.6, 11.4, 12.9]


def rows(i, side):
    if side < 0:
        return [FLOOR, 11.4, 12.9]
    # The doorway stands on the ground, with no corner of the shell beside it to cut it in two.
    if i in (0, 1):
        return [BOTTOM, 0.0] + OUTSIDE[2:]
    # Where the tear is, more of them: its edges are ragged.
    return sorted(OUTSIDE + [1.75, 3.5, 5.3, 7.15]) if 13 <= i <= 18 else OUTSIDE


def face(angle, y, side, sunk=0.0):
    """The tower's faces, as kit/lakestone asks for them: its front is its outside, its back the inside of the
    hollow top."""
    cx, cz = over(y)
    if side < 0:
        reach = RADIUS - WALL + sunk
    elif side == 0:
        reach = RADIUS - WALL / 2
    else:
        reach = out(y) - sunk
        j = TORN_AT.get(round(angle, 6))
        if j is not None and y < 9.6:
            across, deep = wide(y)
            # No two heights alike: a stone further out here, a hollow where one fell out there.
            ragged_ = math.sin(y * 3.7 + j * 2.1) * math.sin(y * 1.9 + j)
            half = across / 2 / out(y) * (1 + 0.16 * ragged_)
            open_ = min((9.6 - y) / 1.5, 1.0)
            there = TEAR + (-1.0, -0.8, -0.27, 0.27, 0.8, 1.0)[j] * half
            angle += (there - angle) * open_
            reach -= (0.0, 1.0, 1.08, 1.08, 1.0, 0.0)[j] * deep * (1 + 0.3 * math.sin(y * 2.9 + j * 1.3)) * open_
    return Vector((cx + math.sin(angle) * reach, y, cz + math.cos(angle) * reach))


def tone(i, low, high, side):
    if side < 0:
        return LINING
    return CORE if 13 <= i < 18 and low < 9.0 else MORTAR


def opening(i, degrees, low, high, across, deep):
    """An opening in the piece of wall after station `i`: a dark hole a little way into it."""
    middle, half = math.radians(degrees), across / 2 / out(low)
    return (i, low, high, middle - half, middle + half, deep, LINING, DARK)


HOLES = [
    opening(0, 0.0, 0.0, 2.1, 1.0, 1.15),
    opening(11, 188.75, 11.7, 12.55, 0.42, 0.8),
    opening(11, 188.75, 7.14, 7.98, 0.24, 0.6),
    opening(19, 273.3, 8.5, 9.34, 0.5, 0.8),
    opening(1, 20.3, 7.14, 7.98, 0.5, 0.8),
    opening(22, 323.5, 4.62, 5.46, 0.24, 0.6),
    opening(6, 108.3, 3.36, 4.2, 0.24, 0.6),
    opening(8, 143.6, 6.3, 7.14, 0.24, 0.6),
]

start()
house = House()

# --- The shell: the round of the wall from under the ground to its broken top, and the hollow within that ----------
corners = ragged(house, face, STATIONS, rows, TOPS, MORTAR, CORE, holes=() if PLAIN else HOLES, loop=True, floor=CORE, tone=tone, rough=0.2, salt=7)
corners = clear_of(corners + [(u + TURN, y) for u, y in corners], per=RADIUS)
flat = faceted(face, STATIONS, loop=True)
top = crest(STATIONS + [STATIONS[0] + TURN], TOPS + [TOPS[0]])
clear = [(hole[3], hole[4], hole[1], hole[2]) for hole in HOLES]

if not PLAIN:
    # A long stone over the doorway and over each of the wider openings.
    for i, low, high, a, b, *_ in HOLES:
        if (b - a) * RADIUS > 0.3:
            more = 0.14 / RADIUS
            stone(house, flat, 1, a - more, b + more, high + 0.03, high + 0.33, CUT, proud=0.05, salt=i)
            clear.append((a - more, b + more, high, high + 0.36))
    # Stones standing out at the rim, that carried a gallery once.
    for degrees in (292, 338, 62, 118):
        angle = math.radians(degrees)
        cx, cz = over(FLOOR)
        at = Place((cx + math.sin(angle) * RADIUS, 0, cz + math.cos(angle) * RADIUS), (math.cos(angle), 0, -math.sin(angle)))
        house.box((-0.17, FLOOR + 0.06, -0.3), (0.17, FLOOR + 0.38, 0.42), CUT, at, bevel=0.05)
    # Stones left lying on the rim and on the tooth's broken edge.
    for n, (degrees, back, size) in enumerate(((95, 0.5, 0.5), (128, 1.1, 0.44), (350, 0.7, 0.5), (212, 0.8, 0.46), (243, 0.6, 0.5), (272, 1.0, 0.42),
                                                (305, 0.5, 0.46), (40, 0.9, 0.4))):
        angle = math.radians(degrees)
        level = top(angle if angle > STATIONS[0] else angle + TURN) - 0.2
        cx, cz = over(level)
        lump(house, (cx + math.sin(angle) * (RADIUS - back), level, cz + math.cos(angle) * (RADIUS - back)), size, size * 0.72, 0.34, angle + 0.4 + n,
             STONES[n % 4], tilt=(0.2, -0.15), sunk=0.1, salt=n)

# --- The piece that was torn away: what the tear is short of, set down a little off and leaning away -----------------
away = leaning((math.sin(TEAR) * (RADIUS + 0.3), BOTTOM, math.cos(TEAR) * (RADIUS + 0.3)), TEAR, SHARD_LEAN)


def shard(u, y, side, sunk=0.0):
    """The faces of the torn piece: `u` from -1 at its one end to 1 at its other. It narrows upwards."""
    across, deep = wide(y)
    reach = out(y) + 0.3
    # Its two ends are as ragged as the tear's edges that they came from.
    u *= 1 + (0.12 * math.sin(y * 3.7 + u) * math.sin(y * 1.9 + 2 * u) if abs(u) > 0.9 else 0.0)
    angle = TEAR + u * max(across - 0.12, 1.5) / 2 / reach * (1 - 0.3 * max(y - 5.4, 0.0) / (SHARD - 5.4)) + 0.02 * max(y - 5.0, 0.0)
    thick = max(deep - 0.05, 0.85) * (1 + 0.12 * math.sin(y * 2.9 + u * 2))
    reach -= sunk if side > 0 else thick - sunk if side < 0 else thick / 2
    return away(Vector((math.sin(angle) * reach, y, math.cos(angle) * reach)))


def fallen(house):
    """The stones that fell from the tear, half in the ground between the two."""
    for n, (degrees, reach, size) in enumerate(((208, 4.3, 0.5), (251, 4.3, 0.55), (228, 4.6, 0.42), (266, 3.8, 0.4), (190, 3.8, 0.36))):
        angle = math.radians(degrees)
        low = ground(angle) - 0.22 * (reach - 3.2)
        lump(house, (math.sin(angle) * reach, low, math.cos(angle) * reach), size * 1.4, size, 0.5 * size, angle + n * 0.9, STONES[n % 4],
             tilt=(0.25, 0.15), sunk=0.9, salt=20 + n)


SHARD_AT = [-1.0, -0.5, 0.0, 0.5, 1.0]
SHARD_TOPS = [6.5, (7.1, 7.5), SHARD, (7.8, 7.3), 6.9]
shard_corners = clear_of(ragged(house, shard, SHARD_AT, [BOTTOM, 0.9, 2.2, 3.4, 4.4, 5.4], SHARD_TOPS, MORTAR, CORE,
                                tone=lambda i, low, high, side: CORE if side < 0 else MORTAR, rough=0.14, salt=9), per=1.5)

if not PLAIN:
    fallen(house)

    # --- The stones that are drawn: as many as the triangles left over allow, a tenth of them on the torn piece -----
    def where(u0, u1, y0, y1):
        middle = (u0 + u1) / 2
        if y0 < ground(middle) - 0.2 or y1 > min(top(u0), top(u1)) - 0.3 or not corners(u0, u1, y0, y1):
            return False
        if y0 < 9.75 and u1 > STATIONS[12] - 0.02 and u0 < STATIONS[19] + 0.02:
            return False
        return not any(u0 < b + 0.04 and u1 > a - 0.04 and y0 < d + 0.08 and y1 > c - 0.08 for a, b, c, d in clear)

    count = (BUDGET - triangles(house)) // 6
    stones(house, flat, 1, scatter(STATIONS[1], STATIONS[0] + TURN, -1.3, 14.0, where, per=RADIUS, salt=3)[:count - count // 10], STONES, per=RADIUS, salt=3)
    shard_top = crest(SHARD_AT, SHARD_TOPS)
    stones(house, faceted(shard, SHARD_AT), 1,
           scatter(-0.95, 0.95, -0.9, 8.0, lambda u0, u1, y0, y1: y1 < min(shard_top(u0), shard_top(u1)) - 0.3 and shard_corners(u0, u1, y0, y1), per=1.5,
                   salt=5)[:count // 10],
           STONES, per=1.5, salt=5)

body = house.node('body')

# --- Shade and weather, the simple shape for far away, and out -------------------------------------------------------
# The ground is the yard's in front and 2 m lower behind, so none shades it.
bake_shade([body], floor=False, reach=1.3, darkest=0.5)


def sheet(point):
    """Where a point of the tower is on the sheet its wall is drawn on: metres round it, and how high."""
    cx, cz = over(point.y)
    return (math.atan2(point.x - cx, point.z - cz) % TURN) * RADIUS, point.y


if not PLAIN:
    weather(body, sheet, lambda u: top(u / RADIUS if u / RADIUS > STATIONS[0] else u / RADIUS + TURN), DAMP, foot=lambda u: ground(u / RADIUS),
            strength=(0.35, 0.25), salt=7)

    # Far away: the shell with the same corners round it and fewer up it, its doorway, its two widest openings and its tear, the torn piece and
    # the stones that lie between the two.
    def far_rows(i, side):
        if side < 0:
            return [FLOOR]
        if i in (0, 1, 2):
            return [BOTTOM, 6.2, 8.1] if i == 2 else [BOTTOM, 0.0, 6.2] + [8.1] * i
        if i in (19, 20):
            return [BOTTOM, 8.1, 9.6]
        return [BOTTOM, 0.9, 2.6, 4.4, 6.2, 8.1, 9.6] if 13 <= i <= 18 else [BOTTOM, 6.2]

    ragged(house, face, STATIONS, far_rows, TOPS, MORTAR, CORE, holes=[HOLES[0], HOLES[3], HOLES[4]], loop=True, floor=CORE, tone=tone, rough=0.0)
    ragged(house, shard, SHARD_AT, [BOTTOM, 2.2, 4.4], SHARD_TOPS, MORTAR, CORE, rough=0.0)
    fallen(house)
    far = far_node(house, 'far')
    seen_as([far], [body])

export('landmark', __file__)
