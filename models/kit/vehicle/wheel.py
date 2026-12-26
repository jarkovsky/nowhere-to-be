"""The wheel maker: a tyre, with a tread of lugs that shows in its outline or a smooth road tread,
on a rim with depth: a steel one with a ring of windows, or an alloy one with spokes. A wheel is
made round its own middle with its axle along X and its face towards +X, and rests on the
ground on one of its lowest corners: its `radius` is how high its middle stands.
"""
import math

import bmesh

from .solids import closed, ink, join, lathe, paint, prism, turn

__all__ = [
    'GROOVE', 'RUBBER', 'SHADOW', 'TREAD', 'alloy_rim', 'facing_left', 'road_tyre', 'spoked_rim', 'steel_rim',
    'tyre', 'wheel',
]

RUBBER = '#2a2e30'
TREAD = '#33383a'
GROOVE = '#1d2022'
SHADOW = '#1b1d1f'


def tyre(radius, width, rim, lugs=14, depth=0.035, land=0.56, bulge=True, shoulder=0.06):
    """An off-road tyre: `lugs` blocks across its tread, `depth` deep, each `land` of the way to
    the next, ramped down onto its shoulders; sides that swell out to the full `width` if they
    `bulge`; and a bead at the `rim`'s radius."""
    solid = bmesh.new()
    tread = width / 2 - shoulder
    edge = width / 2 - 0.012
    floor = radius - depth
    foot = floor - depth * 0.9
    belly = rim + (foot - rim) * 0.55
    bead = width / 2 - 0.035
    pitch = 2 * math.pi / lugs

    def ring(x, r, angles):
        return [solid.verts.new((x, r * math.cos(a), r * math.sin(a))) for a in angles]

    # Turned so that the first lug's leading corner is straight down: the tyre rests there.
    starts = [pitch * k - math.pi / 2 for k in range(lugs)]
    ends = [start + pitch * land for start in starts]
    middles = [start + pitch * (land / 2 + 0.5) for start in starts]
    sides = {}
    for side in (1, -1):
        sides[side] = dict(
            h0=ring(side * tread, radius, starts),
            h1=ring(side * tread, radius, ends),
            l0=ring(side * tread, floor, starts),
            l1=ring(side * tread, floor, ends),
            s0=ring(side * edge, foot, starts),
            s1=ring(side * edge, foot, ends),
            b0=ring(side * width / 2, belly, starts) if bulge else None,
            b1=ring(side * width / 2, belly, ends) if bulge else None,
            e=ring(side * bead, rim, middles),
        )
    tops, floors = [], []
    out, back = sides[1], sides[-1]
    for k in range(lugs):
        n = (k + 1) % lugs
        tops.append(solid.faces.new((out['h0'][k], out['h1'][k], back['h1'][k], back['h0'][k])))
        solid.faces.new((out['h1'][k], out['l1'][k], back['l1'][k], back['h1'][k]))
        floors.append(solid.faces.new((out['l1'][k], out['l0'][n], back['l0'][n], back['l1'][k])))
        solid.faces.new((out['l0'][n], out['h0'][n], back['h0'][n], back['l0'][n]))
        solid.faces.new((out['e'][k], out['e'][k - 1], back['e'][k - 1], back['e'][k]))
        for s in sides.values():
            tops.append(solid.faces.new((s['h0'][k], s['h1'][k], s['s1'][k], s['s0'][k])))
            solid.faces.new((s['h1'][k], s['l1'][k], s['s1'][k]))
            solid.faces.new((s['h0'][k], s['l0'][k], s['s0'][k]))
            floors.append(solid.faces.new((s['l1'][k], s['l0'][n], s['s0'][n], s['s1'][k])))
            low0, low1 = s['s0'], s['s1']
            if bulge:
                solid.faces.new((s['s0'][k], s['s1'][k], s['b1'][k], s['b0'][k]))
                solid.faces.new((s['s1'][k], s['s0'][n], s['b0'][n], s['b1'][k]))
                low0, low1 = s['b0'], s['b1']
            solid.faces.new((low0[k], low1[k], s['e'][k], s['e'][k - 1]))
            solid.faces.new((low1[k], low0[n], s['e'][k]))
    closed(solid, RUBBER)
    for face in tops:
        face.material_index = ink(TREAD)
    for face in floors:
        face.material_index = ink(GROOVE)
    return solid


def road_tyre(radius, width, rim, grooves=2, sides=20, shoulder=0.03, groove=0.012):
    """A road tyre: a smooth round tread with `grooves` dark grooves running round it, each
    `groove` wide, a `shoulder` rounded down to a side that swells a little on the face that
    shows, and a bead at the `rim`'s radius. It is `sides` pieces round."""
    half = width / 2
    tread = half - shoulder
    belly = rim + (radius - rim) * 0.6
    # From the bead at the back, over the tread and down the face to the bead at the front.
    profile = [(rim, -(half - 0.035)), (radius, -tread)]
    for k in range(grooves):
        middle = tread * (2 * (k + 1) / (grooves + 1) - 1)
        profile += [(radius, middle - groove / 2), (radius, middle + groove / 2)]
    profile += [(radius, tread), (belly, half), (rim, half - 0.035)]
    solid = lathe(profile, sides, RUBBER, turn=-math.pi / 2)
    for face in solid.faces:
        xs = sorted(vert.co.x for vert in face.verts)
        if min(math.hypot(vert.co.y, vert.co.z) for vert in face.verts) > radius - 1e-4:
            face.material_index = ink(GROOVE if xs[-1] - xs[0] < groove + 1e-4 else TREAD)
    return solid


def steel_rim(rim, width, colour, windows=8, dish=0.085, hub=0.1, sunk=0.04, slot=0.4):
    """A pressed steel wheel: a lip, a deep dish with a ring of windows sunk into it (each
    `slot` of the way from one to the next), and a hub cap."""
    solid = bmesh.new()
    count = windows * 2
    lip = width / 2 - 0.035
    step = 2 * math.pi / windows
    even = [step * (k - 0.5) / 2 for k in range(count)]
    slots = [step * (k // 2) + (step * slot / 2 if k % 2 else -step * slot / 2) for k in range(count)]

    def ring(r, x, turns):
        return [solid.verts.new((x, r * math.cos(a), r * math.sin(a))) for a in turns]

    def band(a, b):
        return [solid.faces.new((a[k], a[(k + 1) % len(a)], b[(k + 1) % len(b)], b[k])) for k in range(len(a))]

    rings = [
        ring(rim + 0.016, lip, even),
        ring(rim - 0.012, lip + 0.006, even),
        ring(rim * 0.9, lip - dish, even),
        ring(rim * 0.78, lip - dish + 0.008, slots),
        ring(rim * 0.5, lip - dish + 0.05, slots),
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
        # A window: the piece of the dish between two spokes, sunk.
        deep = [solid.verts.new((v.co.x - sunk, v.co.y, v.co.z)) for v in corners]
        for i in range(4):
            j = (i + 1) % 4
            solid.faces.new((corners[i], corners[j], deep[j], deep[i]))
        dark.append(solid.faces.new(deep))
    # The middle of the dish, the hub cap and, behind, a plain cone into the tyre.
    spokes = [step * (k + 0.5) for k in range(windows)]
    cap = [ring(hub, lip - dish + 0.055, spokes), ring(hub * 0.82, lip - 0.01, spokes)]
    for k in range(windows):
        solid.faces.new((rings[4][2 * k], rings[4][2 * k + 1], cap[0][k], cap[0][k - 1]))
        solid.faces.new((rings[4][2 * k + 1], rings[4][(2 * k + 2) % count], cap[0][k]))
    band(cap[0], cap[1])
    solid.faces.new(cap[1])
    # Behind the lip, a plain drum that clears the dish and is closed inside the tyre.
    drum = ring(rim + 0.016, lip - dish - sunk - 0.02, [step * k for k in range(windows)])
    behind = [solid.faces.new(drum)]
    for k in range(windows):
        behind.append(solid.faces.new((rings[0][2 * k], rings[0][2 * k + 1], drum[k])))
        behind.append(solid.faces.new((rings[0][2 * k + 1], rings[0][(2 * k + 2) % count], drum[(k + 1) % windows], drum[k])))
    closed(solid, colour)
    for face in dark + behind:
        face.material_index = ink(SHADOW)
    return solid


def spoked_rim(rim, width, colour, spokes=5, twin=True, dish=0.07, hub=0.07, segments=16):
    """An alloy wheel: a bright lip and spokes over a dark dish, single or in `twin` pairs that
    draw together at the hub."""
    lip = width / 2 - 0.03
    dish_x = lip - dish
    solid = lathe(
        [
            (0, dish_x - 0.03),
            (rim - 0.02, dish_x - 0.03),
            (rim + 0.014, lip),
            (rim - 0.008, lip + 0.008),
            (rim - 0.03, lip - 0.01),
            (rim - 0.05, dish_x),
            (0, dish_x),
        ],
        segments,
        SHADOW,
    )
    paint(solid, colour, lambda at: at.x > lip - 0.02)
    # A spoke seen face on, from the hub out to the lip: how far off the middle of its pair it
    # runs and half its width, at each end.
    (near, half_in), (far, half_out) = ((0.017, 0.014), (0.065, 0.02)) if twin else ((0, 0.04), (0, 0.03))
    # The spokes share one face, so each starts where it has drawn clear of its neighbours,
    # under a hub cap wide enough to cover that.
    start = (near + half_in) / math.sin(math.pi / spokes) * 1.04
    hub = max(hub, start + 0.008)
    reach = rim - 0.022
    join(solid, lathe([(0, dish_x - 0.01), (hub, dish_x - 0.01), (hub, lip - 0.004), (hub * 0.75, lip + 0.006), (0, lip + 0.006)], 8, colour))
    for k in range(spokes):
        for way in ((-1, 1) if twin else (1,)):
            outline = [
                (way * near - half_in, start),
                (way * near + half_in, start),
                (way * far + half_out, reach),
                (way * far - half_out, reach),
            ]
            # Pushed through along X: the outline lies in Y (across) and Z (out along the spoke).
            spoke = prism(outline, dish_x - 0.01, lip - 0.006, colour)
            join(solid, turn(spoke, 'X', 360 * k / spokes))
    return solid


def alloy_rim(rim, width, colour, spokes=5, segments=24, dark='#2b3033'):
    """A present-day alloy wheel: a bright lip, and `spokes` broad arms that fork on their way out to
    it, flush with its face at the lip and sunk at the hub, over a dark drum with the brake in it."""
    lip = width / 2 - 0.02
    back = lip - 0.11
    solid = lathe(
        [(0, back - 0.02), (rim - 0.01, back - 0.02), (rim + 0.014, lip - 0.004), (rim + 0.004, lip + 0.006), (rim - 0.012, lip + 0.002), (rim - 0.022, lip - 0.03), (rim - 0.026, back), (0, back)],
        segments,
        dark,
    )
    paint(solid, colour, lambda at: at.x > lip - 0.02)
    join(solid, lathe([(0, back - 0.01), (0.15, back - 0.01), (0.15, back + 0.02), (0, back + 0.02)], 20, '#7f8688'))
    reach, hub = rim - 0.014, 0.062
    face = lip - 0.004
    # An arm seen face on, half of it: its edge from the hub to the lip, and the notch where it forks.
    fork = math.pi / spokes
    for k in range(spokes):
        for way in (1, -1):
            outer = [(way * 0.002, 0.045), (way * 0.030, 0.055), (way * 0.034, 0.12), (way * math.sin(fork * 0.60) * reach, math.cos(fork * 0.60) * reach), (way * math.sin(fork * 0.36) * reach, math.cos(fork * 0.36) * reach), (way * 0.002, 0.115)]
            arm = prism(outer, back, face, colour)
            for vert in arm.verts:
                away = math.hypot(vert.co.y, vert.co.z)
                if vert.co.x > back + 1e-4:
                    vert.co.x = face - 0.022 * (1 - away / reach) - (0.0 if away > 0.1 else 0.004)
                else:
                    vert.co.x = face - 0.045
            join(solid, turn(arm, 'X', 360 * k / spokes))
    join(solid, lathe([(0, back), (hub, back), (hub, face - 0.02), (hub * 0.55, face - 0.012), (0, face - 0.012)], 15, colour))
    join(solid, lathe([(0, back), (hub * 0.5, back), (hub * 0.46, face - 0.006), (0, face - 0.006)], 12, dark))
    return solid


def wheel(radius, width, rim, tyre_like=None, rim_like=None, plain=False):
    """A whole wheel. `tyre_like` and `rim_like` are the choices handed on to the tyre and to
    the rim: `tread` 'lugs' (see `tyre`) or 'road' (see `road_tyre`) and the rest for the tyre,
    `style` 'steel', 'spoked' or 'alloy', `colour` and the rest for the rim. `plain` gives the far
    shape."""
    tyre_like = dict(tyre_like or {})
    rim_like = dict(rim_like or {})
    tread = tyre_like.pop('tread', 'lugs')
    style = rim_like.pop('style', 'steel')
    colour = rim_like.pop('colour', '#e9e2cf')
    if plain:
        solid = lathe([(0, -width / 2), (radius, -width / 2), (radius, width / 2), (0, width / 2)], 10, RUBBER, turn=-math.pi / 2)
        join(solid, lathe([(0, 0), (rim, 0), (rim, width / 2 + 0.01), (0, width / 2 + 0.01)], 8, colour))
        return solid
    solid = (road_tyre if tread == 'road' else tyre)(radius, width, rim, **tyre_like)
    return join(solid, {'steel': steel_rim, 'spoked': spoked_rim, 'alloy': alloy_rim}[style](rim, width, colour, **rim_like))


def facing_left(solid):
    """A wheel for the left-hand side: the same, with its face towards -X."""
    for v in solid.verts:
        v.co.x = -v.co.x
    bmesh.ops.reverse_faces(solid, faces=solid.faces[:])
    return solid
