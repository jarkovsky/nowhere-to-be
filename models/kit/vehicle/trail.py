"""What the two square little four-by-fours share: a roof drawn as a row of sections, rubber round
a window, the plate of black that a face is set in, and a wheel with a fine cross-country tread.
"""
import math

import bmesh
from mathutils import Vector

from .body import groove, grown, window
from .solids import FRONT, closed, copy, cut, ink, join, mirrored, paint, prism, rounded, shrink, sweep, turn
from .wheel import RUBBER, TREAD, facing_left, spoked_rim, steel_rim, wheel

__all__ = ['country_spare', 'country_tyre', 'country_wheels', 'frame', 'hull', 'lying', 'rectangle', 'seams', 'surround']


def rectangle(middle, size, radius=0.0):
    """The corners of a rectangle on a plane, rounded by `radius`."""
    (a, b), (w, h) = middle, size
    return [(a - w / 2, b - h / 2, radius), (a + w / 2, b - h / 2, radius), (a + w / 2, b + h / 2, radius), (a - w / 2, b + h / 2, radius)]


def hull(stations, foot, curve, colour, lip=0.022):
    """A roof as a row of sections across the vehicle, nose to tail. Each station is (y, half
    width, height over the gutter), or (y, half, height, foot) where the gutter itself rises or
    falls; `curve` is the section's shape, (across, up) pairs from the edge to the middle, both
    from 0 to 1; `foot` is the height of the gutter's underside and `lip` how deep the gutter is."""
    rings = []
    for y, half, high, *low in stations:
        base = low[0] if low else foot
        right = [(half * u, base + lip + high * v) for u, v in curve]
        left = [(-x, z) for x, z in reversed(right) if x > 1e-6]
        rings.append([Vector((x, y, z)) for x, z in [(half, base), *right, *left, (-half, base)]])
    return sweep(rings, colour)


def lying(solid, outline, frame, origin, depth, proud, colour, both=True, steps=3):
    """A piece of a solid's own skin standing `proud` of it, as a window or a plate that follows a
    curved panel: what of the solid lies behind `outline`, drawn on the plane given by `frame` and
    `origin`, to `depth` behind that plane."""
    piece = copy(solid)
    cutter = prism(rounded(outline, steps), -depth, 0.5, colour, frame, origin)
    cut(piece, mirrored(cutter) if both else cutter, operation='INTERSECT')
    return shrink(paint(piece, colour), -proud)


def surround(outline, frame, origin, by, proud, colour, both=True, steps=3, sunk=0.012):
    """The rubber round a window: a flat ring `by` wide lying round `outline`, `proud` of the plane."""
    inner = rounded(outline, steps)
    outer = rounded([(a, b, (r[0] if r else 0) + by) for a, b, *r in _corners(outline, by)], steps)
    across, up, out = frame
    origin = Vector(origin)
    rings = []
    for (a, b), (c, d) in zip(inner, outer):
        rings.append([origin + across * p + up * q + out * h for p, q, h in ((a, b, -sunk), (a, b, proud), (c, d, proud), (c, d, -sunk))])
    solid = sweep(rings, colour, loop=True)
    return mirrored(solid) if both else solid


def _corners(outline, by):
    """A convex outline of (a, b, radius) corners moved outwards by `by`."""
    return [(*at, *point[2:]) for at, point in zip(grown(outline, by), outline)]


def seams(solid, lines, frame, origin, both=True, width=0.012, depth=0.012):
    """Several grooves cut into one plane of a solid, as one cut."""
    for points in lines:
        groove(solid, rounded(points, 2, loop=False), frame, origin, width=width, depth=depth, both=both)
    return solid


def frame(solid, outline, depth, colour, y, facing=1):
    """A plate let into an upright face across the vehicle at `y`, `depth` deep."""
    way = 1 if facing > 0 else -1
    return window(solid, outline, (FRONT[0], FRONT[1], FRONT[2] * way), (0, y, 0), depth, both=False, colour=colour)


def country_tyre(radius, width, rim, blocks=18, bite=0.02, edge='#282c2e'):
    """A tyre for tracks and fields: a flat tread of `blocks` blocks each way round, told apart by
    their tint, whose shoulders are notched by `bite` between them, on a smooth round side. Its
    back, out of sight, is plainer."""
    solid = bmesh.new()
    fine, plain = blocks * 2, blocks
    half = width / 2

    def ring(x, r, count, other=None):
        turns = [2 * math.pi * k / count - math.pi / 2 for k in range(count)]
        places = [(x, r) if other is None or k % 2 == 0 else other for k in range(count)]
        return [solid.verts.new((at, away * math.cos(a), away * math.sin(a))) for a, (at, away) in zip(turns, places)]

    def band(a, b):
        faces = []
        if len(a) == len(b):
            return [solid.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k])) for k in range(len(a))]
        for k in range(len(a)):  # from a plain ring to a fine one
            n, i = (k + 1) % len(a), 2 * k
            faces.append(solid.faces.new((a[k], b[i + 1], b[i])))
            faces.append(solid.faces.new((a[k], a[n], b[(i + 2) % len(b)], b[i + 1])))
        return faces

    # From the bead at the back, over the tread and down the face to the bead at the front.
    foot = rim + (radius - rim) * 0.62
    tread = half - 0.035
    bead_in = ring(-(half - 0.035), rim, plain)
    low_in = ring(-(half - 0.004), radius - 0.05, fine)
    top_in = ring(-tread, radius, fine, (-(tread - bite), radius - 0.005))
    top_out = ring(tread, radius, fine, (tread - bite, radius - 0.005))
    low_out = ring(half - 0.004, radius - 0.05, fine)
    belly = ring(half, foot, plain)
    bead_out = ring(half - 0.03, rim, plain)
    band(bead_out, bead_in)
    band(bead_in, low_in)
    inner, flat, outer = band(low_in, top_in), band(top_in, top_out), band(low_out, top_out)
    band(belly, low_out)
    band(belly, bead_out)
    closed(solid, RUBBER)
    for faces in (inner, flat, outer):
        for k, face in enumerate(faces):
            face.material_index = ink(TREAD if k % 2 else edge)
    return solid


def _wheel(radius, width, rim, rim_like, far, hub='#3d4346'):
    like = dict(rim_like)
    style, blocks = like.pop('style', 'steel'), like.pop('blocks', 18)
    if far:
        return wheel(radius, width, rim, rim_like=dict(style='steel', colour=like['colour']), plain=True)
    middle = {'steel': steel_rim, 'spoked': spoked_rim}[style](rim, width, **like)
    # The hub in the middle of the disc is bare metal.
    size = like.get('hub', 0.1) + 1e-3
    for face in middle.faces:
        if all(math.hypot(v.co.y, v.co.z) < size and v.co.x > 0 for v in face.verts):
            face.material_index = ink(hub)
    return join(country_tyre(radius, width, rim, blocks), middle)


def country_wheels(m, axles, x, radius, width, rim, rim_like):
    """Stands the four wheels, as `fit_wheels` does, on tyres for tracks and fields. `rim_like` is what
    `steel_rim` or `spoked_rim` takes, with the `style` of the two and the tyre's `blocks`."""
    for index, (letter, y) in enumerate(axles):
        for side, sign in (('r', 1), ('l', -1)):
            name, at = 'wheel.%s%s' % (letter, side), (sign * x, y, radius)
            if index and not m.far:
                m.stand(name, None, at, like='wheel.%s%s' % (axles[0][0], side))
                continue
            solid = _wheel(radius, width, rim, rim_like, m.far)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)


def country_spare(m, at, radius, width, rim, rim_like):
    """The same wheel hung on the back, its face to the rear and its middle `at`."""
    m.stand('wheel.spare', turn(_wheel(radius, width, rim, rim_like, m.far), 'Z', -90), at)
