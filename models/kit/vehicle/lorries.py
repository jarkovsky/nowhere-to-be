"""What lorries and buses need beyond the kit: a lorry's wheels, single in front and twinned
behind; the cab that sits over a lorry's front wheels, with its bumper, lamps, mirrors and
steps; the frame behind it with its tanks, mudguards and lamps; and the loads and bodies
that go on the frame. Written the kit's way: each takes the model and adds its pieces to the
right parts, plainly for the far shape.
"""
import math

import bmesh
from mathutils import Vector

from .body import arches, flare, groove, panel, raked_plane, side_plane, stroke, window
from .fittings import AMBER, DARK, METAL, RUBBER, SILVERED, WARM, WHITE, flip, handle, square_lamp, wipers
from .solids import ABOVE, FRONT, bar, box, closed, copy, cut, ink, join, lathe, middle, mirrored, move, paint, pipe, prism, rounded, shrink, slice_at, soften
from .wheel import GROOVE, SHADOW, TREAD, facing_left
from .wheel import RUBBER as TYRE

__all__ = [
    'BRIGHT', 'FRAME', 'GLASS', 'GRILLE', 'PLASTIC', 'ROAD', 'UNDER', 'axle', 'back_end', 'band',
    'bays', 'cab', 'cab_bumper', 'cab_shell', 'disc_rim', 'door_lines', 'fit_axles', 'front_end',
    'glaze', 'legs', 'lorry_wheel', 'lugged', 'mirrors', 'mudguard', 'oblong', 'outline_edges',
    'rails', 'saloon', 'screen_plane', 'side_guard', 'single_tyre', 'steps', 'tail_lamps', 'tank',
    'turntable', 'twin_tyre', 'under_run', 'visor',
]

PLASTIC = '#26292c'
FRAME = '#2b2f31'
UNDER = '#232628'
GLASS = '#16232a'
GRILLE = '#17191b'
BRIGHT = '#c9cdc6'


# Wheels.


def lugged(section, radius, rim, beads, lugs, land, drawn=False):
    """A tyre with a tread of lugs, from its outline across: `section` is (where across, how far out
    on a lug, how far out between two lugs) from the outer side to the inner, the first and the
    last of them on its sides, which run down to `beads` at the `rim`'s radius. A `drawn` tread
    is not cut but only coloured, for a wheel that has to be light."""
    solid = bmesh.new()
    cut_ = [on != between for _, on, between in section]
    if drawn:
        section = [(x, on, on) for x, on, _ in section]
    pitch = 2 * math.pi / lugs
    starts = [pitch * k - pitch * land / 2 for k in range(lugs)]
    ends = [pitch * k + pitch * land / 2 for k in range(lugs)]
    middles = [pitch * (k + 0.5) for k in range(lugs)]

    def ring(x, r, angles):
        return [solid.verts.new((x, r * math.cos(a), r * math.sin(a))) for a in angles]

    high, low = [], []
    for x, on, between in section:
        rings = (ring(x, on, starts), ring(x, on, ends))
        high.append(rings)
        low.append(rings if on == between else (ring(x, between, starts), ring(x, between, ends)))
    rims = [ring(x, rim, middles) for x in beads]
    tops, floors = [], []
    for k in range(lugs):
        n = (k + 1) % lugs
        for a in range(len(section) - 1):
            b = a + 1
            treaded = (cut_[a] and cut_[b]) if drawn else (cut_[a] or cut_[b])
            face = solid.faces.new((high[a][0][k], high[a][1][k], high[b][1][k], high[b][0][k]))
            if treaded:
                tops.append(face)
            face = solid.faces.new((low[a][1][k], low[a][0][n], low[b][0][n], low[b][1][k]))
            if treaded:
                floors.append(face)
            # The walls of the lug, before and behind.
            for end in (0, 1):
                corners = []
                for v in (high[a][end][k], high[b][end][k], low[b][end][k], low[a][end][k]):
                    if v not in corners:
                        corners.append(v)
                if len(corners) > 2:
                    solid.faces.new(corners)
        for side, at in ((0, 0), (1, -1)):
            first, last = high[at]
            solid.faces.new((first[k], last[k], rims[side][k], rims[side][k - 1]))
            solid.faces.new((last[k], first[n], rims[side][k]))
        solid.faces.new((rims[0][k], rims[0][k - 1], rims[1][k - 1], rims[1][k]))
    closed(solid, TYRE)
    for face in tops:
        face.material_index = ink(TREAD)
    for face in floors:
        face.material_index = ink(GROOVE)
    return solid


def single_tyre(radius, width, rim, lugs=10, depth=0.02, land=0.6, shoulder=0.045, drawn=False):
    """A lorry's tyre: tall sides, the outer one swelling to the full `width`, and a tread of lugs."""
    floor = radius - depth
    foot = floor - depth * 0.9
    edge = width / 2 - 0.014
    tread = width / 2 - shoulder
    section = [
        (width / 2, rim + (foot - rim) * 0.52, rim + (foot - rim) * 0.52),
        (edge, foot, foot),
        (tread, radius, floor),
        (-tread, radius, floor),
        (-edge, foot, foot),
    ]
    return lugged(section, radius, rim, (width / 2 - 0.035, -width / 2 + 0.035), lugs, land, drawn)


def twin_tyre(radius, width, rim, lugs=10, depth=0.02, land=0.6, gap=0.07, shoulder=0.04, drawn=False):
    """The two tyres of a twinned wheel as one solid, `width` over both: each with its tread of
    lugs, a deep valley between them, and one bead at the `rim`'s radius on either side."""
    floor = radius - depth
    foot = floor - depth * 0.9
    valley = rim + (radius - rim) * 0.4
    edge = width / 2 - 0.012
    tread = width / 2 - shoulder
    section = [
        (edge, foot, foot),
        (tread, radius, floor),
        (gap / 2, radius, floor),
        (0.0, valley, valley),
        (-gap / 2, radius, floor),
        (-tread, radius, floor),
        (-edge, foot, foot),
    ]
    return lugged(section, radius, rim, (width / 2 - 0.035, -width / 2 + 0.035), lugs, land, drawn)


def disc_rim(rim, width, colour, windows=10, dish=0.03, crown=0.06, hub=0.085, cap=0.08, sunk=0.03, slot=0.5):
    """A lorry's steel wheel: a lip, a disc `dish` in from it whose middle stands `crown` above its
    edge, a ring of hand holes (only drawn, if `sunk` is nothing), and a hub standing `cap` proud of the disc. A front wheel's disc
    bulges out past its lip; the outer wheel of a twinned pair is a deep dish with the hub in it."""
    solid = bmesh.new()
    count = windows * 2
    lip = width / 2 - 0.035
    turn = 2 * math.pi / windows
    even = [turn * (k - 0.5) / 2 for k in range(count)]
    slots = [turn * (k // 2) + (turn * slot / 2 if k % 2 else -turn * slot / 2) for k in range(count)]
    spokes = [turn * (k + 0.5) for k in range(windows)]

    def ring(r, x, turns):
        return [solid.verts.new((x, r * math.cos(a), r * math.sin(a))) for a in turns]

    def band(a, b):
        return [solid.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k])) for k in range(len(a))]

    rings = [
        ring(rim + 0.016, lip, even),
        ring(rim - 0.012, lip + 0.006, even),
        ring(rim * 0.92, lip - dish, even),
        ring(rim * 0.82, lip - dish + crown * 0.15, slots),
        ring(rim * 0.6, lip - dish + crown * 0.8, slots),
    ]
    for a, b in zip(rings[:3], rings[1:4]):
        band(a, b)
    dark = []
    for k in range(count):
        n = (k + 1) % count
        corners = (rings[3][k], rings[3][n], rings[4][n], rings[4][k])
        if k % 2:
            solid.faces.new(corners)
            continue
        # A hand hole: the piece of the disc between two spokes, sunk, or only darkened.
        if not sunk:
            dark.append(solid.faces.new(corners))
            continue
        deep = [solid.verts.new((v.co.x - sunk, v.co.y, v.co.z)) for v in corners]
        for i in range(4):
            j = (i + 1) % 4
            solid.faces.new((corners[i], corners[j], deep[j], deep[i]))
        dark.append(solid.faces.new(deep))
    # The ring the nuts sit on, and the hub standing out of it.
    top = lip - dish + crown
    caps = [ring(hub * 1.55, top, spokes), ring(hub, top + 0.004, spokes), ring(hub * 0.86, top + cap, spokes)]
    for k in range(windows):
        solid.faces.new((rings[4][2 * k], rings[4][2 * k + 1], caps[0][k], caps[0][k - 1]))
        solid.faces.new((rings[4][2 * k + 1], rings[4][(2 * k + 2) % count], caps[0][k]))
    nuts = band(caps[0], caps[1])
    band(caps[1], caps[2])
    solid.faces.new(caps[2])
    # Behind the lip, a plain drum that clears the disc and is closed inside the tyre.
    drum = ring(rim + 0.016, lip - dish - 0.05, [turn * k for k in range(windows)])
    behind = [solid.faces.new(drum)]
    for k in range(windows):
        behind.append(solid.faces.new((rings[0][2 * k], rings[0][2 * k + 1], drum[k])))
        behind.append(solid.faces.new((rings[0][2 * k + 1], rings[0][(2 * k + 2) % count], drum[(k + 1) % windows], drum[k])))
    closed(solid, colour)
    for face in dark + behind:
        face.material_index = ink(SHADOW)
    for face in nuts:
        face.material_index = ink(METAL)
    return solid


def lorry_wheel(radius, width, rim, colour=BRIGHT, twin=False, lugs=10, depth=0.02, windows=10, plain=False, drawn=False):
    """A lorry's wheel: a single one for the front, or a twinned pair `width` over both."""
    if plain:
        out = width / 2
        solid = lathe([(0, -out), (radius, -out), (radius, out), (0, out)], 8, TYRE, axis=0)
        return solid
    land = 0.5 if drawn else 0.6
    if twin:
        solid = twin_tyre(radius, width, rim, lugs, depth, land, drawn=drawn)
        return join(solid, disc_rim(rim, width, colour, windows=6, dish=0.17, crown=0.03, hub=0.1, cap=0.11, sunk=0 if drawn else 0.03, slot=0.42))
    solid = single_tyre(radius, width, rim, lugs, depth, land, drawn=drawn)
    return join(solid, disc_rim(rim, width, colour, windows=windows, sunk=0 if drawn else 0.03))


def fit_axles(m, axles, radius, rim, colour=BRIGHT, lugs=10, depth=0.02, windows=10, drawn=False):
    """Stands a lorry's wheels: `axles` are (letter, y, how far out, width, whether twinned) from
    the front. Wheels of one kind on one side share a mesh."""
    made = {}
    for letter, y, x, width, twin in axles:
        for side, sign in (('r', 1), ('l', -1)):
            name = 'wheel.%s%s' % (letter, side)
            at = (sign * x, y, radius)
            kind = (side, width, twin)
            if kind in made and not m.far:
                m.stand(name, None, at, like=made[kind])
                continue
            solid = lorry_wheel(radius, width, rim, colour, twin, lugs, depth, windows, m.far, drawn)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)
            made[kind] = name


# The cab.


def outline_edges(half, above):
    """Picks the edges round a panel's two sides that lie higher than `above`: its corners seen from ahead and from above."""
    return lambda e: all(abs(v.co.x) > half - 1e-4 for v in e.verts) and middle(e).z > above


def cab_shell(c, colour, far, cuts=None):
    """The shell of a cab that sits over the front wheels, from its numbers `c`: `front` and `back`,
    `half` its width, the heights of its `foot`, of the windscreen's foot (`belt`) and of its
    `roof`, how far the screen leans back (`rake`), and the `corner` its outline is rounded by.
    A tall cab has a `brow`, the height of the screen's top, and a `forehead`, how far the roof's
    front stands behind it; on a low one the screen runs up into the roof. `crest` rounds the
    roof's front edge, and has to be wider than `corner`."""
    profile = [(c['front'], c['foot']), (c['front'], c['belt'])]
    if c.get('brow'):
        profile.append((c['front'] - c['rake'], c['brow']))
        profile.append((c['front'] - c['rake'] - c['forehead'], c['roof'], c['crest']))
    else:
        profile.append((c['front'] - c['rake'], c['roof'], c['crest']))
    profile += [(c['back'], c['roof'] + c.get('rise', 0.0)), (c['back'], c['foot'])]
    return panel(
        profile,
        c['half'],
        colour,
        far,
        edge=0.02,
        corners=[(outline_edges(c['half'], c['foot'] + 0.01), c['corner'], c.get('pieces', 4))],
        cuts=cuts,
        pitch=0,
    )


def screen_plane(c):
    """The plane of a cab's windscreen and how far up it the glass can reach."""
    if c.get('brow'):
        frame, origin, length = raked_plane((c['front'], c['belt']), (c['front'] - c['rake'], c['brow']), 1)
        return frame, origin, length
    frame, origin, length = raked_plane((c['front'], c['belt']), (c['front'] - c['rake'], c['roof']), 1)
    return frame, origin, length - c['crest'] * 0.85


def cab(m, c, colour, glazing, doors, grille, extra=None, tones=()):
    """A cab over the front wheels: its shell with the windscreen, the side windows (`glazing`,
    outlines as (y, z) on the right-hand side), the door lines (`doors`, lines of (y, z)), the
    grille's recess (`grille`: half its width, its foot and its top) and the wheel arch cut
    into it; the glass behind the windows; and the bars of the grille. `extra(solid)` cuts
    whatever else a vehicle wants while the shell is still whole; `tones` are (foot, top, colour)
    of bands painted round it. Returns the shell as it was before anything was cut, for what
    has to follow its skin."""
    far = m.far
    half = c['half']
    side, origin = side_plane(half, 0, 0)
    screen, screen_origin, length = screen_plane(c)
    reach = half - c['corner'] - 0.045
    pane = [(-reach, 0.06, 0.06), (reach, 0.06, 0.06), (reach, length - 0.05, 0.09), (-reach, length - 0.05, 0.09)]
    whole = []

    def cuts(solid):
        whole.append(copy(solid))
        for low, high, tint in tones:
            slice_at(solid, 2, [low, high])
            paint(solid, tint, lambda p, low=low, high=high: low < p.z < high)
        if not far:
            window(solid, pane, screen, screen_origin, both=False)
            for outline in glazing:
                window(solid, outline, side, origin)
            for line_ in doors:
                groove(solid, line_, side, origin)
            if grille:
                reach_, foot, top = grille
                recess = [(-reach_, foot, 0.04), (reach_, foot, 0.04), (reach_, top, 0.04), (-reach_, top, 0.04)]
                window(solid, recess, FRONT, (0, c['front'], 0), 0.05, both=False, colour=GRILLE)
            if extra:
                extra(solid)
        arches([solid], [(c['axle'], c['radius'])], inner=c.get('inner', 0.5), far=far, **c['arch'])

    m.add('painted', cab_shell(c, colour, far, cuts))
    if far:
        # From far off the windows are dark panes standing just proud of the skin.
        for outline, frame, at, both in [(pane, screen, screen_origin, False)] + [(outline, side, origin, True) for outline in glazing]:
            flat = prism([p[:2] for p in outline], -0.01, 0.006, GLASS, frame, at)
            m.add('glass', mirrored(flat) if both else flat)
        return whole[0]
    # The glass, a little way under the skin, behind each window.
    grown = [(a * 1.02, b + (0.03 if i > 1 else -0.03)) for i, (a, b, *_) in enumerate(pane)]
    m.add('glass', prism(grown, -0.07, -0.018, GLASS, screen, screen_origin))
    for outline in glazing:
        m.add('glass', mirrored(prism(_grown(outline, 0.025), -0.07, -0.018, GLASS, side, origin)))
    if grille:
        reach_, foot, top = grille
        bars = max(2, round((top - foot) / 0.16))
        for k in range(bars):
            z = foot + (top - foot) * (k + 0.5) / bars
            m.add('trim', box((reach_ * 2 - 0.05, 0.04, 0.045), (0, c['front'] - 0.032, z), c.get('bars', BRIGHT)))
    wipers(m, screen, screen_origin + screen[1] * 0.07, reach)
    return whole[0]


def _grown(outline, by):
    """An outline of (a, b) points pushed outwards from its middle by about `by`."""
    points = [Vector(p[:2]) for p in outline]
    centre = sum(points, Vector((0, 0))) / len(points)
    return [tuple(p + (p - centre).normalized() * by * 1.5) for p in points]


def band(m, whole, low, high, back, colour, proud=0.004, lines=(), half=None, part='trim'):
    """A painted band round a cab, from `back` on one side round the front to `back` on the other,
    between two heights: a piece of the shell's own skin standing just proud of it. `lines` are
    the door lines, cut into it again."""
    if m.far:
        return
    piece = copy(whole)
    cut(piece, prism([(-3, back), (3, back), (3, 20), (-3, 20)], low, high, colour, ABOVE), operation='INTERSECT')
    paint(piece, colour)
    shrink(piece, -proud)
    if lines:
        side, origin = side_plane(half, 0, 0)
        for line_ in lines:
            groove(piece, line_, side, origin + side[2] * proud)
    m.add(part, piece, casts=False)


def visor(m, c, reach=0.24, drop=0.07, colour=DARK, lamps=5, lamp=AMBER):
    """A sun visor over the windscreen, with small marker lamps along its edge."""
    if m.far:
        return
    y, z = c['front'] - c['rake'], c['brow']
    span = c['half'] - c['corner'] * 0.6
    solid = prism([(y - 0.09, z + 0.1), (y + reach, z + 0.1 - drop), (y + reach, z + 0.055 - drop), (y - 0.09, z + 0.02)], -span, span, colour)
    soften(solid, 0.012, 1)
    m.add('trim', solid)
    for k in range(lamps):
        x = (k - (lamps - 1) / 2) * span * 1.7 / max(1, lamps - 1)
        m.add('trim', box((0.13, 0.025, 0.035), (x, y + reach + 0.008, z + 0.078 - drop), lamp))


def mirrors(m, at, reach=0.3, size=(0.16, 0.42), colour=DARK, shell=None, glass=SILVERED, soft=True, arms=2):
    """A lorry's door mirrors on both sides: two arms from the cab's corner `at` (on the right) out
    to a tall head facing back. With `shell`, a (part, colour), the head's case is of that part."""
    if m.far:
        return
    x, y, z = at
    w, h = size
    part, tint = shell or ('trim', colour)
    out = x + reach
    for lift in (h * 0.38, -h * 0.38) if arms > 1 else (0.0,):
        m.add('trim', mirrored(bar((x - 0.04, y - 0.05, z + lift), (out, y + 0.04, z + lift), 0.035, 0.03, colour)))
    head = box((w, 0.09, h), (out + w / 2 - 0.02, y + 0.04, z), tint)
    if soft:
        soften(head, 0.03, 2)
    m.add(part, mirrored(head))
    m.add('trim', mirrored(box((w - 0.04, 0.012, h - 0.05), (out + w / 2 - 0.02, y - 0.006, z), glass)))


def steps(m, y, length, outside, low, high, depth=0.3, treads=2, colour=PLASTIC, tread=METAL, soft=True):
    """Steps up to a cab's door on both sides: a housing under the cab with `treads` cut into it."""
    if m.far:
        return
    housing = box((depth, length, high - low), (outside - depth / 2, y, (low + high) / 2), colour)
    if soft:
        soften(housing, 0.02, 1)
    side, origin = side_plane(outside, 0, 0)
    rise = (high - low) / treads
    for k in range(treads):
        foot = low + rise * k + 0.07
        window(housing, [(y - length / 2 + 0.04, foot), (y + length / 2 - 0.04, foot), (y + length / 2 - 0.04, foot + rise - 0.12), (y - length / 2 + 0.04, foot + rise - 0.12)], side, origin, depth * 0.7, both=False, colour=UNDER)
        # The tread itself, bright where boots have worn it.
        m.add('trim', mirrored(box((depth * 0.62, length - 0.1, 0.015), (outside - depth * 0.36, y, foot + 0.006), tread)))
    m.add('trim', mirrored(housing))


def cab_bumper(m, front, back, low, high, half, colour, corner=0.2, skirt=0.14, lamps=None, slot=None, valance=PLASTIC, pieces=4):
    """A lorry's front bumper, from `back` under the cab's nose out to `front`: painted, over a dark
    skirt, with a recess either side holding a headlamp and an indicator (`lamps`: the middle of
    the headlamp as (x, z) and its size), and perhaps a dark `slot` (half its width, foot, top)."""
    far = m.far
    outline = rounded([(-half, back), (half, back), (half, front, corner), (-half, front, corner)], 2 if far else pieces)
    solid = prism(outline, low + skirt, high, colour, ABOVE)
    if not far:
        soften(solid, 0.025, 2 if pieces > 3 else 1, where=lambda e: abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4)
        if lamps:
            (x, z), (w, h) = lamps
            recess = oblong(x - w / 2 - 0.2, x + w / 2 + 0.025, z - h / 2 - 0.025, z + h / 2 + 0.025, 0.03 if pieces > 3 else 0)
            window(solid, recess, FRONT, (0, front, 0), 0.06, colour=GRILLE)
        if slot:
            reach, foot, top = slot
            window(solid, [(-reach, foot, 0.02), (reach, foot, 0.02), (reach, top, 0.02), (-reach, top, 0.02)], FRONT, (0, front, 0), 0.05, both=False, colour=GRILLE)
    m.add('painted', solid)
    under = prism(rounded([(-half + 0.02, back), (half - 0.02, back), (half - 0.02, front - 0.02, corner), (-half + 0.02, front - 0.02, corner)], 2 if far else pieces), low, low + skirt + 0.01, valance, ABOVE)
    if not far and pieces > 3:
        soften(under, 0.02, 1, where=lambda e: abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4 and middle(e).z < low + 0.01)
    m.add('trim', under)
    if lamps:
        (x, z), (w, h) = lamps
        lens = box((w, 0.05, h), (x, front - 0.04, z), WARM)
        if not far and pieces > 3:
            soften(lens, 0.012, 1)
        m.add('lamp.head', mirrored(lens))
        if not far:
            amber = box((0.14, 0.05, h), (x - w / 2 - 0.1, front - 0.04, z), AMBER)
            m.add('trim', mirrored(soften(amber, 0.012, 1) if pieces > 3 else amber))


# The frame and what hangs on it.


def rails(m, front, back, x=0.42, top=0.96, depth=0.26, width=0.09, cross=(), colour=FRAME):
    """The two rails of a lorry's frame, with members across them at the places `cross`."""
    if m.far:
        m.add('trim', box((x * 2 + width, front - back, depth), (0, (front + back) / 2, top - depth / 2), colour))
        return
    m.add('trim', mirrored(box((width, front - back, depth), (x, (front + back) / 2, top - depth / 2), colour)))
    for y in cross:
        m.add('trim', box((x * 2, 0.1, depth * 0.7), (0, y, top - depth / 2), colour))


def axle(m, y, z, half, drive=False, colour=FRAME):
    """An axle beam between two wheels, with the bulge of its drive if it is driven, and then the
    blocks that carry the frame's rails on it."""
    if m.far:
        return
    m.add('trim', pipe([(-half, y, z), (half, y, z)], 0.075, colour, 6), 70)
    if drive:
        m.add('trim', move(lathe([(0, -0.2), (0.16, -0.17), (0.24, 0), (0.16, 0.17), (0, 0.2)], 6, colour, axis=1), (0, y, z)), 70)
        m.add('trim', mirrored(box((0.08, 0.24, 0.32), (0.42, y, z + 0.15), colour)))


def tank(m, x, front, back, z, radius, colour=BRIGHT, strap=FRAME, segments=12, both=True, straps=True):
    """A fuel tank lying along the frame's side, with two straps round it and its filler on top."""
    solid = lathe(
        [(0, back), (radius - 0.05, back), (radius, back + 0.05), (radius, front - 0.05), (radius - 0.05, front), (0, front)],
        8 if m.far else segments,
        colour,
        axis=1,
        turn=math.pi / segments,
    )
    if not m.far:
        length = front - back
        for at in (back + length * 0.26, front - length * 0.26) if straps else ():
            slice_at(solid, 1, [at - 0.035, at + 0.035])
            paint(solid, strap, lambda p, at=at: abs(p.y - at) < 0.034)
        join(solid, move(lathe([(0, 0), (0.05, 0), (0.05, 0.035), (0, 0.035)], 6, DARK, axis=2), (0, front - length * 0.12, radius - 0.008)))
    move(solid, (x, 0, z))
    m.add('trim', mirrored(solid) if both else solid, 50)


def mudguard(m, y, inside, outside, top, reach=0.66, drop=(0.42, 0.5), thick=0.022, colour=PLASTIC, flap=0.3):
    """A mudguard over a back wheel (or a pair of them) on both sides: flat over the top, bent down
    before and behind by `drop`, with a flap hanging behind."""
    if m.far:
        return
    flat = reach - 0.2
    path = [
        (y + reach, top - drop[0]),
        (y + flat, top, 0.08),
        (y - flat, top, 0.08),
        (y - reach, top - drop[1]),
    ]
    solid = prism(stroke(rounded(path, 2, loop=False), thick), inside, outside, colour)
    m.add('trim', mirrored(solid), 60)
    if flap:
        m.add('trim', mirrored(box((outside - inside - 0.04, 0.02, flap), ((inside + outside) / 2, y - reach - 0.005, top - drop[1] - flap / 2 + 0.02), RUBBER)))


def tail_lamps(m, y, x, z, size=(0.3, 0.14), reverse=False, bracket=True, soft=True):
    """Lamp clusters at the back of a frame on both sides: red, with amber beside it and perhaps white."""
    w, h = size
    square_lamp(m, 'lamp.tail', (x + w * 0.2, y, z), (w * 0.6, h), -1, proud=0.025)
    if m.far:
        return
    amber = box((w * 0.3, 0.03, h), (x - w * 0.3, y - 0.012, z), AMBER)
    m.add('trim', mirrored(soften(amber, 0.008, 1) if soft else amber))
    if reverse:
        square_lamp(m, 'lamp.reverse', (x - w * 0.62, y, z), (w * 0.24, h), -1, lens=WHITE, proud=0.025)
    if bracket:
        m.add('trim', mirrored(box((w + 0.1, 0.04, h + 0.07), (x, y + 0.022, z), FRAME)))


def under_run(m, y, z, half, height=0.12, colour=FRAME, blocks=0, soft=True):
    """The bar across the back that stops a car running under: plain, or with red and pale blocks along it."""
    solid = box((half * 2, 0.08, height), (0, y, z), colour)
    if soft and not m.far:
        soften(solid, 0.015, 1)
    m.add('trim', solid)
    if m.far:
        return
    for k in range(blocks):
        x = (k - (blocks - 1) / 2) * half * 2 / blocks
        m.add('trim', box((half * 2 / blocks - 0.03, 0.012, height * 0.6), (x, y - 0.043, z), '#b8452f' if k % 2 else '#eee4c8'), casts=False)


def turntable(m, y, top, radius=0.46, colour='#3b3f3c'):
    """The plate a trailer sits on, with the slot its pin slides into from behind, on its base across the frame."""
    if m.far:
        return
    points = []
    for k in range(13):
        a = math.radians(-60 + 300 * k / 12)
        points.append((radius * math.cos(a), radius * math.sin(a)))
    # Round from the right of the slot over the front to its left, then into the slot and out again.
    outline = [(0.1, -radius * 0.2)] + [(x_, y_) for x_, y_ in points] + [(-0.1, -radius * 0.2)]
    plate = prism(outline, top - 0.07, top, colour, ABOVE, (0, y, 0))
    soften(plate, 0.012, 1, where=lambda e: abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4 and middle(e).z > top - 0.01)
    m.add('trim', plate)
    m.add('trim', box((1.0, 0.5, 0.1), (0, y + 0.02, top - 0.115), FRAME))


def legs(m, y, x, top, foot, colour=FRAME):
    """The two legs a trailer stands on when it is unhitched, wound up clear of the road, with the brace between them."""
    if m.far:
        return
    for side in (-1, 1):
        m.add('trim', box((0.13, 0.13, top - foot - 0.3), (side * x, y, (top + foot + 0.3) / 2), colour))
        m.add('trim', box((0.09, 0.09, 0.36), (side * x, y, foot + 0.2), METAL))
        m.add('trim', soften(box((0.26, 0.3, 0.04), (side * x, y, foot + 0.02), colour), 0.01, 1))
    m.add('trim', box((x * 2, 0.05, 0.05), (0, y, foot + 0.5), colour))
    m.add('trim', bar((-x, y, top - 0.1), (x, y, foot + 0.5), 0.04, 0.04, colour, up=(0, 1, 0)))
    # The handle they are wound by.
    m.add('trim', pipe([(x + 0.07, y, foot + 0.62), (x + 0.2, y, foot + 0.62), (x + 0.2, y - 0.14, foot + 0.62)], 0.014, METAL, 5), 70)


def side_guard(m, front, back, x, heights, colour=METAL, posts=3, soft=True):
    """Rails along a trailer's or a lorry's side between its wheels, on posts down from the frame, on both sides."""
    if m.far:
        return
    for z in heights:
        rail = box((0.035, front - back, 0.09), (x, (front + back) / 2, z), colour)
        m.add('trim', mirrored(soften(rail, 0.012, 1) if soft else rail))
    top = max(heights) + 0.3
    for k in range(posts):
        y = back + 0.18 + (front - back - 0.36) * k / max(1, posts - 1)
        m.add('trim', mirrored(box((0.04, 0.05, top - min(heights) + 0.04), (x - 0.036, y, (top + min(heights)) / 2 - 0.02), FRAME)))


# Whole ends of a lorry, as the traffic's lorries share them.

# Wheels for a lorry met on the road, which has to make do with fewer triangles than one driven.
ROAD = dict(lugs=9, windows=6, drawn=True)


def front_end(m, c, colour, glazing, doors, grille, reach=0.1, low=0.42, lamps=((0.74, 0.72), (0.34, 0.17)), stripe=None, step=None, bumper=None):
    """The whole front of a lorry whose cab sits over its front wheels: the cab, the mudguards round
    its wheels, the steps to its doors at `step` along, its mirrors, door handles and bumper,
    what shows under it, and the points at its nose and at its driver. `stripe` is the (foot,
    top, colour) of a band round the cab; `bumper` its colour if it is not the cab's."""
    far = m.far
    half = c['half']
    cab(m, c, colour, glazing, doors, grille, tones=[stripe] if stripe else ()).free()
    nose = c['front'] + reach
    mirrors(m, (half - 0.02, c['front'] - 0.14, c['belt'] + 0.38), 0.2, (0.15, 0.4), soft=False, arms=1)
    arch = c['arch']
    if not far:
        ring = flare(c['axle'], c['radius'], arch['half'], arch['rise'], 0.05, 0.78, half + 0.02, PLASTIC, arch['power'], 7, (0.5, 0.5))
        m.add('trim', mirrored(ring), 50)
    if step:
        steps(m, step, 0.34, half, low - 0.02, c['foot'] + 0.01, treads=1 if c['foot'] - low < 0.6 else 2, soft=False)
        handle(m, (half + 0.012, step - 0.05, c['belt'] - 0.42), 0.2, BRIGHT)
    block = [(c['front'] - 0.15, low + 0.04), (c['front'] - 0.15, c['foot'] + 0.02), (c['back'] + 0.1, c['foot'] + 0.02), (c['back'] + 0.1, 0.62), (c['axle'], low)]
    m.add('trim', prism(block, -0.46, 0.46, UNDER))
    cab_bumper(m, nose, c['front'] - 0.18, low, c['foot'] + 0.04, half + 0.015, bumper or colour, lamps=lamps, pieces=3)
    height = lamps[0][1]
    m.point('plate.front', (0, nose + 0.001, height))
    m.point('lamp.beam', (0, nose + 0.02, height))
    m.point('seat', (-0.55, c['front'] - 0.95, c['belt'] + 0.1))
    return nose


def back_end(m, tail, x=0.86, z=0.84, half=1.12):
    """The back of a lorry's frame: its lamps on a beam across the ends of its rails, the bar
    hanging under them, and the panel its number plate goes on with the point for it."""
    if m.far:
        m.add('trim', box((x * 2, 0.13, z - 0.51), (0, tail + 0.055, (z + 0.6) / 2), FRAME))
    else:
        m.add('trim', box((x * 2, 0.13, 0.09), (0, tail + 0.055, z), FRAME))
        m.add('trim', mirrored(box((0.06, 0.05, z - 0.56), (0.42, tail + 0.04, (z + 0.56) / 2), FRAME)))
    tail_lamps(m, tail - 0.03, x, z, (0.34, 0.15), reverse=True, soft=False)
    under_run(m, tail + 0.04, 0.56, half, soft=False)
    if not m.far:
        m.add('trim', box((0.6, 0.03, 0.17), (0, tail - 0.015, z), UNDER))
    m.point('plate.rear', (0, tail - 0.031, z), (0, 0, 180))


def glaze(m, solid, outline, frame, origin, both=True, depth=0.03):
    """Cuts a window into a shell and stands its glass a little way under the skin behind it."""
    window(solid, outline, frame, origin, depth, both=both)
    pane = prism(_grown(outline, 0.025), -0.07, -0.018, GLASS, frame, origin)
    m.add('glass', mirrored(pane) if both else pane)


def oblong(left, right, low, high, corner=0.05):
    """A window's outline: an oblong with rounded corners."""
    if not corner:
        return [(left, low), (right, low), (right, high), (left, high)]
    return [(left, low, corner), (right, low, corner), (right, high, corner), (left, high, corner)]


# A bus's body.


def saloon(m, c, colour, tones=(), screen=(), rear=(), glazing=None, lines=None, extra=None):
    """The body of a bus or a coach, from its numbers `c`: `front` and `back`, `half` its width,
    the heights of its `foot`, of its `belt` (where the front begins to lean back) and of its
    `roof`, the `rake` of its front and the `tuck` of its back, the `corner` its outline is
    rounded by, the `crest` of its roof in front (and `crest_back` behind), both wider than
    `corner`, and its wheel `arch` with the `axles` it is cut for. `tones` are (foot, top,
    colour) of the bands painted round it. `screen` and `rear` are (outline, whether on both
    halves) of the panes in its front and back, as (x, height); `glazing` and `lines` hold the
    windows and the door lines of its sides as (y, z), under 'both', 'right' and 'left'.
    `extra(solid)` cuts whatever else a bus wants."""
    far = m.far
    half = c['half']
    glazing = glazing or {}
    lines = lines or {}
    top = (c['back'] + c.get('tuck', 0.0), c['roof'])
    profile = [
        (c['front'], c['foot']),
        (c['front'], c['belt']),
        (c['front'] - c['rake'], c['roof'], c['crest']),
        (*top, c.get('crest_back', c['crest'])),
        (c['back'], c['belt']),
        (c['back'], c['foot']),
    ]
    side, origin = side_plane(half, 0, 0)
    # The panes of the two ends, as they lie on the leaning front and back.
    faces = []
    for foot, head, facing, panes in (((c['front'], c['belt']), (c['front'] - c['rake'], c['roof']), 1, screen), ((c['back'], c['belt']), top, -1, rear)):
        frame, at, length = raked_plane(foot, head, facing)
        scale = length / (c['roof'] - c['belt'])
        faces += [([(p[0], (p[1] - c['belt']) * scale, *p[2:]) for p in outline], both, frame, at) for outline, both in panes]

    def one_side(solid, where, work):
        """Does a piece of cutting on the right-hand side, on the left, or on both."""
        if where == 'left':
            flip(solid, 0)
            work(False)
            flip(solid, 0)
        else:
            work(where == 'both')

    def cuts(solid):
        for low, high, tint in tones:
            slice_at(solid, 2, [z for z in (low, high) if c['foot'] < z < c['roof']])
            paint(solid, tint, lambda p, low=low, high=high: low < p.z < high)
        if not far:
            for raked, both, frame, at in faces:
                window(solid, raked, frame, at, both=both, steps=2)
                pane = prism(_grown(raked, 0.025), -0.07, -0.018, GLASS, frame, at)
                m.add('glass', mirrored(pane) if both else pane)
            for where, outlines in glazing.items():
                for outline in outlines:
                    one_side(solid, where, lambda both, outline=outline: window(solid, outline, side, origin, both=both, steps=2))
            for where, strokes in lines.items():
                for stroke_ in strokes:
                    one_side(solid, where, lambda both, stroke_=stroke_: groove(solid, stroke_, side, origin, both=both))
            if extra:
                extra(solid)
        arches([solid], c['axles'], inner=c.get('inner', 0.5), steps=5 if far else 8, far=far, **c['arch'])

    shell = panel(
        profile,
        half,
        colour,
        far,
        edge=0.02,
        corners=[(outline_edges(half, c['foot'] + 0.01), c['corner'], c.get('pieces', 3))],
        cuts=cuts,
        pitch=0,
    )
    m.add('painted', shell)
    # The glass: one long pane behind the windows the two sides share, and one behind each of
    # the others. From far off the panes stand just proud of the skin instead.
    shared = glazing.get('both', [])
    if shared:
        ys = [p[0] for outline in shared for p in outline]
        zs = [p[1] for outline in shared for p in outline]
        slab = [(min(ys) - 0.03, min(zs) - 0.03), (max(ys) + 0.03, min(zs) - 0.03), (max(ys) + 0.03, max(zs) + 0.03), (min(ys) - 0.03, max(zs) + 0.03)]
        m.add('glass', mirrored(prism(slab, *((-0.01, 0.006) if far else (-0.07, -0.018)), GLASS, side, origin)))
    if far:
        for raked, both, frame, at in faces:
            flat = prism([p[:2] for p in raked], -0.01, 0.006, GLASS, frame, at)
            m.add('glass', mirrored(flat) if both else flat)
        return
    for where in ('right', 'left'):
        for outline in glazing.get(where, []):
            pane = prism(_grown(outline, 0.025), -0.07, -0.018, GLASS, side, origin)
            m.add('glass', flip(pane, 0) if where == 'left' else pane)


def bays(first, pitch, width, count, sill, head, skip=()):
    """A row of windows along a side, from `first` (the front edge of the foremost) backwards."""
    return [oblong(first - pitch * k - width, first - pitch * k, sill, head) for k in range(count) if k not in skip]


def door_lines(back, front, foot, head, leaves=2):
    """The lines round a door in a bus's side, and between its leaves."""
    strokes = [[(back, foot), (back, head), (front, head)], [(front, head), (front, foot)]]
    for k in range(1, leaves):
        y = back + (front - back) * k / leaves
        strokes.append([(y, foot), (y, head)])
    return strokes
