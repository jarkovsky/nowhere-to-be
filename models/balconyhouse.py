# A town house of the foothills, its eaves to the square: two storeys of plaster under a steep hipped roof, five
# windows across upstairs with little gables over them, the middle one a door onto a balcony of wrought iron; under
# the balcony a carriage gateway, and a shop to either side of it. A gable of scrolls stands on the eaves over the
# balcony between two round-headed dormers.
#
# Traced from the yellow house on the north side of the square at Jablonné nad Orlicí (Ústí nad Orlicí District),
# from photographs on Wikimedia Commons: straight from the front in "JNO radnice.jpg", three-quarter in "Jablonné
# n.O., 2012-03.jpg" and from further off in "Jablonné nad Orlicí, Náměstí 5. května (05).jpg" (the exact titles are
# in the photographs' own pages). Taken from them, with a door's 2.1 m as the measure:
#   - 11.6 m wide by 8.8 m; the shops' storey 3.9 m, the eaves at 8.3 m, the ridge at 12.7 m
#   - windows upstairs 1.0 by 1.75 m, two metres from middle to middle, the balcony's door in a bay of ornament
#   - shop windows 1.5 by 1.9 m at the corners, a door beside each
#   - the gable of scrolls 2.9 m wide and 3.4 m high with a round-headed window; the dormers 1.2 m wide
#   - the roof's left end is hipped. The right one meets its neighbour's fire wall; here it is made as the left
#   - the arch under the balcony is a shop's door today, 1.55 m wide. It is made the gateway it stands in the place
#     of, 2.3 m wide, which is an assumption; the back is not seen, and has plain windows,
#     and the ends have none, as walls that other houses stood against
#
#   walls, roof   white: the game gives each house its colours (see kit/village)
#   body          the rest
#
# Blender -b --factory-startup -P models/balconyhouse.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import walls as walls_of  # noqa: E402
from kit.town import Roof, arched, far_town, gutters, hood, leaf, moulding, ridged, scroll_gable, scrolls, shopfront, stack  # noqa: E402
from kit.village import DARK, FAR_TILES, PANES, PLASTER, TILES, Home, said, shell, toned  # noqa: E402

W, D, BASE, FLOOR, EAVE, RIDGE = 11.6, 8.8, 0.45, 3.9, 8.3, 12.7
TRIM, STONE = '#efe9da', '#a39d92'
FRAME, DOOR, GATE = '#4a3026', '#4b3227', '#6b4c35'
IRON, COPPER, ZINC, BRICK = '#2f3130', '#44564b', '#7c7f78', '#a5654e'
BAND = (0.17, TRIM, 0.04)
AXES = (-4.3, -2.25, 2.25, 4.3)
UP = 5.95

start()
home = Home()
on, holes, body = walls_of(W, D), home.holes, home.body
FRONT = on['front']
roof = Roof(W, D, EAVE, RIDGE, hip=math.radians(58))

# --- The front: shops, doors and the gateway, the windows upstairs --------------------------------------------------
for u, glass in ((-4.35, PANES[0]), (4.35, PANES[2])):
    shopfront(home, FRONT, holes['front'], u, 1.05, 2.95, 1.55, glass, FRAME)
for u in (-2.55, 2.55):
    leaf(home, FRONT, holes['front'], u, BASE, 2.95, 1.05, DOOR, PANES[1] if u > 0 else DARK)
    body.box((u - 0.75, -1.0, 0.0), (u + 0.75, BASE - 0.18, 0.5), STONE, FRONT)
gate = arched(2.3, 0.12, 3.2)
home.light(FRONT, holes['front'], 0, 0, 0, 0, GATE, toned(GATE, 1.2), deep=0.25, border=0.09, bars=(0, 0), outline=gate, foot=False, arch=True)
body.box((-0.04, 0.14, -0.27), (0.04, 3.0, -0.2), toned(GATE, 0.75), FRONT, soft=True)
body.box((-1.02, 1.9, -0.27), (1.02, 2.06, -0.215), toned(GATE, 0.8), FRONT, soft=True)
for u, glass in zip(AXES, (PANES[1], DARK, PANES[3], PANES[0])):
    home.light(FRONT, holes['front'], u, UP, 1.0, 1.75, glass, FRAME, band=BAND, bars=(1, 0))
    hood(home, FRONT, u, UP + 1.08, 1.5, TRIM, 'gable')
home.light(FRONT, holes['front'], 0, 0, 0, 0, PANES[2], FRAME, band=BAND, border=0.12, bars=(1, 2), outline=[(-0.55, 4.22), (0.55, 4.22), (0.55, UP + 0.92), (-0.55, UP + 0.92)])
hood(home, FRONT, 0, UP + 1.14, 1.9, TRIM, 'gable', out=0.26)
for u in (-1.15, 1.15):
    body.box((u - 0.16, FLOOR + 0.3, -0.02), (u + 0.16, EAVE - 0.4, 0.06), TRIM, FRONT)

# --- The back; the ends are bare, as walls are that houses stand against ----------------------------------------------------------------------------------------------
for u, v, glass in ((-3.4, UP, DARK), (3.4, UP, PANES[3])):
    home.light(on['back'], holes['back'], u, v, 1.0, 1.5, glass, FRAME, band=BAND, bars=(1, 0))
leaf(home, on['back'], holes['back'], 0.0, BASE, 2.75, 1.1, DOOR, DARK)
body.box((-0.8, -1.0, 0.0), (0.8, BASE - 0.15, 0.6), STONE, on['back'])
shell(home.walls, W, D, [(0.05, D / 2), (EAVE, D / 2)], PLASTER, holes, axis='x')

# --- Plinth, mouldings, corners ------------------------------------------------------------------------------------------
# The plinth stops either side of the gateway.
for x0, x1 in ((-W / 2 - 0.06, -1.35), (1.35, W / 2 + 0.06)):
    body.box((x0, -1.0, 0.0), (x1, BASE + 0.02, D / 2 + 0.06), STONE)
body.box((-W / 2 - 0.055, -1.0, -D / 2 - 0.06), (W / 2 + 0.055, BASE + 0.015, 0.02), STONE)
body.box((-1.4, -1.0, 0.01), (1.4, 0.135, D / 2 + 0.1), toned(STONE, 0.9))
for name, half in (('front', W / 2), ('back', W / 2), ('left', D / 2), ('right', D / 2)):
    moulding(home, on[name], half + 0.02, EAVE - 0.42, EAVE - 0.08, 0.24, TRIM)
    if name == 'front':
        moulding(home, on[name], half + 0.02, FLOOR - 0.02, FLOOR + 0.2, 0.11, TRIM)
for sx in (-1, 1):
    home.corner(sx * W / 2, D / 2, FLOOR + 0.22, EAVE - 0.42, TRIM, wide=0.42, out=0.04)

# --- The balcony: a slab on two brackets, a rail of wrought iron -----------------------------------------------------------
Z = 0.95
body.box((-1.45, FLOOR + 0.02, -0.02), (1.45, FLOOR + 0.2, Z), TRIM, FRONT)
for u in (-1.15, 1.15):
    body.loft([[FRONT(a, v, d) for d, v in ((-0.02, FLOOR - 0.75), (0.12, FLOOR - 0.7), (Z - 0.15, FLOOR + 0.03), (-0.02, FLOOR + 0.03))] for a in (u - 0.09, u + 0.09)], IRON)
top = FLOOR + 1.15
for v in (FLOOR + 0.3, top):
    body.box((-1.42, v, Z - 0.06), (1.42, v + 0.05, Z - 0.02), IRON, FRONT, soft=True)
for k in range(6):
    u = -1.36 + 2.72 * k / 5
    body.box((u - 0.014, FLOOR + 0.2, Z - 0.055), (u + 0.014, top + 0.01, Z - 0.027), IRON, FRONT, soft=True)
for u in (-1.4, 1.4):
    body.box((u - 0.02, top, 0.0), (u + 0.02, top + 0.05, Z - 0.02), IRON, FRONT, soft=True)
    body.box((u - 0.014, FLOOR + 0.2, 0.43), (u + 0.014, top + 0.01, 0.458), IRON, FRONT, soft=True)

# --- The roof and what stands on it ------------------------------------------------------------------------------------------
roof.lay(home.roof, TILES[1:], 6, 2)
gutters(home, roof, ZINC, W / 2 - 0.2)
# Of the gutter in front only the two ends are seen: the gable of scrolls stands before the rest of it.
HALF, HIGH, FOOT = 1.35, 3.4, EAVE - 0.1
FACE = FRONT.moved(d=0.42)
scroll_gable(home, FACE, 0, FOOT, HALF, HIGH, home.walls, TRIM, thick=0.45)
ridged(home.roof, FACE, 0, FOOT + 1.75, 0.72, 0.65, 2.9, TILES[1], FOOT - 0.1, out=-0.3)
window = arched(0.72, FOOT + 0.75, FOOT + 2.05, steps=4)
body.plate(FACE, window, 0.05, 0.125, FRAME, face=PANES[1])
body.box((-0.02, FOOT + 0.77, 0.1), (0.02, FOOT + 2.02, 0.145), TRIM, FACE, soft=True)


def dormer(made, u, plain=False):
    """A dormer with a round head, clad in dark sheet."""
    z = D / 2 - 0.55
    low = roof.at(z) - 0.25
    face = walls_of(0, 2 * z)['front']
    ring = arched(1.25, low, low + 2.0, steps=3 if plain else 4, u=u)
    made.loft([[face(a, b, d) for a, b in ring] for d in (0.0, -1.75)], COPPER, 50, ends=COPPER)
    if plain:
        return
    made.plate(face, arched(0.8, low + 0.35, low + 1.72, steps=4, u=u), -0.02, 0.03, FRAME, face=DARK if u < 0 else PANES[3])
    made.box((u - 0.02, low + 0.37, 0.0), (u + 0.02, low + 1.66, 0.05), TRIM, face, soft=True)


for u in (-3.35, 3.35):
    dormer(body, u)
CHIMNEYS = ((-1.9, -0.6), (1.9, -0.6))
for x, z in CHIMNEYS:
    stack(body, x, z, RIDGE - 1.2, RIDGE + 0.8, 0.95, 0.55, BRICK, '#8f8b80')

made = home.nodes([(BASE, 0.84), (1.1, 1), (FLOOR - 0.3, 1), (FLOOR + 0.25, 0.9), (EAVE - 1.0, 1), (EAVE, 0.72)], axis='x')


def crown(rest):
    for sx in (-1, 1):
        x0, x1 = sorted((sx * (W / 2 + 0.03), sx * (W / 2 - 0.42)))
        rest.box((x0, FLOOR + 0.2, D / 2 - 0.42), (x1, EAVE - 0.4, D / 2 + 0.03), TRIM)
    rest.box((-3.3, -1.0, 0.0), (3.3, BASE - 0.18, 0.5), STONE, FRONT)
    for at in (-3.35, 3.35):
        dormer(rest, at, plain=True)
    for x, z in CHIMNEYS:
        stack(rest, x, z, RIDGE - 1.2, RIDGE + 0.8, 1.05, 0.65, BRICK, BRICK, plain=True)
    rest.box((-1.45, FLOOR + 0.02, -0.02), (1.45, FLOOR + 0.2, Z), TRIM, FRONT)


def face(walls):
    walls.plate(FACE, [(a, FOOT + b) for a, b in scrolls(HALF, HIGH, plain=True)], -0.45, 0.06, PLASTER, crease=62)


doors = [('front', -1.15, 0.1, 1.15, 3.0, GATE)] + [('front', u - 0.52, BASE, u + 0.52, 2.4, DOOR) for u in (-2.55, 2.55)] + [('back', -0.55, BASE, 0.55, 2.2, DOOR)]
far = far_town(made, W, D, BASE, EAVE, RIDGE, True, roof, doors, STONE, extras=[crown], plaster=[face],
               behind=[lambda tiles: ridged(tiles, FACE, 0, FOOT + 1.75, 0.72, 0.65, 2.9, FAR_TILES, FOOT - 0.1, out=-0.3)])
said(made + far)
export('prop', __file__)
