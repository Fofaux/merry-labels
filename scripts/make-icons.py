#!/usr/bin/env python3
"""Home-screen icons: pine square, cream envelope, berry seal."""

import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "icons"
PINE = (30, 77, 58, 255)
CREAM = (255, 253, 248, 255)
FLAP = (243, 232, 214, 255)
BERRY = (143, 45, 58, 255)
GOLD = (181, 129, 47, 255)


def star(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, fill: tuple[int, int, int, int]) -> None:
    points = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = r if i % 2 == 0 else r * 0.42
        points.append((cx + rad * math.cos(ang), cy + rad * math.sin(ang)))
    draw.polygon(points, fill=fill)


def draw_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), PINE)
    draw = ImageDraw.Draw(img)
    left = size * 0.22
    right = size * 0.78
    top = size * 0.36
    bottom = size * 0.74
    radius = max(4, int(size * 0.04))
    draw.rounded_rectangle((left, top, right, bottom), radius=radius, fill=CREAM)
    mid_x = (left + right) / 2
    mid_y = (top + bottom) / 2 + size * 0.02
    draw.polygon([(left + size * 0.02, top + size * 0.03), (mid_x, mid_y), (right - size * 0.02, top + size * 0.03)], fill=FLAP)
    seal_r = size * 0.075
    sx, sy = size * 0.62, size * 0.56
    draw.ellipse((sx - seal_r, sy - seal_r, sx + seal_r, sy + seal_r), fill=BERRY)
    star(draw, sx, sy, seal_r * 0.55, GOLD)
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    draw_icon(192).save(OUT / "icon-192.png")
    draw_icon(512).save(OUT / "icon-512.png")
    draw_icon(180).save(OUT / "apple-touch-icon.png")


if __name__ == "__main__":
    main()
