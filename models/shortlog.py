# A log cut short for carting: a load of them lies in a pickup's bed, on a trailer, and where they are fetched and taken.
#
# Traced from the spruce logs in front of the saw in
# commons.wikimedia.org/wiki/File:Forgeneuve_2016_44_scie_mobile.jpg: round, a little oval, the bark grey on one side
# and red-brown where its scales have come off, a strip of it torn away down to the pale wood, and the end a pale disc
# with the bark as a dark rim round it.
#
# It is 1.7 m long and 0.38 m through, along X, its foot at the origin: see kinds of load in src/core/cargo.js.
#
# Blender -b --factory-startup -P models/shortlog.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance  # noqa: E402

LONG, RADIUS, SIDES = 1.7, 0.19, 10
GREY, BROWN, DARK, BARE, WOOD, HEART = '#8b7765', '#85593d', '#644838', '#b98f63', '#d9bd90', '#c9a573'
#: The bark round the log in each of its four lengths, side by side: scales that have come off in patches, never
#: along the whole of it, and the one place where it is torn away down to the wood.
BARK = [
    [BROWN, BROWN, DARK, DARK, GREY, GREY, GREY, DARK, BROWN, BROWN],
    [BROWN, BARE, BARE, DARK, DARK, GREY, BROWN, BROWN, DARK, BROWN],
    [GREY, GREY, BARE, BROWN, BROWN, DARK, DARK, BROWN, GREY, GREY],
    [GREY, DARK, BROWN, BROWN, GREY, GREY, DARK, DARK, BROWN, GREY],
]
#: How far along it one length ends and the next begins.
CUTS = [-0.46, 0.05, 0.4]


def ring(x, scale):
    """The round of the log at `x`, drawn in to `scale` of it, where it is a little oval."""
    turn = [2 * math.pi * (i + 0.5) / SIDES for i in range(SIDES)]
    thick = [RADIUS * (0.955 + 0.045 * chance(i, 7)) for i in range(SIDES)]
    return [(x, RADIUS + r * scale * math.sin(a), r * scale * math.cos(a)) for a, r in zip(turn, thick)]


start()
house = House()
half = LONG / 2
# From one end's heart out over its wood and its rim of bark, along the log and in again.
loops = [ring(-half, 0.34), ring(-half, 0.85), ring(-half + 0.004, 1.0), *(ring(x, 0.99) for x in CUTS), ring(half - 0.004, 0.97), ring(half, 0.83), ring(half, 0.34)]
tones = [[WOOD] * SIDES, [DARK] * SIDES, *BARK, [DARK] * SIDES, [WOOD] * SIDES]
faces = [(loops[0], HEART), (loops[-1], HEART)]
for one, two, painted in zip(loops, loops[1:], tones):
    faces += [([one[i], one[(i + 1) % SIDES], two[(i + 1) % SIDES], two[i]], painted[i]) for i in range(SIDES)]
house.solid(faces, 45)
house.node('body')
export('prop', __file__)
