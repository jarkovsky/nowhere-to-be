# The post where the ways part on the climbers' square, for those who cannot read yet: a tall squared post with a
# cap, packed round with stones, and for each way a board with a picture of where it goes, painted on both faces.
#
# The boards are made as the wooden guide boards on walking trails are: three planks on two battens in a frame, let
# into the post at one end. The pictures are cut out of thin board, painted and nailed on, one over another.
#
#   post             the post, its cap and the stones at its foot
#   board.<way>      a board, for the lake, the castle, the falls, the trail and the lookout: the point it
#                    turns about is in the post's middle at half the board's height, and it leaves it along +Z
#   far.post, far.board.<way>   the same from far off
#
# X to the right, Y up, Z out along the board (see kit/house).
#
# Blender -b --factory-startup -P models/picturepost.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import TO_MODEL, House, toned  # noqa: E402
from kit.wayside import packed  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WOOD, DARK, PLANK = '#8a6540', '#5f4328', ['#d3bd90', '#c9b183', '#dbc79c']
SKY, GRASS, WATER, FOAM = '#bcd8e4', '#86a364', '#4a8ab0', '#eef4f2'
WHEEL = '#2b2a29'
START, END, HIGH = 0.22, 1.7, 0.45


def hill(points, low=0.0):
    """A strip of land from edge to edge, `points` its skyline."""
    return [(0, low), (1.3, low)] + [(u, v) for u, v in reversed(points)]


def arc(u, v, r, start_at=0, turn=360, count=10, flat=1.0):
    whole = turn >= 360
    return [(u + math.cos(math.radians(start_at + turn * k / count)) * r, v + math.sin(math.radians(start_at + turn * k / count)) * r * flat)
            for k in range(count if whole else count + 1)]


#: Each picture: its pieces from the back to the front, each an outline on a board 1.3 by 0.8 m and its colour.
PICTURES = {
    'lake': [
        (hill([(0, 0.34), (1.3, 0.34)]), WATER),
        (hill([(0, 0.44), (0.25, 0.5), (0.55, 0.43), (0.9, 0.52), (1.3, 0.42)], 0.34), GRASS),
        ([(0.42, 0.3), (0.52, 0.17), (0.98, 0.17), (1.1, 0.32)], '#a5503c'),
        ([(0.735, 0.3), (0.765, 0.3), (0.76, 0.76), (0.74, 0.76)], DARK),
        ([(0.79, 0.35), (1.06, 0.38), (0.79, 0.73)], FOAM),
        ([(0.71, 0.36), (0.71, 0.66), (0.5, 0.38)], '#d9d2bd'),
        ([(0.1, 0.1), (0.2, 0.13), (0.3, 0.1), (0.2, 0.085)], FOAM),
        ([(1.02, 0.07), (1.12, 0.1), (1.22, 0.07), (1.12, 0.055)], FOAM),
    ],
    'castle': [
        (hill([(0, 0.12), (0.3, 0.24), (1.0, 0.25), (1.3, 0.1)]), GRASS),
        ([(0.36, 0.2), (0.94, 0.2), (0.94, 0.46), (0.88, 0.46), (0.88, 0.42), (0.82, 0.42), (0.82, 0.46), (0.48, 0.46), (0.48, 0.42), (0.42, 0.42), (0.42, 0.46), (0.36, 0.46)], '#a39b8b'),
        ([(0.54, 0.22), (0.76, 0.22), (0.76, 0.64), (0.71, 0.64), (0.71, 0.59), (0.675, 0.59), (0.675, 0.64), (0.625, 0.64), (0.625, 0.59), (0.59, 0.59), (0.59, 0.64), (0.54, 0.64)], '#8f8778'),
        ([(0.595, 0.22), (0.705, 0.22)] + arc(0.65, 0.33, 0.055, 0, 180, 5), DARK),
        ([(0.64, 0.6), (0.656, 0.6), (0.656, 0.78), (0.64, 0.78)], DARK),
        ([(0.66, 0.68), (0.84, 0.725), (0.66, 0.77)], '#c8452e'),
    ],
    'falls': [
        ([(0, 0.06), (0.5, 0.06), (0.53, 0.4), (0.5, 0.72), (0.3, 0.77), (0.0, 0.7)], '#b39c76'),
        ([(0.8, 0.06), (1.3, 0.06), (1.3, 0.66), (1.0, 0.76), (0.78, 0.71), (0.76, 0.4)], '#a89069'),
        ([(0.48, 0.1), (0.82, 0.1), (0.79, 0.4), (0.8, 0.7), (0.5, 0.71), (0.52, 0.4)], FOAM),
        ([(0.58, 0.12), (0.62, 0.12), (0.6, 0.66), (0.575, 0.66)], '#9cc4d4'),
        ([(0.69, 0.12), (0.73, 0.12), (0.735, 0.62), (0.705, 0.62)], '#9cc4d4'),
        (hill([(0, 0.15), (0.4, 0.2), (0.65, 0.17), (0.95, 0.2), (1.3, 0.14)]), WATER),
        (arc(0.56, 0.17, 0.09, 0, 180, 6, 0.6), FOAM),
        (arc(0.75, 0.165, 0.08, 0, 180, 6, 0.6), FOAM),
    ],
    'trail': [
        ([(0, 0), (1.3, 0), (1.3, 0.36), (1.0, 0.3), (0.7, 0.2), (0.3, 0.15), (0, 0.18)], '#8f7350'),
        ([(0.18, 0.15), (0.24, 0.15), (0.225, 0.42), (0.195, 0.42)], '#5a4030'),
        ([(0.03, 0.36), (0.39, 0.36), (0.21, 0.76)], '#4f7a3f'),
        ([(0.56, 0.27), (1.12, 0.41), (1.1, 0.53), (0.96, 0.51), (0.87, 0.6), (0.65, 0.54), (0.63, 0.43), (0.54, 0.39)], '#c4382b'),
        ([(0.69, 0.455), (0.875, 0.5), (0.85, 0.565), (0.69, 0.525)], '#cfe3ea'),
        (arc(0.68, 0.275, 0.085), WHEEL),
        (arc(1.0, 0.36, 0.085), WHEEL),
        (arc(0.68, 0.275, 0.035, count=7), '#c9c7bf'),
        (arc(1.0, 0.36, 0.035, count=7), '#c9c7bf'),
    ],
    'lookout': [
        (hill([(0, 0.4), (0.35, 0.5), (0.6, 0.42), (0.9, 0.56), (1.3, 0.4)], 0.1), '#7c98ab'),
        (hill([(0, 0.14), (0.45, 0.2), (0.9, 0.16), (1.3, 0.28)]), GRASS),
        ([(0.5, 0.17), (0.54, 0.17), (0.54, 0.6), (0.5, 0.6)], DARK),
        ([(0.82, 0.16), (0.86, 0.16), (0.86, 0.6), (0.82, 0.6)], DARK),
        ([(0.44, 0.37), (0.92, 0.37), (0.92, 0.48), (0.89, 0.48), (0.89, 0.41), (0.47, 0.41), (0.47, 0.48), (0.44, 0.48)], '#8a5a38'),
        ([(0.38, 0.57), (0.98, 0.57), (0.68, 0.76)], '#8a3f2b'),
    ],
}

start()
house = House()
#: Where each board is in the file, side by side on the ground: [across, up] of the point it hangs by.
STANDS = {way: (1.0 + 0.6 * k, 0.5) for k, way in enumerate(PICTURES)}


def moved(way):
    """Takes what has been drawn about a board's own point to where it is in the file."""
    x, y = STANDS[way]
    for vert in house.shape.verts:
        vert.co += TO_MODEL @ Vector((x, y, 0))
    return (x, y, 0)


def face(side):
    """One face of a board: along it, up it and out of it, the picture the right way round from either."""
    def place(u, v, d):
        along = START + 0.09 + (u if side > 0 else 1.3 - u)
        return Vector((side * (0.035 + d), v - 0.4, along))
    return place


def board(pieces, plain=False):
    if plain:
        house.box((-0.045, -0.49, START), (0.045, 0.49, END), DARK)
    else:
        for k in range(3):
            house.box((-0.024, -HIGH + 0.3 * k + 0.004, 0.03), (0.024, -HIGH + 0.3 * k + 0.296, END - 0.02), PLANK[k])
        for y in (-HIGH - 0.015, HIGH + 0.015):
            house.box((-0.05, y - 0.03, START), (0.05, y + 0.03, END), DARK)
        for z in (START, END - 0.06):
            house.box((-0.047, -HIGH + 0.016, z), (0.047, HIGH - 0.016, z + 0.06), toned(DARK, 1.12))
    for side in (-1, 1):
        place = face(side)
        house.plate(place, [(0, 0), (1.3, 0), (1.3, 0.8), (0, 0.8)], -0.02 if not plain else 0.0, 0.0 if not plain else 0.014, SKY)
        for k, (outline, colour) in enumerate(pieces):
            if plain and (max(u for u, _ in outline) - min(u for u, _ in outline) < 0.2 or max(v for _, v in outline) - min(v for _, v in outline) < 0.12):
                continue
            if plain and colour == WHEEL:
                outline = outline[::2]
            # A piece that runs to the edge of the board ends just inside the one behind it.
            inner = [(min(1.3 - 0.003 * (k + 1), max(0.003 * (k + 1), u)), min(0.797, max(0.002 * (k + 1), v))) for u, v in outline]
            house.plate(place, inner, -0.005 if not plain else 0.01, (0.005 + 0.0045 * k) if not plain else 0.02 + 0.005 * k, colour)


packed(house, 0, 0, 0.12, ['#9a948a', '#8b857b', '#a8a298'], count=6, moss=True, salt=3)
house.box((-0.085, -0.5, -0.085), (0.085, 4.1, 0.085), WOOD)
house.loft([[Vector((x * r, y, z * r)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, y in ((0.125, 4.09), (0.125, 4.13), (0.02, 4.27))], DARK)
nodes = [house.node('post')]
for way, pieces in PICTURES.items():
    board(pieces)
    nodes.append(house.node('board.' + way, origin=moved(way)))
for node in nodes:
    bake_shade([node], reach=0.25, darkest=0.65)
house.box((-0.085, -0.5, -0.085), (0.085, 4.1, 0.085), WOOD)
house.box((-0.125, 4.09, -0.125), (0.125, 4.2, 0.125), DARK)
house.box((-0.27, -0.2, -0.27), (0.27, 0.12, 0.27), '#9a948a')
nodes = [far_node(house, 'far.post')]
for way, pieces in PICTURES.items():
    board(pieces, plain=True)
    nodes.append(far_node(house, 'far.board.' + way, origin=moved(way)))
for node in nodes:
    bake_shade([node], reach=0.25, darkest=0.85)
export('landmark', __file__)
