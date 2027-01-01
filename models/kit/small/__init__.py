"""What the small animals share: spines, the two eyes of a face, and a stork of any colour (see stork.py here)."""
import math

from mathutils import Vector

from ..forms import Shape


def eyes(shape, at, size, slot, sides=6, rings=3):
    """A pair of eyes, the right one at `at`, `size` its half-sizes across, along and up."""
    return shape.add(Shape().ball(at, size, sides=sides, rings=rings, slot=slot).mirror())


def spines(shape, places, long, wide, slots):
    """Sets a spine at each of `places`, each its foot, the way it leans and a number from 0 to 1 that makes it its own: a thin
    three-sided point `long` metres long and `wide` across its foot, which is sunk a little. `slots` are the colours they take in turn."""
    for k, (foot, way, own) in enumerate(places):
        way = Vector(way).normalized()
        side = way.cross(Vector((0, 0, 1)) if abs(way.z) < 0.9 else Vector((0, 1, 0))).normalized()
        up = side.cross(way)
        foot = Vector(foot) - way * long * 0.12
        base = len(shape.points)
        turn = own * 2.1
        for corner in range(3):
            a = turn + corner * 2 * math.pi / 3
            shape.points.append(foot + (side * math.cos(a) + up * math.sin(a)) * wide * 0.58)
        shape.points.append(foot + way * long * (0.86 + 0.28 * own))
        one, two, three, tip = range(base, base + 4)
        faces = [(one, three, two), (one, two, tip), (two, three, tip), (three, one, tip)]
        p = shape.points
        volume = sum(p[a].dot(p[b].cross(p[c])) for a, b, c in faces)
        for face in faces:
            shape.faces.append(face if volume > 0 else face[::-1])
            shape.slots.append(slots[k % len(slots)])
    return shape


def scattered(count):
    """`count` directions spread evenly over a ball, as (x, y, z, own), `own` a number from 0 to 1 that is each one's own."""
    golden = math.pi * (3 - math.sqrt(5))
    for k in range(count):
        z = 1 - 2 * (k + 0.5) / count
        r = math.sqrt(1 - z * z)
        yield r * math.cos(k * golden), r * math.sin(k * golden), z, (math.sin((k + 1) * 78.233) * 43758.5453) % 1


def flyer(file, colours, build, *, shoulder, wrist, origins, parents=None, reach=0.2):
    """Writes the model of a bird that flies and sits with one set of parts. `build(coarse)` gives its shapes by their names, its right
    wing in two, `wing.r` from the `shoulder` to the `wrist` and `hand.r` from there to the tip (see wing_pair in ../swamp/birds.py),
    and the left one is made from those. `origins` is where its other parts turn. None of it stands on the ground."""
    from ..animal import assemble
    from ..swamp.birds import left

    def both(coarse):
        shapes = build(coarse)
        for name in ('wing', 'hand'):
            shapes[f'{name}.l'] = Shape(coarse).add(shapes[f'{name}.r']).mirror_only()
        return shapes

    names = ['body', *origins, 'wing.r', 'wing.l', 'hand.r', 'hand.l']
    assemble(file, colours, both, kind='alone', parents={'hand.r': 'wing.r', 'hand.l': 'wing.l', **(parents or {})},
             origins={**origins, 'wing.r': shoulder, 'wing.l': left(shoulder), 'hand.r': wrist, 'hand.l': left(wrist)},
             shade={name: dict(reach=reach, floor=False) for name in names})


def stood_up(shape, pivot, turn):
    """`shape` turned by `turn` about the line across it through `pivot` (y, z): its back end goes up for a positive one."""
    y, z = pivot
    c, s = math.cos(turn), math.sin(turn)
    shape.points[:] = [Vector((p.x, y + (p.y - y) * c + (p.z - z) * s, z - (p.y - y) * s + (p.z - z) * c)) for p in shape.points]
    return shape
