import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';

import styles from './CategoryCircles.module.css';

const API_URL = import.meta.env.VITE_API_URL.replace(/\/$/, '');
const AUTO_SLIDE_INTERVAL = 3000;

export default function CategoryCircles() {
  const [categories, setCategories] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // --------------------------------
  // LOAD CATEGORIES
  // --------------------------------

  useEffect(() => {
    let active = true;

    const fetchCategories = async () => {
      try {
        const response = await fetch(`${API_URL}/categories`);

        if (!response.ok) {
          throw new Error('Unable to load categories.');
        }

        const data = await response.json();
        const list = data.categories || data.data || [];

        if (active) {
          setCategories(
            list.filter((item) => item.isActive !== false)
          );
        }
      } catch (error) {
        console.error('Category loading error:', error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchCategories();

    return () => {
      active = false;
    };
  }, []);

  // --------------------------------
  // AUTO SLIDE
  // --------------------------------

  const nextCategory = useCallback(() => {
    setActiveIndex((previous) =>
      categories.length > 0
        ? (previous + 1) % categories.length
        : 0
    );
  }, [categories.length]);

  useEffect(() => {
    if (categories.length <= 1) return;

    const timer = window.setInterval(
      nextCategory,
      AUTO_SLIDE_INTERVAL
    );

    return () => window.clearInterval(timer);
  }, [nextCategory, categories.length]);

  // --------------------------------
  // VISIBLE CATEGORIES
  // --------------------------------

  const getVisibleCategories = () => {
    if (!categories.length) return [];

    const visible = [];

    const range = Math.min(
      2,
      Math.floor((categories.length - 1) / 2)
    );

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

  if (!loading && categories.length === 0) {
    return null;
  }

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
            <div className={styles.loading}>
              Loading collections...
            </div>
          ) : (
            <div className={styles.stage}>
              {getVisibleCategories().map(
                ({ category, offset }) => {
                  const image =
                    typeof category.image === 'string'
                      ? category.image
                      : category.image?.url || '';

                  const isCenter = offset === 0;

                  return (
                    <div
                      key={category._id || category.slug}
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
                        to={`/shop?cat=${encodeURIComponent(
                          category.slug
                        )}`}
                        className={styles.cardLink}
                        tabIndex={isCenter ? 0 : -1}
                      >
                        <div className={styles.imageStage}>
                          <div className={styles.imageGlow} />

                          {image ? (
                            <img
                              src={image}
                              alt={category.name}
                              className={styles.categoryImage}
                              loading="lazy"
                              draggable="false"
                            />
                          ) : (
                            <div className={styles.placeholder}>
                              {category.name?.charAt(0) || 'A'}
                            </div>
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
                onClick={() => setActiveIndex(index)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}