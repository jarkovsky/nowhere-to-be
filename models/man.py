# A man, 1.75 m tall. His proportions are those of the masculine figure in Avard T. Fairbanks'
# chart of 1936 (Wikimedia Commons, "Drawing of proportions of the male and female figure,
# 1936.jpg"), which gives a man of 6 ft as fractions of his height: shoulders a quarter of it
# across, the chest 0.18, the waist 0.14, the hips 0.19; the fork at a half and the knee at a
# quarter; the arm 0.17 from shoulder to elbow and 0.14 from there to the wrist, the hand 0.11;
# the foot 0.145 long. Stylised: the chart's man is eight heads tall and this one six and a
# quarter, with a head as round as it is long, and his limbs, hands and feet are a size too
# big, so they read from across a square.
#   Blender -b --factory-startup -P models/man.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.people import person

# Rows are (height, half-width, how far forward of the middle, how far back, squareness).
BUILD = dict(
    crown=1.75, chin=1.467, neck=(-0.012, 1.482), shoulder=(0.218, 1.36), hip=(0.096, 0.925),
    # The trunk at the waist, the chest, the shoulders and the collar.
    torso=[(1.05, 0.166, 0.12, 0.11, 2.4), (1.27, 0.188, 0.138, 0.12, 2.5), (1.402, 0.19, 0.1, 0.108, 2.9),
           (1.44, 0.09, 0.068, 0.08, 2.2)],
    # The neck: half its width, how far forward and back, and from where to where.
    throat=(0.06, 0.058, 0.064, 1.41, 1.52),
    # The hips at the waistband, at their widest and at the seat.
    pelvis=[(1.07, 0.17, 0.123, 0.113, 2.4), (0.945, 0.194, 0.122, 0.132, 2.6), (0.85, 0.192, 0.112, 0.122, 2.8)],
    fork=0.835,
    arm=[(1.36, 0.07, 0.072, 0.072), (1.085, 0.06, 0.062, 0.062)],
    forearm=[(1.085, 0.06, 0.062, 0.062), (0.856, 0.052, 0.054, 0.054)],
    # The hand: its wrist, where it is widest and its tip, half its thickness and half its width.
    hand=(0.856, 0.785, 0.722, 0.025, 0.053),
    # The thigh at the hip and at the knee, which lies on the straight line from the hip to the cuff, so
    # that a straight leg is one straight trouser leg.
    thigh=[(0.925, 0.095, 0.108, 0.112), (0.5, 0.0817, 0.09, 0.0908)],
    # The shin at the knee, at the top of the cuff and at the hem.
    shin=[(0.5, 0.0817, 0.09, 0.0908), (0.125, 0.07, 0.074, 0.072), (0.07, 0.076, 0.084, 0.076)],
    # The shoe: behind the ankle and ahead of it, half its width, its height and its sole's, and the ankle's height.
    foot=(0.09, 0.21, 0.063, 0.096, 0.028, 0.09),
    # The hem of a jacket and of a skirt.
    jacket=[(0.885, 0.206, 0.134, 0.142), (0.955, 0.204, 0.134, 0.142)],
    skirt=[(0.5, 0.27, 0.21, 0.22)],
)

person(__file__, BUILD)
