import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Link } from 'react-router-dom';

import {
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';

import ProductCardActions from '../ProductCardActions/ProductCardActions.jsx';

import styles from './BestSellerSection.module.css';

const API_URL = import.meta.env.VITE_API_URL.replace(/\/$/, '');

const PAGE_SIZE = 3;
const IMAGE_GAP_MS = 350;

const AUTO_SLIDE_MS = 4000;
const RESUME_DELAY_MS = 3000;
const SCROLL_THROTTLE_MS = 100;
const RESIZE_DEBOUNCE_MS = 150;
const ARROW_THROTTLE_MS = 450;

/* ---------- Debounce ---------- */

function debounce(fn, wait) {
  let timer;

  const debounced = (...args) => {
    clearTimeout(timer);

    timer = setTimeout(() => fn(...args), wait);
  };

  debounced.cancel = () => clearTimeout(timer);

  return debounced;
}

/* ---------- Throttle ---------- */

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

/* ---------- Product Image ---------- */

const getProductImage = (product) => {
  if (product.primaryImage) {
    return typeof product.primaryImage === 'string'
      ? product.primaryImage
      : product.primaryImage.url || '';
  }

  if (Array.isArray(product.images) && product.images.length) {
    const primary = product.images.find(
      (image) => image.isPrimary
    );

    return primary?.url || product.images[0]?.url || '';
  }

  const color = product.colors?.find(
    (item) => item.isActive !== false
  );

  return color?.images?.front || product.image || '';
};

/* ---------- Price Format ---------- */

const formatPrice = (price) =>
  Number(price || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

/* ---------- Skeleton ---------- */

const ProductSkeleton = () => (
  <li className={styles.slide} aria-hidden="true">
    <div className={styles.skeletonImage} />
    <div className={styles.skeletonShort} />
    <div className={styles.skeletonLine} />
  </li>
);

/* ---------- Component ---------- */

const BestSellerSection = () => {
  const [products, setProducts] = useState([]);

  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [loadedImages, setLoadedImages] = useState({});
  const [failedImages, setFailedImages] = useState({});

  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const trackRef = useRef(null);
  const sectionRef = useRef(null);

  const pageRef = useRef(1);
  const requestRef = useRef(false);
  const mountedRef = useRef(true);

  const imageQueueRef = useRef([]);
  const imageLoadingRef = useRef(false);
  const imageTimerRef = useRef(null);

  const hoverRef = useRef(false);
  const focusRef = useRef(false);
  const touchingRef = useRef(false);
  const inViewRef = useRef(true);

  /* ---------- Sequential Image Queue ---------- */

  const processImageQueue = useCallback(() => {
    if (imageLoadingRef.current) return;

    const next = imageQueueRef.current.shift();

    if (!next) return;

    const { id, url } = next;

    if (!url) {
      setFailedImages((prev) => ({
        ...prev,
        [id]: true,
      }));

      imageTimerRef.current = setTimeout(
        processImageQueue,
        IMAGE_GAP_MS
      );

      return;
    }

    imageLoadingRef.current = true;

    const image = new Image();

    image.decoding = 'async';

    const finish = (success) => {
      if (!mountedRef.current) return;

      imageLoadingRef.current = false;

      if (success) {
        setLoadedImages((prev) => ({
          ...prev,
          [id]: true,
        }));
      } else {
        setFailedImages((prev) => ({
          ...prev,
          [id]: true,
        }));
      }

      imageTimerRef.current = setTimeout(
        processImageQueue,
        IMAGE_GAP_MS
      );
    };

    image.onload = () => finish(true);
    image.onerror = () => finish(false);

    image.src = url;
  }, []);

  /* ---------- Add Images To Queue ---------- */

  useEffect(() => {
    const queuedIds = new Set(
      imageQueueRef.current.map((item) => item.id)
    );

    products.forEach((product) => {
      const id = product._id;

      if (
        loadedImages[id] ||
        failedImages[id] ||
        queuedIds.has(id)
      ) {
        return;
      }

      imageQueueRef.current.push({
        id,
        url: getProductImage(product),
      });
    });

    processImageQueue();
  }, [
    products,
    loadedImages,
    failedImages,
    processImageQueue,
  ]);

  /* ---------- Fetch Products ---------- */

  const fetchProducts = useCallback(
    async (page) => {
      if (requestRef.current || !hasMore) return;

      requestRef.current = true;

      if (page === 1) {
        setInitialLoading(true);
      } else {
        setLoadingMore(true);
      }

      try {
        const response = await fetch(
          `${API_URL}/products?bestSeller=true&page=${page}&limit=${PAGE_SIZE}`,
          {
            credentials: 'include',
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || 'Unable to load best sellers'
          );
        }

        const incomingProducts = data.products || [];

        setProducts((previous) => {
          const existingIds = new Set(
            previous.map((product) => product._id)
          );

          const uniqueProducts = incomingProducts.filter(
            (product) => !existingIds.has(product._id)
          );

          return [...previous, ...uniqueProducts];
        });

        pageRef.current = page;

        if (incomingProducts.length < PAGE_SIZE) {
          setHasMore(false);
        }
      } catch (error) {
        console.error(
          'Best sellers loading failed:',
          error
        );
      } finally {
        requestRef.current = false;
        setInitialLoading(false);
        setLoadingMore(false);
      }
    },
    [hasMore]
  );

  /* ---------- Initial Fetch ---------- */

  useEffect(() => {
    mountedRef.current = true;

    fetchProducts(1);

    return () => {
      mountedRef.current = false;

      clearTimeout(imageTimerRef.current);

      imageQueueRef.current = [];
    };
  }, []);

  /* ---------- Load More Products ---------- */

  const loadMoreProducts = useCallback(() => {
    if (
      requestRef.current ||
      loadingMore ||
      initialLoading ||
      !hasMore
    ) {
      return;
    }

    const nextPage = pageRef.current + 1;

    fetchProducts(nextPage);
  }, [
    fetchProducts,
    hasMore,
    loadingMore,
    initialLoading,
  ]);

  /* ---------- Carousel Helpers ---------- */

  const getStep = () => {
    const track = trackRef.current;

    const firstItem = track?.querySelector('li');

    if (!track || !firstItem) return 0;

    const gap =
      parseFloat(getComputedStyle(track).columnGap) || 0;

    return firstItem.getBoundingClientRect().width + gap;
  };

  const updateEdges = () => {
    const track = trackRef.current;

    if (!track) return;

    const maxScroll =
      track.scrollWidth - track.clientWidth;

    setCanPrev(track.scrollLeft > 4);

    setCanNext(
      hasMore || track.scrollLeft < maxScroll - 4
    );
  };

  /* ---------- Scroll Handler ---------- */

  const handleScroll = useMemo(
    () =>
      throttle(() => {
        const track = trackRef.current;

        if (!track) return;

        updateEdges();

        const remaining =
          track.scrollWidth -
          track.scrollLeft -
          track.clientWidth;

        if (remaining < track.clientWidth * 1.5) {
          loadMoreProducts();
        }
      }, SCROLL_THROTTLE_MS),
    [loadMoreProducts]
  );

  /* ---------- Pause / Resume Autoplay ---------- */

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

  /* ---------- Arrow Throttle ---------- */

  const slideByArrow = useMemo(
    () =>
      throttle(
        (direction) => {
          const track = trackRef.current;

          if (!track) return;

          track.scrollBy({
            left: direction * getStep(),
            behavior: 'smooth',
          });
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

  /* ---------- Scroll / Resize Listeners ---------- */

  useEffect(() => {
    const track = trackRef.current;

    if (!track || initialLoading) {
      return undefined;
    }

    const onResize = debounce(
      updateEdges,
      RESIZE_DEBOUNCE_MS
    );

    updateEdges();

    track.addEventListener('scroll', handleScroll, {
      passive: true,
    });

    window.addEventListener('resize', onResize);

    return () => {
      track.removeEventListener('scroll', handleScroll);

      window.removeEventListener('resize', onResize);

      onResize.cancel();

      handleScroll.cancel();
    };
  }, [
    initialLoading,
    handleScroll,
    products.length,
  ]);

  /* ---------- Viewport Visibility ---------- */

  useEffect(() => {
    const section = sectionRef.current;

    if (
      !section ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
      },
      {
        threshold: 0.2,
      }
    );

    observer.observe(section);

    return () => observer.disconnect();
  }, []);

  /* ---------- Autoplay ---------- */

  useEffect(() => {
    if (initialLoading || products.length < 2) {
      return undefined;
    }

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

      const maxScroll =
        track.scrollWidth - track.clientWidth;

      if (maxScroll <= 4) return;

      if (track.scrollLeft >= maxScroll - 4) {
        if (hasMore) {
          loadMoreProducts();
        } else {
          track.scrollTo({
            left: 0,
            behavior: 'smooth',
          });
        }
      } else {
        track.scrollBy({
          left: getStep(),
          behavior: 'smooth',
        });
      }
    }, AUTO_SLIDE_MS);

    return () => clearInterval(timer);
  }, [
    initialLoading,
    products.length,
    hasMore,
    loadMoreProducts,
  ]);

  /* ---------- Cleanup ---------- */

  useEffect(
    () => () => {
      resumeAutoplay.cancel();

      slideByArrow.cancel();

      handleScroll.cancel();
    },
    [
      resumeAutoplay,
      slideByArrow,
      handleScroll,
    ]
  );

  /* ---------- Empty State ---------- */

  if (!initialLoading && products.length === 0) {
    return null;
  }

  /* ---------- Render ---------- */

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

        {/* ---------- Heading ---------- */}

        <div className={styles.heading}>
          <div>
            <h2 id="bestseller-heading">
              Best sellers
            </h2>

            <p>
              The styles our customers order most.
            </p>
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

            <Link
              to="/shop?bestSeller=true"
              className={styles.viewAll}
            >
              View all

              <FiArrowUpRight
                aria-hidden="true"
                className={styles.viewAllIcon}
              />
            </Link>
          </div>
        </div>

        {/* ---------- Products Carousel ---------- */}

        <ul
          ref={trackRef}
          className={styles.track}
          aria-busy={initialLoading || loadingMore}
          onTouchStart={pauseTemporarily}
          onTouchEnd={pauseTemporarily}
          onPointerDown={pauseTemporarily}
          onWheel={(event) => {
            if (
              Math.abs(event.deltaX) >
              Math.abs(event.deltaY)
            ) {
              pauseTemporarily();
            }
          }}
        >

          {/* ---------- Skeleton Loading ---------- */}

          {initialLoading
            ? [1, 2, 3].map((item) => (
                <ProductSkeleton key={item} />
              ))

            : products.map((product) => {
                const image = getProductImage(product);

                const title =
                  product.title || product.name;

                const price = Number(
                  product.pricePerPiece ??
                    product.price ??
                    0
                );

                const discountPrice = Number(
                  product.discountPrice || 0
                );

                const hasDiscount =
                  price > 0 &&
                  discountPrice > 0 &&
                  discountPrice < price;

                const finalPrice = hasDiscount
                  ? discountPrice
                  : price;

                const discountPercentage = hasDiscount
                  ? Math.round(
                      ((price - discountPrice) / price) *
                        100
                    )
                  : 0;

                const category =
                  product.category?.name ||
                  product.category ||
                  '';

                const imageLoaded =
                  loadedImages[product._id];

                const imageFailed =
                  failedImages[product._id];

                return (
                  <li
                    className={styles.slide}
                    key={product._id}
                  >

                    {/* Product Card */}

                    <div className={styles.productCard}>

                      {/* Product Details Link */}

                      <Link
                        to={`/product/${product.slug}`}
                        className={styles.productLink}
                        draggable="false"
                      >
                        <div className={styles.imageWrapper}>

                          {!imageLoaded && !imageFailed && (
                            <div
                              className={styles.skeletonImage}
                            />
                          )}

                          {image &&
                          imageLoaded &&
                          !imageFailed ? (
                            <img
                              src={image}
                              alt={title}
                              loading="eager"
                              decoding="async"
                              draggable="false"
                              className={styles.productImage}
                            />
                          ) : imageFailed || !image ? (
                            <div
                              className={styles.imageFallback}
                            >
                              Apna Mens Wear
                            </div>
                          ) : null}

                          {hasDiscount && (
                            <span
                              className={styles.discountBadge}
                            >
                              {discountPercentage}% off
                            </span>
                          )}

                        </div>

                        {/* Product Information */}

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
                            <strong>
                              {formatPrice(finalPrice)}
                            </strong>

                            {hasDiscount && (
                              <del>
                                {formatPrice(price)}
                              </del>
                            )}
                          </div>

                        </div>
                      </Link>

                      {/* ---------- Wishlist + Cart Buttons ---------- */}

                      <ProductCardActions
                        product={product}
                      />

                    </div>
                  </li>
                );
              })}

          {/* ---------- Load More Skeleton ---------- */}

          {loadingMore &&
            [1, 2, 3].map((item) => (
              <ProductSkeleton key={`more-${item}`} />
            ))}

        </ul>
      </div>
    </section>
  );
};

export default BestSellerSection;