# The pickup that never left: a round-nosed one of about 1950 that has stood in the sand for so long that it is
# down to its axles, nose up and leaning, its blue gone to chalk and its roof, bonnet and wings to rust. One lamp and
# all of its glass are gone and its tailgate hangs open. Two boards of its bed are missing: the land grows a prickly pear up
# through them, at (0, 0.2) and 1.75 m behind its middle.
# Traced from photographs of abandoned ones, at its true size: 4.8 m long over a wheelbase of 2.95. Nothing on it can
# be read. The ground is at 0.
#   Blender -b --factory-startup -P models/sunkenpickup.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector, noise

from kit import export, start
from kit.animal import _mesh, shade_by_rays
from kit.forms import Shape, at
from kit.surface import BASE, linear

COLOURS = ['#7fa09c', '#1f1a18', '#a9714b', '#8d8a80', '#2f2c2a', '#8f7a5e', '#c9a578', '#6d6b66', '#59402f']
PAINT, DARK, RUST, CHROME, RUBBER, BOARD, SAND, STEEL, FRAME = range(9)
WINDOW = 99
FRONT_AXLE, REAR_AXLE, RADIUS = 1.42, -1.53, 0.36


def block(shape, low, high, slot, top=None):
    """A box between two corners."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    base = len(shape.points)
    shape.points += [Vector(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
    for four, one in (((0, 3, 2, 1), slot), ((4, 5, 6, 7), slot if top is None else top), ((0, 1, 5, 4), slot), ((1, 2, 6, 5), slot), ((2, 3, 7, 6), slot), ((3, 0, 4, 7), slot)):
        a, b, c, d = (base + i for i in four)
        shape.faces += [(a, b, c), (a, c, d)]
        shape.slots += [one, one]


def sunk(shape, depth, rim):
    """Pushes the faces marked WINDOW in by `depth`, with sides of the colour `rim` round them: an empty window."""
    chosen = [i for i, slot in enumerate(shape.slots) if slot == WINDOW]
    ways, edges = {}, {}
    # Points that lie in the same place are one: the patches share theirs already.
    for i in chosen:
        a, b, c = shape.faces[i]
        way = (shape.points[b] - shape.points[a]).cross(shape.points[c] - shape.points[a])
        for v in (a, b, c):
            ways[v] = ways.get(v, Vector()) + way
        for e in ((a, b), (b, c), (c, a)):
            edges[e] = i
    fresh = {}
    for v, way in ways.items():
        fresh[v] = len(shape.points)
        shape.points.append(shape.points[v] - way.normalized() * depth)
    for i in chosen:
        shape.faces[i] = tuple(fresh[v] for v in shape.faces[i])
        shape.slots[i] = DARK
    for a, b in edges:
        if (b, a) not in edges:
            shape.faces += [(a, b, fresh[b]), (a, fresh[b], fresh[a])]
            shape.slots += [rim, rim]


def cab(coarse):
    made = Shape(coarse)
    made.tube([
        at(0.04, 0.42, 0.7, 0.58, 0.62, n=4), at(0.04, 0.8, 0.765, 0.6, 0.62, n=4), at(0.03, 1.14, 0.775, 0.6, 0.56, n=4), at(0.02, 1.24, 0.755, 0.59, 0.5, n=3.8),
        at(0.0, 1.42, 0.7, 0.55, 0.37, n=3.6), at(-0.03, 1.56, 0.645, 0.49, 0.29, n=3.4), at(-0.05, 1.66, 0.54, 0.4, 0.22, n=3.0), at(-0.07, 1.715, 0.34, 0.25, 0.12, n=2.6),
    ], sides=20, start='flat', end=('dome', 0.018), far=(12, [0, 3, 5, 7]))
    if coarse:
        return made.recolour(lambda p, slot: DARK if 1.3 < p.z < 1.5 and (abs(p.x) < 0.42 or abs(p.y) < 0.3) else None)
    made.patch(lambda p: 1.235 < p.z < 1.5 and p.y > 0.12 and 0.028 < abs(p.x) < 0.565 - (p.z - 1.235) * 0.3, WINDOW)
    made.patch(lambda p: 1.215 < p.z < 1.5 and abs(p.x) > 0.6 and -0.27 + (p.z - 1.2) * 0.15 < p.y < 0.36 - (p.z - 1.2) * 0.55, WINDOW)
    made.patch(lambda p: 1.27 < p.z < 1.47 and p.y < -0.4 and abs(p.x) < 0.36, WINDOW)
    sunk(made, 0.05, FRAME)
    return made


def bonnet(coarse):
    made = Shape(coarse)
    made.tube([
        at(0.5, 0.86, 0.66, 0.36, 0.42, n=2.9), at(0.95, 0.86, 0.565, 0.37, 0.4, n=2.7), at(1.4, 0.86, 0.47, 0.35, 0.36, n=2.5), at(1.76, 0.85, 0.385, 0.31, 0.3, n=2.4),
        at(1.98, 0.84, 0.31, 0.235, 0.2, n=2.3), at(2.09, 0.83, 0.2, 0.13, 0.1, n=2.2),
    ], sides=14, sub=1, start='flat', end=('dome', 0.03), way=(0, 1, 0), far=(7, [0, 3, 5]))
    if not coarse:
        # The ridge down its middle, where its two halves meet, and the trim that is left on its nose.
        made.tube([at(0.6, 1.222, 0.016, 0.012), at(1.4, 1.212, 0.016, 0.014), at(1.86, 1.122, 0.013, 0.012), at(2.05, 1.0, 0.01, 0.01)], sides=4, slot=CHROME, start='flat', end='point')
    return made


def wing(coarse, bare):
    """The front wing on the right: a deep round hood over the wheel that comes down to the bumper, its lamp in its nose."""
    made = Shape(coarse)
    x = 0.735
    made.tube([
        at(0.42, 0.44, 0.15, 0.1, 0.1, x=x + 0.03, n=2.8), at(0.62, 0.68, 0.17, 0.12, 0.14, x=x + 0.02, n=2.7), at(0.98, 0.86, 0.19, 0.14, 0.14, x=x, n=2.6), at(1.42, 0.92, 0.21, 0.15, 0.17, x=x - 0.01, n=2.5),
        at(1.8, 0.87, 0.225, 0.155, 0.2, x=x - 0.03, n=2.5), at(2.03, 0.73, 0.225, 0.13, 0.19, x=x - 0.05, n=2.6), at(2.1, 0.55, 0.2, 0.08, 0.13, x=x - 0.06, n=2.8), at(2.08, 0.42, 0.17, 0.05, 0.1, x=x - 0.06, n=2.8),
    ], sides=10, sub=1, start='flat', end='flat', far=(5, [0, 2, 3, 5, 7]))
    lamp = (0.68, 2.085, 0.845)
    if coarse:
        return made
    ring = Shape()
    ring.tube([at(1.93, lamp[2], 0.115, x=lamp[0]), at(2.1, lamp[2], 0.115, x=lamp[0], hard=True), at(2.125, lamp[2], 0.1, x=lamp[0], hard=True), at(2.115 if bare else 2.128, lamp[2], 0.082, x=lamp[0], hard=True)],
              sides=10, start='flat', end='flat' if bare else ('dome', 0.03), way=(0, 1, 0), slot=lambda u, angle, p: PAINT if u < 1 else CHROME if u < 3 else DARK if bare else STEEL)
    if bare:
        ring.recolour(lambda p, slot: DARK if p.y > 2.112 and math.hypot(p.x - lamp[0], p.z - lamp[2]) < 0.07 else None)
    return made.add(ring)


def rear_wing(coarse):
    made = Shape(coarse)
    x, y = 0.83, REAR_AXLE
    made.tube([at(y + 0.56, 0.44, 0.12, 0.08, x=x, n=2.7), at(y + 0.44, 0.7, 0.145, 0.09, x=x, n=2.6), at(y + 0.2, 0.87, 0.155, 0.1, x=x, n=2.5), at(y - 0.08, 0.9, 0.155, 0.1, x=x, n=2.5),
               at(y - 0.36, 0.78, 0.15, 0.1, x=x, n=2.5), at(y - 0.52, 0.56, 0.13, 0.08, x=x, n=2.6), at(y - 0.56, 0.42, 0.12, 0.07, x=x, n=2.7)], sides=9, start='flat', end='flat', far=(4, [0, 2, 4, 6]))
    return made


def wheel(coarse, x, y, turn=0.0):
    made = Shape(coarse)
    sides = 10
    if coarse:
        return made.tube([at(0, 0, 0.36, x=x - 0.08), at(0, 0, 0.36, x=x), at(0, 0, 0.36, x=x + 0.08)], sides=12, start='flat', end='flat', side=(0, 1, 0), slot=RUBBER, far=(6, [0, 2])).moved((0, y, RADIUS))
    made.tube([at(0, 0, 0.3, x=x - 0.085, hard=True), at(0, 0, 0.36, x=x - 0.06), at(0, 0, 0.36, x=x + 0.05), at(0, 0, 0.32, x=x + 0.085, hard=True), at(0, 0, 0.215, x=x + 0.08, hard=True), at(0, 0, 0.16, x=x + 0.045, hard=True)],
              sides=sides, start='flat', end=('dome', 0.035), side=(0, 1, 0), slot=lambda u, angle, p: RUBBER if u < 4 else RUST)
    return made.turned(turn, 'Z', (x, 0, 0)).moved((0, y, RADIUS))


def bed(coarse):
    made = Shape(coarse)
    front, back, wide, floor, top = -0.6, -2.5, 0.66, 0.7, 1.13
    block(made, (-wide, back, floor - 0.12), (wide, front, floor), FRAME, BOARD if coarse else FRAME)
    for x in (-1, 1):
        a, b = sorted((x * wide, x * (wide + 0.04)))
        block(made, (a, back, floor - 0.12), (b, front, top), PAINT)
        if not coarse:
            made.tube([at(back - 0.01, top + 0.01, 0.035, x=x * (wide + 0.04)), at(front + 0.01, top + 0.01, 0.035, x=x * (wide + 0.04))], sides=6, start='flat', end='flat')
            for y in (-0.95, -2.42):
                a, b = sorted((x * (wide + 0.03), x * (wide + 0.075)))
                block(made, (a, y - 0.04, floor - 0.1), (b, y + 0.04, top - 0.02), PAINT)
    block(made, (-wide, front - 0.04, floor), (wide, front, top + 0.02), PAINT)
    if coarse:
        return made
    # Its boards, two of them gone, and the sand that has blown in at the front.
    for k in range(7):
        if k in (2, 4):
            continue
        x = -wide + 2 * wide * (k + 0.5) / 7
        block(made, (x - 0.082, back + 0.02 + 0.1 * (k % 3), floor), (x + 0.082, front - 0.05, floor + 0.028), BOARD)
    made.ball((-0.25, front - 0.42, floor - 0.02), (0.5, 0.42, 0.17), sides=8, rings=4, slot=SAND)
    # The tailgate, hanging from one hinge.
    gate = Shape()
    block(gate, (-wide + 0.02, back - 0.045, floor - 0.44), (wide - 0.02, back - 0.008, floor - 0.02), PAINT)
    block(gate, (-wide + 0.14, back - 0.06, floor - 0.36), (wide - 0.14, back - 0.04, floor - 0.1), PAINT)
    made.add(gate.turned(7, 'Y', (wide, back, floor)))
    return made


def nose(coarse):
    """What is between the wings: five bars that bow out one over the other, and the bumper."""
    made = Shape(coarse)
    block(made, (-0.56, 1.6, 0.42), (0.56, 1.93, 0.83), DARK)
    if not coarse:
        for k in range(5):
            z, bow = 0.47 + k * 0.082, 0.055 + 0.01 * k
            if k == 3:
                # One has come loose at an end.
                made.tube([at(1.97, z - 0.1, 0.03, 0.013, x=-0.5), at(1.99 + bow, z - 0.03, 0.036, 0.015, x=0), at(1.98, z, 0.03, 0.013, x=0.5)], sides=5, sub=2, side=(0, 0, 1), start='flat', end='flat', slot=RUST)
                continue
            made.tube([at(1.95, z, 0.03, 0.013, x=-0.52), at(1.99 + bow, z, 0.036, 0.015, x=0), at(1.95, z, 0.03, 0.013, x=0.52)], sides=4, sub=2, side=(0, 0, 1), start='flat', end='flat', slot=CHROME if k % 2 else PAINT)
    made.tube([at(2.08, 0.45, 0.07, 0.02, x=-0.9, n=3), at(2.22, 0.45, 0.075, 0.022, x=-0.55, n=3), at(2.27, 0.45, 0.075, 0.022, x=0, n=3), at(2.22, 0.45, 0.075, 0.022, x=0.55, n=3), at(2.08, 0.45, 0.07, 0.02, x=0.9, n=3)],
              sides=6, sub=1, side=(0, 0, 1), start='flat', end='flat', slot=CHROME, far=(4, [0, 2, 4]))
    return made


def build(coarse):
    whole = cab(coarse).add(bonnet(coarse)).add(wing(coarse, False)).add(wing(coarse, True).mirror_only()).add(nose(coarse)).add(bed(coarse))
    whole.add(rear_wing(coarse).mirror())
    whole.add(wheel(coarse, 0.71, FRONT_AXLE, 16)).add(wheel(coarse, 0.71, FRONT_AXLE, -16).mirror_only()).add(wheel(coarse, 0.79, REAR_AXLE)).add(wheel(coarse, 0.79, REAR_AXLE).mirror_only())
    if not coarse:
        for x in (-1, 1):
            a, b = sorted((x * 0.7, x * 0.93))
            block(whole, (a, -0.62, 0.42), (b, 0.5, 0.46), PAINT)
        # Handles, hinges and the seam of each door as thin dark lines let into it.
        for x in (-1, 1):
            for y0, y1, z0, z1 in ((-0.36, -0.345, 0.5, 1.2), (0.44, 0.455, 0.5, 1.2)):
                a, b = sorted((x * 0.7, x * (0.772 if y0 < 0 else 0.768)))
                block(whole, (a, y0, z0), (b, y1, z1), FRAME)
            a, b = sorted((x * 0.76, x * 0.805))
            block(whole, (a, -0.3, 1.09), (b, -0.17, 1.115), CHROME)
    # Nose up, leaning to its right, down to its axles.
    return whole.turned(3.2, 'X').turned(5.0, 'Y').moved((0, 0, -0.37))


def weather(node):
    """Rust where the sun and the rain have lain longest, more of it towards the edges of the roof and the wings."""
    mesh = node.data
    paint_, chalk, rust, deep = (Vector(linear(c)) for c in (COLOURS[PAINT], '#a9bdb4', '#9a5f3d', '#6b4230'))
    colours = mesh.color_attributes[BASE].data
    normals = mesh.corner_normals
    for face in mesh.polygons:
        for corner in face.loop_indices:
            now = Vector(colours[corner].color[:3])
            if (now - paint_).length > 0.01:
                continue
            p = mesh.vertices[mesh.loops[corner].vertex_index].co
            up = normals[corner].vector.z
            blot = noise.noise(p * 2.1 + Vector((3.3, 0, 0))) + 0.5 * noise.noise(p * 5.2)
            much = max(0.0, min(1.0, 0.95 * max(0, up) ** 1.5 + 0.9 * blot + 0.05 + 0.35 * max(0.0, 0.25 - p.z) * 4))
            colour = now.lerp(chalk, 0.5 + 0.5 * noise.noise(p * 1.3)).lerp(rust, min(1.0, much * 1.35))
            colour = colour.lerp(deep, max(0.0, min(0.7, blot * 1.2 - 0.2)) * much)
            colours[corner].color = (*colour, 1.0)


start()
for name, coarse in (('body', False), ('far', True)):
    node = _mesh(name, build(coarse), COLOURS, (0, 0, 0))
    weather(node)
    shade_by_rays(node, darkest=0.42, reach=0.8, under=0.25, rays=48)
export('prop', __file__)
