# An awning that stands by itself: two posts with a roll of canvas in a case between their heads. The canvas is
# drawn out of the case on a bar, over two arms, and the bar's own legs swing down to the ground.
#
# Its nodes, at rest drawn right out: frame (the posts and the case), cloth and arms (their origin at the case: the game
# draws them out along their length), bar (the front edge), and leg.left and leg.right, hinged at the bar's ends.
#
# Blender -b --factory-startup -P models/campawning.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

HALF, HIGH, OUT, FRONT = 1.75, 2.42, 2.5, 2.06
ALLOY, DARK, CASE, ROPE = '#a9aeac', '#35373a', '#4b4f4c', '#d8c9a4'
WHITE, STRIPE = '#ffffff', '#d3cbbd'

start()
house = House()
for side in (-1, 1):
    x = side * (HALF + 0.06)
    house.pipe([(x, 0, 0), (x, HIGH - 0.1, 0)], 0.028, ALLOY, 8)
    house.pipe([(x, 0.9, 0), (x, 1.02, 0)], 0.036, DARK, 8)
    house.lathe((x, 0, 0), [(0.1, 0), (0.1, 0.015), (0.045, 0.05)], DARK, 8)
    # A stay from the post's foot back to a peg.
    house.pipe([(x, HIGH - 0.3, 0), (x + side * 0.35, 0.02, -0.95)], 0.007, ROPE, 4)
    house.pipe([(x + side * 0.33, 0.1, -0.93), (x + side * 0.37, -0.12, -0.97)], 0.012, DARK, 5)
    house.box((x - 0.05, HIGH - 0.14, -0.09), (x + 0.05, HIGH + 0.1, 0.09), DARK)
house.loft([[(x, HIGH + y, z) for y, z in ((-0.09, -0.05), (-0.09, 0.05), (-0.03, 0.085), (0.05, 0.075), (0.09, 0.02), (0.09, -0.04), (0.03, -0.085), (-0.04, -0.085))]
            for x in (-HALF - 0.01, HALF + 0.01)], CASE)
frame = house.node('frame')

# The cloth: stripes along its length, hanging a little between the arms, and a short valance over the bar.
stripes, rows = 10, 5
grid = []
for i in range(rows + 1):
    t = i / rows
    z = 0.07 + (OUT - 0.02) * t
    row = []
    for k in range(stripes + 1):
        u = 2 * k / stripes - 1
        sag = 0.07 * (1 - u * u) * (4 * t * (1 - t)) * 0.8 + 0.02 * (1 - u * u) * t
        row.append((HALF * 0.985 * u, HIGH + 0.05 + (FRONT + 0.035 - HIGH - 0.05) * t - sag, z))
    grid.append(row)
grid.append([(x, y - 0.17 - 0.03 * (k % 2), z + 0.03) for k, (x, y, z) in enumerate(grid[-1])])
faces = []
for i in range(len(grid) - 1):
    for k in range(stripes):
        tone = STRIPE if k % 2 else WHITE
        a, b, c, d = grid[i][k], grid[i][k + 1], grid[i + 1][k + 1], grid[i + 1][k]
        faces += [([a, b, c], tone), ([a, c, d], tone)]
        a, b, c, d = [(x, y - 0.008, z - 0.008) for x, y, z in (a, b, c, d)]
        faces += [([a, b, c], tone), ([a, c, d], tone)]
rim = grid[0] + [row[-1] for row in grid[1:]] + grid[-1][-2::-1] + [row[0] for row in grid[-2:0:-1]]
for a, b in zip(rim, rim[1:] + rim[:1]):
    faces.append(([a, b, (b[0], b[1] - 0.008, b[2] - 0.008), (a[0], a[1] - 0.008, a[2] - 0.008)], STRIPE))
house.solid(faces, 50)
cloth = house.node('cloth', (0, HIGH, 0.06))
for side in (-1, 1):
    x = side * (HALF - 0.04)
    house.beam((x, HIGH - 0.06, 0.06), (x, FRONT - 0.03, OUT), 0.035, 0.045, ALLOY)
arms = house.node('arms', (0, HIGH, 0.06))
house.box((-HALF - 0.03, FRONT - 0.03, OUT - 0.03), (HALF + 0.03, FRONT + 0.02, OUT + 0.03), ALLOY)
bar = house.node('bar', (0, FRONT, OUT))
legs = []
for side, name in ((-1, 'leg.left'), (1, 'leg.right')):
    x, z = side * (HALF - 0.02), OUT - 0.055 * side
    house.pipe([(x, FRONT, z), (x, 1.0, z)], 0.021, ALLOY, 7)
    house.pipe([(x, 1.04, z), (x, 0.03, z)], 0.026, ALLOY, 7)
    house.pipe([(x, 0.98, z), (x, 1.1, z)], 0.033, DARK, 7)
    house.lathe((x, 0, z), [(0.06, 0), (0.06, 0.012), (0.03, 0.05)], DARK, 8)
    legs.append(house.node(name, (x, FRONT, z), bar))
bake_shade([frame, cloth, arms, bar, *legs], reach=0.8, darkest=0.6)
export('prop', __file__)
