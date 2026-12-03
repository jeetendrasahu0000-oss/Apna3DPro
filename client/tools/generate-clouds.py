"""
Generates seamless (horizontally tileable) fluffy cumulus cloud textures -> public/clouds/*.webp
Re-generate / tweak with:   python3 tools/generate-clouds.py
Needs: pip install numpy scipy pillow
"""
import os
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

W, H = 2400, 520
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'clouds')
os.makedirs(OUT, exist_ok=True)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fbm(rng, beta, xpen, w=W, h=H):
    """Periodic fractal noise (wraps in x and y), stretched wider than tall."""
    n = rng.standard_normal((h, w))
    F = np.fft.fft2(n)
    fy = np.fft.fftfreq(h)[:, None]
    fx = np.fft.fftfreq(w)[None, :]
    r = np.sqrt((fx * xpen) ** 2 + fy ** 2)
    r[0, 0] = 1.0
    F *= r ** (-beta / 2.0)
    F[0, 0] = 0
    out = np.real(np.fft.ifft2(F))
    return (out - out.mean()) / out.std()


def billows(rng, count, band, rmin, rmax, cluster):
    """Sum of soft round puffs (periodic in x) -> cauliflower cumulus heightfield."""
    field = np.zeros((H, W), dtype=np.float32)
    prof = fbm(rng, 3.0, 8.0, w=W, h=8)[0]            # 1-D clustering profile along x
    prof = (prof - prof.min()) / (prof.max() - prof.min())
    placed = 0
    while placed < count:
        x = rng.uniform(0, W)
        if rng.uniform() > cluster + (1 - cluster) * prof[int(x) % W]:
            continue
        y = H * (band[0] + (band[1] - band[0]) * rng.uniform() ** 0.85)
        r = rng.uniform(rmin, rmax) * (0.7 + 0.6 * (y / H))     # bigger puffs lower down
        y0, y1 = int(max(0, y - r)), int(min(H, y + r + 1))
        ys = np.arange(y0, y1)[:, None]
        for ox in (-W, 0, W):
            xc = x + ox
            x0, x1 = int(xc - r), int(xc + r + 1)
            xs = np.arange(x0, x1)[None, :]
            d2 = ((xs - xc) ** 2 + (ys - y) ** 2) / (r * r)
            m = np.clip(1 - d2, 0, 1) ** 1.6
            xi = xs[0] % W
            field[y0:y1, xi] = np.maximum(field[y0:y1, xi], m) * 1.0 + 0.35 * np.minimum(field[y0:y1, xi], m)
        placed += 1
    return field


def build(name, seed, count, band, rmin, rmax, cluster, shadow, bias_fn, white_bottom=False, fade_bottom=True,
          detail=0.22, thresh=(0.20, 0.72), shade_k=0.55, key=3.9):
    rng = np.random.default_rng(seed)
    blobs = billows(rng, count, band, rmin, rmax, cluster)
    low = fbm(rng, 2.8, 2.2)
    fine = fbm(rng, 1.8, 1.1)
    mid_n = fbm(rng, 2.3, 1.5)
    t = (np.arange(H) / (H - 1))[:, None] * np.ones((1, W))

    height = blobs + 0.12 * low + 0.10 * fine + 0.07 * mid_n + bias_fn(t)
    height = gaussian_filter(height, sigma=(1.4, 1.4), mode=('nearest', 'wrap'))
    alpha = smoothstep(thresh[0], thresh[1], height + detail * 0.0)

    # per-puff 3-D shading: light from top-left, from the slope of the heightfield
    hs = gaussian_filter(height, sigma=(5, 5), mode=('nearest', 'wrap'))
    gy, gx = np.gradient(hs)
    lit = 0.965 - key * (gy * 0.9 + gx * 0.35)
    # mass above = shade (cloud underside is grey, top is bright)
    occ = np.roll(gaussian_filter(alpha, sigma=(26, 40), mode=('nearest', 'wrap')), 22, axis=0)
    occ[:22] = 0
    lit -= shade_k * np.clip(occ * 1.2, 0, 1) * 0.38
    lit += 0.025 * fine
    if white_bottom:
        lit = lit + (1 - lit) * smoothstep(0.66, 0.96, t)
    lit = np.clip(lit, 0, 1)

    light = np.array([255, 255, 255], dtype=np.float32)
    sh = np.array(shadow, dtype=np.float32)
    rgb = sh[None, None, :] + (light - sh)[None, None, :] * (lit ** 1.1)[:, :, None]
    a = alpha * smoothstep(0.0, 0.03, t)
    if fade_bottom:                      # back / mid layers melt away at the bottom edge (no hard cut)
        a = a * (1 - smoothstep(0.80, 0.99, t))
    img = np.dstack([rgb, a[:, :, None] * 255]).clip(0, 255).astype(np.uint8)
    Image.fromarray(img, 'RGBA').save(os.path.join(OUT, f'{name}.webp'), quality=86, method=6)
    print(name, 'saved')


# far, scattered, slightly grey puffs
build('cloud-back', 11, count=70, band=(0.40, 0.80), rmin=36, rmax=84, cluster=0.15,
      shadow=(205, 212, 224), bias_fn=lambda t: -0.02 * t, thresh=(0.28, 0.80), shade_k=0.5)

# main billowy bank with scalloped top edge
build('cloud-mid', 23, count=460, band=(0.52, 1.0), rmin=40, rmax=96, cluster=0.45,
      shadow=(214, 220, 231), bias_fn=lambda t: 0.9 * smoothstep(0.62, 0.95, t), thresh=(0.20, 0.72))

# bright foreground bank, solid white at the bottom
build('cloud-front', 37, count=420, band=(0.52, 1.0), rmin=44, rmax=108, cluster=0.5,
      shadow=(224, 229, 237), bias_fn=lambda t: 1.1 * smoothstep(0.56, 0.9, t), white_bottom=True, fade_bottom=False,
      thresh=(0.18, 0.66), shade_k=0.4)
