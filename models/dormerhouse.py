# A narrow town house of the foothills, its eaves to the square and its ends bare fire walls with a coping of sheet:
# three windows across upstairs between two pilasters, a small gable with hollow shoulders on the eaves over the
# middle one, a white obelisk at either end of the gutter, and a shop under a long board for its name.
#
# Traced from the green house with a chemist's on the north side of the square at Jablonné nad Orlicí (Ústí nad
# Orlicí District), from photographs on Wikimedia Commons: from the front in "Jablonné nám s radnicí DSCN0633.JPG",
# three-quarter in "Jablonné nad Orlicí 2012 03.JPG" and "Jablonne-Ring-05.jpg". Taken from them, with a door's 2.1 m
# as the measure:
#   - 8.2 m wide by 8.8 m; the shop's storey 3.7 m, the eaves at 8.1 m, the ridge at 12 m
#   - windows upstairs 1.05 by 1.8 m at 2.15 m from middle to middle, the outer two under little gables, the middle
#     one under a straight hood that runs up into the frieze
#   - the gable on the eaves 2.7 m wide and 2.1 m high, a skylight to either side of it
#   - the door at the left, 1.35 m wide with its light, in a ground floor of sandstone
#   - trees hide the shop front in every photograph: two sheets of glass under the name are an assumption, as are the
#     back and the windows in the ends
#
#   walls, roof   white: the game gives each house its colours (see kit/village)
#   body          the rest
#
# Blender -b --factory-startup -P models/dormerhouse.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import walls as walls_of  # noqa: E402
from kit.town import Roof, arched, far_town, gutters, hood, leaf, moulding, ridged, shopfront, stack  # noqa: E402
from kit.village import DARK, FAR_TILES, PANES, PLASTER, TILES, Home, said, shell, toned  # noqa: E402

W, D, BASE, FLOOR, EAVE, RIDGE = 8.2, 8.8, 0.3, 3.7, 8.1, 12.0
TRIM, STONE, SAND = '#ecebe2', '#a39d92', '#b7a382'
FRAME, DOOR = '#4b3129', '#452f24'
COPING, ZINC, BRICK = '#a5543f', '#8d5546', '#8a5443'
BAND = (0.2, TRIM, 0.05)
UP = 5.75

start()
home = Home()
on, holes, body = walls_of(W, D), home.holes, home.body
FRONT = on['front']
roof = Roof(W, D, EAVE, RIDGE, ends=0.08)

# --- The front ------------------------------------------------------------------------------------------------------
leaf(home, FRONT, holes['front'], -2.55, BASE, 3.0, 1.35, DOOR, PANES[1])
body.box((-3.5, -1.0, 0.0), (-1.6, BASE - 0.13, 0.55), STONE, FRONT)
shopfront(home, FRONT, holes['front'], 1.15, 0.95, 2.9, 4.0, PANES[2], FRAME, panes=3)
body.box((-0.95, 3.05, 0.0), (3.25, 3.5, 0.07), toned(DOOR, 1.15), FRONT)
# The sandstone of the ground floor: a pier at each corner and one between door and shop.
for u0, u1 in ((-W / 2 - 0.04, -3.35), (-1.75, -1.0), (3.3, W / 2 + 0.04)):
    body.box((u0, BASE, -0.02), (u1, 3.0, 0.045), SAND, FRONT)
for u, kind, glass in ((-2.15, 'gable', PANES[1]), (0, 'straight', DARK), (2.15, 'gable', PANES[3])):
    home.light(FRONT, holes['front'], u, UP, 1.05, 1.8, glass, FRAME, band=BAND, bars=(1, 1), sill=TRIM)
    hood(home, FRONT, u, UP + 1.14, 1.75, TRIM, kind)
for u in (-3.6, 3.6):
    body.box((u - 0.28, FLOOR + 0.24, -0.02), (u + 0.28, EAVE - 0.72, 0.06), TRIM, FRONT)
    body.box((u - 0.34, EAVE - 0.95, -0.02), (u + 0.34, EAVE - 0.72, 0.12), TRIM, FRONT)

# --- The back and the ends --------------------------------------------------------------------------------------------
for u, v, glass in ((-2.2, UP, PANES[3]), (2.2, UP, DARK), (2.2, 2.0, PANES[0])):
    home.light(on['back'], holes['back'], u, v, 1.0, 1.5, glass, FRAME, band=(0.14, TRIM, 0.04), bars=(1, 0))
leaf(home, on['back'], holes['back'], -1.2, BASE, 2.6, 1.05, DOOR, DARK)
for name, u in (('left', 0.9), ('right', -0.9)):
    home.light(on[name], holes[name], u, 9.0, 0.8, 1.1, PANES[2], FRAME, band=(0.12, TRIM, 0.04), bars=(1, 0))
shell(home.walls, W, D, [(0.05, D / 2), (EAVE, D / 2), (RIDGE, 0)], PLASTER, holes, axis='x')

# --- Plinth and mouldings -----------------------------------------------------------------------------------------------
body.box((-W / 2 - 0.06, -1.0, -D / 2 - 0.06), (W / 2 + 0.06, BASE + 0.015, D / 2 + 0.06), STONE)
home.band(FRONT, -W / 2 - 0.02, W / 2 + 0.02, [(-0.02, EAVE - 0.74), (0.03, EAVE - 0.74), (0.05, EAVE - 0.36), (0.26, EAVE - 0.16), (0.26, EAVE - 0.04), (-0.02, EAVE + 0.02)], TRIM)
moulding(home, on['back'], W / 2 + 0.02, EAVE - 0.36, EAVE - 0.06, 0.2, TRIM)
moulding(home, FRONT, W / 2 + 0.02, FLOOR - 0.02, FLOOR + 0.22, 0.13, TRIM)

# --- The roof, the little gable, obelisks and chimneys -------------------------------------------------------------------
roof.lay(home.roof, TILES[1:], 8, 3)
gutters(home, roof, ZINC, W / 2 - 0.25)


def coping(made):
    """The sheet over the head of each fire wall."""
    for side in (-1, 1):
        for face in (-1, 1):
            x = side * (roof.half + 0.02)
            made.beam((x, roof.at(roof.out - 0.05) + 0.03, face * (roof.out - 0.05)), (x, roof.at(0) + 0.06, 0), 0.2, 0.16, COPING)


coping(body)
FOOT = EAVE - 0.06
FACE = FRONT.moved(d=0.3)
SIDE = [(1.35, 0.0), (1.35, 0.16), (1.2, 0.5), (0.98, 0.66), (0.78, 0.98), (0.74, 1.6)]
LINE = SIDE + [(-a, b) for a, b in reversed(SIDE)]


def small_gable(rest, wall):
    """The gable on the eaves: plaster in an edge of white, and its own low gable over that."""
    rest.plate(FACE, [(a, FOOT + b) for a, b in LINE], -0.35, 0.05, TRIM)
    wall.plate(FACE, [(a * 0.86, FOOT + 0.14 + b * 0.86) for a, b in LINE], -0.05, 0.075, PLASTER)
    rest.plate(FACE, [(-0.98, FOOT + 1.6), (0.98, FOOT + 1.6), (0.98, FOOT + 1.72), (0, FOOT + 2.12), (-0.98, FOOT + 1.72)], -0.4, 0.16, TRIM)


small_gable(body, home.walls)
ridged(home.roof, FACE, 0, FOOT + 1.45, 0.72, 0.5, 2.5, TILES[1], FOOT - 0.1, out=-0.3)
window = arched(0.66, FOOT + 0.24, FOOT + 1.42)
body.plate(FACE, [(a * 1.34, FOOT + 0.24 + (b - FOOT - 0.24) * 1.1) for a, b in window], 0.02, 0.1, TRIM)
body.plate(FACE, window, 0.05, 0.115, FRAME, face=PANES[1])
for u in (-3.65, 3.65):
    at = [[FACE(u + a * w, v, -0.05 + b * w) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for v, w in ((FOOT, 0.22), (FOOT + 0.22, 0.22), (FOOT + 0.24, 0.17), (FOOT + 1.5, 0.08))]
    body.loft(at, TRIM)
normal = Vector((0, roof.run, RIDGE - EAVE)).normalized()
for x in (-2.3, 2.3):
    z = 3.05
    foot = Vector((x, roof.at(z) - 0.04, z))
    down = Vector((0, -(RIDGE - EAVE), roof.run)).normalized()
    body.beam(foot - down * 0.5, foot + down * 0.5, 0.85, 0.14, COPING, up=normal, soft=False)
    body.beam(foot - down * 0.4 + normal * 0.03, foot + down * 0.4 + normal * 0.03, 0.65, 0.12, PANES[0], up=normal, soft=False)
CHIMNEYS = ((-3.55, 0.0, RIDGE + 1.0), (-0.9, 1.0, RIDGE + 1.05))
for x, z, top in CHIMNEYS:
    stack(body, x, z, RIDGE - 1.6, top, 0.55, 0.55, BRICK, '#6e5a50')

made = home.nodes([(0.05, 0.84), (1.1, 1), (FLOOR - 0.3, 1), (FLOOR + 0.25, 0.9), (EAVE - 1.0, 1), (EAVE, 0.78)], axis='x')


def crown(rest):
    for u in (-3.65, 3.65):
        rest.loft([[FACE(u + a * w, v, -0.05 + b * w) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for v, w in ((FOOT, 0.22), (FOOT + 1.5, 0.1))], TRIM)
    for u0, u1 in ((-W / 2 - 0.04, -3.35), (-1.75, -1.0), (3.3, W / 2 + 0.04)):
        rest.box((u0, BASE, -0.05), (u1, 3.0, 0.045), SAND, FRONT)
    for u in (-3.6, 3.6):
        rest.box((u - 0.3, FLOOR + 0.2, -0.05), (u + 0.3, EAVE - 0.4, 0.06), TRIM, FRONT)
    rest.box((-3.5, -1.0, 0.0), (-1.6, BASE - 0.13, 0.55), STONE, FRONT)
    small_gable(rest, walls_far)
    for x, z, top in CHIMNEYS:
        stack(rest, x, z, RIDGE - 1.6, top, 0.65, 0.65, BRICK, BRICK, plain=True)


walls_far = None


def keep(walls):
    """Takes the far walls, for the little gable's plaster to be one with them."""
    global walls_far
    walls_far = walls


doors = [('front', -3.2, BASE, -1.9, 2.45, DOOR), ('front', -0.85, 3.05, 3.15, 3.5, DOOR), ('back', -1.7, BASE, -0.7, 2.05, DOOR)]
far = far_town(made, W, D, BASE, EAVE, RIDGE, False, roof, doors, STONE, extras=[crown, coping], plaster=[keep],
               behind=[lambda tiles: ridged(tiles, FACE, 0, FOOT + 1.45, 0.72, 0.5, 2.5, FAR_TILES, FOOT - 0.1, out=-0.3)])
said(made + far)
export('prop', __file__)
