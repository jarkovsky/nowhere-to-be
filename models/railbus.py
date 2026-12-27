# The railbus: the short diesel railcar of the country's branch lines, a bus body on two axles, with a
# cab at each end. A flat face with two great windscreens that lean back a little, a visor over
# them that follows the arch of the roof, square buffers, six windows a side between two pairs of
# narrow doors, and its engine hung under the floor. White below and blue above in today's
# livery, with navy doors, visor and snow plough.
# Blender -b --factory-startup -P models/railbus.py
import math
import os
import sys

from mathutils import Matrix

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.rails import SOOT, lining, oval, small, wheelset  # noqa: E402

WHITE_SIDE, SKY, NAVY, ROOF = '#e6e8e4', '#2f7fc4', '#27355f', '#c3c9ca'
YELLOW, FRAMES, ALLOY, GLASS = '#e3b03c', '#2f3536', '#c9ced0', '#22323a'
# Glass as the sky lights it, for the far shape, which has none of its own.
PANE = '#4b5964'
LAMP_CASE, COCK, HATCH, RUST = '#d5d8d5', '#b3392c', '#1f2a4b', '#4a433c'

# The body: half its length and width, its foot, the band under the windows, the gutter.
END, HALF, FOOT, BAND_LOW, BAND_HIGH, GUTTER, RISE = 6.62, 1.52, 0.98, 1.85, 1.95, 3.13, 0.30
FACE = 7.1
AXLE, RADIUS = 4.0, 0.42
# The leaning part of the face, from its foot to the visor, and the visor over it.
SCREEN_FOOT, SCREEN_TOP, BROW = (END, BAND_HIGH), (END - 0.11, 3.10), (END - 0.17, 3.24)
PITCH = 1.5
SLICES = {0: [-1.2, -0.8, -0.4, 0.0, 0.4, 0.8, 1.2]}
FAR_SLICES = {0: [-0.8, 0.0, 0.8]}


def bow(u, y, z):
    """The face is bent across: its corners stand further back than its middle."""
    return -math.copysign(0.15 * u * u * step(6.28, 6.46, abs(y)), y)


SHAPE = dict(crown=lambda y: RISE, span=(3.02, 3.24), bow=bow, lean=lambda z: 0.05 * max(0.0, min(1.0, (z - BAND_HIGH) / (GUTTER + 0.1 - BAND_HIGH))))
OUTLINE = [
    (END, FOOT), SCREEN_FOOT, SCREEN_TOP, BROW,
    (-BROW[0], BROW[1]), (-SCREEN_TOP[0], SCREEN_TOP[1]), (-SCREEN_FOOT[0], SCREEN_FOOT[1]), (-END, FOOT),
]


def both(solid):
    """What stands at one end, and the same at the other."""
    twin = copy(solid)
    twin.transform(Matrix.Rotation(math.pi, 4, 'Z'))
    return join(solid, twin)


def on(solid, slices=None):
    """A fitting made on the straight body, bent as the body is."""
    return rides(solid, HALF, slices, **SHAPE)


def screens():
    """The two windscreens, on the plane of the leaning face."""
    plane, origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    return [([(a, 0.11, 0.1), (b, 0.11, 0.1), (b - (0.02 if k else 0), length - 0.03, 0.12), (a + (0 if k else 0.02), length - 0.03, 0.12)], plane, origin) for k, (a, b) in enumerate(((-1.42, -0.05), (0.05, 1.42)))]


def far_screen():
    left, right = screens()
    return [left[0][0], right[0][1], right[0][2], left[0][3]], left[1], left[2]


def doorway(sign):
    a, b = sorted((sign * 4.66, sign * 5.57))
    return [(a, FOOT - 0.1), (b, FOOT - 0.1), (b, 3.07), (a, 3.07)]


def side_windows():
    side = [[(y - 0.665, 2.04, 0.1), (y + 0.665, 2.04, 0.1), (y + 0.665, 2.92, 0.1), (y - 0.665, 2.92, 0.1)] for y in (PITCH * (k - 2.5) for k in range(6))]
    slim = []
    for sign in (1, -1):
        for near, far_ in ((5.78, 6.18), (4.91, 5.32)):
            a, b = sorted((sign * near, sign * far_))
            slim.append([(a, 2.03, 0.055), (b, 2.03, 0.055), (b, 2.93, 0.055), (a, 2.93, 0.055)])
    return side, slim


def livery(solid):
    """White, a navy line, blue, and the roof: the colours change along level lines, which are sliced in."""
    slice_at(solid, 2, [BAND_LOW, BAND_HIGH, GUTTER])

    def colour(low, high, ink_):
        paint(solid, ink_, lambda at: low < at.z < high)

    colour(BAND_LOW, BAND_HIGH, NAVY)
    colour(BAND_HIGH, GUTTER, SKY)
    paint(solid, ROOF, lambda at: at.z > GUTTER)
    # The visor at each end is the piece of the roof's edge that looks ahead.
    slice_at(solid, 1, [-6.33, 6.33], lambda face: face.calc_center_median().z > GUTTER)
    paint(solid, NAVY, lambda at: at.z > GUTTER and abs(at.y) > 6.33)


def cuts(solid, far):
    livery(solid)
    side, origin = side_plane(HALF, 0, 0)
    windows, slim = side_windows()
    if far:
        # From far off the six windows are one dark band, and the two of the face another.
        windows, slim = [[(-4.4, 2.06), (4.4, 2.06), (4.4, 2.9), (-4.4, 2.9)]], [slim[1], slim[3]]
    for sign in (1, -1):
        window(solid, doorway(sign), side, origin, 0.02, colour=NAVY)
    for outline in windows + slim if far else []:
        window(solid, outline, side, origin, 0.03, colour=PANE, far=True)
    for outline, plane, at in [far_screen()] if far else screens():
        for turned in (False, True):
            piece = prism(rounded(outline, 2) if not far else [p[:2] for p in outline], -0.03, 0.6, PANE if far else SEAL, plane, at)
            if turned:
                piece.transform(Matrix.Rotation(math.pi, 4, 'Z'))
            cut(solid, piece)


def body(m):
    far = m.far
    corners = [(upright, 0.11, 2)]
    shell = panel(OUTLINE, HALF, WHITE_SIDE, far, edge=0, corners=[] if far else corners, cuts=lambda solid: cuts(solid, far), slices=FAR_SLICES if far else SLICES, pitch=0, **SHAPE)
    m.add('trim', shell, 32)
    if far:
        return
    side, origin = side_plane(HALF, 0, 0)
    windows, slim = side_windows()
    # The frames stand a little proud of the sides, and the glass lies in them.
    for outlines, colour, wide, steps in ((windows, ALLOY, 0.055, 2), (slim, SEAL, 0.04, 1)):
        for outline in outlines:
            ring = [(HALF, y, z) for y, z in rounded(outline, steps)]
            small(m, on(mirrored(lining(ring, (1, 0, 0), wide, colour, 0.014))))
    for outline in windows:
        # The lower part is one pane; the part over the bright rail slides down.
        middle = (outline[0][0] + outline[1][0]) / 2
        a, b = middle - 0.655, middle + 0.655
        for pane_ in ([(a, 2.05, 0.09), (b, 2.05, 0.09), (b, 2.575), (a, 2.575)], [(a, 2.625), (b, 2.625), (b, 2.91, 0.09), (a, 2.91, 0.09)]):
            m.add('glass', on(pane(pane_, side, origin, GLASS, sunk=-0.004, steps=1, margin=0.004, deep=0.05)), 60, casts=False)
        small(m, on(mirrored(box((0.014, 1.31, 0.055), (HALF + 0.004, middle, 2.6), ALLOY))))
    for outline in slim:
        m.add('glass', on(pane(outline, side, origin, GLASS, sunk=-0.004, steps=1, margin=0, deep=0.06)), 60, casts=False)
    for outline, plane, at in screens():
        shape_ = grown_in(outline, 0.028)
        m.add('glass', both(on(pane(shape_, plane, at, GLASS, sunk=0.02, both=False, steps=2, margin=0, deep=0.12), SLICES)), 60, casts=False)


def grown_in(outline, by):
    """An outline with rounded corners drawn in by `by`."""
    middle = [(min(p[k] for p in outline) + max(p[k] for p in outline)) / 2 for k in (0, 1)]
    return [(a - math.copysign(by, a - middle[0]), b - math.copysign(by, b - middle[1]), r - by * 0.6) for a, b, r in outline]


def face(m):
    """What is on the front below the glass: lamps, buffers, the plough with its yellow edge."""
    far = m.far
    # The plough, which starts under the white at the sides and between the buffers higher up.
    plough = [(HALF - 0.02, FOOT + 0.01), (0.99, 0.33), (-0.99, 0.33), (-HALF + 0.02, FOOT + 0.01)]
    solid = prism(plough, END - 0.95, END - 0.05, NAVY, FRONT)
    slice_at(solid, 2, [0.47])
    paint(solid, YELLOW, lambda at: at.z < 0.47 and at.y > END - 0.06)
    m.add('trim', both(on(solid, FAR_SLICES if far else SLICES)))
    apron = prism([(-1.0, FOOT - 0.02), (1.0, FOOT - 0.02), (1.0, 1.2), (-1.0, 1.2)], END - 0.3, END + 0.012, NAVY, FRONT)
    if not far:
        m.add('trim', both(on(apron, SLICES)))
    for x in (-1.14, 1.14):
        case = prism([(x - 0.29, 1.55), (x + 0.29, 1.55), (x + 0.29, 1.84), (x - 0.29, 1.84)], END - 0.12, END + 0.07, LAMP_CASE, FRONT)
        if not far:
            m.add('trim', both(on(case)))
        for side in (-1, 1):
            at = x + side * 0.145
            inner = side * x < 0
            part, lens = ('lamp.head', WARM) if inner else ('lamp.tail', RED)
            y = END + 0.07 + bow(at / HALF, END, 1.7)
            if far:
                m.add(part, both(box((0.21, 0.1, 0.21), (at, y - 0.02, 1.695), lens)), 180)
                continue
            ring = lathe([(0.086, 0.0), (0.126, -0.01), (0.112, 0.03)], 11, FRAMES, axis=1)
            small(m, both(move(ring, (at, y, 1.695))))
            m.add(part, both(move(lathe([(0, -0.02), (0.096, 0.004), (0, 0.022)], 11, lens, axis=1), (at, y, 1.695))), 180)
        if not far:
            small(m, both(box((0.07, 0.05, 0.06), (x, END - 0.02 + bow(x / HALF, END, 1.8), 1.875), COCK)))
    # The two lamps in their oval at the top of the visor.
    brow = END - 0.14
    if far:
        m.add('lamp.head', both(box((0.4, 0.1, 0.17), (0, brow - 0.02, 3.31), WARM)), 180)
    else:
        m.add('trim', both(prism(oval(0, 3.315, 0.26, 0.135, 12), brow - 0.2, brow + 0.03, SEAL, FRONT)), 50, casts=False)
        for x in (-0.115, 0.115):
            m.add('lamp.head', both(move(lathe([(0, -0.02), (0.08, 0.004), (0, 0.02)], 10, WARM, axis=1), (x, brow + 0.03, 3.315))), 180)
    # Square buffers on round stocks.
    for x in (-0.875, 0.875):
        head = rounded([(x - 0.23, 0.9, 0.09), (x + 0.23, 0.9, 0.09), (x + 0.23, 1.25, 0.09), (x - 0.23, 1.25, 0.09)], 1)
        plate_ = prism([p[:2] for p in head] if not far else [(x - 0.2, 0.92), (x + 0.2, 0.92), (x + 0.2, 1.24), (x - 0.2, 1.24)], 6.6 if far else FACE - 0.07, FACE, SOOT, FRONT)
        m.add('trim', both(plate_), 180 if far else 40)
        if not far:
            stock = lathe([(0, 6.4), (0.13, 6.42), (0.112, 6.77), (0.075, 6.79), (0.075, FACE - 0.05), (0, FACE - 0.04)], 9, FRAMES, axis=1)
            small(m, both(move(stock, (x, 0, 1.075))), casts=True)
    if far:
        return
    # The hook with its coupling, the hoses with their red cocks, and steps for the shunter.
    front = END + 0.01
    small(m, both(box((0.17, 0.05, 0.5), (0, front, 0.9), FRAMES)))
    small(m, both(pipe([(0, front, 1.04), (0, front + 0.22, 1.04), (0, front + 0.28, 1.1), (0, front + 0.22, 1.15)], 0.032, FRAMES, 5)))
    small(m, both(mirrored(bar((0.045, front + 0.21, 1.05), (0.05, front + 0.12, 0.76), 0.028, 0.028, FRAMES, up=(1, 0, 0)))))
    for x in (-0.5, 0.5):
        small(m, both(pipe([(x, front - 0.06, 1.02), (x, front + 0.1, 1.0), (x * 1.05, front + 0.14, 0.72), (x * 0.92, front - 0.03, 0.42)], 0.028, SOOT, 5)))
        small(m, both(box((0.11, 0.09, 0.07), (x, front + 0.05, 1.02), COCK)))
    # Wipers, hung from over the glass, each down to the middle of the face.
    plane, origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)

    def spot(x, up, out=0.02):
        at = origin + plane[0] * x + plane[1] * up + plane[2] * out
        at.y += bow(x / HALF, at.y, at.z)
        return at

    for sign in (-1, 1):
        small(m, both(bar(spot(sign * 0.75, length + 0.0), spot(sign * 0.28, length - 0.42), 0.022, 0.018, SOOT, up=plane[2])))
        small(m, both(bar(spot(sign * 0.30, length - 0.2), spot(sign * 0.25, length - 0.7), 0.022, 0.018, SOOT, up=plane[2])))


def sides(m):
    """The doors' feet, handles and rails, the mirrors, and the line of the gutter."""
    far = m.far
    for y in (5.115, -5.115):
        m.add('trim', mirrored(box((0.09, 0.91, 0.3), (HALF - 0.065, y, 0.86), NAVY)), 180 if far else 40)
        if far:
            continue
        way = math.copysign(1, y)
        small(m, mirrored(box((0.22, 0.95, 0.035), (HALF - 0.1, y, 0.60), RUST)))
        small(m, mirrored(box((0.02, 0.95, 0.045), (HALF + 0.015, y, 0.60), YELLOW)))
        for end in (-0.42, 0.42):
            small(m, mirrored(bar((HALF - 0.13, y + end, 0.72), (HALF - 0.13, y + end, 0.6), 0.03, 0.03, FRAMES, up=(0, 1, 0))))
        small(m, mirrored(box((0.03, 0.05, 0.36), (HALF + 0.002, y + way * 0.3, 1.32), LAMP_CASE)))
        small(m, mirrored(pipe([(HALF - 0.01, y + way * 0.55, 1.98), (HALF + 0.055, y + way * 0.55, 1.95), (HALF + 0.055, y + way * 0.55, 1.2), (HALF - 0.01, y + way * 0.55, 1.17)], 0.016, ALLOY, 5)))
        # The line down the middle of the two leaves.
        small(m, mirrored(box((0.012, 0.02, 1.0), (HALF - 0.017, y - way * 0.33, 1.45), HATCH)))
        # The mirrors by the cabs' windows.
        for z in (2.2, 2.72):
            small(m, mirrored(bar((HALF - 0.07, way * 6.26, z), (HALF + 0.17, way * 6.24, z), 0.02, 0.02, SOOT)))
        m.add('trim', mirrored(soften(box((0.17, 0.1, 0.36), (HALF + 0.17, way * 6.22, 2.46), SOOT), 0.03, 1)), 60, casts=False)
    if not far:
        # The gutter, a thin bright edge under the roof.
        small(m, mirrored(box((0.03, 12.3, 0.03), (HALF - 0.045, 0, GUTTER + 0.012), '#aab2b4')))


def under(m):
    """The frame, the axles in their boxes with a spring each side, and the engine and tanks behind their covers."""
    far = m.far
    m.add('trim', box((2.3, 11.6, 0.28), (0, 0, 0.86), FRAMES))
    for name, y in (('wheel.front', AXLE), ('wheel.rear', -AXLE)):
        pair = wheelset(RADIUS, '#5a5f60', 7 if far else 15, plain=far)
        if name == 'wheel.front' or far:
            m.stand(name, pair, (0, y, RADIUS), 180 if far else 40)
        else:
            m.stand(name, None, (0, y, RADIUS), like='wheel.front')
        if far:
            m.add('trim', mirrored(box((0.2, 1.5, 0.4), (1.02, y, 0.62), FRAMES)), 180)
            continue
        m.add('trim', mirrored(soften(box((0.2, 0.3, 0.26), (0.98, y, RADIUS), FRAMES), 0.03, 1)), 60)
        small(m, mirrored(box((0.07, 1.42, 0.12), (0.98, y, 0.33), FRAMES)))
        for end in (-0.52, 0.52):
            # A coil spring: rings of light and dark.
            rings = [(0, 0.36)]
            for k in range(3):
                rings += [(0.1, 0.40 + 0.12 * k), (0.075, 0.46 + 0.12 * k)]
            rings += [(0, 0.76)]
            small(m, mirrored(move(lathe(rings, 6, '#565c5d', axis=2), (0.98, y + end, 0))))
    cover = [(2.42, 0.97), (2.42, 0.62, 0.05), (2.2, 0.46, 0.06), (-1.5, 0.46, 0.06), (-1.66, 0.62, 0.05), (-1.66, 0.97)]
    skirt = prism(rounded(cover, 1), 1.0, HALF - 0.09, NAVY)
    for v in skirt.verts:
        # The cover is tucked in towards its foot.
        if v.co.x > 1.2:
            v.co.x -= 0.16 * (1 - step(0.44, 0.9, v.co.z))
    m.add('trim', mirrored(skirt), 180 if far else 40)
    if far:
        return
    m.add('trim', box((1.9, 3.9, 0.36), (0, 0.38, 0.6), FRAMES))
    for y in (1.05, -0.35):
        small(m, mirrored(bar((HALF - 0.09, y, 0.95), (HALF - 0.21, y, 0.52), 0.016, 0.02, HATCH, up=(0, 1, 0))))
    small(m, mirrored(move(lathe([(0, 0), (0.15, 0), (0.135, 0.03), (0, -0.02)], 11, FRAMES), (HALF - 0.175, 1.72, 0.71))))
    # The louvred battery box behind it, the air tanks and a silencer.
    m.add('trim', mirrored(box((0.42, 0.9, 0.42), (1.1, -2.2, 0.72), '#4c5254')))
    for z in (0.6, 0.71, 0.82):
        small(m, mirrored(box((0.02, 0.8, 0.03), (1.315, -2.2, z), FRAMES)))
    m.add('trim', mirrored(move(lathe([(0, -0.42), (0.14, -0.37), (0.14, 0.37), (0, 0.42)], 8, FRAMES, axis=1), (0.98, 2.92, 0.66))), 95)


def roof(m):
    """On the roof: the vents, and by one end the two aerials."""
    top = GUTTER + 0.11 + RISE
    for y in () if m.far else (3.4, 0.4, -2.6):
        lid = box((0.62, 0.72, 0.09), (0, y, top + 0.01), '#a9b0b1')
        m.add('trim', lid)
    if m.far:
        return
    m.add('trim', soften(box((0.34, 0.5, 0.12), (0.55, 1.6, top - 0.03), '#8d9495'), 0.02, 1))
    for y in (5.75, -5.75):
        small(m, pipe([(-0.1, y, top - 0.06), (-0.1, y, top + 0.36)], 0.036, NAVY, 6))
        small(m, box((0.4, 0.018, 0.018), (-0.1, y, top + 0.16), NAVY))
        small(m, pipe([(0.4, y - math.copysign(0.75, y), top - 0.06), (0.4, y - math.copysign(0.75, y), top + 0.22)], 0.022, NAVY, 5))


def build(m):
    body(m)
    face(m)
    sides(m)
    under(m)
    roof(m)


make('traffic', build, __file__, paintable=False)
