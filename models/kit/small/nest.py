"""A nest of sticks: a shallow bowl of them laid round and round and across each other, their ends sticking out all over (see storknest.py)."""
import math

from mathutils import Vector

from ..house import chance, toned


def stick(house, a, b, thick, colour):
    """A stick from one point to another, three-sided and a little thinner at its far end."""
    a, b = Vector(a), Vector(b)
    way = (b - a).normalized()
    side = way.cross(Vector((0, 1, 0)))
    side = side.normalized() if side.length > 0.05 else Vector((1, 0, 0))
    up = side.cross(way)
    ring = [side * math.cos(t) * thick + up * math.sin(t) * thick for t in (math.pi / 2 + 2 * math.pi * k / 3 for k in range(3))]
    return house.loft([[a + c for c in ring], [b + c * 0.7 for c in ring]], colour, 100)


def nest(house, low, rim, wide, count, *, sticks, core, lining, thick=0.035, distant=False, around=10):
    """A nest `wide` metres across from the height `low` to its `rim`, of `count` sticks laid on a core in the colours `core` and hollowed for the `lining`."""
    r, deep = wide / 2, rim - low

    def ring(out, y, rough):
        return [Vector((math.cos(a) * out * (1 + rough * (chance(k, y, 1.3) - 0.5)), y, math.sin(a) * out * (1 + rough * (chance(k, y, 2.9) - 0.5)))) for k, a in enumerate(2 * math.pi * k / around for k in range(around))]

    rows = [ring(r * 0.66, low, 0.06), ring(r * 0.9, low + deep * 0.45, 0.14), ring(r * 0.86, rim - 0.02, 0.1), ring(r * 0.58, rim - deep * 0.28, 0.06)]
    faces = [(rows[0][::-1], core)]
    for i, (one, two) in enumerate(zip(rows, rows[1:])):
        for k in range(around):
            j = (k + 1) % around
            faces.append(([one[k], one[j], two[j], two[k]], lining if i == 2 else toned(core, 0.9 + 0.2 * chance(i, k, 4.4))))
    faces.append((rows[-1], lining))
    house.solid(faces, 40)
    for n in range(count):
        # Round it, one layer on another from the foot up, each a little aslant: those of the middle layers reach furthest out.
        share = (n + 0.5) / count
        a = n * 2.39996
        y = low + deep * (0.06 + 0.98 * share)
        out = r * (0.76 + 0.3 * math.sin(math.pi * (0.18 + 0.64 * share)) - 0.06 * chance(n, 1.7))
        half = r * (0.34 + 0.26 * chance(n, 2.3))
        turn = 0.5 * (chance(n, 3.1) - 0.5) + (0.5 if n % 7 == 0 else 0)
        along = Vector((-math.sin(a + turn), 0.16 * (chance(n, 5.7) - 0.5), math.cos(a + turn)))
        middle = Vector((math.cos(a) * out, y, math.sin(a) * out))
        stick(house, middle - along * half, middle + along * half, thick * (0.75 + 0.5 * chance(n, 6.1)) * (1.4 if distant else 1), sticks[int(chance(n, 7.7) * len(sticks))])
    return house
