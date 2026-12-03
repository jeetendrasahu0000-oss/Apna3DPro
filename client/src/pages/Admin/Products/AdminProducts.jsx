import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Package,
} from 'lucide-react';

import { api } from '../../../api/client.js';
import styles from './AdminProducts.module.css';

const formatPrice = (price) =>
  `₹${Number(price || 0).toLocaleString('en-IN')}`;

const getImage = (product) => {
  if (typeof product.primaryImage === 'string') {
    return product.primaryImage;
  }

  if (product.primaryImage?.url) {
    return product.primaryImage.url;
  }

  if (Array.isArray(product.images) && product.images.length) {
    const primary = product.images.find((image) => image.isPrimary);
    return primary?.url || product.images[0]?.url || '';
  }

  return product.image || product.colors?.[0]?.images?.front || '';
};

const getCategory = (product) => {
  if (typeof product.category === 'object') {
    return product.category?.name || '—';
  }

  return product.category || product.categoryId?.name || '—';
};

export default function AdminProducts() {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [stockFilter, setStockFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    pages: 1,
  });
  const [deletingId, setDeletingId] = useState(null);

  const loadProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
      });

      if (search.trim()) {
        params.set('search', search.trim());
      }

      if (statusFilter !== 'all') {
        params.set('status', statusFilter);
      }

      const result = await api(
        `/products/admin?${params.toString()}`
      );

      setProducts(
        Array.isArray(result.products) ? result.products : []
      );

      setPagination({
        total: result.total ?? 0,
        pages: result.pages ?? 1,
      });
    } catch (err) {
      setError(err.message || 'Products load nahi ho paye.');
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 300);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const stock = Number(product.stock || 0);
      const threshold = Number(product.lowStockThreshold ?? 5);

      if (stockFilter === 'in-stock' && stock <= 0) return false;
      if (stockFilter === 'out-of-stock' && stock > 0) return false;

      if (
        stockFilter === 'low-stock' &&
        (stock <= 0 || stock > threshold)
      ) {
        return false;
      }

      return true;
    });
  }, [products, stockFilter]);

  const stats = useMemo(() => ({
    published: products.filter(
      (product) => product.status === 'published'
    ).length,

    drafts: products.filter(
      (product) => product.status === 'draft'
    ).length,

    lowStock: products.filter((product) => {
      const stock = Number(product.stock || 0);
      const threshold = Number(product.lowStockThreshold ?? 5);
      return stock > 0 && stock <= threshold;
    }).length,

    outOfStock: products.filter(
      (product) => Number(product.stock || 0) <= 0
    ).length,
  }), [products]);

  const handleDelete = async (product) => {
    const confirmed = window.confirm(
      `"${product.title || product.name}" delete karna hai?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(product._id);
      setError('');

      await api(`/products/${product._id}`, {
        method: 'DELETE',
      });

      await loadProducts();
    } catch (err) {
      setError(err.message || 'Product delete nahi hua.');
    } finally {
      setDeletingId(null);
    }
  };

  const getStockClass = (product) => {
    const stock = Number(product.stock || 0);
    const threshold = Number(product.lowStockThreshold ?? 5);

    if (stock <= 0) return styles.outOfStock;
    if (stock <= threshold) return styles.lowStock;

    return styles.inStock;
  };

  const getStockLabel = (product) => {
    const stock = Number(product.stock || 0);
    const threshold = Number(product.lowStockThreshold ?? 5);

    if (stock <= 0) return 'OUT OF STOCK';
    if (stock <= threshold) return 'LOW STOCK';

    return 'IN STOCK';
  };

  return (
    <section className={styles.page}>

      {/* TOP BAR */}

      <div className={styles.heading}>
        <h2>Products</h2>

        <Link
          to="/admin/products/add"
          className={styles.addButton}
        >
          <Plus size={17} />
          Add Product
        </Link>
      </div>

      {/* ERROR */}

      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}

      {/* STATS */}

      <div className={styles.stats}>
        <div className={styles.statCard}>
          <span>Total Products</span>
          <strong>{pagination.total}</strong>
        </div>

        <div className={styles.statCard}>
          <span>Published</span>
          <strong>{stats.published}</strong>
        </div>

        <div className={styles.statCard}>
          <span>Drafts</span>
          <strong>{stats.drafts}</strong>
        </div>

        <div className={styles.statCard}>
          <span>Low Stock</span>
          <strong className={styles.warningNumber}>
            {stats.lowStock}
          </strong>
        </div>

        <div className={styles.statCard}>
          <span>Out of Stock</span>
          <strong className={styles.dangerNumber}>
            {stats.outOfStock}
          </strong>
        </div>
      </div>

      {/* FILTERS */}

      <div className={styles.toolbar}>
        <div className={styles.searchWrapper}>
          <Search size={17} />

          <input
            type="search"
            placeholder="Search products..."
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className={styles.search}
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setPage(1);
          }}
          className={styles.filter}
        >
          <option value="all">All Status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>

        <select
          value={stockFilter}
          onChange={(event) => setStockFilter(event.target.value)}
          className={styles.filter}
        >
          <option value="all">All Stock</option>
          <option value="in-stock">In Stock</option>
          <option value="low-stock">Low Stock</option>
          <option value="out-of-stock">Out of Stock</option>
        </select>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={loadProducts}
          disabled={loading}
        >
          <RefreshCw size={15} />
        </button>
      </div>

      {/* PRODUCT TABLE */}

      <div className={styles.tableWrapper}>
        <div className={styles.tableHeading}>
          <h3>All Products</h3>
          <span>{pagination.total}</span>
        </div>

        {loading ? (
          <div className={styles.message}>
            Loading...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className={styles.message}>
            <Package size={35} />
            <strong>No Products Found</strong>

            <Link to="/admin/products/add">
              <Plus size={16} />
              Add Product
            </Link>
          </div>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>PRODUCT</th>
                  <th>CATEGORY</th>
                  <th>PRICE</th>
                  <th>STOCK</th>
                  <th>STATUS</th>
                  <th>TYPE</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => {
                  const image = getImage(product);

                  return (
                    <tr key={product._id}>
                      <td>
                        <div className={styles.productCell}>
                          <div className={styles.productImage}>
                            {image ? (
                              <img
                                src={image}
                                alt={product.title || product.name}
                              />
                            ) : (
                              <span>AMW</span>
                            )}
                          </div>

                          <div className={styles.productName}>
                            <strong>
                              {product.title || product.name}
                            </strong>

                            <small>
                              {product.brand || 'APNA MENS WEAR'}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>{getCategory(product)}</td>

                      <td>
                        <strong className={styles.price}>
                          {formatPrice(
                            product.pricePerPiece ?? product.price
                          )}
                        </strong>
                      </td>

                      <td>
                        <div className={styles.stockCell}>
                          <strong>{product.stock ?? 0}</strong>

                          <span className={getStockClass(product)}>
                            {getStockLabel(product)}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span
                          className={
                            product.status === 'published'
                              ? styles.published
                              : styles.draft
                          }
                        >
                          {product.status || 'draft'}
                        </span>
                      </td>

                      <td>
                        <div className={styles.badges}>
                          {product.isFeatured && <span>FEATURED</span>}
                          {product.isBestSeller && <span>BEST SELLER</span>}
                          {product.isNewArrival && <span>NEW</span>}

                          {!product.isFeatured &&
                            !product.isBestSeller &&
                            !product.isNewArrival && '—'}
                        </div>
                      </td>

                      <td>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/admin/products/edit/${product._id}`
                              )
                            }
                            aria-label="Edit product"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            className={styles.deleteButton}
                            disabled={deletingId === product._id}
                            onClick={() => handleDelete(product)}
                            aria-label="Delete product"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION */}

        {!loading && pagination.pages > 1 && (
          <div className={styles.pagination}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>

            <span>
              {page} / {pagination.pages}
            </span>

            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>
    </section>
  );
}