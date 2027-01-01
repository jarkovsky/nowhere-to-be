"""A stork of any colour: the swamp's wading bird (see ../swamp/birds.py) with a stork's stout straight neck, heavy bill and long thigh.

It has the same nodes, so that the one model stands, looks about, clatters and flies, and one more, `jaw`, which hangs from the
head: the lower half of its bill, which the game opens."""
from ..forms import Shape, at
from ..swamp.birds import JOINTS, PARENTS, SHADE, wader
from . import eyes

#: Where the head turns, and the jaw on it.
HEAD = (0, 0.36, 1.58)
GAPE = (0, 0.485, 1.6)
STORK_JOINTS = {**JOINTS, 'head': HEAD, 'jaw': GAPE}
STORK_PARENTS = {**PARENTS, 'jaw': 'head'}
STORK_SHADE = {**SHADE, 'jaw': dict(reach=0.1, floor=False)}


def stork(coarse, *, neck, bill, eye, ring=None, **look):
    """Its shapes by node name. `neck` is the colour of its neck and its head, `ring` of the bare skin round its eye;
    the rest are the slots `wader` takes."""
    parts = wader(coarse, neck=neck, front=neck, head=neck, crown=neck, bill=bill, tip=bill, eye=eye, **look)
    low = Shape(coarse).tube([at(0.17, 1.02, 0.13), at(0.3, 1.1, 0.118), at(0.4, 1.2, 0.096), at(0.445, 1.32, 0.076)], sides=8, sub=2, start='cone', end='dome', far=(4, [0, 3]), slot=neck)
    high = Shape(coarse).tube([at(0.445, 1.31, 0.076), at(0.425, 1.41, 0.066), at(0.38, 1.51, 0.061), at(0.36, 1.59, 0.064)], sides=8, sub=1, start='dome', end='cone', far=(4, [0, 3]), slot=neck)
    head = Shape(coarse)
    head.tube([at(0.285, 1.6, 0.04), at(0.33, 1.625, 0.07, 0.062, 0.06), at(0.41, 1.635, 0.076, 0.06, 0.06), at(0.48, 1.615, 0.056, 0.044, 0.044), at(0.525, 1.6, 0.04, 0.032, 0.03)],
              sides=8, start='dome', end='dome', far=(4, [0, 2, 4]), slot=neck)
    head.tube([at(0.5, 1.612, 0.036, 0.03, 0.01), at(0.68, 1.56, 0.024, 0.021, 0.008), at(0.92, 1.475, 0.003)], sides=6, start='cone', end='point', far=(3, None), slot=bill)
    jaw = Shape(coarse).tube([at(0.49, 1.593, 0.031, 0.008, 0.024), at(0.68, 1.547, 0.02, 0.006, 0.017), at(0.9, 1.472, 0.003)], sides=6, start='cone', end='point', far=(3, None), slot=bill)
    if not coarse:
        if ring is not None:
            eyes(head, (0.061, 0.44, 1.64), (0.012, 0.03, 0.024), ring)
        eyes(head, (0.067, 0.442, 1.641), (0.011, 0.015, 0.015), eye)
    parts.update({'neck': low, 'crook': high, 'head': head, 'jaw': jaw})
    return parts
