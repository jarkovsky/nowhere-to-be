# The delivery van: a tall panel van, white with an orange stripe along its load space.
# Blender -b --factory-startup -P models/deliveryvan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import panel_van  # noqa: E402

WHITE_PAINT, ORANGE = '#eeece4', '#d0773b'
NOSE, TAIL = 2.26, -2.3


def build(m):
    panel_van(
        m,
        WHITE_PAINT,
        half=1.015,
        nose=NOSE,
        tail=TAIL,
        roof=2.44,
        axles=(1.45, -1.45),
        radius=0.42,
        track=0.9,
        brow=0.98,
        cowl=(0.7, 1.3),
        brim=(1.4, 2.0),
        band=(1.09, 1.39, ORANGE, 0.32, TAIL + 0.14),
        back_glass=False,
    )


make('traffic', build, __file__, paintable=False)
