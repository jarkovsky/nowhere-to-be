"""Putting an animal together: its nodes, their shade, its far shape and the file.

An animal's script gives its colours, a function that builds its shapes (see forms.py), and
where each part turns. `assemble` does the rest, the same way for every animal:

    assemble(__file__, colours, build, origins={'head': (0, 0.8, 1.5), 'leg.fl': (-0.25, 0.7, 1.3), ...},
             copies={'leg.fr': 'leg.fl', 'leg.rl': 'leg.fl', 'leg.rr': 'leg.fl'})

`build(coarse)` returns the shapes by node name, each built in model space where the part stands
at rest. It is called twice: once for the animal itself and once, with `coarse` true, for the
simple shape that stands in for it far away, where it leaves the small things out.

The nodes:

    body                 everything hangs from it; it stands on the model's origin
      body.coat          the parts of the body that take the animal's coat colour
      head               turns at the base of the neck
        head.coat
        antlers          (a stag's: left off, it is a hind)
      leg.fl leg.fr leg.rl leg.rr      turn at the shoulder or hip
        leg.fl.coat ...
      wing.l wing.r      (birds, which have leg.l and leg.r)
      tail               turns at its root
    far, far.coat        the whole animal as one simple shape

A node whose name ends in `.coat` is painted in white and greys, and the game multiplies it by
the coat colour of the one animal; every other node keeps its own colours. A `.coat` node hangs
from the node it is named after and turns with it. A node that has no parts of its own colour
(the body of a sheep, which is all fleece) is there all the same, without a mesh.

Nodes are only ever moved, never turned, so a node's place in model space is the sum of the
origins above it.
"""
import math
import os

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .export import export
from .forms import Shape
from .scene import add_copy, add_mesh, add_point, model_matrix, start
from .shape import triangle_count
from .surface import SHADE, paint

#: Triangles: an animal drawn in herds, one that stands alone, and the far shape of either.
BUDGET = {'herd': 1200, 'alone': 2000, 'far': 150}

#: Edges whose faces meet at more than this many degrees are kept crisp; all others shade smooth.
CREASE = 62


def _parent(name, parents):
    if name in parents:
        return parents[name]
    if name.endswith('.coat'):
        return name[:-len('.coat')]
    return None if name == 'body' else 'body'


def _group(name, parents):
    """The part of the animal that `name` moves with: the head, one leg, the tail, or the body."""
    while True:
        parent = _parent(name, parents)
        if parent in (None, 'body'):
            return name
        name = parent


def _place(node):
    """Where the origin of `node` stands in model space."""
    return model_matrix(node).translation


def _mesh(name, shape, colours, origin, parent=None):
    """A mesh node from a shape of forms.py: round where its faces meet gently and crisp where
    they meet at more than CREASE degrees, each face painted the colour of its slot."""
    solid = bmesh.new()
    points = [solid.verts.new(point) for point in shape.points]
    for corners, slot in zip(shape.faces, shape.slots):
        face = solid.faces.new([points[index] for index in corners])
        face.material_index = slot
        face.smooth = True
    node = add_mesh(name, solid, origin, parent)
    node.data.set_sharp_from_angle(angle=math.radians(CREASE))
    paint(node, colours)
    return node


def assemble(source, colours, build, origins, copies=None, parents=None, kind='herd', shade=None, shadow=None):
    """Builds the animal of the script `source` and writes its file. `origins` gives, for each
    node that turns, the point it turns about; `copies` the nodes that draw another node's mesh
    (the legs of an animal whose legs are all one shape); `parents` the nodes that hang from
    something other than the body (or, for a `.coat`, the node it is named after). `kind` is
    'herd' or 'alone', which sets how many triangles it may take. `shade` gives options for
    `shade_by_rays` by node name, and `shadow` (low, high, by) darkens the legs by `by` from the
    height `low` up to `high`, where they come out from under the body."""
    copies, parents, shade = copies or {}, parents or {}, shade or {}
    name = os.path.splitext(os.path.basename(source))[0]
    start()
    shapes = _ground(build(False))
    names = set(shapes) | set(copies) | set(origins) | {'body'}
    for one in list(names):
        parent = _parent(one, parents)
        while parent:
            names.add(parent)
            parent = _parent(parent, parents)

    def origin(one):
        if one in origins:
            return origins[one]
        parent = _parent(one, parents)
        return origin(parent) if one.endswith('.coat') and parent else (0, 0, 0)

    def depth(one):
        parent = _parent(one, parents)
        return 0 if parent is None else 1 + depth(parent)

    nodes = {}
    for one in sorted(names, key=lambda n: (depth(n), n in copies, n)):
        parent = nodes.get(_parent(one, parents))
        if one in copies:
            nodes[one] = add_copy(one, nodes[copies[one]], origin(one), parent)
        elif one in shapes:
            nodes[one] = _mesh(one, shapes[one], colours, origin(one), parent)
        else:
            nodes[one] = add_point(one, origin(one), parent=parent)

    meshes = {one: node for one, node in nodes.items() if node.type == 'MESH'}
    groups = {}
    for one in meshes:
        groups.setdefault(_group(one, parents), []).append(one)
    for group, members in groups.items():
        among = list(members)
        if group in ('body', 'body.coat'):
            # The body is shaded by its legs, wings and tail, not by the head, which moves most.
            among = [one for one in meshes if _group(one, parents) != 'head']
        for one in members:
            if one in copies:
                continue
            options = dict(shade.get(one, shade.get(group, {})))
            shade_by_rays(meshes[one], [meshes[other] for other in among], **options)
            if shadow and group.startswith('leg'):
                _shadow(meshes[one], *shadow)

    far = _ground(build(True))
    for coat in (False, True):
        joined = Shape()
        for one in sorted(meshes):
            if one.endswith('.coat') != coat:
                continue
            shape = far.get(copies.get(one, one))
            if shape is None:
                continue
            moved = Shape().add(shape)
            if one in copies:
                moved.moved(_place(nodes[one]) - _place(nodes[copies[one]]))
            joined.add(moved)
        if joined.faces:
            node = _mesh('far.coat' if coat else 'far', joined, colours, (0, 0, 0))
            nodes[node.name] = node
    for one in ('far', 'far.coat'):
        if one in nodes:
            shade_by_rays(nodes[one], [nodes[other] for other in ('far', 'far.coat') if other in nodes], rays=24)

    near = sum(triangle_count(node) for one, node in meshes.items())
    distant = sum(triangle_count(nodes[one]) for one in ('far', 'far.coat') if one in nodes)
    path = export('animal', source)
    print('MODEL %s triangles %d far %d bytes %d' % (name, near, distant, os.path.getsize(path)))
    for one in sorted(nodes):
        node = nodes[one]
        spot = _place(node)
        print('NODE %-14s %-5s %5d  at x %.3f y %.3f z %.3f' % (
            one, 'mesh' if node.type == 'MESH' else 'point', triangle_count(node) if node.type == 'MESH' else 0,
            spot.x, spot.y, spot.z))
    if near > BUDGET[kind]:
        print('WARNING %s has %d triangles, over the %d of its kind' % (name, near, BUDGET[kind]))
    if distant > BUDGET['far']:
        print('WARNING the far shape of %s has %d triangles, over %d' % (name, distant, BUDGET['far']))
    return nodes


def _ground(shapes):
    """Nothing may reach below the ground, as the flat end of a leaning leg would by a hair."""
    for shape in shapes.values():
        for point in shape.points:
            point.z = max(point.z, 0.0)
    return shapes


def _triangles(node):
    """The faces of a mesh node in model space, as (points, faces)."""
    at = _place(node)
    return [vert.co + at for vert in node.data.vertices], [tuple(face.vertices) for face in node.data.polygons]


def _hemisphere(count):
    """`count` directions spread evenly over the half of the sky above a surface that faces +Z,
    more of them near straight up, so that each counts the same."""
    golden = math.pi * (3 - math.sqrt(5))
    found = []
    for i in range(count):
        u = (i + 0.5) / count
        r, angle = math.sqrt(u), i * golden
        found.append(Vector((r * math.cos(angle), r * math.sin(angle), math.sqrt(1 - u))))
    return found


def _corner_groups(mesh):
    """For each corner, the number of the group it shades with: the corners at one point that
    share a normal there. Returns the group of every corner and each group's point and normal."""
    groups, firsts, of_corner = {}, [], []
    for loop, normal in zip(mesh.loops, mesh.corner_normals):
        vector = normal.vector
        key = (loop.vertex_index, round(vector.x * 200), round(vector.y * 200), round(vector.z * 200))
        if key not in groups:
            groups[key] = len(firsts)
            firsts.append((loop.vertex_index, Vector(vector)))
        of_corner.append(groups[key])
    return of_corner, firsts


def shade_by_rays(node, among=None, darkest=0.55, reach=0.7, under=0.16, rays=56, floor=True, soften=1):
    """Works out the shade of the mesh node `node`: 1 in the open, down to `darkest` where the
    surface is shut in on every side within `reach` metres by itself, by the nodes listed in
    `among` or by the ground. On top of that, faces that look down are darker by up to `under`.
    The shade is worked out where the node stands at rest. A part that moves a long way (a leg,
    a head) is best shaded on its own, so that it carries no shadow of what it has left behind.
    It is measured by rays from each point and not rendered, so it has no noise, takes a
    fraction of a second for an animal's few hundred corners and comes out the same every time."""
    mesh = node.data
    points, faces = [], []
    for other in [node] + [n for n in (among or []) if n is not node]:
        more_points, more_faces = _triangles(other)
        faces.extend(tuple(i + len(points) for i in face) for face in more_faces)
        points.extend(more_points)
    tree = BVHTree.FromPolygons(points, faces)
    at = _place(node)
    of_corner, groups = _corner_groups(mesh)
    sky = _hemisphere(rays)
    values = []
    for index, normal in groups:
        origin = mesh.vertices[index].co + at + normal * 0.004
        # A frame with the normal as its Z axis.
        side = normal.cross(Vector((0, 0, 1)) if abs(normal.z) < 0.9 else Vector((1, 0, 0))).normalized()
        other = normal.cross(side)
        shut = 0.0
        for ray in sky:
            direction = side * ray.x + other * ray.y + normal * ray.z
            distance = reach
            hit = tree.ray_cast(origin, direction, reach)
            if hit[0] is not None:
                distance = hit[3]
            if floor and direction.z < -1e-6:
                distance = min(distance, max(origin.z, 0) / -direction.z)
            shut += 1 - distance / reach
        values.append(1 - shut / rays)
    for _ in range(soften):
        values = _soften(mesh, of_corner, values)
    shades = []
    for value, (_, normal) in zip(values, groups):
        down = (0.5 - 0.5 * normal.z) ** 1.5
        shaded = (darkest + (1 - darkest) * value) * (1 - under * down)
        shades.append(round(min(max(shaded, 0), 1) * 255) / 255)
    mesh.attributes[SHADE].data.foreach_set('value', [shades[group] for group in of_corner])


def _soften(mesh, of_corner, values):
    """Each group of corners moves halfway to the average of the groups it shares an edge with,
    which evens the shade out without blurring it across a crisp edge."""
    total = [0.0] * len(values)
    links = [0] * len(values)
    for face in mesh.polygons:
        corners = list(face.loop_indices)
        for i, corner in enumerate(corners):
            a, b = of_corner[corner], of_corner[corners[(i + 1) % len(corners)]]
            total[a] += values[b]
            total[b] += values[a]
            links[a] += 1
            links[b] += 1
    return [0.5 * v + 0.5 * t / n if n else v for v, t, n in zip(values, total, links)]


def _shadow(node, low, high, by):
    """Darkens `node` by `by` at the height `high` (in model space) and above, easing to nothing
    at `low`: a leg in the shade of the body it comes out of."""
    mesh = node.data
    lift = _place(node).z
    values = [0.0] * len(mesh.loops)
    mesh.attributes[SHADE].data.foreach_get('value', values)
    for loop in mesh.loops:
        t = min(max((mesh.vertices[loop.vertex_index].co.z + lift - low) / (high - low), 0), 1)
        eased = t * t * (3 - 2 * t)
        values[loop.index] = round(values[loop.index] * (1 - by * eased) * 255) / 255
    mesh.attributes[SHADE].data.foreach_set('value', values)
