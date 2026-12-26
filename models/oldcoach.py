# The old coach: a touring coach of the years before flat fronts, its engine out ahead under a
# long bonnet between round wings, a rack of luggage on its roof. Red below a bright strip,
# cream above. Blender -b --factory-startup -P models/oldcoach.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

RED_PAINT, CREAM, CHROME = '#8f3b35', '#efe6cc', '#b8bcb5'

# The wheels. The back axle stands well ahead of the tail, as a coach's does.
FRONT_AXLE, REAR_AXLE = 2.485, -2.485
RADIUS, RIM = 0.5, 0.28
FRONT_OUT, FRONT_TYRE = 0.92, 0.24
REAR_OUT, REAR_TYRE = 0.84, 0.44

# The body behind the bonnet.
BODY = dict(
    front=1.75,
    back=-4.585,
    half=1.12,
    foot=0.52,
    belt=1.62,
    roof=2.72,
    rake=0.24,
    tuck=0.5,
    corner=0.2,
    crest=0.36,
    crest_back=0.6,
    arch=dict(half=0.6, rise=0.5, power=2.6),
    axles=[(REAR_AXLE, RADIUS)],
)
SCUTTLE, TAIL, HALF, TOP = BODY['front'], BODY['back'], BODY['half'], BODY['roof']
SILL, HEAD = 1.68, 2.36
GLAZING = dict(both=bays(first=1.2, pitch=1.04, width=0.94, count=5, sill=SILL, head=HEAD))
LINES = dict(right=door_lines(0.2, 1.26, 0.58, 2.46, leaves=1))
TONES = [(-1, 1.5, RED_PAINT), (1.5, 1.56, CHROME)]
SCREEN = [([(0.05, 1.72, 0.03), (0.86, 1.72, 0.08), (0.86, 2.34, 0.08), (0.05, 2.34, 0.03)], True)]
REAR = [(oblong(-0.6, 0.6, 1.78, 2.24, 0.1), False)]

# The bonnet: where the radiator stands, half its width there and at the body, and its heights.
NOSE, NARROW, WIDE = 3.2, 0.44, 0.76
BONNET_FOOT, BONNET_FRONT, BONNET_BACK = 0.64, 1.58, 1.72


def bonnet(far):
    """The bonnet, narrowing to the radiator, with the hinge along its top and louvres in its sides."""
    profile = [(NOSE, BONNET_FOOT), (NOSE, BONNET_FRONT), (SCUTTLE - 0.06, BONNET_BACK), (SCUTTLE - 0.06, BONNET_FOOT)]

    def cuts(solid):
        if far:
            return
        top, origin, length = raked_plane((NOSE, BONNET_FRONT), (SCUTTLE - 0.06, BONNET_BACK))
        groove(solid, [(0, 0.04), (0, length - 0.1)], top, origin, both=False)
        side, at = side_plane(WIDE, 0, 0)
        for k in range(4):
            y = 2.15 + 0.2 * k
            groove(solid, [(y, 1.02), (y, 1.4)], side, at, 0.03)

    return panel(
        profile,
        WIDE,
        RED_PAINT,
        far,
        edge=0.02,
        corners=[(lambda e: all(abs(v.co.x) > WIDE - 1e-4 and v.co.z > 1.5 for v in e.verts), 0.13, 3)],
        cuts=cuts,
        slices={1: [1.9, 2.4, 2.9]},
        pitch=0,
        plan=line((SCUTTLE - 0.06, WIDE), (NOSE, NARROW)),
    )


def radiator(m):
    """The radiator: a bright shell with a rounded top, its core dark behind upright bars."""
    shell = prism(rounded([(-0.4, 0.62, 0.03), (0.4, 0.62, 0.03), (0.42, 1.66, 0.17), (-0.42, 1.66, 0.17)], 2 if m.far else 3), NOSE - 0.1, NOSE + 0.07, CHROME, FRONT)
    if not m.far:
        soften(shell, 0.02, 1)
        window(shell, [(-0.33, 0.7, 0.02), (0.33, 0.7, 0.02), (0.35, 1.56, 0.12), (-0.35, 1.56, 0.12)], FRONT, (0, NOSE + 0.07, 0), 0.04, both=False, steps=2, colour=GRILLE)
        for k in range(5):
            m.add('trim', box((0.02, 0.03, 0.8), (-0.24 + 0.12 * k, NOSE + 0.045, 1.12), CHROME))
    m.add('trim', shell)


def luggage(m, front, back, half, z):
    """The rack on the roof, a rail round it on four legs with bars across, and the cases strapped to it."""
    if m.far:
        m.add('trim', box((half * 2, front - back, 0.2), (0, (front + back) / 2, z + 0.08), '#8a5a38'))
        return
    m.add('trim', pipe(loop_of(front, back, half, z + 0.12, 0.12, 2), 0.02, DARK, 5, loop=True), 70)
    for k in range(4):
        m.add('trim', box((half * 2, 0.06, 0.025), (0, back + 0.2 + (front - back - 0.4) * k / 3, z + 0.01), DARK))
    for y in (front - 0.25, back + 0.25):
        m.add('trim', mirrored(box((0.03, 0.03, 0.2), (half, y, z + 0.03), DARK)))
    cases = [((-0.28, -1.25), (0.55, 0.85, 0.3), '#8a5a38', '#6f462b'), ((0.3, -2.05), (0.5, 0.7, 0.26), '#5d6f78', '#4b5a62'), ((-0.1, -2.85), (0.95, 0.42, 0.26), '#b98d4f', '#a57b40')]
    for (x, y), (w, l, h), colour, lid in cases:
        case = box((w, l, h * 0.7), (x, y, z + 0.03 + h * 0.35), colour)
        m.add('cargo', join(case, box((w + 0.02, l + 0.02, h * 0.3), (x, y, z + 0.03 + h * 0.85), lid)))


def build(m):
    far = m.far
    saloon(m, BODY, CREAM, TONES, SCREEN, REAR, GLAZING, LINES)
    m.add('painted', bonnet(far))
    radiator(m)

    # The front wings, each a round sweep over its wheel, and what shows between them.
    wing = flare(FRONT_AXLE, RADIUS, 0.62, 0.6, 0.045, 0.42, 1.08, RED_PAINT, 2.2, 5 if far else 8, feet=(0.64, 0.46), far=far)
    m.add('painted', mirrored(wing), 50)
    m.add('trim', box((0.8, 1.6, 0.26), (0, 2.5, 0.56), UNDER))
    rails(m, NOSE + 0.17, SCUTTLE - 0.1, x=0.34, top=0.66, depth=0.14, width=0.07)
    axle(m, FRONT_AXLE, 0.44, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    axle(m, REAR_AXLE, RADIUS, REAR_OUT - REAR_TYRE / 2 + 0.02)

    # The headlamps in their bowls beside the radiator, and the lamps behind.
    if not far:
        bowl = lathe([(0, -0.2), (0.07, -0.17), (0.125, -0.06), (0.135, 0.0), (0, 0.0)], 10, CHROME, axis=1)
        m.add('trim', mirrored(move(bowl, (0.62, NOSE - 0.04, 1.12))), 50)
        m.add('trim', mirrored(box((0.2, 0.05, 0.05), (0.5, NOSE - 0.14, 1.12), CHROME)))
    round_lamp(m, 'lamp.head', (0.62, NOSE - 0.04, 1.12), 0.12, bezel=CHROME, proud=0.03)
    round_lamp(m, 'lamp.tail', (0.86, TAIL, 1.1), 0.06, -1, bezel=CHROME, lens=RED, proud=0.025)
    bumper(m, NOSE + 0.14, 0.06, 0.56, 0.11, 1.0, CHROME, corner=0.05)
    bumper(m, TAIL + 0.02, 0.09, 0.56, 0.11, HALF - 0.08, CHROME, facing=-1, corner=0.06)
    if not far:
        m.add('trim', mirrored(box((0.05, 0.22, 0.05), (0.34, NOSE + 0.1, 0.62), FRAME)))
        m.add('trim', box((0.58, 0.02, 0.17), (0, NOSE + 0.19, 0.47), DARK))
        mirror(m, (HALF - 0.04, SCUTTLE - 0.2, 2.0), 0.18, (0.13, 0.2))
        front, origin, _ = raked_plane((SCUTTLE, BODY['belt']), (SCUTTLE - BODY['rake'], TOP), 1)
        wipers(m, front, origin + front[1] * 0.12, 0.82)
        handle(m, (HALF + 0.012, 0.36, 1.36), 0.14, CHROME, both=False)
        m.add('trim', box((0.2, 0.9, 0.04), (HALF + 0.02, 0.73, 0.5), DARK))

    # The luggage on the roof.
    luggage(m, -0.7, -3.3, 0.72, TOP + 0.08)

    fit_axles(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM, colour=RED_PAINT, **ROAD)

    m.point('plate.front', (0, NOSE + 0.201, 0.47))
    m.point('plate.rear', (0, TAIL - 0.001, 0.82), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.05, 1.12))
    m.point('seat', (-0.5, 1.15, 1.7))


make('traffic', build, __file__, paintable=False)
