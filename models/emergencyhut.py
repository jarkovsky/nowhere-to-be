# The emergency shelter at the top of the pass: a small hut painted red so that it is found in a storm, with a steep roof
# of ribbed iron down to its low walls, a door in the gable with a storm porch round it, a small window in each gable, a stove
# pipe, and a mast with a lamp on it. Steel cables over its roof tie it down to blocks of concrete against the wind. Snow
# lies along its weather side. Its places are those of kit/house: X to the right as you stand before its door, Y up, Z out.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import add_point, export, start
from kit.far import far_node, seen_as
from kit.house import LAMP, PANES, TO_MODEL, House, Opening, Place, chance, rect, toned, window
from kit.wayside import mound, rock
from kit.works.base import bake_shade

RED, ROOF, WHITE, IRON = '#c23a2a', '#b23425', '#efece2', '#4a4d50'
CONCRETE, STONE, SNOW, DOOR = '#8f8d86', ['#4b494a', '#575453', '#403f42'], '#f2f5f7', '#f0c541'

HALF, LONG, EAVE, RIDGE, BASE = 1.55, 2.1, 1.35, 3.45, 0.32

house = House()


def sheet(on, side, ribs):
    """One slope of the roof, of ribbed iron: `ribs` folds along it, each running from the ridge to the eave."""
    over = 0.32
    top, low = Vector((0, RIDGE + 0.05, 0)), Vector((side * (HALF + over), EAVE - over * (RIDGE - EAVE) / HALF + 0.05, 0))
    out = Vector((side * (RIDGE - EAVE), HALF, 0)).normalized()
    ring = []
    for k in range(ribs * 2 + 1):
        z = -LONG - over + (2 * LONG + 2 * over) * k / (ribs * 2)
        ring.append((z, 0.045 if k % 2 else 0.0))
    rows = []
    for at in (low, top):
        rows.append([at + out * lift + Vector((0, 0, z)) for z, lift in ring] + [at - out * 0.05 + Vector((0, 0, z)) for z in (ring[-1][0], ring[0][0])])
    on.loft(rows, ROOF, 15)


start()
end = Place((0, 0, LONG), (1, 0, 0))
gable = [(BASE, -HALF, HALF), (EAVE, -HALF, HALF), (RIDGE, 0, 0)]
door = Opening(rect(-0.42, 0.42, 0.42, 1.98), [(0.09, 0, WHITE), (0.09, 0.05, WHITE), (0, 0.05, WHITE), (0, -0.06, WHITE)], DOOR, foot=False)
pane, finish = window(end, 0, 2.5, 0.34, 0.34, PANES[0], WHITE, 0.05, casing=(0.07, WHITE), out=0.04, deep=0.06, bars=(1, 1))
house.slab_wall(end, gable, [door, pane], RED, 0.16)
finish(house)
back = Place((0, 0, -LONG), (-1, 0, 0))
small, finish = window(back, 0, 1.2, 0.62, 0.7, PANES[1], WHITE, 0.05, casing=(0.07, WHITE), out=0.035, deep=0.06, bars=(1, 1))
house.slab_wall(back, gable, [small], RED, 0.16)
finish(house)
house.boarded(back, HALF, BASE, lambda u: EAVE + (RIDGE - EAVE) * (1 - u / HALF), (small,), toned(RED, 0.88), 0.26, 0.05, 0.022)
house.boarded(end, HALF, BASE, lambda u: EAVE + (RIDGE - EAVE) * (1 - u / HALF), (door, pane), toned(RED, 0.88), 0.26, 0.05, 0.022)
for side in (-1, 1):
    wall = Place((side * HALF, 0, 0), (0, 0, -side))
    house.slab_wall(wall, [(BASE, -LONG + 0.16, LONG - 0.16), (EAVE, -LONG + 0.16, LONG - 0.16)], [], RED, 0.16)
    sheet(house, side, 9)
    # The boards up the edges of the gable.
    for z in (LONG + 0.3, -LONG - 0.3):
        house.beam((side * (HALF + 0.34), EAVE - 0.4, z), (0, RIDGE + 0.02, z), 0.05, 0.2, WHITE, up=(side * (RIDGE - EAVE), HALF, 0), soft=False)
house.box((-0.1, RIDGE + 0.02, -LONG - 0.33), (0.1, RIDGE + 0.12, LONG + 0.33), ROOF)
# The floor it stands on, off the ground on blocks.
house.box((-HALF - 0.05, BASE - 0.12, -LONG - 0.05), (HALF + 0.05, BASE + 0.01, LONG + 0.05), toned(RED, 0.6))
for x in (-1.25, 0, 1.25):
    for z in (-1.8, 0, 1.8):
        house.box((x - 0.16, -0.3, z - 0.16), (x + 0.16, BASE - 0.1, z + 0.16), CONCRETE)
for k in range(2):
    house.box((-0.6, -0.1, LONG + 0.32 * (1 - k) + 0.02), (0.6, 0.12 + 0.15 * k, LONG + 0.32 * (2 - k)), toned('#8a7a62', 1 - 0.1 * k))
# The door's bar and handle, and a lamp over it that burns all night.
house.bar(end(-0.34, 1.0, -0.055), end(0.34, 1.34, -0.055), end.out, 0.07, 0.025, WHITE)
house.box((0.26, 1.12, -0.07), (0.33, 1.28, -0.005), IRON, end, soft=True)
house.lamp(end, 0.68, 1.86, IRON)
# The stove's pipe, and the mast with its lamp.
house.pipe([Vector((0.72, 2.2, -0.9)), Vector((0.72, 3.72, -0.9))], 0.075, IRON, 7)
house.lathe((0.72, 3.7, -0.9), [(0.05, 0.0), (0.17, 0.05), (0.02, 0.2)], IRON, 7)
house.pipe([Vector((-1.95, -0.3, -1.5)), Vector((-1.95, 5.3, -1.5))], 0.045, WHITE, 6)
house.box((-2.03, 5.28, -1.58), (-1.87, 5.34, -1.42), IRON)
house.lathe((-1.95, 5.34, -1.5), [(0.07, 0.0), (0.085, 0.06), (0.075, 0.18), (0.0, 0.22)], LAMP, 7)
house.beam((-1.95, 1.2, -1.5), (-1.5, 1.2, -1.5), 0.05, 0.05, IRON)
# Two cables over the roof, each down to a block at either side.
for z in (-1.15, 1.15):
    for side in (-1, 1):
        foot = Vector((side * 3.0, 0.16, z))
        edge = Vector((side * (HALF + 0.35), EAVE - 0.32, z))
        house.beam((0, RIDGE + 0.17, z), edge, 0.028, 0.028, IRON)
        house.beam(edge, foot, 0.028, 0.028, IRON)
        house.box((side * 3.0 - 0.26, -0.4, z - 0.26), (side * 3.0 + 0.26, 0.2, z + 0.26), CONCRETE, bevel=0.05)
# Snow in its lee, and stones.
mound(house, (-2.05, 0, -0.3), (0.8, 0.36, 2.0), SNOW, 3, 11)
mound(house, (-0.5, 0, -2.75), (1.7, 0.42, 0.75), SNOW, 5, 11)
STONES = ((2.1, 2.3, 0.3), (2.4, -0.2, 0.24), (-2.6, 2.2, 0.28), (1.9, -2.4, 0.34), (-1.3, 2.9, 0.18))
for k, (x, z, size) in enumerate(STONES):
    rock(house, (x, 0, z), (size, size * 0.7, size * 0.9), STONE[k % 3], k)
body = house.node('body')
add_point('smoke', TO_MODEL @ Vector((0.72, 3.95, -0.9)))
add_point('lamp', TO_MODEL @ Vector((-1.95, 5.45, -1.5)))
bake_shade([body], reach=0.9, darkest=0.55)

simple = House()
simple.plate(end, [(-HALF, BASE - 0.12), (HALF, BASE - 0.12), (HALF, EAVE), (0, RIDGE), (-HALF, EAVE)], -2 * LONG, 0, RED)
for side in (-1, 1):
    simple.beam((side * (HALF + 0.32), EAVE - 0.4, 0), (0, RIDGE + 0.06, 0), 2 * LONG + 0.64, 0.08, ROOF, up=(side * (RIDGE - EAVE), HALF, 0), soft=False)
simple.box((-0.42, 0.42, -0.05), (0.42, 1.98, 0.05), DOOR, end)
simple.beam((-1.95, -0.3, -1.5), (-1.95, 5.5, -1.5), 0.09, 0.09, WHITE, up=(0, 0, 1))
simple.beam((0.72, 2.2, -0.9), (0.72, 3.88, -0.9), 0.16, 0.16, IRON, up=(0, 0, 1))
# The blocks it stands on and those its cables go down to, the steps, the snow against it, and stones.
for x in (-1.25, 0, 1.25):
    for z in (-1.8, 0, 1.8):
        simple.box((x - 0.16, -0.3, z - 0.16), (x + 0.16, BASE - 0.12, z + 0.16), CONCRETE)
for z in (-1.15, 1.15):
    for side in (-1, 1):
        simple.box((side * 3.0 - 0.26, -0.4, z - 0.26), (side * 3.0 + 0.26, 0.2, z + 0.26), CONCRETE)
simple.box((-0.6, -0.1, LONG + 0.02), (0.6, 0.2, LONG + 0.5), '#8a7a62')
mound(simple, (-2.05, 0, -0.3), (0.8, 0.36, 2.0), SNOW, 3, 11, rings=2)
mound(simple, (-0.5, 0, -2.75), (1.7, 0.42, 0.75), SNOW, 5, 11, rings=2)
for k, (x, z, size) in enumerate(STONES[:4]):
    rock(simple, (x, 0, z), (size, size * 0.7, size * 0.9), STONE[k % 3], k)
seen_as([far_node(simple, 'far')], [body])
export('prop', __file__)
