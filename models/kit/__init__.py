"""The shared helpers every model script in this folder is built with.

A script starts clean, builds its nodes where they stand, paints them, bakes their shade, makes
the far shape and exports, in that order (see ../README.md for the contract and ../swatch.py for
a complete example):

    from kit import start, add_mesh, add_point, paint, bake_shade, far_shape, export
"""
from .scene import add_copy, add_mesh, add_point, model_matrix, start
from .surface import BASE, SHADE, bake_shade, darken_low, linear, paint
from .shape import check_solid, far_shape, faults, triangle_count, triangulate
from .export import export

__all__ = [
    'BASE',
    'SHADE',
    'add_copy',
    'add_mesh',
    'add_point',
    'bake_shade',
    'check_solid',
    'darken_low',
    'export',
    'far_shape',
    'faults',
    'linear',
    'model_matrix',
    'paint',
    'start',
    'triangle_count',
    'triangulate',
]
