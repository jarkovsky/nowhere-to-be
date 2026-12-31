"""The shapes a person is made of: rings stacked one over another and skinned, as a potter's
coils are, and closed at both ends.

A torso, a limb, a head, a hat and a skirt are all the same thing here: a list of rings, each a
handful of points round a level section, with a skin drawn from each ring to the next. A ring is
given by its height, its half-width and how far it reaches forward and back of its middle:

    shape = Shape()
    skin(shape, [ring(1.04, 0.13, 0.10, 0.09), ring(1.28, 0.165, 0.125, 0.11), ring(1.40, 0.2, 0.1)],
         end=(0, 0, 1.47))

Everything is in model space: Z up, the person's front towards +Y, their right side towards +X.
A limb that carries another on a joint ends in half a ball about that joint (`ball`), so that
no gap opens between the two however far the joint is bent; the end that is always inside
another part is closed with a plain point.
"""
import math

from mathutils import Vector

from ..forms import Shape


def ring(z, w, front=None, back=None, x=0.0, y=0.0, n=2.0, sides=8, turn=0.5):
    """The points of a level ring at height `z` about (`x`, `y`): `w` to either side, `front`
    ahead of its middle and `back` behind it (`front` as `w` and `back` as `front` unless given).
    `n` is how square it is: 2 an ellipse, 3 and more a rounded box. With a `turn` of a half it
    has a flat face to the front, the back and each side; with none, a corner."""
    front = w if front is None else front
    back = front if back is None else back
    power = 2.0 / n
    points = []
    for k in range(sides):
        angle = 2 * math.pi * (k + turn) / sides
        s, c = math.sin(angle), math.cos(angle)
        across = w * math.copysign(abs(s) ** power, s)
        along = (front if c >= 0 else back) * math.copysign(abs(c) ** power, c)
        points.append(Vector((x + across, y + along, z)))
    return points


def middle(points):
    """The middle of a ring."""
    return sum(points, Vector()) / len(points)


def grown(points, by, lift=0.0):
    """A ring `by` metres larger all round, measured from its middle, and `lift` higher."""
    centre = middle(points)
    made = []
    for point in points:
        out = Vector((point.x - centre.x, point.y - centre.y, 0))
        length = out.length
        step = out * ((length + by) / length) if length > 1e-9 else out
        made.append(Vector((centre.x + step.x, centre.y + step.y, point.z + lift)))
    return made


def shrunk(points, to, toward):
    """A ring `to` times the size about its middle, moved by `toward`."""
    centre = middle(points)
    return [centre + (point - centre) * to + Vector(toward) for point in points]


def ball(points, way, length):
    """What rounds a ring off into half a ball `length` long along `way`: one smaller ring on
    the way out, and the pole. Returns (ring, pole)."""
    way = Vector(way).normalized()
    return shrunk(points, 0.72, way * length * 0.64), middle(points) + way * length


def skin(shape, rings, slot=0, start=None, end=None):
    """Draws a closed solid through `rings`, lists of the same number of points, into `shape`.
    `start` and `end` close it: None with a flat face, a point with faces drawn to that point.
    `slot` is the colour slot of its faces, or a function of (which ring a face follows, which
    side of the ring it is on, its middle point) that gives the slot; the faces that close the
    start and the end follow ring -1 and ring len(rings) - 1."""
    sides = len(rings[0])
    base = len(shape.points)
    for points in rings:
        if len(points) != sides:
            raise ValueError('every ring of a skin has the same number of points')
        shape.points.extend(Vector(point) for point in points)
    first = Vector(start) if start is not None else middle(rings[0])
    last = Vector(end) if end is not None else middle(rings[-1])
    shape.points.extend([first, last])
    low, high = base + len(rings) * sides, base + len(rings) * sides + 1
    faces = []
    for k in range(sides):
        n = (k + 1) % sides
        faces.append(((low, base + n, base + k), -1, k))
        top = base + (len(rings) - 1) * sides
        faces.append(((high, top + k, top + n), len(rings) - 1, k))
    for r in range(len(rings) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            a, b = base + r * sides + k, base + r * sides + n
            d, c = a + sides, b + sides
            if (shape.points[a] - shape.points[c]).length <= (shape.points[b] - shape.points[d]).length:
                faces += [((a, b, c), r, k), ((a, c, d), r, k)]
            else:
                faces += [((a, b, d), r, k), ((b, c, d), r, k)]
    # Faces out: a solid's volume, summed from its faces, is positive when they face outward.
    volume = sum(shape.points[a].dot(shape.points[b].cross(shape.points[c])) for (a, b, c), _, _ in faces)
    for corners, r, k in faces:
        corners = corners if volume > 0 else corners[::-1]
        if (shape.points[corners[1]] - shape.points[corners[0]]).cross(
                shape.points[corners[2]] - shape.points[corners[0]]).length < 1e-12:
            continue
        if callable(slot):
            centre = (shape.points[corners[0]] + shape.points[corners[1]] + shape.points[corners[2]]) / 3
            chosen = slot(r, k, centre)
        else:
            chosen = slot
        shape.faces.append(corners)
        shape.slots.append(chosen)
    return shape


def mark(shape, base, which, sides, how='crisp'):
    """Says how the edges round one ring of a skin are to be lit, whatever the angle its faces
    meet at there: `base` is how many points the shape had before that skin was drawn, `which`
    the ring, counted from 0. 'crisp' keeps the edge, as where a sleeve ends; 'soft' rounds it,
    as over a shoulder."""
    edges = getattr(shape, how, None)
    if edges is None:
        edges = set()
        setattr(shape, how, edges)
    start = base + which * sides
    edges.update(frozenset((start + k, start + (k + 1) % sides)) for k in range(sides))
    return shape


def limb(shape, rings, slot=0, top=None, foot=None, tip=None, peak=None):
    """A limb through `rings`, listed from the top down. `top` and `foot` are how long the half
    ball at that end is, for an end that turns in a joint and is seen all round, as a knee is
    when it bends; `peak` closes the top with a plain point that far above it, for an end that
    is always inside what carries it; `tip` closes the foot with a plain point that far below
    it; without any of them an end is cut flat. Where the limb's wall ends the edge is kept
    crisp, so that the wall is lit as the straight tube it is and two limbs in line look like
    one."""
    rings = list(rings)
    sides = len(rings[0])
    base = len(shape.points)
    start = end = None
    if top:
        extra, start = ball(rings[0], (0, 0, 1), top)
        rings.insert(0, extra)
    elif peak:
        start = middle(rings[0]) + Vector((0, 0, peak))
    if foot:
        extra, end = ball(rings[-1], (0, 0, -1), foot)
        rings.append(extra)
    elif tip:
        end = middle(rings[-1]) + Vector((0, 0, -tip))
    skin(shape, rings, slot, start, end)
    mark(shape, base, 1 if top else 0, sides)
    mark(shape, base, len(rings) - (2 if foot else 1), sides)
    return shape


def strap(shape, path, width, thick=0.012, slot=0):
    """A flat band `width` wide and `thick` deep that runs through the points of `path`, each
    given with the way its face looks there, as (point, outward): a brace over a shoulder, the
    strap of a rucksack. Its ends are cut square."""
    rings = []
    for i, (point, outward) in enumerate(path):
        point, outward = Vector(point), Vector(outward).normalized()
        ahead = Vector(path[min(i + 1, len(path) - 1)][0]) - Vector(path[max(i - 1, 0)][0])
        side = ahead.cross(outward)
        side = side.normalized() if side.length > 1e-9 else Vector((1, 0, 0))
        half = side * width / 2
        rings.append([point - half, point - half + outward * thick, point + half + outward * thick, point + half])
    return skin(shape, rings, slot)


def box(shape, low, high, slot=0, taper=1.0):
    """A plain block between two corners, its top `taper` times as wide and deep as its foot."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    foot = [Vector((x0, y1, z0)), Vector((x1, y1, z0)), Vector((x1, y0, z0)), Vector((x0, y0, z0))]
    top = [Vector((cx + (p.x - cx) * taper, cy + (p.y - cy) * taper, z1)) for p in foot]
    return skin(shape, [foot, top], slot)


__all__ = ['Shape', 'ball', 'box', 'grown', 'limb', 'mark', 'middle', 'ring', 'shrunk', 'skin', 'strap']
