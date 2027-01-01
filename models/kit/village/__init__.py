"""What the plastered houses of a foothill village share: the houses that stand in dozens.

Such a house is one model placed many times, each in a wall colour and a roof colour of its own, so it is
drawn as three nodes (see homes.js in the game):

    walls   the plaster, white: the game multiplies it by the colour of that house's walls
    roof    the tiles or slates, white and a few greys of it: multiplied by the colour of its roof
    body    everything with a colour of its own: plinth, windows and doors, bands of white plaster, timber, chimney

and, for far away, `far.walls`, `far.roof` and `far`. A Home gathers the three, each a House of kit/house.

A mesh is closed solids, so a window can't be half in one node and half in another. The plaster has a plain hole
where each one is (`hole`), deeper than the window, and the window is a block of its own let into it (`light`):
its band of plaster, its frame and its glass on the face of it, its sides out of sight in the wall.
"""
import math

from mathutils import Vector

from ..far import far_node, seen_as
from ..house import DARK, PANES, House, Opening, Place, chance, even_walls, grown, rect, toned, walls as walls_of
from ..surface import SHADE
from ..works.base import bake_shade

#: The plaster and the roof before the game colours them.
PLASTER = '#ffffff'
#: A roof's tiles: the colour it is given, and that a little darker here and there.
TILES = [toned('#ffffff', amount) for amount in (1.0, 0.9, 0.82, 0.94)]
#: The one colour of a roof from far away, between the lightest and the darkest of them.
FAR_TILES = '#e0e0e0'
#: The underside of a roof and the edge of its eaves, in its own colour and darker.
UNDER, EDGE = toned('#ffffff', 0.42), toned('#ffffff', 0.6)


def ringed(outline, by, foot=True):
    """`outline` moved out by `by` all round; without a `foot`, its bottom stays where the outline's is: a door."""
    ring = grown(outline, by) if by else list(outline)
    if not foot:
        level = outline[0][1]
        ring = [(u, level) if i < 2 else (u, v) for i, (u, v) in enumerate(ring)]
    return ring


def shell(house, width, depth, profile, colour, openings, levels=(), axis='z', x=0.0, z=0.0):
    """Walls `width` by `depth` round (x, z) with gables of the outline `profile`, (height, half the width there)
    from the foot up: at the front and the back, or at the sides with the ridge along `axis` 'x'. A profile of two
    is walls with a flat top, for a gable of boards to stand on. Closed beneath and under the roof.
    `openings` lists each wall's by its name. Returns the Place of each wall."""
    faces = []
    w, d = width / 2, depth / 2
    place = walls_of(width, depth, x, z)
    base, eave = profile[0][0], profile[1][0]
    for name, on in place.items():
        half = w if name in ('front', 'back') else d
        if (name in ('front', 'back')) == (axis == 'z'):
            edges = [(v, -h, h) for v, h in profile]
        else:
            edges = [(base, -half, half), (eave, -half, half)]
        house.surface(faces, on, edges, openings.get(name, []), colour, levels)
    faces.append(([(x - w, base, z - d), (x + w, base, z - d), (x + w, base, z + d), (x - w, base, z + d)], colour))
    span = d if axis == 'z' else w

    def at(across, v, along):
        return (x + across, v, z + along) if axis == 'z' else (x + along, v, z + across)

    for (v0, h0), (v1, h1) in zip(profile[1:], profile[2:]):
        for side in (-1, 1):
            faces.append(([at(side * h0, v0, -span), at(side * h0, v0, span), at(side * h1, v1, span), at(side * h1, v1, -span)], colour))
    top, half = profile[-1]
    if half > 1e-6:
        faces.append(([at(-half, top, -span), at(half, top, -span), at(half, top, span), at(-half, top, span)], colour))
    house.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])
    return place


class Pit(Opening):
    """The hole behind a window that covers all of it: the plaster falls away to a point `deep` behind its middle,
    which takes four triangles."""

    def __init__(self, outline, deep, arch=False):
        super().__init__(outline, [(0.0, 0.0, PLASTER), (None, -deep, PLASTER)], PLASTER, arch=arch)
        us, vs = [u for u, _ in outline], [v for _, v in outline]
        self.middle = ((min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2)

    def ring(self, by):
        return [self.middle] * len(self.outline) if by is None else list(self.outline)


class Home:
    """A house in three nodes. `on` are the Places of its walls once they are made."""

    def __init__(self):
        self.walls, self.roof, self.body = House(), House(), House()
        self.holes = {'front': [], 'back': [], 'left': [], 'right': []}
        self.late = []

    def light(self, place, holes, u, v, width, height, glass, frame, band=None, deep=0.12, border=0.07, bars=(1, 1),
              sill=None, outline=None, foot=True, inner=None, arch=False):
        """A window or a door with its middle at (u, v) on `place`, `width` by `height` inside its frame (or of the
        `outline` given), set `deep` into the wall. `band` is (how wide, its colour, how far it stands out of the
        wall) for a band of plaster round it; without one the plaster turns into the hole. `glass` fills it: for
        a door its leaf, with `inner` the Openings in that (a light). `holes` is the list of the wall's openings,
        which the hole it needs is added to; the wall must be made after."""
        w, h = width / 2, height / 2
        outline = outline or rect(u - w, v - h, u + w, v + h)
        us, vs = [p[0] for p in outline], [p[1] for p in outline]
        back = -deep - 0.05
        faces = []

        def strip(one, two, tone):
            count = len(one)
            for i in range(count):
                j = (i + 1) % count
                faces.append(([one[i], one[j], two[j], two[i]], tone))

        def loop(by, d):
            return [place(a, b, d) for a, b in ringed(outline, by, foot)]

        def closed(ring, reach, front, tone):
            """The back of it, which nobody sees. A window's comes to a point behind its middle, which takes fewest
            corners: far enough back to pass behind the glass. A door's, whose foot is flat, is a box."""
            if not foot:
                behind = loop(reach, back)
                strip(behind, ring, tone)
                faces.append((behind, frame))
                return
            wide, high = max(us) - min(us), max(vs) - min(vs)
            share = max((wide - 2 * border) / (wide + 2 * reach), (high - 2 * border) / (high + 2 * reach)) + (0.08 if arch else 0.0)
            point = place((min(us) + max(us)) / 2, (min(vs) + max(vs)) / 2, -(deep + 0.03 + share * front) / (1 - share))
            for i in range(len(ring)):
                faces.append(([ring[i], ring[(i + 1) % len(ring)], point], tone))

        if band:
            wide, tone, out = band
            outer, pane = loop(wide, out), loop(-border, -deep)
            strip(outer, loop(0.0, out), tone)
            strip(loop(0.0, out), pane, frame)
            closed(outer, wide, out, tone)
            holes.append(Pit(ringed(outline, wide - 0.012, foot), 0.75, arch=arch))
        else:
            outer, pane = loop(0.012, -deep), loop(-border, -deep)
            strip(outer, pane, frame)
            closed(outer, 0.012, -deep, frame)
            holes.append(Opening(ringed(outline, 0.0, foot), [(0.0, 0.0, PLASTER), (0.0, back - 0.05, PLASTER)], PLASTER, arch=arch))
        if inner:
            (u0, v0), (u1, v1) = ringed(outline, -border, foot)[0], ringed(outline, -border, foot)[2]
            self.body.surface(faces, place, [(v0, u0, u1), (v1, u0, u1)], inner, glass, (), -deep)
        else:
            faces.append((pane, glass))
        self.body.solid(faces)
        if bars != (0, 0):
            self.body.bars(place, min(us) + border, min(vs) + (border if foot else 0), max(us) - border, max(vs) - border, bars, -deep, frame,
                           wide=0.055, thick=0.03)
        if sill:
            reach = (band[0] if band else 0.03) + 0.02
            self.body.sill(place, min(us) - reach, max(us) + reach, min(vs) + 0.01, (band[2] if band else 0) + 0.09, sill)

    def corner(self, x, z, low, high, colour, wide=0.5, out=0.03):
        """A band of plaster up a corner of the house at (x, z), turning it: `wide` along both walls. The corner
        is taken to point away from the middle of the house."""
        sx, sz = (1 if x > 0 else -1), (1 if z > 0 else -1)
        plan = [(x + sx * out, z + sz * out), (x - sx * wide, z + sz * out), (x - sx * wide, z - sz * 0.02),
                (x - sx * 0.02, z - sz * 0.02), (x - sx * 0.02, z - sz * wide), (x + sx * out, z - sz * wide)]
        self.body.loft([[Vector((a, y, b)) for a, b in plan] for y in (low, high)], colour)

    def band(self, place, u0, u1, profile, colour, crease=None):
        """A band or a moulding along a wall: its `profile` of (out of the wall, height) carried from u0 to u1."""
        self.body.loft([[place(u, v, d) for d, v in profile] for u in (u0, u1)], colour, crease)

    def nodes(self, wall_stops, axis='z'):
        """The three nodes, shaded together. `wall_stops` shade the plaster by its height (see even_walls); the gables,
        across the ridge that runs along `axis`, are as light above the last stop but one as there, having no eaves over them."""
        made = [self.walls.node('walls'), self.roof.node('roof'), self.body.node('body')]
        bake_shade(made, reach=1.0, darkest=0.55)
        even_walls(made[0], PLASTER, wall_stops)
        mesh = made[0].data
        shade = mesh.attributes[SHADE].data
        level, light = wall_stops[-2]
        for face in mesh.polygons:
            # In Blender the building's X is across and its Z is Y.
            across = abs(face.normal.x) if axis == 'x' else abs(face.normal.y)
            if across < 0.7:
                continue
            for corner in face.loop_indices:
                if mesh.vertices[mesh.loops[corner].vertex_index].co.z > level - 1e-3:
                    shade[corner].value = light
        return made


def verge(house, place, line, colour, lift, high=0.2, thick=0.05, steep=1.4, back=0.02):
    """The boards up the edge of a roof over a gable, whatever its outline: `line` is the underside of the roof there
    as (across, height) from one eave over the top to the other, on `place`, the plane the boards' backs lie in. They
    stand `lift` over that line, the top of the tiles, and hang `high` down from it, measured square to a slope that
    climbs `steep` times its run."""
    top = [(u, v + lift) for u, v in line]
    foot = [(u, v + lift - high * steep) for u, v in line]
    house.plate(place, foot + top[::-1], -back, thick, colour)


def cowl(house, x, z, top, wide, deep, colour, rise=None, steps=4, along='z'):
    """An arched hood of sheet over the head of a chimney, its two ends open and dark."""
    rise = wide / 2 if rise is None else rise
    arc = [(-math.cos(math.pi * k / steps) * wide / 2, top + math.sin(math.pi * k / steps) * rise) for k in range(steps + 1)]
    rings = []
    for end in (-deep / 2, deep / 2):
        rings.append([Vector((x + a, y, z + end)) if along == 'z' else Vector((x + end, y, z + a)) for a, y in arc])
    house.loft(rings, colour, 50, ends='#2b2724')


def firewood(house, place, u0, u1, low, high, deep, across=6, up=3, tones=('#c9a877', '#b8935f', '#d4b688'), bark='#6b5340'):
    """Split logs stacked against a wall from u0 to u1, their sawn ends to the front: each end stands out as a low
    point of its own, so that the face of the stack is rough, and the top row is uneven."""
    faces = []
    du, dv = (u1 - u0) / across, (high - low) / up

    def corner(i, j):
        lift = 0.05 * math.sin(i * 2.4 + 1.0) if j == up else 0.0
        return u0 + du * i, low + dv * j + lift

    for i in range(across):
        for j in range(up):
            ring = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)]
            middle = place(sum(u for u, _ in ring) / 4, sum(v for _, v in ring) / 4, deep + 0.05)
            tone = tones[int(chance(i, j, 3.1) * len(tones))]
            for (a, b), (c, d) in zip(ring, ring[1:] + ring[:1]):
                faces.append(([place(a, b, deep), place(c, d, deep), middle], tone))
    foot = [corner(i, 0) for i in range(across + 1)]
    head = [corner(i, up) for i in range(across + 1)]
    sides = [corner(0, j) for j in range(up + 1)], [corner(across, j) for j in range(up + 1)]
    for edge in (foot, head, *sides):
        faces.append(([place(u, v, -0.01) for u, v in edge] + [place(u, v, deep) for u, v in edge[::-1]], bark))
    round_it = foot + sides[1][1:] + head[::-1][1:] + sides[0][::-1][1:-1]
    faces.append(([place(u, v, -0.01) for u, v in round_it], bark))
    # Soft, so that each end is rounded and takes five corners, not twelve.
    house.solid(faces, 60)


def flowers(house, place, u, v, width, bloom='#c8453a', box='#6f5642', leaf='#5f8a4e'):
    """A box of flowers under a window: `v` is the top of its box."""
    w = width / 2
    house.box((u - w, v - 0.16, 0.0), (u + w, v, 0.2), box, place)
    ring = [(0.02, v - 0.02), (0.23, v - 0.02), (0.25, v + 0.12), (0.12, v + 0.2), (0.0, v + 0.12)]
    tones = [leaf, leaf, bloom, bloom, leaf]
    house.loft([[place(a, y + lift, d) for d, y in ring] for a, lift in ((u - w + 0.03, -0.03), (u - w * 0.1, 0.04), (u + w - 0.03, -0.01))],
               tones, ends=bloom)


def cascade(house, place, u, v, width, drop=0.6, blooms=('#c8382f', '#d9483a'), leaf='#4f7a43'):
    """Geraniums spilling from a box hung on a rail, whose top is `v`: `drop` down the face of it, their leaves
    hanging under the flowers and showing over them."""
    w = width / 2
    ring = [(0.0, v - drop * 0.5), (0.16, v - drop), (0.34, v - drop * 0.55), (0.36, v - 0.02), (0.2, v + 0.22), (0.0, v + 0.1)]
    dark = toned(leaf, 0.75)
    tones = [dark, leaf, blooms[0], blooms[1], leaf, dark]
    spans = ((u - w, -0.07, 0.7), (u + w * 0.15, 0.04, 1.0), (u + w, -0.05, 0.75))
    house.loft([[place(a, v + (y - v) * size + lift, d * size) for d, y in ring] for a, lift, size in spans], tones, 75, ends=leaf)


def planked(house, place, u0, u1, low, high, thick, tones, count):
    """Upright boards side by side from u0 to u1 on `place`, each in one of `tones`: a parapet, the boarded end of a
    verandah. `high` is their top, or a function of how far across, for a top that slopes evenly. `thick` through."""
    top = high if callable(high) else (lambda u: high)
    each = (u1 - u0) / count
    faces, last = [], None
    for k in range(count):
        a, b = u0 + each * k, u0 + each * (k + 1)
        pick = int(chance(k, 7.7) * len(tones))
        if pick == last:
            pick = (pick + 1) % len(tones)
        last = pick
        faces.append(([place(a, low), place(b, low), place(b, top(b)), place(a, top(a))], tones[pick]))
    edge = [(u0, low), (u1, low), (u1, top(u1)), (u0, top(u0))]
    faces.append(([place(u, v, -thick) for u, v in edge], tones[0]))
    for (a, b), (c, e) in zip(edge, edge[1:] + edge[:1]):
        faces.append(([place(a, b), place(c, e), place(c, e, -thick), place(a, b, -thick)], tones[0]))
    house.solid(faces)


def far_shape(near, width, depth, profile, axis, roof, plinth, low=-1.0, extras=(), plaster=(), levels=()):
    """The house from far away: `far.walls`, `far.roof` and `far`, coloured after the nodes `near`. `roof(house)` lays the roof on the House given, plain;
    each of `extras` adds what else is seen from afar to the one of its own colours, each of `plaster` to the walls.
    `levels` are the heights the walls are cut at, to grow darker under the eaves and at the foot."""
    walls, tiles, rest = House(), House(), House()
    shell(walls, width, depth, profile, PLASTER, {}, levels, axis=axis)
    for more in plaster:
        more(walls)
    roof(tiles)
    base = profile[0][0]
    rest.box((-width / 2 - 0.05, low, -depth / 2 - 0.05), (width / 2 + 0.05, base + 0.02, depth / 2 + 0.05), plinth)
    for extra in extras:
        extra(rest)
    made = [far_node(walls, 'far.walls'), far_node(tiles, 'far.roof'), far_node(rest, 'far')]
    seen_as(made, near, painted=made[:2])
    for node in made:
        for corner in node.data.attributes[SHADE].data:
            corner.value = max(corner.value, 0.35)
    return made


def folded(house, place, line, lift, a, b, tone, under):
    """A roof from far away, as one solid: `line` is its underside as (across, height) on `place` from eave to eave, `lift`
    how much higher its top is, and it runs from `a` to `b` out of that place."""
    ring = [*line, *[(u, v + lift) for u, v in line[::-1]]]
    sides = [under] * (len(line) - 1) + [EDGE] + [tone] * (len(line) - 1) + [EDGE]
    house.loft([[place(u, v, d) for u, v in ring] for d in (a, b)], sides, ends=EDGE)


def said(nodes):
    """Prints how many triangles each node takes."""
    for node in nodes:
        print('NOTE', node.name, sum(len(face.vertices) - 2 for face in node.data.polygons))


__all__ = ['DARK', 'EDGE', 'FAR_TILES', 'PANES', 'PLASTER', 'TILES', 'UNDER', 'Home', 'Opening', 'Pit', 'Place', 'cascade', 'cowl', 'far_shape', 'firewood', 'flowers',
           'folded', 'grown', 'planked', 'rect', 'ringed', 'said', 'shell', 'toned', 'verge']
