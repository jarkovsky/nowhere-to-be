# The board at the head of the trail that the map hangs on: two stout posts on stone feet, a framed panel of
# boards between them, and a small shingled roof on brackets over it. The map is painted in the game.
#
# Its places are those of addMapBoard in src/world/landmarks/signs.js, the map facing the front.
#
# Blender -b --factory-startup -P models/mapboard.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


from kit import export, start  # noqa: E402
from kit.house import House, Place, chance, toned  # noqa: E402
from kit.wayside import IRON, MOSS, mound, packed, plank_wall, post  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BOARDS = ['#7f5b3e', '#765237', '#8a6546', '#6f4f38']
POST, FRAME, SHINGLES = '#6a4b34', '#634631', ['#6d6a5c', '#7b7767', '#646254', '#858069']
STONES = ['#8f8b80', '#9d978a', '#827e74']
WIDTH, HEIGHT, MIDDLE = 3.4, 2.3, 2.0
LOW, TOP = MIDDLE - HEIGHT / 2, MIDDLE + HEIGHT / 2
start()
house = House()
front, back = Place((0, 0, 0), (1, 0, 0)), Place((0, 0, 0), (-1, 0, 0))
house.box((-WIDTH / 2, LOW - 0.02, -0.02), (WIDTH / 2, TOP + 0.02, 0.075), BOARDS[1])
plank_wall(house, back, -WIDTH / 2, WIDTH / 2, LOW - 0.1, TOP + 0.02, 13, 0.0, 0.06, BOARDS, level=False, ragged=0.05)
for v in (LOW + 0.3, TOP - 0.3):
    house.box((-WIDTH / 2 + 0.02, v - 0.07, 0.05), (WIDTH / 2 - 0.02, v + 0.07, 0.11), FRAME, back)
# The frame round the map, mitred.
i, o = (WIDTH / 2, HEIGHT / 2), (WIDTH / 2 + 0.13, HEIGHT / 2 + 0.13)
for (a, b), (c, d) in (((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))):
    ring = [(a * i[0], MIDDLE + b * i[1]), (c * i[0], MIDDLE + d * i[1]), (c * o[0], MIDDLE + d * o[1]), (a * o[0], MIDDLE + b * o[1])]
    house.plate(front, ring, 0.0, 0.125, toned(FRAME, 1.06 if a == c else 1.0))
# The sill under it.
house.loft([[front(u, v, z) for z, v in ((0.05, LOW - 0.2), (0.24, LOW - 0.2), (0.24, LOW - 0.15), (0.05, LOW - 0.11))]
            for u in (-WIDTH / 2 - 0.02, WIDTH / 2 + 0.02)], FRAME)
for side in (-1, 1):
    x = side * (WIDTH / 2 + 0.24)
    post(house, x, 0, -0.5, 3.4, 0.24, toned(POST, 1.0 if side < 0 else 0.94), cut=0.03)
    # A plate across its head, and a brace up to each end of that.
    house.box((x - 0.08, 3.28, -0.62), (x + 0.08, 3.41, 0.62), FRAME)
    for d in (-1, 1):
        house.beam((x, 2.86, d * 0.1), (x, 3.3, d * 0.5), 0.1, 0.1, POST, soft=False)
        house.lathe((x, 3.42, d * 0.02), [(0.02, 0), (0.02, 0.02)], IRON, 5)
    packed(house, x, 0, 0.21, STONES, 5, salt=side + 7)
roof = house.gable_roof(1.1, WIDTH + 0.7, 3.42, 3.8, SHINGLES, 4, over=0.24, ends=0.14, axis='x', pieces=7, thick=0.05, step=0.028, under='#6b5138', edge='#5d4a37')
house.ridge_cap(roof, '#5d5a4e', 0.13, 0.03)
house.barge(roof, FRAME, 0.13, 0.035)
house.box((-WIDTH / 2 - 0.4, 3.62, -0.045), (WIDTH / 2 + 0.4, 3.76, 0.045), FRAME)
# Moss where the wet lies on the shingles.
for k, (u, s, d) in enumerate(((-1.5, 0.52, 1), (-0.3, 0.58, 1), (1.1, 0.5, -1), (1.7, 0.6, 1), (0.4, 0.55, -1))):
    y = 3.8 - 0.38 / 0.55 * s + 0.1
    mound(house, (u, y - 0.02, d * s), (0.16 + 0.1 * chance(k, 2), 0.045, 0.09), MOSS, k, 6, rings=2)
body = house.node('body')
bake_shade([body], reach=0.8, darkest=0.5)
simple = House()
simple.box((-WIDTH / 2 - 0.13, LOW - 0.15, -0.07), (WIDTH / 2 + 0.13, TOP + 0.13, 0.08), FRAME)
for side in (-1, 1):
    x = side * (WIDTH / 2 + 0.24)
    simple.box((x - 0.12, -0.5, -0.12), (x + 0.12, 3.72, 0.12), POST)
simple.gable_roof(1.1, WIDTH + 0.7, 3.42, 3.8, SHINGLES[:1], 1, over=0.24, ends=0.14, axis='x', pieces=1, thick=0.05, step=0.028, under='#6b5138')
bake_shade([simple.node('far')], reach=0.8, darkest=0.6)
export('prop', __file__)
