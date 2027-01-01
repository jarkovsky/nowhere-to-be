"""The head, its hair and what is worn on it: one file for every build, which the game makes
larger or smaller to fit (a build's `crown` point over its `head` says how tall its head is).

    head                  the eyes; it turns where the neck meets the skull, and stands on the ground here
      head.skin           the head itself, with its brow, its nose and its ears
      crown               a point: the top of the skull
      short.hair  long.hair  bun.hair  beard.hair          one of the first three or none, a beard or not
      straw.dyed  cap.dyed  beanie.dyed  hardhat.dyed  climbing.dyed  fire.dyed fire  officer.dyed officer
      lamp                a miner's lamp, worn on the hard hat

Everything is given from the joint the head turns on, for the head of a figure-drawing chart,
0.27 m from chin to crown, and then made as much wider, deeper and taller as STYLE says: a head
a little too large and too round for the body reads from far off, and looks kind.
"""
from mathutils import Vector

from .figure import BLACK, DARK, DIM, GREY, LEATHER, LENS, PALE, WHITE
from .forms import Shape, box, ring, skin

#: From the joint up to the top of the skull, and down to the chin.
CROWN = 0.255
CHIN = -0.014
#: How far above the ground the joint stands in the file, so that the longest hair clears it.
LIFT = 0.12
#: How much wider, deeper and taller than the chart's the head is made, with all that is on it.
STYLE = (1.26, 1.1, 1.08)

# The skull from under the jaw to the crown: (height, half-width, front, back, squareness).
SKULL = [
    (-0.010, 0.060, 0.082, 0.058, 2.3),
    (0.040, 0.078, 0.096, 0.078, 2.3),
    (0.105, 0.085, 0.099, 0.097, 2.2),
    (0.166, 0.086, 0.100, 0.106, 2.1),
    (0.218, 0.074, 0.084, 0.098, 2.0),
    (0.246, 0.046, 0.050, 0.066, 2.0),
]


def _ring(row, grow=0.0, y=0.0, lift=0.0):
    z, w, front, back, n = row
    return ring(z + lift, w + grow, front + grow, back + grow, y=y, n=n, sides=8, turn=0)


def _gem(shape, at, across, up, out, slot):
    """A small flat stone set into a surface at `at`: `across` and `up` its half-sizes, `out`
    the way it faces. An eye: upright, its corners cut."""
    at, out = Vector(at), Vector(out).normalized()
    side = out.cross(Vector((0, 0, 1))).normalized()
    high = side.cross(out)
    points = [at + side * across * a + high * up * b
              for a, b in ((1, 0), (0.5, 1), (-0.5, 1), (-1, 0), (-0.5, -1), (0.5, -1))]
    return skin(shape, [points], slot, start=at - out * 0.02, end=at + out * 0.003)


def head():
    """The head, and its eyes apart: they keep their colour."""
    shape = Shape()
    skin(shape, [_ring(row) for row in SKULL], start=(0, 0.0, -0.04), end=(0, -0.008, CROWN))
    # The nose: a plane to each side of its ridge, down from between the eyes, and one under it.
    # They are a shade darker than the face, so that it has a nose where no light falls to show one.
    skin(shape, [[Vector((-0.015, 0.093, 0.09)), Vector((0.015, 0.093, 0.09)), Vector((0, 0.096, 0.14))]],
         DIM, start=(0, 0.07, 0.11), end=(0, 0.119, 0.097))
    # The ears: a flat stone at each side, tipped back.
    for side in (-1, 1):
        points = [Vector((side * 0.083, 0.012, 0.112)), Vector((side * 0.088, -0.012, 0.142)),
                  Vector((side * 0.086, -0.028, 0.114)), Vector((side * 0.083, -0.01, 0.082))]
        skin(shape, [points], start=(side * 0.06, -0.008, 0.112), end=(side * 0.099, -0.018, 0.116))
    eyes = Shape()
    for side in (-1, 1):
        _gem(eyes, (side * 0.034, 0.0885, 0.128), 0.0095, 0.0145, (side * 0.28, 1, 0.04), BLACK)
    return shape, eyes


def far():
    """The head as one plain block, for the file's own far shape."""
    return skin(Shape(), [ring(0.11, 0.09, 0.1, 0.1, sides=4, n=2.6)], start=(0, 0, -0.03), end=(0, 0, CROWN + 0.01))


# --- Hair -------------------------------------------------------------------------------------

def _cap(low):
    """Hair over the top and back of the head down to `low`, rows of (height, middle, half-width, front, back)."""
    top = [(0.186, 0.0, 0.0945, 0.104, 0.1165), (0.24, -0.002, 0.078, 0.09, 0.1)]
    return [ring(z, w, front, back, y=y, sides=8, turn=0) for z, y, w, front, back in low + top]


def short_hair():
    rows = [(0.045, -0.047, 0.07, 0.034, 0.062), (0.118, -0.022, 0.0935, 0.046, 0.094)]
    return skin(Shape(), _cap(rows), end=(0, -0.008, CROWN + 0.008))


def long_hair():
    rows = [(-0.085, -0.066, 0.08, 0.03, 0.05), (0.0, -0.056, 0.092, 0.042, 0.064), (0.118, -0.022, 0.095, 0.05, 0.0965)]
    return skin(Shape(), _cap(rows), end=(0, -0.008, CROWN + 0.009))


def bun_hair():
    shape = short_hair()
    shape.ball((0, -0.118, 0.17), (0.046, 0.042, 0.046), sides=6, rings=3, tilt=30)
    return shape


def beard():
    rows = [(-0.014, 0.02, 0.066, 0.07, 0.03), (0.04, 0.02, 0.084, 0.083, 0.012), (0.078, 0.03, 0.088, 0.071, 0.004)]
    rings = [ring(z, w, front, back, y=y, sides=8, turn=0, n=2.2) for z, y, w, front, back in rows]
    return skin(Shape(), rings, start=(0, 0.066, -0.048))


# --- Hats -------------------------------------------------------------------------------------

def _shell(rows, pole, slot=WHITE, shape=None):
    """A hat's crown through rows of (height, half-width, front, back), up to its `pole`."""
    rings = [ring(z, w, front, back, sides=8, turn=0, n=2.1) for z, w, front, back in rows]
    return skin(shape or Shape(), rings, slot, end=pole)


def _peak(shape, z, out, wide, slot):
    """A cap's peak: a thin wedge forward from the brow at height `z`, `out` long."""
    rings = [[Vector((-wide, 0.085, z)), Vector((-wide, 0.085, z + 0.012)), Vector((wide, 0.085, z + 0.012)), Vector((wide, 0.085, z))],
             [Vector((-wide * 0.86, 0.1 + out * 0.6, z - 0.006)), Vector((-wide * 0.86, 0.1 + out * 0.6, z + 0.003)),
              Vector((wide * 0.86, 0.1 + out * 0.6, z + 0.003)), Vector((wide * 0.86, 0.1 + out * 0.6, z - 0.006))],
             [Vector((-wide * 0.5, 0.1 + out, z - 0.01)), Vector((-wide * 0.5, 0.1 + out, z - 0.003)),
              Vector((wide * 0.5, 0.1 + out, z - 0.003)), Vector((wide * 0.5, 0.1 + out, z - 0.01))]]
    return skin(shape, rings, slot)


def straw_hat():
    """A hat with a brim all round: of straw, or of felt in a darker colour."""
    def band(r, k, at):
        return GREY if r == 0 else WHITE

    shape = _shell([(0.188, 0.099, 0.105, 0.119), (0.214, 0.098, 0.103, 0.117), (0.268, 0.086, 0.09, 0.104)],
                   (0, -0.006, 0.283), band)
    brim = [ring(0.184, 0.09, 0.096, 0.11, sides=8, turn=0), ring(0.172, 0.195, 0.205, 0.205, sides=8, turn=0),
            ring(0.2, 0.1, 0.106, 0.12, sides=8, turn=0)]
    skin(shape, brim)
    return shape


def flat_cap():
    def top(r, k, at):
        return PALE if r >= 1 else WHITE

    shape = _shell([(0.182, 0.0985, 0.105, 0.119), (0.226, 0.104, 0.118, 0.12), (0.256, 0.075, 0.1, 0.085)],
                   (0, 0.0, 0.266), top)
    _peak(shape, 0.186, 0.05, 0.07, GREY)
    return shape


def beanie():
    def cuff(r, k, at):
        return GREY if r == 0 else WHITE

    shape = _shell([(0.148, 0.097, 0.108, 0.116), (0.186, 0.099, 0.109, 0.119), (0.244, 0.086, 0.097, 0.107)],
                   (0, -0.012, 0.284), cuff)
    shape.ball((0, -0.014, 0.298), (0.03, 0.03, 0.028), sides=5, rings=3, slot=PALE)
    return shape


def hard_hat():
    shape = _shell([(0.19, 0.116, 0.152, 0.13), (0.2, 0.103, 0.111, 0.122), (0.252, 0.086, 0.09, 0.102)],
                   (0, -0.004, 0.29))
    box(shape, (-0.014, -0.085, 0.262), (0.014, 0.075, 0.299), PALE, taper=0.6)
    return shape


def climbing_helmet():
    def vents(r, k, at):
        return DARK if r == 1 and k in (1, 6) else WHITE

    return _shell([(0.168, 0.1, 0.108, 0.122), (0.21, 0.101, 0.108, 0.12), (0.256, 0.084, 0.092, 0.102)],
                  (0, -0.004, 0.288), vents)


def fire_helmet():
    """A firefighter's helmet: a dome with a comb along its top and a brim that runs out long
    behind, to shed water past the collar. Returns the helmet, and the shield on its front."""
    shape = _shell([(0.178, 0.124, 0.132, 0.2), (0.198, 0.103, 0.111, 0.124), (0.252, 0.086, 0.09, 0.102)],
                   (0, -0.004, 0.288))
    box(shape, (-0.013, -0.1, 0.258), (0.013, 0.085, 0.31), PALE, taper=0.55)
    shield = Shape()
    points = [Vector((-0.034, 0.1, 0.208)), Vector((0, 0.107, 0.2)), Vector((0.034, 0.1, 0.208)),
              Vector((0.028, 0.088, 0.262)), Vector((0, 0.086, 0.276)), Vector((-0.028, 0.088, 0.262))]
    skin(shield, [points], LEATHER, start=(0, 0.07, 0.235), end=(0, 0.11, 0.236))
    return shape, shield


def officer_cap():
    """A peaked cap: a band, a flat top that stands out over it and rises to the front, and a
    dark peak. Returns the cap, and the peak."""
    def band(r, k, at):
        return GREY if r == 0 else WHITE

    rows = [(0.184, 0.0985, 0.105, 0.119), (0.218, 0.0995, 0.106, 0.12), (0.254, 0.126, 0.14, 0.132), (0.268, 0.108, 0.118, 0.112)]
    rings = [ring(z, w, front, back, sides=8, turn=0, n=2.1) for z, w, front, back in rows]
    for points in rings[2:]:
        for point in points:
            point.z += max(0.0, point.y) * 0.16
    shape = skin(Shape(), rings, band, end=(0, 0.01, 0.276))
    peak = _peak(Shape(), 0.187, 0.045, 0.072, BLACK)
    return shape, peak


def lamp():
    """A miner's lamp for the front of the hard hat: a short drum with its glass forward."""
    import math
    centre, r = Vector((0, 0.112, 0.232)), 0.03
    rings = []
    for y, size in ((0.0, 0.9), (0.03, 1.0), (0.036, 0.8)):
        rings.append([centre + Vector((math.sin(a) * r * size, y, math.cos(a) * r * size))
                      for a in (math.tau * k / 6 for k in range(6))])

    def slot(r, k, at):
        return LENS if r >= 2 else DARK

    return skin(Shape(), rings, slot)


def goggles():
    """A skier's goggles pushed up on the brow of a woolly hat or a helmet: the strap round it
    and the lens to the front."""
    shape = Shape()
    skin(shape, [ring(z, 0.104, 0.115, 0.125, sides=8, turn=0, n=2.1) for z in (0.196, 0.226)], BLACK)
    box(shape, (-0.064, 0.106, 0.186), (0.064, 0.132, 0.236), LENS, taper=0.9)
    return shape


__all__ = ['CROWN', 'LIFT', 'STYLE', 'beanie', 'beard', 'bun_hair', 'climbing_helmet', 'fire_helmet', 'flat_cap', 'hard_hat',
           'far', 'goggles', 'head', 'lamp', 'long_hair', 'officer_cap', 'short_hair', 'straw_hat']
