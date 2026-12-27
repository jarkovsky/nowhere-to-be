"""What the small road cars of last century share: a body and a cabin drawn as smooth skins (see
.skin) from their outline seen from above and a few belts, the wheels of their day, and the
small bright and dark pieces that lie on a skin.
"""
import math

from mathutils import Vector

from .skin import VIEWS, shell, tidy_flat
from .solids import arch, join, lathe, mirrored, paint, prism, sweep, turn
from .wheel import SHADOW

__all__ = ['around', 'band', 'belted', 'cabin', 'edging', 'egg', 'fat_spoked_rim', 'hubcap_rim', 'laced_rim', 'lay', 'over', 'ring', 'round_lamp', 'screen', 'spot_on', 'wrapped']


def _outwards(line, c):
    """Which way a point of a half outline faces, seen from above."""
    if c in (0, len(line) - 1):
        return (0.0, 1.0 if line[c][1] > 0 else -1.0)
    (x0, y0), (x1, y1) = line[c - 1], line[c + 1]
    long = math.hypot(x1 - x0, y1 - y0)
    return (-(y1 - y0) / long, (x1 - x0) / long)


def _of(value, y):
    return value(y) if callable(value) else value


def belted(plan, belts, across, lid, sharp=(), folds=()):
    """The cage of a body. `plan` is half its widest outline seen from above, from the middle of the
    nose to the middle of the tail, its first and last `across` steps running across the car.
    `belts` are, from the sill up, ((height at the nose, along the side, at the tail), (how far in
    from the outline at each)); any of these may be a function of y. For the rest see `shell`."""
    made = []
    for heights, insets in belts:
        belt = []
        for c, (x, y) in enumerate(plan):
            nx, ny = _outwards(plan, c)
            end, at = ny * ny, 0 if y > 0 else 2
            z = end * _of(heights[at], x) + (1 - end) * _of(heights[1], y)
            inset = end * _of(insets[at], x) + (1 - end) * _of(insets[1], y)
            belt.append((max(x - nx * inset, 0), y - ny * inset, z))
        made.append(belt)
    return shell(made, across, across, lid, sharp=dict(sharp), folds=folds)


def cabin(foot, head, base, cant, roof, across, steps, eaves=0.03, power=2.6, sharp=()):
    """The cage of a cabin: its walls stand on the half outline `foot` at the height `base` and
    meet the roof along `head`, corner for corner, at the height `cant(y)`. `steps` are (how far up,
    how far the wall swells out there); the roof starts `eaves` higher and rises to `roof(y)`."""
    belts = []
    for t, out, up in [(t, out, 0.0) for t, out in steps] + [(1.0, -eaves, eaves)]:
        belt = []
        for c, ((x0, y0), (x1, y1)) in enumerate(zip(foot, head)):
            nx, ny = _outwards(foot, c)
            z = base + (cant(y1) - base) * t + up
            belt.append((max(x0 + (x1 - x0) * t + nx * out, 0), y0 + (y1 - y0) * t + ny * out, z))
        belts.append(belt)

    def lid(x, y, s, u):
        edge = cant(y) + eaves
        return edge + (roof(y) - edge) * (1 - u**power)

    return shell(belts, across, across, lid, sharp=dict(sharp))


def ring(skin, outer, inner, view, both=False, facing=0.3):
    """The faces of a skin between two outlines, one inside the other."""
    skin.region(outer, view, both=both, facing=facing)
    hole = set(skin.region(inner, view, both=both, facing=facing))
    return [face for face in skin.region(outer, view, both=both, facing=facing) if face not in hole]


def around(axle, height, like, grow, foot, steps=14):
    """The outline of the lip round a wheel arch, `grow` wide. It reaches a little into the opening,
    as a cut along a printed line would fail."""
    half, rise, power = like['half'], like['rise'], like['power']
    inner = arch(axle, height, half - 0.004, rise - 0.004, power, steps, foot)
    outer = arch(axle, height, half + grow, rise + grow, power, steps, foot)
    return outer + inner[::-1]


def lay(m, part, skin, faces, proud, colour, bevel=0.0, thick=0.008, flat=2.0, casts=False):
    """Lays a thin piece of `colour` on faces of a skin, standing `proud` of it; for the far shape
    it only colours them."""
    if m.far:
        return skin.ink(faces, colour)
    under = [(face, face.material_index) for face in faces]
    piece = skin.lift(faces, proud, colour, thick=thick, bevel=bevel)
    if not bevel:
        # Nothing of it is left on the skin under it, where a sliver could show beside it.
        for face, number in under:
            face.material_index = number
    m.add(part, tidy_flat(piece, flat), 50, casts=casts)


def hubcap_rim(rim, width, colour, slots=9, segments=17, dark='#33393b'):
    """A steel wheel under a full trim of pressed metal: a rolled edge, short slots all round under
    it that lean with the turning wheel, a shallow dish and a flat round boss in the middle."""
    lip = width / 2 - 0.028
    solid = lathe(
        [(0, lip - 0.09), (rim + 0.014, lip - 0.09), (rim + 0.014, lip - 0.004), (rim * 0.97, lip + 0.006), (rim * 0.60, lip - 0.012), (rim * 0.42, lip - 0.008), (rim * 0.37, lip + 0.008), (0, lip + 0.011)],
        segments,
        colour,
    )
    paint(solid, SHADOW, lambda at: at.x < lip - 0.03)
    for k in range(slots):
        hole = [(math.sin(t) * r * rim, math.cos(t) * r * rim) for t, r in ((-0.20, 0.90), (0.20, 0.90), (0.13, 0.76))]
        join(solid, turn(prism(hole, lip - 0.03, lip + 0.0045, dark), 'X', 360 * k / slots))
    return solid


def band(skin, line, view, wide, colour, proud=0.01, thick=0.012):
    """A narrow strip lying on a skin along a line of points, drawn as one sees them from the 'side'
    (the right one alone), the 'front', the 'back' or the 'top' (see skin.Skin): a trim, a wiper.
    It parts no faces of the skin, so it costs little."""
    axis, look, across, up = VIEWS[view]
    rings = []
    for i, at in enumerate(line):
        before, after = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
        long = math.dist(before, after)
        aside = (-(after[1] - before[1]) / long, (after[0] - before[0]) / long)
        ring = []
        for half, out in ((-0.5, proud - thick), (-0.5, proud), (0.5, proud), (0.5, proud - thick)):
            eye, way = Vector((0, 0, 0)), Vector((0, 0, 0))
            eye[axis], way[axis] = 6.0 * look, -look
            eye[across], eye[up] = at[0] + aside[0] * wide * half, at[1] + aside[1] * wide * half
            spot = skin.tree.ray_cast(eye, way)[0]
            if spot is None:
                raise ValueError('the line leaves the skin at %.3f, %.3f' % tuple(at))
            ring.append(spot + (skin.normal(spot) or -way) * out)
        rings.append(ring)
    return sweep(rings, colour)


def wrapped(path, section, colour):
    """A bar that goes round an end of the car: `path` is the right half of its line seen from above,
    from the middle to its end on the side, and `section` its shape as (outwards, height) points."""
    whole = [(-x, y) for x, y in reversed(path[1:])] + list(path)
    if path[0][1] < 0:
        whole.reverse()
    rings = []
    for i, (x, y) in enumerate(whole):
        here = Vector((x, y))
        into = (here - Vector(whole[i - 1])).normalized() if i else None
        out = (Vector(whole[i + 1]) - here).normalized() if i < len(whole) - 1 else None
        into, out = into or out, out or into
        way = (into + out).normalized()
        side = Vector((-way.y, way.x)) / max(0.4, way.dot(into))
        rings.append([Vector((x + side.x * d, y + side.y * d, z)) for d, z in section])
    return sweep(rings, colour)


def spot_on(skin, at, view):
    """Where the skin is hit by a look from the 'front', the 'back', the 'side' or the 'top' at a place drawn from there."""
    axis, look, across, up = VIEWS[view]
    eye, way = Vector((0, 0, 0)), Vector((0, 0, 0))
    eye[axis], way[axis] = 6.0 * look, -look
    eye[across], eye[up] = at
    return skin.tree.ray_cast(eye, way)[0]


def round_lamp(m, part, skin, at, radius, lens, bezel, view='front', proud=0.02, deep=0.05, rim=0.015, sides=14, pod=None):
    """A round lamp let into an end of a skin at the place (x, z) on its right, and its mirror
    image: a domed glass in a bright ring, clear of the skin all round. It goes `deep` back into
    the body, in the colour of the ring or as a `pod` of the body's own."""
    way = 1 if view == 'front' else -1
    spot = spot_on(skin, at, view)
    around_ = [spot_on(skin, (at[0] + math.cos(a) * (radius + rim), at[1] + math.sin(a) * (radius + rim)), view) for a in [math.pi * k / 4 for k in range(8)]]
    spot.y = way * max(way * p.y for p in around_ + [spot] if p)
    small = radius < 0.06
    dome = [(radius, proud * 0.7), (0, proud * 1.5)] if small else [(radius, proud * 0.7), (radius * 0.62, proud * 1.25), (0, proud * 1.5)]
    glass = lathe([(0, proud * 0.3), (radius, proud * 0.3)] + dome, 6 if m.far else sides, lens, axis=1)
    pieces = [(part, glass)]
    if not m.far:
        foot = -0.006 if pod else -deep
        pieces.append(('trim', lathe([(0, foot), (radius + rim, foot), (radius + rim, proud * 0.4)] + ([] if small else [(radius + rim * 0.3, proud)]) + [(radius - 0.003, proud * 0.7), (0, proud * 0.7)], sides, bezel, axis=1)))
        if pod:
            pieces.append(('painted', lathe([(0, -deep), (radius + rim * 0.7, -deep), (radius + rim * 0.7, 0.001), (0, 0.001)], sides, pod, axis=1)))
    for name, solid in pieces:
        if way < 0:
            turn(solid, 'Z', 180)
        for v in solid.verts:
            v.co += spot
        m.add(name, mirrored(solid), 50)


def fat_spoked_rim(rim, width, colour, spokes=7, dark='#24292b'):
    """A small cast wheel of the end of the eighties: a slim edge, a few fat rounded spokes a hand
    apart over a dark well, and a broad flat cap in the middle that they all run into."""
    lip = width / 2 - 0.022
    solid = lathe([(0, lip - 0.075), (rim + 0.014, lip - 0.075), (rim + 0.014, lip), (rim - 0.010, lip + 0.004), (rim - 0.026, lip - 0.045), (0, lip - 0.045)], 18, dark)
    paint(solid, colour, lambda at: at.x > lip - 0.03)
    for k in range(spokes):
        rings = []
        for out, half, low, high in ((rim * 0.36, 0.022, -0.046, 0.008), (rim * 0.92, 0.019, -0.046, -0.004)):
            rings.append([Vector((lip + low, half, out)), Vector((lip + high - 0.010, half, out)), Vector((lip + high, 0, out)), Vector((lip + high - 0.010, -half, out)), Vector((lip + low, -half, out))])
        join(solid, turn(sweep(rings, colour), 'X', 360 * (k + 0.5) / spokes))
    return join(solid, lathe([(0, lip - 0.046), (rim * 0.44, lip - 0.046), (rim * 0.42, lip + 0.006), (rim * 0.36, lip + 0.014), (0, lip + 0.017)], 10, colour))


def laced_rim(rim, width, colour, spokes=20, dark='#2a2f31', sides=16):
    """A wire wheel in few faces: a slim bright edge round a dark well, many thin spokes that lean
    this way and that from a narrow hub, and a nut with two ears."""
    lip = width / 2 - 0.022
    solid = lathe([(0, lip - 0.070), (rim + 0.014, lip - 0.070), (rim + 0.014, lip), (rim - 0.008, lip + 0.005), (rim - 0.024, lip - 0.040), (0, lip - 0.046)], sides, dark)
    paint(solid, colour, lambda at: at.x > lip - 0.024 and math.hypot(at.y, at.z) > rim * 0.8)
    for k in range(spokes):
        a, lean = 2 * math.pi * k / spokes, 0.62 if k % 2 else -0.62
        start = Vector((lip + (0.018 if k % 2 else -0.004), math.cos(a + lean) * 0.036, math.sin(a + lean) * 0.036))
        end = Vector((lip - 0.020, math.cos(a) * (rim - 0.012), math.sin(a) * (rim - 0.012)))
        side = (end - start).cross(Vector((1, 0, 0))).normalized() * 0.0055
        rings = [[at + side, at - side, at - Vector((0.008, 0, 0))] for at in (start, end)]
        join(solid, sweep(rings, colour))
    join(solid, lathe([(0, lip - 0.045), (0.046, lip - 0.045), (0.034, lip + 0.026), (0.018, lip + 0.044), (0, lip + 0.046)], 8, colour))
    ears = prism([(-0.062, -0.010), (0.062, -0.010), (0.062, 0.010), (-0.062, 0.010)], lip + 0.022, lip + 0.034, colour)
    return join(solid, turn(ears, 'X', 35))


# What the open ones need.


def over(half):
    """A line drawn from the middle of the car to its right side, made whole from left to right."""
    return [Vector((-p[0], p[1], p[2])) for p in reversed(half[1:])] + [Vector(p) for p in half]


def edging(path, faces, wide, thick, colour):
    """A flat strip along a line in space, `wide` in its own plane and `thick` across it, its
    corners mitred. `faces` says which way it faces at each point."""
    path = [Vector(p) for p in path]
    rings = []
    for i, here in enumerate(path):
        into = (here - path[i - 1]).normalized() if i else None
        out = (path[i + 1] - here).normalized() if i < len(path) - 1 else None
        into, out = into or out, out or into
        way = (into + out).normalized()
        face = Vector(faces[i])
        face = (face - way * face.dot(way)).normalized()
        side = way.cross(face) / max(0.4, way.dot(into))
        rings.append([here + side * a * wide / 2 + face * b * thick / 2 for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1))])
    return sweep(rings, colour)


def screen(m, foot, top, pane, frame, wide=0.05, thick=0.03, part='trim', sill=None):
    """A windscreen bent round the front of an open car. `foot` and `top` are the right halves of
    its lower and upper edge, from the middle out, point for point. `frame` is the colour of its
    frame, which goes to `part`; with `sill` a strip of that colour runs along its foot too."""
    low, high = over(foot), over(top)
    outs = []
    for i in range(len(low)):
        along = low[min(i + 1, len(low) - 1)] - low[max(i - 1, 0)]
        outs.append((high[i] - low[i]).cross(along).normalized())
        if outs[-1].y < 0:
            outs[-1].negate()
    m.add('glass', sweep([[a - n * 0.005, a + n * 0.005, b + n * 0.005, b - n * 0.005] for a, b, n in zip(low, high, outs)], pane), 60)
    if m.far:
        return
    path = [low[-1]] + high[::-1] + [low[0]]
    m.add(part, edging(path, [outs[-1]] + outs[::-1] + [outs[0]], wide, thick, frame), 40)
    if sill:
        m.add('trim', edging(low, outs, wide * 0.7, thick * 1.1, sill), 40)


def egg(at, size, colour, sides=12, glass='#8fa3ad'):
    """A door mirror as round as an egg cut off square, `size` across, along and high, with its
    glass in the flat back of it: hands back the shell and the glass."""
    shell_ = lathe([(0, -0.40), (0.48, -0.40), (0.5, -0.12), (0.45, 0.18), (0.30, 0.40), (0, 0.5)], sides, colour, axis=1)
    pane = lathe([(0, -0.43), (0.42, -0.43), (0.43, -0.36), (0, -0.36)], sides, glass, axis=1)
    for solid in (shell_, pane):
        for v in solid.verts:
            v.co = Vector((at[0] + v.co.x * size[0], at[1] + v.co.y * size[1], at[2] + v.co.z * size[2]))
    return shell_, pane
