import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import {
  FiChevronLeft,
  FiChevronRight,
  FiSearch,
  FiShoppingBag,
  FiSliders,
  FiX,
} from 'react-icons/fi';

import { api } from '../../api/client.js';
import { CATEGORIES } from '../../data/categories.js';
import SEO from '../../components/SEO/SEO.jsx';

import styles from './Shop.module.css';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
];

const PRODUCTS_PER_PAGE = 24;

const VALID_CATEGORIES = [
  'all',
  ...CATEGORIES.map((item) => item.slug),
];

const formatPrice = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

function getPrices(product) {
  const price = Number(
    product.pricePerPiece ?? product.price ?? 0
  );

  const discountPrice = Number(product.discountPrice || 0);

  const hasDiscount =
    price > 0 &&
    discountPrice > 0 &&
    discountPrice < price;

  return {
    price,
    finalPrice: hasDiscount ? discountPrice : price,
    hasDiscount,
    percentage: hasDiscount
      ? Math.round(((price - discountPrice) / price) * 100)
      : 0,
  };
}

function getProductImage(product) {
  const primaryImage = product.primaryImage;

  if (typeof primaryImage === 'string' && primaryImage) {
    return primaryImage;
  }

  if (primaryImage?.url) {
    return primaryImage.url;
  }

  const images = Array.isArray(product.images)
    ? [...product.images].sort(
        (a, b) =>
          Number(b.isPrimary) - Number(a.isPrimary) ||
          Number(a.sortOrder || 0) - Number(b.sortOrder || 0)
      )
    : [];

  const firstImage = images.find((image) => image?.url);

  if (firstImage?.url) {
    return firstImage.url;
  }

  const firstColor = product.colors?.[0];

  return (
    firstColor?.images?.front ||
    firstColor?.images?.back ||
    product.sideImage ||
    product.image ||
    ''
  );
}

export default function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();

  const urlCategory = searchParams.get('cat') || 'all';
  const urlSearch = searchParams.get('search') || '';

  const [products, setProducts] = useState([]);

  const [category, setCategory] = useState(
    VALID_CATEGORIES.includes(urlCategory)
      ? urlCategory
      : 'all'
  );

  const [search, setSearch] = useState(urlSearch);
  const [sort, setSort] = useState('newest');

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [failedImages, setFailedImages] = useState({});

  // URL category sync
  useEffect(() => {
    const nextCategory = VALID_CATEGORIES.includes(urlCategory)
      ? urlCategory
      : 'all';

    setCategory(nextCategory);
    setPage(1);
  }, [urlCategory]);

  // Navbar search sync
  useEffect(() => {
    setSearch(urlSearch);
    setPage(1);
  }, [urlSearch]);

  // Load products
  useEffect(() => {
    let ignore = false;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError('');

        const params = new URLSearchParams({
          page: String(page),
          limit: String(PRODUCTS_PER_PAGE),
          sort,
        });

        if (category !== 'all') {
          params.set('category', category);
        }

        if (search.trim()) {
          params.set('search', search.trim());
        }

        const data = await api(
          `/products?${params.toString()}`
        );

        if (ignore) return;

        const productList = Array.isArray(data.products)
          ? data.products
          : Array.isArray(data.items)
            ? data.items
            : [];

        setProducts(productList);
        setTotal(Number(data.total || 0));
        setTotalPages(
          Math.max(1, Number(data.pages || 1))
        );

        setFailedImages({});
      } catch (err) {
        if (!ignore) {
          setError(err.message || 'Unable to load products.');
          setProducts([]);
          setTotal(0);
          setTotalPages(1);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [category, search, sort, page, retry]);

  function changeCategory(value) {
    setCategory(value);
    setPage(1);

    setSearchParams((previous) => {
      const updated = new URLSearchParams(previous);

      if (value === 'all') {
        updated.delete('cat');
      } else {
        updated.set('cat', value);
      }

      return updated;
    });
  }

  function changeSearch(value) {
    setSearch(value);
    setPage(1);
  }

  function changeSort(value) {
    setSort(value);
    setPage(1);
  }

  function changePage(nextPage) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleImageError(productId) {
    setFailedImages((previous) => ({
      ...previous,
      [productId]: true,
    }));
  }

  const activeCategory = CATEGORIES.find(
    (item) => item.slug === category
  );

  const seoTitle = activeCategory
    ? `${activeCategory.label} Online`
    : "Men's Clothing Online";

  const seoDescription = activeCategory
    ? `Shop ${activeCategory.label} online at APNA MENS WEAR. Explore stylish men's fashion at great prices.`
    : "Shop premium men's T-shirts, shirts, jeans, trousers, hoodies and co-ord sets online at APNA MENS WEAR.";

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDescription}
        path="/shop"
        noIndex={Boolean(search.trim())}
      />

      <main className={styles.page}>
        <div className={styles.container}>
          <header className={styles.header}>
            <nav
              className={styles.breadcrumb}
              aria-label="Breadcrumb"
            >
              <Link to="/">Home</Link>
              <span aria-hidden="true">/</span>
              <span>Shop</span>
            </nav>

            <h1>
              {activeCategory
                ? activeCategory.label
                : 'Shop all'}
            </h1>

            <p>Browse the full collection.</p>
          </header>

          <section className={styles.shop}>
            <div className={styles.search}>
              <FiSearch
                aria-hidden="true"
                className={styles.searchIcon}
              />

              <input
                type="search"
                placeholder="Search products"
                value={search}
                onChange={(event) =>
                  changeSearch(event.target.value)
                }
                aria-label="Search products"
              />

              {search && (
                <button
                  type="button"
                  className={styles.clear}
                  onClick={() => changeSearch('')}
                  aria-label="Clear search"
                >
                  <FiX aria-hidden="true" />
                </button>
              )}
            </div>

            <nav
              className={styles.categories}
              aria-label="Product categories"
            >
              <button
                type="button"
                className={
                  category === 'all' ? styles.selected : ''
                }
                aria-pressed={category === 'all'}
                onClick={() => changeCategory('all')}
              >
                All
              </button>

              {CATEGORIES.map((item) => (
                <button
                  type="button"
                  key={item.slug}
                  className={
                    category === item.slug
                      ? styles.selected
                      : ''
                  }
                  aria-pressed={category === item.slug}
                  onClick={() => changeCategory(item.slug)}
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className={styles.resultBar}>
              <span
                className={styles.count}
                aria-live="polite"
              >
                {loading
                  ? 'Loading…'
                  : `${total} ${
                      total === 1 ? 'product' : 'products'
                    }`}
              </span>

              <label className={styles.sort}>
                <FiSliders aria-hidden="true" />

                <select
                  value={sort}
                  onChange={(event) =>
                    changeSort(event.target.value)
                  }
                  aria-label="Sort products"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {loading ? (
              <div
                className={styles.grid}
                aria-hidden="true"
              >
                {Array.from({ length: 8 }, (_, index) => (
                  <div
                    className={styles.skeletonCard}
                    key={index}
                  >
                    <div className={styles.skeletonImage} />
                    <div className={styles.skeletonShort} />
                    <div className={styles.skeletonLine} />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div
                className={styles.message}
                role="alert"
              >
                <h2>Something went wrong</h2>

                <p>{error}</p>

                <button
                  type="button"
                  onClick={() =>
                    setRetry((value) => value + 1)
                  }
                >
                  Try again
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className={styles.message}>
                <FiShoppingBag
                  aria-hidden="true"
                  className={styles.emptyIcon}
                />

                <h2>No products found</h2>

                <p>Try another search or category.</p>
              </div>
            ) : (
              <>
                <ul className={styles.grid}>
                  {products.map((product) => {
                    const image = getProductImage(product);
                    const imageFailed =
                      failedImages[product._id];

                    const title =
                      product.name || product.title;

                    const {
                      price,
                      finalPrice,
                      hasDiscount,
                      percentage,
                    } = getPrices(product);

                    const categoryLabel = String(
                      product.category || product.type || ''
                    ).replaceAll('-', ' ');

                    return (
                      <li key={product._id}>
                        <Link
                          to={`/product/${product.slug}`}
                          className={styles.card}
                        >
                          <div className={styles.imageWrap}>
                            {image && !imageFailed ? (
                              <img
                                src={image}
                                alt={title}
                                loading="lazy"
                                onError={() =>
                                  handleImageError(product._id)
                                }
                              />
                            ) : (
                              <div
                                className={styles.imagePlaceholder}
                              >
                                Apna Mens Wear
                              </div>
                            )}

                            {hasDiscount && (
                              <span
                                className={styles.discountBadge}
                              >
                                {percentage}% off
                              </span>
                            )}
                          </div>

                          <div className={styles.productInfo}>
                            {categoryLabel && (
                              <span
                                className={styles.productCategory}
                              >
                                {categoryLabel}
                              </span>
                            )}

                            <h2>{title}</h2>

                            <div className={styles.priceRow}>
                              <strong>
                                {formatPrice(finalPrice)}
                              </strong>

                              {hasDiscount && (
                                <del>
                                  {formatPrice(price)}
                                </del>
                              )}
                            </div>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {totalPages > 1 && (
                  <nav
                    className={styles.pagination}
                    aria-label="Pagination"
                  >
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => changePage(page - 1)}
                    >
                      <FiChevronLeft aria-hidden="true" />
                      Previous
                    </button>

                    <span>
                      {page} / {totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => changePage(page + 1)}
                    >
                      Next
                      <FiChevronRight aria-hidden="true" />
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </main>
    </>
  );
}