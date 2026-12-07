import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { api } from '../../api/client.js';

import styles from './SearchResults.module.css';

function getImage(product) {
  const primary = product.primaryImage;

  if (typeof primary === 'string') return primary;
  if (primary?.url) return primary.url;

  const images = Array.isArray(product.images)
    ? product.images
    : [];

  return (
    images.find((item) => item.isPrimary)?.url ||
    images[0]?.url ||
    product.colors?.[0]?.images?.front ||
    ''
  );
}

function getSearchText(product) {
  const values = [];

  function collect(value) {
    if (value === null || value === undefined) return;

    if (
      typeof value === 'string' ||
      typeof value === 'number'
    ) {
      values.push(String(value));
    } else if (Array.isArray(value)) {
      value.forEach(collect);
    } else if (typeof value === 'object') {
      Object.values(value).forEach(collect);
    }
  }

  collect(product);

  return values.join(' ').toLowerCase();
}

function matches(product, query) {
  const words = query.toLowerCase().trim().split(/\s+/);

  const text = getSearchText(product);

  return words.every((word) => text.includes(word));
}

export default function SearchResults() {
  const [params] = useSearchParams();

  const query = params.get('query') || '';

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        setLoading(true);
        setError('');

        const first = await api(
          '/products?page=1&limit=100&sort=newest'
        );

        const firstList = first.products || first.items || [];

        const pages = Math.max(1, Number(first.pages || 1));

        const rest = await Promise.all(
          Array.from({ length: pages - 1 }, (_, index) =>
            api(
              `/products?page=${index + 2}&limit=100&sort=newest`
            )
          )
        );

        const all = [
          ...firstList,
          ...rest.flatMap((item) =>
            item.products || item.items || []
          ),
        ];

        const unique = [
          ...new Map(
            all.map((product) => [
              String(product._id),
              product,
            ])
          ).values(),
        ];

        if (!ignore) setProducts(unique);
      } catch (err) {
        if (!ignore) {
          setError(err.message || 'Unable to search products.');
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    load();

    return () => {
      ignore = true;
    };
  }, []);

  const results = useMemo(() => {
    if (!query.trim()) return [];

    return products.filter(
      (product) =>
        product.isActive !== false &&
        matches(product, query)
    );
  }, [products, query]);

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <p className={styles.breadcrumb}>
          <Link to="/">Home</Link> / Search
        </p>

        <h1>Search Results</h1>

        <p className={styles.query}>
          Results for: <strong>{query}</strong>
        </p>

        {loading ? (
          <p className={styles.message}>Searching products...</p>
        ) : error ? (
          <p className={styles.message}>{error}</p>
        ) : results.length === 0 ? (
          <div className={styles.message}>
            <h2>No products found</h2>
            <p>Try another product name, colour or category.</p>
            <Link to="/shop">Continue shopping</Link>
          </div>
        ) : (
          <>
            <p className={styles.count}>
              {results.length} products found
            </p>

            <div className={styles.grid}>
              {results.map((product) => {
                const price = Number(
                  product.discountPrice > 0 &&
                  product.discountPrice < (product.pricePerPiece || product.price)
                    ? product.discountPrice
                    : product.pricePerPiece || product.price || 0
                );

                return (
                  <Link
                    to={`/product/${product.slug || product._id}`}
                    className={styles.card}
                    key={product._id}
                  >
                    <div className={styles.image}>
                      {getImage(product) ? (
                        <img
                          src={getImage(product)}
                          alt={product.name || 'Product'}
                          loading="lazy"
                        />
                      ) : (
                        <span>APNA MENS WEAR</span>
                      )}
                    </div>

                    <h2>{product.name || product.title}</h2>

                    <strong>
                      {price.toLocaleString('en-IN', {
                        style: 'currency',
                        currency: 'INR',
                        maximumFractionDigits: 0,
                      })}
                    </strong>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </main>
  );
}