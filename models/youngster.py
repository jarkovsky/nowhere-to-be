# A child of about six, 1.15 m tall. No chart of a child of that age was found on Wikimedia
# Commons. The nearest is the small child of Delint's atlas ("Proportions; childs body from
# Delint Historical Medical Atlas Wellcome M0000371.jpg"), whose head is about a third of its
# height, whose trunk is longer than its legs and whose limbs are round and short; the adults of
# Avard T. Fairbanks' chart of 1936 (see man.py) have a head an eighth of their height and the
# fork at a half of it. This child stands between the two: a head a little over a fifth of its
# height, the fork at 0.42 of it, the hands reaching only a third of the way down the thigh, and
# a round middle with no waist.
#   Blender -b --factory-startup -P models/youngster.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.people import person

# Rows are (height, half-width, how far forward of the middle, how far back, squareness).
BUILD = dict(
    crown=1.15, chin=0.905, neck=(-0.01, 0.917), shoulder=(0.152, 0.822), hip=(0.07, 0.535),
    # The trunk at the waist, the chest, the shoulders and the collar.
    torso=[(0.625, 0.124, 0.102, 0.09, 2.3), (0.76, 0.13, 0.104, 0.092, 2.4), (0.853, 0.132, 0.078, 0.084, 2.8),
           (0.882, 0.07, 0.054, 0.064, 2.2)],
    # The neck: half its width, how far forward and back, and from where to where.
    throat=(0.046, 0.044, 0.05, 0.858, 0.95),
    # The hips at the waistband, at their widest and at the seat.
    pelvis=[(0.642, 0.127, 0.104, 0.092, 2.3), (0.56, 0.142, 0.1, 0.108, 2.5), (0.495, 0.14, 0.092, 0.1, 2.7)],
    fork=0.483,
    arm=[(0.822, 0.05, 0.052, 0.052), (0.655, 0.045, 0.047, 0.047)],
    forearm=[(0.655, 0.045, 0.047, 0.047), (0.515, 0.04, 0.042, 0.042)],
    # The hand: its wrist, where it is widest and its tip, half its thickness and half its width.
    hand=(0.515, 0.468, 0.428, 0.02, 0.04),
    # The thigh at the hip and at the knee, which lies on the straight line from the hip to the cuff, so
    # that a straight leg is one straight trouser leg.
    thigh=[(0.535, 0.069, 0.08, 0.084), (0.29, 0.0596, 0.0668, 0.0675)],
    # The shin at the knee, at the top of the cuff and at the hem.
    shin=[(0.29, 0.0596, 0.0668, 0.0675), (0.09, 0.052, 0.056, 0.054), (0.052, 0.057, 0.064, 0.058)],
    # The shoe: behind the ankle and ahead of it, half its width, its height and its sole's, and the ankle's height.
    foot=(0.065, 0.145, 0.048, 0.074, 0.022, 0.068),
    # The hem of a jacket and of a skirt.
    jacket=[(0.505, 0.152, 0.106, 0.114), (0.56, 0.15, 0.106, 0.114)],
    skirt=[(0.285, 0.21, 0.16, 0.17)],
)

person(__file__, BUILD)
