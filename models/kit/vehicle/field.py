"""What the machines of field and forest share: tyres with deep bars that sweep back from the
middle, thin curved plates, arms welded from sheet, and long panels that bow a little. Each adds
its solids to a Shape of the works machines (see ../works/solids.py), which their scripts are
written with."""
import math

import bmesh
from mathutils import Vector

from ..works.solids import FLAT, ROUND, ink

__all__ = ['RUBBER', 'arm', 'chevron_wheel', 'ladder', 'rivet', 'sheet', 'striped']

RUBBER = '#2b2e2e'
#: A bar of tread catches the light: a little lighter than the tyre it stands on.
TREAD = '#373b3b'


def chevron_wheel(shape, radius, width, rim, rim_colour, hub_colour, lugs=11, depth=0.05, dish=0.14, hub=0.14,
                  sweep=0.75, sides=16, proud=0.0):
    """A tractor's wheel round the origin with its axle along X, the same on both faces so that
    one mesh serves both sides: a tyre of `radius` out to its bars, `lugs` of them on each side
    that `sweep` back by that share of the way to the next and run down over the shoulder, on a rim
    of radius `rim` dished in by `dish` round a hub that stands `proud` of the dish's floor."""
    half, floor = width / 2, radius - depth
    if shape.simple:
        shape.lathe([(radius - depth * 0.4, -half), (radius - depth * 0.4, half)], RUBBER, 11)
        shape.lathe([(rim, -half - 0.01), (rim, half + 0.01)], rim_colour, 7)
        return
    wall = rim + (floor - rim) * 0.5
    shape.lathe(
        [(rim, -half * 0.78), (wall, -half, True), (floor, -half * 0.8, True),
         (floor, half * 0.8, True), (wall, half, True), (rim, half * 0.78)],
        RUBBER, sides, ring=True)
    pitch = 2 * math.pi / lugs
    for k in range(lugs):
        for s in (-1, 1):
            # The bars of the two sides stand by turns, and reach a little over the middle.
            start = pitch * (k + (0.25 if s > 0 else -0.25))
            ring = []
            for x, turn, top, foot, wide in (
                    (-s * half * 0.06, start, radius, floor - 0.02, 0.17), (s * half * 1.005, start - sweep * pitch, radius - 0.022, wall + (floor - wall) * 0.35, 0.21)):
                ends = [(turn - wide * pitch, foot), (turn - wide * pitch * 0.8, top), (turn + wide * pitch * 0.8, top), (turn + wide * pitch, foot)]
                ring.append([Vector((x, r * math.sin(a), r * math.cos(a))) for a, r in ends])
            # Soft all round: there are too many of them to pay for crisp edges.
            for face in shape.loft(ring, TREAD, [True] * 4, [True] * 4, [True, True])[-1]:
                face[shape.weight] = ROUND
    lip = half * 0.78 + 0.012
    deep, out = lip - dish, lip - dish + 0.05 + proud
    bands = shape.lathe(
        [(0, -out), (hub, -out), (hub * 1.08, -deep), (rim * 0.78, -deep, True), (rim * 0.93, -lip, True), (rim + 0.012, -lip),
         (rim + 0.012, lip), (rim * 0.93, lip, True), (rim * 0.78, deep, True), (hub * 1.08, deep), (hub, out), (0, out)],
        rim_colour, 12)
    for band in (bands[0], bands[1], bands[9], bands[10]):
        for face in band:
            face.material_index = ink(hub_colour)


def sheet(shape, rows, thick, colour, under=None):
    """A thin curved plate through `rows` of points, each row as long as the next: the skin of a
    plough's mouldboard, a mudguard. It is `thick`, smooth on both faces and crisp all round its
    edge; `under` colours its other face."""
    rows = [[Vector(point) for point in row] for row in rows]
    high, wide = len(rows), len(rows[0])

    def facing(j, i):
        a = rows[min(j + 1, high - 1)][i] - rows[max(j - 1, 0)][i]
        b = rows[j][min(i + 1, wide - 1)] - rows[j][max(i - 1, 0)]
        return b.cross(a).normalized()

    top = [[shape._point(rows[j][i] + facing(j, i) * thick / 2) for i in range(wide)] for j in range(high)]
    low = [[shape._point(rows[j][i] - facing(j, i) * thick / 2) for i in range(wide)] for j in range(high)]
    slot, back = ink(colour), ink(under or colour)
    faces = []
    for j in range(high - 1):
        for i in range(wide - 1):
            faces.append(shape._face((top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i]), slot, ROUND))
            faces.append(shape._face((low[j][i], low[j + 1][i], low[j + 1][i + 1], low[j][i + 1]), back, ROUND))
    round_ = [(0, i) for i in range(wide)] + [(j, wide - 1) for j in range(1, high)]
    round_ += [(high - 1, i) for i in range(wide - 2, -1, -1)] + [(j, 0) for j in range(high - 2, 0, -1)]
    for k, (j, i) in enumerate(round_):
        n, m = round_[(k + 1) % len(round_)]
        faces.append(shape._face((top[j][i], low[j][i], low[n][m], top[n][m]), slot, FLAT))
        shape._crisp(top[j][i], top[n][m])
        shape._crisp(low[j][i], low[n][m])
    bmesh.ops.recalc_face_normals(shape.bm, faces=faces)
    return faces


def arm(shape, path, sizes, colour, side=(1, 0, 0), soft=0.22):
    """An arm welded from sheet: a box that runs through the points of `path`, `sizes` (across,
    high) at each of them, its four long edges rounded by the share `soft`, or left sharp at 0. `side` is the way that
    lies across it."""
    path, side = [Vector(point) for point in path], Vector(side).normalized()
    rings, across = [], []
    for i, at in enumerate(path):
        way = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        over = (side - way * side.dot(way)).normalized()
        up = over.cross(way)
        w, h = sizes[i][0] / 2, sizes[i][1] / 2
        if shape.simple or not soft:
            corners = [(-w, -h), (w, -h), (w, h), (-w, h)]
        else:
            c = min(w, h) * soft * 2
            corners = [(-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c)]
        rings.append([at + over * a + up * b for a, b in corners])
        across.append(0 < i < len(path) - 1)
    count = len(rings[0])
    if count == 4:
        return shape.loft(rings, colour, None, None, across)
    return shape.loft(rings, colour, [True] * 8, [i % 2 == 1 for i in range(8)], across)


def rivet(shape, at, facing, radius=0.014, high=0.009, colour='#4a4743'):
    """The round head of a rivet standing on a plate at `at`, which looks the way `facing`."""
    facing = Vector(facing).normalized()
    for face in shape.lathe([(radius, -0.004, True), (0, high, True)], colour, 5, at, facing)[-1]:
        # Its hidden foot shares the light of its sides, which keeps so small a thing small in the file.
        face[shape.weight] = ROUND


def ladder(shape, foot, head, across, rungs, colour, rail=0.022, step=None, treads=False):
    """A ladder from `foot` to `head`, the middles of its ends, `across` (a vector) from rail to
    rail: two rails and its `rungs`, or flat treads."""
    foot, head, across = Vector(foot), Vector(head), Vector(across)
    half = across / 2
    for s in (-1, 1):
        shape.pipe([foot + half * s, head + half * s], rail, colour, 5)
    for k in range(rungs):
        at = foot + (head - foot) * ((k + 0.5) / rungs)
        if treads:
            arm(shape, [at - half, at + half], [(0.12, 0.03)] * 2, step or colour, side=across.cross(Vector((0, 0, 1))), soft=0)
        else:
            shape.pipe([at - half, at + half], rail * 0.8, step or colour, 3)


def striped(shape, middle, right, up, wide, high, red='#cf3a2c', white='#f1efe6', proud=0.012):
    """A warning board on a machine that sticks out: white with three red stripes across it, about
    `middle`, looking the way `right` x `up` does."""
    middle, right, up = Vector(middle), Vector(right).normalized(), Vector(up).normalized()
    out = right.cross(up)
    w, h = wide / 2, high / 2

    def plate(corners, colour, low, top):
        rings = [[middle + right * a + up * b + out * level for a, b in corners] for level in (low, top)]
        shape.loft(rings, colour)

    plate([(-w, -h), (w, -h), (w, h), (-w, h)], white, -0.01, proud)
    # Each stripe leans up across the board, and is cut off where the board ends.
    lean, thick = wide * 0.8, high / 4.6
    for k in range(3):
        low = -h + high * (k * 0.333 - 0.09)
        corners = [(-w, max(low, -h)), (-w, min(low + thick, h)), (w, min(low + thick + lean, h)), (w, max(min(low + lean, h), -h))]
        if low + lean > h:
            at = -w + wide * (h - low) / lean
            top = -w + wide * (h - low - thick) / lean
            corners = [(-w, max(low, -h)), (-w, min(low + thick, h)), (top, h), (at, h)]
        elif low < -h:
            start = -w + wide * (-h - low) / lean
            corners = [(start, -h), (-w, -h), (-w, low + thick), (w, low + thick + lean), (w, low + lean)]
        if low + thick + lean > h and low + lean <= h:
            top = -w + wide * (h - low - thick) / lean
            corners = [(-w, max(low, -h)), (-w, low + thick), (top, h), (w, h), (w, low + lean)]
            if low < -h:
                corners = [(-w + wide * (-h - low) / lean, -h), (-w, -h)] + corners[1:]
        plate(corners, red, proud - 0.004, proud + 0.004)
