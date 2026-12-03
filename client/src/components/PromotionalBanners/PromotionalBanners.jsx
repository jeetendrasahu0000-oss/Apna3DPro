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

  const touchStartX = useRef(null);

  // ---------------------------------------------
  // LOAD PROMOTIONAL BANNERS
  // ---------------------------------------------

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

  // ---------------------------------------------
  // AUTO SLIDER (pauses while hovering / touching)
  // ---------------------------------------------

  useEffect(() => {
    if (banners.length <= 1 || paused) return undefined;

    const timer = window.setInterval(() => {
      setActiveIndex((current) =>
        current + 1 >= banners.length ? 0 : current + 1
      );
    }, AUTO_SLIDE_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [banners.length, paused, activeIndex]);

  // ---------------------------------------------
  // SLIDER CONTROLS
  // ---------------------------------------------

  const goPrevious = () => {
    setActiveIndex((current) =>
      current - 1 < 0 ? banners.length - 1 : current - 1
    );
  };

  const goNext = () => {
    setActiveIndex((current) =>
      current + 1 >= banners.length ? 0 : current + 1
    );
  };

  // ---------------------------------------------
  // TOUCH SWIPE (mobile)
  // ---------------------------------------------

  const handleTouchStart = (event) => {
    touchStartX.current = event.touches[0].clientX;
    setPaused(true);
  };

  const handleTouchEnd = (event) => {
    if (touchStartX.current !== null) {
      const delta = event.changedTouches[0].clientX - touchStartX.current;

      if (Math.abs(delta) > SWIPE_DISTANCE && banners.length > 1) {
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

  // ---------------------------------------------
  // LOADING / EMPTY STATE
  // ---------------------------------------------

  if (loading || banners.length === 0) {
    return null;
  }

  const activeBanner = banners[activeIndex];

  if (!activeBanner) {
    return null;
  }

  // ---------------------------------------------
  // BANNER CONTENT
  // ---------------------------------------------

  const bannerContent = (
    <>
      <picture className={styles.picture}>
        {activeBanner.mobileImage && (
          <source
            media="(max-width: 640px)"
            srcSet={activeBanner.mobileImage}
          />
        )}

        <img
          src={activeBanner.desktopImage}
          alt=""
          className={styles.bannerImage}
          loading="lazy"
        />
      </picture>

      <div className={styles.overlay} />

      <div className={styles.content}>
        {activeBanner.subtitle && (
          <span className={styles.subtitle}>{activeBanner.subtitle}</span>
        )}

        <h3>{activeBanner.title}</h3>

        {activeBanner.description && <p>{activeBanner.description}</p>}

        {activeBanner.buttonText && activeBanner.link && (
          <span className={styles.cta}>
            {activeBanner.buttonText}
            <FiArrowUpRight aria-hidden="true" className={styles.ctaIcon} />
          </span>
        )}
      </div>
    </>
  );

  // ---------------------------------------------
  // RENDER
  // ---------------------------------------------

  return (
    <section
      className={styles.section}
      aria-roledescription="carousel"
      aria-labelledby="promo-heading"
    >
      <div className={styles.container}>
        <div className={styles.sectionHeader}>
          <div>
            <h2 id="promo-heading">Offers &amp; highlights</h2>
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

        <div
          className={styles.slider}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
        >
          {activeBanner.link ? (
            <Link
              to={activeBanner.link}
              className={styles.banner}
              key={activeBanner._id}
              aria-label={activeBanner.title || 'Promotional banner'}
            >
              {bannerContent}
            </Link>
          ) : (
            <div className={styles.banner} key={activeBanner._id}>
              {bannerContent}
            </div>
          )}
        </div>

        {banners.length > 1 && (
          <div className={styles.dots}>
            {banners.map((banner, index) => (
              <button
                type="button"
                key={banner._id}
                className={index === activeIndex ? styles.activeDot : ''}
                onClick={() => setActiveIndex(index)}
                aria-label={`Show banner ${index + 1}`}
                aria-current={index === activeIndex ? 'true' : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}