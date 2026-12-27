# A self-erecting tower crane as builders of houses hire them: a cross of beams on screw jacks and timber
# pads, and on it, turning, a platform with the winches under a cover, a stack of concrete slabs for
# ballast at its back, and a lattice mast that is braced to it at its foot. At the head a strut leans back
# and carries the ties of the jib, which run on down behind the mast to the ballast. The jib reaches out
# along +Y from the middle of the mast. The trolley and its hook are the game's own.
#
#   base        the cross and what it stands on, which stay still
#   turning     the rest of it, with the braces of the mast and the jib in `lacing` and `bay`
#   glow        the red lamps at the end of its jib and on its head
#
# Blender -b --factory-startup -P models/towercrane.py
import math
import os
import sys

from mathutils import Vector

import bmesh

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

YELLOW, DEEP, STEEL, DARK = '#dcae3a', '#c4952c', '#8b9097', '#44494e'
CONCRETE, SEAM, TIMBER, COVER, LAMP = '#a9a79f', '#8f8d86', '#8a6e4d', '#e6e3da', '#c8503c'
SOFT = 50

#: Where the mast begins, the height the jib is at, how far it reaches, and half as wide as the mast is.
FOOT, HEAD, REACH, MAST = 1.6, 24.0, 26.0, 0.55


def lace(start, end, size, colour):
    """A thin brace: a bar with three sides, which is as good as four from the ground."""
    start, end = Vector(start), Vector(end)
    along = (end - start).normalized()
    side = along.orthogonal().normalized()
    other = along.cross(side)
    solid = bmesh.new()
    rings = [[solid.verts.new(at + (side * math.cos(a) + other * math.sin(a)) * size * 0.6) for a in (0.0, 2.094, 4.189)] for at in (start, end)]
    solid.faces.new(rings[0])
    solid.faces.new(rings[1])
    for k in range(3):
        n = (k + 1) % 3
        solid.faces.new((rings[0][k], rings[0][n], rings[1][n], rings[1][k]))
    return closed(solid, colour)


def base(b):
    parts = []
    for turned in (45, -45):
        beam = soften(block((-0.24, 0.24), (-3.5, 3.5), (0.42, 0.86), YELLOW), 0.04, segments=1)
        parts.append((turn(beam, 'Z', turned), SOFT))
    parts.append((move(lathe([(0, 0.4), (0.95, 0.4), (0.95, 0.98), (1.15, 0.98), (1.15, 1.1), (0, 1.1)], 14, DARK, axis=2), (0, 0, 0)), SOFT))
    for k in range(4):
        a = math.radians(45 + 90 * k)
        x, y = math.cos(a) * 3.3, math.sin(a) * 3.3
        for z, wide, deep, colour in ((0.0, 0.5, 0.5, TIMBER), (0.16, 0.42, 0.3, TIMBER)):
            parts.append((block((x - wide, x + wide), (y - deep, y + deep), (z - (0.1 if z == 0 else 0), z + 0.17), colour), 40))
        parts.append((move(lathe([(0, 0.3), (0.22, 0.3), (0.22, 0.36), (0.07, 0.38), (0.07, 1.02), (0, 1.02)], 8, STEEL, axis=2), (x, y, 0)), SOFT))
    twins(b, 'base', parts, places=[(0, 0, 0)])


def platform(b):
    b.add('turning', move(lathe([(0, 1.08), (1.05, 1.08), (1.05, 1.24), (0, 1.24)], 14, STEEL, axis=2), (0, 0, 0)), SOFT)
    b.add('turning', block((-1.05, 1.05), (-3.6, 0.95), (1.22, 1.5), YELLOW, soft=0.05), SOFT)
    # The ballast: slabs of concrete one on another, every other set in a little, between two steel guides.
    for k in range(7):
        z, inset = 1.5 + k * 0.36, 0.03 * (k % 2)
        b.add('turning', block((-1.2 + inset, 1.2 - inset), (-3.65 + inset, -2.35 - inset), (z, z + 0.345), CONCRETE if k % 2 else SEAM))
    for x in (-0.62, 0.62):
        b.add('turning', block((x - 0.07, x + 0.07), (-2.42, -2.26), (1.45, 4.25), YELLOW))
    # The winches under their cover, with a grille, and the cabinet with the switches.
    b.add('turning', block((-0.85, 0.85), (-2.05, -0.95), (1.48, 2.5), COVER, soft=0.12, where=lambda e: middle(e).z > 1.6), SOFT)
    b.add('turning', block((-0.88, -0.8), (-1.85, -1.15), (1.7, 2.25), DARK))
    b.add('turning', block((0.8, 0.88), (-1.85, -1.15), (1.7, 2.25), DARK))


def mast(b):
    corners = [(-MAST, -MAST), (MAST, -MAST), (MAST, MAST), (-MAST, MAST)]
    for x, y in corners:
        b.add('turning', bar((x, y, FOOT - 0.15), (x, y, HEAD), 0.14, 0.14, YELLOW, up=(0, 1, 0)))
    # The foot is plated, and two struts brace it from the platform's back.
    b.add('turning', block((-MAST - 0.09, MAST + 0.09), (-MAST - 0.09, MAST + 0.09), (FOOT - 0.12, FOOT + 1.5), YELLOW, soft=0.04), SOFT)
    b.add('turning', block((-0.3, 0.3), (MAST, MAST + 0.13), (FOOT + 0.25, FOOT + 1.2), DARK))
    for x in (-MAST, MAST):
        b.add('turning', bar((x, -2.2, 1.45), (x, -MAST, 6.4), 0.13, 0.13, YELLOW))
    # Lacing on all four sides, made once for two bays of it, with a level brace round each such length.
    low, lengths = FOOT + 1.5, 8
    bay = (HEAD - low) / lengths / 2
    laces = []
    for side in range(4):
        (ax, ay), (bx, by) = corners[side], corners[(side + 1) % 4]
        laces.append(lace((ax, ay, bay * 2), (bx, by, bay * 2), 0.09, YELLOW))
        for k in range(2):
            one, two = ((ax, ay), (bx, by)) if (k + side) % 2 else ((bx, by), (ax, ay))
            laces.append(lace((*one, bay * k), (*two, bay * (k + 1)), 0.1, YELLOW))
    twins(b, 'lacing', laces, places=[(0, 0, low + bay * 2 * k) for k in range(lengths)], casts=False)
    # A joint, where the upper part of the mast slides out of the lower.
    joint = low + bay * lengths
    b.add('turning', ring([(-0.68, -0.68), (0.68, -0.68), (0.68, 0.68), (-0.68, 0.68)], [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)], joint - 0.22, joint + 0.22, DEEP, ABOVE), casts=False)


#: The jib: half as wide as it is, how high its top runs over the chords below, and where that begins to come down.
WIDE, HIGH, LEVEL = 0.44, 1.0, 23.6


def jib(b):
    # Two chords below, which the trolley runs along, and one above that comes down to them at the end.
    start, low, top = 0.4, HEAD + 0.12, HEAD + 0.12 + HIGH
    b.add('turning', block((-0.75, 0.75), (-0.75, 0.75), (HEAD - 0.12, HEAD + 0.16), DEEP, soft=0.04), SOFT)
    for s in (-1, 1):
        b.add('turning', bar((s * WIDE, start, low), (s * WIDE, REACH, low), 0.11, 0.13, YELLOW))
    b.add('turning', bar((0, start, top), (0, LEVEL, top), 0.13, 0.13, YELLOW))
    b.add('turning', bar((0, LEVEL, top), (0, REACH - 0.05, low + 0.28), 0.12, 0.12, YELLOW))
    b.add('turning', lace((-WIDE, start, low), (0, start, top), 0.1, YELLOW), casts=False)
    b.add('turning', lace((WIDE, start, low), (0, start, top), 0.1, YELLOW), casts=False)
    lengths = 8
    bay = (LEVEL - start) / lengths / 2
    laces = []
    for k in range(2):
        y = bay * k
        for s in (-1, 1):
            laces.append(lace((s * WIDE, y, 0), (0, y + bay / 2, HIGH), 0.075, YELLOW))
            laces.append(lace((0, y + bay / 2, HIGH), (s * WIDE, y + bay, 0), 0.075, YELLOW))
        laces.append(lace((WIDE * (-1) ** k, y, 0), (-WIDE * (-1) ** k, y + bay, 0), 0.07, YELLOW))
    twins(b, 'bay', laces, places=[(0, start + bay * 2 * k, low) for k in range(lengths)], casts=False)
    for s in (-1, 1):
        b.add('turning', lace((s * WIDE, LEVEL, low), (0, LEVEL + 1.0, top - 0.28), 0.075, YELLOW), casts=False)
    b.add('turning', block((-WIDE - 0.07, WIDE + 0.07), (REACH - 0.12, REACH + 0.06), (HEAD - 0.02, HEAD + 0.5), DEEP))


def rigging(b):
    # The strut, a pair of legs that leans back from the head to a crossbar, and the ties it carries.
    y, z = -2.6, HEAD + 3.9
    for s in (-1, 1):
        b.add('turning', bar((s * 0.5, -0.3, HEAD + 0.1), (s * 0.22, y, z), 0.13, 0.15, YELLOW))
        b.add('turning', bar((s * 0.5, 0.4, HEAD + 0.1), (s * 0.22, y * 0.55, HEAD + 0.1 + (z - HEAD - 0.1) * 0.62), 0.09, 0.09, YELLOW))
        # Down behind the mast to the platform, where the ballast holds it.
        b.add('turning', lace((s * 0.24, y, z), (s * 0.62, -2.34, 4.2), 0.075, DARK), casts=False)
    b.add('turning', bar((-0.42, y, z), (0.42, y, z), 0.18, 0.18, DEEP))
    for out in (9.0, 19.0):
        t = HEAD + 0.12 + HIGH
        b.add('turning', lace((0, y, z), (0, out, t), 0.075, DARK), casts=False)
        b.add('turning', block((-0.09, 0.09), (out - 0.2, out + 0.2), (t - 0.08, t + 0.12), DEEP), casts=False)
    b.add('glow', block((-0.12, 0.12), (y - 0.12, y + 0.12), (z + 0.08, z + 0.34), LAMP))
    b.add('glow', block((-0.12, 0.12), (REACH - 0.15, REACH + 0.09), (HEAD + 0.48, HEAD + 0.74), LAMP))


def build(b):
    base(b)
    platform(b)
    mast(b)
    jib(b)
    rigging(b)


raise_up(build, __file__)
