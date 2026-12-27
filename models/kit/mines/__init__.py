"""What the buildings of the mines are finished with, on top of the kit for houses: roofs of corrugated
iron, the winter's snow lying on them, boarded walls, and the grooved wheels a rope runs over.

Each works on a House (see kit/house), in its frame: X to the right, Y up, Z out of the front.
"""
import math

from mathutils import Vector

from ..house import chance, toned

__all__ = ['boards', 'corrugated', 'pitched', 'snow', 'spun']


def outward(along, down):
    """The way out of a slope that runs `along` one way and `down` the other."""
    out = Vector(along).cross(Vector(down))
    return out if out.y > 0 else -out


def corrugated(house, start_at, along, down, length, reach, pitch, tone, thick=0.05, rise=0.045):
    """A sheet of corrugated iron on one slope of a roof, its waves running down it."""
    out = outward(along, down)
    count = max(2, round(length / pitch))
    top = [(length * k / (2 * count), thick + (rise if k % 2 else 0.0)) for k in range(2 * count + 1)]
    ring = [(length, 0.0), (0.0, 0.0)] + top
    rings = [[start_at + along * u + down * s + out * t for u, t in ring] for s in (0.0, reach)]
    return house.loft(rings, tone, 100)


def pitched(house, wide, deep, eave, ridge, over, ends, pitch, tone):
    """Two slopes of it over walls `wide` by `deep`, with a cap folded over the ridge. Returns each slope as
    where it starts, the ways along and down it, its length and its reach."""
    run, fall = wide / 2, ridge - eave
    slant = math.hypot(run, fall)
    reach, length = slant * (run + over) / run, deep + ends * 2
    along, start_at = Vector((0, 0, 1)), Vector((0, ridge, -deep / 2 - ends))
    slopes = []
    for side in (-1, 1):
        down = Vector((side * run, -fall, 0)) / slant
        corrugated(house, start_at, along, down, length, reach, pitch, tone)
        slopes.append((start_at, along, down, length, reach))
    rings = []
    for u in (-0.02, length + 0.02):
        at = start_at + along * u + Vector((0, 0.1, 0))
        left, right = (at + down * 0.24 for _, _, down, _, _ in slopes)
        rings.append([left, at, right, right + Vector((0, 0.03, 0)), at + Vector((0, 0.04, 0)), left + Vector((0, 0.03, 0))])
    house.loft(rings, toned(tone, 0.9))
    return slopes


def snow(house, slopes, foot, top, colour='#eef3f8', slipped=0.35, count=10):
    """Snow lying on the slopes of a roof from `foot` to `top` above their undersides, with an uneven edge
    where it has slipped from the eaves, by up to `slipped`. The two sides of it meet over the ridge."""
    for n, (start_at, along, down, length, reach) in enumerate(slopes):
        out = outward(along, down)
        steep = abs(down.y) / math.hypot(down.x, down.z)
        line = [(0.1 + (length - 0.2) * k / count, reach - 0.32 - slipped * chance(k, n, 5.1)) for k in range(count + 1)]
        ring = [(0.1, None)] + line + [(length - 0.1, None)]
        inner = [(min(max(u, 0.18), length - 0.18), s and s - 0.1) for u, s in ring]
        rings = [
            [start_at + along * u + down * (-steep * up if s is None else s) + out * up for u, s in points]
            for points, up in ((ring, foot), (ring, top - 0.08), (inner, top))
        ]
        house.loft(rings, colour, 60)


def boards(house, place, half, base, top, holes, pitch, tone):
    """The laths that cover the joints of a boarded wall, broken where its openings are."""
    house.boarded(place, half, base, top, holes, tone, pitch, 0.07, 0.022)


def spun(house, hub, profile, sides, colour, crease=35):
    """A ring turned about an axle along X through `hub` from its section, each point (radius, across): the rim
    of a sheave, a hub. `colour` can be a list, of the colour of each side of the section."""
    rings = []
    for k in range(sides):
        turn = 2 * math.pi * k / sides
        rings.append([hub + Vector((across, r * math.cos(turn), r * math.sin(turn))) for r, across in profile])
    faces = []
    for k in range(sides):
        one, two = rings[k], rings[(k + 1) % sides]
        for i in range(len(profile)):
            j = (i + 1) % len(profile)
            faces.append(([one[i], one[j], two[j], two[i]], colour[i] if isinstance(colour, list) else colour))
    house.solid(faces, crease)
