# A window for the end of a town house that no neighbour stands against: one sash of two casements in a band of white
# plaster with a sill of stone, to be set on the face of a wall whose model has none there (see foothouses.js).
#
# Traced from the windows upstairs of the cream house on the east side of the square at Jablonné nad Orlicí (see
# shophouse.py, which has its photographs), whose end to the side street has two over two: 0.95 by 1.55 m in a band
# 0.15 m wide. The glass lies in the plane of the wall where the real one is set a hand into it, since the wall behind
# it has no hole; the band and the frame stand out round it.
#
#   window   the whole of it, its middle at the origin, its back on the plane z = 0
# It has no far shape: it is as cheap as it can be.
#
# Blender -b --factory-startup -P models/sidewindow.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import walls as walls_of  # noqa: E402
from kit.village import PANES, Home  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

TRIM, STONE, FRAME = '#efeade', '#a39d92', '#44352b'

start()
home = Home()
face = walls_of(2.0, 0.0)['front']
home.light(face, [], 0, 0, 0.95, 1.55, PANES[1], FRAME, band=(0.15, TRIM, 0.07), deep=-0.022, bars=(1, 1), sill=STONE)
bake_shade([home.body.node('window')], reach=0.3, darkest=0.75)
export('prop', __file__)
