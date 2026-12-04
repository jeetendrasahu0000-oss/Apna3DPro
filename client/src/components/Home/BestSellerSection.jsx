import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight, FiChevronLeft, FiChevronRight } from 'react-icons/fi';

import styles from './BestSellerSection.module.css';

const API_URL = import.meta.env.VITE_API_URL.replace(/\/$/, '');

const AUTO_SLIDE_MS = 2000; // har 2 second me ek product slide
const RESUME_DELAY_MS = 3000; // user ke touch/scroll ke baad itni der ruk kar dobara chalega
const SCROLL_THROTTLE_MS = 100; // scroll event ko limit karta hai
const RESIZE_DEBOUNCE_MS = 150; // resize ke baad hi measure karta hai
const ARROW_THROTTLE_MS = 450; // arrow ko baar-baar dabane se bachata hai

/* ---------- small helpers ---------- */

function debounce(fn, wait) {
  let timer;

  const debounced = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };

  debounced.cancel = () => clearTimeout(timer);

  return debounced;
}

function throttle(fn, wait, { trailing = true } = {}) {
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

const getProductImage = (product) => {
  if (product.primaryImage) {
    return typeof product.primaryImage === 'string'
      ? product.primaryImage
      : product.primaryImage.url;
  }

  if (Array.isArray(product.images) && product.images.length) {
    const primary = product.images.find((image) => image.isPrimary);
    return primary?.url || product.images[0]?.url || '';
  }

  const color = product.colors?.find((item) => item.isActive !== false);

  return color?.images?.front || product.image || '';
};

const formatPrice = (price) => {
  return Number(price || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });
};

const BestSellerSection = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const trackRef = useRef(null);
  const sectionRef = useRef(null);

  // autoplay ko rokne ke reasons
  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const touchingRef = useRef(false);
  const inViewRef = useRef(true);

  /* ---------- fetch ---------- */

  useEffect(() => {
    let isMounted = true;

    const fetchBestSellers = async () => {
      try {
        const response = await fetch(`${API_URL}/products/best-sellers`, {
          credentials: 'include',
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load best sellers');
        }

        if (isMounted) {
          setProducts(data.products || []);
        }
      } catch (error) {
        console.error('Best sellers loading failed:', error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchBestSellers();

    return () => {
      isMounted = false;
    };
  }, []);

  /* ---------- carousel helpers ---------- */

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

  // User touch / wheel / click ke baad autoplay thodi der rukta hai (debounce)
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

  // Arrow click throttle: baar-baar click karne par bhi ek hi baar slide hoga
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

  /* ---------- scroll + resize listeners (throttle / debounce) ---------- */

  useEffect(() => {
    const track = trackRef.current;
    if (!track || loading || products.length === 0) return undefined;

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
  }, [loading, products.length]);

  /* ---------- viewport visibility ---------- */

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
  }, []);

  /* ---------- autoplay: har 2 second, loop me ---------- */

  useEffect(() => {
    if (loading || products.length < 2) return undefined;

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
        // end tak pahunch gaye -> wapas shuru se, loop chalta rahe
        track.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        track.scrollBy({ left: getStep(), behavior: 'smooth' });
      }
    }, AUTO_SLIDE_MS);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, products.length]);

  /* ---------- cleanup ---------- */

  useEffect(
    () => () => {
      resumeAutoplay.cancel();
      slideByArrow.cancel();
    },
    [resumeAutoplay, slideByArrow]
  );

  if (!loading && products.length === 0) {
    return null;
  }

  return (
    <section
      ref={sectionRef}
      className={styles.section}
      aria-labelledby="bestseller-heading"
      onMouseEnter={() => {
        hoverRef.current = true;
      }}
      onMouseLeave={() => {
        hoverRef.current = false;
      }}
      onFocus={() => {
        focusRef.current = true;
      }}
      onBlur={() => {
        focusRef.current = false;
      }}
    >
      <div className={styles.container}>
        <div className={styles.heading}>
          <div>
            <h2 id="bestseller-heading">Best sellers</h2>
            <p>The styles our customers order most.</p>
          </div>

          <div className={styles.actions}>
            <div className={styles.arrows}>
              <button
                type="button"
                className={styles.arrow}
                onClick={() => handleArrow(-1)}
                disabled={!canPrev}
                aria-label="Previous products"
              >
                <FiChevronLeft aria-hidden="true" />
              </button>

              <button
                type="button"
                className={styles.arrow}
                onClick={() => handleArrow(1)}
                disabled={!canNext}
                aria-label="Next products"
              >
                <FiChevronRight aria-hidden="true" />
              </button>
            </div>

            <Link to="/shop" className={styles.viewAll}>
              View all
              <FiArrowUpRight
                aria-hidden="true"
                className={styles.viewAllIcon}
              />
            </Link>
          </div>
        </div>

        {loading ? (
          <ul className={styles.track} aria-hidden="true">
            {[1, 2, 3, 4].map((item) => (
              <li className={styles.slide} key={item}>
                <div className={styles.skeletonImage} />
                <div className={styles.skeletonShort} />
                <div className={styles.skeletonLine} />
              </li>
            ))}
          </ul>
        ) : (
          <ul
            ref={trackRef}
            className={styles.track}
            onTouchStart={pauseTemporarily}
            onTouchEnd={pauseTemporarily}
            onPointerDown={pauseTemporarily}
            onWheel={(event) => {
              if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
                pauseTemporarily();
              }
            }}
          >
            {products.map((product) => {
              const image = getProductImage(product);
              const title = product.title || product.name;
              const price = Number(
                product.pricePerPiece ?? product.price ?? 0
              );
              const discountPrice = Number(product.discountPrice || 0);

              const hasDiscount =
                price > 0 && discountPrice > 0 && discountPrice < price;

              const finalPrice = hasDiscount ? discountPrice : price;

              const discountPercentage = hasDiscount
                ? Math.round(((price - discountPrice) / price) * 100)
                : 0;

              const category =
                product.category?.name || product.category || '';

              return (
                <li className={styles.slide} key={product._id}>
                  <Link
                    to={`/product/${product.slug}`}
                    className={styles.productCard}
                    draggable="false"
                  >
                    <div className={styles.imageWrapper}>
                      {image ? (
                        <img
                          src={image}
                          alt={title}
                          loading="lazy"
                          draggable="false"
                          className={styles.productImage}
                        />
                      ) : (
                        <div className={styles.imageFallback}>
                          Apna Mens Wear
                        </div>
                      )}

                      {hasDiscount && (
                        <span className={styles.discountBadge}>
                          {discountPercentage}% off
                        </span>
                      )}
                    </div>

                    <div className={styles.productInfo}>
                      {(category || product.fabric) && (
                        <span className={styles.meta}>
                          {[category, product.fabric]
                            .filter(Boolean)
                            .join(' / ')}
                        </span>
                      )}

                      <h3>{title}</h3>

                      <div className={styles.priceRow}>
                        <strong>{formatPrice(finalPrice)}</strong>

                        {hasDiscount && <del>{formatPrice(price)}</del>}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};

export default BestSellerSection;