"""A clean start, and the nodes a model is made of.

Blender's axes: Z is up, the front of the model points along +Y and its right side along +X, in
metres, with the ground at Z = 0. The export turns that into the file's axes (Y up, front to -Z).
Everything here is given in model space, where the thing stands: a node's place in its parent is
worked out from that.
"""
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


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


def settle(shape):
    """Puts the points, edges and faces of a bmesh in an order that depends only on where they
    are. Some of Blender's shapes come out in a different order each time it runs, and a model
    must build to the same file every time."""
    def ranked(elements, key):
        for rank, element in enumerate(sorted(elements, key=key)):
            element.index = rank
        elements.sort()

    ranked(shape.verts, lambda vert: tuple(vert.co))
    ranked(shape.edges, lambda edge: sorted(vert.index for vert in edge.verts))
    ranked(shape.faces, lambda face: sorted(vert.index for vert in face.verts))


def add_mesh(name, shape, origin=(0, 0, 0), parent=None):
    """A mesh node called `name`. `shape` is a bmesh built in model space, where the part stands
    at rest, and is used up; `origin` is the point the game turns the part about (a hinge, the
    centre of a wheel), in model space too. Give the node it hangs from as `parent`."""
    origin = Vector(origin)
    bmesh.ops.translate(shape, verts=shape.verts, vec=-origin)
    settle(shape)
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    return _link(bpy.data.objects.new(name, mesh), name, Matrix.Translation(origin), parent)


def add_copy(name, of, origin, parent=None):
    """Another node drawing the same mesh as the node `of`, its origin at `origin`: the second,
    third and fourth wheel. The file then holds the mesh once."""
    return _link(bpy.data.objects.new(name, of.data), name, Matrix.Translation(Vector(origin)), parent)


def add_point(name, at, rotation=(0, 0, 0), parent=None):
    """A point called `name`: a place and a direction with no shape, such as where a number
    plate goes or the tip of a bucket. `at` and `rotation` (XYZ angles in radians) are in model
    space."""
    node = bpy.data.objects.new(name, None)
    node.empty_display_size = 0.1
    matrix = Matrix.Translation(Vector(at)) @ Euler(rotation, 'XYZ').to_matrix().to_4x4()
    return _link(node, name, matrix, parent)
