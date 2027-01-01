# The ferryman's hut at a landing of the gorge's chain ferry: a little house of whitewashed plaster over a
# plinth of rough-cast, under a roof of red beaver-tail tiles, with a door and a window to the way down to the
# water and, in a plaster frame on the gable towards the ferry, the sign of his trade: a man in a punt with his
# pole, cut out of black iron.
#
# Traced from the ferryman's house at the ferry from Branov to Luh, on the Berounka:
#   https://commons.wikimedia.org/wiki/File:Branov-Luh,_převoznický_domek.jpg  (its long wall, with the sign)
# What the photograph gives, taking a window's glass as 0.75 m wide:
#   - the plinth is rough-cast, ochre-grey, a third of the wall's height, with a band along its top that stands
#     a finger out; the wall over it is white, smooth and not quite even
#   - the windows are brown, two leaves of three panes each, 0.75 by 1.0 m, each in a flat frame of plaster
#     0.12 m wide that stands a little out of the wall; the sign is in a frame like theirs, between two windows
#   - the roof is of beaver-tail tiles, orange-red, at 42 degrees, with hardly any overhang; the gutter and the
#     downpipe at the corner are brown
# That house is four windows long. This is its end: 3.6 by 2.9 m, what stood at a landing for the man who worked
# it, with the same plinth, plaster, windows and tiles, and the sign moved round onto the gable.
#
# X to the right as you face its door, Y up, Z out of its front (see kit/house). Its plinth goes 1.5 m down into
# the ground, for a bank that falls away under one end.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import PANES, House, Opening, even_walls, rect, toned, walls, window
from kit.lakeland import far_house
from kit.works.base import bake_shade
from mathutils import Vector

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

WIDTH, DEPTH, EAVE = 3.6, 2.9, 2.4
RIDGE = EAVE + DEPTH / 2 * math.tan(math.radians(42))
PLINTH_TOP, SUNK = 0.82, 1.5
WALL, ROUGH, BAND, SURROUND = '#ece7d9', '#b3a78e', '#beb299', '#f4f0e5'
BROWN, DOOR, IRON = '#6a3b2b', '#8a6345', '#1f1d1c'
TILES = ['#b3573d', '#b95c41', '#ad523a', '#bb6044']
if PLAIN:
    TILES = [TILES[0]]

start()
house = House()
on = walls(WIDTH, DEPTH)
holes, finish = {name: [] for name in on}, []
frame = [(0.12, 0.0, SURROUND), (0.12, 0.022, SURROUND), (0.0, 0.022, SURROUND)]

if not PLAIN:
    # The window beside the door, and one in the back wall.
    for name, u, glass in (('front', -0.85, PANES[1]), ('back', 0.4, PANES[3])):
        hole, done = window(on[name], u, 1.62, 0.75, 1.0, glass, BROWN, 0.05, casing=(0.12, SURROUND), out=0.022, deep=0.1, bars=(1, 2), plain=True)
        holes[name].append(hole)
        finish.append(done)
        finish.append(lambda made, place=on[name], u=u: made.sill(place, u - 0.52, u + 0.52, 1.07, 0.06, SURROUND, thick=0.05))
    # The door, of brown boards, in a frame like theirs.
    holes['front'].append(Opening(rect(0.42, 0.06, 1.32, 2.0), frame + [(0.0, -0.09, SURROUND)], DOOR, foot=False))
    # The sign's frame on the gable, a finger deep.
    holes['right'].append(Opening(rect(-0.36, 1.18, 0.36, 2.16), frame + [(0.0, -0.03, SURROUND)], toned(SURROUND, 0.97)))

# The walls go a hand down into the plinth.
house.gabled(WIDTH, DEPTH, -0.12, EAVE, RIDGE, WALL, holes, levels=(PLINTH_TOP + 0.1, EAVE - 0.5), axis='x')
for done in finish:
    done(house)

# The plinth, a slab against the foot of each wall that stops either side of the door, and the band along its top.
out = 0.03
for name, place in on.items():
    # The gables' stand out a finger's breadth less than the long walls', end that much short of them and are a
    # hair lower, so that where the two meet at a corner they share no plane.
    less = 0.0 if name in ('front', 'back') else 0.01
    half = (WIDTH if name in ('front', 'back') else DEPTH) / 2 + out - less
    for u0, u1 in (((-half, 0.3), (1.44, half)) if name == 'front' and not PLAIN else ((-half, half),)):
        house.box((u0, -SUNK, -0.06), (u1, PLINTH_TOP - less / 2, out - less), ROUGH, place)
        if not PLAIN:
            past = 0.012 if name in ('front', 'back') else -0.01
            house.box((u0 - past, PLINTH_TOP - 0.13 + less / 2, out - less - 0.01), (u1 + past, PLINTH_TOP + 0.012 - less / 2, out - less + 0.018), BAND, place)
if not PLAIN:
    # The door's boards, its handle and the stone before it.
    front = on['front']
    house.box((0.306, -SUNK, -0.09), (1.435, 0.065, out - 0.005), '#a39d90', front)
    for u in (0.645, 0.87, 1.095):
        house.box((u - 0.008, 0.1, -0.092), (u + 0.008, 1.96, -0.082), toned(DOOR, 0.72), front)
    house.box((1.18, 1.0, -0.09), (1.24, 1.06, -0.04), IRON, front, soft=True)
    house.box((0.3, -0.5, 0.0), (1.44, 0.07, 0.42), '#a39d90', front, bevel=0.03)

    # The sign: a punt, and the ferryman standing in it with his pole.
    sign = on['right'].moved(0.0, 1.67, -0.03)
    house.plate(sign, [(-0.24, -0.1), (0.24, -0.1), (0.13, -0.21), (-0.06, -0.21)], 0.0, 0.012, IRON)
    house.plate(sign, [(-0.05, -0.1), (0.05, -0.1), (0.06, 0.12), (-0.06, 0.12)], 0.0, 0.012, IRON)
    house.plate(sign, [(-0.045, 0.13), (0.045, 0.13), (0.055, 0.19), (0.0, 0.24), (-0.055, 0.19)], 0.0, 0.012, IRON)
    house.plate(sign, [(-0.1, 0.16), (0.1, 0.16), (0.1, 0.18), (-0.1, 0.18)], 0.0, 0.013, IRON)
    house.bar(sign(-0.2, 0.3, 0.006), sign(0.16, -0.26, 0.006), sign.out, 0.022, 0.012, IRON)

# The roof: beaver-tails, a ridge of half-round tiles, and the gutters.
roof = house.gable_roof(DEPTH, WIDTH, EAVE, RIDGE, TILES, 10, over=0.22, ends=0.16, axis='x', pieces=3, thick=0.06, step=0.03,
                        under='#8b7156', edge=toned(TILES[2], 0.75), salt=4)
if not PLAIN:
    house.ridge_tiles(roof, TILES[0], pieces=5, other=TILES[2])
    house.barge(roof, SURROUND, high=0.13, thick=0.04, up=0.02)
    eaves = EAVE - 0.22 * (RIDGE - EAVE) / (DEPTH / 2)
    for side in (-1, 1):
        z = side * (DEPTH / 2 + 0.25)
        house.gutter((-WIDTH / 2 - 0.16, eaves + 0.06, z), (WIDTH / 2 + 0.16, eaves + 0.06, z), (0, 0, side), BROWN, size=0.07)
    x, z, wall = -WIDTH / 2 + 0.12, DEPTH / 2 + 0.28, DEPTH / 2 + 0.075
    house.pipe([(x, eaves + 0.02, z), (x, eaves - 0.12, z), (x, eaves - 0.42, wall), (x, PLINTH_TOP + 0.1, wall), (x, 0.05, wall + out)], 0.04, BROWN, 5)

body = house.node('body')
bake_shade([body], reach=1.0, darkest=0.55)
even_walls(body, WALL, [(PLINTH_TOP, 0.86), (PLINTH_TOP + 0.5, 1), (EAVE - 0.5, 1), (EAVE, 0.72)])

if not PLAIN:
    # Far away: the walls and their gables as one block with its plinth and its door, and the roof as two slabs.
    far_house(house, walls(WIDTH + 0.04, DEPTH + 0.04), WIDTH + 0.04, DEPTH + 0.04, -SUNK, EAVE, WALL, RIDGE - 0.04, levels=(PLINTH_TOP, 1.35, 1.9, EAVE, EAVE + 0.5),
              patches={'front': [(0.42, 0.06, 1.32, 2.0)], 'right': [(-0.36, 1.18, 0.36, 2.16)]})
    drop = 0.24 * math.tan(math.radians(42))
    for side in (-1, 1):
        house.loft([[Vector((x, y, side * z)) for z, y in ((0, RIDGE + 0.02), (DEPTH / 2 + 0.24, EAVE - drop + 0.02), (DEPTH / 2 + 0.24, EAVE - drop + 0.12), (0, RIDGE + 0.14))]
                    for x in (-WIDTH / 2 - 0.16, WIDTH / 2 + 0.16)], TILES[0])
    house.box((0.3, -0.5, -0.02), (1.44, 0.07, 0.42), '#a39d90', on['front'])
    far = far_node(house, 'far')
    seen_as([far], [body])

export('prop', __file__)
