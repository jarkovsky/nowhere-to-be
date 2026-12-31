"""A lion at rest, lying on its elbows with its head up: a lioness, or with a mane the male. Its neck and head bend, so
it can lay its chin on its paws, and its eyes shut, so it can sleep."""
import numpy
from mathutils import Vector

from ..forms import Shape, at
from .beast import lie, mixed, noise, smooth
from .fourlegs import FourLegs

TAWNY, SAND, CREAM, SHADOW = '#a5793f', '#bd935a', '#dcc49a', '#6e4e30'
GOLD, BROWN, SOOT = '#b07a3a', '#6b4425', '#33241b'


def lion(source, *, mane, size, girth=1.0, triangles=2500, far=420):
    beast = FourLegs((-0.55, -1.75, -0.04), (0.55, 1.35, 1.45), fine=0.018, reach=0.18, size=size, neck=[(0.38, 0.5), (0.7, 0.82), (1.2, 0.76)], lids=(0.947, 0.883) if mane else (0.975, 0.871),
                     tail=[(-0.88, 0.2), (-1.2, 0.06), (-1.65, 0.05)])
    beast.still = (0.22, 0.5)
    g = girth
    # The head is drawn about a skull at (0.84, 0.975), and stands this much larger where the neck ends.
    big, stand = 1.24, numpy.array((0, 0.75, 0.865)) - 1.24 * numpy.array((0, 0.84, 0.975))

    # A lioness has a longer muzzle than the male's looks in his mane, a flatter brow and a narrower face.
    longer, flat, slim = (0, 0, 1) if mane else (0.055, 0.026, 0.86)

    def drawn(point):
        x, y, z = point
        ahead = min(max((y - 0.93) / 0.15, 0), 1)
        over = min(max((z - 0.95) / 0.1, 0), 1) * min(max((1.06 - y) / 0.08, 0), 1)
        return Vector((x * slim, y + longer * ahead, z - flat * over - 0.12 * longer * ahead))

    def placed(shape):
        for k, point in enumerate(shape.points):
            shape.points[k] = drawn(point) * big + Vector(stand)
        return shape

    def local(points):
        near = (points - stand) / big
        if mane:
            return near
        ahead = numpy.clip((near[:, 1] - 0.93) / (0.15 + longer), 0, 1)
        over = numpy.clip((near[:, 2] + flat - 0.95) / 0.1, 0, 1) * numpy.clip((1.06 - near[:, 1]) / 0.08, 0, 1)
        return numpy.stack((near[:, 0] / slim, near[:, 1] - longer * ahead, near[:, 2] + flat * over + 0.12 * longer * ahead), axis=1)

    beast.tube('body', [at(-0.88, 0.3, 0.13, 0.15, 0.17), at(-0.72, 0.33, 0.23 * g, 0.24, 0.3), at(-0.42, 0.33, 0.27 * g, 0.25, 0.32), at(-0.05, 0.32, 0.27 * g, 0.24, 0.32), at(0.25, 0.37, 0.25 * g, 0.29, 0.35),
                        at(0.44, 0.43, 0.215 * g, 0.29, 0.34), at(0.58, 0.48, 0.15 * g, 0.2, 0.24)], 0, way=(0, 1, 0))
    beast.tube('neck', [at(0.3, 0.5, 0.21 * g, 0.24, 0.27), at(0.45, 0.63, 0.18 * g, 0.2, 0.23), at(0.58, 0.75, 0.16, 0.17, 0.2), at(0.68, 0.84, 0.145, 0.14, 0.15)], 0.1)
    # The head: a broad flat skull, a long square muzzle, full lips and a chin.
    beast.add('head', placed(Shape().ball((0, 0.84, 0.985), (0.142, 0.17, 0.128), sides=24, rings=14)), 0.06)
    beast.add('head', placed(Shape().ball((0.082, 0.87, 0.925), (0.082, 0.12, 0.1), sides=24, rings=14).mirror()), 0.05)
    beast.add('head', placed(Shape().tube([at(0.84, 0.97, 0.1, 0.1, 0.1), at(0.96, 0.955, 0.074, 0.082, 0.08), at(1.06, 0.935, 0.07, 0.066, 0.075), at(1.115, 0.925, 0.062, 0.05, 0.055)], sides=24, sub=6, way=(0, 1, 0), end=('dome', 0.025))), 0.04)
    beast.add('head', placed(Shape().ball((0.042, 1.09, 0.89), (0.048, 0.068, 0.046), sides=24, rings=14).mirror()), 0.025)
    beast.add('head', placed(Shape().tube([at(0.88, 0.87, 0.07, 0.045), at(1.02, 0.845, 0.054, 0.04), at(1.105, 0.838, 0.044, 0.036)], sides=24, sub=6, way=(0, 1, 0), end=('dome', 0.02))), 0.03)
    beast.add('head', placed(Shape().ball((0.066, 0.945, 1.035), (0.036, 0.05, 0.024), sides=24, rings=14).mirror()), 0.035)
    # Shoulder and elbow, and the forearm laid along the ground; the haunch, and the foot under it.
    beast.tube('fore', [at(0.42, 0.56, 0.09, 0.16, x=0.15 * g), at(0.4, 0.36, 0.1, 0.16, x=0.21 * g), at(0.33, 0.16, 0.08, 0.11, x=0.23 * g), at(0.31, 0.09, 0.07, 0.08, x=0.23 * g)], 0.08)
    beast.tube('fore', [at(0.28, 0.09, 0.07, 0.085, x=0.23 * g), at(0.55, 0.088, 0.064, 0.072, x=0.22 * g), at(0.85, 0.07, 0.056, 0.06, x=0.19), at(1.02, 0.06, 0.056, 0.056, x=0.175)], 0.05)
    beast.ball('fore', (0.172, 1.09, 0.062), (0.084, 0.115, 0.066), 0.03)
    beast.ball('hind', (0.22 * g, -0.56, 0.3), (0.14, 0.29, 0.28), 0.08)
    beast.tube('hind', [at(-0.6, 0.24, 0.13, 0.2, x=0.27 * g), at(-0.35, 0.2, 0.11, 0.15, x=0.33 * g), at(-0.2, 0.15, 0.08, 0.1, x=0.35 * g)], 0.07)
    beast.tube('hind', [at(-0.62, 0.075, 0.06, 0.07, x=0.36 * g), at(-0.4, 0.06, 0.055, 0.055, x=0.38 * g), at(-0.22, 0.055, 0.055, 0.055, x=0.39 * g)], 0.04)
    beast.ball('hind', (0.39 * g, -0.13, 0.06), (0.078, 0.11, 0.062), 0.03)
    if mane:
        beast.ball('neck', (0, 0.57, 0.8), (0.27, 0.2, 0.31), 0.05)
        beast.ball('neck', (0, 0.5, 0.52), (0.25, 0.21, 0.3), 0.08)

    def hair(points):
        """How much of the mane a place has: all behind the face, down the throat and over the chest."""
        x, y, z = points.T
        points = local(points)
        face = numpy.linalg.norm((points - (0, 1.0, 0.95)) * (1, 0.62, 1), axis=1)
        return smooth(face, 0.155, 0.185) * smooth(y + 0.55 * (z - 0.4), 0.38, 0.48) * smooth(z, 0.2, 0.32)

    def strand(points):
        away = numpy.linalg.norm(local(points) - (0, 0.98, 0.98), axis=1)
        return mixed(mixed(GOLD, BROWN, smooth(away + 0.06 * noise(points, 0.1), 0.2, 0.42)), SOOT, 0.85 * smooth(away - 0.3 * (points[:, 2] - 0.6) + 0.08 * noise(points, 0.13, seed=5), 0.36, 0.62))

    def coat(points, normals):
        x, y, z = points.T
        colour = mixed(TAWNY, SAND, numpy.clip(0.4 + 0.4 * noise(points, 0.35) + 0.2 * normals[:, 2], 0, 1))
        colour = mixed(colour, CREAM, 0.75 * numpy.maximum(smooth(-normals[:, 2], 0.2, 0.8), 1 - smooth(z, 0.05, 0.14)))
        near = local(points)
        high = z > 0.55
        x, y, z = near.T
        muzzle = smooth(y, 1.0, 1.05) * (1 - smooth(z, 0.915, 0.94)) * high
        colour = mixed(colour, CREAM, 0.9 * muzzle)
        colour = mixed(colour, CREAM, 0.7 * (1 - smooth(numpy.linalg.norm(numpy.abs(near) - (0.05, 1.03, 0.965), axis=1), 0.025, 0.045)))
        lips = 1 - smooth(numpy.abs(z - (0.868 + 0.35 * numpy.maximum(0, 1.03 - y) - 0.05 * numpy.abs(x))), 0.004, 0.012)
        colour = mixed(colour, '#2c1f19', 0.85 * lips * smooth(y, 0.99, 1.02) * high)
        if mane:
            colour = mixed(colour, numpy.array(strand(points)), hair(points))
        return colour

    def dense(points):
        x, y, z = points.T
        return 0.3 + 0.62 * smooth(y + 0.5 * (z - 0.8), 0.74, 0.9) * smooth(z, 0.52, 0.62)

    beast.skin(triangles, coat, dense, far=far)
    spot = tuple(numpy.array(drawn((0.064, 1.0, 0.99))) * big + stand)
    eye = beast.on_skin(spot, out=(0.45, 1, 0.25), sunk=0.007)
    beast.set(Shape().ball(eye, (0.036, 0.02, 0.021), sides=8, rings=4).mirror(), '#241913', 'head')
    beast.set(Shape().ball(tuple(v + d for v, d in zip(eye, (0.003, 0.008, 0.001))), (0.022, 0.016, 0.016), sides=7, rings=4).mirror(), '#b8862e', 'head')
    # The lids: half a ball a little larger than the eye, turned back into the brow while it is open.
    hinge = numpy.array(eye)
    lid, (wide, deep) = Shape(), (0.04, 0.029)
    for k, share in enumerate((1.0, 0.8, 0.35)):
        for j in range(9):
            turn = 2 * numpy.pi * j / 9
            # Its middle points up and back.
            out, up, side = (1 - share * share) ** 0.5, share * numpy.cos(turn), share * numpy.sin(turn)
            back = numpy.radians(152)
            lid.points.append(Vector(hinge + (side * wide, deep * (out * numpy.cos(back) - up * numpy.sin(back)), deep * (out * numpy.sin(back) + up * numpy.cos(back)))))
    lid.points += [Vector(hinge + (0, deep * numpy.cos(back), deep * numpy.sin(back))), Vector(hinge)]
    for r in range(2):
        for j in range(9):
            a, b = r * 9 + j, r * 9 + (j + 1) % 9
            lid.faces += [(a, b, b + 9), (a, b + 9, a + 9)]
    lid.faces += [(18 + j, 18 + (j + 1) % 9, 27) for j in range(9)] + [((j + 1) % 9, j, 28) for j in range(9)]
    volume = sum((lid.points[a] - lid.points[28]).dot((lid.points[b] - lid.points[28]).cross(lid.points[c] - lid.points[28])) for a, b, c in lid.faces)
    lid.faces = [face if volume > 0 else face[::-1] for face in lid.faces]
    lid.slots = [0] * len(lid.faces)
    beast.set(lid.mirror(), '#8d6636', 'lids')
    beast.set(placed(Shape().tube([at(1.112, 0.96, 0.034, 0.013), at(1.14, 0.95, 0.031, 0.015), at(1.15, 0.926, 0.012, 0.012)], sides=7, sub=1)), '#3a2520', 'head')
    ears = placed(Shape().ball((0.116, 0.79, 1.078), (0.046, 0.026, 0.05), sides=9, rings=5).ball((0.117, 0.811, 1.076), (0.031, 0.012, 0.034), sides=8, rings=3, slot=1).mirror())
    if not mane:
        # Set lower and further out than his, on a narrower head.
        ears.points = [p + Vector((0.026 * (1 if p.x > 0 else -1), -0.01, -0.035)) for p in ears.points]
    beast.set(ears, [SHADOW if mane else TAWNY, '#dcc19a'], 'head', far=placed(Shape().ball((0.118, 0.79, 1.092), (0.05, 0.03, 0.056), sides=5, rings=3).mirror()))
    # The tail lies out behind and to one side.
    beast.set(Shape().tube([at(-0.84, 0.24, 0.06), at(-0.98, 0.12, 0.04, x=0.03), at(-1.18, 0.05, 0.03, x=0.14), at(-1.4, 0.035, 0.026, x=0.2), at(-1.55, 0.035, 0.022, x=0.16)], sides=6, sub=2, start='cone', end='cone', slot=0)
              .tube([at(-1.52, 0.035, 0.02, x=0.17), at(-1.6, 0.045, 0.04, x=0.13), at(-1.7, 0.03, 0.006, x=0.06)], sides=6, start='cone', end='point', slot=1), [TAWNY, SOOT], 'trail',
              far=Shape().tube([at(-0.84, 0.22, 0.06), at(-1.18, 0.05, 0.035, x=0.14), at(-1.7, 0.03, 0.03, x=0.06)], sides=3))
    if mane:
        # Locks in rings about the face, longer and darker the further back, and down the chest, each lying on what is under it.
        chance = numpy.random.default_rng(11)
        locks = Shape()

        def lock(root, way, long, wide):
            lie(beast.sculpt, locks, root, way, long, wide * 1.45, thick=0.5, lift=0.6, hold=4)

        for y, wide, high, middle, long, count in ((0.74, 0.2, 0.2, 0.86, 0.2, 25), (0.66, 0.25, 0.26, 0.82, 0.25, 26), (0.56, 0.28, 0.3, 0.77, 0.27, 26), (0.46, 0.27, 0.27, 0.7, 0.25, 22)):
            for k in range(count):
                turn = 2 * numpy.pi * (k + chance.uniform(-0.25, 0.25)) / count
                out = numpy.array((numpy.sin(turn), 0, numpy.cos(turn)))
                root = numpy.array((out[0] * wide, y, middle + out[2] * high))
                if root[2] < 0.46:
                    continue
                way = numpy.array((0.25 * out[0] + chance.normal(0, 0.12), -0.8 if out[2] > -0.3 else -0.25, -0.75 * abs(out[0]) - 0.35 + 0.2 * out[2]))
                lock(root, way / numpy.linalg.norm(way), long * chance.uniform(0.85, 1.2), 0.05)
        for k in range(30):
            turn = chance.uniform(-1.2, 1.2)
            root = numpy.array((0.24 * numpy.sin(turn), 0.5 + 0.21 * numpy.cos(turn), chance.uniform(0.5, 0.74)))
            lock(root, numpy.array((0.1 * numpy.sin(turn), 0.0, -1.0)), 0.24, 0.05)
        beast.set(locks, lambda points, slots: strand(points), 'along', crease=100)
    return beast.finish(source)
