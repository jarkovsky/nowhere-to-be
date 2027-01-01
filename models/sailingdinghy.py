# A sailing dinghy of varnished mahogany with two people in it, under a white mainsail and jib: a Pirate, the
# two-man boat of 1938 that the sailing clubs of every lake and reservoir in this part of Europe learnt in.
#
# Traced from one on the Alster in Hamburg, sailing close to the wind:
#   https://commons.wikimedia.org/wiki/File:Pirat-Hamburg-Alster-23-08-2007-157.jpg
# and measured by its class, whose boats are all alike: 5.0 m long, 1.61 m broad, the mast 6.2 m over the deck, 10
# square metres of sail. What the photograph gives:
#   - the sides are varnished, orange-brown, with a hard chine just over the water and a white line along it; the
#     sheer is nearly straight; the deck reaches from the bow back to the mast and along both sides
#   - the mast is a wooden pole a third of the length from the bow, with a red flag at its head; the mainsail goes
#     all the way up it and is cut nearly straight down its after edge, its boom a hand over the deck and as long as
#     the well; the jib goes from two thirds up the mast to the bow
#   - the helmsman sits right aft on the side deck with a hand on the tiller, the other just aft of the mast
#
# Nodes: `boat` and `sails`. Z is out of its bow, X to the right as one looks at that from ahead, Y up (see
# kit/house). The bottom of its keel is at 0; afloat, the water comes 0.15 m up from there. The sails are sheeted in
# and belly out to the right as one looks from ahead, and the two of them sit on the other side.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import House, toned
from kit.lakeland import along_sheer, crew, hull
from kit.works.base import bake_shade
from mathutils import Vector

VARNISH, DECK, WELL, FLOOR, BOTTOM = '#b06a35', '#c08a52', '#9a6237', '#a87a4c', '#e9e6dc'
SPAR, SAIL, RED, ROPE, STEEL = '#c89a5e', '#f5f2e8', '#c23b2c', '#d9d2bc', '#a9adb0'
SKIN = '#d9a985'

STATIONS = [(-2.45, 0.56, 0.1, 0.19, 0.52, 0.88, None), (-2.41, 0.566, 0.1, 0.19, 0.52, 0.88, 0.2), (-1.2, 0.77, 0.02, 0.14, 0.53, 0.88, 0.17), (0.0, 0.805, 0.0, 0.13, 0.55, 0.86, 0.16), (0.72, 0.74, 0.0, 0.15, 0.575, 0.84, 0.16),
            (0.74, 0.74, 0.0, 0.15, 0.575, 0.84, None), (1.6, 0.47, 0.03, 0.22, 0.615, 0.72, None), (2.2, 0.2, 0.1, 0.32, 0.645, 0.6, None), (2.5, 0.03, 0.2, 0.42, 0.66, 0.5, None)]
MAST, HEAD, BOOM = 0.9, 6.5, 0.98

start()
house = House()
rings = hull(house, STATIONS, (BOTTOM, VARNISH, DECK, WELL, FLOOR), well=(0.2, 0.02))
along_sheer(house, rings, 2, 0.035, 0.035, toned(VARNISH, 0.75), out=0.016)
# The white line along the chine.
along_sheer(house, rings, 1, 0.03, 0.02, BOTTOM, out=0.008)
# A thwart, the case of the centreboard, the washboard before the well, and the rudder with its tiller.
house.box((-0.6, 0.34, -0.32), (0.6, 0.38, -0.08), DECK)
house.box((-0.03, 0.14, -0.5), (0.03, 0.42, 0.6), WELL)
house.beam((-0.56, 0.63, 0.72), (0.0, 0.66, 0.98), 0.02, 0.1, DECK)
house.beam((0.56, 0.63, 0.72), (0.0, 0.66, 0.98), 0.02, 0.1, DECK)
house.box((-0.02, -0.35, -2.78), (0.02, 0.6, -2.47), toned(VARNISH, 0.9))
house.beam((0, 0.6, -2.62), (-0.2, 0.68, -1.55), 0.035, 0.035, SPAR)
# The mast, the boom a little out over the quarter, the stays and the sheet, and the flag at the mast's head.
house.loft([[Vector((math.sin(t) * r, y, MAST + math.cos(t) * r)) for t in (math.pi * (2 * k + 1) / 6 for k in range(6))] for r, y in ((0.045, 0.16), (0.045, 3.6), (0.028, HEAD))], SPAR, 60)
clew = Vector((0.34, BOOM + 0.02, -1.6))
house.beam((0, BOOM - 0.03, MAST - 0.03), clew + Vector((0.01, -0.06, -0.06)), 0.045, 0.06, SPAR)
for side in (-1, 1):
    house.pipe([(side * 0.68, 0.57, 0.62), (0, 4.5, MAST)], 0.006, STEEL, 3)
house.pipe([(0, 0.66, 2.44), (0, 4.5, MAST + 0.02)], 0.006, STEEL, 3)
house.pipe([clew + Vector((0, -0.06, 0)), (0.05, 0.5, -2.2)], 0.008, ROPE, 3)
house.loft([[Vector((x, y, MAST - 0.02 + z)) for y, z in ((HEAD - 0.16, 0), (HEAD - 0.02, 0), (HEAD - 0.06, -0.2), (HEAD - 0.14, -0.2))] for x in (-0.006, 0.006)], RED)
# The two of them, on the side away from the sail.
crew(house, (-0.6, 0.54, -1.45), (1, 0, 0.15), '#d9762f', '#3f5068', SKIN, '#f0ece0', lean=0.12, hand=(-0.19, 0.69, -1.6))
crew(house, (-0.58, 0.55, 0.05), (1, 0, 0.1), '#5d8fb5', '#c9bda0', SKIN, '#b5412f', lean=0.14)
boat = house.node('boat')


def cloth(luff, leech, belly, rows):
    """A sail: `luff` and `leech` are its two edges from the foot up, each two points; it bellies out to the right."""
    out = []
    for k in range(rows + 1):
        t = k / rows
        a, b = luff[0].lerp(luff[1], t), leech[0].lerp(leech[1], t)
        b = b + Vector((belly * 0.35 * math.sin(math.pi * t), 0, 0))
        full = Vector((belly * math.sin(math.pi * (0.18 + 0.72 * t)) * (1 - t * 0.5), 0, 0))
        line = [a, a.lerp(b, 0.36) + full, a.lerp(b, 0.72) + full * 0.7, b]
        thick = Vector((0.005, 0, 0))
        out.append([p + thick for p in line] + [p - thick for p in reversed(line)])
    house.loft(out, SAIL, 70)


main = (Vector((0, BOOM + 0.02, MAST - 0.06)), Vector((0, HEAD - 0.1, MAST - 0.05))), (clew, Vector((0.03, HEAD - 0.1, MAST - 0.16)))
jib = (Vector((0, 0.82, 2.38)), Vector((0, 4.3, MAST + 0.1))), (Vector((0.4, 0.86, 0.62)), Vector((0.03, 4.3, MAST + 0.04)))
cloth(*main, 0.22, 5)
cloth(*jib, 0.16, 4)
sails = house.node('sails')
bake_shade([boat, sails], floor=False, reach=0.6, darkest=0.6)

# --- From far off: the hull decked as it is, the two as blocks, the mast, and the sails flat ------------------------------
hull(house, [STATIONS[k] for k in (0, 1, 3, 4, 5, 7, 8)], (BOTTOM, VARNISH, DECK, WELL, FLOOR), well=(0.2, 0.02))
house.loft([[Vector((x * r, y, MAST + z * r)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, y in ((0.045, 0.3), (0.028, HEAD))], SPAR)
house.beam((0, BOOM - 0.03, MAST), clew + Vector((0.01, -0.06, -0.06)), 0.05, 0.07, SPAR, soft=False)
house.box((-0.02, -0.35, -2.78), (0.02, 0.6, -2.47), VARNISH)
for z, shirt, cap in ((-1.45, '#d9762f', '#f0ece0'), (0.05, '#5d8fb5', '#b5412f')):
    house.box((-0.85, 0.5, z - 0.18), (-0.5, 1.08, z + 0.2), shirt)
    house.box((-0.5, 0.5, z - 0.17), (-0.08, 0.76, z + 0.24), '#3f5068' if z < -1 else '#c9bda0')
    house.box((-0.79, 1.07, z - 0.09), (-0.6, 1.34, z + 0.09), SKIN)
far = far_node(house, 'far')
cloth(*main, 0.22, 2)
cloth(*jib, 0.16, 2)
far_sails = far_node(house, 'far.sails')
seen_as([far, far_sails], [boat, sails])

export('prop', __file__)
