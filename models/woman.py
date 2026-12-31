# A woman, 1.65 m tall. Her proportions are those of the feminine figure in Avard T. Fairbanks'
# chart of 1936 (Wikimedia Commons, "Drawing of proportions of the male and female figure,
# 1936.jpg"), which draws a woman of 5 ft 6 in beside the man of 6 ft: her shoulders 14 in across
# to his 18, her waist 9 to his 10 and her hips 13 to his 14, so narrower than he is at the
# shoulder and the waist and nearly as wide at the hip; the fork at a half of her height and the
# knee at a quarter. Stylised as he is (see man.py): six and a quarter heads tall, not eight,
# with limbs, hands and feet a size too big, so they read from across a square.
#   Blender -b --factory-startup -P models/woman.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.people import person

# Rows are (height, half-width, how far forward of the middle, how far back, squareness).
BUILD = dict(
    crown=1.65, chin=1.376, neck=(-0.012, 1.39), shoulder=(0.194, 1.272), hip=(0.094, 0.875),
    # The trunk at the waist, the chest, the shoulders and the collar.
    torso=[(0.995, 0.138, 0.108, 0.098, 2.3), (1.19, 0.166, 0.134, 0.108, 2.4), (1.314, 0.168, 0.094, 0.1, 2.8),
           (1.35, 0.082, 0.062, 0.074, 2.2)],
    # The neck: half its width, how far forward and back, and from where to where.
    throat=(0.052, 0.05, 0.056, 1.322, 1.43),
    # The hips at the waistband, at their widest and at the seat.
    pelvis=[(1.012, 0.142, 0.111, 0.101, 2.3), (0.895, 0.19, 0.12, 0.134, 2.5), (0.805, 0.188, 0.11, 0.124, 2.7)],
    fork=0.79,
    arm=[(1.272, 0.061, 0.063, 0.063), (1.015, 0.053, 0.055, 0.055)],
    forearm=[(1.015, 0.053, 0.055, 0.055), (0.8, 0.046, 0.048, 0.048)],
    # The hand: its wrist, where it is widest and its tip, half its thickness and half its width.
    hand=(0.8, 0.735, 0.678, 0.022, 0.047),
    # The thigh at the hip and at the knee, which lies on the straight line from the hip to the cuff, so
    # that a straight leg is one straight trouser leg.
    thigh=[(0.875, 0.093, 0.106, 0.112), (0.47, 0.077, 0.0852, 0.087)],
    # The shin at the knee, at the top of the cuff and at the hem.
    shin=[(0.47, 0.077, 0.0852, 0.087), (0.115, 0.063, 0.067, 0.065), (0.065, 0.069, 0.077, 0.069)],
    # The shoe: behind the ankle and ahead of it, half its width, its height and its sole's, and the ankle's height.
    foot=(0.082, 0.19, 0.057, 0.088, 0.026, 0.085),
    # The hem of a jacket and of a skirt.
    jacket=[(0.835, 0.2, 0.13, 0.142), (0.9, 0.198, 0.13, 0.142)],
    skirt=[(0.46, 0.26, 0.2, 0.215)],
)

person(__file__, BUILD)
