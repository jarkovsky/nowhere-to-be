# The log laid down for a car's wheels to stop at: a dead acacia trunk with its bark gone, silvered by the sun, four metres long, held by two
# pegs driven in on its far side.
#
# Drawn after the dead limbs, bare of bark, that white-backed vultures perch on in photographs (iNaturalist, under open licences): tapering by a fifth from its butt, bent a little twice, ridged along its grain in long spirals, with the stubs of three boughs and cracks
# in its sawn ends. It lies along X. A driver sees it from the south, its front.
#
#   Blender -b --factory-startup -P models/stoplog.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit.bush.things import bar, lathe, together  # noqa: E402

COLOURS = ['#8f7a62', '#a18f78', '#7b6852', '#b9a083', '#94785a', '#6d5b47']
GREY, SILVER, BROWN, SAWN, HEART, PEG = range(6)
HALF, SIDES = 2.1, 14


def grain(radius, angle, along):
    """Ridges that wind once round in the length of three such logs, and swellings where boughs were."""
    wind = angle + along * 0.7
    ridge = 0.05 * math.sin(4 * wind) + 0.03 * math.sin(7 * wind + 1.3)
    knots = 0.16 * math.exp(-((along - 1.2) / 0.22) ** 2 - ((math.sin((angle - 0.9) / 2)) / 0.4) ** 2)
    knots += 0.13 * math.exp(-((along - 2.9) / 0.2) ** 2 - ((math.sin((angle - 2.4) / 2)) / 0.4) ** 2)
    return radius * (1 + ridge + knots), angle + 0.14 * along, along


rings = [(0.05, -0.012), (0.225, 0.0), (0.24, 0.03), (0.236, 0.5), (0.228, 0.95), (0.225, 1.2), (0.22, 1.45), (0.212, 2.0), (0.206, 2.6), (0.206, 2.9),
         (0.198, 3.2), (0.192, 3.75), (0.19, 4.17), (0.178, 4.2), (0.04, 4.19)]
log = lathe(rings, SIDES, [SAWN, SAWN] + [GREY] * 10 + [SAWN, SAWN], place=grain)
# Streaks that run with the grain from end to end, silver where the sun gets at it and brown towards the earth.
TONES = [GREY, SILVER, GREY, SILVER, SILVER, GREY, SILVER, BROWN, GREY, BROWN, BROWN, BROWN, GREY, BROWN]
log.recolour(lambda p, slot: slot if slot == SAWN else TONES[int((math.atan2(p.y, p.x) - 0.14 * p.z) / (2 * math.pi) * SIDES) % SIDES])
for z, r in ((-0.0135, 0.05), (4.1915, 0.04)):
    log.add(lathe([(r, z - 0.004), (r, z + 0.004)], 8, HEART))


def lay(shape):
    """From standing on its butt to lying along X: what was +Y in it is up. It is bent twice."""
    points = []
    for p in shape.points:
        along = p.z - HALF
        points.append(Vector((along, p.x + 0.06 * math.sin(along * 1.5 + 0.4), p.y + 0.17 + 0.02 * math.sin(along * 2.1))))
    shape.points = points
    return shape


lay(log)
for a, b, thick, thin in (((-0.9, 0.05, 0.3), (-0.72, 0.13, 0.5), 0.062, 0.045), ((0.8, -0.05, 0.3), (0.95, -0.17, 0.42), 0.05, 0.036), ((1.5, 0.08, 0.2), (1.62, 0.3, 0.25), 0.04, 0.03)):
    stub = bar(a, b, thick, thin, 7, GREY)
    stub.slots = [SAWN if (Vector(b) - Vector(a)).dot(sum((stub.points[i] for i in face), Vector()) / 3 - Vector(b)) > -0.004 else GREY for face in stub.faces]
    log.add(stub)
for x in (-1.35, 1.1):
    log.add(bar((x, 0.33, -0.1), (x + 0.03, 0.31, 0.3), 0.036, 0.04, 7, PEG))

together(__file__, 'prop', COLOURS, {'body': log}, shade=dict(reach=0.5, darkest=0.48, under=0.24))
