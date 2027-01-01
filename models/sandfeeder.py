# What stands in the sand pit by the lake beside its small digger: the hopper it fills, the belt that carries the sand
# from it to a heap, and the rail of poles round the working ground.
#
# The hopper and the belt are of the kind every small pit has: a funnel of welded plate with ribs round it on four legs braced
# crosswise, a grid of bars over it that keeps the stones out, a gate under it with a handwheel, and a belt in a trough
# on a light lattice, a drum and a scraper at its head, a motor on its flank, an axle with two wheels
# under it so that it can be drawn about as the heap grows.
# They are from no photograph: none of a pit as small as this was to be had.
#
#   hopper   2.25 m to its top, its middle at the origin
#   belt     in the same frame: from under the hopper, 1 m up, out to +X, 2.6 m up at 4.2 m; its wheels stand 0.43 m lower
#   post     a pole in the ground, 0.95 m high
#   rail     a metre of half a pole along +Z, its flat side to -X: to be drawn out to what lies between two posts
#
# Blender -b --factory-startup -P models/sandfeeder.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

GREY, RIB, YELLOW, DEEP, DARK, RUBBER = '#8b928f', '#737b79', '#dba52f', '#b98720', '#383d3c', '#2d302f'
SAND, WET, STEEL, RUST, BLUE = '#dcc690', '#c9b27a', '#a8adac', '#8a5a3d', '#3f6c94'
POLE, CUT, OLD = '#8f6c48', '#c4a377', '#6f533b'

start()
house = House()
ring = lambda r, y: [Vector((a * r, y, b * r)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]

# --- The hopper --------------------------------------------------------------------------------------------------------------------------------
# A funnel open at the top, in plate of some thickness, sand lying in it.
outer = [ring(0.2, 1.06), ring(0.2, 1.22), ring(0.66, 1.8), ring(0.68, 2.2)]
inner = [ring(0.64, 2.2), ring(0.62, 1.82), ring(0.5, 1.7)]
faces = [(outer[0], RUST)]
for k, (one, two) in enumerate(zip(outer, outer[1:])):
    for i in range(4):
        j = (i + 1) % 4
        faces.append(([one[i], one[j], two[j], two[i]], toned(GREY, 0.94 + 0.06 * (i % 2))))
loop = [outer[-1]] + inner
for k, (one, two) in enumerate(zip(loop, loop[1:])):
    for i in range(4):
        j = (i + 1) % 4
        faces.append(([one[i], one[j], two[j], two[i]], YELLOW if k == 0 else STEEL))
faces.append((inner[-1], WET))
house.solid(faces)
heap = [[Vector((r * 0.56 * a, y + 0.05 * (chance(a * 3, b * 5, y) - 0.5), r * 0.56 * b)) for a, b in ((-1, -1), (0, -1.08), (1, -1), (1.08, 0), (1, 1), (0, 1.08), (-1, 1), (-1.08, 0))] for r, y in ((1.0, 1.74), (0.98, 1.84), (0.55, 1.98), (0.16, 2.06))]
house.loft(heap, [SAND, toned(SAND, 1.05)] * 4, ends=SAND)
# The rim with its stripe, the ribs, and the grid.
for i in range(4):
    a = math.pi * i / 2
    at = lambda u, y, d: Vector((u * math.cos(a) + d * math.sin(a), y, -u * math.sin(a) + d * math.cos(a)))
    # Two of its sides run on over the ends of the other two.
    over, long, lift = (0.745, 0.745, 0.004) if i % 2 else (0.74, 0.71, 0)
    house.loft([[at(u, y + lift, d) for d, y in ((0.672, 2.06), (over, 2.06), (over, 2.24), (0.672, 2.24))] for u in (-long, long)], YELLOW)
    for u in (-0.3, 0.3):
        house.loft([[at(u + du, y, d) for d, y in ((0.2, 1.24), (0.655, 1.8), (0.68, 2.06), (0.735, 2.06), (0.735, 1.84), (0.24, 1.2))] for du in (-0.02, 0.02)], RIB)
for k in range(5):
    u = -0.44 + 0.22 * k
    house.beam((u, 2.208, -0.69), (u, 2.208, 0.69), 0.03, 0.05, DARK)
# The legs, their feet, and the braces.
for sx in (-1, 1):
    for sz in (-1, 1):
        house.beam((sx * 0.6, -0.12, sz * 0.6), (sx * 0.6, 2.1, sz * 0.6), 0.1, 0.1, DEEP, up=(0, 0, 1), soft=False)
        house.box((sx * 0.6 - 0.14, -0.14, sz * 0.6 - 0.14), (sx * 0.6 + 0.14, 0.03, sz * 0.6 + 0.14), DARK)
for sz in (-1, 1):
    house.beam((-0.6, 0.25, sz * 0.63), (0.6, 1.25, sz * 0.63), 0.03, 0.06, DEEP)
    house.beam((0.6, 0.25, sz * 0.655), (-0.6, 1.25, sz * 0.655), 0.03, 0.06, DEEP)
    house.beam((-0.6425 + 0.0125 * sz, 0.25, sz * -0.6), (-0.6425 + 0.0125 * sz, 1.25, sz * 0.6), 0.03, 0.06, DEEP)
    house.beam((sz * 0.6, 1.36, -0.6), (sz * 0.6, 1.36, 0.6), 0.06, 0.08, DEEP)
# The gate under it and the wheel that works it.
house.box((-0.26, 0.98, -0.26), (0.26, 1.07, 0.26), RUST)
house.pipe([(0, 1.1, 0.2), (0, 1.1, 0.72)], 0.02, STEEL, 5)
wheel = [Vector((0.15 * math.cos(2 * math.pi * k / 10), 1.1 + 0.15 * math.sin(2 * math.pi * k / 10), 0.72)) for k in range(11)]
house.pipe(wheel[:6], 0.014, BLUE, 4, 180)
house.pipe(wheel[5:], 0.014, BLUE, 4, 180)
for k in range(2):
    way = Vector((math.cos(math.pi * k / 2 + 0.4), math.sin(math.pi * k / 2 + 0.4), 0)) * 0.145
    house.beam(Vector((0, 1.1, 0.72)) - way, Vector((0, 1.1, 0.72)) + way, 0.018, 0.018, BLUE, up=(0, 0, 1))
hopper = house.node('hopper')

# --- The belt ------------------------------------------------------------------------------------------------------------------------------------
house = House()
A, B = Vector((-0.34, 0.66, 0)), Vector((4.2, 2.6, 0))
WAY = (B - A).normalized()
RISE = Vector((-WAY.y, WAY.x, 0))
LONG = (B - A).length
on = lambda s, up, z: A + WAY * s + RISE * up + Vector((0, 0, z))


def along(s0, s1, section, tone, ends=None):
    """A length of something lying along the belt, its `section` drawn as (across, up)."""
    house.loft([[on(s, up, z) for z, up in section] for s in (s0, s1)], tone, ends=ends)


# The belt itself, in a trough over its rollers, and coming back flat underneath; the sand on it.
along(0.02, LONG - 0.02, [(-0.27, 0.1), (-0.13, 0.03), (0.13, 0.03), (0.27, 0.1), (0.27, 0.118), (0.13, 0.048), (-0.13, 0.048), (-0.27, 0.118)], RUBBER)
along(0.1, LONG - 0.1, [(-0.25, -0.14), (0.25, -0.14), (0.25, -0.122), (-0.25, -0.122)], RUBBER)
bed = []
for k in range(9):
    s = 0.42 + (LONG - 0.5) * k / 8
    h = 0.06 + 0.06 * chance(k, 3)
    bed.append([on(s, up, z) for z, up in ((-0.17, 0.062), (0.17, 0.062), (0.09, 0.07 + h), (-0.08, 0.075 + h * 0.9))])
house.loft(bed, [SAND, SAND, toned(SAND, 1.06), toned(SAND, 0.96)], ends=WET)
for s in [0.5 + 0.62 * k for k in range(7)]:
    house.pipe([on(s, 0.0, -0.14), on(s, 0.0, 0.14)], 0.03, STEEL, 6, 180)
    for side in (-1, 1):
        house.pipe([on(s, 0.0, side * 0.14), on(s, 0.075, side * 0.28)], 0.03, STEEL, 6, 180)
        house.beam(on(s, -0.02, side * 0.29), on(s, 0.12, side * 0.29), 0.05, 0.03, DARK, up=(0, 0, 1))
# The frame: a channel on either side, and the lattice under it.
for side in (-1, 1):
    z = side * 0.31
    along(-0.06, LONG + 0.04, [(z - 0.025, -0.1), (z + 0.025, -0.1), (z + 0.025, 0.04), (z - 0.025, 0.04)], YELLOW, DEEP)
    along(0.9, LONG - 0.5, [(z * 0.94 - 0.02, -0.42), (z * 0.94 + 0.02, -0.42), (z * 0.94 + 0.02, -0.38), (z * 0.94 - 0.02, -0.38)], YELLOW, DEEP)
    marks = [0.5 + (LONG - 0.75) * k / 10 for k in range(11)]
    for k, (a, b) in enumerate(zip(marks, marks[1:])):
        low, high = (-0.4, -0.08) if k % 2 else (-0.08, -0.4)
        across = z * (0.92 - 0.015 * (k % 2))
        house.beam(on(a, low, across), on(b, high, across), 0.025, 0.035, YELLOW, up=(0, 0, 1))
for s in (0.9, 2.0, 3.1, LONG - 0.5):
    house.beam(on(s, -0.4, -0.29), on(s, -0.4, 0.29), 0.035, 0.035, DEEP)


def drum(s, up, r, half, tone, z=0.0, sides=12):
    at = on(s, up, z)
    house.loft([[at + WAY * (r * math.cos(2 * math.pi * k / sides)) + RISE * (r * math.sin(2 * math.pi * k / sides)) + Vector((0, 0, d)) for k in range(sides)] for d in (-half, half)], tone, 40)


drum(0.0, -0.02, 0.115, 0.27, RUBBER)
drum(LONG, -0.02, 0.125, 0.27, RUBBER)
for s in (0.0, LONG):
    drum(s, -0.02, 0.035, 0.37, STEEL, sides=8)
    for side in (-1, 1):
        house.box(tuple(on(s, -0.02, side * 0.35) - Vector((0.07, 0.07, 0.03))), tuple(on(s, -0.02, side * 0.35) + Vector((0.07, 0.07, 0.03))), BLUE)
# The motor on its flank at the head, with its belt's guard, and the switch box with its cable down the frame.
house.pipe([on(LONG - 0.5, -0.2, 0.4), on(LONG - 0.14, -0.2, 0.4)], 0.095, BLUE, 10)
house.pipe([on(LONG - 0.55, -0.2, 0.4), on(LONG - 0.49, -0.2, 0.4)], 0.075, DARK, 8)
along(LONG - 0.18, LONG - 0.06, [(0.33, -0.3), (0.5, -0.3), (0.5, 0.06), (0.33, 0.06)], DEEP)
house.box(tuple(on(1.5, -0.1, 0.34)), tuple(on(1.5, -0.1, 0.34) + Vector((0.2, 0.28, 0.11))), BLUE)
house.pipe([on(1.6, -0.1, 0.38), on(1.7, -0.26, 0.37), on(LONG - 0.6, -0.26, 0.37), on(LONG - 0.5, -0.2, 0.38)], 0.014, DARK, 4, 180)
# The boards that keep the sand on it under the hopper, and the scraper under its head.
for side in (-1, 1):
    house.loft([[on(s, up, side * (0.26 + 0.02 * k)) for s, up in ((0.16, 0.1), (1.0, 0.1), (0.92, 0.27), (0.22, 0.27))] for k in (0, 1)], RIB)
# The two trestles: one short with plates for feet, one on wheels, where the ground is 0.43 m lower than by the hopper.
AXLE = -0.12
for s, wheels in ((1.5, False), (3.62, True)):
    top = on(s, -0.4, 0)
    for side in (-1, 1):
        foot = Vector((top.x - 0.12, AXLE if wheels else -0.25, side * 0.56))
        house.beam(foot, (top.x, top.y + 0.02, side * 0.3), 0.06, 0.06, DEEP, up=(1, 0, 0), soft=False)
        if wheels:
            house.beam((foot.x, foot.y + 0.1, foot.z), on(s + 0.6, -0.4, side * 0.29), 0.04, 0.04, DEEP, up=(0, 0, 1))
            house.loft([[foot + Vector((r * math.cos(2 * math.pi * k / 14), r * math.sin(2 * math.pi * k / 14), side * d)) for k in range(14)] for d, r in ((0.03, 0.2), (0.03, 0.27), (0.07, 0.31), (0.15, 0.31), (0.19, 0.27), (0.19, 0.16), (0.14, 0.15), (0.14, 0.05), (0.2, 0.05))], [RUBBER] * 14, 40, ends=STEEL)
        else:
            house.box((foot.x - 0.12, -0.14, foot.z - 0.12), (foot.x + 0.12, 0.03, foot.z + 0.12), DARK)
    y = AXLE if wheels else 0.5
    house.beam((top.x - 0.12 + 0.05 * (not wheels), y, -0.56), (top.x - 0.12 + 0.05 * (not wheels), y, 0.56), 0.05, 0.05, DEEP, soft=False)
belt = house.node('belt')

# --- The rail --------------------------------------------------------------------------------------------------------------------------------------------
house = House()
rings = []
for y, r in ((-0.3, 0.078), (0.3, 0.076), (0.88, 0.07), (0.95, 0.045)):
    rings.append([Vector((r * (1 + 0.06 * (chance(k, y) - 0.5)) * math.cos(math.pi * (k + 0.5) / 4), y, r * math.sin(math.pi * (k + 0.5) / 4))) for k in range(8)])
house.loft(rings, [OLD, toned(OLD, 1.12), OLD, toned(OLD, 0.92)] * 2, 50, ends=CUT)
post = house.node('post')
house = House()
half = [Vector((0.055 * math.cos(a), 0.062 * math.sin(a), 0)) for a in (math.pi * (k / 5 - 0.5) for k in range(6))]
house.loft([[p + Vector((0, 0, z)) for p in half] for z in (0, 1)], [POLE, toned(POLE, 1.1), POLE, toned(POLE, 0.92), POLE, CUT], 50, ends=CUT)
rail = house.node('rail')
bake_shade([hopper, belt], among=[hopper, belt], reach=0.6, darkest=0.55)

# --- From far off -------------------------------------------------------------------------------------------------------------------------------------
plain = House()
plain.loft([ring(0.24, 0.98), ring(0.24, 1.22), ring(0.68, 1.8), ring(0.7, 2.06)], GREY, ends=SAND)
plain.loft([ring(0.72, 2.04), ring(0.72, 2.24)], YELLOW, ends=SAND)
for sx in (-1, 1):
    for sz in (-1, 1):
        plain.box((sx * 0.6 - 0.07, -0.14, sz * 0.6 - 0.07), (sx * 0.6 + 0.07, 2.05, sz * 0.6 + 0.07), DEEP)
for sz in (-1, 1):
    plain.beam((-0.6, 0.25, sz * 0.63), (0.6, 1.25, sz * 0.63), 0.04, 0.08, DEEP, soft=False)
    plain.beam((0.6, 0.25, sz * 0.66), (-0.6, 1.25, sz * 0.66), 0.04, 0.08, DEEP, soft=False)
far_hopper = far_node(plain, 'far.hopper')
house = plain = House()
# The bare end of the belt under the hopper is a length of its own, as it has no sand on it.
for s0, s1 in ((-0.1, 0.42), (0.42, LONG + 0.1)):
    along(s0, s1, [(-0.335, -0.13), (0.335, -0.13), (0.335, 0.05), (0.2, 0.15), (-0.2, 0.15), (-0.335, 0.05)], [RUBBER, YELLOW, RUBBER, RUBBER, RUBBER, YELLOW], RUBBER)
along(0.42, LONG - 0.08, [(-0.16, 0.1), (0.16, 0.1), (0.08, 0.19), (-0.08, 0.19)], SAND)
along(0.7, LONG - 0.4, [(-0.3, -0.42), (0.3, -0.42), (0.3, -0.12), (-0.3, -0.12)], [RUBBER, DEEP, DEEP, DEEP], RUBBER)
plain.pipe([on(LONG - 0.55, -0.2, 0.4), on(LONG - 0.1, -0.2, 0.42)], 0.11, BLUE, 5)
plain.box(tuple(on(1.5, -0.1, 0.3)), tuple(on(1.5, -0.1, 0.34) + Vector((0.2, 0.28, 0.11))), BLUE)
for s, wheels in ((1.5, False), (3.62, True)):
    top = on(s, -0.4, 0)
    for side in (-1, 1):
        foot = Vector((top.x - 0.12, AXLE if wheels else -0.14, side * 0.56))
        plain.beam(foot, (top.x, top.y + 0.02, side * 0.3), 0.07, 0.07, DEEP, up=(1, 0, 0), soft=False)
        if wheels:
            plain.loft([[foot + Vector((0.31 * math.cos(2 * math.pi * k / 7), 0.31 * math.sin(2 * math.pi * k / 7), side * d)) for k in range(7)] for d in (0.03, 0.19)], RUBBER)
    plain.beam((top.x - 0.12, AXLE if wheels else 0.3, -0.56), (top.x - 0.12, AXLE if wheels else 0.3, 0.56), 0.06, 0.06, DEEP, soft=False)
far_belt = far_node(plain, 'far.belt')
plain = House()
plain.box((-0.065, -0.3, -0.065), (0.065, 0.94, 0.065), OLD)
far_post = far_node(plain, 'far.post')
plain = House()
plain.loft([[Vector((x, y, z)) for x, y in ((0, -0.06), (0.05, 0), (0, 0.06))] for z in (0, 1)], POLE)
far_rail = far_node(plain, 'far.rail')
for far, near in ((far_hopper, hopper), (far_belt, belt), (far_post, post), (far_rail, rail)):
    seen_as([far], [near])
export('landmark', __file__)
