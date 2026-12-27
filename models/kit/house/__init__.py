"""What the buildings are made with: walls with real openings in them, roofs laid in courses that
stand out over each other, the frames, sills, boards, gutters and chimneys that finish a house.

A building is drawn in the frame its script in the game knows it by: X to the right as somebody
standing in front of it sees it, Y up, Z out of its front, in metres with the ground at 0. `node()`
turns that into Blender's axes, so that the front of the building is the front of the model.

Everything is gathered in a House: a list of closed solids, each made of flat faces. The faces of one
solid need only fit together, not share their corners: where the corner of one lies on the edge of
its neighbour (a window's row beside a plain stretch of wall), the edge is given that corner as the
solid is closed. A solid is crisp unless it is given a `crease`: then its edges are soft where they turn
by less than that many degrees. Slender things (a glazing bar, a batten, a rail) are soft all
over: they then hold a third as many corners, and catch the light along their middle.

The panes that light up at night are told by their colour: PANES are lit, each in its own turn as it gets
dark, DARK never is, and LAMP is the glass of a lamp by a door (see homes.js in the game).
"""
import math

import bmesh
from mathutils import Matrix, Vector

from .. import add_mesh, paint, triangulate
from ..surface import BASE, SHADE, linear

#: The glass of a window that is lit at night, by the turn it comes on in, of one that stays dark, and of a lamp.
PANES = ['#4f6d7a', '#4f6d7b', '#4f6d7c', '#4f6d7d']
DARK = '#526e79'
LAMP = '#b9b29a'

#: From the frame a building is drawn in to Blender's.
TO_MODEL = Matrix(((-1, 0, 0), (0, 0, 1), (0, 1, 0)))


def toned(colour, amount):
    """`colour` made darker (an `amount` below 1) or lighter (above it), as '#rrggbb'."""
    def encoded(value):
        value = min(max(value, 0.0), 1.0)
        return round(255 * (value * 12.92 if value <= 0.0031308 else 1.055 * value ** (1 / 2.4) - 0.055))
    return '#%02x%02x%02x' % tuple(encoded(value * amount) for value in linear(colour))


def chance(*salt):
    """A number from 0 to 1 that depends only on `salt`: which tile is a little darker."""
    value = math.sin(sum(part * factor for part, factor in zip(salt, (12.9898, 78.233, 37.719, 4.1)))) * 43758.5453
    return value - math.floor(value)


class Place:
    """A flat place to draw on: a point, the way across it (`right`), up it, and out of it."""

    def __init__(self, at, right, up=(0, 1, 0)):
        self.at, self.right, self.up = Vector(at), Vector(right).normalized(), Vector(up).normalized()
        self.out = self.right.cross(self.up)

    def __call__(self, u, v, d=0.0):
        """The point `u` across, `v` up and `d` out."""
        return self.at + self.right * u + self.up * v + self.out * d

    def moved(self, u=0.0, v=0.0, d=0.0):
        return Place(self(u, v, d), self.right, self.up)


def walls(width, depth, x=0.0, z=0.0):
    """The four walls of a box `width` by `depth` with its middle at (x, z): a Place in each, at the
    middle of its foot, to the right being to the right as seen from outside."""
    w, d = width / 2, depth / 2
    return {
        'front': Place((x, 0, z + d), (1, 0, 0)),
        'back': Place((x, 0, z - d), (-1, 0, 0)),
        'right': Place((x + w, 0, z), (0, 0, -1)),
        'left': Place((x - w, 0, z), (0, 0, 1)),
    }


def rect(u0, v0, u1, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def grown(outline, by):
    """An outline that turns left, moved out by `by` all round (in, below 0)."""
    out = []
    count = len(outline)
    for i in range(count):
        here = Vector(outline[i])
        d0 = (here - Vector(outline[i - 1])).normalized()
        d1 = (Vector(outline[(i + 1) % count]) - here).normalized()
        n0, n1 = Vector((d0.y, -d0.x)), Vector((d1.y, -d1.x))
        out.append(tuple(here + (n0 + n1) * (by / max(1 + n0.dot(n1), 0.2))))
    return out


class Opening:
    """A hole in a wall: a window, a door, a doorway. `outline` is the edge of the glass or of the
    leaf, from its bottom left corner round to the left; `rings` lead from the wall in to it, each (how far out
    from the outline, how far out of the wall's face, the colour of the strip from there to the next):
    the first lies on the wall and the last is the outline itself, as deep as what fills it. `fill` is
    the colour of that, or (its colour, the Openings in it, the rows it is cut in): a door with a light."""

    def __init__(self, outline, rings, fill, foot=True, arch=False):
        self.outline, self.rings, self.fill = outline, rings, fill
        #: An arch is cut from the wall as the box round it: any other outline as it is, a row of the wall at each corner.
        self.arch = arch
        #: Whether the rings run along the bottom too: a door's frame has no foot.
        self.foot = foot

    def ring(self, by):
        ring = grown(self.outline, by)
        if not self.foot:
            level = self.outline[0][1]
            ring = [(u, max(v, level)) if i < 2 else (u, v) for i, (u, v) in enumerate(ring)]
        return ring

    @property
    def outer(self):
        return self.ring(self.rings[0][0])

    def sides(self, v):
        """How far left and right the hole in the wall reaches at the height `v`."""
        outer = self.outer
        if self.arch:
            return min(p[0] for p in outer), max(p[0] for p in outer)
        found = []
        for (u0, v0), (u1, v1) in zip(outer, outer[1:] + outer[:1]):
            if min(v0, v1) - 1e-6 <= v <= max(v0, v1) + 1e-6:
                found += [u0, u1] if abs(v1 - v0) < 1e-6 else [u0 + (u1 - u0) * (v - v0) / (v1 - v0)]
        return min(found), max(found)


class House:
    def __init__(self):
        self.shape = bmesh.new()
        self.colours = []

    def _slot(self, colour):
        if colour not in self.colours:
            self.colours.append(colour)
        return self.colours.index(colour)

    def solid(self, faces, crease=None):
        """Adds a closed solid from its `faces`, each (its corners in order round it, its colour)."""
        points, places = [], {}

        def index(at):
            key = tuple(round(value * 5000) for value in at)
            for step in ((0, 0, 0), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
                near = tuple(a + b for a, b in zip(key, step))
                if near in places:
                    return places[near]
            places[key] = len(points)
            points.append(Vector(at))
            return places[key]

        rounds = []
        for corners, colour in faces:
            ring = []
            for at in corners:
                i = index(at)
                if not ring or ring[-1] != i:
                    ring.append(i)
            if len(ring) > 1 and ring[0] == ring[-1]:
                ring.pop()
            # A strip that has no width (the foot of a door's frame) is left out: its neighbours meet along it.
            area = sum(((points[a] - points[ring[0]]).cross(points[b] - points[ring[0]]) for a, b in zip(ring[1:], ring[2:])), Vector())
            if len(ring) > 2 and area.length > 1e-6:
                rounds.append((ring, colour))
        # The corners of one face that lie on an edge of another become corners of that one as well.
        healed = []
        for ring, colour in rounds:
            whole = []
            for i, a in enumerate(ring):
                b = ring[(i + 1) % len(ring)]
                whole.append(a)
                start, along = points[a], points[b] - points[a]
                length = along.length
                between = []
                for k, point in enumerate(points):
                    if k == a or k == b:
                        continue
                    t = (point - start).dot(along) / length
                    if 1e-3 < t < length - 1e-3 and (start + along * (t / length) - point).length < 1e-3:
                        between.append((t, k))
                whole.extend(k for _, k in sorted(between))
            healed.append((whole, colour))
        made = [self.shape.verts.new(TO_MODEL @ point) for point in points]
        out = []
        for ring, colour in healed:
            face = self.shape.faces.new([made[i] for i in ring])
            face.material_index = self._slot(colour)
            face.smooth = crease is not None
            out.append(face)
        bmesh.ops.recalc_face_normals(self.shape, faces=out)
        if crease is not None:
            for edge in {edge for face in out for edge in face.edges}:
                if len(edge.link_faces) == 2 and edge.calc_face_angle(0) > math.radians(crease):
                    edge.smooth = False
        return self

    def loft(self, rings, colour, crease=None, ends=None):
        """A solid skinned over `rings` of points and closed at both ends (in the colour `ends`, if given).
        `colour` can be a list, of the colour of each side round it."""
        around = colour if isinstance(colour, list) else [colour] * len(rings[0])
        faces = [(rings[0], ends or around[0]), (rings[-1], ends or around[0])]
        count = len(rings[0])
        for one, two in zip(rings, rings[1:]):
            for i in range(count):
                j = (i + 1) % count
                faces.append(([one[i], one[j], two[j], two[i]], around[i]))
        return self.solid(faces, crease)

    def deck(self, start, end, tones, count, thick=0.1, gap=0.025):
        """Boards lying side by side between two corners at the same height, their length along X, with a groove
        between each two."""
        (x0, y, z0), (x1, _, z1) = start, end
        ring, around = [(z0, y - thick)], [tones[0]]
        each = (z1 - z0) / count
        for k in range(count):
            a, b = z0 + each * k, z0 + each * (k + 1)
            tone = tones[int(chance(k, 5.3) * len(tones))]
            ring += [(a + (gap / 2 if k else 0), y), (b - (gap / 2 if k + 1 < count else 0), y)]
            around += [tone, tone]
            if k + 1 < count:
                ring.append((b, y - gap))
                around.append(tone)
        ring.append((z1, y - thick))
        around.append(tones[0])
        return self.loft([[Vector((x, h, z)) for z, h in ring] for x in (x0, x1)], around)

    def plate(self, place, outline, low, high, colour, crease=None, face=None):
        """The outline drawn on `place` pushed through from `low` to `high` out of it, its front in `face` if given."""
        ring = [[place(u, v, d) for u, v in outline] for d in (low, high)]
        faces = [(ring[0], colour), (ring[1], face or colour)]
        for i in range(len(outline)):
            j = (i + 1) % len(outline)
            faces.append(([ring[0][i], ring[0][j], ring[1][j], ring[1][i]], colour))
        return self.solid(faces, crease)

    def box(self, low, high, colour, place=None, soft=False, bevel=0.0, top=None):
        """A block between two corners, drawn on `place` if given. `soft` makes a slender one; `bevel` cuts the
        edges round its top; `top` is the colour of that."""
        at = place or (lambda u, v, d: Vector((u, v, d)))
        (x0, y0, z0), (x1, y1, z1) = low, high

        def ring(y, by=0.0):
            return [at(x0 + by, y, z0 + by), at(x1 - by, y, z0 + by), at(x1 - by, y, z1 - by), at(x0 + by, y, z1 - by)]

        if bevel:
            rings = [ring(y0), ring(y1 - bevel), ring(y1, bevel)]
        else:
            rings = [ring(y0), ring(y1)]
        faces = [(rings[0], colour), (rings[-1], top or colour)]
        for k, (one, two) in enumerate(zip(rings, rings[1:])):
            for i in range(4):
                j = (i + 1) % 4
                faces.append(([one[i], one[j], two[j], two[i]], (top or colour) if k else colour))
        return self.solid(faces, 180 if soft else None)

    def beam(self, start, end, wide, high, colour, up=(0, 1, 0), soft=True):
        """A squared timber from one point to another, `wide` across and `high` along `up`."""
        start, end = Vector(start), Vector(end)
        along = (end - start).normalized()
        side = along.cross(Vector(up)).normalized()
        rise = side.cross(along)
        a, b = side * (wide / 2), rise * (high / 2)
        corners = [-a - b, a - b, a + b, b - a]
        return self.loft([[at + c for c in corners] for at in (start, end)], colour, 180 if soft else None)

    def pipe(self, points, radius, colour, sides=6, crease=70):
        """A round pipe through `points`: a downpipe, a flue."""
        points = [Vector(point) for point in points]
        legs = [(b - a).normalized() for a, b in zip(points, points[1:])]
        side = legs[0].orthogonal().normalized()
        rings = []
        for i, at in enumerate(points):
            way = (legs[max(i - 1, 0)] + legs[min(i, len(legs) - 1)]).normalized()
            side = (side - way * side.dot(way)).normalized()
            up = way.cross(side)
            rings.append([at + (side * math.cos(2 * math.pi * k / sides) + up * math.sin(2 * math.pi * k / sides)) * radius
                          for k in range(sides)])
        return self.loft(rings, colour, crease)

    def lathe(self, centre, profile, colour, sides=16, crease=40, phase=0.0, tones=None):
        """A solid turned about an upright line through `centre`, from its `profile` of (radius, height) or
        (radius, height, the colour from there up), the lowest first. A radius of 0 closes it in a point.
        With `tones` every two bands (a course of shingles and its edge) are in pieces of one or other of those."""
        x, y, z = centre
        faces, rings, shades = [], [], []
        for point in profile:
            r, h = point[0], point[1]
            shades.append(point[2] if len(point) > 2 else shades[-1] if shades else colour)
            rings.append([Vector((x + math.sin(phase + 2 * math.pi * k / sides) * r, y + h, z + math.cos(phase + 2 * math.pi * k / sides) * r))
                          for k in range(sides)] if r > 1e-6 else [Vector((x, y + h, z))] * sides)
        for band, (shade, one, two) in enumerate(zip(shades, rings, rings[1:])):
            for i in range(sides):
                j = (i + 1) % sides
                if tones:
                    row = band // 2
                    shade = tones[int(chance((i + row * 2) % sides // 3, row, 7.7) * len(tones))]
                faces.append(([one[i], one[j], two[j], two[i]], shade))
        for ring, shade in ((rings[0], shades[0]), (rings[-1], shades[-1])):
            faces.append((ring, shade))
        return self.solid(faces, crease)

    # --- Walls ------------------------------------------------------------------------------

    def surface(self, faces, place, edges, openings, colour, levels, depth=0.0):
        """The face of a wall as faces: from `edges`, (height, left, right) from the bottom up, with its openings
        cut in it, and rows of corners at `levels` for the shade to run between."""
        def side(v, which):
            for (v0, *a), (v1, *b) in zip(edges, edges[1:]):
                if v0 - 1e-6 <= v <= v1 + 1e-6:
                    return a[which] + (b[which] - a[which]) * ((v - v0) / (v1 - v0) if v1 > v0 else 0)
            raise ValueError('no wall at that height: %r' % v)

        bounds = []
        for opening in openings:
            outer = opening.outer
            us, vs = [p[0] for p in outer], [p[1] for p in outer]
            bounds.append((min(us), min(vs), max(us), max(vs)))
        rows = {edges[0][0], edges[-1][0]} | {edge[0] for edge in edges}
        rows |= {level for level in levels if edges[0][0] < level < edges[-1][0]}
        for opening, b in zip(openings, bounds):
            rows |= {b[1], b[3]} if opening.arch else {v for _, v in opening.outer}
        rows = sorted(rows)
        rows = [rows[0]] + [v for k, v in enumerate(rows[1:]) if v - rows[k] > 1e-4]
        for v0, v1 in zip(rows, rows[1:]):
            middle = (v0 + v1) / 2
            holes = sorted((opening for opening, b in zip(openings, bounds) if b[1] < middle < b[3]), key=lambda hole: hole.sides(middle))
            left = (side(v0, 0), side(v1, 0))
            for hole in holes + [None]:
                low, high = (hole.sides(v0), hole.sides(v1)) if hole else ((side(v0, 1),) * 2, (side(v1, 1),) * 2)
                faces.append(([place(left[0], v0, depth), place(low[0], v0, depth), place(high[0], v1, depth), place(left[1], v1, depth)], colour))
                left = (low[1], high[1])
        for opening, b in zip(openings, bounds):
            self._opening(faces, place, opening, b, colour, depth)

    def _opening(self, faces, place, opening, bounds, colour, depth):
        rings = [opening.ring(by) for by, _, _ in opening.rings]
        loops = [[place(u, v, depth + out) for u, v in ring] for ring, (_, out, _) in zip(rings, opening.rings)]
        outer, count = rings[0], len(rings[0])
        if opening.arch:
            # An arch: the wall between its curve and the corners over it, either side of its middle.
            top, middle = bounds[3], 2 + (count - 3) // 2
            for corner, curve in ((bounds[2], outer[2:middle + 1]), (bounds[0], outer[middle:])):
                faces.append(([place(corner, top, depth)] + [place(u, v, depth) for u, v in curve], colour))
        for (_, _, tone), one, two in zip(opening.rings, loops, loops[1:]):
            for i in range(count):
                j = (i + 1) % count
                faces.append(([one[i], one[j], two[j], two[i]], tone))
        if isinstance(opening.fill, str):
            faces.append((loops[-1], opening.fill))
        else:
            tone, inside, levels = opening.fill
            (u0, v0), (u1, v1) = opening.outline[0], opening.outline[2]
            self.surface(faces, place, [(v0, u0, u1), (v1, u0, u1)], inside, tone, levels, depth + opening.rings[-1][1])

    def gabled(self, width, depth, base, eave, ridge, colour, openings, x=0.0, z=0.0, levels=(), axis='z'):
        """Walls `width` by `depth` round (x, z) from `base` to `eave`, with gables up to `ridge` and the attic
        between them: at the front and the back, or at the sides with the ridge along `axis` 'x'.
        `openings` lists each wall's by its name. Returns the Place of each wall."""
        faces = []
        w, d = width / 2, depth / 2
        place = walls(width, depth, x, z)
        for name, on in place.items():
            half = w if name in ('front', 'back') else d
            edges = [(base, -half, half), (eave, -half, half)]
            if (name in ('front', 'back')) == (axis == 'z'):
                edges.append((ridge, 0, 0))
            self.surface(faces, on, edges, openings.get(name, []), colour, levels)
        faces.append(([(x - w, base, z - d), (x + w, base, z - d), (x + w, base, z + d), (x - w, base, z + d)], colour))
        for side in (-1, 1):
            if axis == 'z':
                top = [(x + side * w, eave, z - d), (x + side * w, eave, z + d), (x, ridge, z + d), (x, ridge, z - d)]
            else:
                top = [(x - w, eave, z + side * d), (x + w, eave, z + side * d), (x + w, ridge, z), (x - w, ridge, z)]
            faces.append((top, colour))
        self.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])
        return place

    def slab_wall(self, place, edges, openings, colour, thick=0.25, levels=()):
        """One wall on its own, `thick` through behind its face."""
        faces = []
        self.surface(faces, place, edges, openings, colour, levels)
        loop = [(left, v) for v, left, _ in edges][::-1] + [(right, v) for v, _, right in edges]
        faces.append(([place(u, v, -thick) for u, v in loop], colour))
        for i in range(len(loop)):
            (a, b), (c, d) = loop[i], loop[(i + 1) % len(loop)]
            faces.append(([place(a, b), place(c, d), place(c, d, -thick), place(a, b, -thick)], colour))
        return self.solid(faces)

    # --- What finishes a wall ---------------------------------------------------------------

    def bar(self, a, b, out, wide=0.05, thick=0.03, colour='#ffffff'):
        """A glazing bar, a batten or a lath from one point to another, standing `thick` out along `out`: a
        ridge of three sides, soft, so that it takes six corners and has a lit and a shaded side."""
        a, b, out = Vector(a), Vector(b), Vector(out).normalized()
        side = (b - a).normalized().cross(out).normalized() * (wide / 2)
        sunk = out * 0.012
        ring = [-side - sunk, side - sunk, out * thick]
        return self.loft([[at + c for c in ring] for at in (a, b)], colour, 180)

    def bars(self, place, u0, v0, u1, v1, count, depth, colour, wide=0.05, thick=0.03):
        """Glazing bars over a pane, `count` (upright, level) of them, on glass `depth` out of the wall."""
        upright, level = count
        for k in range(1, upright + 1):
            u = u0 + (u1 - u0) * k / (upright + 1)
            self.bar(place(u, v0, depth), place(u, v1, depth), place.out, wide, thick, colour)
        for k in range(1, level + 1):
            v = v0 + (v1 - v0) * k / (level + 1)
            self.bar(place(u0, v, depth), place(u1, v, depth), place.out, wide, thick * 0.8, colour)

    def sill(self, place, u0, u1, v, out, colour, thick=0.07, back=-0.05):
        """A sill `v` high along its top at the wall, falling a little to its front `out` from the wall."""
        ring = [(back, v - thick), (out, v - thick), (out, v - 0.025), (back, v)]
        return self.loft([[place(u, y, d) for d, y in ring] for u in (u0, u1)], colour, 180)

    def shutter(self, place, u0, v0, u1, v1, colour, out=0.05):
        """A shutter folded back on a wall: boards on a slanting ledge."""
        self.box((u0, v0, -0.01), (u1, v1, out), colour, place)
        rise = 0.14 * (v1 - v0)
        self.bar(place(u0 + 0.04, v0 + rise, out), place(u1 - 0.04, v1 - rise, out), place.out, 0.09, 0.022, toned(colour, 1.12))
        return self

    def lamp(self, place, u, v, metal='#3a3632'):
        """A lantern on a bracket, its glass lit at night."""
        self.box((u - 0.03, v + 0.05, -0.03), (u + 0.03, v + 0.1, 0.2), metal, place, soft=True)
        x, y, z = u, v, 0.2
        self.loft([[place(x + a * s, y + h, z + b * s) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                   for s, h in ((0.13, 0.02), (0.05, 0.12))], metal)
        self.loft([[place(x + a * s, y + h, z + b * s) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                   for s, h in ((0.06, -0.2), (0.09, 0.025))], LAMP)
        return self

    def boarded(self, place, half, base, top, holes, colour, pitch=0.5, wide=0.09, thick=0.035):
        """Battens up a boarded wall `half` to each side from `base` to `top(u)`, broken where an Opening of `holes` is."""
        taken = []
        for hole in holes:
            us, vs = zip(*hole.outer)
            taken.append((min(us), min(vs), max(us), max(vs)))
        count = int(half / pitch - 0.5)
        for k in range(-count - 1, count + 1):
            u = (k + 0.5) * pitch
            v, end = base, top(abs(u) + wide)
            for a, b, c, d in sorted(taken, key=lambda hole: hole[1]):
                if a - 0.03 < u < c + 0.03 and b < end:
                    if b - v > 0.2:
                        self.bar(place(u, v), place(u, b), place.out, wide, thick, colour)
                    v = max(v, d)
            if end - v > 0.2:
                self.bar(place(u, v), place(u, end), place.out, wide, thick, colour)
        return self

    # --- Roofs ------------------------------------------------------------------------------

    def slope(self, start, along, down, length, reach, tones, courses, pieces=3, thick=0.1, step=0.045,
              under=None, edge=None, salt=0, foot=0.0, trim=None):
        """One slope of a roof, laid in courses that each stand out over the one below them. `start` is its
        top corner, on the underside; it runs `length` along `along` and `reach` down `down`. Every course
        is cut into `pieces` in one of `tones`, its joints away from those of the course above. `thick` is the
        roof at its thinnest and `step` how far a course stands out over the next; `under` and
        `edge` colour the underside and the eaves. `trim(s)` gives how much is cut from both ends of the slope
        at `s` down it (a hipped or a clipped end)."""
        start, along, down = Vector(start), Vector(along).normalized(), Vector(down).normalized()
        out = along.cross(down)
        if out.y < 0:
            out = -out
        cut = trim or (lambda s: 0.0)

        def at(u, s, t):
            return start + along * u + down * s + out * t

        faces = []
        lines = [reach * k / courses for k in range(courses + 1)]
        ends = {0: [], 1: []}
        for k, (s0, s1) in enumerate(zip(lines, lines[1:])):
            joints = [0.0]
            for p in range(1, pieces):
                joints.append((p + (0.25 if k % 2 else -0.25) + 0.3 * (chance(k, p, salt) - 0.5)) / pieces)
            joints.append(1.0)
            last = None
            for p, (a, b) in enumerate(zip(joints, joints[1:])):
                pick = int(chance(p + 1, k + 1, salt + 3) * len(tones))
                if pick == last:
                    pick = (pick + 1) % len(tones)
                last = pick
                tone = tones[pick]

                def u(share, s):
                    c = cut(s)
                    return c + (length - 2 * c) * share

                faces.append(([at(u(a, s0), s0, thick), at(u(b, s0), s0, thick), at(u(b, s1), s1, thick + step), at(u(a, s1), s1, thick + step)], tone))
                low = thick if k + 1 < courses else foot
                faces.append(([at(u(a, s1), s1, thick + step), at(u(b, s1), s1, thick + step), at(u(b, s1), s1, low), at(u(a, s1), s1, low)],
                              tone if k + 1 < courses else edge or tone))
            for end, u_end in ((0, cut), (1, lambda s: length - cut(s))):
                ends[end] += [at(u_end(s0), s0, thick), at(u_end(s1), s1, thick + step)]
        beneath = under or tones[0]
        faces.append(([at(cut(0), 0, 0), at(length - cut(0), 0, 0), at(length - cut(reach), reach, 0), at(cut(reach), reach, 0)], beneath))
        faces.append(([at(cut(0), 0, 0), at(length - cut(0), 0, 0), at(length - cut(0), 0, thick), at(cut(0), 0, thick)], beneath))
        if foot:
            faces.append(([at(cut(reach), reach, foot), at(length - cut(reach), reach, foot), at(length - cut(reach), reach, 0), at(cut(reach), reach, 0)], beneath))
        for end, share in ((0, 0.0), (1, 1.0)):
            u0 = cut(0) if end == 0 else length - cut(0)
            u1 = cut(reach) if end == 0 else length - cut(reach)
            faces.append(([at(u0, 0, 0)] + ends[end] + [at(u1, reach, foot), at(u1, reach, 0)], edge or tones[0]))
        return self.solid(faces)

    def gable_roof(self, width, depth, eave, ridge, tones, courses, x=0.0, z=0.0, over=0.45, ends=0.45, axis='z',
                   pieces=3, thick=0.1, step=0.045, under='#8d7a5c', edge=None, salt=0, front=None):
        """Two slopes over walls `width` across the ridge and `depth` along it, which they hang out over by `over` at the
        eaves and `ends` at the gables (`front` at the front one). Returns the ridge's two ends, the way down each slope and its length."""
        across, along = (Vector((1, 0, 0)), Vector((0, 0, 1))) if axis == 'z' else (Vector((0, 0, 1)), Vector((1, 0, 0)))
        rise = ridge - eave
        run = width / 2
        slant = math.hypot(run, rise)
        reach = slant * (run + over) / run
        front = ends if front is None else front
        length = depth + ends + front
        middle = Vector((x, ridge, z)) - along * (depth / 2 + ends)
        ways = []
        for side in (-1, 1):
            down = (across * side * run - Vector((0, rise, 0))) / slant
            self.slope(middle, along, down, length, reach, tones, courses, pieces, thick, step, under, edge, salt + side)
            ways.append(down)
        return dict(start=middle, end=middle + along * length, along=along, down=ways, reach=reach, length=length, across=across,
                    steep=slant / run, top=(thick + step * 0.3) * slant / run)

    def ridge_tiles(self, roof, colour, size=0.17, pieces=10, other=None):
        """Round tiles over the ridge of a roof, each lapping over the next."""
        start, along, across = roof['start'], roof['along'], roof['across']
        length = roof['length']
        lift = Vector((0, roof['top'] - 0.05, 0))
        for k in range(pieces):
            a, b = length * k / pieces - 0.02, length * (k + 1) / pieces + 0.02
            rings = []
            for u, r in ((a, size), (b, size * 0.86)):
                at = start + along * u + lift
                points = [at + across * (math.cos(t) * r * 1.15) + Vector((0, math.sin(t) * r * 1.05 - r * 0.45, 0))
                          for t in (math.pi * q / 4 for q in range(5))]
                rings.append(points)
            self.loft(rings, colour if k % 2 or other is None else other, 70)
        return self

    def ridge_cap(self, roof, colour, wide=0.28, thick=0.05, more=0.03):
        """A folded cap over the ridge: boards or sheet, lying on both slopes."""
        start, along = roof['start'] - roof['along'] * more, roof['along']
        rings = []
        for u in (0, roof['length'] + more * 2):
            at = start + along * u + Vector((0, roof['top'] + 0.02, 0))
            left, right = (at + down * wide for down in roof['down'])
            up = Vector((0, thick, 0))
            rings.append([left, at, right, right + up, at + up, left + up])
        return self.loft(rings, colour)

    def barge(self, roof, colour, high=0.2, thick=0.05, up=0.03, foot=0.0, back=True):
        """The boards up the two slopes of each gable, meeting at its top: `high` boards standing `up` over the
        tiles, and running on `foot` past the eaves."""
        along = roof['along']
        low, tall = (Vector((0, roof['top'] + by * roof['steep'], 0)) for by in (up - high, up))
        left, right = (down * (roof['reach'] + foot) for down in roof['down'])
        for at, way in ((roof['start'], -1), (roof['end'], 1)):
            if way < 0 and not back:
                continue
            ring = [at + left + low, at + low, at + right + low, at + right + tall, at + tall, at + left + tall]
            self.loft([[p - along * way * 0.02 for p in ring], [p + along * way * thick for p in ring]], colour)
        return self

    def gutter(self, start, end, out, colour='#8d8a80', size=0.08):
        """A half-round gutter from one point to another along the eaves, `out` away from the wall."""
        start, end, out = Vector(start), Vector(end), Vector(out).normalized()
        ring = [out * (math.cos(t) * size) + Vector((0, -math.sin(t) * size, 0)) for t in (math.pi * q / 4 for q in range(5))]
        faces = []
        a, b = ([at + p for p in ring] for at in (start, end))
        for i in range(4):
            faces.append(([a[i], a[i + 1], b[i + 1], b[i]], colour))
        faces += [(a, colour), (b, colour), ([a[0], a[4], b[4], b[0]], toned(colour, 0.45))]
        return self.solid(faces, 60)

    def chimney(self, x, z, low, top, wide, deep, colour, cap):
        """A stack from `low`, inside the roof, to `top`, with a course standing out near its head, a cap and its flue."""
        w, d = wide / 2, deep / 2
        self.box((x - w, low, z - d), (x + w, top - 0.24, z + d), colour)
        self.box((x - w - 0.05, top - 0.26, z - d - 0.05), (x + w + 0.05, top - 0.1, z + d + 0.05), toned(colour, 1.08))
        self.box((x - w - 0.11, top - 0.1, z - d - 0.11), (x + w + 0.11, top, z + d + 0.11), cap, bevel=0.035)
        # The dark of the flue, just proud of the cap.
        self.box((x - w * 0.55, top - 0.05, z - d * 0.55), (x + w * 0.55, top + 0.02, z + d * 0.55), '#2b2724')
        return self

    def node(self, name, origin=(0, 0, 0), parent=None):
        """The mesh node of everything gathered so far, painted, its faces cut into triangles. `origin` is the point it turns about."""
        node = add_mesh(name, self.shape, TO_MODEL @ Vector(origin), parent)
        paint(node, self.colours)
        triangulate(node)
        self.shape, self.colours = bmesh.new(), []
        return node


def window(place, u, v, width, height, glass, frame, border=0.08, wall=None, casing=None, out=0.04, arch=0.0, bars=(0, 0), deep=0.11, plain=False):
    """A window with its middle at (u, v) and glass `width` by `height`, set back `deep` in the wall. Returns it as an
    Opening, and a function that lays its bars over it in the House once the wall is made.
    `wall` colours the sides of a hole in a plastered wall (its reveal); `casing` (a width and a
    colour) puts boards or a band of plaster round it instead, standing `out` of the wall. `arch` is how
    far its top rises. A `plain` one has its glass level with its frame, for a few triangles fewer."""
    w, h = width / 2, height / 2
    outline = rect(u - w, v - h, u + w, v + h)
    if arch:
        steps = 4
        radius = (w * w + arch * arch) / (2 * arch)
        half = math.asin(min(w / radius, 1.0))
        middle = v + h + arch - radius
        curve = [(u + math.sin(half * (1 - 2 * k / steps)) * radius, middle + math.cos(half * (1 - 2 * k / steps)) * radius) for k in range(steps + 1)]
        outline = outline[:2] + curve
    rings = []
    face = -deep if plain else -deep + 0.05
    if casing:
        wide, tone = casing
        rings += [(border + wide, 0.0, tone), (border + wide, out, tone), (border, out, tone), (border, face, frame)]
    else:
        rings += [(border, 0.0, wall), (border, face, frame)]
    rings.append((0.0, face, frame))
    if not plain:
        rings.append((0.0, -deep, frame))
    opening = Opening(outline, rings, glass, arch=arch > 0)

    def finish(house):
        house.bars(place, u - w, v - h, u + w, v + h + arch * 0.97, bars, -deep, frame)
    return opening, finish


def even_walls(node, colour, stops):
    """Shades the walls of `node` painted `colour` by their height alone, as the houses built in code are:
    `stops` are (height, shade) from the ground up, and the shade runs evenly from one to the next. The baked shade
    of a wall is measured at its few corners, most of them beside a window, and would smear across the
    plaster from each. What is above the last stop, a gable up under its roof, keeps the baked one."""
    mesh = node.data
    base, shade = mesh.color_attributes[BASE].data, mesh.attributes[SHADE].data
    wanted = linear(colour)
    lift = node.matrix_basis.translation.z
    for face in mesh.polygons:
        painted = base[face.loop_start].color
        if abs(face.normal.z) > 0.2 or any(abs(a - b) > 1e-3 for a, b in zip(painted, wanted)):
            continue
        for corner in face.loop_indices:
            y = mesh.vertices[mesh.loops[corner].vertex_index].co.z + lift
            if y > stops[-1][0] + 1e-3:
                continue
            value = stops[0][1]
            for (y0, s0), (y1, s1) in zip(stops, stops[1:]):
                if y >= y0:
                    value = s0 + (s1 - s0) * min(1, (y - y0) / (y1 - y0))
            shade[corner].value = round(value * 255) / 255
