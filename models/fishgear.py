# The fishermen's gear on the quays, each a piece of its own that the game sets down. Photographs (Wikimedia Commons, kept while
# it was drawn in .probe/refs/goods): "net" (Boxes, nets and ropes near Victoria harbour, Dunbar: heaps of trawl in
# sea green and navy with orange floats, and wooden boxes full of it). The pots that stand with them are portyard's.
#
# What was taken from them, in metres:
#   net      a trawl in a heap as broad as a man is long and up to the knee, in folds, sea green, with the rope of its mouth laid over
#            it in loops and orange floats as big as a head along that
#   netbox   a box of six boards a side on a pallet, 1.25 by 1.05 and 0.95 high, a navy net heaped in it that hangs down in front
# They stand apart in the file, each about its own origin, its front to +Z.
#
# X to the right, Y up, Z out of the front (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import chance, toned  # noqa: E402
from kit.quays import Kit  # noqa: E402

GREEN = ['#3f8173', '#4a9082', '#37746a', '#54998a']
NAVY = ['#2f3f78', '#394c8c', '#293768', '#435796']
ROPE, CREAM, FLOAT = '#b9c9b4', '#d8ceae', '#df7433'
BOARD, POST = ['#8f7a5f', '#9b866a', '#84705a'], '#75624e'


def heap(house, centre, radii, high, tones, salt, sides=14, rings=4, rough=0.16):
    """Something soft in a heap: rings that grow smaller upwards, pushed in and out in folds."""
    cx, cy, cz = centre
    made = []
    for n in range(rings):
        t = n / rings
        reach, y = math.cos(t * math.pi / 2) ** 0.8, high * math.sin(t * math.pi / 2)
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            fold = 1 + rough * (1 if (k + n) % 2 else -1) * (0.5 + 0.5 * chance(k, n, salt)) + 0.12 * (chance(k, salt, 5) - 0.5)
            ring.append(Vector((cx + math.cos(a) * radii[0] * reach * fold, cy + (y * (0.85 + 0.3 * chance(k, n, salt, 2)) if n else 0.0), cz + math.sin(a) * radii[1] * reach * fold)))
        made.append(ring)
    faces = [(made[0], tones[0])]
    for n, (one, two) in enumerate(zip(made, made[1:])):
        for k in range(sides):
            j = (k + 1) % sides
            faces += [([one[k], one[j], two[j]], tones[(k + n) % len(tones)]), ([one[k], two[j], two[k]], tones[(k + n + 1) % len(tones)])]
    top = Vector((cx, cy + high, cz))
    faces += [([made[-1][k], made[-1][(k + 1) % sides], top], tones[k % len(tones)]) for k in range(sides)]
    house.solid(faces, 50)


def net(house):
    heap(house, (0, -0.02, 0), (0.95, 1.2), 0.62, GREEN, 3, rings=4)
    heap(house, (0.25, 0.1, -0.35), (0.5, 0.55), 0.68, GREEN[1:] + GREEN[:1], 8, sides=9, rings=3)
    # The rope of the net's mouth in two loops over the heap, and its floats.
    line = []
    for k in range(11):
        a = 0.4 + 2 * math.pi * k / 9
        r = 0.55 + 0.09 * math.sin(k * 2.2)
        x, z = math.cos(a) * r, 0.2 + math.sin(a) * r * 1.15
        y = 0.16 + 0.55 * math.sqrt(max(0.0, 1 - (x / 0.98) ** 2 - (z / 1.22) ** 2))
        line.append((x, y, z))
    house.pipe(line, 0.03, ROPE, sides=3)
    for k in range(0, 11, 2):
        x, y, z = line[k]
        house.lathe((x, y - 0.06, z), [(0.0, 0.0), (0.095, 0.05), (0.095, 0.15), (0.0, 0.2)], FLOAT, sides=6, crease=70)
    house.pipe([(-0.5, 0.45, 0.6), (-0.85, 0.2, 1.05), (-0.7, 0.03, 1.45), (-0.2, 0.03, 1.42)], 0.03, ROPE, sides=3)


def net_far(house):
    heap(house, (0, -0.02, 0), (0.95, 1.2), 0.66, GREEN[:2], 3, sides=8, rings=3, rough=0.06)
    for k, (x, y, z) in enumerate(((0.45, 0.48, 0.5), (-0.4, 0.5, 0.55), (-0.4, 0.5, -0.35))):
        house.box((x - 0.09, y, z - 0.09), (x + 0.09, y + 0.17, z + 0.09), FLOAT)


def netbox(house, fine=True):
    w, d, low, high = 0.625, 0.525, 0.14, 0.95
    for z in (-0.42, 0.0, 0.42):
        house.box((-w, 0.0, z - 0.05), (w, 0.1, z + 0.05), POST)
    house.box((-w, 0.1, -d), (w, low, d), BOARD[2])
    rows = 5
    for k in range(rows if fine else 1):
        v0, v1 = (low + (high - low) * k / rows + 0.01, low + (high - low) * (k + 1) / rows - 0.008) if fine else (low, high)
        for s in (-1, 1):
            a, b = sorted((s * d, s * (d - 0.03)))
            house.box((-w, v0, a), (w, v1, b), BOARD[(k + (s > 0)) % 3])
            a, b = sorted((s * w, s * (w - 0.03)))
            house.box((a, v0, -d + 0.031), (b, v1, d - 0.031), BOARD[(k + 1) % 3])
    if fine:
        for sx in (-1, 1):
            for sz in (-1, 1):
                a, b = sorted((sx * (w - 0.032), sx * (w - 0.12)))
                c, e = sorted((sz * (d - 0.032), sz * (d - 0.1)))
                house.box((a, low, c), (b, high + 0.01, e), POST)
    # The net: heaped over the edge, and hanging down in front.
    heap(house, (0, 0.74, 0), (0.56, 0.47), 0.5, NAVY, 12, sides=14 if fine else 7, rings=3, rough=0.2 if fine else 0.03)
    hang = [(-0.32, 0.0), (-0.1, 0.05), (0.12, 0.0), (0.36, 0.04)]
    sheet = []
    for v, out, wide in ((1.02, -0.05, 1.0), (0.98, 0.07, 1.05), (0.55, 0.1, 0.9), (0.3, 0.07, 0.62)):
        sheet.append([Vector((u * wide, v + 0.03 * (k % 2), d + out + o)) for k, (u, o) in enumerate(hang)] + [Vector((u * wide, v, d + out - 0.035)) for u, _ in reversed(hang)])
    house.loft(sheet, NAVY[1], 60)
    if fine:
        house.pipe([(-0.4, 1.1, 0.2), (-0.1, 1.3, 0.3), (0.2, 1.24, 0.42), (0.28, 0.9, 0.66), (0.22, 0.6, 0.66)], 0.022, CREAM, sides=3)


start()
kit = Kit()
kit.piece('net', net, net_far, -4, low=(0.0, 0.45, 0.2))
kit.piece('netbox', netbox, lambda h: netbox(h, False), 0, low=(0.0, 0.5, 0.12))
kit.shaded()
export('prop', __file__)
