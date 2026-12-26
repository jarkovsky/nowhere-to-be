"""The one way a model leaves Blender."""
import os
import re
import sys

import bpy

from .shape import check_solid, triangulate
from .surface import BASE, SHADE

#: A node's name: lower-case words joined by dots, as in wheel.fl or plate.front.
NAME = re.compile(r'^[a-z0-9]+(\.[a-z0-9]+)*$')


def export(kind, source):
    """Checks the scene against the contract and writes it as a .glb beside the script that
    built it. `kind` says what the model is, which sets its budget (see ../README.md): 'garage',
    'livery', 'traffic', 'machine', 'animal' or 'prop'. `source` is the script's own `__file__`.
    The generator can name another file to write after `--` on the command line."""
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
    for mesh in {node.data.name: node for node in meshes}.values():
        triangulate(mesh)
    for node in meshes:
        mesh = node.data
        if BASE not in mesh.color_attributes or SHADE not in mesh.attributes:
            raise ValueError('%s has not been painted' % node.name)
        mesh.materials.clear()
        # The slots have done their work (see paint): left in, they would cut the mesh in pieces.
        mesh.polygons.foreach_set('material_index', [0] * len(mesh.polygons))
        while mesh.uv_layers:
            mesh.uv_layers.remove(mesh.uv_layers[0])
        for layer in [layer for layer in mesh.color_attributes if layer.name != BASE]:
            mesh.color_attributes.remove(layer)
        mesh.color_attributes.active_color = mesh.color_attributes[BASE]
        mesh.color_attributes.render_color_index = 0
    check_solid(meshes)

    scene['kind'] = kind
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_apply=True,
        export_texcoords=False, export_normals=True, export_materials='NONE',
        export_vertex_color='ACTIVE', export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True, export_attributes=True,
        export_extras=True, export_animations=False, export_skins=False, export_morph=False,
        export_cameras=False, export_lights=False)
    return path
