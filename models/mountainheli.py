# The mountain rescue helicopter: a light single-engined one of today, the sort that works in high
# mountains everywhere. A round cabin with two big flat screens over a stubby bonnet, a tall narrow
# engine housing standing on its back with one fat exhaust pipe, a long tapering boom with swept fins
# above and below, and an open tail rotor of two blades on its right. Red, with a white sweep down its
# side that runs out along the boom, and white fins.
# Blender -b --factory-startup -P models/mountainheli.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.rotor import FAR_FOIL, FOIL, aerofoil, evened, glazed, on_top, ring, round_about, seat, skids, skin_of, spinning  # noqa: E402
from kit.vehicle.skin import curve  # noqa: E402

PAINT, WHITE = '#c8402f', '#f2efe6'
DARK, METAL, SEAL, GLASS, SOOT = '#33383b', '#8d9291', '#15191b', '#22333d', '#17191a'
LINING, CLOTH, BLADE, PIPE = '#99a0a1', '#33404a', '#4a4d4a', '#8d7c68'
SHADE = '#7c2a20'

# --- The body, as rings from the nose back: its top, its foot, half its width and how high that is ---
TOP = curve((3.36, 1.30), (3.28, 1.44), (3.12, 1.56), (2.98, 1.635), (2.5, 1.985), (2.1, 2.255), (1.85, 2.375), (1.5, 2.435), (0.9, 2.455), (0.35, 2.42), (-0.3, 2.27), (-0.9, 2.08), (-1.5, 1.93), (-2.1, 1.85), (-3.5, 1.79), (-5.6, 1.665), (-6.6, 1.61), (-7.22, 1.58), (-7.32, 1.565))
FOOT = curve((3.36, 1.16), (3.28, 1.03), (3.12, 0.90), (2.8, 0.755), (2.3, 0.645), (1.8, 0.59), (1.0, 0.56), (0.3, 0.565), (-0.3, 0.64), (-0.9, 0.80), (-1.5, 0.99), (-2.1, 1.08), (-3.5, 1.19), (-5.6, 1.375), (-6.6, 1.465), (-7.22, 1.51), (-7.32, 1.525))
HALF = curve((3.36, 0.11), (3.28, 0.27), (3.12, 0.435), (2.8, 0.635), (2.3, 0.82), (1.8, 0.905), (1.2, 0.935), (0.5, 0.925), (0.0, 0.865), (-0.6, 0.72), (-1.2, 0.545), (-1.7, 0.41), (-2.1, 0.355), (-3.5, 0.285), (-5.6, 0.175), (-6.6, 0.11), (-7.22, 0.055), (-7.32, 0.02))
WIDEST = curve((3.36, 1.23), (2.8, 1.18), (2.2, 1.16), (1.0, 1.20), (0.0, 1.28), (-1.0, 1.42), (-2.1, 1.46), (-3.5, 1.49), (-5.6, 1.52), (-7.32, 1.545))
UPPER = curve((3.36, 2.0), (2.8, 2.2), (2.0, 2.7), (1.0, 2.9), (0.0, 2.6), (-1.2, 2.1), (-2.1, 2.0))
LOWER = curve((3.36, 2.0), (2.8, 2.1), (1.8, 2.5), (0.5, 2.5), (-1.2, 2.1), (-2.1, 2.0))
RINGS = (3.36, 3.28, 3.08, 2.74, 2.28, 1.80, 1.30, 0.84, 0.38, -0.12, -0.62, -1.12, -1.62, -2.15, -3.0, -4.4, -5.8, -6.9, -7.22, -7.32)


def across(y, inset=0.0, floor=None):
    return ring(y, TOP(y), FOOT(y), HALF(y), WIDEST(y), UPPER(y), LOWER(y), steps=6, inset=inset, floor=floor)


def lining(floor=0.74):
    """The inside of the cabin: the body drawn in, over a flat floor."""
    return sweep([across(y, 0.05, floor if y < 2.9 else None) for y in (3.03, 2.84, 2.46, 2.06, 1.62, 0.9, 0.22)], LINING)


# --- What is printed on it, seen from the side (y, z) or the top (x, y) --------------------------
SCREEN = [(1.92, 2.75), (1.92, 2.36), (2.02, 2.17, 0.08), (2.405, 1.475, 0.05), (2.98, 1.595, 0.15), (3.6, 1.60), (3.6, 2.75)]
DOOR = [(1.50, 2.19, 0.08), (1.80, 2.19, 0.12), (2.20, 1.555, 0.05), (1.46, 1.58, 0.07)]
LOW = [(2.30, 1.425, 0.09), (1.52, 1.45, 0.08), (1.56, 1.12, 0.11), (2.14, 1.03, 0.13)]
CHIN = [(3.06, 1.30, 0.09), (2.56, 1.36, 0.09), (2.53, 1.20, 0.07), (2.76, 0.90, 0.08), (3.02, 0.96, 0.10)]
SLIDER = [(1.32, 2.13, 0.09), (0.56, 2.08, 0.09), (0.47, 1.51, 0.09), (1.35, 1.55, 0.09)]
#: From far off the side windows are one.
ALONG = [(0.56, 2.08), (1.84, 2.19), (2.24, 1.55), (0.47, 1.51)]
SKYLIGHT = [(0.40 + 0.20 * math.cos(math.pi * k / 6), 1.60 + 0.17 * math.sin(math.pi * k / 6)) for k in range(12)]
POST = 0.036
SWEEP = [(3.02, 0.775), (2.2, 0.735), (0.62, 0.70), (0.30, 0.76), (-0.02, 0.93), (-0.62, 1.30), (-0.95, 1.40), (-1.5, 1.44), (-3.5, 1.52), (-5.95, 1.60), (-5.95, 1.42), (-3.5, 1.30), (-1.6, 1.20), (-1.12, 1.15), (-0.75, 1.03), (-0.20, 0.70), (0.10, 0.60), (0.55, 0.555), (2.2, 0.61)]


def livery(body):
    body.print(SWEEP[::-1], 'side', WHITE, facing=0.0)
    body.print([(-5.95, 1.0), (-5.95, 2.0), (-7.6, 2.0), (-7.6, 1.0)], 'side', WHITE)
    # The post between the two screens.
    body.print([(-POST, 1.90), (POST, 1.90), (POST, 3.07), (-POST, 3.07)], 'top', SEAL, both=False, facing=0.1)


def seams(body):
    # The crew's door in front, and the door of the cabin, which slides back on a rail.
    body.seam([(1.96, 2.27), (2.36, 1.48), (2.45, 1.26), (2.42, 0.90), (2.30, 0.84), (1.42, 0.79)], 'side', width=0.012)
    body.seam([(1.40, 2.36), (1.40, 0.79)], 'side', width=0.012)
    body.seam([(1.38, 0.79), (0.42, 0.80), (0.36, 0.92), (0.40, 2.28)], 'side', width=0.012)
    # The hold behind the cabin, and where the boom is bolted on.
    body.seam([(-0.02, 1.62), (-0.60, 1.62), (-0.60, 1.36)], 'side', SHADE, width=0.012, facing=0.1)
    body.seam([(-1.78, 1.95), (-1.78, 1.00)], 'side', SHADE, width=0.012, facing=0.05)
    for y in (-0.16, -0.40):
        body.print([(y, 1.98), (y - 0.15, 1.93), (y - 0.15, 1.83), (y, 1.88)], 'side', DARK, facing=0.1)


def housing(m):
    """The engine and the gearbox under the rotor stand in a tall narrow housing on the cabin's back. It
    draws its air in at the front, and the exhaust comes out of the back of it."""
    rows = ((1.02, 2.48, 0.28), (0.95, 2.60, 0.365), (0.72, 2.72, 0.40), (0.1, 2.755, 0.415), (-0.5, 2.745, 0.41), (-1.02, 2.70, 0.375), (-1.30, 2.56, 0.32), (-1.60, 2.20, 0.25), (-1.85, 1.92, 0.17))
    skin = skin_of(m, [ring(y, top, TOP(y) - (0.045 if y > 0 else 0.2), half, TOP(y) - 0.01, 5.0, 2.0, steps=6) for y, top, half in rows], PAINT, (0, 2, 5, 6, 8))
    m.skins.append(skin)
    if not m.far:
        for side in (1, -1):
            skin.print([(side * 0.09, 2.505), (side * 0.29, 2.50), (side * 0.31, 2.655), (side * 0.09, 2.665)][::side], 'front', SOOT, both=False, facing=0.2)
        skin.seam([(0.45, 2.9), (0.45, 2.3)], 'side', SHADE, width=0.012, facing=0.1)
        skin.seam([(-0.62, 2.9), (-0.62, 2.0)], 'side', SHADE, width=0.012, facing=0.1)
        skin.print([(-0.86, 2.60), (-1.10, 2.565), (-1.13, 2.43), (-0.88, 2.45)], 'side', DARK, facing=0.1)
    m.add('trim', evened(skin.solid, 5.0 if m.far else 9.0), 120 if m.far else 50)
    # The exhaust, wider at its mouth and dark inside.
    sides = 6 if m.far else 16
    pipe_ = lathe([(0, 0.0), (0.15, 0.0), (0.20, -0.30), (0.20, -0.58), (0, -0.58)] if m.far else [(0, 0.0), (0.15, 0.0), (0.155, -0.12), (0.205, -0.34), (0.21, -0.62), (0.185, -0.62), (0.17, -0.30), (0, -0.30)], sides, PIPE, axis=1)
    paint(pipe_, SOOT, where=lambda at: at.y < -0.57 if m.far else (at.y < -0.25 and math.hypot(at.x, at.z) < 0.19))
    turn(pipe_, 'X', -5)
    m.add('trim', move(pipe_, (0, -1.30, 2.40)), 120 if m.far else 40)


def boom(m):
    # The shaft to the tail rotor runs under a long cover on top of the boom, plated dark where the exhaust blows on it.
    lid = lambda y, half, high: [(half, y, TOP(y) - 0.05), (half * 0.8, y, TOP(y) + high), (-half * 0.8, y, TOP(y) + high), (-half, y, TOP(y) - 0.05)]
    m.add('trim', sweep([lid(y, half, high) for y, half, high in ((-1.72, 0.13, 0.02), (-1.95, 0.13, 0.13), (-5.5, 0.095, 0.10))], PAINT), 120 if m.far else 30)
    if not m.far:
        m.add('trim', sweep([lid(y, 0.142, 0.142) for y in (-2.25, -3.15)], DARK), 30)
    # The gearbox of the tail rotor.
    m.add('trim', sweep([lid(y, half, high) for y, half, high in ((-5.5, 0.105, 0.115), (-5.7, 0.115, 0.19), (-6.12, 0.10, 0.19), (-6.40, 0.05, 0.10))], WHITE), 120 if m.far else 30)
    foil = FAR_FOIL if m.far else FOIL
    # The tailplane goes right through the boom.
    m.add('trim', aerofoil([((x, -4.72, 1.47), (x, -5.20, 1.47), 0.035, (0, 0, 1)) for x in (-1.265, 1.265)], WHITE, foil))
    fin = lambda rows: aerofoil([((0, lead, z), (0, trail, z + drop), thick, (1, 0, 0)) for lead, trail, z, thick, drop in rows], WHITE, foil)
    upper = fin([(-6.30, -6.86, 1.50, 0.075, 0.0), (-7.12, -7.48, 2.86, 0.05, 0.0), (-7.20, -7.56, 3.00, 0.045, -0.05)])
    m.add('trim', paint_above(upper, 2.45), 120 if m.far else 38)
    lower = fin([(-6.36, -6.92, 1.55, 0.065, 0.0), (-6.60, -6.95, 0.86, 0.045, 0.05)])
    m.add('trim', lower, 120 if m.far else 38)
    if m.far:
        return
    # A bow under the lower fin keeps it off the ground, the lamp stands on the upper one, and the steps to climb up by.
    m.add('trim', pipe([(0, -6.70, 0.92), (0, -6.84, 0.83), (0, -7.26, 0.70)], 0.014, DARK, 4))
    m.add('trim', box((0.045, 0.06, 0.07), (0, -7.36, 3.02), RED))
    m.add('trim', pipe([(0, -2.75, 1.16), (0, -3.02, 0.74)], 0.007, DARK, 3))


def paint_above(solid, height):
    """The top of the fin is red: it is cut level at that height for the colour to end at a line."""
    bmesh.ops.bisect_plane(solid, geom=solid.verts[:] + solid.edges[:] + solid.faces[:], dist=1e-4, plane_co=(0, 0, height), plane_no=(0, 0, 1))
    return paint(solid, PAINT, where=lambda at: at.z > height)


def undercarriage(m):
    m.add('trim', skids([(2.12, 0.33)] if m.far else [(1.72, 0.075), (1.98, 0.20), (2.17, 0.38)], -1.30, 1.50, 1.13, 0.042, DARK, (-0.72, 0.92), 0.50, 0.565, sides=4 if m.far else 6), 120 if m.far else 65)
    # The step along each side is met by the toe of its skid.
    m.add('trim', mirrored(box((0.13, 3.10, 0.045), (1.09, 0.70, 0.40), DARK)))
    if not m.far:
        m.add('trim', mirrored(prism([(2.25, 0.425), (2.22, 0.33), (2.02, 0.20), (1.92, 0.378), (1.92, 0.425)], 1.085, 1.115, DARK)))
        m.add('trim', mirrored(box((0.05, 0.36, 0.02), (1.13, -1.45, 0.035), DARK)))


def inside(m):
    """Two seats for the crew, a bench of two behind them, and the instruments on their pillar."""
    for x, y in ((0.42, 1.66), (-0.42, 1.66), (0.38, 0.62), (-0.38, 0.62)):
        m.add('trim', seat((x, y, 0.74), CLOTH, wide=0.48), 35)
    m.add('trim', prism([(2.70, 0.90), (2.74, 1.34), (2.60, 1.46), (2.42, 1.42), (2.48, 0.80)], -0.05, 0.36, DARK))
    m.add('trim', box((0.18, 0.75, 0.30), (0, 2.02, 0.88), DARK))


def fittings(m, body):
    # The cutters for wires above and below, an aerial, the wipers, the handles, the rail of the sliding door, and the lamp under the nose.
    m.add('trim', aerofoil([((0, 1.78, 2.39), (0, 1.40, 2.42), 0.016, (1, 0, 0)), ((0, 1.88, 2.50), (0, 1.66, 2.50), 0.012, (1, 0, 0)), ((0, 2.22, 2.80), (0, 2.16, 2.79), 0.006, (1, 0, 0))], PAINT, FAR_FOIL))
    m.add('trim', aerofoil([((0, 2.62, 0.74), (0, 2.28, 0.68), 0.016, (1, 0, 0)), ((0, 2.72, 0.60), (0, 2.52, 0.60), 0.011, (1, 0, 0)), ((0, 3.02, 0.38), (0, 2.95, 0.37), 0.006, (1, 0, 0))], PAINT, FAR_FOIL))
    m.add('trim', pipe([(0, 1.18, 2.44), (0, 0.98, 2.90)], 0.007, DARK, 3))
    m.add('trim', move(lathe([(0, -0.09), (0.05, -0.07), (0.085, 0.05), (0, 0.06)], 8, '#e9e6d6', axis=1), (0.28, 2.05, 0.585)), 40)
    for side in (1, -1):
        m.add('trim', pipe(on_top(body.solid, [(side * x, y) for x, y in ((0.12, 2.93), (0.30, 2.66), (0.46, 2.42))]), 0.012, SOOT, 3))
        m.add('trim', box((0.03, 0.95, 0.032), (side * 0.80, -0.10, 1.66), METAL))
        for y, z in ((1.28, 1.36), (1.49, 1.51)):
            m.add('trim', box((0.03, 0.13, 0.03), (side * 0.935, y, z), METAL))


def blade(far):
    """One blade of the main rotor along +Y, from the clamp that holds it, with a little droop to its tip."""
    rows = [(0.10 if far else 0.70, -0.06, 0.06, 0.0, 0.035, 0.0), (0.98, -0.09, 0.20, 0.01, 0.022, 0.14), (3.2, -0.10, 0.25, 0.0, 0.017, 0.10), (5.345, -0.10, 0.25, -0.10, 0.012, 0.04)]
    made = aerofoil([((lead, y, z - lead * lean), (trail, y, z - trail * lean), thick, (lean, 0, 1)) for y, lead, trail, z, thick, lean in ((rows[0], rows[1], rows[3]) if far else rows)], BLADE, FAR_FOIL if far else FOIL)
    if not far:
        # The arm of the star, and the clamp at its end.
        join(made, sweep([[(half, y, 0.03), (half, y, -0.03), (-half, y, -0.03), (-half, y, 0.03)] for y, half in ((0.10, 0.17), (0.34, 0.07), (0.80, 0.045))], METAL))
        for z in (0.052, -0.052):
            join(made, box((0.16, 0.36, 0.04), (0, 0.70, z), '#5d7f7c'))
        join(made, box((0.10, 0.10, 0.17), (0, 0.44, 0.0), SOOT))
    return made


HEAD = 3.20


def rotors(m):
    main = round_about(lambda: blade(m.far), 3, 0)
    sides = 6 if m.far else 16
    # The round plate on top of the head, on its drum.
    join(main, lathe([(0, 0.02), (0.15, 0.02), (0.17, 0.12), (0, 0.12)], 6 if m.far else 10, METAL, axis=2))
    join(main, lathe([(0, 0.115), (0.33, 0.115), (0.345, 0.135), (0.10, 0.175), (0, 0.175)], sides, '#dadcd6', axis=2))
    join(main, lathe([(0, -0.40), (0.06, -0.40), (0.06, 0.03), (0, 0.03)], 6 if m.far else 9, METAL, axis=2))
    if not m.far:
        # The rods that tilt the blades, up from the ring they ride on.
        for k in range(3):
            join(main, turn(pipe([(0.17, 0.05, -0.30), (0.15, 0.42, -0.05)], 0.013, METAL, 4), 'Z', 120 * k))
        join(main, lathe([(0, -0.33), (0.20, -0.33), (0.20, -0.27), (0, -0.27)], 12, METAL, axis=2))
    spinning(m, 'rotor', main, (0, 0, HEAD))
    m.add('trim', lathe([(0, 2.70), (0.17, 2.70), (0.16, 2.77), (0.105, 2.83), (0.085, 2.92), (0, 2.92)], 6 if m.far else 10, SOOT, axis=2), 120 if m.far else 40)
    small = box((0.10, 0.12, 0.10), (0, 0, 0), METAL)
    for way in (1, -1):
        rows = [(0.03, 0.05, 0.05, 0.022), (0.24, 0.06, 0.12, 0.014), (0.93, 0.06, 0.13, 0.008)]
        join(small, aerofoil([((-0.3 * lead, -lead, way * r), (0.3 * trail, trail, way * r), thick, (1, 0.3, 0)) for r, lead, trail, thick in (rows[::2] if m.far else rows)][::way], '#c9ccc6', FAR_FOIL))
    if not m.far:
        banded(small)
    m.add('trim', bar((0.05, -5.86, 1.74), (0.25, -5.86, 1.74), 0.09, 0.09, METAL))
    spinning(m, 'tailrotor', small, (0.27, -5.86, 1.74), 60)


def banded(solid):
    """A red band near either end of the tail rotor, to be seen by."""
    for z in (0.62, 0.78, -0.62, -0.78):
        bmesh.ops.bisect_plane(solid, geom=solid.verts[:] + solid.edges[:] + solid.faces[:], dist=1e-4, plane_co=(0, 0, z), plane_no=(0, 0, 1))
    return paint(solid, PAINT, where=lambda at: 0.62 < abs(at.z) < 0.78)


def build(m):
    far = m.far
    body = skin_of(m, [across(y) for y in RINGS], PAINT, (0, 2, 4, 5, 8, 10, 12, 13, 19))
    m.skins.append(body)
    livery(body)
    if not far:
        seams(body)
        fittings(m, body)
        inside(m)
    side = dict(facing=0.02)
    front = dict(facing=-0.02, where=lambda at: abs(at.x) > POST + 0.006 and at.y > 1.85)
    if far:
        glazed(m, body, [(ALONG, 'side', side), (SCREEN, 'side', front)], None, SEAL, GLASS, SEAL)
    else:
        blind = dict(facing=0.02, blind=True)
        glazed(m, body, [(SLIDER, 'side', side), (DOOR, 'side', side), (LOW, 'side', side), (SCREEN, 'side', front), (CHIN, 'side', blind), (SKYLIGHT, 'top', dict(blind, facing=0.3))], lining(), SEAL, GLASS, SEAL)
    m.add('trim', evened(body.solid, 9.0 if far else 10.0), 120 if far else 50)
    housing(m)
    boom(m)
    undercarriage(m)
    rotors(m)


make('machine', build, __file__, paintable=False)
