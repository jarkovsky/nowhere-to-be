"""What the small places of the valley are made with, on top of the kit for houses: sawn posts and the braces
that hold them, fences of upright boards, walls of them, flights of open steps, round piles, rope, boards cut to
a curve. In that kit's frame: X to the right, Y up, Z out of the front.
"""
import math

from mathutils import Vector

from ..forms import _curve
from ..house import chance, toned

__all__ = ['battens', 'board', 'brace', 'coil', 'curve', 'edges', 'flight', 'hoop', 'logs', 'pickets', 'pile', 'planked', 'rope', 'squared',
           'upright']


def curve(places, values):
    """A smooth line through `values` at `places` that never swings past them, as a function of the place."""
    return _curve(list(places), list(values))


def board(house, left, right, thick, tone, edge=None):
    """A board lying between its two long edges, each a row of points with as many in one as in the other, its
    top through them and `thick` below it: a floor board cut to the side of a boat. `edge` is the colour of its
    sawn sides, if not its own."""
    down = Vector((0, -thick, 0))
    top = [Vector(point) for point in left] + [Vector(point) for point in reversed(right)]
    under = [point + down for point in top]
    faces = [(top, tone), (list(reversed(under)), tone)]
    for i in range(len(top)):
        j = (i + 1) % len(top)
        faces.append(([top[i], under[i], under[j], top[j]], edge or tone))
    return house.solid(faces)


def upright(house, x, z, low, top, wide, tone, deep=None):
    """A sawn post from `low` to `top`, `wide` across and `deep` through (square unless given)."""
    w, d = wide / 2, (deep or wide) / 2
    return house.box((x - w, low, z - d), (x + w, top, z + d), tone)


def squared(house, start, end, wide, high, tone, up=(0, 1, 0)):
    """A sawn timber from one point to another with crisp edges, `wide` across and `high` along `up`."""
    return house.beam(start, end, wide, high, tone, up, soft=False)


def brace(house, foot, head, deep, thick, tone):
    """A brace from a post up to a beam, both in one upright plane: `deep` in that plane and `thick` through it.
    Its ends are cut upright at the post and level under the beam, so nothing of it stands out past either."""
    foot, head = Vector(foot), Vector(head)
    run = Vector((head.x - foot.x, 0, head.z - foot.z))
    along = run.normalized()
    through = along.cross(Vector((0, 1, 0))) * (thick / 2)
    rise = head.y - foot.y
    slope = rise / run.length
    # The section where it leaves the post is upright, and where it meets the beam it is level.
    tall = deep * math.hypot(1, slope)
    long = deep * math.hypot(1, 1 / slope)
    rings = [
        [foot - through + Vector((0, -tall / 2, 0)), foot + through + Vector((0, -tall / 2, 0)),
         foot + through + Vector((0, tall / 2, 0)), foot - through + Vector((0, tall / 2, 0))],
        [head - through + along * (long / 2), head + through + along * (long / 2),
         head + through - along * (long / 2), head - through - along * (long / 2)],
    ]
    return house.loft(rings, tone)


def pickets(house, start, end, low, top, tones, face, wide=0.13, pitch=0.19, thick=0.024, rail=None, salt=0, point=0.05, slot=0.06):
    """A rail of upright palings from one point to another on the level, each cut to a blunt point, under a
    hand rail that lies over their heads, and nailed to two ledges. `low` and `top` are heights; `face` is the
    way the palings are from the ledges."""
    start, end = Vector((start[0], 0, start[1])), Vector((end[0], 0, end[1]))
    span = end - start
    length = span.length
    along = span.normalized()
    side = Vector(face).normalized()
    count = max(1, round(length / pitch))
    each = length / count
    lift = Vector((0, 1, 0))
    for k in range(count):
        middle = start + along * (each * (k + 0.5))
        tone = toned(tones[int(chance(k, salt, 2.3) * len(tones))], 0.95 + 0.1 * chance(k, salt, 7.1))
        a, b = middle - along * (wide / 2), middle + along * (wide / 2)
        head = top - slot - 0.015 * chance(k, salt, 4.4)

        def ring(off):
            return [a + off + lift * low, b + off + lift * low, b + off + lift * (head - point), middle + off + lift * head, a + off + lift * (head - point)]

        one, two = ring(side * 0.024), ring(side * (0.024 + thick))
        faces = [(one, tone), (two, tone)]
        for i in range(5):
            j = (i + 1) % 5
            faces.append(([one[i], one[j], two[j], two[i]], tone))
        house.solid(faces)
    rail = rail or tones[0]
    house.beam(start + lift * (top + 0.025), end + lift * (top + 0.025), 0.12, 0.05, rail)
    for height in (low + 0.2, top - 0.28):
        house.beam(start + lift * height, end + lift * height, 0.046, 0.085, toned(rail, 0.9))


def battens(house, place, u0, u1, base, top, holes, tone, pitch=0.3, wide=0.06, thick=0.025, first=None):
    """The laths over the joints of an upright boarded wall from `u0` to `u1`, from `base` up to `top(u)`, broken
    where an Opening of `holes` is."""
    taken = []
    for hole in holes:
        us, vs = zip(*hole.outer)
        taken.append((min(us), min(vs), max(us), max(vs)))
    count = int((u1 - u0) / pitch)
    u = u0 + ((u1 - u0) - (count - 1) * pitch) / 2 if first is None else first
    while u < u1 - wide:
        v, end = base, top(u)
        for a, b, c, d in sorted(taken, key=lambda hole: hole[1]):
            if a - 0.03 < u < c + 0.03 and b < end:
                if b - v > 0.15:
                    house.bar(place(u, v), place(u, b), place.out, wide, thick, tone)
                v = max(v, d)
        if end - v > 0.15:
            house.bar(place(u, v), place(u, end), place.out, wide, thick, tone)
        u += pitch


def flight(house, top, foot, wide, steps, string, tread, thick=0.045, rail=None):
    """Open steps from `top`, the middle of the edge of a floor, down to `foot` on the ground: boards between
    two strings, and with `rail` a hand rail on a post at the foot of each. Returns the way along it on the
    level and across it."""
    top, foot = Vector(top), Vector(foot)
    run = Vector((foot.x - top.x, 0, foot.z - top.z))
    along = run.normalized()
    side = Vector((along.z, 0, -along.x))
    fall = top.y - foot.y
    going = run.length / steps
    rise = fall / (steps + 1)
    lift = Vector((0, 1, 0))

    def on(s, y=0.0):
        """The point `s` along the flight on the line through the front edges of its steps, and `y` over it."""
        return top + along * s + lift * (y - rise * (s / going + 0.5))

    for k in range(steps):
        at = top + along * (going * (k + 0.5)) - lift * (rise * (k + 1))
        tone = toned(tread, 0.95 + 0.1 * chance(k, 3.3))
        house.box((-wide / 2 + 0.02, -thick, -going / 2 - 0.02), (wide / 2 - 0.02, 0, going / 2 + 0.02), tone,
                  lambda u, v, d, at=at: at + side * u + lift * v + along * d)
    for edge in (-1, 1):
        out = side * (edge * (wide / 2 + 0.005))
        squared(house, on(-0.12, -0.07) + out, on(run.length + 0.5, -0.07) + out, 0.05, 0.27, string)
        if rail:
            end = run.length - going * 0.5
            post = foot + along * (end - run.length) + out
            house.box((post.x - 0.045, foot.y - 0.3, post.z - 0.045), (post.x + 0.045, on(end, 0.98).y, post.z + 0.045), string)
            squared(house, on(-0.1, 0.95) + out, on(end + 0.1, 0.95) + out, 0.07, 0.045, rail)
            squared(house, on(0.05, 0.5) + out, on(end, 0.5) + out, 0.035, 0.07, toned(rail, 0.9))
    return along, side


def logs(house, at, along, across, rows, length, radius, barks, end, salt=0, sides=6, swell=1.0):
    """Split firewood stacked on the ground from `at`, the left end of its foot: `rows` gives how many lie in each
    layer from the ground up. They lie `along`, their pale ends showing, side by side `across`. With `swell` over 1
    they are that much thicker than the room each has, and lie pressed into one another."""
    at, along, across = Vector(at), Vector(along).normalized(), Vector(across).normalized()
    lift = Vector((0, 1, 0))
    for row, count in enumerate(rows):
        for k in range(count):
            # None thicker than the room it has, so that no two run into each other.
            r = radius * (0.8 + 0.2 * chance(k, row, salt)) * swell
            shift = (rows[0] - count) * radius + radius * 0.25 * (chance(k, row, salt, 5.0) - 0.5)
            middle = at + across * (shift + radius * (2 * k + 1)) + lift * (radius * (0.95 + row * 1.74))
            back = 0.06 * (chance(k, row, salt, 9.0) - 0.5)
            turn = chance(k, row, salt, 2.0)
            rings = []
            for d in (-length / 2 + back, length / 2 + back):
                rings.append([middle + along * d + (across * math.cos(2 * math.pi * (i + turn) / sides) + lift * math.sin(2 * math.pi * (i + turn) / sides)) * r
                              for i in range(sides)])
            house.loft(rings, barks[int(chance(k, row, salt, 3.0) * len(barks))], 75, ends=toned(end, 0.94 + 0.12 * chance(k, row, salt, 4.0)))


def hoop(house, centre, axis, radius, thick, tones, sides=12, round=6, parts=4):
    """A ring about `centre` whose hole looks along `axis`: a lifebuoy, in `parts` of each of `tones` in turn."""
    centre, axis = Vector(centre), Vector(axis).normalized()
    a = axis.orthogonal().normalized()
    b = axis.cross(a)
    rings = []
    for i in range(sides):
        turn = 2 * math.pi * i / sides
        out = a * math.cos(turn) + b * math.sin(turn)
        rings.append([centre + out * (radius + thick * math.cos(2 * math.pi * n / round)) + axis * (thick * 0.8 * math.sin(2 * math.pi * n / round)) for n in range(round)])
    faces = []
    for i in range(sides):
        one, two = rings[i], rings[(i + 1) % sides]
        tone = tones[(i * parts * len(tones) // sides) % len(tones)] if len(tones) > 1 else tones[0]
        for n in range(round):
            m = (n + 1) % round
            faces.append(([one[n], one[m], two[m], two[n]], tone))
    return house.solid(faces, 80)


def pile(house, x, z, low, top, radius, tones, sides=8, wet=None, lean=0.0, salt=0):
    """A round pile driven into the bed, a little thinner and paler at its head, which is cut off flat with a
    worn edge. Below `wet` it is dark, as far as the water comes."""
    bark, head = tones
    profile = [(radius * 1.04, low, toned(bark, 0.6) if wet is not None else bark)]
    if wet is not None:
        profile += [(radius * 1.02, wet, toned(bark, 0.6)), (radius * 1.01, wet + 0.04, bark)]
    profile += [(radius * 0.95, top - 0.03, head), (radius * 0.86, top, head)]
    phase = 0.4 * chance(salt, 1.9)
    return house.lathe((x + lean, 0, z), profile, bark, sides, 50, phase)


def rope(house, points, radius, tone, sides=5):
    """A rope through `points`."""
    return house.pipe(points, radius, tone, sides, 80)


def coil(house, at, radius, thick, tone, turns=3, sides=10):
    """Rope coiled down flat on a floor about `at`, each turn inside and a little over the last."""
    x, y, z = at
    for k in range(turns):
        r = radius - k * thick * 1.7
        ring = []
        for i in range(sides):
            turn = 2 * math.pi * i / sides
            ring.append((x + math.cos(turn) * r, y + thick * (0.9 + k * 0.5), z + math.sin(turn) * r))
        loop = []
        for i in range(sides):
            a, b = Vector(ring[i]), Vector(ring[(i + 1) % sides])
            loop.append((a, b))
        # A closed ring of rope: a square section swept round.
        rings = []
        for i in range(sides):
            turn = 2 * math.pi * i / sides
            out = Vector((math.cos(turn), 0, math.sin(turn)))
            centre = Vector(ring[i])
            rings.append([centre + out * thick, centre + Vector((0, thick, 0)), centre - out * thick, centre - Vector((0, thick, 0))])
        faces = []
        for i in range(sides):
            one, two = rings[i], rings[(i + 1) % sides]
            for n in range(4):
                m = (n + 1) % 4
                faces.append(([one[n], one[m], two[m], two[n]], tone))
        house.solid(faces, 80)


def edges(start, end, about, salt=0, at=()):
    """Where the edges of boards about `about` wide come between `start` and `end`, no two boards quite as wide
    as each other, with an edge at each place of `at` that lies between."""
    marks = [start] + sorted(u for u in at if start + 0.05 < u < end - 0.05) + [end]
    out = [start]
    for a, b in zip(marks, marks[1:]):
        count = max(1, round((b - a) / about))
        shares = [0.8 + 0.4 * chance(k, salt, a) for k in range(count)]
        whole, u = sum(shares), a
        for share in shares[:-1]:
            u += (b - a) * share / whole
            out.append(u)
        out.append(b)
    return out


def planked(house, place, marks, low, top, tones, thick=0.03, proud=0.014, salt=0, back=None, heads=None):
    """A wall of upright boards on `place`, as one solid: `marks` are the edges of the boards along it, `low` the
    height of their feet and `top(u)` that of their heads, straight from one edge to the next. Every other board
    stands `proud` of its neighbours, so that each joint is a step, and each is of a tone of its own. `back` is
    the colour of the side away from `place`, and `heads` that of the heads and feet."""
    count = len(marks) - 1
    deep = [thick + (k % 2) * proud + 0.004 * chance(k, salt, 2.6) for k in range(count)]
    tone = [toned(tones[int(chance(k, salt, 7.1) * len(tones))], 0.94 + 0.12 * chance(k, salt, 4.4)) for k in range(count)]
    high = [top(u) for u in marks]
    ends = heads or toned(tones[0], 0.8)
    faces = []
    for k in range(count):
        a, b = marks[k], marks[k + 1]
        faces.append(([place(a, low, deep[k]), place(b, low, deep[k]), place(b, high[k + 1], deep[k]), place(a, high[k], deep[k])], tone[k]))
        if k + 1 < count:
            # The joint: the side of whichever of the two boards stands out.
            side = toned(tone[k] if deep[k] > deep[k + 1] else tone[k + 1], 0.72)
            faces.append(([place(b, low, deep[k]), place(b, low, deep[k + 1]), place(b, high[k + 1], deep[k + 1]), place(b, high[k + 1], deep[k])], side))
    faces.append(([place(marks[0], low, 0), place(marks[0], low, deep[0]), place(marks[0], high[0], deep[0]), place(marks[0], high[0], 0)], toned(tone[0], 0.8)))
    faces.append(([place(marks[-1], low, 0), place(marks[-1], low, deep[-1]), place(marks[-1], high[-1], deep[-1]), place(marks[-1], high[-1], 0)],
                  toned(tone[-1], 0.8)))

    def profile(height, first, last):
        """The outline of the boards `first` to `last` seen from above, at the heights `height(k)` of their edges."""
        ring = [place(marks[first], height(first), 0), place(marks[last + 1], height(last + 1), 0)]
        for k in range(last, first - 1, -1):
            ring += [place(marks[k + 1], height(k + 1), deep[k]), place(marks[k], height(k), deep[k])]
        return ring

    faces.append((profile(lambda k: low, 0, count - 1), ends))
    # The heads: one face for each run of boards whose heads are in one line.
    bends = [0]
    for k in range(1, count):
        if abs((high[k + 1] - high[k]) / (marks[k + 1] - marks[k]) - (high[k] - high[k - 1]) / (marks[k] - marks[k - 1])) > 1e-4:
            bends.append(k)
    bends.append(count)
    for first, last in zip(bends, bends[1:]):
        faces.append((profile(lambda i: high[i], first, last - 1), ends))
    faces.append(([place(marks[0], low, 0), place(marks[-1], low, 0)] + [place(marks[k], high[k], 0) for k in reversed(bends)], back or ends))
    return house.solid(faces)
