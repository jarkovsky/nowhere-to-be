"""What the timber buildings of the lakeland are made with, on top of the House of kit/house: walls of
hewn logs laid in courses over their chinking, each log a shape of its own that runs on past the corner
of the house, the boarded roof space that sits on them, and the split wood stacked beside them.

A log wall is drawn on the Place of the chinking behind it (see walls() in kit/house). The logs stand
`proud` of that and stop at whatever is let into the wall: a window's casing, a door's frame.
"""
import math

from mathutils import Vector

from ..house import Place, chance, walls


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
