"""What the houses of the island's town are made of: walls clad in corrugated iron, its folds running up them, roofs of the
same sheets, and the white boards round their windows and up their corners. Traced with the houses that use it (see
ironhouse.py and ironwing.py). Coordinates are those of kit/house."""
import math

from mathutils import Vector

from kit.coast import sash
from kit.house import toned
from kit.mines import corrugated

TRIM = '#eceae2'
CONCRETE = ['#b9b5aa', '#a9a59a']
# The folds of a sheet are 76 mm apart; at three to a metre they can be told from the road, and it is still one house.
PITCH, FOLD, PROUD = 0.33, 0.19, 0.045


def ribs(house, place, u0, u1, low, top, tone, pitch=PITCH):
    """The folds of the iron up a wall on `place` from `u0` to `u1`, from `low` up to `top`, each a height or a function of
    how far along, for the sheets up a gable or over a lower roof. They go on behind the windows, whose casings stand out of them."""
    high = top if callable(top) else (lambda u: top)
    foot = low if callable(low) else (lambda u: low)
    count = max(1, round((u1 - u0) / pitch))
    step = (u1 - u0) / count
    for k in range(count):
        u = u0 + (k + 0.5) * step
        begin, end = foot(u), min(high(u - FOLD / 2), high(u + FOLD / 2)) - 0.02
        if end - begin < 0.25:
            continue
        house.loft([[place(u - FOLD / 2, v, -0.012), place(u + FOLD / 2, v, -0.012), place(u, v, PROUD)] for v in (begin, end)], tone, 180)


def sheets(house, start, along, run, rise, length, over, tone, parts=None, thick=0.05, fold=0.045):
    """A roof of two slopes of iron from the ridge's end `start`, `length` along it, over walls `run` to each side that
    stand `rise` lower, hanging out by `over`. `parts` cuts a slope (-1 or 1) into lengths, each (from, to, how much of the
    way down): beside a gable that stands on the eaves it goes all the way, over it only till it is under the gable's
    own roof. Returns what House.gable_roof does, for its cap and its barge boards."""
    start, along = Vector(start), Vector(along)
    across = Vector((1, 0, 0)) if abs(along.z) > 0.5 else Vector((0, 0, 1))
    slant = math.hypot(run, rise)
    reach = slant * (run + over) / run
    ways = []
    for side in (-1, 1):
        down = (across * side * run - Vector((0, rise, 0))) / slant
        ways.append(down)
        for k, (a, b, share) in enumerate((parts or {}).get(side, [(0.0, length, 1.0)])):
            # A short length lies a finger lower than its neighbours and a little way in under them.
            sunk = 0.0 if share == 1.0 else 0.012
            corrugated(house, start + along * (a - sunk * 4) - Vector((0, sunk, 0)), along, down, b - a + sunk * 8, reach * share, 0.3, tone, thick, fold)
    return dict(start=start, end=start + along * length, along=along, down=ways, reach=reach, length=length, across=across,
                steep=slant / run, top=(thick + fold) * slant / run)


def light(house, place, u, low, width, height, glass, bars=(1, 2), trim=TRIM):
    """A window whose glass starts at `low`, in its casing, with a sill under it and a board over it that sheds the rain."""
    sash(house, place, u, low + height / 2, width, height, glass, trim, bars=bars, casing=0.1, out=0.11, deep=0.06)
    for v, wide, out in ((low + height + 0.13, 0.17, 0.2), (low - 0.125, 0.14, 0.17)):
        house.sill(place, u - width / 2 - wide, u + width / 2 + wide, v, out, toned(trim, 0.93), thick=0.05, back=0.0)


def corner(house, x, z, sx, sz, low, high, trim=TRIM, wide=0.13, out=0.06):
    """The boards up the corner of a building at (x, z) that faces `sx` and `sz`."""
    xs, zs = sorted((x - sx * wide, x + sx * out)), sorted((z - sz * wide, z + sz * out))
    house.box((xs[0], low, zs[0]), (xs[1], high, zs[1]), trim)


def pipe(house, place, u, low, high, tone, out=0.11):
    """A downpipe on a wall, from the gutter to its foot."""
    house.bar(place(u, low, out - 0.05), place(u, high, out - 0.05), place.out, 0.09, 0.09, tone)
