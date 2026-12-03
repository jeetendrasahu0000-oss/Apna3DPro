import { useEffect, useState } from 'react';
import { peekResolved, resolveSources, sourcesKey } from '../../utils/imageLoader.js';

// ---------------------------------------------------------------------------
// Shows a garment photo. Never breaks:
//   photos (first one that exists, re-coloured if needed)  ->  placeholder silhouette
// view = 'side' | 'front' | 'back'
//   - if a SIDE photo is missing and the front photo is used instead, it is
//     squeezed narrow so it still looks like a side view
// Size comes from the CSS class you pass in (className).
// ---------------------------------------------------------------------------

// Placeholder silhouettes (viewBox 200 wide, hanger above y = 0)
const BODY = {
  tshirt:
    'M62 22 L88 12 Q100 32 112 12 L138 22 L192 60 L170 96 L146 82 L146 214 L54 214 L54 82 L30 96 L8 60 Z',
  hoodie:
    'M58 36 L142 36 L188 70 L196 196 L170 200 L160 110 L152 210 L48 210 L40 110 L30 200 L4 196 L12 70 Z',
  sweatshirt:
    'M58 30 L142 30 L188 66 L196 196 L170 200 L160 110 L152 210 L48 210 L40 110 L30 200 L4 196 L12 66 Z',
  pants: 'M56 8 L144 8 L152 60 L136 224 L106 224 L100 78 L94 224 L64 224 L48 60 Z',
};

const OUTLINE = 'rgba(0,0,0,0.18)';
const SHADE = 'rgba(0,0,0,0.22)';
const LIGHT = 'rgba(255,255,255,0.16)';

function Details({ type }) {
  switch (type) {
    case 'hoodie':
      return (
        <>
          <path d="M66 38 Q64 2 100 2 Q136 2 134 38 Q100 62 66 38 Z" fill={SHADE} stroke={OUTLINE} strokeWidth="1.5" />
          <path d="M92 52 L90 92 M108 52 L110 92" stroke={LIGHT} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M68 150 L132 150 L138 184 L62 184 Z" fill="none" stroke={OUTLINE} strokeWidth="1.5" strokeLinejoin="round" />
        </>
      );
    case 'sweatshirt':
      return (
        <>
          <path d="M78 30 Q100 56 122 30 L132 34 Q100 68 68 34 Z" fill={SHADE} stroke={OUTLINE} strokeWidth="1.5" />
          <path d="M48 196 L152 196" stroke={OUTLINE} strokeWidth="1.5" />
        </>
      );
    case 'pants':
      return (
        <>
          <path d="M56 22 L144 22" stroke={OUTLINE} strokeWidth="1.5" />
          <path d="M100 22 L100 78" stroke={OUTLINE} strokeWidth="1.5" />
        </>
      );
    default:
      return <path d="M88 12 Q100 32 112 12" fill="none" stroke={SHADE} strokeWidth="5" strokeLinecap="round" />;
  }
}

function Placeholder({ type, color, alt, className, view }) {
  const body = BODY[type] || BODY.tshirt;
  const back = view === 'back';
  const side = view === 'side';
  return (
    <svg
      className={className}
      viewBox="0 -46 200 276"
      preserveAspectRatio="xMidYMin meet"
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      focusable="false"
      style={{
        display: 'block',
        filter: back ? 'brightness(0.92)' : undefined,
        transform: side ? 'scaleX(0.5)' : undefined,
        transformOrigin: '50% 0',
      }}
    >
      <path d={body} fill={color} stroke={OUTLINE} strokeWidth="1.5" strokeLinejoin="round" />
      {back ? (
        <path d="M88 12 Q100 20 112 12" fill="none" stroke={SHADE} strokeWidth="4" strokeLinecap="round" />
      ) : (
        <Details type={type} />
      )}
      {/* hanger (hook + wooden bar) */}
      <path
        d="M100 -18 L100 -26 C100 -40 116 -42 117 -32 C118 -26 112 -25 109 -27"
        fill="none"
        stroke="#8d9299"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M100 -18 L30 3 Q24 7 30 10 L170 10 Q176 7 170 3 Z" fill="#dca96b" />
      <path d="M100 -18 L30 3 Q24 7 30 10 L100 10 Z" fill="#e9bd83" />
    </svg>
  );
}

export default function GarmentImage({
  sources = [],
  type = 'tshirt',
  color = '#888888',
  alt = '',
  className,
  view = 'front',
}) {
  const key = sourcesKey(sources);
  const [res, setRes] = useState(() => peekResolved(key));

  useEffect(() => {
    let alive = true;
    const cached = peekResolved(key);
    if (cached) {
      setRes(cached);
      return undefined;
    }
    resolveSources(sources).then((r) => {
      if (alive) setRes(r);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!res) return null; // still loading: keep the space, show nothing (no flash)
  if (!res.url) return <Placeholder type={type} color={color} alt={alt} className={className} view={view} />;

  return (
    <img
      className={className}
      src={res.url}
      alt={alt}
      draggable="false"
      style={res.squeeze ? { scale: '0.5 1', transformOrigin: '50% 0' } : undefined}
    />
  );
}
