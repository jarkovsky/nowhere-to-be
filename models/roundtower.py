# The round tower of the castle ruin on the island in the lake: a keep of coursed stone, hollow, its wall a third
# of its width thick. Its rim is level most of the way round, with a tooth of wall left standing higher on one
# side; under the tooth it is torn from the ground up, the piece that came away leaning off beside it, and it
# leans the other way itself. A doorway under a long lintel looks into the yard.
#
# Traced from the Putna, the round tower of the castle of Michalovice by Mladá Boleslav, which was dug under in
# the nineteenth century, so that it tore in two and the parts lean apart:
#   https://commons.wikimedia.org/wiki/File:Michalovice_vez_putna_od_jv.jpg    (from the south-east, where it is torn)
#   https://commons.wikimedia.org/wiki/File:Michalovice,_hrad,_věž_Putna_(1).jpg    (from the other side)
# What the photographs give, with the tower's width as 1:
#   - the rim is level round three fifths of it, 1.8 above the ground where the ground is highest
#   - round the rest a tooth of wall stands 0.4 higher: upright where it ends, at the back, and broken down in
#     steps the other way round, to the rim
#   - it is laid in courses of roughly squared sandstone, grey and ochre with a pink block here and there, and
#     darker where the weather runs down it
#   - a square opening high in the tooth, another under the rim, a slit between; stones standing out at the rim
#   - the piece that came away is nearly two thirds of the tower wide at its foot and three quarters as tall as
#     the rim, narrowing upwards and broken off aslant, and leans some 12 degrees off; the tear it left is a
#     bite out of the round, not through to the hollow, and closes a little above it
#   - the tower itself leans 6.5 degrees the other way (as measured in 2026)
# This one is 6.1 m across, which is what the top of the knoll has room for, and laid in 26 courses to its rim
# where the real one has nearer 45: 0.3 to 0.54 m high, no two alike for long, in the sandstone of the real one,
# ochre and grey with a pink block here and there, which is the ring wall's that it stands in. Its courses lie level, each a little further over than
# the one under it, where those of the real one lean with it. The doorway at the ground is the castle's own:
# the real tower was entered high up. The torn piece is a little narrower than the real one, to stand clear of
# the ring wall that runs into the tower's side.
#
# Its places are those of src/world/landmarks/castle.js: X to the right as you stand in front of it, Y up, Z out
# of its front, which looks into the yard; its ground is the yard's, and the knoll falls away behind it, so it
# goes on 2 m down. Angles go round from the front by the right.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.house import House, Place, chance
from kit.lakestone import TURN, course, joints, leaning
from kit.works.base import bake_shade, darken_low

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

RADIUS, BATTER, WALL = 3.05, 0.14, 1.8
COURSE, BLOCKS = 0.42, 20
#: How many courses are under the yard's ground, up to the rim, and in the tooth.
BELOW, RIM, TOOTH = 5, 26, 7
#: The courses under this one are its foot, which is in the ground on one side or another of the knoll.
FOOT = 1
#: Which way it leans, and how far over it is for every metre up.
LEAN, OVER = math.radians(60), math.tan(math.radians(6.5))
#: Where it is torn, and to which course; the piece that came away leans off that way, and is this many courses.
TEAR, TORN = math.radians(230), 21
SHARD, SHARD_LEAN = 24, math.radians(12)
#: The tooth: its upright end, and where its lowest course ends the other way round.
TOOTH_FROM, TOOTH_TO = math.radians(170), math.radians(320)

STONES = ['#b3a88c', '#a69b80', '#bbb096', '#aaa18a']
WARM = ['#bea27c', '#b3947c', '#b7a47f']
WORN = ['#959080', '#8b8677']
MOSS = ['#8a9070', '#7f8767']
JOINT, CORE, LINING, HOLLOW = '#7a7466', '#8f8571', '#8e8775', '#3d3b36'
DARK, LINTEL, COPING, TOPS = '#2a2926', '#c6bca0', '#bfb69c', '#8d9072'
if PLAIN:
    STONES = WARM = WORN = MOSS = ['#a09d8f']
    JOINT = CORE = LINING = HOLLOW = DARK = LINTEL = COPING = TOPS = '#a09d8f'

STEP = TURN / BLOCKS


def levels():
    """Where every course begins. No two are as high for long, from 0.3 to 0.54 m, as stone comes from the quarry;
    those under the ground, those of the shaft and those of the tooth each come to what even courses would."""
    at, found = -BELOW * COURSE, {}
    for first, count in ((-BELOW, BELOW), (0, RIM), (RIM, TOOTH + 2)):
        high = [0.3 + 0.24 * chance(k, 9.4) for k in range(first, first + count)]
        for k, one in enumerate(high, first):
            found[k] = at
            at += one * count * COURSE / sum(high)
    found[RIM + TOOTH + 2] = at
    return found


LEVELS = levels()


def level(k):
    """Where course `k` begins: the first above the yard's ground is 0."""
    return LEVELS[k]


def out(k):
    """How far out the face of course `k` is: wider towards the ground, and no two alike. The foot spreads: each
    of its courses stands on the one under it all the way round, corners and all, so that where the ground falls
    away from one of them nothing of it hangs in the air."""
    down = 1 - (max(k, FOOT) + BELOW) / (BELOW + RIM)
    wide = RADIUS + BATTER * max(down, 0) ** 1.5
    return wide + 0.02 + 0.055 * (FOOT - k) if k < FOOT else wide + 0.024 * (chance(k, 4.7) - 0.5)


def over(k):
    """Where the middle of course `k` is, the tower leaning from its foot up."""
    reach = max((level(k) + level(k + 1)) / 2 - level(FOOT), 0) * OVER
    return (math.sin(LEAN) * reach, math.cos(LEAN) * reach)


def turn(k):
    """Each course is laid half a block round from the one under it."""
    return (k % 2) * STEP / 2 + 0.1 * STEP * (chance(k, 9.2) - 0.5)


def ground(angle):
    """About where the ground is at the foot of the wall: the yard's in front, and falling away from it round the
    back and most of all to the right, as the knoll does where the tower stands."""
    return -0.6 * (1 - math.cos(angle)) - 0.37 * math.sin(angle) - 0.235 * (1 - math.cos(2 * angle))


def stone(k):
    """The colour of a block of course `k` by where it is: moss on some near the ground round the back, where
    the sun does not come, and the weather's dark under the rim."""
    def pick(angle, i):
        back = (1 - math.cos(angle)) / 2
        roll = chance(k, i, 11.3)
        if level(k) < ground(angle) + 0.9 and chance(i, k, 6.1) < 0.15 + 0.3 * back:
            return MOSS[int(roll * len(MOSS))]
        if roll < 0.12:
            return WARM[int(roll / 0.12 * len(WARM))]
        if roll < 0.2 + (0.2 if k >= RIM - 4 else 0):
            return WORN[int(chance(i, k, 1.9) * len(WORN))]
        return STONES[int(chance(i, k, 3.3) * len(STONES))]
    return pick


def tear(k):
    """The tear at course `k`: a notch, widest and deepest near the ground, ragged, closing upwards. In the foot
    it opens a little with every course, so that each still stands on the one under it."""
    if k < FOOT:
        return (TEAR, 3.4 + 0.04 * (k + BELOW), 1.1 + 0.03 * (k + BELOW), CORE, HOLLOW, 4)
    t = (k + BELOW) / (TORN + BELOW)
    wide = (3.9 - 1.5 * t if t < 0.6 else 3.0 - 6.0 * (t - 0.6)) + 0.2 * (chance(k, 2.2) - 0.5)
    deep = 1.35 - 0.7 * t
    return (TEAR + 0.05 * (chance(k, 7.7) - 0.5), wide, deep, CORE, HOLLOW if t < 0.7 else CORE, 4 if wide > 2.2 else 2 if wide > 1.2 else 1)


#: The openings: (the first course, how many, the angle, how wide, how deep).
OPENINGS = [
    (RIM + 2, 2, math.radians(204), 0.55, 0.8),
    (RIM - 4, 2, math.radians(275), 0.5, 0.8),
    (RIM - 9, 2, math.radians(206), 0.24, 0.6),
    (17, 2, math.radians(22), 0.5, 0.8),
    (11, 2, math.radians(318), 0.24, 0.6),
    (8, 2, math.radians(100), 0.24, 0.6),
    (15, 2, math.radians(150), 0.24, 0.6),
]
DOOR = (0.0, 1.0, 1.15, 5)


def notches(k):
    cut = [(angle, wide, deep, LINING, DARK) for first, count, angle, wide, deep in OPENINGS if first <= k < first + count]
    if 0 <= k < DOOR[3]:
        cut.append((DOOR[0], DOOR[1], DOOR[2], LINING, DARK))
    if k < TORN:
        cut.append(tear(k))
    return cut


start()
house = House()

# --- The shaft: a course at a time, from under the ground to the rim ------------------------------------------------
for k in range(-BELOW, RIM):
    low, high = level(k), level(k + 1)
    long = [(-0.24, 0.24, LINTEL)] if k == DOOR[3] and not PLAIN else []
    if k < RIM - 2:
        # Solid through; the last of these is the floor of the hollow top.
        course(house, low, high, out(k), joints(BLOCKS, turn(k), slack=0.3 if k >= FOOT else 0.1, salt=k), stone(k), JOINT,
               HOLLOW if k == RIM - 3 else None, over(k), notches=notches(k), longs=long, wobble=0.02 if k >= FOOT else 0, salt=k)
        continue
    # The two courses of the rim are rings, each in two halves; of the top one a block is gone.
    gone = k == RIM - 1 and not PLAIN
    for a0, a1 in ((math.radians(32 if gone else 20), math.radians(170)), (math.radians(170), math.radians(376 if gone else 380))):
        course(house, low, high, out(k), joints(BLOCKS, turn(k), a0, a1, slack=0.3, salt=k), stone(k), JOINT, TOPS, over(k), RADIUS - WALL, LINING, CORE,
               notches=[one for one in notches(k) if a0 + 0.2 < one[0] % TURN < a1 - 0.2], salt=k)

# --- The tooth: each course broken off a block or so short of the one under it --------------------------------------
for j in range(TOOTH):
    k = RIM + j
    a0 = TOOTH_FROM + math.radians(2.5 * j * chance(j, 3.1))
    a1 = TOOTH_TO - math.radians(sum(5 + 22 * chance(i, 5.3) for i in range(j))) if j < TOOTH - 1 else TOOTH_FROM + math.radians(30)
    course(house, level(k), level(k + 1), out(k), joints(BLOCKS, turn(k), a0, a1, slack=0.3, salt=k), stone(k), JOINT, TOPS, over(k), RADIUS - WALL,
           LINING, CORE, notches=notches(k), salt=k)

if not PLAIN:
    # Stones standing out at the rim, that carried a gallery once.
    for degrees in (292, 338, 62, 118):
        angle = math.radians(degrees)
        cx, cz = over(RIM - 2)
        at = Place((cx + math.sin(angle) * RADIUS, 0, cz + math.cos(angle) * RADIUS), (math.cos(angle), 0, -math.sin(angle)))
        house.box((-0.17, level(RIM - 2) + 0.06, -0.3), (0.17, level(RIM - 1) - 0.04, 0.42), COPING, at, bevel=0.05)
    # And a few left lying on the rim.
    for degrees, back in ((95, 0.5), (128, 1.1), (350, 0.7)):
        angle = math.radians(degrees)
        cx, cz = over(RIM)
        at = Place((cx + math.sin(angle) * (RADIUS - back), 0, cz + math.cos(angle) * (RADIUS - back)),
                   (math.cos(angle + 0.4), 0, -math.sin(angle + 0.4)))
        house.box((-0.3, level(RIM) - 0.02, -0.2), (0.3, level(RIM) + 0.3, 0.22), STONES[degrees % 4], at, bevel=0.04)

# --- The piece that was torn away: what the tear is short of, set down a little off and leaning away -----------------
foot = (math.sin(TEAR) * (RADIUS + 0.3), level(-BELOW), math.cos(TEAR) * (RADIUS + 0.3))
away = leaning(foot, TEAR, SHARD_LEAN)
for k in range(-BELOW, SHARD - BELOW):
    angle, wide, deep = tear(min(k, TORN - 1))[:3]
    # In the foot it narrows upwards, as the tower's does; its top is broken off aslant, a little to one side.
    left = SHARD - BELOW - k
    wide = 3.3 - 0.02 * (k + BELOW) if k < FOOT else max(wide - 0.12, 1.5) * (1.0 if left > 4 else (0.3, 0.5, 0.72, 0.9)[left - 1])
    half = wide / 2 / out(k)
    aside = 0.04 * max(5 - left, 0)
    span = joints(BLOCKS, turn(k), angle - half + aside, angle + half + aside, slack=0.3, salt=k + 50)
    course(house, level(k), level(k + 1), out(k) + 0.3, span, stone(k), JOINT, TOPS, inner=out(k) + 0.3 - max(deep - 0.05, 0.85),
           lining=CORE, broken=CORE, salt=k + 50, at=away)

if not PLAIN:
    # Stones that fell from the tear, half in the ground between the two.
    for i, (degrees, reach, size) in enumerate(((208, 4.3, 0.5), (251, 4.3, 0.55), (228, 4.6, 0.42), (266, 3.8, 0.4), (190, 3.8, 0.36))):
        angle = math.radians(degrees)
        low = ground(angle) - 0.22 * (reach - 3.2)
        at = Place((math.sin(angle) * reach, 0, math.cos(angle) * reach), (math.cos(angle + i * 0.9), 0, -math.sin(angle + i * 0.9)))
        house.box((-size * 0.7, low - 0.9, -size / 2), (size * 0.7, low + 0.5 * size, size / 2), (STONES + WARM)[i], at, bevel=0.06)

body = house.node('body')

# --- Shade, the simple shape for far away, and out ------------------------------------------------------------------
# The ground is the yard's in front and 2 m lower behind, so none shades it: only its own foot is darker.
bake_shade([body], floor=False, reach=1.3, darkest=0.5)
darken_low(body, level(-BELOW), 1.4, 0.16)

if not PLAIN:
    FAR, SIDES = '#aca38c', 10
    for k0, k1 in ((-BELOW, 6), (6, 16), (16, RIM)):
        course(house, level(k0), level(k1), out((k0 + k1) // 2), joints(SIDES, slack=0), [FAR], FAR, None, over((k0 + k1) // 2), wobble=0)
    for k0, k1, a1 in ((RIM, RIM + 3, TOOTH_TO - math.radians(20)), (RIM + 3, RIM + TOOTH - 1, TOOTH_TO - math.radians(65))):
        course(house, level(k0), level(k1), RADIUS, joints(SIDES, 0, TOOTH_FROM, a1, slack=0), [FAR], FAR, TOPS, over(k0 + 1), RADIUS - WALL, LINING,
               CORE, wobble=0)
    course(house, level(-BELOW), level(SHARD - BELOW - 2), RADIUS + 0.3, [TEAR - 0.5, TEAR, TEAR + 0.5], [FAR], FAR, FAR, inner=RADIUS - 0.7, lining=CORE,
           broken=CORE, wobble=0, at=away)
    far = house.node('far')
    bake_shade([far], floor=False, reach=1.3, darkest=0.6)

export('landmark', __file__)
