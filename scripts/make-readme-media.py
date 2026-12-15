"""Export README media from four Android emulator captures."""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path)
    args = parser.parse_args()
    output = Path(__file__).resolve().parents[1] / "docs" / "images"
    screens = ("home", "alert", "plan", "vault")
    thumbnails = []
    for screen in screens:
        with Image.open(args.captures / f"odo-{screen}.png") as capture:
            screenshot = ImageOps.contain(capture.convert("RGB"), (540, 1200))
            screenshot.save(output / f"{screen}.webp", quality=88, method=6)
            thumbnails.append(ImageOps.contain(screenshot, (218, 484)))

    frames = []
    for active in range(len(screens)):
        frame = Image.new("RGB", (964, 524), "#EDEDE6")
        draw = ImageDraw.Draw(frame)
        for index, screenshot in enumerate(thumbnails):
            x = 20 + index * 237
            draw.rounded_rectangle(
                (x - 3, 10, x + screenshot.width + 2, 502),
                radius=9,
                fill="#D9DAD2",
                outline="#FFD128" if index == active else "#D9DAD2",
                width=3,
            )
            frame.paste(screenshot, (x, 14))
            if index == active:
                draw.rounded_rectangle((x + 90, 511, x + 128, 515), radius=2, fill="#B78000")
        frames.append(frame)

    frames[0].save(
        output / "demo.gif", save_all=True, append_images=frames[1:], duration=1750, loop=0, optimize=True
    )


if __name__ == "__main__":
    main()
