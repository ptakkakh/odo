"""Render the README demo film from real Odo screens captured on an Android emulator.

The captures are 1080x2336 PNG screenshots of the running app (demo mode, Devnet). The film
adds motion in post, the way the Airlock demo does: staggered headlines, a phone that slides in,
pushed screens, eased scrolling and dissolves. Output is 854x480 at 30 fps.

    python scripts/make-readme-media.py apps/mobile/android/build
"""

import argparse
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

W, H, FPS = 1280, 720, 30
K = W / 854  # every layout value below is in 854x480 units, as in the Airlock film
OUT_SIZE = (854, 480)
SW, SH = 277, 599  # screen image, a pixel larger than the shell opening on every side
SX, SY = 728, 62
DURATION = 32.4

INK, EYEBROW, BODY = "#161714", "#795600", "#3D413A"
BEATS = [
    # start, background panel, label, headline, caption
    (0.5, 0, "01  Dashboard", "Odo spots\na test alert.", "The dashboard shows which\nmonitored decoy was used."),
    (5.2, 2, "02  Alert", "See what\ntriggered it.", "Review the affected location and\nopen the rehearsal plan."),
    (10.0, 1, "03  Rescue plan", "Know what\nwould move.", "CoinGecko data ranks the assets.\nThe rehearsal uses Devnet SOL."),
    (14.4, 1, "04  Skipped", "Dust stays\nbehind.", "Tokens that cost more to move\nthan they are worth are skipped."),
    (19.5, 0, "05  Check", "Check before\nyou send.", "Review a Solana wallet or token\nbefore sending funds."),
    (26.8, 0, "06  Vault", "Pick a safe\nwallet.", "Choose a separate wallet with an\noffline backup as the rescue destination."),
]
EXIT_AT = 31.0  # text and phone leave, so the loop restarts on the empty first frame


def ease_out(u):
    u = min(max(u, 0.0), 1.0)
    return 1 - (1 - u) ** 3


def ease_io(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def build_shell():
    """The phone from the Airlock film: 196x410 body, 184x398 opening, light rim."""
    ox, oy = int(470 * K), int(30 * K)
    width, height = int(216 * K) + 2, int(422 * K) + 2
    ss = 4

    def box(x0, y0, x1, y1):
        return [(x0 * K - ox) * ss, (y0 * K - oy) * ss, (x1 * K - ox) * ss, (y1 * K - oy) * ss]

    layer = Image.new("RGBA", (width * ss, height * ss), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.rounded_rectangle(box(480, 36, 676, 445), radius=30 * K * ss, fill=(11, 13, 28, 255))
    draw.rounded_rectangle(
        box(480, 36, 676, 445), radius=30 * K * ss, outline=(255, 248, 228, 255), width=round(1.2 * K * ss)
    )
    draw.rounded_rectangle(box(481, 37, 675, 444), radius=29 * K * ss, outline=(63, 76, 97, 255), width=round(K * ss))
    hole = Image.new("L", layer.size, 0)
    ImageDraw.Draw(hole).rounded_rectangle(box(486, 42, 670, 440), radius=24 * K * ss, fill=255)
    pixels = np.array(layer)
    pixels[..., 3] = np.where(np.array(hole) > 0, 0, pixels[..., 3])
    shell = Image.fromarray(pixels).convert("RGBa").resize((width, height), Image.Resampling.LANCZOS)
    return shell.convert("RGBA"), (ox, oy)


def build_clip():
    """Keeps the square screen capture inside the rounded body of the phone."""
    ss = 4
    mask = Image.new("L", (W * ss // 2, H * ss // 2), 0)
    half = ss / 2
    ImageDraw.Draw(mask).rounded_rectangle(
        [480 * K * half, 36 * K * half, 676 * K * half, 445 * K * half], radius=30 * K * half, fill=255
    )
    full = mask.resize((W, H), Image.Resampling.LANCZOS)
    return np.array(full, np.float32)[:, :, None] / 255.0


def build_backdrops(root):
    """Warm daylight wash, three moods taken from the perch scene, plus a crisp prop in the corner."""
    scene = Image.open(root / "apps/mobile/assets/images/perch.png").convert("RGB")
    size = scene.height
    horizontal = np.linspace(0, 1, int(W * 1.1))[None, :, None]
    vertical = np.linspace(0, 1, int(H * 1.1))[:, None, None]
    left, right = np.array([255, 245, 214]), np.array([236, 196, 108])
    gradient = left + (right - left) * np.clip(horizontal * 0.85 + vertical * 0.25, 0, 1)
    backdrops = []
    for index in range(3):
        panel = scene.crop((index * size, 0, (index + 1) * size, size))
        panel = ImageOps.fit(panel, (int(W * 1.1), int(H * 1.1)))
        light = np.array(ImageOps.autocontrast(panel.convert("L").filter(ImageFilter.GaussianBlur(34)), cutoff=1), np.float32)
        texture = ((light - light.mean()) / 255.0 * 38)[..., None]
        backdrops.append(np.clip(gradient + texture, 0, 255).astype(np.float32))
    fade = np.clip(1.2 - np.linspace(0, 1, W) * 1.5, 0.0, 1.0)[None, :, None] * 0.18
    prop = Image.open(root / "apps/mobile/assets/images/decoy-lock.png").convert("RGBA")
    prop = prop.crop(prop.getbbox())
    prop = prop.resize((300, 300 * prop.height // prop.width), Image.Resampling.LANCZOS)
    shadow = Image.new("RGBA", prop.size, (120, 80, 10, 0))
    shadow.putalpha(prop.getchannel("A").filter(ImageFilter.GaussianBlur(18)).point(lambda v: v * 0.35))
    sprite = Image.new("RGBA", (prop.width + 60, prop.height + 60), (0, 0, 0, 0))
    sprite.alpha_composite(shadow, (30, 44))
    sprite.alpha_composite(prop, (30, 30))
    return backdrops, fade, np.array(sprite)


def pan(image, t):
    """Slow drift so the still scene keeps moving, like the clouds in the Airlock film."""
    drift = np.sin(t / DURATION * 2 * np.pi)
    x = int((image.shape[1] - W) / 2 + drift * (image.shape[1] - W) / 2)
    y = int((image.shape[0] - H) / 2 - drift * (image.shape[0] - H) / 4)
    return image[y : y + H, x : x + W].astype(np.float32)


def font(path, size, axes):
    face = ImageFont.truetype(path, round(size * K))
    face.set_variation_by_axes(axes)
    return face


def text_layers(fonts):
    """Per beat, every text element as its own RGBA layer plus its resting y."""
    heading, eyebrow, body = fonts
    beats = []
    for _, _, label, title, caption in BEATS:
        lines = title.split("\n")
        captions = caption.split("\n")
        total = 16 + 14 + 46 * len(lines) + 18 + 19 * len(captions)
        y = 240 - total / 2
        items = []

        def add(text, face, fill, top):
            layer = Image.new("RGBA", (int(560 * K), int(60 * K)), (0, 0, 0, 0))
            ImageDraw.Draw(layer).text((0, 0), text, font=face, fill=fill)
            items.append((np.array(layer), 66 * K, top * K))

        add(label, eyebrow, EYEBROW, y)
        y += 30
        for line in lines:
            add(line, heading, INK, y)
            y += 46
        y += 18 - 2
        for line in captions:
            add(line, body, BODY, y)
            y += 19
        beats.append(items)
    return beats


def blend_rgba(canvas, layer, x, y, alpha):
    """Alpha-composite an RGBA array onto a float RGB canvas at (x, y)."""
    x, y = int(round(x)), int(round(y))
    h, w = layer.shape[:2]
    x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, W), min(y + h, H)
    if x0 >= x1 or y0 >= y1 or alpha <= 0:
        return
    part = layer[y0 - y : y1 - y, x0 - x : x1 - x].astype(np.float32)
    a = part[..., 3:4] / 255.0 * alpha
    canvas[y0:y1, x0:x1] = canvas[y0:y1, x0:x1] * (1 - a) + part[..., :3] * a


def stamp(buffer, layer, x, y, alpha):
    """Composite a text layer onto a premultiplied RGBA float buffer."""
    x, y = int(round(x)), int(round(y))
    h, w = layer.shape[:2]
    bh, bw = buffer.shape[:2]
    x0, y0, x1, y1 = max(x, 0), max(y, 0), min(x + w, bw), min(y + h, bh)
    if x0 >= x1 or y0 >= y1 or alpha <= 0:
        return
    part = layer[y0 - y : y1 - y, x0 - x : x1 - x].astype(np.float32)
    a = part[..., 3:4] / 255.0 * alpha
    target = buffer[y0:y1, x0:x1]
    target[..., :3] = target[..., :3] * (1 - a) + part[..., :3] * a
    target[..., 3:4] = target[..., 3:4] * (1 - a) + a


class Screens:
    """Real captures, resized once, plus the scrolling pages stitched from several captures."""

    def __init__(self, captures):
        self.scale = SW / 1080
        self.pill = None
        raw = {p.stem: np.array(Image.open(p).convert("RGB")) for p in captures.glob("*.png")}
        self.pill = self._pill(raw["home"])
        clean = {name: self._clean(image) for name, image in raw.items()}
        self.still = {name: self._small(image) for name, image in clean.items()}
        self.plan = self._page([clean["plan0"], clean["plan_s1"], clean["plan_s2"]], 300)
        self.check = self._page([clean["check2"], clean["check_s1"]], 460)

    def _pill(self, home):
        region = home[2296:2314, 392:688].astype(np.float32).mean(axis=2)
        alpha = np.clip((248 - region) / (248 - 30), 0, 1)
        return alpha, (28, 28, 27)

    def _clean(self, image):
        mask = np.zeros(image.shape[:2], np.uint8)
        mask[2294:2316, 390:690] = 255
        return cv2.inpaint(image, mask, 4, cv2.INPAINT_TELEA)

    def _small(self, image):
        return cv2.resize(image, (SW, SH), interpolation=cv2.INTER_AREA)

    def _page(self, shots, fixed):
        """Stitch shots taken at increasing scroll positions into one tall strip under a fixed header."""
        gray = [cv2.cvtColor(s, cv2.COLOR_RGB2GRAY) for s in shots]
        offsets = [0]
        for previous, shot in zip(gray, gray[1:]):
            strip = shot[700:1100]
            result = cv2.matchTemplate(previous, strip, cv2.TM_SQDIFF_NORMED)
            _, _, location, _ = cv2.minMaxLoc(result)
            offsets.append(offsets[-1] + location[1] - 700)
        body = shots[0].shape[0] - fixed
        tall = np.zeros((body + offsets[-1], shots[0].shape[1], 3), np.uint8)
        for shot, offset in zip(shots, offsets):
            tall[offset : offset + body] = shot[fixed:]
        small = cv2.resize(tall, (SW, int(round(tall.shape[0] * self.scale))), interpolation=cv2.INTER_AREA)
        print("scroll offsets", offsets)
        return {"head": self._small(shots[0])[: round(fixed * self.scale)], "tall": small, "max": offsets[-1] * self.scale}

    def scrolled(self, page, scroll):
        head = page["head"]
        view = SH - head.shape[0]
        matrix = np.float32([[1, 0, 0], [0, 1, -scroll]])
        body = cv2.warpAffine(page["tall"], matrix, (SW, view + 2), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        return np.vstack([head, body[:view]])

    def finish(self, frame):
        alpha, color = self.pill
        out = frame.astype(np.float32)
        a = cv2.resize(alpha, (int(alpha.shape[1] * self.scale), int(alpha.shape[0] * self.scale)), interpolation=cv2.INTER_AREA)
        y, x = int(2296 * self.scale), int(392 * self.scale)
        region = out[y : y + a.shape[0], x : x + a.shape[1]]
        out[y : y + a.shape[0], x : x + a.shape[1]] = region * (1 - a[..., None]) + np.array(color, np.float32) * a[..., None]
        return out


def mix(a, b, u):
    return a.astype(np.float32) * (1 - u) + b.astype(np.float32) * u


def push(old, new, u):
    """The new screen slides in from the right while the old one drifts back, as in the Android stack."""
    e = ease_out(u)
    shift = int(round((1 - e) * SW))
    out = (old.astype(np.float32) * (1 - 0.12 * e)).astype(np.float32)
    back = int(round(e * SW * 0.22))
    out = np.roll(out, -back, axis=1)
    out[:, SW - back :] = 250
    if shift < SW:
        out[:, shift:] = new[:, : SW - shift]
        edge = max(shift - 6, 0)
        out[:, edge:shift] *= 0.93
    return out


def screen_at(t, s):
    still = s.still
    # 1 Home
    if t < 4.9:
        return still["home"]
    # 2 Alert, pushed from the dashboard
    if t < 5.28:
        return push(still["home"], still["alert"], (t - 4.9) / 0.38)
    if t < 9.7:
        return still["alert"]
    # 3 Rescue plan: opens on the loading state, then the real numbers arrive
    if t < 10.08:
        return push(still["alert"], still["plan_loading"], (t - 9.7) / 0.38)
    if t < 11.4:
        return still["plan_loading"]
    if t < 11.8:
        return mix(still["plan_loading"], still["plan0"], ease_io((t - 11.4) / 0.4))
    # 4 Scroll through the plan to the skipped dust
    plan = s.plan
    first = plan["max"] * 907 / (907 + 385)
    if t < 13.8:
        return s.scrolled(plan, 0)
    if t < 15.3:
        return s.scrolled(plan, first * ease_io((t - 13.8) / 1.5))
    if t < 16.8:
        return s.scrolled(plan, first)
    if t < 17.9:
        return s.scrolled(plan, first + (plan["max"] - first) * ease_io((t - 16.8) / 1.1))
    if t < 19.1:
        return s.scrolled(plan, plan["max"])
    # 5 Check an address
    if t < 19.5:
        return mix(s.scrolled(plan, plan["max"]), still["check0"], ease_io((t - 19.1) / 0.4))
    if t < 21.0:
        return still["check0"]
    if t < 21.3:
        return mix(still["check0"], still["check1"], ease_io((t - 21.0) / 0.3))
    if t < 22.9:
        return still["check1"]
    if t < 23.3:
        return mix(still["check1"], still["check2"], ease_io((t - 22.9) / 0.4))
    check = s.check
    if t < 24.7:
        return still["check2"]
    if t < 25.9:
        return s.scrolled(check, check["max"] * ease_io((t - 24.7) / 1.2))
    if t < 26.5:
        return s.scrolled(check, check["max"])
    # 6 Vault
    if t < 26.9:
        return mix(s.scrolled(check, check["max"]), still["vault0"], ease_io((t - 26.5) / 0.4))
    return still["vault0"]


def render(captures, root, fonts_dir, only=None):
    shell, (shell_x, shell_y) = build_shell()
    clip = build_clip()
    shell_array = np.array(shell)
    backdrops, fade, prop = build_backdrops(root)
    layers = text_layers(
        (
            font(fonts_dir / "Archivo.ttf", 42, [760, 112]),
            font(fonts_dir / "HankenGrotesk.ttf", 13, [650]),
            font(fonts_dir / "HankenGrotesk.ttf", 14, [500]),
        )
    )
    mark = Image.new("RGBA", (int(260 * K), int(40 * K)), (0, 0, 0, 0))
    icon = Image.open(root / "apps/mobile/assets/images/icon.png").convert("RGBA").resize((round(28 * K), round(28 * K)), Image.Resampling.LANCZOS)
    mark.paste(icon, (0, round(2 * K)))
    ImageDraw.Draw(mark).text((round(37 * K), round(2 * K)), "Odo", font=font(fonts_dir / "Archivo.ttf", 19, [800, 112]), fill=INK)
    mark = np.array(mark)
    screens = Screens(captures)

    starts = [b[0] for b in BEATS]
    frames = []
    for index in range(int(DURATION * FPS)) if only is None else [round(x * FPS) for x in only]:
        t = index / FPS
        # background: cross-dissolve between panels at each beat
        bg = pan(backdrops[BEATS[0][1]], t)
        for beat_index, (start, panel, *_rest) in enumerate(BEATS[1:], 1):
            u = ease_io((t - (start - 0.4)) / 1.0)
            if u > 0:
                bg = bg * (1 - u) + pan(backdrops[panel], t) * u
        if t > EXIT_AT + 0.8:
            u = ease_io((t - EXIT_AT - 0.8) / 1.2)
            bg = bg * (1 - u) + pan(backdrops[BEATS[0][1]], t) * u
        canvas = bg * (1 - fade) + np.array([255, 246, 220], np.float32) * fade
        bob = np.sin(t * 0.55) * 7
        blend_rgba(canvas, prop, 960 + bob * 0.4, 470 + bob, 1.0)
        blend_rgba(canvas, mark, 66 * K, 25 * K, 1.0)

        # headlines: each line rises in on its own beat, then blurs out
        for i, items in enumerate(layers):
            begin = starts[i]
            end = starts[i + 1] - 0.05 if i + 1 < len(starts) else EXIT_AT + 0.4
            if not (begin <= t <= end):
                continue
            exit_u = min(max((t - (end - 0.4)) / 0.4, 0.0), 1.0)
            buffer = np.zeros((H, 700, 4), np.float32)
            for n, (layer, x, y) in enumerate(items):
                u = ease_out((t - begin - 0.1 * n) / 0.55)
                stamp(buffer, layer, x, y + (1 - u) * 14 * K, u)
            if exit_u > 0:
                buffer = cv2.GaussianBlur(buffer, (0, 0), exit_u * 9 * K) * (1 - exit_u)
            canvas[:, :700] = canvas[:, :700] * (1 - buffer[..., 3:4]) + buffer[..., :3]

        # phone: slides up on the first beat, leaves at the end
        enter = ease_out((t - (BEATS[0][0] + 0.6)) / 0.9)
        presence = enter * (1 - ease_io((t - EXIT_AT) / 0.7))
        if presence > 0.002:
            rise = (1 - enter) * 60 * K + ease_io((t - EXIT_AT) / 0.7) * 40 * K
            screen = screens.finish(screen_at(t, screens))
            frame = canvas.copy()
            top = int(round(SY + rise))
            y0, y1 = max(top, 0), min(top + SH, H)
            # the body mask moves with the phone, so shift it by the same rise
            shift = int(round(rise))
            mask = np.zeros((H, W, 1), np.float32)
            src0, src1 = max(-shift, 0), min(H - shift, H)
            mask[src0 + shift : src1 + shift] = clip[src0:src1]
            window = frame[y0:y1, SX : SX + SW]
            m = mask[y0:y1, SX : SX + SW]
            frame[y0:y1, SX : SX + SW] = window * (1 - m) + screen[y0 - top : y1 - top] * m
            blend_rgba(frame, shell_array, shell_x, shell_y + rise, 1.0)
            canvas = canvas * (1 - presence) + frame * presence

        frames.append(Image.fromarray(np.clip(canvas, 0, 255).astype(np.uint8)).resize(OUT_SIZE, Image.Resampling.LANCZOS))
    return frames


def write(frames, output):
    """Merge identical neighbours into one long frame, so still beats cost almost nothing."""
    unique, durations, previous = [], [], None
    for index, frame in enumerate(frames):
        data = np.asarray(frame)
        if previous is not None and np.array_equal(data, previous):
            durations[-1] += 1
            continue
        unique.append(frame)
        durations.append(1)
        previous = data
    times = [round(i * 1000 / FPS) for i in range(len(frames) + 1)]
    spans, cursor = [], 0
    for count in durations:
        spans.append(times[cursor + count] - times[cursor])
        cursor += count
    unique[0].save(
        output / "demo.webp", save_all=True, append_images=unique[1:], duration=spans, loop=0, quality=86, method=5
    )
    # The GIF is a lighter copy: 15 fps, one shared palette, no dithering (the full film is the WebP).
    step = 2
    picked = frames[::step]
    sample = [picked[i] for i in range(0, len(picked), 12)]
    sheet = Image.new("RGB", (OUT_SIZE[0], OUT_SIZE[1] * len(sample)))
    for row, frame in enumerate(sample):
        sheet.paste(frame, (0, OUT_SIZE[1] * row))
    palette = sheet.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    gif, gif_spans, last = [], [], None
    for frame in picked:
        data = np.asarray(frame)
        if last is not None and np.array_equal(data, last):
            gif_spans[-1] += step * 1000 // FPS
            continue
        gif.append(frame.quantize(palette=palette, dither=Image.Dither.NONE))
        gif_spans.append(step * 1000 // FPS)
        last = data
    gif_spans = [round(span / 10) * 10 for span in gif_spans]
    gif[0].save(output / "demo.gif", save_all=True, append_images=gif[1:], duration=gif_spans, loop=0, optimize=False, disposal=1)
    return len(frames), len(unique)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("build", type=Path, help="folder with captures/ and the Archivo and Hanken Grotesk fonts")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    frames = render(args.build / "captures", root, args.build)
    total, unique = write(frames, root / "docs" / "images")
    print(f"{total} frames at {FPS} fps, {unique} distinct")


if __name__ == "__main__":
    main()
