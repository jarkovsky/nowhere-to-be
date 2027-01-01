# The curtain wall of the castle on the crag over the reservoir, as the lengths it is laid from: rubble to the walk along its
# top, a course of flat slabs along the edge of that over the courtyard, and along its outer edge the merlons, worn and none
# of them quite as tall as the next. src/world/landmarks/gorgecastle.js sets them end to end round the courtyard.
#
# Traced from the curtain of the castle of Zvíkov between its keep and its gate (see kit/cragstone for the photographs):
#   - it is level along its top, and its merlons are as far apart as they are wide and as tall as that again
#   - it is of the keep's stone, darker and greener down where it goes into the rock, where it spreads a little
#
#   a    a length with two merlons
#   b    another with its own stones, and a loophole in each of its merlons
#   far.a, far.b    the same from far off
#
# Each is about the middle of its foot, 18.5 m out from the courtyard's middle: X along the wall, Y up from the courtyard, Z
# out of the castle. Its ends are cut towards that middle, so that the next begins where it ends, however far it is drawn out
# along X to fill its stretch. In the file the second stands 8 m along from the first, with its origin under it.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.cragstone import DAMP, GRANITE, HOLLOW, MORTAR, granite, rubble  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, even_walls  # noqa: E402
from kit.lakestone import ragged, stone, weather  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

#: Half of how far round a length goes, the middle of the wall from the courtyard's middle, half its thickness.
HALF_TURN, MIDDLE, THICK = math.radians(15.25) / 2, 18.5, 1.0
BOTTOM, WALK, BREAST, TOP = -5.5, 8.0, 8.5, 9.45
LEVELS = [BOTTOM, -0.3, 2.6, 5.4]
WIDE = MIDDLE * math.tan(HALF_TURN)
#: How far along X the middle of the length being made is from the first one's.
ASIDE = [0.0]
#: How light the wall is from its foot up.
SHADES = [(BOTTOM, 0.6), (-0.3, 0.76), (2.6, 0.95), (5.4, 1.0), (WALK, 0.95), (TOP + 0.1, 1.0)]


def face(u, y, side, sunk=0.0):
    """The wall's faces: `u` in metres along its middle, its front (1) out of the castle, where its foot spreads."""
    z = {1: THICK, 0: 0.0, -1: -THICK}[side]
    if side > 0 and y < -0.3:
        z += 0.2 * (-0.3 - y) / (-0.3 - BOTTOM)
    z -= side * sunk
    return Vector((ASIDE[0] + u * (MIDDLE + z) / MIDDLE, y, z))


def breast(u, y, side, sunk=0.0):
    """The faces of the breastwork along the outer edge, whose front is the wall's own."""
    z = {1: THICK, 0: THICK - 0.3, -1: THICK - 0.6}[side] - side * sunk
    return Vector((ASIDE[0] + u * (MIDDLE + z) / MIDDLE, y, z))


start()
for n, name in enumerate('ab'):
    # The second stands apart from the first in the file, about a foot of its own.
    ASIDE[0] = 8.0 * n
    for distant in (False, True):
        house = House()
        rough = 0.0 if distant else 0.05
        stations = [-WIDE, WIDE]
        corners = ragged(house, face, stations, [BOTTOM, -0.3, 2.6] if distant else LEVELS, [WALK, WALK], MORTAR, MORTAR, rough=0.0)
        at = [-WIDE, -0.78 * WIDE, -0.22 * WIDE, 0.22 * WIDE, 0.78 * WIDE, WIDE]
        worn = (((0.0, -0.08), (-0.05, 0.02)), ((-0.16, 0.0), (0.04, -0.06)))[n]
        tops = [BREAST, (BREAST, TOP + worn[0][0]), (TOP + worn[0][1], BREAST), (BREAST, TOP + worn[1][0]), (TOP + worn[1][1], BREAST), BREAST]
        ragged(house, breast, at, [WALK - 0.25] if distant else [WALK - 0.25, WALK + 0.45], tops, MORTAR, MORTAR, rough=rough, salt=n + 1)
        # The slabs along the edge of the walk.
        slabs = (-WIDE, -0.3, WIDE) if not distant else (-WIDE, WIDE)
        for k, (a, b) in enumerate(zip(slabs, slabs[1:])):
            gap = 0.008
            ring = ((-THICK + 0.3, WALK - 0.02), (-THICK - 0.16, WALK - 0.02), (-THICK - 0.16, WALK + 0.13), (-THICK + 0.3, WALK + 0.15))
            house.loft([[Vector((ASIDE[0] + (u + s) * (MIDDLE + z) / MIDDLE, y, z)) for z, y in ring] for u, s in ((a, gap), (b, -gap))],
                       GRANITE[0] if distant else granite(k, 3 + n))
        if not distant:
            off = []
            if n:
                # A loophole in each merlon, and one in the wall under the walk.
                for u, low, high, surface in ((-0.5 * WIDE, BREAST - 0.1, BREAST + 0.55, breast), (0.5 * WIDE, BREAST - 0.1, BREAST + 0.55, breast), (0.1, 4.0, 5.2, face)):
                    for side in (1, -1) if surface is breast else (1,):
                        edge = [surface(u + du, y, side, -0.012) for du, y in ((-0.06, low), (0.06, low), (0.06, high), (-0.06, high))]
                        back = [surface(u + du, y, side, 0.05) for du, y in ((-0.06, low), (0.06, low), (0.06, high), (-0.06, high))]
                        house.loft([back, edge], HOLLOW)
                    if surface is face:
                        for s in (-1, 1):
                            stone(house, face, 1, u + min(s * 0.07, s * 0.36), u + max(s * 0.07, s * 0.36), low - 0.02, low + 0.6, granite(s, 5), salt=s + 9)
                            stone(house, face, 1, u + min(s * 0.07, s * 0.3), u + max(s * 0.07, s * 0.3), low + 0.62, high + 0.02, granite(s, 6), salt=s + 12)
                        stone(house, face, 1, u - 0.42, u + 0.42, high + 0.04, high + 0.34, granite(7), salt=14)
                        off.append((u - 0.45, u + 0.45, low - 0.05, high + 0.38))
            wall = [(u, y) for u, y in corners]
            # Outside fewer: no car stands under it there. Over the courtyard they are close to hand.
            rubble(house, face, -WIDE, WIDE, -0.9, WALK - 0.1, 40, wall, off, side=1, salt=21 + n)
            rubble(house, face, -WIDE, WIDE, 0.0, WALK - 0.15, 62, wall, [], side=-1, salt=31 + n, rise=(0.22, 0.34), block=(0.3, 0.72))
            near = house.node(name, origin=(ASIDE[0], 0, 0))
            bake_shade([near], floor=False, reach=0.9, darkest=0.55)
            even_walls(near, MORTAR, SHADES)
            weather(near, lambda p: (p.x + 40 * n, p.y), lambda u: TOP, DAMP, foot=-0.2, reach=(2.6, 1.4), strength=(0.5, 0.18), mottle=0.1, salt=8 + n)
        else:
            # Plain walls of one colour: shaded by their height as those nearby are, rather than each face at one shade.
            far = far_node(house, 'far.' + name, origin=(ASIDE[0], 0, 0))
            bake_shade([far], floor=False, reach=0.9, darkest=0.55)
            even_walls(far, MORTAR, SHADES)
            even_walls(far, GRANITE[0], [(0.0, 0.84), (TOP, 0.84)])
            weather(far, lambda p: (p.x + 40 * n, p.y), lambda u: TOP, DAMP, foot=-0.2, reach=(2.6, 1.4), strength=(0.5, 0.18), mottle=0.1, salt=8 + n)

export('landmark', __file__)
