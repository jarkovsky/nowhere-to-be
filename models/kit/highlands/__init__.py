"""What the animals of the highlands share: the long hair of its horses and sheep, how their legs are paired, and how a
bird sits on a post and flies off it."""
import math

from mathutils import Vector
from mathutils.bvhtree import BVHTree

from kit.forms import Shape, at
from kit.swamp.birds import feathers, wing_pair


def lock(shape, root, middle, tip, wide, slot, thick=0.022, sides=4, along=(0, 1, 0)):
    """One lock of hair: flat, `wide` each way along the animal, hanging from `root` past `middle` to a point at `tip`."""
    sizes = [(wide * 0.8, thick), (wide, thick), (0.006, 0.006)]
    shape.tube([at(p[1], p[2], w, t, x=p[0]) for p, (w, t) in zip((root, middle, tip), sizes)],
               sides=sides, slot=slot, start='cone', end='point', side=along)


def left(spot):
    """The same place on the animal's left side."""
    return (-spot[0], spot[1], spot[2])


def joints(elbow, stifle, coats=False, **others):
    """Where the parts of a four-legged animal turn, and which legs are drawn as which, as `assemble` wants them."""
    copies = {'leg.fl': 'leg.fr', 'leg.rl': 'leg.rr'}
    if coats:
        copies.update({'leg.fl.coat': 'leg.fr.coat', 'leg.rl.coat': 'leg.rr.coat'})
    return dict(origins=dict({'leg.fr': elbow, 'leg.fl': left(elbow), 'leg.rr': stifle, 'leg.rl': left(stifle)}, **others), copies=copies)


class Perch:
    """A bird that sits with its body aslant, nose up by `lean` degrees about `centre`: its body, tail and wings are
    drawn level, as they lie in flight, and leaned back by this. The game takes the lean off again to fly it."""

    def __init__(self, lean, centre):
        self.lean, self.centre = lean, centre

    def shape(self, shape):
        return shape.turned(self.lean, 'X', self.centre)

    def spot(self, spot):
        turn, (_, cy, cz) = math.radians(self.lean), self.centre
        x, y, z = spot
        return (x, cy + (y - cy) * math.cos(turn) - (z - cz) * math.sin(turn), cz + (y - cy) * math.sin(turn) + (z - cz) * math.cos(turn))

    def wings(self, coarse, shoulder, wrist, tip, chord, slots, hand_slots, **how):
        """Both wings spread and where they turn: (shapes, origins, parents), as `assemble` takes them."""
        wing, hand = (self.shape(one) for one in wing_pair(coarse, shoulder, wrist, tip, chord, slots, hand_slots, **how))
        return {'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(), 'hand.r': hand, 'hand.l': Shape(coarse).add(hand).mirror_only()}

    def joints(self, shoulder, wrist, **others):
        s, w = self.spot(shoulder), self.spot(wrist)
        return dict(origins=dict({'wing.r': s, 'wing.l': left(s), 'hand.r': w, 'hand.l': left(w)}, **others), parents={'hand.r': 'wing.r', 'hand.l': 'wing.l'})


#: How the parts of a bird are shaded: each on its own, as they move a long way.
ALONE = {name: dict(reach=0.25, floor=False) for name in ('body', 'head', 'tail', 'fold', 'leg.r', 'leg.l', 'wing.r', 'wing.l', 'hand.r', 'hand.l')}


def flecks(shape, places, slot, high=0.008, sides=5):
    """Markings that lie on a coat: low flat studs, each `(point, wide, long)`, on whatever part of `shape` is nearest its
    point, `long` lying along the animal. For freckles and bars far smaller than the faces under them."""
    tree = BVHTree.FromPolygons(shape.points, shape.faces)
    for point, wide, long in places:
        at_, normal, _, _ = tree.find_nearest(Vector(point))
        ahead = Vector((0, 1, 0)) - normal * normal.y
        ahead = (ahead if ahead.length > 0.2 else Vector((0, 0, 1)) - normal * normal.z).normalized()
        across = ahead.cross(normal)
        base = len(shape.points)
        for k in range(sides):
            turn = 2 * math.pi * (k + 0.5) / sides + (point[1] * 9 if sides > 4 else 0)
            shape.points.append(at_ + across * wide * math.cos(turn) + ahead * long * math.sin(turn) - normal * high * 0.3)
        shape.points.append(at_ + normal * high)
        shape.faces += [tuple(base + k for k in reversed(range(sides)))] + [(base + k, base + (k + 1) % sides, base + sides) for k in range(sides)]
        shape.slots += [slot] * (sides + 1)
    return shape


def curtain(shape, rows, slot, thick=0.03):
    """Long hair hanging over a flank: a sheet between `rows` of points (out, along, up), the top row first and the hem
    last, whose pleats are in the points themselves."""
    sheet = feathers(Shape(), [[(y, z, x) for x, y, z in row] for row in rows], [slot] * (len(rows) - 1), thick=thick)
    sheet.points = [Vector((p.z, p.x, p.y)) for p in sheet.points]
    return shape.add(sheet)
