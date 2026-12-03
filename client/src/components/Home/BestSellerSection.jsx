
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';

import styles from './BestSellerSection.module.css';

const API_URL = import.meta.env.VITE_API_URL.replace(/\/$/, '');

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

  if (!loading && products.length === 0) {
    return null;
  }

  return (
    <section className={styles.section} aria-labelledby="bestseller-heading">
      <div className={styles.container}>
        <div className={styles.heading}>
          <div>
            <h2 id="bestseller-heading">Best sellers</h2>
            <p>The styles our customers order most.</p>
          </div>

          <Link to="/shop" className={styles.viewAll}>
            View all
            <FiArrowUpRight
              aria-hidden="true"
              className={styles.viewAllIcon}
            />
          </Link>
        </div>

        {loading ? (
          <div className={styles.grid} aria-hidden="true">
            {[1, 2, 3, 4].map((item) => (
              <div className={styles.skeletonCard} key={item}>
                <div className={styles.skeletonImage} />
                <div className={styles.skeletonShort} />
                <div className={styles.skeletonLine} />
              </div>
            ))}
          </div>
        ) : (
          <ul className={styles.grid}>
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
                <li key={product._id}>
                  <Link
                    to={`/product/${product.slug}`}
                    className={styles.productCard}
                  >
                    <div className={styles.imageWrapper}>
                      {image ? (
                        <img
                          src={image}
                          alt={title}
                          loading="lazy"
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