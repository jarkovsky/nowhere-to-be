# The fishing hut on the river: a lift-net fisher's hut of the Danube, a boarded room and a roofed veranda on one
# platform, carried on tall braced stilts over the bank.
#
# Traced from hut no. 3 on the Danube Canal in Vienna (48.1737 N, 16.4744 E), photographed from the water in
# September 2016: commons.wikimedia.org/wiki/File:Daubelhütte,_fischerhütte.1.jpg (Silvano En., CC BY-SA 4.0).
# Taken from it, with a paling of its rail at 1.0 m as the measure:
#   the platform        6.0 m along the river by 5.3 m, its floor 2.5 m over the ground
#   the stilts          three by three, 0.17 m square, each with a brace to either side that leaves it 1.3 m
#                       under the beams and meets them 1.0 m out
#   the room            4.5 by 4.0 m in the corner away from the river, so the veranda runs along the river side
#                       (1.3 m deep) and round one end (1.5 m)
#   the roof plate      2.2 m over the floor, on posts 0.12 m square with a knee brace at each head
#   the roof            one low gable over everything, its ridge along the river: it rises 0.8 m in 2.65 m (17
#                       degrees) and hangs over 0.45 m at the eaves; dark felt, white barge and eaves boards,
#                       the gables boarded upright; a white gutter on the river side and its pipe down one corner
#   the rail            upright palings 0.13 m wide every 0.19 m, 1.0 m high
#   the walls           dark brown boards, upright; white frames; a stove pipe through the back slope
#
# Its places are those of src/world/landmarks/fishing.js: X to the right as you stand between it and the river,
# Y up, Z out of its front, towards the water (see kit/house). The veranda's end is on the right, as on the
# photograph; the game stands it as its mirror image, the end towards the track.
#
# Blender -b --factory-startup -P models/fishinghut.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import DARK, PANES, House, Opening, Place, rect, toned, window  # noqa: E402
from kit.valley import battens, brace, flight, hoop, logs, pickets, squared, upright  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

#: The platform, the floor, the roof plate and the ridge.
WIDE, DEEP, FLOOR, PLATE, RIDGE = 6.0, 5.3, 2.5, 4.7, 5.5
W, D = WIDE / 2, DEEP / 2
#: The room: from the left end to here, and from the back to here.
ROOM_X, ROOM_Z = 1.5, 1.35
#: Where the stilts stand, and the line the veranda's posts and its rail stand on.
ROWS_X, ROWS_Z = (-W + 0.12, 0.0, W - 0.12), (-D + 0.12, 0.0, D - 0.12)
EDGE_X, EDGE_Z = W - 0.1, D - 0.1
#: How far the roof hangs over at the eaves and at the gables.
OVER, ENDS = 0.45, 0.32
STEEP = (RIDGE - PLATE) / D

BOARD, POST, BEAM = '#80593c', '#5c4231', '#664a36'
LATH = toned(BOARD, 0.86)
PALING = ['#74513a', '#7d583d', '#6b4a35']
DECK = ['#a08463', '#94785a', '#ab8f6c']
WHITE, TEAL, BLUE = '#efe9d8', '#3f7a88', '#3d6c9c'
FELT = ['#6c665c', '#736d62', '#656056', '#787166']
ZINC, IRON, STONE = '#dcdbd2', '#4b4f52', '#9a968b'
BARK, SPLIT = ['#6f5540', '#7b5f47', '#64503f'], '#cfae7c'


def under(z, slack=0.02):
    """How high the underside of the roof is at `z`."""
    return RIDGE - slack - abs(z) * STEEP


start()
house = House()

# --- What it stands on ---------------------------------------------------------------------------------
# Nine stilts, each on a flat stone. Those of the front and the back row have a brace to either side along the
# river, and those of the two ends one across as well. They carry a pair of beams in each row, joists across those and the boards.
for x in ROWS_X:
    for z in ROWS_Z:
        upright(house, x, z, -0.4, FLOOR - 0.2, 0.17, POST)
        house.box((x - 0.24, -0.3, z - 0.24), (x + 0.24, 0.09, z + 0.24), STONE, top=toned(STONE, 1.06))
        for way in (-1, 1):
            if -W < x + way < W and z != 0:
                brace(house, (x + way * 0.07, FLOOR - 1.6, z), (x + way * 1.05, FLOOR - 0.4, z), 0.13, 0.07, BEAM)
            if abs(x) > 1 and -D < z + way < D:
                brace(house, (x, FLOOR - 1.45, z + way * 0.07), (x, FLOOR - 0.2, z + way * 0.95), 0.12, 0.07, BEAM)
for z in ROWS_Z:
    for side in (-1, 1):
        squared(house, (-W + 0.01, FLOOR - 0.31, z + side * 0.125), (W - 0.01, FLOOR - 0.31, z + side * 0.125), 0.08, 0.24, BEAM)
for k in range(6):
    x = -W + 0.06 + (WIDE - 0.12) * k / 5
    squared(house, (x, FLOOR - 0.12, -D + 0.02), (x, FLOOR - 0.12, D - 0.02), 0.07, 0.14, toned(BEAM, 0.94))
# The boards: single ones where the veranda is, and one sheet of them under the room.
house.deck((-W, FLOOR, ROOM_Z - 0.08), (W, FLOOR, D), DECK, 6, thick=0.05, gap=0.02)
house.deck((ROOM_X - 0.08, FLOOR, -D), (W, FLOOR, ROOM_Z - 0.08), DECK, 15, thick=0.05, gap=0.02)
house.box((-W, FLOOR - 0.05, -D), (ROOM_X - 0.08, FLOOR - 0.005, ROOM_Z - 0.08), DECK[1])
# A board round the edge of it all, over the ends of the joists.
for a, b in (((-W - 0.02, D + 0.015), (W + 0.02, D + 0.015)), ((-W - 0.02, -D - 0.015), (W + 0.02, -D - 0.015)),
             ((-W - 0.015, -D), (-W - 0.015, D)), ((W + 0.015, -D), (W + 0.015, D))):
    squared(house, (a[0], FLOOR - 0.12, a[1]), (b[0], FLOOR - 0.12, b[1]), 0.03, 0.2, POST)

# --- The room ------------------------------------------------------------------------------------------
THICK = 0.14
MIDDLE_X, MIDDLE_Z = (-W + ROOM_X) / 2, (-D + ROOM_Z) / 2
front = Place((MIDDLE_X, 0, ROOM_Z), (1, 0, 0))
right = Place((ROOM_X, 0, MIDDLE_Z), (0, 0, -1))
left = Place((-W + 0.03, 0, MIDDLE_Z), (0, 0, 1))
back = Place((MIDDLE_X, 0, -D + 0.03), (-1, 0, 0))
HALF_X, HALF_Z = (ROOM_X + W) / 2, (ROOM_Z + D) / 2
CASING = dict(frame=WHITE, border=0.05, casing=(0.085, WHITE), out=0.03, deep=0.09)
finish = []


def light(place, u, v, wide, high, glass, bars=(1, 1), sill=True):
    """A window in white boards, with a sill."""
    hole, done = window(place, u, v, wide, high, glass, bars=bars, **CASING)
    finish.append(done)
    if sill:
        reach = wide / 2 + 0.17
        finish.append(lambda made: made.sill(place, u - reach, u + reach, v - high / 2 - 0.12, 0.1, WHITE, thick=0.05))
    return hole


# The front, towards the river: a broad window with its shutters folded back, a small one, and the hut's number.
broad = light(front, 0.55, FLOOR + 1.38, 1.25, 0.95, PANES[0], bars=(2, 1))
small = light(front, -1.45, FLOOR + 1.5, 0.6, 0.7, DARK)
top_front = under(ROOM_Z)
# Each wall stops a hair short of the face of the one it meets: its end is then inside that one, not flush with it.
house.slab_wall(front, [(FLOOR, -HALF_X + 0.034, HALF_X - 0.004), (top_front, -HALF_X + 0.034, HALF_X - 0.004)], [broad, small], BOARD, THICK, (FLOOR + 1.0,))
battens(house, front, -HALF_X + 0.1, HALF_X - 0.02, FLOOR + 0.02, lambda u: top_front - 0.02, (broad, small), LATH)
for side in (-1, 1):
    u0, u1 = sorted((0.55 + side * 0.78, 0.55 + side * 1.2))
    house.shutter(front, u0, FLOOR + 0.87, u1, FLOOR + 1.9, WHITE)
house.box((-0.62, FLOOR + 1.62, 0.0), (-0.34, FLOOR + 1.9, 0.045), WHITE, front)
house.box((-0.595, FLOOR + 1.645, 0.04), (-0.365, FLOOR + 1.875, 0.052), BLUE, front)

# The end, towards the veranda's broad end: the door, with a pane in it, and a window beside it.
pane, glaze = window(right, -0.95, FLOOR + 1.47, 0.42, 0.5, PANES[1], toned(TEAL, 1.3), 0.045, casing=(0.01, toned(TEAL, 1.3)), out=0.02, deep=0.04)
door = Opening(rect(-1.38, FLOOR + 0.05, -0.52, FLOOR + 2.02), [
    (0.13, 0, WHITE), (0.13, 0.035, WHITE), (0.045, 0.035, WHITE), (0.045, -0.025, WHITE), (0, -0.025, WHITE), (0, -0.055, WHITE)],
    (TEAL, [pane, Opening(rect(-1.22, FLOOR + 0.3, -0.68, FLOOR + 1.0), [(0.045, 0, toned(TEAL, 0.8)), (0, -0.022, toned(TEAL, 0.8))], TEAL)], ()), foot=False)
beside = light(right, 0.75, FLOOR + 1.42, 0.8, 0.85, PANES[2])
far_end, near_end = HALF_Z - 0.034, -HALF_Z + 0.004
lean_back = MIDDLE_Z + (RIDGE - 0.02 - top_front) / STEEP
house.slab_wall(right, [(FLOOR, near_end, far_end), (under(-D + 0.03), near_end, far_end), (top_front, near_end, MIDDLE_Z + (RIDGE - 0.02 - top_front) / STEEP),
                        (RIDGE - 0.02, MIDDLE_Z, MIDDLE_Z)], [door, beside], BOARD, THICK, (FLOOR + 1.0,))
battens(house, right, near_end + 0.1, far_end - 0.02, FLOOR + 0.02, lambda u: under(MIDDLE_Z - u) - 0.02, (door, beside), LATH, first=near_end + 0.16)
house.box((-0.62, FLOOR + 0.98, -0.08), (-0.56, FLOOR + 1.1, -0.01), IRON, right, soft=True)
house.lamp(right, -0.18, FLOOR + 1.85, IRON)
# A step of one board at the door.
house.box((-1.45, FLOOR, 0.0), (-0.45, FLOOR + 0.045, 0.26), DECK[2], right)

# The other end and the back, which stand on the edge of the platform: a window in each.
for place, half, hole in ((left, HALF_Z, light(left, 0.2, FLOOR + 1.45, 0.8, 0.85, DARK)), (back, HALF_X, light(back, -0.6, FLOOR + 1.5, 0.7, 0.7, PANES[3]))):
    house.slab_wall(place, [(FLOOR - 0.02, -half + 0.034, half - 0.034), (PLATE - 0.02, -half + 0.034, half - 0.034)], [hole], BOARD, THICK, (FLOOR + 1.0,))
    battens(house, place, -half + 0.1, half - 0.1, FLOOR, lambda u: PLATE - 0.04, (hole,), LATH)
for done in finish:
    done(house)
glaze(house)

# --- The veranda ---------------------------------------------------------------------------------------
# Posts up to the plate, a knee brace at each head, and the rail of palings between them.
POSTS = ((-EDGE_X, EDGE_Z), (0.0, EDGE_Z), (EDGE_X, EDGE_Z), (EDGE_X, 0.0), (EDGE_X, -EDGE_Z))
for x, z in POSTS:
    upright(house, x, z, FLOOR - 0.01, PLATE - 0.13, 0.12, POST)
    for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        on_front, on_end = z == EDGE_Z and dz == 0, x == EDGE_X and dx == 0
        if (on_front or on_end) and abs(x + dx * 0.6) < W and abs(z + dz * 0.6) < D:
            brace(house, (x + dx * 0.05, PLATE - 0.72, z + dz * 0.05), (x + dx * 0.52, PLATE - 0.17, z + dz * 0.52), 0.085, 0.055, BEAM)
squared(house, (-W + 0.02, PLATE - 0.07, EDGE_Z), (W - 0.02, PLATE - 0.07, EDGE_Z), 0.12, 0.14, BEAM)
squared(house, (EDGE_X, PLATE - 0.07, EDGE_Z - 0.06), (EDGE_X, PLATE - 0.07, -D + 0.02), 0.12, 0.14, BEAM)
RAIL = FLOOR + 1.0
for k, (a, b, face) in enumerate((
        ((-EDGE_X + 0.06, EDGE_Z), (-0.06, EDGE_Z), (0, 0, 1)), ((0.06, EDGE_Z), (EDGE_X - 0.06, EDGE_Z), (0, 0, 1)),
        ((EDGE_X, EDGE_Z - 0.06), (EDGE_X, 0.06), (1, 0, 0)), ((EDGE_X, -0.06), (EDGE_X, -EDGE_Z + 0.06), (1, 0, 0)),
        ((-EDGE_X, ROOM_Z), (-EDGE_X, EDGE_Z - 0.06), (-1, 0, 0)))):
    pickets(house, a, b, FLOOR + 0.07, RAIL, PALING, face, rail=POST, salt=k)

# The steps down from the broad end of the veranda, out of the back.
STEP_X = 2.2
flight(house, (STEP_X, FLOOR, -D - 0.02), (STEP_X, 0.0, -D - 3.3), 1.0, 12, POST, DECK[0], rail=BEAM)
upright(house, ROOM_X + 0.14, -EDGE_Z, FLOOR - 0.01, FLOOR + 1.05, 0.09, POST)

# --- The roof ------------------------------------------------------------------------------------------
# The gables, boarded upright over a white board, and the two slopes of felt in courses.
for x, way in ((-W + 0.07, -1), (W - 0.07, 1)):
    gable = Place((x, 0, 0), (0, 0, -way))
    house.slab_wall(gable, [(PLATE - 0.02, -D + 0.02, D - 0.02), (RIDGE - 0.03, 0, 0)], [], BOARD, 0.1)
    battens(house, gable, -D + 0.1, D - 0.1, PLATE + 0.1, lambda u: under(u, 0.06), (), LATH, pitch=0.3)
    house.box((-D + 0.02, PLATE - 0.03, 0.0), (D - 0.02, PLATE + 0.1, 0.03), WHITE, gable)
roof = house.gable_roof(DEEP, WIDE, PLATE, RIDGE, FELT, 7, over=OVER, ends=ENDS, axis='x', pieces=4, thick=0.07, step=0.028,
                        under=toned(BEAM, 1.15), edge=toned(FELT[2], 0.8))
house.barge(roof, WHITE, high=0.2, thick=0.045, up=0.03)
house.ridge_cap(roof, toned(FELT[2], 0.88), wide=0.2, thick=0.03, more=0.02)
# The white boards along the eaves, the gutter on the river side and its pipe down the far corner.
EAVE = PLATE - OVER * STEEP
for side in (-1, 1):
    z = side * (D + OVER)
    house.box((-W - ENDS + 0.03, EAVE - 0.1, min(z, z + side * 0.03)), (W + ENDS - 0.03, EAVE + 0.08, max(z, z + side * 0.03)), WHITE)
GUTTER = D + OVER + 0.11
house.gutter((-W - ENDS + 0.05, EAVE + 0.02, GUTTER), (W + ENDS - 0.05, EAVE + 0.02, GUTTER), (0, 0, 1), ZINC, size=0.075)
PIPE_X, PIPE_Z = -EDGE_X - 0.17, EDGE_Z + 0.02
house.pipe([(PIPE_X, EAVE - 0.02, GUTTER), (PIPE_X, EAVE - 0.2, GUTTER), (PIPE_X, EAVE - 0.62, PIPE_Z), (PIPE_X, 0.42, PIPE_Z),
            (PIPE_X - 0.1, 0.2, PIPE_Z + 0.05), (PIPE_X - 0.75, 0.07, PIPE_Z + 0.35)], 0.04, ZINC, 6)
for y in (FLOOR - 0.7, 0.9):
    house.box((PIPE_X - 0.06, y, PIPE_Z - 0.06), (-EDGE_X, y + 0.04, PIPE_Z + 0.06), IRON, soft=True)

# The stove's pipe through the back slope, with a collar where it comes out and a cowl on three legs.
SX, SZ = -1.7, -1.25
house.lathe((SX, 0, SZ), [(0.075, under(SZ) - 0.1), (0.075, RIDGE + 0.62)], IRON, 8, 50)
house.lathe((SX, 0, SZ), [(0.17, under(SZ) + 0.02, toned(IRON, 1.35)), (0.09, under(SZ) + 0.3)], toned(IRON, 1.35), 8, 50)
house.lathe((SX, 0, SZ), [(0.17, RIDGE + 0.7), (0.0, RIDGE + 0.82)], toned(IRON, 0.8), 8, 50)
for k in range(3):
    turn = 2 * math.pi * k / 3
    x, z = SX + math.cos(turn) * 0.07, SZ + math.sin(turn) * 0.07
    house.box((x - 0.012, RIDGE + 0.6, z - 0.012), (x + 0.012, RIDGE + 0.72, z + 0.012), toned(IRON, 0.8), soft=True)

# --- What makes it lived in ----------------------------------------------------------------------------
# A bench against the front wall under the small window, a bucket, and a lifebuoy on the post at the corner.
seat = front.moved(-1.45, FLOOR, 0.0)
for u in (-0.55, 0.55):
    house.box((u - 0.03, 0, 0.04), (u + 0.03, 0.42, 0.36), POST, seat)
house.box((-0.72, 0.42, 0.02), (0.72, 0.465, 0.2), DECK[2], seat)
house.box((-0.72, 0.42, 0.215), (0.72, 0.465, 0.4), DECK[0], seat)
house.lathe((0.35, 0, EDGE_Z - 0.32), [(0.13, FLOOR), (0.16, FLOOR + 0.3, '#33484e'), (0.14, FLOOR + 0.285)], '#5f8a96', 10, 50)
hoop(house, (EDGE_X + 0.085, FLOOR + 1.55, EDGE_Z - 0.0), (1, 0, 0), 0.24, 0.055, ['#d9532f', WHITE], 12, 6, 2)

# Two rods: one leaning in the corner by the door, one in its rest on the rail, out over the water.
ROD, CORK, REEL = '#3f3a34', '#b58f5e', '#8a8f93'


def rod(butt, tip, bend):
    butt, tip = [__import__('mathutils').Vector(p) for p in (butt, tip)]
    way = tip - butt
    grip = butt + way * 0.16
    middle = butt + way * 0.6 + __import__('mathutils').Vector(bend)
    house.pipe([tuple(butt), tuple(grip)], 0.022, CORK, 6)
    house.pipe([tuple(grip), tuple(middle), tuple(tip)], 0.011, ROD, 5)
    spool = butt + way * 0.2
    house.lathe((spool.x, spool.y - 0.09, spool.z), [(0.045, 0), (0.045, 0.05)], REEL, 8, 50)


rod((ROOM_X + 0.2, FLOOR + 0.01, ROOM_Z - 0.35), (ROOM_X + 0.07, FLOOR + 2.35, ROOM_Z - 0.08), (0.03, 0, 0.03))
rod((-0.42, FLOOR + 0.02, EDGE_Z - 1.1), (-0.42, FLOOR + 2.25, EDGE_Z + 1.25), (0, 0.07, 0))
house.box((-0.45, FLOOR + 1.05, EDGE_Z - 0.03), (-0.39, FLOOR + 1.12, EDGE_Z + 0.03), IRON, soft=True)

# Firewood stacked under the back of the room, between two stilts.
logs(house, (-2.6, 0, -D + 0.5), (0, 0, 1), (1, 0, 0), (8, 7, 6), 0.5, 0.14, BARK, SPLIT, salt=3)

body = house.node('body')
bake_shade([body], reach=1.3, darkest=0.52)
darken_low(body, 0.0, 1.4, 0.1)

# From far off: the same outline in the same colours, and nothing narrower than a stilt.
simple = House()
for x in ROWS_X:
    for z in ROWS_Z:
        upright(simple, x, z, -0.4, FLOOR - 0.2, 0.19, POST)
simple.box((-W, FLOOR - 0.43, -D), (W, FLOOR, D), BEAM, top=DECK[1])


def wall_x(x, z0, z1, y0, y1):
    return [(x, y0, z0), (x, y0, z1), (x, y1, z1), (x, y1, z0)]


def wall_z(z, x0, x1, y0, y1):
    return [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]


# The room as one solid, its walls broken at a metre as the near ones are: the shutters of the broad window are
# white faces of it and the door a teal one, so that the glass set on it has nothing before it.
X0, X1, Z0, Z1 = -W + 0.03, ROOM_X, -D + 0.03, ROOM_Z
MID, LOW, HIGH, LINTEL = FLOOR + 1.0, FLOOR + 0.87, FLOOR + 1.9, FLOOR + 2.02
SHUT = [MIDDLE_X + 0.55 + side * reach for side in (-1, 1) for reach in ((1.2, 0.78) if side < 0 else (0.78, 1.2))]
DOOR_Z = (MIDDLE_Z + 0.52, MIDDLE_Z + 1.38)
room = [([(X0, y, Z0), (X1, y, Z0), (X1, y, Z1), (X0, y, Z1)], BOARD) for y in (FLOOR, PLATE)]
for y0, y1 in ((FLOOR, MID), (MID, PLATE)):
    room += [(wall_x(X0, Z0, Z1, y0, y1), BOARD), (wall_z(Z0, X0, X1, y0, y1), BOARD)]
room += [(wall_z(Z1, X0, X1, FLOOR, LOW), BOARD), (wall_z(Z1, X0, X1, HIGH, PLATE), BOARD)]
for (x0, x1), tone in zip(zip([X0] + SHUT, SHUT + [X1]), (BOARD, WHITE, BOARD, WHITE, BOARD)):
    room.append((wall_z(Z1, x0, x1, LOW, HIGH), tone))
room += [(wall_x(X1, Z0, DOOR_Z[0], FLOOR, LINTEL), BOARD), (wall_x(X1, DOOR_Z[0], DOOR_Z[1], FLOOR, LINTEL), TEAL),
         (wall_x(X1, DOOR_Z[1], Z1, FLOOR, LINTEL), BOARD), (wall_x(X1, Z0, Z1, LINTEL, PLATE), BOARD)]
simple.solid(room)

# The rail of the veranda, along the river and round both its ends.
simple.box((-EDGE_X, FLOOR, EDGE_Z - 0.02), (EDGE_X, RAIL, EDGE_Z + 0.03), PALING[0])
simple.box((EDGE_X - 0.02, FLOOR, -EDGE_Z), (EDGE_X + 0.03, RAIL, EDGE_Z), PALING[0])
simple.box((-EDGE_X - 0.03, FLOOR, ROOM_Z + 0.01), (-EDGE_X + 0.02, RAIL, EDGE_Z - 0.03), PALING[0])
for x, z in POSTS:
    upright(simple, x, z, FLOOR, PLATE, 0.13, POST)
for x in (-W + 0.07, W - 0.07):
    simple.loft([[(x + s, PLATE - 0.02, -D), (x + s, PLATE - 0.02, D), (x + s, RIDGE - 0.03, 0)] for s in (-0.05, 0.05)], BOARD)
simple.gable_roof(DEEP, WIDE, PLATE, RIDGE, FELT[:1], 1, over=OVER, ends=ENDS, axis='x', pieces=1, thick=0.09, step=0.0,
                  under=toned(BEAM, 1.15), edge=WHITE)

# The steps: their two strings as they are, and every second board, twice as deep, so that they are open from
# the front and shut from above as the near ones are.
GOING, RISE = 3.28 / 12, FLOOR / 13
for edge in (-1, 1):
    x = STEP_X + edge * 0.505
    squared(simple, (x, FLOOR - 0.07 - RISE * (-0.12 / GOING + 0.5), -D + 0.1), (x, FLOOR - 0.07 - RISE * (3.78 / GOING + 0.5), -D - 3.8), 0.05, 0.27, POST)
for k in range(6):
    y, z = FLOOR - RISE * (2 * k + 1.5), -D - 0.02 - GOING * (2 * k + 1)
    simple.box((STEP_X - 0.48, y - 0.045, z - GOING - 0.02), (STEP_X + 0.48, y, z + GOING + 0.02), DECK[0])

# The firewood under the room: the stack as one block, pale at the ends of its logs.
simple.loft([[(-2.6, 0.0, z), (-0.36, 0.0, z), (-0.64, 0.76, z), (-2.32, 0.76, z)] for z in (-D + 0.25, -D + 0.75)], BARK[0], ends=toned(SPLIT, 0.92))
far = simple.node('far')
bake_shade([far], reach=1.3, darkest=0.52)
darken_low(far, 0.0, 1.4, 0.1)
export('landmark', __file__)
