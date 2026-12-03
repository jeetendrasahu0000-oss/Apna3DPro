// Readable text colour (dark/white) for a given background hex
export function textOn(hex) {
  const h = String(hex || '#888888').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.62 ? '#1a1a1a' : '#ffffff';
}

// Used only for the temporary silhouettes (shown until a real image exists)
export const PLACEHOLDER_COLORS = ['#111111', '#3f8a76', '#a98458', '#e9e2cf', '#c8001a', '#3b2a20'];
