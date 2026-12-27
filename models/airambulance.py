# The air ambulance: a light twin-engined helicopter of today with a shrouded tail rotor, as the
# Czech air rescue service flies it. A smooth egg of a cabin that is nearly all glass in front, a deep
# engine deck behind it under the rotor, a slim boom, and a tall fin with the tail rotor turning in a
# duct in its foot. Yellow, with a blue band round the windows, blue skids and a blue top to the fin.
# Blender -b --factory-startup -P models/airambulance.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.rotor import FAR_FOIL, FOIL, aerofoil, duct, evened, glazed, on_top, ring, round_about, seat, skids, skin_of, spinning, spokes  # noqa: E402
from kit.vehicle.skin import curve  # noqa: E402

YELLOW, BLUE_PAINT = '#f2c718', '#2350a0'
DARK, METAL, SEAL, GLASS, SOOT = '#33383b', '#8d9291', '#15191b', '#22333d', '#17191a'
LINING, CLOTH, BLADE, TIP = '#99a0a1', '#2f4364', '#3b3d3b', '#c9a227'

# --- The body, as rings from the nose back: its top, its foot, half its width and how high that is ---
TOP = curve((3.62, 1.53), (3.55, 1.67), (3.40, 1.81), (3.10, 2.02), (2.70, 2.22), (2.30, 2.345), (1.90, 2.40), (1.20, 2.42), (0.95, 2.44), (0.62, 2.60), (0.30, 2.655), (-0.4, 2.665), (-1.0, 2.63), (-1.5, 2.51), (-1.95, 2.335), (-2.25, 2.17), (-2.55, 2.075), (-3.4, 2.00), (-4.95, 1.86), (-5.06, 1.80))
FOOT = curve((3.62, 1.36), (3.55, 1.23), (3.40, 1.08), (3.10, 0.88), (2.70, 0.71), (2.30, 0.60), (1.6, 0.50), (0.6, 0.445), (-0.2, 0.435), (-0.7, 0.48), (-1.1, 0.62), (-1.5, 0.86), (-1.95, 1.17), (-2.25, 1.36), (-2.55, 1.475), (-3.4, 1.47), (-4.95, 1.41), (-5.06, 1.46))
HALF = curve((3.62, 0.10), (3.55, 0.235), (3.40, 0.37), (3.10, 0.535), (2.70, 0.665), (2.30, 0.735), (1.8, 0.77), (1.0, 0.78), (0.0, 0.775), (-0.7, 0.745), (-1.1, 0.695), (-1.5, 0.61), (-1.95, 0.475), (-2.25, 0.365), (-2.55, 0.285), (-3.4, 0.25), (-4.7, 0.20), (-4.95, 0.175), (-5.06, 0.12))
WIDEST = curve((3.62, 1.44), (3.40, 1.40), (3.10, 1.36), (2.3, 1.28), (1.0, 1.28), (0.0, 1.32), (-1.1, 1.55), (-1.95, 1.72), (-2.55, 1.76), (-4.95, 1.63))
UPPER = curve((3.62, 2.0), (2.7, 2.15), (1.5, 2.75), (0.3, 3.3), (-1.0, 3.1), (-2.0, 2.4), (-2.6, 2.1))
LOWER = curve((3.62, 2.0), (2.7, 2.2), (1.5, 2.8), (-0.4, 2.7), (-1.5, 2.3), (-2.6, 2.1))
RINGS = (3.62, 3.54, 3.36, 3.0, 2.48, 1.85, 1.22, 0.84, 0.50, -0.2, -0.85, -1.38, -1.85, -2.25, -2.62, -3.3, -4.5, -4.95, -5.06)


def across(y, inset=0.0, floor=None):
    return ring(y, TOP(y), FOOT(y), HALF(y), WIDEST(y), UPPER(y), LOWER(y), steps=6, inset=inset, floor=floor)


def lining(floor=0.72):
    """The inside of the cabin: the body drawn in, over a flat floor."""
    ys = (3.47, 3.27, 2.90, 2.30, 1.70, 0.5, -0.62)
    rings = []
    for y in ys:
        # The engine deck behind is no part of it: the ceiling runs on level.
        top = min(TOP(y), 2.40)
        rings.append(ring(y, top, FOOT(y), HALF(y), WIDEST(y), UPPER(y), LOWER(y), steps=6, inset=0.05, floor=floor if y < 3.2 else None))
    return sweep(rings, LINING)


# --- What is printed on it, seen from the side (y, z), the front (x, z) or the top (x, y) -------
BELT = 1.325
BAND = [(3.8, BELT + 0.02), (2.85, BELT), (0.45, BELT), (-0.10, 1.37, 0.05), (-0.42, 1.74, 0.08), (-0.47, 2.00, 0.12), (-0.05, 2.12, 0.2), (0.55, 2.24), (1.55, 2.325), (1.72, 2.60), (3.8, 2.60)]
QUARTER = [(-0.355, 1.90, 0.07), (-0.20, 1.995, 0.06), (0.16, 2.045, 0.05), (0.20, 1.47, 0.05), (-0.03, 1.465, 0.05)]
SLIDER = [(0.55, 2.065, 0.07), (1.40, 2.135, 0.07), (1.44, 1.43, 0.07), (0.56, 1.45, 0.07)]
DOOR = [(1.565, 2.10, 0.08), (1.66, 2.19, 0.05), (1.93, 2.19, 0.08), (2.17, 2.02, 0.12), (2.62, 1.40, 0.04), (1.60, 1.395, 0.06)]
SCREEN = [(1.76, 2.62), (1.80, 2.325), (1.98, 2.262, 0.04), (2.25, 2.075, 0.05), (2.78, 1.375, 0.03), (3.72, 1.395), (3.72, 2.62)]
CHIN = [(2.93, 1.275, 0.03), (3.72, 1.285), (3.72, 0.90), (3.18, 0.935, 0.02)]
# The keel that runs up the middle of the nose between the windscreens, half its width at each height.
KEEL = line((0.7, 0.15), (1.27, 0.19), (1.325, 0.21), (1.375, 0.30), (1.46, 0.235), (1.60, 0.175), (1.70, 0.135), (1.76, 0.095), (1.785, 0.06), (1.80, 0.03))
KEEL_AT = [(KEEL(z), z) for z in (0.60, 1.27, 1.325, 1.375, 1.46, 1.60, 1.70, 1.76, 1.785, 1.80, 2.55)]


# From far off the side windows are one.
ALONG = [(-0.36, 1.92), (-0.18, 2.02), (1.62, 2.20), (1.96, 2.20), (2.62, 1.395), (-0.06, 1.44)]


def clear_of_keel(at):
    return abs(at.x) > KEEL(at.z) + 0.004 and at.y > 1.5


def livery(body):
    body.print(BAND, 'side', BLUE_PAINT, facing=0.0)
    # The keel is yellow to the foot of the windscreen, and dark above it and over the top of the screens.
    body.print([(-x, z) for x, z in KEEL_AT] + [(x, z) for x, z in reversed(KEEL_AT)], 'front', YELLOW, both=False, facing=0.02)
    post = KEEL_AT[-1][0]
    body.print([(-post, KEEL_AT[-2][1]), (post, KEEL_AT[-2][1]), (post, 2.33), (-post, 2.33)], 'front', SEAL, both=False, facing=0.02)
    body.print([(-post, 1.76), (post, 1.76), (post, 2.45), (-post, 2.45)], 'top', SEAL, both=False, facing=0.3)


def seams(body):
    shade = '#8c7415'
    # The cabin door slides back on a rail; the crew's door is hung at its front.
    body.seam([(0.44, 2.20), (0.44, 0.92), (0.52, 0.80), (1.47, 0.78)], 'side', width=0.012)
    body.seam([(1.49, 2.30), (1.49, 0.755)], 'side', width=0.012)
    body.seam([(2.72, BELT), (2.86, 1.12), (2.80, 0.98), (2.55, 0.90), (1.49, 0.80)], 'side', width=0.012)
    # The engine covers.
    body.seam([(0.80, 2.33), (0.36, 2.26), (-0.55, 2.06), (-1.50, 1.60)], 'side', shade, width=0.012, facing=0.1)
    body.seam([(-1.72, 2.46), (-1.72, 1.50)], 'side', shade, width=0.012, facing=0.1)
    body.seam([(-2.56, 2.10), (-2.56, 1.40)], 'side', shade, width=0.012, facing=0.05)
    # Slotted vents in them.
    for y, z, wide in ((-0.40, 2.43, 0.28),):
        for k in (-1, 0, 1):
            half = wide / 2 * (1.0 if k == 0 else 0.85)
            body.print([(y - half, z + 0.043 * k - 0.012), (y + half, z + 0.043 * k - 0.012), (y + half, z + 0.043 * k + 0.012), (y - half, z + 0.043 * k + 0.012)], 'side', DARK, facing=0.1)


def fairing(m):
    """The hump on the cabin's roof ahead of the engine deck, and the tall housing round the mast."""
    front = skin_of(m, [ring(y, top, 2.375, half, 2.42, 2.3, 2.0, steps=4) for y, top, half in ((1.84, 2.43, 0.10), (1.72, 2.46, 0.24), (1.42, 2.545, 0.38), (0.9, 2.64, 0.47), (0.3, 2.68, 0.50))], YELLOW, (0, 2, 4))
    mast = skin_of(m, [ring(y, top, 2.45, half, 2.60, 3.2, 2.0, steps=4) for y, top, half in ((0.70, 2.68, 0.20), (0.56, 2.83, 0.31), (0.34, 2.98, 0.37), (-0.15, 3.05, 0.40), (-0.72, 3.0, 0.36), (-0.95, 2.84, 0.29), (-1.12, 2.67, 0.20))], YELLOW, (0, 2, 4, 6))
    for skin in (front, mast):
        m.skins.append(skin)
        m.add('trim', evened(skin.solid, 5.0 if m.far else 9.0), 120 if m.far else 50)


FIN = [(-4.86, 1.45), (-4.92, 1.86), (-5.74, 3.17), (-5.86, 3.235), (-6.46, 3.17), (-6.34, 2.72), (-6.22, 2.36), (-6.42, 2.02), (-6.55, 1.72), (-6.55, 1.52), (-6.36, 1.24), (-6.13, 1.06), (-6.05, 0.76), (-5.62, 0.65), (-5.48, 0.71), (-5.32, 0.95), (-5.00, 1.28)]
HUB = (-5.74, 1.68)


def tail(m):
    fin = duct(HUB, 0.50, FIN, 0.19, YELLOW, steps=6 if m.far else 26, plain=m.far)
    # The top of the fin is blue, down to a line that climbs forward.
    foot, up = Vector((0, -6.36, 2.72)), Vector((0, -0.10, 0.88)).normalized()
    bmesh.ops.bisect_plane(fin, geom=fin.verts[:] + fin.edges[:] + fin.faces[:], dist=1e-4, plane_co=foot, plane_no=up)
    paint(fin, BLUE_PAINT, where=lambda at: (at - foot).dot(up) > 0)
    m.add('trim', fin, 120 if m.far else 38)
    # The tailplane, with a plate at either end.
    m.add('trim', aerofoil([((x, y, 1.60), (x, y - deep, 1.60), 0.045, (0, 0, 1)) for x, y, deep in ((-1.29, -4.52, 0.46), (0, -4.36, 0.52), (1.29, -4.52, 0.46))], YELLOW, FAR_FOIL if m.far else FOIL), 120 if m.far else 40)
    for side in (1, -1):
        x = side * 1.30
        plate = [(-4.72, 1.60, -5.27), (-4.86, 1.87, -5.27), (-4.90, 1.08, -5.36), (-5.02, 1.00, -5.32)]
        rows = [plate[1], plate[0], plate[2], plate[3]]
        m.add('trim', aerofoil([((x, lead, z), (x, trail, z), 0.026, (1, 0, 0)) for lead, z, trail in rows], YELLOW, FAR_FOIL), 120 if m.far else 40)
    if m.far:
        return
    # A small keel under the boom.
    m.add('trim', aerofoil([((0, -3.55, 1.52), (0, -3.90, 1.52), 0.018, (1, 0, 0)), ((0, -3.72, 1.12), (0, -3.98, 1.12), 0.012, (1, 0, 0))], YELLOW, FAR_FOIL))
    # What carries the tail rotor in its duct, behind it as seen from the right.
    m.add('trim', placed_at(lathe([(0, -0.17), (0.12, -0.17), (0.13, -0.14), (0.13, -0.03), (0, -0.03)], 10, YELLOW), HUB))
    m.add('trim', bar((-0.10, HUB[0], HUB[1]), (-0.10, HUB[0] + 0.53, HUB[1] + 0.03), 0.09, 0.11, YELLOW))
    # The lamp on top of the fin.
    m.add('trim', box((0.05, 0.07, 0.07), (0, -6.02, 3.25), RED))


def placed_at(solid, hub):
    return move(solid, (0, hub[0], hub[1]))


def oval(y, z, long, high, tilt, steps=12):
    """An oval seen from the side, `long` and `high` from its middle, its front end up by `tilt` degrees."""
    c, s = math.cos(math.radians(tilt)), math.sin(math.radians(tilt))
    points = [(long * math.cos(2 * math.pi * k / steps), high * math.sin(2 * math.pi * k / steps)) for k in range(steps)]
    return [(y + a * c - b * s, z + a * s + b * c) for a, b in points]


def exhausts(m, body):
    """The two pipes at the back of the deck end flush with it, each looking out and back."""
    mouth = body.region(oval(-2.05, 2.115, 0.235, 0.10, 24), 'side', facing=0.0)
    if m.far:
        return body.ink(mouth, SOOT)
    body.sink(mouth, 0.085, SOOT, METAL)


def undercarriage(m):
    m.add('trim', skids([(2.98, 0.34)] if m.far else [(2.50, 0.07), (2.74, 0.17), (3.02, 0.36)], -0.98, 2.30, 1.0, 0.045, BLUE_PAINT, (-0.34, 1.98), 0.52, 0.47, sides=4 if m.far else 6), 120 if m.far else 65)
    # A step along each side, hung on the tubes across.
    m.add('trim', mirrored(box((0.13, 2.95, 0.05), (0.90, 0.88, 0.375), BLUE_PAINT)))
    if not m.far:
        m.add('trim', mirrored(box((0.24, 0.34, 0.03), (1.0, -0.92, 0.055), BLUE_PAINT)))


def inside(m):
    """Two seats for the crew, one behind them, a stretcher on the left, and the instruments."""
    for x, y in ((0.36, 1.92), (-0.36, 1.92), (0.36, 0.10)):
        m.add('trim', seat((x, y, 0.72), CLOTH), 35)
    m.add('trim', box((0.46, 1.60, 0.42), (-0.36, 0.42, 0.95), '#c9c7ba'))
    m.add('trim', prism([(2.90, 0.92), (2.98, 1.30), (2.80, 1.42), (2.62, 1.38), (2.62, 0.78)], -0.30, 0.30, DARK))
    m.add('trim', box((0.20, 0.70, 0.36), (0, 2.28, 0.90), DARK))


def fittings(m, body):
    # The landing lamp in the nose, the wiper on either screen, the cutters for wires above and below, an aerial, handles and the rail of the door.
    body.print([(0.055 * c, 1.50 + 0.055 * s) for c, s in ((1, 0), (0.7, 0.7), (0, 1), (-0.7, 0.7), (-1, 0), (-0.7, -0.7), (0, -1), (0.7, -0.7))], 'front', '#e9e6d6', both=False)
    m.add('trim', aerofoil([((0, 1.72, 2.47), (0, 1.40, 2.55), 0.014, (1, 0, 0)), ((0, 1.86, 2.55), (0, 1.62, 2.60), 0.012, (1, 0, 0)), ((0, 2.10, 2.80), (0, 2.03, 2.79), 0.006, (1, 0, 0))], YELLOW, FAR_FOIL))
    m.add('trim', aerofoil([((0, 3.22, 0.93), (0, 2.95, 0.80), 0.014, (1, 0, 0)), ((0, 3.42, 0.80), (0, 3.28, 0.78), 0.010, (1, 0, 0)), ((0, 3.66, 0.66), (0, 3.60, 0.63), 0.006, (1, 0, 0))], YELLOW, FAR_FOIL))
    m.add('trim', pipe([(0.12, 1.60, 2.50), (0.12, 1.52, 2.86)], 0.007, '#dfe2de', 3))
    for side in (1, -1):
        m.add('trim', pipe(on_top(body.solid, [(side * x, y) for x, y in ((0.06, 3.04), (0.14, 2.76), (0.22, 2.42))]), 0.013, SOOT, 3))
        m.add('trim', box((0.04, 0.36, 0.045), (side * 0.785, 0.42, 1.245), YELLOW))
        m.add('trim', box((0.03, 1.05, 0.03), (side * 0.785, -0.22, 1.225), '#d9ae12'))
        for y in (0.62, 1.70):
            m.add('trim', box((0.03, 0.15, 0.028), (side * 0.795, y, 1.36), METAL))


def blade(far):
    """One blade of the main rotor, along +Y: a thick neck that flattens into the blade, a little droop to its tip."""
    way = lambda lean: (lean, 0, 1)
    rows = [(0.16, -0.075, 0.075, 0.0, 0.055, 0.0), (0.62, -0.075, 0.09, 0.01, 0.042, 0.1), (1.15, -0.12, 0.18, 0.02, 0.022, 0.16), (4.72, -0.12, 0.18, -0.055, 0.014, 0.05), (5.10, -0.05, 0.16, -0.075, 0.009, 0.04)]
    made = aerofoil([((lead, y, z - lead * lean), (trail, y, z - trail * lean), thick, way(lean)) for y, lead, trail, z, thick, lean in ((rows[0], rows[2], rows[4]) if far else rows)], BLADE, FAR_FOIL if far else FOIL)
    return paint(made, TIP, where=lambda at: at.y > 4.75)


def rotors(m):
    main = round_about(lambda: blade(m.far), 4, 45)
    join(main, lathe([(0, -0.16), (0.12, -0.16), (0.15, -0.05), (0.21, 0.02), (0.21, 0.07), (0, 0.07)], 6 if m.far else 9, SOOT, axis=2))
    # The yellow cap over the hub.
    join(main, lathe([(0, 0.065), (0.35, 0.065), (0.375, 0.085), (0.33, 0.135), (0.2, 0.185), (0, 0.205)], 6 if m.far else 14, YELLOW, axis=2))
    spinning(m, 'rotor', main, (0, 0, 3.27))
    m.add('trim', lathe([(0, 2.98), (0.15, 2.98), (0.10, 3.06), (0.075, 3.16), (0, 3.16)], 6 if m.far else 9, SOOT, axis=2))
    small = spokes(4 if m.far else 10, 0.12, 0.488, 0.065, 0.016, 32, '#c3c7c4', foil=FAR_FOIL)
    join(small, lathe([(0, 0.115), (0.10, 0.105), (0.155, 0.06), (0.165, 0.0), (0.155, -0.02), (0, -0.02)], 5 if m.far else 12, YELLOW))
    spinning(m, 'tailrotor', small, (0.0, *HUB), 60)


def build(m):
    far = m.far
    body = skin_of(m, [across(y) for y in RINGS], YELLOW, (0, 2, 3, 4, 6, 7, 8, 10, 12, 14, 18))
    m.skins.append(body)
    livery(body)
    if not far:
        seams(body)
        fittings(m, body)
        inside(m)
    exhausts(m, body)
    side = dict(facing=0.02)
    front = dict(facing=-0.02, where=clear_of_keel)
    if far:
        glazed(m, body, [(ALONG, 'side', side), (SCREEN, 'side', front)], None, SEAL, GLASS, SEAL)
    else:
        glazed(m, body, [(QUARTER, 'side', side), (SLIDER, 'side', side), (DOOR, 'side', side), (SCREEN, 'side', front), (CHIN, 'side', dict(front, blind=True))], lining(), SEAL, GLASS, SEAL)
    m.add('trim', evened(body.solid, 9.0 if far else 10.6), 120 if far else 50)
    fairing(m)
    tail(m)
    undercarriage(m)
    rotors(m)


make('machine', build, __file__, paintable=False)
