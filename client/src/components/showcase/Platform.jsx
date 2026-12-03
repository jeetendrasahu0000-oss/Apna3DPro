import styles from './Platform.module.css';

// Two-tier 3-D display platform drawn as layered SVG (curved side walls, lit rims,
// soft contact shadows). Edges fade out sideways like the reference.
export default function Platform() {
  return (
    <div className={styles.platform} aria-hidden="true">
      <svg viewBox="0 0 1400 290" preserveAspectRatio="xMidYMid meet" focusable="false">
        <defs>
          <linearGradient id="kpSideH" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1400" y2="0">
            <stop offset="0" stopColor="#d3d4d8" />
            <stop offset="0.16" stopColor="#ececee" />
            <stop offset="0.5" stopColor="#fbfbfb" />
            <stop offset="0.84" stopColor="#e9e9ec" />
            <stop offset="1" stopColor="#d0d1d5" />
          </linearGradient>
          <linearGradient id="kpSideV" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#000" stopOpacity="0.02" />
            <stop offset="1" stopColor="#000" stopOpacity="0.13" />
          </linearGradient>
          <radialGradient id="kpTop" cx="50%" cy="38%" r="72%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#f3f3f4" />
            <stop offset="1" stopColor="#e2e2e5" />
          </radialGradient>
          <radialGradient id="kpContact" cx="50%" cy="50%" r="50%">
            <stop offset="0.82" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.16" />
          </radialGradient>
          <filter id="kpBlur" x="-10%" y="-60%" width="120%" height="220%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <filter id="kpSoft" x="-5%" y="-30%" width="110%" height="160%">
            <feGaussianBlur stdDeviation="1.1" />
          </filter>
        </defs>

        {/* ground shadow */}
        <ellipse cx="700" cy="262" rx="520" ry="16" fill="#000" opacity="0.10" filter="url(#kpBlur)" />

        {/* ---------- lower tier ---------- */}
        <path d="M10 168 A690 50 0 0 0 1390 168 L1390 228 A690 50 0 0 1 10 228 Z" fill="url(#kpSideH)" />
        <path d="M10 168 A690 50 0 0 0 1390 168 L1390 228 A690 50 0 0 1 10 228 Z" fill="url(#kpSideV)" />
        <ellipse cx="700" cy="168" rx="690" ry="50" fill="url(#kpTop)" />
        <path d="M10 168 A690 50 0 0 0 1390 168" fill="none" stroke="#fff" strokeWidth="2.4" filter="url(#kpSoft)" />
        <path d="M12 171 A688 49 0 0 0 1388 171" fill="none" stroke="#000" strokeOpacity="0.08" strokeWidth="1.2" />

        {/* contact shadow where the upper tier sits */}
        <ellipse cx="700" cy="140" rx="618" ry="44" fill="url(#kpContact)" />

        {/* ---------- upper tier ---------- */}
        <path d="M100 98 A600 40 0 0 0 1300 98 L1300 136 A600 40 0 0 1 100 136 Z" fill="url(#kpSideH)" />
        <path d="M100 98 A600 40 0 0 0 1300 98 L1300 136 A600 40 0 0 1 100 136 Z" fill="url(#kpSideV)" />
        <ellipse cx="700" cy="98" rx="600" ry="40" fill="url(#kpTop)" />
        <path d="M100 98 A600 40 0 0 0 1300 98" fill="none" stroke="#fff" strokeWidth="2.4" filter="url(#kpSoft)" />
        <path d="M102 101 A598 39 0 0 0 1298 101" fill="none" stroke="#000" strokeOpacity="0.08" strokeWidth="1.2" />
      </svg>
    </div>
  );
}
