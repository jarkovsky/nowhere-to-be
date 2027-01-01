"""What the houses of the port town are made with, on top of the House of kit/house and the boards and windows of kit/coast:
walls of lapped boards round a house and up its gables, windows under a drip board, windows and doors with a round head,
a shop's awning, and the plain shape of such a house for far off.

The town is Bergen's: see models/wharfhouse.py and its neighbours.
"""
import math

from mathutils import Vector

from ..coast import blend, lapped
from ..house import chance, grown, rect, toned, walls
from ..surface import SHADE

#: What the game paints: white in the file, in tones a shade apart, so that no two boards and no two tiles are quite alike.
BOARDS = ['#ffffff', '#f2f2f2', '#f9f9f9']
TILES = ['#ffffff', '#ededed', '#f6f6f6', '#e7e7e7']
UNDER = '#c8c8c8'
STONE, STEP = '#8f8a80', '#a29c90'
IRON = '#33363a'
BRICK, FLUE = '#8d5644', '#5d4a42'


def courses(low, high, pitch):
    """Heights from `low` to `high` about `pitch` apart: where the boards of a wall meet."""
    count = max(1, round((high - low) / pitch))
    return [low + (high - low) * k / count for k in range(count + 1)]


def boards_round(house, width, depth, low, high, pitch=0.43, proud=0.05, lip=0.016, tones=BOARDS, x=0.0, z=0.0):
    """Lapped boards round a box `width` by `depth` with its middle at (x, z), as one solid that runs on round its corners."""
    heights = courses(low, high, pitch)

    def ring(y, out):
        w, d = width / 2 + out, depth / 2 + out
        return [Vector((x - w, y, z + d)), Vector((x + w, y, z + d)), Vector((x + w, y, z - d)), Vector((x - w, y, z - d))]

    faces = [(ring(low, 0), tones[0]), (ring(high, lip), tones[0])]
    for k, (v0, v1) in enumerate(zip(heights, heights[1:])):
        foot, head, under = ring(v0, proud), ring(v1, lip), ring(v0, lip if k else 0)
        for i in range(4):
            j = (i + 1) % 4
            tone = tones[int(chance(k, i * 7 + 3) * len(tones))]
            faces.append(([foot[i], foot[j], head[j], head[i]], tone))
            faces.append(([under[i], under[j], foot[j], foot[i]], toned(tone, 0.72)))
    return house.solid(faces)


def clapboards(house, width, depth, low, eave, ridge, pitch=0.43, proud=0.05, lip=0.016, tones=BOARDS):
    """The walls of a house with its gables to the front and the back, in lapped boards: those up to the eaves, and over them
    those of each gable."""
    boards_round(house, width, depth, low, eave, pitch, proud, lip, tones)
    on = walls(width, depth)
    rise = (ridge - eave) / (width / 2)
    half = lambda v: max(0.02, (ridge - v) / rise)  # noqa: E731
    for k, name in enumerate(('front', 'back')):
        lapped(house, on[name], lambda v: -half(v), half, courses(eave, ridge - 0.06, pitch), tones, proud=proud, lip=lip, back=0.25, salt=k + 5)
    return on


def corner_boards(house, width, depth, low, eave, colour, wide=0.17, out=0.075, x=0.0, z=0.0):
    """An upright board over each corner of the walls, out of both faces."""
    for sx in (-1, 1):
        for sz in (-1, 1):
            at, to = x + sx * width / 2, z + sz * depth / 2
            xs, zs = sorted((at - sx * wide, at + sx * out)), sorted((to - sz * wide, to + sz * out))
            house.box((xs[0], low - 0.01, zs[0]), (xs[1], eave + 0.02, zs[1]), colour, soft=True)


def framed(house, place, inner, glass, frame, casing=0.07, out=0.12, deep=0.065, crease=30):
    """A window or a door set on a boarded wall, whose boards go on behind it: what is seen in it has the outline `inner` and
    lies `deep` out of the wall, in a casing `casing` wide that follows the outline round and stands `out` of the wall."""
    outer = grown(inner, casing)
    # Its back is a little way into the wall, not in the wall's face.
    faces = [([place(*at, deep) for at in inner], glass), ([place(*at, -0.015) for at in outer], frame)]
    for i in range(len(inner)):
        j = (i + 1) % len(inner)
        faces.append(([place(*outer[i], out), place(*outer[j], out), place(*inner[j], out), place(*inner[i], out)], frame))
        faces.append(([place(*outer[i], -0.015), place(*outer[j], -0.015), place(*outer[j], out), place(*outer[i], out)], frame))
        faces.append(([place(*inner[i], deep), place(*inner[j], deep), place(*inner[j], out), place(*inner[i], out)], toned(frame, 0.86)))
    return house.solid(faces, crease)


def sash(house, place, u, v, width, height, glass, frame, bars=(1, 2), casing=0.07, leads=None, deep=0.065):
    """A window with square corners, `width` by `height` of glass with its middle at (u, v), its bars (upright, level) in the
    colour `leads` or the frame's. A door is one without bars."""
    w, h = width / 2, height / 2
    framed(house, place, rect(u - w, v - h, u + w, v + h), glass, frame, casing, deep=deep)
    house.bars(place, u - w, v - h, u + w, v + h, bars, deep, leads or frame, wide=0.045, thick=0.03)


def window(house, boards, place, u, v, width, height, glass, frame, casing, bars=(1, 2), trim=0.07):
    """A window in a narrow `frame`, under a drip board and over a sill, both on the node `boards` in the colour `casing`:
    the wall's own, or white."""
    sash(house, place, u, v, width, height, glass, frame, bars=bars, casing=trim)
    half, top = width / 2 + trim, height / 2 + trim
    boards.sill(place, u - half - 0.1, u + half + 0.1, v + top + 0.07, 0.17, casing, thick=0.07, back=0.0)
    boards.sill(place, u - half - 0.06, u + half + 0.06, v - top + 0.005, 0.16, casing, thick=0.07, back=0.0)


def arched(u, low, spring, half, steps=6):
    """The outline of an opening with a round head: `half` to either side of `u`, upright to `spring` and round above it."""
    return [(u - half, low), (u + half, low)] + [(u + half * math.cos(math.pi * k / steps), spring + half * math.sin(math.pi * k / steps))
                                                 for k in range(steps + 1)]


def round_headed(house, place, u, low, spring, half, glass, frame, leads, casing=0.13, out=0.12, deep=0.065, bars=True):
    """A window with a round head, in a casing of boards that follows it round, its bars an upright and two level ones."""
    framed(house, place, arched(u, low, spring, half), glass, frame, casing, out, deep, crease=40)
    if bars:
        house.bar(place(u, low, deep), place(u, spring + half, deep), place.out, 0.05, 0.03, leads)
        for v in (low + (spring - low) * 0.5, spring):
            house.bar(place(u - half, v, deep), place(u + half, v, deep), place.out, 0.05, 0.03, leads)


def awning(house, place, u, v, wide, canvas, drop=0.62, out=0.85, hem=0.17):
    """A shop's awning let down over its window: canvas on a frame, with a hem along its front and cheeks that close its ends."""
    ring = [(0.02, v), (out, v - drop), (out, v - drop - hem), (0.02, v - drop - hem)]
    house.loft([[place(a, y, d) for d, y in ring] for a in (u - wide / 2, u + wide / 2)],
               [canvas, toned(canvas, 0.94), toned(canvas, 0.6), canvas], ends=toned(canvas, 0.9))


def gable_far(house, width, depth, low, eave, ridge, tone, levels=()):
    """The walls from far off: one plain gabled solid as far out as the boards are on the whole."""
    house.gabled(width + 0.07, depth + 0.07, low, eave, ridge, tone, {}, axis='z', levels=levels)


PLAIN = blend(BOARDS)


def shade_boards(node, eave, head=0.8, under=0.55, eaves=0.72):
    """Shades the lapped boards of `node` by rule, once the rest of it is baked: each light at its foot and darker up under
    the board that laps over it, and the last ones below the eaves darker. A board's own corners are at the ends of the
    wall, under the roof or beside a corner board, and what is baked there would be the shade of the whole board: a gable's
    would all be as dark as its edge."""
    mesh = node.data
    shade = mesh.attributes[SHADE].data
    for face in mesh.polygons:
        tilt = face.normal.z
        if tilt < -0.99 and max(mesh.vertices[v].co.z for v in face.vertices) > 0.5 and face.area > 0.01:
            # A lap seen from below: the sills' undersides are as dark.
            for corner in face.loop_indices:
                shade[corner].value = min(shade[corner].value, under)
        if not 0.02 < tilt < 0.2:
            continue
        heights = [mesh.vertices[mesh.loops[corner].vertex_index].co.z for corner in face.loop_indices]
        foot, top = min(heights), max(heights)
        for corner, y in zip(face.loop_indices, heights):
            value = 1.0 if y - foot < top - y else head
            if y < eave + 0.05 and abs(face.normal.x) > 0.5:
                value *= 1 - (1 - eaves) * max(0.0, 1 - (eave - y) / 0.9)
            shade[corner].value = round(value * 255) / 255


def no_darker(nodes, least=0.3):
    """Lifts the shade of every corner of `nodes` that is under `least`, the darkest a model file may hold: a far roof takes
    the shade of what is under the near one's eaves, which was dark already."""
    for node in nodes:
        for corner in node.data.attributes[SHADE].data:
            corner.value = max(corner.value, least)
