# A tree the sea has carried, stripped and thrown up on a beach, and the sun has bleached: 6 m of trunk with the stubs of
# its boughs, and the torn plate of its roots.
#
# Traced from "Beach Driftwood -01+ (140206242).jpg" on Wikimedia Commons, with the tree's own look close to from a
# second photograph of weathered roots there. Taken from them:
#   - the trunk bent more than once along its length, lifted off the sand in the middle and down at both ends
#   - the grain standing out in ridges that wind round the trunk as they go along it, silver on the ridge and dark between
#   - boughs as thick as an arm, bent at an elbow and broken off blunt, one of them down to the sand like a leg
#   - roots that end in curled, tapering horns
#
#   trunk   all of it; far is the same from far off
# It lies along Z, its roots to -Z and its top to +Z, with its middle at 0 and the sand at 0; Y up (see kit/house).
#
# Blender -b --factory-startup -P models/drifttrunk.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

SILVER, PALE, GROOVE, HEART = '#d3cabb', '#c0b4a1', '#97897a', '#b99c78'

start()
tree = House()


def limb(path, radii, salt, sides=8, twist=0.35, ridge=0.16, blunt=0.0, plain=False, tint=1.0):
    """Bare wood through the points `path`, `radii` thick: its grain in ridges that turn by `twist` a step, its end a
    point, or broken off with splinters `blunt` long. A `plain` one is of one colour, `tint` times as light."""
    path = [Vector(p) for p in path]
    ways = [(path[min(k + 1, len(path) - 1)] - path[max(k - 1, 0)]).normalized() for k in range(len(path))]
    u = ways[0].cross(Vector((0.3, 1, 0.2))).normalized()
    rings = []
    for k, (at, way) in enumerate(zip(path, ways)):
        u = (u - way * u.dot(way)).normalized()
        v = way.cross(u)
        ring = []
        for i in range(sides):
            a = 2 * math.pi * i / sides + twist * k
            r = radii[k]
            if not plain:
                r *= 1 + (ridge if i % 2 == 0 else -ridge) + 0.22 * (chance(i, salt) - 0.5) + 0.14 * (chance(i, k, salt) - 0.5)
            p = at + (u * math.cos(a) + v * math.sin(a)) * r
            if blunt and k == len(path) - 1:
                p += way * blunt * (chance(i, salt, 3) - 0.5)
            ring.append(p)
        rings.append(ring)
    faces = []
    for low, upper in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            tone = toned(PALE, tint) if plain else (SILVER, PALE, GROOVE, PALE)[int(chance(i, salt, 4) * 4)]
            faces.append(([low[i], low[j], upper[j], upper[i]], tone))
    for ring, end, way in ((rings[0], path[0], -ways[0]), (rings[-1], path[-1], ways[-1])):
        middle = end + way * (0.12 * radii[0] if not blunt else -0.3 * blunt)
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((([ring[j], ring[i], middle] if ring is rings[0] else [ring[i], ring[j], middle]), HEART if blunt else toned(HEART, 0.7) if plain and sides > 3 else PALE))
    tree.solid(faces, 40)


STEM = [(0.0, 0.34, -2.95), (0.06, 0.36, -2.3), (0.14, 0.33, -1.5), (0.05, 0.36, -0.7), (-0.12, 0.4, 0.1), (-0.16, 0.36, 0.9), (0.0, 0.25, 1.7), (0.16, 0.15, 2.4), (0.2, 0.08, 3.0)]
GIRTH = [0.47, 0.4, 0.37, 0.38, 0.36, 0.3, 0.27, 0.22, 0.15]
#: The boughs: the point of the trunk each leaves it at, where it goes, how thick, and whether it is broken blunt.
BOUGHS = [
    (3, [(0.3, 0.5, 0.1), (0.5, 0.95, 0.35), (0.42, 1.3, 0.75)], [0.19, 0.14, 0.11, 0.07], 0.16),
    (4, [(-0.35, 0.28, 0.2), (-0.72, 0.16, 0.52), (-0.98, -0.5, 0.72)], [0.2, 0.15, 0.13, 0.09], 0.0),
    (5, [(0.1, 0.55, 0.15), (-0.08, 1.0, 0.45), (-0.3, 1.18, 0.95), (-0.28, 1.45, 1.3)], [0.17, 0.13, 0.1, 0.075, 0.03], 0.0),
    (6, [(0.32, 0.3, 0.12), (0.62, 0.42, 0.45), (0.8, 0.7, 0.62)], [0.14, 0.1, 0.07, 0.045], 0.1),
]
ROOTS = [(0.15, 0.95, 0.5), (0.95, 1.2, 0.35), (1.75, 1.05, 0.6), (2.5, 1.1, 0.3), (3.15, 0.9, 0.45), (-0.6, 0.85, 0.4), (4.1, 0.7, 0.3)]


def whole(plain=False):
    pick = (0, 2, 4, 6, 8) if plain else range(len(STEM))
    limb([STEM[k] for k in pick], [GIRTH[k] * (1.04 if plain else 1) for k in pick], 1, sides=5 if plain else 10, twist=0.0 if plain else 0.26, blunt=0.0 if plain else 0.2, plain=plain)
    for n, (k, way, radii, blunt) in enumerate(BOUGHS):
        points = [Vector(STEM[k])] + [Vector(STEM[k]) + Vector(p) for p in way]
        limb(points, radii, 10 + n, sides=3 if plain else 6, blunt=0 if plain else blunt, plain=plain)
    limb([Vector(STEM[3]) + Vector((0.46, 0.85, 0.3)), Vector(STEM[3]) + Vector((0.72, 1.0, 0.2)), Vector(STEM[3]) + Vector((0.86, 1.28, 0.02))], [0.1, 0.07, 0.03], 20, sides=3 if plain else 5, plain=plain)
    # The roots stand out round the butt and curl back or forward at their ends.
    butt = Vector(STEM[0])
    for n, (turn, reach, curl) in enumerate(ROOTS):
        out = Vector((math.cos(turn), math.sin(turn), 0))
        if out.y < 0:
            reach *= 0.8
        round_ = Vector((-out.y, out.x, 0)) * (0.3 if n % 2 else -0.3)
        fore = 1 if n % 3 == 1 else -1
        points = [butt + Vector((0, 0, 0.35)) + out * 0.1, butt + out * (reach * 0.45) + Vector((0, 0, -0.06)), butt + out * (reach * 0.8) + round_ * 0.4 + Vector((0, 0, -0.12 * fore - 0.1)), butt + out * reach + round_ + Vector((0, 0, -curl * fore * 0.8 - 0.1))]
        limb(points if not plain else [points[0], points[2], points[3]], [0.24, 0.16, 0.1, 0.03] if not plain else [0.22, 0.12, 0.05], 30 + n, sides=3 if plain else 6, plain=plain, tint=0.72)


whole()
near = [tree.node('trunk')]
bake_shade(near, reach=0.6, darkest=0.5)
whole(True)
far = [far_node(tree, 'far')]
bake_shade(far, reach=0.8, darkest=0.5)
export('prop', __file__)
