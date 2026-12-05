import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';

import styles from './CategoryCircles.module.css';

const API_URL = import.meta.env.VITE_API_URL.replace(/\/$/, '');

const BATCH_SIZE = 5;
const IMAGE_GAP_MS = 350;
const AUTO_SLIDE_INTERVAL = 3500;
const CLICK_THROTTLE = 650;
const SWIPE_THRESHOLD = 45;

/* ---------- NETWORK SETTINGS ---------- */

const getNetworkSettings = () => {
  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection;

  const type = connection?.effectiveType || '4g';
  const saveData = Boolean(connection?.saveData);

  if (saveData || type === 'slow-2g' || type === '2g') {
    return {
      imageDelay: 1000,
      autoSlide: 8000,
    };
  }

  if (type === '3g') {
    return {
      imageDelay: 600,
      autoSlide: 5500,
    };
  }

  return {
    imageDelay: 300,
    autoSlide: AUTO_SLIDE_INTERVAL,
  };
};

/* ---------- HELPERS ---------- */

const getCategoryId = (category) =>
  category._id || category.slug;

const getCategoryImage = (category) =>
  typeof category.image === 'string'
    ? category.image
    : category.image?.url || '';

/* ---------- SKELETON ---------- */

function CategorySkeleton() {
  return (
    <div className={styles.stage} aria-label="Loading categories">
      {[0, 1, 2, 3, 4].map((item) => {
        const offset = item - 2;

        return (
          <div
            key={item}
            className={`${styles.card} ${styles.skeletonCard}`}
            style={{
              '--offset': offset,
              '--depth': Math.abs(offset),
            }}
          >
            <div className={styles.skeletonImage} />
            <div className={styles.skeletonTitle} />
          </div>
        );
      })}
    </div>
  );
}

/* ---------- COMPONENT ---------- */

export default function CategoryCircles() {
  const [allCategories, setAllCategories] = useState([]);
  const [categories, setCategories] = useState([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [networkSettings, setNetworkSettings] = useState(
    getNetworkSettings
  );

  const [loadedImages, setLoadedImages] = useState({});
  const [failedImages, setFailedImages] = useState({});

  const lastClickRef = useRef(0);
  const imageQueueRef = useRef([]);
  const imageLoadingRef = useRef(false);
  const imageTimerRef = useRef(null);

  const touchStartRef = useRef(null);
  const mountedRef = useRef(true);
  const loadMoreRef = useRef(false);

  /* ---------- NETWORK DETECTION ---------- */

  useEffect(() => {
    const connection =
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection;

    if (!connection) return undefined;

    const updateNetwork = () => {
      setNetworkSettings(getNetworkSettings());
    };

    connection.addEventListener('change', updateNetwork);

    return () => {
      connection.removeEventListener('change', updateNetwork);
    };
  }, []);

  /* ---------- FETCH CATEGORY LIST ---------- */

  useEffect(() => {
    const controller = new AbortController();

    const fetchCategories = async () => {
      try {
        const response = await fetch(`${API_URL}/categories`, {
          method: 'GET',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(
            `Category request failed: ${response.status}`
          );
        }

        const data = await response.json();

        const list = Array.isArray(data.categories)
          ? data.categories
          : Array.isArray(data.data)
            ? data.data
            : [];

        const activeCategories = list.filter(
          (item) => item.isActive !== false
        );

        if (controller.signal.aborted) return;

        setAllCategories(activeCategories);

        // First batch: only 5 categories.
        const firstBatch = activeCategories.slice(0, BATCH_SIZE);

        setCategories(firstBatch);
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('Category loading error:', error);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchCategories();

    return () => controller.abort();
  }, []);

  /* ---------- LOAD NEXT 5 CATEGORIES ---------- */

  const loadMoreCategories = useCallback(() => {
    if (loadMoreRef.current) return;

    if (categories.length >= allCategories.length) {
      return;
    }

    loadMoreRef.current = true;
    setLoadingMore(true);

    // Small delay prevents repeated rapid state updates.
    window.setTimeout(() => {
      if (!mountedRef.current) return;

      setCategories((previous) => {
        const nextBatch = allCategories.slice(
          previous.length,
          previous.length + BATCH_SIZE
        );

        return [...previous, ...nextBatch];
      });

      setLoadingMore(false);
      loadMoreRef.current = false;
    }, 250);
  }, [allCategories, categories.length]);

  /* ---------- AUTO LOAD NEAR END ---------- */

  useEffect(() => {
    if (!categories.length) return;

    const nearEnd = activeIndex >= categories.length - 2;

    if (
      nearEnd &&
      categories.length < allCategories.length
    ) {
      loadMoreCategories();
    }
  }, [
    activeIndex,
    categories.length,
    allCategories.length,
    loadMoreCategories,
  ]);

  /* ---------- SEQUENTIAL IMAGE LOADING ---------- */

  useEffect(() => {
    if (!categories.length) return undefined;

    let cancelled = false;

    const queue = categories
      .filter((category) => {
        const id = getCategoryId(category);

        return (
          !loadedImages[id] &&
          !failedImages[id] &&
          !imageQueueRef.current.some((item) => item.id === id)
        );
      })
      .map((category) => ({
        id: getCategoryId(category),
        url: getCategoryImage(category),
      }));

    imageQueueRef.current.push(...queue);

    const processNextImage = () => {
      if (cancelled || imageLoadingRef.current) return;

      const next = imageQueueRef.current.shift();

      if (!next) return;

      const { id, url } = next;

      if (!url) {
        setFailedImages((previous) => ({
          ...previous,
          [id]: true,
        }));

        imageTimerRef.current = window.setTimeout(
          processNextImage,
          networkSettings.imageDelay
        );

        return;
      }

      imageLoadingRef.current = true;

      const image = new Image();
      image.decoding = 'async';

      const finish = (success) => {
        if (cancelled || !mountedRef.current) return;

        imageLoadingRef.current = false;

        if (success) {
          setLoadedImages((previous) => ({
            ...previous,
            [id]: true,
          }));
        } else {
          setFailedImages((previous) => ({
            ...previous,
            [id]: true,
          }));
        }

        imageTimerRef.current = window.setTimeout(
          processNextImage,
          networkSettings.imageDelay
        );
      };

      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      image.src = url;
    };

    processNextImage();

    return () => {
      cancelled = true;
    };
  }, [
    categories,
    networkSettings.imageDelay,
    loadedImages,
    failedImages,
  ]);

  /* ---------- NAVIGATION THROTTLE ---------- */

  const changeCategory = useCallback(
    (nextIndex) => {
      const now = Date.now();

      if (now - lastClickRef.current < CLICK_THROTTLE) {
        return;
      }

      lastClickRef.current = now;

      if (nextIndex < 0) {
        setActiveIndex(0);
        return;
      }

      if (nextIndex >= categories.length) {
        if (categories.length < allCategories.length) {
          loadMoreCategories();
        }

        return;
      }

      setActiveIndex(nextIndex);
    },
    [
      categories.length,
      allCategories.length,
      loadMoreCategories,
    ]
  );

  /* ---------- SWIPE SUPPORT ---------- */

  const handleTouchStart = (event) => {
    touchStartRef.current = event.touches[0].clientX;
  };

  const handleTouchEnd = (event) => {
    if (touchStartRef.current === null) return;

    const endX = event.changedTouches[0].clientX;
    const difference = touchStartRef.current - endX;

    touchStartRef.current = null;

    if (Math.abs(difference) < SWIPE_THRESHOLD) return;

    if (difference > 0) {
      changeCategory(activeIndex + 1);
    } else {
      changeCategory(activeIndex - 1);
    }
  };

  /* ---------- AUTO SLIDE ---------- */

  useEffect(() => {
    if (categories.length <= 1) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((previous) => {
        const next = previous + 1;

        if (
          next >= categories.length &&
          categories.length < allCategories.length
        ) {
          return previous;
        }

        if (
          next >= categories.length &&
          categories.length === allCategories.length
        ) {
          return 0;
        }

        return next;
      });
    }, networkSettings.autoSlide);

    return () => window.clearInterval(timer);
  }, [
    categories.length,
    allCategories.length,
    networkSettings.autoSlide,
  ]);

  /* ---------- VISIBLE CATEGORIES ---------- */

  const getVisibleCategories = () => {
    if (!categories.length) return [];

    const range = Math.min(
      2,
      Math.floor((categories.length - 1) / 2)
    );

    const visible = [];

    for (let offset = -range; offset <= range; offset++) {
      const index =
        (activeIndex + offset + categories.length) %
        categories.length;

      visible.push({
        category: categories[index],
        offset,
      });
    }

    return visible;
  };

  /* ---------- CLEANUP ---------- */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      window.clearTimeout(imageTimerRef.current);
      imageQueueRef.current = [];
    };
  }, []);

  /* ---------- EMPTY STATE ---------- */

  if (!loading && categories.length === 0) {
    return null;
  }

  /* ---------- RENDER ---------- */

  return (
    <section className={styles.section}>
      <div className={styles.container}>
        <div className={styles.heading}>
          <div>
            <span className={styles.eyebrow}>
              APNA COLLECTION
            </span>

            <h2>Shop by category</h2>

            <p>Find your style. Explore our collection.</p>
          </div>

          <Link to="/shop" className={styles.viewAll}>
            View all
            <FiArrowUpRight />
          </Link>
        </div>

        <div className={styles.carousel}>
          {loading ? (
            <CategorySkeleton />
          ) : (
            <div
              className={styles.stage}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {getVisibleCategories().map(
                ({ category, offset }) => {
                  const id = getCategoryId(category);

                  const isCenter = offset === 0;
                  const imageLoaded = Boolean(loadedImages[id]);
                  const imageFailed = Boolean(failedImages[id]);

                  return (
                    <div
                      key={id}
                      className={`
                        ${styles.card}
                        ${isCenter ? styles.activeCard : ''}
                        ${Math.abs(offset) === 1 ? styles.sideCard : ''}
                        ${Math.abs(offset) === 2 ? styles.farCard : ''}
                      `}
                      style={{
                        '--offset': offset,
                        '--depth': Math.abs(offset),
                      }}
                    >
                      <Link
                        to={`/shop?cat=${encodeURIComponent(category.slug)}`}
                        className={styles.cardLink}
                        tabIndex={isCenter ? 0 : -1}
                      >
                        <div className={styles.imageStage}>
                          <div className={styles.imageGlow} />

                          {!imageLoaded && (
                            <div className={styles.imageSkeleton} />
                          )}

                          {imageLoaded ? (
                            <img
                              src={getCategoryImage(category)}
                              alt={category.name}
                              className={`${styles.categoryImage} ${styles.imageVisible}`}
                              loading="eager"
                              decoding="async"
                              draggable="false"
                            />
                          ) : imageFailed ? (
                            <div className={styles.placeholder}>
                              {category.name?.charAt(0) || 'A'}
                            </div>
                          ) : null}
                        </div>

                        <div
                          className={`
                            ${styles.categoryInfo}
                            ${isCenter ? styles.activeInfo : ''}
                          `}
                        >
                          <h3>{category.name}</h3>

                          <span className={styles.arrow}>
                            <FiArrowUpRight />
                          </span>
                        </div>
                      </Link>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </div>

        {!loading && categories.length > 1 && (
          <div className={styles.indicators}>
            {categories.map((category, index) => (
              <button
                key={getCategoryId(category)}
                type="button"
                aria-label={`Show ${category.name}`}
                aria-current={
                  index === activeIndex ? 'true' : undefined
                }
                className={`
                  ${styles.indicator}
                  ${
                    index === activeIndex
                      ? styles.activeIndicator
                      : ''
                  }
                `}
                onClick={() => changeCategory(index)}
              />
            ))}
          </div>
        )}

        {loadingMore && (
          <span className={styles.loading} aria-live="polite">
            Loading more categories...
          </span>
        )}
      </div>
    </section>
  );
}