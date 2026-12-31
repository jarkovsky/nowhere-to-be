# The waymark of the Czech hiking trails where no tree stands to carry it: a squared stake cut to a point, stained
# dark, with the mark painted round its head (a band of the trail's colour between two white ones), and stones
# packed round its foot. Traced from the marks beside the hut on Šerlich; the bands are 9 cm each, a little taller
# than the painted ones, so that they tell from a car.
#
# Two nodes: `post`, which goes 45 cm into the ground so that it stands on a slope, and `far`.
#
# Blender -b --factory-startup -P models/waymark.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.peaks import banded  # noqa: E402
from kit.wayside import packed  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STAKE, WHITE, RED = '#5a4030', '#efe9da', '#c8302a'
TOP, BAND = 1.55, 0.09
LEVELS = [(-0.45, STAKE), (TOP - 0.06 - BAND * 3, WHITE), (TOP - 0.06 - BAND * 2, RED), (TOP - 0.06 - BAND, WHITE), (TOP - 0.06, STAKE), (TOP, STAKE)]

start()
house = House()
banded(house, 0, 0, 0.13, LEVELS, cut=0.018, point=0.07)
packed(house, 0, 0, 0.17, ['#8e8980', '#9b958a', '#7f7a72'], count=3, salt=5)
body = house.node('post')
banded(house, 0, 0, 0.13, LEVELS, cut=0.018)
far = house.node('far')
bake_shade([body], reach=0.5, darkest=0.6)
bake_shade([far], reach=0.5, darkest=0.6)
export('prop', __file__)
