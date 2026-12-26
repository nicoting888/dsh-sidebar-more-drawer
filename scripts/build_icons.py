"""Rasterize the sidebar + More icon to the PNG sizes used by the README and market.

Requires Pillow. Run from the repository root:

    python scripts/build_icons.py
"""

from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
BASE = 512
SCALE = 4
SIZE = BASE * SCALE


def px(value):
    return round(value * SCALE)


def layer():
    return Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))


def gradient_tile():
    strip = Image.new("RGB", (SIZE, 1))
    draw = ImageDraw.Draw(strip)
    start = (0x25, 0x63, 0xEB)
    end = (0x7C, 0x3A, 0xED)
    for x in range(SIZE):
        t = x / (SIZE - 1)
        draw.point(
            (x, 0),
            fill=tuple(round(start[i] + (end[i] - start[i]) * t) for i in range(3)),
        )
    gradient = strip.resize((SIZE, SIZE), Image.Resampling.NEAREST).convert("RGBA")
    mask = Image.new("L", (SIZE, SIZE), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, SIZE - 1, SIZE - 1), radius=px(112), fill=255
    )
    tile = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    tile.paste(gradient, (0, 0), mask)
    return tile


def main():
    icon = gradient_tile()

    rail = layer()
    ImageDraw.Draw(rail).rounded_rectangle(
        (px(88), px(88), px(184), px(424)), radius=px(36), fill=(255, 255, 255, 245)
    )
    icon = Image.alpha_composite(icon, rail)

    dots = layer()
    draw = ImageDraw.Draw(dots)
    dot_colors = [
        (0x3B, 0x5B, 0xFD, 255),
        (0x59, 0x6B, 0xFA, 204),
        (0x6E, 0x5E, 0xF7, 163),
        (0x80, 0x58, 0xF2, 122),
    ]
    for cy, color in zip((152, 212, 272, 332), dot_colors):
        draw.ellipse(
            (px(136 - 13), px(cy - 13), px(136 + 13), px(cy + 13)), fill=color
        )
    icon = Image.alpha_composite(icon, dots)

    drawer = layer()
    draw = ImageDraw.Draw(drawer)
    draw.rounded_rectangle(
        (px(218), px(88), px(424), px(424)),
        radius=px(46),
        fill=(255, 255, 255, 51),
        outline=(255, 255, 255, 107),
        width=px(2),
    )
    icon = Image.alpha_composite(icon, drawer)

    menu = layer()
    draw = ImageDraw.Draw(menu)
    for cx in (269, 321, 373):
        draw.ellipse(
            (px(cx - 17), px(256 - 17), px(cx + 17), px(256 + 17)),
            fill=(255, 255, 255, 255),
        )
    icon = Image.alpha_composite(icon, menu)

    for size, filename in (
        (512, "icon-512.png"),
        (180, "icon-180.png"),
        (96, "icon-96.png"),
    ):
        output = icon.resize((size, size), Image.Resampling.LANCZOS)
        output.save(ASSETS / filename, optimize=True)
        print(f"wrote assets/{filename} ({size}x{size})")


if __name__ == "__main__":
    main()
