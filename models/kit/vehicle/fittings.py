"""What is fitted to a body: lamps, bumpers, mirrors, handles, a roof rack and what rides on it,
a bull bar, a snorkel, mud flaps, an exhaust, a light bar. Each takes the model and adds its
pieces to the right parts; the small ones leave the far shape alone.
"""
import math

import bmesh
from mathutils import Vector

from .solids import ABOVE, FRONT, bar, box, join, lathe, mirrored, move, pipe, placed, prism, rounded, soften

__all__ = [
    'AMBER', 'BLUE', 'DARK', 'METAL', 'RED', 'RUBBER', 'SILVERED', 'STEEL', 'WARM', 'WHITE',
    'aerial', 'bull_bar', 'bumper', 'crate', 'duffel', 'exhaust', 'flip', 'handle', 'jerry_can',
    'light_bar', 'loop_of', 'mirror', 'mud_flap', 'rack', 'roof_rails', 'round_lamp', 'snorkel',
    'square_lamp', 'wipers',
]

DARK = '#2a2e33'
STEEL = '#3a4044'
METAL = '#8b938f'
RUBBER = '#2a2e30'
AMBER = '#e8962e'
WARM = '#fff1c4'
RED = '#b82a1c'
WHITE = '#f2f2ea'
BLUE = '#2f6fe0'
SILVERED = '#b9cfd0'


def flip(solid, axis=1):
    """Turns a solid to face the other way along an axis, as a mirror image."""
    for v in solid.verts:
        v.co[axis] = -v.co[axis]
    bmesh.ops.reverse_faces(solid, faces=solid.faces[:])
    return solid


def round_lamp(m, part, at, radius, facing=1, bezel=DARK, lens=WARM, proud=0.035, both=True, sides=12):
    """A round lamp on an upright face: a bezel standing `proud` and a domed lens in it, each
    `sides` pieces round."""
    if m.far:
        disc = lathe([(0, 0), (radius, 0), (radius, 0.026), (0, 0.026)], 8, lens, axis=1)
        if facing < 0:
            flip(disc)
        move(disc, at)
        m.add(part, mirrored(disc) if both else disc)
        return
    cup = lathe(
        [(0, -0.03), (radius * 1.13, -0.03), (radius * 1.13, proud - 0.006), (radius * 0.94, proud), (radius * 0.9, proud - 0.02), (0, proud - 0.02)],
        sides,
        bezel,
        axis=1,
    )
    glass = lathe([(0, proud - 0.03), (radius * 0.91, proud - 0.03), (radius * 0.91, proud - 0.012), (0, proud + 0.012)], sides, lens, axis=1)
    for solid, name in ((cup, 'trim'), (glass, part)):
        if facing < 0:
            flip(solid)
        move(solid, at)
        m.add(name, mirrored(solid) if both else solid, 50)


def square_lamp(m, part, at, size, facing=1, housing=DARK, lens=RED, proud=0.03, rim=0.022, both=True):
    """A lamp with corners on an upright face: a dark housing and a lens standing out of it.
    Their edges are cut back where they show: round the housing's face, and round the lens's
    face and along its sides."""
    x, y, z = at
    w, h = size
    # The lens starts a little inside the housing's back, which shows where a lamp stands free.
    lit = box((w, proud + 0.026, h), (x, y + facing * (proud - 0.002) / 2, z), lens)
    if m.far:
        m.add(part, mirrored(lit) if both else lit)
        return

    def shows(solid, sides):
        front = max(v.co.y * facing for v in solid.verts) - 1e-6
        return lambda e: sum(v.co.y * facing > front for v in e.verts) >= (1 if sides else 2)

    soften(lit, 0.012, 1, where=shows(lit, True))
    case = box((w + rim * 2, proud + 0.02, h + rim * 2), (x, y + facing * (proud - 0.02) / 2, z), housing)
    soften(case, 0.01, 1, where=shows(case, False))
    m.add(part, mirrored(lit) if both else lit)
    m.add('trim', mirrored(case) if both else case)


def bumper(m, y, depth, z, height, half, colour=STEEL, facing=1, corner=0.08, edge=0.018, part='trim', pieces=1):
    """A bar bumper across the vehicle from `y` out by `depth`, its ends cut back by `corner`
    and its edges by `edge`, in `pieces` (more than one rounds them)."""
    near, out = y, y + depth * facing
    cutback = out - corner * facing
    outline = [(-half, near), (half, near), (half, cutback), (half - corner, out), (-half + corner, out), (-half, cutback)]
    solid = prism(outline, z, z + height, colour, ABOVE)
    if not m.far:
        soften(solid, edge, pieces)
    m.add(part, solid)


def mirror(m, at, reach=0.2, size=(0.2, 0.26), colour=DARK, glass=SILVERED, shell=None):
    """Door mirrors on both sides: an arm from `at` on the right-hand side and a head facing back.
    With `shell`, a (part, colour), the head's case is of that part instead."""
    if m.far:
        return
    x, y, z = at
    w, h = size
    part, tint = shell or ('trim', colour)
    m.add('trim', mirrored(bar((x - 0.03, y, z), (x + reach, y + 0.01, z + 0.03), 0.045, 0.035, colour)))
    head = box((w, 0.085, h), (x + reach + w / 2 - 0.03, y + 0.01, z + h / 2 - 0.05), tint)
    soften(head, min(0.03, h * 0.2), 1)
    m.add(part, mirrored(head))
    m.add('trim', mirrored(box((w - 0.04, 0.012, h - 0.04), (x + reach + w / 2 - 0.03, y - 0.035, z + h / 2 - 0.05), glass)))


def handle(m, at, length=0.17, colour=DARK, across=False, both=True):
    """A door handle: a short bar standing off the panel on two feet."""
    if m.far:
        return
    x, y, z = at
    if across:
        solid = box((length, 0.028, 0.035), (x, y, z), colour)
    else:
        solid = box((0.028, length, 0.035), (x, y, z), colour)
    m.add('trim', mirrored(solid) if both else solid)


def loop_of(front, back, half, z, corner=0.1, steps=3):
    """The corners of a rounded rectangle lying flat, as places."""
    outline = rounded([(-half, back, corner), (half, back, corner), (half, front, corner), (-half, front, corner)], steps)
    return placed(outline, ABOVE, depth=z)


def rack(m, front, back, half, z, roof, colour=DARK, rail=0.12, bars=5, legs=3):
    """A roof rack: a floor frame at `z` with cross bars, a rail round it `rail` higher on posts,
    and legs down to the roof's edge at height `roof`."""
    if m.far:
        # Far off it is one slab from the roof's edge to its floor.
        low, top = min(roof - 0.02, z - 0.025), z + 0.025
        m.add('trim', box((half * 2, front - back, top - low), (0, (front + back) / 2, (low + top) / 2), colour))
        return
    # The floor frame lies under the luggage and is plainer than the rail.
    m.add('trim', pipe(loop_of(front, back, half, z, steps=2), 0.022, colour, 4, loop=True), 70)
    m.add('trim', pipe(loop_of(front, back, half + 0.01, z + rail, 0.12), 0.018, colour, 6, loop=True), 70)
    for k in range(bars):
        y = back + 0.16 + (front - back - 0.32) * k / (bars - 1)
        m.add('trim', box((half * 2, 0.07, 0.022), (0, y, z), colour))
    posts = [back + 0.14 + (front - back - 0.28) * k / (legs - 1) for k in range(legs)]
    for y in posts:
        m.add('trim', mirrored(bar((half, y, z), (half + 0.01, y, z + rail), 0.03, 0.03, colour, up=(0, 1, 0))))
        m.add('trim', mirrored(bar((half + 0.02, y, roof - 0.02), (half, y, z), 0.05, 0.035, colour, up=(0, 1, 0))))
    for x in (-half * 0.45, half * 0.45):
        for y, lean in ((front, 0.0), (back, 0.0)):
            m.add('trim', bar((x, y, z), (x, y + lean, z + rail), 0.03, 0.03, colour, up=(1, 0, 0)))


def duffel(m, at, size, colour='#6f8272', strap='#e9e2cf'):
    """A soft bag lying on the rack, with two straps."""
    x, y, z = at
    w, l, h = size
    bag = box((w, l, h), (x, y, z + h / 2), colour)
    if not m.far:
        soften(bag, min(w, l, h) * 0.3, 3)
        for offset in (-l * 0.22, l * 0.22):
            band = box((w + 0.012, 0.05, h + 0.012), (x, y + offset, z + h / 2), strap)
            soften(band, min(w, h) * 0.3, 3, where=lambda e: abs(e.verts[0].co.y - e.verts[1].co.y) > 0.01)
            join(bag, band)
    m.add('cargo', bag)


def crate(m, at, size, colour='#e9e2cf', lid='#c9523a'):
    """A hard box on the rack with a lid of another colour."""
    x, y, z = at
    w, l, h = size
    body = box((w, l, h * 0.72), (x, y, z + h * 0.36), colour)
    top = box((w + 0.02, l + 0.02, h * 0.28), (x, y, z + h * 0.86), lid)
    if not m.far:
        soften(body, 0.015, 1)
        soften(top, 0.02, 1)
    m.add('cargo', join(body, top))


def jerry_can(m, at, colour='#5f6e4a', facing=-1):
    """A fuel can standing on its bracket against an upright face."""
    if m.far:
        return
    x, y, z = at
    can = box((0.3, 0.15, 0.4), (x, y + facing * 0.085, z), colour)
    soften(can, 0.03, 1)
    join(can, box((0.1, 0.06, 0.05), (x - 0.06, y + facing * 0.085, z + 0.215), colour))
    join(can, box((0.34, 0.02, 0.05), (x, y + facing * 0.165, z - 0.02), DARK))
    m.add('trim', can)


def bull_bar(m, y, foot, top, half, colour=STEEL, radius=0.03, lamps=0.3, lamp_radius=0.095):
    """A hoop of tube standing on the front bumper, with two spot lamps on it."""
    if m.far:
        return
    outline = rounded([(-half, foot), (-half, top, 0.1), (half, top, 0.1), (half, foot)], 3, loop=False)
    m.add('trim', pipe(placed(outline, FRONT, depth=y), radius, colour, 6), 70)
    m.add('trim', pipe([(-half, y, foot + (top - foot) * 0.45), (half, y, foot + (top - foot) * 0.45)], radius * 0.8, colour, 6), 70)
    if lamps:
        for side in (-1, 1):
            m.add('trim', box((0.04, 0.04, 0.07), (side * lamps, y, top + 0.05), colour))
        round_lamp(m, 'lamp.head', (lamps, y - 0.03, top + lamp_radius + 0.07), lamp_radius, 1, DARK, WARM, 0.06, sides=10)


def snorkel(m, points, head, colour=DARK, radius=0.045):
    """An air intake up the windscreen pillar: a tube through `points` with its head facing ahead."""
    if m.far:
        return
    m.add('trim', pipe(points, radius, colour, 6), 70)
    x, y, z = head
    top = box((radius * 2.6, 0.2, 0.14), (x, y + 0.04, z), colour)
    soften(top, 0.03, 1)
    m.add('trim', top)
    m.add('trim', box((radius * 1.8, 0.02, 0.09), (x, y + 0.145, z), '#15171a'))


def mud_flap(m, at, size=(0.36, 0.34), colour=RUBBER):
    """Mud flaps hanging behind the wheels on both sides: `at` is the middle of the top edge on the right."""
    if m.far:
        return
    x, y, z = at
    w, h = size
    m.add('trim', mirrored(box((w, 0.025, h), (x, y, z - h / 2), colour)))


def exhaust(m, start, end, radius=0.045, colour=METAL):
    """An exhaust pipe from `start` to its open end at `end`."""
    if m.far:
        return
    m.add('trim', pipe([start, end], radius, colour, 8), 70)
    end, along = Vector(end), (Vector(end) - Vector(start)).normalized()
    # The dark of its bore, standing far enough out of the pipe's end not to flicker against it.
    m.add('trim', pipe([end - along * 0.03, end + along * 0.004], radius * 0.72, '#141516', 8), 70)


def wipers(m, frame, origin, half, colour='#17191b', shaped=None):
    """Two wipers resting along the foot of a windscreen, on the plane given by `frame` and
    `origin`. `shaped` bends them with the screen if the screen was bent."""
    if m.far:
        return
    across, up, out = frame
    origin = Vector(origin)
    for start in (-half * 0.92, half * 0.02):
        a = origin + across * (start + 0.04) + up * 0.035 + out * 0.014
        b = origin + across * (start + half * 0.82) + up * 0.085 + out * 0.014
        blade = bar(a, b, 0.022, 0.014, colour, up=out)
        m.add('trim', shaped(blade) if shaped else blade)


def light_bar(m, at, half, colour=DARK, lens=BLUE, height=0.1, depth=0.27):
    """A light bar across the roof: a dark base and middle with a blue lens either side. The two
    lenses are the two banks that flash by turns, `lamp.blue.a` on the left and `lamp.blue.b`."""
    x, y, z = at
    base = box((half * 2 * 0.94, depth * 0.8, 0.035), (x, y, z + 0.0175), colour)
    m.add('trim', base)
    if not m.far:
        for side in (-1, 1):
            m.add('trim', box((0.06, depth * 0.5, 0.05), (side * half * 0.62, y, z - 0.02), colour))
    middle = box((half * 0.36, depth, height), (x, y, z + 0.03 + height / 2), colour)
    if not m.far:
        soften(middle, 0.02, 2)
    m.add('trim', middle)
    for side, name in ((-1, 'lamp.blue.a'), (1, 'lamp.blue.b')):
        bank = box((half * 0.82, depth, height), (side * half * 0.59, y, z + 0.03 + height / 2), lens)
        if not m.far:
            soften(bank, 0.03, 2)
        m.add(name, bank)


def roof_rails(m, points, x, colour=DARK, radius=0.02):
    """Rails along the roof's edges: `points` are (y, z) along the right-hand one."""
    if m.far:
        return
    line = [(x, y, z) for y, z in points]
    m.add('trim', mirrored(pipe(line, radius, colour, 6)), 70)


def aerial(m, at, height=0.6, lean=12, colour='#17191b'):
    """A whip aerial on its foot, leaning back by `lean` degrees."""
    if m.far:
        return
    x, y, z = at
    top = (x, y - math.sin(math.radians(lean)) * height, z + math.cos(math.radians(lean)) * height)
    m.add('trim', pipe([at, top], 0.008, colour, 4), 100)
    m.add('trim', box((0.04, 0.05, 0.025), (x, y, z), colour))
