# The lookout at the end of the boardwalk, over the forest's bog: four great logs leaning in, crosses of logs between them, a railing laid
# up of logs like the wall of a cabin, and a low roof of shingles, with one steep stair straight up its front.
#
# Traced from the tower on Knížecí stolec in the Šumava (five photographs on Wikimedia Commons: from below at the foot of
# its stairs, from the path in summer, and from three places on the hillside). What was measured from them, a step of
# its stairs being 0.2 m high and the flight a metre wide:
#   the legs      logs of 0.36 m, 3.9 m apart at the ground and 3.5 m under the floor, going on through it to the roof
#   the ground    a frame of four logs crossed round the legs 1.1 m up, their ends standing out 0.7 m; concrete under
#                 each leg and boulders of granite round them all
#   the sides     a cross of logs on each
#   the floor     4.7 m up on two layers of beams; round it five logs on each other, 1.1 m high, crossed at the corners,
#                 open at the front for the stairs
#   the stairs    24 open steps between two strings, a handrail on either side
#   the roof      a low pyramid of dark shingles 5.4 m square with a pale board round its edge, and a rod on its top
# The back is laid out like the sides, which the photographs from the hill show.
#
#   body          all of it
#   far           the same in squared timbers, a few deep steps in the stairs
#
# Its origin is on the ground in the middle of its legs, its stairs towards +Z.
#
# Blender -b --factory-startup -P models/boglookout.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.forest import log as peeled  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LOG, END = ['#a3927b', '#ad9d86', '#978670', '#a08c72'], '#b9a78c'
SAWN, TREAD, BOARDS = '#9a8c79', '#8b7c69', '#8d7c67'
SHINGLES, SOFFIT, EDGE = ['#4f4841', '#585048', '#47413b', '#5b524a'], '#75644f', '#8d8172'
CONCRETE, PLATE, GRANITE = '#aaa59a', '#41664e', ['#a9a294', '#b5ad9e', '#9c968a']
Y = Vector((0, 1, 0))

FLOOR, EAVE, PEAK = 4.9, 7.25, 8.5
FOOT, HEAD = 1.95, 1.72          # half the way between the legs, at the ground and at the floor
RIM = 2.12                       # the middle of the railing's logs
ROOF = 2.7
WAY = 0.56                       # half the gap in the railing where the stairs come up
RUN = 3.15                       # how far out from the railing the stairs begin
LEAN = (FOOT - HEAD) / FLOOR
FACES = [(Vector((1, 0, 0)), Vector((0, 0, 1))), (Vector((0, 0, -1)), Vector((1, 0, 0))),
         (Vector((-1, 0, 0)), Vector((0, 0, -1))), (Vector((0, 0, 1)), Vector((-1, 0, 0)))]


def spread(h):
    return FOOT - LEAN * h


def log(house, a, b, radius, *salt, **how):
    peeled(house, a, b, radius, LOG, END, *salt, **how)


def on(face, t, h, off=0.0, past=0.0):
    """A point on a side of the tower: `t` from -1 at its left leg to 1 at its right, `h` up, `off` out from the legs."""
    right, out = FACES[face]
    return right * (t * spread(h) + past) + out * (spread(h) + off) + Y * h


def boulder(house, x, z, size, salt):
    """A granite block lying half in the ground, its edges rounded by the weather."""
    sides = 6
    rings = []
    for h, r in ((-0.15, 0.95), (0.3, 1.0), (0.62, 0.62)):
        rings.append([Vector((x + math.sin(2 * math.pi * (k + 0.5 * salt) / sides) * size * r * (0.75 + 0.45 * chance(k, salt)),
                              size * h * (0.85 + 0.3 * chance(k, salt, h)),
                              z + math.cos(2 * math.pi * (k + 0.5 * salt) / sides) * size * r * (0.7 + 0.4 * chance(k, salt, 2)))) for k in range(sides)])
    house.loft(rings, GRANITE[int(chance(salt, 8) * 3)], 48)


#: The boulders: on the feet of the legs, and round about.
STONES = [(-2.5, 2.25, 0.5), (-1.75, 2.75, 0.34), (2.55, 2.1, 0.46), (1.9, 2.7, 0.3), (2.75, -1.5, 0.42), (2.3, -2.45, 0.52), (-2.6, -2.1, 0.55),
          (-1.6, -2.65, 0.36), (-2.85, 0.9, 0.36), (0.4, -2.5, 0.38)]


def stair(t, off, up=0.0):
    """A point up the stairs, `t` from their foot to the floor, `off` to the right of their middle."""
    return Vector((off, FLOOR * t + up, RIM + 0.12 + RUN * (1 - t)))


start()
house = House()

# --- The legs in their shoes, the frame round their feet and the crosses between them.
for sx in (-1, 1):
    for sz in (-1, 1):
        log(house, (sx * spread(0.3), 0.3, sz * spread(0.3)), (sx * spread(EAVE - 0.1), EAVE - 0.1, sz * spread(EAVE - 0.1)), 0.185, sx, sz, sides=9)
        x, z = sx * FOOT, sz * FOOT
        house.box((x - 0.38, -0.4, z - 0.38), (x + 0.38, 0.32, z + 0.38), CONCRETE, bevel=0.04)
        for s in (-1, 1):
            house.box((x + s * 0.17 - 0.03, 0.3, z - 0.09), (x + s * 0.17 + 0.03, 0.78, z + 0.09), PLATE)
for face in range(4):
    h = 1.12 if face % 2 == 0 else 0.88
    log(house, on(face, -1, h, 0.3, -0.75), on(face, 1, h, 0.3, 0.75), 0.155, face, 11)
    # One log of the cross runs inside the legs and the other between them.
    log(house, on(face, -1, 1.35, 0.02), on(face, 1, 4.1, 0.02), 0.125, face, 12)
    log(house, on(face, 1, 1.35, -0.24), on(face, -1, 4.1, -0.24), 0.125, face, 13)

# --- The floor: beams bolted to the legs on two sides, logs across them, and the boards.
for sz in (-1, 1):
    z = sz * (spread(4.35) + 0.25)
    house.beam((-2.35, 4.32, z), (2.35, 4.32, z), 0.14, 0.27, toned(SAWN, 0.98 + 0.05 * sz))
for k, x in enumerate((-2.12, -1.28, -0.43, 0.43, 1.28, 2.12)):
    log(house, (x, 4.58, -2.5), (x, 4.58, 2.42), 0.125, k, 14)
house.deck((-2.16, FLOOR, -2.16), (2.16, FLOOR, 2.16), [BOARDS, toned(BOARDS, 1.08), toned(BOARDS, 0.92)], 9, thick=0.2)

# --- The railing: five logs on each other on every side, those of the sides half a log up from those of the front.
for row in range(5):
    y = 4.86 + row * 0.235
    for face in range(4):
        right, out = FACES[face]
        at = out * RIM + Y * (y + (0.118 if face % 2 else 0.0))
        past = RIM + 0.3 + 0.1 * (chance(row, face) - 0.5)
        if face:
            log(house, at - right * past, at + right * past, 0.118, face, row, 15, sides=6)
        else:
            for s in (-1, 1):
                log(house, at + right * s * past, at + right * s * WAY, 0.118, s, row, 16, sides=6)
# The boards that hold the cut ends beside the stairs.
for s in (-1, 1):
    house.box((s * WAY - 0.05, 4.72, RIM - 0.14), (s * WAY + 0.05, 6.08, RIM + 0.14), toned(SAWN, 1.12))

# --- The stairs: strings, open steps, and a handrail on posts at either side.
for s in (-1, 1):
    off = s * 0.5
    log(house, stair(-0.02, off, -0.12), stair(0.985, off, -0.12), 0.1, s, 17, sides=5)
    rail = s * 0.53
    house.beam(stair(0.03, rail, 0.95), stair(1.02, rail, 1.12), 0.07, 0.15, toned(SAWN, 1.04))
    for t in (0.04, 0.36, 0.68):
        foot, head = stair(t, rail, -0.12), stair(t, rail, 0.95 + 0.17 * t)
        house.box((rail - 0.045, foot.y, foot.z - 0.05), (rail + 0.045, head.y, foot.z + 0.05), toned(SAWN, 0.94))
STEPS = 24
for k in range(1, STEPS):
    a, b = stair(k / STEPS, -0.47), stair(k / STEPS, 0.47)
    house.beam(a, b, 0.21, 0.045, toned(TREAD, 0.9 + 0.2 * chance(k, 2)))
house.box((-0.8, -0.3, RIM + RUN - 0.3), (0.8, 0.07, RIM + RUN + 0.45), CONCRETE, bevel=0.03)

# --- The roof: a plate of logs on the heads of the legs, rafters under it, and its four slopes of shingles.
head = spread(EAVE)
for face in range(4):
    right, out = FACES[face]
    at = out * head + Y * (EAVE - 0.02 + (0.1 if face % 2 else 0.0))
    log(house, at - right * (head + 0.5), at + right * (head + 0.5), 0.125, face, 18)
for face in range(4):
    right, out = FACES[face]
    for sx in (-1, 1):
        # A brace from each leg up to the plate.
        leg = right * sx * head + out * head
        house.beam(leg + Y * (EAVE - 0.75) - right * sx * 0.1, leg + Y * (EAVE - 0.06) - right * sx * 0.75, 0.1, 0.13, toned(SAWN, 0.84))
slant = math.hypot(ROOF, PEAK - EAVE)
for face in range(4):
    right, out = FACES[face]
    down = out * ROOF - Y * (PEAK - EAVE)
    house.slope(Vector((0, PEAK, 0)) - right * ROOF, right, down, ROOF * 2, slant, SHINGLES, 7, pieces=3, thick=0.06, step=0.04,
                under=SOFFIT, edge=SHINGLES[2], salt=face * 5, trim=lambda s: ROOF * (1 - s / slant))
    low = out * (ROOF - 0.03) + Y * (EAVE - 0.05 - 0.012 * (face % 2))
    house.beam(low - right * (ROOF - 0.01), low + right * (ROOF - 0.01), 0.05, 0.17, toned(EDGE, 1 + 0.05 * (face % 2)), soft=False)
house.pipe([(0, PEAK - 0.05, 0), (0, PEAK + 1.25, 0)], 0.022, '#8f9290', 4)

for k, (x, z, size) in enumerate(STONES):
    boulder(house, x, z, size, k + 1)
body = house.node('body')
bake_shade([body], reach=1.1, darkest=0.55)

# --- From far off.
simple = House()
UNDER = EAVE - 0.08 + (PEAK - EAVE) * (1 - spread(EAVE) / ROOF)      # the legs go up into the roof
for sx in (-1, 1):
    for sz in (-1, 1):
        simple.beam((sx * spread(0.3), 0.3, sz * spread(0.3)), (sx * spread(UNDER), UNDER, sz * spread(UNDER)), 0.31, 0.31, LOG[0], up=(0, 0, 1), soft=False)
        x, z = sx * FOOT, sz * FOOT
        simple.box((x - 0.38, -0.4, z - 0.38), (x + 0.38, 0.35, z + 0.38), CONCRETE)
for face in range(4):
    right, out = FACES[face]
    h = 1.12 if face % 2 == 0 else 0.88
    simple.beam(on(face, -1, h, 0.3, -0.72), on(face, 1, h, 0.3, 0.72), 0.27, 0.27, LOG[1], soft=False)
    simple.beam(on(face, -1, 1.35, 0.02), on(face, 1, 4.1, 0.02), 0.21, 0.21, LOG[2], soft=False)
    simple.beam(on(face, 1, 1.35, -0.24), on(face, -1, 4.1, -0.24), 0.21, 0.21, LOG[2], soft=False)
    at = out * RIM + Y * (5.33 + 0.06 * (face % 2))
    if face:
        simple.beam(at - right * (RIM + 0.28), at + right * (RIM + 0.28), 0.2, 1.17, LOG[0], soft=False)
    else:
        for s in (-1, 1):
            simple.beam(at + right * s * (RIM + 0.28), at + right * s * WAY, 0.2, 1.17, LOG[0], soft=False)
for sz in (-1, 1):
    z = sz * (spread(4.35) + 0.25)
    simple.box((-2.35, 4.19, z - 0.07), (2.35, 4.45, z + 0.07), SAWN)
simple.box((-2.16, 4.46, -2.42), (2.16, FLOOR, 2.36), BOARDS)
for s in (-1, 1):
    simple.beam(stair(0.0, s * 0.5, -0.12), stair(0.985, s * 0.5, -0.12), 0.17, 0.17, LOG[0], soft=False)
    simple.beam(stair(0.03, s * 0.53, 0.95), stair(1.02, s * 0.53, 1.12), 0.07, 0.15, SAWN, soft=False)
    for t in (0.04, 0.36, 0.68):
        foot = stair(t, s * 0.53)
        simple.box((foot.x - 0.045, foot.y - 0.1, foot.z - 0.05), (foot.x + 0.045, foot.y + 0.95, foot.z + 0.05), SAWN)
for k in range(8):
    a, b = stair((k * 3 + 1.5) / STEPS, -0.47), stair((k * 3 + 1.5) / STEPS, 0.47)
    simple.beam(a, b, 0.3, 0.05, TREAD, soft=False)
simple.box((-0.8, -0.3, RIM + RUN - 0.3), (0.8, 0.07, RIM + RUN + 0.45), CONCRETE)
top = Vector((0, PEAK + 0.1, 0))
square = [Vector((x, EAVE + 0.1, z)) for x, z in ((-ROOF, ROOF), (ROOF, ROOF), (ROOF, -ROOF), (-ROOF, -ROOF))]
lower = [v - Y * 0.24 for v in square]
simple.solid([([square[i], square[(i + 1) % 4], top], SHINGLES[i]) for i in range(4)] + [([lower[i], lower[(i + 1) % 4], square[(i + 1) % 4], square[i]], EDGE) for i in range(4)]
             + [([lower[i], lower[(i + 1) % 4], top - Y * 0.16], SOFFIT) for i in range(4)])
simple.box((-0.022, PEAK, -0.022), (0.022, PEAK + 1.25, 0.022), '#8f9290')
for k, (x, z, size) in enumerate(STONES):
    boulder(simple, x, z, size, k + 1)
far = far_node(simple, 'far')
seen_as([far], [body])
export('landmark', __file__)
