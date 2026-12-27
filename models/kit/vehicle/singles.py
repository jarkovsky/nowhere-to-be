"""What the single-seaters and the motorcycle with its sidecar add to the kit: a skin drawn as a row of
cross-sections along the vehicle (see `skin`), which suits a body that is round all the way round,
lines and rows of slits laid on it, and the wheels these machines have.
"""
import math

import bmesh
from mathutils import Vector

from .buses import through
from .odd import GROOVE, RUBBER, SHADOW, TREAD, plain_wheel, spun
from .skin import Skin
from .solids import bar, join, lathe, move, paint, pipe, prism, slice_at, sweep, turn

__all__ = ['bullet', 'drummed_wheel', 'grooved_wheel', 'leaning', 'ringed', 'sheet', 'slits', 'smooth_skin']


def ringed(stations, along=(), round_=(), ends=(0.0, 0.0), x=0.0):
    """The cage of a skin through `stations` along the vehicle, each the right half of a cross-section:
    the same number of places (x, y, z) from the middle of its foot round to the middle of its top. Both ends
    are closed. `along` are folds that run the length of it, {place number: how sharp} (or a function
    of y), `round_` folds that run round it, {station number: how sharp}, and `ends` how sharp the edges of the two ends are. `x` is where its
    middle stands across the vehicle, for a body off the centre line."""
    mesh = bmesh.new()
    crease = mesh.edges.layers.float.new('crease_edge')
    count = len(stations[0])
    rows = []
    for half in stations:
        right = [mesh.verts.new((x + p[0], p[1], p[2])) for p in half]
        left = [right[0]] + [mesh.verts.new((x - p[0], p[1], p[2])) for p in half[1:-1]] + [right[-1]]
        rows.append((right, left))

    def fold(a, b, much):
        edge = mesh.edges.get((a, b)) if a is not b else None
        if edge:
            edge[crease] = much

    for (right, left), (right2, left2) in zip(rows, rows[1:]):
        for k in range(count - 1):
            mesh.faces.new((right[k], right[k + 1], right2[k + 1], right2[k]))
            mesh.faces.new((left[k + 1], left[k], left2[k], left2[k + 1]))
    for right, left in (rows[0], rows[-1]):
        # Bands from side to side, so that an end may be curved seen from the side.
        for k in range(count - 1):
            corners = list(dict.fromkeys((right[k], right[k + 1], left[k + 1], left[k])))
            mesh.faces.new(corners)
    for k, much in dict(along).items():
        for (right, left), (right2, left2) in zip(rows, rows[1:]):
            y = (right[k].co.y + right2[k].co.y) / 2
            for a, b in ((right, right2), (left, left2)):
                fold(a[k], b[k], much(y) if callable(much) else much)
    for number, much in [*dict(round_).items(), (0, ends[0]), (len(rows) - 1, ends[1])]:
        for side in rows[number]:
            for a, b in zip(side, side[1:]):
                fold(a, b, much)
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    return mesh


def smooth_skin(stations, colour, far=False, levels=1, **folds):
    """A Skin through such stations, which runs through the places given. The far shape is the cage as it is."""
    cage = ringed(stations, **folds)
    return Skin(cage if far else through(cage, -9), colour, 0 if far else levels)


def slits(body, places, wide, view='side', colour='#1b1d20', both=True, **how):
    """A row of narrow dark slits let into a skin, printed on it: `places` are the two ends of the middle of each."""
    for (a0, b0), (a1, b1) in places:
        long = math.dist((a0, b0), (a1, b1))
        a, b = -(b1 - b0) / long * wide / 2, (a1 - a0) / long * wide / 2
        body.ink(body.region([(a0 + a, b0 + b), (a0 - a, b0 - b), (a1 - a, b1 - b), (a1 + a, b1 + b)], view, both=both, **how), colour)


def bullet(at, radius, long, colour, sides=10, way=1):
    """The shell of a lamp or a mirror: open ahead (or behind, with `way` -1), rounded off to a blunt point `long` behind."""
    solid = lathe([(0, -long), (radius * 0.45, -long * 0.86), (radius * 0.85, -long * 0.45), (radius, 0), (0, 0)], sides, colour, axis=1)
    if way < 0:
        turn(solid, 'Z', 180)
    return move(solid, at)


def leaning(outline, out, thick, colour, cuts=()):
    """A board standing along the vehicle, drawn from the side as (y, z), whose inner face stands `out(y)` from the
    middle. Where that is not a straight line, `cuts` are the places along it where the board bends."""
    board = prism(outline, 0, thick, colour)
    if cuts:
        slice_at(board, 1, cuts)
    for vert in board.verts:
        vert.co.x += out(vert.co.y)
    return board


def sheet(rows, thick, colour):
    """A thin plate drawn through rows of places: every row has as many, and the plate is `thick` downwards."""
    rings = [[Vector(p) for p in row] + [Vector(p) - Vector((0, 0, thick)) for p in reversed(row)] for row in rows]
    return sweep(rings, colour)


def grooved_wheel(radius, width, rim, metal, spoke, nut, spokes=10, grooves=4, segments=18, plain=False):
    """A racing wheel of the years when dry tyres had grooves, its face towards +X: a broad tyre with
    `grooves` dark lines round it, on a deep bright wheel with slim spokes in pairs and one nut."""
    if plain:
        return plain_wheel(radius, width, rim, metal)
    half = width / 2
    lip = half - 0.012
    dish = lip - 0.085
    flat = half - 0.045
    tread = []
    pitch = 2 * flat * 0.86 / (grooves - 1)
    for k in range(grooves):
        x = flat * 0.86 - pitch * k
        tread += [(radius, x + 0.006, GROOVE), (radius, x - 0.006, TREAD)]
    solid = spun(
        [
            (0, dish + 0.035, nut),
            (0.042, dish + 0.02, SHADOW),
            (rim - 0.028, dish - 0.02, metal),
            (rim - 0.012, lip - 0.004, metal),
            (rim + 0.010, lip, RUBBER),
            (radius * 0.84, half, RUBBER),
            (radius - 0.012, half - 0.022, TREAD),
            *tread,
            (radius - 0.012, -(half - 0.022), RUBBER),
            (rim + 0.02, -half, SHADOW),
            (0, -(lip - 0.04), SHADOW),
        ],
        segments,
    )
    for k in range(spokes):
        a = 2 * math.pi * (k // 2 * 2 + 0.5) / spokes + (0.23 if k % 2 else -0.23)
        b = 2 * math.pi * (k // 2 * 2 + 0.5) / spokes + (0.09 if k % 2 else -0.09)
        foot, tip = (Vector((x, r * math.cos(t), r * math.sin(t))) for x, r, t in ((dish + 0.012, 0.03, b), (dish + 0.004, rim - 0.022, a)))
        join(solid, bar(foot, tip, 0.020, 0.020, spoke, up=(1, 0, 0)))
    return solid


def drummed_wheel(radius, width, rim, metal, drum, spokes=12, segments=16, plain=False):
    """A motorcycle's wire wheel: a round tyre on a bright rim, laced with wire to a broad brake drum that
    is as wide as the fork lets it be."""
    if plain:
        # Both faces of it are seen, so the disc goes right through.
        face = width / 2 + 0.006
        return join(spun([(0, width / 2, RUBBER), (radius, width / 2, RUBBER), (radius, -width / 2, RUBBER), (0, -width / 2, RUBBER)], 10), spun([(0, face, metal), (rim, face, metal), (rim, -face, metal), (0, -face, metal)], 8))
    half = width / 2
    # Round the tyre and the rim, from the rim's outer edge over the tread to its inner one and back under it.
    outline = [(half * 0.72, rim), (half, rim + 0.026), (half * 0.80, radius - 0.018), (half * 0.28, radius), (-half * 0.28, radius), (-half * 0.80, radius - 0.018), (-half, rim + 0.026), (-half * 0.72, rim), (-half * 0.30, rim - 0.020), (half * 0.30, rim - 0.020)]
    rings = []
    for k in range(segments):
        a = 2 * math.pi * k / segments
        rings.append([Vector((x, r * math.cos(a), r * math.sin(a))) for x, r in outline])
    solid = sweep(rings, RUBBER, loop=True)
    paint(solid, metal, lambda at: at.yz.length < rim + 0.001)
    back = half * 0.90
    join(solid, spun([(0, back + 0.014, drum), (0.026, back + 0.014, drum), (0.080, back - 0.004, drum), (0.086, back - 0.020, drum), (0.086, 0.020 - back, drum), (0.080, 0.004 - back, drum), (0.026, -back - 0.014, drum), (0, -back - 0.014, drum)], 10))
    for k in range(spokes):
        side = 1 if k % 2 else -1
        a = 2 * math.pi * k / spokes
        b = a + side * 0.45
        foot = Vector((side * (back - 0.014), 0.080 * math.cos(a), 0.080 * math.sin(a)))
        join(solid, pipe([foot, Vector((0, (rim - 0.012) * math.cos(b), (rim - 0.012) * math.sin(b)))], 0.0052, metal, 3))
    return solid
