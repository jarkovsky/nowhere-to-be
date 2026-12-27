"""What buildings are put together from, on top of the solids of a vehicle: walls with openings in
them, sheets with ribs, frames round their glass, gutters and pipes, and the way from there to a file.

A building stands once and is part of the mesh of the place it stands in, so it has no far shape.
Its front looks along +Y, and most of it is in three nodes:

    walls   everything that has a colour of its own
    glass   the panes, which are clear: what is behind them is built
    glow    what lights up at night: lamps, and the back of a room seen through its window

    def build(b):
        b.add('walls', block((-2, 2), (-1, 1), (0, 3), WHITE, soft=0.03))

    raise_up(build, __file__)
"""
import os
import time

from mathutils import Matrix, Vector

import bmesh

from ..export import export
from ..scene import add_copy, add_point, start
from .model import LOW, Model, _hung, _looks, _node, _ordered, _shade, _tree
from .solids import (
    ABOVE,
    FRONT,
    PALETTE,
    box,
    closed,
    crisp,
    cut,
    ink,
    join,
    pipe,
    prism,
    soften,
)

__all__ = [
    'SOFT', 'block', 'downpipe', 'framed', 'gutter', 'holed', 'raise_up', 'ribs', 'ring', 'slab', 'twins', 'upright_edges',
]

#: Edges cut off by one face shade as round when creases are only those sharper than this.
SOFT = 50


def upright_edges(edge):
    """Whether an edge stands upright."""
    return abs((edge.verts[1].co - edge.verts[0].co).normalized().z) > 0.9


def block(x, y, z, colour, soft=0.0, where=None):
    """A box between two places along each axis, its edges (those `where` accepts) cut off by `soft`."""
    solid = box(
        (x[1] - x[0], y[1] - y[0], z[1] - z[0]),
        ((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2),
        colour,
    )
    return soften(solid, soft, segments=1, where=where) if soft else solid


def slab(outline, z, colour, soft=0.0, where=None):
    """A flat piece with the outline given from above, between two heights."""
    solid = prism(outline, z[0], z[1], colour, ABOVE)
    return soften(solid, soft, segments=1, where=where) if soft else solid


def holed(outline, low, high, holes, colour, inside=None, frame=FRONT, soft=0.0):
    """A wall with openings: `outline` pushed through from `low` to `high`, each of `holes`
    (a0, a1, b0, b1) cut right through it, their edges in the colour `inside`."""
    solid = prism(outline, low, high, colour, frame)
    if soft:
        soften(solid, soft, segments=1)
    for a0, a1, b0, b1 in holes:
        tool = prism([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], low - 0.1, high + 0.1, inside or colour, frame)
        cut(solid, tool)
    return solid


def ring(outer, inner, low, high, colour, frame=FRONT):
    """What is between two outlines of as many points each, pushed through from `low` to `high`."""
    across, up, through = frame
    solid = bmesh.new()
    corners = [
        [solid.verts.new(across * a + up * b + through * d) for a, b in outline]
        for outline, d in ((outer, low), (outer, high), (inner, high), (inner, low))
    ]
    count = len(outer)
    for one, other in zip(corners, corners[1:] + corners[:1]):
        for k in range(count):
            n = (k + 1) % count
            solid.faces.new((one[k], one[n], other[n], other[k]))
    return closed(solid, colour)


def framed(b, a, z, at, colour, width=0.08, depth=0.1, proud=0.03, bars=(), rails=(), glass='#5d7f8c', frame=FRONT, facing=1, part='walls', bar=0.05):
    """A window or a glass front: a frame from a[0] to a[1] across and z[0] to z[1] up in a wall whose
    face is at `at` and looks the way `facing` says, standing `proud` of it, with uprights at `bars`
    and rails at `rails`, and one pane behind them. `glass` is None for an opening without a pane."""
    out, back = at + facing * proud, at + facing * (proud - depth)
    low, high = min(out, back), max(out, back)
    (a0, a1), (z0, z1) = a, z
    outer = [(a0, z0), (a1, z0), (a1, z1), (a0, z1)]
    inner = [(a0 + width, z0 + width), (a1 - width, z0 + width), (a1 - width, z1 - width), (a0 + width, z1 - width)]
    b.add(part, ring(outer, inner, low, high, colour, frame))
    inset = 0.012
    for c in bars:
        b.add(part, _bar(frame, (c - bar / 2, c + bar / 2), (z0 + width, z1 - width), (low + inset, high - inset), colour))
    for c in rails:
        b.add(part, _bar(frame, (a0 + width, a1 - width), (c - bar / 2, c + bar / 2), (low + inset * 1.6, high - inset * 1.6), colour))
    if glass:
        middle = (low + high) / 2
        b.add('glass', _bar(frame, (a0 + width / 2, a1 - width / 2), (z0 + width / 2, z1 - width / 2), (middle - 0.008, middle + 0.008), glass), casts=False)


def _bar(frame, a, z, d, colour):
    return prism([(a[0], z[0]), (a[1], z[0]), (a[1], z[1]), (a[0], z[1])], d[0], d[1], colour, frame)


def ribs(span, pitch, rise, top, bottom, thick, colour, frame, origin=(0, 0, 0), rib=0.09, colours=None):
    """A sheet of metal with ribs along it: `span` wide, a rib every `pitch` that stands `rise` out of
    it, from `bottom(a)` to `top(a)` along the second direction of `frame` and `thick` thick behind
    its face, which looks along the third. `colours(k)` gives the pieces between the ribs colours of
    their own. The back is flat."""
    across, up, through = frame
    count = max(1, round((span[1] - span[0]) / pitch))
    step = (span[1] - span[0]) / count
    line = [(span[0], 0.0)]
    for k in range(1, count):
        a = span[0] + step * k
        line += [(a - rib, 0.0), (a, rise), (a + rib, 0.0)]
    line.append((span[1], 0.0))
    solid = bmesh.new()

    def rail(end, back):
        at = []
        for a, d in line:
            at.append(solid.verts.new(Vector(origin) + across * a + up * end(a) + through * (-thick if back else d)))
        return at

    foot, head = rail(bottom, False), rail(top, False)
    # Only the corners of the back are kept: it is flat.
    last = len(line) - 1
    keep = [k for k, (a, _) in enumerate(line) if k in (0, last) or abs(top(a) * 2 - top(line[k - 1][0]) - top(line[k + 1][0])) > 1e-3]
    behind = {}
    for end, name in ((bottom, 'foot'), (top, 'head')):
        behind[name] = [solid.verts.new(Vector(origin) + across * line[k][0] + up * end(line[k][0]) - through * thick) for k in keep]
    faces = []
    for k in range(last):
        faces.append(solid.faces.new((foot[k], foot[k + 1], head[k + 1], head[k])))
    for k in range(len(keep) - 1):
        solid.faces.new((behind['foot'][k + 1], behind['foot'][k], behind['head'][k], behind['head'][k + 1]))
        for front, name in ((foot, 'foot'), (head, 'head')):
            solid.faces.new([*front[keep[k]:keep[k + 1] + 1], behind[name][k + 1], behind[name][k]])
    solid.faces.new((foot[0], head[0], behind['head'][0], behind['foot'][0]))
    solid.faces.new((foot[-1], head[-1], behind['head'][-1], behind['foot'][-1]))
    closed(solid, colour)
    if colours:
        for k, face in enumerate(faces):
            face.material_index = ink(colours(min(count - 1, (k + 1) // 3)))
    return solid


def gutter(start, end, colour, size=0.13):
    """A box gutter along the foot of a roof, open to nothing: it is only ever seen from outside."""
    start, end = Vector(start), Vector(end)
    along = (end - start).normalized()
    side = along.cross(Vector((0, 0, 1)))
    section = [(-0.5, 0.5), (0.5, 0.5), (0.5, -0.1), (0.2, -0.5), (-0.5, -0.5)]
    solid = bmesh.new()
    rings = [
        [solid.verts.new(at + side * (a * size) + Vector((0, 0, c * size))) for a, c in section] for at in (start, end)
    ]
    solid.faces.new(rings[0])
    solid.faces.new(rings[1])
    for k in range(len(section)):
        n = (k + 1) % len(section)
        solid.faces.new((rings[0][k], rings[0][n], rings[1][n], rings[1][k]))
    return closed(solid, colour)


def downpipe(points, colour, radius=0.05, sides=6):
    """A rainwater pipe from the gutter to the ground."""
    return pipe(points, radius, colour, sides=sides)


def twins(b, name, pieces, turns=((0, 0, 180),), places=None, casts=True):
    """A part called `name` made of `pieces`, each a solid or (solid, the angle its creases are sharper
    than), and the same again for each of `turns` (degrees about X, Y and Z), called `name.b`, `name.c`
    and so on. With `places` they stand there instead, each (x, y, z) or (x, y, z, the degrees it is
    turned about the upright). The file holds the shape once. A thin thing on a wall should not shade
    the wall round it: `casts=False`."""
    solid = bmesh.new()
    for piece in pieces:
        one, sharper = piece if isinstance(piece, tuple) else (piece, 40)
        join(solid, crisp(one, sharper))
    spots = [(place[:3], (0, 0, place[3] if len(place) > 3 else 0)) for place in places or []]
    if not places:
        spots = [((0, 0, 0), turned) for turned in ((0, 0, 0), *turns)]
    clear = not casts or name.startswith(('glass', 'glow'))
    shadow = b.shadow.copy() if clear else None
    b.stand(name, solid.copy(), spots[0][0], turn=spots[0][1])
    # Standing it judged its creases all alike: they are as they were given.
    b.parts[name].free()
    b.parts[name] = solid
    for letter, (at, turned) in zip('bcdefghij', spots[1:]):
        b.stand('%s.%s' % (name, letter), None, at, like=name, turn=turned)
    if clear:
        # Panes and lamps shade nothing either.
        b.shadow.free()
        b.shadow = shadow


def raise_up(build, source, reach=2.4, kind='prop', low=LOW, alone=()):
    """Builds a building and writes its file beside its script: `build(b)` fills a Model, as for a
    vehicle, but once. The shade reaches further than under a car, `reach` metres, as rooms and
    canopies are bigger. The parts named in `alone` stand apart from the rest and are shaded so."""
    started = time.time()
    start()
    PALETTE.clear()
    b = Model(paintable=False)
    build(b)
    nodes = {}
    for part, solid in b.parts.items():
        nodes[part] = _hung(_node(part, solid), b.places.get(part, Matrix.Identity(4)), None)
    for part, like in b.borrowed.items():
        nodes[part] = _hung(add_copy(part, nodes[like], (0, 0, 0)), b.places[part], None)
    looks = _looks(64)
    tree = _tree([], True, [_ordered(b.shadow)])
    for part in b.parts:
        # Panes and lamps are never in the shade.
        if part.startswith(('glass', 'glow')):
            continue
        around = _tree([nodes[part]], False) if part in alone else tree
        _shade(nodes[part], around, looks, None if part in alone else low, reach=0.4 if part in alone else reach)
    for name, place in b.points.items():
        _hung(add_point(name, (0, 0, 0)), place, None)
    path = export(kind, source)
    count = sum(len(node.data.polygons) for node in nodes.values())
    print('BUILT %s: %d triangles, %d bytes, %d open edges, in %.1f s' % (
        os.path.splitext(os.path.basename(path))[0], count, os.path.getsize(path), b.open, time.time() - started))
    return path
