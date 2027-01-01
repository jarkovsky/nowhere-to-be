"""What the mine in the mountain is fitted out with: hewn timbers and round props with their sawn ends, iron dogs and
bolts, wheels on an axle, tubs and lamps."""
import math

from mathutils import Vector

from kit.house import chance, toned


def timber(house, a, b, wide, high, tone, up=(0, 1, 0), end=None, salt=0, cut=0.16, steps=1, rough=0.03):
    """A timber squared with an axe from `a` to `b`, `wide` across and `high` along `up`: its edges taken off by `cut`
    of its thickness, not quite true along its length, its ends in the paler `end`."""
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    side = along.cross(Vector(up)).normalized()
    rise = side.cross(along)
    w, h = wide / 2, high / 2
    c = min(w, h) * 2 * cut
    flat = [(-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c)]
    rings = []
    for k in range(steps + 1):
        slim = 1 - rough * chance(k, salt, 1.7) * (0 < k < steps)
        off = side * (rough * wide * (chance(k, salt, 3.1) - 0.5)) + rise * (rough * high * (chance(k, salt, 4.3) - 0.5)) if 0 < k < steps else Vector()
        rings.append([a.lerp(b, k / steps) + off + side * u * slim + rise * v * slim for u, v in flat])
    dark = toned(tone, 0.86)
    house.loft(rings, [tone, dark, tone, dark, tone, dark, tone, dark], ends=end or toned(tone, 1.25))


def prop(house, a, b, radius, tone, end=None, sides=8, salt=0, thin=0.9, steps=1):
    """A round log from `a` to `b`, a little thinner at its far end, its sawn ends paler."""
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    side = along.cross(Vector((0, 0, 1)) if abs(along.z) < 0.9 else Vector((1, 0, 0))).normalized()
    other = along.cross(side)
    rings = []
    for k in range(steps + 1):
        t = k / steps
        r = radius * (1 + (thin - 1) * t) * (1 + (0.06 * (chance(k, salt) - 0.5) if 0 < k < steps else 0))
        rings.append([a.lerp(b, t) + (side * math.cos(2 * math.pi * (i + 0.5) / sides) + other * math.sin(2 * math.pi * (i + 0.5) / sides)) * r for i in range(sides)])
    house.loft(rings, tone, 60, ends=end or toned(tone, 1.5))


def staple(house, a, b, out, tone, thick=0.03):
    """An iron dog: a bar driven across a joint from `a` to `b`, standing off the wood along `out` by its thickness."""
    out = Vector(out).normalized()
    a, b = Vector(a), Vector(b)
    house.beam(a + out * thick * 0.4, b + out * thick * 0.4, thick, thick * 1.1, tone, up=out, soft=False)


def nut(house, at, out, size, tone):
    """A bolt's end on its washer, six-sided, standing out along `out`."""
    at, out = Vector(at), Vector(out).normalized()
    side = out.orthogonal().normalized()
    other = out.cross(side)
    ring = lambda r, d: [at + out * d + (side * math.cos(math.pi * k / 3) + other * math.sin(math.pi * k / 3)) * r for k in range(6)]
    house.loft([ring(size, -0.01), ring(size * 0.9, size * 0.9)], tone)


def wheel(house, hub, radius, wide, tyre, disc, sides=14, dish=0.35, out=1):
    """A wheel on an axle along X: a tyre with a shoulder, its disc sunk and a hub standing out to the side `out`."""
    x, y, z = hub
    rings = []
    for across, r in ((-wide / 2, radius * 0.6), (-wide / 2, radius * 0.9), (-wide * 0.3, radius), (wide * 0.3, radius), (wide / 2, radius * 0.9), (wide / 2, radius * 0.6),
                      (wide / 2 - wide * dish, radius * 0.5), (wide / 2 - wide * dish, radius * 0.22), (wide * 0.42, radius * 0.18)):
        rings.append([Vector((x + across * out, y + r * math.cos(2 * math.pi * k / sides), z + r * math.sin(2 * math.pi * k / sides))) for k in range(sides)])
    faces = [(rings[0], tyre), (rings[-1], disc)]
    for n, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(sides):
            j = (k + 1) % sides
            faces.append(([one[k], one[j], two[j], two[k]], tyre if n < 5 else disc))
    house.solid(faces, 40)
