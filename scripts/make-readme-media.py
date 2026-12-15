"""Export README media from four emulator captures and an Android recording."""

import argparse
from pathlib import Path

import cv2
from PIL import Image, ImageDraw, ImageFont, ImageOps


def build_demo(recording, root, output):
    font_root = root / "apps/mobile/node_modules/@expo-google-fonts/atkinson-hyperlegible-next"

    def font(weight, size):
        return ImageFont.truetype(
            font_root / weight / f"AtkinsonHyperlegibleNext_{weight}.ttf", size
        )

    background = ImageOps.colorize(
        Image.radial_gradient("L").resize((854, 480)), "#FAFAF6", "#F5D881"
    )
    icon = Image.open(root / "apps/mobile/assets/images/icon.png").convert("RGB").resize((28, 28))
    screen_mask = Image.new("L", (180, 400))
    ImageDraw.Draw(screen_mask).rounded_rectangle((0, 0, 179, 399), radius=20, fill=255)
    beats = [
        ("01  Dashboard", "Odo spots\na test alert.", "The dashboard shows which\nmonitored decoy was used."),
        ("02  Alert", "See what\ntriggered it.", "Review the affected location and\nopen the rehearsal plan."),
        ("03  Rescue plan", "Know what\nwould move.", "CoinGecko data ranks the assets.\nThe rehearsal uses Devnet SOL."),
    ]
    slides = []
    for label, title, caption in beats:
        slide = background.copy()
        slide.paste(icon, (66, 31))
        draw = ImageDraw.Draw(slide)
        draw.text((103, 30), "Odo", font=font("700Bold", 25), fill="#161714")
        draw.text((66, 128), label, font=font("700Bold", 16), fill="#795600")
        draw.multiline_text((66, 154), title, font=font("700Bold", 48), fill="#161714", spacing=-4)
        draw.multiline_text((66, 282), caption, font=font("400Regular", 17), fill="#3D413A", spacing=5)
        draw.rounded_rectangle((476, 34, 665, 445), radius=25, fill="#161714", outline="#75644A", width=2)
        slides.append(slide)

    video = cv2.VideoCapture(str(recording))
    frames = []
    try:
        for milliseconds in range(0, 14300, 100):
            video.set(cv2.CAP_PROP_POS_MSEC, milliseconds)
            ok, frame = video.read()
            if not ok:
                break
            stage = 0 if milliseconds < 2200 else 1 if milliseconds < 9000 else 2
            canvas = slides[stage].copy()
            screen = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).resize((180, 400))
            canvas.paste(screen, (481, 39), screen_mask)
            frames.append(canvas)
    finally:
        video.release()
    if len(frames) < 30:
        raise ValueError("The Android recording is too short to export the walkthrough")

    webp_settings = dict(save_all=True, append_images=frames[1:], duration=100, loop=0)
    frames[0].save(output / "demo.webp", quality=82, method=5, **webp_settings)
    gif_frames = [frame.resize((640, 360)).quantize(colors=128) for frame in frames[::2]]
    gif_frames[0].save(
        output / "demo.gif", save_all=True, append_images=gif_frames[1:], duration=200, loop=0, optimize=True
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("captures", type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    output = root / "docs" / "images"
    screens = ("home", "alert", "plan", "vault")
    for screen in screens:
        with Image.open(args.captures / f"odo-{screen}.png") as capture:
            screenshot = ImageOps.contain(capture.convert("RGB"), (540, 1200))
            screenshot.save(output / f"{screen}.webp", quality=88, method=6)
    build_demo(args.captures / "odo-walkthrough.mp4", root, output)


if __name__ == "__main__":
    main()
