import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';
import styles from './CategoryCircles.module.css';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export default function CategoryCircles() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchCategories = async () => {
      try {
        if (!API_URL) {
          throw new Error('VITE_API_URL is not configured.');
        }

        const response = await fetch(`${API_URL}/categories`);

        if (!response.ok) {
          throw new Error('Unable to load categories.');
        }

        const data = await response.json();

        if (active) {
          const list = data.categories || data.data || [];
          setCategories(list.filter((item) => item.isActive !== false));
        }
      } catch (error) {
        console.error('Category loading error:', error);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchCategories();

    return () => {
      active = false;
    };
  }, []);

  if (!loading && categories.length === 0) return null;

  return (
    <section className={styles.section} aria-labelledby="category-heading">
      <div className={styles.container}>
        <div className={styles.heading}>
          <div>
            <h2 id="category-heading">Shop by category</h2>
            <p>Shirts, trousers, ethnic wear and more.</p>
          </div>

          <Link to="/shop" className={styles.viewAll}>
            View all
            <FiArrowUpRight aria-hidden="true" className={styles.viewAllIcon} />
          </Link>
        </div>

        {loading ? (
          <div className={styles.rail} aria-hidden="true">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div className={styles.item} key={item}>
                <div className={`${styles.arch} ${styles.skeleton}`} />
                <div className={styles.skeletonLine} />
              </div>
            ))}
          </div>
        ) : (
          <ul className={styles.rail}>
            {categories.map((category) => {
              const image =
                typeof category.image === 'string'
                  ? category.image
                  : category.image?.url || '';

              return (
                <li className={styles.item} key={category._id || category.slug}>
                  <Link
                    to={`/shop?cat=${encodeURIComponent(category.slug)}`}
                    className={styles.link}
                  >
                    <span className={styles.arch}>
                      {image ? (
                        <img
                          src={image}
                          alt=""
                          className={styles.image}
                          loading="lazy"
                        />
                      ) : (
                        <span className={styles.placeholder}>
                          {category.name?.charAt(0) || 'A'}
                        </span>
                      )}
                    </span>

                    <span className={styles.name}>
                      <span className={styles.nameText}>{category.name}</span>
                      <FiArrowUpRight
                        aria-hidden="true"
                        className={styles.arrow}
                      />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}