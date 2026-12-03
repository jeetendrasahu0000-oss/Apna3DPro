// =============================================================================
//  Photo loader + automatic garment re-colouring
// =============================================================================
//  - loads photos safely (a missing file never throws, it just resolves to null)
//  - tries a list of candidate photos in order and uses the first one that exists
//  - a candidate can carry a `tint` colour: the garment in that photo is then
//    re-coloured to that colour (fabric shading, folds, prints and the hanger
//    are kept) -> a colour tag changes ONLY the colour of the same cloth
//  - everything is cached, so switching colours / products again is instant
// =============================================================================

const imageCache = new Map(); // url -> Promise<HTMLImageElement | null>
const tintCache = new Map(); // `${url}|${hex}` -> Promise<string>
const resolvedCache = new Map(); // sources key -> { url, squeeze, fallback }
const pending = new Map(); // sources key -> Promise

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const lum = (r, g, b) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;

export function hexToRgb(hex) {
  let h = String(hex || '#888888').replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function loadImage(url) {
  if (!imageCache.has(url)) {
    imageCache.set(
      url,
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      })
    );
  }
  return imageCache.get(url);
}

// ---------------------------------------------------------------------------
//  Re-colour: finds the garment colour in the photo, selects every pixel of that
//  colour (hanger, labels in other colours and differently coloured prints are
//  left alone) and re-paints it with the target colour while keeping the shading.
// ---------------------------------------------------------------------------
function recolor(px, target) {
  const len = px.length;

  // transparent background? (JPG photos with a white background are handled too)
  let hasAlpha = false;
  for (let i = 3; i < len; i += 64) {
    if (px[i] < 250) {
      hasAlpha = true;
      break;
    }
  }
  const isWhiteBg = (r, g, b) => !hasAlpha && r > 238 && g > 238 && b > 238;

  // 1) dominant colour of the garment (3-D histogram, 16 levels per channel)
  const cnt = new Uint32Array(4096);
  const sr = new Float64Array(4096);
  const sg = new Float64Array(4096);
  const sb = new Float64Array(4096);
  for (let i = 0; i < len; i += 16) {
    if (px[i + 3] < 230) continue;
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    if (isWhiteBg(r, g, b)) continue;
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    cnt[k]++;
    sr[k] += r;
    sg[k] += g;
    sb[k] += b;
  }
  let best = -1;
  let bestN = 0;
  for (let r4 = 0; r4 < 16; r4++) {
    for (let g4 = 0; g4 < 16; g4++) {
      for (let b4 = 0; b4 < 16; b4++) {
        let n = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dg = -1; dg <= 1; dg++) {
            for (let db = -1; db <= 1; db++) {
              const rr = r4 + dr;
              const gg = g4 + dg;
              const bb = b4 + db;
              if (rr < 0 || gg < 0 || bb < 0 || rr > 15 || gg > 15 || bb > 15) continue;
              n += cnt[(rr << 8) | (gg << 4) | bb];
            }
          }
        }
        if (n > bestN) {
          bestN = n;
          best = (r4 << 8) | (g4 << 4) | b4;
        }
      }
    }
  }
  if (best < 0 || bestN < 40) return false;

  let R = 0;
  let G = 0;
  let B = 0;
  let N = 0;
  const br4 = best >> 8;
  const bg4 = (best >> 4) & 15;
  const bb4 = best & 15;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dg = -1; dg <= 1; dg++) {
      for (let db = -1; db <= 1; db++) {
        const rr = br4 + dr;
        const gg = bg4 + dg;
        const bb = bb4 + db;
        if (rr < 0 || gg < 0 || bb < 0 || rr > 15 || gg > 15 || bb > 15) continue;
        const k = (rr << 8) | (gg << 4) | bb;
        R += sr[k];
        G += sg[k];
        B += sb[k];
        N += cnt[k];
      }
    }
  }
  const baseR = R / N;
  const baseG = G / N;
  const baseB = B / N;
  const bs = baseR + baseG + baseB + 1;
  const cbr = baseR / bs;
  const cbg = baseG / bs;

  // pixel belongs to the garment fabric? (compares colour "tint", not brightness,
  // so shadows and highlights of the same fabric are all included)
  const mask = (r, g, b) => {
    const s = r + g + b + 1;
    const k = s > 120 ? 1 : s / 120;
    return 1 - smooth(0.03, 0.085, Math.hypot(r / s - cbr, g / s - cbg) * k);
  };

  // 2) average brightness of the fabric
  let ySum = 0;
  let yN = 0;
  for (let i = 0; i < len; i += 16) {
    if (px[i + 3] < 230) continue;
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    if (isWhiteBg(r, g, b)) continue;
    if (mask(r, g, b) > 0.9) {
      ySum += lum(r, g, b);
      yN++;
    }
  }
  const Yb = Math.max(0.03, yN ? ySum / yN : lum(baseR, baseG, baseB));

  // 3) shading -> new colour lookup table
  const S_MIN = 0.12;
  const S_MAX = 3.0;
  const LUT_N = 1024;
  const T = target.map((v) => v / 255);
  const Lt = 0.299 * T[0] + 0.587 * T[1] + 0.114 * T[2];
  const w = smooth(0.25, 0.7, Lt); // light colours keep shadows by multiplying, dark ones by gamma
  const lut = new Uint8ClampedArray(LUT_N * 3);
  for (let j = 0; j < LUT_N; j++) {
    const s = S_MIN + ((S_MAX - S_MIN) * j) / (LUT_N - 1);
    const e = 1 / Math.pow(s, 0.8);
    for (let c = 0; c < 3; c++) {
      const t = T[c];
      const gam = Math.pow(t, e);
      const mult = s <= 1 ? t * s : t + (1 - t) * (1 - 1 / s) * 0.55;
      lut[j * 3 + c] = Math.round((gam * (1 - w) + mult * w) * 255);
    }
  }

  // 4) paint
  const inv = (LUT_N - 1) / (S_MAX - S_MIN);
  for (let i = 0; i < len; i += 4) {
    if (px[i + 3] < 8) continue;
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    if (isWhiteBg(r, g, b)) continue;
    const m = mask(r, g, b);
    if (m < 0.02) continue;
    let s = lum(r, g, b) / Yb;
    if (s < S_MIN) s = S_MIN;
    else if (s > S_MAX) s = S_MAX;
    const k = (((s - S_MIN) * inv + 0.5) | 0) * 3;
    px[i] = r + (lut[k] - r) * m;
    px[i + 1] = g + (lut[k + 1] - g) * m;
    px[i + 2] = b + (lut[k + 2] - b) * m;
  }
  return true;
}

function doTint(img, url, hex) {
  return new Promise((resolve) => {
    // let the browser paint first, then do the heavy pixel work
    setTimeout(() => {
      try {
        const MAX = 1200;
        const scale = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        if (!recolor(data.data, hexToRgb(hex))) {
          resolve(url);
          return;
        }
        ctx.putImageData(data, 0, 0);
        canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : url), 'image/png');
      } catch {
        resolve(url); // never break the page: show the original photo
      }
    }, 0);
  });
}

export function tintImage(img, url, hex) {
  const key = `${url}|${hex}`;
  if (!tintCache.has(key)) tintCache.set(key, doTint(img, url, hex));
  return tintCache.get(key);
}

// ---------------------------------------------------------------------------
//  Candidate lists:  [{ url, tint?, squeeze?, fallback? }, ...]
//  -> the first candidate that exists wins (and is re-coloured if it has a tint)
// ---------------------------------------------------------------------------
export function sourcesKey(sources) {
  return sources
    .map((s) => `${s.url}|${s.tint || ''}|${s.squeeze ? 1 : 0}|${s.fallback ? 1 : 0}`)
    .join('>');
}

export function peekResolved(key) {
  return resolvedCache.get(key) || null;
}

export function resolveSources(sources) {
  const key = sourcesKey(sources);
  if (resolvedCache.has(key)) return Promise.resolve(resolvedCache.get(key));
  if (pending.has(key)) return pending.get(key);
  const job = (async () => {
    let result = { url: null, squeeze: false, fallback: false };
    for (const s of sources) {
      const img = await loadImage(s.url);
      if (!img) continue;
      const url = s.tint ? await tintImage(img, s.url, s.tint) : s.url;
      result = { url, squeeze: Boolean(s.squeeze), fallback: Boolean(s.fallback) };
      break;
    }
    resolvedCache.set(key, result);
    pending.delete(key);
    return result;
  })();
  pending.set(key, job);
  return job;
}
