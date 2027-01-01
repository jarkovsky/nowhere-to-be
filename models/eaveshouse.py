# A long low house of the foothill villages, its eaves to the road: plaster walls on a low plinth, white bands up
# its corners and round its windows, a cove of plaster under the eaves and a steep roof of tiles with a brick
# chimney on its ridge under an arched hood of sheet.
#
# Traced from house No. 47 at Janov in the Orlické hory foothills (Rychnov nad Kněžnou District), from the
# photograph "Janov - dům čp. 47.jpg" on Wikimedia Commons, taken from the road, its front and its left gable:
#   - 15 m long by 7 m, 3.2 m to the eaves (a window of 0.9 m is 6 % of its length), the ridge 3.6 m above them: 46 degrees
#   - windows 0.9 by 1.4 m, brown, in bands 0.18 m wide: 1.9, 4.1 and 6.3 m from the left corner, then the door,
#     then a pair 11.45 and 13.15 m from it; their sills 0.9 m above the plinth, their bands 0.35 m under the eaves
#   - two windows in the left gable and a small one up in it; the downpipe at the left corner of the front
#   - the chimney on the ridge at the middle of the house
#
#   walls, roof   white: the game gives each house its colours (see kit/village)
#   body          the rest
#
# Its front is the long side with the door (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import walls as walls_of  # noqa: E402
from kit.village import DARK, EDGE, FAR_TILES, PANES, PLASTER, TILES, UNDER, Home, Opening, cowl, far_shape, firewood, flowers, folded, rect, said, shell, toned  # noqa: E402

W, D, BASE, EAVE = 15.0, 7.0, 0.35, 3.2
RIDGE = EAVE + D / 2 * math.tan(math.radians(46))
WHITE, PLINTH, STONE = '#f4efe2', '#b5b0a2', '#a9a598'
FRAME, DOOR, BOARD, ZINC = '#6b4630', '#55392a', '#7a4634', '#8a4d3c'
BRICK, SHEET, WOOD = '#a85f48', '#6e4a40', '#8d6a48'
PROFILE = [(BASE, D / 2), (EAVE, D / 2), (RIDGE, 0)]
BAND = (0.18, WHITE, 0.03)

start()
home = Home()
on = walls_of(W, D)
holes = home.holes


def window(name, u, glass, v=1.95, width=0.9, height=1.4, bars=(1, 1), sill=STONE):
    home.light(on[name], holes[name], u, v, width, height, glass, FRAME, band=BAND, bars=bars, sill=sill)


# The front: three windows of the room, the door, and the pair of the chamber.
for u, glass in ((-5.6, DARK), (-3.4, PANES[0]), (-1.2, PANES[2]), (3.95, DARK), (5.65, PANES[1])):
    window('front', u, glass)
DOOR_AT = 0.9
light = Opening(rect(DOOR_AT - 0.3, BASE + 1.72, DOOR_AT + 0.3, BASE + 2.12), [(0.05, 0.0, toned(DOOR, 1.25)), (0.0, -0.03, toned(DOOR, 1.25))], PANES[3])
home.light(on['front'], holes['front'], DOOR_AT, 0, 0, 0, DOOR, toned(DOOR, 1.25), band=BAND, deep=0.16, border=0.08, bars=(0, 0),
           outline=rect(DOOR_AT - 0.52, BASE, DOOR_AT + 0.52, BASE + 2.3), foot=False, inner=[light])
# The gables and the back.
for u, glass in ((-1.45, PANES[1]), (1.45, DARK)):
    window('left', u, glass)
window('left', 0, DARK, v=4.75, width=0.62, height=0.86, sill=None)
window('right', 0.9, DARK)
window('right', 0, PANES[0], v=4.75, width=0.62, height=0.86, sill=None)
for u, glass in ((-4.9, PANES[3]), (-1.3, DARK), (4.6, DARK)):
    window('back', u, glass)

shell(home.walls, W, D, PROFILE, PLASTER, holes, axis='x')
body = home.body

# The plinth, the bands up the corners, the cove under the eaves.
body.box((-W / 2 - 0.06, -1.0, -D / 2 - 0.06), (W / 2 + 0.06, BASE + 0.02, D / 2 + 0.06), PLINTH, bevel=0.04)
for x in (-W / 2, W / 2):
    for z in (-D / 2, D / 2):
        home.corner(x, z, BASE, EAVE - 0.2, WHITE, wide=0.62)
# It keeps under the roof, which falls as fast as it goes out.
COVE = [(-0.02, EAVE - 0.38), (0.05, EAVE - 0.34), (0.17, EAVE - 0.2), (-0.02, EAVE - 0.01)]
for name in ('front', 'back'):
    home.band(on[name], -W / 2 - 0.03, W / 2 + 0.03, COVE, WHITE)

# The door's handle, its two steps and the lamp beside it.
body.box((DOOR_AT + 0.3, BASE + 1.0, -0.17), (DOOR_AT + 0.38, BASE + 1.12, -0.09), '#3a3632', on['front'], soft=True)
body.box((DOOR_AT - 0.95, -1.0, 0.0), (DOOR_AT + 0.95, BASE, 0.55), STONE, on['front'], bevel=0.03)
body.box((DOOR_AT - 1.15, -1.0, 0.5), (DOOR_AT + 1.15, BASE - 0.17, 0.95), STONE, on['front'], bevel=0.03)
body.lamp(on['front'], DOOR_AT + 1.05, 2.25)
# A bench against the wall between the door and the chamber's windows, and flowers under two windows of the room.
for u in (2.05, 3.1):
    body.box((u - 0.06, 0.0, 0.03), (u + 0.06, 0.44, 0.36), toned(WOOD, 0.8), on['front'])
body.box((1.9, 0.44, 0.0), (3.25, 0.5, 0.42), WOOD, on['front'])
body.box((1.9, 0.78, 0.0), (3.25, 0.98, 0.05), WOOD, on['front'])
for u in (-5.6, -3.4):
    flowers(body, on['front'], u, 1.17, 1.0)

# The roof: tiles in courses, round tiles on the ridge, boards up the gables.
roof = home.roof.gable_roof(D, W, EAVE, RIDGE, TILES, 9, over=0.45, ends=0.32, axis='x', pieces=4, thick=0.09, step=0.05, under=UNDER, edge=EDGE)
home.roof.ridge_tiles(roof, TILES[0], pieces=8, other=TILES[1])
body.barge(roof, BOARD, high=0.17, thick=0.045, up=0.02)
low = EAVE - 0.45 * (RIDGE - EAVE) / (D / 2)
for side in (-1, 1):
    z = side * (D / 2 + 0.47)
    body.gutter((-W / 2 - 0.32, low + 0.08, z), (W / 2 + 0.32, low + 0.08, z), (0, 0, side), ZINC)
    x, wall = -side * (W / 2 - 0.18), side * (D / 2 + 0.08)
    body.pipe([(x, low + 0.05, z + side * 0.06), (x, low - 0.12, z + side * 0.06), (x, low - 0.5, wall), (x, 0.1, wall)], 0.05, ZINC, 4)

# The chimney on the ridge, and its hood.
body.chimney(0.3, 0.0, RIDGE - 0.6, RIDGE + 0.85, 0.95, 0.62, BRICK, '#8f8b80')
cowl(body, 0.3, 0.0, RIDGE + 0.85, 0.86, 0.52, SHEET)

# Firewood stacked against the back wall, under the eaves.
firewood(body, on['back'], 1.2, 3.4, 0.0, 1.2, 0.4)

# The plaster is shaded by its height: the rows of its corners are the feet and the heads of the windows' bands.
made = home.nodes([(BASE, 0.82), (1.95 - 0.7 - 0.168, 1), (1.95 + 0.7 + 0.168, 1), (EAVE, 0.7)], axis='x')
PITCH = (RIDGE - EAVE) / (D / 2)


def plain(house):
    out = D / 2 + 0.45
    folded(house, on['left'], [(-out, EAVE - 0.45 * PITCH), (0, RIDGE), (out, EAVE - 0.45 * PITCH)], 0.19, -W - 0.32, 0.32, FAR_TILES, UNDER)


def beside(house):
    """What stands out of the walls: the chimney, the white corners, the door and its steps, the firewood."""
    house.box((-0.18, RIDGE - 0.6, -0.31), (0.78, RIDGE + 1.1, 0.31), BRICK)
    for x in (-W / 2, W / 2):
        for z in (-D / 2, D / 2):
            (x0, x1), (z0, z1) = (sorted((a * 1.006, a - math.copysign(0.62, a))) for a in (x, z))
            house.box((x0, BASE, z0), (x1, EAVE - 0.2, z1), WHITE)
    house.box((DOOR_AT - 0.52, BASE, -0.1), (DOOR_AT + 0.52, BASE + 1.66, 0.03), DOOR, on['front'])
    house.box((DOOR_AT - 1.1, -1.0, 0.0), (DOOR_AT + 1.1, BASE - 0.1, 0.9), STONE, on['front'])
    house.box((1.2, -0.02, 0.0), (3.4, 1.2, 0.42), '#c2a070', on['back'])


far = far_shape(made, W, D, PROFILE, 'x', plain, PLINTH, extras=[beside])
said(made + far)
export('prop', __file__)
