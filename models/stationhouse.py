# The house of the foothills' station: a country line's station of two storeys in yellow plaster with white
# corners, a hipped roof of red tiles, the middle of its front standing out under a gable of its own with the clock in
# it, and along the ground floor an awning on slender posts with curved brackets towards the line.
#
#   house         all of it but
#   window, .b    one of its windows, which the game sets along the walls; .b stays dark at night
#   flowers       the box that hangs under some of them
#
# Its places are those of src/world/landmarks/footstation.js, about the house's own origin, its front towards the line (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.grand import block, casement, clock, disc, edges_of, framed, hip_roof, moulding, shares  # noqa: E402
from kit.house import DARK, PANES, House, Place, even_walls, rect, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WALL, WHITE, STONE = '#e3c98f', '#f3eee0', '#a29e92'
TILES = ['#a24b37', '#ac543f', '#984532', '#a64f3a']
TIMBER, SASH, DOOR, DIAL = '#6d5139', '#efe9da', '#4d6152', '#f4f0e2'
W, D, EAVE, RIDGE = 4.7, 3.0, 6.3, 9.3
FLOOR = 0.42
here = Place((0, 0, 0), (1, 0, 0))

start()
house = House()

# --- The walls ---------------------------------------------------------------------------------------
B, OUT = 1.75, 0.35
F = D + OUT
around = [(-W, D), (-B, D), (-B, F), (B, F), (B, D), (W, D), (W, -D), (-W, -D)]
walls = [place for place, _ in edges_of(around)]
halves = [length for _, length in edges_of(around)]
front = Place((0, 0, F), (1, 0, 0))
mid = B
door = framed(rect(mid - 0.62, FLOOR, mid + 0.62, FLOOR + 2.3), DOOR, band=(0.2, WHITE), frame=toned(DOOR, 1.35), deep=0.2, out=0.08, foot=False)
block(house, around, -0.3, EAVE, WALL, {2: [door]}, levels=(1.3, 3.2, EAVE - 0.8))
for side in (-1, 1):
    house.box((side * 0.31 - 0.2, FLOOR + 0.25, -0.2), (side * 0.31 + 0.2, FLOOR + 1.15, -0.165), toned(DOOR, 1.35), front)
    house.box((side * 0.31 - 0.2, FLOOR + 1.35, -0.2), (side * 0.31 + 0.2, FLOOR + 2.1, -0.165), PANES[2], front)
house.box((-1.0, -0.32, -0.05), (1.0, FLOOR + 0.02, 0.45), STONE, front, bevel=0.03)
house.box((-0.99, -0.33, 0.4), (0.99, FLOOR * 0.5, 0.85), STONE, front, bevel=0.03)
moulding(house, around, [(-0.02, -0.3), (0.1, -0.3), (0.1, 0.62), (-0.02, 0.7)], STONE, closed=True)
moulding(house, around, [(-0.02, 3.45), (0.09, 3.48), (0.09, 3.66), (-0.02, 3.72)], WHITE, closed=True)
CORNICE = [(-0.02, EAVE - 0.4), (0.12, EAVE - 0.32), (0.42, EAVE - 0.02), (-0.02, EAVE - 0.02)]
moulding(house, around, CORNICE, WHITE, closed=True)
# White blocks up the corners, long and short by turns.
for x, z in ((-W, D), (W, D), (W, -D), (-W, -D)):
    sx, sz = (1 if x > 0 else -1), (1 if z > 0 else -1)
    for lo, hi in ((0.62, 3.47), (3.64, EAVE - 0.34)):
        house.box((min(x + sx * 0.045, x - sx * 0.42), lo, min(z + sz * 0.045, z - sz * 0.42)),
                  (max(x + sx * 0.045, x - sx * 0.42), hi, max(z + sz * 0.045, z - sz * 0.42)), WHITE)
for side in (-1, 1):
    house.box((side * (B - 0.17) - 0.21, 0.62, -0.03), (side * (B - 0.17) + 0.21, EAVE - 0.34, 0.05), WHITE, front)

# --- The roof -----------------------------------------------------------------------------------------------
O = 0.5
eaves = [(-W - O, D + O), (W + O, D + O), (W + O, -D - O), (-W - O, -D - O)]
R = W - D + 0.6
ridge = [(-R, 0), (R, 0), (R, 0), (-R, 0)]
hip_roof(house, eaves, ridge, shares(EAVE - 0.03, RIDGE, 7, bell=0.1), TILES, [4, 2, 4, 2])
house.box((-R - 0.1, RIDGE - 0.1, -0.14), (R + 0.1, RIDGE + 0.1, 0.14), toned(TILES[0], 0.85), bevel=0.06)
for x in (-1.9, 2.5):
    house.chimney(x, -0.9, 7.6, 10.2, 0.75, 0.6, '#a9654e', '#8d8a80')
# The gable in the middle of the front: a wall of its own, two slopes of tiles that run back into the roof, and the clock.
TOP = 8.55
house.plate(front, [(-B - 0.02, EAVE - 0.06), (B + 0.02, EAVE - 0.06), (0, TOP - 0.05)], -0.4, 0.004, WALL)
lean = (TOP - EAVE) / B
for side in (-1, 1):
    down = [(0, TOP - 0.04), (side * (B + 0.42), TOP - 0.04 - lean * (B + 0.42))]
    faces = [(u, v) for u, v in (down if side > 0 else down[::-1])]
    ring = faces + [(u, v + 0.16) for u, v in faces[::-1]]
    house.plate(front, ring, -2.9, 0.4, TILES[0 if side < 0 else 2])
    # A white board along its front edge.
    board = [(u, v - 0.16) for u, v in faces] + [(u, v + 0.2) for u, v in faces[::-1]]
    house.plate(front, board, 0.36, 0.45, WHITE)
house.box((-0.1, TOP + 0.02, -2.6), (0.1, TOP + 0.2, 0.46), toned(TILES[0], 0.85), front)
face = front.moved(v=7.05)
disc(house, face, 0.66, -0.02, 0.07, WHITE, 16)
clock(house, face.moved(d=0.07), 0.56, DIAL, '#2b2e30', hour=10.2, minute=9.0, sides=16)

# --- The awning towards the line ----------------------------------------------------------------------
A, REACH, HIGH, LOW = 3.6, 1.75, 3.32, 2.95
ring = [(-0.02, HIGH), (REACH, LOW), (REACH, LOW + 0.1), (-0.02, HIGH + 0.12)]
house.loft([[front(u, v, d) for d, v in ring] for u in (-A, A)], '#5f5650')
house.box((-A - 0.04, LOW - 0.16, REACH - 0.02), (A + 0.04, LOW + 0.13, REACH + 0.06), WHITE, front)
for u in (-A + 0.15, -1.25, 1.25, A - 0.15):
    d = REACH - 0.18
    house.box((u - 0.075, -0.3, d - 0.075), (u + 0.075, LOW + 0.04, d + 0.075), TIMBER, front, soft=True)
    house.box((u - 0.13, -0.3, d - 0.13), (u + 0.13, 0.35, d + 0.13), STONE, front)
    house.beam(front(u, 2.35, d), front(u, 3.02, d - 0.62), 0.08, 0.1, TIMBER)
    house.beam(front(u, 3.0, d + 0.1), front(u, 3.02 + 0.2, 0.0), 0.09, 0.12, TIMBER)
for side in (-1, 1):
    house.lamp(front, side * 1.15, 2.6)
# A door at the back, and the downpipes.
back = Place((2.7, 0, -D), (-1, 0, 0))
house.box((-0.72, 0.3, -0.02), (0.72, FLOOR + 2.25, 0.07), WHITE, back)
house.box((-0.55, 0.3, 0.0), (0.55, FLOOR + 2.05, 0.09), DOOR, back)
house.box((-0.8, -0.3, 0.0), (0.8, FLOOR, 0.5), STONE, back, bevel=0.03)
for side in (-1, 1):
    house.pipe([(side * (W - 0.55), EAVE - 0.25, D + 0.5), (side * (W - 0.55), EAVE - 0.7, D + 0.16), (side * (W - 0.55), 0.0, D + 0.16)], 0.05, '#8d8a80', sides=5)
body = house.node('house')

windows = []
for name, glass in (('window', PANES[0]), ('window.b', DARK)):
    casement(house, here, rect(-0.5, 0, 0.5, 1.5), 0.16, WHITE, glass, SASH, bars=(1, 2))
    windows.append(house.node(name))

house.box((-0.62, -0.42, 0.02), (0.62, -0.2, 0.32), '#7a5a3e', here)
for k in range(4):
    u = -0.45 + k * 0.3
    house.lathe((u, -0.3, 0.18), [(0.05, 0), (0.17, 0.16), (0.12, 0.3), (0.0, 0.36)], ['#c8553d', '#d98a9c', '#5f8a4e', '#dcb04a'][k], 5, 80)
flowers = house.node('flowers')

bake_shade([body], among=[body], reach=1.1, darkest=0.55)
bake_shade([*windows, flowers], floor=False, reach=0.5, darkest=0.65)
even_walls(body, WALL, [(-0.3, 0.8), (1.3, 1), (EAVE - 0.8, 1), (EAVE, 0.76)])
for node in (body, *windows, flowers):
    print('NOTE', node.name, sum(len(f.vertices) - 2 for f in node.data.polygons))
export('prop', __file__)
