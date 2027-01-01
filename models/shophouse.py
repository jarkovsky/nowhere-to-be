# A broad town house of the foothills, its eaves to the square under a hipped roof of tile: five windows across
# upstairs in bands of white with straight hoods, flowers on their sills, and under them a row of shop windows to
# either side of a door with a porch roof of glass and iron.
#
# Traced from the cream house with a bank in it on the east side of the square at Jablonné nad Orlicí (Ústí nad
# Orlicí District), from photographs on Wikimedia Commons, both three-quarter: "Jablonné SV strana nám DSCN0632.JPG"
# and "Jablonné nad Orlicí, Náměstí 5. května.jpg". No photograph has it from the front, so that its width is read
# along a slant. Taken from them, with a door's 2.1 m as the measure:
#   - 12.4 m wide by 8.8 m; the shops' storey 3.6 m, the eaves at 7.5 m, the ridge at 11.2 m
#   - windows upstairs 0.95 by 1.65 m, two and a third metres from middle to middle
#   - four shop windows of 1.25 by 1.9 m, the door between them 1.2 m wide, the porch roof 2.9 m wide and 1.2 m deep
#   - the left end of the roof is hipped, the right is hidden by the next house and is made as the left
#   - one skylight, a chimney at either end of the ridge; the back is not seen, and has plain windows
#
#   walls, roof   white: the game gives each house its colours (see kit/village)
#   body          the rest
#
# Blender -b --factory-startup -P models/shophouse.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import walls as walls_of  # noqa: E402
from kit.town import Roof, far_town, gutters, hood, leaf, moulding, shopfront, stack  # noqa: E402
from kit.village import DARK, PANES, PLASTER, TILES, Home, flowers, said, shell, toned  # noqa: E402

W, D, BASE, FLOOR, EAVE, RIDGE = 12.4, 8.8, 0.5, 3.6, 7.5, 11.2
TRIM, STONE = '#f0ece2', '#a29c90'
FRAME, DOOR, IRON = '#3d3a35', '#3b302a', '#33403a'
ZINC, BRICK = '#55463e', '#b9a793'
BAND = (0.15, TRIM, 0.04)
AXES = (-4.7, -2.35, 0, 2.35, 4.7)
UP = 5.35

start()
home = Home()
on, holes, body = walls_of(W, D), home.holes, home.body
FRONT = on['front']
roof = Roof(W, D, EAVE, RIDGE, hip=math.radians(55))

# --- The front -----------------------------------------------------------------------------------------------------
for u, glass in zip((-4.7, -2.45, 2.45, 4.7), (PANES[0], PANES[2], PANES[1], PANES[3])):
    shopfront(home, FRONT, holes['front'], u, 0.95, 2.85, 1.25, glass, FRAME)
leaf(home, FRONT, holes['front'], 0, BASE, 2.85, 1.25, DOOR, PANES[2])
body.box((-0.95, -1.0, 0.0), (0.95, BASE - 0.16, 0.8), STONE, FRONT)
body.box((-1.2, -1.0, 0.0), (1.2, BASE - 0.32, 1.1), toned(STONE, 0.93), FRONT)
for k, (u, glass) in enumerate(zip(AXES, (PANES[3], DARK, PANES[1], PANES[0], DARK))):
    home.light(FRONT, holes['front'], u, UP, 0.95, 1.65, glass, FRAME, band=BAND, bars=(1, 1))
    hood(home, FRONT, u, UP + 1.02, 1.5, TRIM)
    flowers(body, FRONT.moved(d=0.05), u, UP - 0.84, 1.0, bloom='#b8475a')
# Between the windows the wall is white panels: a pilaster in the colour of the house shows between two of them.
for u in (-3.52, -1.18, 1.18, 3.52):
    body.box((u - 0.22, FLOOR + 0.66, -0.02), (u + 0.22, EAVE - 0.72, 0.035), TRIM, FRONT)

# --- The back and the ends ---------------------------------------------------------------------------------------------
for u, v, glass in ((-4.2, UP, DARK), (0, UP, PANES[2]), (4.2, UP, PANES[1]), (-4.2, 2.0, PANES[0]), (4.2, 2.0, DARK)):
    home.light(on['back'], holes['back'], u, v, 1.0, 1.5, glass, FRAME, band=BAND, bars=(1, 0))
leaf(home, on['back'], holes['back'], 0.0, BASE, 2.7, 1.1, DOOR, DARK)
body.box((-0.8, -1.0, 0.0), (0.8, BASE - 0.16, 0.6), STONE, on['back'])
for name, u in (('left', -1.7), ('right', 1.7)):
    home.light(on[name], holes[name], u, UP, 0.95, 1.5, PANES[2], FRAME, band=BAND, bars=(1, 0))
shell(home.walls, W, D, [(0.05, D / 2), (EAVE, D / 2)], PLASTER, holes, axis='x')

# --- Plinth and mouldings ------------------------------------------------------------------------------------------------
body.box((-W / 2 - 0.06, -1.0, -D / 2 - 0.06), (W / 2 + 0.06, BASE + 0.015, D / 2 + 0.06), STONE)
for name, half in (('front', W / 2), ('back', W / 2), ('left', D / 2), ('right', D / 2)):
    moulding(home, on[name], half + 0.02, EAVE - 0.38, EAVE - 0.08, 0.24, TRIM)
for low, high, out in ((FLOOR - 0.05, FLOOR + 0.1, 0.1), (FLOOR + 0.5, FLOOR + 0.62, 0.08)):
    moulding(home, FRONT, W / 2 + 0.02, low, high, out, TRIM)

# --- The porch roof: glass on a frame of iron, two scrolled brackets ------------------------------------------------------
LOW, HIGH, OUT, HALF = 2.98, 3.42, 1.15, 1.45
glass = [[FRONT(a, v, d) for d, v in ((0.0, HIGH), (OUT, LOW), (OUT, LOW - 0.03), (0.0, HIGH - 0.03))] for a in (-HALF, HALF)]
body.loft(glass, '#7c9490')
for k in range(5):
    u = -HALF + 2 * HALF * k / 4
    body.beam(FRONT(u, HIGH + 0.01, 0.0), FRONT(u, LOW + 0.01, OUT + 0.01), 0.04, 0.05, IRON)
body.box((-HALF - 0.03, LOW - 0.1, OUT - 0.02), (HALF + 0.03, LOW + 0.03, OUT + 0.03), IRON, FRONT)
for u in (-HALF + 0.05, HALF - 0.05):
    body.pipe([FRONT(u, LOW - 0.65, 0.02), FRONT(u, LOW - 0.35, 0.3), FRONT(u, LOW - 0.06, OUT - 0.1)], 0.03, IRON, 3)

# --- The roof ------------------------------------------------------------------------------------------------------------
roof.lay(home.roof, TILES[1:], 7, 2)
gutters(home, roof, ZINC, W / 2 - 0.2)
normal = Vector((0, roof.run, RIDGE - EAVE)).normalized()
down = Vector((0, -(RIDGE - EAVE), roof.run)).normalized()
foot = Vector((0.6, roof.at(2.1) - 0.04, 2.1))
body.beam(foot - down * 0.45, foot + down * 0.45, 0.7, 0.14, IRON, up=normal, soft=False)
body.beam(foot - down * 0.36 + normal * 0.03, foot + down * 0.36 + normal * 0.03, 0.54, 0.12, PANES[0], up=normal, soft=False)
CHIMNEYS = ((-3.0, -0.5), (2.6, -0.5))
for x, z in CHIMNEYS:
    stack(body, x, z, RIDGE - 1.2, RIDGE + 0.6, 0.8, 0.5, BRICK, '#8f8b80')

made = home.nodes([(0.05, 0.84), (1.1, 1), (FLOOR - 0.3, 1), (FLOOR + 0.25, 0.9), (EAVE - 1.0, 1), (EAVE, 0.72)], axis='x')


def crown(rest):
    rest.box((-1.2, -1.0, 0.0), (1.2, BASE - 0.25, 1.1), STONE, FRONT)
    rest.box((-0.8, -1.0, 0.0), (0.8, BASE - 0.16, 0.6), STONE, on['back'])
    for x, z in CHIMNEYS:
        stack(rest, x, z, RIDGE - 1.2, RIDGE + 0.6, 0.9, 0.6, BRICK, BRICK, plain=True)
    rest.loft(glass, '#7c9490')


doors = [('front', -0.6, BASE, 0.6, 2.3, DOOR), ('back', -0.55, BASE, 0.55, 2.15, DOOR)]
far = far_town(made, W, D, BASE, EAVE, RIDGE, True, roof, doors, STONE, extras=[crown])
said(made + far)
export('prop', __file__)
