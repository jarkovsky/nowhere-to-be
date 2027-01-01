# Three pieces of a glacier afloat in its lagoon: a tall leaning tower joined to a smaller one by an arch the melt has worn
# through; a broken block with one sheared wall, bands of old ash and a notch down to the water; and a low flat floe with a hollow in
# its top where seals lie. The first two are cut from blocks by flat planes, as ice splits, and carry the waterline of an earlier
# day, aslant since they tipped over. Each is a node of its own whose origin is in the middle of it on the waterline, and
# whole under the water, where the ice is glassy and deep blue, so that one can roll over and show a new face.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit import export, start
from kit.highlands.stone import bumps, chance, crag, drift, put
from kit.house import House, toned
from kit.works.base import bake_shade

SNOW, RIME, PALE = '#eef3f4', '#d5e4ea', '#b3d0dc'
AQUA, BLUE, DEEP, GLASSY = '#8fbccd', '#4a90b4', '#17587f', '#2b739a'
ASH, GREY = '#596165', '#8d989d'

FLOE = [(-1.9, 1.6, 1.1, 0.2, 0.0), (-1.4, 3.2, 2.1, 0.1, 0.0), (-0.6, 3.9, 2.6, 0.0, 0.0), (-0.18, 3.7, 2.45, 0.0, 0.0), (0.1, 3.6, 2.35, 0.0, 0.0), (0.42, 3.75, 2.45, 0.0, 0.0), (0.66, 3.5, 2.2, 0.0, 0.0), (0.78, 2.6, 1.5, 0.0, 0.0), (0.72, 1.3, 0.75, 0.0, 0.0)]


def split(ring, point, normal):
    """A flat `ring` of corners cut by a plane: what lies behind it and what lies before it, each a ring or empty."""
    behind, before = [], []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        da, db = (a - point).dot(normal), (b - point).dot(normal)
        if da <= 1e-7:
            behind.append(a)
        if da >= -1e-7:
            before.append(a)
        if da * db < 0 and min(abs(da), abs(db)) > 1e-7:
            at = a + (b - a) * (da / (da - db))
            behind.append(at)
            before.append(at)
    return (behind if len(behind) > 2 else []), (before if len(before) > 2 else [])


def block(low, high, cuts):
    """What is left of the box from `low` to `high` once everything before each of `cuts`, (a point on it, the way it faces), has split off."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    v = [Vector((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    faces = [[v[i] for i in ring] for ring in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]
    for point, normal in cuts:
        point, normal = Vector(point), Vector(normal).normalized()
        kept, rim = [], []
        for ring in faces:
            behind, _ = split(ring, point, normal)
            if behind:
                kept.append(behind)
                rim += [at for at in behind if abs((at - point).dot(normal)) < 1e-5]
        if len(rim) > 2:
            # The new face closes what the plane has opened.
            middle = sum(rim, Vector()) / len(rim)
            side = normal.orthogonal().normalized()
            up = normal.cross(side)
            rim.sort(key=lambda at: math.atan2((at - middle).dot(up), (at - middle).dot(side)))
            ring = [at for i, at in enumerate(rim) if (at - rim[i - 1]).length > 1e-4]
            if len(ring) > 2:
                kept.append(ring)
        faces = kept
    return faces


def sheared(name, x, blocks, salt, old, ash=()):
    """A piece made of `blocks` that run into each other, each as block() takes it. `old` is a point on its former waterline and
    the way that faced up; `ash` are its layers of ash, each (from, to) over that line."""
    house = House()
    at, up = Vector(old[0]), Vector(old[1]).normalized()
    planes = [(Vector((0, -0.3, 0)), Vector((0, 1, 0))), (Vector((0, 0.16, 0)), Vector((0, 1, 0))), (at, up), (at + up * 0.14, up)]
    planes += [(at + up * height, up) for layer in ash for height in layer]

    def worn(point):
        # The water has eaten a groove all round it where it laps, and one where it used to.
        narrow = 1 - 0.09 * math.exp(-((point.y + 0.05) / 0.22) ** 2) - 0.05 * math.exp(-(((point - at).dot(up) - 0.06) / 0.2) ** 2)
        rough = 0.05 * drift(point.x * 2.1, point.y * 2.4, point.z * 2.1, salt)
        return Vector((point.x * narrow + rough, point.y, point.z * narrow - rough))

    for b, (low, high, cuts) in enumerate(blocks):
        faces = []
        centre = (Vector(low) + Vector(high)) / 2
        for f, face in enumerate(block(low, high, cuts)):
            normal = sum(((face[i] - face[0]).cross(face[i + 1] - face[0]) for i in range(1, len(face) - 1)), Vector())
            if normal.dot(sum(face, Vector()) / len(face) - centre) < 0:
                face, normal = face[::-1], -normal
            normal.normalize()
            pieces = [face]
            for plane in planes:
                pieces = [part for ring in pieces for part in split(ring, *plane) if part]
            for ring in pieces:
                middle = sum(ring, Vector()) / len(ring)
                height = (middle - at).dot(up)
                own = chance(b, f, salt)
                if middle.y < -0.3:
                    tone = toned(DEEP if own < 0.55 else GLASSY, 0.85 + 0.3 * own)
                elif middle.y < 0.16:
                    tone = BLUE
                elif any(low_ < height < high_ for low_, high_ in ash):
                    tone = ASH if own < 0.6 else GREY
                elif 0 < height < 0.14:
                    tone = PALE
                elif normal.y > 0.55:
                    tone = SNOW
                elif height < 0:
                    # Smooth and blue, as it was under the water then.
                    tone = toned(AQUA, 0.9 + 0.25 * own)
                else:
                    tone = (PALE, RIME, SNOW, RIME)[int(own * 3.99)]
                faces.append(([worn(point) for point in ring], tone))
        house.solid(faces)
    return put(house, name, (x, 0, 0))


# A tower that leans to the left with its foot far under the water, a lesser one to the right, and the arch between them.
ARCH = [
    ((-3.3, -4.2, -1.7), (3.1, -0.12, 1.6), [((-2.6, -2.4, 0), (-1, -0.75, 0.1)), ((2.4, -1.8, 0), (1, -0.9, -0.15)), ((0, -2.2, 1.2), (0.1, -0.7, 1)), ((0, -2.0, -1.3), (-0.2, -0.8, -1)), ((2.4, 0, 1.1), (0.8, 0.1, 0.9)), ((-2.6, 0, -1.2), (-0.7, 0, -1))]),
    ((-3.6, -1.4, -1.5), (-0.4, 4.6, 1.4), [((-1.0, 1.0, 0), (1, 0.34, 0.12)), ((-3.0, 0.4, 0), (-1, -0.32, 0.25)), ((-2.4, 3.7, 0), (0.55, 1, 0.3)), ((-2.0, 1.4, 0.95), (0.12, 0.3, 1)), ((-2.0, 1.6, -0.9), (-0.25, 0.36, -1)), ((-3.1, 3.2, 0), (-1, 0.75, -0.5))]),
    ((0.9, -1.4, -1.2), (3.0, 3.0, 1.15), [((2.45, 0.6, 0), (1, 0.28, -0.2)), ((1.25, 0.4, 0), (-1, 0.06, 0.1)), ((1.9, 2.05, 0), (0.5, 1, -0.25)), ((1.9, 1.0, 0.75), (0.2, 0.25, 1)), ((1.9, 0.9, -0.8), (0.1, 0.3, -1))]),
    ((-1.9, 0.5, -1.1), (2.4, 3.9, 1.05), [((0.2, 2.75, 0), (0.5, 1, 0.16)), ((0.9, 2.3, 0), (0.12, 1, -0.2)), ((0.15, 1.42, 0), (-0.1, -1, 0.1)), ((0, 2.0, 0.8), (0.14, 0.34, 1)), ((0, 2.0, -0.85), (0, 0.4, -1)), ((-0.6, 1.3, 0), (-0.95, -1, 0)), ((1.0, 1.4, 0), (0.8, -1, 0.2))]),
]
# A great flat-topped block tipped over to one side, one wall sheared clean, and a spike of it left standing past a notch.
BROKEN = [
    ((-3.2, -3.1, -2.3), (3.2, -0.1, 2.2), [((-2.5, -1.7, 0), (-1, -0.8, 0.2)), ((2.5, -1.4, 0), (1, -1.0, 0.1)), ((0, -1.8, 1.7), (0.2, -0.8, 1)), ((0, -1.6, -1.8), (0, -0.9, -1)), ((2.4, 0, -1.5), (0.8, 0, -1)), ((-2.5, 0, 1.6), (-0.9, 0, 1))]),
    ((-3.1, -1.2, -2.1), (1.4, 3.2, 1.9), [((-0.8, 1.75, 0), (-0.34, 1, 0.1)), ((-2.6, 0.2, 0), (-1, 0.1, 0.32)), ((0.85, 0.6, 0), (1, 0.1, 0.42)), ((-1.0, 0.6, 1.5), (-0.05, 0.05, 1)), ((-1.0, 0.8, -1.55), (0.3, 0.42, -1)), ((-2.3, 0.6, -1.3), (-1, 0.3, -1))]),
    ((0.7, -1.2, -1.7), (3.1, 3.6, 1.2), [((2.3, 0.7, 0), (1, 0.42, 0.1)), ((1.3, 0.5, 0), (-1, 0.3, -0.35)), ((1.8, 1.2, 0.5), (0.1, 0.36, 1)), ((1.8, 1.0, -1.0), (-0.1, 0.5, -1)), ((1.8, 2.6, 0), (-0.8, 1, 0.3))]),
]


def ice(name, x, table, levels, sides, salt, ash=(), tilt=0.0, dents=(), square=2.3, far=False):
    """One piece as a node called `name`, `x` along from the middle. `ash` are its black layers, each (from, to) up it: they lay
    level when they fell, and the piece has since tipped over by `tilt` degrees."""
    house = House()
    tipped = Matrix.Rotation(math.radians(tilt), 3, 'Z')

    def push(at, turn):
        s, c = math.sin(math.radians(turn)), math.cos(math.radians(turn))
        # Melting scoops ice into shallow bowls with sharp edges between them.
        scoop = -abs(math.sin(turn * math.pi / 180 * 2.5 + at.y * 0.9 + salt)) * 0.24 + 0.2 * drift(at.x, at.y * 1.3, at.z, salt)
        out = scoop * min(1.0, math.hypot(at.x, at.z) * 0.36) * (0.5 if far else 1.0)
        lift = 0.0 if ash or -0.6 < at.y < 0.3 else 0.12 * drift(at.z * 1.4, at.x, at.y, salt)
        return tipped @ Vector((at.x + s * out, at.y + lift + bumps(Vector((at.x, at.z, 0)), dents) * (at.y > 0.5), at.z + c * out))

    def tone(middle, normal):
        x, y, z = middle
        layer = (tipped.transposed() @ middle).y
        slow = drift(x * 0.8, y * 0.9, z * 0.8, salt) + 0.3 * (chance(round(x * 5), round(y * 5), round(z * 5), salt) - 0.5)
        if any(low < layer < high for low, high in ash) and slow > -0.5 and y > -1.2:
            return ASH if slow > -0.1 else GREY
        if y < -0.3:
            return DEEP if slow < 0.0 else GLASSY if slow < 0.42 else BLUE
        if y < 0.16:
            return BLUE if slow < 0.1 else AQUA
        if normal.y > 0.5:
            return SNOW
        light = y * 0.2 + normal.y * 0.8 + 0.4 * slow
        return AQUA if light < 0.05 else PALE if light < 0.4 else RIME if light < 0.8 else SNOW

    crag(house, table, levels, [360 * (i + 0.3 * chance(i, salt)) / sides for i in range(sides)], tone, push, 34, square)
    return put(house, name, (x, 0, 0))


LEVELS = [-1.9, -1.55, -1.0, -0.5, -0.2, 0.05, 0.24, 0.31, 0.52, 0.68, 0.78]


def plain(name, x, blocks, salt):
    """The same for far away: its blocks above the water without their waterlines, and what is under it as one."""
    house = House()
    for low, high, cuts in blocks:
        faces = block(low, high, cuts)
        centre = (Vector(low) + Vector(high)) / 2
        house.solid([(ring, DEEP if centre.y < -0.5 else SNOW if (ring[1] - ring[0]).cross(ring[2] - ring[0]).normalized().y ** 2 > 0.4 else RIME if chance(i, salt) > 0.4 else PALE) for i, ring in enumerate(faces)])
    return put(house, name, (x, 0, 0))


start()
nodes, far = [], []
for name, x, blocks, salt, old, ash in (('fin', 0.0, ARCH, 0.8, ((0, 0.85, 0), (-0.3, 1, 0.12)), ()), ('wedge', 9.0, BROKEN, 3.4, ((0, 0.62, 0), (0.24, 1, -0.1)), ((0.66, 0.84), (1.0, 1.07)))):
    nodes.append(sheared(name, x, blocks, salt, old, ash))
    far.append(plain('far.' + name, x, blocks, salt))
nodes.append(ice('floe', -10.0, FLOE, LEVELS, 20, 6.2, ((0.24, 0.31),), 3, ((0.3, 0.1, 1.7, 0.9, -0.24),)))
far.append(ice('far.floe', -10.0, FLOE, LEVELS[::3] + LEVELS[-1:], 8, 6.2, (), 3, far=True))
for node in nodes + far:
    bake_shade([node], floor=False, reach=0.8, darkest=0.72)
export('prop', __file__)
