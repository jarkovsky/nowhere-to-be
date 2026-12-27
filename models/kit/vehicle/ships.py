"""What ships are put together from, on top of the vehicle kit: a hull drawn through its cross-sections,
deckhouses with round corners, windows that lean, and the things that stand on every deck: rafts in
their cradles, ventilators, bollards, doors, masts.

A ship floats: height 0 is the water, and its origin is over the middle of its length. Its hull goes on
down under the water as far as it can be seen through it.
"""
import math

import bmesh
from mathutils import Vector

from .solids import ABOVE, bar, box, crisp, ink, join, lathe, mirrored, move, paint, pipe, prism, rounded, slice_at, soften, sweep

__all__ = [
    'FACE', 'SEAL', 'bollards', 'bulge', 'davit', 'dome', 'door', 'floodlight', 'lifeboat', 'lifebuoy',
    'loft', 'louvre', 'oval', 'pane', 'porthole', 'radar', 'raft', 'ramp', 'screen', 'several', 'slash',
    'strake', 'vent', 'wall', 'window',
]

#: The rubber round a window.
SEAL = '#23292c'
#: The shading of a small thin thing: its few corners are shared by all its faces, which takes a third of the room
#: in the file, and its broad face keeps its own light.
SOFT = 180


def loft(rows, colours, ends=True):
    """A hull, closed and alike on both sides, through its cross-sections. `rows` are the right halves of
    those from the bow to the stern, each the same number of places from its foot round to its top. Where a
    row's first or last place is not on the middle line, a flat floor or deck joins the two sides there, in
    the colour of the strip beside it. Places that fall together become one, so a row may be drawn in to a stem. `colours`
    gives the colour of each strip between two places of a row: a list, or a function of (row, strip)."""
    solid = bmesh.new()
    made = {}

    def spot(at, side):
        key = (round(at[0] * side, 4) + 0.0, round(at[1], 4), round(at[2], 4))
        if key not in made:
            made[key] = solid.verts.new(key)
        return made[key]

    def face(places, side, colour):
        corners = list(dict.fromkeys(spot(at, side) for at in places))
        if len(corners) < 3 or solid.faces.get(corners):
            return
        solid.faces.new(corners).material_index = ink(colour)

    tone = colours if callable(colours) else (lambda i, j: colours[j])
    for side in (1, -1):
        for i, (a, b) in enumerate(zip(rows, rows[1:])):
            for j in range(len(a) - 1):
                face([a[j], a[j + 1], b[j + 1], b[j]], side, tone(i, j))
    for i, (a, b) in enumerate(zip(rows, rows[1:])):
        for j, strip in ((0, 0), (-1, len(a) - 2)):
            corners = list(dict.fromkeys((spot(a[j], 1), spot(b[j], 1), spot(b[j], -1), spot(a[j], -1))))
            if len(corners) > 2 and not solid.faces.get(corners):
                solid.faces.new(corners).material_index = ink(tone(i, strip))
    if ends:
        for i, row in ((0, rows[0]), (len(rows) - 2, rows[-1])):
            # An end is closed a strip at a time, from side to side, in the colours of the strips it joins.
            for j in range(len(row) - 1):
                (x0, *low), (x1, *high) = row[j], row[j + 1]
                corners = list(dict.fromkeys(spot(at, side) for at, side in (((x0, *low), 1), ((x1, *high), 1), ((x1, *high), -1), ((x0, *low), -1))))
                if len(corners) > 2 and not solid.faces.get(corners):
                    solid.faces.new(corners).material_index = ink(tone(i, j))
    flat = [f for f in solid.faces if f.calc_area() < 1e-7]
    if flat:
        bmesh.ops.delete(solid, geom=flat, context='FACES')
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    if solid.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(solid, faces=solid.faces[:])
    return solid


class _Pile:
    """Takes solids as a Model does, and heaps those of each part into one."""

    far = False

    def __init__(self):
        self.parts = {}

    def add(self, part, solid, sharper=40, casts=True):
        crisp(solid, sharper)
        self.parts[part] = join(self.parts[part], solid) if part in self.parts else solid


def several(m, name, draw, places):
    """The same thing in many places, kept in the file once: `draw(m)` adds it to a model round its own origin,
    and it stands at each of `places`: (at), or (at, turn) with the turn in degrees about X, Y and Z. The parts are called
    `fixed.<name>.<number>`, and what is glass of it `pane.<name>.<number>`: whoever draws the ship makes them
    part of its body and of its windows. The far shape goes without."""
    if m.far:
        return
    pile = _Pile()
    draw(pile)
    for part, solid in pile.parts.items():
        kind = 'pane' if part == 'glass' else 'fixed'
        creases = [e.smooth for e in solid.edges]
        for k, place in enumerate(places):
            at, turn = place if isinstance(place[0], (tuple, list, Vector)) else (place, (0, 0, 0))
            called = '%s.%s.%d' % (kind, name, k)
            if k:
                m.stand(called, None, at, like='%s.%s.0' % (kind, name), turn=turn)
                continue
            m.stand(called, solid, at, SOFT, turn=turn)
            for e, smooth in zip(m.parts[called].edges, creases):
                e.smooth = smooth


def wall(at, across, lean=0):
    """A place for `several` on a wall, upright or with its top `lean` degrees back, for a thing drawn at the origin with its `across` along +X: `across` is to the
    right for whoever looks at the wall."""
    return tuple(at), (-lean, 0, math.degrees(math.atan2(across[1], across[0])))


#: The `across` and `up` of a thing drawn for `wall`.
FACE = ((1, 0, 0), (0, 0, 1))


def slash(solid, y, z, slope, where):
    """Cuts the faces of a hull that `where` accepts along a slanting line, seen from the side: through (y, z), going
    `slope` metres ahead for each metre up. What is painted beyond it then has a clean edge."""
    faces = [f for f in solid.faces if where(f)]
    edges = list(dict.fromkeys(e for f in faces for e in f.edges))
    corners = list(dict.fromkeys(v for f in faces for v in f.verts))
    normal = Vector((0, 1, -slope)).normalized()
    bmesh.ops.bisect_plane(solid, geom=faces + edges + corners, dist=2e-4, plane_co=Vector((0, y, z)), plane_no=normal)
    return solid


def strake(ats, half, low, high, proud, colour, slope=0.35):
    """A rubbing strake along both sides: a bar standing `proud` of the hull between two heights, its edges sloped."""
    rows = []
    for y in ats:
        x = half(y)
        foot, top = (low(y), high(y)) if callable(low) else (low, high)
        cut = (top - foot) * slope
        rows.append([Vector((x - 0.05, y, foot)), Vector((x + proud, y, foot + cut)), Vector((x + proud, y, top - cut)), Vector((x - 0.05, y, top))])
    return mirrored(sweep(rows, colour))


def oval(x0, x1, y0, y1, radius, steps=3):
    """A plan with round corners, seen from above; `radius` is one for all, or one each for the corners from the right front anticlockwise."""
    r = radius if isinstance(radius, (tuple, list)) else (radius,) * 4
    return rounded([(x1, y1, r[0]), (x0, y1, r[1]), (x0, y0, r[2]), (x1, y0, r[3])], steps)


def bulge(plan, by):
    """A plan drawn larger by `by` all round, about its middle: its corners keep their number."""
    cx = (min(p[0] for p in plan) + max(p[0] for p in plan)) / 2
    cy = (min(p[1] for p in plan) + max(p[1] for p in plan)) / 2
    hx, hy = max(p[0] for p in plan) - cx, max(p[1] for p in plan) - cy
    return [(cx + (x - cx) * (hx + by) / hx, cy + (y - cy) * (hy + by) / hy) for x, y in plan]


def screen(m, plan, low, high, lean, glass, frame, posts, wide=0.09, deep=0.05):
    """The windows round a bridge: one dark band of glass over the plan between two heights, its top standing
    `lean` further out than its foot, and in front of it an upright of the `frame` colour at each of
    `posts`: (x, y, way out x, way out y) at its foot."""
    top = bulge(plan, lean)
    m.add('glass', sweep([[Vector((x, y, low)) for x, y in plan], [Vector((x, y, high)) for x, y in top]], glass), 34)
    if m.far:
        return
    for x, y, ox, oy in posts:
        out = Vector((ox, oy, 0)).normalized()
        foot = Vector((x, y, low - 0.03)) + out * 0.005
        head = Vector((x, y, high + 0.03)) + out * (lean + 0.005)
        m.add('trim', bar(foot, head, wide, deep, frame, up=out), SOFT, casts=False)


def pane(at, across, up, width, height, corner, proud, colour, deep=0.03, steps=1):
    """A flat plate with cut corners lying on a wall: its middle `at`, on the wall; it stands `proud` of it."""
    across, up = Vector(across).normalized(), Vector(up).normalized()
    out = across.cross(up)
    w, h = width / 2, height / 2
    c = min(corner, w * 0.98, h * 0.98)
    quarter = [(math.sin(math.pi / 2 * k / steps), 1 - math.cos(math.pi / 2 * k / steps)) for k in range(steps + 1)]
    outline = [(w - c + c * a, -h + c * b) for a, b in quarter] + [(w - c * b, h - c + c * a) for a, b in quarter]
    outline += [(-x, -y) for x, y in outline]
    if c <= 0:
        outline = [(w, -h), (w, h), (-w, h), (-w, -h)]
    return prism([tuple(p) for p in outline], -deep, proud, colour, (across, up, out), at)


def window(m, at, across, up, width, height, glass, corner=0.12, seal=SEAL, round_=0.05, steps=1):
    """A window in its rubber, or with no `seal` the pane alone, lying on a wall. `across` is to the right for whoever looks at it from outside."""
    if m.far:
        return
    if seal:
        m.add('trim', pane(at, across, up, width + 2 * round_, height + 2 * round_, corner + round_ * 0.6, 0.008, seal, steps=steps), SOFT, casts=False)
    m.add('glass', pane(at, across, up, width, height, corner, 0.018, glass, steps=steps), SOFT)


def porthole(m, at, across, up, radius, glass, rim='#b9bdb9', sides=10):
    """A round window with a rim round it."""
    if m.far:
        return
    across, up = Vector(across).normalized(), Vector(up).normalized()
    out = across.cross(up)
    circle = [(math.cos(2 * math.pi * k / sides), math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    m.add('trim', prism([(a * radius * 1.28, b * radius * 1.28) for a, b in circle], -0.03, 0.012, rim, (across, up, out), at), SOFT, casts=False)
    m.add('glass', prism([(a * radius, b * radius) for a, b in circle], -0.03, 0.022, glass, (across, up, out), at), SOFT)


def door(m, at, across, colour, width=0.86, height=1.92, light=None, frame='#cfd2cd', handle='#4b5254'):
    """A steel door standing on the deck: `at` is the middle of its sill. Its corners are round, as ships' doors' are."""
    if m.far:
        return
    across = Vector(across).normalized()
    middle = Vector(at) + Vector((0, 0, height / 2 + 0.06))
    out = across.cross(Vector((0, 0, 1)))
    m.add('trim', pane(middle, across, (0, 0, 1), width + 0.12, height + 0.12, 0.13, 0.014, frame, steps=2), SOFT, casts=False)
    m.add('trim', pane(middle, across, (0, 0, 1), width, height, 0.09, 0.034, colour, steps=2), SOFT, casts=False)
    grip = middle + across * (width / 2 - 0.13) + out * 0.05
    m.add('trim', bar(grip - Vector((0, 0, 0.09)), grip + Vector((0, 0, 0.09)), 0.035, 0.05, handle, up=out), SOFT, casts=False)
    if light:
        m.add('glass', pane(middle + Vector((0, 0, 0.45)), across, (0, 0, 1), 0.36, 0.42, 0.12, 0.046, light, steps=2), SOFT)


def louvre(m, at, across, up, width, height, frame, dark, slats=5):
    """An opening for the air of the engines, with sloping slats across it."""
    if m.far:
        return
    across, up = Vector(across).normalized(), Vector(up).normalized()
    out = across.cross(up)
    at = Vector(at)
    m.add('trim', pane(at, across, up, width, height, 0, 0.010, dark), SOFT, casts=False)
    for k in range(slats):
        middle = at + up * (height * ((k + 0.5) / slats - 0.5)) + out * 0.012
        m.add('trim', bar(middle - across * (width / 2 + 0.02), middle + across * (width / 2 + 0.02), height / slats * 0.62, 0.035, frame, up=out), SOFT, casts=False)


def raft(m, at, along=1.35, radius=0.34, colour='#f1efe6', strap='#3a4043', cradle='#c9cdc8', axis=1):
    """A liferaft packed in its canister: a drum with a strap round its middle, lying in a cradle. `at` is on the deck under it."""
    if m.far:
        return
    x, y, z = at
    h = along / 2
    drum = lathe([(0, -h), (radius * 0.70, -h), (radius, -h + 0.12), (radius, -0.06), (radius, 0.06), (radius, h - 0.12), (radius * 0.70, h), (0, h)], 8, colour, axis=axis, turn=math.pi / 8)
    paint(drum, strap, lambda p: abs(p[axis]) < 0.05)
    m.add('trim', move(drum, (x, y, z + radius + 0.14)), 60)
    size = [radius * 1.3, radius * 1.3, 0.30]
    size[axis] = along * 0.62
    m.add('trim', box(size, (x, y, z + 0.14), cradle), 40)


def vent(m, at, height=0.7, radius=0.13, colour='#e8e6dd'):
    """A mushroom ventilator: a short pipe with a round cap over it."""
    if m.far:
        return
    cap = lathe([(0, 0), (radius, 0), (radius, height - 0.17), (radius * 1.95, height - 0.17), (radius * 1.85, height - 0.07), (0, height + 0.02)], 8, colour, axis=2)
    m.add('trim', move(cap, at), 60)


def bollards(m, at, colour='#2c3235', apart=0.5, height=0.42, radius=0.11, axis=1):
    """Two posts on one plate, for the ropes. `axis` is the way they stand apart."""
    if m.far:
        return
    x, y, z = at
    size = [radius * 3, radius * 3, 0.05]
    size[axis] = apart + radius * 3
    m.add('trim', box(size, (x, y, z + 0.02), colour), SOFT)
    for side in (-0.5, 0.5):
        by = [0, 0]
        by[axis] = side * apart
        post = lathe([(0, 0), (radius, 0), (radius, height - 0.09), (radius * 1.35, height - 0.07), (radius * 1.25, height), (0, height)], 7, colour, axis=2)
        m.add('trim', move(post, (x + by[0], y + by[1], z)), 75)


def lifebuoy(m, at, out, colour='#e2632e', radius=0.30, thick=0.075, tape='#f4f1e8'):
    """A lifebuoy hung flat on a wall, `out` the way the wall faces: orange, with four white bands."""
    if m.far:
        return
    out = Vector(out).normalized()
    side = out.cross(Vector((0, 0, 1)))
    solid = bmesh.new()
    rings, count, section = [], 16, 5
    for k in range(count):
        a = 2 * math.pi * k / count
        way = side * math.cos(a) + Vector((0, 0, 1)) * math.sin(a)
        ring = []
        for n in range(section):
            b = 2 * math.pi * n / section
            ring.append(solid.verts.new(Vector(at) + out * (thick * 0.55 + math.sin(b) * thick) + way * (radius + math.cos(b) * thick)))
        rings.append(ring)
    for k in range(count):
        a, b = rings[k], rings[(k + 1) % count]
        for n in range(section):
            face = solid.faces.new((a[n], a[(n + 1) % section], b[(n + 1) % section], b[n]))
            face.material_index = ink(tape if k % 4 == 0 else colour)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    m.add('trim', solid, SOFT, casts=False)


def floodlight(m, at, way, colour='#3a4145', lens='#f3ecd2', size=0.26):
    """A square lamp looking `way`, on a short bracket."""
    if m.far:
        return
    at, way = Vector(at), Vector(way).normalized()
    m.add('trim', bar(at - way * 0.10, at + way * 0.06, size, size * 0.8, colour), SOFT, casts=False)
    m.add('trim', bar(at + way * 0.05, at + way * 0.075, size * 0.82, size * 0.62, lens), SOFT, casts=False)


def radar(at, length, colour='#f1efe6', height=0.14):
    """A radar's turning bar, for a part of its own or standing still."""
    bar_ = soften(box((length, 0.13, height), (0, 0, 0), colour), 0.03, 1)
    return move(bar_, at)


def ramp(m, at, half, reach, steel='#5e676b', rib='#4f575b', girder='#f2efe6', yellow='#d8b23c', black='#24282a'):
    """The plate a car drives on and off over, a part of its own called `ramp`, lying out ahead of its hinge `at`: a steel
    lid that thins to its lip, with treads on it, girders under it and yellow edges. `half` its breadth, `reach` long."""
    if m.far:
        return
    plate = prism([(0, 0), (reach, 0), (reach, -0.10), (reach * 0.73, -0.13), (0, -0.20)], -half, half, steel)
    slice_at(plate, 0, [-half + 0.22, half - 0.22])
    # The lip is painted in stripes that warn whoever waits on the quay.
    slice_at(plate, 0, [-half + 0.5 + k for k in range(int(2 * half))], lambda f: f.normal.y > 0.9)
    paint(plate, black, lambda p: p.y > reach - 0.01 and int(p.x + half + 0.5) % 2)
    paint(plate, yellow, lambda p: abs(p.x) > half - 0.22 or p.y > reach - 0.01 and not int(p.x + half + 0.5) % 2)
    for k in range(1, 9):
        join(plate, prism([(-0.035, -0.01), (0.035, -0.01), (0.0, 0.02)], -half + 0.35, half - 0.35, rib, origin=(0, reach * k / 9.3, 0)))
    # The girders, which show while it is up.
    for x in (-0.8, -0.27, 0.27, 0.8):
        join(plate, prism([(0.12, -0.17), (reach * 0.75, -0.12), (0.55, -0.34), (0.12, -0.34)], x * half - 0.06, x * half + 0.06, girder))
    join(plate, box((2 * half - 0.4, 0.10, 0.12), (0, reach * 0.52, -0.20), girder))
    m.stand('ramp', plate, at, 40)


def davit(m, foot, reach, height, colour='#dfe1dc', thick=0.13):
    """An arm that a boat hangs from: up from its foot, and over by `reach` (x, y)."""
    if m.far:
        return
    x, y, z = foot
    m.add('trim', pipe([(x, y, z), (x, y, z + height * 0.72), (x + reach[0] * 0.35, y + reach[1] * 0.35, z + height), (x + reach[0], y + reach[1], z + height)], thick / 2 * 1.2, colour, 6), 60)
    m.add('trim', pipe([(x + reach[0], y + reach[1], z + height), (x + reach[0], y + reach[1], z + height - 0.45)], 0.02, '#3a4043', 4), 100, casts=False)


def dome(radius, height, colour, sides=10):
    """The white dome over an aerial, standing on the origin: straight sides and a round top."""
    r, h = radius, height
    return lathe([(0, 0), (r * 0.8, 0), (r * 0.98, h * 0.14), (r, h * 0.45), (r * 0.86, h * 0.74), (r * 0.5, h * 0.94), (0, h)], sides, colour, axis=2)


def lifeboat(m, at, length=5.0, beam=1.7, height=1.75, colour='#e2632e', canopy=None, strip='#f1efe6', glass='#31474f'):
    """An enclosed lifeboat: a rounded hull with a rounded cover, a rubbing band round its middle and a little
    lookout aft. `at` is the middle of its keel."""
    canopy = canopy or colour
    h, b = length / 2, beam / 2
    few = m.far
    along = [-1, -0.93, -0.72, 0.0, 0.62, 0.86, 0.97, 1]
    x0, y0, z0 = at
    rows = []
    for t in along:
        # Blunter behind than ahead, and lifted at both ends.
        full = max(0.0, 1 - abs(t) ** (5 if t < 0 else 3.2)) ** 0.5
        full = max(full, 0.12 if abs(t) == 1 else 0)
        keel = height * (0.02 + 0.22 * abs(t) ** 3)
        belt = height * 0.50
        top = height * (0.52 + 0.44 * full ** 0.7)
        section = [(0, keel), (0.62, keel + (belt - keel) * 0.22), (0.95, belt - (belt - keel) * 0.25), (1.0, belt), (1.0, belt + 0.06), (0.93, belt + 0.10), (0.80, belt + (top - belt) * 0.68), (0.42, top - (top - belt) * 0.05), (0, top)]
        rows.append([Vector((u * b * full, t * h, z)) for u, z in section])
    paint = [colour, colour, colour, strip, strip, canopy, canopy, canopy]
    if few:
        m.add('trim', box((beam * 0.92, length * 0.9, height * 0.86), (x0, y0, z0 + height * 0.48), colour))
        return
    m.add('trim', move(loft(rows, paint), (x0, y0, z0)), 44)
    m.add('trim', move(soften(box((beam * 0.42, length * 0.17, height * 0.2), (0, -h * 0.5, height * 0.99), canopy), 0.06, 1), (x0, y0, z0)), 50)
    for side in (-1, 1):
        m.add('glass', bar((x0 + side * beam * 0.205, y0 - h * 0.60, z0 + height * 1.03), (x0 + side * beam * 0.205, y0 - h * 0.41, z0 + height * 1.03), 0.03, height * 0.09, glass), SOFT)
        # One long window in the side of the cover, leaning with it.
        m.add('glass', pane((x0 + side * b * 0.862, y0 + 0.12 * h, z0 + height * 0.70), (0, side, 0), (-side * 0.34, 0, 0.94), length * 0.40, 0.17, 0.06, 0.02, glass), SOFT)
