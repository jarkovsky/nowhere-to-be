"""What the castle on the crag over the reservoir is made with, on top of the walls of kit/lakestone: its colours, the
dressed stones of its corners and openings, and its tiles.

Traced from the castle of Zvíkov, on its rock where the Otava meets the Vltava:
  https://commons.wikimedia.org/wiki/File:Zvíkov_046.jpg    (the whole from across the water: the keep, the curtain, the gate)
  https://commons.wikimedia.org/wiki/File:Hrad_Zvíkov_-_J_brána.JPG    (the gate tower and the keep behind it, from the bridge)
  https://commons.wikimedia.org/wiki/File:Hrad_Zvíkov_(Zvíkovské_Podhradí)_2.JPG    (the keep from its foot)
  https://commons.wikimedia.org/wiki/File:Zvíkov_Hrad_Dvur.JPG    (the arcade of the palace's court)
  https://commons.wikimedia.org/wiki/File:Zvíkov,_pohled_na_hrad_z_Hliněné_věže.jpg    (the palace's roofs, from above)
Its walls are rubble of one warm grey-beige, laid in level courses with wide joints, with a stone redder than the rest here
and there; the corners, the gateway and the brackets are of a cooler grey granite; the palace is pale plaster.
"""
import math

from mathutils import Vector

from ..house import chance, toned
from ..lakestone import clear_of, scatter, stones

#: The wall's face in the tone of its mortar, the stones a step off it either way, what the damp turns them towards.
MORTAR, DAMP = '#bcae94', '#8d8570'
RUBBLE = ['#c9bca2', '#c2b499', '#b0a289', '#b6a78d', '#aa9f8b', '#c5b190']
#: The dressed granite, the inside of a hole, and plaster.
GRANITE = ['#aaa596', '#b3ad9c', '#a09b8c']
HOLLOW, PLASTER, LIME = '#2f2b27', '#e6dcc6', '#d8cdb5'
#: Burnt tiles, and what is seen of a roof from below.
TILES, UNDER = ['#b65c3e', '#ab5338', '#bf6645', '#b25a40'], '#77604a'
OAK, IRON = '#5b4636', '#3b3835'


def granite(n, salt=0):
    """One of the tones of the dressed stones, a shade off."""
    return toned(GRANITE[int(chance(n, salt, 3.1) * len(GRANITE))], 0.96 + 0.07 * chance(n, salt, 5.9))


def rubble(house, face, start, end, low, high, count, corners=(), keep_off=(), side=1, per=1.0, rise=(0.24, 0.36), block=(0.34, 0.8), patch=2.4, top=None, salt=0):
    """Draws `count` of the stones of a wall's face from `start` to `end` and from `low` to `high` (see scatter): clear of the
    `corners` of its shell and of the boxes `keep_off` (from where, to where, from how high, to how high)."""
    clear = clear_of(corners, per=per)

    def where(u0, u1, y0, y1):
        if top and y1 > min(top(u0), top(u1)) - 0.12:
            return False
        return clear(u0, u1, y0, y1) and not any(u0 < b + 0.03 / per and u1 > a - 0.03 / per and y0 < d + 0.03 and y1 > c - 0.03 for a, b, c, d in keep_off)

    spots = scatter(start, end, low, high, where, rise=rise, block=block, per=per, patch=patch, salt=salt)
    stones(house, face, side, spots[:count], RUBBLE, per=per, salt=salt)
    return len(spots)


def quoins(house, at, one, two, low, high, salt=0, long=0.75, short=0.42, proud=0.035, rise=0.46):
    """The dressed stones up a corner at `at` (x, z) whose two walls run off along `one` and `two` (x, z): each long on one of them
    and short on the other, turn about. Each is an L of two faces seen and a back a finger inside the wall."""
    a, b = Vector((one[0], 0, one[1])).normalized(), Vector((two[0], 0, two[1])).normalized()
    corner = Vector((at[0], 0, at[1]))
    count = max(1, round((high - low) / rise))
    each = (high - low) / count
    for k in range(count):
        u, v = (long, short) if k % 2 else (short, long)
        u, v = u * (0.9 + 0.2 * chance(k, salt, 2.3)), v * (0.9 + 0.2 * chance(k, salt, 7.3))
        y0, y1 = low + k * each + 0.012, low + (k + 1) * each - 0.012
        tip = corner - (a + b) * proud
        outline = [tip, tip + a * (u + proud), corner + a * u + b * 0.03, corner + (a + b) * 0.03, corner + b * v + a * 0.03, tip + b * (v + proud)]
        house.loft([[p + Vector((0, y, 0)) for p in outline] for y in (y0, y1)], granite(k, salt))


def bracket(house, place, v, out=0.6, wide=0.3, high=0.5, colour=None):
    """A stone bracket of two steps rounded off below, its top at the height `v` on `place`."""
    section = [(-0.12, v), (out, v), (out, v - high * 0.34), (out * 0.78, v - high * 0.52), (out * 0.5, v - high * 0.56), (out * 0.3, v - high), (-0.12, v - high)]
    house.loft([[place(u, y, d) for d, y in section] for u in (-wide / 2, wide / 2)], colour or GRANITE[0])


def arch(u, v, width, spring, rise, steps=6):
    """The outline of an arch over a level sill, from its bottom left corner round by the right: pointed where `rise` is more than half its
    width, and a flat bow where it is less."""
    half = width / 2
    if rise <= half:
        radius = (half * half + rise * rise) / (2 * rise)
        turn = math.asin(min(half / radius, 1.0))
        middle = spring + rise - radius
        return [(u - half, v), (u + half, v)] + [(u + math.sin(turn * (1 - 2 * k / steps)) * radius, middle + math.cos(turn * (1 - 2 * k / steps)) * radius) for k in range(steps + 1)]
    # Two bows, each about a point on the line they spring from.
    reach = (half * half + rise * rise) / (2 * half)
    turn = math.acos(max(-1.0, min(1.0, (reach - half) / reach)))
    bow = [(half - reach + math.cos(turn * k / (steps // 2)) * reach, spring + math.sin(turn * k / (steps // 2)) * reach) for k in range(steps // 2 + 1)]
    return [(u - half, v), (u + half, v)] + [(u + x, y) for x, y in bow] + [(u - x, y) for x, y in reversed(bow[:-1])]
