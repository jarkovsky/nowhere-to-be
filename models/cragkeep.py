# The keep of the castle on the crag over the reservoir: a tall round tower of rubble whose wall comes forward to an edge
# on the side the way comes from, so that what was shot at it glanced off. Two thirds of the way up, a ring of stone
# brackets that carried a timber gallery once; above them it draws in and goes on up to a pointed roof of red tiles.
#
# Traced from the Hlíska, the keep of the castle of Zvíkov (see kit/cragstone for the photographs). What they give, with
# the width of the shaft as 1:
#   - from the yard to the eaves it is some three times as tall as it is wide, and narrows by a twelfth up to the brackets
#   - the edge runs from the ground to the eaves, of dressed granite; its two faces meet at a blunt angle
#   - a sloping course goes round 1.5 m up, and under that the foot is a hand wider
#   - the brackets are as far apart as they are deep, and over them the wall steps back by a hand or two
#   - the door is at the height of a second storey, to one side, over the two long beams of its landing; narrow slits over
#     one another here and there; square openings close under the eaves, in a band of smooth plaster
#   - the roof is two thirds as tall as it is wide, and flares out at its foot over the wall
# Its places are those of src/world/landmarks/gorgecastle.js: Y up from the courtyard, and the edge out along +Z, towards
# the gate. The crag falls away behind it, so that it goes on 6 m down. Angles go round from the edge by the right.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.cragstone import DAMP, GRANITE, HOLLOW, IRON, LIME, MORTAR, OAK, TILES, bracket, granite, rubble  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Place, chance, even_walls  # noqa: E402
from kit.lakestone import TURN, faceted, ragged, stone, triangles, weather  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'
#: How many triangles the whole may come to: what the rest leaves goes on drawn stones.
BUDGET = 4300

BOTTOM, PLINTH, RING, PLASTERED, EAVE, APEX = -6.0, 1.5, 19.6, 27.0, 28.5, 35.2
#: The heights the wall is cut at, and how far out its round is there.
ROUND = [(BOTTOM, 4.96), (-0.3, 4.84), (PLINTH - 0.2, 4.8), (PLINTH, 4.6), (5.6, 4.52), (10.2, 4.43), (14.8, 4.34), (RING, 4.25), (RING + 0.25, 3.98), (PLASTERED, 3.92), (EAVE, 3.9)]
#: Half the angle the two faces meet at, at the edge: they leave the round where they touch it.
BLUNT = math.radians(64)
TOUCH = math.pi / 2 - BLUNT
COUNT = 14
STATIONS = [0.0] + [TOUCH + (TURN - 2 * TOUCH) * k / COUNT for k in range(COUNT + 1)]
if PLAIN:
    MORTAR = LIME = DAMP = HOLLOW = '#a09d8f'


def out(y):
    for (y0, r0), (y1, r1) in zip(ROUND, ROUND[1:]):
        if y <= y1:
            return r0 + (r1 - r0) * (max(y, y0) - y0) / (y1 - y0)
    return ROUND[-1][1]


def face(angle, y, side, sunk=0.0):
    """The wall's face, as kit/lakestone asks for it: its back is a hand inside, where nothing is seen of it."""
    angle = (angle + math.pi) % TURN - math.pi
    reach = out(y) if side > 0 else 2.6
    if side > 0 and abs(angle) < TOUCH:
        # Along the flat face from where it touches the round to the edge.
        reach /= math.cos(TOUCH - abs(angle))
    reach -= sunk if side > 0 else -sunk
    return Vector((math.sin(angle) * reach, y, math.cos(angle) * reach))


def ground(angle):
    """About where the ground is at its foot: the courtyard's, and falling away at the back, over the water."""
    return -2.2 * max(0.0, -math.cos(angle - 0.3)) ** 2


def tone(i, low, high, side):
    return LIME if low > PLASTERED - 0.1 and side > 0 else MORTAR


def hole(degrees, low, high, across, glass, deep=0.24):
    """An opening in whichever piece of wall `degrees` falls in."""
    angle = math.radians(degrees) % TURN
    i = max(k for k, at in enumerate(STATIONS) if at <= angle)
    half = across / 2 / out(low)
    return (i, low, high, angle - half, angle + half, deep, GRANITE[2], glass)


DOOR = hole(67, 8.2, 10.0, 0.95, OAK, 0.22)
HOLES = [
    DOOR,
    hole(112, 12.4, 13.5, 0.3, DARK), hole(282, 7.6, 8.7, 0.3, DARK), hole(329, 15.9, 17.0, 0.3, PANES[2]), hole(40, 16.6, 17.7, 0.3, DARK),
    hole(190, 12.2, 13.3, 0.3, DARK), hole(180, 21.4, 22.7, 0.42, PANES[3]), hole(300, 21.6, 22.9, 0.42, PANES[1]), hole(63, 22.3, 23.5, 0.34, DARK),
    hole(38, 27.35, 28.05, 0.5, DARK), hole(325, 27.35, 28.05, 0.5, PANES[2]), hole(112, 27.35, 28.05, 0.5, PANES[0]), hole(208, 27.35, 28.05, 0.5, PANES[1]),
    hole(255, 27.35, 28.05, 0.5, DARK),
]
#: The levels of the shell's corners: those of its outline, and where an opening is cut in a piece of wall, clear of it.
LEVELS = [y for y, _ in ROUND]

start()
house = House()


def rows(i, side):
    if side < 0:
        return [BOTTOM, 14.0]
    found = list(LEVELS[:-1])
    for one in HOLES:
        if i in (one[0], (one[0] + 1) % len(STATIONS)):
            found = [y for y in found if not one[1] - 0.05 < y < one[2] + 0.05]
    return found


tops = [EAVE] * len(STATIONS)
# Two pieces of wall that share a station share its corners: an opening is kept clear of on both.
corners = ragged(house, face, STATIONS, rows, tops, MORTAR, MORTAR, holes=() if PLAIN else HOLES, loop=True, floor=MORTAR, tone=tone, rough=0.0, crease=32)
flat = faceted(face, STATIONS, loop=True)
# --- The roof: courses of tiles, flaring out at the foot over the wall, and its ball ------------------------------------
SIDES, COURSES = 18, 8
profile = [(3.6, EAVE - 0.05), (4.5, EAVE - 0.3)]
for k in range(COURSES + 1):
    share = k / COURSES
    reach = max(4.52 * (1 - share), 0.1)
    y = EAVE - 0.2 + (APEX - EAVE) * share - 0.35 * math.sin(math.pi * min(1.0, share / 0.55))
    if k < COURSES:
        profile += [(reach, y), (reach - 0.01, y + 0.07)]
    else:
        profile += [(0.06, y)]
house.lathe((0, 0, 0), profile, TILES[0], SIDES, 24, tones=None if PLAIN else TILES)
if not PLAIN:
    house.lathe((0, APEX - 0.35, 0), [(0.07, 0.0), (0.04, 0.3), (0.13, 0.42), (0.13, 0.52), (0.03, 0.62), (0.0, 1.5)], IRON, 6, 60)

keep_off = [(a, b, low - 0.3, high + 0.34) for _, low, high, a, b, *_ in HOLES]
if not PLAIN:
    # --- The edge: dressed granite from the plinth to the eaves, each stone folded round it ------------------------------
    y, n = PLINTH + 0.05, 0
    while y < PLASTERED - 0.5:
        high = 0.5 + 0.16 * chance(n, 4.7)
        if y < RING + 0.3 < y + high or y < RING < y + high:
            high = RING - 0.02 - y if y < RING - 0.2 else 0.5
            if y >= RING - 0.2:
                y = RING + 0.27
        low, top = y + 0.012, y + high - 0.012
        for s in (-1, 1):
            wide = (0.85 if (n % 2) == (s > 0) else 0.5) / out(low)
            stone(house, face, 1, min(0, s * wide), max(0, s * wide), low, top, granite(n, 4), proud=0.03, edge=0.006, per=out(low), salt=n * 2 + (s > 0))
        y += high
        n += 1
    keep_off += [(0.0, 0.24, PLINTH - 0.3, 30.0), (TURN - 0.24, TURN, PLINTH - 0.3, 30.0)]
    # --- The ring of brackets, and the two beams of the door's landing ---------------------------------------------------
    for k in range(22):
        angle = TURN * (k + 0.5) / 22
        foot = face(angle, RING, 1)
        away = Vector((math.sin(angle), 0, math.cos(angle)))
        bracket(house, Place((foot.x, 0, foot.z), (away.z, 0, -away.x)), RING + 0.14, 0.52, 0.27, 0.46, granite(k, 9))
    middle = (DOOR[3] + DOOR[4]) / 2
    for s in (-1, 1):
        angle = middle + s * 0.19
        foot = face(angle, 7.9, 1)
        away = Vector((math.sin(middle), 0, math.cos(middle)))
        house.box((-0.13, 7.62, -0.3), (0.13, 7.94, 1.5), granite(s + 3, 2), Place((foot.x, 0, foot.z), (away.z, 0, -away.x)), bevel=0.05)
    # Dressed stones round the openings: a long one over each, a sill under it.
    for n, (_, low, high, a, b, *_) in enumerate(HOLES):
        if low > PLASTERED:
            continue
        more, r = 0.17, out(low)
        stone(house, flat, 1, a - more / r, b + more / r, high + 0.015, high + 0.3, granite(n, 6), proud=0.045, per=r, salt=n)
        stone(house, flat, 1, a - more / r, b + more / r, low - 0.24, low - 0.015, granite(n, 7), proud=0.06, per=r, salt=n + 40)
    # --- The stones that are drawn: closest together low down, where the car stands under them ---------------------------
    count = (BUDGET - triangles(house)) // 6
    print('stones', count)
    R = 4.45
    bands = ((-1.2, PLINTH - 0.24, 0.09), (PLINTH + 0.05, 8.0, 0.4), (8.0, RING - 0.4, 0.33), (RING + 0.35, PLASTERED - 0.05, 0.18))
    wall = [(u + turn, y) for u, y in corners for turn in (0, TURN)]
    for k, (low, high, share) in enumerate(bands):
        rubble(house, flat, 0.0, TURN, low, high, int(count * share), wall, keep_off, per=R, salt=11 + k, rise=(0.24, 0.34), block=(0.34, 0.78))

body = house.node('body')
bake_shade([body], floor=False, reach=1.1, darkest=0.5)
#: How light the wall is by its height: its corners stand mostly at the openings, and their shade would run down it in streaks.
SHADES = [(BOTTOM, 0.62), (-0.2, 0.74), (PLINTH - 0.2, 0.9), (PLINTH, 0.86), (5.6, 0.97), (14.8, 1.0), (RING - 0.02, 0.9), (RING + 0.25, 0.84), (RING + 2.0, 0.97), (PLASTERED, 0.97)]
if not PLAIN:
    even_walls(body, MORTAR, SHADES)
    even_walls(body, LIME, [(PLASTERED - 0.1, 0.97), (EAVE - 0.5, 0.86), (EAVE, 0.7)])
if not PLAIN:
    def sheet(point):
        return (math.atan2(point.x, point.z) % TURN) * 4.45, point.y

    weather(body, sheet, lambda u: EAVE + 9.0, DAMP, foot=lambda u: ground(u / 4.45), reach=(3.0, 0.7), strength=(0.45, 0.0), mottle=0.1, salt=5)

    # --- From far off: the same round and edge with a wall for each change in it, the roof in its flare and its slope --------
    LEAN = [BOTTOM, -0.3, PLINTH - 0.2, PLINTH, 5.6, 14.8, RING, RING + 0.25, PLASTERED]
    ragged(house, face, STATIONS, lambda i, side: LEAN if side > 0 else [BOTTOM], tops, MORTAR, MORTAR, loop=True, floor=MORTAR, tone=tone, rough=0.0)
    for k in range(22):
        angle = TURN * (k + 0.5) / 22
        foot = face(angle, RING, 1)
        away = Vector((math.sin(angle), 0, math.cos(angle)))
        at = Place((foot.x, 0, foot.z), (away.z, 0, -away.x))
        house.loft([[at(u, y, d) for d, y in ((-0.1, RING + 0.14), (0.52, RING + 0.14), (0.45, RING - 0.1), (-0.1, RING - 0.32))] for u in (-0.135, 0.135)], GRANITE[0])
    house.lathe((0, 0, 0), [(3.6, EAVE - 0.05), (4.5, EAVE - 0.3), *profile[2::4], (0.05, APEX - 0.2)], TILES[0], SIDES, 24)
    # Its door, and the beams of the landing under that.
    door = (DOOR[3] + DOOR[4]) / 2
    foot, away = face(door, 9.0, 1), Vector((math.sin(door), 0, math.cos(door)))
    at = Place((foot.x, 0, foot.z), (away.z, 0, -away.x))
    house.box((-0.47, 8.2, -0.3), (0.47, 10.0, 0.04), OAK, at)
    for s in (-1, 1):
        house.box((s * 0.84 - 0.13, 7.62, -0.3), (s * 0.84 + 0.13, 7.94, 1.5), GRANITE[0], at)
    far = far_node(house, 'far')
    seen_as([far], [body])
    not_too_dark([far])

export('landmark', __file__)
