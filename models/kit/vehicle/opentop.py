"""What the two open cars for rough ground are made with: a body drawn as a row of sections, sheet
metal with an opening through it, leaf springs, and a moulded shell drawn by the lines that run along it.
"""
import bmesh
from mathutils import Vector

from .fourbyfour import CHASSIS, SOFT
from .solids import box, closed, cut, join, mirrored, prism, rounded, soften, sweep

__all__ = ['along', 'leaf_spring', 'moulded', 'sections', 'sheet', 'strap', 'turned_over']


def sections(rows, colour, inset=0.0):
    """A solid through sections across the vehicle, nose to tail. Each row is (y, line), the line its
    right half as (x, z) points from the foot up to the middle; the left is its mirror image.
    `inset` draws the whole in, for the dark that shows in a gap between two of them."""
    rings = []
    for y, line in rows:
        right = [(max(0.0, x - inset), z - (inset if i else 0.0)) for i, (x, z) in enumerate(line)]
        left = [(-x, z) for x, z in reversed(right) if x > 1e-6]
        rings.append([Vector((x, y, z)) for x, z in right + left])
    return sweep(rings, colour)


def sheet(outline, low, high, colour, frame, origin=(0, 0, 0), holes=(), edge=0.0, steps=3):
    """A flat sheet with holes right through it: outlines are drawn on `frame`, and the sheet reaches from
    `low` to `high` along its third direction. `edge` rounds its edges, those of the holes too."""
    solid = prism(rounded(outline, steps), low, high, colour, frame, origin)
    for hole in holes:
        cut(solid, prism(rounded(hole, steps), low - 0.1, high + 0.1, colour, frame, origin))
    return soften(solid, edge, 1) if edge else solid


def strap(path, wide, thick, x, colour):
    """A flat strip bent along (y, z) points, its middle `x` out: a leaf of a spring, an iron strap."""
    line = [Vector(p) for p in path]
    rings = []
    for i, at in enumerate(line):
        way = (line[min(i + 1, len(line) - 1)] - line[max(i - 1, 0)]).normalized()
        up = Vector((-way.y, way.x)) * thick / 2
        rings.append([Vector((x + a * wide / 2, at.x + up.x * b, at.y + up.y * b)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    return sweep(rings, colour)


def leaf_spring(m, x, y, z, reach, rise, colour=CHASSIS, leaves=3, wide=0.075):
    """A long leaf spring each side, lying over an axle at (y, z): its ends are `reach` ahead and behind
    and `rise` higher, each on a hanger up to the frame, and it is thickest over the axle."""
    if m.far:
        return
    solid = None
    for k in range(leaves):
        part = 1 - k * 0.26
        path = [(y + reach * part * t, z + rise * (part * t) ** 2 - k * 0.022) for t in (1, 0.6, 0.2, -0.2, -0.6, -1)]
        leaf = strap(path, wide, 0.02, x, colour)
        solid = join(solid, leaf) if solid else leaf
    for way in (1, -1):
        join(solid, box((wide + 0.03, 0.05, 0.13), (x, y + way * reach, z + rise + 0.045), colour))
    for off in (-0.05, 0.05):
        join(solid, box((wide + 0.03, 0.02, 0.15), (x, y + off, z - 0.03), colour))
    m.add('trim', mirrored(solid), SOFT)


def along(points, steps):
    """A smooth line through all of the points (x, y, z), each stretch between two of them in `steps`."""
    line = [Vector(p) for p in points]
    ends = [line[0] * 2 - line[1], *line, line[-1] * 2 - line[-2]]
    made = []
    for a, b, c, d in zip(ends, ends[1:], ends[2:], ends[3:]):
        for k in range(steps):
            t = k / steps
            made.append((b * 2 + (c - a) * t + (a * 2 - b * 5 + c * 4 - d) * t * t + (b * 3 - a - c * 3 + d) * t * t * t) / 2)
    return made + [line[-1]]


def turned_over(before, edge, after, much=0.3):
    """Two lines in place of the one along an edge, so that the skin turns over it in a curve."""
    first = [e + (b - e) * much for b, e in zip(before, edge)]
    second = [e + (a - e) * much for a, e in zip(after, edge)]
    return [[f + (e - (f + s) / 2) * 0.35 for f, e, s in zip(first, edge, second)], [s + (e - (f + s) / 2) * 0.35 for f, e, s in zip(first, edge, second)]]


def moulded(patches, colour, thick):
    """One moulding of a car: `patches` are the pieces of its right half, each a list of lines of
    equally many points that lie side by side. Pieces that share a line grow together, the left is
    the mirror image, and the whole is given a thickness, inwards from what is seen."""
    mesh = bmesh.new()
    made = {}

    def spot(p, way):
        x = 0.0 if abs(p[0]) < 1e-4 else p[0] * way
        key = (round(x, 4), round(p[1], 4), round(p[2], 4))
        if key not in made:
            made[key] = mesh.verts.new((x, p[1], p[2]))
        return made[key]

    for lines in patches:
        for one, two in zip(lines, lines[1:]):
            for i in range(len(one) - 1):
                for way in (1, -1):
                    corners = [spot(p, way) for p in (one[i], one[i + 1], two[i + 1], two[i])]
                    corners = list(dict.fromkeys(corners if way == 1 else reversed(corners)))
                    if len(corners) > 2 and not mesh.faces.get(corners):
                        mesh.faces.new(corners)
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    highest = max(mesh.faces, key=lambda face: face.calc_center_median().z)
    if highest.normal.z < 0:
        bmesh.ops.reverse_faces(mesh, faces=mesh.faces)
    mesh.normal_update()
    # The inner skin is the outer one moved in along what its corners face, and a rim joins the two.
    outer = list(mesh.faces)
    rim = [edge for edge in mesh.edges if len(edge.link_faces) == 1]
    ways = [(edge, edge.link_faces[0]) for edge in rim]
    inner = {v: mesh.verts.new(v.co - v.normal * thick * min(1.6, v.calc_shell_factor())) for v in list(mesh.verts)}
    for vert, twin in inner.items():
        if abs(vert.co.x) < 1e-6:
            twin.co.x = 0.0
    for face in outer:
        mesh.faces.new([inner[v] for v in reversed(face.verts)])
    for edge, face in ways:
        a, b = edge.verts
        loop = next(l for l in face.loops if l.edge == edge)
        a, b = loop.vert, loop.link_loop_next.vert
        mesh.faces.new([b, a, inner[a], inner[b]])
    return closed(mesh, colour)
