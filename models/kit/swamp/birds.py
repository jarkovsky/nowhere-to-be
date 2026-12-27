"""The swamp's wading birds: the heron, the egret and the spoonbill are one bird with different
numbers, and `feathers` makes the wings of any bird.

A bird stands on its own two legs with its neck in an S. Its parts turn on each other, so that the
one model stands, bends down to feed and flies:

    body              the trunk and the tail
      neck            from the shoulders up to the crook of the neck
        crook         from there up to the head
          head        with the bill
      leg.l leg.r     hinged at the hip: they trail behind in flight
      fold            both wings as they lie folded: left out in flight
      wing.l wing.r   the wings spread, out to the wrist: left out when it stands
        hand.l hand.r from the wrist to the tip
"""
from mathutils import Vector

from ..forms import Shape, at


def feathers(shape, rows, slots, thick=0.014, below=None):
    """A wing's worth of feathers: a flat solid between `rows` of points (x, y, z) laid one behind the
    other, all with as many points, the strip between two rows in the colour of its slot. It is `thick`
    each way in the middle and runs out to a sharp edge all round; of two rows only, it is a slab. `below` is
    the slots of its underside, where that has other colours."""
    wide, deep = len(rows[0]), len(rows)
    sharp = wide > 2 and deep > 2
    grids = []
    for side in (1, -1):
        grid = []
        for r, row in enumerate(rows):
            for k, (x, y, z) in enumerate(row):
                edge = sharp and (r in (0, deep - 1) or k in (0, wide - 1))
                if edge and side < 0:
                    grid.append(grids[0][r * wide + k])
                    continue
                shape.points.append(Vector((x, y, z + (0 if edge else side * thick * (1 - 0.6 * r / (deep - 1))))))
                grid.append(len(shape.points) - 1)
        grids.append(grid)
    top, under = grids
    faces = []
    for r in range(deep - 1):
        for k in range(wide - 1):
            corners = (r * wide + k, r * wide + k + 1, (r + 1) * wide + k + 1, (r + 1) * wide + k)
            a, b, c, d = (top[i] for i in corners)
            e, f, g, h = (under[i] for i in corners)
            # At a corner of the wing it is cut across from the corner itself, or a triangle would be rim alone, with no thickness.
            if sharp and (r, k) in ((0, 0), (deep - 2, wide - 2)):
                pairs = [((a, b, c), (e, g, f)), ((a, c, d), (e, h, g))]
            else:
                pairs = [((a, b, d), (e, h, f)), ((b, c, d), (f, h, g))]
            for over, beneath in pairs:
                faces += [(over, slots[r]), (beneath, (below or slots)[r])]
    if not sharp:
        rim = [k for k in range(wide)] + [r * wide + wide - 1 for r in range(1, deep)]
        rim += [(deep - 1) * wide + k for k in range(wide - 2, -1, -1)] + [r * wide for r in range(deep - 2, 0, -1)]
        for one, two in zip(rim, rim[1:] + rim[:1]):
            faces += [((top[one], under[one], top[two]), slots[-1]), ((top[two], under[one], under[two]), slots[-1])]
    volume = sum(shape.points[a].dot(shape.points[b].cross(shape.points[c])) for (a, b, c), _ in faces)
    for face, slot in faces:
        shape.faces.append(face if volume > 0 else face[::-1])
        shape.slots.append(slot)
    return shape


def wing_pair(coarse, shoulder, wrist, tip, chord, slots, hand_slots, bow=0.06, fingers=3, below=None, hand_below=None):
    """The two parts of a right wing spread out flat, as (inner, hand): from the shoulder out to the wrist and on to
    the tip, `chord` deep, bowed up by `bow` and hollow underneath, with `fingers` feathers standing apart at its tip.
    `slots` and `hand_slots` are the colours from its leading edge back, three on the arm and two on the hand, and
    `below` and `hand_below` those of its underside."""
    sx, sy, sz = shoulder
    wx, wy, wz = wrist
    tx, ty = tip

    def skin(x, back):
        # Bowed along its length, and curved from its front edge back.
        t = (x - sx) / (tx - sx)
        return sz + bow * (1 - (2 * t - 0.7) ** 2) - 0.55 * bow * back ** 2

    inner, hand = Shape(coarse), Shape(coarse)
    if coarse:
        feathers(inner, [[(sx - 0.03, sy, sz), (wx, wy, wz)], [(sx - 0.03, sy - chord, sz), (wx, wy - chord, wz)]], [slots[-1]])
        feathers(hand, [[(wx, wy, wz), (tx, ty, sz)], [(wx, wy - chord, wz), (tx, ty - 0.1, sz)]], [hand_slots[-1]], thick=0.01)
        return inner, hand
    steps = 5
    rows = []
    for r, back in enumerate((0.0, 0.2, 0.52, 1.0)):
        row = []
        for k in range(steps):
            t = k / (steps - 1)
            x = sx - 0.05 + (wx + 0.02 - sx + 0.05) * t
            lead = sy + (wy - sy) * t ** 0.8
            # The long feathers end in a scalloped edge.
            deep = chord * (0.86 + 0.14 * t) * back - (0.02 if back == 1 and k % 2 else 0)
            row.append((x, lead - deep, skin(x, back)))
        rows.append(row)
    feathers(inner, rows, slots, below=below)
    count = fingers * 2 + 1
    rows = []
    for r, back in enumerate((0.0, 0.3, 1.0)):
        row = []
        for k in range(count):
            t = k / (count - 1)
            x = wx - 0.02 + (tx - wx + 0.02) * t
            lead = wy + 0.02 * (1 - t) + (ty - wy) * t ** 1.7
            deep = chord * back * (1 - 0.78 * t ** 1.4)
            if back == 1:
                # Between two feathers the edge runs in, further the nearer the tip.
                if k % 2:
                    deep *= 1 - 0.55 * t
                else:
                    x += 0.07 * t
            elif back:
                deep = chord * 0.3 * (1 - 0.72 * t)
            row.append((x, lead - deep, skin(x, back) - 0.004))
        rows.append(row)
    feathers(hand, rows, hand_slots, thick=0.009, below=hand_below)
    return inner, hand


#: Where the parts of a wading bird turn.
NECK = (0, 0.27, 1.1)
CROOK = (0, 0.45, 1.33)
HEAD = (0, 0.33, 1.74)
HIP = (0.075, -0.02, 0.86)
SHOULDER = (0.12, 0.16, 1.1)
WRIST = (0.66, 0.24, 1.12)
TIP = (1.42, -0.16)


def left(spot):
    return (-spot[0], spot[1], spot[2])


JOINTS = {
    'neck': NECK, 'crook': CROOK, 'head': HEAD, 'leg.r': HIP, 'leg.l': left(HIP),
    'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'hand.r': WRIST, 'hand.l': left(WRIST), 'fold': (0, 0.1, 1.1),
}
PARENTS = {'crook': 'neck', 'head': 'crook', 'hand.r': 'wing.r', 'hand.l': 'wing.l'}


def wader(coarse, *, back, belly, tail, neck, front, head, crown, bill, tip, leg, thigh, fold, far, coverts, quills, hands, eye,
          thick=1.0, spoon=False, crest=None, plumes=None, patch=None, stripe=None):
    """The shapes of a wading bird by node name. All the names but the last few are colour slots:
    `front` is the front of its neck, `coverts` and `quills` the inner wing from its front edge
    back, `hands` the outer. `thick` is how stout its neck is; `spoon` gives it a bill with a spoon at
    its end; `crest` and `plumes` are the slots of the long feathers behind its eye and over its back,
    `patch` of its shoulder and `stripe` of its flank below the wing, where it has any."""
    body = Shape(coarse)
    body.tube([
        at(-0.46, 0.83, 0.03),
        at(-0.36, 0.88, 0.09, 0.07, 0.07, sub=1),
        at(-0.16, 0.95, 0.165, 0.13, 0.15),
        at(0.06, 1.02, 0.18, 0.145, 0.175),
        at(0.24, 1.08, 0.14, 0.115, 0.15, sub=1),
        at(0.35, 1.13, 0.07),
    ], sides=8, sub=2, start='point', end='cone', far=(3, [0, 2, 3, 5]),
        slot=lambda u, angle, p: belly if angle > 100 else back)
    # A short square tail, under the tips of its wings.
    if not coarse:
        body.tube([at(-0.3, 0.91, 0.08, 0.03), at(-0.58, 0.785, 0.07, 0.01)],
                  sides=4, slot=tail, start='cone', end='dome')

    low, high = Shape(coarse), Shape(coarse)
    k = thick
    low.tube([
        at(0.22, 1.04, 0.09 * k), at(0.34, 1.12, 0.078 * k), at(0.435, 1.22, 0.06 * k), at(0.45, 1.33, 0.05 * k),
    ], sides=6, start='cone', end='dome', far=(3, [0, 3]),
        slot=lambda u, angle, p: front if angle > 115 else neck)
    high.tube([
        at(0.45, 1.32, 0.05 * k), at(0.425, 1.45, 0.045 * k), at(0.36, 1.58, 0.041 * k), at(0.33, 1.7, 0.042 * k), at(0.345, 1.76, 0.045 * k),
    ], sides=6, sub=2, start='dome', end='cone', far=(3, [0, 4]),
        slot=lambda u, angle, p: front if angle > 115 else neck)

    skull = Shape(coarse)
    skull.tube([
        at(0.27, 1.755, 0.03), at(0.32, 1.775, 0.056, 0.05, 0.05), at(0.4, 1.785, 0.062, 0.05, 0.05), at(0.48, 1.77, 0.045, 0.034, 0.036),
        at(0.53, 1.76, 0.03, 0.024, 0.024),
    ], sides=8, start='dome', end='dome', far=(3, [0, 2, 4]),
        slot=lambda u, angle, p: crown if angle < 62 else head)
    if spoon:
        skull.tube([at(0.5, 1.765, 0.034, 0.022, 0.022), at(0.68, 1.71, 0.03, 0.014, 0.014), at(0.82, 1.67, 0.03, 0.01, 0.01),
                    at(0.9, 1.65, 0.07, 0.01, 0.01), at(0.97, 1.633, 0.078, 0.009, 0.009), at(1.02, 1.62, 0.045, 0.008, 0.008)],
                   sides=6, slot=lambda u, angle, p: tip if u > 3.2 else bill, start='cone', end='dome', far=(3, [0, 2, 4, 5]))
    else:
        skull.tube([at(0.5, 1.765, 0.03, 0.028, 0.026), at(0.68, 1.735, 0.019, 0.018, 0.018), at(0.9, 1.69, 0.003)],
                   sides=6, slot=lambda u, angle, p: tip if angle < 50 else bill, start='cone', end='point', far=(3, None))
    if not coarse:
        skull.add(Shape().ball((0.052, 0.435, 1.793), (0.012, 0.018, 0.018), sides=5, rings=2, slot=eye).mirror())
        if crest is not None:
            skull.add(Shape().tube([at(0.46, 1.812, 0.012, x=0.038), at(0.32, 1.822, 0.017, 0.012, x=0.048), at(0.07, 1.71, 0.003, x=0.02)], sides=4, slot=crest, start='point', end='point').mirror())

    legs = Shape(coarse)
    x, y, z = HIP
    legs.tube([at(y + 0.01, z + 0.08, 0.06, 0.07, x=x), at(y, z - 0.08, 0.04, 0.044, x=x), at(y - 0.01, z - 0.2, 0.021, x=x)],
              sides=6, slot=thigh, start='cone', end='cone', far=(3, None))
    # The joint half way down bends backward, as a bird's does.
    legs.tube([at(y - 0.01, z - 0.17, 0.017, x=x), at(y - 0.045, 0.42, 0.017, x=x), at(y - 0.05, 0.39, 0.024, x=x), at(y - 0.045, 0.36, 0.016, x=x),
               at(y + 0.01, 0.02, 0.015, x=x)], sides=4, slot=leg, start='cone', end='flat', far=(3, [0, 4]))
    if not coarse:
        for tx, ty in ((-0.05, 0.16), (0.012, 0.19), (0.07, 0.14)):
            legs.tube([at(y + 0.0, 0.022, 0.014, 0.011, x=x), at(y + ty, 0.009, 0.005, x=x + tx)], sides=3, slot=leg, start='cone', end='point')

    # The wings folded: a smooth shield down either side, the long feathers coming together over the tail.
    folded = Shape(coarse)
    folded.tube([
        at(0.29, 1.11, 0.02, x=0.1, sub=1), at(0.2, 1.09, 0.036, 0.1, x=0.145), at(0.0, 1.0, 0.04, 0.135, x=0.165),
        at(-0.24, 0.9, 0.034, 0.1, x=0.125, sub=1), at(-0.44, 0.82, 0.022, 0.05, x=0.065, sub=1), at(-0.58, 0.755, 0.006, x=0.035),
    ], sides=6, sub=2, start='point', end='point', far=(3, [0, 5]),
        slot=lambda u, angle, p: patch if patch is not None and u < 1.1 else stripe if stripe is not None and 1.1 < u < 2.7 and angle > 100
        else far if u > 3.2 or (angle > 118 and u > 1.4) else fold)
    folded.mirror()
    if plumes is not None and not coarse:
        folded.add(Shape().tube([at(0.12, 1.17, 0.02, 0.012, x=0.05), at(-0.2, 1.055, 0.045, 0.016, x=0.075), at(-0.67, 0.77, 0.004, x=0.06)],
                                sides=4, slot=plumes, start='point', end='point').mirror())

    wing, hand = wing_pair(coarse, SHOULDER, WRIST, TIP, 0.46, [coverts[0], coverts[1], quills], hands, bow=0.07)
    return {
        'body': body, 'neck': low, 'crook': high, 'head': skull, 'leg.r': legs, 'fold': folded,
        'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only(),
        'hand.r': hand, 'hand.l': Shape(coarse).add(hand).mirror_only(),
    }


#: The left leg is the right one over again.
COPIES = {'leg.l': 'leg.r'}

#: How the parts are shaded: each on its own, as they move a long way.
SHADE = {name: dict(reach=0.25, floor=False) for name in
         ('body', 'neck', 'crook', 'head', 'leg.r', 'leg.l', 'fold', 'wing.r', 'wing.l', 'hand.r', 'hand.l')}
