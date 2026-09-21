#!/usr/bin/env python3
"""Draw Potion Lab's app icons: a glowing flask on the lab's night-violet ground.

Everything is drawn at 4x and downsampled, so the curves stay clean on the iPad
home screen. Run with the same venv as the voice generator:

    .venv/bin/python tools/make-icons.py
"""
import os
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
S = 2048                      # working size, downsampled at the end

INK      = (20, 12, 40, 255)      # --ink-2
ROOM     = (44, 27, 78, 255)      # --room-2
POTION   = (111, 227, 174, 255)   # --magic
LAMP     = (255, 196, 107, 255)   # --lamp
CORK     = (192, 143, 92, 255)
CORK_DIM = (146, 102, 60, 255)


def px(v):
    return int(round(v * S))


def vessel_mask():
    """Neck plus bulb, unioned into one silhouette."""
    m = Image.new('L', (S, S), 0)
    d = ImageDraw.Draw(m)
    r = 0.325
    cx, cy = 0.5, 0.645
    d.ellipse([px(cx - r), px(cy - r), px(cx + r), px(cy + r)], fill=255)
    d.rounded_rectangle([px(0.428), px(0.175), px(0.572), px(0.46)], radius=px(0.02), fill=255)
    return m


def main():
    img = Image.new('RGBA', (S, S), INK)

    # Lamp glow behind the glass.
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([px(0.10), px(0.22), px(0.90), px(1.02)],
                                 fill=ROOM[:3] + (210,))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(px(0.07))))

    vessel = vessel_mask()

    # Potion light spilling out of the flask.
    spill = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    spill.paste(POTION[:3] + (150,), (0, 0), vessel)
    img.alpha_composite(spill.filter(ImageFilter.GaussianBlur(px(0.075))))

    # Glass body.
    glass = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    glass.paste((255, 255, 255, 34), (0, 0), vessel)
    img.alpha_composite(glass)

    # Liquid: the vessel silhouette, cut off at the fill line.
    cut = Image.new('L', (S, S), 0)
    ImageDraw.Draw(cut).rectangle([0, px(0.545), S, S], fill=255)
    liquid_mask = Image.new('L', (S, S), 0)
    liquid_mask.paste(vessel, (0, 0), cut)
    liquid = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    liquid.paste(POTION, (0, 0), liquid_mask)
    img.alpha_composite(liquid)

    # Outline: the silhouette minus an eroded copy of itself.
    eroded = vessel.filter(ImageFilter.MinFilter(51))
    outline = Image.new('L', (S, S), 0)
    outline.paste(vessel, (0, 0))
    outline.paste(0, (0, 0), eroded)
    edge = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    edge.paste((255, 255, 255, 216), (0, 0), outline)
    img.alpha_composite(edge)

    # Cork.
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([px(0.405), px(0.075), px(0.595), px(0.185)],
                        radius=px(0.035), fill=CORK)
    d.rounded_rectangle([px(0.425), px(0.155), px(0.575), px(0.215)],
                        radius=px(0.022), fill=CORK_DIM)

    # Two sparkles, so the icon reads as magic rather than chemistry.
    for cx, cy, rad in ((0.205, 0.30, 0.055), (0.815, 0.44, 0.038)):
        arm = rad * 0.22
        d.polygon([(px(cx), px(cy - rad)), (px(cx + arm), px(cy - arm)),
                   (px(cx + rad), px(cy)), (px(cx + arm), px(cy + arm)),
                   (px(cx), px(cy + rad)), (px(cx - arm), px(cy + arm)),
                   (px(cx - rad), px(cy)), (px(cx - arm), px(cy - arm))], fill=LAMP)

    for size in (512, 192, 180):
        out = img.resize((size, size), Image.LANCZOS).convert('RGB')
        out.save(os.path.join(ROOT, 'icon-%d.png' % size))
        print('icon-%d.png' % size)


if __name__ == '__main__':
    main()
