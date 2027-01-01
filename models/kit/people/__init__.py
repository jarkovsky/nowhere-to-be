"""The kit people are made with: a body from a table of measures and what it wears (figure.py),
the head with its hair and hats (heads.py), the rings all of it is drawn through (forms.py) and
what puts the nodes together and writes the file (assemble.py).

A build's script is its measures and one call:

    from kit.people import person
    person(__file__, dict(crown=1.75, chin=1.481, ...))
"""
from . import figure, heads
from .assemble import assemble
from .figure import COLOURS, LEFT, RIGHT


def person(source, build):
    """Makes the file of one build: its body, everything it can wear and its far shape."""
    sx, sz = build['shoulder']
    hx, hz = build['hip']
    elbow, knee, ankle = build['forearm'][0][0], build['shin'][0][0], build['foot'][5]
    ny, nz = build['neck']
    joints = {'body': ((0, 0, hz), None), 'head': ((0, ny, nz), 'body')}
    for side, s in (('l', LEFT), ('r', RIGHT)):
        joints['arm.' + side] = ((s * sx, 0, sz), 'body')
        joints['forearm.' + side] = ((s * sx, 0, elbow), 'arm.' + side)
        joints['leg.' + side] = ((s * hx, 0, hz), 'body')
        joints['shin.' + side] = ((s * hx, 0, knee), 'leg.' + side)
        joints['foot.' + side] = ((s * hx, 0, ankle), 'shin.' + side)

    shell, bands = figure.vest(build)
    sack, straps = figure.rucksack(build)
    round_hem, round_sleeve, round_leg = figure.bands(build)
    shapes = {
        'shirt.top': (figure.trunk(build), 'body'),
        'jacket.top': (figure.jacket(build), 'body'),
        'trousers.bottom': (figure.hips(build), 'body'),
        'skirt.bottom': (figure.skirt(build), 'body'),
        'lapskirt.bottom': (figure.lap_skirt(build), 'body'),
        'body.skin': (figure.neck(build), 'body'),
        'vest.dyed': (shell, 'body'),
        'vest': (bands, 'body'),
        'apron.dyed': (figure.apron(build), 'body'),
        'braces.dyed': (figure.braces(build), 'body'),
        'rucksack.dyed': (sack, 'body'),
        'rucksack': (straps, 'body'),
        'bands': (round_hem, 'body'),
        'belt': (figure.belt(build), 'body'),
        'arm.l.top': (figure.upper_arm(build), 'arm.l'),
        'forearm.l.top': (figure.forearm(build), 'forearm.l'),
        'forearm.l.skin': (figure.hand(build), 'forearm.l'),
        'forearm.l.band': (round_sleeve, 'forearm.l'),
        'leg.l.bottom': (figure.thigh(build), 'leg.l'),
        'shin.l.bottom': (figure.shin(build), 'shin.l'),
        'shin.l.band': (round_leg, 'shin.l'),
        'foot.l.shoe': (figure.shoe(build), 'foot.l'),
    }
    # A shoulder slopes away from the neck, so each side has its own; every other limb is the same
    # on both sides of its own middle, and the right side draws the left one's shape.
    shapes['arm.r.top'] = (figure.upper_arm(build, RIGHT), 'arm.r')
    copies = {}
    for one, (shape, joint) in list(shapes.items()):
        if '.l.' in one and one.replace('.l.', '.r.') not in shapes:
            copies[one.replace('.l.', '.r.')] = (one, joint[:-1] + 'r')
    wrist, palm = build['hand'][0], build['hand'][1]
    points = {'crown': ((0, ny, build['crown']), 'head')}
    for side, s in (('l', LEFT), ('r', RIGHT)):
        points['hand.' + side] = ((s * sx, 0, (wrist + palm) / 2 - 0.02), 'forearm.' + side)

    # Each part is shaded by itself and by what is always beside it, never by a limb, which moves,
    # nor by a thing that may be left off; a thing worn over the trunk is shaded by the trunk as well.
    among = {
        'shirt.top': ['body.skin'],
        'jacket.top': ['body.skin'],
        'body.skin': ['shirt.top'],
        'vest.dyed': ['body.skin', 'vest'],
        'vest': ['vest.dyed'],
        'apron.dyed': ['shirt.top', 'trousers.bottom'],
        'braces.dyed': ['shirt.top'],
        'rucksack.dyed': ['shirt.top', 'rucksack'],
        'rucksack': ['shirt.top', 'rucksack.dyed'],
        'bands': ['jacket.top'],
        'belt': ['jacket.top'],
        'forearm.l.band': ['forearm.l.top'],
        'shin.l.band': ['shin.l.bottom'],
        'forearm.l.skin': ['forearm.l.top'],
        'shin.l.bottom': ['foot.l.shoe'],
        'foot.l.shoe': ['shin.l.bottom'],
    }
    return assemble(source, COLOURS, joints, shapes, copies=copies, among=among, points=points,
                    far=figure.far(build), floor=('foot.l.shoe',), shade=dict(darkest=0.7, reach=0.22))


def headwear(source):
    """Makes the file of the head, its hair and everything worn on it."""
    made, eyes = heads.head()
    helmet, shield = heads.fire_helmet()
    cap, peak = heads.officer_cap()
    shapes = {
        'head': eyes, 'head.skin': made,
        'short.hair': heads.short_hair(), 'long.hair': heads.long_hair(), 'bun.hair': heads.bun_hair(),
        'beard.hair': heads.beard(),
        'straw.dyed': heads.straw_hat(), 'cap.dyed': heads.flat_cap(), 'beanie.dyed': heads.beanie(),
        'hardhat.dyed': heads.hard_hat(), 'climbing.dyed': heads.climbing_helmet(),
        'fire.dyed': helmet, 'fire': shield, 'officer.dyed': cap, 'officer': peak, 'lamp': heads.lamp(),
        'goggles': heads.goggles(),
    }
    wide, deep, tall = heads.STYLE
    for shape in shapes.values():
        for point in shape.points:
            point.x, point.y, point.z = point.x * wide, point.y * deep, point.z * tall + heads.LIFT
    # Hair and hats are shaded by the head they sit on, and the head by none of them.
    among = {one: ['head.skin'] for one in shapes if one not in ('head', 'head.skin')}
    among.update({'head': ['head.skin'], 'fire': ['fire.dyed'], 'officer': ['officer.dyed'], 'lamp': ['hardhat.dyed'],
                  'goggles': ['beanie.dyed']})
    far = heads.far()
    for point in far.points:
        point.x, point.y, point.z = point.x * wide, point.y * deep, point.z * tall + heads.LIFT
    return assemble(source, COLOURS, {'head': ((0, 0, heads.LIFT), None)},
                    {one: (shape, 'head') for one, shape in shapes.items()}, among=among,
                    points={'crown': ((0, 0, heads.LIFT + heads.CROWN * tall), 'head')}, far={'far': (far, 'head')},
                    shade=dict(darkest=0.7, reach=0.22))


__all__ = ['COLOURS', 'assemble', 'figure', 'headwear', 'heads', 'person']
