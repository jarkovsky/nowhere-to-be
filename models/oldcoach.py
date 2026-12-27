# The old coach: a touring coach of the years before flat fronts. Its engine is out ahead under a
# long bonnet with a domed cap over an upright grille of rounded ribs, between black pontoon wings
# with the lamps standing on them. The body behind is round in every direction, with a windscreen of two
# arched halves, five windows a side of which the first and the last are cut to the curve of the roof, a
# broad bright strip below them and bright joints down its sides. On the roof is a rack of luggage, with a ladder
# down the back. Red below the strip, cream above. Blender -b --factory-startup -P models/oldcoach.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import *  # noqa: E402,F403
from kit.vehicle.skin import Skin, curve, tidy_flat, whole  # noqa: E402

RED_PAINT, CREAM, CHROME, BLACK = '#8f3b35', '#efe6cc', '#b8bcb5', '#1b1d1f'

# The wheels: the back axle stands well ahead of the tail, as a coach's does.
FRONT_AXLE, REAR_AXLE = 2.32, -2.32
RADIUS, RIM = 0.47, 0.27
ARCH = dict(half=0.53, rise=0.59, power=2.0)

# --- The body behind the bonnet, from the skirt up ---------------------------------------------
HEIGHTS = (0.45, 0.62, 1.05, 1.73, 2.05, 2.38, 2.62, 2.80)
FRONT_AT = curve((0.45, 1.36), (1.05, 1.42), (1.73, 1.46), (2.05, 1.43), (2.38, 1.36), (2.62, 1.22), (2.80, 0.88))
BOW = curve((0.45, 0.34), (1.73, 0.36), (2.38, 0.36), (2.80, 0.40))
HALF = curve((0.45, 1.09), (0.62, 1.14), (1.05, 1.17), (1.73, 1.175), (2.05, 1.155), (2.38, 1.10), (2.62, 1.01), (2.80, 0.82))
BACK_AT = curve((0.45, -4.24), (0.62, -4.31), (1.05, -4.38), (1.73, -4.37), (2.05, -4.30), (2.38, -4.14), (2.62, -3.93), (2.80, -3.56))
STERN = curve((0.45, 0.52), (1.73, 0.56), (2.80, 0.46))


def roof(x, y, s, u):
    """The roof rises from its round shoulders to a crown."""
    along = min(1.0, (0.88 - y) / 1.0, (y + 3.56) / 1.0)
    return 2.80 + 0.17 * (1 - u**2.0) * max(0.0, along) ** 0.6


def body_cage(far):
    heights, ends = ((0.45, 1.05, 1.73, 2.38, 2.80), [0, 0.55, 0.90, 1.0]) if far else (HEIGHTS, [0, 0.36, 0.68, 0.89, 0.98, 1.0])
    front, back = oval_row(ends), oval_row(ends, 1.75)
    return coach_cage(heights, FRONT_AT, BOW, HALF, BACK_AT, STERN, front, [0.12, 0.50, 0.88], back[::-1], roof)


# --- What is on it: along and up on the sides, across and up on the ends --------------------------
SILL, HEAD = 1.90, 2.58
FIRST = [(0.86, SILL, 0.05), (1.10, SILL, 0.05), (1.06, 2.20, 0.12), (0.93, HEAD - 0.02, 0.06), (0.86, HEAD, 0.05)]
LAST = [(-3.80, SILL, 0.10), (-2.98, SILL, 0.08), (-2.98, HEAD, 0.08), (-3.40, HEAD, 0.14), (-3.68, 2.40, 0.18), (-3.79, 2.16, 0.12)]
BAYS = [(0.71, -0.13), (-0.27, -1.53), (-1.66, -2.86)]
DOOR = (0.79, -0.20)
JOINTS = (0.80, -0.20, -1.595, -2.92, -3.88)
SCREEN = [(0.03, 1.955, 0.06), (1.00, 1.885, 0.14), (1.00, 2.28, 0.16), (0.80, 2.51, 0.22), (0.42, 2.565, 0.2), (0.03, 2.58, 0.05)]
REAR = whole([(0, 1.90), (0.74, 1.90, 0.10), (0.72, 2.32, 0.18), (0.52, 2.50, 0.18), (0, 2.55)])
STRIP = (1.735, 1.85)


def livery(body):
    belt_print(body, 0, STRIP[0], RED_PAINT)
    # The doors of the hold, at the back, reach up to the window.
    body.print(whole([(0, 0.8), (0.79, 0.8), (0.79, 1.84), (0, 1.84)]), 'back', RED_PAINT, both=False)


def dress(m, body):
    """The bright strip under the windows and the joints down the sides."""
    a, b = 1.04, -3.86
    m.add('trim', mirrored(sweep([[Vector((flank(body, y, z) + out, y, z)) for z, out in ((STRIP[0], -0.02), (STRIP[0], 0.008), (1.79, 0.016), (STRIP[1], 0.008), (STRIP[1], -0.02))] for y in (a, 0.5, -3.0, b)], CHROME)), 50, casts=False)
    laid(m, body, [[(y, 0.50), (y, STRIP[0])] for y in JOINTS], width=0.034, proud=0.010, colour=CHROME)
    laid(m, body, [[(-3.90, STRIP[0]), (-4.25, STRIP[0])]], width=0.03, proud=0.010, colour=RED_PAINT)
    laid(m, body, [[(-0.79, 0.80), (-0.79, 1.84)], [(0.79, 1.84), (0.79, 0.80), (0, 0.79), (-0.79, 0.80)], [(0, 0.80), (0, 1.84)]], 'back')
    # The moulding that runs over the windows, and down at both their ends.
    laid(m, body, [[(1.10, 1.86), (1.125, 2.06), (1.08, 2.30), (0.97, 2.55), (0.80, 2.655), (0.4, 2.67), (-3.0, 2.67), (-3.42, 2.64), (-3.70, 2.50), (-3.86, 2.22), (-3.90, 1.86)]], width=0.03, proud=0.012, colour='#e2d7b8')


def glass(m, body):
    if m.far:
        windows(m, body, [[(-3.80, SILL), (1.08, SILL), (0.90, HEAD), (-3.45, HEAD)]])
        windows(m, body, [SCREEN], 'front', facing=0.12)
        return windows(m, body, [REAR], 'back', False, facing=0.15)
    windows(m, body, [FIRST, LAST])
    windows(m, body, [pane(back, front, SILL, HEAD, 0.08) for front, back in BAYS])
    windows(m, body, [SCREEN], 'front', rim=0.028, facing=0.12, flat=5.0, steps=2)
    windows(m, body, [REAR], 'back', False, rim=0.028, facing=0.15, flat=5.0, steps=2)


# --- The bonnet: at each place along, its half width, the height of its shoulder and of its top --------
GRILLE_AT, GRILLE_FOOT, GRILLE_HEAD = 2.74, 0.68, 1.40
BONNET = [
    (2.765, 0.345, 1.355, 1.405),
    (2.755, 0.375, 1.375, 1.480),
    (2.70, 0.395, 1.395, 1.570),
    (2.58, 0.415, 1.415, 1.640),
    (2.30, 0.465, 1.450, 1.690),
    (1.90, 0.560, 1.500, 1.735),
    (1.36, 0.700, 1.570, 1.775),
]


def bonnet(m):
    rows = BONNET[::2] if m.far else BONNET
    rings = []
    for y, wide, shoulder, top in rows:
        rise = top - shoulder
        half = [(wide * 0.98, 0.62), (wide, shoulder), (wide * 0.955, shoulder + rise * 0.42), (wide * 0.80, shoulder + rise * 0.76), (wide * 0.45, top - rise * 0.05), (0, top)]
        if m.far:
            half = [half[0], half[1], half[3], half[5]]
        rings.append([Vector((x, y, z)) for x, z in half] + [Vector((-x, y, z)) for x, z in half[-2::-1]])
    solid = sweep(rings, RED_PAINT)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    m.add('painted', solid, 75)


def side_at(y, z):
    """How far out the side of the bonnet stands."""
    for (y0, w0, *_), (y1, w1, *_) in zip(BONNET, BONNET[1:]):
        if y1 <= y <= y0:
            return w0 + (w1 - w0) * (y0 - y) / (y0 - y1)
    return BONNET[-1][1]


def front_end(m):
    far = m.far
    # The grille: a dark core with rounded ribs across it that bow forward.
    def bowed(x, out=0.0):
        return GRILLE_AT + 0.06 * (1 - (x / 0.38) ** 2) + out

    if far:
        m.add('trim', box((0.70, 0.10, 0.72), (0, 2.75, 1.04), CREAM))
    else:
        m.add('trim', prism([(-0.33, GRILLE_FOOT), (0.33, GRILLE_FOOT), (0.365, GRILLE_HEAD), (-0.365, GRILLE_HEAD)], 2.60, GRILLE_AT + 0.02, '#24262a', FRONT))
        count = 12
        for k in range(count):
            z = GRILLE_FOOT + 0.03 + (GRILLE_HEAD - GRILLE_FOOT - 0.05) * k / (count - 1)
            half = 0.335 + 0.035 * (z - GRILLE_FOOT) / (GRILLE_HEAD - GRILLE_FOOT)
            spots = [(x * half, bowed(x * half)) for x in (-1, -0.55, 0, 0.55, 1)]
            chip(m, 'trim', sweep([[Vector((x, y + a, z + b)) for a, b in ((-0.03, -0.022), (0.016, -0.018), (0.028, 0.004), (0.010, 0.022), (-0.03, 0.022))] for x, y in spots], CREAM))
        # A frame each side of it, and the seams of the cap and of the bonnet's middle.
        chip(m, 'trim', mirrored(bar((0.350, 2.745, 0.64), (0.385, 2.735, 1.42), 0.045, 0.05, RED_PAINT)))
        spine = [(y, top + 0.002) for y, _, _, top in BONNET[3:]]
        chip(m, 'trim', sweep([[Vector((a, y, z + b)) for a, b in ((-0.009, -0.01), (0, 0.004), (0.009, -0.01))] for y, z in spine], '#5a2320'))
        # The louvred panels in its sides: cream slats in a red frame, rising a little to the back.
        front, back = 2.52, 1.48
        for k in range(6):
            low = 1.215 + 0.034 * k
            ends = [Vector((side_at(y, 0) + 0.006, y, low + (front - y) * 0.055)) for y in (front, 2.30, 1.90, back)]
            chip(m, 'trim', mirrored(sweep([[p + Vector((a, 0, b)) for a, b in ((-0.02, -0.012), (0.012, -0.010), (0.004, 0.012), (-0.02, 0.012))] for p in ends], CREAM)))
        # The seam where the cap ends, over the bonnet from side to side.
        seam = [(0.995, 1.30), (1.0, 1.44), (0.955, 1.535), (0.80, 1.617), (0.45, 1.668), (0, 1.682)]
        seam = [Vector((0.447 * a, 2.40, z)) for a, z in seam]
        chip(m, 'trim', pipe(seam + [Vector((-p.x, p.y, p.z)) for p in seam[-2::-1]], 0.006, '#4a1d1a', 3))
        # Its two catches a side.
        for y in (2.62, 1.55):
            chip(m, 'trim', mirrored(box((0.03, 0.03, 0.10), (side_at(y, 0) + 0.01, y, 1.12), BLACK)))
        laid_edge = [Vector((w + 0.004, 1.385, z)) for w, z in ((0.70, 0.9), (0.70, 1.55), (0.675, 1.66), (0.56, 1.735), (0.31, 1.772), (0, 1.782))]
        whole_edge = laid_edge + [Vector((-p.x, p.y, p.z)) for p in laid_edge[-2::-1]]
        m.add('trim', pipe(whole_edge, 0.014, CHROME, 4), 80, casts=False)


def wings(m):
    """The black pontoon wings: one round sweep from low in front of the wheel, over it and down to the body, closed
    towards the bonnet, with a rolled edge outside."""
    path = [(2.875, 0.56), (2.895, 0.78), (2.83, 1.02), (2.66, 1.21), (2.42, 1.305), (2.16, 1.29), (1.90, 1.18), (1.66, 0.99), (1.46, 0.75), (1.33, 0.48)]
    if m.far:
        path = path[::2] + path[-1:]
    # Across, as (how far out, how deep under the crown of the sweep); the skirt outside comes down to just clear of the tyre.
    axle, clear = Vector((FRONT_AXLE, RADIUS)), RADIUS + 0.085
    rings = []
    for i, (y, z) in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        along = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        into = Vector((-along.y, along.x))
        if into.dot(axle - Vector((y, z))) < 0:
            into = -into
        at = Vector((y, z))
        lip = axle + (at - axle).normalized() * clear
        lip.y = max(lip.y, 0.46)
        crown = [(0.34, at + into * 0.16), (0.46, at + into * 0.035), (0.70, at), (0.95, at + into * 0.008), (1.08, at + into * 0.045), (1.14, at + into * 0.12)]
        if m.far:
            crown = [crown[0], crown[2], (1.08, at + into * 0.03)]
        under = [(1.15, lip), (1.10, lip), (0.34, at.lerp(lip, 0.95) if i in (0, len(path) - 1) else at + into * 0.22)]
        rings.append([Vector((x, *p)) for x, p in crown + under])
    solid = sweep(rings, BLACK)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    m.add('trim', mirrored(solid), 60)


def lamps(m):
    x, y, z = 0.785, 2.93, 1.055
    glass = lathe([(0, -0.03), (0.105, -0.03), (0.105, 0.004), (0.06, 0.026), (0, 0.034)], 8 if m.far else 12, WARM, axis=1)
    m.add('lamp.head', mirrored(move(glass, (x, y, z))), 50, casts=False)
    if m.far:
        return
    bowl = lathe([(0, -0.17), (0.075, -0.14), (0.118, -0.05), (0.126, 0.0), (0.108, 0.012), (0.104, -0.01), (0, -0.01)], 12, CHROME, axis=1)
    m.add('trim', mirrored(move(bowl, (x, y, z))), 50)
    # The rod that ties them, bowed round the grille.
    m.add('trim', pipe([(-x + 0.08, y - 0.06, 0.985), (-0.42, 2.90, 0.965), (0, 2.90, 0.955), (0.42, 2.90, 0.965), (x - 0.08, y - 0.06, 0.985)], 0.016, BLACK, 5), 80)
    chip(m, 'trim', mirrored(bar((x, 2.86, 0.93), (x, 2.80, 0.80), 0.05, 0.05, BLACK)))
    amber = lathe([(0, -0.03), (0.045, -0.03), (0.045, 0.01), (0.028, 0.026), (0, 0.03)], 8, AMBER, axis=1)
    chip(m, 'trim', mirrored(move(amber, (0.99, 2.885, 0.94))))


def bumper_bar(m):
    """A black channel straight across under it all, its ends drawn back."""
    spots = [(-1.17, 2.84), (-1.08, 2.93), (-0.55, 2.965), (0, 2.975), (0.55, 2.965), (1.08, 2.93), (1.17, 2.84)]
    if m.far:
        spots = spots[1:-1:2]
    section = [(-0.03, 0.515), (0.03, 0.515), (0.03, 0.56), (0.012, 0.572), (0.012, 0.598), (0.03, 0.61), (0.03, 0.655), (-0.03, 0.655)]
    if m.far:
        section = section[:2] + section[-2:]
    solid = sweep([[Vector((x, y + a, z)) for a, z in section] for x, y in spots], BLACK)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    m.add('trim', solid, 50)
    m.add('trim', mirrored(box((0.09, 1.7, 0.13), (0.36, 2.05, 0.60), '#202325')))
    m.add('trim', box((0.66, 1.3, 0.35), (0, 2.02, 0.62), '#202325'))
    m.add('trim', box((1.5, 5.2, 0.16), (0, -1.3, 0.50), '#202325'))


def fittings(m, body):
    # The door: its step and its handle.
    front, back = DOOR
    chip(m, 'trim', box((0.22, 0.86, 0.045), (1.17, (front + back) / 2, 0.43), RED_PAINT))
    chip(m, 'trim', box((0.04, 0.13, 0.035), (flank(body, back + 0.12, 1.55) + 0.02, back + 0.12, 1.55), CHROME))
    # Round mirrors on arms from the corners of the body.
    for sign in (1, -1):
        m.add('trim', pipe([(sign * 1.10, 1.17, 1.78), (sign * 1.27, 1.32, 1.82), (sign * 1.31, 1.34, 2.0)], 0.011, BLACK, 5), 80)
        chip(m, 'trim', move(lathe([(0, 0.03), (0.06, 0.022), (0.095, -0.005), (0.095, -0.014), (0, -0.014)], 10, BLACK, axis=1), (sign * 1.32, 1.34, 2.05)))
    # Wipers, hung low on each half.
    for x0, x1 in ((0.60, 0.20), (-0.22, -0.62)):
        a = Vector((x0, ahead(body, x0, 1.90) + 0.02, 1.90))
        b = Vector((x1, ahead(body, x1, 2.24) + 0.02, 2.24))
        chip(m, 'trim', bar(a, b, 0.02, 0.014, BLACK))
    # Behind: an amber over a dark red lamp at each corner, and the plate's place.
    for part, z, r, colour in (('trim', 1.17, 0.045, AMBER), ('lamp.tail', 0.96, 0.055, RED)):
        lamp = lathe([(0, 0.03), (r, 0.03), (r, -0.012), (r * 0.6, -0.03), (0, -0.034)], 8, colour, axis=1)
        bmesh.ops.recalc_face_normals(lamp, faces=lamp.faces[:])
        bmesh.ops.rotate(lamp, verts=lamp.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(0.55, 3, 'Z'))
        chip(m, part, mirrored(move(lamp, (0.98, ahead(body, 0.98, z, -1) - 0.006, z))))
    chip(m, 'trim', soften(box((0.16, 0.06, 0.05), (0, ahead(body, 0, 0.76, -1) - 0.02, 0.745), CHROME), 0.012, 1))
    chip(m, 'trim', mirrored(box((0.34, 0.025, 0.34), (0.95, REAR_AXLE - 0.62, 0.36), '#24282a')))


def luggage(m, body):
    """The rack over the back half of the roof, two rails on legs, with the ladder down behind, and
    the cases that travel on it."""
    front, back, half, floor = -0.75, -3.35, 0.72, 2.985
    if m.far:
        m.add('trim', box((1.1, 1.9, 0.32), (0, -2.05, 3.05), '#8a5a38'))
        return
    way = [(half - 0.10, front), (half, front - 0.10), (half, back + 0.12), (half - 0.12, back), (-half + 0.12, back), (-half, back + 0.12), (-half, front - 0.10), (-half + 0.10, front)]
    for z, r in ((3.235, 0.015), (3.12, 0.011)):
        m.add('trim', pipe([(x, y, z) for x, y in way], r, CREAM, 5, loop=True), 80)
    for y in (front - 0.10, -1.6, -2.45, back + 0.12):
        foot = above(body, half, y) - 0.03
        chip(m, 'trim', mirrored(box((0.022, 0.022, 3.235 - foot), (half, y, (3.235 + foot) / 2), CREAM)))
    for y in (-1.0, -1.7, -2.4, -3.1):
        chip(m, 'trim', box((half * 2, 0.05, 0.022), (0, y, floor), CREAM))
    # The ladder, on the right.
    rails = [(-3.30, 3.24), (-3.58, 3.17), (-4.00, 2.84), (-4.32, 2.36), (-4.42, 1.93)]
    for x in (0.44, 0.76):
        m.add('trim', pipe([(x, y, z) for y, z in rails], 0.014, CREAM, 5), 80)
        chip(m, 'trim', box((0.03, 0.14, 0.03), (x, -4.33, 1.94), CREAM))
    for y, z in ((-3.78, 3.01), (-4.06, 2.75), (-4.19, 2.55), (-4.32, 2.35), (-4.375, 2.12)):
        chip(m, 'trim', box((0.32, 0.02, 0.022), (0.60, y, z), CREAM))
    cases = [((-0.27, -1.40), (0.55, 0.82, 0.30), '#8a5a38', '#6f462b'), ((0.31, -1.55), (0.48, 0.66, 0.24), '#5d6f78', '#4b5a62'), ((-0.08, -2.35), (1.00, 0.56, 0.26), '#b98d4f', '#a57b40')]
    for (x, y), (w, l, h), colour, lid in cases:
        case = box((w, l, h * 0.7), (x, y, floor + 0.012 + h * 0.35), colour)
        m.add('cargo', join(case, box((w + 0.02, l + 0.02, h * 0.3), (x, y, floor + 0.012 + h * 0.85), lid)))


def build(m):
    far = m.far
    body = Skin(body_cage(far), CREAM, 0 if far else 1)
    m.skins.append(body)
    livery(body)
    if not far:
        dress(m, body)
        lips(m, body, (REAR_AXLE,), RADIUS, colour=BLACK, wide=0.09, proud=0.03, foot=0.44, **ARCH)
    openings(m, body, (REAR_AXLE,), RADIUS, **ARCH)
    glass(m, body)
    bonnet(m)
    front_end(m)
    wings(m)
    lamps(m)
    bumper_bar(m)
    luggage(m, body)
    if far:
        body.print([(0.86, 0.90), (1.04, 0.90), (1.04, 1.06), (0.86, 1.06)], 'back', RED)
    else:
        fittings(m, body)
    m.add('painted', tidy_flat(body.solid, 12.0 if far else 6.5), 80 if far else 40)
    stand_axles(m, [('f', FRONT_AXLE, 0.96, 0.22, False), ('r', REAR_AXLE, 0.86, 0.46, True)], RADIUS, RIM, RED_PAINT, sides=14)

    m.point('plate.front', (0, 3.008, 0.585))
    m.point('plate.rear', (0, BACK_AT(0.62) - 0.008, 0.62), (0, 0, 180))
    m.point('lamp.beam', (0, 2.96, 1.055))
    m.point('seat', (-0.50, 0.55, 1.70))


make('traffic', build, __file__, paintable=False)
