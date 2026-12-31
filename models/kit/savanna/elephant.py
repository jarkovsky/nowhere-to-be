"""An African elephant, bull, cow or calf: one animal with different numbers.

Traced from photographs of walking elephants, side on (a bull 3.3 m at the shoulder is 5.4 m from its brow to the root
of its tail; its belly hangs at two fifths of its height, its ears are 1.5 m tall) and from the front (its head is three
tenths of its height wide between the ears). The numbers below are the bull's, in metres; `size` and the rest make the others."""
import math

import numpy

from ..forms import Shape, at
from ..surface import linear
from .beast import Beast, mixed, noise, smooth
from .sculpt import Sculpt
from .skin import along, leg, rope

TRUNK_JOINTS = 7


def elephant(source, *, size=1.0, trunk=None, tusk=None, girth=1.0, leg_stout=1.0, crown=0.0, brow=0.0, head_size=1.0, ear_size=1.08,
             rump=0.0, belly=0.0, withers=0.0, back=0.0, carry=0.0, sheath=1.0, triangles=4400, far=700, hide='#7a726a', dust='#a08468', eye_size=1.0, tuft=1.0, wrinkles=18):
    """`trunk` is its middle line as (y, z, half its width across, half front to back), from the face down; `tusk` the
    same for a tusk with its x, or none; `crown` lifts the top of the head and `brow` pushes the forehead out, `rump` and
    `belly` lift the back's hind end and drop its underside, `withers` and `back` lift the shoulders and the dip between, and `carry` the whole head, all in metres of the bull."""
    trunk = trunk or [(2.36, 2.98, 0.33, 0.24), (2.56, 2.66, 0.3, 0.25), (2.7, 2.32, 0.255, 0.23), (2.76, 1.96, 0.21, 0.195), (2.765, 1.58, 0.178, 0.168),
                      (2.745, 1.2, 0.152, 0.142), (2.7, 0.84, 0.128, 0.12), (2.68, 0.52, 0.104, 0.098), (2.74, 0.27, 0.088, 0.08)]
    fine, round_ = 28, 6

    def tube(stations, **more):
        return Shape().tube(stations, **dict(dict(sides=fine, sub=round_), **more))

    b, r = belly, rump
    g = girth
    barrel = tube([
        at(-1.52, 2.25, 0.16 * g, 0.24, 0.3),
        at(-1.34, 2.15, 0.42 * g, 0.62 + r * 0.6, 0.52),
        at(-0.98, 2.08, 0.6 * g, 0.97 + r, 0.72 + b * 0.4, n=2.1),
        at(-0.5, 2.05, 0.71 * g, 1.2 + r, 0.82 + b * 0.8, n=2.15),
        at(0.0, 2.05, 0.76 * g, 1.15 + r * 0.4 + back, 0.84 + b, n=2.15),
        at(0.42, 2.07, 0.74 * g, 1.09 + back * 0.6 + withers * 0.4, 0.78 + b * 0.8, n=2.1),
        at(0.82, 2.14, 0.64 * g, 1.11 + withers, 0.72 + b * 0.4),
        at(1.16, 2.25, 0.52 * g, 1.07 + withers, 0.68),
        at(1.5, 2.4, 0.4, 0.86 + withers, 0.62),
        at(1.86, 2.56 + carry, 0.34, 0.6, 0.46),
    ], way=(0, 1, 0), start='cone', end='dome')

    s = leg_stout
    fore = tube([
        at(1.1, 2.8, 0.12, 0.2, 0.22, x=0.43 * g), at(1.1, 2.4, 0.18, 0.38, 0.36, x=0.46 * g), at(1.05, 1.95, 0.225, 0.4, 0.37, x=0.45 * g),
        at(0.98, 1.6, 0.225 * s, 0.31, 0.33, x=0.41), at(0.96, 1.3, 0.21 * s, 0.25 * s, 0.27 * s, x=0.385), at(0.98, 0.98, 0.192 * s, 0.205 * s, 0.2 * s, x=0.37),
        at(1.0, 0.72, 0.186 * s, 0.205 * s, 0.18 * s, x=0.36), at(0.99, 0.42, 0.17 * s, 0.172 * s, 0.17 * s, x=0.355), at(0.99, 0.2, 0.184 * s, 0.195 * s, 0.182 * s, x=0.355),
        at(1.02, 0.07, 0.212 * s, 0.235 * s, 0.212 * s, x=0.355), at(1.02, 0.0, 0.206 * s, 0.228 * s, 0.206 * s, x=0.355),
    ], start='dome', end='flat')
    hind = tube([
        at(-0.98, 2.76, 0.12, 0.24, 0.26, x=0.32 * g), at(-0.98, 2.35, 0.21, 0.46, 0.46, x=0.4 * g), at(-0.95, 1.9, 0.25, 0.46, 0.47, x=0.43 * g),
        at(-0.92, 1.5, 0.24 * s, 0.37, 0.4, x=0.415), at(-0.92, 1.16, 0.21 * s, 0.27 * s, 0.31 * s, x=0.39), at(-0.98, 0.84, 0.184 * s, 0.205 * s, 0.225 * s, x=0.37),
        at(-1.03, 0.58, 0.17 * s, 0.176 * s, 0.186 * s, x=0.36), at(-1.03, 0.34, 0.162 * s, 0.168 * s, 0.166 * s, x=0.355), at(-1.01, 0.16, 0.176 * s, 0.195 * s, 0.182 * s, x=0.355),
        at(-0.98, 0.06, 0.2 * s, 0.24 * s, 0.208 * s, x=0.355), at(-0.98, 0.0, 0.194 * s, 0.232 * s, 0.202 * s, x=0.355),
    ], start='dome', end='flat')
    # The bones that show: the edge of the shoulder blade, the point of the hip and the line of the back.
    blade = tube([at(1.28, 3.02 + withers, 0.05, 0.09, x=0.24 * g), at(1.2, 2.6, 0.07, 0.13, x=0.44 * g), at(1.2, 2.15, 0.07, 0.13, x=0.46 * g)], start='dome', end='dome').mirror()
    hip = tube([at(-0.62, 2.98 + r, 0.08, 0.14, x=0.36 * g), at(-0.8, 2.74 + r * 0.6, 0.1, 0.18, x=0.52 * g), at(-1.05, 2.4, 0.09, 0.16, x=0.54 * g)], start='dome', end='dome').mirror()
    spine = tube([at(-1.2, 2.86 + r * 0.7, 0.04), at(-1.0, 3.02 + r, 0.05), at(-0.5, 3.24 + r, 0.06), at(0.0, 3.17 + r * 0.4 + back, 0.05), at(0.42, 3.13 + back * 0.6 + withers * 0.4, 0.05), at(0.82, 3.22 + withers, 0.05), at(1.2, 3.29 + withers, 0.05)],
                 start='dome', end='dome')

    c, f = crown, brow
    skull = Shape()
    skull.ball((0, 1.98, 2.84 + c * 0.6), (0.4, 0.5, 0.5), sides=fine, rings=16)
    domes = Shape().ball((0.15, 1.98, 3.02 + c), (0.24, 0.38, 0.32), sides=fine, rings=16).mirror()
    front = Shape().ball((0, 2.26 + f, 2.94 + c * 0.5), (0.31, 0.26, 0.28), sides=fine, rings=16)
    cheek = tube([at(1.84, 2.62, 0.17, 0.34, 0.3, x=0.24), at(2.1, 2.52, 0.185, 0.28, 0.28, x=0.26), at(2.34, 2.46, 0.13, 0.2, 0.2, x=0.24)], start='dome', end='dome').mirror()
    jaw = tube([at(1.9, 2.36, 0.24, 0.2, 0.18), at(2.2, 2.3, 0.2, 0.18, 0.17), at(2.44, 2.2, 0.13, 0.13, 0.11), at(2.6, 2.06, 0.07, 0.07, 0.06), at(2.64, 1.97, 0.035)],
               start='dome', end='dome')
    ridge = tube([at(2.16, 3.0, 0.07, 0.07, x=0.33), at(2.33, 2.92, 0.095, 0.095, x=0.315), at(2.49, 2.75, 0.075, 0.08, x=0.28)], start='dome', end='dome').mirror()
    # Of the trunk only its root is melted into the face. The rest is a tube of its own, ringed from end to end, that
    # comes out of the root a little thicker than it: one more ring among the others.
    line = [at(y, z, across, deep) for y, z, across, deep in trunk[:3]]
    y, z, across, deep = trunk[3]
    line.append(at((y + trunk[2][0]) / 2, (z + trunk[2][1]) / 2, across * 0.92, deep * 0.92))
    line.append(at(y, z, across * 0.75, deep * 0.75))
    nose = tube(line, start='dome', end='dome')
    parts = [('body', barrel, 0), ('body', spine, 0.12), ('body', hip, 0.2), ('body', blade, 0.2), ('leg.fr', fore, 0.2), ('leg.rr', hind, 0.22), ('head', skull, 0.24), ('head', domes, 0.14), ('head', front, 0.2),
             ('head', cheek, 0.16), ('head', jaw, 0.1), ('head', nose, 0.16), ('head', ridge, 0.07)]
    if tusk:
        x, y, z, thick = tusk[0]
        root = tube([at(2.36, 2.68, 0.085, x=0.255), at(2.5, 2.5, 0.125 * sheath, x=0.275), at(y + 0.06, z - 0.04, thick * 1.5 * sheath, x=x)], start='dome', end='dome').mirror()
        parts.append(('head', root, 0.1))

    # The head is made at the bull's size and drawn to its own about the back of the skull.
    pin = numpy.array((0, 1.8, 2.7))

    def placed(shape):
        """Something of the head at the size this one's head has."""
        if head_size != 1:
            shape.moved(tuple(-pin)).scaled(head_size).moved(tuple(pin))
        return shape.moved((0, 0, carry))

    sculpt = Sculpt((-1.05, -1.85, -0.12), (1.05, 3.6, 3.75), fine=0.03, reach=0.3)
    for part, shape, soft in parts:
        if part == 'head':
            placed(shape)
        if part.startswith('leg'):
            for side, one in ((part, shape), (part.replace('r', 'l', 1) if False else part[:-1] + 'l', Shape().add(shape).mirror_only())):
                sculpt.add(side, one, soft)
        else:
            sculpt.add(part, shape, soft)
    # The hollow of the temple, between the brow and the ear, and the line of the mouth.
    sculpt.cut(placed(Shape().ball((0.54, 2.13, 2.93 + c * 0.4), (0.21, 0.19, 0.2), sides=fine, rings=12).mirror()), soft=0.14)
    x, y, z = 0.32, 2.36, 2.755
    sculpt.add('head', placed(Shape().ball((x, y, z), (0.05, 0.1, 0.085), sides=fine, rings=12).mirror()), 0.06)
    sculpt.cut(placed(Shape().tube([at(2.18, 2.235, 0.018, 0.02, x=0.36), at(2.34, 2.2, 0.018, 0.022, x=0.24), at(2.52, 2.15, 0.02, 0.025, x=0.13)], sides=8, sub=3).mirror()), soft=0.05)

    def moved(spot):
        return tuple(pin + (numpy.array(spot) - pin) * head_size + (0, 0, carry))

    middle = [moved((0, y, z)) for y, z, _, _ in trunk]
    # Joints evenly along the trunk, from where it leaves the face to near its tip.
    run = numpy.array(middle)
    lengths = numpy.concatenate(([0], numpy.cumsum(numpy.linalg.norm(numpy.diff(run, axis=0), axis=1))))
    first, last = lengths[1] + 0.15 * head_size, lengths[-1]
    stops = [first + (last - first) * k / TRUNK_JOINTS for k in range(TRUNK_JOINTS + 1)]
    bends = [tuple(float(numpy.interp(stop, lengths, run[:, axis])) for axis in range(3)) for stop in stops]
    ear_at = moved((0.37, 1.93, 2.62))
    eye_at = moved((0.0, 2.36, 2.755))
    joints = {
        'body': (None, (0, 0, 0)),
        'leg.fl': ('body', (-0.4, 1.0, 1.95)), 'knee.fl': ('leg.fl', (-0.35, 0.98, 0.82)), 'leg.fr': ('body', (0.4, 1.0, 1.95)), 'knee.fr': ('leg.fr', (0.35, 0.98, 0.82)),
        'leg.rl': ('body', (-0.38, -0.92, 2.0)), 'knee.rl': ('leg.rl', (-0.36, -0.88, 1.0)), 'leg.rr': ('body', (0.38, -0.92, 2.0)), 'knee.rr': ('leg.rr', (0.36, -0.88, 1.0)),
        'head': ('body', (0, 1.55, 2.62)),
        'ear.l': ('head', (-ear_at[0], ear_at[1], ear_at[2])), 'ear.r': ('head', ear_at),
        'tail': ('body', (0, -1.5, 2.36)), 'tail.tip': ('tail', (0, -1.66, 1.75)),
    }
    for k in range(TRUNK_JOINTS):
        joints['trunk.%d' % (k + 1)] = ('trunk.%d' % k if k else 'head', bends[k])
    chains = [['body', 'leg.fl', 'knee.fl'], ['body', 'leg.fr', 'knee.fr'], ['body', 'leg.rl', 'knee.rl'], ['body', 'leg.rr', 'knee.rr'],
              ['body', 'head'] + ['trunk.%d' % (k + 1) for k in range(TRUNK_JOINTS)], ['head', 'ear.l'], ['head', 'ear.r'], ['body', 'tail', 'tail.tip']]
    beast = Beast({name: (parent, tuple(size * v for v in spot)) for name, (parent, spot) in joints.items()}, chains)

    neck = beast.number('head', 4)

    def sway(points):
        out = numpy.full(len(points), float(neck - 1))
        body = sculpt.distance('body', points)
        head = sculpt.distance('head', points)
        # The neck goes over from the body to the head between the shoulders and the ears.
        over = smooth(points[:, 1] + 0.25 * (points[:, 2] - 2.6), 1.25, 1.95)
        out += over
        face = (over > 0.999)
        _, off = along(points, bends)
        out[face] = neck + numpy.maximum(rope(points[face], bends, neck + 1) - neck, 0)
        for name, top, low, knee, bend in (('leg.fl', 2.55, 1.35, 0.82, 0.2), ('leg.fr', 2.55, 1.35, 0.82, 0.2), ('leg.rl', 2.6, 1.35, 1.0, 0.22), ('leg.rr', 2.6, 1.35, 1.0, 0.22)):
            mine = (points[:, 0] < 0) == name.endswith('l')
            mine &= (points[:, 1] > 0.05) == (name[4] == 'f')
            mine &= over < 0.02
            base = beast.number(name) - 1
            number = leg(points, sculpt.distance(name, points), base, top, low, knee, bend, reach=0.34)
            here = mine & (number > base + 0.004)
            out[here] = number[here]
        return out

    def coat(points, normals):
        base = mixed(hide, dust, numpy.clip(0.1 + 0.55 * smooth(normals[:, 2], 0.1, 0.95) * smooth(points[:, 2], 1.6, 3.0) + 0.16 * noise(points, 0.7, 3), 0, 1))
        # Damp earth on the feet and up the shins.
        base = mixed(base, numpy.array(mixed(hide, '#6b5140', numpy.array([0.7]))[0]), 0.7 * (1 - smooth(points[:, 2] + 0.12 * noise(points, 0.3, 5), 0.08, 0.6)))
        return base

    def dense(points):
        want = numpy.full(len(points), 0.5)
        want = numpy.maximum(want, 0.95 * smooth(points[:, 1], 1.7, 2.1) * smooth(points[:, 2], 0.0, 0.1))
        want = numpy.maximum(want, 0.62 * (1 - smooth(points[:, 2], 0.9, 1.5)))
        return want

    beast.skin(sculpt, triangles, coat, sway, dense, far=far)

    def on_skin(spot, out=(1, 0, 0), sunk=0.0):
        """The place on the skin met coming in from the side at `spot`."""
        start = numpy.array(spot, dtype=float) + numpy.array(out) * 1.0
        for _ in range(60):
            start = start - numpy.array(out) * float(sculpt._at(sculpt.field, start[None])[0]) * 0.9
        return start - numpy.array(out) * sunk

    # Eyes, small and dark under a heavy lid.
    x, y, z = on_skin(eye_at, sunk=0.012)
    e = 0.04 * eye_size
    eyes = Shape().ball((x, y, z), (0.024, e * 1.15, e), sides=8, rings=4, slot=0)
    eyes.tube([at(y - 2.2 * e, z + 0.1 * e, 0.01, x=x - 0.012), at(y - 0.9 * e, z + 0.95 * e, 0.026, x=x + 0.001), at(y + 0.4 * e, z + 1.1 * e, 0.028, x=x + 0.001),
               at(y + 2.0 * e, z + 0.1 * e, 0.01, x=x - 0.02)], sides=6, sub=3, slot=1, start='point', end='point')
    beast.set(eyes.mirror(), ['#1f1712', hide], 'head')
    if tusk:
        ivory = placed(Shape().tube([at(y, z, thick, x=x) for x, y, z, thick in tusk], sides=9, sub=2, start='cone', end='dome').mirror())
        beast.set(ivory, lambda points, slots: mixed('#efe3c4', '#b59a6c', numpy.clip(1 - smooth(along(points * (1, 1, 1), [moved((0, y, z)) for _, y, z, _ in tusk])[0], 0.0, 0.35), 0, 1) * 0.6), 'head',
                  far=placed(Shape().tube([at(y, z, thick, x=x) for x, y, z, thick in (tusk[0], tusk[len(tusk) // 2], tusk[-1])], sides=4, start='cone', end='point').mirror()))
    beast.set(_ears(moved, ear_size, head_size, c), lambda points, slots: mixed(mixed(hide, dust, numpy.clip(0.25 + 0.2 * noise(points, 0.5, 9), 0, 1)), '#b08a78', numpy.where(slots == 1, 0.22, 0.0)),
              lambda points: numpy.where(points[:, 0] < 0, beast.number('ear.l'), beast.number('ear.r')) - 1 + smooth(ear_at[1] - points[:, 1], -0.05 * head_size, 0.12 * head_size), crease=75,
              far=_ears(moved, ear_size, head_size, c, coarse=True))
    # The trunk: between each two rings a row of points in the crease, dark and drawn in.
    run_of = lambda key: numpy.interp(rows, lengths, [spot[key] for spot in trunk])
    root = lengths[2] * 0.9 + lengths[3] * 0.1
    count = 2 * wrinkles + 1
    rows = root + (lengths[-1] - root) * (1.12 * numpy.linspace(0, 1, count) - 0.12 * numpy.linspace(0, 1, count) ** 2)
    snout = Shape()
    ys, zs, across, deep = (run_of(key) for key in range(4))
    stations = []
    for k in range(count):
        # The rings come up out of the face little by little.
        rise = (1.0 if k % 2 else 1 - 0.05 * min(1, k / 8)) * float(0.95 + 0.065 * smooth(k, 0, 3))
        stations.append(at(ys[k], zs[k], across[k] * rise, deep[k] * rise))
    snout.tube(stations, sides=12, start='cone', end='flat', slot=0)
    tip = trunk[-1]
    snout.tube([at(tip[0] + 0.05, tip[1] + 0.05, 0.05, 0.035), at(tip[0] + 0.085, tip[1] - 0.03, 0.03, 0.022)], sides=6, slot=0, start='cone', end='dome')
    snout.ball((0.032, tip[0] + 0.0, tip[1] - 0.004), (0.022, 0.034, 0.012), sides=6, rings=2, slot=1).ball((-0.032, tip[0] + 0.0, tip[1] - 0.004), (0.022, 0.034, 0.012), sides=6, rings=2, slot=1)

    def ringed(points, slots):
        where, _ = along(points, middle)
        nearest = numpy.abs(where[:, None] - rows[None] * 1.0).argmin(axis=1)
        crease = (nearest % 2 == 0) & (nearest > 0) & (nearest < count - 1)
        spots = numpy.stack([numpy.interp(where, lengths, run[:, axis]) for axis in range(3)], axis=1)
        base = coat(points, (points - spots) / numpy.maximum(numpy.linalg.norm(points - spots, axis=1, keepdims=True), 1e-6))
        base = base * numpy.where(crease, 1 - 0.36 * numpy.minimum(1, (nearest + 1) / 9), 1.0)[:, None]
        return numpy.where((slots == 1)[:, None], numpy.array(linear('#3a2c28')), base)

    beast.set(placed(snout), ringed, lambda points: neck + numpy.maximum(rope(points, bends, neck + 1) - neck, 0), crease=80,
              far=placed(Shape().tube([at(y, z, across, deep) for y, z, across, deep in (trunk[3], trunk[5], trunk[7], trunk[8])], sides=5, start='cone', end='flat')))
    # A tail down to the hocks, with two rows of long hairs at its end.
    rope_line = [(0, -1.5, 2.36), (0, -1.66, 1.75), (0, -1.68, 1.1)]
    tail = Shape().tube([at(-1.44, 2.4, 0.1, 0.09), at(-1.56, 2.24, 0.07), at(-1.64, 1.9, 0.045), at(-1.68, 1.5, 0.034), at(-1.68, 1.16, 0.028)], sides=6, start='cone', end='cone', sub=2)
    tail.tube([at(-1.68, 1.3, 0.03, 0.034), at(-1.69, 1.12, 0.03, 0.06 * tuft), at(-1.685, 0.94, 0.026, 0.07 * tuft), at(-1.665, 0.74 + 0.2 * (1 - tuft), 0.008, 0.03)], sides=6, slot=1, start='cone', end='point', sub=2)
    beast.set(tail, [hide, '#2b2420'], lambda points: numpy.clip(rope(points, rope_line, beast.number('tail')), beast.number('tail') - 1, None),
              far=Shape().tube([at(-1.46, 2.38, 0.09), at(-1.67, 1.5, 0.035), at(-1.67, 0.8, 0.012)], sides=3, start='cone', end='point'))
    # Toenails, pale half moons round the front of each foot.
    nails = Shape()
    for x, y, wide, angles in ((0.355, 1.02, 0.21 * s, (-58, -20, 18, 54)), (0.355, -0.98, 0.2 * s, (-48, -8, 34))):
        for angle in angles:
            a = math.radians(angle)
            spot = (x + math.sin(a) * wide * 0.985, y + math.cos(a) * (wide + 0.022) * 0.985, 0.04)
            nails.add(Shape().ball(spot, (0.052, 0.022, 0.05), sides=8, rings=4).turned(-angle, 'Z', spot))
    legs = {(True, True): 'knee.fl', (False, True): 'knee.fr', (True, False): 'knee.rl', (False, False): 'knee.rr'}
    beast.set(nails.mirror(), '#a39480', lambda points: numpy.array([beast.number(legs[(p[0] < 0, p[1] > 0)]) for p in points]))

    beast.scaled(size)

    beast.finish(source, 'beast', shade=dict(reach=0.9 * size, darkest=0.5, under=0.24))
    return beast


def _ears(moved, ear_size, head_size, crown, coarse=False):
    """Both ears, each a broad leaf the shape of Africa, hung from the front edge and standing off the shoulder: thin, a
    little hollow, its top edge rolled back and its lower edge in soft waves."""
    # Back from the hinge and up from it, going round from the top of the root.
    rim = [(-0.02, 0.36), (0.14, 0.58), (0.4, 0.69), (0.68, 0.66), (0.93, 0.5), (1.07, 0.24), (1.06, -0.04), (0.92, -0.24), (0.72, -0.38),
           (0.54, -0.52), (0.38, -0.68), (0.22, -0.84), (0.08, -0.9), (-0.02, -0.74), (-0.03, -0.4), (-0.03, -0.0)]
    count = len(rim)
    points = []
    for k in range(count):
        a, b, c, d = (numpy.array(rim[(k + j) % count]) for j in (-1, 0, 1, 2))
        for t in ((0,) if coarse else (0, 0.5)):
            points.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    rim = numpy.array(points)
    round_ = len(rim)
    heart = numpy.array((0.3, 0.05))

    def lift(spot, share, k):
        """How far out from the head a spot of the ear is."""
        back, up = spot
        wave = 0.03 * math.sin(k * 2 * math.pi / round_ * 9) * share ** 3 * smooth(back, 0.2, 0.7)
        hollow = 0.1 * (1 - share ** 2) * -1 * smooth(back, 0.0, 0.3)
        rolled = -0.09 * smooth(up, 0.35, 0.72) * smooth(back, 0.05, 0.4)
        return 0.5 * back + 0.05 * math.sin(back * 3.0) + float(wave + hollow + rolled)

    shape = Shape()
    layers = []
    for side in (1, -1):
        rings = []
        for share in ((0.0, 1.0) if coarse else (0.0, 0.42, 0.76, 1.0)):
            ring = []
            for k in range(1 if share == 0 else round_):
                if share == 1 and side < 0:
                    ring.append(layers[0][-1][k])
                    continue
                spot = heart + (rim[k] - heart) * share if share else heart
                out = lift(spot, share, k) + side * 0.022 * (1 - share ** 3)
                x, y, z = 0.37 + out, 1.93 - spot[0], 2.62 + spot[1]
                shape.points.append(_vector(moved((0.37 + (x - 0.37) * ear_size, 1.93 + (y - 1.93) * ear_size, 2.62 + crown * 0.3 + (z - 2.62) * ear_size))))
                ring.append(len(shape.points) - 1)
            rings.append(ring)
        layers.append(rings)
        slot = 0 if side > 0 else 1
        faces = [(rings[0][0], rings[1][k], rings[1][(k + 1) % round_]) for k in range(round_)]
        for inner, outer in zip(rings[1:], rings[2:]):
            for k in range(round_):
                n = (k + 1) % round_
                faces += [(inner[k], outer[k], outer[n]), (inner[k], outer[n], inner[n])]
        for face in faces:
            shape.faces.append(face if side > 0 else face[::-1])
            shape.slots.append(slot)
    volume = sum(shape.points[a].dot(shape.points[b].cross(shape.points[c])) for a, b, c in shape.faces)
    if volume < 0:
        shape.faces = [face[::-1] for face in shape.faces]
    return shape.mirror()


def _vector(spot):
    from mathutils import Vector
    return Vector(spot)
