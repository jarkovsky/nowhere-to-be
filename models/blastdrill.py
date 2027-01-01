# The drill rig on the quarry's upper terrace, which bores the holes that the rock is blasted with.
#
# Traced from a crawler rock drill photographed at work in a snowy pit: no cab, but a body as narrow as its tracks allow,
# the engine behind a grey grille, yellow plates in the middle, a grey hopper for the dust with its funnel down the
# side, two black air cleaners; before it a yellow boom that goes up, bends and comes down to the feed, a long
# beam of pale metal that stands on the rock with a white hood round its foot, and thick hoses hanging between them.
#
#   rig   its front, where the feed is, to +Z; the origin on the ground between the tracks
#   rod   the hammer on its slide and the steel under it: its origin on the ground below it, the hammer 4 m up. It goes
#         up and down the feed by 2.6 m from 3.8 m, and its steel is long enough never to leave the hood
#
# The tracks, the body and the feed are where src/world/landmarks/quarry.js has what they stop a car with.
#
# Blender -b --factory-startup -P models/blastdrill.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

YELLOW, DEEP, GREY, DARK = '#e2b023', '#c39318', '#6d7375', '#3d4244'
BLACK, TREAD, SHOE, WORN = '#232628', '#35322d', '#57524a', '#8b8578'
METAL, PALE, CHROME, RUST, HOOD = '#a9afb0', '#c3c8c7', '#d3d6d4', '#8a4a32', '#e9e6dc'
FEED, STEEL_Z, TOP = 1.5, 1.86, 8.7

start()
house = House()


def side_on(profile, x0, x1, tone, crease=None, ends=None, into=house):
    """A block whose side is drawn as (z, y) and runs from x0 to x1."""
    into.loft([[Vector((x, y, z)) for z, y in profile] for x in sorted((x0, x1))], tone, crease, ends)


def disc(x0, x1, y, z, r, tone, sides=12, into=house, crease=40):
    into.loft([[Vector((x, y + r * math.cos(2 * math.pi * k / sides), z + r * math.sin(2 * math.pi * k / sides))) for k in range(sides)] for x in sorted((x0, x1))], tone, crease)


def belt(front, rear, r, shoes, tooth):
    """The outline of a track seen from the side, each shoe with a bar across it."""
    straight = front - rear
    around = 2 * straight + 2 * math.pi * r

    def at(s, out):
        s %= around
        if s < straight:
            return rear + s, -out + r
        if s < straight + math.pi * r:
            a = (s - straight) / r - math.pi / 2
            return front + out * math.cos(a), r + out * math.sin(a)
        if s < 2 * straight + math.pi * r:
            return front - (s - straight - math.pi * r), r + out
        a = (s - 2 * straight - math.pi * r) / r + math.pi / 2
        return rear + out * math.cos(a), r + out * math.sin(a)

    points = []
    for k in range(shoes):
        s = around * k / shoes
        step = around / shoes
        points += [at(s, r - tooth), at(s + step * 0.62, r - tooth), at(s + step * 0.7, r), at(s + step * 0.92, r)]
    return points


# --- The tracks ------------------------------------------------------------------------------------------------------------------------------
for side in (-1, 1):
    inner, outer = side * 0.8, side * 1.4
    side_on(belt(1.44, -1.84, 0.37, 30, 0.035), side * 0.84, side * 1.38, TREAD, 35)
    # Its frame between the two wheels, the rollers under it, the wheels' hubs and the motor that drives it.
    side_on([(-1.45, 0.2), (-1.5, 0.48), (-1.2, 0.56), (0.9, 0.56), (1.12, 0.46), (1.08, 0.2)], side * 0.82, side * 1.42, SHOE, ends=toned(SHOE, 0.9))
    for z in (-1.0, -0.45, 0.1, 0.65):
        disc(side * 1.36, side * 1.45, 0.19, z, 0.1, WORN, 8)
    for z, r in ((1.44, 0.24), (-1.84, 0.26)):
        disc(side * 0.82, side * 1.43, 0.37, z, r, WORN)
        disc(side * 1.43, side * 1.47, 0.37, z, r * 0.45, DARK, 8)
    side_on([(-0.3, 0.5), (-0.3, 0.75), (-0.05, 0.82), (0.25, 0.75), (0.25, 0.5)], side * 0.55, side * 1.0, DARK)
house.box((-0.72, 0.4, -1.5), (0.72, 0.72, 0.9), DARK)

# --- The body --------------------------------------------------------------------------------------------------------------------------------
# The engine behind its grille: dark inside, bars of the grille across it, the corners in plate.
side_on([(-2.26, 0.86), (-2.2, 2.02), (-2.08, 2.1), (-1.5, 2.1), (-1.5, 0.66), (-2.1, 0.66)], -0.94, 0.94, GREY)
house.box((-0.72, 1.0, -2.262), (0.72, 1.9, -2.2), BLACK)
for k in range(7):
    y = 1.05 + 0.125 * k
    house.box((-0.74, y, -2.285), (0.74, y + 0.045, -2.22), DARK, soft=True)
for x in (-0.36, 0.0, 0.36):
    house.box((x - 0.03, 0.98, -2.29), (x + 0.03, 1.92, -2.24), GREY, soft=True)
for side in (-1, 1):
    house.box((min(side * 0.9, side * 0.965), 1.08, -2.06), (max(side * 0.9, side * 0.965), 1.86, -1.62), BLACK)
    for k in range(5):
        y = 1.14 + 0.15 * k
        house.box((min(side * 0.9, side * 0.985), y, -2.04), (max(side * 0.9, side * 0.985), y + 0.05, -1.64), GREY, soft=True)
# A towing eye and the two lamps' boxes at the back.
side_on([(-2.32, 0.72), (-2.32, 0.84), (-2.1, 0.88), (-2.1, 0.68)], -0.12, 0.12, DARK)
for x in (-0.62, 0.62):
    house.box((x - 0.09, 0.78, -2.3), (x + 0.09, 0.92, -2.2), '#8f2f26')
# The yellow plates: the long side, a door in it, and the raised cover of the cooler behind.
side_on([(-1.52, 0.7), (-1.52, 2.14), (-0.5, 2.14), (0.32, 1.86), (0.5, 1.5), (0.5, 0.9), (0.3, 0.7)], -0.9, 0.9, YELLOW, ends=toned(YELLOW, 1.03))
house.box((-0.84, 2.12, -1.98), (0.84, 2.3, -0.96), YELLOW, bevel=0.06, top=toned(YELLOW, 1.05))
disc_at = [(-0.4, -1.48), (0.4, -1.48)]
for x, z in disc_at:
    house.lathe((x, 2.28, z), [(0.3, 0.0), (0.3, 0.05), (0.26, 0.06), (0.0, 0.06)], DARK, 12)
for side in (-1, 1):
    x = side * 0.9
    for z0, z1, y1 in ((-1.42, -0.72, 2.0), (-0.66, 0.18, 1.72)):
        a, b = sorted((x - side * 0.02, x + side * 0.022))
        house.box((a, 0.86, z0), (b, y1, z1), toned(YELLOW, 1.1))
        a, b = sorted((x, x + side * 0.045))
        house.box((a, 1.3, z1 - 0.14), (b, 1.42, z1 - 0.09), BLACK)
    for k in range(3):
        a, b = sorted((x, x + side * 0.032))
        house.box((a, 1.66 + 0.09 * k, -1.34), (b, 1.7 + 0.09 * k, -0.84), BLACK)
    # A strip of warning stripes along its foot.
    for k in range(9):
        a, b = sorted((x - side * 0.02, x + side * 0.028))
        house.box((a, 0.73, -1.5 + 0.19 * k), (b, 0.83, -1.4 + 0.19 * k), BLACK)
# The exhaust, red with rust, and the air cleaners.
house.pipe([(0.62, 2.1, -0.82), (0.62, 2.72, -0.82), (0.62, 2.84, -0.9)], 0.06, RUST, 8)
house.pipe([(0.62, 2.2, -0.82), (0.62, 2.55, -0.82)], 0.1, toned(RUST, 0.8), 8)
for z in (-0.28, 0.02):
    house.pipe([(0.1, 2.12, z), (0.66, 2.12, z)], 0.15, BLACK, 10)
    house.pipe([(0.64, 2.12, z), (0.72, 2.12, z)], 0.1, DARK, 8)
    house.box((0.3, 1.84, z - 0.05), (0.42, 2.02, z + 0.05), DARK)
# The dust hopper at its right side: a tall box with ribs, a lid with a fan on it, and the funnel under it over the track.
HX, HZ = -0.94, -0.42
square = lambda r, y: [Vector((HX + a * r * 0.86, y, HZ + b * r)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
house.loft([square(0.13, 0.92), square(0.13, 1.06), square(0.35, 1.52), square(0.35, 2.84), square(0.3, 2.9)], GREY)
for y in (1.5, 2.1, 2.76):
    house.loft([square(0.375, y), square(0.375, y + 0.055)], toned(GREY, 1.15))
house.lathe((HX, 2.9, HZ), [(0.26, 0.0), (0.26, 0.09), (0.2, 0.12), (0.13, 0.12), (0.13, 0.24), (0.0, 0.26)], DARK, 12)
house.pipe([(HX, 0.96, HZ), (HX, 0.84, HZ + 0.02)], 0.1, BLACK, 8)
house.box((HX - 0.325, 1.66, HZ - 0.2), (HX - 0.295, 1.98, HZ + 0.2), HOOD)
for k in range(3):
    house.box((HX - 0.332, 1.72 + 0.08 * k, HZ - 0.15), (HX - 0.3, 1.75 + 0.08 * k, HZ + 0.15 - 0.06 * k), BLACK)
house.pipe([(-0.6, 2.96, HZ + 0.02), (-0.44, 2.9, HZ + 0.1), (-0.42, 2.3, HZ + 0.3), (-0.5, 1.8, HZ + 0.52)], 0.07, BLACK, 7)
house.pipe([(HX + 0.12, 3.06, HZ), (-0.6, 2.96, HZ + 0.02)], 0.07, BLACK, 7)
# Where it is driven from: a desk of levers on an arm at its left side, with a step to stand on.
house.beam((0.86, 1.34, 0.3), (1.14, 1.5, 0.62), 0.07, 0.07, DARK)
side_on([(0.5, 1.46), (0.44, 1.6), (0.66, 1.76), (0.84, 1.72), (0.84, 1.46)], 0.94, 1.34, GREY)
for k in range(4):
    house.pipe([(1.0 + 0.09 * k, 1.68, 0.58), (1.0 + 0.09 * k, 1.84, 0.54)], 0.012, BLACK, 3, 180)
    house.box((0.98 + 0.09 * k, 1.83, 0.52), (1.02 + 0.09 * k, 1.875, 0.56), '#b8352a')
house.box((0.94, 0.8, 0.28), (1.36, 0.84, 0.72), DARK)

# --- The boom ----------------------------------------------------------------------------------------------------------------------------------
BX = 0.12


def limb(a, b, wide, high, tone=YELLOW, far=1.0):
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    rise = Vector((1, 0, 0)).cross(along)
    ring = lambda at, s: [at + Vector((sx * wide / 2 * s, 0, 0)) + rise * (sy * high / 2 * s) for sx, sy in ((-1, -0.8), (-0.8, -1), (0.8, -1), (1, -0.8), (1, 0.8), (0.8, 1), (-0.8, 1), (-1, 0.8))]
    house.loft([ring(a, 1.0), ring(b, far)], tone)


house.box((BX - 0.24, 1.16, 0.42), (BX + 0.24, 1.66, 0.66), DEEP, bevel=0.05)
limb((BX, 1.48, 0.5), (BX, 2.84, 0.86), 0.24, 0.34, far=0.86)
limb((BX, 2.9, 0.78), (BX, 2.5, 1.2), 0.22, 0.3)
limb((BX, 2.62, 1.14), (BX, 1.72, 1.2), 0.2, 0.26, far=0.9)
for y, z, r in ((1.5, 0.52, 0.12), (2.82, 0.86, 0.13), (1.8, 1.2, 0.11)):
    disc(BX - 0.17, BX + 0.17, y, z, r, DARK, 10)
for a, b in (((BX, 1.24, 0.66), (BX, 2.3, 0.92)), ((BX + 0.2, 2.2, 0.68), (BX + 0.2, 2.62, 1.16))):
    a, b = Vector(a), Vector(b)
    house.pipe([a, a.lerp(b, 0.6)], 0.065, DEEP, 8)
    house.pipe([a.lerp(b, 0.58), b], 0.036, CHROME, 6)
# The cradle the feed slides in.
side_on([(1.08, 1.34), (1.08, 2.16), (1.34, 2.3), (1.38, 2.3), (1.38, 1.2), (1.3, 1.2)], BX - 0.2, BX + 0.16, YELLOW, ends=DEEP)

# --- The feed ----------------------------------------------------------------------------------------------------------------------------------
# The beam, a drawn section with a groove down each side; its foot is a spike on the rock, its top a wheel for the hoses.
half = [(0.17, 0.15), (0.17, 0.05), (0.11, 0.03), (0.11, -0.03), (0.17, -0.05), (0.17, -0.15)]
section = half + [(-x, z) for x, z in reversed(half)]
house.loft([[Vector((x, y, FEED + z)) for x, z in section] for y in (0.62, TOP)], [METAL, toned(METAL, 0.7), toned(METAL, 0.7), toned(METAL, 0.7), METAL, toned(METAL, 0.92), METAL, toned(METAL, 0.7), toned(METAL, 0.7), toned(METAL, 0.7), METAL, PALE], ends=DARK)
house.loft([[Vector((a * r, y, FEED + b * r)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, r in ((0.02, 0.03), (0.3, 0.1), (0.7, 0.13))], DARK)
for x in (-0.13, 0.13):
    house.beam((x, 0.9, FEED + 0.16), (x, TOP - 0.1, FEED + 0.16), 0.05, 0.05, CHROME, up=(0, 0, 1))
side_on([(FEED - 0.24, TOP - 0.28), (FEED - 0.24, TOP + 0.06), (FEED + 0.3, TOP + 0.1), (FEED + 0.34, TOP - 0.06), (FEED + 0.2, TOP - 0.2)], -0.21, 0.21, DARK)
disc(-0.05, 0.05, TOP + 0.02, FEED - 0.12, 0.26, YELLOW, 14)
disc(-0.24, 0.24, TOP + 0.02, FEED - 0.12, 0.05, CHROME, 6)
for y in (1.45, 3.4, 5.6):
    house.box((-0.2, y, FEED - 0.18), (0.2, y + 0.16, FEED - 0.12), YELLOW if y < 3 else DARK)
# The jaws that hold the steel over the ground, and the white hood the dust is drawn from.
side_on([(FEED + 0.1, 1.2), (FEED + 0.1, 1.42), (STEEL_Z + 0.16, 1.4), (STEEL_Z + 0.16, 1.24)], -0.2, 0.2, YELLOW, ends=DEEP)
house.lathe((0, 0.0, STEEL_Z), [(0.27, 0.0), (0.25, 0.3), (0.29, 0.46), (0.24, 0.62), (0.2, 0.9), (0.1, 1.06), (0.0, 1.08)], HOOD, 12, 30)
house.pipe([(-0.16, 0.74, STEEL_Z), (-0.5, 0.86, STEEL_Z - 0.04), (-0.66, 1.3, 1.4), (-0.7, 1.9, 0.9), (-0.66, 2.1, 0.3), (-0.64, 2.3, HZ + 0.3)], 0.075, '#4a4d4b', 7, 180)
# The hoses, in loops from the body to the feed and up along it to the wheel.
for k, (x, low) in enumerate(((-0.28, 1.32), (-0.36, 1.18), (0.42, 1.24))):
    house.pipe([(x, 1.56, 0.44), (x, low + 0.1, 0.7), (x * 0.9, low, 0.96), (x * 0.8, low + 0.4, 1.2), (x * 0.66, 2.7, 1.28), (x * 0.5, 3.5, FEED - 0.2)], 0.035, BLACK, 5, 180)
for x in (-0.1, 0.1):
    house.pipe([(x, 3.3, FEED - 0.2), (x, TOP - 0.24, FEED - 0.22)], 0.032, BLACK, 5, 180)
house.pipe([(0.17, 6.9, FEED - 0.16), (0.3, 6.6, FEED - 0.26), (0.32, 6.1, FEED - 0.28), (0.17, 5.7, FEED - 0.2)], 0.028, BLACK, 5, 180)
rig = house.node('rig')

# --- The hammer and its steel ---------------------------------------------------------------------------------------------------------------------
house = House()
reach = STEEL_Z - FEED
house.pipe([(0, -2.72, 0), (0, 4.02, 0)], 0.045, '#7f807c', 6)
for y in (-0.6, 1.5, 3.55):
    house.pipe([(0, y, 0), (0, y + 0.2, 0)], 0.062, DARK, 6)
side_on([(-reach + 0.19, 3.98), (-reach + 0.19, 4.78), (-0.1, 4.72), (-0.1, 4.04)], -0.22, 0.22, DARK, into=house)
house.box((-0.13, 4.0, -0.14), (0.13, 4.66, 0.16), GREY, bevel=0.03)
house.box((-0.09, 4.6, -0.1), (0.09, 4.86, 0.1), YELLOW, bevel=0.03)
for x in (-0.15, 0.15):
    disc(min(x, x * 1.4), max(x, x * 1.4), 4.36, 0.02, 0.07, CHROME, 8, house)
house.pipe([(0.1, 4.7, -0.02), (0.24, 4.84, -0.08), (0.26, 4.5, -0.28), (0.16, 4.2, -reach + 0.14)], 0.026, BLACK, 5, 180)
rod = house.node('rod', (0, 0, STEEL_Z))
bake_shade([rig], reach=0.7, darkest=0.5)
bake_shade([rod], reach=0.4, darkest=0.6)

# --- From far off -------------------------------------------------------------------------------------------------------------------------------------
house = plain = House()
for side in (-1, 1):
    side_on([(-1.84, 0.0), (-2.15, 0.16), (-2.15, 0.56), (-1.84, 0.74), (1.44, 0.74), (1.77, 0.56), (1.77, 0.16), (1.44, 0.0)], side * 0.82, side * 1.42, TREAD, ends=SHOE, into=plain)
plain.box((-0.72, 0.4, -1.5), (0.72, 0.72, 0.9), DARK)
side_on([(-2.26, 0.72), (-2.2, 2.1), (-1.5, 2.1), (-1.5, 0.66)], -0.94, 0.94, GREY, into=plain)
side_on([(-1.5, 0.7), (-1.5, 2.14), (-0.5, 2.14), (0.32, 1.86), (0.5, 1.5), (0.5, 0.9), (0.3, 0.7)], -0.91, 0.91, YELLOW, into=plain)
plain.box((-0.84, 2.1, -1.98), (0.84, 2.32, -0.96), YELLOW)
for x, z in disc_at:
    plain.lathe((x, 2.28, z), [(0.3, 0.0), (0.3, 0.06)], DARK, 7)
plain.box((-0.72, 1.0, -2.29), (0.72, 1.9, -2.2), BLACK)
plain.loft([square(0.13, 0.86), square(0.35, 1.52), square(0.35, 2.9)], GREY)
plain.box((HX - 0.2, 2.88, HZ - 0.2), (HX + 0.2, 3.08, HZ + 0.2), DARK)
plain.box((0.1, 1.9, -0.43), (0.7, 2.27, 0.17), BLACK)
plain.pipe([(0.62, 2.1, -0.82), (0.62, 2.84, -0.84)], 0.085, RUST, 4)
plain.box((0.94, 1.44, 0.46), (1.34, 1.76, 0.84), GREY)
plain.beam((0.84, 1.34, 0.3), (1.14, 1.5, 0.62), 0.08, 0.08, DARK, soft=False)
plain.beam((BX, 1.3, 0.48), (BX, 2.9, 0.88), 0.24, 0.36, YELLOW, soft=False)
plain.beam((BX, 2.85, 0.84), (BX, 1.6, 1.2), 0.22, 0.34, YELLOW, soft=False)
side_on([(1.08, 1.34), (1.08, 2.16), (1.38, 2.3), (1.38, 1.2)], BX - 0.2, BX + 0.16, YELLOW, into=plain)
plain.box((-0.17, 0.5, FEED - 0.19), (0.17, TOP, FEED + 0.17), METAL)
plain.box((-0.1, 0.0, FEED - 0.1), (0.1, 0.5, FEED + 0.1), DARK)
plain.box((-0.2, TOP - 0.24, FEED - 0.36), (0.2, TOP + 0.24, FEED + 0.3), DARK)
plain.box((-0.2, 1.2, FEED + 0.1), (0.2, 1.42, STEEL_Z + 0.16), YELLOW)
plain.lathe((0, 0.0, STEEL_Z), [(0.27, 0.0), (0.22, 0.85), (0.06, 1.06)], HOOD, 6)
plain.pipe([(-0.14, 0.72, STEEL_Z), (-0.5, 0.86, STEEL_Z - 0.04), (-0.68, 1.4, 1.3), (-0.66, 2.1, 0.3)], 0.09, '#4a4d4b', 3)
plain.pipe([(-0.32, 1.5, 0.44), (-0.3, 1.25, 0.9), (-0.2, 3.3, FEED - 0.2)], 0.07, BLACK, 3)
far = far_node(plain, 'far.rig')
seen_as([far], [rig])
export('landmark', __file__)
