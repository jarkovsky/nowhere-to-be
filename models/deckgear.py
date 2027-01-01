# What stands on the deck and hangs at the side of the two ships at the container quay: the hatches and the cranes of the one
# that carries its cargo loose, the gangways down to the quay, and the ladder for the pilot. Photographs (Wikimedia Commons, kept
# while it was drawn in .probe/refs/yard): "lisa119" (a gangway from its foot on the quay, 2016) and "lisa892" (the same from
# the water's side, with the platform at its head); "antonia" (a ship that carries grain and ore, at a quay, for her cranes) and
# "ele2" (the deck of another from her bridge, for the hatches).
#
# What was taken from them:
#   the gangway   two channels of aluminium with round-nosed treads between them that lie in their line, a roller across its
#                 foot; posts on both sides that lean out a little, a rope through their heads that sags from one to the next,
#                 and a black net from the treads up to it; at its head a small platform with a rail, hung on the ship's side
#   the hatches   a coaming taller than a man, with a bracket every two steps, and two covers that roll apart to the sides on a
#                 rail, each with its ribs on top and its wheels beside
#   the cranes    cream: a round post that widens to the ring the crane turns on; on it a tall house with the driver's cab out at
#                 its front corner, a frame for the sheaves on top, and the jib, two long boxes that draw together to its tip
#
# A kit, its pieces side by side along X, each at home in its own frame with its foot at 0:
#   hatch     a hatch with its cover, 17 m across the ship and 9.9 m along it
#   crane     a crane, its jib up and out over the front
#   gangway   the gangway, flat on the ground from its foot at 0 to its head 9.7 m in front of it: the game tilts it
#   landing   the platform at its head, its floor at 0, the ship behind it
#   ladder    the pilot's ladder, hanging from 0 with the ship's side behind it
#
# X to the right, Y up, Z to the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import LAMP, PANES, Place, toned  # noqa: E402
from kit.quays import Kit  # noqa: E402

WHITE, SHADE, YELLOW, OCHRE = '#e6e2d6', '#cfcbbf', '#cf9a34', '#b4842a'
RED, COVER, RIB, DARK, IRON = '#7f4f3f', '#5f7f68', '#547160', '#2f3437', '#565c5f'
ALLOY, TREAD, NET, ROPE = '#a9aeae', '#868c8c', '#35393a', '#cbbf9f'
CREAM, SAND = '#dccb9c', '#c6b584'
WOOD, SPREAD = '#b48a52', '#c8642f'

front = Place((0, 0, 0), (1, 0, 0))

# --- The hatch --------------------------------------------------------------------------------------------------------------------

ACROSS, ALONG, COAMING, LID = 8.5, 4.8, 2.15, 2.75


def coaming(house):
    for s in (-1, 1):
        house.box((-ACROSS, 0.0, min(s * ALONG, s * (ALONG - 0.25))), (ACROSS, COAMING, max(s * ALONG, s * (ALONG - 0.25))), RED)
        house.box((min(s * ACROSS, s * (ACROSS - 0.25)), 0.0, -ALONG + 0.25), (max(s * ACROSS, s * (ACROSS - 0.25)), COAMING, ALONG - 0.25), RED)


def hatch(house):
    coaming(house)
    # The brackets round it, and the flat bar along its top that the covers' wheels run on.
    for s in (-1, 1):
        for k in range(8):
            x = -7.7 + 2.2 * k
            house.solid(wedge((x - 0.05, x + 0.05), s * ALONG, s * 0.42, 0), 30)
        for k in range(4):
            z = -3.6 + 2.4 * k
            house.solid(wedge((z - 0.05, z + 0.05), s * ACROSS, s * 0.42, 2), 30)
        house.box((-ACROSS - 2.2, COAMING - 0.16, s * (ALONG + 0.16) - 0.16), (ACROSS + 2.2, COAMING, s * (ALONG + 0.16) + 0.16), toned(RED, 1.12))
    # The two covers: each a shallow box with ribs along the ship on it, a dark seam where they meet, wheels at their corners.
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.04, s * (ACROSS + 0.14)))
        house.box((x0, COAMING + 0.05, -ALONG - 0.1), (x1, LID, ALONG + 0.1), COVER, bevel=0.06, top=toned(COVER, 1.08))
        for k in range(5):
            x = s * (0.95 + 1.68 * k)
            house.box((x - 0.14, LID - 0.02, -ALONG + 0.1), (x + 0.14, LID + 0.15, ALONG - 0.1), RIB)
        for z in (-1, 1):
            for k in (0.9, 7.6):
                house.box((s * k - 0.24, COAMING + 0.01, z * (ALONG + 0.16) - 0.12), (s * k + 0.24, COAMING + 0.42, z * (ALONG + 0.16) + 0.12), DARK)
        # The chain that hauls it, in a box at the ship's side, and a small hatch on top for a man.
        house.box((s * (ACROSS + 1.9) - 0.3, 0.0, -0.5), (s * (ACROSS + 1.9) + 0.3, 0.9, 0.5), SHADE)
    house.box((3.4, LID, 3.0), (4.1, LID + 0.42, 3.7), toned(COVER, 1.15))


def wedge(along, face, out, axis):
    """A bracket against the coaming's side: broad at the deck, nothing at the top."""
    def at(a, o, v):
        return (a, v, face + o) if axis == 0 else (face + o, v, a)
    a, b = along
    low, high = [[at(t, 0.0, 0.0), at(t, out, 0.0), at(t, out * 0.35, COAMING - 0.3), at(t, 0.0, COAMING - 0.1)] for t in (a, b)]
    faces = [(list(reversed(low)), RED), (high, RED)]
    for k in range(4):
        j = (k + 1) % 4
        faces.append(([low[k], low[j], high[j], high[k]], RED))
    if (out > 0) == (axis == 0):
        faces = [(list(reversed(points)), colour) for points, colour in faces]
    return faces


def hatch_far(house):
    house.box((-ACROSS, 0.0, -ALONG), (ACROSS, COAMING, ALONG), RED)
    house.box((-ACROSS - 0.14, COAMING, -ALONG - 0.1), (ACROSS + 0.14, LID + 0.08, ALONG + 0.1), COVER)
    for s in (-1, 1):
        house.box((-ACROSS - 2.2, COAMING - 0.16, s * (ALONG + 0.16) - 0.16), (ACROSS + 2.2, COAMING, s * (ALONG + 0.16) + 0.16), RED)
        house.box((s * (ACROSS + 1.9) - 0.3, 0.0, -0.5), (s * (ACROSS + 1.9) + 0.3, 0.9, 0.5), SHADE)


# --- The crane --------------------------------------------------------------------------------------------------------------------

#: The ring it turns on, the house on that, the jib's hinge and its tip, and the head of the frame for the sheaves.
RING, ROOM, HINGE, TIP, MAST = 7.6, 11.9, (1.15, 8.9, 1.75), (0.5, 19.6, 13.2), (0.75, 14.6, -1.5)


def post(house, sides):
    house.lathe((0, 0, 0), [(0, 0), (1.35, 0), (1.3, 0.3), (1.05, 0.5), (1.05, 5.9), (1.5, RING - 0.3), (1.5, RING), (0, RING)], CREAM, sides=sides)


def jib(house, sides):
    """The jib's two boxes, deep at a third of their length and slender at either end, and what holds them together."""
    for s in (-1, 1):
        rings = []
        for t, deep in ((0.0, 0.5), (0.3, 1.15), (0.72, 0.9), (1.0, 0.5)):
            x, y, z = (a + (b - a) * t for a, b in zip(HINGE, TIP))
            n = (0.7, -0.66)  # Square to the jib, in its own upright plane.
            rings.append([(s * (x + w), y + n[0] * d, z + n[1] * d) for w, d in ((-0.19, -deep / 2), (0.19, -deep / 2), (0.19, deep / 2), (-0.19, deep / 2))])
        if s > 0:
            rings = [list(reversed(ring)) for ring in rings]
        house.loft(rings, YELLOW, 30)
    for t in (0.2, 0.44, 0.68, 0.88) if sides > 4 else (0.44, 0.88):
        x, y, z = (a + (b - a) * t for a, b in zip(HINGE, TIP))
        house.beam((-x, y, z), (x, y, z), 0.3, 0.5, OCHRE)
    house.beam((-0.72, TIP[1], TIP[2]), (0.72, TIP[1], TIP[2]), 0.7, 0.7, OCHRE)


def crane(house):
    post(house, 12)
    house.lathe((0, 0, 0), [(0, RING), (1.72, RING), (1.72, RING + 0.34), (0, RING + 0.34)], DARK, sides=12)
    low = RING + 0.34
    # The house: its front cut back over the jib's hinge, a door in its side, grilles behind.
    outline = [(-2.1, low), (1.5, low), (1.5, 10.2), (0.9, ROOM), (-2.1, ROOM)]
    house.loft([[(x, y, z) for z, y in outline] for x in (1.5, -1.5)], CREAM, 30)
    house.box((-1.62, ROOM, -2.24), (1.62, ROOM + 0.12, 1.0), SAND)
    for s in (-1, 1):
        side = Place((s * 1.5, 0, 0), (0, 0, -s))
        house.box((-0.35, low + 0.15, -0.02), (0.45, low + 2.1, 0.04), SAND, side, soft=True)
        for k in range(4):
            house.box((s * -1.5 - 0.42, low + 2.5 + 0.28 * k, -0.02), (s * -1.5 + 0.42, low + 2.64 + 0.28 * k, 0.05), IRON, side, soft=True)
        house.box((min(s * 0.95, s * 1.36), HINGE[1] - 0.42, 1.4), (max(s * 0.95, s * 1.36), HINGE[1] + 0.34, 2.0), IRON)
    # The cab at its front corner, glass on three sides.
    house.box((1.5, 8.5, 0.1), (2.9, 8.85, 2.3), CREAM)
    house.box((1.5, 10.25, 0.1), (2.9, 10.5, 2.4), CREAM)
    # Each side's glass is a pane of its own, and behind them it is dark.
    house.box((1.66, 8.84, 0.26), (2.74, 10.26, 2.14), DARK)
    for a, b in (((1.7, 8.84, 2.2), (2.7, 10.26, 2.24)), ((2.8, 8.84, 0.3), (2.84, 10.26, 2.1)), ((1.7, 8.84, 0.16), (2.7, 10.26, 0.2))):
        house.box(a, b, PANES[1])
    for x, z in ((1.55, 2.25), (2.85, 2.25), (2.85, 0.15), (2.2, 2.28), (2.88, 1.2)):
        house.beam((x, 8.8, z), (x, 10.3, z), 0.09, 0.09, CREAM, up=(0, 0, 1))
    # The platform round the ring with its rail, and the ladder up the post.
    house.box((-2.5, low - 0.1, -2.9), (2.5, low, -2.1), IRON)
    house.box((-2.5, low - 0.1, -2.1), (-1.5, low, 1.6), IRON)
    for a, b in (((-2.45, -2.85), (2.45, -2.85)), ((-2.45, -2.85), (-2.45, 1.55)), ((2.45, -2.85), (2.45, -2.1))):
        for up in (0.5, 1.02):
            house.beam((a[0], low + up, a[1]), (b[0], low + up, b[1]), 0.05, 0.05, CREAM)
        for t in (0.0, 0.34, 0.67, 1.0):
            x, z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            house.beam((x, low, z), (x, low + 1.05, z), 0.06, 0.06, CREAM, up=(0, 0, 1))
    for x in (-0.24, 0.24):
        house.beam((x, 0.2, -1.62), (x, low, -1.62), 0.06, 0.06, IRON, up=(0, 0, 1))
    for k in range(14):
        house.beam((-0.24, 0.5 + 0.52 * k, -1.62), (0.24, 0.5 + 0.52 * k, -1.62), 0.045, 0.045, IRON)
    # The frame for the sheaves on top, and the sheaves.
    x, y, z = MAST
    for s in (-1, 1):
        house.beam((s * 1.2, ROOM, 0.5), (s * x, y, z), 0.3, 0.36, YELLOW)
        house.beam((s * 1.2, ROOM, -2.0), (s * x, y, z), 0.26, 0.3, YELLOW)
        house.pipe([(s * 0.42, y + 0.05, z), (s * 0.6, y + 0.05, z)], 0.46, DARK, 10)
        # The ropes that hold the jib, and the two the hook hangs on.
        for off in (0.44, 0.58):
            house.pipe([(s * off, y + 0.4, z), (s * (off - 0.08), TIP[1] + 0.35, TIP[2] - 0.1)], 0.035, DARK, 3)
        house.pipe([(s * 0.2, TIP[1] - 0.2, TIP[2] + 0.1), (s * 0.13, TIP[1] - 5.0, TIP[2] + 0.1)], 0.035, DARK, 3)
    house.beam((-x - 0.15, y, z), (x + 0.15, y, z), 0.34, 0.34, OCHRE)
    jib(house, 12)
    hook(house)
    # Two lamps under the cross pieces of the jib, for work at night.
    for t in (0.44, 0.68):
        a, b, c = (p + (q - p) * t for p, q in zip(HINGE, TIP))
        house.box((-0.3, b - 0.95, c - 0.16), (0.3, b - 0.72, c + 0.2), DARK)
        house.box((-0.24, b - 1.02, c - 0.1), (0.24, b - 0.94, c + 0.14), LAMP)
        house.beam((0, b - 0.8, c), (0, b, c), 0.1, 0.1, OCHRE, up=(0, 0, 1))


def hook(house):
    y, z = TIP[1] - 5.0, TIP[2] + 0.1
    house.box((-0.32, y - 0.7, z - 0.2), (0.32, y + 0.05, z + 0.2), YELLOW, bevel=0.05)
    house.pipe([(0, y - 0.65, z), (0, y - 0.95, z), (0.18, y - 1.2, z), (0, y - 1.4, z), (-0.2, y - 1.24, z)], 0.07, DARK, 5)


def crane_far(house):
    post(house, 6)
    low = RING + 0.3
    outline = [(-2.1, low), (1.5, low), (1.5, 10.2), (0.9, ROOM + 0.1), (-2.1, ROOM + 0.1)]
    house.loft([[(x, y, z) for z, y in outline] for x in (1.5, -1.5)], CREAM, 30)
    house.box((1.5, 8.5, 0.1), (2.9, 10.5, 2.35), CREAM)
    for s in (-1, 1):
        house.box((-0.35, low + 0.15, -0.02), (0.45, low + 2.1, 0.03), SAND, Place((s * 1.5, 0, 0), (0, 0, -s)))
        house.box((s * -1.5 - 0.42, low + 2.5, -0.02), (s * -1.5 + 0.42, low + 3.5, 0.03), IRON, Place((s * 1.5, 0, 0), (0, 0, -s)))
    house.box((-2.5, low - 0.1, -2.9), (2.5, low + 0.02, -2.1), IRON)
    house.box((-2.5, low - 0.1, -2.1), (-1.5, low + 0.02, 1.6), IRON)
    x, y, z = MAST
    for s in (-1, 1):
        house.beam((s * 1.2, ROOM, 0.5), (s * x, y, z), 0.3, 0.36, YELLOW)
        house.beam((s * 1.2, ROOM, -2.0), (s * x, y, z), 0.26, 0.3, YELLOW)
    house.box((-0.9, y - 0.3, z - 0.3), (0.9, y + 0.4, z + 0.3), DARK)
    jib(house, 4)
    house.box((-0.3, TIP[1] - 6.1, TIP[2] - 0.1), (0.3, TIP[1] - 5.0, TIP[2] + 0.3), YELLOW)


# --- The gangway -------------------------------------------------------------------------------------------------------------------

LONG, HALF, STEPS, BAYS = 9.7, 0.55, 24, 6


def gangway(house):
    for s in (-1, 1):
        # A channel: its web, and the lip along its top and its foot.
        house.box((s * HALF - 0.03, 0.02, 0.05), (s * HALF + 0.03, 0.3, LONG), ALLOY)
        for y in (0.0, 0.28):
            a, b = sorted((s * (HALF - 0.02), s * (HALF + 0.1)))
            house.box((a, y, 0.05), (b, y + 0.045, LONG), toned(ALLOY, 1.1))
    for k in range(STEPS):
        z = 0.35 + (LONG - 0.6) * k / (STEPS - 1)
        house.box((-HALF + 0.03, 0.12, z - 0.1), (HALF - 0.03, 0.19, z + 0.1), TREAD)
    # The roller at its foot.
    house.pipe([(-HALF + 0.05, 0.11, 0.0), (HALF - 0.05, 0.11, 0.0)], 0.13, toned(ALLOY, 0.84), 8)
    for s in (-1, 1):
        lean = s * (HALF + 0.07)
        tops, feet = [], []
        for k in range(BAYS + 1):
            z = 0.55 + (LONG - 0.85) * k / BAYS
            feet.append((lean, 0.18, z))
            tops.append((lean + s * 0.12, 1.22, z))
            house.beam(feet[-1], tops[-1], 0.055, 0.055, ALLOY, up=(0, 0, 1))
        for k in range(BAYS):
            a, b = tops[k], tops[k + 1]
            dip = tuple((p + q) / 2 - (0.16 if n == 1 else 0) for n, (p, q) in enumerate(zip(a, b)))
            # The rope through the posts' heads, the one at the height of the knee, and the net between: each cord across it both ways.
            house.pipe([a, dip, b], 0.022, ROPE, 3)
            low, high = feet[k], feet[k + 1]
            for t in (0.0, 0.34, 0.67):
                for way in (1, -1):
                    u0, u1 = (t, min(1.0, t + 0.5)) if way > 0 else (min(1.0, t + 0.5), t)
                    foot = tuple(p + (q - p) * u0 for p, q in zip(low, high))
                    sag = 0.16 * (1 - abs(2 * u1 - 1))
                    head = tuple(p + (q - p) * u1 - (sag if n == 1 else 0) for n, (p, q) in enumerate(zip(a, b)))
                    house.bar(foot, head, (s, 0, 0), 0.03, 0.02, NET)


def gangway_far(house):
    house.box((-HALF - 0.06, 0.02, -0.05), (HALF + 0.06, 0.3, LONG), ALLOY)
    for s in (-1, 1):
        x = s * (HALF + 0.19)
        house.beam((x, 1.1, 0.55), (x, 1.1, LONG - 0.3), 0.05, 0.06, ROPE)
        for k in range(BAYS + 1):
            z = 0.55 + (LONG - 0.85) * k / BAYS
            house.beam((s * (HALF + 0.07), 0.2, z), (x, 1.2, z), 0.07, 0.07, NET, up=(0, 0, 1))


def landing(house):
    house.box((-0.95, -0.14, -0.4), (0.95, 0.0, 1.25), ALLOY)
    house.box((-0.85, 0.0, -0.3), (0.85, 0.02, 1.15), TREAD)
    for s in (-1, 1):
        house.beam((s * 0.7, -0.9, -0.3), (s * 0.7, -0.12, 0.9), 0.1, 0.12, ALLOY)
        for z in (-0.3, 0.4, 1.15):
            house.beam((s * 0.9, 0.0, z), (s * 0.9, 1.1, z), 0.05, 0.05, WHITE, up=(0, 0, 1))
        for y in (0.55, 1.08):
            house.beam((s * 0.9, y, -0.3), (s * 0.9, y, 1.15), 0.045, 0.045, WHITE)


def ladder(house):
    """A rope ladder: flat wooden steps on two pairs of ropes, and every ninth one long, so that it does not turn."""
    for s in (-1, 1):
        for z in (0.05, 0.14):
            house.beam((s * 0.24, 0.1, z), (s * 0.24, -9.5, z), 0.03, 0.03, ROPE, up=(0, 0, 1))
    for k in range(28):
        y = -0.25 - 0.33 * k
        wide = 0.9 if k % 9 == 4 else 0.28
        house.box((-wide, y, 0.03), (wide, y + 0.045, 0.16), SPREAD if k >= 24 else WOOD)


kit = Kit()
start()
for name, near, far, at in (('hatch', hatch, hatch_far, 0), ('crane', crane, crane_far, 16), ('gangway', gangway, gangway_far, 24), ('landing', landing, None, 30), ('ladder', ladder, None, 34)):
    kit.piece(name, near, far, at, darkest=0.6)
kit.shaded()
export('landmark', __file__)
