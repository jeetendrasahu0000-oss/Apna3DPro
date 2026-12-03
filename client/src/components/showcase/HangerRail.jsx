import { useEffect, useRef, useState } from 'react';

import styles from './HangerRail.module.css';
import HangingGarment from './HangingGarment.jsx';
import Rod from './Rod.jsx';

const SHOWCASE_TIME = 1900;
const RETURN_TIME = 1000;

export default function HangerRail({ products, onHover, onSelect }) {
  const [active, setActive] = useState(null);

  const activeRef = useRef(null);
  const cellRefs = useRef([]);
  const scrollerRef = useRef(null);
  const timerRef = useRef(null);
  const userInteractingRef = useRef(false);

  useEffect(() => {
    activeRef.current = active;
    onHover(active === null ? null : products[active]);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  // AUTOMATIC SHOWCASE SEQUENCE
  useEffect(() => {
    if (!products || products.length <= 1) return undefined;

    let currentIndex = 0;
    let cancelled = false;

    const centerGarment = (index) => {
      const selectedCell = cellRefs.current[index];
      const scroller = scrollerRef.current;

      if (!selectedCell || !scroller) return;

      const cellCenter =
        selectedCell.offsetLeft + selectedCell.offsetWidth / 2;

      const scrollPosition =
        cellCenter - scroller.clientWidth / 2;

      scroller.scrollTo({
        left: Math.max(0, scrollPosition),
        behavior: 'smooth',
      });
    };

    const showGarment = () => {
      if (cancelled) return;

      if (userInteractingRef.current) {
        timerRef.current = window.setTimeout(
          showGarment,
          500
        );
        return;
      }

      // Stage 1: Selected garment moves forward.
      setActive(currentIndex);
      centerGarment(currentIndex);

      // Stage 2: Keep the front view visible.
      timerRef.current = window.setTimeout(() => {
        if (cancelled) return;

        // Stage 3: Return to original side view.
        setActive(null);

        timerRef.current = window.setTimeout(() => {
          if (cancelled) return;

          // Only after the previous garment returns,
          // move to the next garment.
          currentIndex = (currentIndex + 1) % products.length;

          showGarment();
        }, RETURN_TIME);
      }, SHOWCASE_TIME);
    };

    currentIndex = 0;
    showGarment();

    return () => {
      cancelled = true;
      window.clearTimeout(timerRef.current);
    };
  }, [products]);

  // MOUSE HOVER
  const onPointerMove = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;

    userInteractingRef.current = true;

    const x = e.clientX;
    const cells = cellRefs.current;

    let idx = -1;

    if (
      activeRef.current !== null &&
      cells[activeRef.current]
    ) {
      const r = cells[activeRef.current].getBoundingClientRect();
      const grow = r.width * 0.62;

      if (x >= r.left - grow && x <= r.right + grow) {
        idx = activeRef.current;
      }
    }

    if (idx < 0) {
      idx = cells.findIndex((cell) => {
        if (!cell) return false;

        const r = cell.getBoundingClientRect();

        return x >= r.left && x < r.right;
      });
    }

    setActive(idx < 0 ? null : idx);
  };

  const onPointerLeave = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return;

    userInteractingRef.current = false;
    setActive(null);
  };

  // TOUCH
  const onTouchStart = () => {
    userInteractingRef.current = true;
  };

  const onTouchEnd = () => {
    window.setTimeout(() => {
      userInteractingRef.current = false;
    }, 1200);
  };

  if (!products || products.length === 0) return null;

  return (
    <div className={styles.wrap}>
      <div
        ref={scrollerRef}
        className={styles.scroller}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <div
          className={styles.rail}
          style={{ '--count': products.length }}
        >
          <Rod />

          <ul className={styles.row}>
            {products.map((product, index) => {
              const isActive = index === active;

              const direction =
                active === null || isActive
                  ? 0
                  : index < active
                    ? -1
                    : 1;

              return (
                <li
                  key={product.id}
                  className={`${styles.cell} ${
                    isActive ? styles.activeCell : ''
                  }`}
                  ref={(el) => {
                    cellRefs.current[index] = el;
                  }}
                  style={{
                    zIndex: isActive ? 10 : 2,
                    '--dir': direction,
                    '--distance': Math.abs(
                      index - (active ?? index)
                    ),
                  }}
                >
                  <div className={styles.slider}>
                    <HangingGarment
                      product={product}
                      index={index}
                      active={isActive}
                      onFocusItem={() => setActive(index)}
                      onBlurItem={() => setActive(null)}
                      onSelect={onSelect}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}