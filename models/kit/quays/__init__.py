"""What the halls on the harbour's quays and the things that stand about them are made with, on top of the House of
kit/house: corrugated iron, gates of iron braced crosswise, and a kit's pieces, each standing apart in the file about an
origin of its own, with its far shape.

A kit's piece is drawn on a House in its own frame (X to the right, Y up, Z to the front), as if it stood at 0: `Kit.piece`
moves it to its place in the file.
"""
import math

from mathutils import Vector

from ..far import far_node, seen_as
from ..house import TO_MODEL, House, toned
from ..surface import SHADE
from ..works.base import bake_shade, darken_low

IRON = '#3a3d3e'


def corrugated(house, place, us, low, high, colour, waves, deep=0.05, back=0.06, crease=20):
    """Corrugated iron on `place` from us[0] to us[1], in `waves` waves that stand `deep` out of it, from the height `low` to
    `high`; each can be a function of how far along it is. A closed sheet, `back` thick behind its waves."""
    lower, upper = (h if callable(h) else (lambda u, h=h: h) for h in (low, high))
    steps = waves * 2
    line = [(us[0] + (us[1] - us[0]) * k / steps, deep if k % 2 else 0.0) for k in range(steps + 1)]
    ring = line + [(us[1], -back), (us[0], -back)]
    return house.loft([[place(u, h(u), d) for u, d in ring] for h in (lower, upper)], colour, crease)


def leaves(house, place, u0, v0, u1, v1, colour, iron=IRON, count=2, waves=5, deep=-0.05, lock=True):
    """A gate of `count` leaves of corrugated iron side by side, each in a frame of flat iron with two braces across it, set
    `deep` out of the wall, and, with `lock`, one where the middle two meet, or at the left of a single leaf."""
    wide = (u1 - u0) / count
    for k in range(count):
        a, b = u0 + wide * k + 0.02, u0 + wide * (k + 1) - 0.02
        corrugated(house, place, (a + 0.04, b - 0.04), v0 + 0.03, v1 - 0.03, colour, waves, 0.035, 0.02)
        at = place.moved(0, 0, deep)
        for ends in (((a + 0.04, v0), (a + 0.04, v1)), ((b - 0.04, v0), (b - 0.04, v1)), ((a, v0 + 0.05), (b, v0 + 0.05)), ((a, v1 - 0.05), (b, v1 - 0.05))):
            house.bar(at(*ends[0], -deep + 0.03), at(*ends[1], -deep + 0.03), place.out, 0.09, 0.03, iron)
        for (p, q), lift in ((((a + 0.05, v0 + 0.06), (b - 0.05, v1 - 0.06)), 0.032), (((a + 0.05, v1 - 0.06), (b - 0.05, v0 + 0.06)), 0.036)):
            house.bar(at(*p, -deep + lift), at(*q, -deep + lift), place.out, 0.07, 0.025, iron)
    if not lock:
        return
    middle = u0 + wide * (count // 2)
    house.box((middle - 0.05, v0 + (v1 - v0) * 0.42, 0.03), (middle + 0.05, v0 + (v1 - v0) * 0.42 + 0.12, 0.085), toned(iron, 1.7), place, soft=True)


#: How far apart two faces that lay in one plane are set, and how near to each other counts as in one plane.
HAIR, FLUSH = 0.0032, 0.0025


def apart(house):
    """Sets what ends in one plane a hair apart: where faces of several solids lie over each other in a plane across one of the
    axes, as at the cut end of a length of wall, the largest stays and each of the others is drawn in by a step of its own.
    Left as they are, two of them in different colours or shades would flicker."""
    shape = house.shape
    shape.normal_update()
    shape.verts.index_update()
    solid, count = {}, 0
    for vert in shape.verts:
        if vert in solid:
            continue
        todo = [vert]
        solid[vert] = count
        while todo:
            for edge in todo.pop().link_edges:
                for other in edge.verts:
                    if other not in solid:
                        solid[other] = count
                        todo.append(other)
        count += 1
    for axis in range(3):
        u, v = [a for a in range(3) if a != axis]
        for way in (-1, 1):
            flat = sorted((f for f in shape.faces if f.normal[axis] * way > 0.9995), key=lambda f: f.calc_center_median()[axis])
            planes = []
            for face in flat:
                level = face.calc_center_median()[axis]
                if planes and level - planes[-1][0] < FLUSH:
                    planes[-1][1].append(face)
                else:
                    planes.append((level, [face]))
            for level, faces in planes:
                each = {}
                for face in faces:
                    each.setdefault(solid[face.verts[0]], []).append(face)
                if len(each) < 2:
                    continue
                laid = []
                for _, mine in sorted(each.items(), key=lambda item: -sum(f.calc_area() for f in item[1])):
                    points = [vert.co for face in mine for vert in face.verts]
                    box = [f(p[a] for p in points) for a in (u, v) for f in (min, max)]
                    taken = {step for step, other in laid if box[0] < other[1] and other[0] < box[1] and box[2] < other[3] and other[2] < box[3]}
                    step = next(k for k in range(len(laid) + 1) if k not in taken)
                    laid.append((step, box))
                    if step:
                        for vert in {vert for face in mine for vert in face.verts}:
                            vert.co[axis] = level - way * step * HAIR


class Kit:
    """Pieces that stand side by side in one file. `piece(name, near, far, at)` draws one: `near` and `far` are functions that
    draw on the House they are given, in the piece's own frame; `at` is where it stands along the file's X."""

    def __init__(self):
        self.made = []

    def piece(self, name, near, far, at, painted=False, reach=0.9, darkest=0.5, low=None, hollow=0.6):
        node = self._node(name, near, at, lambda house, label, origin: house.node(label, origin))
        plain = self._node('far.' + name, far, at, lambda house, label, origin: far_node(house, label, origin=origin)) if far else None
        self.made.append((node, plain, painted, reach, darkest, low, hollow))
        return node

    def _node(self, name, draw, at, make):
        house = House()
        draw(house)
        apart(house)
        shift = TO_MODEL @ Vector((at, 0, 0))
        for vert in house.shape.verts:
            vert.co += shift
        return make(house, name, (at, 0, 0))

    def shaded(self):
        """Bakes the shade of every piece, and colours the far ones after the near."""
        for node, plain, painted, reach, darkest, low, hollow in self.made:
            bake_shade([node], reach=reach, darkest=darkest)
            if low:
                darken_low(node, *low)
            if plain:
                seen_as([plain], [node], painted=[plain] if painted else (), hollow=hollow)
            for each in (node, plain):
                if each:
                    for corner in each.data.attributes[SHADE].data:
                        corner.value = max(corner.value, 0.3)


# --- Brick ------------------------------------------------------------------------------------------------------------------------

def bricks(house, place, count, span, holes, tones, salt=0, size=(0.5, 0.16), proud=0.012):
    """Single stretches of brick in other tones than the wall's, strewn over it: `span` is (left, foot, right, head) of the
    wall, the head a height or a function of how far along; none comes near a hole (left, foot, right, head)."""
    from ..house import chance
    u0, v0, u1, v1 = span
    head = v1 if callable(v1) else (lambda u: v1)
    laid = tries = 0
    while laid < count and tries < count * 6:
        tries += 1
        wide = size[0] * (0.7 + 0.6 * chance(tries, salt, 3))
        u = u0 + 0.1 + (u1 - u0 - wide - 0.2) * chance(tries, salt, 1)
        top = min(head(u), head(u + wide)) - size[1] - 0.15
        v = v0 + 0.1 + size[1] * int((top - v0 - 0.1) * chance(tries, salt, 2) / size[1])
        if any(u < c + 0.12 and u + wide > a - 0.12 and v < d + 0.15 and v + size[1] > b - 0.15 for a, b, c, d in holes):
            continue
        # Each on a row of its own depth, so that no two of them share a plane.
        house.box((u, v, -0.02), (u + wide, v + size[1], proud + 0.0006 * laid), tones[laid % len(tones)], place, soft=True)
        laid += 1


def arch_over(house, place, u, v, width, arch, colour, border=0.08, high=0.26, proud=0.035, steps=4):
    """A flat arch of bricks set on end over an opening whose sides end at `v` and whose head rises by `arch`."""
    w = width / 2 + border
    rise = arch
    radius = (w * w + rise * rise) / (2 * rise)
    half = math.asin(min(w / radius, 1.0))
    centre = v + border + rise - radius
    rings = []
    for k in range(steps + 1):
        t = half * 1.12 * (2 * k / steps - 1)
        rings.append([place(u + math.sin(t) * r, centre + math.cos(t) * r, d) for r, d in ((radius - 0.005, -0.02), (radius - 0.005, proud), (radius + high, proud), (radius + high, -0.02))])
    house.loft(rings, colour, 180)
