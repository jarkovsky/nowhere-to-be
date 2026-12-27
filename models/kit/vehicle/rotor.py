"""What a helicopter is made of, beside what every vehicle is: a body drawn through rings set one
behind another along it, a cabin one can look into, aerofoils (fins, tailplanes and blades), a duct
for a shrouded tail rotor, skids, seats and the turning parts, which keep a far shape of their own.
"""
import math

import bmesh
import numpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .model import _frame
from .skin import FAR_PANE, Skin, tidy_flat
from .solids import box, closed, crisp, cut, join, mirrored, pipe, prism, sweep, turn

__all__ = ['FAR_FOIL', 'FOIL', 'aerofoil', 'duct', 'evened', 'glazed', 'loft', 'on_top', 'ring', 'round_about', 'seat', 'skids', 'skin_of', 'spinning', 'spokes']


def ring(y, top, bottom, half, widest, upper=2.4, lower=2.4, steps=7, inset=0.0, floor=None):
    """One ring of a body, upright at `y`: the places round it from the middle of its foot up the right
    side to the middle of its top, and down the left. It is as wide as `half` either way at the height
    `widest`; above and below that it is a quarter of an oval squared off by `upper` and `lower`.
    `inset` draws it in all round, and nothing of it goes below `floor`: that is a cabin's lining."""
    top, bottom, half = top - inset, bottom + inset, max(half - inset, 0.01)
    out = []
    for k in range(steps + 1):
        a = -math.pi / 2 + math.pi * k / steps
        c, s = max(0.0, math.cos(a)), math.sin(a)
        power, reach = (upper, top - widest) if s > 0 else (lower, widest - bottom)
        x = 0.0 if k in (0, steps) else half * c ** (2 / power)
        z = widest + math.copysign(abs(s) ** (2 / power), s) * reach
        out.append((x, y, z if floor is None else max(z, floor)))
    return out + [(-x, y, z) for x, y, z in reversed(out[1:-1])]


def on_top(solid, places, proud=0.012):
    """The places `(x, y)` on the top of `solid`, a little `proud` of it: for what lies on a skin."""
    tree = BVHTree.FromBMesh(solid)
    return [(x, y, tree.ray_cast(Vector((x, y, 9)), Vector((0, 0, -1)))[0].z + proud) for x, y in places]


def loft(rings):
    """The cage of a smooth skin (see .skin) that passes through every one of `rings`, from the nose
    back, each as many places round, closed at either end."""
    aim = numpy.array(rings, dtype=float)
    cage = aim.copy()
    # A smooth skin runs inside its cage. The cage is let out until the skin is where it was drawn.
    for _ in range(14):
        round_ = (numpy.roll(cage, 1, 1) + 4 * cage + numpy.roll(cage, -1, 1)) / 6
        skin = round_.copy()
        skin[1:-1] = (round_[:-2] + 4 * round_[1:-1] + round_[2:]) / 6
        cage += aim - skin
    cage[:, :, 0][numpy.abs(cage[:, :, 0]) < 1e-9] = 0.0
    return sweep([[tuple(float(round(c, 6)) for c in at) for at in one] for one in cage], '#ffffff')


#: An aerofoil from its leading edge to its trailing edge: how far back, and half its thickness as a share of the most.
FOIL = [(0.0, 0.0), (0.06, 0.62), (0.34, 1.0), (1.0, 0.1)]
FLAT_FOIL = [(0.0, 0.0), (0.12, 1.0), (1.0, 0.25)]
#: One for far off.
FAR_FOIL = [(0.0, 0.0), (0.4, 1.0), (1.0, 0.0)]


def aerofoil(sections, colour, foil=FOIL):
    """A fin, a tailplane or a blade, through `sections` from its root to its tip: each is the place of
    its leading edge, that of its trailing edge, half its thickness and the way that is measured."""
    rings = []
    back = foil[1:] if foil[-1][1] else foil[1:-1]
    for lead, trail, thick, way in sections:
        lead, trail, way = Vector(lead), Vector(trail), Vector(way).normalized()
        side = [lead.lerp(trail, u) + way * (thick * t) for u, t in foil]
        other = [lead.lerp(trail, u) - way * (thick * t) for u, t in back]
        rings.append(side + other[::-1])
    return sweep(rings, colour)


def duct(middle, hole, outline, depth, colour, steps=48, plain=False):
    """A fin with a round duct through it for the tail rotor: `outline` is the whole fin from the side,
    (y, z), all of it in sight from the `middle` of the duct, and `depth` half its thickness at the
    duct's lip, which thins from there to an edge. `plain` is for a far shape."""
    cy, cz = middle
    corners = [math.atan2(z - cz, y - cy) % (2 * math.pi) for y, z in outline]
    angles = sorted({round(2 * math.pi * k / steps, 6) for k in range(steps)} | {round(a, 6) for a in corners})
    # Two that are all but the same make slivers: the corner of the outline is the one to keep.
    keep = {round(a, 6) for a in corners}
    wide = 2 * math.pi / steps
    angles = [a for a in angles if a in keep or all(min(abs(a - b), 2 * math.pi - abs(a - b)) > wide * 0.45 for b in keep)]

    def reach(angle):
        way = Vector((math.cos(angle), math.sin(angle)))
        best = 0.0
        for i, end in enumerate(outline):
            a, b = Vector(outline[i - 1]) - Vector(middle), Vector(end) - Vector(middle)
            along = b - a
            cross = way.x * along.y - way.y * along.x
            if abs(cross) < 1e-9:
                continue
            far = (a.x * along.y - a.y * along.x) / cross
            share = (a.x * way.y - a.y * way.x) / cross
            if far > 0 and -1e-6 <= share <= 1 + 1e-6:
                best = max(best, far)
        return best

    solid = bmesh.new()
    rows = []
    for angle in angles:
        far = reach(angle)
        lip = hole + 0.055
        side = [(hole, depth)] if plain else [(hole, depth * 0.74), (lip, depth)]
        if not plain:
            # The tall part of the fin is no thicker than a fin is.
            out = lip + (far - lip) * 0.45
            side.append((out, max(0.055, min(depth * 0.62, depth - 0.55 * (out - lip)))))
        # The two sides come to one edge all round.
        loop = side + [(far, 0.0)] + [(r, -t) for r, t in reversed(side)]
        rows.append([solid.verts.new((t, cy + math.cos(angle) * r, cz + math.sin(angle) * r)) for r, t in loop])
    for i, row in enumerate(rows):
        after = rows[(i + 1) % len(rows)]
        for k in range(len(row)):
            n = (k + 1) % len(row)
            solid.faces.new((row[k], row[n], after[n], after[k]))
    return closed(solid, colour)


def spokes(count, start, end, width, thick, pitch, colour, first=0.0, foil=FLAT_FOIL):
    """The short blades of a tail rotor, round the X axis, turned by `pitch` degrees to its disc."""
    made = bmesh.new()
    lean = math.radians(pitch)
    for n in range(count):
        a = first + 2 * math.pi * n / count
        out, round_ = Vector((0, math.cos(a), math.sin(a))), Vector((0, -math.sin(a), math.cos(a)))
        chord = round_ * math.cos(lean) + Vector((1, 0, 0)) * math.sin(lean)
        flat = out.cross(chord)
        sections = [(out * r - chord * width / 2, out * r + chord * width / 2, thick / 2, flat) for r in (start, end)]
        join(made, aerofoil(sections, colour, foil))
    return made


def spinning(m, name, solid, at, sharper=40):
    """Stands a part that turns, given round its own origin, at its hinge. In the far shape it stays a
    part of its own, so that it turns there too."""
    if m.far:
        m.parts['far.' + name] = crisp(m._checked(name, solid), 100)
        return
    m.stand(name, solid, at, sharper)
    # Whoever writes the file asks the near model where everything stands.
    m.places['far.' + name] = _frame(at, (0, 0, 0))


def round_about(make, count, first=0.0):
    """The blades of a rotor in one: `make` gives one, lying along +Y from the middle, `count` times round."""
    made = bmesh.new()
    for n in range(count):
        join(made, turn(make(), 'Z', first + 360 * n / count))
    return made


def glazed(m, body, panes, lining, seal, glass, wall, rim=0.018, thick=0.17, flat=12.0, steps=2):
    """The windows of a cabin one can look into. `panes` are (outline, view, how) as Skin.region takes
    them, each on both sides unless `how` says otherwise. The body is hollowed out by the solid
    `lining`, each window is cut through to the hollow and a pane of glass laid in it. The far shape
    is not hollow: its windows are painted on. A pane that is `blind` lies on the body, which is left
    whole behind it. Print everything else first."""
    drawn = lambda how: {key: value for key, value in how.items() if key != 'blind'}
    if m.far:
        for outline, view, how in panes:
            body.ink(body.region([p[:2] for p in outline], view, **drawn(how)), FAR_PANE)
        return
    whole = body.solid
    cutters = []
    for outline, view, how in panes:
        # Drawn on a copy, so that the cut does not run along lines the body has already.
        for side in (1, -1) if how.get('both', True) else (0,):
            body.solid = whole.copy()
            at = how.get('where')
            where = (lambda p, at=at, side=side: p.x * side > 0 and (at is None or at(p))) if side else at
            faces = body.region(outline, view, **{**drawn(how), 'where': where, 'both': bool(side), 'steps': steps})
            if side:
                faces = [f for f in faces if f.calc_center_median().x * side > 0]
            if not faces:
                raise ValueError('a window with nothing in it: %r' % (outline[:2],))
            sunk = not how.get('blind')
            if sunk:
                cutters.append(body.lift(faces, 0.03, wall, thick=thick))
            # One on the body must follow it closely, not to dip under it.
            m.add('glass', tidy_flat(body.lift(faces, -0.004 if sunk else 0.008, glass, thick=0.012), flat if sunk else 5.0), 60, casts=False)
            body.solid.free()
    body.solid = whole
    for outline, view, how in panes:
        body.ink(body.region(_grown(outline, rim), view, steps=steps, **drawn(how)), seal)
    # The hollow is the lining turned inside out.
    bmesh.ops.reverse_faces(lining, faces=lining.faces[:])
    join(whole, lining)
    for cutter in cutters:
        cut(whole, cutter)
    whole.normal_update()


def skin_of(m, rings, colour, plain=()):
    """The smooth skin through `rings`. A far shape is made of flat pieces between fewer of them, those of
    the numbers in `plain`, rather than of the whole skin thinned out, which would tear its windows."""
    if not m.far:
        return Skin(loft(rings), colour)
    return Skin(sweep([rings[n] for n in plain] if plain else rings, colour), colour, levels=0)


def evened(solid, flat):
    """A finished skin with as few triangles as it needs (see .skin.tidy_flat). It is cut into them here,
    so that the shade is worked out on the very faces that are drawn."""
    tidy_flat(solid, flat)
    how = dict(quad_method='BEAUTY', ngon_method='BEAUTY')
    # Now and then two faces that share two corners would both be cut from the one to the other. A
    # trial shows where, and those are left for the writing of the file, which mends it.
    trial = solid.copy()
    bmesh.ops.triangulate(trial, faces=trial.faces[:], **how)
    wrong = {tuple(v.co) for e in trial.edges if not e.is_manifold for v in e.verts}
    trial.free()
    bmesh.ops.triangulate(solid, faces=[f for f in solid.faces if sum(tuple(v.co) in wrong for v in f.verts) < 2], **how)
    return solid


def _grown(outline, by):
    """An outline a little bigger all round."""
    count = len(outline)
    area = sum(outline[i - 1][0] * outline[i][1] - outline[i][0] * outline[i - 1][1] for i in range(count))
    way = 1 if area > 0 else -1
    out = []
    for i, point in enumerate(outline):
        here = Vector(point[:2])
        into = (here - Vector(outline[i - 1][:2])).normalized()
        on = (Vector(outline[(i + 1) % count][:2]) - here).normalized()
        a, b = Vector((into.y, -into.x)) * way, Vector((on.y, -on.x)) * way
        both = (a + b).normalized()
        moved = here + both * (by / max(0.5, both.dot(a)))
        out.append((moved.x, moved.y, *(r + by for r in point[2:3])))
    return out


def skids(tube, foot, toe, x, radius, colour, crossings, hips, belly, sides=8):
    """A pair of skids standing on the ground: each a tube from `foot` to `toe` along the body at `x`,
    turned up at its front through the places `tube` (y, z), carried by bowed tubes across at each of
    `crossings`, which go under the belly at the height `belly`, `hips` out."""
    line = [(x, foot, radius), (x, toe, radius)] + [(x, y, z) for y, z in tube]
    made = mirrored(pipe(line, radius, colour, sides))
    for y in crossings:
        half = [(hips, belly), (hips + (x - hips) * 0.62, belly - (belly - radius) * 0.2), (hips + (x - hips) * 0.95, belly - (belly - radius) * 0.55), (x, radius)]
        whole = [(a, y, z) for a, z in (half if sides > 4 else half[::3])]
        join(made, pipe([(-a, b, c) for a, b, c in reversed(whole)] + whole, radius * 0.86, colour, sides))
    return made


def seat(at, colour, wide=0.46, frame='#23282b'):
    """A seat on a cabin's floor, looking ahead: `at` is the middle of its foot, on the floor."""
    x, y, z = at
    side = [(0.24, 0.29), (0.25, 0.41), (0.20, 0.45), (-0.14, 0.43), (-0.25, 0.96), (-0.28, 1.0), (-0.28, 1.20), (-0.37, 1.20), (-0.37, 0.90), (-0.27, 0.29)]
    made = prism([(y + a, z + b) for a, b in side], x - wide / 2, x + wide / 2, colour)
    for v in made.verts:
        if v.co.z > z + 0.97:
            # The head rest.
            v.co.x = x + (v.co.x - x) * 0.55
    return join(made, box((wide * 0.6, 0.34, 0.3), (x, y, z + 0.14), frame))
