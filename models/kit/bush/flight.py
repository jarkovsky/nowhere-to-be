"""A bird on the wing, a metre from wingtip to wingtip, as a body and two wings that turn at the shoulder.

A flock of them is drawn in two goes, the bodies and the wings, and its left wings are the right one gone half round about the
bird's length. So a wing here is the same above and below: a thin lens of feathers, thickest behind its front edge."""
from ..forms import Shape
from ..swamp.birds import feathers
from .things import together

#: Where the wings turn.
SHOULDER = (0.05, 0.0, 0.03)


def wing(front, back, slots, thick, scallop=0.0, split=0.0, folds=(0.0, 0.34, 1.0)):
    """The right wing. `front` and `back` are its edges from the shoulder out, as many (x, y) each. `slots` are the colours of
    its strips from the front back, or `slots(strip, k)` gives that of each piece of a strip, `k` counted from the shoulder. The back edge dips between two feathers by `scallop`, and
    by `split` as well towards the tip, where they stand apart like fingers."""
    shape, rows, last = Shape(), [], len(front) - 1
    for fold in folds:
        row = []
        for k, ((fx, fy), (bx, by)) in enumerate(zip(front, back)):
            dip = (scallop + split * (k / last) ** 2) if fold == 1 and k % 2 and k < last else 0
            share = fold * (1 - dip)
            row.append((SHOULDER[0] + fx + (bx - fx) * share, SHOULDER[1] + fy + (by - fy) * share, SHOULDER[2]))
        rows.append(row)
    plain = slots if isinstance(slots, (list, tuple)) else [0] * (len(folds) - 1)
    feathers(shape, rows, plain, thick=thick)
    if callable(slots):
        # Each piece is two faces above and two below, one piece after the other out along each strip.
        shape.slots = [slots(k // 4 // last, k // 4 % last) for k in range(len(shape.faces))]
    return shape


def flying(source, colours, body, right):
    """Writes the bird from its body and its right wing."""
    x, y, z = SHOULDER
    left = Shape().add(right).mirror_only()
    together(source, 'animal', colours, {'body': body, 'wing.r': right, 'wing.l': left}, {'wing.r': SHOULDER, 'wing.l': (-x, y, z)},
             {'wing.r': 'body', 'wing.l': 'body'}, dict(reach=0.12, darkest=0.62, under=0.26), alone=('body', 'wing.r', 'wing.l'))
