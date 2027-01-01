# A reindeer of the bare hills, a bull in its autumn coat: smoky brown with a pale flank, a grey-white neck with a long
# beard under it carried straight out ahead, a white scut held up, thin legs on broad hoofs with white socks, and
# antlers in their dark velvet that go up and back, then forward, with a hand of points at the top and another over the
# face. Smaller and paler than the caribou. Larger than life, like every animal here (1.5 m at the shoulder).
#   Blender -b --factory-startup -P models/hillreindeer.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.highlands import joints, lock

COLOURS = ['#6f6257', '#a89c8c', '#574c44', '#ded6c8', '#efeae0', '#25211e', '#6a5443', '#8a7663']
FUR, FLANK, DARK, NECKFUR, WHITE, BLACK, VELVET, TIP = range(8)

NECK = (0, 0.6, 1.2)
TAIL = (0, -0.82, 1.38)
ELBOW = (0.155, 0.46, 0.88)
STIFLE = (0.165, -0.56, 0.96)


def build(coarse):
    body = Shape(coarse)
    body.tube([
        at(-0.86, 1.24, 0.06),
        at(-0.79, 1.22, 0.16, 0.18, 0.2),
        at(-0.58, 1.17, 0.25, 0.27, 0.27, n=2.2),
        at(-0.2, 1.13, 0.285, 0.29, 0.31, n=2.2),
        at(0.2, 1.13, 0.285, 0.33, 0.35, n=2.2),
        at(0.46, 1.17, 0.235, 0.36, 0.33, n=2.2),
        at(0.7, 1.15, 0.15, 0.24, 0.23),
        at(0.8, 1.12, 0.06),
    ], sides=10, sub=2, way=(0, 1, 0), start='point', end='point', far=(5, [0, 2, 5, 7]),
        slot=lambda u, angle, p: WHITE if angle > 150 else FLANK if angle > 112 and 1.4 < u < 5 else FUR)
    body.patch(lambda p: p.y < -0.72 and 1.0 < p.z < 1.42, WHITE)
    # The pale neck runs back over the shoulder in a point.
    body.patch(lambda p: p.y > 0.46 + 1.1 * abs(p.z - 1.17), NECKFUR)

    head = Shape(coarse)
    head.tube([
        at(0.5, 1.2, 0.18, 0.26, 0.28),
        at(0.74, 1.26, 0.145, 0.19, 0.29),
        at(0.95, 1.33, 0.115, 0.13, 0.24),
        at(1.1, 1.38, 0.105, 0.1, 0.16),
        at(1.25, 1.34, 0.1, 0.09, 0.125),
        at(1.42, 1.22, 0.074, 0.07, 0.085),
        at(1.52, 1.155, 0.07, 0.062, 0.07),
        at(1.58, 1.115, 0.068, 0.056, 0.06),
    ], sides=8, start='cone', end=('dome', 0.04), far=(4, [0, 2, 4, 7]),
        slot=lambda u, angle, p: WHITE if u > 6 else NECKFUR if u < 2 or (u < 3 and angle > 60) else FLANK if u < 3 else FUR if u > 5 else DARK)
    if not coarse:
        # The beard: it hangs from the whole underside of the neck, longest just ahead of the chest.
        for y, long, x in ((0.66, 0.3, 0.05), (0.76, 0.34, -0.05), (0.86, 0.28, 0.04), (0.96, 0.2, -0.03)):
            top = 1.02 + 0.26 * (y - 0.66)
            lock(head, (x, y, top + 0.05), (x, y - 0.01, top - long * 0.4), (x * 0.4, y - 0.05, top - long), 0.08, WHITE, 0.055)
        ear = Shape()
        ear.tube([at(1.07, 1.45, 0.034, 0.02, x=0.07), at(1.02, 1.49, 0.05, 0.02, x=0.17), at(0.98, 1.5, 0.008, 0.008, x=0.26)],
                 sides=4, start='flat', end='point', side=(0, 0.5, 0.8), slot=FLANK)
        head.add(ear.mirror())
        head.add(Shape().ball((0.09, 1.27, 1.385), (0.014, 0.027, 0.022), sides=5, rings=3, slot=BLACK).mirror())
        head.ball((0, 1.618, 1.125), (0.042, 0.02, 0.03), sides=5, rings=2, slot=BLACK)

    antler = Shape(coarse)
    beam = [at(1.14, 1.45, 0.036, x=0.06), at(1.02, 1.64, 0.034, x=0.17), at(0.89, 1.9, 0.03, x=0.31), at(0.9, 2.16, 0.032, 0.028, x=0.4),
            at(1.03, 2.38, 0.05, 0.026, x=0.42), at(1.2, 2.5, 0.012, x=0.38)]
    antler.tube(beam, sides=4, slot=lambda u, angle, p: TIP if u > 3.6 else VELVET, start='flat', end='point', side=(0, 1, 0), far=(3, [0, 2, 5]))
    if not coarse:
        for tine, slot in (
            # The hand at the top, up off the end of the beam.
            ([at(0.91, 2.14, 0.028, x=0.4), at(0.78, 2.32, 0.02, x=0.43), at(0.76, 2.46, 0.005, x=0.42)], TIP),
            ([at(0.98, 2.3, 0.03, x=0.42), at(0.93, 2.5, 0.022, x=0.45), at(0.97, 2.67, 0.005, x=0.44)], TIP),
            ([at(1.07, 2.4, 0.028, x=0.42), at(1.1, 2.58, 0.02, x=0.42), at(1.17, 2.71, 0.005, x=0.4)], TIP),
            # The one that reaches forward over the brow, and the hand it ends in.
            ([at(1.06, 1.58, 0.028, x=0.13), at(1.3, 1.66, 0.028, x=0.2), at(1.52, 1.82, 0.005, x=0.22)], VELVET),
            ([at(1.28, 1.65, 0.026, x=0.19), at(1.44, 1.68, 0.02, x=0.24), at(1.6, 1.74, 0.005, x=0.22)], TIP),
            ([at(1.26, 1.64, 0.024, x=0.19), at(1.36, 1.79, 0.018, x=0.23), at(1.4, 1.93, 0.005, x=0.22)], TIP),
        ):
            antler.tube(tine, sides=4, slot=slot, start='flat', end='point')
    antler.mirror()
    if not coarse:
        # And the blade down over the face, on one side only, with three points to it.
        antler.tube([at(1.14, 1.5, 0.02, 0.026, x=0.05), at(1.32, 1.55, 0.016, 0.055, x=0.03), at(1.5, 1.56, 0.005, x=0.015)], sides=4, slot=VELVET, start='flat', end='point')
        for y, z in ((1.47, 1.66), (1.49, 1.45)):
            antler.tube([at(1.28, 1.54, 0.014, 0.035, x=0.034), at(y, z, 0.005, x=0.02)], sides=4, slot=TIP, start='flat', end='point')

    x, y, top = ELBOW
    front = Shape(coarse)
    front.tube([
        at(y + 0.02, top + 0.28, 0.05, 0.11, 0.1, x=x * 0.72), at(y + 0.01, top, 0.078, 0.115, 0.11, x=x),
        at(y, 0.66, 0.056, 0.068, 0.068, x=x), at(y, 0.52, 0.045, 0.048, 0.05, x=x), at(y, 0.45, 0.049, 0.056, 0.047, x=x),
        at(y, 0.37, 0.036, 0.038, 0.041, x=x), at(y, 0.17, 0.036, 0.037, 0.041, x=x), at(y + 0.01, 0.08, 0.046, 0.05, 0.052, x=x, hard=True),
        at(y + 0.035, 0.0, 0.074, 0.09, 0.06, x=x),
    ], sides=6, slot=lambda u, angle, p: BLACK if u > 7 else WHITE if u > 5.6 else DARK if u > 1 else FUR, start=('cone', 0.06), end='flat', far=(3, [1, 8]))
    hind = Shape(coarse)
    x, y, top = STIFLE
    hind.tube([
        at(y - 0.01, top + 0.25, 0.06, 0.15, 0.15, x=x * 0.8), at(y - 0.01, top - 0.06, 0.088, 0.125, 0.125, x=x),
        at(y - 0.1, 0.64, 0.054, 0.062, 0.068, x=x), at(y - 0.19, 0.5, 0.041, 0.044, 0.055, x=x), at(y - 0.185, 0.41, 0.038, 0.04, 0.045, x=x),
        at(y - 0.155, 0.17, 0.036, 0.037, 0.041, x=x), at(y - 0.14, 0.08, 0.046, 0.05, 0.052, x=x, hard=True), at(y - 0.115, 0.0, 0.074, 0.09, 0.06, x=x),
    ], sides=6, slot=lambda u, angle, p: BLACK if u > 6 else WHITE if u > 4.6 else DARK if u > 0.8 else FUR, start=('cone', 0.06), end='flat', far=(3, [0, 3, 7]))

    tail = Shape(coarse)
    tail.tube([at(-0.8, 1.38, 0.045, 0.03), at(-0.91, 1.44, 0.062, 0.038), at(-0.97, 1.53, 0.015, 0.012)], sides=5, slot=WHITE, start='cone', end='point', far=(3, None))
    return {'body': body, 'head': head, 'antlers': antler, 'leg.fr': front, 'leg.rr': hind, 'tail': tail}


assemble(__file__, COLOURS, build, kind='herd', shadow=(0.6, 0.92, 0.14), parents={'antlers': 'head'},
         **joints(ELBOW, STIFLE, head=NECK, antlers=NECK, tail=TAIL))
