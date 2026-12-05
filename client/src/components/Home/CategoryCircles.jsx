import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';

import styles from './CategoryCircles.module.css';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const MAX_CATEGORIES = 5;
const AUTO_SLIDE_INTERVAL = 3500;
const CLICK_THROTTLE = 650;

// Network settings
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
      maxImages: 1,
    };
  }

  if (type === '3g') {
    return {
      imageDelay: 600,
      autoSlide: 5500,
      maxImages: 3,
    };
  }

  return {
    imageDelay: 300,
    autoSlide: AUTO_SLIDE_INTERVAL,
    maxImages: 5,
  };
};

// SKELETON COMPONENT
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

export default function CategoryCircles() {
  const [categories, setCategories] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const [networkSettings, setNetworkSettings] = useState(
    getNetworkSettings
  );

  const [loadedImages, setLoadedImages] = useState({});
  const [imageSources, setImageSources] = useState({});

  const lastClickRef = useRef(0);

  // --------------------------------
  // NETWORK DETECTION
  // --------------------------------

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

  // --------------------------------
  // LOAD FIRST 5 CATEGORIES
  // --------------------------------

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
          throw new Error(`Category request failed: ${response.status}`);
        }

        const data = await response.json();

        const list = Array.isArray(data.categories)
          ? data.categories
          : Array.isArray(data.data)
            ? data.data
            : [];

        const firstFive = list
          .filter((item) => item.isActive !== false)
          .slice(0, MAX_CATEGORIES);

        if (!controller.signal.aborted) {
          setCategories(firstFive);
        }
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

  // --------------------------------
  // STAGGERED IMAGE LOADING
  // --------------------------------

  useEffect(() => {
    if (!categories.length) return undefined;

    let cancelled = false;
    const timers = [];

    setImageSources({});
    setLoadedImages({});

    categories.forEach((category, index) => {
      const image =
        typeof category.image === 'string'
          ? category.image
          : category.image?.url || '';

      if (!image) return;

      const delay = index * networkSettings.imageDelay;

      const timer = window.setTimeout(() => {
        if (!cancelled) {
          setImageSources((previous) => ({
            ...previous,
            [category._id || category.slug]: image,
          }));
        }
      }, delay);

      timers.push(timer);
    });

    return () => {
      cancelled = true;
      timers.forEach(window.clearTimeout);
    };
  }, [categories, networkSettings.imageDelay]);

  // --------------------------------
  // THROTTLED NAVIGATION
  // --------------------------------

  const changeCategory = useCallback(
    (nextIndex) => {
      const now = Date.now();

      if (now - lastClickRef.current < CLICK_THROTTLE) {
        return;
      }

      lastClickRef.current = now;

      setActiveIndex(nextIndex);
    },
    []
  );

  // --------------------------------
  // AUTO SLIDE
  // --------------------------------

  useEffect(() => {
    if (categories.length <= 1) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((previous) => (
        previous + 1
      ) % categories.length);
    }, networkSettings.autoSlide);

    return () => window.clearInterval(timer);
  }, [categories.length, networkSettings.autoSlide]);

  // --------------------------------
  // VISIBLE CATEGORIES
  // --------------------------------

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

  // --------------------------------
  // EMPTY STATE
  // --------------------------------

  if (!loading && categories.length === 0) {
    return null;
  }

  // --------------------------------
  // RENDER
  // --------------------------------

  return (
    <section className={styles.section}>
      <div className={styles.container}>

        {/* HEADING */}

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

        {/* CAROUSEL */}

        <div className={styles.carousel}>
          {loading ? (
            <CategorySkeleton />
          ) : (
            <div className={styles.stage}>
              {getVisibleCategories().map(
                ({ category, offset }) => {
                  const id = category._id || category.slug;
                  const image = imageSources[id];

                  const isCenter = offset === 0;
                  const imageLoaded = Boolean(loadedImages[id]);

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

                          {/* IMAGE SKELETON */}

                          {!imageLoaded && (
                            <div className={styles.imageSkeleton} />
                          )}

                          {image ? (
                            <img
                              src={image}
                              alt={category.name}
                              className={`${styles.categoryImage} ${
                                imageLoaded ? styles.imageVisible : ''
                              }`}
                              loading={isCenter ? 'eager' : 'lazy'}
                              fetchPriority={isCenter ? 'high' : 'low'}
                              decoding="async"
                              draggable="false"
                              onLoad={() => {
                                setLoadedImages((previous) => ({
                                  ...previous,
                                  [id]: true,
                                }));
                              }}
                              onError={() => {
                                setLoadedImages((previous) => ({
                                  ...previous,
                                  [id]: false,
                                }));
                              }}
                            />
                          ) : (
                            !imageLoaded && (
                              <div className={styles.placeholder}>
                                {category.name?.charAt(0) || 'A'}
                              </div>
                            )
                          )}
                        </div>

                        <div
                          className={`${styles.categoryInfo} ${
                            isCenter ? styles.activeInfo : ''
                          }`}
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

        {/* INDICATORS */}

        {!loading && categories.length > 1 && (
          <div className={styles.indicators}>
            {categories.map((category, index) => (
              <button
                key={category._id || category.slug}
                type="button"
                aria-label={`Show ${category.name}`}
                aria-current={
                  index === activeIndex ? 'true' : undefined
                }
                className={`${styles.indicator} ${
                  index === activeIndex
                    ? styles.activeIndicator
                    : ''
                }`}
                onClick={() => changeCategory(index)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}