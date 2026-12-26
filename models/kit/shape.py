"""Checks and changes to a mesh's shape: whether it is a closed solid, its triangles, and the
simple shape that stands in for the whole model far away."""
import math

import bmesh
import bpy
from mathutils import Matrix

from .scene import _link, model_matrix, settle
from .surface import SHADE, _set_shade, _shade_of


def triangulate(node):
    """Cuts every face of `node` into triangles, as the file holds them."""
    shape = bmesh.new()
    shape.from_mesh(node.data)
    bmesh.ops.triangulate(shape, faces=shape.faces)
    settle(shape)
    shape.to_mesh(node.data)
    shape.free()


def triangle_count(node):
    """How many triangles `node` has, or will have once its faces are cut into them."""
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


def check_solid(nodes):
    """Stops the script, naming each node and what is wrong, unless every mesh in `nodes` is
    made of closed solids that face outwards."""
    wrong = ['%s: %s' % (node.name, '; '.join(faults(node))) for node in nodes if faults(node)]
    if wrong:
        raise ValueError('not closed solids:\n  ' + '\n  '.join(wrong))


def far_shape(nodes, name='far', triangles=1500):
    """A mesh node called `name` that stands in for all of `nodes` far away and in the shadow
    map: copies of them where they stand, joined and thinned to at most `triangles` triangles,
    with their colours and shade carried over. Call it once everything else is painted and
    baked. For a thing that takes paint, call it twice: the painted nodes as 'far.painted', the
    rest as 'far', sharing the triangles between them."""
    joined = bmesh.new()
    for node in nodes:
        mesh = node.data.copy()
        mesh.transform(model_matrix(node))
        joined.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
    bmesh.ops.triangulate(joined, faces=joined.faces)
    settle(joined)
    whole = bpy.data.meshes.new(name)
    joined.to_mesh(whole)
    joined.free()
    far = _link(bpy.data.objects.new(name, whole), name, Matrix.Identity(4), None)

    count = len(whole.polygons)
    ratio = min(1.0, triangles / max(count, 1))
    thin = far.modifiers.new('thin', 'DECIMATE')
    thin.decimate_type = 'COLLAPSE'
    # The thinning does not hit its number exactly: ask for a little less until it fits.
    while True:
        thin.ratio = ratio
        thinned = bpy.data.meshes.new_from_object(far.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        if len(thinned.polygons) <= triangles or ratio < 1e-3:
            break
        bpy.data.meshes.remove(thinned)
        ratio *= 0.94
    far.modifiers.remove(thin)
    far.data = thinned
    thinned.name = name
    bpy.data.meshes.remove(whole)
    # Round where the thing is round, crisp where its faces turn sharply.
    thinned.polygons.foreach_set('use_smooth', [True] * len(thinned.polygons))
    thinned.set_sharp_from_angle(angle=math.radians(35))
    _set_shade(thinned, _shade_of(thinned))
    return far
