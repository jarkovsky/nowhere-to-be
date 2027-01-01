# The portal crane that strides the slipway: the elder of the two great yellow cranes over the building dock in Belfast.
# Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/cranes): "gol6" (from before the slender leg, looking
# along the girder), "goliath2" (the upper trolley with its cab, from the other crane), "goliath3" and "goliath4" (the whole
# of it from the road) and "golplan" (a drawing of it to scale, beside a bridge).
#
# What was taken from them: a girder as one hollow box, broader at the top than at the bottom, with a rail along either edge of
# its top. At one end it is one with its leg, a box that tapers on its outer side and stands on a broad foot; at the other it
# rests on a round head with two platforms round it, and under that two round tubes go apart to the ground with a beam between
# their feet. On top a red trolley on eight wheels, its ropes down both sides of the girder and its cab hung from a crooked arm
# out to one side; a lower one, red too; and over the stout leg a small crane for mending the others. The seams where its
# plates were welded show as lines round it.
# The real one is 140 m from leg to leg and 70 m to the girder; this one is the game's, 44 m and 56 m.
#
# The front of the file is the end with the slender leg. Its origin is on the quay under the middle of the girder; its legs
# stand on two blocks of concrete 1.2 m high, which are its own.
#
#   trim       all that stands still
#   trolley    the upper trolley with its cab, from the girder's top; glow.cab its windows
#   block      the piece of a ship's bottom it carries, from where the ropes end, with the beam it hangs from
#   glow       the lamps under the girder
#   far        the plain one
#
# Blender -b --factory-startup -P models/portalcrane.py
import math
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import several  # noqa: E402

YELLOW, OCHRE, RED, MAROON = '#d3a32c', '#ba8b22', '#b23c2e', '#8b3026'
IRON, DARK, STEEL, GLASS, LAMP, CONCRETE, WHITE = '#4a4f52', '#2b3033', '#a3a9a6', '#5b6f79', '#fff3d0', '#a9a69c', '#e2ddd0'
PRIMER, GREY = '#9a6a52', '#7f8b8a'
SOFT = 180

#: The rails, the girder's ends, its underside and its top, and half its breadth at either.
RAIL, NORTH, SOUTH, UNDER, OVER = 22.0, 26.5, -26.8, 56.0, 63.0
NARROW, BROAD = 2.6, 3.3
#: The top of the concrete, how far along the rail the feet stand, and the head of the slender leg.
BASE, FEET, HEAD = 1.2, 8.0, 53.6
#: How far to either side of the girder's middle the ropes hang.
ROPES = 3.95


def railed(ends, wide, posts=4, high=1.05, sides=(-1, 1), floor=True):
    """A walkway from one place to another with a rail along both its sides, or one: 1 is to the right for whoever walks there."""
    a, b = (Vector(p) for p in ends)
    out = (b - a).normalized().cross(Vector((0, 0, 1))) * (wide / 2 - 0.05)
    solid = bar(a, b, wide, 0.12, STEEL) if floor else None
    for s in sides:
        pieces = [bar(a.lerp(b, (k + 0.02) / (posts - 0.96)) + out * s, a.lerp(b, (k + 0.02) / (posts - 0.96)) + out * s + Vector((0, 0, high)), 0.08, 0.08, STEEL, up=(0, 1, 0)) for k in range(posts)]
        pieces += [bar(a + out * s + Vector((0, 0, up)), b + out * s + Vector((0, 0, up)), 0.07, 0.07, STEEL) for up in (0.55, high)]
        for one in pieces:
            solid = join(solid, one) if solid else one
    return solid


def ring(radius, z, about, high, colour, sides=10):
    """A platform round the head of a leg, and the rail round it."""
    solid = move(lathe([(0, 0), (radius, 0), (radius, 0.14), (0, 0.14)], sides, colour, axis=2), (*about, z))
    points = [Vector((about[0] + math.cos(2 * math.pi * k / 8) * radius * 0.96, about[1] + math.sin(2 * math.pi * k / 8) * radius * 0.96, z)) for k in range(8)]
    for k, p in enumerate(points):
        q = points[(k + 1) % 8]
        join(solid, bar(p, p + Vector((0, 0, high)), 0.07, 0.07, STEEL, up=(0, 1, 0)))
        join(solid, bar(p + Vector((0, 0, high)), q + Vector((0, 0, high)), 0.07, 0.07, STEEL))
    return solid


def girder(m):
    section = [(-NARROW, UNDER), (NARROW, UNDER), (BROAD, OVER), (-BROAD, OVER)]
    m.add('trim', prism(section, SOUTH, NORTH, YELLOW, FRONT), 30)
    # The rails along its top, and a pale strip of walkway between them.
    for s in (-1, 1):
        m.add('trim', box((0.5, NORTH - SOUTH - 0.6, 0.3), (s * 2.7, (NORTH + SOUTH) / 2, OVER + 0.14), IRON), 40)
    if m.far:
        return
    # Where its plates meet: a low rib all round, a shade darker.
    for k in range(7):
        y = -18.6 + 6.3 * k
        grown = [(-NARROW - 0.05, UNDER - 0.05), (NARROW + 0.05, UNDER - 0.05), (BROAD + 0.05, OVER + 0.02), (-BROAD - 0.05, OVER + 0.02)]
        m.add('trim', prism(grown, y - 0.09, y + 0.09, OCHRE, FRONT), 30, casts=False)
    for s in (-1, 1):
        lean = (BROAD - NARROW) / (OVER - UNDER)
        x = s * (NARROW + lean * 3.4)
        m.add('trim', bar((x, SOUTH + 0.5, UNDER + 3.4), (x, NORTH - 0.5, UNDER + 3.4), 0.14, 0.14, OCHRE), SOFT, casts=False)
        m.add('trim', railed([(s * (BROAD - 0.05), SOUTH + 0.3, OVER), (s * (BROAD - 0.05), NORTH - 0.3, OVER)], 0.2, posts=12, sides=(s,), floor=False), SOFT, casts=False)
    for y, x0 in ((NORTH - 0.1, 1), (SOUTH + 0.1, -1)):
        m.add('trim', railed([(-BROAD * x0, y, OVER), (BROAD * x0, y, OVER)], 0.2, posts=4, sides=(-1,), floor=False), SOFT, casts=False)
    # A mast at the slender end, and the lamps under it.
    m.add('trim', bar((1.6, NORTH - 1.0, OVER), (1.6, NORTH - 1.0, OVER + 6.5), 0.16, 0.16, STEEL, up=(0, 1, 0)), 40, casts=False)
    m.add('trim', box((0.4, 0.4, 0.5), (1.6, NORTH - 1.0, OVER + 6.7), RED), 40, casts=False)
    for y in (16.0, 0.0, -15.0):
        for s in (-1, 1):
            m.add('trim', box((0.9, 0.9, 0.4), (s * 1.8, y, UNDER - 0.16), DARK), 40, casts=False)
            m.add('glow', box((0.72, 0.72, 0.12), (s * 1.8, y, UNDER - 0.4), LAMP), SOFT, casts=False)


def trucks(m, x, y, colour):
    """What a foot stands on: two trucks on the rail, each on two wheels, under a short beam."""
    m.add('trim', box((5.4, 1.3, 0.7), (x, y, BASE + 1.55), colour), 40)
    for s in (-1, 1):
        m.add('trim', prism([(x + s * 1.4 - 1.2, BASE + 0.5), (x + s * 1.4 + 1.2, BASE + 0.5), (x + s * 1.4 + 1.2, BASE + 0.9), (x + s * 1.4 + 0.5, BASE + 1.4), (x + s * 1.4 - 0.5, BASE + 1.4), (x + s * 1.4 - 1.2, BASE + 0.9)], y - 0.5, y + 0.5, colour, FRONT), 40)


def legs(m):
    few = m.far
    # The stout one: a box whose outer side tapers, one with the girder, on a broad foot.
    wide, neck = 1.95, UNDER - 4.2
    front, back, foot = -19.8, SOUTH, -23.5
    at = lambda z: back + (foot - back) * (OVER - z) / (OVER - 4.6)  # noqa: E731
    rings = [[(-w, at(z), z), (w, at(z), z), (w, f, z), (-w, f, z)] for z, w, f in ((4.6, wide * 0.92, -20.5), (neck, wide, front - 0.2), (UNDER + 0.6, NARROW - 0.02, front + 1.2))]
    m.add('trim', sweep([[Vector(p) for p in r] for r in rings], YELLOW), 30)
    m.add('trim', prism([(-9.6, 2.9), (9.6, 2.9), (9.6, 3.9), (4.0, 6.4), (-4.0, 6.4), (-9.6, 3.9)], -RAIL - 1.1, -RAIL + 1.1, YELLOW, FRONT), 40)
    # The slender one: a head on a ball, and two round tubes with a beam between their feet.
    sides = 5 if few else 10
    m.add('trim', move(lathe([(0, 0), (1.5, 0), (1.5, 1.4), (1.15, 1.5), (1.15, UNDER + 0.1 - HEAD), (0, UNDER + 0.1 - HEAD)], sides, YELLOW, axis=2), (0, RAIL, HEAD)), 40)
    for s in (-1, 1):
        m.add('trim', pipe([(s * 0.75, RAIL, HEAD + 0.5), (s * (FEET - 0.1), RAIL, 4.0)], 1.0, YELLOW, sides), 40)
        m.add('trim', prism([(s * FEET - 1.0, 2.9), (s * FEET + 1.0, 2.9), (s * FEET + 1.15, 4.4), (s * FEET - 1.15, 4.4)], RAIL - 1.05, RAIL + 1.05, YELLOW, FRONT), 40)
        for y, colour in ((RAIL, MAROON), (-RAIL, IRON)):
            trucks(m, s * FEET, y, colour)
    m.add('trim', box((2 * FEET, 0.9, 1.0), (0, RAIL, 4.5), YELLOW), 40)
    if few:
        return
    wheels = [(s * FEET + a, y, BASE + 0.42) for s in (-1, 1) for y in (-RAIL, RAIL) for a in (-2.1, -0.7, 0.7, 2.1)]
    several(m, 'wheel', lambda k: k.add('trim', lathe([(0, -0.2), (0.4, -0.2), (0.4, 0.2), (0, 0.2)], 8, DARK, axis=1), 50, casts=False), wheels)
    m.add('trim', ring(2.6, HEAD - 0.2, (0, RAIL), 1.0, IRON), SOFT, casts=False)
    m.add('trim', ring(2.3, HEAD + 1.5, (0, RAIL), 0.9, IRON), SOFT, casts=False)
    # Where the tubes' lengths were welded together.
    for s in (-1, 1):
        a, b = Vector((s * 0.75, RAIL, HEAD + 0.5)), Vector((s * (FEET - 0.1), RAIL, 4.0))
        for k in range(1, 7):
            p, way = a.lerp(b, k / 7), (b - a).normalized()
            m.add('trim', pipe([p - way * 0.09, p + way * 0.09], 1.05, OCHRE, 10), 60, casts=False)
    # And the stout one's, the ladder up its back in its cage, with three landings, and the door at its foot.
    for z in (12.5, 21.0, 29.5, 38.0, 46.5):
        w = wide * (0.92 + 0.08 * (z - 4.6) / (neck - 4.6)) + 0.05
        f = -20.5 + (front - 0.2 + 20.5) * (z - 4.6) / (neck - 4.6) + 0.05
        m.add('trim', prism([(-w, at(z) - 0.05), (w, at(z) - 0.05), (w, f), (-w, f)], z - 0.09, z + 0.09, OCHRE, ABOVE), 40, casts=False)
    stairs(m, wide)


def stairs(m, wide):
    """The stairs up the side of the stout leg, back and forth."""
    x, flights, low, high = wide + 0.75, 9, 6.6, UNDER - 1.2
    rise = (high - low) / flights
    y = -21.6

    def flight(k):
        a, b = Vector((0, -1.3, 0)), Vector((0, 1.3, rise))
        k.add('trim', bar(a, b, 0.8, 0.14, STEEL), SOFT, casts=False)
        for s in (-1, 1):
            k.add('trim', bar(a + Vector((s * 0.4, 0, 1.0)), b + Vector((s * 0.4, 0, 1.0)), 0.06, 0.06, STEEL), SOFT, casts=False)
        k.add('trim', box((1.5, 0.8, 0.12), (-0.3, 1.6, rise), STEEL), SOFT, casts=False)

    several(m, 'flight', flight, [((x, y, low + rise * k), (0, 0, 0)) if k % 2 == 0 else ((x + 0.02, y, low + rise * k), (0, 0, 180)) for k in range(flights)])
    for dy in (-1.95, 1.95):
        m.add('trim', bar((x + 0.45, y + dy, low - 0.3), (x + 0.45, y + dy, high + 0.8), 0.14, 0.14, OCHRE, up=(0, 1, 0)), SOFT, casts=False)


def aloft(m):
    """The lower trolley at rest near the stout leg, and the small crane over that leg."""
    y = -14.0
    m.add('trim', box((5.2, 5.4, 1.7), (0, y, OVER + 1.5), RED), 40)
    m.add('trim', box((6.0, 6.2, 0.4), (0, y, OVER + 0.55), MAROON), 40)
    post = -24.2
    m.add('trim', move(lathe([(0, 0), (0.75, 0), (0.5, 5.6), (0, 5.6)], 5 if m.far else 8, YELLOW, axis=2), (0, post, OVER)), 40)
    m.add('trim', prism([(post - 3.0, 5.4), (post + 2.0, 5.4), (post + 9.4, 6.2), (post + 9.4, 6.9), (post - 3.0, 6.9)], -0.55, 0.55, RED, SIDE, (0, 0, OVER)), 40)
    if m.far:
        return
    m.add('trim', box((1.6, 1.4, 1.3), (0, post - 2.3, OVER + 7.5), MAROON), 40)
    m.add('trim', railed([(-0.05, post - 1.4, OVER + 6.9), (-0.05, post + 9.2, OVER + 6.9)], 1.3, posts=5, floor=False), SOFT, casts=False)
    m.add('trim', bar((0, post + 8.9, OVER + 6.3), (0, post + 8.9, OVER + 3.6), 0.07, 0.07, DARK, up=(0, 1, 0)), SOFT, casts=False)
    m.add('trim', box((0.3, 0.3, 0.5), (0, post + 8.9, OVER + 3.5), RED), 40, casts=False)
    for s in (-1, 1):
        m.add('trim', box((0.14, 1.3, 1.0), (s * 2.6, y + 1.2, OVER + 1.5), MAROON), 40, casts=False)


def blocks(m):
    """The concrete the legs stand on, out to the kerbs, with the rail let into its top and a yellow edge to the quay."""
    for y0, y1, rail in ((18.25, 31.5, RAIL), (-27.25, -18.25, -RAIL)):
        solid = box((28.6, y1 - y0, BASE + 0.4), (3.3, (y0 + y1) / 2, (BASE - 0.4) / 2), CONCRETE)
        m.add('trim', solid if m.far else soften(solid, 0.06, 1), 40)
        m.add('trim', box((28.2, 0.24, 0.16), (3.3, rail, BASE + 0.05), IRON), 40, casts=False)
        if not m.far:
            inner = y0 if rail > 0 else y1
            s = -1 if rail > 0 else 1
            for k in range(8):
                m.add('trim', box((1.75, 0.05, 0.32), (-9.2 + 3.57 * k, inner + s * 0.012, BASE - 0.3), YELLOW), SOFT, casts=False)


def trolley(m):
    """The upper trolley: a red house on eight wheels, its ropes' sheaves out over both sides of the girder, its cab on a crooked arm."""
    if m.far:
        return
    solid = None
    for s in (-1, 1):
        for y in (-2.5, 2.5):
            one = box((1.1, 2.6, 1.0), (s * 2.7, y, 0.85), RED)
            solid = join(solid, one) if solid else one
            for a in (-0.7, 0.7):
                join(solid, move(lathe([(0, -0.2), (0.42, -0.2), (0.42, 0.2), (0, 0.2)], 8, DARK, axis=0), (s * 2.7, y + a, 0.7)))
            join(solid, bar((s * 2.7, y, 1.2), (s * 2.5, y * 0.8, 2.6), 0.9, 0.9, YELLOW))
        for y in (-1.0, 1.0):
            join(solid, move(lathe([(0, -0.18), (0.75, -0.18), (0.75, 0.18), (0, 0.18)], 9, IRON, axis=0), (s * ROPES, y, 1.9)))
        join(solid, box((0.5, 2.8, 0.5), (s * ROPES, 0, 2.55), YELLOW))
    join(solid, prism([(-4.2, 2.5), (4.2, 2.5), (4.6, 3.2), (-4.6, 3.2)], -3.9, 3.9, YELLOW, FRONT))
    join(solid, soften(box((8.6, 7.4, 2.7), (0, 0, 4.5), RED), 0.1, 1))
    for y in (-2.5, 0.0, 2.5):
        for s in (-1, 1):
            join(solid, box((0.12, 0.16, 2.5), (s * 4.3, y, 4.5), MAROON))
    for s in (-1, 1):
        join(solid, railed([(s * 4.2, -3.6, 5.85), (s * 4.2, 3.6, 5.85)], 0.2, posts=4, sides=(s,), floor=False))
    join(solid, box((2.2, 2.0, 0.8), (-1.2, 1.0, 6.2), MAROON))
    # The arm out and down beside the girder, and the cab at its end.
    join(solid, bar((4.0, -2.8, 2.9), (6.6, -2.8, -4.4), 0.8, 1.0, YELLOW, up=(0, 1, 0)))
    join(solid, bar((6.3, -2.8, -4.2), (8.4, -2.8, -4.5), 0.9, 1.1, YELLOW))
    join(solid, soften(box((2.0, 2.2, 2.1), (8.3, -2.8, -6.0), RED), 0.08, 1))
    m.stand('trolley', solid, (0, 9.0, OVER), 50)
    glass = box((1.7, 2.34, 1.0), (8.3, -2.8, -5.8), GLASS)
    join(glass, box((2.14, 1.9, 1.0), (8.3, -2.8, -5.8), GLASS))
    m.stand('glow.cab', glass, (0, 9.0, OVER), 40)


def block(m):
    """The piece of a ship it carries: seven metres of her double bottom, the frames standing open at its ends; and over it the
    beam and the slings. From where the ropes end: the top of the steel is a metre under that, its bottom six."""
    if m.far:
        return
    half, deep = 3.5, 2.9
    solid = None
    # Its top and its bottom, its two sides with the turn of the bilge, and the webs between.
    pieces = [box((2 * half, 2 * deep, 0.14), (0, 0, -1.1), GREY), box((2 * half - 1.2, 2 * deep, 0.14), (0.6, 0, -5.9), PRIMER),
              box((0.14, 2 * deep, 4.9), (half - 0.07, 0, -3.5), PRIMER), box((0.14, 2 * deep, 3.5), (-half + 0.07, 0, -2.8), PRIMER),
              bar((-half + 0.07, 0, -4.5), (-half + 1.35, 0, -5.9), 2 * deep, 0.14, PRIMER, up=(0, 1, 0))]
    pieces[-1] = prism([(-half, -4.55), (-half + 1.25, -5.97), (-half + 1.35, -5.85), (-half + 0.14, -4.5)], -deep, deep, PRIMER, FRONT)
    for y in (-deep + 0.12, -1.0, 1.0, deep - 0.12):
        pieces.append(prism([(-half + 0.1, -1.15), (half - 0.1, -1.15), (half - 0.1, -5.85), (-half + 1.3, -5.85), (-half + 0.1, -4.5)], y - 0.05, y + 0.05, PRIMER if abs(y) > 2 else GREY, FRONT))
    for y in (-1, 1):
        # Holes to creep through, and stiffeners, on the web that is seen from either end.
        for x in (-1.9, 0.1, 2.1):
            pieces.append(box((0.8, 0.06, 1.3), (x, y * (deep - 0.06), -3.6), DARK))
        for x in (-2.9, -0.9, 1.1, 3.0):
            pieces.append(box((0.09, 0.22, 4.3), (x, y * (deep - 0.02), -3.4), GREY))
    # The beam with an eye at either end, and the slings down to the steel.
    pieces.append(box((8.36, 0.6, 0.8), (0, 0, 0.1), YELLOW))
    for s in (-1, 1):
        pieces.append(box((0.5, 1.0, 1.2), (s * ROPES, 0, 0.35), IRON))
        for y in (-2.2, 2.2):
            pieces.append(bar((s * 2.6, 0, -0.25), (s * 2.9, y, -1.05), 0.09, 0.09, DARK))
            pieces.append(box((0.5, 0.14, 0.34), (s * 2.9, y, -0.95), IRON))
    for one in pieces:
        solid = join(solid, one) if solid else one
    m.stand('block', solid, (0, 26.6, BASE + 6.0), 40)


def build(m):
    if m.far:
        near = m.add
        m.add = lambda part, solid, sharper=40, casts=True: near(part, solid, 91 if sharper < 91 else sharper, casts)
    girder(m)
    legs(m)
    aloft(m)
    blocks(m)
    trolley(m)
    block(m)


make('machine', build, __file__, paintable=False)
