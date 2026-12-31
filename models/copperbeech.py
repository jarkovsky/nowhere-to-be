# The big copper beech behind the wing of the village's fire station, after the one in Kostelec nad Orlicí: a smooth grey
# trunk that soon parts into a sheaf of limbs, and a broad crown of leaves in autumn copper, in clumps with sky between.
# Each clump is a mass that billows, with small sprays of leaves all over it, each lit as the part of the clump it covers.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from kit import export, start
from kit.firehouse.carved import carve
from kit.house import TO_MODEL, House, chance
from kit.surface import BASE, _set_shade, _shade_of, linear
from kit.works.base import bake_shade

BARK, LIMB = '#8d877b', '#7c766b'
#: The leaves, from the underside of a clump to its top.
LEAVES = ['#b35a34', '#c86a39', '#da7c42', '#e8904c', '#f2a75c']
#: How many sprays of leaves there are to a square metre of a clump.
THICK = 3.05

start()
house = House()


def limb(points, thick, thin, sides=6):
    """A limb that tapers along `points`."""
    points = [Vector(p) for p in points]
    rings, side = [], Vector((1, 0, 0))
    for i, at in enumerate(points):
        way = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        side = (side - way * side.dot(way)).normalized()
        up = way.cross(side)
        r = thick + (thin - thick) * i / (len(points) - 1)
        rings.append([at + (side * math.cos(2 * math.pi * k / sides) + up * math.sin(2 * math.pi * k / sides)) * r for k in range(sides)])
    house.loft(rings, BARK if thick > 0.4 else LIMB, 75)


# The trunk, its roots spreading at its foot.
trunk = []
for y, r, spread in ((-0.5, 1.15, 0.2), (0.15, 0.98, 0.16), (0.9, 0.74, 0.06), (3.0, 0.66, 0.03), (4.6, 0.74, 0.08)):
    trunk.append([Vector((math.sin(t) * r * (1 + (spread if k % 2 else -spread)), y, math.cos(t) * r * (1 + (spread if k % 2 else -spread)))) for k, t in ((k, 2 * math.pi * k / 10) for k in range(10))])
house.loft(trunk, BARK, 60)
#: The clumps of the crown: the middle of each, and how big it is.
CLUMPS = [((-5.2, 9.6, 1.4), 2.7), ((-3.8, 12.9, -1.4), 2.9), ((-1.4, 15.4, 1.0), 2.8), ((2.0, 16.0, -0.8), 2.7), ((4.4, 13.2, 1.0), 2.9),
          ((6.0, 9.9, -0.8), 2.7), ((0.4, 12.6, 4.2), 2.7), ((0.6, 12.8, -4.6), 2.7), ((-2.8, 9.2, 4.9), 2.3), ((3.6, 9.0, 4.8), 2.4),
          ((3.4, 9.4, -5.0), 2.3), ((-3.4, 9.0, -4.8), 2.3), ((0.3, 18.0, 0.4), 2.0), ((-7.2, 7.4, -0.8), 1.8), ((7.8, 7.6, 1.6), 1.8)]
for i, ((x, y, z), r) in enumerate(CLUMPS):
    if i in (12, 13, 14):
        # Those at the tips hang on the limb of the clump under them.
        root = Vector(CLUMPS[{12: 2, 13: 0, 14: 5}[i]][0])
        limb([root, (root + Vector((x, y, z))) / 2, (x, y, z)], 0.13, 0.05, 4)
        continue
    foot = Vector((x * 0.06, 4.0, z * 0.06))
    bow = Vector((x * 0.42, 4.0 + (y - 4.0) * 0.48, z * 0.42))
    limb([foot, bow, (x, y, z)], 0.36 if i < 8 else 0.26, 0.08, 6 if i < 8 else 5)


def billows(block, at, r, salt):
    """The mass of a clump: lumps of leaves crowded round its middle, flatter below than above."""
    count = 7 + int(r * 5)
    for k in range(count + 1):
        y = 1 - 1.9 * (k + 0.5) / count if k < count else 0
        t = k * 2.39996 + salt
        level = math.sqrt(max(0, 1 - y * y))
        out = Vector((math.sin(t) * level, y * (0.74 if y > 0 else 0.45), math.cos(t) * level)) if k < count else Vector()
        size = r * (0.36 + 0.14 * chance(k, salt, 4.2)) if k < count else r * 0.66
        middle = at + out * r * 0.66
        ball = bmesh.new()
        bmesh.ops.create_icosphere(ball, subdivisions=2, radius=size)
        ball.verts.index_update()
        block.solid([([middle + Vector((v.co.x, v.co.y * 0.88, v.co.z)) * (0.9 + 0.2 * chance(v.index, k, salt)) for v in face.verts], LEAVES[1]) for face in ball.faces], 180)
        ball.free()


def sprays(skin, at, r, salt, others):
    """The leaves at the outside of a clump: small flat sprays that lie on its `skin` like tiles, their tips lifting off it.
    None grows inside another clump of `others`, and few underneath."""
    count = int(4 * math.pi * r * r * THICK * 0.42)
    for k in range(count):
        # Evenly round the clump, along a spiral from its top.
        y = 1 - 1.9 * (k + 0.5) / count
        t = k * 2.39996 + salt
        level = math.sqrt(1 - y * y)
        out = Vector((math.sin(t) * level, y, math.cos(t) * level))
        way = Vector((out.x, out.y * (0.76 if y > 0 else 0.5), out.z))
        on, *_ = skin.ray_cast(TO_MODEL @ (at + way * r * 1.6), TO_MODEL.to_3x3() @ -way.normalized(), r * 1.6)
        if not on:
            continue
        on = TO_MODEL.inverted() @ on - out * 0.03
        if any((on - middle).length < far * 0.86 for middle, far in others) or (y < -0.35 and chance(k, salt, 6.1) < 0.6):
            continue
        turn = 6.283 * chance(k, salt, 2.9)
        side = out.orthogonal().normalized()
        along = (side * math.cos(turn) + out.cross(side) * math.sin(turn) + Vector((0, -0.35, 0))).normalized()
        across = out.cross(along).normalized()
        size = 0.46 + 0.24 * chance(k, salt, 7.7)
        tip = on + along * size * 0.85 + out * size * (0.12 + 0.3 * chance(k, salt, 5.9))
        left, right = (on - along * size * 0.45 + across * size * s * (0.7 + 0.2 * chance(k, s, salt)) for s in (-1, 1))
        crown = on + out * size * 0.3
        tone = tint(y, chance(k, salt, 3.7))
        house.solid([([left, right, crown], tone), ([right, tip, crown], tone), ([tip, left, crown], tone), ([left, tip, right], tone)], 180)


def tint(up, luck):
    return LEAVES[max(0, min(4, int(1.5 + up * 1.7 + 1.6 * luck)))]


# Each clump is a big mass and a smaller one that leans out of it, away from the trunk or to one side.
masses = []
for i, (at, r) in enumerate(CLUMPS):
    masses.append((Vector(at), r))
    turn = math.atan2(at[0], at[2]) + (chance(i, 1.0, 6.7) - 0.5) * 2.6
    masses.append((Vector(at) + Vector((math.sin(turn) * r * 0.85, r * (0.3 * chance(i, 0.0, 5.1) - 0.2), math.cos(turn) * r * 0.85)), r * (0.62 + 0.16 * chance(0.0, i, 2.3))))
carve(house, lambda block: [billows(block, at, r * 0.96, i + 1.7) for i, (at, r) in enumerate(masses)], LEAVES[1], 1500, 0.16, 1)
skin = BVHTree.FromBMesh(house.shape)
for i, (at, r) in enumerate(masses):
    sprays(skin, at, r, i * 7 + 0.3, masses[:i] + masses[i + 1:])
body = house.node('body')

# The light falls on a spray as on the clump under it, and a little as on the whole crown.
mesh = body.data
normals = [Vector(corner.vector) for corner in mesh.corner_normals]
base, tones = mesh.color_attributes[BASE].data, [linear(tone) for tone in LEAVES]
middles, crown = [(TO_MODEL @ at, r) for at, r in masses], TO_MODEL @ Vector((0, 10.0, 0))
leafy = set()
for face in mesh.polygons:
    tone = base[face.loop_start].color
    if not any(all(abs(a - b) < 1e-3 for a, b in zip(tone, leaf)) for leaf in tones):
        continue
    for corner in face.loop_indices:
        n = mesh.loops[corner].vertex_index
        leafy.add(n)
        at = mesh.vertices[n].co
        middle, _ = min(middles, key=lambda one: (one[0] - at).length / one[1])
        normals[corner] = ((at - middle).normalized() + (at - crown).normalized() * 0.4 + mesh.vertices[n].normal * 0.5).normalized()
mesh.normals_split_custom_set(normals)
bake_shade([body], reach=1.4, darkest=0.4)
# One shade to a corner, whichever face it is seen from.
shade, at = _shade_of(mesh), {}
for corner in mesh.loops:
    if corner.vertex_index in leafy:
        at.setdefault(corner.vertex_index, []).append(corner.index)
for corners in at.values():
    shade[corners] = sum(shade[k] for k in corners) / len(corners)
_set_shade(mesh, shade)
export('landmark', __file__)
