"""A clean start, the nodes of a model, their baked shade, the checks and the export.

Blender's axes: Z is up, the front of the machine points along +Y and its right side along +X, in
metres, with the ground at Z = 0. The export turns that into the file's axes (Y up, front to -Z).

A node is made from a Shape (see solids.py). A wheel or a body is built where it stands and given
the point it turns about; an arm that rests at an angle is built in its own frame, its hinge pin at
the origin and its length along +Y, and given its place in the model as a matrix.
"""
import math
import os
import re
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

#: The names of the two attributes. The export writes them as COLOR_0 and _SHADE.
BASE = 'base'
SHADE = '_SHADE'
#: A node's name: lower-case words joined by dots, as in wheel.fl or ram.boom.rod.
NAME = re.compile(r'^[a-z0-9]+(\.[a-z0-9]+)*$')
#: The most triangles a model of each kind may take, and the far shape on top of them.
BUDGETS = {'garage': 12000, 'traffic': 7000, 'machine': 10000, 'animal': 2500, 'prop': 3000}
FAR_TRIANGLES = 1500


def start():
    """Empties Blender, so that a script builds its model from nothing every time it runs."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1
    return scene


def model_matrix(node):
    """Where `node` stands in model space. Nodes made here hold their whole place in their own
    matrix, so this needs no scene update."""
    matrix = node.matrix_basis.copy()
    while node.parent:
        node = node.parent
        matrix = node.matrix_basis @ matrix
    return matrix


def _link(node, name, matrix, parent):
    if node.name != name:
        raise ValueError('there is already a node called %s' % name)
    bpy.context.scene.collection.objects.link(node)
    node.parent = parent
    node.matrix_parent_inverse = Matrix.Identity(4)
    node.matrix_basis = (model_matrix(parent).inverted() @ matrix) if parent else matrix
    return node


def add_mesh(name, shape, origin=(0, 0, 0), parent=None, frame=None):
    """A mesh node called `name`, made from a Shape, which is used up. With `origin`, the shape
    was built in model space where the part stands, and `origin` is the point the game turns it
    about. With `frame` (a matrix), the shape was built in the part's own frame, and `frame` is
    that frame's place in model space as the part rests. Give the node it hangs from as `parent`."""
    if frame is None:
        frame = Matrix.Translation(Vector(origin))
        bmesh.ops.translate(shape.bm, verts=shape.bm.verts, vec=-Vector(origin))
    return _link(bpy.data.objects.new(name, shape.to_mesh(name)), name, frame, parent)


def add_copy(name, of, origin, parent=None):
    """Another node drawing the same mesh as the node `of`, its origin at `origin`: the other
    wheels. The file then holds the mesh once."""
    return _link(bpy.data.objects.new(name, of.data), name, Matrix.Translation(Vector(origin)), parent)


def add_point(name, at=(0, 0, 0), parent=None, frame=None):
    """A point called `name`: a place and a direction with no shape, such as the tip of a bucket.
    `at` is its place in model space; or `frame` its place and its turn there, as a matrix."""
    node = bpy.data.objects.new(name, None)
    node.empty_display_size = 0.1
    return _link(node, name, Matrix.Translation(Vector(at)) if frame is None else frame, parent)


def _shade_of(mesh):
    """The shade of each corner of `mesh`, as a list."""
    values = [1.0] * len(mesh.loops)
    mesh.attributes[SHADE].data.foreach_get('value', values)
    return values


def _set_shade(mesh, values):
    """Writes the shade, kept between 0 and 1 and to the 255 steps the game stores it in."""
    mesh.attributes[SHADE].data.foreach_set('value', [round(min(max(v, 0.0), 1.0) * 255) / 255 for v in values])


def _rays(count):
    """Directions spread evenly over the half of a sphere round +Z, more of them near the pole,
    so that each stands for the same share of the light that reaches a surface."""
    golden = math.pi * (3 - math.sqrt(5))
    out = []
    for k in range(count):
        height = math.sqrt((k + 0.5) / count)
        ring = math.sqrt(1 - height * height)
        out.append(Vector((ring * math.cos(golden * k), ring * math.sin(golden * k), height)))
    return out


def bake_shade(nodes, among=None, floor=True, reach=0.9, darkest=0.5, strength=1.15, rays=40):
    """Works out the ambient shade of the mesh nodes `nodes`: 1 in the open, down to `darkest`
    where a surface is shut in on every side within `reach` metres. `among` lists the nodes that
    shade them (themselves, if it is left out): a part that moves is shaded by itself alone, since
    its neighbours will not stay where they are. With `floor`, the ground under the model shades
    them too. Each corner is measured from just off the surface, with the same set of rays, so
    the result has no noise in it and comes out the same every time."""
    among = list(among or nodes)
    points, faces = [], []
    for node in among:
        matrix, mesh = model_matrix(node), node.data
        first = len(points)
        points.extend(matrix @ vert.co for vert in mesh.vertices)
        faces.extend(tuple(first + index for index in face.vertices) for face in mesh.polygons)
    tree = BVHTree.FromPolygons(points, faces)
    spread = _rays(rays)
    done = set()
    for node in nodes:
        mesh = node.data
        if mesh.name in done:
            continue
        done.add(mesh.name)
        matrix = model_matrix(node)
        turn = matrix.to_3x3()
        normals = [corner.vector.copy() for corner in mesh.corner_normals]
        # Corners at one point that share a normal there shade together.
        groups = {}
        for face in mesh.polygons:
            for corner in face.loop_indices:
                normal = normals[corner]
                key = (mesh.loops[corner].vertex_index, round(normal.x * 200), round(normal.y * 200), round(normal.z * 200))
                group = groups.setdefault(key, [[], Vector(), 0])
                group[0].append(corner)
                group[1] += face.center
                group[2] += 1
        shade = _shade_of(mesh)
        for key, (corners, middle, count) in groups.items():
            at = mesh.vertices[key[0]].co
            normal = (turn @ normals[corners[0]]).normalized()
            # From a little way off the surface and in from the corner, clear of the faces it joins.
            eye = matrix @ (at + (middle / count - at) * 0.08) + normal * 0.012
            side = normal.orthogonal().normalized()
            frame = Matrix((side, normal.cross(side), normal)).transposed()
            shut = 0.0
            for ray in spread:
                way = frame @ ray
                hit = tree.ray_cast(eye, way, reach)
                if hit[0] is not None:
                    shut += 1 - hit[3] / reach
                elif floor and way.z < -1e-6 and eye.z > 0 and -eye.z / way.z < reach:
                    shut += 1 + eye.z / way.z / reach
            value = max(darkest, 1 - strength * shut / rays)
            for corner in corners:
                shade[corner] = value
        _set_shade(mesh, shade)


def darken_low(node, low, high, by=0.12):
    """A gentle painted gradient: the shade of `node` is taken down by `by` at height `low`
    (in model space, metres) and below, easing to nothing at `high`: site dirt low on a body."""
    mesh = node.data
    matrix = model_matrix(node)
    shade = _shade_of(mesh)
    for corner in mesh.loops:
        t = min(max(((matrix @ mesh.vertices[corner.vertex_index].co).z - low) / max(high - low, 1e-6), 0), 1)
        shade[corner.index] *= 1 - by * (1 - t * t * (3 - 2 * t))
    _set_shade(mesh, shade)


def triangle_count(node):
    """How many triangles `node` has."""
    return sum(face.loop_total - 2 for face in node.data.polygons)


def faults(node):
    """What stops the mesh of `node` being closed solids, as a list of plain sentences: edges
    that are not shared by exactly two faces, neighbouring faces that face opposite ways, and
    solids that are inside out. Empty when all is well."""
    shape = bmesh.new()
    shape.from_mesh(node.data)
    found = []
    loose = sum(1 for edge in shape.edges if len(edge.link_faces) != 2)
    if loose:
        found.append('%d edge(s) not shared by exactly two faces' % loose)
    turned = sum(1 for edge in shape.edges if len(edge.link_faces) == 2 and not edge.is_contiguous)
    if turned:
        found.append('%d edge(s) between faces that face opposite ways' % turned)
    thin = sum(1 for face in shape.faces if face.calc_area() < 1e-9)
    if thin:
        found.append('%d face(s) with no area' % thin)
    if not found:
        # Each solid on its own: six times its volume, which is below zero when it is inside out.
        seen = set()
        inside_out = 0
        for face in shape.faces:
            if face.index in seen:
                continue
            seen.add(face.index)
            stack, volume = [face], 0.0
            while stack:
                current = stack.pop()
                corners = [vert.co for vert in current.verts]
                for i in range(1, len(corners) - 1):
                    volume += corners[0].dot(corners[i].cross(corners[i + 1]))
                for edge in current.edges:
                    for other in edge.link_faces:
                        if other.index not in seen:
                            seen.add(other.index)
                            stack.append(other)
            inside_out += volume < 0
        if inside_out:
            found.append('%d solid(s) inside out' % inside_out)
    shape.free()
    return found


def is_far(node):
    """Whether `node` is part of the simple shape drawn in place of the whole model far away."""
    return node.name == 'far' or node.name.startswith('far.')


def export(kind, source):
    """Checks the scene against the contract and writes it as a .glb beside the script that
    built it, then prints what it holds. `kind` says what the model is, which sets its budget
    ('machine' here). `source` is the script's own `__file__`. Another file to write can be
    named after `--` on the command line."""
    scene = bpy.context.scene
    after = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    path = after[0] if after else os.path.splitext(os.path.abspath(source))[0] + '.glb'

    meshes = [node for node in scene.objects if node.type == 'MESH']
    wrong = [node.name for node in scene.objects if not NAME.match(node.name)]
    if wrong:
        raise ValueError('names must be lower-case words joined by dots: ' + ', '.join(wrong))
    other = [node.name for node in scene.objects if node.type not in ('MESH', 'EMPTY')]
    if other:
        raise ValueError('only meshes and points belong in a model: ' + ', '.join(other))
    broken = ['%s: %s' % (node.name, '; '.join(faults(node))) for node in meshes if faults(node)]
    if broken:
        raise ValueError('not closed solids:\n  ' + '\n  '.join(broken))
    for node in meshes:
        size = max(max(vert.co[axis] for vert in node.data.vertices) - min(vert.co[axis] for vert in node.data.vertices) for axis in range(3))
        if size > 6.5:
            raise ValueError('%s is %.2f m long: the game keeps a mesh to within 6.5 m' % (node.name, size))
    near = sum(triangle_count(node) for node in meshes if not is_far(node))
    far = sum(triangle_count(node) for node in meshes if is_far(node))
    if near > BUDGETS[kind] or far > FAR_TRIANGLES:
        raise ValueError('%d triangles and %d in the far shape: over the budget of a %s' % (near, far, kind))

    scene['kind'] = kind
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_apply=True,
        export_texcoords=False, export_normals=True, export_materials='NONE',
        export_vertex_color='ACTIVE', export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True, export_attributes=True,
        export_extras=True, export_animations=False, export_skins=False, export_morph=False,
        export_cameras=False, export_lights=False)

    print('MODEL %s: %d triangles, %d in the far shape, %d bytes' % (os.path.basename(path), near, far, os.path.getsize(path)))
    for node in sorted(scene.objects, key=lambda item: item.name):
        at = model_matrix(node)
        place = ' '.join('%.3f' % value for value in (at.translation.x, at.translation.z, -at.translation.y))
        print('NODE %-18s in %-12s at %s  %s' % (
            node.name, node.parent.name if node.parent else '-', place,
            '%d triangles' % triangle_count(node) if node.type == 'MESH' else 'point'))
    return path
