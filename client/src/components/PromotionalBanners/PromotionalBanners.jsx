import { useEffect, useRef, useState } from 'react';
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

export default function PromotionalBanners() {
  const [banners, setBanners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [textKey, setTextKey] = useState(0);

  const touchStartX = useRef(null);

  // LOAD BANNERS
  useEffect(() => {
    let cancelled = false;

    const loadBanners = async () => {
      try {
        const response = await api('/banners?placement=home-promo');

        if (cancelled) return;

        const list = Array.isArray(response?.banners)
          ? response.banners
          : [];

        setBanners(list);
        setActiveIndex(0);
      } catch (error) {
        if (!cancelled) {
          console.error('Promotional banners load failed:', error);
          setBanners([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadBanners();

    return () => {
      cancelled = true;
    };
  }, []);

  // CHANGE BANNER
  const changeBanner = (nextIndex) => {
    setActiveIndex(nextIndex);
    setTextKey((key) => key + 1);
  };

  // NEXT BANNER
  const goNext = () => {
    if (banners.length <= 1) return;

    setActiveIndex((current) => {
      const next = (current + 1) % banners.length;
      return next;
    });

    setTextKey((key) => key + 1);
  };

  // PREVIOUS BANNER
  const goPrevious = () => {
    if (banners.length <= 1) return;

    setActiveIndex((current) => {
      return (current - 1 + banners.length) % banners.length;
    });

    setTextKey((key) => key + 1);
  };

  // AUTO SLIDER
  useEffect(() => {
    if (banners.length <= 1 || paused) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % banners.length);
      setTextKey((key) => key + 1);
    }, AUTO_SLIDE_MS);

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
  if (loading || banners.length === 0) {
    return null;
  }

  const activeBanner = banners[activeIndex];

  if (!activeBanner) return null;

  return (
    <section
      className={styles.section}
      aria-roledescription="carousel"
      aria-label="Offers and highlights"
    >
      <div className={styles.container}>

        {/* SECTION HEADER */}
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
                <FiChevronLeft aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={goNext}
                aria-label="Next banner"
              >
                <FiChevronRight aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* FIXED SLIDER CONTAINER */}
        <div
          className={styles.slider}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >

          {/* IMAGE SLIDER ONLY */}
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
                      draggable="false"
                    />
                  </picture>
                </div>
              ))}
            </div>
          </div>

          {/* TITLE AND BUTTON ONLY */}
          <div className={styles.content} key={textKey}>
            <h3>{activeBanner.title}</h3>

            {activeBanner.buttonText && activeBanner.link && (
              <Link
                to={activeBanner.link}
                className={styles.cta}
              >
                {activeBanner.buttonText}

                <FiArrowUpRight
                  aria-hidden="true"
                  className={styles.ctaIcon}
                />
              </Link>
            )}
          </div>
        </div>

        {/* SLIDER DOTS */}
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
      </div>
    </section>
  );
}