"""A wading bird that only ever stands: the swamp's (see ../swamp/birds.py) with a neck and a bill of its own, in one piece."""
from ..animal import assemble
from ..forms import Shape, at
from ..swamp.birds import wader


def standing(source, colours, tall, *, neck, drop, bill, slot, bill_slot, shorter=0.0, **look):
    """Writes the bird, `tall` metres high. `neck` are the (y, z, half its width) of its neck from the breast up, in the size the swamp's
    birds are drawn at, `slot` its colour and `bill_slot` that of its bill; the head sits `drop` lower than theirs. `bill` is (how much stouter, how much
    further it points down for each metre of it, how much longer), and `shorter` how much is taken off its legs."""
    stout, down, long = bill
    look.update(neck=slot, bill=bill_slot)

    def build(coarse):
        parts = wader(coarse, **look)
        stations = [at(y, z, wide) for y, z, wide in neck]
        whole = Shape(coarse).tube(stations, sides=8, start='cone', end='cone', slot=slot, far=(4, [0, len(neck) // 2, len(neck) - 1]))
        if coarse:
            # The folded wings as they are from near by, so that what is dark on them is there from afar.
            parts['fold'] = wader(False, **look)['fold']
        for p in parts['head'].points:
            ahead = p.y - 0.53
            if ahead > 0:
                # The line the bill runs along.
                line = 1.762 - 0.19 * ahead
                p.x *= stout
                p.z = line + (p.z - line) * stout - down * ahead
                p.y = 0.53 + ahead * long
            p.z -= drop
        for name in ('body', 'fold', 'head'):
            whole.add(parts[name])
        whole.add(parts['leg.r'].mirror())
        for p in whole.points:
            p.z -= shorter * min(p.z / 0.7, 1)
        return {'body': whole.scaled(tall / (1.835 - drop - shorter))}

    assemble(source, colours, build, {}, kind='alone', shade={'body': dict(reach=0.2)})
