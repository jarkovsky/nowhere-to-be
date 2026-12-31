"""How the skin follows the joints: joint numbers for the points of a beast, by where they are.

A beast's joints are listed in chains (see beast.py). Along a neck, a trunk or a tail the number simply runs on from
joint to joint, so the whole length bends like rope. Round the top of a leg the skin goes over from the body to the
leg the nearer it is to the leg and the lower it is, and at the knee from the one half to the other."""
import numpy

from .beast import smooth


def along(points, line):
    """How far along `line`, a list of places, the nearest spot on it to each of the points is, and how far off."""
    line = numpy.array(line, dtype=float)
    steps = numpy.linalg.norm(numpy.diff(line, axis=0), axis=1)
    starts = numpy.concatenate(([0], numpy.cumsum(steps)))
    best, where = numpy.full(len(points), numpy.inf), numpy.zeros(len(points))
    for a, b, length, start in zip(line, line[1:], steps, starts):
        t = numpy.clip(((points - a) @ (b - a)) / length ** 2, 0, 1)
        away = numpy.linalg.norm(points - a - t[:, None] * (b - a), axis=1)
        nearer = away < best
        best[nearer], where[nearer] = away[nearer], start + t[nearer] * length
    return where, best


def rope(points, line, first, soft=0.5):
    """Numbers for the points round a line of joints, the first of which is joint `first`: one less than that well
    before it, and one more for each joint passed. `soft` is how much of the way to the next each bend is spread over."""
    line = numpy.array(line, dtype=float)
    where, _ = along(points, line)
    starts = numpy.concatenate(([0], numpy.cumsum(numpy.linalg.norm(numpy.diff(line, axis=0), axis=1))))
    ends = len(starts) - 1
    total = numpy.full(len(points), float(first - 1))
    # Before the first joint the skin has only what is behind it, so that bend is taken as far as it reaches.
    way = line[1] - line[0]
    back = (points - line[0]) @ way / numpy.linalg.norm(way)
    where = numpy.where(where <= 1e-6, numpy.minimum(back, 0), where)
    for k in range(ends):
        spread = soft * ((starts[k + 1] - starts[k]) if k == 0 else min(starts[k] - starts[k - 1], starts[k + 1] - starts[k]))
        total += smooth(where, starts[k] - spread, starts[k] + spread)
    return total


def leg(points, near, body, top, low, knee, bend, reach=0.3):
    """How much of each point goes with a leg: nothing from the height `top` up, all of it from `low` down, less the
    further off the leg (`near`, metres) it is, up to `reach`; and past the height `knee`, within `bend`, with what is
    below the knee. `body` is the number the body has in the leg's chain."""
    down = 1 - smooth(points[:, 2], low, top)
    beside = 1 - smooth(near, 0.12 * reach, reach)
    # Below the body there is nothing but leg, however far from the bone.
    share = down * beside
    return body + share + numpy.where(share > 0.999, 1 - smooth(points[:, 2], knee - bend, knee + bend), 0)
