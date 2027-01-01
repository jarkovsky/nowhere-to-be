# The open shed of a farm, for its tractor and its trailers: boarded at the back and at both ends, open in front
# between three posts with braces to the beam they carry, under a roof of old red tiles that comes down lower at
# the back.
#
# Traced from the cart shed of the farm Hof ter Speelbergen at Beerzel (province of Antwerp), two photographs on
# Wikimedia Commons, three-quarter from its left end and from before its right half: "Beerzel schob of wagenhuis
# bij Hof ter Speelbergen 01.jpg" and "… 02.jpg". The back is not seen and is taken to be boarded like the ends;
# the little lean-to at its right end is left out. Taken from them, with a wagon's wheel, 1.1 m, as the measure:
#   - 7.4 m long by 5 m; the beam over the open side 2.6 m up, the ridge at 4.9 m, the eaves at the back at 2 m
#   - two open bays of the same width, the posts 0.2 m square on bricks, each with a brace to either side
#   - the ends of upright boards, tarred brown, a seam across them where the upper boards begin
#   - a roof of pantiles at 45 degrees, a narrow board up each verge, no gutter
#
# The open side is the front: X to the right as one stands before it, Y up, Z out of the front (see kit/house). Its
# footings go a metre into the ground, for a yard that slopes.
#
# Blender -b --factory-startup -P models/cartshed.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.farmyard import said  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.village import planked  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

LENGTH, DEPTH = 7.4, 5.0
FRONT, RIDGE, AT = 2.75, 4.9, 0.35
#: The roof falls as steeply to the back as to the front, so its eaves are lower there.
PITCH = (RIDGE - FRONT) / (DEPTH / 2 - AT)
BACK = RIDGE - PITCH * (DEPTH / 2 + AT)
SEAM, BRICK_TOP = 1.95, 0.14
OVER, VERGE = 0.3, 0.22
BOARDS = ['#5b4133', '#523a2e', '#644838', '#573e31']
POST, BEAM, BRICK = '#8a7a66', '#6d5a48', '#96604a'
TILES, UNDER, EDGE = ['#a4604a', '#95553f', '#ad6b53', '#9c5b47'], '#4d3c30', '#7a4636'
X, Z = LENGTH / 2, DEPTH / 2
ENDS = {'left': Place((-X, 0, 0), (0, 0, 1)), 'right': Place((X, 0, 0), (0, 0, -1))}
REAR = Place((0, 0, -Z), (-1, 0, 0))

start()
house = House()


def walls(made, tones, count):
    """The boards of the ends, in two runs that meet under the ridge, and of the back."""
    for name, place in ENDS.items():
        way = 1 if name == 'left' else -1
        top = lambda u, way=way: RIDGE - 0.03 - PITCH * abs(u - way * AT)  # noqa: E731
        for u0, u1 in ((-Z, way * AT - 0.006), (way * AT + 0.006, Z)):
            planked(made, place, u0, u1, BRICK_TOP - 0.02, top, 0.07, tones, max(1, round((u1 - u0) / count)))
    planked(made, REAR, -X + 0.08, X - 0.08, BRICK_TOP - 0.02, BACK + 0.02, 0.07, tones, max(1, round(LENGTH / count)))


def bones(made, plain=False):
    """The footings, the posts and the beam they carry."""
    for x in (-X, X):
        made.box((x - 0.12, -1.0, -Z - 0.05), (x + 0.12, BRICK_TOP, Z - 0.12), BRICK)
    made.box((-X + 0.1, -1.0, -Z - 0.04), (X - 0.1, BRICK_TOP - 0.01, -Z + 0.18), BRICK)
    for x in (-X + 0.12, 0.0, X - 0.12):
        made.box((x - 0.17, -1.0, Z - 0.27), (x + 0.17, 0.2, Z + 0.07), BRICK)
        made.box((x - 0.1, 0.18, Z - 0.215), (x + 0.1, FRONT - 0.2, Z - 0.015), POST)
        if plain:
            continue
        for way in (-1, 1):
            if abs(x + way * 0.7) < X:
                made.beam((x + way * 0.05, FRONT - 0.95, Z - 0.1), (x + way * 0.75, FRONT - 0.2, Z - 0.1), 0.09, 0.11, POST)
    made.box((-X + 0.01, FRONT - 0.22, Z - 0.23), (X - 0.01, FRONT - 0.02, Z + 0.02), BEAM)


def roof(made, tones, plain=False):
    along = Vector((1, 0, 0))
    length = LENGTH + 2 * VERGE
    top = Vector((-length / 2, RIDGE, AT))
    steep = math.hypot(1, PITCH)
    for side, run, rows in ((1, Z - AT + OVER, 7), (-1, Z + AT + OVER, 9)):
        made.slope(top, along, Vector((0, -PITCH, side)), length, run * steep, tones, 1 if plain else rows, 1 if plain else 3, 0.07, 0.045,
                   UNDER, EDGE, side + 4)
    return dict(start=top, end=top + along * length, along=along, across=Vector((0, 0, 1)), length=length, steep=steep, top=(0.07 + 0.0135) * steep,
                down=[Vector((0, -PITCH, side)) / steep for side in (-1, 1)])


walls(house, BOARDS, 0.37)
for place in ENDS.values():
    house.box((-Z + 0.02, SEAM, -0.02), (Z - 0.02, SEAM + 0.09, 0.035), BOARDS[1], place)
bones(house)
# The rails the boards are nailed to, seen from before it, and the tie over the middle.
house.box((-X + 0.05, 1.2, -Z + 0.05), (X - 0.05, 1.34, -Z + 0.15), BEAM, soft=True)
house.box((-0.09, FRONT - 0.42, -Z + 0.04), (0.09, FRONT - 0.215, Z - 0.1), BEAM, soft=True)
body = house.node('body')
laid = roof(house, TILES)
house.ridge_cap(laid, TILES[1], wide=0.2, thick=0.06)
tiles = house.node('roof')
bake_shade([body, tiles], reach=1.2, darkest=0.5)
darken_low(body, 0.0, 1.0, 0.1)

walls(house, [BOARDS[0]], 99)
bones(house, plain=True)
roof(house, [toned(TILES[0], 0.95)], plain=True)
far = house.node('far')
bake_shade([far], reach=1.2, darkest=0.5)
darken_low(far, 0.0, 1.0, 0.1)
said([body, tiles, far])
export('prop', __file__)
