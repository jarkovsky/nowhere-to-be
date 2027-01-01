# The house over a gate of the gorge's dam, in which its hoist stands: a white rendered block as tall as a man with
# his arm up, on a course of dark granite, under a flat slab of concrete, with a steel door towards the road, a small
# barred window over the chute and a white ventilator like a column on its roof.
#
# Traced from the valve house on the upstream face of the dam at Pastviny, on the Divoká Orlice, of 1938:
#   https://commons.wikimedia.org/wiki/File:Přehrada_pastviny_01.jpg
# What the photograph gives, taking the railing beside it as 1.15 m tall:
#   - the white block stands twice as high over the crest as the railing, and is a little longer than it is high
#   - its roof is one slab, 0.16 m thick, which stands a hand out all round, white on its edge and grey on top
#   - on the roof, towards one end, a white column 0.9 m tall and 0.3 m thick, flared under its flat cap
#   - what it stands on is granite in blocks, nearly black with wet
# These are smaller, one over each of three gates: 1.7 by 2.3 m, as deep as the headworks leave room for.
#
# X to the right as you stand before its door, Y up, Z out of the door (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import DARK, House, toned, walls
from kit.lakeland import casement, far_house
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

WIDTH, DEPTH, TOP, BASE, SUNK = 2.3, 1.7, 2.25, 0.3, 0.25
RENDER, EDGE, FELT = '#e9e6db', '#dedacd', '#9b9a92'
GRANITE = ['#77756f', '#6c6a65', '#828079']
STEEL, STEEL_DARK = '#6d7f7a', '#54645f'
SLAB, HANG = 0.16, 0.14
COLUMN = (0.62, -0.25)

start()
house = House()
on = walls(WIDTH, DEPTH)
w, d = WIDTH / 2, DEPTH / 2

far_house(house, on, WIDTH, DEPTH, BASE - 0.05, TOP + 0.02, RENDER, levels=(0.8, TOP - 0.35))
# The granite: three blocks along, two across, a finger proud of the render.
g = 0.035
for name, count in (('front', 3), ('back', 3), ('left', 2), ('right', 2)):
    # Those of the sides are a hair less proud, lower and deeper, so that they share no plane with the others' ends.
    long = name in ('front', 'back')
    half, less = (w + g, 0.0) if long else (d - 0.03, 0.008)
    for k in range(count):
        u0, u1 = -half + 2 * half * k / count, -half + 2 * half * (k + 1) / count
        odd = 0.004 * (k % 2)
        house.box((u0 + (0.006 if k else 0), -SUNK - less, -0.1), (u1 - (0.006 if k < count - 1 else 0), BASE - odd - less, g - odd - less), GRANITE[(k + len(name)) % 3], on[name])
# The roof: the slab, and the felt on it inside a low kerb.
house.box((-w - HANG, TOP, -d - HANG), (w + HANG, TOP + SLAB, d + HANG), EDGE, bevel=0.02, top=FELT)
# The ventilator.
x, z = COLUMN
house.lathe((x, TOP + SLAB, z), [(0.16, -0.02), (0.16, 0.06), (0.125, 0.09), (0.115, 0.66), (0.17, 0.76), (0.2, 0.78), (0.2, 0.84), (0.0, 0.88)], RENDER, 8, 35)

# The door: one steel leaf in an angle frame, two hinges, a handle, and a louvre low in it.
front, back = on['front'], on['back']
u0, u1, v0, v1 = -0.62, 0.3, 0.1, 2.0
for a, b in (((u0 - 0.03, v0), (u0 - 0.03, v1 + 0.06)), ((u1 + 0.03, v0), (u1 + 0.03, v1 + 0.06)), ((u0 - 0.03, v1 + 0.03), (u1 + 0.03, v1 + 0.03))):
    house.bar(front(*a, -0.01), front(*b, -0.01), front.out, 0.07, 0.075, STEEL_DARK)
house.box((u0, v0 - 0.02, -0.05), (u1, v1 + 0.01, 0.045), STEEL, front)
for k in range(4):
    v = 0.42 + 0.085 * k
    house.bar(front(u0 + 0.2, v, 0.045), front(u1 - 0.2, v, 0.045), front.out, 0.05, 0.018, STEEL_DARK)
house.box((u1 - 0.14, 1.02, 0.04), (u1 - 0.09, 1.2, 0.09), '#2f3431', front, soft=True)
for v in (0.45, 1.7):
    house.box((u0 - 0.05, v, 0.05), (u0 + 0.03, v + 0.13, 0.085), STEEL_DARK, front, soft=True)
# The sill before it, and the lamp over it.
house.box((u0 - 0.1, -SUNK, 0.0), (u1 + 0.1, 0.09, 0.3), EDGE, front, bevel=0.02)
house.lamp(front, 0.66, 1.72, STEEL_DARK)
# The window over the chute, barred.
casement(house, back, 0.0, 1.45, 0.9, 0.62, DARK, EDGE, STEEL_DARK, out=0.075, border=0.08, bars=(3, 0), back=0.3)
# The box the cable comes up in, on a side wall.
house.box((-0.3, 0.9, -0.01), (0.1, 1.5, 0.16), STEEL, on['left'], bevel=0.02)
house.pipe([on['left'](-0.1, 0.92, 0.08), on['left'](-0.1, BASE - 0.1, 0.08)], 0.03, STEEL_DARK, 5)

body = house.node('body')
bake_shade([body], reach=0.8, darkest=0.6)
darken_low(body, 0.0, 0.9, 0.12)

# From far off: the block on its foot with its door, the slab, the ventilator.
far_house(house, walls(WIDTH + 0.04, DEPTH + 0.04), WIDTH + 0.04, DEPTH + 0.04, -SUNK, TOP + 0.02, RENDER, levels=(BASE, 0.8, TOP - 0.35),
          patches={'front': [(u0 - 0.05, v0, u1 + 0.05, v1 + 0.05)], 'left': [(-0.3, 0.9, 0.1, 1.5)]})
house.box((-w - HANG, TOP, -d - HANG), (w + HANG, TOP + SLAB, d + HANG), EDGE, top=FELT)
house.box((x - 0.12, TOP + SLAB - 0.02, z - 0.12), (x + 0.12, TOP + SLAB + 0.7, z + 0.12), RENDER)
house.box((x - 0.18, TOP + SLAB + 0.69, z - 0.18), (x + 0.18, TOP + SLAB + 0.86, z + 0.18), RENDER)
far = far_node(house, 'far')
seen_as([far], [body])

export('prop', __file__)
