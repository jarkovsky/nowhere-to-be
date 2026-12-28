"""What stands by the ways: posts let into the ground with stones packed round them, boards with rounded
corners, iron straps, moss and drifts of snow. On top of the kit for houses, and in its frame: X to the
right, Y up, Z out of the front.
"""
import math

from mathutils import Vector

from ..house import chance, toned

__all__ = ['MOSS', 'SNOW', 'mound', 'packed', 'plank_wall', 'post', 'rock', 'rounded', 'squared', 'strap']

MOSS, SNOW, IRON = '#6f7c40', '#eef3f8', '#45423f'


def rounded(u0, v0, u1, v1, radius, steps=2):
    """The outline of a board with its corners rounded, from its bottom left corner round to the left."""
    out = []
    for cu, cv, start in ((u1 - radius, v0 + radius, -90), (u1 - radius, v1 - radius, 0), (u0 + radius, v1 - radius, 90), (u0 + radius, v0 + radius, 180)):
        for k in range(steps + 1):
            turn = math.radians(start + 90 * k / steps)
            out.append((cu + radius * math.cos(turn), cv + radius * math.sin(turn)))
    return out


def squared(x, y, z, wide, deep, cut):
    """The section of an upright timber at the height `y`, its four edges cut off by `cut`."""
    w, d = wide / 2, deep / 2
    return [Vector((x + a, y, z + b)) for a, b in (
        (-w + cut, -d), (w - cut, -d), (w, -d + cut), (w, d - cut), (w - cut, d), (-w + cut, d), (-w, d - cut), (-w, -d + cut))]


def post(house, x, z, low, top, wide, tone, cap=None, cut=0.022, lid=0.03):
    """An upright from `low` to `top` with worn edges, under a cap that stands out by `lid` and falls away to each side."""
    house.loft([squared(x, low, z, wide, wide, cut), squared(x, top, z, wide, wide, cut)], tone)
    if cap:
        broad = wide + lid * 2
        house.loft([squared(x, top - 0.005, z, broad, broad, cut), squared(x, top + 0.035, z, broad, broad, cut),
                    squared(x, top + 0.085, z, wide * 0.4, wide * 0.4, 0.004)], cap)


def strap(house, x, z, y, wide, deep, high=0.05, tone=IRON, out=0.008):
    """An iron band round an upright `wide` by `deep`."""
    house.loft([squared(x, y - high / 2, z, wide + out * 2, deep + out * 2, 0.024), squared(x, y + high / 2, z, wide + out * 2, deep + out * 2, 0.024)], tone)


def rock(house, at, size, tone, salt=0, sides=6):
    """A stone half in the ground: `size` is how far it reaches across, up and deep."""
    x, y, z = at
    a, b, c = size
    rings = []
    for k, (r, h) in enumerate(((1.0, -0.6), (0.95, 0.35), (0.55, 1.0))):
        ring = []
        for i in range(sides):
            turn = 2 * math.pi * (i + 0.5 * chance(salt, 1.3)) / sides
            reach = r * (0.82 + 0.36 * chance(i, salt, 2.7))
            ring.append(Vector((x + a * reach * math.cos(turn), y + b * (h - 0.16 * chance(i, k, salt)), z + c * reach * math.sin(turn))))
        rings.append(ring)
    house.loft(rings, tone)


def packed(house, x, z, reach, tones, count=4, moss=True, salt=0):
    """Stones packed round the foot of a post at (x, z), with a little moss on some of them."""
    for k in range(count):
        turn = 2 * math.pi * (k + 0.6 * chance(k, salt)) / count
        size = 0.09 + 0.05 * chance(k, salt, 3.1)
        at = (x + math.cos(turn) * reach, 0.0, z + math.sin(turn) * reach)
        rock(house, at, (size, size * 0.8, size), tones[k % len(tones)], salt + k, sides=5)
        if moss and k % 2 == 0:
            mound(house, (at[0], size * 0.62, at[2]), (size * 0.62, size * 0.32, size * 0.62), MOSS, salt + k, 5, rings=2)


def mound(house, at, size, tone, salt=0, sides=9, rings=3):
    """A smooth heap: `size` is how far it reaches across, up and deep over `at`. Snow that has drifted, or moss."""
    x, y, z = at
    a, b, c = size
    steps = ((1.0, -0.5), (0.96, 0.08), (0.72, 0.62), (0.36, 0.94)) if rings > 2 else ((1.0, -0.5), (0.8, 0.5))
    loops = []
    for k, (r, h) in enumerate(steps):
        loops.append([Vector((
            x + a * r * (0.88 + 0.24 * chance(i, salt)) * math.cos(2 * math.pi * i / sides), y + b * h,
            z + c * r * (0.88 + 0.24 * chance(i, salt)) * math.sin(2 * math.pi * i / sides))) for i in range(sides)])
    faces = [(loops[0], tone)]
    for one, two in zip(loops, loops[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append(([one[i], one[j], two[j], two[i]], tone))
    top = Vector((x, y + b, z))
    faces += [([loops[-1][i], loops[-1][(i + 1) % sides], top], tone) for i in range(sides)]
    house.solid(faces, 75)


def plank_wall(house, place, u0, u1, v0, v1, count, low, high, tones, gap=0.012, level=True, salt=0, ragged=0.0):
    """Boards side by side over a flat place, `level` or upright, each of its own tone and from `low` out to about `high`."""
    for k in range(count):
        a, b = ((v1 - v0 if level else u1 - u0) * n / count for n in (k, k + 1))
        tone = toned(tones[int(chance(k, salt, 1.7) * len(tones))], 0.94 + 0.12 * chance(k, salt, 5.9))
        out = high + 0.006 * (k % 2)
        end = ragged * chance(k, salt, 8.3)
        if level:
            house.box((u0 - end, v0 + a + gap / 2, low), (u1 + end, v0 + b - gap / 2, out), tone, place)
        else:
            house.box((u0 + a + gap / 2, v0 - end, low), (u0 + b - gap / 2, v1, out), tone, place)
