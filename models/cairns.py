# Cairns: the piles of flat stones that lead over the heath. Three of them, each a node of its own standing where it is
# put down: `small`, knee-high; `tall`, as high as a man and older than anybody knows, moss on it, with a hole through it
# under its cap that looks towards the next one (a lamp burns in it on some nights: its place is `lamp`); and `heap`, a
# low one that people have only thrown stones on. The faces of the holes look out of the front (+Z in the places of kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit import add_point, export, start
from kit.highlands.stone import put
from kit.house import TO_MODEL, House, chance
from kit.wayside import mound
from kit.works.base import bake_shade

STONE = ['#575354', '#625e5c', '#4b4849', '#6d6864', '#5a5046']
MOSS = ['#7d8a4c', '#8f9860']


def slab(house, at, size, spin, tilt, tone, salt, sides=7):
    """A flat stone lying with its middle `at`: `size` is how far it reaches across, up and deep."""
    turn = Matrix.Rotation(spin, 3, 'Y') @ Matrix.Rotation(tilt, 3, 'X')
    a, b, c = size
    rings = []
    for r, h in ((0.86, -1.0), (1.0, -0.15), (0.84, 1.0)):
        rings.append([Vector(at) + turn @ Vector((
            a * r * (0.82 + 0.3 * chance(i, salt)) * math.cos(2 * math.pi * (i + 0.5 * chance(i, salt, 3)) / sides), b * h + b * 0.3 * (chance(i, h, salt) - 0.5),
            c * r * (0.82 + 0.3 * chance(i, salt)) * math.sin(2 * math.pi * (i + 0.5 * chance(i, salt, 3)) / sides))) for i in range(sides)])
    house.loft(rings, tone, 52)


def pile(house, high, foot, head, salt, hole=None, sides=6):
    """Courses of slabs from the ground up, `foot` across at the bottom and `head` at the top, leaving a `hole` (from, to)."""
    y, course = -0.06, 0
    while y < high:
        t = max(0.0, y) / high
        reach = foot + (head - foot) * t ** 0.8
        thick = (0.085 + 0.05 * chance(course, salt)) * (0.75 + 0.5 * foot)
        count = max(1, round(reach * 2 * math.pi * 0.62 / 0.42)) if reach > 0.24 else 1
        phase = chance(course, salt, 6.1) * 3
        through = hole and hole[0] < y + thick < hole[1]
        if through:
            count = 2
        for k in range(count):
            turn = 2 * math.pi * (k + phase) / count if not through else (0 if k else math.pi) + math.pi / 2
            out = reach * 0.6 if count > 1 else 0
            size = (0.31, thick, 0.25) if count > 2 else (reach * (0.62 if through else 0.95), thick, reach * 0.8)
            if through:
                size, out = (reach * 0.8, thick, reach * 0.36), reach * 0.66
            jut = 1 + 0.14 * (chance(k, course, salt) - 0.5)
            slab(house, (math.sin(turn) * out * jut, y + thick, math.cos(turn) * out * jut), size, turn + 0.3 * (chance(k, course, 8.8) - 0.5) * (0.3 if through else 1),
                 0.12 * (chance(k, course, 4.2) - 0.5), STONE[int(chance(k, course, salt, 2.0) * 5)], salt + course * 3.3 + k, sides)
        if count > 2:
            # A stone in the middle, so that nothing shows between the others.
            slab(house, (0, y + thick, 0), (reach * 0.72, thick * 0.95, reach * 0.72), phase, 0, STONE[2], salt + course, 6)
        y += thick * 1.86
        course += 1
    return y


start()
house = House()
top = pile(house, 0.52, 0.42, 0.17, 1.0)
slab(house, (0.02, top + 0.07, 0.0), (0.12, 0.09, 0.1), 0.6, 0.2, STONE[3], 5.0, 6)
small = house.node('small')

HOLE = (1.02, 1.42)
top = pile(house, 1.62, 0.78, 0.36, 7.0, HOLE)
slab(house, (0.0, top + 0.03, 0.0), (0.5, 0.075, 0.42), 0.4, 0.05, STONE[1], 3.0, 8)
slab(house, (0.05, top + 0.16, 0.02), (0.24, 0.08, 0.2), 1.4, 0.1, STONE[0], 4.0)
slab(house, (0.04, top + 0.29, 0.0), (0.12, 0.07, 0.11), 0.2, 0.12, STONE[3], 6.0, 6)
for k, (x, y, z, size) in enumerate(((-0.2, top + 0.1, 0.12, 0.2), (0.22, top + 0.09, -0.16, 0.17))):
    mound(house, (x, y, z), (size, 0.07, size * 0.8), MOSS[k % 2], k, 7, rings=2)
tall = put(house, 'tall', (4.0, 0, 0))
add_point('lamp', TO_MODEL @ Vector((4.0, (HOLE[0] + HOLE[1]) / 2, 0)), parent=tall)

for k in range(15):
    turn, out = 2.4 * k, 0.2 * k ** 0.55
    size = 0.3 - 0.008 * k + 0.1 * chance(k, 1.1)
    slab(house, (math.sin(turn) * out, max(0.06, 0.42 - out * 0.52) + 0.05 * chance(k, 4), math.cos(turn) * out), (size, 0.1 + 0.06 * chance(k, 2), size * 0.8), turn, 0.5 * (chance(k, 5) - 0.5), STONE[k % 5], k, 6)
heap = put(house, 'heap', (-3.0, 0, 0))
for node in (small, tall, heap):
    bake_shade([node], reach=0.5, darkest=0.5)

far = []
for name, high, foot, head, x in (('small', 0.75, 0.45, 0.16, 0), ('tall', 2.1, 0.84, 0.3, 4.0), ('heap', 0.55, 0.9, 0.35, -3.0)):
    simple = House()
    simple.lathe((0, 0, 0), [(foot, -0.1), (foot * 0.94, high * 0.35, STONE[1]), (head * 1.3, high * 0.86, STONE[0]), (head * 0.7, high)], STONE[2], 6)
    far.append(put(simple, 'far.' + name, (x, 0, 0)))
    bake_shade([far[-1]], reach=0.5, darkest=0.6)
export('prop', __file__)
