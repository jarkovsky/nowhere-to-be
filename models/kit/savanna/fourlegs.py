"""Any beast on four legs with a neck, a head and a tail, of one skin: the zebra, the lion, the rhinoceros.

    animal = FourLegs(low, high, neck=[...], legs={...}, tail=[...])
    animal.body(stations), animal.neck(stations), animal.head(stations), animal.leg('fore', stations) ...
    animal.skin(3000, coat) and animal.set(eyes, colour, 'head')
    animal.finish(__file__)

It stands in metres, its feet at 0, and keeps in one place how its parts are melted together and how the skin follows
the joints: 'body', 'leg.fl' and 'knee.fl' and the like, 'neck', 'head', 'jaw' where it has one, and 'tail', 'tail.tip'."""
import numpy

from ..forms import Shape, at
from .beast import Beast, smooth
from .sculpt import Sculpt
from .skin import leg, rope

SIDES = (('l', -1), ('r', 1))


class FourLegs:
    def __init__(self, low, high, *, neck, fore=None, hind=None, tail=None, fine=0.016, reach=0.16, size=1.0, jaw=None, lids=None, soft_neck=0.5):
        """`neck` are the places its neck turns at and then its head, (y, z), and one more for where that ends. `fore` and
        `hind` say how a leg is hung: dict(hip=(x, y, z), knee=(x, y, z), top=, low=, bend=): the skin goes over to the leg
        between the heights `top` and `low`, and bends at the knee within `bend`. One that lies down has neither. `tail` is a line of places (y, z).
        `lids` is where its eyelids turn, (y, z): 'lids' shuts both eyes."""
        self.size = size
        self.sculpt = Sculpt(low, high, fine=fine, reach=reach)
        self.line = [(0, y, z) for y, z in neck]
        self.hung = {pair: hung for pair, hung in (('f', fore), ('r', hind)) if hung}
        self.tail_line = [(0, y, z) for y, z in tail] if tail else None
        self.soft_neck = soft_neck
        self.still = None
        joints = {'body': (None, (0, 0, 0))}
        chains = []
        for pair, hung in self.hung.items():
            for side, way in SIDES:
                x, y, z = hung['hip']
                joints['leg.%s%s' % (pair, side)] = ('body', (way * x, y, z))
                x, y, z = hung['knee']
                joints['knee.%s%s' % (pair, side)] = ('leg.%s%s' % (pair, side), (way * x, y, z))
                chains.append(['body', 'leg.%s%s' % (pair, side), 'knee.%s%s' % (pair, side)])
        names = ['neck'] if len(neck) == 3 else ['neck.%d' % (k + 1) for k in range(len(neck) - 2)] if len(neck) > 3 else []
        names.append('head')
        self.necks = names
        for name, before, spot in zip(names, ['body'] + names, self.line):
            joints[name] = (before, spot)
        chains.append(['body'] + names)
        if jaw:
            joints['jaw'] = ('head', (0, *jaw))
            chains.append(['head', 'jaw'])
        if lids:
            joints['lids'] = ('head', (0, *lids))
            chains.append(['head', 'lids'])
        if tail:
            joints['tail'] = ('body', self.tail_line[0])
            chains.append(['body', 'tail'])
            if len(tail) > 2:
                joints['tail.tip'] = ('tail', self.tail_line[1])
                chains[-1].append('tail.tip')
        self.beast = Beast({name: (parent, tuple(size * v for v in spot)) for name, (parent, spot) in joints.items()}, chains)

    def add(self, part, shape, soft):
        """Melts a shape into the skin as a piece of 'body', 'head', 'fore' or 'hind': of a leg, the right one."""
        if part in ('fore', 'hind'):
            pair = 'f' if part == 'fore' else 'r'
            self.sculpt.add('leg.%sr' % pair, shape, soft)
            self.sculpt.add('leg.%sl' % pair, Shape().add(shape).mirror_only(), soft)
        else:
            self.sculpt.add(part, shape, soft)
        return self

    def tube(self, part, stations, soft, mirror=False, **more):
        """The same for a tube through `stations` (see forms.py)."""
        shape = Shape().tube(stations, **dict(dict(sides=24, sub=6), **more))
        return self.add(part, shape.mirror() if mirror else shape, soft)

    def ball(self, part, centre, radii, soft, mirror=False, **more):
        shape = Shape().ball(centre, radii, **dict(dict(sides=24, rings=14), **more))
        return self.add(part, shape.mirror() if mirror else shape, soft)

    def cut(self, shape, soft):
        self.sculpt.cut(shape, soft)
        return self

    def fold(self, places, deep, soft=0.05):
        """A crease pressed into the skin of both sides along `places` (y, z), as wide as twice `deep`."""
        stations = []
        for k, (y, z) in enumerate(places):
            x, *_ = self.on_skin((0, y, z))
            share = numpy.sin(numpy.pi * (k + 0.5) / len(places)) ** 0.5
            stations.append(at(y, z, deep * share, x=x))
        return self.cut(Shape().tube(stations, sides=8, sub=5, side=(0, 1, 0)).mirror(), soft)

    def necks_at(self, points):
        """The joint numbers of points on the neck and the head. What lies lower than `still` (from, to) stays with the body."""
        first = self.beast.number(self.necks[0])
        out = numpy.minimum(rope(points, self.line, first, soft=self.soft_neck), first + len(self.necks) - 1)
        return first - 1 + (out - first + 1) * smooth(points[:, 2], *self.still) if self.still else out

    def tail_at(self, points):
        first = self.beast.number('tail')
        return numpy.clip(rope(points, self.tail_line, first), first - 1, first + len(self.tail_line) - 2)

    def _sway(self, points):
        out = self.necks_at(points)
        free = out < self.beast.number(self.necks[0]) - 1 + 0.02
        for pair, hung in self.hung.items():
            for side, way in SIDES:
                name = 'leg.%s%s' % (pair, side)
                base = self.beast.number(name) - 1
                number = leg(points, self.sculpt.distance(name, points), base, hung['top'], hung['low'], hung['knee'][2], hung['bend'], reach=hung.get('reach', 0.14))
                # Below where it leaves the body a leg is only a leg, however near a lowered head may be drawn to it.
                own = free | ((points[:, 2] < hung['low']) & (self.sculpt.distance(name, points) < 1.5 * self.sculpt.fine))
                here = own & (points[:, 0] * way >= 0) & (number > base + 0.004) & (numpy.abs(points[:, 1] - hung['hip'][1]) < hung.get('span', 9))
                out[here] = number[here]
        return out

    def skin(self, triangles, coat, dense=None, **options):
        """The skin over all of it: see Beast.skin."""
        self.beast.skin(self.sculpt, triangles, coat, self._sway, dense or self._dense, **options)
        return self

    def _dense(self, points):
        """More triangles for the head and for the legs below the body."""
        want = numpy.full(len(points), 0.4)
        want = numpy.maximum(want, 0.95 * smooth(self.necks_at(points), self.beast.number('head') - 0.6, self.beast.number('head')))
        if 'f' not in self.hung:
            return want
        return numpy.maximum(want, 0.8 * (1 - smooth(points[:, 2], 0.7 * self.hung['f']['low'], self.hung['f']['top'])))

    def on_skin(self, spot, out=(1, 0, 0), sunk=0.0):
        """The place on the skin met coming in from the way `out` at `spot`."""
        way = numpy.array(out, dtype=float) / numpy.linalg.norm(out)
        place = numpy.array(spot, dtype=float) + way * 1.2
        for _ in range(90):
            place = place - way * float(self.sculpt._at(self.sculpt.field, place[None])[0]) * 0.9
        return tuple(place - way * sunk)

    def set(self, shape, colours, joint, **options):
        """Something set into it that moves with one joint, or as the neck does ('along') or the tail ('trail')."""
        moves = {'along': self.necks_at, 'trail': self.tail_at}.get(joint, joint) if isinstance(joint, str) else joint
        self.beast.set(shape, colours, moves, **options)
        return self

    def finish(self, source, kind='beast', **options):
        self.beast.scaled(self.size)
        shade = dict(dict(reach=0.3 * self.sculpt.size[2] * self.sculpt.fine * self.size, darkest=0.5, under=0.24), **options.pop('shade', {}))
        return self.beast.finish(source, kind, shade=shade, **options)


def ear(root, tip, wide, thick, slot=0, inner=None, face=(0, 1, 0), bow=0.0):
    """A leaf of an ear on the right side, from `root` to `tip` (x, y, z), hollow to the way `face`, whose colour is `inner`."""
    from mathutils import Vector
    a, b, face = Vector(root), Vector(tip), Vector(face).normalized()
    way = b - a
    side = way.cross(face).normalized()
    face = side.cross(way).normalized()
    shape = Shape()
    rows = [(0.0, 0.5), (0.3, 0.95), (0.6, 0.9), (0.85, 0.5)]
    for along, broad in rows:
        middle = a + way * along + face * bow * along * (1 - along) * 4
        for across, out in ((-1, 0.4), (0, -0.55), (1, 0.4), (0, 0.45 - 1.6)):
            shape.points.append(middle + side * across * broad * wide + face * out * thick * (1 if broad > 0.4 else 0.6))
    shape.points += [a - way * 0.1, b]
    count = len(rows)
    faces = []
    for r in range(count - 1):
        for k in range(4):
            n = (k + 1) % 4
            p, q, u, v = r * 4 + k, r * 4 + n, (r + 1) * 4 + n, (r + 1) * 4 + k
            faces += [((p, q, u), k), ((p, u, v), k)]
    for k in range(4):
        n = (k + 1) % 4
        faces += [((count * 4, n, k), k), ((count * 4 + 1, (count - 1) * 4 + k, (count - 1) * 4 + n), k)]
    volume = sum(shape.points[p].dot(shape.points[q].cross(shape.points[u])) for (p, q, u), _ in faces)
    for corners, k in faces:
        shape.faces.append(corners if volume > 0 else corners[::-1])
        shape.slots.append(inner if inner is not None and k in (0, 1) else slot)
    return shape
