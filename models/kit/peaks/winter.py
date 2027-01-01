"""What the high huts are made with: a roof of any plan as one shell with the snow lying on it, walls of round logs that
cross at the corners, walls faced with fieldstone, and icicles.

Everything is in the frame of kit/house: X to the right as seen from the front, Y up, Z out of the front.
"""
import math

from mathutils import Vector

from ..house import chance, grown, toned

__all__ = ['fieldstone', 'icicles', 'log_wall', 'mantle', 'wavering']

UP = Vector((0, 1, 0))


def mantle(house, slopes, low, high, colour, under=None, lip=0.0, crease=None):
    """What lies over the slopes of a roof in one closed piece, `low` to `high` over them, straight up: the shell of the
    roof itself, or the snow on it. Each of `slopes` goes round one slope, a list of (the corner at the outside, the
    same corner where the top begins, whether the edge from here to the next is an open one). Open edges stand up to
    `lip` under the top and run in to it from there, which rounds off a quilt of snow; the other edges are hips, valleys
    and ridges, each shared by two slopes, which must both give the same corners for it."""
    faces = []
    for ring in slopes:
        faces.append(([outer + UP * low for outer, _, _ in ring], under or colour))
        faces.append(([inner + UP * high for _, inner, _ in ring], colour))
        for (a, a_in, open_), (b, b_in, _) in zip(ring, ring[1:] + ring[:1]):
            if not open_:
                continue
            side = under if under and not lip else colour
            faces.append(([a + UP * low, b + UP * low, b + UP * (high - lip), a + UP * (high - lip)], side))
            if lip:
                faces.append(([a + UP * (high - lip), b + UP * (high - lip), b_in + UP * high, a_in + UP * high], colour))
    return house.solid(faces, crease)


def wavering(a, b, count, by, salt=0):
    """Points between `a` and `b`, neither of them among them, each moved by up to `by` (a Vector): the edge of snow."""
    return [Vector(a).lerp(Vector(b), (k + 1) / (count + 1)) + Vector(by) * chance(k, salt, 4.4) for k in range(count)]


def log_wall(house, place, u0, u1, base, top, holes, tones, course=0.3, out=0.1, ends=(0.26, 0.26), shift=False, salt=0):
    """A wall of round logs lying on each other on `place`, from `u0` to `u1` and `base` to `top`, broken where a hole
    (u0, v0, u1, v1) is. At the corners they run `ends` past the wall; with `shift` they lie half a log higher, as
    those of the wall that crosses it must."""
    count = round((top - base) / course)
    course = (top - base) / count
    levels = [base + course * k for k in range(count + 1)]
    if shift:
        levels = [base] + [base + course * (k + 0.5) for k in range(count)] + [top]
    for k, (v0, v1) in enumerate(zip(levels, levels[1:])):
        middle = (v0 + v1) / 2
        cuts = sorted((a, c) for a, b, c, d in holes if b < middle < d)
        spans, left = [], u0 - ends[0]
        for a, c in cuts:
            spans.append((left, a))
            left = c
        spans.append((left, u1 + ends[1]))
        tone = toned(tones[int(chance(k, salt, 2.9) * len(tones))], 0.93 + 0.14 * chance(k, salt))
        high = v1 - v0
        bulge = out * min(1.0, high / course + 0.1)
        ring = [(v0, -0.05), (v0 + high * 0.24, bulge), (v1 - high * 0.24, bulge), (v1, -0.05)]
        for a, b in spans:
            if b - a > 0.05:
                # Only an end that crosses a corner is seen: the others stop at the casing of a window.
                seen = (a == spans[0][0] and ends[0]) or (b == spans[-1][1] and ends[1])
                house.loft([[place(u, v, d) for v, d in ring] for u in (a, b)], tone, 85 if seen else 180, ends=toned('#b58f63', 0.82 + 0.2 * chance(k, a)) if seen else None)


def _half(ring, px, py, nx, ny):
    """What is left of the outline `ring` on the side of the line through (px, py) that (nx, ny) points away from."""
    kept = []
    for a, b in zip(ring, ring[1:] + ring[:1]):
        da, db = (a[0] - px) * nx + (a[1] - py) * ny, (b[0] - px) * nx + (b[1] - py) * ny
        if da <= 0:
            kept.append(a)
        if (da < 0 < db) or (db < 0 < da):
            t = da / (da - db)
            kept.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return kept


def _area(ring):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) / 2


def fieldstone(house, place, outline, holes, tones, size=0.75, flat=0.72, out=0.05, gap=0.025, salt=0, least=0.03):
    """Faces a wall with rough stones fitted to each other, as a mason lays what he finds in the field: `outline` is the
    wall on `place`, turning left and not bent inwards, `holes` are its openings as (u0, v0, u1, v1). A stone is about
    `size` long and `flat` of that high, stands about `out` of the wall, and the joint round it is twice `gap` wide.
    Neighbours are of one family, `tones`, and differ by little."""
    us, vs = zip(*outline)
    rows = max(1, round((max(vs) - min(vs)) / (size * flat)))
    across = max(1, round((max(us) - min(us)) / size))
    du, dv = (max(us) - min(us)) / across, (max(vs) - min(vs)) / rows
    seeds = []
    for r in range(-1, rows + 1):
        for c in range(-1, across + 1):
            seeds.append((min(us) + (c + (0.5 if r % 2 else 0.0) + 0.25 + 0.62 * (chance(c, r, salt) - 0.5)) * du,
                          min(vs) + (r + 0.5 + 0.62 * (chance(c, r, salt + 9.1) - 0.5)) * dv))
    for n, (x, y) in enumerate(seeds):
        cell = list(outline)
        for m, (ox, oy) in enumerate(seeds):
            if m != n and abs(ox - x) < size * 3 and abs(oy - y) < size * 3:
                cell = _half(cell, (x + ox) / 2, (y + oy) / 2, ox - x, oy - y)
                if len(cell) < 3:
                    break
        for a, b, c, d in holes:
            if len(cell) < 3:
                break
            cu, cv = zip(*cell)
            if min(cu) >= c or max(cu) <= a or min(cv) >= d or max(cv) <= b:
                continue
            sides = [_half(cell, a, 0, 1, 0), _half(cell, c, 0, -1, 0), _half(cell, 0, b, 0, 1), _half(cell, 0, d, 0, -1)]
            cell = max(sides, key=lambda ring: _area(ring) if len(ring) > 2 else 0)
        # Corners nearer to each other than a hand are one.
        kept = []
        for at in cell:
            if not kept or math.dist(at, kept[-1]) > size * 0.2:
                kept.append(at)
        if len(kept) > 2 and math.dist(kept[0], kept[-1]) < size * 0.2:
            kept.pop()
        if len(kept) < 3 or _area(kept) < least + gap * size * 2:
            continue
        foot, face = grown(kept, -gap), grown(kept, -gap - size * 0.055)
        if _area(face) < least or _area(face) > _area(kept):
            continue
        stands = out * (0.7 + 0.6 * chance(n, salt, 3.3))
        tone = toned(tones[int(chance(n, salt, 1.9) * len(tones))], 0.94 + 0.12 * chance(n, salt, 6.1))
        house.loft([[place(u, v, d) for u, v in ring] for ring, d in ((foot, -0.03), (face, stands))], tone, 180)


def icicles(house, a, b, count, salt=0, longest=0.7, colour='#cfe2ef'):
    """Icicles under an eave from `a` to `b`, some long and most of them short."""
    a, b = Vector(a), Vector(b)
    for k in range(count):
        at = a.lerp(b, (k + 0.2 + 0.6 * chance(k, salt)) / count)
        long = longest * (0.25 + 0.75 * chance(k, salt, 2.2) ** 2)
        thick = 0.03 + 0.045 * long
        house.loft([[at + Vector((thick * math.cos(t), 0.04, thick * math.sin(t))) for t in (0, 2.094, 4.189)],
                    [at + Vector((0.006 * math.cos(t), -long, 0.006 * math.sin(t))) for t in (0, 2.094, 4.189)]], colour, 180)
