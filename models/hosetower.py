# The tower beside the village's fire station, where the hoses are hung to dry: a tall slender shaft with a slit on
# each floor, a red band under its head, louvres on all four sides of that, a steep little hat of tiles and
# the siren over it.
#
# Its places are about its own middle, its door at the front (see kit/house). The siren is a node of its own only
# because a mesh is kept in steps too coarse for one so tall.
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.house import DARK, PANES, House, Opening, even_walls, rect, toned, walls
from kit.works.base import bake_shade

WALL, WHITE, RED = '#efe6cf', '#f6f0e0', '#c7312a'
TILES = ['#a5503c', '#ad5842', '#9c4a38', '#a8553c']
PLINTH, IRON = '#a19d92', '#6b6a5f'
#: Half as wide as the shaft is, and how high its walls go.
HALF, HEAD = 1.5, 13.25

start()
house = House()
sides = walls(HALF * 2, HALF * 2)
faces = []
for name, place in sides.items():
    cut = [Opening(rect(-0.62, 11.25, 0.62, 12.55), [(0.12, 0, WHITE), (0.12, 0.03, WHITE), (0, 0.03, WHITE), (0, -0.16, WHITE)], '#4a4038')]
    if name in ('front', 'right'):
        for v, glass in ((4.2, DARK), (7.6, PANES[3] if name == 'front' else DARK)):
            cut.append(Opening(rect(-0.2, v - 0.5, 0.2, v + 0.5), [(0.1, 0, WHITE), (0.1, 0.025, WHITE), (0, 0.025, WHITE), (0, -0.12, WHITE)], glass))
    if name == 'front':
        cut.append(Opening(rect(-0.45, 0.12, 0.45, 2.2), [(0.12, 0, WHITE), (0.12, 0.03, WHITE), (0, 0.03, WHITE), (0, -0.12, WHITE)], toned(RED, 0.9), foot=False))
    house.surface(faces, place, [(0.12, -HALF, HALF), (HEAD, -HALF, HALF)], cut, WALL, (1.1, HEAD - 0.7))
corners = [(-HALF, -HALF), (HALF, -HALF), (HALF, HALF), (-HALF, HALF)]
for y in (0.12, HEAD):
    faces.append(([Vector((x, y, z)) for x, z in corners], WALL))
house.solid(faces)
for place in sides.values():
    for v in (11.45, 11.75, 12.05, 12.35):
        house.bar(place(-0.62, v, -0.14), place(0.62, v, -0.14), place.out, 0.2, 0.13, '#7a6450')
around = HALF + 0.07
house.box((-around, 0, -around), (around, 0.45, -HALF + 0.5), PLINTH, bevel=0.03)
house.box((HALF - 0.4, 0, -around), (around, 0.45, around), PLINTH, bevel=0.03)
house.box((-HALF - 0.05, 10.62, -HALF - 0.05), (HALF + 0.05, 10.9, HALF + 0.05), RED)
root2 = 2 ** 0.5
house.lathe((0, HEAD - 0.32, 0), [((HALF - 0.05) * root2, 0), ((HALF + 0.06) * root2, 0.04), ((HALF + 0.2) * root2, 0.24), ((HALF + 0.2) * root2, 0.32)],
            WHITE, 4, crease=5, phase=0.785398)
hat, reach, tall = 6, HALF + 0.45, 2.6
profile = []
for k in range(hat):
    a, b = k / hat, (k + 1) / hat
    profile += [((reach * (1 - a) + 0.05) * root2, HEAD - 0.06 + tall * a), (reach * (1 - b) * root2, HEAD - 0.06 + tall * b)]
house.lathe((0, 0, 0), profile, TILES[0], 4, crease=5, phase=0.785398, tones=TILES)
tower = house.node('tower')

house = House()
top = HEAD + tall - 0.3
house.pipe([(0, top, 0), (0, top + 1.15, 0)], 0.05, IRON, 6)
house.lathe((0, top + 0.95, 0), [(0.16, 0), (0.42, 0.06), (0.42, 0.14), (0.24, 0.2), (0.24, 0.42), (0.5, 0.5), (0.0, 0.74)], IRON, 12)
siren = house.node('siren')

bake_shade([tower, siren], reach=1.2, darkest=0.55)
even_walls(tower, WALL, [(0.12, 0.76), (1.1, 1), (HEAD - 0.7, 1), (HEAD, 0.72)])
export('prop', __file__)
