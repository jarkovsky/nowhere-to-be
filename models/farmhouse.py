# The farmhouse in the valley: cream walls on a grey plinth under a roof of red tiles, laid in courses up to a
# row of round ridge tiles. White bands run round the windows, set deep in the walls between green shutters,
# and a porch with a little tiled roof of its own stands over the door.
#
# Its places are those of the house in src/world/landmarks/farm.js, about its middle (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import DARK, PANES, House, Opening, even_walls, rect, toned, walls, window
from kit.works.base import bake_shade

WIDTH, DEPTH, BASE, EAVE, RIDGE = 7.0, 6.0, 0.45, 3.3, 5.7
WALL, WHITE, GREEN = '#e8dcbc', '#f3ecda', '#5b6f62'
TILES = ['#a5503c', '#ad5842', '#9c4a38', '#a8553c']
PLINTH, ZINC, WOOD = '#a09a8b', '#9a9b95', '#bca57d'

start()
house = House()
on = walls(WIDTH, DEPTH)
holes, finish = {name: [] for name in on}, []


def light(name, u, v, width, height, glass, shutters=True, bars=(1, 1)):
    """A window in a white band, with its sill and its shutters."""
    place = on[name]
    hole, done = window(place, u, v, width, height, glass, WHITE, 0.055, casing=(0.1, WHITE), out=0.025, deep=0.13, bars=bars, plain=True)
    holes[name].append(hole)
    finish.append(done)
    w, h = width / 2 + 0.155, height / 2 + 0.155
    finish.append(lambda made: made.sill(place, u - w - 0.04, u + w + 0.04, v - h + 0.1, 0.13, '#d8d2c2'))
    if shutters:
        for side in (-1, 1):
            u0, u1 = sorted((u + side * (w + 0.03), u + side * (w + 0.43)))
            finish.append(lambda made, u0=u0, u1=u1: made.shutter(place, u0, v - h + 0.11, u1, v + h - 0.05, GREEN))


light('front', 0.65, 1.85, 0.8, 1.05, PANES[0])
light('front', 2.5, 1.85, 0.8, 1.05, DARK)
for u, glass in ((-1.7, DARK), (1.7, PANES[2])):
    light('back', u, 1.85, 0.8, 1.05, glass)
for name, glass in (('left', PANES[1]), ('right', DARK)):
    light(name, 0, 1.85, 0.8, 1.05, DARK if name == 'left' else PANES[3])
    light(name, 0, 4.2, 0.6, 0.72, glass, shutters=False)

pane, glaze = window(on['front'], -1.6, 1.98, 0.56, 0.56, PANES[0], toned(GREEN, 1.3), 0.05, casing=(0.01, toned(GREEN, 1.3)), out=0.02, deep=0.04)
holes['front'].append(Opening(rect(-2.12, BASE, -1.08, 2.42), [
    (0.16, 0, WHITE), (0.16, 0.03, WHITE), (0.05, 0.03, WHITE), (0.05, -0.08, WHITE), (0, -0.08, WHITE), (0, -0.12, WHITE)],
    (GREEN, [pane, Opening(rect(-1.9, 0.7, -1.3, 1.45), [(0.05, 0, toned(GREEN, 0.8)), (0, -0.025, toned(GREEN, 0.8))], GREEN)], ()), foot=False))

house.gabled(WIDTH, DEPTH, BASE, EAVE, RIDGE, WALL, holes, levels=(1.1, EAVE - 0.6), axis='x')
for done in finish:
    done(house)
house.box((-1.24, 1.32, -0.12), (-1.16, 1.46, -0.05), '#3a3632', on['front'], soft=True)
house.box((-WIDTH / 2 - 0.07, 0, -DEPTH / 2 - 0.07), (WIDTH / 2 + 0.07, BASE + 0.03, DEPTH / 2 + 0.07), PLINTH, bevel=0.05)
# A moulding under the eaves over the door.
house.loft([[on['front'](u, v, d) for d, v in ((-0.02, EAVE - 0.24), (0.05, EAVE - 0.2), (0.14, EAVE - 0.03), (-0.02, EAVE - 0.03))]
            for u in (-WIDTH / 2 - 0.05, WIDTH / 2 + 0.05)], WHITE)

# The roof.
roof = house.gable_roof(DEPTH, WIDTH, EAVE, RIDGE, TILES, 9, over=0.45, ends=0.4, axis='x', pieces=3, thick=0.09, step=0.05,
                     under='#8d7a5c', edge=toned(TILES[2], 0.75))
house.barge(roof, WHITE, high=0.2, thick=0.05, up=0.02)
house.ridge_tiles(roof, TILES[0], pieces=6, other=TILES[1])
eaves = EAVE - 0.45 * (RIDGE - EAVE) / (DEPTH / 2)
for side in (-1, 1):
    z = side * (DEPTH / 2 + 0.47)
    house.gutter((-WIDTH / 2 - 0.4, eaves + 0.08, z), (WIDTH / 2 + 0.4, eaves + 0.08, z), (0, 0, side), ZINC)
    if side < 0:
        continue
    x, wall = side * (WIDTH / 2 - 0.13), side * (DEPTH / 2 + 0.07)
    house.pipe([(x, eaves + 0.05, z + side * 0.06), (x, eaves - 0.12, z + side * 0.06), (x, eaves - 0.5, wall), (x, 0.1, wall)], 0.05, ZINC, 5)

# The porch: a boarded floor, two posts on the outer edge of it, and a small tiled roof leaning on the wall.
Z = DEPTH / 2
house.deck((-2.9, 0.42, Z), (-0.3, 0.42, Z + 1.5), [WOOD, toned(WOOD, 0.93), toned(WOOD, 1.06)], 4, thick=0.4)
house.box((-2.25, 0, Z + 1.45), (-0.95, 0.2, Z + 1.85), '#a5a196', bevel=0.03)
for x in (-2.78, -0.42):
    house.box((x - 0.07, 0.4, Z + 1.28), (x + 0.07, 2.45, Z + 1.42), WHITE)
    house.beam((x, 2.0, Z + 1.35), (x + (0.42 if x < -1.6 else -0.42), 2.42, Z + 1.35), 0.07, 0.07, WHITE)
house.box((-2.9, 2.42, Z + 1.27), (-0.3, 2.58, Z + 1.43), WHITE)
house.slope((-3.05, 2.98, Z - 0.02), (1, 0, 0), (0, -0.42, 1.72), 2.9, 1.77, TILES, 4, pieces=2, thick=0.07, step=0.045,
            under='#a58d68', edge=toned(TILES[2], 0.75), salt=9)
house.lamp(on['front'], -0.62, 2.3)

house.chimney(2.0, -1.2, 4.0, 6.5, 0.62, 0.62, '#b06a52', '#9a978a')

body = house.node('body')
bake_shade([body], reach=1.0, darkest=0.55)
even_walls(body, WALL, [(BASE, 0.8), (1.1, 1), (EAVE - 0.6, 1), (EAVE, 0.68)])


# --- From far off: the walls with the shutters and the door flush in them, the roof as one shape, the porch -----------------
def flush(u0, v0, u1, v1, colour):
    return Opening(rect(u0, v0, u1, v1), [(0, 0, colour)], colour)


def shuttered(u, left=0.98, right=0.98):
    """A window between its shutters: green boards to `left` and `right` of its middle with its white band in them."""
    return Opening(rect(u - left, 1.27, u + right, 2.48), [(0, 0, GREEN)], (GREEN, [flush(u - 0.52, 1.29, u + 0.52, 2.46, WHITE)], ()))


simple = House()
plain = {name: [] for name in on}
plain['front'] = [shuttered(0.65, 0.98, 0.91), shuttered(2.5, 0.91, 0.9)]
for name, u in (('back', -1.7), ('back', 1.7), ('left', 0), ('right', 0)):
    plain[name].append(shuttered(u))
plain['front'].append(flush(-2.15, BASE + 0.04, -1.05, 1.66, GREEN))
simple.gabled(WIDTH, DEPTH, BASE, EAVE, RIDGE - 0.02, WALL, plain, levels=(1.1, EAVE - 0.6), axis='x')
simple.box((-WIDTH / 2 - 0.07, 0, -DEPTH / 2 - 0.07), (WIDTH / 2 + 0.07, BASE + 0.03, DEPTH / 2 + 0.07), PLINTH)
half, fall = DEPTH / 2 + 0.47, (RIDGE - EAVE) / (DEPTH / 2)
line = [(-half, EAVE - 0.47 * fall), (0, RIDGE), (half, EAVE - 0.47 * fall)]
ring = line + [(z, v + 0.18) for z, v in line[::-1]]
simple.loft([[(x, v, z) for z, v in ring] for x in (-WIDTH / 2 - 0.42, WIDTH / 2 + 0.42)], ['#8d7a5c'] * 2 + [ZINC, TILES[1], TILES[1], ZINC], ends=WHITE)
simple.box((-2.9, 0.02, Z), (-0.3, 0.42, Z + 1.5), WOOD)
simple.box((-2.25, 0, Z + 1.45), (-0.95, 0.2, Z + 1.85), '#a5a196')
for x in (-2.78, -0.42):
    simple.box((x - 0.07, 0.4, Z + 1.28), (x + 0.07, 2.58, Z + 1.42), WHITE)
porch = [(0.0, 2.98), (1.72, 2.56), (1.72, 2.68), (0.0, 3.1)]
simple.loft([[(x, v, Z + out - 0.02) for out, v in porch] for x in (-3.05, -0.15)], ['#a58d68', TILES[2], TILES[1], TILES[1]])
simple.box((1.66, 4.0, -1.54), (2.34, 6.5, -0.86), '#b06a52')
seen_as([far_node(simple, 'far')], [body])
export('prop', __file__)
