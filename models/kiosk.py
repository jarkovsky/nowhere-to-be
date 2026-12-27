# The petrol station's shop: a low white building with a red band round its flat roof, and a glass
# front with a sliding door. Behind the glass are a counter with a till and a coffee machine, and
# shelves of things to buy, against a back wall that is lit at night. It looks at the pumps along +Y.
#
#   walls       the building and what stands still in it
#   shelf, …    one of its shelves of goods
#   glass       the panes
#   glow        the lamps, and `glow.room` the back wall of the shop
#
# Blender -b --factory-startup -P models/kiosk.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

RED, WHITE, PLINTH, ROOF = '#c8402f', '#f2efe6', '#8f938f', '#bdc0bb'
FRAME, STEEL, DARK, GLASS = '#3d4649', '#aeb6b6', '#33383a', '#5d7f8c'
ROOM, FLOOR, BACK, WOOD, LIT = '#c4bfb0', '#8d8f8a', '#b5ad98', '#a9825a', '#f6f2e2'
GREEN, YELLOW, BLUE, ORANGE = '#4f8f5f', '#e0b23c', '#3a76b4', '#d9793a'
SOFT = 50

WIDE, DEEP = 4.5, 2.5


def box_of(x, y):
    return [(-x, -y), (x, -y), (x, y), (-x, y)]


def shell(b):
    body = block((-WIDE, WIDE), (-DEEP, DEEP), (0.0, 3.4), WHITE)
    cut(body, block((-4.3, 4.3), (-0.5, 2.32), (0.12, 3.0), ROOM))
    cut(body, block((-3.75, 3.75), (2.2, 2.8), (0.12, 2.8), WHITE))
    paint(body, FLOOR, lambda at: abs(at.z - 0.12) < 0.01)
    b.add('walls', slice_at(body, 2, (0.5, 2.8), where=lambda f: abs(f.normal.z) < 0.1))
    b.add('walls', block((-WIDE - 0.05, WIDE + 0.05), (-DEEP - 0.05, DEEP + 0.08), (-0.3, 0.12), PLINTH, soft=0.02, where=lambda e: middle(e).z > 0.1), SOFT)
    # The roof: a white lip, the red band and a white rim, with the roof itself sunk behind it.
    x, y = WIDE + 0.3, DEEP + 0.3
    b.add('walls', slab(box_of(x - 0.06, y - 0.06), (3.2, 3.4), WHITE))
    b.add('walls', slab(box_of(x, y), (3.28, 3.68), RED, soft=0.04, where=upright_edges), SOFT)
    b.add('walls', ring(box_of(x + 0.04, y + 0.04), box_of(x - 0.2, y - 0.2), 3.65, 3.79, WHITE, ABOVE), casts=False)
    b.add('walls', slab(box_of(x - 0.15, y - 0.15), (3.6, 3.7), ROOF))
    # On the roof the box that cools the shop, with its grille, and a vent.
    b.add('walls', block((1.6, 2.9), (-1.6, -0.7), (3.68, 4.35), STEEL, soft=0.05), SOFT)
    b.add('walls', move(lathe([(0.0, 0.0), (0.3, 0.0), (0.3, 0.05), (0.0, 0.05)], 10, DARK, axis=2), (2.05, -1.15, 4.34)), SOFT)
    b.add('walls', move(lathe([(0, 0.5), (0.2, 0.42), (0.2, 0.34), (0.11, 0.34), (0.11, 0), (0, 0)], 8, STEEL, axis=2), (-2.4, -1.2, 3.68)), SOFT)
    # At the back a door with a lamp by it, a small high window and the pipe down from the roof.
    b.add('walls', block((-3.1, -2.05), (-2.55, -2.48), (0.12, 2.25), FRAME))
    b.add('walls', block((-3.02, -2.13), (-2.57, -2.5), (0.2, 2.17), STEEL))
    b.add('walls', block((0.6, 2.2), (-2.53, -2.45), (2.0, 2.6), FRAME))
    b.add('walls', block((0.68, 2.12), (-2.54, -2.45), (2.08, 2.52), '#4b5964'))
    b.add('walls', downpipe([(4.1, -2.58, 3.3), (4.1, -2.58, 0.1)], STEEL, 0.05))


def front(b):
    # A door of two leaves that slide apart, and beside it the window down to a low red panel.
    y = 2.42
    framed(b, (-3.75, 3.75), (0.12, 2.8), y, FRAME, 0.08, 0.14, 0.05, bars=(-2.0, 0.0, 1.9), rails=(2.32,), glass=None, bar=0.09)
    b.add('walls', block((-1.96, 3.68), (2.36, 2.44), (0.16, 0.62), RED))
    b.add('walls', block((-1.96, 3.68), (2.3, 2.52), (0.62, 0.68), FRAME))
    b.add('glass', block((-1.99, 3.69), (2.385, 2.405), (0.66, 2.75), GLASS), casts=False)
    b.add('glass', block((-3.7, -2.02), (2.385, 2.405), (2.34, 2.75), GLASS), casts=False)
    for x in (-3.66, -2.84):
        b.add('walls', ring([(x, 0.15), (x + 0.8, 0.15), (x + 0.8, 2.28), (x, 2.28)], [(x + 0.07, 0.3), (x + 0.73, 0.3), (x + 0.73, 2.21), (x + 0.07, 2.21)], 2.36, 2.44, STEEL))
        b.add('glass', block((x + 0.05, x + 0.75), (2.39, 2.41), (0.28, 2.23), GLASS), casts=False)
    # A handrail's worth of handle on each leaf, a mat, and a line of light under the edge of the roof.
    for x in (-2.93, -2.78):
        b.add('walls', bar((x, 2.47, 1.0), (x, 2.47, 1.5), 0.03, 0.03, DARK))
    b.add('walls', block((-3.65, -2.05), (2.5, 3.25), (-0.3, 0.06), PLINTH, soft=0.03), SOFT)
    b.add('walls', block((-3.4, -2.3), (2.62, 3.1), (0.04, 0.075), DARK))
    b.add('walls', block((-3.6, 3.6), (2.56, 2.72), (3.14, 3.21), STEEL))
    b.add('glow', block((-3.5, 3.5), (2.58, 2.7), (3.12, 3.15), LIT))


def shop(b):
    b.add('glow.room', block((-4.28, 4.28), (-0.5, -0.46), (0.95, 2.9), BACK))
    for x in (-2.4, 1.6):
        b.add('glow', block((x - 0.8, x + 0.8), (0.9, 1.15), (2.94, 3.01), LIT))
    # The counter with its till and coffee machine, and what hangs on the wall behind it.
    b.add('walls', block((-1.7, 0.7), (0.35, 0.95), (0.12, 1.05), WOOD))
    b.add('walls', block((-1.8, 0.8), (0.28, 1.05), (1.05, 1.12), WHITE))
    b.add('walls', turn(block((-0.75, -0.35), (0.6, 0.72), (1.18, 1.5), DARK), 'X', 12, (-0.55, 0.66, 1.2)))
    b.add('walls', block((-0.7, -0.4), (0.5, 0.8), (1.11, 1.2), DARK))
    b.add('walls', block((0.15, 0.6), (0.45, 0.85), (1.11, 1.62), RED, soft=0.04), SOFT)
    b.add('walls', block((0.22, 0.53), (0.84, 0.865), (1.18, 1.42), DARK))
    for x, c in ((-1.6, YELLOW), (-0.7, GREEN), (0.2, BLUE)):
        b.add('walls', block((x, x + 0.75), (-0.47, -0.42), (2.1, 2.6), c))
    # Shelves of goods: one of them made, the others the same.
    parts = [block((-0.6, 0.6), (-0.24, -0.18), (0.0, 1.75), STEEL)]
    rows = ((0.08, (RED, YELLOW, BLUE), (0.38, 0.3, 0.34)), (0.62, (GREEN, WHITE, ORANGE), (0.3, 0.36, 0.26)), (1.16, (YELLOW, BLUE, RED), (0.32, 0.4, 0.3)))
    for z, colours, heights in rows:
        parts.append(block((-0.6, 0.6), (-0.2, 0.24), (z, z + 0.04), STEEL))
        for k, (c, h) in enumerate(zip(colours, heights)):
            x = -0.54 + k * 0.37
            parts.append(block((x, x + 0.33), (-0.17, 0.19), (z + 0.03, z + 0.04 + h), c))
    twins(b, 'shelf', parts, places=[(1.7, 1.35, 0.12), (2.95, 1.35, 0.12), (3.3, -0.2, 0.12), (1.95, -0.2, 0.12), (-3.6, -0.2, 0.12)])


def build(b):
    shell(b)
    front(b)
    shop(b)


raise_up(build, __file__)
