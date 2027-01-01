"""What the timber buildings of the lakeland are made with, on top of the House of kit/house: walls of
hewn logs laid in courses over their chinking, walls of upright planks, the boarded roof space that sits
on them, windows in their casings, and the split wood stacked beside them.

They are made lean, for these houses stand in numbers: a wall is one sheet folded along its courses or
cut along its planks, drawn on the Place of its face (see walls() in kit/house), and what is let into a
wall is nailed onto it instead, standing proud of it.
"""
import math
from types import SimpleNamespace

from mathutils import Vector

from ..house import Place, chance, rect
from ..surface import SHADE


def attic(house, length, half, base, apex, colour, openings, soffit, levels=()):
    """The roof space as one solid, `length` along the ridge: a boarded gable at each end, `half` to either side
    at `base` and closing at `apex`, with its openings by 'left' and 'right'; boards under it, where it hangs out
    over the walls; and two slopes for the roof to lie on. Returns the Place of each gable."""
    faces = []
    x = length / 2
    ends = {'left': Place((-x, 0, 0), (0, 0, 1)), 'right': Place((x, 0, 0), (0, 0, -1))}
    for name, on in ends.items():
        house.surface(faces, on, [(base, -half, half), (apex, 0, 0)], openings.get(name, []), colour, levels)
    faces.append(([(-x, base, -half), (x, base, -half), (x, base, half), (-x, base, half)], soffit))
    for side in (-1, 1):
        faces.append(([(-x, base, side * half), (x, base, side * half), (x, apex, 0), (-x, apex, 0)], colour))
    house.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])
    return ends


def split_wood(house, place, u0, u1, v0, rows, deep, barks, ends, shades, size=0.24, salt=0):
    """Split logs stacked against something, their sawn ends on `place` from `u0` to `u1`, `rows` high from `v0`
    and reaching `deep` back from it: quarters of a log, point up in the colours `ends` and point down between
    them in `shades`, each row half a piece along from the one under it. The stack is one block, with the end
    of every piece drawn on its face and the lengths of the outermost down its sides; here and there a piece
    stands out of it, and those of the top row lie on it whole."""
    n = max(2, round((u1 - u0) / size))
    w = (u1 - u0) / n
    rise = size * 0.85
    body = rows - 1
    whole = [u0 + k * w for k in range(n + 1)]
    halves = [u0] + [u0 + (k + 0.5) * w for k in range(n)] + [u1]

    def pick(tones, k, row, more):
        return tones[int(chance(k, row, salt + more) * len(tones))]

    def edges(row):
        """Where the corners of a row's pieces are along its foot, and along its top."""
        return (whole, halves) if row % 2 == 0 else (halves, whole)

    def pieces(row):
        """The pieces of a row: (the three corners of its end as (u, v), whether it lies point up)."""
        lo, hi = v0 + row * rise, v0 + (row + 1) * rise
        low, high = edges(row)
        found = []
        for under, over, v, tip, up in ((low, high, lo, hi, True), (high, low, hi, lo, False)):
            for a, b in zip(under, under[1:]):
                # At the ends of a row half a piece is left, with its point over its corner.
                inside = [u for u in over if a + 1e-6 < u < b - 1e-6]
                found.append(([(a, v), (b, v), (inside[0] if inside else u0 if a == u0 else u1, tip)], up))
        return found

    faces = []
    for row in range(body):
        for k, (corners, up) in enumerate(pieces(row)):
            faces.append(([place(u, v) for u, v in corners], pick(ends if up else shades, k, row, 9)))
        # Its two ends, and its back.
        lo, hi = v0 + row * rise, v0 + (row + 1) * rise
        for a, b, more in ((u0, u0, 1), (u1, u1, 2), (u0, u1, 3)):
            d0, d1 = (0.0, -deep) if a == b else (-deep, -deep)
            faces.append(([place(a, lo, d0), place(b, lo, d1), place(b, hi, d1), place(a, hi, d0)], pick(barks, row, more, 5)))
    # Under it and over it: fans from a back corner to every corner along the front.
    for v, along in ((v0, edges(0)[0]), (v0 + body * rise, edges(body - 1)[1])):
        corner = place(u0, v, -deep)
        faces += [([corner, place(a, v), place(b, v)], barks[0]) for a, b in zip(along, along[1:])]
        faces.append(([corner, place(u1, v), place(u1, v, -deep)], barks[0]))
    house.solid(faces)

    def piece(corners, out, back, end, bark, pointed):
        front = [place(u, v, out) for u, v in corners]
        if pointed:
            u, v = (sum(c[0] for c in corners) / 3, sum(c[1] for c in corners) / 3)
            return house.solid([(front, end)] + [([place(u, v, back), front[(i + 1) % 3], front[i]], bark) for i in range(3)])
        rear = [place(u, v, back) for u, v in corners]
        return house.solid([(front, end), (rear, bark)] + [([rear[i], rear[(i + 1) % 3], front[(i + 1) % 3], front[i]], bark) for i in range(3)])

    # A piece here and there that was not pushed home.
    for row in range(body):
        for k, (corners, up) in enumerate(pieces(row)):
            if up and len({u for u, v in corners}) == 3 and chance(k, row, salt + 2) < 0.3:
                piece(corners, 0.03 + 0.05 * chance(row, k, salt), -0.2, pick(ends, k, row, 9), pick(barks, k, row, 5), True)
    # The top row, of which some are gone already.
    for k, (corners, up) in enumerate(pieces(body)):
        if up and len({u for u, v in corners}) == 3 and chance(k, body, salt + 4) < 0.62:
            out = 0.05 * chance(k, 7, salt)
            piece([(u, v + 0.004) for u, v in corners], out, out - deep + 0.03, pick(ends, k, body, 9), pick(barks, k, body, 5), False)
    return house


def stump(house, x, z, low, top, radius, bark, cut, sides=7, salt=0):
    """A length of trunk stood on end: bark round it and its sawn top."""
    turn = chance(x, z, salt) * math.pi
    return house.lathe((x, 0, z), [(radius * 1.06, low, bark), (radius, top - 0.02, bark), (radius * 0.94, top, cut)], bark, sides, 50, turn)



def strips(lines, tones):
    """The faces of a sheet folded along `lines`, each a row of points: a strip from every line to the next, in
    the colour `tones` has for it, or in the colours it lists for the stretches of the strip."""
    faces = []
    for one, two, tone in zip(lines, lines[1:], tones):
        for i in range(len(one) - 1):
            faces.append(([one[i], one[i + 1], two[i + 1], two[i]], tone[i] if isinstance(tone, list) else tone))
    return faces


def profile(courses, proud, round_by):
    """Up the face of a wall of hewn logs: (height, how far out, whether a log starts there) at every fold."""
    folds = []
    for v0, v1 in courses:
        folds += [(v0, 0.0, True), (v0 + round_by, proud, True), (v1 - round_by, proud, True), (v1, 0.0, False)]
    return folds


def log_ring(house, width, depth, courses, tones, chink, x=0.0, z=0.0, proud=0.05, round_by=0.05, salt=0):
    """The log walls of a house `width` by `depth` about (x, z) as one solid, folded round all four of them: each
    of `courses`, (bottom, top), a log whose face stands `proud` of the chinking and is rounded over, in a colour
    of its own on every wall. The logs butt at the corners, where boards cover them; what is let into the walls is
    nailed onto them (see casement)."""
    w, d = width / 2, depth / 2
    lines, colours = [], []
    for k, (v, out, log) in enumerate(profile(courses, proud, round_by)):
        lines.append([Vector((x + a * (w + out), v, z + b * (d + out))) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1), (-1, 1))])
        colours.append([tones[int(chance(k // 4, side, salt) * len(tones))] for side in range(4)] if log else chink)
    faces = strips(lines, colours)
    faces += [(lines[0][:4], chink), (lines[-1][:4], chink)]
    return house.solid(faces, 60)


def log_slab(house, place, half, courses, tones, chink, grain, past=0.2, proud=0.055, round_by=0.045, thick=0.22, gap='#3b2f27', sunk=0.04, salt=0):
    """One wall of hewn logs as one solid, `half` to either side of the middle of its Place and running `past` the
    corner of the house at both ends, where the sawn ends of its logs show in `grain` with the dark of the `gap`
    between them: the logs of the wall round the corner lie in those gaps, half a course higher or lower. Its
    first log is `sunk` into the footing it lies on."""
    reach = half + proud + past
    folds = profile(courses, proud, round_by)
    low, top, back = folds[0][0] - sunk, folds[-1][0], proud - thick
    first = tones[int(chance(0, salt, 3.1) * len(tones))]
    lines = [[place(-reach, low, 0), place(reach, low, 0)]] + [[place(-reach, v, out), place(reach, v, out)] for v, out, _ in folds]
    colours = [first] + [tones[int(chance(k // 4, salt, 3.1) * len(tones))] if log else chink for k, (_, _, log) in enumerate(folds)]
    faces = strips(lines, colours)
    for v in (low, top):
        faces.append(([place(-reach, v, back), place(reach, v, back), place(reach, v, 0), place(-reach, v, 0)], tones[0]))
    for k in range(0, len(folds), 4):
        (v0, _, _), (v1, _, _) = folds[k], folds[k + 3]
        foot = low if k == 0 else v0
        after = folds[k + 4][0] if k + 4 < len(folds) else None
        faces.append(([place(-reach, foot, back), place(reach, foot, back), place(reach, v1, back), place(-reach, v1, back)], tones[0]))
        if after is not None:
            faces.append(([place(-reach, v1, back), place(reach, v1, back), place(reach, after, back), place(-reach, after, back)], tones[0]))
        for u in (-reach, reach):
            end = [place(u, v, out) for v, out, _ in folds[k:k + 4]] + [place(u, v1, back), place(u, foot, back)]
            faces.append((end + ([place(u, foot, 0)] if k == 0 else []), grain))
            if after is not None:
                faces.append(([place(u, v1, 0), place(u, after, 0), place(u, after, back), place(u, v1, back)], gap))
    return house.solid(faces, 60)


def casement(house, place, u, v, wide, high, glass, casing, sash, out=0.085, border=0.09, deep=0.055, inset=0.035, bars=(1, 2), back=0.6):
    """A window nailed onto a wall as one solid, not let into it: its casing `wide` by `high` about (u, v), standing
    `out` of the Place; inside that the sash, slanting in to the glass `deep` behind the casing's face; and
    glazing bars, (upright, level) of them, over the glass. Behind its face the casing closes to a point `back`
    inside the wall, which takes fewer corners than a box and shows as sides cut a little aslant."""
    u0, v0, u1, v1 = u - wide / 2, v - high / 2, u + wide / 2, v + high / 2
    inner = (u0 + border, v0 + border, u1 - border, v1 - border)
    pane = (inner[0] + inset, inner[1] + inset, inner[2] - inset, inner[3] - inset)

    def ring(sides, d):
        return [place(a, b, d) for a, b in rect(*sides)]

    front, hole, glazed, point = ring((u0, v0, u1, v1), out), ring(inner, out), ring(pane, out - deep), place(u, v, -back)
    faces = [(glazed, glass)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(([front[i], front[j], hole[j], hole[i]], casing))
        faces.append(([point, front[j], front[i]], casing))
        faces.append(([hole[i], hole[j], glazed[j], glazed[i]], sash))
    house.solid(faces)
    house.bars(place, pane[0], pane[1], pane[2], pane[3], bars, out - deep, sash, wide=0.04, thick=0.028)
    return SimpleNamespace(outer=rect(u0, v0, u1, v1))


def slab(house, under, thick, colour, below=None, edge=None):
    """A flat slab `thick` over the corners of its underside, which lie in one plane: a sheet of a roof. Returns
    the way out of it."""
    under = [Vector(point) for point in under]
    out = sum(((b - under[0]).cross(c - under[0]) for b, c in zip(under[1:], under[2:])), Vector()).normalized()
    if out.y < 0:
        out = -out
    over = [point + out * thick for point in under]
    faces = [(under, below or colour), (over, colour)]
    for i in range(len(under)):
        j = (i + 1) % len(under)
        faces.append(([under[i], under[j], over[j], over[i]], edge or colour))
    house.solid(faces)
    return out


def plank_wall(house, place, half, base, top, tones, inside, wide=0.3, thick=0.07, salt=0):
    """A wall of upright planks as one solid, `half` to either side of the middle of its Place from `base` up to
    `top(u)`, which may fall away from the middle as a gable does: each plank `wide`, or near it, in a colour of
    its own, the back of the wall in the colour `inside`."""
    count = max(1, round(half / wide))
    joints = [half * k / count for k in range(-count, count + 1)]
    faces = []
    for k, (a, b) in enumerate(zip(joints, joints[1:])):
        tone = tones[int(chance(k, salt, 1.7) * len(tones))]
        faces.append(([place(a, base), place(b, base), place(b, top(b)), place(a, top(a))], tone))
    faces.append(([place(u, v, -thick) for u, v in ((-half, base), (half, base), (half, top(half)), (0, top(0)), (-half, top(-half)))], inside))
    faces.append(([place(-half, base), place(half, base), place(half, base, -thick), place(-half, base, -thick)], inside))
    for a, b in ((-half, 0), (0, half)):
        faces.append(([place(a, top(a)), place(b, top(b)), place(b, top(b), -thick), place(a, top(a), -thick)], inside))
    for u in (-half, half):
        faces.append(([place(u, base), place(u, top(u)), place(u, top(u), -thick), place(u, base, -thick)], inside))
    return house.solid(faces)


def _clipped(outline, axis, limit, keep):
    """What of a convex `outline` of (across, up) lies on one side of a line: where `axis` (0 or 1) is over `limit`
    if `keep` is 1, or under it if that is -1."""
    found = []
    for a, b in zip(outline, outline[1:] + outline[:1]):
        da, db = keep * (a[axis] - limit), keep * (b[axis] - limit)
        if da >= 0:
            found.append(a)
        if da * db < 0:
            t = da / (da - db)
            found.append(tuple(p + (q - p) * t for p, q in zip(a, b)))
    return found


def far_wall(place, outline, colour, levels=(), patches=()):
    """A wall of a far shape as faces for House.solid, each a surface that takes a tone of its own (see kit/far): what
    is drawn as a convex `outline` of (across, up) on `place`, cut across at `levels`, with each of `patches` (from,
    up from, to, up to, and if it is given its colour: a door, a dark opening) a surface by itself."""
    low, high = min(v for _, v in outline), max(v for _, v in outline)
    breaks = sorted({low, high, *(v for v in levels if low < v < high), *(v for patch in patches for v in (patch[1], patch[3]) if low < v < high)})
    left, right = min(u for u, _ in outline), max(u for u, _ in outline)
    faces = []
    for v0, v1 in zip(breaks, breaks[1:]):
        here = [patch for patch in patches if patch[1] < v1 - 1e-4 and patch[3] > v0 + 1e-4]
        cuts = sorted({left, right, *(u for patch in here for u in (patch[0], patch[2]) if left < u < right)})
        band = _clipped(_clipped(list(outline), 1, v0, 1), 1, v1, -1)
        for u0, u1 in zip(cuts, cuts[1:]):
            cell = _clipped(_clipped(band, 0, u0, 1), 0, u1, -1)
            if len(cell) > 2:
                own = [patch[4] for patch in here if len(patch) > 4 and patch[0] < u1 - 1e-4 and patch[2] > u0 + 1e-4]
                faces.append(([place(u, v) for u, v in cell], own[0] if own else colour))
    return faces


def far_house(house, on, width, depth, base, eave, colour, ridge=None, levels=(), patches=None, axis='x', x=0.0, z=0.0):
    """The walls of a house as the closed block of its far shape, with a gable at each end of a `ridge` along `axis` or
    flat on top. `on` is its four walls (kit/house's walls, about the same `x` and `z`), `patches` those of each by
    its name; `levels` cuts them all, the gables up to the ridge."""
    patches = patches or {}
    w, d = width / 2, depth / 2
    faces = []
    for name, place in on.items():
        long = name in ('front', 'back')
        half = w if long else d
        outline = [(-half, base), (half, base), (half, eave), (-half, eave)]
        if ridge is not None and long == (axis == 'z'):
            outline.insert(3, (0.0, ridge))
        faces += far_wall(place, outline, colour, levels, patches.get(name, ()))
    around = ((-w, -d), (w, -d), (w, d), (-w, d))
    faces.append(([Vector((x + u, base, z + v)) for u, v in around], colour))
    if ridge is None:
        faces.append(([Vector((x + u, eave, z + v)) for u, v in around], colour))
    for side in (-1, 1) if ridge is not None else ():
        ends = ((-w, 0), (w, 0), (w, side * d), (-w, side * d)) if axis == 'x' else ((0, -d), (0, d), (side * w, d), (side * w, -d))
        faces.append(([Vector((x + u, high, z + v)) for (u, v), high in zip(ends, (ridge, ridge, eave, eave))], colour))
    return house.solid(faces)


def not_too_dark(nodes, least=0.32):
    """Lifts the shade of `nodes` to `least` where it is darker. `seen_as` gives a surface of a painted far shape the
    lightness of whatever is behind it, and behind the edge of a roof or a door that can be a dark timber, darker than
    a model file may hold (0.3)."""
    for node in nodes:
        for corner in node.data.attributes[SHADE].data:
            corner.value = max(corner.value, least)


def hull(house, stations, colours, well=(0.0, 0.0), crease=35):
    """A small hard-chined boat's hull as one shell, its bow along Z. Each of `stations`, from the transom forward, is
    (z, half the breadth at the sheer, the keel's height, the chine's, the sheer's, how far out the chine is as a part
    of the breadth, the floor's height inside): with a floor the boat is open there, between side decks; with None it
    is decked over. `colours` are those of the bottom, the topsides, the side decks, the well's sides and its floor, and
    `well` is how wide the side decks are and how far the well's sides lean in."""
    bottom, side, deck, inner, floor = colours
    rings = []
    for z, half, keel, chine, sheer, out, low in stations:
        ledge, lean = (well[0], well[1]) if low is not None else (half * 0.3, half * 0.35)
        low = low if low is not None else sheer + half * 0.1
        a, b = max(half - ledge, 0.004), max(half - ledge - lean, 0.002)
        right = [(half * out, chine), (half, sheer), (a, sheer + (0.0 if low < sheer else half * 0.06)), (b, low)]
        rings.append([Vector((x, y, z)) for x, y in [(0.0, keel), *right, *((-x, y) for x, y in reversed(right))]])
    house.loft(rings, [bottom, side, deck, inner, floor, inner, deck, side, bottom], crease, ends=side)
    return rings


def along_sheer(house, rings, corner, wide, high, colour, out=0.01):
    """A rubbing strake down both sides of a `hull`, along the corner numbered `corner` of its `rings`."""
    for index, side in ((corner, 1), (len(rings[0]) - corner, -1)):
        # Its ends are a hair short of the hull's, so that they share no plane with them.
        line = [ring[index] + Vector((0, 0, by)) for ring, by in zip(rings, [0.006] + [0.0] * (len(rings) - 2) + [-0.006])]
        house.loft([[p + Vector((side * x, y, 0)) for x, y in ((out - wide, -high), (out, -high), (out, 0.012), (out - wide, 0.012))] for p in line], colour, 50)


def crew(house, at, facing, shirt, trousers, skin, cap, lean=0.0, hand=None):
    """Somebody sitting low in a boat: `at` is where they sit, `facing` the way their knees point, `lean` how far
    their shoulders are back of their hips, and `hand` what one of them has hold of."""
    at, ahead = Vector(at), Vector(facing).normalized()
    side, up = Vector((ahead.z, 0, -ahead.x)), Vector((0, 1, 0))

    def spot(f, s, h):
        return at + ahead * f + side * s + up * h

    def ring(f, h, wide, deep):
        return [spot(f + deep * c, wide * s, h) for s, c in ((-1, -0.6), (-0.6, -1), (0.6, -1), (1, -0.6), (1, 0.6), (0.6, 1), (-0.6, 1), (-1, 0.6))]

    house.loft([ring(0, 0.0, 0.17, 0.13), ring(-lean * 0.5, 0.25, 0.16, 0.11), ring(-lean, 0.46, 0.21, 0.11), ring(-lean, 0.54, 0.09, 0.07)], shirt, 60)
    for s in (-0.1, 0.1):
        house.pipe([spot(0, s, 0.06), spot(0.42, s * 1.5, 0.2), spot(0.5, s * 1.5, -0.2)], 0.07, trousers, 5, 80)
    head = spot(-lean + 0.02, 0, 0.52)
    house.lathe(head, [(0.05, 0.0), (0.09, 0.07), (0.095, 0.16), (0.1, 0.17, cap), (0.07, 0.26), (0.0, 0.28)], skin, 6, 60)
    for s in (-1, 1):
        end = Vector(hand) if hand is not None and s > 0 else spot(0.3, s * 0.16, 0.2)
        shoulder = spot(-lean, s * 0.2, 0.45)
        elbow = (shoulder + end) / 2 + up * -0.09 + side * s * 0.05
        house.pipe([shoulder, elbow, end], 0.045, shirt, 4, 80)
