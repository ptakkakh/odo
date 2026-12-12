# Draws Odo (the canary on its perch) into the app's icon files.
# Usage: python scripts/icons.py apps/mobile/assets/images
import sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
COAL, CANARY, ASH, PAPER = (43, 37, 32, 255), (212, 207, 63, 255), (168, 164, 155, 255), (243, 235, 176, 255)

def odo(size, bg, body, perch, eye, pad=0.0):
    s = 1024
    im = Image.new('RGBA', (s, s), bg)
    d = ImageDraw.Draw(im)
    k = 1 - pad * 2
    def P(x, y): return (s * (pad + x * k), s * (pad + y * k))
    # perch
    d.line([P(0.16, 0.80), P(0.84, 0.80)], fill=perch, width=int(s * 0.045 * k))
    d.line([P(0.50, 0.80), P(0.50, 0.95)], fill=perch, width=int(s * 0.045 * k))
    # body, head, beak, tail
    d.ellipse([P(0.26, 0.42), P(0.66, 0.79)], fill=body)
    d.ellipse([P(0.42, 0.24), P(0.68, 0.50)], fill=body)
    d.polygon([P(0.66, 0.33), P(0.80, 0.38), P(0.66, 0.43)], fill=body)
    d.polygon([P(0.30, 0.62), P(0.14, 0.74), P(0.34, 0.74)], fill=body)
    # eye and wing
    if eye:
        d.ellipse([P(0.565, 0.325), P(0.605, 0.365)], fill=eye)
        d.arc([P(0.33, 0.52), P(0.60, 0.74)], start=200, end=330, fill=eye, width=int(s * 0.03 * k))
    return im

odo(1024, COAL, CANARY, ASH, COAL).save(f'{OUT}/icon.png')
odo(1024, (0, 0, 0, 0), CANARY, ASH, COAL, pad=0.17).save(f'{OUT}/android-icon-foreground.png')
odo(1024, (0, 0, 0, 0), (255, 255, 255, 255), (255, 255, 255, 255), None, pad=0.17).save(f'{OUT}/android-icon-monochrome.png')
odo(1024, (0, 0, 0, 0), CANARY, ASH, COAL, pad=0.05).save(f'{OUT}/splash-icon.png')
odo(1024, (0, 0, 0, 0), (255, 255, 255, 255), (255, 255, 255, 255), None, pad=0.04).resize((96, 96), Image.LANCZOS).save(f'{OUT}/notification-icon.png')
odo(1024, COAL, CANARY, ASH, COAL).resize((48, 48), Image.LANCZOS).save(f'{OUT}/favicon.png')
Image.new('RGBA', (1024, 1024), COAL).save(f'{OUT}/android-icon-background.png')
print('ok')
