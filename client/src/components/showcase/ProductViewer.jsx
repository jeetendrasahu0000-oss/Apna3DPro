import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './ProductViewer.module.css';
import Scene from './Scene.jsx';
import GarmentImage from './GarmentImage.jsx';
import { VIEWER_FADE_MS } from '../../config.js';
import { textOn } from '../../utils/color.js';
import { getInfo, getSources } from '../../utils/product.js';
import { resolveSources } from '../../utils/imageLoader.js';
import { FiArrowUpRight } from 'react-icons/fi';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// One hanging garment that can be flipped (front <-> back) in 3-D.
// Colours that have no photo of their own are made by re-colouring the first colour's photo.
function GarmentCard({ product, index, colorIndex, flipped, alt }) {
  const info = getInfo(product, colorIndex, index);
  return (
    <div className={`${styles.card} ${flipped ? styles.cardBack : ''}`}>
      <div className={styles.face}>
        <GarmentImage
          className={styles.faceImg}
          sources={getSources(product, colorIndex, 'front')}
          type={product.type}
          color={info.fill}
          view="front"
          alt={alt}
        />
      </div>
      <div className={`${styles.face} ${styles.faceBackSide}`}>
        <GarmentImage
          className={styles.faceImg}
          sources={getSources(product, colorIndex, 'back')}
          type={product.type}
          color={info.fill}
          view="back"
        />
      </div>
    </div>
  );
}

// Full-screen product view.
//  - Previous / Next (buttons, arrow keys, swipe) go through the REAL products, looping forever
//  - colour tags swap the colour of the same product
//  - FRONT / BACK turns the garment around in 3-D
//  - drag the garment to swing it; HANG IN hangs it back in its original place
export default function ProductViewer({ products, startIndex, onClose }) {
  const [pIdx, setPIdx] = useState(startIndex);
  const [cIdx, setCIdx] = useState(0);
  const [view, setView] = useState('front');
  const [hangKey, setHangKey] = useState(0);
  const [layers, setLayers] = useState(() => [{ id: 0, pIdx: startIndex, cIdx: 0, view: 'front' }]);

  const idRef = useRef(0);
  const closeRef = useRef(null);
  const swayRef = useRef(null);
  const touchX = useRef(null);
  const frozenView = useRef('front');
  const swing = useRef({ a: 0, v: 0, drag: false, target: 0, x0: 0 });
  const firstRun = useRef(true);

  const count = products.length;
  const product = products[pIdx];
  const cur = getInfo(product, cIdx, pIdx);
  const hasColors = Boolean(product.colors?.length);
  const [hasBack, setHasBack] = useState(true);

  const go = useCallback(
    (dir) => {
      setPIdx((i) => (i + dir + count) % count);
      setCIdx(0);
      setView('front');
    },
    [count]
  );

  // BACK button only when a real back photo exists for this product
  useEffect(() => {
    let dead = false;
    resolveSources(getSources(product, cIdx, 'back')).then((r) => {
      if (!dead) setHasBack(Boolean(r.url) && !r.fallback);
    });
    return () => {
      dead = true;
    };
  }, [product, cIdx]);

  useEffect(() => {
    if (!hasBack && view === 'back') setView('front');
  }, [hasBack, view]);

  // cross-fade (pure opacity, same position) whenever the product or colour changes.
  // The swap waits until the (re-coloured) images are ready, so you never see two different garments.
  useEffect(() => {
    let dead = false;
    let timer;
    const p = products[pIdx];
    Promise.all([
      resolveSources(getSources(p, cIdx, 'front')),
      resolveSources(getSources(p, cIdx, 'back')),
    ]).then(() => {
      if (dead) return;
      setLayers((prev) => {
        const last = prev[prev.length - 1];
        if (last.pIdx === pIdx && last.cIdx === cIdx) return prev;
        idRef.current += 1;
        return [{ ...last, view: frozenView.current }, { id: idRef.current, pIdx, cIdx, view: 'front' }];
      });
      timer = setTimeout(() => setLayers((prev) => prev.slice(-1)), VIEWER_FADE_MS);
    });
    return () => {
      dead = true;
      clearTimeout(timer);
    };
  }, [pIdx, cIdx, products]);

  useEffect(() => {
    frozenView.current = view;
  });

  // keyboard, scroll lock, initial focus
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [go, onClose]);

  // Spring physics for the hanging garment.
  // On open and on HANG IN the garment comes in from ABOVE the screen and drops onto its hook
  // (HANG IN first lifts it up and out, then lets it fall again), then swings and settles.
  useEffect(() => {
    const el = swayRef.current;
    if (!el) return undefined;
    const s = swing.current;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const above = () => {
      const top = el.parentElement.getBoundingClientRect().top - (Number(s.y) || 0);
      return -(top + el.offsetHeight + 40);
    };
    s.a = 0;
    s.v = 0;
    s.drag = false;
    s.jolted = false;
    s.t = 0;
    const first = firstRun.current;
    firstRun.current = false;
    if (reduce) {
      s.phase = 'rest';
      s.y = 0;
    } else if (first) {
      s.phase = 'drop';
      s.y = above();
      s.vy = 0;
    } else {
      s.phase = 'lift';
      s.y0 = Number(s.y) || 0;
      s.y = s.y0;
      s.vy = 0;
    }
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;

      if (s.phase === 'lift') {
        s.t += dt;
        const k = Math.min(1, s.t / 0.3);
        s.y = s.y0 + (above() - s.y0) * k * k; // pulled up off the screen
        if (k >= 1) {
          s.phase = 'drop';
          s.vy = 0;
          s.jolted = false;
          s.a = 0;
          s.v = 0;
        }
      } else if (s.phase === 'drop') {
        s.vy += (-26 * s.y - 7.6 * s.vy) * dt; // damped spring towards the hook (y = 0)
        s.y += s.vy * dt;
        if (!s.jolted && s.y > -120) {
          s.jolted = true;
          s.v += 38; // the garment swings as it lands on the rod
        }
        if (Math.abs(s.y) < 0.4 && Math.abs(s.vy) < 6) {
          s.y = 0;
          s.phase = 'rest';
        }
      }

      if (s.drag) {
        s.a += (s.target - s.a) * Math.min(1, dt * 18);
        s.v = 0;
      } else {
        s.v += (-55 * s.a - 3.4 * s.v) * dt; // damped spring back to hanging straight
        s.a += s.v * dt;
      }
      const idle = reduce ? 0 : 1.1 * Math.sin(now / 1400); // gentle wind
      el.style.opacity = s.phase === 'lift' || s.phase === 'drop' ? '1' : '';
      el.style.transform = `translateY(${s.y.toFixed(1)}px) rotate(${(s.a + idle).toFixed(3)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hangKey]);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    swing.current.drag = true;
    swing.current.x0 = e.clientX;
    swing.current.target = 0;
  };
  const onPointerMove = (e) => {
    if (!swing.current.drag) return;
    swing.current.target = clamp((e.clientX - swing.current.x0) * 0.18, -38, 38);
  };
  const onPointerUp = () => {
    swing.current.drag = false;
  };

  // HANG IN: the garment is lifted away and drops in again from above, hanging on its hook
  const hangIn = () => {
    setView('front');
    setHangKey((k) => k + 1);
  };

  // swipe on the empty stage = next / previous product
  const onTouchStart = (e) => {
    touchX.current = e.target.closest?.('[data-garment]') ? null : e.changedTouches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };

  // blurred rows of the neighbouring products (like the reference)
  const n = Math.min(4, count - 1);
  const around = (sign) =>
    Array.from({ length: n }, (_, i) => {
      const off = sign * (sign < 0 ? n - i : i + 1);
      const idx = (pIdx + off + count * 10) % count;
      return { idx, p: products[idx] };
    });

  const lastLayer = layers.length - 1;

  return (
    <div className={styles.modal} role="dialog" aria-modal="true" aria-label={product.name}>
      <Scene />

      <button type="button" className={styles.closeBtn} onClick={onClose} ref={closeRef}>
        <span aria-hidden="true">✕</span> CLOSE
      </button>

      <div className={styles.stage} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {n > 0 &&
          [
            ['ghostLeft', around(-1)],
            ['ghostRight', around(1)],
          ].map(([cls, list]) => (
            <div key={cls} className={`${styles.ghostRow} ${styles[cls]}`} aria-hidden="true">
              {list.map(({ idx, p }) => {
                const gi = getInfo(p, 0, idx);
                return (
                  <GarmentImage
                    key={idx}
                    className={styles.ghostImg}
                    sources={getSources(p, 0, 'side')}
                    type={p.type}
                    color={gi.fill}
                    view="side"
                  />
                );
              })}
            </div>
          ))}

        {/* main garment - drag it to swing it */}
        <div
          className={`${styles.main} ${hasColors ? '' : styles.mainCentered}`}
          data-garment
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className={styles.sway} ref={swayRef}>
            <div className={styles.stack}>
              {layers.map((l, i) => {
                const p = products[l.pIdx];
                const isLast = i === lastLayer;
                return (
                  <div key={l.id} className={`${styles.layer} ${isLast ? styles.layerIn : styles.layerOut}`}>
                    <GarmentCard
                      product={p}
                      index={l.pIdx}
                      colorIndex={l.cIdx}
                      flipped={(isLast ? view : l.view) === 'back'}
                      alt={isLast ? `${getInfo(p, l.cIdx, l.pIdx).colorName} ${p.name}`.trim() : ''}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* colour tags on long strings */}
        {hasColors && (
          <ul className={styles.tags} aria-label="Choose colour" key={product.id}>
            {product.colors.map((c, i) => {
              const active = i === cIdx;
              return (
                <li key={c.name} className={styles.tagItem} style={{ '--i': i }}>
                  <span className={styles.string} aria-hidden="true" />
                  <button
                    type="button"
                    className={`${styles.tag} ${active ? styles.tagActive : ''}`}
                    style={{ '--tag': c.hex, '--tagText': textOn(c.hex) }}
                    aria-pressed={active}
                    aria-label={c.name}
                    onClick={() => setCIdx(i)}
                  >
                    <span className={styles.hole} aria-hidden="true" />
                    <span className={styles.tagName}>{c.name.toUpperCase()}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <button type="button" className={`${styles.arrow} ${styles.arrowLeft}`} aria-label="Previous product" onClick={() => go(-1)}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M20 12H4M10 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <button type="button" className={`${styles.arrow} ${styles.arrowRight}`} aria-label="Next product" onClick={() => go(1)}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M4 12h16M14 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      <div className={styles.info}>
        <button type="button" className={styles.pill} onClick={hangIn}>
          HANG IN
        </button>
        <h2 className={styles.title}>
          {cur.colorName ? `${cur.colorName} ` : ''}
          {product.name}
        </h2>
        <div className={styles.actions}>
          {hasBack && (
            <div className={styles.toggle} role="group" aria-label="View">
              <button
                type="button"
                className={`${styles.toggleBtn} ${view === 'front' ? styles.toggleOn : ''}`}
                aria-pressed={view === 'front'}
                onClick={() => setView('front')}
              >
                FRONT
              </button>
              <button
                type="button"
                className={`${styles.toggleBtn} ${view === 'back' ? styles.toggleOn : ''}`}
                aria-pressed={view === 'back'}
                onClick={() => setView('back')}
              >
                BACK
              </button>
            </div>
          )}
        <a className={styles.pill} href="/collections?cat=all">
  SHOP ALL
  <FiArrowUpRight className={styles.shopIcon} />
</a>
        </div>
      </div>
    </div>
  );
}
