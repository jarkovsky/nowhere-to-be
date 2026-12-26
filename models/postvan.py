# The post van: a small van with a high load space, yellow with a dark blue band along its sides.
# Blender -b --factory-startup -P models/postvan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import panel_van  # noqa: E402

YELLOW, BLUE_BAND = '#e8c547', '#2f4f8f'
NOSE, TAIL = 2.1, -2.1


def build(m):
    panel_van(
        m,
        YELLOW,
        half=0.925,
        nose=NOSE,
        tail=TAIL,
        roof=2.06,
        axles=(1.35, -1.35),
        radius=0.38,
        track=0.82,
        tyre_width=0.2,
        brow=0.9,
        cowl=(0.62, 1.18),
        brim=(1.22, 1.8),
        band=(0.87, 1.05, BLUE_BAND, NOSE - 0.5, TAIL - 1),
        back_glass=False,
    )


make('traffic', build, __file__, paintable=False)
