# What stands about a timber cottage of the hamlet by the lake, each thing a node of its own for the game to
# set against the house (models/logcottage.py) or leave out: a `porch` before the door, two posts under a little
# roof of its own (`porch.roof`, white for the game to paint with the house's); a `woodpile` of split wood between
# two stakes against the back wall; a lean-to `shed` against the far end, where more wood is kept dry under
# `shed.roof` beside the block it is split on; the stone `steps` to a door that has no porch; a `bench`, a plank on two
# lengths of trunk, for under the windows of the living room; and a post and a length of rails (`fence.post`, `fence.rail`) of
# the split-rail fence round a garden, which the game lays over the ground.
#
# They are those of house no. 113 at Sedloňov and its neighbours in the Orlické hory:
#   https://commons.wikimedia.org/wiki/File:Sedloňov_-_čp._113.jpg  (the lean-to at the far end, the wood under it)
#   https://commons.wikimedia.org/wiki/File:Starý_dům,_Orlické_Záhoří,_okres_Rychnov_nad_Kněžnou.jpg  (the porch)
# and stand where they do against that house: every measure below that is the house's is the same as in its script.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy
from kit import export, start
from kit.far import far_node, seen_as
from kit.house import House, Place
from kit.lakeland import attic, not_too_dark, split_wood, stump
from kit.works.base import bake_shade
from mathutils import Vector

LENGTH, DEPTH = 10.4, 7.0
SILL, FOOT, SLOPE = 0.45, 2.5, math.radians(51)
GABLE_OUT, EAVES, OUT = 0.06, 0.52, 0.12
HALF = DEPTH / 2 + EAVES
RIDGE = FOOT + (HALF + 0.04) * math.tan(SLOPE)
ENDS = LENGTH / 2 + GABLE_OUT
Z = DEPTH / 2 + OUT
DOOR = (0.62, 0.42, 1.58, 2.37)

BOARD, BATTEN = '#49392d', '#5b4737'
STONE, STONE_TOP, IRON = '#b9b3a4', '#c7c1b2', '#3a3632'
#: What the game paints: white, and greys for the darker shades of the paint.
PAINT, PAINT_UNDER, PAINT_EDGE = ['#ffffff', '#f1f1f1', '#e4e4e4', '#f8f8f8'], '#a9a9a9', '#c9c9c9'
BARK, SAWN, SAWN_SHADE = ['#5a4636', '#4e3c2e', '#66503c'], ['#c9a875', '#bd9a66', '#d2b382'], ['#a38458', '#96784f']
POST, PLANK = '#6a5340', ['#a58a66', '#9a7f5c', '#b0956f']

start()
house = House()
extras = []

# --- Or the porch: a boarded floor before the door, and two posts under a little roof of its own, whose ridge
# runs back into the slope of the big one ---------------------------------------------------------------------
middle, reach = (DOOR[0] + DOOR[2]) / 2, 1.3
house.box((middle - 1.05, -0.4, Z - 0.02), (middle + 1.05, 0.3, Z + reach - 0.06), STONE)
house.deck((middle - 1.12, 0.41, Z - 0.02), (middle + 1.12, 0.41, Z + reach), PLANK, 7, thick=0.11)
house.box((middle - 0.6, -0.4, Z + reach - 0.02), (middle + 0.6, 0.2, Z + reach + 0.4), STONE, bevel=0.03, top=STONE_TOP)
eave, ridge = 2.62, 3.36
for side in (-1, 1):
    x = middle + side * 0.98
    house.box((x - 0.06, 0.4, Z + reach - 0.2), (x + 0.06, eave - 0.1, Z + reach - 0.08), POST)
    house.beam((x, eave - 0.62, Z + reach - 0.14), (x - side * 0.45, eave - 0.14, Z + reach - 0.14), 0.07, 0.07, POST)
    house.beam((x, eave - 0.09, Z + reach - 0.14), (x, eave - 0.09, HALF - 0.1), 0.1, 0.1, POST, soft=False)
    house.beam((x, 1.3, Z + reach - 0.14), (x, 1.3, Z - 0.02), 0.06, 0.08, POST)
house.beam((middle - 1.16, eave - 0.04, Z + reach - 0.14), (middle + 1.16, eave - 0.04, Z + reach - 0.14), 0.1, 0.12, POST, soft=False)
gable = Place((middle, 0, Z + reach - 0.1), (1, 0, 0))
house.plate(gable, [(-1.02, eave + 0.02), (1.02, eave + 0.02), (0, ridge - 0.06)], -0.02, 0.02, BOARD)
house.boarded(gable, 1.0, eave + 0.03, lambda u: eave + 0.02 + (ridge - eave - 0.1) * (1 - u / 1.02), [], BATTEN, 0.34, 0.06, 0.028)
extras.append(house.node('porch'))
deep = Z + reach + 0.05 - (HALF - 0.75)
house.gable_roof(2.2, deep, eave, ridge, PAINT, 4, x=middle, z=HALF - 0.75 + deep / 2, over=0.16, ends=0.0, front=0.12, axis='z',
                 pieces=2, thick=0.06, step=0.04, under=PAINT_UNDER, edge=PAINT_EDGE, salt=21)
extras.append(house.node('porch.roof'))

# --- Split wood stacked against the back wall, between two stakes -----------------------------------------------
pile = Place((4.5, 0, -Z - 0.52), (-1, 0, 0))
split_wood(house, pile, 0.0, 2.3, 0.05, 5, 0.5, BARK, SAWN, SAWN_SHADE, salt=2)
for u in (-0.06, 2.36):
    house.box((u - 0.045, -0.4, -0.3), (u + 0.045, 1.1, -0.21), POST, pile, soft=True)
house.box((0.06, -0.3, -0.45), (2.24, 0.05, -0.05), POST, pile)
extras.append(house.node('woodpile'))

# --- The lean-to against the far end, where the wood is kept dry: posts, a boarded back, and its own roof --------
X, wide = ENDS, 2.45
high, low = FOOT - 0.16, FOOT - 0.16 - wide * 0.27
for z in (-2.25, 1.85):
    house.box((X + wide - 0.24, -0.4, z - 0.07), (X + wide - 0.1, low + 0.02, z + 0.07), POST)
house.beam((X + wide - 0.17, low - 0.05, -2.5), (X + wide - 0.17, low - 0.05, 2.1), 0.12, 0.14, POST, soft=False)
house.beam((X + 0.06, high - 0.14, -2.5), (X + 0.06, high - 0.14, 2.1), 0.1, 0.14, POST, soft=False)
for z in (-2.25, -0.2, 1.85):
    house.beam((X + 0.02, high - 0.02, z), (X + wide - 0.1, low + 0.06, z), 0.08, 0.1, POST)
back = Place((X + wide / 2, 0, -2.3), (-1, 0, 0))
house.box((-wide / 2 + 0.17, 0.08, -0.05), (wide / 2 - 0.02, low - 0.1, 0.0), BOARD, back)
house.boarded(back, wide / 2 - 0.1, 0.1, lambda u: low - 0.12, [], BATTEN, 0.32, 0.06, 0.028)
stack = Place((X + wide - 0.45, 0, 1.6), (0, 0, -1))
split_wood(house, stack, 0.0, 2.8, 0.05, 6, 0.6, BARK, SAWN, SAWN_SHADE, salt=7)
house.box((0.06, -0.3, -0.55), (2.74, 0.05, -0.05), POST, stack)
# The block the wood is split on, an axe left standing in it.
stump(house, X + 0.8, 1.8, -0.3, 0.5, 0.24, BARK[1], SAWN[1], sides=8, salt=3)
house.beam((X + 0.76, 0.52, 1.78), (X + 0.5, 1.12, 1.9), 0.035, 0.045, PLANK[1])
house.box((X + 0.7, 0.47, 1.7), (X + 0.82, 0.62, 1.86), IRON, soft=True)
extras.append(house.node('shed'))
slant = (wide + 0.25) * math.hypot(1, 0.27)
house.slope((X - 0.02, high, -2.62), (0, 0, 1), (1, -0.27, 0), 4.84, slant, PAINT, 5, pieces=3, thick=0.06, step=0.045,
            under=PAINT_UNDER, edge=PAINT_EDGE, salt=11)
extras.append(house.node('shed.roof'))

# --- The steps to the door, where there is no porch -------------------------------------------------------------
house.box((0.3, -0.4, Z - 0.02), (1.9, 0.2, Z + 0.78), STONE, top=STONE_TOP)
house.box((0.45, 0.0, Z - 0.04), (1.75, 0.4, Z + 0.4), STONE, top=STONE_TOP)
extras.append(house.node('steps'))

# --- A bench against the wall under the living room's windows: a plank on two lengths of trunk -------------------
for x in (-3.15, -1.95):
    stump(house, x, Z + 0.2, -0.3, 0.42, 0.15, BARK[0], SAWN[1], salt=x)
house.box((-3.5, 0.42, Z + 0.02), (-1.6, 0.48, Z + 0.4), PLANK[0], bevel=0.012, top=PLANK[2])
extras.append(house.node('bench'))

# --- A post and a length of rails for the fence along the garden, which the game lays over the ground ------------
FX, FZ = -8.2, 5.2
house.loft([[Vector((FX + math.cos(t) * r, y, FZ + math.sin(t) * r)) for t in (math.pi * (2 * k + 1) / 5 for k in range(5))]
            for r, y in ((0.09, -0.45), (0.085, 1.02), (0.05, 1.1))], BARK[0], 50, ends=SAWN[1])
extras.append(house.node('fence.post', (FX, 0, FZ)))
for y, sag, tone in ((0.86, 0.02, BARK[2]), (0.46, -0.015, BARK[1])):
    section = [(-0.05, -0.035), (0.05, -0.045), (0.015, 0.05)]
    house.loft([[Vector((FX + u, y + v + (sag if k == 1 else 0), FZ + 0.03 + w)) for w, v in section]
                for k, u in enumerate((-0.12, 1.05, 2.22))], tone, 40, ends=SAWN[0])
extras.append(house.node('fence.rail', (FX, 0, FZ)))

# --- Shade: each thing by itself and by the house it stands against, which is here for that alone ----------------
house.box((-LENGTH / 2, -0.5, -DEPTH / 2), (LENGTH / 2, FOOT, DEPTH / 2), STONE)
attic(house, 2 * ENDS, HALF, FOOT, RIDGE, BOARD, {}, BOARD)
walls = house.node('walls')
for extra in extras:
    bake_shade([extra], among=[extra, walls], reach=1.0, darkest=0.55)
bpy.data.objects.remove(walls, do_unlink=True)

# --- The simple shapes for far away, one for each thing but the steps, the bench and the fence, which are as simple ---
porch, porch_roof, woodpile, shed, shed_roof = extras[:5]
house.box((middle - 1.1, -0.4, Z - 0.02), (middle + 1.1, 0.41, Z + reach), STONE)
house.box((middle - 0.6, -0.4, Z + reach - 0.02), (middle + 0.6, 0.2, Z + reach + 0.4), STONE)
house.box((-1.16, eave - 0.1, -0.09), (1.16, eave + 0.02, 0.01), POST, gable)
house.plate(gable, [(-1.02, eave + 0.02), (1.02, eave + 0.02), (0.51, (eave + ridge) / 2 - 0.02), (0, ridge - 0.06), (-0.51, (eave + ridge) / 2 - 0.02)], -0.03, 0.04, BOARD)
far_porch = far_node(house, 'far.porch')
seen_as([far_porch], [porch])
fall = (ridge - eave) / 1.1
for side in (-1, 1):
    house.loft([[Vector((middle + side * x, y, z)) for x, y in ((0, ridge), (1.26, ridge - 1.26 * fall), (1.26, ridge - 1.26 * fall + 0.12), (0, ridge + 0.12))]
                for z in (HALF - 0.75, HALF - 0.75 + deep + 0.12)], PAINT[0])
far_porch_roof = far_node(house, 'far.porch.roof')
seen_as([far_porch_roof], [porch_roof], painted=(far_porch_roof,))
house.box((0.0, -0.3, -0.46), (2.3, 0.07, -0.02), POST, pile)
house.box((-0.08, 0.06, -0.5), (2.38, 1.08, 0.0), SAWN[0], pile)
far_pile = far_node(house, 'far.woodpile')
seen_as([far_pile], [woodpile])
house.box((-wide / 2 + 0.1, -0.1, -0.06), (wide / 2 - 0.02, low + 0.05, 0.03), BOARD, back)
house.box((0.02, -0.3, -0.56), (2.78, 0.07, -0.02), POST, stack)
house.box((0.0, 0.06, -0.6), (2.8, 1.3, 0.0), SAWN[0], stack)
house.box((X + 0.56, -0.3, 1.56), (X + 1.04, 0.5, 2.04), SAWN[1])
far_shed = far_node(house, 'far.shed')
seen_as([far_shed], [shed])
house.loft([[Vector((X - 0.02 + u, high - 0.27 * u + up, z)) for u, up in ((0, 0), (wide + 0.25, 0), (wide + 0.25, 0.11), (0, 0.11))] for z in (-2.62, 2.22)], PAINT[0])
far_shed_roof = far_node(house, 'far.shed.roof')
seen_as([far_shed_roof], [shed_roof], painted=(far_shed_roof,))
not_too_dark([far_porch_roof, far_shed_roof])

export('prop', __file__)
