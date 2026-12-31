"""What the timber buildings of the lakeland are made with, on top of the House of kit/house: walls of
hewn logs laid in courses over their chinking, each log a shape of its own that runs on past the corner
of the house, the boarded roof space that sits on them, and the split wood stacked beside them.

A log wall is drawn on the Place of the chinking behind it (see walls() in kit/house). The logs stand
`proud` of that and stop at whatever is let into the wall: a window's casing, a door's frame.
"""
import math
from types import SimpleNamespace

from mathutils import Vector

from ..house import Place, chance, rect, walls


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


def attic(house, length, half, base, apex, colour, openings, soffit, levels=()):
    """The roof space as one solid, `length` along the ridge: a boarded gable at each end, `half` to either side
    at `base` and closing at `apex`, with its openings by 'left' and 'right'; boards under it, where it hangs out
    over the walls; and two slopes for the roof to lie on. Returns the Place of each gable."""
    faces = []
    x = length / 2
    ends = {'left': Place((-x, 0, 0), (0, 0, 1)), 'right': Place((x, 0, 0), (0, 0, -1))}
    for name, on in ends.items():
        house.surface(faces, on, [(base, -half, half), (apex, 0, 0)], openings.get(name, []), colour, levels)
    faces.append(([(-x, base, -half), (x, base, -half), (x, base, half), (-x, base, half)], soffit))
    for side in (-1, 1):
        faces.append(([(-x, base, side * half), (x, base, side * half), (x, apex, 0), (-x, apex, 0)], colour))
    house.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])
    return ends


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


def split_wood(house, place, u0, u1, v0, rows, deep, barks, ends, shades, size=0.24, salt=0):
    """Split logs stacked against something, their sawn ends on `place` from `u0` to `u1`, `rows` high from `v0`
    and reaching `deep` back from it: quarters of a log, point up in the colours `ends` and point down between
    them in `shades`, each row half a piece along from the one under it. The stack is one block, with the end
    of every piece drawn on its face and the lengths of the outermost down its sides; here and there a piece
    stands out of it, and those of the top row lie on it whole."""
    n = max(2, round((u1 - u0) / size))
    w = (u1 - u0) / n
    rise = size * 0.85
    body = rows - 1
    whole = [u0 + k * w for k in range(n + 1)]
    halves = [u0] + [u0 + (k + 0.5) * w for k in range(n)] + [u1]

    def pick(tones, k, row, more):
        return tones[int(chance(k, row, salt + more) * len(tones))]

    def edges(row):
        """Where the corners of a row's pieces are along its foot, and along its top."""
        return (whole, halves) if row % 2 == 0 else (halves, whole)

    def pieces(row):
        """The pieces of a row: (the three corners of its end as (u, v), whether it lies point up)."""
        lo, hi = v0 + row * rise, v0 + (row + 1) * rise
        low, high = edges(row)
        found = []
        for under, over, v, tip, up in ((low, high, lo, hi, True), (high, low, hi, lo, False)):
            for a, b in zip(under, under[1:]):
                # At the ends of a row half a piece is left, with its point over its corner.
                inside = [u for u in over if a + 1e-6 < u < b - 1e-6]
                found.append(([(a, v), (b, v), (inside[0] if inside else u0 if a == u0 else u1, tip)], up))
        return found

    faces = []
    for row in range(body):
        for k, (corners, up) in enumerate(pieces(row)):
            faces.append(([place(u, v) for u, v in corners], pick(ends if up else shades, k, row, 9)))
        # Its two ends, and its back.
        lo, hi = v0 + row * rise, v0 + (row + 1) * rise
        for a, b, more in ((u0, u0, 1), (u1, u1, 2), (u0, u1, 3)):
            d0, d1 = (0.0, -deep) if a == b else (-deep, -deep)
            faces.append(([place(a, lo, d0), place(b, lo, d1), place(b, hi, d1), place(a, hi, d0)], pick(barks, row, more, 5)))
    # Under it and over it: fans from a back corner to every corner along the front.
    for v, along in ((v0, edges(0)[0]), (v0 + body * rise, edges(body - 1)[1])):
        corner = place(u0, v, -deep)
        faces += [([corner, place(a, v), place(b, v)], barks[0]) for a, b in zip(along, along[1:])]
        faces.append(([corner, place(u1, v), place(u1, v, -deep)], barks[0]))
    house.solid(faces)

    def piece(corners, out, back, end, bark, pointed):
        front = [place(u, v, out) for u, v in corners]
        if pointed:
            u, v = (sum(c[0] for c in corners) / 3, sum(c[1] for c in corners) / 3)
            return house.solid([(front, end)] + [([place(u, v, back), front[(i + 1) % 3], front[i]], bark) for i in range(3)])
        rear = [place(u, v, back) for u, v in corners]
        return house.solid([(front, end), (rear, bark)] + [([rear[i], rear[(i + 1) % 3], front[(i + 1) % 3], front[i]], bark) for i in range(3)])

    # A piece here and there that was not pushed home.
    for row in range(body):
        for k, (corners, up) in enumerate(pieces(row)):
            if up and len({u for u, v in corners}) == 3 and chance(k, row, salt + 2) < 0.3:
                piece(corners, 0.03 + 0.05 * chance(row, k, salt), -0.2, pick(ends, k, row, 9), pick(barks, k, row, 5), True)
    # The top row, of which some are gone already.
    for k, (corners, up) in enumerate(pieces(body)):
        if up and len({u for u, v in corners}) == 3 and chance(k, body, salt + 4) < 0.62:
            out = 0.05 * chance(k, 7, salt)
            piece([(u, v + 0.004) for u, v in corners], out, out - deep + 0.03, pick(ends, k, body, 9), pick(barks, k, body, 5), False)
    return house


def stump(house, x, z, low, top, radius, bark, cut, sides=7, salt=0):
    """A length of trunk stood on end: bark round it and its sawn top."""
    turn = chance(x, z, salt) * math.pi
    return house.lathe((x, 0, z), [(radius * 1.06, low, bark), (radius, top - 0.02, bark), (radius * 0.94, top, cut)], bark, sides, 50, turn)


# --- The lean way: a wall is one sheet folded along its courses, and what is let into it is nailed onto it -------


def strips(lines, tones):
    """The faces of a sheet folded along `lines`, each a row of points: a strip from every line to the next, in
    the colour `tones` has for it, or in the colours it lists for the stretches of the strip."""
    faces = []
    for one, two, tone in zip(lines, lines[1:], tones):
        for i in range(len(one) - 1):
            faces.append(([one[i], one[i + 1], two[i + 1], two[i]], tone[i] if isinstance(tone, list) else tone))
    return faces


def profile(courses, proud, round_by):
    """Up the face of a wall of hewn logs: (height, how far out, whether a log starts there) at every fold."""
    folds = []
    for v0, v1 in courses:
        folds += [(v0, 0.0, True), (v0 + round_by, proud, True), (v1 - round_by, proud, True), (v1, 0.0, False)]
    return folds


def log_ring(house, width, depth, courses, tones, chink, x=0.0, z=0.0, proud=0.05, round_by=0.05, salt=0):
    """The log walls of a house `width` by `depth` about (x, z) as one solid, folded round all four of them: each
    of `courses`, (bottom, top), a log whose face stands `proud` of the chinking and is rounded over, in a colour
    of its own on every wall. The logs butt at the corners, where boards cover them; what is let into the walls is
    nailed onto them (see casement)."""
    w, d = width / 2, depth / 2
    lines, colours = [], []
    for k, (v, out, log) in enumerate(profile(courses, proud, round_by)):
        lines.append([Vector((x + a * (w + out), v, z + b * (d + out))) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1), (-1, 1))])
        colours.append([tones[int(chance(k // 4, side, salt) * len(tones))] for side in range(4)] if log else chink)
    faces = strips(lines, colours)
    faces += [(lines[0][:4], chink), (lines[-1][:4], chink)]
    return house.solid(faces, 60)


def log_slab(house, place, half, courses, tones, chink, grain, past=0.2, proud=0.055, round_by=0.045, thick=0.22, gap='#3b2f27', sunk=0.04, salt=0):
    """One wall of hewn logs as one solid, `half` to either side of the middle of its Place and running `past` the
    corner of the house at both ends, where the sawn ends of its logs show in `grain` with the dark of the `gap`
    between them: the logs of the wall round the corner lie in those gaps, half a course higher or lower. Its
    first log is `sunk` into the footing it lies on."""
    reach = half + proud + past
    folds = profile(courses, proud, round_by)
    low, top, back = folds[0][0] - sunk, folds[-1][0], proud - thick
    first = tones[int(chance(0, salt, 3.1) * len(tones))]
    lines = [[place(-reach, low, 0), place(reach, low, 0)]] + [[place(-reach, v, out), place(reach, v, out)] for v, out, _ in folds]
    colours = [first] + [tones[int(chance(k // 4, salt, 3.1) * len(tones))] if log else chink for k, (_, _, log) in enumerate(folds)]
    faces = strips(lines, colours)
    for v in (low, top):
        faces.append(([place(-reach, v, back), place(reach, v, back), place(reach, v, 0), place(-reach, v, 0)], tones[0]))
    for k in range(0, len(folds), 4):
        (v0, _, _), (v1, _, _) = folds[k], folds[k + 3]
        foot = low if k == 0 else v0
        after = folds[k + 4][0] if k + 4 < len(folds) else None
        faces.append(([place(-reach, foot, back), place(reach, foot, back), place(reach, v1, back), place(-reach, v1, back)], tones[0]))
        if after is not None:
            faces.append(([place(-reach, v1, back), place(reach, v1, back), place(reach, after, back), place(-reach, after, back)], tones[0]))
        for u in (-reach, reach):
            end = [place(u, v, out) for v, out, _ in folds[k:k + 4]] + [place(u, v1, back), place(u, foot, back)]
            faces.append((end + ([place(u, foot, 0)] if k == 0 else []), grain))
            if after is not None:
                faces.append(([place(u, v1, 0), place(u, after, 0), place(u, after, back), place(u, v1, back)], gap))
    return house.solid(faces, 60)


def casement(house, place, u, v, wide, high, glass, casing, sash, out=0.085, border=0.09, deep=0.055, inset=0.035, bars=(1, 2), back=0.6):
    """A window nailed onto a wall as one solid, not let into it: its casing `wide` by `high` about (u, v), standing
    `out` of the Place; inside that the sash, slanting in to the glass `deep` behind the casing's face; and
    glazing bars, (upright, level) of them, over the glass. Behind its face the casing closes to a point `back`
    inside the wall, which takes fewer corners than a box and shows as sides cut a little aslant."""
    u0, v0, u1, v1 = u - wide / 2, v - high / 2, u + wide / 2, v + high / 2
    inner = (u0 + border, v0 + border, u1 - border, v1 - border)
    pane = (inner[0] + inset, inner[1] + inset, inner[2] - inset, inner[3] - inset)

    def ring(sides, d):
        return [place(a, b, d) for a, b in rect(*sides)]

    front, hole, glazed, point = ring((u0, v0, u1, v1), out), ring(inner, out), ring(pane, out - deep), place(u, v, -back)
    faces = [(glazed, glass)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(([front[i], front[j], hole[j], hole[i]], casing))
        faces.append(([point, front[j], front[i]], casing))
        faces.append(([hole[i], hole[j], glazed[j], glazed[i]], sash))
    house.solid(faces)
    house.bars(place, pane[0], pane[1], pane[2], pane[3], bars, out - deep, sash, wide=0.04, thick=0.028)
    return SimpleNamespace(outer=rect(u0, v0, u1, v1))


def slab(house, under, thick, colour, below=None, edge=None):
    """A flat slab `thick` over the corners of its underside, which lie in one plane: a sheet of a roof. Returns
    the way out of it."""
    under = [Vector(point) for point in under]
    out = sum(((b - under[0]).cross(c - under[0]) for b, c in zip(under[1:], under[2:])), Vector()).normalized()
    if out.y < 0:
        out = -out
    over = [point + out * thick for point in under]
    faces = [(under, below or colour), (over, colour)]
    for i in range(len(under)):
        j = (i + 1) % len(under)
        faces.append(([under[i], under[j], over[j], over[i]], edge or colour))
    house.solid(faces)
    return out
