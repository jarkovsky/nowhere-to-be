# A box kitchen, as it is carried on an expedition: a plywood chest on folding legs. Its deep lid lifts back over two
# gas rings with a kettle on one of them, and its front drops down into a table before shelves of tins, cups and jars.
# A cool box and a can of water stand by it.
#
# Nodes: chest, lid (hinged along its back edge; shut at rest) and front (hinged along its foot; shut at rest).
#
# Blender -b --factory-startup -P models/campkitchen.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


from kit import export, start  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PLY, EDGE, INSIDE, ALLOY, DARK = '#b98f5d', '#8a6539', '#a07a4c', '#aeb2b0', '#33363a'
W, D, LOW, TOP, LID = 0.52, 0.25, 0.52, 0.9, 0.2

start()
house = House()
# The chest: its floor, back, sides, a shelf, and the plate the rings are in. Open in front.
house.box((-W, LOW, -D), (W, LOW + 0.02, D - 0.02), PLY)
house.box((-W, LOW + 0.02, -D), (W, TOP, -D + 0.02), INSIDE)
for x0, x1 in ((-W, -W + 0.02), (-0.012, 0.012), (W - 0.02, W)):
    house.box((x0, LOW + 0.02, -D + 0.02), (x1, TOP - 0.02, D - 0.02), PLY)
house.box((-W + 0.02, LOW + 0.19, -D + 0.02), (-0.012, LOW + 0.205, D - 0.05), INSIDE)
house.box((-W, TOP - 0.02, -D + 0.02), (W, TOP, D - 0.02), ALLOY)
# The legs, splayed, with a stay between them.
for side in (-1, 1):
    for z, foot in ((-D + 0.06, -D - 0.03), (D - 0.08, D + 0.04)):
        house.beam((side * (W - 0.06), LOW + 0.005, z), (side * (W + 0.03), 0, foot), 0.035, 0.035, EDGE)
    house.beam((side * (W - 0.012), 0.24, -D + 0.02), (side * (W - 0.012), 0.24, D - 0.03), 0.02, 0.03, EDGE)
# Two rings, a kettle on the one.
for x in (-0.26, 0.2):
    house.lathe((x, TOP, 0), [(0.1, 0), (0.1, 0.012), (0.06, 0.014), (0.05, 0.03), (0, 0.031)], DARK, 12)
    for a, b in (((-0.1, 0), (0.1, 0)), ((0, -0.1), (0, 0.1))):
        house.beam((x + a[0], TOP + 0.034, a[1]), (x + b[0], TOP + 0.034, b[1]), 0.012, 0.012, DARK)
house.lathe((-0.26, TOP + 0.041, 0), [(0.085, 0), (0.095, 0.02), (0.08, 0.075), (0.045, 0.1), (0.012, 0.105), (0.015, 0.122), (0, 0.125)], '#c4513b', 14)
house.pipe([(-0.19, TOP + 0.07, 0), (-0.14, TOP + 0.11, 0), (-0.12, TOP + 0.13, 0)], 0.013, '#c4513b', 6)
# What is on the shelves.
for x, y, r, high, tone in ((-0.44, LOW + 0.02, 0.045, 0.12, '#d8b04a'), (-0.33, LOW + 0.02, 0.05, 0.1, '#7f9a80'), (-0.21, LOW + 0.02, 0.045, 0.14, '#c9c3b2'),
                            (-0.1, LOW + 0.02, 0.04, 0.11, '#b4553c'), (-0.43, LOW + 0.205, 0.04, 0.085, '#e9e2cf'), (-0.32, LOW + 0.205, 0.04, 0.085, '#5f8ea3'),
                            (-0.2, LOW + 0.205, 0.05, 0.11, '#a8713d'), (0.11, LOW + 0.02, 0.07, 0.17, '#59666c')):
    house.lathe((x, y, 0.1), [(r, 0), (r, high * 0.85), (r * 0.8, high)], tone, 10)
house.box((0.22, LOW + 0.02, -0.12), (0.46, LOW + 0.27, 0.17), '#6f7f62', bevel=0.02)
# The cool box, its lid white, and the water can beside it.
house.box((0.72, 0, -0.2), (1.24, 0.34, 0.16), '#4f7f8c', bevel=0.015)
house.box((0.705, 0.34, -0.215), (1.255, 0.43, 0.175), '#e8e4d8', bevel=0.03)
house.pipe([(0.71, 0.3, 0.12), (0.69, 0.36, 0.21), (1.27, 0.36, 0.21), (1.25, 0.3, 0.12)], 0.012, '#d9d5c8', 5)
house.box((-1.0, 0, -0.12), (-0.8, 0.4, 0.22), '#c6b48a', bevel=0.04)
house.box((-0.94, 0.38, 0.1), (-0.86, 0.45, 0.17), DARK)
house.beam((-0.9, 0.47, -0.08), (-0.9, 0.47, 0.08), 0.03, 0.025, '#b3a27a')
for z in (-0.075, 0.075):
    house.beam((-0.9, 0.38, z * 0.9), (-0.9, 0.466, z * 0.9), 0.022, 0.018, '#b3a27a', up=(0, 0, 1))
chest = house.node('chest')

# The lid: a shallow tray upside down, its walls 2 cm thick.
y0, y1 = TOP + 0.004, TOP + LID
house.box((-W, y1 - 0.02, -D), (W, y1, D), PLY, bevel=0.008)
for (x0, z0), (x1, z1) in (((-W, -D), (W, -D + 0.02)), ((-W, D - 0.02), (W, D)), ((-W, -D + 0.02), (-W + 0.02, D - 0.02)), ((W - 0.02, -D + 0.02), (W, D - 0.02))):
    house.box((x0, y0, z0), (x1, y1 - 0.02, z1), PLY)
for x in (-W + 0.035, W - 0.035):
    house.box((x - 0.03, y1 - 0.05, D - 0.03), (x + 0.03, y1 + 0.004, D + 0.004), ALLOY)
house.beam((-0.08, y0 + 0.08, D + 0.012), (0.08, y0 + 0.08, D + 0.012), 0.024, 0.02, DARK)
lid = house.node('lid', (0, TOP, -D))
house.box((-W, LOW, D - 0.018), (W, TOP - 0.003, D), PLY)
house.box((-0.09, TOP - 0.1, D - 0.002), (0.09, TOP - 0.06, D + 0.012), DARK)
front = house.node('front', (0, LOW, D))
bake_shade([chest], reach=0.4, darkest=0.5)
bake_shade([lid], reach=0.3, darkest=0.6)
bake_shade([front], reach=0.3, darkest=0.7)
export('prop', __file__)
