import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import {
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiShoppingBag,
  FiSliders,
  FiX,
} from 'react-icons/fi';

import { api } from '../../api/client.js';
import { CATEGORIES } from '../../data/categories.js';
import SEO from '../../components/SEO/SEO.jsx';

import styles from './Shop.module.css';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
];

const DEFAULT_SORT = 'newest';
const PRODUCTS_PER_PAGE = 24;

const VALID_CATEGORIES = [
  'all',
  ...CATEGORIES.map((item) => item.slug),
];

const COLLECTIONS = {
  newArrival: 'New Arrivals',
  featured: 'Featured Products',
  bestSeller: 'Best Sellers',
};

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
  const urlSort = searchParams.get('sort');

  // URL se active collection identify karo.
  const collection = Object.keys(COLLECTIONS).find(
    (key) => searchParams.get(key) === 'true'
  ) || '';

  const collectionTitle = COLLECTIONS[collection] || '';

  const [products, setProducts] = useState([]);

  const [category, setCategory] = useState(
    VALID_CATEGORIES.includes(urlCategory)
      ? urlCategory
      : 'all'
  );

  const [sort, setSort] = useState(
    SORT_OPTIONS.some((option) => option.value === urlSort)
      ? urlSort
      : DEFAULT_SORT
  );

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [failedImages, setFailedImages] = useState({});

  // Filter drawer
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftCategory, setDraftCategory] = useState(category);
  const [draftSort, setDraftSort] = useState(sort);

  const filterButtonRef = useRef(null);
  const drawerCloseRef = useRef(null);

  // URL -> state sync
  useEffect(() => {
    const nextCategory = VALID_CATEGORIES.includes(urlCategory)
      ? urlCategory
      : 'all';

    const nextSort = SORT_OPTIONS.some(
      (option) => option.value === urlSort
    )
      ? urlSort
      : DEFAULT_SORT;

    setCategory(nextCategory);
    setSort(nextSort);
    setPage(1);
  }, [urlCategory, urlSort, collection]);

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

        // Collection filter
        if (collection) {
          params.set(collection, 'true');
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
          setError(
            err.message || 'Unable to load products.'
          );

          setProducts([]);
          setTotal(0);
          setTotalPages(1);
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }, 250);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [category, sort, page, retry, collection]);

  // Drawer: lock scroll + Escape to close
  useEffect(() => {
    if (!filterOpen) return undefined;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeFilter();
      }
    };

    window.addEventListener('keydown', onKeyDown);

    drawerCloseRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;

      window.removeEventListener(
        'keydown',
        onKeyDown
      );
    };
  }, [filterOpen]);

  function openFilter() {
    setDraftCategory(category);
    setDraftSort(sort);
    setFilterOpen(true);
  }

  function closeFilter() {
    setFilterOpen(false);
    filterButtonRef.current?.focus();
  }

  // URL update while preserving active collection
  function updateUrl(nextCategory, nextSort) {
    setSearchParams((previous) => {
      const updated = new URLSearchParams(previous);

      if (nextCategory === 'all') {
        updated.delete('cat');
      } else {
        updated.set('cat', nextCategory);
      }

      if (nextSort === DEFAULT_SORT) {
        updated.delete('sort');
      } else {
        updated.set('sort', nextSort);
      }

      updated.delete('search');

      return updated;
    });
  }

  function applyFilters() {
    setCategory(draftCategory);
    setSort(draftSort);
    setPage(1);

    updateUrl(draftCategory, draftSort);

    setFilterOpen(false);

    filterButtonRef.current?.focus();

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  function resetDraft() {
    setDraftCategory('all');
    setDraftSort(DEFAULT_SORT);
  }

  function clearCategory() {
    setCategory('all');
    setPage(1);

    updateUrl('all', sort);
  }

  function clearSort() {
    setSort(DEFAULT_SORT);
    setPage(1);

    updateUrl(category, DEFAULT_SORT);
  }

  function clearCollection() {
    setSearchParams((previous) => {
      const updated = new URLSearchParams(previous);

      Object.keys(COLLECTIONS).forEach((key) => {
        updated.delete(key);
      });

      return updated;
    });

    setPage(1);
  }

  function clearAll() {
    setCategory('all');
    setSort(DEFAULT_SORT);
    setPage(1);

    setSearchParams((previous) => {
      const updated = new URLSearchParams(previous);

      updated.delete('cat');
      updated.delete('sort');
      updated.delete('search');

      Object.keys(COLLECTIONS).forEach((key) => {
        updated.delete(key);
      });

      return updated;
    });
  }

  function changePage(nextPage) {
    setPage(nextPage);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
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

  const activeSort = SORT_OPTIONS.find(
    (option) => option.value === sort
  );

  const hasCategoryFilter = category !== 'all';
  const hasSortFilter = sort !== DEFAULT_SORT;
  const hasCollectionFilter = Boolean(collection);

  const activeCount =
    Number(hasCategoryFilter) +
    Number(hasSortFilter) +
    Number(hasCollectionFilter);

  const pageTitle = activeCategory
    ? activeCategory.label
    : collectionTitle || 'Shop All';

  const seoTitle = activeCategory
    ? `${activeCategory.label} Online`
    : collectionTitle
      ? `${collectionTitle} | APNA MENS WEAR`
      : "Men's Clothing Online";

  const seoDescription = activeCategory
    ? `Shop ${activeCategory.label} online at APNA MENS WEAR. Explore stylish men's fashion at great prices.`
    : collectionTitle
      ? `Explore ${collectionTitle} at APNA MENS WEAR. Discover stylish men's fashion and shop online.`
      : "Shop premium men's T-shirts, shirts, jeans, trousers, hoodies and co-ord sets online at APNA MENS WEAR.";

  return (
    <>
      <SEO
        title={seoTitle}
        description={seoDescription}
        path="/shop"
        noIndex={false}
      />

      <main className={styles.page}>
        <div className={styles.container}>
          {/* HEADER */}
          <header className={styles.header}>
            <nav
              className={styles.breadcrumb}
              aria-label="Breadcrumb"
            >
              <Link to="/">Home</Link>

              <span aria-hidden="true">/</span>

              <span>Shop</span>

              {collectionTitle && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{collectionTitle}</span>
                </>
              )}

              {activeCategory && (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{activeCategory.label}</span>
                </>
              )}
            </nav>

            <div className={styles.headRow}>
              <h1>{pageTitle}</h1>

              <button
                ref={filterButtonRef}
                type="button"
                className={styles.filterButton}
                onClick={openFilter}
                aria-haspopup="dialog"
                aria-expanded={filterOpen}
              >
                <FiSliders aria-hidden="true" />

                Filter

                {activeCount > 0 && (
                  <span className={styles.filterBadge}>
                    {activeCount}
                  </span>
                )}
              </button>
            </div>

            {/* ACTIVE FILTER CHIPS */}
            {activeCount > 0 && (
              <div className={styles.activeChips}>
                {hasCollectionFilter && (
                  <button
                    type="button"
                    className={styles.chip}
                    onClick={clearCollection}
                    aria-label={`Remove ${collectionTitle} filter`}
                  >
                    {collectionTitle}
                    <FiX aria-hidden="true" />
                  </button>
                )}

                {hasCategoryFilter && (
                  <button
                    type="button"
                    className={styles.chip}
                    onClick={clearCategory}
                    aria-label={`Remove filter ${activeCategory?.label}`}
                  >
                    {activeCategory?.label}
                    <FiX aria-hidden="true" />
                  </button>
                )}

                {hasSortFilter && (
                  <button
                    type="button"
                    className={styles.chip}
                    onClick={clearSort}
                    aria-label={`Remove sort ${activeSort?.label}`}
                  >
                    {activeSort?.label}
                    <FiX aria-hidden="true" />
                  </button>
                )}

                {activeCount > 1 && (
                  <button
                    type="button"
                    className={styles.clearAll}
                    onClick={clearAll}
                  >
                    Clear all
                  </button>
                )}
              </div>
            )}
          </header>

          {/* CONTENT */}
          <section
            className={styles.shop}
            aria-label="Products"
          >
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
                  onClick={() => setRetry((value) => value + 1)}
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

                <p>
                  Try a different category or clear your filters.
                </p>

                {activeCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAll}
                  >
                    Clear filters
                  </button>
                )}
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
                                <del>{formatPrice(price)}</del>
                              )}
                            </div>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                {/* PAGINATION */}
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

      {/* FILTER DRAWER */}
      {filterOpen && (
        <div
          className={styles.overlay}
          onClick={closeFilter}
        >
          <aside
            className={styles.drawer}
            role="dialog"
            aria-modal="true"
            aria-labelledby="filter-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.drawerHead}>
              <h2 id="filter-title">
                Filter &amp; Sort
              </h2>

              <button
                ref={drawerCloseRef}
                type="button"
                className={styles.iconButton}
                onClick={closeFilter}
                aria-label="Close filters"
              >
                <FiX aria-hidden="true" />
              </button>
            </div>

            <div className={styles.drawerBody}>
              <fieldset className={styles.group}>
                <legend>Sort by</legend>

                <div className={styles.options}>
                  {SORT_OPTIONS.map((option) => (
                    <label
                      key={option.value}
                      className={`${styles.option} ${
                        draftSort === option.value
                          ? styles.optionOn
                          : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="sort"
                        value={option.value}
                        checked={draftSort === option.value}
                        onChange={() =>
                          setDraftSort(option.value)
                        }
                      />

                      <span>{option.label}</span>

                      {draftSort === option.value && (
                        <FiCheck aria-hidden="true" />
                      )}
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className={styles.group}>
                <legend>Category</legend>

                <div className={styles.pills}>
                  {[
                    'all',
                    ...CATEGORIES.map((item) => item.slug),
                  ].map((slug) => {
                    const label =
                      slug === 'all'
                        ? 'All'
                        : CATEGORIES.find(
                            (item) => item.slug === slug
                          )?.label;

                    return (
                      <button
                        key={slug}
                        type="button"
                        className={
                          draftCategory === slug
                            ? styles.pillOn
                            : ''
                        }
                        aria-pressed={draftCategory === slug}
                        onClick={() =>
                          setDraftCategory(slug)
                        }
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            <div className={styles.drawerFoot}>
              <button
                type="button"
                className={styles.resetButton}
                onClick={resetDraft}
              >
                Reset
              </button>

              <button
                type="button"
                className={styles.applyButton}
                onClick={applyFilters}
              >
                Show products
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}