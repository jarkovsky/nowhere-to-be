# A fire lookout: a cabin of windows on a tower of timber, the stairs climbing one face of it and a flag on its roof.
#
# Traced from the Clear Lake lookout in the Mount Hood forest of Oregon (four photographs on Wikimedia Commons: square
# on from the side, from below at three quarters, far off in snow and by night), a tower of 40 feet with a flat-roofed
# cabin of 14 feet on it. What was measured from them, the deck standing 12 m over the ground:
#   the legs      four squared timbers of 0.3 m, 5.5 m apart at the ground and 4.2 m under the deck, each in a block
#                 of concrete
#   the bracing   girts round the tower at four heights, and between them a cross of planks on every face, one plank
#                 outside the legs and one inside them; the face the stairs climb has a single plank in its upper two
#                 tiers, which leaves a way through it at each landing
#   the stairs    three flights of 4 m, 0.6 m wide and steep (50 degrees): the first outside the face, the second
#                 inside it, the third outside again and up through a trapdoor in the deck. The photographs show the
#                 top flight and both landings; the two flights below are set out to match
#   the deck      6.3 m square on two beams and seven joists, with struts from the legs under what overhangs, and a
#                 railing of posts and two rails 1.05 m high
#   the cabin     4.3 m square: boards up to 0.95 m, glass all round above them in panes 0.58 m wide and 1.15 m high,
#                 boards again over the glass, the door in the right-hand wall
#   the roof      flat, 6.6 m square, its edge 0.22 m thick and pale, with the stovepipe through it
#
#   firetower   all of it but the flag, which the game turns in the wind: that is models/towerflag.py
#   far         the legs in their blocks, a plank to each tier, the stairs as their strings with a few treads and
#               their landings, the deck, the cabin with its door, the roof, the stovepipe and the mast. It has
#               no glass: the game sets the cabin's own on it
#
# Its frame is that of src/world/landmarks/tower.js: the origin on the ground in its middle, the stairs on the front,
# towards +Z.
#
# Blender -b --factory-startup -P models/firetower.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import PANES, House, Place, chance, toned  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

TIMBER, GIRT, BRACE, JOIST = '#786b5d', '#827466', '#6c6156', '#685c51'
STAIR, TREAD, BOARDS, RAIL = '#8c7a65', '#98866f', '#877663', '#8b7965'
CONCRETE, WALL, FRAME, DOOR = '#a8a398', '#9c8c78', '#8698a8', '#a9764a'
FASCIA, SOFFIT, ROOFING = '#d8d6cc', '#bcc4c8', '#a5a399'
PIPE, IRON, SIGN = '#3f3d3a', '#4a4844', '#e4dfd0'
GLASS = PANES[2]

Y = Vector((0, 1, 0))
DECK = 12.0  # the top of the deck's boards
FOOT, HEAD, TOP, LEG = 2.75, 2.1, 11.4, 0.3  # the legs' middles from the tower's at the ground and at their tops
LEAN = (FOOT - HEAD) / TOP
GIRTS = [0.45, 3.82, 7.82, 11.15]
LEVELS = [0.0, 4.0, 8.0, DECK]  # where each flight of the stairs begins and ends
TURNS = [-1.75, 1.75, -1.55, 1.72]  # and how far to the right
OUTSIDE, INSIDE = (0.33, 0.98), (-0.28, -0.93)  # the two strings of a flight, out from the middle of the legs
HALF, CAB, ROOF = 3.15, 2.15, 3.3  # half the width of the deck, the cabin and the roof
SILL, LINTEL, EAVE = 0.95, 2.15, 2.45  # over the deck
HATCH = (-0.2, 1.72, 2.33)  # the hole in the deck the stairs come up through: from, to, and its back edge
JOISTS = [-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0]
MAST = 17.5
# The four faces of the tower, each as the way across it seen from outside and the way out of it.
FACES = [(Vector((1, 0, 0)), Vector((0, 0, 1))), (Vector((0, 0, -1)), Vector((1, 0, 0))),
         (Vector((-1, 0, 0)), Vector((0, 0, -1))), (Vector((0, 0, 1)), Vector((-1, 0, 0)))]


def spread(h):
    """How far the middle of a leg stands from the middle of the tower, `h` up."""
    return FOOT - LEAN * h


def on(face, t, h, off=0.0, past=0.0):
    """A point on a face of the tower: `t` from -1 at its left leg to 1 at its right, `h` up, `off` out from the
    middle of the legs and `past` metres further to the right."""
    right, out = FACES[face]
    return right * (t * spread(h) + past) + out * (spread(h) + off) + Y * h


def worn(colour, *salt):
    """The colour of one timber among many: each has weathered a little differently."""
    return toned(colour, 0.9 + 0.2 * chance(*salt))


def post(house, x, z, low, high, size, colour):
    half = size / 2
    return house.box((x - half, low, z - half), (x + half, high, z + half), colour, soft=True)


def legs(house, soft=False):
    for sx in (-1, 1):
        for sz in (-1, 1):
            house.beam((sx * spread(-0.5), -0.5, sz * spread(-0.5)), (sx * spread(TOP), TOP, sz * spread(TOP)),
                       LEG, LEG, worn(TIMBER, sx, sz), up=(0, 0, 1), soft=soft)


def plank(house, face, tier, turn, off, salt):
    """One plank of a cross: from the foot of a tier at one leg to its head at the other."""
    low, high = GIRTS[tier] + 0.2, GIRTS[tier + 1] - 0.2
    house.beam(on(face, -turn, low, off), on(face, turn, high, off), 0.05, 0.18, worn(BRACE, face, tier, salt))


def frame(house):
    legs(house)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * FOOT, sz * FOOT
            house.box((x - 0.5, -0.5, z - 0.5), (x + 0.5, 0.32, z + 0.5), CONCRETE, bevel=0.06)
    for face in range(4):
        for k, h in enumerate(GIRTS):
            house.beam(on(face, -1, h, 0.185, -LEG / 2), on(face, 1, h, 0.185, LEG / 2), 0.07, 0.22, worn(GIRT, face, k))
        for tier in range(3):
            turn = 1 if tier % 2 else -1
            plank(house, face, tier, turn, 0.245, 1)
            # The stairs' face keeps its way through clear at the landings.
            if face or not tier:
                plank(house, face, tier, -turn, -0.175, 2)


def flight(house, k, lane, plain=False):
    """The flight of stairs from the `k`th level to the next, between two strings, its handrail on the second."""
    (x0, x1), (y0, y1) = TURNS[k:k + 2], LEVELS[k:k + 2]

    def at(t, off, up=0.0):
        y = y0 + (y1 - y0) * t
        return Vector((x0 + (x1 - x0) * t, y + up, spread(y) + off))

    if plain:
        # From far off: the two strings, and under the open sky a few deep treads as well, which close the flight
        # from above and leave it open from the side, as its own treads do.
        for off in lane:
            house.beam(at(0, off, -0.12), at(1, off, -0.12), 0.05, 0.22, STAIR)
        for step in range(0 if k else 3):
            a, b = (at((step + 0.5) / 3, off, -0.02) for off in lane)
            house.beam(a, b, abs(x1 - x0) / 3, 0.04, TREAD, soft=False)
        return house
    for off in lane:
        house.beam(at(0, off, -0.12), at(1, off, -0.12), 0.05, 0.22, worn(STAIR, k, off))
    inner = [off + (0.015 if off == min(lane) else -0.015) for off in lane]
    steps = 15
    for step in range(1, steps):
        a, b = (at(step / steps, off, -0.02) for off in inner)
        house.beam(a, b, 0.24, 0.04, worn(TREAD, k, step))
    for t in (0.08, 0.5, 0.92):
        foot = at(t, lane[1])
        post(house, foot.x, foot.z, foot.y - 0.08, foot.y + 0.92, 0.06, RAIL)
    house.beam(at(0, lane[1], 0.92), at(1, lane[1], 0.92), 0.05, 0.08, RAIL)


def landing(house, level, near, far, sign, plain=False):
    """The landing at `level`, from the end of the flights at `near` to `far`, past the leg it is built round."""
    s = spread(level)
    z0, z1 = s + INSIDE[1] - 0.03, s + OUTSIDE[1] + 0.03
    house.box((min(near, far), level - (0.17 if plain else 0.05), z0), (max(near, far), level, z1), BOARDS)
    if plain:
        return
    for x in (near + sign * 0.1, far - sign * 0.1):
        house.beam((x, level - 0.11, z0 + 0.02), (x, level - 0.11, z1 - 0.02), 0.08, 0.12, JOIST)
    # A strut from the leg under either end of it.
    for way in (-1, 1):
        house.beam((sign * spread(level - 1.0), level - 1.0, spread(level - 1.0) + way * 0.1),
                   (sign * s, level - 0.09, s + way * 0.85), 0.08, 0.1, worn(BRACE, level, way))
    # Its railing: along both sides from the flights and round the far end, each rail stopping at the posts.
    xa, xb, za, zb = near + sign * 0.04, far - sign * 0.04, z1 - 0.04, z0 + 0.04
    corners = [(xa, za), (xb, za), (xb, zb), (xa, zb)]
    for x, z in corners:
        post(house, x, z, level - 0.02, level + 0.95, 0.07, RAIL)
    for one, two in zip(corners, corners[1:]):
        one, two = Vector((one[0], level, one[1])), Vector((two[0], level, two[1]))
        short = (two - one).normalized() * 0.035
        for h, high in ((0.9, 0.06), (0.5, 0.05)):
            house.beam(one + short + Y * h, two - short + Y * h, 0.05, high, RAIL)


def deck(house):
    for sz in (-1, 1):
        house.beam((-3.05, TOP + 0.15, sz * HEAD), (3.05, TOP + 0.15, sz * HEAD), 0.22, 0.3, worn(TIMBER, sz, 7), soft=False)
    for x in JOISTS:
        cut = HATCH[0] < x < HATCH[1]
        house.beam((x, DECK - 0.18, -HALF + 0.02), (x, DECK - 0.18, HATCH[2] - 0.08 if cut else HALF - 0.02), 0.09, 0.24, worn(JOIST, x))
    house.beam((-1.0, DECK - 0.18, HATCH[2] - 0.045), (2.0, DECK - 0.18, HATCH[2] - 0.045), 0.09, 0.2, JOIST)
    # A strut from each leg under the end of the beam over it, and one under the joist beside it.
    for sx in (-1, 1):
        for sz in (-1, 1):
            s = spread(10.2)
            house.beam((sx * (s + 0.1), 10.2, sz * s), (sx * 2.95, TOP + 0.04, sz * HEAD), 0.1, 0.14, worn(BRACE, sx, sz, 5))
            house.beam((sx * s, 10.2, sz * (s + 0.1)), (sx * 2.0, DECK - 0.28, sz * 2.95), 0.1, 0.14, worn(BRACE, sx, sz, 6))
    # The boards, with the hole the stairs come up through.
    flat = Place((0, DECK - 0.06, 0), (1, 0, 0), (0, 0, -1))
    plan = [(-HALF, HALF), (HATCH[0], HALF), (HATCH[0], HATCH[2]), (HATCH[1], HATCH[2]), (HATCH[1], HALF),
            (HALF, HALF), (HALF, -HALF), (-HALF, -HALF)]
    house.plate(flat, [(x, -z) for x, z in plan], 0.0, 0.06, BOARDS)
    # The trapdoor, open against the cabin.
    house.beam((0.75, DECK + 0.01, HATCH[2] - 0.03), (0.75, DECK + 0.8, CAB + 0.05), 1.1, 0.04, worn(BOARDS, 3), up=(0, 0, 1))
    rim = HALF + 0.035
    for side in (-1, 1):
        house.beam((-rim - 0.035, DECK - 0.16, side * rim), (rim + 0.035, DECK - 0.16, side * rim), 0.07, 0.28, worn(GIRT, side, 3))
        house.beam((side * rim, DECK - 0.16, -HALF), (side * rim, DECK - 0.16, HALF), 0.07, 0.28, worn(GIRT, side, 4))
    # The railing: posts on the outside of the rim, a flat rail on their heads and another halfway up.
    low, high = DECK - 0.28, DECK + 1.05
    for sx in (-1, 1):
        for sz in (-1, 1):
            post(house, sx * (HALF + 0.09), sz * (HALF + 0.09), low, high, 0.08, RAIL)
    for side in (-1, 1):
        for along in (-1.63, 0.0, 1.63):
            post(house, along, side * (HALF + 0.11), low, high, 0.08, RAIL)
            post(house, side * (HALF + 0.11), along, low, high, 0.08, RAIL)
        top, mid = HALF + 0.1, HALF + 0.05
        house.beam((-top - 0.06, high + 0.025, side * top), (top + 0.06, high + 0.025, side * top), 0.12, 0.05, RAIL)
        house.beam((side * top, high + 0.025, -top + 0.06), (side * top, high + 0.025, top - 0.06), 0.12, 0.05, RAIL)
        house.beam((-mid + 0.02, DECK + 0.55, side * mid), (mid - 0.02, DECK + 0.55, side * mid), 0.04, 0.1, RAIL)
        house.beam((side * mid, DECK + 0.55, -mid + 0.02), (side * mid, DECK + 0.55, mid - 0.02), 0.04, 0.1, RAIL)


def roof(house):
    low, high = DECK + EAVE, DECK + EAVE + 0.22
    under, over = ([Vector((x, y, z)) for x, z in ((-ROOF, ROOF), (ROOF, ROOF), (ROOF, -ROOF), (-ROOF, -ROOF))] for y in (low, high))
    peak = Vector((0, high + 0.22, 0))
    faces = [(under, SOFFIT)]
    for i in range(4):
        j = (i + 1) % 4
        faces += [([under[i], under[j], over[j], over[i]], FASCIA), ([over[i], over[j], peak], ROOFING)]
    house.solid(faces)


def cabin(house):
    house.box((-CAB, DECK, -CAB), (CAB, DECK + SILL, CAB), WALL)
    house.box((-CAB - 0.06, DECK + SILL, -CAB - 0.06), (CAB + 0.06, DECK + SILL + 0.05, CAB + 0.06), FRAME)
    house.box((-CAB - 0.04, DECK + LINTEL, -CAB - 0.04), (CAB + 0.04, DECK + EAVE, CAB + 0.04), WALL)
    for sx in (-1, 1):
        for sz in (-1, 1):
            post(house, sx * (CAB - 0.05), sz * (CAB - 0.05), DECK + SILL + 0.05, DECK + LINTEL, 0.14, FRAME)
    edge = CAB - 0.12
    for face, (right, out) in enumerate(FACES):
        wall = Place(out * (CAB - 0.06) + Y * DECK, right)
        # The glass: one pane to a wall, which stops at the door in the right-hand one. No pane touches the next,
        # so that the game can set each on the far shape by itself.
        end = 0.97 if face == 1 else edge
        house.plate(wall, [(-edge, SILL + 0.05), (end, SILL + 0.05), (end, LINTEL), (-edge, LINTEL)], -0.04, 0.0, FRAME, face=GLASS)
        for k in range(1, 7):
            u = -edge + 2 * edge * k / 7
            house.bar(wall(u, SILL + 0.05), wall(u, LINTEL), wall.out, 0.07, 0.05, FRAME)
        house.bar(wall(-edge, LINTEL - 0.3), wall(edge, LINTEL - 0.3), wall.out, 0.05, 0.04, FRAME)
        # The sheets of the wall under the glass, shown by the battens over their joints.
        for k in (-3, -1, 1, 3):
            u = edge * k / 4
            house.bar(wall(u, 0.02, 0.06), wall(u, SILL, 0.06), wall.out, 0.07, 0.03, toned(WALL, 0.84))
    # The door, in the right-hand wall towards the back, and its frame.
    house.box((CAB - 0.05, DECK, -1.8), (CAB + 0.08, DECK + 2.0, -1.05), DOOR)
    for z in (-1.84, -1.01):
        house.box((CAB - 0.03, DECK, z - 0.04), (CAB + 0.1, DECK + 2.1, z + 0.04), FRAME)
    house.box((CAB - 0.03, DECK + 2.0, -1.8), (CAB + 0.09, DECK + 2.08, -1.05), FRAME)
    roof(house)
    top = DECK + EAVE + 0.22
    # The stovepipe under its cap, and the mast the flag flies from.
    house.lathe((-1.2, top + 0.05, -0.9), [(0.08, 0.0), (0.08, 0.92), (0.17, 0.94), (0.17, 0.98), (0.0, 1.1)], PIPE, 6, 50)
    post(house, 0.0, 0.0, top + 0.1, MAST, 0.07, IRON)
    # The radio's aerial, at a corner of the roof at the back.
    x = z = -ROOF + 0.35
    post(house, x, z, top - 0.02, top + 2.3, 0.04, IRON)
    for h, long in ((1.5, 0.5), (2.1, 0.36)):
        house.box((x - long, top + h, z - 0.015), (x + long, top + h + 0.03, z + 0.015), IRON, soft=True)


start()
house = House()
frame(house)
for k, lane in enumerate((OUTSIDE, INSIDE, OUTSIDE)):
    flight(house, k, lane)
landing(house, LEVELS[1], TURNS[1], spread(LEVELS[1]) + 0.2, 1)
landing(house, LEVELS[2], TURNS[2], -spread(LEVELS[2]) - 0.21, -1)
# The slab the stairs start from.
house.box((TURNS[0] - 0.45, -0.4, FOOT + 0.2), (TURNS[0] + 0.45, 0.05, FOOT + 1.1), CONCRETE, bevel=0.03)
deck(house)
cabin(house)
# A notice on the leg by the foot of the stairs, and the lightning conductor: from the mast over the roof to its
# corner at the back, down past the railing, in under the deck to the leg and down that into the ground.
house.box((-spread(1.6) - 0.24, 1.42, spread(1.6) + 0.15), (-spread(1.6) + 0.24, 1.78, spread(1.6) + 0.18), SIGN)
eave = DECK + EAVE
house.pipe([(0.0, MAST - 0.02, -0.05), (0.03, eave + 0.5, -0.05), (ROOF + 0.02, eave + 0.24, -ROOF - 0.02),
            (HALF + 0.2, DECK - 0.3, -HALF - 0.2), (spread(11.0) + 0.175, 11.0, -spread(11.0) - 0.175),
            (FOOT + 0.175, 0.3, -FOOT - 0.175), (FOOT + 0.6, -0.2, -FOOT - 0.6)], 0.015, IRON, 3)
whole = house.node('firetower')

# --- The far shape ---------------------------------------------------------------------------------------------------------
legs(house, True)
for face in range(4):
    for tier in range(3):
        plank(house, face, tier, 1 if (tier + face) % 2 else -1, 0.0, 0)
for k, lane in enumerate((OUTSIDE, INSIDE, OUTSIDE)):
    flight(house, k, lane, True)
landing(house, LEVELS[1], TURNS[1], spread(LEVELS[1]) + 0.2, 1, True)
landing(house, LEVELS[2], TURNS[2], -spread(LEVELS[2]) - 0.21, -1, True)
house.box((-HALF, TOP - 0.02, -HALF), (HALF, DECK, HALF), BOARDS)
for sx in (-1, 1):
    for sz in (-1, 1):
        house.box((sx * FOOT - 0.5, -0.5, sz * FOOT - 0.5), (sx * FOOT + 0.5, 0.32, sz * FOOT + 0.5), CONCRETE)
house.box((TURNS[0] - 0.45, -0.4, FOOT + 0.2), (TURNS[0] + 0.45, 0.05, FOOT + 1.1), CONCRETE)
house.box((-spread(1.6) - 0.24, 1.42, spread(1.6) + 0.15), (-spread(1.6) + 0.24, 1.78, spread(1.6) + 0.18), SIGN, soft=True)
house.box((-CAB, DECK, -CAB), (CAB, DECK + SILL, CAB), WALL)
# The wall the cabin's glass is set on stands a little behind it, and the door before it, where the glass stops.
house.box((-CAB + 0.1, DECK + SILL, -CAB + 0.1), (CAB - 0.1, DECK + LINTEL, CAB - 0.1), FRAME)
house.box((-CAB, DECK + LINTEL, -CAB), (CAB, DECK + EAVE, CAB), WALL)
house.box((CAB - 0.1, DECK + SILL, -1.84), (CAB + 0.08, DECK + 2.08, -1.01), DOOR)
roof(house)
# The stovepipe, and the mast: the flag flies from it however far off the tower is seen from.
post(house, -1.2, -0.9, DECK + EAVE + 0.27, DECK + EAVE + 1.32, 0.2, PIPE)
post(house, 0.0, 0.0, DECK + EAVE + 0.32, MAST, 0.07, IRON)
far = house.node('far')

bake_shade([whole], reach=1.2, darkest=0.5)
bake_shade([far], reach=1.5, darkest=0.6)
take_after(far, [whole])
for node in (whole, far):
    print('NOTE', node.name, sum(len(f.vertices) - 2 for f in node.data.polygons))
export('landmark', __file__)
