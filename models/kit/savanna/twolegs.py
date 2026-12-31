"""A long-legged bird of one skin: the ostrich, the flamingo, the crowned crane.

    bird = TwoLegs(low, high, neck=[...], leg=dict(hip=, knee=, foot=))
    bird.tube('body', stations, 0) ... bird.skin(1200, coat)
    bird.set(shape, colour, 'head')         # beak, eyes, feathers
    bird.finish(__file__)

Its joints: 'body', the neck in as many as it has places to turn at ('neck.1', 'neck.2' ...), 'head', and to each leg
'leg.l', 'knee.l' and 'foot.l'. What looks like a knee that bends backward is its heel; it is called a knee here all
the same. The legs are thin rods set beside the skin and not part of it, and bend as sharply as they do in life."""
import numpy

from ..forms import Shape, at
from .beast import Beast, lie, smooth
from .fourlegs import SIDES
from .sculpt import Sculpt
from .skin import rope


class TwoLegs:
    def __init__(self, low, high, *, neck, leg, fine=0.012, reach=0.12, size=1.0, soft_neck=0.6):
        """`neck` are the places (y, z) it turns at, the last but one the head's, and one more for where that ends. `leg` has the
        places (x, y, z) of `hip`, `knee` and `foot`, on the right."""
        self.size = size
        self.sculpt = Sculpt(low, high, fine=fine, reach=reach)
        self.line = [(0, y, z) for y, z in neck]
        self.leg = leg
        self.soft_neck = soft_neck
        self.necks = ['neck.%d' % (k + 1) for k in range(len(neck) - 2)] + ['head']
        joints = {'body': (None, (0, 0, 0))}
        chains = [['body'] + self.necks]
        for name, before, spot in zip(self.necks, ['body'] + self.necks, self.line):
            joints[name] = (before, spot)
        for side, way in SIDES:
            before = 'body'
            for part, key in (('leg', 'hip'), ('knee', 'knee'), ('foot', 'foot')):
                x, y, z = leg[key]
                joints['%s.%s' % (part, side)] = (before, (way * x, y, z))
                before = '%s.%s' % (part, side)
            chains.append(['body', 'leg.' + side, 'knee.' + side, 'foot.' + side])
        self.beast = Beast({name: (parent, tuple(size * v for v in spot)) for name, (parent, spot) in joints.items()}, chains)

    def tube(self, part, stations, soft, mirror=False, **more):
        shape = Shape().tube(stations, **dict(dict(sides=20, sub=6), **more))
        self.sculpt.add(part, shape.mirror() if mirror else shape, soft)
        return self

    def ball(self, part, centre, radii, soft, mirror=False):
        shape = Shape().ball(centre, radii, sides=20, rings=12)
        self.sculpt.add(part, shape.mirror() if mirror else shape, soft)
        return self

    def necks_at(self, points):
        first = self.beast.number(self.necks[0])
        return numpy.minimum(rope(points, self.line, first, soft=self.soft_neck), first + len(self.necks) - 1)

    def skin(self, triangles, coat, dense=None, **options):
        first = self.line[0][2]
        self.beast.skin(self.sculpt, triangles, coat, self.necks_at, dense or (lambda p: 0.35 + 0.4 * smooth(p[:, 2], first, first + 0.3)), **options)
        return self

    def set(self, shape, colours, joint, **options):
        self.beast.set(shape, colours, self.necks_at if joint == 'along' else joint, **options)
        return self

    def lay(self, shape, root, way, long, wide, **options):
        """Lays a feather on the bird: see `lie`."""
        return lie(self.sculpt, shape, root, way, long, wide, **options)

    def on_skin(self, spot, out=(1, 0, 0)):
        """The place on the skin met coming in from the way `out` at `spot`."""
        way = numpy.array(out, dtype=float) / numpy.linalg.norm(out)
        place = numpy.array(spot, dtype=float) + way * self.sculpt.reach * 3
        for _ in range(90):
            place = place - way * float(self.sculpt._at(self.sculpt.field, place[None])[0]) * 0.9
        return place

    def legs(self, thick, colours, toes, joint=1.6, thigh=0, plumed=None):
        """Both legs: rods `thick` through, knobs at the knees `joint` times that, and `toes`, each (angle, length, width). `colours`
        are those of the shank above the knee, below it, and the foot. `plumed`, (stations, colour), is the thick upper end of the
        leg on the right as a tube, flesh or feathers, which swings with it."""
        hip, knee, foot = (self.leg[key] for key in ('hip', 'knee', 'foot'))
        for side, way in SIDES:
            put = lambda spot, w: at(spot[1], spot[2], w, x=way * spot[0])
            upper = Shape().tube([put(hip, thigh or thick * 1.4), put([(a * 0.35 + b * 0.65) for a, b in zip(hip, knee)], thick), put([(a * 0.06 + b * 0.94) for a, b in zip(hip, knee)], thick * joint), put(knee, thick * joint * 0.9)],
                                 sides=6, start='cone', end='cone')
            lower = Shape().tube([put(knee, thick * joint * 0.95), put([(a * 0.9 + b * 0.1) for a, b in zip(knee, foot)], thick), put([(a * 0.5 + b * 0.5) for a, b in zip(knee, foot)], thick * 0.85), put(foot, thick * 1.15)],
                                 sides=6, start='cone', end='cone')
            self.set(upper, colours[0], 'leg.' + side, crease=80, far=Shape().tube([put(hip, thick * 1.5), put(knee, thick * 1.2)], sides=3, start='flat', end='flat'))
            self.set(lower, colours[1], 'knee.' + side, crease=80, far=Shape().tube([put(knee, thick * 1.2), put(foot, thick * 1.2)], sides=3, start='flat', end='flat'))
            if plumed:
                top = Shape().tube(plumed[0], sides=10, sub=2, start='dome', end='cone')
                self.set(top if way > 0 else top.mirror_only(), plumed[1], 'leg.' + side, crease=80)
            made = Shape()
            for turn, long, wide in toes:
                t = numpy.radians(turn * way)
                x, y = way * foot[0], foot[1]
                tip = (x + numpy.sin(t) * long, y + numpy.cos(t) * long)
                made.tube([at(y, foot[2] * 0.8, wide, foot[2] * 0.5, x=x), at((y + tip[1]) / 2, wide * 0.7, wide, wide * 0.7, x=(x + tip[0]) / 2), at(tip[1], wide * 0.4, wide * 0.5, wide * 0.4, x=tip[0])], sides=5, start='flat', end='cone')
            self.set(made, colours[2], 'foot.' + side, crease=60)
        return self

    def finish(self, source, **options):
        self.beast.scaled(self.size)
        shade = dict(dict(reach=0.35 * self.sculpt.size[2] * self.sculpt.fine * self.size, darkest=0.55, under=0.22), **options.pop('shade', {}))
        return self.beast.finish(source, 'beast', shade=shade, **options)


def plume(root, tip, wide, thick, sag=0.0, slot=0, sides=4):
    """A long feather from `root` to `tip` (x, y, z), broad in the middle and pointed, `sag` lower in its middle."""
    a, b = numpy.array(root, dtype=float), numpy.array(tip, dtype=float)
    middle = a * 0.45 + b * 0.55 - (0, 0, sag)
    way = b - a
    side = numpy.cross(way, (0, 0, 1))
    side = side / max(numpy.linalg.norm(side), 1e-6)
    return Shape().tube([at(a[1], a[2], wide * 0.3, thick * 0.5, x=a[0]), at(middle[1], middle[2], wide, thick, x=middle[0]), at(b[1], b[2], wide * 0.1, thick * 0.2, x=b[0])], sides=sides, side=tuple(side), start='cone', end='point', slot=slot)
