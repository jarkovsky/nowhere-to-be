"""What the houses round the square of a small town of the foothills share, on top of kit/village: two storeys under
a steep roof with its eaves to the street, hoods over the windows upstairs, mouldings between the storeys and under
the eaves, shop fronts, a gable of scrolls standing on the eaves and dormers in the roof.

As in the village the plaster (`walls`) and the roof (`roof`) are white and take the colours the game gives each
house; all else is `body`. A house stands with its ridge along X and its front at +Z.
"""
import math

from mathutils import Vector

from ..far import far_node, seen_as
from ..house import Opening, Place, rect, toned
from ..house import walls as walls_of
from ..surface import SHADE
from ..village import EDGE, FAR_TILES, PLASTER, UNDER, House, shell


def arched(width, low, high, steps=6, u=0.0):
    """The outline of an opening with a round top: `width` across, from `low` to `high` at the top of its arch."""
    w = width / 2
    return [(u - w, low), (u + w, low)] + [(u + w * math.cos(math.pi * k / steps), high - w + w * math.sin(math.pi * k / steps)) for k in range(steps + 1)]


def moulding(home, place, half, low, high, out, colour):
    """A moulding along the whole of a wall, standing `out` at its top and less at its foot."""
    home.band(place, -half, half, [(-0.02, low), (out * 0.45, low), (out, (low + high) / 2), (out, high), (-0.02, high + 0.03)], colour)


def hood(home, place, u, v, width, colour, kind='straight', out=0.2):
    """What keeps the rain off a window upstairs: a straight moulding with its foot at `v`, or a low gable on one."""
    w = width / 2
    if kind == 'gable':
        outline = [(u - w, v), (u + w, v), (u + w, v + 0.1), (u, v + 0.36), (u - w, v + 0.1)]
        home.body.loft([[place(a * (1 - k) + u * k, y, d) for a, y in outline] for d, k in ((-0.02, 0.05), (out, 0.0))], colour)
        return
    home.body.loft([[place(a, y, d) for d, y in ((-0.02, v), (out * 0.5, v), (out, v + 0.09), (-0.02, v + 0.14))] for a in (u - w, u + w)], colour)


def shopfront(home, place, holes, u, low, high, width, glass, frame, panes=2):
    """A shop's window: one big sheet of glass in `panes`, in a frame of dark wood, a board for the name over it."""
    home.light(place, holes, u, (low + high) / 2, width, high - low, glass, frame, deep=0.1, border=0.1, bars=(panes - 1, 0))
    home.body.box((u - width / 2 - 0.08, low - 0.1, -0.02), (u + width / 2 + 0.08, low - 0.01, 0.1), toned(frame, 1.25), place, soft=True)


def leaf(home, place, holes, u, low, high, width, colour, glass, band=None, deep=0.18):
    """A door of two leaves with a light over it, its foot at `low`."""
    top = high - 0.55
    light = Opening(rect(u - width / 2 + 0.18, top + 0.08, u + width / 2 - 0.18, high - 0.14), [(0.03, 0.0, toned(colour, 1.3)), (0.0, -0.02, toned(colour, 1.3))], glass)
    home.light(place, holes, u, 0, 0, 0, colour, toned(colour, 1.3), band=band, deep=deep, border=0.08, bars=(0, 0),
               outline=rect(u - width / 2, low, u + width / 2, high), foot=False, inner=[light])
    home.body.box((u - 0.025, low + 0.02, -deep - 0.02), (u + 0.025, top, -deep + 0.03), toned(colour, 1.3), place, soft=True)


def scrolls(half, high, plain=False):
    """The outline of a gable of scrolls, `half` to either side at its foot and `high` in all: out at the foot, drawn
    in by a hollow to the shoulders, a smaller one over them and a round head."""
    right = [(1.0, 0.0), (1.0, 0.19), (0.93, 0.28), (0.66, 0.38), (0.58, 0.7), (0.68, 0.72), (0.66, 0.77), (0.44, 0.82), (0.3, 0.95), (0.0, 1.0)]
    if plain:
        right = [right[k] for k in (0, 1, 3, 4, 8, 9)]
    line = [(u * half, v * high) for u, v in right]
    return [(-line[0][0], 0.0)] + line + [(-u, v) for u, v in line[-2:0:-1]]


def scroll_gable(home, place, u, v, half, high, wall, edge, thick=0.35):
    """That gable on the eaves, its plaster inside an edge of white that stands out all round it. `place` is the
    face of the wall it stands on."""
    line = scrolls(half, high)
    middle = high * 0.45
    home.body.plate(place, [(u + a, v + b) for a, b in line], -thick, 0.06, edge, crease=62)
    inner = [(u + a * 0.86, v + middle + (b - middle) * 0.9) for a, b in line]
    wall.plate(place, inner, -0.05, 0.085, PLASTER, crease=62)


def stack(made, x, z, low, high, wide, deep, brick, cap, plain=False):
    """A chimney from `low`, inside the roof, to `high`, widening under its cap."""
    w, d = wide / 2, deep / 2
    made.box((x - w, low, z - d), (x + w, high if plain else high - 0.28, z + d), brick)
    if not plain:
        rings = [[Vector((x + a * (w + by), y, z + b * (d + by))) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, by in ((high - 0.3, 0.02), (high, 0.13))]
        made.loft(rings, cap, ends='#33302e')


def ridged(house, place, u, v, half, rise, back, colour, foot, out=0.0):
    """The little house behind a gable on the eaves, from its face back into the slope of the big roof: its eaves at
    `v`, its cheeks down to `foot`, which is inside that roof."""
    ring = [(u - half, v), (u, v + rise), (u + half, v), (u + half, foot), (u - half, foot)]
    house.loft([[place(a, b, d) for a, b in ring] for d in (out, -back)], colour)


class Roof:
    """A roof over walls `width` by `depth` with its ridge along X: gables at the ends, or with `hip`, the slope of
    its ends, hipped."""

    def __init__(self, width, depth, eave, ridge, over=0.35, ends=0.1, hip=None, thick=0.08, step=0.04):
        self.eave, self.ridge, self.thick, self.step = eave, ridge, thick, step
        self.run = depth / 2
        self.slant = math.hypot(self.run, ridge - eave)
        self.reach = self.slant * (self.run + over) / self.run
        self.half = width / 2 + (over if hip else ends)
        self.low = ridge - (ridge - eave) * (self.run + over) / self.run
        self.out = self.run + over
        self.set = (ridge - self.low) / math.tan(hip) if hip else 0.0
        self.hip = hip
        self.along = Vector((1, 0, 0))
        self.ways = [Vector((0, -(ridge - eave), side * self.run)) / self.slant for side in (-1, 1)]

    def at(self, z):
        """How high the top of the tiles is over the point `z` in front of the ridge."""
        return self.ridge - abs(z) * (self.ridge - self.eave) / self.run + (self.thick + self.step) * self.slant / self.run

    def lay(self, house, tones, courses, pieces, plain=False):
        start = Vector((-self.half, self.ridge, 0))
        trim = (lambda s: self.set * (1 - s / self.reach)) if self.hip else None
        for k, way in enumerate(self.ways):
            house.slope(start, self.along, way, 2 * self.half, self.reach, tones, courses, pieces, self.thick, self.step, UNDER, EDGE, k + 1, trim=trim)
        if self.hip:
            reach = (self.ridge - self.low) / math.sin(self.hip)
            for side in (-1, 1):
                house.slope(Vector((side * (self.half - self.set), self.ridge, -self.out)), Vector((0, 0, 1)),
                            Vector((side * math.cos(self.hip), -math.sin(self.hip), 0)), 2 * self.out, reach, tones, courses, 1, self.thick,
                            self.step, UNDER, EDGE, side + 5, trim=lambda s: self.out * (1 - s / reach))
                if plain:
                    continue
                for face in (-1, 1):
                    house.beam((side * (self.half + 0.02), self.low + 0.12, face * (self.out + 0.02)), (side * (self.half - self.set), self.ridge + 0.14, 0), 0.22, 0.07, tones[-1])
        if not plain:
            top = (self.thick + self.step * 0.3) * self.slant / self.run
            inset = self.set if self.hip else 0.0
            house.ridge_cap(dict(start=start + self.along * inset, along=self.along, down=self.ways, length=2 * (self.half - inset), top=top), tones[2 % len(tones)], wide=0.28)


def gutters(home, roof, zinc, x, foot=0.6):
    """Gutters along both eaves and a downpipe at the right end of the front and the left of the back."""
    for side in (-1, 1):
        z = side * (roof.out + 0.02)
        home.body.gutter((-roof.half, roof.low + 0.07, z), (roof.half, roof.low + 0.07, z), (0, 0, side), zinc)
        if side < 0:
            continue
        px, wall = side * x, side * (roof.run + 0.07)
        home.body.pipe([(px, roof.low + 0.02, z + side * 0.04), (px, roof.low - 0.35, wall), (px, foot, wall)], 0.05, zinc, 4)


def far_town(near, width, depth, base, eave, ridge, hip, roof, doors, plinth, extras=(), plaster=(), behind=(), levels=()):
    """The house from far away: `far.walls`, `far.roof` and `far`, coloured after the nodes `near`. `doors` are what of the front and the back is not
    plaster, as (the name of the wall, left, low, right, high, colour); each of `extras` adds to the one of its own colours,
    `plaster` to the walls and `behind` to the roof."""
    walls, tiles, rest = House(), House(), House()
    profile = [(base, depth / 2), (eave, depth / 2)] + ([] if hip else [(ridge, 0)])
    shell(walls, width, depth, profile, PLASTER, {}, levels, axis='x')
    for more in plaster:
        more(walls)
    roof.lay(tiles, [FAR_TILES], 1, 1, plain=True)
    for more in behind:
        more(tiles)
    rest.box((-width / 2 - 0.06, -1.0, -depth / 2 - 0.06), (width / 2 + 0.06, base, depth / 2 + 0.06), plinth)
    on = walls_of(width, depth)
    for name, left, low, right, high, colour in doors:
        rest.box((left, low, -0.05), (right, high, 0.02), colour, on[name])
    for extra in extras:
        extra(rest)
    made = [far_node(walls, 'far.walls'), far_node(tiles, 'far.roof'), far_node(rest, 'far')]
    seen_as(made, near, painted=made[:2])
    for node in made:
        for corner in node.data.attributes[SHADE].data:
            corner.value = max(corner.value, 0.35)
    return made


__all__ = ['Place', 'Roof', 'arched', 'far_town', 'gutters', 'hood', 'leaf', 'moulding', 'ridged', 'scroll_gable', 'scrolls', 'shopfront', 'stack']
