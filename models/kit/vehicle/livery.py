"""What a livery is made of: words, and the signs the emergency services wear. Everything here is
a list of (outline, colour) pieces, each outline without hollows, to be printed on a body's skin
(see .skin), so that it bends with the body and nothing is stuck on.
"""
import math

from mathutils import Vector

from .body import stroke

__all__ = ['life_star', 'on_side', 'rays', 'round_spot', 'word']

# Each letter is a few lines drawn on a grid one unit high.
L, R, M, T, B, H = 0.08, 0.54, 0.31, 0.92, 0.08, 0.5
WIDE = 0.62
#: Each letter's lines, and how wide it is if not WIDE.
LETTERS = {
    'A': [[(0.06, 0), (0.27, T), (0.35, T), (0.56, 0)], [(0.17, 0.3), (0.45, 0.3)]],
    'B': [[(L, 0), (L, T), (0.4, T), (0.51, 0.8), (0.51, 0.64), (0.4, 0.52), (L, 0.52)], [(0.38, 0.52), (R, 0.4), (R, 0.2), (0.4, B), (L, B)]],
    'C': [[(R, 0.72), (R, 0.8), (0.42, T), (0.2, T), (L, 0.8), (L, 0.2), (0.2, B), (0.42, B), (R, 0.2), (R, 0.28)]],
    'D': [[(L, 0), (L, T), (0.38, T), (R, 0.76), (R, 0.24), (0.38, B), (L, B)]],
    'E': [[(0.56, T), (L, T), (L, B), (0.56, B)], [(L, H), (0.5, H)]],
    'H': [[(L, 0), (L, 1)], [(R, 0), (R, 1)], [(L, H), (R, H)]],
    'I': [[(L, 0), (L, 1)]],
    'K': [[(L, 0), (L, 1)], [(R, 1), (0.14, 0.42)], [(0.24, 0.56), (0.56, 0)]],
    'L': [[(L, 1), (L, B), (0.54, B)]],
    'M': [[(L, 0), (L, 1)], [(0.7, 0), (0.7, 1)], [(L, 0.96), (0.39, 0.36), (0.7, 0.96)]],
    'N': [[(L, 0), (L, 1)], [(R, 0), (R, 1)], [(L, 0.94), (R, 0.06)]],
    'O': [[(M, B), (0.2, B), (L, 0.2), (L, 0.8), (0.2, T), (0.42, T), (R, 0.8), (R, 0.2), (0.42, B), (M, B)]],
    'P': [[(L, 0), (L, T), (0.42, T), (R, 0.8), (R, 0.56), (0.42, 0.44), (L, 0.44)]],
    'R': [[(L, 0), (L, T), (0.42, T), (R, 0.8), (R, 0.58), (0.42, 0.46), (L, 0.46)], [(0.34, 0.46), (0.54, 0)]],
    'S': [[(R, 0.72), (R, 0.8), (0.42, T), (0.2, T), (L, 0.8), (L, 0.64), (0.2, 0.54), (0.42, 0.46), (R, 0.36), (R, 0.2), (0.42, B), (0.2, B), (L, 0.2), (L, 0.28)]],
    'T': [[(M, 0), (M, T)], [(0.02, T), (0.6, T)]],
    'U': [[(L, 1), (L, 0.2), (0.2, B), (0.42, B), (R, 0.2), (R, 1)]],
    'V': [[(0.06, 1), (0.28, 0.08), (0.34, 0.08), (0.56, 1)]],
    'Z': [[(0.04, T), (0.58, T)], [(0.52, 0.9), (0.1, 0.1)], [(0.04, B), (0.58, B)]],
}
WIDTHS = {'1': 0.32, 'I': 0.16, 'M': 0.78, ' ': 0.34}
DIGITS = {
    '0': [[(M, B), (0.2, B), (L, 0.2), (L, 0.8), (0.2, T), (0.42, T), (R, 0.8), (R, 0.2), (0.42, B), (M, B)]],
    '1': [[(0.04, 0.72), (0.24, 0.9), (0.24, 0)]],
    '5': [[(0.54, T), (0.12, T), (L, 0.54), (0.42, 0.54), (R, 0.42), (R, 0.2), (0.42, B), (0.2, B), (L, 0.2)]],
}
ACUTE, CARON = [[(0.27, 1.08), (0.4, 1.26)]], [[(0.17, 1.25), (M, 1.1), (0.45, 1.25)]]
MARKED = {'Á': ('A', ACUTE), 'Ž': ('Z', CARON), 'Š': ('S', CARON), 'Č': ('C', CARON), 'Í': ('I', [[(0.06, 1.08), (0.19, 1.26)]])}


def word(text, height, at, colour, weight=0.17, gap=0.13, wide=1.0, slant=0.0):
    """`text` in capitals `height` high, its middle `at` (a, b) on the plane it is painted on.
    `weight` is how thick its strokes are and `gap` the room between two letters, both as shares
    of its height; `wide` stretches it and `slant` leans it over."""
    lines, x = [], 0.0
    for letter in text:
        base, marks = MARKED.get(letter, (letter, []))
        for line in (LETTERS.get(base) or DIGITS.get(base) or []) + marks:
            lines.append([(px + x, py) for px, py in line])
        x += WIDTHS.get(base, WIDE) + gap
    middle = (x - gap) / 2
    pieces = []
    for line in lines:
        outline = [
            (at[0] + ((a - middle) * wide + (b - 0.5) * slant) * height, at[1] + (b - 0.5) * height)
            for a, b in _level(line, weight)
        ]
        for k in range(len(outline) // 2 - 1):
            pieces.append(([outline[k], outline[k + 1], outline[-2 - k], outline[-1 - k]], colour))
    return pieces


def _level(line, weight):
    """A line drawn `weight` wide whose ends stop where they were drawn to."""
    drawn = [Vector(p) for p in line]
    first, last = (drawn[1] - drawn[0]).normalized(), (drawn[-1] - drawn[-2]).normalized()
    # A stroke shorter than that is drawn in by less, or it would turn about.
    drawn[0] = drawn[0] + first * min(weight / 2, (Vector(line[1]) - Vector(line[0])).length * 0.8)
    drawn[-1] = drawn[-1] - last * min(weight / 2, (Vector(line[-1]) - Vector(line[-2])).length * 0.8)
    return stroke([tuple(p) for p in drawn], weight)


def placed_at(outline, at):
    """An outline drawn round (0, 0), moved to be round `at`."""
    return [(a + at[0], b + at[1]) for a, b in outline]


def round_spot(at, radius, colour, sides=16):
    """A disc, as a polygon of `sides` sides."""
    ring = [(math.cos(2 * math.pi * k / sides) * radius, math.sin(2 * math.pi * k / sides) * radius) for k in range(sides)]
    return [(placed_at(ring, at), colour)]


def rays(at, points, outer, inner, colour, turn=0.0):
    """A star of `points` points reaching `outer`, with its notches at `inner`."""

    def spot(k, r):
        a = turn + math.pi * k / points
        return (math.cos(a) * r, math.sin(a) * r)

    pieces = [(placed_at([spot(2 * k + 1, inner) for k in range(points)], at), colour)]
    for k in range(points):
        pieces.append((placed_at([spot(2 * k - 1, inner), spot(2 * k, outer), spot(2 * k + 1, inner)], at), colour))
    return pieces


def life_star(at, reach, colour, ground=None, rim=0.13):
    """The star of life, six straight arms, with an edge of the colour `ground` round it."""
    pieces = []
    for by, tint in ((reach * rim, ground), (0.0, colour)):
        for k in range(3) if tint else ():
            a = math.pi / 2 + math.pi * k / 3
            out, side = Vector((math.cos(a), math.sin(a))), Vector((-math.sin(a), math.cos(a)))
            long, half = reach + by, reach * 0.27 + by
            bar = [out * long + side * half, out * long - side * half, -out * long - side * half, -out * long + side * half]
            pieces.append((placed_at([tuple(p) for p in bar], at), tint))
    return pieces


def on_side(pieces):
    """Pieces drawn on the right-hand side of the car, as (outline, colour) in (y, z), and the same
    for the left, where words must still read from left to right: (sign, outline, colour)."""
    spots = [p[0] for outline, _ in pieces for p in outline]
    turn = min(spots) + max(spots)
    return [(1, outline, colour) for outline, colour in pieces] + [(-1, [(turn - p[0], *p[1:]) for p in outline], colour) for outline, colour in pieces]
