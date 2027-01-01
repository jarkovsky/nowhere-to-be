# The gorge's great dam from its crest down, as the blocks it was cast in: on the side of the reservoir the walkway along the
# road's edge and the upright face that goes down into the water; on the other the walkway, and the top of the sloping face
# until the hillside covers it; and beside the spillway, where nothing covers it, that face in one piece down to the river.
#
# Traced from the dam over Brno, of 1940, and its crest from that at Pastviny, of 1938 (see kit/damworks and damrail.py):
#   https://commons.wikimedia.org/wiki/File:Přehrada_Pastviny,_hráz.jpg
# What the photographs give:
#   - the edge of the crest is a slab a foot thick that stands a hand out over the face, paler than that
#   - the face is cast in lifts of 1.5 m, and an upright joint divides it every 10 m
#   - lime has run white down each of those joints, and here and there from under the slab
#   - on the water's side a dark band lies between the highest water and the lowest, and under it all is brown
#   - iron rungs go down that face into the water
#
#   lake.a, lake.b      a block of the crest on the side of the reservoir
#   lake.c              a `b` with iron rungs down it, for where there is water under them
#   valley.a, valley.b  a block of it on the side of the river, as far down as the hillside leaves it to be seen
#   face                the block beside the spillway, all of it, with the spillway on its left
#   far.<each>          the same from far off
#
# Each is about the middle of the dam's crest line, 156 m from the middle it is curved about: X along the crest, Y up from
# the top of the walkway, Z out of the face. Its ends are cut towards that middle, so that the next begins where it ends. Of
# the lime on a joint each block has its half: a long run at the left of an `a` and the right of a `b`, a short one at their
# other ends, so the two are laid turn about. In the file they stand side by side.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.damworks import ALGAE, CONCRETE, COPING, DAMP, JOINT, LIME, STEEL_DARK, WET, cast, lifts, ran, streak, swept  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402

#: The radius of the crest line, half the length of a block, the slope of the face on the side of the river, the walkway's inner edge.
RADIUS, HALF, BATTER, INNER = 156.0, 5.0, 0.72, 4.3
EDGE, SLAB, SHADE = 5.34, 0.3, -0.85
UPRIGHT, WATER, LOW = 5.05, -2.7, -1.75
LONG, SHORT = 3.6, 1.3
LAKE_FOOT, VALLEY_FOOT, FACE_FOOT = -8.7, -7.0, -28.3


def block(name, aside, hollow, face_at, foot, tones, salt, runs, more=None):
    """One block and its far shape, `aside` along X in the file. `hollow` is 1 where the face is on the inside of the curve;
    `face_at(y)` how far out the face is; `tones(y)` what it is painted there; `runs` the streaks on it."""
    def at(u, out, y):
        return Vector((aside + u * (RADIUS - hollow * out) / RADIUS, y, out))

    def on(u, y, proud):
        # Out of the slope as well as up it.
        return at(u, face_at(y) + proud * 1.2, y + proud * 0.5)

    for distant in (False, True):
        house = House()
        # The slab's shadow is a band of its own, as even at the ends of a block as at its middle: baked, it would show where
        # one block ends and the next begins.
        rows = [(-SLAB - 0.04, SHADE, False)] + ([(SHADE, foot, False)] if distant else lifts(SHADE, foot, 1.5 + SHADE))
        ring = [(INNER, 0.0), (EDGE, 0.0), (EDGE, -SLAB)] + [(face_at(low), low) for low in [rows[0][0]] + [row[1] for row in rows]] + [(INNER, foot if hollow < 0 else -6.0)]
        if distant:
            cuts = [y for y in ((LOW, WATER) if hollow < 0 else (-9.0, -18.0)) if foot < y]
            ring = ring[:5] + [(face_at(y), y) for y in cuts] + ring[5:]
        stations = [-HALF, 0.0, HALF] if distant else [-HALF, -HALF + 0.025, -HALF / 2, 0.0, HALF / 2, HALF - 0.025, HALF]

        def colour(i, k):
            if k == 0 or k == 1:
                return COPING
            if k == 2 or k >= len(ring) - 2:
                return JOINT
            y = (ring[k][1] + ring[k + 1][1]) / 2
            if k == 3:
                return toned(tones(y), 0.84)
            if distant:
                return toned(tones(y), 0.98)
            if rows[k - 3][2] or i in (0, len(stations) - 2):
                return toned(tones(y), 0.78)
            # The blocks of a lift: two to a length.
            return toned(tones(y), 0.95 + 0.1 * chance(k, i // 3, salt))

        swept(house, at, stations, ring, colour)
        if not distant:
            for u, top, long, wide, paint, half, n in runs:
                streak(house, on, ran(u, top, long, wide, n + salt * 7, half=half), paint, (0.01 if paint == DAMP else 0.022) + 0.003 * (n % 3))
            if more:
                more(house, at)
        else:
            # The widest of them, in fewer pieces.
            for u, top, long, wide, paint, half, n in runs:
                if wide > 0.34:
                    streak(house, on, ran(u, top, long, wide, n + salt * 7, steps=2, half=half), paint, 0.03 if paint == DAMP else 0.045)
        if distant:
            far_node(house, 'far.' + name, origin=(aside, 0, 0))
        else:
            house.node(name, origin=(aside, 0, 0))


def rungs(house, at):
    """The iron rungs down the face into the water."""
    for k in range(13):
        y = -0.5 - 0.3 * k
        ends = [at(1.7 + s * 0.22, UPRIGHT - 0.02, y) for s in (-1, 1)]
        outer = [at(1.7 + s * 0.22, UPRIGHT + 0.13, y) for s in (-1, 1)]
        house.pipe([ends[0], outer[0], outer[1], ends[1]], 0.016, STEEL_DARK, 4)


def lake_tone(y):
    return ALGAE if y < WATER - 0.1 else WET if y < LOW else CONCRETE[0]


def valley_tone(y):
    return CONCRETE[1]


def face_tone(y):
    return toned(CONCRETE[1], 1.0 - 0.1 * min(1, max(0, (-y - 6) / 20)))


def joints(left, right, top=-0.34):
    return [(-HALF, top, left, 0.5, LIME, 1, 1), (HALF, top, right, 0.5, LIME, -1, 2)]


def runs(paint, n, *each):
    """Streaks of one paint, each (where along the block, from what height, how long, how wide)."""
    return [(*one, paint, 0, n + k) for k, one in enumerate(each)]


start()
upright = lambda y: UPRIGHT  # noqa: E731
sloping = lambda y: 5.0 - BATTER * y  # noqa: E731
UNDER = -0.34
block('lake.a', 0, -1, upright, LAKE_FOOT, lake_tone, 1, joints(1.6, 0.9)
      + runs(DAMP, 3, (-2.6, UNDER, 1.3, 1.5), (2.3, UNDER, 1.35, 0.9)) + runs(LIME, 6, (-1.2, UNDER, 1.1, 0.22), (0.6, UNDER, 1.4, 0.3), (3.3, UNDER, 0.8, 0.2)))
for name, aside, more in (('lake.b', 12, None), ('lake.c', 64, rungs)):
    block(name, aside, -1, upright, LAKE_FOOT, lake_tone, 2, joints(0.9, 1.6)
          + runs(DAMP, 3, (-0.4, UNDER, 1.35, 1.8), (3.6, UNDER, 1.2, 0.8)) + runs(LIME, 6, (-3.0, UNDER, 1.4, 0.28), (0.3, UNDER, 0.7, 0.2)), more)
block('valley.a', 24, 1, sloping, VALLEY_FOOT, valley_tone, 3, joints(LONG, SHORT)
      + runs(DAMP, 3, (-2.8, UNDER, 4.1, 1.5), (1.9, -1.56, 4.4, 1.9)) + runs(LIME, 6, (-1.5, UNDER, 2.6, 0.26), (0.5, UNDER, 4.0, 0.32), (3.5, UNDER, 1.9, 0.22)))
block('valley.b', 36, 1, sloping, VALLEY_FOOT, valley_tone, 4, joints(SHORT, LONG)
      + runs(DAMP, 3, (-0.6, UNDER, 5.6, 2.1), (3.1, UNDER, 2.6, 1.0)) + runs(LIME, 6, (-3.4, UNDER, 3.1, 0.3), (1.2, -1.56, 3.6, 0.26)))
block('face', 50, 1, sloping, FACE_FOOT, face_tone, 5, joints(9.0, LONG)
      + runs(DAMP, 3, (-2.1, UNDER, 10.2, 1.7), (2.2, -4.56, 13.5, 2.0), (-2.9, -13.56, 12.0, 1.5), (0.7, -18.06, 9.0, 1.3))
      + runs(LIME, 8, (-3.9, -1.56, 5.9, 0.28), (-0.9, UNDER, 7.0, 0.36), (0.4, -3.06, 10.4, 0.26), (1.0, UNDER, 4.1, 0.3), (3.7, -6.06, 11.9, 0.34), (-1.7, -10.56, 9.0, 0.4),
             (2.5, -12.06, 7.5, 0.28), (-4.1, -15.06, 8.9, 0.3), (1.6, -19.56, 7.4, 0.32)))

export('landmark', __file__)
