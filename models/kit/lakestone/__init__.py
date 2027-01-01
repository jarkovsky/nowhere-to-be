"""What the stone ruins of the lakeland are made with, on top of the House of kit/house: rubble walls that have
stood open to the weather for centuries. A wall is one plain shell in the tone of its mortar, its top broken off
as the script says: sloping here, upright there, nowhere level. Of its stones only one in six or so is drawn,
each standing a few centimetres proud of the face in a tone a step off, where the wall's level courses would have
it. Damp and weather are mixed into the colour and the shade corner by corner, so they have no edge anywhere.

A wall is described on a sheet of its own, `u` along it and `y` up, which a function the script gives sets in
space: face(u, y, side, sunk) is the point of the face on `side` (1 its front, -1 its back, 0 the middle of its
thickness), `sunk` metres into the wall from there. Along a straight wall u is metres; round a tower it is an
angle, in radians round the Y axis from the front, +Z, going by the right as seen from the front, +X.
"""
import math

import bmesh
import numpy
from mathutils import Vector

from ..house import TO_MODEL, chance, toned
from ..scene import model_matrix
from ..surface import BASE, _set_shade, _shade_of, linear

TURN = math.pi * 2
#: A corner less than this under a wall's top is left out: the top's own corner does for it.
NEAR = 0.12


def leaning(foot, toward, by):
    """A function that turns a point `by` (radians) over about the level line through `foot` that lies across
    `toward` (an angle), so that what stood upright there leans that way."""
    foot = Vector(foot)
    way = Vector((math.sin(toward), 0, math.cos(toward)))
    axis = Vector((0, 1, 0)).cross(way)
    cos, sin = math.cos(by), math.sin(by)

    def at(point):
        p = point - foot
        return foot + p * cos + axis.cross(p) * sin + axis * axis.dot(p) * (1 - cos)

    return at


def drift(u, y, scale=1.0, salt=0):
    """A number from 0 to 1 that changes slowly from place to place, once in `scale` metres or so."""
    a, b = u / scale, y / scale
    i, j = math.floor(a), math.floor(b)
    s, t = a - i, b - j
    s, t = s * s * (3 - 2 * s), t * t * (3 - 2 * t)
    low = chance(i, j, salt, 2.7) * (1 - s) + chance(i + 1, j, salt, 2.7) * s
    high = chance(i, j + 1, salt, 2.7) * (1 - s) + chance(i + 1, j + 1, salt, 2.7) * s
    return low * (1 - t) + high * t


def crest(stations, tops):
    """How high a wall stands at any place along it, from what ragged() is told of its stations."""
    tops = [(one, one) if isinstance(one, (int, float)) else tuple(one) for one in tops]

    def top(u):
        if u <= stations[0]:
            return tops[0][1]
        for i in range(len(stations) - 1):
            if u <= stations[i + 1]:
                share = (u - stations[i]) / (stations[i + 1] - stations[i])
                return tops[i][1] + (tops[i + 1][0] - tops[i][1]) * share
        return tops[-1][0]

    return top


def ragged(house, face, stations, levels, tops, wall, core, ends=None, holes=(), loop=False, floor=None, tone=None,
           rough=0.1, crease=35, salt=0):
    """A wall as one shell, its top broken off. It has corners at the `stations` along it, in order, and at the
    heights `levels` from its bottom up: one list, or a function that gives the list for (which station, which
    side), so that a doorway can be left clear of them. `tops` says how high it stands at each station: a height,
    or two where it is broken off upright there, (coming to the station, going on from it). The top itself is
    never level across the wall: its two edges and its middle stand up to `rough` off what is given.
    The faces are `wall`, or what `tone(station, low, high, side)` gives for the piece of face between two levels
    and from a station to the next; the top and the breaks are `core`, the two ends `ends`.
    `holes` are openings, each in the face between a station and the next and between two levels: (the station,
    from how high, to how high, from where along, to where, how deep, the colour of its sides, that of its back).
    One with no depth goes through the wall.
    With `loop` the wall comes round to where it began, as a tower's does: its front then stands on a bottom of its
    own, and its back, the inside of the hollow top, on the `floor`.
    What is broken is left in flat faces, and the wall's own faces are round where they turn by less than `crease`.
    Gives back where on the sheet the shell has corners in its faces, [(how far along, how high)]: see clear_of()."""
    count = len(stations)
    pairs = count if loop else count - 1
    tops = [(one, one) if isinstance(one, (int, float)) else tuple(one) for one in tops]
    if not loop:
        tops[0], tops[-1] = (tops[0][1], tops[0][1]), (tops[-1][0], tops[-1][0])
    ends = ends or (core, core)
    rows = levels if callable(levels) else lambda i, side: levels

    def lines(i, which):
        """How high the top's front edge, its middle and its back edge are at a station, before it or after."""
        y = tops[i][which]
        return {1: y - rough * chance(i, salt, 1.3), 0: y + rough * (chance(i, salt, 2.9) - 0.35), -1: y - rough * chance(i, salt, 4.1)}

    def column(i, side):
        """The heights of the corners up one side of the wall at a station."""
        a, b = lines(i, 0)[side], lines(i, 1)[side]
        return sorted({y for y in rows(i, side) if y < max(a, b) - NEAR and abs(y - a) > NEAR and abs(y - b) > NEAR} | {a, b})

    def point(i, y, side):
        return face(stations[i], y, side)

    faces, through = [], {}
    for i in range(pairs):
        j = (i + 1) % count
        span = (stations[j] - stations[i]) % TURN if loop else stations[j] - stations[i]
        for side in (1, -1):
            one = [y for y in column(i, side) if y <= lines(i, 1)[side] + 1e-9]
            two = [y for y in column(j, side) if y <= lines(j, 0)[side] + 1e-9]
            shared = sorted(set(one) & set(two))
            if not shared or shared[0] != one[0]:
                raise ValueError('station %d and the next do not stand on one level' % i)
            for low, high in zip(shared, shared[1:] + [None]):
                left = [y for y in one if y >= low and (high is None or y <= high)]
                right = [y for y in two if y >= low and (high is None or y <= high)]
                ring = [point(i, left[0], side)] + [point(j, y, side) for y in right] + [point(i, y, side) for y in reversed(left[1:])]
                if len(ring) < 3:
                    continue
                colour = tone(i, low, high, side) if tone else wall
                cut = [(n, hole) for n, hole in enumerate(holes) if hole[0] == i and (side > 0 or hole[5] is None)
                       and high is not None and low - 1e-6 <= hole[1] and hole[2] <= high + 1e-6]
                if not cut:
                    faces.append((ring, colour))
                    continue
                if len(cut) > 1 or len(ring) != 4:
                    raise ValueError('an opening needs a plain piece of wall to itself, at station %d' % i)
                n, (_, y0, y1, u0, u1, deep, cheek, back) = cut[0]

                def within(u, y, ring=ring, low=low, high=high, i=i, span=span):
                    s, t = (u - stations[i]) / span, (y - low) / (high - low)
                    return (ring[0].lerp(ring[1], s)).lerp(ring[3].lerp(ring[2], s), t)

                hole = [within(u0, y0), within(u1, y0), within(u1, y1), within(u0, y1)]
                for k in range(4):
                    faces.append(([ring[k], ring[(k + 1) % 4], hole[(k + 1) % 4], hole[k]], colour))
                if deep is None:
                    through.setdefault(n, {})[side] = hole
                    continue
                middle = ((u0 + u1) / 2, (y0 + y1) / 2)
                into = face(*middle, side, deep) - face(*middle, side)
                inner = [corner + into for corner in hole]
                faces += [([hole[k], hole[(k + 1) % 4], inner[(k + 1) % 4], inner[k]], cheek) for k in range(4)]
                faces.append((inner, back))
        # The top between the two stations: from its front edge up or down to its middle, and on to its back edge.
        a, b = lines(i, 1), lines(j, 0)
        edge = [(face(stations[i], a[side], side), face(stations[j], b[side], side)) for side in (1, 0, -1)]
        faces.append(([edge[0][0], edge[0][1], edge[1][1], edge[1][0]], core))
        faces.append(([edge[1][0], edge[1][1], edge[2][1], edge[2][0]], core))
    for n, sides in through.items():
        cheek = holes[n][6]
        faces += [([sides[1][k], sides[1][(k + 1) % 4], sides[-1][(k + 1) % 4], sides[-1][k]], cheek) for k in range(4)]

    for i in range(count):
        before, after = lines(i, 0), lines(i, 1)
        if not loop and i in (0, count - 1):
            ring = [point(i, y, 1) for y in column(i, 1)] + [face(stations[i], after[0], 0)] + [point(i, y, -1) for y in reversed(column(i, -1))]
            faces.append((ring, ends[0 if i == 0 else 1]))
        elif abs(tops[i][0] - tops[i][1]) > 1e-9:
            # Broken off upright: the wall's whole thickness shows, from the lower top to the higher.
            low, high = (before, after) if tops[i][0] < tops[i][1] else (after, before)
            ring = [point(i, y, 1) for y in column(i, 1) if low[1] - 1e-9 <= y <= high[1] + 1e-9] + [face(stations[i], high[0], 0)]
            ring += [point(i, y, -1) for y in reversed(column(i, -1)) if low[-1] - 1e-9 <= y <= high[-1] + 1e-9] + [face(stations[i], low[0], 0)]
            faces.append((ring, core))
    under = [point(i, rows(i, 1)[0], 1) for i in range(count)]
    inside = [point(i, rows(i, -1)[0], -1) for i in range(count)]
    if loop:
        faces += [(under, wall), (inside, floor or core)]
    else:
        faces.append((under + inside[::-1], wall))
    before = len(house.shape.faces)
    house.solid(faces, crease)
    house.shape.faces.ensure_lookup_table()
    broken = house._slot(core)
    for one in house.shape.faces[before:]:
        if one.material_index == broken:
            for line in one.edges:
                line.smooth = False
    return [(stations[i], y) for i in range(count) for side in (1, -1) for y in column(i, side)]


def clear_of(corners, by=0.03, per=1.0):
    """Whether a stone would lie clear of every one of a shell's `corners` (see ragged): what scatter()'s `where`
    asks. The shade of a wall is worked out at its corners, and one with a stone over it comes out dark, which
    spreads from there as a stain across the wall."""
    def clear(u0, u1, y0, y1):
        return not any(u0 - by / per < u < u1 + by / per and y0 - by < y < y1 + by for u, y in corners)

    return clear


def faceted(face, stations, loop=False):
    """The faces of a wall as its shell has them: flat from one station to the next, where `face` may be round.
    What is drawn on a round wall's face goes on this, or it would stand further out of the wall midway between
    two stations than at them."""
    def flat(u, y, side, sunk=0.0):
        count = len(stations)
        for i in range(count if loop else count - 1):
            a = stations[i]
            span = (stations[(i + 1) % count] - a) % TURN if loop else stations[i + 1] - a
            along = (u - a) % TURN if loop else u - a
            if -1e-9 <= along <= span + 1e-9:
                return face(a, y, side, sunk).lerp(face(stations[(i + 1) % count], y, side, sunk), along / span)
        return face(u, y, side, sunk)

    return flat


def bond(k, start, end, block, salt=0):
    """Where the stones of course `k` of a wall meet between `start` and `end`: each from the shortest to the
    longest of `block` long, begun anew for every course so that no joint stands over another for long."""
    at, found, i = start - block[1] * chance(k, salt, 6.7), [], 0
    while at < end:
        found.append(at)
        at += block[0] + (block[1] - block[0]) * chance(k, i, salt, 4.3)
        i += 1
    return found + [at]


def scatter(start, end, low, high, where, rise=(0.17, 0.25), block=(0.24, 0.5), per=1.0, patch=1.6, salt=0):
    """Which stones of a wall to draw, the likeliest first: each (from where along, to where, from how high, to
    how high, its number). The wall from `start` to `end` and from `low` to `high` is taken as laid in level
    courses `rise` high, of stones `block` long, in metres, with `per` metres to one of u. Of those that
    `where(from, to, low, high)` lets stand, the first of the list are the ones to draw: more of them in some
    patches of the wall than in others, as the weather bares them."""
    found = []
    y, k = low, 0
    while y < high:
        tall = rise[0] + (rise[1] - rise[0]) * chance(k, salt, 9.4)
        joints = bond(k, start * per, end * per, block, salt)
        for i, (a, b) in enumerate(zip(joints, joints[1:])):
            u0, u1 = (a + 0.008) / per, (b - 0.008) / per
            if u0 < start or u1 > end or y + tall > high or not where(u0, u1, y, y + tall):
                continue
            often = 0.25 + 1.5 * drift((a + b) / 2, y, patch, salt)
            found.append((chance(k, i, salt, 7.7) / often, (u0, u1, y + 0.006, y + tall - 0.006, k * 1000 + i)))
        y += tall
        k += 1
    return [one for _, one in sorted(found)]


def stone(house, face, side, start, end, low, high, colour, proud=0.03, edge=0.022, per=1.0, salt=0):
    """One stone of a wall's face, drawn: its front standing `proud`, flat, its corners none of them quite where a
    square would have them, and behind it a wedge that goes into the wall to a point, so that it is five corners
    and six triangles. Its sides are dark where they meet the wall, as the joint round a stone is."""
    e = edge / per

    def off(n, by):
        return by * (2 * chance(salt, n, 3.9) - 1)

    front = [face(u + off(n, 0.02) / per, y + off(n + 4, 0.014), side, -proud - off(n + 8, 0.008))
             for n, (u, y) in enumerate(((start + e, low + edge), (end - e, low + edge), (end - e, high - edge), (start + e, high - edge)))]
    # No deeper than keeps the wedge's underside from lying level: the checks would take that for the foot of a thing.
    point = face((start + end) / 2, (low + high) / 2, side, 1.2 * (high - low - 2 * edge) - proud)
    shape = house.shape
    f = [shape.verts.new(TO_MODEL @ corner) for corner in front]
    tip = shape.verts.new(TO_MODEL @ point)
    made = [shape.faces.new(f)] + [shape.faces.new((f[k], f[(k + 1) % 4], tip)) for k in range(4)]
    slot = house._slot(colour)
    for one in made:
        one.material_index = slot
        one.smooth = True
    bmesh.ops.recalc_face_normals(shape, faces=made)
    for line in made[0].edges:
        line.smooth = False


def stones(house, face, side, spots, tones, salt=0, **more):
    """The stones at `spots` (see scatter) drawn on a wall's face, each in one of `tones`."""
    for start, end, low, high, n in spots:
        colour = toned(tones[int(chance(n, salt, 3.3) * len(tones))], 0.97 + 0.06 * chance(n, salt, 5.1))
        stone(house, face, side, start, end, low, high, colour, salt=n + salt, **more)


def lump(house, at, wide, deep, high, turn, colour, tilt=(0.0, 0.0), sunk=0.06, taper=0.78, salt=0):
    """A stone lying loose: on a wall's broken top, or fallen from it and half in the ground. `at` is the middle
    of its underside where that shows, and it goes `sunk` further down, into what it lies on. It is `wide` by
    `deep` and `high`, turned by `turn`, narrower at its top, which tips over by `tilt` along it and across."""
    across = Vector((math.cos(turn), 0, -math.sin(turn)))
    along = Vector((math.sin(turn), 0, math.cos(turn)))
    middle = Vector(at)

    def ring(y, by, lean):
        found = []
        for n, (u, w) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
            a = u * wide / 2 * by * (1 - lean * 0.3 * chance(salt, n, 1.7))
            c = w * deep / 2 * by * (1 - lean * 0.3 * chance(salt, n, 6.3))
            found.append(middle + across * a + along * c + Vector((0, y + lean * (a * tilt[0] + c * tilt[1]), 0)))
        return found

    low, top = ring(-sunk, 1.0, 0), ring(high, taper, 1)
    return house.solid([(low, colour), (top, colour)] + [([low[k], low[(k + 1) % 4], top[(k + 1) % 4], top[k]], colour) for k in range(4)])


def triangles(house):
    """How many triangles what a House has gathered so far will come to."""
    return sum(len(one.verts) - 2 for one in house.shape.faces)


def weather(node, sheet, top, damp, foot=0.0, reach=(0.9, 0.7), strength=(0.4, 0.3), mottle=0.07, salt=0):
    """The weather on a wall, mixed into the colour and the shade of the node it is in corner by corner. `sheet`
    gives where a point of the model is on the wall's sheet, (how far along in metres, how high); `top(u)` how
    high the wall stands there, `foot` (a height, or a function of u) where the ground is. The damp that rises
    from the ground and the wet that soaks in under a broken top turn the stone towards `damp`, most at the foot
    and at the top and none at all a `reach` away from either, in patches; and the whole is a little darker in
    some places than in others, by `mottle` at the most."""
    mesh = node.data
    back, matrix = TO_MODEL.inverted(), model_matrix(node)
    mix, dark = [], []
    for vert in mesh.vertices:
        u, y = sheet(back @ (matrix @ vert.co))
        ground = foot(u) if callable(foot) else foot
        rising = max(0.0, 1 - max(y - ground, 0.0) / reach[0])
        soaked = max(0.0, 1 - max(top(u) - y, 0.0) / reach[1])
        wet = strength[0] * rising * (0.5 + drift(u, y, 1.1, salt + 3)) + strength[1] * soaked * (0.4 + 1.2 * drift(u, y, 0.9, salt + 5))
        mix.append(min(wet, 0.6))
        dark.append(mottle * drift(u, y, 1.3, salt + 7) + 0.1 * min(wet, 0.6))
    index = numpy.empty(len(mesh.loops), dtype=numpy.int32)
    mesh.loops.foreach_get('vertex_index', index)
    layer = mesh.color_attributes[BASE]
    colours = numpy.empty(len(mesh.loops) * 4, dtype=numpy.float32)
    layer.data.foreach_get('color', colours)
    colours = colours.reshape(-1, 4)
    share = numpy.array(mix, dtype=numpy.float32)[index][:, None]
    colours[:, :3] = colours[:, :3] * (1 - share) + numpy.array(linear(damp), dtype=numpy.float32) * share
    layer.data.foreach_set('color', colours.reshape(-1))
    _set_shade(mesh, _shade_of(mesh) * (1 - numpy.array(dark, dtype=numpy.float32)[index]))
