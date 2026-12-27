# The village's volunteer fire station: a cream hall under red tiles with two red doors onto its apron and a red
# band round it under the eaves. The tower beside it is a file of its own, hosetower.
#
# Its places are those of the station in src/world/landmarks/village.js: the apron starts at Z 1 (see kit/house).
# `door` is the left-hand door, which rolls up from the middle of its top; behind it is the bay.
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.house import DARK, PANES, House, Opening, even_walls, rect, toned, walls, window
from kit.works.base import bake_shade

WIDTH, DEPTH, Z = 11.0, 8.0, -3.0
BASE, EAVE, RIDGE = 0.45, 4.5, 7.45
WALL, WHITE, RED = '#efe6cf', '#f6f0e0', '#c7312a'
TILES = ['#a5503c', '#ad5842', '#9c4a38', '#a8553c']
PLINTH, ZINC = '#a19d92', '#9a9b95'

start()
house = House()
on = walls(WIDTH, DEPTH, 0, Z)
holes, finish = {name: [] for name in on}, []


def light(name, u, v, width, height, glass, bars=(1, 2)):
    """A tall window in a white band, with a sill."""
    place = on[name]
    hole, done = window(place, u, v, width, height, glass, WHITE, 0.055, casing=(0.1, WHITE), out=0.025, deep=0.13, bars=bars, plain=True)
    holes[name].append(hole)
    finish.append(done)
    w, h = width / 2 + 0.195, height / 2 + 0.155
    finish.append(lambda made: made.sill(place, u - w, u + w, v - h + 0.1, 0.13, '#cfc8b8'))


for u, glass in ((-3.5, DARK), (0, PANES[2]), (3.5, DARK)):
    light('back', u, 2.35, 0.95, 1.5, glass)
light('left', -1.8, 2.35, 0.95, 1.5, PANES[0])
light('left', 1.8, 2.35, 0.95, 1.5, DARK)
light('left', 0, 5.75, 0.7, 0.85, PANES[1], (1, 1))
light('right', -1.8, 2.35, 0.95, 1.5, PANES[3])

# The doorways: the left one runs back into the bay, the right one holds its door.
SHUT = 0.42
for u, back, side, fill in ((-2.6, -1.0, '#6a6052', '#3b352d'), (2.2, -SHUT + 0.3, WALL, RED)):
    holes['front'].append(Opening(rect(u - 1.7, BASE - 0.35, u + 1.7, 3.5), [
        (0.14, 0, WHITE), (0.14, 0.035, WHITE), (0, 0.035, side), (0, back, side)], fill, foot=False))
# The wall comes down to the ground at the front, where they stand.
house.gabled(WIDTH, DEPTH, BASE - 0.35, EAVE, RIDGE, WALL, holes, x=0, z=Z, levels=(1.1, EAVE - 0.7), axis='x')
for done in finish:
    done(house)

W, D = WIDTH / 2 + 0.07, DEPTH / 2 + 0.07
for x0, x1, z0, z1 in ((-W, W, Z - D, Z - D + 0.4), (-W, -W + 0.4, Z - D, Z + D), (W - 0.4, W, Z - D, Z + D),
                       (-0.76, 0.36, 0.6, 1.07), (-W, -4.44, 0.6, 1.07), (4.04, W, 0.6, 1.07)):
    house.box((x0, 0, z0), (x1, BASE, z1), PLINTH, bevel=0.03)
house.box((-WIDTH / 2 - 0.03, 3.98, Z - DEPTH / 2 - 0.03), (WIDTH / 2 + 0.03, 4.24, Z + DEPTH / 2 + 0.03), RED)


def sectional(made, place, colour):
    """A door of four panels, the third of them with a row of small windows."""
    dark = toned(colour, 0.62)
    rows = [0.1, 0.95, 1.8, 2.65, 3.5]
    for k, (a, b) in enumerate(zip(rows, rows[1:])):
        inside = []
        if k == 2:
            for u in (-1.2, -0.4, 0.4, 1.2):
                inside.append(Opening(rect(u - 0.27, a + 0.24, u + 0.27, b - 0.24), [(0.06, 0, WHITE), (0, -0.03, WHITE)], DARK))
        ring = [(a, 0.0), (a + 0.035, 0.05), (b - 0.035, 0.05), (b, 0.0)]
        if inside:
            made.slab_wall(place.moved(d=0.05), [(a + 0.035, -1.68, 1.68), (b - 0.035, -1.68, 1.68)], inside, colour, 0.08)
        else:
            made.loft([[place(u, v, d) for v, d in [(a, -0.03)] + ring + [(b, -0.03)]] for u in (-1.68, 1.68)], colour)
    made.box((-1.67, 0.1, -0.04), (1.67, 3.49, 0.012), dark, place)


sectional(house, on['front'].moved(u=2.2, d=-0.12), RED)
house.box((1.9, 0.3, -0.08), (2.5, 0.38, -0.02), '#e8e0cc', on['front'], soft=True)

# The roof, its gutters, and a chimney at the back.
roof = house.gable_roof(DEPTH, WIDTH, EAVE, RIDGE, TILES, 10, x=0, z=Z, over=0.5, ends=0.45, axis='x', pieces=3, thick=0.1, step=0.05,
                        under='#9c8c6e', edge=toned(TILES[2], 0.75))
house.barge(roof, WHITE, high=0.22, thick=0.05, up=0.02)
house.ridge_tiles(roof, TILES[0], size=0.18, pieces=7, other=TILES[1])
eaves = EAVE - 0.5 * (RIDGE - EAVE) / (DEPTH / 2)
for side in (-1, 1):
    z = Z + side * (DEPTH / 2 + 0.53)
    house.gutter((-WIDTH / 2 - 0.45, eaves + 0.09, z), (WIDTH / 2 + 0.45, eaves + 0.09, z), (0, 0, side), ZINC, 0.09)
x, wall = -WIDTH / 2 + 0.16, Z + DEPTH / 2 + 0.09
house.pipe([(x, eaves + 0.06, wall + 0.53), (x, eaves - 0.1, wall + 0.53), (x, eaves - 0.5, wall), (x, 0.12, wall)], 0.055, ZINC, 5)
house.chimney(-3.2, -4.6, 5.6, 8.0, 0.6, 0.6, '#b06a52', '#9a978a')
body = house.node('body')

# The left-hand door, hung from the middle of its top.
house = House()
place = on['front'].moved(u=-2.6, d=-0.12)
sectional(house, place, RED)
door = house.node('door', (-2.6, 3.5, 0.88))

bake_shade([body], reach=1.2, darkest=0.55)
even_walls(body, WALL, [(BASE - 0.35, 0.78), (1.1, 1), (EAVE - 0.7, 1), (EAVE, 0.68)])
bake_shade([door], reach=0.3, darkest=0.7, floor=False)
export('prop', __file__)
