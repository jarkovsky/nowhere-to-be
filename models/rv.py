# The rapid-response car, which brings the doctor: the big family SUV of the emergency services
# in the bright lemon yellow of the Czech rescue service, with green chequers along its sides,
# the service's name in red under the windows, the star of life on its doors, bonnet and roof,
# and red stripes sweeping down by its tail lamps.
# Blender -b --factory-startup -P models/rv.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.livery import life_star, on_side, round_spot, word  # noqa: E402
from kit.vehicle.suv import suv  # noqa: E402

YELLOW, GREEN, SCARLET = '#f2ee12', '#0b8a5c', '#dc2f1e'
STAR, WHITE_PAINT, GREY = '#1d57a8', '#f3f6f2', '#d3d9d6'


def livery(body, cabin, far):
    # Two rows of chequers from the wing to the tail, the upper one under the waist.
    for low, high, spots in (
        (0.80, 0.955, ((1.72, 1.30), (0.93, 0.62), (-0.10, -0.50), (-0.90, -1.24), (-1.60, -1.79))),
        (0.645, 0.80, ((0.62, 0.29), (-0.50, -0.90))),
    ):
        for a, b in spots:
            rise = 0.02 if a > 1.2 else 0.0
            body.print([(a, low), (a, high - rise), (b, high), (b, low)], 'side', GREEN, facing=0.4)
    for front in (-1.80, -1.90):
        body.print([(front, 1.25), (front - 0.055, 1.25), (front - 0.20, 0.42), (front - 0.145, 0.42)], 'side', SCARLET, facing=0.4)
        cabin.print([(front + 0.075, 1.53), (front + 0.02, 1.53), (front - 0.055, 1.08), (front, 1.08)], 'side', SCARLET, facing=0.3)
    if far:
        return
    for front in (0.02, -0.16):
        body.print([(front, 0.62), (front - 0.10, 0.62), (front - 0.26, 0.42), (front - 0.16, 0.42)], 'side', GREY, facing=0.4)
    name = word('ZDRAVOTNICKÁ ZÁCHRANNÁ SLUŽBA', 0.083, (-0.22, 1.038), SCARLET, weight=0.2, slant=0.2)
    badge = round_spot((0.45, 0.63), 0.13, WHITE_PAINT, 24) + life_star((0.45, 0.63), 0.10, STAR)
    for sign, outline, colour in on_side(name) + on_side(badge):
        body.print(outline, 'side' if sign > 0 else 'left', colour, both=False)
    # On the bonnet the star of life, read from ahead, and a red slash along either edge.
    body.print([(0.42, 2.05), (0.60, 1.98), (0.80, 1.25), (0.72, 1.22)], 'top', SCARLET)
    for outline, colour in life_star((0, 1.72), 0.17, STAR, WHITE_PAINT):
        body.print(outline, 'top', colour, both=False)
    # The tailgate: the word under the window, and slanted stripes either side of the number plate.
    for k in range(4):
        x = 0.33 + 0.10 * k
        body.print([(x, 0.72), (x + 0.05, 0.72), (x + 0.05 - 0.07, 0.87), (x - 0.07, 0.87)], 'back', SCARLET, facing=0.4, where=lambda at: abs(at.x) > 0.31)
    for outline, colour in word('AMBULANCE', 0.085, (0, 1.135), SCARLET, weight=0.2):
        body.print(outline, 'back', colour, both=False)
    # The roof, to be read from above: the star behind the light bar and the car's call sign.
    for outline, colour in life_star((0, -0.52), 0.17, STAR, WHITE_PAINT) + word('RV 1', 0.27, (0, -1.0), STAR, weight=0.16):
        cabin.print(outline, 'top', colour, both=False)


def build(m):
    suv(m, YELLOW, livery, lenses=(BLUE, BLUE))


make('livery', build, __file__, paintable=False)
