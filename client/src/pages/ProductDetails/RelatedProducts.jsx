import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';

import { api } from '../../api/client.js';
import useAutoCarousel from '../../components/Home/useAutoCarousel';
import ProductCardActions from '../../components/ProductCardActions/ProductCardActions.jsx';
import styles from './RelatedProducts.module.css';

function getImage(product) {
  const images = Array.isArray(product?.images) ? product.images : [];

  const primary = images.find((image) => image?.isPrimary) || images[0];

  const image =
    product?.primaryImage ||
    primary ||
    product?.colors?.[0]?.images?.front ||
    product?.sideImage ||
    product?.image ||
    '';

  if (typeof image === 'string') return image;

  return image?.url || image?.secure_url || image?.src || '';
}

const formatPrice = (price) =>
  Number(price || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

function ProductCard({ product }) {
  const image = getImage(product);
  const title = product?.name || product?.title || 'Product';

  const price = Number(product?.pricePerPiece ?? product?.price ?? 0);
  const discount = Number(product?.discountPrice || 0);

  const hasDiscount = price > 0 && discount > 0 && discount < price;
  const finalPrice = hasDiscount ? discount : price;

  const discountPercentage = hasDiscount
    ? Math.round(((price - discount) / price) * 100)
    : 0;

  const category = String(product?.category?.name || product?.category || '')
    .replaceAll('-', ' ');

  return (
    <li className={styles.slide}>
      <div className={styles.productCardWrapper}>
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
              <div className={styles.imageFallback}>Apna Mens Wear</div>
            )}

            {hasDiscount && (
              <span className={styles.discountBadge}>
                {discountPercentage}% off
              </span>
            )}
          </div>

          <div className={styles.productInfo}>
            {(category || product?.fabric) && (
              <span className={styles.meta}>
                {[category, product?.fabric].filter(Boolean).join(' / ')}
              </span>
            )}

            <h3>{title}</h3>

            <div className={styles.priceRow}>
              <strong>{formatPrice(finalPrice)}</strong>
              {hasDiscount && <del>{formatPrice(price)}</del>}
            </div>
          </div>
        </Link>

        <ProductCardActions product={product} />
      </div>
    </li>
  );
}

function ProductSection({ id, title, subtitle, products, loading }) {
  const carousel = useAutoCarousel({
    ready: !loading,
    count: products?.length || 0,
  });

  if (!loading && (!products || products.length === 0)) {
    return null;
  }

  return (
    <section
      ref={carousel.sectionRef}
      className={styles.section}
      aria-labelledby={id}
      {...carousel.sectionProps}
    >
      <div className={styles.heading}>
        <div>
          <h2 id={id}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>

        <div className={styles.actions}>
          <div className={styles.arrows}>
            <button
              type="button"
              className={styles.arrow}
              onClick={() => carousel.handleArrow(-1)}
              disabled={!carousel.canPrev}
              aria-label={`Previous ${title}`}
            >
              <ChevronLeft aria-hidden="true" />
            </button>

            <button
              type="button"
              className={styles.arrow}
              onClick={() => carousel.handleArrow(1)}
              disabled={!carousel.canNext}
              aria-label={`Next ${title}`}
            >
              <ChevronRight aria-hidden="true" />
            </button>
          </div>

          <Link to="/shop" className={styles.viewAll}>
            View all
            <ArrowUpRight aria-hidden="true" className={styles.viewAllIcon} />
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
          ref={carousel.trackRef}
          className={styles.track}
          {...carousel.trackProps}
        >
          {products.map((product) => (
            <ProductCard
              key={product._id || product.id}
              product={product}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export default function RelatedProducts({ slug }) {
  const [sections, setSections] = useState({
    related: [],
    completeLook: [],
    recommendations: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;

    async function loadRelatedProducts() {
      try {
        setLoading(true);
        setError('');

        const data = await api(
          `/products/${encodeURIComponent(slug)}/related`
        );

        if (!data?.success) {
          throw new Error(
            data?.message || 'Unable to load recommendations.'
          );
        }

        if (!ignore) {
          setSections({
            related: data.sections?.related || [],
            completeLook: data.sections?.completeLook || [],
            recommendations: data.sections?.recommendations || [],
          });
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || 'Unable to load recommendations.');
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    if (slug) {
      loadRelatedProducts();
    }

    return () => {
      ignore = true;
    };
  }, [slug]);

  if (error) {
    return null;
  }

  const hasProducts =
    sections.related.length > 0 ||
    sections.completeLook.length > 0 ||
    sections.recommendations.length > 0;

  if (!loading && !hasProducts) {
    return null;
  }

  return (
    <div className={styles.relatedContainer}>
      <ProductSection
        id="you-may-also-like"
        title="You May Also Like"
        subtitle="Discover more styles from our collection."
        products={sections.recommendations}
        loading={loading}
      />

      <ProductSection
        id="related-products"
        title="Related Products"
        subtitle="More styles from the same collection."
        products={sections.related}
        loading={loading}
      />

      <ProductSection
        id="complete-the-look"
        title="Complete The Look"
        subtitle="Find pieces that go perfectly together."
        products={sections.completeLook}
        loading={loading}
      />
    </div>
  );
}