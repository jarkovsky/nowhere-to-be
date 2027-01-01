"""A person's body and what it wears, from a table of measures.

A script gives the measures of one build (a man, a woman, a child) as heights and half-widths in
metres, taken from a figure-drawing chart, and `person` makes every node of the file from them:

    body                      the hips, which everything hangs from
      shirt.top  jacket.top   what is worn on the trunk: one of them
      trousers.bottom  skirt.bottom  lapskirt.bottom      and round the hips: one of them, the last a skirt sitting down
      body.skin               the neck
      vest.dyed vest  apron.dyed  braces.dyed  rucksack.dyed rucksack     worn over those, or not
      bands  belt             over a jacket: the bands of someone who has to be seen, and a belt
      head                    a point: where the head turns, with `crown` over it for its size
      arm.l                   turns at the shoulder
        arm.l.top
        forearm.l             turns at the elbow, and carries the hand: `hand.l` is its palm
          forearm.l.top  forearm.l.skin  forearm.l.band
      leg.l                   turns at the hip
        leg.l.bottom
        shin.l                turns at the knee
          shin.l.bottom  shin.l.band
          foot.l              turns at the ankle
            foot.l.shoe
    far.top far.seat far.skin far.hair, far.arm.l       the whole person as a few plain blocks, each
    far.forearm.l far.leg.l far.shin.l, on both sides   about the joint it turns with, and
    far.skirt far.apron far.sack                        those three for whoever wears one

The last word of a mesh's name says whose colour it takes: its faces are white and greys, and
the game multiplies them by the person's skin, hair, top, bottom or shoe colour, or by a colour
of the thing's own where it is `dyed`. A mesh with no such word keeps its own colours. The head
itself, its hair and what is worn on it are in headwear.py, one for every build.

A person stands at rest: straight, arms and legs hanging straight down, each joint a node whose
origin is the hinge. The limbs of the left side are built and the right side draws the same
shapes, so a limb is the same on both sides of its own middle: all but the upper arm, whose
shoulder slopes away from the neck and is built for each side.
"""
from mathutils import Vector

from .forms import Shape, ball, box, grown, limb, mark, middle, ring, shrunk, skin, strap

#: The colour slots of every mesh: what takes a colour is white, with greys for a darker shade of it.
COLOURS = ['#ffffff', '#c9c9c9', '#8f8f8f', '#5c5c5c', '#d9dcdc', '#2b2a28', '#8a6a48', '#f3e9a8', '#dedede']
WHITE, PALE, GREY, DARK, SILVER, BLACK, LEATHER, LENS, DIM = range(9)

LEFT, RIGHT = -1, 1


def _ring(spec, sides=8, x=0.0, y=0.0, grow=0.0, lift=0.0, turn=0.5):
    """A ring from a row of a build's table: (height, half-width, front, back, squareness)."""
    z, w, front, back = spec[:4]
    n = spec[4] if len(spec) > 4 else 2.0
    return ring(z + lift, w + grow, front + grow, back + grow, x=x, y=y, n=n, sides=sides, turn=turn)


def _rect(z, half_x, half_y, x=0.0, y=0.0):
    """Four corners of a level rectangle, in the order `ring` goes round."""
    return [Vector((x + half_x, y + half_y, z)), Vector((x + half_x, y - half_y, z)),
            Vector((x - half_x, y - half_y, z)), Vector((x - half_x, y + half_y, z))]


def _front(build, z, grow=0.0):
    """How far forward of the middle the trunk reaches at height `z`, hips to shoulders."""
    return _across(build, z, 0.0, grow)


def _rows(build):
    """The trunk from the seat to the collar as rows of (height, half-width, front, back)."""
    return sorted(build['pelvis'][1:] + build['torso'], key=lambda row: row[0])


def _at(build, z):
    """The trunk's half-width, front, back and squareness at height `z`, between the rows of its table."""
    rows = [tuple(row[:4]) + (row[4] if len(row) > 4 else 2.0,) for row in _rows(build)]
    if z <= rows[0][0]:
        return rows[0][1:]
    for low, high in zip(rows, rows[1:]):
        if z <= high[0]:
            t = (z - low[0]) / (high[0] - low[0])
            return tuple(low[i] + (high[i] - low[i]) * t for i in (1, 2, 3, 4))
    return rows[-1][1:]


def _across(build, z, x, grow=0.0, back=False):
    """How far forward (or back) of the middle the trunk's surface is at height `z`, `x` to the side."""
    w, front, behind, n = _at(build, z)
    reach = (behind if back else front) + grow
    inside = max(0.0, 1 - abs(x / (w + grow)) ** n)
    return (-1 if back else 1) * reach * inside ** (1 / n)


# --- The body ---------------------------------------------------------------------------------

def trunk(build, grow=0.0, low=None, sides=8):
    """The trunk from the waist to the base of the neck, `grow` larger all round; with `low`,
    rows that carry it on down over the hips in place of its tuck into the waistband."""
    rows = list(build['torso'])
    rings = [_ring(row, sides, grow=grow) for row in (low or []) + (rows[1:] if low else rows)]
    return skin(Shape(), rings, end=(0, build['neck'][0] * 0.5, rows[-1][0] + 0.016 + grow))


def hips(build):
    """The hips in trousers, from the waistband to the fork: the legs come out from under them."""
    rings = [_ring(row) for row in build['pelvis']]
    return skin(Shape(), rings, end=(0, 0, build['fork']))


def neck(build):
    w, front, back, low, high = build['throat']
    y = build['neck'][0]
    return skin(Shape(), [ring(low, w * 1.1, front * 1.1, back * 1.08, y=y * 0.6, sides=6),
                          ring(high, w, front, back, y=y, sides=6)])


def upper_arm(build, side=LEFT):
    """The arm above the elbow. Its top is the shoulder, and no ball about the joint: it rises
    out of the trunk's own shoulder, inside the corner of a shirt or a jacket, and falls away
    outwards at the slope the trunk's top has and then round to the arm's outer side, so that
    the line from the neck runs on over the shoulder and down the arm. It ends in half a ball
    about the elbow, which fills the joint however far the forearm bends."""
    x, z = build['shoulder']
    rows = build['arm']
    wide = rows[0][1]

    def tipped(points, about, half, by):
        # The side next to the neck higher, the outer side lower.
        for point in points:
            point.z -= (point.x - about) / (side * half) * by
        return points

    rim = tipped(_ring(rows[0], 6, x=side * x), side * x, wide, wide * 0.42)
    inner = side * (x - wide * 0.17)
    cap = tipped(shrunk(_ring(rows[0], 6, x=side * x), 0.74, (inner - side * x, 0, wide * 0.52)), inner, wide * 0.74,
                 wide * 0.16)
    low = _ring(rows[-1], 6, x=side * x)
    extra, pole = ball(low, (0, 0, -1), rows[-1][1])
    shape = Shape()
    skin(shape, [cap, rim, low, extra], start=(side * (x - wide * 0.7), 0, z + wide * 0.72), end=pole)
    mark(shape, 0, 0, 6, 'soft')
    mark(shape, 0, 1, 6, 'soft')
    return mark(shape, 0, 2, 6)


def forearm(build, side=LEFT):
    """The arm below the elbow, to the end of its sleeve."""
    x = build['shoulder'][0]
    rows = build['forearm']
    rings = [_ring(row, 6, x=side * x) for row in rows]
    return limb(Shape(), rings, peak=rows[0][1] * 0.95)


def hand(build, side=LEFT):
    """A mitten: a palm that ends bluntly in the fingers as one, and the thumb a wedge that
    lies along its front edge, from the wrist to its own tip by the knuckles."""
    x = side * build['shoulder'][0]
    wrist, palm, tip, thick, wide = build['hand']
    long = wrist - tip
    shape = Shape()
    rings = [_rect(wrist + 0.025, thick * 0.85, wide * 0.66, x), _rect(wrist - long * 0.3, thick, wide * 0.94, x),
             _rect(tip + long * 0.13, thick * 0.78, wide * 0.7, x, -wide * 0.1)]
    skin(shape, rings, end=(x, -wide * 0.1, tip))
    # The thumb, from inside the palm's front edge: wider down to its own tip, and there back to the palm.
    edge = wide * 0.88
    high = wrist - long * 0.15
    out, low = edge + wide * 0.3, wrist - long * 0.44
    base = [Vector((x - thick * 0.8, edge - 0.005, high)), Vector((x - thick * 0.42, out, low)),
            Vector((x + thick * 0.42, out, low)), Vector((x + thick * 0.8, edge - 0.005, high))]
    skin(shape, [base], start=(x, edge - wide * 0.3, wrist + 0.004), end=(x, edge + wide * 0.06, wrist - long * 0.6))
    return shape


def thigh(build, side=LEFT):
    """The leg above the knee, ending in half a ball about it: the kneecap of a leg that bends."""
    x, z = build['hip']
    rows = build['thigh']
    rings = [_ring(row, 6, x=side * x) for row in rows]
    return limb(Shape(), rings, peak=rows[0][1] * 0.7, foot=rows[-1][1])


def shin(build, side=LEFT):
    """The leg below the knee, down to the cuff that hangs over the shoe, a shade darker."""
    x = build['hip'][0]
    rows = build['shin']
    rings = [_ring(row, 6, x=side * x) for row in rows]

    def slot(r, k, at):
        return PALE if r >= len(rows) - 2 else WHITE

    return limb(Shape(), rings, slot, peak=rows[0][1] * 0.95)


def shoe(build, side=LEFT):
    """A shoe with a sole that shows all round: sections across it from the heel to the toe."""
    x = side * build['hip'][0]
    back, length, wide, high, sole = build['foot'][:5]
    rows = [
        # how far along, half-width of the sole, of the upper, the upper's shoulder and its top
        (-back, wide * 0.8, wide * 0.62, high * 0.72, high * 1.05),
        (length * 0.42, wide, wide * 0.8, high * 0.62, high * 0.86),
        (length * 0.9, wide * 0.8, wide * 0.58, high * 0.42, high * 0.5),
    ]
    rings = []
    for y, w, u, shoulder, top in rows:
        rings.append([Vector((x - w, y, 0)), Vector((x - w, y, sole)), Vector((x - u, y, shoulder)),
                      Vector((x, y, top)), Vector((x + u, y, shoulder)), Vector((x + w, y, sole)),
                      Vector((x + w, y, 0))])

    def slot(r, k, at):
        if r < 0 or r >= len(rows) - 1:
            return DARK if at.z < sole else WHITE
        return DARK if k in (0, 5, 6) else WHITE

    return skin(Shape(), rings, slot, start=(x, -back - 0.018, high * 0.4), end=(x, length, high * 0.2))


# --- What is worn -----------------------------------------------------------------------------

def jacket(build):
    """A jacket: boxier than the shirt, down over the hips to a hem that stands off them, with
    a collar turned down round the neck and the two fronts meeting in a line down the middle."""
    hem = build['jacket']
    grow = 0.015
    shape = trunk(build, grow=grow, low=[(row[0], row[1], row[2], row[3], 2.8) for row in hem])
    w, front, back, low, high = build['throat']
    y = build['neck'][0]
    rings = [ring(low - 0.012, w + 0.04, front + 0.046, back + 0.034, y=y * 0.5, sides=6, turn=0),
             ring(high - 0.04, w + 0.022, front + 0.024, back + 0.024, y=y * 0.8, sides=6, turn=0)]
    # Lower at the throat, where it opens.
    for points in rings:
        points[0].z -= 0.034
    skin(shape, rings, PALE)
    # The fronts: a narrow strip down the middle, a shade darker, standing just proud.
    top = build['torso'][-2][0] - 0.035
    chest = build['torso'][1][0]
    path = [((0, _front(build, z, grow) + 0.001, z), (0, 1, 0)) for z in (hem[0][0] + 0.004, chest, top)]
    strap(shape, path, 0.02, 0.005, GREY)
    return shape


def skirt(build):
    """A skirt from the waistband to the knee, flaring to its hem."""
    rows = build['pelvis'][:2] + build['skirt']
    rings = [_ring(row, grow=0.005 if i else 0.0) for i, row in enumerate(rows)]
    return skin(Shape(), rings)


def lap_skirt(build):
    """The same skirt on someone sitting: round the hips, and forward over the lap to the knees."""
    shape = Shape()
    waist, hip = build['pelvis'][0], build['pelvis'][1]
    seat = build['pelvis'][2]
    skin(shape, [_ring(seat, grow=0.004), _ring(hip, grow=0.005), _ring(waist)])
    hx, hz = build['hip']
    reach = hz - build['shin'][0][0]
    top = build['thigh'][0]
    half = hx + top[1] + 0.012
    high, low = hz + top[1] * 0.92, hz - top[1] * 1.08
    rings = []
    for y, wide, drop in ((-0.02, 1.0, 0.0), (reach * 0.55, 1.03, 0.0), (reach * 0.9, 1.0, 0.012)):
        w = half * wide
        rings.append([Vector((w, y, low - drop)), Vector((w, y, high - drop * 2)), Vector((-w, y, high - drop * 2)),
                      Vector((-w, y, low - drop))])
    skin(shape, rings)
    return shape


def _over_shoulder(build, x, grow, front_to, back_to):
    """A path from the front of the trunk up over the shoulder and down the back, `x` to the side."""
    shoulder, collar = build['torso'][-2], build['torso'][-1]
    top = shoulder[0]
    # Between the shoulder and the collar the trunk rises as it narrows.
    rise = max(0.0, min(1.0, (shoulder[1] - abs(x)) / (shoulder[1] - collar[1])))
    peak = top + (collar[0] - top) * rise + 0.003
    path = []
    for z in (front_to, top - 0.045):
        path.append(((x, _across(build, z, x, grow), z), (0, 1, 0.1 if z == front_to else 0.45)))
    path.append(((x, build['neck'][0] * 0.5, peak + grow), (0, 0, 1)))
    for z in (top - 0.045, back_to):
        path.append(((x, _across(build, z, x, grow, back=True), z), (0, -1, 0.1 if z == back_to else 0.45)))
    return path


def braces(build):
    """Braces from the waistband up over each shoulder and down the back."""
    shape = Shape()
    waist = build['pelvis'][0][0] - 0.012
    x = build['throat'][0] + 0.04
    for side in (LEFT, RIGHT):
        strap(shape, _over_shoulder(build, side * x, 0.003, waist, waist), 0.034, 0.008)
    return shape


def vest(build):
    """A hi-vis vest: a shell over the shirt from the shoulders to the hips. Returns the vest
    and its bands, which keep a colour of their own: one round the middle, one over each shoulder."""
    hip, waist = build['pelvis'][1], build['torso'][0]
    grow = 0.015
    z = waist[0] + 0.045
    w, front, back = _at(build, z)[:3]
    # A row of its own where the band goes round, so the band lies on it.
    rows = [(hip[0] + 0.03, hip[1] - 0.012, hip[2] - 0.006, hip[3] - 0.012, 2.6), (z, w + 0.006, front + 0.004, back + 0.004, 2.5)]
    shell = trunk(build, grow=grow, low=rows)
    bands = Shape()
    more = grow + 0.005
    half = 0.03
    low = [a + (b - a) * (1 - half / (z - rows[0][0])) for a, b in zip(rows[0][1:4], rows[1][1:4])]
    chest = build['torso'][1]
    high = [a + (b - a) * (half / (chest[0] - z)) for a, b in zip(rows[1][1:4], chest[1:4])]
    skin(bands, [ring(z - half, low[0] + more, low[1] + more, low[2] + more, n=2.5),
                 ring(z + half, high[0] + more, high[1] + more, high[2] + more, n=2.5)], SILVER)
    x = build['throat'][0] + 0.05
    for side in (LEFT, RIGHT):
        strap(bands, _over_shoulder(build, side * x, grow + 0.002, z + half, z + half), 0.046, 0.005, SILVER)
    return shell, bands


def apron(build):
    """A bib apron down to the thigh: it lies to the front of the trunk, standing a little off
    it so that it clears a jacket too, and below the hips hangs as a skirt would."""
    chest = build['torso'][1][0]
    waist = build['pelvis'][0][0]
    hip = build['pelvis'][1]
    hem = build['skirt'][-1]
    low = build['hip'][1] - (build['hip'][1] - build['shin'][0][0]) * 0.45
    bib = build['throat'][0] + 0.05
    wide = hip[1] * 0.84
    off = 0.019
    rows = [(chest + 0.045, bib), (chest, bib), (waist + 0.03, bib), (waist, wide), (hip[0], wide), (low, wide * 1.05)]
    rings = []
    for z, half in rows:
        if z >= hip[0]:
            w, front, _, n = _at(build, z)
        else:
            # Below the hips, as far out as a skirt is there.
            t = (hip[0] - z) / (hip[0] - hem[0])
            w, front, n = hip[1] + (hem[1] - hip[1]) * t, hip[2] + (hem[2] - hip[2]) * t, 2.2
        # No wider than the body is there, so that its edge lies on it.
        half = min(half, w * 0.86)
        out = []
        for x in (-half, 0.0, half):
            out.append(Vector((x, (front + off) * max(0.0, 1 - abs(x / (w + off)) ** n) ** (1 / n), z)))
        inner = [Vector((p.x * 0.96, p.y - 0.014, p.z)) for p in reversed(out)]
        rings.append(out + inner)

    def slot(r, k, at):
        return PALE if r == 2 else WHITE

    return skin(Shape(), rings, slot)


def rucksack(build):
    """A rucksack on the back, with a pocket, and the straps over the shoulders. Returns the
    sack and its straps, which keep a colour of their own."""
    low = build['pelvis'][0][0] - 0.02
    high = build['torso'][-2][0] + 0.005
    deep = build['torso'][1][3]
    wide = build['torso'][1][1] * 0.78
    y = -deep - 0.066
    sack = Shape()
    rings = [ring(low, wide * 0.94, 0.074, 0.076, y=y, n=3.2, sides=6), ring((low + high) / 2, wide, 0.08, 0.088, y=y, n=3.2, sides=6),
             ring(high - 0.05, wide * 0.92, 0.076, 0.072, y=y, n=3, sides=6)]
    skin(sack, rings, start=(0, y, low - 0.02), end=(0, y + 0.01, high + 0.015))
    box(sack, (-wide * 0.6, y - 0.135, low + 0.02), (wide * 0.6, y - 0.07, low + 0.17), PALE, taper=0.85)
    straps = Shape()
    x = build['throat'][0] + 0.05
    top = build['torso'][-2][0]
    for side in (LEFT, RIGHT):
        strap(straps, _over_shoulder(build, side * x, 0.017, top - 0.22, top - 0.07), 0.036, 0.008, LEATHER)
    return sack, straps


def _between(rows, z):
    """A row of a limb's table at height `z`, between the two rows it lies between."""
    for high, low in zip(rows, rows[1:]):
        if z >= low[0]:
            t = (z - low[0]) / (high[0] - low[0])
            return (z,) + tuple(low[i] + (high[i] - low[i]) * t for i in (1, 2, 3))
    return (z,) + tuple(rows[-1][1:4])


def bands(build):
    """The bands of someone who has to be seen in smoke or in the dark: one round the jacket
    above its hem, one round each sleeve above the cuff and one round each leg below the knee.
    Returns the jacket's, the left forearm's and the left shin's; they keep a colour of their own."""
    low, high = build['jacket']
    more = 0.015 + 0.005
    trunk = Shape()
    rings = []
    for t in (0.2, 0.86):
        z, w, front, back = (low[i] + (high[i] - low[i]) * t for i in range(4))
        rings.append(ring(z, w + more, front + more, back + more, n=2.8))
    skin(trunk, rings, LENS)
    sleeve, leg = Shape(), Shape()
    cuff = build['forearm'][-1][0]
    skin(sleeve, [_ring(_between(build['forearm'], cuff + up), 6, x=LEFT * build['shoulder'][0], grow=0.005)
                  for up in (0.04, 0.085)], LENS)
    hem = build['shin'][1][0]
    skin(leg, [_ring(_between(build['shin'][:2], hem + up), 6, x=LEFT * build['hip'][0], grow=0.005)
               for up in (0.08, 0.135)], LENS)
    return trunk, sleeve, leg


def belt(build):
    """A belt worn over a jacket at the waist, with its buckle: both keep colours of their own."""
    low, chest = build['jacket'][1], build['torso'][1]
    z = build['pelvis'][0][0] - 0.02
    more = 0.015 + 0.006
    shape = Shape()
    rings = []
    for up in (-0.024, 0.024):
        t = (z + up - low[0]) / (chest[0] - low[0])
        w, front, back = (low[i] + (chest[i] - low[i]) * t for i in (1, 2, 3))
        rings.append(ring(z + up, w + more, front + more, back + more, n=2.7))
    skin(shape, rings, BLACK)
    out = max(point.y for point in rings[0])
    box(shape, (-0.026, out - 0.004, z - 0.03), (0.026, out + 0.008, z + 0.03), SILVER)
    return shape


# --- Far away ---------------------------------------------------------------------------------

def far(build):
    """The whole person as a few plain blocks with the outline the person has, by whose colour
    each takes, as {name: (shape, the joint it turns with)}: the trunk, the
    hips, the head, its hair, short or long, and a hat, the two halves of an arm (the lower one with the hand)
    and of a leg, the shoe, and for those
    who wear one a skirt, an apron and a rucksack. They bend where the person does, so whoever
    climbs, sits or waves does so from any distance. They are as wide and as deep as what they stand
    for, so that from where they are drawn nothing is seen to change. An arm and a leg are given for
    the left side and the same on both."""
    top, seat, wrap, bib, sack, bare, hair, long, hat, upper, fore, thigh, shin, shoe = (Shape() for _ in range(14))

    def block(row, z=None, wide=0.95, deep=0.84, x=0.0):
        # As wide as the row and nearly as deep: a block's corners stand out where a round thing has none.
        return _rect(row[0] if z is None else z, row[1] * wide, (row[2] + row[3]) / 2 * deep, x, (row[2] - row[3]) / 2)

    def stick(shape, x, rows, start, end):
        # Three sides to a limb, a flat one behind, made as much wider as three sides look narrower than a round
        # one. It runs to a point at either end inside what it meets, so no gap opens where it bends.
        rings = [ring(z, w * 1.13, front * 1.3, back * 1.3, x=x, y=y, sides=3, turn=0) for z, w, front, back, y in rows]
        skin(shape, rings, start=(x, 0, start), end=(x, 0, end))

    waist, hip, low = build['pelvis']
    chest, shoulder, collar = build['torso'][1], build['torso'][-2], build['torso'][-1]
    skin(top, [block(waist, waist[0] - 0.03), block(chest), block(shoulder, deep=0.92)],
         end=(0, build['neck'][0] * 0.5, collar[0] + 0.016))
    # The hips are a little the larger of what meets there: the hem of a jacket lies over the legs and a skirt.
    skin(seat, [block(waist, waist[0] - 0.012, wide=0.98, deep=0.9), block(hip, wide=1.02, deep=0.93),
                block(low, wide=1.0, deep=0.9)])
    sx, sz = build['shoulder']
    hx, hz = build['hip']
    tip = build['hand'][2]
    (_, aw, af, ab), (elbow, ew, ef, eb) = build['arm']
    wrist = build['forearm'][-1]
    foot = build['foot']
    x = LEFT * sx
    stick(upper, x, [(sz - 0.01, aw, af, ab, 0), (elbow, ew, ef, eb, 0)], sz + aw * 0.9, elbow - ew * 0.6)
    stick(fore, x, [(elbow, ew, ef, eb, 0), (tip + 0.03, wrist[1], wrist[2], wrist[3], 0.006)], elbow + ew * 0.6, tip)
    x = LEFT * hx
    leg, knee = build['thigh']
    skin(thigh, [block(leg, leg[0], wide=0.86, x=x), block(knee, x=x)], end=(x, 0, knee[0] - knee[1] * 0.5))
    skin(shin, [block(knee, x=x), block(build['shin'][-1], foot[3] * 0.7, x=x)], start=(x, 0, knee[0] + knee[1] * 0.5))
    sole = (foot[0] + foot[1]) / 2
    skin(shoe, [_rect(0.0, foot[2], sole * 0.97, x, sole - foot[0]),
                _rect(foot[3] * 0.85, foot[2] * 0.86, sole * 0.74, x, sole * 0.72 - foot[0])])
    hem = build['skirt'][-1]
    skin(wrap, [block(waist, wide=0.98), block(hip, wide=0.97), block(hem, wide=0.9, deep=0.86)])
    # An apron down the front, from the chest to the thigh, and a rucksack on the back.
    hang = hz - (hz - build['shin'][0][0]) * 0.45
    box(bib, (-hip[1] * 0.72, chest[2] * 0.5, hang), (hip[1] * 0.72, max(chest[2], hip[2]) + 0.03, chest[0] + 0.04), taper=0.62)
    box(sack, (-chest[1] * 0.74, -chest[3] - 0.15, waist[0] - 0.03), (chest[1] * 0.74, -chest[3] * 0.5, shoulder[0] - 0.02),
        taper=0.9)
    crown, chin = build['crown'], build['chin']
    y = build['neck'][0]
    size = (crown - chin) / 0.28
    tall = crown - chin
    # The head runs down into the collar and up into whatever is on it.
    skin(bare, [_rect(chin + 0.012, 0.074 * size, 0.082 * size, 0, y + 0.012),
                _rect(chin + tall * 0.42, 0.105 * size, 0.104 * size, 0, y + 0.004),
                _rect(chin + tall * 0.86, 0.095 * size, 0.096 * size, 0, y)], start=(0, y * 0.5, collar[0] - 0.03))

    def cap(shape, *back):
        # The top of the head, and the back of it down to the first of the rows (height, half-width, half-depth, middle).
        skin(shape, [_rect(chin + tall * z, w * size, d * size, 0, y + m * size) for z, w, d, m in (
            *back, (0.72, 0.112, 0.114, -0.006), (1.014, 0.086, 0.09, -0.008))])

    cap(hair, (0.36, 0.1, 0.05, -0.062))
    cap(long, (-0.24, 0.088, 0.045, -0.066))
    # A hat sits over the hair. One with a brim is this one drawn wider.
    skin(hat, [_rect(chin + tall * 0.76, 0.114 * size, 0.104 * size, 0, y + 0.022 * size),
               _rect(crown + 0.02 * size, 0.09 * size, 0.098 * size, 0, y - 0.006 * size)])
    return {
        'far.top': (top, 'body'), 'far.seat': (seat, 'body'), 'far.skirt': (wrap, 'body'),
        'far.apron': (bib, 'body'), 'far.sack': (sack, 'body'), 'far.skin': (bare, 'head'), 'far.hair': (hair, 'head'),
        'far.longhair': (long, 'head'), 'far.hat': (hat, 'head'),
        'far.arm.l': (upper, 'arm.l'), 'far.forearm.l': (fore, 'forearm.l'),
        'far.leg.l': (thigh, 'leg.l'), 'far.shin.l': (shin, 'shin.l'),
        'far.foot.l': (shoe, 'foot.l'),
    }


__all__ = ['COLOURS', 'apron', 'braces', 'far', 'forearm', 'hand', 'hips', 'jacket', 'lap_skirt', 'neck', 'rucksack',
           'shin', 'shoe', 'skirt', 'thigh', 'trunk', 'upper_arm', 'vest']
