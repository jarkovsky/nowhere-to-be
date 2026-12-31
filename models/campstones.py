# The fireplace of a camp in the wild: a ring of rounded stones, blackened on their inner side, with ash and
# charred ends of wood in it, an iron grate over one half and a pot standing on that. The flames are the game's.
#
# Blender -b --factory-startup -P models/campstones.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, chance  # noqa: E402
from kit.works.base import add_point, bake_shade  # noqa: E402

STONES = ['#a39a8b', '#8f877b', '#b0a596', '#98897a']
ASH, SOOT, CHAR, WOOD, IRON = '#8d8880', '#4a4541', '#2e2a28', '#7a5c40', '#3b3a39'
RING = 0.6

start()
house = House()
house.lathe((0, -0.05, 0), [(0.66, 0), (0.62, 0.075, ASH), (0.3, 0.1), (0, 0.11)], SOOT, 12)


def stone(at, long, high, deep, turn, tone, salt):
    """A stone worn round in a river, sunk a little in the ground: lying `long` along the ring, `deep` across it."""
    c, s = math.cos(turn), math.sin(turn)
    lean = 0.3 * (chance(salt, 5) - 0.5)
    rings = []
    for reach, up in ((0.62, -0.5), (0.96, 0.05), (0.98, 0.42), (0.74, 0.82), (0.34, 1.0)):
        ring = []
        for i in range(9):
            a = 2 * math.pi * i / 9
            wide = reach * (0.9 + 0.2 * chance(i, salt, 2.7))
            u, v = long * wide * math.cos(a), deep * wide * math.sin(a)
            y = high * (up + lean * wide * math.cos(a) * max(0.0, up))
            ring.append(Vector((at[0] - u * s + v * c, at[1] + y, at[2] + u * c + v * s)))
        rings.append(ring)
    house.loft(rings, tone, crease=75)


COUNT = 10
for k in range(COUNT):
    turn = 2 * math.pi * (k + 0.3 * chance(k, 1)) / COUNT
    big = 0.8 + 0.4 * chance(k, 2)
    away = RING + 0.05 * (chance(k, 4) - 0.5)
    at = (math.cos(turn) * away, 0.0, math.sin(turn) * away)
    stone(at, 0.19 * big, (0.15 + 0.07 * chance(k, 3)) * big, 0.13 * big, turn, STONES[k % 4], k + 3)
# Wood burned through in the middle, its ends lying out towards the stones.
for k, (turn, length) in enumerate(((0.3, 0.46), (1.5, 0.42), (2.65, 0.48), (3.9, 0.4), (5.2, 0.45))):
    c, s = math.cos(turn), math.sin(turn)
    house.pipe([(c * 0.04, 0.17, s * 0.04), (c * length * 0.6, 0.11, s * length * 0.6)], 0.045, CHAR, 7)
    house.pipe([(c * length * 0.58, 0.112, s * length * 0.58), (c * length, 0.07, s * length)], 0.047, WOOD, 7)
# The grate, resting on the stones at the back, and the pot on it.
for k in range(6):
    x = -0.3 + k * 0.12
    house.pipe([(x, 0.3, -0.66), (x, 0.3, -0.12)], 0.009, IRON, 5)
for z in (-0.64, -0.14):
    house.pipe([(-0.36, 0.312, z), (0.36, 0.312, z)], 0.012, IRON, 5)
for x in (-0.34, 0.34):
    house.pipe([(x, 0.0, -0.14), (x, 0.31, -0.14)], 0.012, IRON, 5)
house.lathe((0.02, 0.315, -0.4), [(0.115, 0), (0.135, 0.025), (0.138, 0.15), (0.15, 0.155), (0.15, 0.17), (0.05, 0.2), (0.02, 0.2), (0.022, 0.225), (0, 0.23)], '#51606a', 14)
house.pipe([(-0.125, 0.43, -0.4), (-0.15, 0.55, -0.4), (0.02, 0.66, -0.4), (0.19, 0.55, -0.4), (0.165, 0.43, -0.4)], 0.008, IRON, 5)
stones = house.node('stones')
add_point('fire', (0, 0.1, 0.12))
bake_shade([stones], reach=0.4, darkest=0.5)
export('prop', __file__)
