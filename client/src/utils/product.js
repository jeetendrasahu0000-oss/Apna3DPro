import { PLACEHOLDER_COLORS } from './color.js';

const FIELD = {
  side: 'sideImage',
  front: 'image',
  back: 'backImage',
};

// Get product colours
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

// Get colour information
export function getInfo(product, colorIndex = 0, index = 0) {
  const colours = colorsOf(product);
  const colour = colours[colorIndex] || colours[0];

  return {
    colorName: colour.name || '',
    hex: colour.hex || null,
    fill:
      colour.hex ||
      product.color ||
      PLACEHOLDER_COLORS[index % PLACEHOLDER_COLORS.length],
  };
}

// Get images for the requested view
export function getSources(product, colorIndex = 0, view = 'front') {
  const colours = colorsOf(product);

  const own = colours[colorIndex] || colours[0];
  const base = colours[0];

  const field = FIELD[view];

  if (!field) return [];

  const sources = [];

  const add = (colour, tint = null) => {
    const url = colour?.[field];

    if (!url) return;

    const exists = sources.some(
      (source) => source.url === url
    );

    if (exists) return;

    sources.push({
      url,
      tint,
      squeeze: false,
      fallback: false,
    });
  };

  // 1. Selected colour's requested view
  add(own);

  // 2. First colour's same view, recoloured if needed
  if (own !== base) {
    add(base, own.hex || null);
  }

  // IMPORTANT:
  // Side image ke liye front image fallback nahi hogi.
  // Front image ke liye side image fallback nahi hogi.
  // Back image ke liye bhi sirf back image use hogi.

  return sources;
}