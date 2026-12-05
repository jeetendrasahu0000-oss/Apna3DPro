import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiArrowUpRight,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';

import { api } from '../../api/client.js';
import styles from './PromotionalBanners.module.css';

const AUTO_SLIDE_MS = 5000;
const SWIPE_DISTANCE = 40;
const PAGE_SIZE = 1;
const REQUEST_THROTTLE_MS = 700;

const getNetworkSettings = () => {
  const connection =
    navigator.connection ||
    navigator.mozConnection ||
    navigator.webkitConnection;

  const effectiveType = connection?.effectiveType || '4g';
  const saveData = connection?.saveData || false;

  if (saveData || ['slow-2g', '2g'].includes(effectiveType)) {
    return {
      requestDelay: 2500,
      autoSlide: 8000,
    };
  }

  if (effectiveType === '3g') {
    return {
      requestDelay: 1400,
      autoSlide: 6500,
    };
  }

  return {
    requestDelay: REQUEST_THROTTLE_MS,
    autoSlide: AUTO_SLIDE_MS,
  };
};

export default function PromotionalBanners() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [textKey, setTextKey] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);

  const touchStartX = useRef(null);
  const pageRef = useRef(1);
  const hasMoreRef = useRef(true);
  const requestRef = useRef(false);
  const mountedRef = useRef(true);
  const timerRef = useRef(null);
  const bannersRef = useRef([]);

  const networkSettings = useRef(getNetworkSettings());

  useEffect(() => {
    bannersRef.current = banners;
  }, [banners]);

  // LOAD NEXT BANNER - ONE API REQUEST AT A TIME
  const loadNextBanner = useCallback(async () => {
    if (
      requestRef.current ||
      !hasMoreRef.current
    ) {
      return;
    }

    requestRef.current = true;

    if (bannersRef.current.length > 0) {
      setLoadingMore(true);
    }

    try {
      const response = await api(
        `/banners?placement=home-promo&page=${pageRef.current}&limit=${PAGE_SIZE}`
      );

      if (!mountedRef.current) return;

      const newBanners = Array.isArray(response?.banners)
        ? response.banners
        : [];

      if (newBanners.length === 0) {
        hasMoreRef.current = false;
        return;
      }

      setBanners((previous) => {
        const existingIds = new Set(
          previous.map((banner) => banner._id)
        );

        const uniqueBanners = newBanners.filter(
          (banner) => !existingIds.has(banner._id)
        );

        const updated = [...previous, ...uniqueBanners];

        bannersRef.current = updated;

        return updated;
      });

      pageRef.current += 1;

      // Backend should return hasMore for reliable pagination.
      if (
        response?.hasMore === false ||
        newBanners.length < PAGE_SIZE
      ) {
        hasMoreRef.current = false;
      }
    } catch (error) {
      console.error('Promotional banner load failed:', error);
    } finally {
      requestRef.current = false;

      if (mountedRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  // INITIAL BANNER
  useEffect(() => {
    mountedRef.current = true;

    loadNextBanner();

    return () => {
      mountedRef.current = false;

      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [loadNextBanner]);

  // PROGRESSIVELY LOAD NEXT BANNER
  useEffect(() => {
    if (!banners.length || !hasMoreRef.current) return;

    const delay = networkSettings.current.requestDelay;

    timerRef.current = window.setTimeout(() => {
      loadNextBanner();
    }, delay);

    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [banners.length, loadNextBanner]);

  // CHANGE BANNER
  const changeBanner = (nextIndex) => {
    if (nextIndex < 0 || nextIndex >= banners.length) return;

    setActiveIndex(nextIndex);
    setTextKey((key) => key + 1);
  };

  // NEXT
  const goNext = () => {
    if (banners.length <= 1) return;

    setActiveIndex((current) => {
      const next = (current + 1) % banners.length;

      return next;
    });

    setTextKey((key) => key + 1);
  };

  // PREVIOUS
  const goPrevious = () => {
    if (banners.length <= 1) return;

    setActiveIndex((current) => (
      current - 1 + banners.length
    ) % banners.length);

    setTextKey((key) => key + 1);
  };

  // AUTO SLIDE
  useEffect(() => {
    if (banners.length <= 1 || paused) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        const next = current + 1;

        if (next >= banners.length) {
          return 0;
        }

        return next;
      });

      setTextKey((key) => key + 1);
    }, networkSettings.current.autoSlide);

    return () => window.clearInterval(timer);
  }, [banners.length, paused]);

  // TOUCH START
  const handleTouchStart = (event) => {
    touchStartX.current = event.touches[0].clientX;
    setPaused(true);
  };

  // TOUCH END
  const handleTouchEnd = (event) => {
    if (touchStartX.current !== null && banners.length > 1) {
      const delta =
        event.changedTouches[0].clientX - touchStartX.current;

      if (Math.abs(delta) > SWIPE_DISTANCE) {
        if (delta < 0) {
          goNext();
        } else {
          goPrevious();
        }
      }
    }

    touchStartX.current = null;
    setPaused(false);
  };

  // LOADING / EMPTY
  if (loading && banners.length === 0) {
    return (
      <section className={styles.section}>
        <div className={styles.skeleton}>
          <div className={styles.skeletonImage} />
          <div className={styles.skeletonLine} />
          <div className={styles.skeletonButton} />
        </div>
      </section>
    );
  }

  if (banners.length === 0) return null;

  const activeBanner = banners[activeIndex];

  if (!activeBanner) return null;

  return (
    <section
      className={styles.section}
      aria-roledescription="carousel"
      aria-label="Offers and highlights"
    >
      <div className={styles.container}>

        <div className={styles.sectionHeader}>
          <div>
            <h2>Offers &amp; highlights</h2>
            <p>Latest collections and special deals.</p>
          </div>

          {banners.length > 1 && (
            <div className={styles.controls}>
              <button
                type="button"
                onClick={goPrevious}
                aria-label="Previous banner"
              >
                <FiChevronLeft />
              </button>

              <button
                type="button"
                onClick={goNext}
                aria-label="Next banner"
              >
                <FiChevronRight />
              </button>
            </div>
          )}
        </div>

        <div
          className={styles.slider}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          <div className={styles.imageViewport}>
            <div
              className={styles.imageTrack}
              style={{
                transform: `translate3d(-${activeIndex * 100}%, 0, 0)`,
              }}
            >
              {banners.map((banner, index) => (
                <div
                  className={styles.imageSlide}
                  key={banner._id || index}
                >
                  <picture className={styles.picture}>
                    {banner.mobileImage && (
                      <source
                        media="(max-width: 640px)"
                        srcSet={banner.mobileImage}
                      />
                    )}

                    <img
                      src={banner.desktopImage}
                      alt={banner.title || 'APNA MENS WEAR'}
                      className={styles.bannerImage}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      draggable="false"
                    />
                  </picture>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.content} key={textKey}>
            <h3>{activeBanner.title}</h3>

            {activeBanner.buttonText && activeBanner.link && (
              <Link
                to={activeBanner.link}
                className={styles.cta}
              >
                {activeBanner.buttonText}
                <FiArrowUpRight className={styles.ctaIcon} />
              </Link>
            )}
          </div>
        </div>

        {banners.length > 1 && (
          <div className={styles.dots}>
            {banners.map((banner, index) => (
              <button
                type="button"
                key={banner._id || index}
                className={
                  index === activeIndex ? styles.activeDot : ''
                }
                onClick={() => changeBanner(index)}
                aria-label={`Show banner ${index + 1}`}
                aria-current={
                  index === activeIndex ? 'true' : undefined
                }
              />
            ))}
          </div>
        )}

        {loadingMore && (
          <div className={styles.loadingMore}>
            Loading next banner...
          </div>
        )}
      </div>
    </section>
  );
}