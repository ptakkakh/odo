"""Export README media from four emulator captures and an Android recording."""

import argparse
from math import cos, tau
from pathlib import Path

import cv2
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps


def build_demo(recording, root, output):
    def font(family, size, axes):
        face = ImageFont.truetype(recording.parent / f"{family}.ttf", size)
        face.set_variation_by_axes(axes)
        return face

    heading = font("Archivo", 42, [760, 112])
    wordmark = font("Archivo", 19, [800, 112])
    eyebrow = font("HankenGrotesk", 13, [650])
    body = font("HankenGrotesk", 14, [500])
    with Image.open(root / "apps/mobile/assets/images/perch.png") as scene:
        light = ImageOps.fit(scene.convert("L"), (926, 520)).filter(ImageFilter.GaussianBlur(16))
        background = ImageOps.colorize(light, "#D5A752", "#FFF6DC")
        background = Image.blend(background, Image.new("RGB", background.size, "#FFF3D2"), 0.52)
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
        slide = Image.new("RGBA", (854, 480))
        slide.paste(icon, (66, 31))
        draw = ImageDraw.Draw(slide)
        draw.text((103, 32), "Odo", font=wordmark, fill="#161714")
        draw.text((66, 126), label, font=eyebrow, fill="#795600")
        draw.multiline_text((66, 150), title, font=heading, fill="#161714", spacing=-2)
        draw.multiline_text((66, 260), caption, font=body, fill="#3D413A", spacing=5)
        draw.rounded_rectangle((480, 36, 676, 446), radius=28, fill="#161714", outline="#C3B693", width=2)
        slides.append(slide)

    video = cv2.VideoCapture(str(recording))
    frames = []
    try:
        fps = 30
        frame_times = [round(index * 1000 / fps) for index in range(14 * fps + 1)]
        for milliseconds in frame_times[:-1]:
            video.set(cv2.CAP_PROP_POS_MSEC, milliseconds)
            ok, frame = video.read()
            if not ok:
                break
            stage = 0 if milliseconds < 2200 else 1 if milliseconds < 9000 else 2
            # Keep the presentation moving while the captured screen is static.
            left = 32 * (1 - cos(tau * milliseconds / 14000))
            canvas = background.transform(
                (854, 480), Image.Transform.AFFINE, (1, 0, left, 0, 1, 20), Image.Resampling.BICUBIC
            )
            canvas.paste(slides[stage], (0, 0), slides[stage])
            screen = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).resize((180, 400))
            canvas.paste(screen, (488, 41), screen_mask)
            frames.append(canvas)
    finally:
        video.release()
    if len(frames) < 30:
        raise ValueError("The Android recording is too short to export the walkthrough")

    durations = [stop - start for start, stop in zip(frame_times, frame_times[1:])][:len(frames)]
    webp_settings = dict(save_all=True, append_images=frames[1:], duration=durations, loop=0)
    frames[0].save(output / "demo.webp", lossless=True, quality=80, method=2, **webp_settings)
    gif_frames = [frame.resize((640, 360)).quantize(colors=128) for frame in frames]
    gif_times = [round(index * 100 / fps) * 10 for index in range(len(gif_frames) + 1)]
    gif_frames[0].save(
        output / "demo.gif", save_all=True, append_images=gif_frames[1:],
        duration=[stop - start for start, stop in zip(gif_times, gif_times[1:])], loop=0, optimize=True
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
