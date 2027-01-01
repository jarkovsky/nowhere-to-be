# The washing behind a house: two posts of steel pipe with a bar across their heads, two lines between them, and on
# the lines towels, a sheet, shirts and trousers, pegged by their top corners and blown a little to one side.
#
# The washing is traced from "Towels on a clothes line, Cornwall, District of Truro, England.jpg" on Wikimedia
# Commons, the posts from the drying green in "Gill Syke House, Wakefield, West Yorkshire (22nd August 2023) 005.jpg".
# Taken from them, with a bath towel's 0.7 m of width as the measure:
#   - the posts 6 cm through and 2.2 m high, five metres apart; the lines sag a hand in the middle
#   - a towel hangs from two corners, so that its top edge dips between them, and the wind takes its foot sideways
#   - seven pieces in a row, white, orange, lilac, rose, wine red and sea green, none the same length
# The bars across the posts' heads are as most such posts have them: an assumption, the photographed ones are bare.
#
#   posts   the posts and their lines
#   wash    what hangs on them
# It has no far shape: it stands behind a house and is as cheap as it can be.
#
# Blender -b --factory-startup -P models/washline.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

SPAN, HEAD, ARM, SAG = 5.0, 2.2, 0.42, 0.12
STEEL, ROPE = '#6f7b76', '#d9d6cb'


def height(x):
    """How high the lines hang at `x`."""
    return HEAD - 0.02 - SAG * (1 - (2 * x / SPAN) ** 2)


start()
posts, wash = House(), House()
for side in (-1, 1):
    x = side * SPAN / 2
    posts.pipe([(x, -0.6, 0), (x, HEAD, 0)], 0.032, STEEL, 6)
    posts.beam((x, HEAD, -ARM - 0.05), (x, HEAD, ARM + 0.05), 0.045, 0.045, STEEL)
for z in (-ARM, ARM):
    points = [Vector((SPAN * (k / 6 - 0.5), height(SPAN * (k / 6 - 0.5)), z)) for k in range(7)]
    posts.pipe(points, 0.009, ROPE, 3)


def hung(outline, x, z, colour, blow):
    """A piece of washing pegged at the height of the line at `x`: `outline` is its half, (half the width, how far
    down), from the top to its foot. The wind takes its foot `blow` metres along Z, and its top edge dips between the pegs."""
    faces, thick = [], 0.008

    def spot(u, down, face):
        out = blow * (down / 1.0) ** 1.6 + 0.045 * math.sin(3.1 * u + 5 * down + x)
        dip = 0.05 * (1 - abs(u) / max(outline[0][0], 1e-6)) if down == 0 else 0
        return Vector((x + u + 0.06 * down, height(x) - down - dip, z + out + face * thick))

    rows = [[spot(u, down, 0) for u in (-half, 0, half)] for half, down in outline]
    for face in (-1, 1):
        grid = [[point + Vector((0, 0, face * thick)) for point in row] for row in rows]
        for upper, lower in zip(grid, grid[1:]):
            for k in (0, 1):
                faces.append(([upper[k], upper[k + 1], lower[k + 1], lower[k]], colour if face > 0 else toned(colour, 0.93)))
        rows_of = grid
        if face < 0:
            hind = grid
    edge = lambda grid: [*grid[0], *[row[2] for row in grid[1:-1]], *grid[-1][::-1], *[row[0] for row in grid[-2:0:-1]]]
    front, behind = edge(rows_of), edge(hind)
    for k in range(len(front)):
        n = (k + 1) % len(front)
        faces.append(([front[k], front[n], behind[n], behind[k]], toned(colour, 0.95)))
    wash.solid(faces)


def legs(x, z, colour, blow):
    """A pair of trousers, pegged by the waist."""
    hung([(0.21, 0), (0.24, 0.3)], x, z, colour, blow)
    for side in (-1, 1):
        hung([(0.105, 0.29), (0.085, 1.0)], x + side * 0.125, z, toned(colour, 0.97), blow)


def shirt(x, z, colour, blow):
    """A shirt, hung by its hem: its arms fall beside it."""
    hung([(0.27, 0), (0.27, 0.72)], x, z, colour, blow)
    for side in (-1, 1):
        hung([(0.07, 0.6), (0.06, 1.05)], x + side * 0.3, z, toned(colour, 0.96), blow)


WHITE, ORANGE, LILAC, ROSE, WINE, SEA = '#f1efe8', '#d9742c', '#a9b3da', '#e0a3ae', '#7b2f41', '#a5cdc3'
for x, half, long, colour, blow in ((-1.95, 0.34, 1.25, ORANGE, 0.3), (-1.1, 0.27, 0.95, LILAC, 0.24), (1.15, 0.3, 1.0, ROSE, 0.26), (1.95, 0.3, 1.2, SEA, 0.32)):
    hung([(half, 0), (half, long * 0.5), (half * 0.96, long)], x, ARM, colour, blow)
shirt(0.1, ARM, WHITE, 0.24)
hung([(0.95, 0), (0.95, 0.65), (0.93, 1.3)], -1.05, -ARM, WHITE, 0.3)
legs(0.75, -ARM, '#4b617c', 0.22)
hung([(0.3, 0), (0.29, 0.5), (0.28, 0.95)], 1.75, -ARM, WINE, 0.26)

made = [posts.node('posts'), wash.node('wash')]
bake_shade(made, reach=0.5, darkest=0.72)
export('prop', __file__)
