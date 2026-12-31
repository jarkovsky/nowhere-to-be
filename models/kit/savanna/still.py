"""What does not move: things put together from solids, each with its edges as sharp as it is told.

    thing = still()
    thing.set(shape, colours, 0, crease=30)      # see Beast.set
    thing.finish(__file__, 'machine')

and the few shapes that are easier said here than with the tubes of forms.py: boxes, rods and sheets."""
import numpy
from mathutils import Matrix, Vector

from ..forms import Shape, at
from ..scene import start
from .beast import Beast


def still():
    """An empty thing with no joints. Empties Blender first."""
    start()
    return Beast({'body': (None, (0, 0, 0))}, [])


def solid(rings, slot=0):
    """A closed solid skinned over `rings` of points, all with as many: its ends are flat, and fanned from their middles."""
    shape, wide = Shape(), len(rings[0])
    shape.points = [Vector(p) for ring in rings for p in ring]
    faces = []
    for r in range(len(rings) - 1):
        for k in range(wide):
            a, b = r * wide + k, r * wide + (k + 1) % wide
            faces += [(a, b, b + wide), (a, b + wide, a + wide)]
    for first in (0, (len(rings) - 1) * wide):
        shape.points.append(sum((shape.points[first + k] for k in range(wide)), Vector()) / wide)
        for k in range(wide):
            pair = (first + (k + 1) % wide, first + k)
            faces.append((len(shape.points) - 1, *(pair if first == 0 else pair[::-1])))
    volume = sum(shape.points[a].dot(shape.points[b].cross(shape.points[c])) for a, b, c in faces)
    shape.faces = [f if volume > 0 else f[::-1] for f in faces]
    shape.slots = [slot] * len(faces)
    return shape


def box(low, high, slot=0, turn=None):
    """A block between two corners, turned by the matrix `turn` about its middle."""
    low, high = Vector(low), Vector(high)
    middle = (low + high) / 2
    made = solid([[(low.x, low.y, z), (high.x, low.y, z), (high.x, high.y, z), (low.x, high.y, z)] for z in (low.z, high.z)], slot)
    if turn:
        made.points = [middle + turn @ (p - middle) for p in made.points]
    return made


def rod(a, b, thick, end=None, sides=6, slot=0):
    """A round bar from `a` to `b`, `thick` at one end and `end` at the other."""
    way = Vector(b) - Vector(a)
    side = (0, 1, 0) if abs(way.normalized().x) > 0.8 else (1, 0, 0)
    return Shape().tube([at(a[1], a[2], thick, x=a[0]), at(b[1], b[2], thick if end is None else end, x=b[0])], sides=sides, side=side, start='flat', end='flat', slot=slot)


def sheet(outline, out, slot=0):
    """The flat `outline` made as thick as the vector `out`, half to each side."""
    half = Vector(out) / 2
    return solid([[Vector(p) - half for p in outline], [Vector(p) + half for p in outline]], slot)


def turned(shape, degrees, about=(0, 0, 0), axis='X'):
    """The shape turned about an axis through a place."""
    turn = Matrix.Rotation(numpy.radians(degrees), 3, axis)
    about = Vector(about)
    shape.points = [about + turn @ (p - about) for p in shape.points]
    return shape
