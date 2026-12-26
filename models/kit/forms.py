"""The shapes animals are made of: smooth tubes drawn through a few cross-sections.

A body, a neck and head, a leg, an ear, a horn and a tail are all the same thing here: a tube
that runs through a list of stations. A station is a point on the tube's middle line with the
half-width of the tube there and how far it reaches above and below the line. The tube is a
smooth curve through its stations, rounded off at both ends, and closed: a solid.

    body = Shape()
    body.tube([at(-1.0, 1.5, 0.1), at(-0.6, 1.5, 0.4, 0.45, 0.5), at(0.9, 1.4, 0.2)], sides=12)

Everything is in model space: Z up, the animal's front towards +Y, its right side towards +X.
"""
import math

from mathutils import Matrix, Vector


def at(y, z, w, up=None, down=None, x=0.0, n=2.0, hard=False, sub=None):
    """A station of a tube: its middle at (`x`, `y`, `z`), half as wide as `w`, reaching `up`
    above the middle line and `down` below it (both as `w` unless given, `down` as `up`). `n` is
    how square the section is: 2 an ellipse, 3 and more a rounded box. A `hard` station is a
    crease across the tube: the curve does not flow through it. `sub` is how many rings the
    stretch from this station to the next is drawn with.

    Which way is "up" depends on where the tube is heading: for one that runs forward it is up,
    for one that runs upward it is the back, for one that runs down (a leg) it is the front."""
    up = w if up is None else up
    down = up if down is None else down
    return dict(p=Vector((x, y, z)), w=w, up=up, down=down, n=n, hard=hard, sub=sub)


def _curve(ts, vs):
    """A smooth curve through the values `vs` at the places `ts` that never swings past them
    (a monotone cubic), as a function of the place."""
    count = len(ts)
    steps = [ts[i + 1] - ts[i] for i in range(count - 1)]
    rises = [(vs[i + 1] - vs[i]) / steps[i] for i in range(count - 1)]
    slopes = [0.0] * count
    slopes[0], slopes[-1] = rises[0], rises[-1]
    for i in range(1, count - 1):
        if rises[i - 1] * rises[i] > 0:
            a, b = 2 * steps[i] + steps[i - 1], steps[i] + 2 * steps[i - 1]
            slopes[i] = (a + b) / (a / rises[i - 1] + b / rises[i])

    def value(t):
        i = count - 2
        for k in range(count - 1):
            if t <= ts[k + 1]:
                i = k
                break
        h = steps[i]
        s = (t - ts[i]) / h
        return ((2 * s ** 3 - 3 * s ** 2 + 1) * vs[i] + (s ** 3 - 2 * s ** 2 + s) * h * slopes[i]
                + (-2 * s ** 3 + 3 * s ** 2) * vs[i + 1] + (s ** 3 - s ** 2) * h * slopes[i + 1])

    return value


def _rings(stations, sub):
    """The rings a tube is drawn with: its stations and `sub` - 1 more between each two, on a
    smooth curve through them. Each ring is its middle, the way the tube runs there, its size
    and how far along the stations it lies."""
    rings = []
    first = 0
    while first < len(stations) - 1:
        last = first + 1
        while last < len(stations) - 1 and not stations[last]['hard']:
            last += 1
        piece = stations[first:last + 1]
        ts = [0.0]
        for a, b in zip(piece, piece[1:]):
            ts.append(ts[-1] + max((b['p'] - a['p']).length, 1e-6))
        curves = {key: _curve(ts, [s[key] for s in piece]) for key in ('w', 'up', 'down', 'n')}
        middle = [_curve(ts, [s['p'][axis] for s in piece]) for axis in range(3)]

        def ring(t, u):
            point = Vector([c(t) for c in middle])
            ahead, behind = min(t + 1e-3, ts[-1]), max(t - 1e-3, 0.0)
            way = Vector([c(ahead) - c(behind) for c in middle])
            found = dict(p=point, way=way.normalized() if way.length > 1e-9 else None, u=u)
            found.update({key: c(t) for key, c in curves.items()})
            return found

        for i in range(len(piece) - 1):
            cuts = piece[i]['sub'] or sub
            for j in range(cuts):
                if i == 0 and j == 0 and rings:
                    # The ring shared with the stretch before: it faces midway between the two.
                    here = ring(ts[0], first)
                    if here['way'] and rings[-1]['way']:
                        rings[-1]['way'] = (rings[-1]['way'] + here['way']).normalized()
                    continue
                rings.append(ring(ts[i] + (ts[i + 1] - ts[i]) * j / cuts, first + i + j / cuts))
        rings.append(ring(ts[-1], last))
        first = last
    known = next(r['way'] for r in rings if r['way'])
    for r in rings:
        r['way'] = known = r['way'] or known
    return rings


def _section(ring, sides, side, turn):
    """The points round one ring. The first is on the "up" side of the tube's middle line."""
    way = ring['way']
    reference = side if abs(side.dot(way)) < 0.98 else Vector((0, 0, 1))
    up = reference.cross(way).normalized()
    across = way.cross(up)
    power = 2 / ring['n']
    points = []
    for k in range(sides):
        angle = 2 * math.pi * (k + turn) / sides
        c, s = math.cos(angle), math.sin(angle)
        x = ring['w'] * math.copysign(abs(s) ** power, s)
        y = (ring['up'] if c >= 0 else ring['down']) * math.copysign(abs(c) ** power, c)
        points.append(ring['p'] + across * x + up * y)
    return points


class Shape:
    """Solids gathered into one mesh: points, triangles and the colour slot of each triangle.
    A `coarse` shape draws every tube with about half the sides and no rings between stations:
    it is how the far shape of an animal is made from the same numbers."""

    def __init__(self, coarse=False):
        self.points = []
        self.faces = []
        self.slots = []
        self.coarse = coarse

    def tube(self, stations, sides=8, sub=1, slot=0, start='dome', end='dome', side=(1, 0, 0), way=None, turn=0.0,
             far=None):
        """A tube through `stations` (see `at`), `sides` points round. `start` and `end` say how
        it is closed: 'dome' rounds it off beyond the station, 'cone' does so with a single point
        (for an end that is hidden inside something), 'flat' cuts it off, 'point' draws it to a
        point at the station; ('dome', 0.1) gives the length of a dome or cone. `slot` is the colour
        slot of its faces, or a function of how far along the stations a face lies (2.5 is
        midway between the third and fourth), its angle from the tube's "up" side in degrees
        (0 to 180) and its middle point, which gives the slot. `side` is the direction the
        half-width `w` is measured along, where it is not the animal's own side. The rings stand
        square to the tube's middle line, or all square to `way` if that is given: a body is
        drawn with `way=(0, 1, 0)`, so that its rings stand upright however its middle line
        rises and falls. A coarse shape uses `far`: (sides, the stations to keep), or its own
        guess."""
        stations = list(stations)
        if self.coarse:
            keep = None
            if far:
                sides, keep = far
            else:
                sides = max(3, round(sides / 2))
            if keep is None:
                keep = list(range(0, len(stations), 2))
                if keep[-1] != len(stations) - 1:
                    keep.append(len(stations) - 1)
            pointed = sum(1 for how in (start, end) if how == 'point')
            if len(keep) < 1 + pointed and len(stations) > 2:
                keep = [0, len(stations) // 2, len(stations) - 1]
            stations = [stations[i] for i in keep]
            for station in stations:
                station['sub'] = None
            sub = 1
        rings = _rings(stations, sub)
        if way:
            for ring in rings:
                ring['way'] = Vector(way).normalized()
        ends = []
        for which, how in ((0, start), (-1, end)):
            length = None
            if isinstance(how, tuple):
                how, length = how
            ring = rings[which]
            outward = -ring['way'] if which == 0 else ring['way']
            if how == 'point':
                rings.pop(which)
                ends.append(ring['p'])
            elif how == 'flat':
                ends.append(ring['p'])
            elif how == 'cone':
                ends.append(ring['p'] + outward * (length or 0.6 * min(ring['w'], ring['up'], ring['down'])))
            else:
                if length is None:
                    length = 0.6 * min(ring['w'], (ring['up'] + ring['down']) / 2)
                if not self.coarse:
                    inner = dict(ring)
                    inner['p'] = ring['p'] + outward * length * 0.62
                    for key in ('w', 'up', 'down'):
                        inner[key] = ring[key] * 0.76
                    rings.insert(0 if which == 0 else len(rings), inner)
                ends.append(ring['p'] + outward * length * (0.6 if self.coarse else 1))
        self._skin(rings, sides, slot, ends[0], ends[1], Vector(side), turn)
        return self

    def ball(self, centre, radii, sides=8, rings=4, slot=0, tilt=0.0, turn=0.0):
        """An egg: `radii` are its half-sizes across, along and up, about `centre`. `tilt`
        degrees lift its front end. `rings` is how many it is drawn with from end to end."""
        if self.coarse:
            sides, rings = max(3, round(sides / 2)), 2
        centre = Vector(centre)
        rx, ry, rz = radii
        lift = math.radians(tilt)
        way = Vector((0, math.cos(lift), math.sin(lift)))
        made = []
        for j in range(1, rings):
            angle = math.pi * j / rings
            made.append(dict(p=centre - way * ry * math.cos(angle), way=way, w=rx * math.sin(angle),
                             up=rz * math.sin(angle), down=rz * math.sin(angle), n=2.0, u=j))
        self._skin(made, sides, slot, centre - way * ry, centre + way * ry, Vector((1, 0, 0)), turn)
        return self

    def _skin(self, rings, sides, slot, first, last, side, turn):
        """Draws the faces of a tube from its rings and the point at each end."""
        base = len(self.points)
        faces = []
        for ring in rings:
            self.points.extend(_section(ring, sides, side, turn))
        self.points.extend([first, last])
        start, finish = base + len(rings) * sides, base + len(rings) * sides + 1

        def add(a, b, c, u, k):
            faces.append(((a, b, c), u, k))

        for k in range(sides):
            n = (k + 1) % sides
            add(start, base + n, base + k, rings[0]['u'], k)
            top = base + (len(rings) - 1) * sides
            add(finish, top + k, top + n, rings[-1]['u'], k)
        for r in range(len(rings) - 1):
            u = (rings[r]['u'] + rings[r + 1]['u']) / 2
            for k in range(sides):
                n = (k + 1) % sides
                a, b = base + r * sides + k, base + r * sides + n
                d, c = a + sides, b + sides
                if (self.points[a] - self.points[c]).length <= (self.points[b] - self.points[d]).length:
                    add(a, b, c, u, k)
                    add(a, c, d, u, k)
                else:
                    add(a, b, d, u, k)
                    add(b, c, d, u, k)
        # Faces out: a solid's volume, summed from its faces, is positive when they face outward.
        volume = sum(self.points[a].dot(self.points[b].cross(self.points[c])) for (a, b, c), _, _ in faces)
        for corners, u, k in faces:
            corners = corners if volume > 0 else corners[::-1]
            if callable(slot):
                middle = (self.points[corners[0]] + self.points[corners[1]] + self.points[corners[2]]) / 3
                angle = 360 * ((k + 0.5 + turn) % sides) / sides
                chosen = slot(u, 360 - angle if angle > 180 else angle, middle)
            else:
                chosen = slot
            self.faces.append(corners)
            self.slots.append(chosen)

    def add(self, other):
        """Takes in all the solids of another shape."""
        base = len(self.points)
        self.points.extend(other.points)
        self.faces.extend(tuple(i + base for i in face) for face in other.faces)
        self.slots.extend(other.slots)
        return self

    def mirror(self):
        """Adds the mirror image of everything in the shape, on the animal's other side."""
        base = len(self.points)
        self.points.extend(Vector((-p.x, p.y, p.z)) for p in self.points[:base])
        count = len(self.faces)
        self.faces.extend(tuple(i + base for i in face[::-1]) for face in self.faces[:count])
        self.slots.extend(self.slots[:count])
        return self

    def mirror_only(self):
        """Turns the shape into its mirror image, on the animal's other side."""
        self.points = [Vector((-p.x, p.y, p.z)) for p in self.points]
        self.faces = [face[::-1] for face in self.faces]
        return self

    def turned(self, degrees, axis='X', about=(0, 0, 0)):
        """Turns everything in the shape about a line through `about` along `axis`."""
        about = Vector(about)
        matrix = Matrix.Rotation(math.radians(degrees), 3, axis)
        self.points = [matrix @ (p - about) + about for p in self.points]
        return self

    def scaled(self, factor):
        """Makes everything in the shape `factor` times as large, about the model's origin."""
        self.points = [p * factor for p in self.points]
        return self

    def moved(self, by):
        """Moves everything in the shape."""
        by = Vector(by)
        self.points = [p + by for p in self.points]
        return self

    def recolour(self, choose):
        """Gives each face the slot `choose` returns for its middle point and present slot
        (or leaves it, where that is None): patches of another colour on a coat."""
        for index, face in enumerate(self.faces):
            middle = (self.points[face[0]] + self.points[face[1]] + self.points[face[2]]) / 3
            chosen = choose(middle, self.slots[index])
            if chosen is not None:
                self.slots[index] = chosen
        return self

    def patch(self, inside, slot):
        """Paints a patch of another colour: the part of the surface where `inside` says yes to
        a point. The faces its outline crosses are cut along it, so the patch has a clean edge
        of its own and not the steps of the faces. The far shape is not cut: there a face is
        in the patch when its middle is."""
        flags = {}
        cuts = {}

        def within(index):
            if index not in flags:
                flags[index] = bool(inside(self.points[index]))
            return flags[index]

        def cut(a, b):
            """The point where the outline crosses the edge between two corners, kept away from
            both so that no sliver of a face is left."""
            key = (min(a, b), max(a, b))
            if key not in cuts:
                near, far = (a, b) if within(a) else (b, a)
                low, high = 0.0, 1.0
                for _ in range(7):
                    middle = (low + high) / 2
                    if inside(self.points[near].lerp(self.points[far], middle)):
                        low = middle
                    else:
                        high = middle
                share = min(0.8, max(0.2, (low + high) / 2))
                self.points.append(self.points[near].lerp(self.points[far], share))
                cuts[key] = len(self.points) - 1
            return cuts[key]

        for index in range(len(self.faces)):
            face = tuple(self.faces[index])
            marks = [within(corner) for corner in face]
            total = sum(marks)
            if total == 3:
                self.slots[index] = slot
            elif self.coarse:
                if total and inside((self.points[face[0]] + self.points[face[1]] + self.points[face[2]]) / 3):
                    self.slots[index] = slot
            elif total:
                # One corner is on its own side of the outline: it keeps a small face, and the
                # rest of the old face goes to the other side as two.
                odd = marks.index(total == 1)
                a, b, c = face[odd:] + face[:odd]
                ab, ac = cut(a, b), cut(a, c)
                before = self.slots[index]
                tip, rest = (slot, before) if total == 1 else (before, slot)
                self.faces[index] = (a, ab, ac)
                self.slots[index] = tip
                self.faces += [(ab, b, c), (ab, c, ac)]
                self.slots += [rest, rest]
        return self

    def low(self):
        """The lowest point's height."""
        return min(p.z for p in self.points)
