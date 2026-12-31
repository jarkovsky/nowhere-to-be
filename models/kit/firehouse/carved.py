"""Figures cut from one block: shapes are drawn into each other with a House, melted into a single skin, worn smooth and
cut down to so many triangles, so that cloth runs into arms and arms into hands as they do in stone."""
from collections import Counter

import bpy

from .craft import Craft


def carve(house, draw, colour, triangles, grain=0.018, worn=2):
    """Adds to `house` what `draw(block)` draws, as one skin of `triangles` in `colour`; `grain` is the finest thing kept."""
    block = Craft()
    draw(block)
    node = block.node('block')
    melt = node.modifiers.new('melt', 'REMESH')
    melt.mode, melt.voxel_size, melt.adaptivity = 'VOXEL', grain, 0.0
    wear = node.modifiers.new('wear', 'SMOOTH')
    wear.factor, wear.iterations = 0.5, worn
    mesh = _made(node)
    solid = bpy.data.objects.new('solid', mesh)
    bpy.context.scene.collection.objects.link(solid)
    solid.data.calc_loop_triangles()
    cut = solid.modifiers.new('cut', 'DECIMATE')
    cut.ratio = min(1, triangles / len(mesh.loop_triangles))
    done = _made(solid)
    slot = house._slot(colour)
    verts = [house.shape.verts.new(vert.co) for vert in done.vertices]
    # A hollow that has closed up leaves two faces back to back: both go.
    seen = Counter(tuple(sorted(face.vertices)) for face in done.polygons)
    for face in done.polygons:
        if seen[tuple(sorted(face.vertices))] > 1:
            continue
        made = house.shape.faces.new([verts[k] for k in face.vertices])
        made.material_index, made.smooth = slot, True
    for vert in verts:
        if not vert.link_faces:
            house.shape.verts.remove(vert)
    for thing in (node, solid):
        bpy.data.objects.remove(thing)
    return house


def _made(node):
    bpy.context.view_layer.update()
    return bpy.data.meshes.new_from_object(node.evaluated_get(bpy.context.evaluated_depsgraph_get()))
