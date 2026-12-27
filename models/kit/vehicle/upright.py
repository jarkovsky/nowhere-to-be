"""What the upright vehicles share, the ones made of flat sheets (a tractor of the seventies, the
carriers and the lorries of an army): slatted grilles let into a face, hoops round a lamp, tyres
with chevrons on wheels with a hub of their own, and cabs that are a frame round their glass.
"""
import math

from mathutils import Vector

from .body import grown, window
from .odd import lug_wheel
from .solids import FRONT, SIDE, bar, box, copy, ink, join, lathe, mirrored, move, pipe, placed, prism, rounded, soften
from .wheel import GROOVE, RUBBER, TREAD, facing_left, wheel

__all__ = ['bolted', 'chevron_wheel', 'framed', 'hoop', 'laid', 'louvres', 'oblong', 'slats', 'stand_pair', 'twins']


def oblong(middle, size, radius=0.0):
    """The corners of a rectangle on a plane, rounded by `radius`."""
    (a, b), (w, h) = middle, size
    return [(a - w / 2, b - h / 2, radius), (a + w / 2, b - h / 2, radius), (a + w / 2, b + h / 2, radius), (a - w / 2, b + h / 2, radius)]


def laid(outline, frame, origin, proud, colour, thick=0.012, edge=0.0):
    """A flat piece lying on a plane and standing `proud` of it."""
    solid = prism(rounded(outline, 2), proud - thick, proud, colour, frame, origin)
    return soften(solid, edge, 1, sharper=50) if edge else solid


def framed(outline, frame, origin, width, low, high, colour):
    """A flat frame round an outline of straight sides, `width` wide inwards, from `low` to `high`
    off the plane: four bars or as many as it has sides, joined at their mitres."""
    outer = [tuple(p[:2]) for p in outline]
    inner = grown(outer, -width)
    solid = None
    for i in range(len(outer)):
        j = (i + 1) % len(outer)
        piece = prism([outer[i], outer[j], inner[j], inner[i]], low, high, colour, frame, origin)
        solid = join(solid, piece) if solid else piece
    return solid


def slats(corners, count, thick, frame, origin, low, high, colour, start=0.0, end=1.0):
    """Level slats across a four-sided opening: `corners` run from its lower left round to its
    upper left, and the slats are shared out from `start` to `end` of the way up."""
    (a, b, c, d) = [Vector(p[:2]) for p in corners]
    solid = None
    for k in range(count):
        t = start + (end - start) * (k + 0.5) / count
        left, right = a.lerp(d, t), b.lerp(c, t)
        up = Vector((0, thick / 2))
        piece = prism([tuple(left - up), tuple(right - up), tuple(right + up), tuple(left + up)], low, high, colour, frame, origin)
        solid = join(solid, piece) if solid else piece
    return solid


def louvres(m, solid, corners, frame, origin, colour, count, thick=0.022, rim=0.025, depth=0.03, dark='#1f2224', both=False, shaped=None, proud=0.006):
    """A slatted grille let into a face of a straight panel, in a bright rim: `corners` are its four,
    from the lower left round to the upper left. The recess is cut into `solid`, and its rim and
    slats are added to the model, bent by `shaped` as the panel will be."""
    if m.far:
        window(solid, corners, frame, origin, 0.004, both=both, steps=1, colour=dark)
        return
    window(solid, grown(corners, -rim * 0.5), frame, origin, depth, both=both, steps=1, colour=dark)
    inner = grown(corners, -rim * 0.9)
    piece = join(framed(corners, frame, origin, rim, -0.004, proud, colour), slats(inner, count, thick, frame, origin, -depth * 0.6, proud - 0.002, colour))
    piece = shaped(piece) if shaped else piece
    m.add('trim', mirrored(piece) if both else piece, 100, casts=False)


def hoop(m, at, size, radius, colour, corner=0.05, part='trim'):
    """A tube bent to a rectangle round a lamp, facing ahead, its middle `at`."""
    if m.far:
        return
    x, y, z = at
    outline = rounded(oblong((x, z), size, corner), 2)
    m.add(part, mirrored(pipe(placed(outline, FRONT, depth=y), radius, colour, 5, loop=True)), 70)


def bolted(radius, face, reach, colour, bolts=0, nut='#8b938f', sides=12):
    """A hub standing out of a wheel's dish to `face`, stepped, with a ring of bolts on its flange.
    `reach` is how far back it goes."""
    solid = lathe([(0, reach), (radius, reach), (radius, face - 0.05), (radius * 0.93, face - 0.035), (radius * 0.5, face - 0.03), (radius * 0.42, face), (0, face)], sides, colour, axis=0)
    for k in range(bolts):
        a = 2 * math.pi * k / bolts
        join(solid, box((0.026, 0.028, 0.028), (face - 0.03, math.cos(a) * radius * 0.74, math.sin(a) * radius * 0.74), nut))
    return solid


def chevron_wheel(radius, width, rim, colour, hub, hub_radius, stand, lugs=10, depth=0.05, dish=0.12, slant=26.0, bar=0.09, bolts=4, segments=13, plain=False):
    """A driven farm wheel: the tractor's tyre on a dished wheel of `colour`, with a bolted hub of
    another colour that stands out `stand` from the bottom of the dish."""
    solid = lug_wheel(radius, width, rim, colour, lugs=lugs, depth=depth, bar=bar, slant=slant, dish=dish, segments=segments, plain=plain)
    if plain:
        return solid
    floor = width / 2 - 0.05 - dish
    return join(solid, bolted(hub_radius, floor + stand, floor - 0.04, hub, bolts, sides=8))


def twins(radius, width, gap, rim, tyre_like, rim_like, plain=False):
    """Two tyres side by side on one hub, each `width` wide with `gap` between them, as a lorry's back
    axle has: the wheel is dished deep, and the inner tyre is plain."""
    if plain:
        return wheel(radius, width * 2 + gap, rim, plain=True, rim_like=dict(colour=rim_like['colour']))
    out = (width + gap) / 2
    solid = move(wheel(radius, width, rim, tyre_like, rim_like), (out, 0, 0))
    return join(solid, move(inner_twin(radius, width, tyre_like['lugs'], tyre_like['depth'], tyre_like['land']), (-out, 0, 0)))


def inner_twin(radius, width, lugs, depth, land):
    """The inner tyre of a pair, of which only the tread and the back are seen: a toothed ring, each
    tooth `land` of the way to the next and the gap between two a notch."""
    pitch = 2 * math.pi / lugs
    outline = []
    for k in range(lugs):
        for r, along in ((radius, 0), (radius, land), (radius - depth * 1.4, (1 + land) / 2)):
            a = pitch * (k + along) - math.pi / 2
            outline.append((r * math.cos(a), r * math.sin(a)))
    solid = prism(outline, -width / 2, width / 2, RUBBER, SIDE)
    for face in solid.faces:
        if len(face.verts) == 4:
            on_top = all(math.hypot(vert.co.y, vert.co.z) > radius - 1e-4 for vert in face.verts)
            face.material_index = ink(TREAD if on_top else GROOVE)
    return solid


def stand_pair(m, letter, y, x, radius, solid, like=None):
    """Stands a wheel on each side of the axle at `y`, `x` out: `letter` is the axle's ('f', 'm', 'r').
    With `like`, the letter of an axle already standing, they share its wheels' mesh."""
    for side, sign in (('r', 1), ('l', -1)):
        at = (sign * x, y, radius)
        if like and not m.far:
            m.stand('wheel.' + letter + side, None, at, like='wheel.' + like + side)
        else:
            m.stand('wheel.' + letter + side, facing_left(copy(solid)) if sign < 0 else copy(solid), at)
