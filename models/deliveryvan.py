# The delivery van: a high-roofed panel van of today, white with an orange stripe along its load
# space, on dark bumpers and steel wheels.
# Blender -b --factory-startup -P models/deliveryvan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.vans import LoadVan  # noqa: E402

WHITE_PAINT, ORANGE = '#eeece4', '#dd7430'


def stripe(body):
    """From a slanted end on the cab door back to the tail lamps."""
    body.print([(1.28, 1.02), (1.40, 1.25), (-2.80, 1.25), (-2.80, 1.02)], 'side', ORANGE)


def build(m):
    LoadVan(m, WHITE_PAINT, livery=stripe)


make('traffic', build, __file__, paintable=False)
