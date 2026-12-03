import { PLACEHOLDER_COLORS } from './color.js';

const FIELD = { side: 'sideImage', front: 'image', back: 'backImage' };

// Every product has a list of colours. (A product without `colors` is treated as one colour.)
export function colorsOf(product) {
  if (product.colors?.length) return product.colors;
  return [
    {
      name: '',
      hex: product.color || null,
      sideImage: product.sideImage,
      image: product.image,
      backImage: product.backImage,
    },
  ];
}

// Colour name + the fill colour used by the grey placeholder silhouette
export function getInfo(product, colorIndex = 0, index = 0) {
  const c = colorsOf(product)[colorIndex] || colorsOf(product)[0];
  return {
    colorName: c.name || '',
    hex: c.hex || null,
    fill: c.hex || product.color || PLACEHOLDER_COLORS[index % PLACEHOLDER_COLORS.length],
  };
}

// Ordered list of photos to try for (product, colour, view):
//   1. the photo of that exact colour
//   2. the FIRST colour's photo, automatically re-coloured to the chosen colour
//      (so choosing a colour only changes the colour of the same cloth)
//   3. other views as a last resort (side/back missing -> front photo)
export function getSources(product, colorIndex = 0, view = 'front') {
  const cols = colorsOf(product);
  const own = cols[colorIndex] || cols[0];
  const base = cols[0];
  const out = [];
  const add = (c, field, tint, squeeze, fallback) => {
    const url = c?.[field];
    if (!url) return;
    const t = tint || null;
    if (out.some((o) => o.url === url && o.tint === t && o.squeeze === Boolean(squeeze))) return;
    out.push({ url, tint: t, squeeze: Boolean(squeeze), fallback: Boolean(fallback) });
  };

  add(own, FIELD[view], null, false, false);
  if (own !== base) add(base, FIELD[view], own.hex, false, false);

  if (view !== 'front') {
    const squeeze = view === 'side';
    add(own, 'image', null, squeeze, true);
    if (own !== base) add(base, 'image', own.hex, squeeze, true);
  }
  return out;
}
