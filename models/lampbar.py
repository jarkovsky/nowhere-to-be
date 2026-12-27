# The bar of lamps across the roof of a lorry's cab: four round working lamps that shine over whatever the
# lorry carries on its nose, and a foot at each end for an amber beacon.
#
#   body       the bar, its two feet and its lamps
#   beacon.*   where an amber beacon stands, at the left and right end
#
# It is built in the frame of sixwheeler.py, whose roof is at z = 2.86 under it.
# Blender -b --factory-startup -P models/lampbar.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.works.base import add_mesh, add_point, bake_shade, export, start  # noqa: E402
from kit.works.solids import Shape  # noqa: E402

FRAME, LENS = '#3b4041', '#fff3ce'
#: Where along the lorry it stands, and how high the bar is.
Y, Z = 3.12, 2.95
BEACONS = {'beacon.l': -0.86, 'beacon.r': 0.86}

start()
shape, simple = Shape(), Shape(simple=True)
shape.cylinder((-0.98, Y, Z), (0.98, Y, Z), 0.028, FRAME, 7)
simple.box((-0.98, Y - 0.06, Z - 0.03), (0.98, Y + 0.05, Z + 0.17), FRAME)
for s in (-1, 1):
    shape.box((s * 0.62 - 0.03, Y - 0.04, Z - 0.25), (s * 0.62 + 0.03, Y + 0.04, Z), FRAME)
    for x in (0.26, 0.52):
        shape.cylinder((s * x, Y - 0.07, Z + 0.1), (s * x, Y + 0.05, Z + 0.1), 0.075, FRAME, 10, radius_end=0.095)
        shape.cylinder((s * x, Y + 0.045, Z + 0.1), (s * x, Y + 0.06, Z + 0.1), 0.078, LENS, 10)
        shape.box((s * x - 0.012, Y - 0.03, Z - 0.01), (s * x + 0.012, Y + 0.01, Z + 0.05), FRAME)
for name, x in BEACONS.items():
    shape.cylinder((x, Y, Z + 0.02), (x, Y, Z + 0.08), 0.085, FRAME, 9)
    add_point(name, (x, Y, Z + 0.08))
bake_shade([add_mesh('body', shape)], darkest=0.7)
bake_shade([add_mesh('far', simple)], darkest=0.7)
export('prop', __file__)
