# Masarykova chata, the mountain hut under Šerlich in the Orlické hory, opened in 1925: three floors that step
# back one above another, a skirt of roof round the foot of each, and a tall hipped roof over all of it.
#
# Traced from eighteen photographs of it on Wikimedia Commons: the three-quarter views from the terrace and from the
# car park, the end with the dining room seen square on, the long side with the name board through a long lens, and
# close views of the terrace, its steps and the pillar.
#
# What was measured from them, a ground-floor window being 1.4 m high and a door 2 m:
#   the ground floor   about 23 m by 14 m, L-shaped: the western three fifths stand 2.6 m further out to the valley;
#                      2.9 m from the floor to the eaves of the first skirt, the floor 1 m over the ground on a plinth of stone
#   the first floor    set back 1.15 m all round, 1.9 m of wall between the two skirts; the skirt under it at 53 degrees
#   the second floor   set back 0.75 m to the valley, 1.3 m at the west end, 2 m to the hill and 2.3 m at the east end; 1.4 m of
#                      wall; the skirt under it rises 1.45 m, at 52 degrees to the valley and about 30 to the hill and the east
#   the roof           17.6 m along its eaves, 9.7 m over the floor; the ridge 4 m above them along the length of the house;
#                      the wing to the valley under a roof of its own across it, 0.7 m higher; the east end hipped steeply (2 m
#                      in from the eaves) and rounded at its top; all of it flared at the foot
#   the corner to the car park (east and hill): the first floor stops 2.3 m short of it, under one slope that carries the skirt
#                      on up to the foot of the second floor
#   windows            upper floors: 0.9 m by 1.05 m in boxes 1.35 m wide that come 0.25 m forward and down into the skirt below,
#                      small ones 0.55 m wide to the hill; ground floor: two lights 1.05 m by 1.4 m, and groups of four lights
#                      to the dining room at the east end, a flat pilaster between each two
#   colours            mint boards below, salmon above with red-brown boxes and bands, green sheet on the roofs (squares on
#                      their points on the big roof, long panels on the skirts), brick-red chimneys, grey stone
#
# The game's shelf is 30 m across, so the plan is 4 per cent shorter than the house; the later extension on the
# hill side is left out, and the door it hides is given a porch; on the house the slope at the car park's corner
# runs on up to the eaves, here the corner of the second floor stands out of it.
#
#   hut              all of it but the windows: the house on its plinth, the terrace with its steps, the pillar with the
#                    bust, the firewood, the porch to the hill, the board for the name (the game writes it) and the flag
#   box.nn           a window of the upper floors in its box; port.nn, a small one
#   sash.nn          a ground-floor window of two lights; bay.nn, one of four; flowers.nn, a box of them under a bay
#   far              the same outline, plain
# Of each kind there are two or three meshes, alike but for their glass: lit in one turn or another at night, or dark.
#
# Its frame is that of src/world/landmarks/hut.js: the origin on the ground in the middle of the shelf, the front to the valley.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.grand import block, edges_of, framed, moulding, offset  # noqa: E402
from kit.house import DARK, PANES, House, Place, chance, even_walls, rect, toned  # noqa: E402
from kit.peaks import boxed, cased, logstack, masonry, panel_roof, rubble, seat, sheets, stairs, stand, swell, welded  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

MINT, PALE, SALMON, BROWN = '#a2d493', '#c6ebb6', '#cf9278', '#a9624f'
GREENS = ['#5e9a63', '#69a56c', '#55905b', '#72ae74']
STONES = ['#8a7b69', '#786a5a', '#998a78', '#6a5d50', '#927c64']
WHITE, COPING, BRICK, SOFFIT = '#f1ede2', '#b0a594', '#a8463a', '#5c5148'
TIMBER, DOOR, BRONZE, SLAB = '#6d5139', '#5d4633', '#4d5a50', '#9a6456'
LOGS, BARK = ['#d6b47c', '#c29b61', '#e2c793'], '#6a5644'

# --- The plan: every floor's walls, walked from the corner to the valley and the west (see kit/grand) ------------------
FLOOR = 1.0
GROUND = [(-13.4, 8.5), (0.0, 8.5), (0.0, 5.9), (9.2, 5.9), (9.2, -7.7), (-13.4, -7.7)]
FIRST_WHOLE = [(-12.25, 7.35), (-1.15, 7.35), (-1.15, 4.75), (8.05, 4.75), (8.05, -6.55), (-12.25, -6.55)]
NOTCH = 2.3
FIRST = FIRST_WHOLE[:4] + [(8.05, -6.55 + NOTCH), (8.05 - NOTCH, -6.55 + NOTCH), (8.05 - NOTCH, -6.55), FIRST_WHOLE[5]]
SECOND = [(-10.95, 6.6), (-1.9, 6.6), (-1.9, 4.0), (5.75, 4.0), (5.75, -4.55), (-10.95, -4.55)]
#: The eaves of each roof, and where it meets the wall behind it.
EAVE1, TOP1, EAVE2, TOP2, EAVE3, TOP3 = 3.85, 5.9, 7.75, 9.2, 10.72, 11.17
RIDGE, PEAK = 14.7, 15.4
#: A sheet of the roof from point to point, and how thick the eaves are.
SHEET, THICK = 1.8, 0.12
#: The walls of a floor by where they face, as the numbers of its outline's sides; the first floor has two more at its notch.
VALLEY_WING, INNER, VALLEY, EAST, HILL, WEST = range(6)
ground = [place for place, _ in edges_of(GROUND)]
first = [place for place, _ in edges_of(FIRST)]
second = [place for place, _ in edges_of(SECOND)]
FIRST_HILL, FIRST_WEST = 6, 7


def along(wall, x=None, z=None):
    """How far along a wall the point above `x`, or above `z`, is."""
    at = Vector((wall.at.x if x is None else x, 0, wall.at.z if z is None else z))
    return (at - wall.at).dot(wall.right)


def roofs(house, sheet, pitch):
    """The two skirts and the roof: with no `sheet` and a `pitch` longer than the house, the plain slopes of the far shape,
    whose eaves have no thickness. Returns the points of the roof, and each skirt's eaves and tops."""
    eave = THICK if sheet else 0.0
    courses = [(0, EAVE1), (0.5, (EAVE1 + TOP1) / 2), (1, TOP1)] if sheet else [(0, EAVE1), (1, TOP1)]
    skirts = [(offset(GROUND, 0.35), offset(FIRST_WHOLE, -0.05), EAVE1, TOP1)]
    panel_roof(house, *skirts[0][:2], courses, GREENS, pitch=pitch * 1.07, thick=eave, under=SOFFIT, salt=11)
    inner = offset(SECOND, -0.05)
    skirts.append((offset(FIRST, 0.35), inner[:4] + [(inner[3][0], FIRST[4][1])] * 2 + inner[4:], EAVE2, TOP2))
    panel_roof(house, *skirts[1][:2], [(0, EAVE2), (1, TOP2)], GREENS, pitch=pitch, thick=eave, under=SOFFIT, salt=23)

    # The one slope at the corner to the car park, which carries the first skirt on up to the foot of the second floor.
    (cx, cz), reach = skirts[0][1][4], NOTCH + 0.05
    foot = [Vector((cx, TOP1, cz)), Vector((cx, TOP1, cz + reach)), Vector((cx - reach, TOP1, cz + reach)), Vector((cx - reach, TOP1, cz))]
    apex = Vector((cx - reach, TOP2, cz + reach))
    faces = []
    sheets(faces, [foot[0], foot[1], apex], GREENS, sheet, salt=31)
    sheets(faces, [foot[3], foot[0], apex], GREENS, sheet, salt=32)
    faces += [([foot[1], foot[2], apex], GREENS[0]), ([foot[2], foot[3], apex], GREENS[0]), (foot, SOFFIT)]
    house.solid(welded(faces, foot + [apex]))

    # The roof itself: a flare round its foot, and over that the long roof and the wing's across it, in one.
    flare = offset(SECOND, -0.35)
    panel_roof(house, offset(SECOND, 0.45), flare, [(0, EAVE3), (1, TOP3)], GREENS, pitch=pitch * 1.07, thick=eave, under=SOFFIT, salt=41)
    g = [Vector((x, TOP3, z)) for x, z in flare]
    steep = (RIDGE - TOP3) / ((g[3].z - g[4].z) / 2)
    line = (g[3].z + g[4].z) / 2
    half = (g[1].x - g[0].x) / 2
    wing = (PEAK - TOP3) / half
    front = Vector((g[0].x + half, PEAK, g[0].z - half))
    back = Vector((g[0].x + half, PEAK, g[5].z + (PEAK - TOP3) / steep))
    meet = Vector((g[1].x - (RIDGE - TOP3) / wing, RIDGE, line))
    level = g[5].lerp(back, (RIDGE - TOP3) / (PEAK - TOP3))
    # The east end: steep to where it bends, 2.3 up for 1 in, and gently over the top.
    bend, low, high = 13.9, 2.3, 0.8
    x = g[3].x - (bend - TOP3) / low
    to_valley = Vector((x, bend, g[3].z - (bend - TOP3) / steep))
    to_hill = Vector((x, bend, g[4].z + (bend - TOP3) / steep))
    end = Vector((x - (RIDGE - bend) / high, RIDGE, line))
    faces = []
    sheets(faces, [g[0], g[1], front], GREENS, sheet, salt=51)
    sheets(faces, [g[5], g[0], front, back], GREENS, sheet, salt=52)
    sheets(faces, [g[1], g[2], meet, back, front], GREENS, sheet, salt=53)
    sheets(faces, [g[2], g[3], to_valley, end, meet], GREENS, sheet, salt=54)
    rise = sheets(faces, [g[4], g[5], level, end, to_hill], GREENS, sheet, salt=55)
    sheets(faces, [level, back, meet], GREENS, sheet, salt=55, ref=g[4], rise=rise)
    rise = sheets(faces, [g[3], g[4], to_hill, to_valley], GREENS, sheet, salt=56)
    sheets(faces, [to_valley, to_hill, end], GREENS, sheet, salt=56, ref=g[3], rise=rise)
    faces.append((g, SOFFIT))
    house.solid(welded(faces, g + [front, back, meet, level, to_valley, to_hill, end]))
    return dict(g=g, front=front, back=back, meet=meet, end=end, to_valley=to_valley, to_hill=to_hill, steep=steep, line=line, skirts=skirts)


def chimneys(house):
    house.chimney(-0.4, 0.45, 13.4, 16.1, 1.2, 0.85, BRICK, toned(BRICK, 0.8))
    house.chimney(-8.6, 3.9, 12.2, 14.6, 0.8, 0.7, BRICK, toned(BRICK, 0.8))


TERRACE = [(-13.44, 11.0), (3.0, 11.0), (3.0, 5.95), (0.05, 5.95), (0.05, 8.55), (-13.44, 8.55)]
PILLAR = [(2.0, 11.1), (3.1, 11.1), (3.1, 10.0), (2.0, 10.0)]
#: The ground floor as the two oblongs it is built of: the wing, and the main block reaching 5 cm into it.
WING = [GROUND[0], GROUND[1], (0.0, -7.7), GROUND[5]]
MAIN = [(-0.05, 5.9), GROUND[3], GROUND[4], (-0.05, -7.7)]
PORCH = [(-2.7, -7.75), (-0.3, -7.75), (-0.3, -9.2), (-2.7, -9.2)]

start()
house = House()

# --- The plinth, the terrace, its steps and the pillar with the bust -------------------------------------------------
# The plinth and the walls on it are each in two, the wing and the main block, the second a hand's breadth into the first:
# what stands on the ground is then two plain oblongs, and the corner between them is open. Each is one course of
# stones on a footing that is in the ground but for a finger's breadth, and so is left plain.
for outline, low, sides, salt in ((offset(WING, 0.1), -0.8, (0, 1), 1), ([(0.05, 6.0), (9.3, 6.0), (9.3, -7.83), (0.05, -7.83)], -0.75, (3,), 8)):
    block(house, offset(outline, 0.02), low, 0.06, STONES[3])
    rubble(house, outline, 0.05, FLOOR - 0.04, STONES, rows=1, pitch=2.1, top=COPING, plain=sides, salt=salt)
masonry(house, TERRACE, [-0.7, 0.08, 0.36, 0.63, FLOOR - 0.1], STONES, pitch=0.8, plain=(2, 3, 4), proud=0.22, salt=2, footing=5.0)
block(house, offset(TERRACE, 0.04), FLOOR - 0.1, FLOOR, COPING)
stairs(house, Place((2.0, FLOOR, 11.05), (0, 0, 1)), 1.8, 6, 0.32, FLOOR / 6, STONES[0], top=COPING)
# The cheeks of the steps, in two blocks that step down with them.
for x in (-0.2, 2.0):
    house.box((x, -0.4, 11.04), (x + 0.4, 0.78, 11.9), STONES[1], bevel=0.03, top=COPING)
    house.box((x + 0.01, -0.4, 11.85), (x + 0.39, 0.4, 12.75), STONES[2], bevel=0.03, top=COPING)
# The pillar leans in as it rises: 1.3 m square at the ground, 1.1 m under its cap.
masonry(house, PILLAR, [-0.6] + [0.12 + 3.18 * (k + (0.3 * (chance(k, 3.3) - 0.5) if 0 < k < 8 else 0.0)) / 8 for k in range(9)], STONES,
        pitch=[0.42, 0.42, 0.62, 0.62], batter=0.12, proud=0.3, salt=3, footing=1.6)
house.box((1.93, 3.3, 9.93), (3.17, 3.44, 11.17), COPING, bevel=0.04)
house.box((2.2, 0.2, 11.2), (2.9, 1.4, 11.31), SLAB, bevel=0.02)
house.lathe((2.55, 3.44, 10.55), [(0.3, 0.0), (0.33, 0.14), (0.12, 0.36), (0.11, 0.44), (0.17, 0.56), (0.165, 0.72), (0.2, 0.74), (0.19, 0.82), (0.0, 0.86)],
            BRONZE, sides=6, crease=50, phase=math.pi / 6)
# Firewood stacked against the terrace, the cut ends of the logs outwards.
logstack(house, Place((-7.5, -0.02, 11.06), (1, 0, 0)), 11, 3, LOGS, BARK, width=0.34, top=[(3, 2), (3, 3), (3, 4), (3, 5), (3, 8), (3, 9), (4, 3)],
         proud=[(1, 4), (2, 7)], salt=5)

# --- The walls --------------------------------------------------------------------------------------------------------
door = along(ground[HILL], x=-1.5)
entrance = framed(rect(1.5 - 0.55, FLOOR, 1.5 + 0.55, FLOOR + 2.15), DOOR, band=(0.13, PALE), deep=0.14, out=0.04, foot=False)
to_terrace = framed(rect(0.8, FLOOR - 0.03, 1.8, FLOOR + 2.1), DOOR, band=(0.13, PALE), deep=0.14, out=0.04, foot=False)
block(house, WING, FLOOR - 0.12, EAVE1 - 0.03, MINT, {1: [to_terrace], 2: [entrance]})
block(house, MAIN, FLOOR - 0.12, EAVE1 - 0.03, MINT)
block(house, FIRST, TOP1 - 0.3, EAVE2 - 0.03, SALMON)
block(house, SECOND, TOP2 - 0.3, EAVE3 - 0.05, SALMON)
# Each door's light and its lower panel, and a lamp beside it.
for wall, middle, lamp in ((ground[HILL], door, door + 0.95), (ground[INNER], 1.3, 2.2)):
    house.box((middle - 0.3, FLOOR + 1.25, -0.16), (middle + 0.3, FLOOR + 1.85, -0.115), PANES[3], wall)
    house.box((middle - 0.42, FLOOR + 0.12, -0.16), (middle + 0.42, FLOOR + 1.0, -0.12), toned(DOOR, 1.25), wall)
    house.lamp(wall, lamp, FLOOR + 2.0)
# A band under each of the upper eaves, red-brown as the boxes of the windows are.
for outline, top in ((FIRST, EAVE2), (SECOND, EAVE3)):
    moulding(house, outline, [(-0.02, top - 0.48), (0.05, top - 0.46), (0.05, top - THICK + 0.02), (-0.02, top - THICK + 0.02)], BROWN, closed=True)
# The ground floor's pilasters: flat ones between the windows of the dining room, and at the corners those that swell like casks.
for wall, spots in ((ground[EAST], [along(ground[EAST], z=z) for z in (5.55, 0.375, -1.875, -4.125, -6.375)]),
                    (ground[VALLEY], [along(ground[VALLEY], x=x) for x in (1.15, 3.45, 5.75, 8.05)])):
    for at in spots:
        house.box((at - 0.16, FLOOR - 0.04, -0.02), (at + 0.16, EAVE1 - 0.14, 0.05), PALE, wall)
for wall, at in ((ground[EAST], along(ground[EAST], z=-7.15)), (ground[VALLEY], along(ground[VALLEY], x=8.6)), (ground[VALLEY_WING], 0.55),
                 (ground[VALLEY_WING], 12.85), (ground[HILL], 0.55), (ground[WEST], 0.55), (ground[WEST], 15.65)):
    swell(house, wall, at, FLOOR, EAVE1 - 0.13, 0.64, 0.34, PALE)

# --- The roofs --------------------------------------------------------------------------------------------------------
roof = roofs(house, SHEET, 1.65)
# A roll of sheet along every hip and ridge.
ROLL = toned(GREENS[0], 1.14)
up = Vector((0, 1, 0))
for a, b in ((roof['g'][3], roof['to_valley']), (roof['to_valley'], roof['end']), (roof['g'][4], roof['to_hill']), (roof['to_hill'], roof['end']),
             (roof['end'], roof['meet']), (roof['meet'], roof['back']), (roof['front'], roof['back']), (roof['g'][0], roof['front']),
             (roof['g'][1], roof['front']), (roof['g'][5], roof['back'])):
    house.bar(a + up * 0.02, b + up * 0.02, up, 0.2, 0.09, ROLL)
for (eaves, tops, low, top), valleys in zip(roof['skirts'], ((2,), (2, 5))):
    for corner, ((ex, ez), (tx, tz)) in enumerate(zip(eaves, tops)):
        if corner not in valleys:
            house.bar((ex, low + 0.03, ez), (tx, top + 0.03, tz), up, 0.16, 0.07, ROLL)
chimneys(house)
# The low window that looks out of the roof to the hill, under a fold of the sheet.
EYE, WIDE, TALL = -1.3, 3.4, 0.8
base = TOP3 + (RIDGE - TOP3) * 0.42
z0 = roof['g'][4].z + (base - TOP3) / roof['steep']
arc = [(EYE - WIDE / 2 * math.cos(math.pi * k / 6), TALL * math.sin(math.pi * k / 6) ** 1.4) for k in range(7)]
brow = [Vector((x, base + h, z0 - 0.02)) for x, h in arc]
behind = [Vector((x, base + h, z0 + h / roof['steep'] + 0.05)) for x, h in arc]
faces = [(brow, toned(GREENS[2], 0.7)), (behind, SOFFIT), ([brow[0], behind[0], behind[6], brow[6]], SOFFIT)]
for k in range(6):
    faces.append(([brow[k], brow[k + 1], behind[k + 1], behind[k]], GREENS[k % 2]))
house.solid(faces)
eye = Place((EYE, base, z0 - 0.02), (-1, 0, 0))
house.box((-0.62, 0.2, 0.0), (0.62, 0.56, 0.03), WHITE, eye)
house.box((-0.55, 0.25, 0.0), (0.55, 0.51, 0.034), DARK, eye)
# Two aerials on the ridge.
for x, tall in ((2.2, 2.6), (-3.4, 1.9)):
    house.pipe([(x, RIDGE - 0.1, roof['line']), (x, RIDGE + tall, roof['line'])], 0.025, '#6f7274', sides=3)
    house.bar((x - 0.45, RIDGE + tall * 0.8, roof['line']), (x + 0.45, RIDGE + tall * 0.8, roof['line']), up, 0.03, 0.03, '#6f7274')

# --- The porch over the door to the hill --------------------------------------------------------------------------------
rubble(house, PORCH, -0.5, FLOOR - 0.02, STONES, rows=2, pitch=1.2, top=COPING, plain=(0,), salt=7)
stairs(house, Place((-0.3, FLOOR - 0.02, -9.15), (1, 0, 0)), 1.36, 6, 0.3, (FLOOR - 0.02) / 6, STONES[0], top=COPING)
for x in (-2.55, -0.45):
    house.box((x - 0.06, FLOOR - 0.03, -9.11), (x + 0.06, 3.14, -8.99), TIMBER, soft=True)
house.box((-2.75, 3.1, -9.13), (-0.25, 3.24, -8.97), TIMBER)
lean = [(-7.66, 3.52), (-9.4, 3.2), (-9.4, 3.27), (-7.66, 3.6)]
house.loft([[Vector((x, y, z)) for z, y in lean] for x in (-2.95, -0.05)], GREENS[1])

# --- The name board, without its name ---------------------------------------------------------------------------------
board = Place((-1.1, TOP2 + 0.75, -4.55), (-1, 0, 0))
house.box((-1.3, -0.52, -0.01), (1.3, 0.52, 0.05), BROWN, board)
house.box((-1.22, -0.45, 0.03), (1.22, 0.45, 0.075), WHITE, board)

# --- The flag on its pole, at the end of the terrace ------------------------------------------------------------------
POLE = (-12.9, 10.45)
house.pipe([(POLE[0], FLOOR - 0.05, POLE[1]), (POLE[0], 8.2, POLE[1])], 0.045, '#d8d4c8', sides=5)
house.lathe((POLE[0], 8.2, POLE[1]), [(0.045, 0.0), (0.075, 0.05), (0.0, 0.13)], '#c9a548', sides=5)
house.box((POLE[0] - 0.14, FLOOR - 0.01, POLE[1] - 0.14), (POLE[0] + 0.14, FLOOR + 0.22, POLE[1] + 0.14), STONES[0], bevel=0.03)
flag = Place((POLE[0] + 0.05, 7.5, POLE[1]), (1, 0, 0))
wave = [(0.0, 0.0), (0.8, 0.0), (1.15, 0.09), (1.5, -0.05)]
for low, high, tone in ((0.0, 0.5, '#f1ede2'), (-0.5, 0.0, '#c8302a')):
    house.loft([[flag(u, v, d + t) for v, t in ((low, -0.012), (high, -0.012), (high, 0.012), (low, 0.012))] for u, d in wave], tone)
house.loft([[flag(0.0, v, t) for v, t in ((-0.5, -0.02), (0.5, -0.02), (0.5, 0.02), (-0.5, 0.02))], [flag(0.75, 0.0, -0.02)] * 2 + [flag(0.75, 0.0, 0.02)] * 2], '#2b5a9c')

body = house.node('hut')

# --- The windows: one of each kind drawn, the rest copies of it set along the walls --------------------------------------
panes = House()
here = Place((0, 0, 0), (1, 0, 0))
drawn, numbers, placed = {}, {}, []


def put(kind, glasses, draw, wall, u, v):
    """Sets a window of a `kind` on a wall: drawn, the first time one with its glass is wanted, and a copy of that after."""
    numbers[kind] = numbers.get(kind, 0) + 1
    glass = glasses[int(chance(numbers[kind], len(kind), 7.3) * len(glasses))]
    name = '%s.%02d' % (kind, numbers[kind])
    if (kind, glass) in drawn:
        placed.append(stand(name, drawn[kind, glass], wall, u, v))
    else:
        draw(glass)
        drawn[kind, glass] = seat(panes.node(name), wall, u, v)
        placed.append(drawn[kind, glass])


def box(glass):
    boxed(panes, here, 0.68, -1.5, 0.75, 0.25, (0.9, 1.05, 0.0), BROWN, WHITE, glass)


def port(glass):
    boxed(panes, here, 0.42, -1.5, 0.75, 0.25, (0.55, 0.7, 0.12), BROWN, WHITE, glass, bars=0)


def sash(glass):
    cased(panes, here, 1.05, 1.4, PALE, WHITE, glass, bars=(1, 0), sill=(0.1, PALE))


def bay(glass):
    cased(panes, here, 1.55, 1.4, PALE, WHITE, glass, bars=(3, 1), sill=(0.1, PALE))


def flowers(_):
    panes.box((-0.7, -0.42, 0.02), (0.7, -0.22, 0.3), TIMBER, here)
    for k, tone in enumerate(('#c8553d', '#d98a9c', '#c8553d', '#dcb04a')):
        panes.lathe((-0.51 + k * 0.34, -0.3, 0.17), [(0.06, 0.0), (0.18, 0.16), (0.0, 0.34)], tone, 4, 80, phase=k)


BOXES, PORTS = [PANES[0], PANES[2], DARK], [PANES[1], DARK]
for walls, v, spots in (
    (first, TOP1 + 1.0, [(VALLEY_WING, 'x', (-11.0, -8.6, -5.6)), (INNER, 'z', (6.05,)), (VALLEY, 'x', (0.6, 2.4, 4.2)), (EAST, 'z', (-1.45, -3.25)),
                         (FIRST_HILL, 'x', (1.96, -1.97)), (FIRST_WEST, 'z', (4.5, 0.4, -3.7))]),
    (second, TOP2 + 0.75, [(VALLEY, 'x', (0.6, 2.4)), (EAST, 'z', (-2.3,)), (HILL, 'x', (4.13, 1.87)), (WEST, 'z', (3.2, -1.2))]),
):
    for side, axis, where in spots:
        for at in where:
            put('box', BOXES, box, walls[side], along(walls[side], **{axis: at}), v)
for walls, side, v, where in ((first, FIRST_HILL, TOP1 + 1.0, (-4.87, -6.0, -7.3, -8.76, -9.86)), (second, HILL, TOP2 + 0.75, (-3.87, -4.72)),
                              (second, VALLEY_WING, TOP2 + 0.75, (-9.3, -8.45))):
    for x in where:
        put('port', PORTS, port, walls[side], along(walls[side], x=x), v)
SILL = FLOOR + 0.95
for side, axis, where in ((VALLEY_WING, 'x', (-11.6, -9.2, -6.8, -4.4, -2.0)), (HILL, 'x', (7.3, 5.2, 3.1, 1.0, -5.0, -7.6, -10.2)),
                          (WEST, 'z', (5.5, 2.0, -1.5, -5.0))):
    for at in where:
        put('sash', [PANES[1], DARK], sash, ground[side], along(ground[side], **{axis: at}), SILL)
for side, axis, where in ((VALLEY, 'x', (2.3, 4.6, 6.9)), (EAST, 'z', (-0.75, -3.0, -5.25))):
    for at in where:
        put('bay', [PANES[0]], bay, ground[side], along(ground[side], **{axis: at}), SILL)
for z in (-0.75, -3.0, -5.25):
    put('flowers', [None], flowers, ground[EAST], along(ground[EAST], z=z), SILL)

# --- The far shape: the same floors, roofs and stone, plain -----------------------------------------------------------
# Plain blocks for all that is more than a stride across: it takes its colours and its shade from the hut itself, last of all.
plain = House()
for outline, low, high, tone in ((offset(GROUND, 0.1), -0.8, FLOOR - 0.04, STONES[0]), (offset(TERRACE, 0.1), -0.7, FLOOR, COPING), (GROUND, FLOOR - 0.1, EAVE1 - 0.03, MINT),
                                 (FIRST, TOP1 - 0.3, EAVE2 - 0.03, SALMON), (SECOND, TOP2 - 0.3, EAVE3 - 0.05, SALMON), (offset(PILLAR, 0.04), -0.6, 3.4, STONES[0]),
                                 (PORCH[:1] + [(1.1, -7.75), (1.1, -9.2)] + PORCH[3:], -0.5, FLOOR - 0.02, STONES[0])):
    block(plain, outline, low, high, tone)
roofs(plain, None, 100)
plain.box((-1.0, 13.4, 0.02), (0.2, 16.1, 0.88), BRICK)
plain.box((-9.0, 12.2, 3.55), (-8.2, 14.6, 4.25), BRICK)
# The steps of the terrace between their cheeks (those of the porch are in its block); the firewood; the porch's roof.
plain.box((-0.2, -0.4, 11.0), (2.4, 0.6, 12.5), STONES[1])
plain.box((-7.5, -0.4, 11.06), (-3.76, 1.02, 11.64), LOGS[0])
plain.loft([[Vector((x, y, z)) for z, y in lean] for x in (-2.95, -0.05)], GREENS[1])
# The two doors below their lights (the game sets the glass on the wall itself), the board for the name and the flag.
plain.box((-2.05, FLOOR, -7.74), (-0.95, FLOOR + 1.2, -7.68), DOOR)
plain.box((-0.02, FLOOR, 6.7), (0.04, FLOOR + 1.2, 7.7), DOOR)
plain.box((-2.35, TOP2 + 0.27, -4.63), (0.15, TOP2 + 1.23, -4.53), WHITE)
plain.box((POLE[0] - 0.045, FLOOR - 0.05, POLE[1] - 0.045), (POLE[0] + 0.045, 8.2, POLE[1] + 0.045), '#d8d4c8', soft=True)
plain.box((POLE[0] + 0.05, 7.0, POLE[1] - 0.03), (POLE[0] + 1.55, 8.0, POLE[1] + 0.03), '#f1ede2')
far = plain.node('far')

windows = list(drawn.values())
bake_shade([body], among=[body, *placed], reach=1.2, darkest=0.5)
bake_shade(windows, floor=False, reach=0.5, darkest=0.62)
bake_shade([far], among=[far], reach=1.5, darkest=0.6)
even_walls(body, MINT, [(FLOOR - 0.1, 0.8), (FLOOR + 0.7, 1.0), (EAVE1 - 0.8, 1.0), (EAVE1 - 0.03, 0.74)])
even_walls(body, SALMON, [(TOP1, 0.84), (TOP1 + 0.5, 1.0), (EAVE2 - 0.6, 1.0), (EAVE2, 0.76), (TOP2, 0.84), (TOP2 + 0.4, 1.0), (EAVE3 - 0.5, 1.0), (EAVE3, 0.76)])
take_after(far, [body, *placed])
for node in (body, *windows, far):
    print('NOTE', node.name, sum(len(f.vertices) - 2 for f in node.data.polygons))
export('landmark', __file__)
