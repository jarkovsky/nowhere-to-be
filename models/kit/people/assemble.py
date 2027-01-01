"""Putting a person together: the nodes, their shade and the file.

`assemble` is given every shape by the name of its node and where each joint turns, and makes
the tree of nodes, shades each mesh where it stands at rest and writes the file:

    assemble(__file__, COLOURS, joints, shapes, copies=..., among=..., points=..., far=...)

    joints   {name: (the point it turns about, the joint it hangs from or None)}
    shapes   {name: (shape, the joint it hangs from)}: a shape named as its joint is that node's own
    copies   {name: (the node whose mesh it draws, the joint it hangs from)}
    points   {name: (where, the joint it hangs from)}
    among    {name: the names of the meshes that shade it, itself apart}; a mesh that is not
             listed is shaded by itself alone, as befits a part that moves
    far      {name: (shape, the joint whose turns it takes)}, the simple shapes for far away; one of the left
             side is drawn on the right as well
"""
import math
import os

import bmesh

from ..animal import shade_by_rays
from ..export import export
from ..scene import add_copy, add_mesh, add_point, model_matrix, start
from ..shape import triangle_count
from ..surface import paint

#: Edges whose faces meet at more than this many degrees are kept crisp; all others shade smooth.
CREASE = 52


def _mesh(name, shape, colours, origin, parent=None, rounded_off=False):
    """A mesh node from a shape: round where its faces meet gently, crisp where they meet at
    more than CREASE degrees and wherever two colours meet, each face the colour of its slot.
    A shape may say otherwise for some of its edges (see `mark` in forms.py). `rounded_off` leaves
    no edge crisp that runs more up than along: a far shape's blocks are lit as the round limbs
    they stand for, and the file is the smaller for it."""
    solid = bmesh.new()
    points = [solid.verts.new(point) for point in shape.points]
    number = {point: index for index, point in enumerate(points)}
    for corners, slot in zip(shape.faces, shape.slots):
        face = solid.faces.new([points[index] for index in corners])
        face.material_index = slot
        face.smooth = True
    kept, rounded = getattr(shape, 'crisp', ()), getattr(shape, 'soft', ())
    for edge in solid.edges:
        ends = frozenset(number[point] for point in edge.verts)
        if ends in kept or len({face.material_index for face in edge.link_faces}) > 1:
            edge.smooth = False
        # A seam is nothing in the file: here it carries the mark through to the mesh.
        edge.seam = ends in rounded
    node = add_mesh(name, solid, origin, parent)
    crisp = [edge.use_edge_sharp for edge in node.data.edges]
    node.data.set_sharp_from_angle(angle=math.radians(CREASE))
    corners = node.data.vertices
    for edge, sharp in zip(node.data.edges, crisp):
        along = corners[edge.vertices[1]].co - corners[edge.vertices[0]].co
        if sharp:
            edge.use_edge_sharp = True
        elif edge.use_seam or (rounded_off and abs(along.z) > 0.6 * math.hypot(along.x, along.y)):
            edge.use_edge_sharp = False
        edge.use_seam = False
    paint(node, colours)
    return node


def assemble(source, colours, joints, shapes, copies=None, among=None, points=None, far=None, kind='prop',
             floor=(), shade=None):
    """Builds the file of the script `source` (see the top of this file). `floor` names the
    meshes that stand on the ground and are shaded by it; `shade` gives options for
    `shade_by_rays`, for all of them."""
    copies, among, points, far = copies or {}, among or {}, points or {}, far or {}
    options = dict(darkest=0.62, reach=0.3, under=0.14, rays=48)
    options.update(shade or {})
    name = os.path.splitext(os.path.basename(source))[0]
    start()

    nodes = {}

    def depth(joint):
        parent = joints[joint][1]
        return 0 if parent is None else 1 + depth(parent)

    for joint in sorted(joints, key=lambda one: (depth(one), one)):
        origin, parent = joints[joint]
        if joint in shapes:
            nodes[joint] = _mesh(joint, shapes[joint][0], colours, origin, nodes.get(parent))
        else:
            nodes[joint] = add_point(joint, origin, parent=nodes.get(parent))
    for one in sorted(shapes):
        if one in joints:
            continue
        shape, joint = shapes[one]
        nodes[one] = _mesh(one, shape, colours, joints[joint][0], nodes[joint])
    for one in sorted(copies):
        of, joint = copies[one]
        nodes[one] = add_copy(one, nodes[of], joints[joint][0], nodes[joint])
    for one in sorted(points):
        at, joint = points[one]
        nodes[one] = add_point(one, at, parent=nodes[joint])

    meshes = {one: node for one, node in nodes.items() if node.type == 'MESH' and one not in copies}
    for one in sorted(meshes):
        others = [meshes[other] for other in among.get(one, ()) if other in meshes]
        shade_by_rays(meshes[one], others, floor=one in floor, **options)

    for one in sorted(far):
        shape, joint = far[one]
        nodes[one] = _mesh(one, shape, colours, joints[joint][0], rounded_off=True)
    distant = [nodes[one] for one in sorted(far)]
    # Each is shaded by itself alone, as the limbs it stands for are: or the far shape would be the darker of the two.
    for node in distant:
        shade_by_rays(node, [], rays=24, darkest=0.7, reach=0.3)
    for one in sorted(far):
        if one.endswith('.l'):
            right = one[:-1] + 'r'
            nodes[right] = add_copy(right, nodes[one], joints[far[one][1][:-1] + 'r'][0])

    near = sum(triangle_count(node) for one, node in nodes.items() if node.type == 'MESH' and not one.startswith('far'))
    away = sum(triangle_count(node) for node in distant)
    path = export(kind, source)
    print('MODEL %s triangles %d far %d bytes %d' % (name, near, away, os.path.getsize(path)))
    for one in sorted(nodes):
        node = nodes[one]
        spot = model_matrix(node).translation
        print('NODE %-18s %-5s %5d  at x %.3f y %.3f z %.3f' % (
            one, 'mesh' if node.type == 'MESH' else 'point', triangle_count(node) if node.type == 'MESH' else 0,
            spot.x, spot.y, spot.z))
    return nodes
