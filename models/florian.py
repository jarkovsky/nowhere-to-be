# The statue of Saint Florian by the entrance of the fire station's yard, after the one in Kostelec nad Orlicí: a group in
# sandstone on three pillars, he in the middle and highest, a Roman soldier with a banner who pours a pail of water on a
# burning house at his feet, Saint Anthony with the Child to one side of him and John the Baptist with his cross of
# canes and the lamb to the other. It stands on two steps, a lantern before it, and faces +Z (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.firehouse.carved import carve
from kit.firehouse.craft import Craft, light_faces, weather
from kit.house import LAMP, Place, chance, toned
from kit.wayside import IRON
from kit.works.base import bake_shade

STONE, PALE, DARK, GOLD = '#c4b18c', '#cdbc97', '#a3906d', '#d0a23f'

start()
house = Craft()
UP = lambda y: Place((0, y, 0), (1, 0, 0), (0, 0, -1))
on = Place((0, 0, 0), (1, 0, 0))

# The two steps, each of blocks with a joint between them.
for wide, back, ahead, low, high, count in ((2.3, -1.15, 1.25, -0.5, 0.18, 4), (1.95, -0.85, 0.95, 0.1, 0.36, 3)):
    for k in range(count):
        a, b = -wide + 2 * wide * k / count, -wide + 2 * wide * (k + 1) / count
        house.slab(UP(0), [(a + 0.004, -ahead), (b - 0.004, -ahead), (b - 0.004, -back), (a + 0.004, -back)], low, high - 0.006 * chance(k, wide), toned(DARK, 0.92 + 0.14 * chance(k, wide, 2.0)), 0.03)


def square(x, y, z, half, cut):
    """A square with its corners cut off."""
    a, b = half, half - cut
    return [Vector((x + u, y, z + v)) for u, v in ((-b, -a), (b, -a), (a, -b), (a, b), (b, a), (-b, a), (-a, b), (-a, -b))]


def pillar(x, z, wide, top):
    """A pillar: a moulded foot, a shaft with a panel sunk in three of its sides, a cornice in steps."""
    w = wide / 2
    foot = [(0.3, 0.14), (0.5, 0.14), (0.53, 0.115), (0.6, 0.1), (0.64, 0.05), (0.7, 0.03), (0.74, 0.0)]
    head = [(top - 0.33, 0.0), (top - 0.3, 0.03), (top - 0.25, 0.035), (top - 0.17, 0.1), (top - 0.14, 0.13), (top - 0.05, 0.14), (top - 0.02, 0.12), (top, 0.04)]
    house.loft([square(x, y, z, w + by, 0.035) for y, by in foot + head], STONE, 40)
    for place in (Place((x, 0, z + w), (1, 0, 0)), Place((x - w, 0, z), (0, 0, 1)), Place((x + w, 0, z), (0, 0, -1))):
        house.frame(place, -w * 0.72, 0.82, w * 0.72, top - 0.4, 0.045, -0.01, 0.022, STONE, 0.012)


def ring(x, y, z, a, b, sides=24, folds=0, deep=0.0, turn=0.0):
    points = []
    for k in range(sides):
        t = 2 * math.pi * k / sides
        r = 1 + deep * math.sin(folds * t + turn)
        points.append(Vector((x + math.sin(t) * a * r, y, z + math.cos(t) * b * r)))
    return points


def limb(block, points, radii):
    """An arm or a leg: thick and thin along `points`."""
    for (one, two), (r0, r1) in zip(zip(points, points[1:]), zip(radii, radii[1:])):
        way = (Vector(two) - Vector(one)).normalized()
        side = way.orthogonal().normalized()
        over = way.cross(side)
        block.loft([[Vector(at) + (side * math.cos(t) + over * math.sin(t)) * r for t in (2 * math.pi * k / 10 for k in range(10))] for at, r in ((Vector(one), r0), (Vector(two), r1))], STONE)
    for at, r in zip(points, radii):
        ball(block, at, r)


def ball(block, at, r, tall=1.0, deep=1.0):
    at = Vector(at)
    block.loft([ring(at.x, at.y - math.cos(t) * r * tall, at.z, math.sin(t) * r, math.sin(t) * r * deep, 12) for t in (0.25, 0.7, 1.2, 1.57, 1.95, 2.45, 2.9)], STONE)


def head(block, x, y, z, s, turn=0.0, beard=False, hair=0.0):
    """A head `y` up to its chin: the face, the brow and the nose, hair down its neck, a beard."""
    way = Vector((math.sin(turn), 0, math.cos(turn)))
    at = Vector((x, y, z))
    limb(block, [at + Vector((0, -0.1, -0.02)) * s, at + Vector((0, 0.06, -0.01)) * s], [0.062 * s, 0.06 * s])
    ball(block, at + Vector((0, 0.13 * s, 0)), 0.102 * s, 1.25, 1.06)
    # The jaw, the brow and the nose under it.
    ball(block, at + way * 0.045 * s + Vector((0, 0.05 * s, 0)), 0.068 * s, 0.95)
    across = Vector((way.z, 0, -way.x))
    limb(block, [at + way * 0.088 * s + Vector((0, 0.165 * s, 0)) + across * k * 0.055 * s for k in (-1, 0, 1)], [0.024 * s, 0.027 * s, 0.024 * s])
    limb(block, [at + way * 0.1 * s + Vector((0, 0.15 * s, 0)), at + way * 0.135 * s + Vector((0, 0.095 * s, 0))], [0.016 * s, 0.026 * s])
    if hair:
        ball(block, at - way * 0.035 * s + Vector((0, 0.175 * s, 0)), 0.128 * s, 1.0)
        for k in (-1, 0, 1):
            here = at + across * k * 0.075 * s - way * (0.045 if k else 0.08) * s
            limb(block, [here + Vector((0, 0.15 * s, 0)), here + Vector((across.x * k * 0.02, 0.15 * s - hair * s, 0))], [0.062 * s, 0.05 * s])
    if beard:
        limb(block, [at + way * 0.07 * s + Vector((0, 0.045 * s, 0)), at + way * 0.1 * s + Vector((0, -0.09 * s, 0))], [0.075 * s, 0.035 * s])


def robe(block, x, y, z, s, folds=9, lean=0.0):
    """A long robe girt at the waist, its folds falling from there and breaking on the ground."""
    rows = [(0.0, 0.29, 0.25, 0.11, 0.0), (0.06, 0.275, 0.235, 0.12, 0.1), (0.35, 0.235, 0.2, 0.12, 0.4), (0.7, 0.205, 0.17, 0.09, 0.7), (0.96, 0.17, 0.14, 0.05, 0.9),
            (1.0, 0.165, 0.135, 0.0, 0.0), (1.06, 0.18, 0.145, 0.04, 0.4), (1.24, 0.215, 0.15, 0.04, 0.6), (1.38, 0.2, 0.125, 0.02, 0.8), (1.45, 0.1, 0.085, 0.0, 0.0)]
    block.loft([ring(x + lean * h * s, y + h * s, z, a * s, b * s, 54, folds, deep, turn * 1.3) for h, a, b, deep, turn in rows], STONE)
    for side in (-1, 1):
        ball(block, (x + lean * 1.3 * s + side * 0.175 * s, y + 1.35 * s, z), 0.085 * s)


# Anthony in his habit, a cord about his waist, the Child on his arm looking up at him.
def anthony(block):
    s, x, y = 0.86, -1.3, 1.35
    robe(block, x, y, 0, s, 8)
    head(block, x + 0.01, y + 1.5 * s, 0.03, s, 0.5, hair=0.09)
    # The hood thrown back, and the wide sleeves.
    block.loft([ring(x, y + h * s, -0.03, a * s, b * s, 20) for h, a, b in ((1.3, 0.17, 0.14), (1.4, 0.17, 0.15), (1.47, 0.12, 0.11))], STONE)
    limb(block, [(x + 0.18, y + 1.14, 0.0), (x + 0.25, y + 0.84, 0.08), (x + 0.1, y + 0.8, 0.24)], [0.075, 0.08, 0.07])
    limb(block, [(x - 0.18, y + 1.14, 0.0), (x - 0.24, y + 0.82, 0.08), (x - 0.04, y + 0.92, 0.26)], [0.075, 0.08, 0.055])
    limb(block, [(x - 0.2, y + 0.78, 0.1), (x - 0.21, y + 0.58, 0.13)], [0.07, 0.03])
    c = Vector((x + 0.13, y + 0.86, 0.22))
    block.loft([ring(c.x, c.y + h, c.z, a, a * 0.9, 16, 5, 0.06) for h, a in ((-0.02, 0.09), (0.08, 0.085), (0.18, 0.07), (0.25, 0.06), (0.28, 0.03))], STONE)
    ball(block, c + Vector((0, 0.34, 0.0)), 0.06, 1.1)
    limb(block, [c + Vector((-0.05, 0.22, 0.03)), c + Vector((-0.13, 0.3, 0.05))], [0.028, 0.02])
    limb(block, [c + Vector((0.03, 0.0, 0.05)), c + Vector((0.05, -0.06, 0.11)), c + Vector((0.05, -0.18, 0.1))], [0.04, 0.035, 0.025])
    limb(block, [(x + 0.05, y + 0.84, 0.15), (x + 0.07, y + 0.45, 0.24)], [0.016, 0.016])


# John in his skins with a cloak over one shoulder, one hand on his cross and the other pointing to the lamb.
def john(block):
    s, x, y = 0.86, 1.26, 1.35
    robe(block, x, y, 0, s, 7)
    head(block, x, y + 1.5 * s, 0.02, s, -0.3, beard=True, hair=0.26)
    block.loft([[Vector((x + u * w * s, y + h * s, d + push)) for u, d in ((-1.0, -0.02), (-0.6, -0.19), (0.0, -0.22), (0.6, -0.19), (1.05, 0.0), (0.75, 0.13), (0.62, 0.1), (0.8, 0.0), (0.4, -0.1), (-0.4, -0.1), (-0.8, 0.02))]
                for h, w, push in ((0.12, 0.34, -0.02), (0.6, 0.3, -0.01), (1.1, 0.25, 0.0), (1.38, 0.2, 0.02))], STONE)
    limb(block, [(x + 0.18, y + 1.14, 0.0), (x + 0.31, y + 0.9, 0.12), (x + 0.32, y + 1.08, 0.2)], [0.068, 0.055, 0.045])
    limb(block, [(x - 0.18, y + 1.14, 0.0), (x - 0.25, y + 0.86, 0.1), (x - 0.06, y + 0.8, 0.25)], [0.068, 0.055, 0.035])
    limb(block, [(x - 0.06, y + 0.8, 0.25), (x + 0.04, y + 0.74, 0.3)], [0.03, 0.014])
    for d in (-0.07, 0.09):
        limb(block, [(x + d, y + 0.02, 0.24), (x + d * 1.1, y + 0.03, 0.33)], [0.05, 0.035])
    # The lamb by his foot, looking up.
    a = Vector((x + 0.2, y + 0.24, 0.24))
    for k in range(7):
        t = 2 * math.pi * k / 7
        ball(block, a + Vector((math.cos(t) * 0.05, math.sin(t) * 0.05, -0.1 + 0.05 * (k % 3))), 0.075)
    for dx in (-0.045, 0.045):
        for dz in (-0.13, 0.08):
            limb(block, [a + Vector((dx, -0.02, dz)), a + Vector((dx, -0.24, dz))], [0.035, 0.024])
    limb(block, [a + Vector((0, 0.05, 0.07)), a + Vector((-0.03, 0.17, 0.12)), a + Vector((-0.05, 0.16, 0.2))], [0.055, 0.052, 0.028])
    for dx in (-0.07, 0.02):
        limb(block, [a + Vector((dx + 0.0, 0.19, 0.11)), a + Vector((dx * 2.0, 0.17, 0.09))], [0.018, 0.014])


# Florian: greaves and boots, the skirt of strips under his cuirass, the cloak thrown back from his shoulders, the plume.
B, Y = 2.0, -0.1


def florian(block):
    for side, ahead in ((-1, 0.1), (1, -0.03)):
        x = side * 0.13
        limb(block, [(x * 1.15, B + 0.07, Y + ahead), (x * 1.1, B + 0.36, Y + ahead - 0.01), (x * 1.05, B + 0.5, Y + ahead + 0.02), (x, B + 0.92, Y + ahead * 0.4)], [0.062, 0.088, 0.077, 0.12])
        limb(block, [(x * 1.15, B + 0.04, Y + ahead - 0.02), (x * 1.5, B + 0.035, Y + ahead + 0.17)], [0.058, 0.045])
        block.loft([ring(x * 1.08, B + h, Y + ahead, r, r, 16) for h, r in ((0.41, 0.095), (0.45, 0.105), (0.49, 0.095))], STONE)
    # The strips of the skirt, the belt, and the breastplate with the muscles beaten into it.
    block.loft([ring(0, B + h, Y, a, b, 60, 13, deep) for h, a, b, deep in ((0.63, 0.275, 0.235, 0.07), (0.66, 0.28, 0.24, 0.08), (0.9, 0.215, 0.18, 0.05), (0.98, 0.195, 0.16, 0.0))], STONE)
    block.loft([ring(0, B + h, Y + 0.005, a, b, 28) for h, a, b in ((0.95, 0.2, 0.165), (0.97, 0.212, 0.176), (1.02, 0.212, 0.176), (1.04, 0.195, 0.16), (1.12, 0.195, 0.158), (1.3, 0.235, 0.178), (1.42, 0.235, 0.165), (1.5, 0.17, 0.12), (1.55, 0.08, 0.075))], STONE)
    for side in (-1, 1):
        ball(block, (side * 0.09, B + 1.34, Y + 0.13), 0.075, 0.8, 0.7)
        ball(block, (side * 0.05, B + 1.16, Y + 0.13), 0.045, 1.3, 0.6)
        ball(block, (side * 0.235, B + 1.43, Y), 0.1)
        for k in range(3):
            limb(block, [(side * (0.23 + 0.03 * k), B + 1.36, Y - 0.06 + 0.06 * k), (side * (0.28 + 0.03 * k), B + 1.22, Y - 0.07 + 0.07 * k)], [0.04, 0.034])
    # The cloak: pinned at the neck, falling behind him to his heels in deep folds and blown a little to one side.
    rows = []
    for h, w, off, lean in ((0.04, 0.43, 0.24, 0.12), (0.3, 0.4, 0.22, 0.09), (0.8, 0.33, 0.19, 0.04), (1.25, 0.28, 0.17, 0.0), (1.48, 0.23, 0.1, 0.0)):
        line = [(-1 + 2 * k / 26) for k in range(27)]
        front = [Vector((u * w + lean, B + h, Y - off + 0.13 * u * u + 0.034 * math.sin(u * 15 + h) * (1.6 - h))) for u in line]
        rows.append(front + [p + Vector((0, 0, -0.05)) for p in front[::-1]])
    block.loft(rows, STONE)
    block.loft([ring(0, B + h, Y - 0.01, a, b, 22, 7, 0.05) for h, a, b in ((1.42, 0.2, 0.17), (1.48, 0.17, 0.15), (1.54, 0.11, 0.1))], STONE)
    # His face under the helmet, its brim and its crest.
    head(block, 0.0, B + 1.63, Y + 0.02, 1.0, 0.25)
    block.loft([ring(0.0, B + h, Y + 0.01, a, a * 1.12, 20) for h, a in ((1.79, 0.112), (1.8, 0.15), (1.815, 0.15), (1.83, 0.118), (1.9, 0.11), (1.96, 0.075), (1.985, 0.03))], STONE)
    crest = [(0.12, 1.93), (0.13, 2.02), (0.03, 2.1), (-0.12, 2.07), (-0.22, 1.92), (-0.24, 1.74), (-0.17, 1.74), (-0.12, 1.88), (0.0, 1.95)]
    block.loft([[Vector((x, B + h, Y + z)) for z, h in crest] for x in (-0.034, 0.034)], STONE)
    # One arm up to the staff of the banner, the other over the pail.
    limb(block, [(-0.25, B + 1.43, Y), (-0.44, B + 1.2, Y + 0.07), (-0.46, B + 1.44, Y + 0.19)], [0.078, 0.062, 0.046])
    ball(block, (-0.46, B + 1.48, Y + 0.2), 0.055)
    limb(block, [(0.25, B + 1.43, Y), (0.42, B + 1.17, Y + 0.09), (0.41, B + 1.03, Y + 0.29)], [0.078, 0.062, 0.044])
    ball(block, (0.41, B + 1.02, Y + 0.31), 0.052)


pillar(-1.3, 0, 0.62, 1.35)
pillar(1.3, 0, 0.62, 1.35)
pillar(0, -0.1, 0.8, B)
carve(house, anthony, PALE, 1450, 0.016)
carve(house, john, PALE, 1600, 0.016)
carve(house, florian, PALE, 2150, 0.016)

# What is not of stone: John's cross of canes, and the banner on its staff.
house.pipe([(1.58, 1.36, 0.2), (1.58, 2.95, 0.2)], 0.016, GOLD, 6)
house.pipe([(1.44, 2.74, 0.2), (1.72, 2.74, 0.2)], 0.015, GOLD, 6)
house.pipe([(-0.46, B + 0.0, Y + 0.2), (-0.46, B + 2.55, Y + 0.2)], 0.018, DARK, 6)
house.lathe((-0.46, B + 2.52, Y + 0.2), [(0.018, 0.0), (0.04, 0.03), (0.02, 0.06), (0.045, 0.1), (0.0, 0.22)], GOLD, 8, 60)
banner = []
for k in range(8):
    s = k / 7
    out, z = 0.6 * s, 0.05 * math.sin(s * 7) * (0.4 + s)
    foot = 1.86 - 0.06 * s + (0.09 * (1 - abs(s * 2 - 1)))
    banner.append([Vector((-0.45 - out, B + v - 0.1 * s, Y + 0.2 + z + t)) for v, t in ((2.46, 0.01), (foot, 0.01), (foot, -0.01), (2.46, -0.01))])
house.loft(banner, '#a63c30', 180)
# The pail with its hoops, the water out of it, and the little house on fire that it falls on.
pail, way = Vector((0.4, B + 0.92, Y + 0.33)), Vector((-0.1, -0.75, 0.55)).normalized()
side = way.orthogonal().normalized()
over = way.cross(side)
house.loft([[pail + way * h + (side * math.cos(t) + over * math.sin(t)) * r for t in (2 * math.pi * k / 10 for k in range(10))] for h, r in ((-0.1, 0.066), (0.06, 0.086), (0.065, 0.094), (0.1, 0.096), (0.1, 0.08), (0.07, 0.078))], GOLD, 40)
falls = [(pail + way * 0.075, 0.06, 0.05), (Vector((0.375, B + 0.72, Y + 0.41)), 0.05, 0.035), (Vector((0.36, B + 0.52, Y + 0.41)), 0.06, 0.035), (Vector((0.35, B + 0.31, Y + 0.38)), 0.1, 0.05)]
house.loft([[at + Vector((math.cos(t) * a * (1 + 0.25 * (k % 2)), 0, math.sin(t) * b)) for k, t in ((k, 2 * math.pi * k / 8) for k in range(8))] for at, a, b in falls], '#a9c3c8', 60)
hut = Place((0.34, B, Y + 0.48), (1, 0, 0))
house.box((-0.14, -0.005, -0.22), (0.14, 0.18, 0.0), PALE, hut)
house.box((-0.03, 0.0, -0.1), (0.03, 0.09, 0.006), '#5b3f2c', hut)
for u in (-0.09, 0.09):
    house.box((u - 0.022, 0.07, -0.1), (u + 0.022, 0.12, 0.006), '#e08a35', hut)
house.loft([[hut(u, v, d) for u, v in ((-0.18, 0.16), (0.0, 0.31), (0.18, 0.16), (0.18, 0.185), (0.0, 0.34), (-0.18, 0.185))] for d in (-0.24, 0.025)], '#9c4a34')
for dx, dz, h, lean in ((-0.09, 0.0, 0.22, -0.03), (0.06, -0.05, 0.27, 0.03), (0.0, 0.05, 0.2, 0.02)):
    at = Vector((0.34 + dx, B + 0.2, Y + 0.38 + dz))
    house.loft([ring(at.x + lean * t, at.y + h * t, at.z, r, r, 6, turn=t) for t, r in ((0.0, 0.025), (0.3, 0.045), (0.7, 0.024), (1.0, 0.003))], '#e2872f' if dx else '#f0b545', 60)
# A lantern, and flowers in a bowl on either side of it.
house.lathe((0, 0.35, 0.74), [(0.1, 0.0), (0.1, 0.025), (0.082, 0.04), (0.068, 0.05, LAMP), (0.068, 0.21, IRON), (0.1, 0.225), (0.095, 0.24), (0.04, 0.3), (0.02, 0.31), (0.028, 0.34), (0.0, 0.36)], IRON, 8)
for x, tones in ((-0.5, ('#c93f33', '#d9584a')), (0.5, ('#dfb23a', '#efe6d2'))):
    house.lathe((x, 0.35, 0.7), [(0.1, 0.0), (0.09, 0.03), (0.17, 0.14), (0.18, 0.15), (0.165, 0.16, '#48632f'), (0.12, 0.2), (0.0, 0.22)], DARK, 12, 40)
    for k in range(9):
        t, r = 2.4 * k, 0.045 * math.sqrt(k)
        at = (x + r * math.sin(t), 0.53 + 0.05 * chance(k, x), 0.7 + r * math.cos(t))
        house.lathe(at, [(0.0, 0.0), (0.045, 0.03), (0.03, 0.05), (0.0, 0.045)], tones[k % 2], 6, 60)
body = house.node('body')
light_faces(body)
bake_shade([body], reach=0.45, darkest=0.42)
# Rain has washed the heads and shoulders pale and left the hollows and the feet of the pillars dark.
for tone, seed in ((STONE, 1.0), (PALE, 2.0)):
    weather(body, tone, [(0.3, 0.76), (0.8, 0.94), (1.3, 1.0), (4.3, 1.06)], [((x + s, h, z), 0.12, 0.7, 0.22) for x, z, h in ((-1.3, 0.35, 1.32), (1.3, 0.35, 1.32), (0, 0.4, 1.97)) for s in (-0.22, 0.05, 0.25)], 0.12, seed)
export('landmark', __file__)
