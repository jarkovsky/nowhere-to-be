# The new town's supermarket: a long low shop in pale metal panels, the front of it glass from end to
# end in slim dark frames under a deep flat slab of aluminium, with an orange line along its edge.
# Behind the glass stand the shelves, the tills and the wall of the shop, lit at night. In the
# middle of the front are the sliding doors in an orange porch with a panel over them, at one end a glass
# shelter full of trolleys. It looks at its car park along +Y, the face of the wall at y = 0.
#
#   walls       everything that has a colour of its own
#   shelf, …    its shelves of goods, `till` its tills and `trolley` the trolleys pushed into one another
#   glass       the clear panes
#   glow        its lamps, and `glow.room` the back wall of the shop
#
# Blender -b --factory-startup -P models/supermarket.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

PANEL, SEAM, EDGE, PLINTH = '#a9afb1', '#8d9498', '#dcdedb', '#77756f'
FRAME, ORANGE, WHITE, ROOF, PLANT = '#3a4046', '#d9813a', '#f0eee6', '#969991', '#b9bdbd'
ROOM, FLOOR, BACK, LIT, GLASS, STEEL = '#cfcabb', '#a5a59d', '#cbbf9f', '#f6f2e2', '#5d7f8c', '#aeb6b6'
GREEN, YELLOW, BLUE, RED = '#4f8f5f', '#e0b23c', '#3a76b4', '#c8503c'
SOFT = 50

HALF, DEEP, TOP = 19.5, 28.0, 5.6
#: The glass, from one end to the other, and how far the shop behind it goes back.
G0, G1, HEAD, ROOM_DEEP = -18.7, 18.7, 3.75, 4.6
#: The doors, and where the trolleys stand (see NEWTOWN.shop in layout.js for what is parked between them).
DOOR, SHELTER = -1.4, (-19.0, -14.0)


def shell(b):
    # The shop is hollow behind its glass.
    body = block((-HALF, HALF), (-DEEP, 0.0), (0.0, TOP), PANEL)
    cut(body, block((G0, G1), (-ROOM_DEEP, 0.5), (0.1, HEAD), ROOM))
    paint(body, FLOOR, lambda at: abs(at.z - 0.1) < 0.01)
    b.add('walls', slice_at(body, 2, (0.8,), where=lambda f: abs(f.normal.z) < 0.1))
    b.add('walls', block((-HALF - 0.05, HALF + 0.05), (-DEEP - 0.05, -0.2), (-0.3, 0.32), PLINTH))
    b.add('walls', block((-HALF + 0.02, HALF - 0.02), (-0.3, 0.04), (-0.3, 0.12), PLINTH))
    # The joints between the panels, down the sides and the back, and doors for the lorries behind.
    for k in range(1, 4):
        for s in (-1, 1):
            b.add('walls', block(sorted((s * (HALF - 0.02), s * (HALF + 0.015))), (-k * 7.0 - 0.05, -k * 7.0 + 0.05), (0.32, TOP), SEAM), casts=False)
    for x in (-12.0, -8.0):
        b.add('walls', block((x - 1.4, x + 1.4), (-DEEP - 0.08, -DEEP + 0.05), (0.32, 3.3), SEAM))
    # A parapet with a pale edge round the roof, which lies behind it with the plant on it.
    outer = [(-HALF, -DEEP), (HALF, -DEEP), (HALF, 0.0), (-HALF, 0.0)]
    inner = [(-HALF + 0.3, -DEEP + 0.3), (HALF - 0.3, -DEEP + 0.3), (HALF - 0.3, -0.3), (-HALF + 0.3, -0.3)]
    wider = [(-HALF - 0.07, -DEEP - 0.07), (HALF + 0.07, -DEEP - 0.07), (HALF + 0.07, 0.07), (-HALF - 0.07, 0.07)]
    b.add('walls', ring(outer, inner, TOP, TOP + 0.5, PANEL, ABOVE))
    b.add('walls', ring(wider, [(x * 0.982, y - 0.35 * (1 if y > -1 else -1)) for x, y in outer], TOP + 0.45, TOP + 0.62, EDGE, ABOVE), casts=False)
    b.add('walls', slab(inner, (TOP - 0.05, TOP + 0.03), ROOF))
    for x, y in ((-6.0, -9.5), (6.0, -15.0)):
        b.add('walls', block((x - 1.7, x + 1.7), (y - 1.0, y + 1.0), (TOP, TOP + 1.35), PLANT))
        b.add('walls', move(lathe([(0, 0), (0.75, 0), (0.75, 0.06), (0, 0.06)], 8, FRAME, axis=2), (x, y, TOP + 1.34)), SOFT)


def slab_over(b):
    # The deep slab over the whole front, white below, its edge aluminium with an orange line in it.
    b.add('walls', block((-HALF - 0.6, HALF + 0.6), (-0.1, 3.0), (3.95, 4.42), EDGE))
    b.add('walls', block((-HALF - 0.62, HALF + 0.62), (2.9, 3.03), (4.02, 4.14), ORANGE), casts=False)
    for x in (-15.6, -7.8, 0.0, 7.8):
        b.add('glow', block((x - 0.9, x + 0.9), (1.35, 1.65), (3.92, 3.97), LIT))


def front(b):
    # Slim uprights every four metres and a rail over the doors' height, the glass clear between them.
    bars = [x for x in (G0 + (G1 - G0) * k / 9 for k in range(10)) if abs(x - DOOR) > 2.2]
    for x in bars:
        b.add('walls', block((x - 0.06, x + 0.06), (-0.14, 0.03), (0.1, HEAD), FRAME))
    for z in (0.16, 2.72, HEAD - 0.04):
        b.add('walls', block((G0, G1), (-0.12, 0.012), (z - 0.05, z + 0.05), FRAME))
    b.add('glass', block((G0 + 0.02, G1 - 0.02), (-0.07, -0.05), (0.18, HEAD - 0.04), GLASS), casts=False)
    # The porch round the doors: an orange portal that stands out, two leaves, and a panel over the slab.
    wide = 2.3
    b.add('walls', ring([(DOOR - wide, 0.0), (DOOR + wide, 0.0), (DOOR + wide, 3.94), (DOOR - wide, 3.94)], [(DOOR - wide + 0.3, 0.09), (DOOR + wide - 0.3, 0.09), (DOOR + wide - 0.3, 3.0), (DOOR - wide + 0.3, 3.0)], -0.16, 0.28, ORANGE))
    for x in (DOOR - 1.0, DOOR + 1.0):
        b.add('walls', ring([(x - 0.97, 0.1), (x + 0.97, 0.1), (x + 0.97, 2.66), (x - 0.97, 2.66)], [(x - 0.86, 0.24), (x + 0.86, 0.24), (x + 0.86, 2.56), (x - 0.86, 2.56)], 0.06, 0.14, STEEL))
    b.add('walls', block((DOOR - 1.9, DOOR + 1.9), (0.24, 2.4), (-0.3, 0.05), '#c5c0b4'))
    b.add('walls', block((DOOR - 1.9, DOOR + 1.9), (2.55, 2.8), (4.4, 7.2), ORANGE))
    # On the panel a basket in white: its tub, its handle, and what shows over its edge.
    y = (2.78, 2.86)
    b.add('walls', prism([(DOOR - 0.95, 5.75), (DOOR - 0.72, 4.95), (DOOR + 0.72, 4.95), (DOOR + 0.95, 5.75)], y[0], y[1], WHITE, FRONT))
    arc = [(DOOR + math.cos(a) * r, 5.7 + math.sin(a) * r) for r, way in ((0.92, 1), (0.76, -1)) for a in [math.pi * k / 6 for k in range(7)][::way]]
    b.add('walls', prism(arc, y[0], y[1] - 0.012, WHITE, FRONT))
    for x in (-0.45, 0.0, 0.45):
        b.add('walls', block((DOOR + x - 0.05, DOOR + x + 0.05), (y[1] - 0.02, y[1] + 0.015), (5.1, 5.6), ORANGE), casts=False)


def shop(b):
    back = -ROOM_DEEP
    b.add('glow.room', block((G0 + 0.05, G1 - 0.05), (back - 0.05, back + 0.04), (0.5, HEAD - 0.1), BACK))
    for x in (-14.0, -7.0, 0.0, 7.0, 14.0):
        b.add('glow', block((x - 1.6, x + 1.6), (-2.6, -2.3), (HEAD - 0.06, HEAD + 0.02), LIT))
    # Bright fields along the back wall, one for each kind of goods.
    for k, c in enumerate((GREEN, RED, YELLOW, BLUE)):
        x = -13.5 + k * 6.6
        b.add('walls', block((x - 2.4, x + 2.4), (back + 0.02, back + 0.08), (2.75, 3.35), c), casts=False)
    parts = [block((-1.5, 1.5), (-0.32, -0.26), (0.0, 1.9), STEEL)]
    rows = ((0.08, (RED, YELLOW, GREEN)), (0.7, (WHITE, BLUE, ORANGE)), (1.32, (YELLOW, GREEN, RED)))
    for z, colours in rows:
        parts.append(block((-1.5, 1.5), (-0.28, 0.3), (z, z + 0.05), STEEL))
        for k, c in enumerate(colours):
            x = -1.42 + k * 0.96
            parts.append(block((x, x + 0.9), (-0.24, 0.24), (z + 0.04, z + 0.36 + 0.08 * ((k + round(z)) % 2)), c))
    places = [(x, back + 0.5, 0.1) for x in (-16.5, -12.6, -8.7, -4.8, -0.9)] + [(x, -2.1, 0.1) for x in (-12.0, -5.0)]
    twins(b, 'shelf', parts, places=places)
    # The tills by the doors, each with its belt.
    till = [
        block((-0.45, 0.45), (-1.3, 1.0), (0.0, 0.85), WHITE),
        block((-0.32, 0.12), (-1.2, 0.9), (0.84, 0.88), FRAME),
        block((0.1, 0.4), (-0.5, -0.1), (0.84, 1.35), FRAME),
        block((-0.45, 0.45), (0.98, 1.02), (0.3, 0.7), ORANGE),
    ]
    twins(b, 'till', till, places=[(x, -2.4, 0.1) for x in (2.6, 5.4, 8.2, 11.0)])


def shelter(b):
    # The trolleys' shelter: a flat roof on four posts, glass at its back and its ends, two rows inside.
    x0, x1 = SHELTER
    b.add('walls', block((x0 - 0.08, x1 + 0.08), (0.1, 2.44), (2.3, 2.42), FRAME))
    b.add('walls', block((x0 - 0.1, x1 + 0.1), (2.36, 2.47), (2.32, 2.4), ORANGE), casts=False)
    for x in (x0 + 0.05, x1 - 0.05):
        for y in (0.2, 2.3):
            b.add('walls', bar((x, y, -0.1), (x, y, 2.32), 0.08, 0.08, FRAME, up=(0, 1, 0)))
        b.add('walls', block((x - 0.03, x + 0.03), (0.2, 2.3), (0.3, 0.38), FRAME))
        b.add('glass', block((x - 0.012, x + 0.012), (0.26, 2.24), (0.42, 2.26), GLASS), casts=False)
    b.add('walls', block((x0, x1), (0.1, 2.44), (-0.2, 0.03), '#b9b4a8'))
    # A row of trolleys: the handles and baskets one inside the next, over one long frame on wheels.
    row = [
        block((-2.1, 2.1), (-0.24, 0.24), (0.16, 0.24), STEEL),
        block((-1.95, 1.95), (-0.25, 0.25), (0.08, 0.17), FRAME),
    ]
    for k in range(7):
        x = -1.85 + k * 0.55
        row.append(prism([(x, 0.52), (x + 0.42, 0.44), (x + 0.56, 0.98 - k % 2 * 0.012), (x - 0.12, 0.98 - k % 2 * 0.012)], -0.26 + k % 2 * 0.012, 0.26 - k % 2 * 0.012, STEEL if k % 2 else SEAM, FRONT))
    for x in (-1.5, 0.9):
        row.append(bar((x, 0, 0.2), (x - 0.15, 0, 0.6), 0.44, 0.05, STEEL, up=(1, 0, 0)))
    row.append(block((-2.0, 1.75), (-0.27, 0.27), (1.02, 1.07), ORANGE))
    twins(b, 'trolley', row, places=[(-16.5, 0.72, 0.03), (-16.5, 1.65, 0.03)])


def build(b):
    shell(b)
    slab_over(b)
    front(b)
    shop(b)
    shelter(b)


raise_up(build, __file__)
