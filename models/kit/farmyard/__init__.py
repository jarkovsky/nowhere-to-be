"""What the timber outbuildings of a farm share: the byre, the sty, the barn. Walls of hewn logs, each a shape of its own, on a
footing of stone, the roof space boarded upright at its ends, and a roof of split shingles gone grey.

A building here is two nodes, `body` and `roof`, and `far` for far away; nothing of it is painted by the game.
"""
from mathutils import Vector

from ..house import House, Opening, chance, rect, walls
from ..lakeland import attic
from ..village import planked
from ..works.base import bake_shade, darken_low

#: Shingles of split spruce that the weather has turned grey, their underside and the edge of the eaves.
SHINGLES = ['#6f665d', '#625a52', '#7a7066', '#6a6058']
UNDER, EDGE = '#55463a', '#4a423b'
#: The inside of a building seen through its open door.
DARKNESS = '#1f1b18'


def bounds(opening):
    """The box round all of an Opening, its casing included: (left, bottom, right, top) on its wall."""
    us, vs = zip(*opening.outer)
    return min(us), min(vs), max(us), max(vs)


def storey(house, width, depth, base, top, colour, openings, levels=()):
    """Four walls `width` by `depth` about the middle from `base` to `top`, closed over and under, with the
    openings of each wall by its name. Returns the Place of each wall."""
    faces = []
    w, d = width / 2, depth / 2
    places = walls(width, depth)
    for name, on in places.items():
        half = w if name in ('front', 'back') else d
        house.surface(faces, on, [(base, -half, half), (top, -half, half)], openings.get(name, []), colour, levels)
    for y in (base, top):
        faces.append(([(-w, y, -d), (w, y, -d), (w, y, d), (-w, y, d)], colour))
    house.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])
    return places


def log(house, place, u0, u1, v0, v1, tone, proud=0.055, thick=0.22, round_by=0.045, grain=None):
    """One hewn log on a wall from `u0` to `u1`, between the heights `v0` and `v1`: its face `proud` of the
    chinking and rounded over at its top and bottom edge. With `grain` it is one whose sawn ends show, in that
    colour, and it is `thick` through; without, only what stands out of the wall is made of it."""
    if grain:
        back = proud - thick
        section = [(back, v0), (proud - round_by, v0), (proud, v0 + round_by), (proud, v1 - round_by), (proud - round_by, v1), (back, v1)]
    else:
        section = [(-0.02, v0), (proud, v0 + round_by), (proud, v1 - round_by), (-0.02, v1)]
    return house.loft([[place(u, v, d) for d, v in section] for u in (u0, u1)], tone, 60, ends=grain)


def log_wall(house, place, half, courses, holes, tones, past=0.2, proud=0.055, thick=0.22, grain=None, salt=0):
    """The logs of one wall, `half` to either side of the middle of its Place: one to each of `courses`, (bottom,
    top), running `past` the corner of the house at both ends and broken where an Opening of `holes` is let in."""
    taken = [bounds(hole) for hole in holes]
    reach = half + proud + past
    for k, (v0, v1) in enumerate(courses):
        tone = tones[int(chance(k, salt, 3.1) * len(tones))]
        cuts = sorted((a, c) for a, b, c, d in taken if b < v1 - 1e-4 and d > v0 + 1e-4)
        u = -reach
        for a, c in cuts + [(reach, reach)]:
            if a - u > 0.05:
                # Only a length that runs out past a corner shows a sawn end.
                log(house, place, u, a, v0, v1, tone, proud, thick, grain=grain if u == -reach or a == reach else None)
            u = max(u, c)
    return house


def log_walls(house, length, depth, sill, pitch, log, count, tones, chink, grain, openings, past=0.13, proud=0.05, salt=0):
    """Four walls of logs, `length` by `depth` over their faces, on a footing whose top is `sill`: `count` courses
    of `log` every `pitch` in the long walls and half a log more on top, and in the end walls the same half a course
    higher over half a log at the foot, so that they cross at the corners. `chink` shows between them. `openings`
    lists each wall's by its name. Returns the Place of each wall, and how high the walls are."""
    gap = pitch - log
    whole = [(sill + k * pitch, sill + k * pitch + log) for k in range(count)]
    top = sill + (count + 0.5) * pitch - gap
    long_courses = whole + [(sill + count * pitch, top)]
    end_courses = [(sill, sill + pitch / 2 - gap)] + [(a + pitch / 2, b + pitch / 2) for a, b in whole]
    on = storey(house, length - 2 * proud, depth - 2 * proud, sill - 0.05, top + 0.1, chink, openings)
    for n, name in enumerate(('front', 'back', 'left', 'right')):
        long = name in ('front', 'back')
        half = (length if long else depth) / 2 - proud
        log_wall(house, on[name], half, long_courses if long else end_courses, openings.get(name, []), tones, past, proud, grain=grain, salt=salt + n)
    return on, top


def doorway(u0, u1, v0, v1, frame, fill, wide=0.1, out=0.075, deep=0.1):
    """A doorway in a log wall, as an Opening: a frame of planks `wide` round it, standing `out` of the chinking,
    and `fill` set `deep` back in it: the dark of the inside, or the boards of a shut door."""
    return Opening(rect(u0, v0, u1, v1), [(wide, 0.0, frame), (wide, out, frame), (0.0, out, frame), (0.0, -deep, frame)], fill, foot=False)


def footing(house, length, depth, sill, colour, top, out=0.08, sunk=1.0):
    """The stone the logs lie on, a metre into the ground for a yard that slopes."""
    house.box((-length / 2 - out, -sunk, -depth / 2 - out), (length / 2 + out, sill, depth / 2 + out), colour, bevel=0.04, top=top)


def gable_boards(house, place, half, foot, apex, tones, thick=0.03, width=0.19):
    """Upright boards over the end of a roof space that is `half` to either side at `foot` and closes at `apex`, on
    the Place of that end: every board in one of `tones`. Each half is a run of its own, a crack apart at the top,
    since the top of a run of boards slopes one way only."""
    steep = (apex - foot) / half
    inner = half - 0.04
    count = max(1, round(inner / width))
    for u0, u1 in ((-inner + 0.02, -0.012), (0.012, inner - 0.02)):
        planked(house, place.moved(d=thick), u0, u1, foot - 0.03, lambda u: foot + steep * (inner - abs(u)), thick + 0.02, tones, count)


def boarded_attic(house, length, half, foot, apex, tones, under, thick=0.03, width=0.19):
    """The roof space, `length` along the ridge (see attic in kit/lakeland), each end of it boarded upright, every
    board in one of `tones`. Returns the Place of each end."""
    ends = attic(house, length, half, foot, apex, tones[0], {}, under)
    for place in ends.values():
        gable_boards(house, place, half, foot, apex, tones, thick, width)
    return ends


def roof_slab(house, x0, x1, reach, eave, ridge, colour, thick=0.16):
    """Both slopes of a roof as one folded slab from x0 to x1: `reach` to each side of the ridge, where it is `eave` high."""
    section = [(-reach, eave), (0, ridge), (reach, eave), (reach, eave + thick), (0, ridge + thick * 1.2), (-reach, eave + thick)]
    house.loft([[Vector((x, y, z)) for z, y in section] for x in (x0, x1)], colour)


def plain_doorway(u0, u1, v0, v1, frame, fill, wide=0.1):
    """The same doorway for the far shape: its frame flat on the wall, and `fill` a finger back in it."""
    return Opening(rect(u0, v0, u1, v1), [(wide, 0.0, frame), (0.0, 0.0, frame), (0.0, -0.02, frame)], fill, foot=False)


def far_shape(length, depth, sill, foot, half, apex, wall, stone, board, under, roof, openings=None, extras=(), out=0.08, sunk=1.0,
              reach=1.0, darkest=0.55, low=1.0):
    """The building from far away, as the node `far`: its walls in one colour with their doorways in theirs, its
    footing, the roof space, and what `roof(house)` and each of `extras` add to the House given. Shaded as the near
    shape is, and darkened up to `low` as it is."""
    house = House()
    # Cut across at a few heights, so that its shade goes by height as that of the logs does.
    storey(house, length, depth, sill - 0.03, foot + 0.05, wall, openings or {}, levels=(sill + 0.45, sill + 1.1, foot - 0.45))
    house.box((-length / 2 - out, -sunk, -depth / 2 - out), (length / 2 + out, sill, depth / 2 + out), stone)
    attic(house, length + 0.14, half, foot, apex, board, {}, under)
    roof(house)
    for extra in extras:
        extra(house)
    far = house.node('far')
    bake_shade([far], reach=reach, darkest=darkest)
    darken_low(far, 0.0, low, 0.1)
    return far


def said(nodes):
    """Prints how many triangles each node takes."""
    for node in nodes:
        print('NOTE', node.name, sum(len(face.vertices) - 2 for face in node.data.polygons))
