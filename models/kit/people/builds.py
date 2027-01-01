"""The measures of the three builds: a man, a woman and a youngster. Each is the table its own
script (models/man.py and the others) makes its file from, kept here so that whoever else needs
one of this family (see seated.py) is given the same person.

Rows are (height, half-width, how far forward of the middle, how far back, squareness).
"""

MAN = dict(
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


WOMAN = dict(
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


YOUNGSTER = dict(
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
