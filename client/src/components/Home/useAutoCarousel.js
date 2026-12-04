import { useEffect, useMemo, useRef, useState } from 'react';

const AUTO_SLIDE_MS = 2000; // har 2 second me ek product slide
const RESUME_DELAY_MS = 3000; // user ke touch/scroll ke baad itni der ruk kar dobara chalega
const SCROLL_THROTTLE_MS = 100; // scroll event limit
const RESIZE_DEBOUNCE_MS = 150; // resize ke baad measure
const ARROW_THROTTLE_MS = 450; // arrow spam se bachav

/* ---------- helpers ---------- */

export function debounce(fn, wait) {
  let timer;

  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };

  debounced.cancel = () => clearTimeout(timer);

  return debounced;
}

export function throttle(fn, wait, { trailing = true } = {}) {
  let last = 0;
  let timer = null;

  const throttled = (...args) => {
    const now = Date.now();
    const remaining = wait - (now - last);

    if (remaining <= 0) {
      clearTimeout(timer);
      timer = null;
      last = now;
      fn(...args);
    } else if (trailing && !timer) {
      timer = setTimeout(() => {
        last = Date.now();
        timer = null;
        fn(...args);
      }, remaining);
    }
  };

  throttled.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };

  return throttled;
}

/**
 * Left-right scrolling track + autoplay (har 2s, loop) + arrows.
 *
 * const c = useAutoCarousel({ ready: !loading, count: products.length });
 * <section ref={c.sectionRef} {...c.sectionProps}>
 * <ul ref={c.trackRef} {...c.trackProps}>
 */
export default function useAutoCarousel({ ready, count }) {
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const sectionRef = useRef(null);
  const trackRef = useRef(null);

  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const touchingRef = useRef(false);
  const inViewRef = useRef(true);

  const getStep = () => {
    const track = trackRef.current;
    const firstItem = track?.querySelector('li');

    if (!track || !firstItem) return 0;

    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;

    return firstItem.getBoundingClientRect().width + gap;
  };

  const updateEdges = () => {
    const track = trackRef.current;
    if (!track) return;

    const maxScroll = track.scrollWidth - track.clientWidth;

    setCanPrev(track.scrollLeft > 4);
    setCanNext(track.scrollLeft < maxScroll - 4);
  };

  // User touch/click ke baad autoplay rukta hai, 3s idle ke baad dobara chalta hai (debounce)
  const resumeAutoplay = useMemo(
    () =>
      debounce(() => {
        touchingRef.current = false;
      }, RESUME_DELAY_MS),
    []
  );

  const pauseTemporarily = () => {
    touchingRef.current = true;
    resumeAutoplay();
  };

  // Arrow click throttle
  const slideByArrow = useMemo(
    () =>
      throttle(
        (direction) => {
          const track = trackRef.current;
          if (!track) return;

          track.scrollBy({ left: direction * getStep(), behavior: 'smooth' });
        },
        ARROW_THROTTLE_MS,
        { trailing: false }
      ),
    []
  );

  const handleArrow = (direction) => {
    pauseTemporarily();
    slideByArrow(direction);
  };

  // scroll (throttle) + resize (debounce)
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !ready || count === 0) return undefined;

    const onScroll = throttle(updateEdges, SCROLL_THROTTLE_MS);
    const onResize = debounce(updateEdges, RESIZE_DEBOUNCE_MS);

    updateEdges();

    track.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);

    return () => {
      track.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      onScroll.cancel();
      onResize.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, count]);

  // section screen me hai ya nahi
  useEffect(() => {
    const section = sectionRef.current;

    if (!section || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
      },
      { threshold: 0.2 }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, [ready, count]);

  // autoplay
  useEffect(() => {
    if (!ready || count < 2) return undefined;

    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (reduceMotion) return undefined;

    const timer = setInterval(() => {
      const track = trackRef.current;
      if (!track) return;

      const blocked =
        document.hidden ||
        !inViewRef.current ||
        hoverRef.current ||
        focusRef.current ||
        touchingRef.current;

      if (blocked) return;

      const maxScroll = track.scrollWidth - track.clientWidth;

      if (maxScroll <= 4) return;

      if (track.scrollLeft >= maxScroll - 4) {
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: getStep(), behavior: 'smooth' });
      }
    }, AUTO_SLIDE_MS);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, count]);

  // cleanup
  useEffect(
    () => () => {
      resumeAutoplay.cancel();
      slideByArrow.cancel();
    },
    [resumeAutoplay, slideByArrow]
  );

  const sectionProps = {
    onMouseEnter: () => {
      hoverRef.current = true;
    },
    onMouseLeave: () => {
      hoverRef.current = false;
    },
    onFocus: () => {
      focusRef.current = true;
    },
    onBlur: () => {
      focusRef.current = false;
    },
  };

  const trackProps = {
    onTouchStart: pauseTemporarily,
    onTouchEnd: pauseTemporarily,
    onPointerDown: pauseTemporarily,
    onWheel: (event) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        pauseTemporarily();
      }
    },
  };

  return {
    sectionRef,
    trackRef,
    canPrev,
    canNext,
    handleArrow,
    sectionProps,
    trackProps,
  };
}