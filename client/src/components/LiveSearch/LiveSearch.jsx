import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  FiSearch,
  FiX,
  FiArrowUpRight,
  FiLoader,
} from 'react-icons/fi';

import { api } from '../../api/client.js';

import styles from './LiveSearch.module.css';

const PAGE_SIZE = 100;
const SUGGESTION_LIMIT = 7;

function getProductImage(product) {
  const primary = product?.primaryImage;

  if (typeof primary === 'string' && primary) {
    return primary;
  }

  if (primary?.url) return primary.url;

  const images = Array.isArray(product?.images)
    ? product.images
    : [];

  const mainImage =
    images.find((image) => image?.isPrimary && image?.url) ||
    images.find((image) => image?.url);

  if (mainImage?.url) return mainImage.url;

  return (
    product?.colors?.[0]?.images?.front ||
    product?.colors?.[0]?.images?.back ||
    product?.image ||
    ''
  );
}

function getProductPrice(product) {
  const price = Number(
    product?.pricePerPiece ?? product?.price ?? 0
  );

  const discount = Number(product?.discountPrice || 0);

  return discount > 0 && discount < price
    ? discount
    : price;
}

function formatPrice(price) {
  return Number(price || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });
}

// Collect searchable text from product fields.
function getSearchText(product) {
  const values = [];

  function collect(value) {
    if (value === null || value === undefined) return;

    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean'
    ) {
      values.push(String(value));
      return;
    }

    if (Array.isArray(value)) {
      value.forEach(collect);
      return;
    }

    if (typeof value === 'object') {
      Object.values(value).forEach(collect);
    }
  }

  collect(product);

  return values.join(' ').toLowerCase();
}

function matchesSearch(product, query) {
  const searchableText = getSearchText(product);

  const words = query
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return words.every((word) => searchableText.includes(word));
}

export default function LiveSearch({
  onClose,
  inputRef,
}) {
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [failedImages, setFailedImages] = useState({});

  const resultRef = useRef(null);

  // Load all public products, including subsequent pages.
  useEffect(() => {
    let ignore = false;

    async function loadProducts() {
      try {
        setLoading(true);
        setError('');

        const firstPage = await api(
          `/products?page=1&limit=${PAGE_SIZE}&sort=newest`
        );

        const firstProducts = Array.isArray(firstPage.products)
          ? firstPage.products
          : Array.isArray(firstPage.items)
            ? firstPage.items
            : [];

        const totalPages = Math.max(
          1,
          Number(firstPage.pages || 1)
        );

        const remainingPages = [];

        for (let page = 2; page <= totalPages; page += 1) {
          remainingPages.push(
            api(
              `/products?page=${page}&limit=${PAGE_SIZE}&sort=newest`
            )
          );
        }

        const remainingResults = await Promise.all(
          remainingPages
        );

        const allProducts = [
          ...firstProducts,
          ...remainingResults.flatMap((result) =>
            Array.isArray(result.products)
              ? result.products
              : Array.isArray(result.items)
                ? result.items
                : []
          ),
        ];

        const uniqueProducts = [
          ...new Map(
            allProducts.map((product) => [
              String(product._id),
              product,
            ])
          ).values(),
        ];

        if (!ignore) {
          setProducts(uniqueProducts);
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.message || 'Unable to load products.'
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadProducts();

    return () => {
      ignore = true;
    };
  }, []);

  // Live matching suggestions.
  const filteredProducts = useMemo(() => {
    const term = query.trim();

    if (term.length < 2) return [];

    return products
      .filter((product) => {
        if (product.isActive === false) return false;

        return matchesSearch(product, term);
      })
      .slice(0, SUGGESTION_LIMIT);
  }, [products, query]);

  function openProduct(product) {
    const productPath = `/product/${
      product.slug || product._id
    }`;

    onClose?.();

    navigate(productPath);
  }

  function submitSearch(event) {
    event.preventDefault();

    const term = query.trim();

    if (!term) return;

    onClose?.();

    navigate(`/search?query=${encodeURIComponent(term)}`);
  }

  function handleImageError(productId) {
    setFailedImages((previous) => ({
      ...previous,
      [productId]: true,
    }));
  }

  return (
    <div className={styles.searchBox}>

      {/* SEARCH INPUT */}

      <form
        className={styles.searchForm}
        onSubmit={submitSearch}
      >
        <FiSearch className={styles.searchIcon} />

        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search products, colours, categories..."
          autoComplete="off"
          aria-label="Search products"
        />

        {query && (
          <button
            type="button"
            className={styles.clearButton}
            onClick={() => setQuery('')}
            aria-label="Clear search"
          >
            <FiX />
          </button>
        )}
      </form>

      {/* SEARCH SUGGESTIONS */}

      <div
        className={styles.results}
        ref={resultRef}
      >

        {!query.trim() && (
          <div className={styles.empty}>
            <FiSearch />
            <p>Search your favourite products</p>
            <span>
              Try product name, colour, category or fabric.
            </span>
          </div>
        )}

        {query.trim().length === 1 && (
          <div className={styles.empty}>
            <p>Type at least 2 characters.</p>
          </div>
        )}

        {query.trim().length >= 2 && loading && (
          <div className={styles.loading}>
            <FiLoader className={styles.spinner} />
            <span>Finding products...</span>
          </div>
        )}

        {error && !loading && (
          <div className={styles.empty}>
            <p>{error}</p>
            <span>Please try again.</span>
          </div>
        )}

        {!loading &&
          !error &&
          query.trim().length >= 2 &&
          filteredProducts.length === 0 && (
            <div className={styles.empty}>
              <FiSearch />
              <h3>No products found</h3>
              <p>Try another product name or keyword.</p>
            </div>
          )}

        {!loading && filteredProducts.length > 0 && (
          <>
            <div className={styles.resultHeading}>
              <span>PRODUCT SUGGESTIONS</span>
              <span>
                {filteredProducts.length} shown
              </span>
            </div>

            {filteredProducts.map((product) => {
              const image = getProductImage(product);

              const name =
                product.name ||
                product.title ||
                'Product';

              const category =
                typeof product.category === 'object'
                  ? product.category?.name || ''
                  : product.category || '';

              return (
                <button
                  type="button"
                  key={product._id}
                  className={styles.product}
                  onClick={() => openProduct(product)}
                >
                  <div className={styles.productImage}>
                    {image && !failedImages[product._id] ? (
                      <img
                        src={image}
                        alt={name}
                        loading="lazy"
                        onError={() =>
                          handleImageError(product._id)
                        }
                      />
                    ) : (
                      <span>APNA</span>
                    )}
                  </div>

                  <div className={styles.productInfo}>
                    <strong>{name}</strong>

                    {category && (
                      <span className={styles.category}>
                        {String(category).replaceAll('-', ' ')}
                      </span>
                    )}

                    <b>
                      {formatPrice(getProductPrice(product))}
                    </b>
                  </div>

                  <FiArrowUpRight
                    className={styles.productArrow}
                  />
                </button>
              );
            })}

            <button
              type="button"
              className={styles.viewAll}
              onClick={submitSearch}
            >
              View all search results
              <FiArrowUpRight />
            </button>
          </>
        )}
      </div>
    </div>
  );
}