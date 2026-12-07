import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  Package,
  CheckCircle2,
  AlertTriangle,
  FileEdit,
  Plus,
  ArrowUpRight,
  ArrowRight,
  RefreshCw,
  ShoppingBag,
  Layers,
  Image,
  TrendingUp,
  Boxes,
  Clock3,
  Eye,
} from 'lucide-react';

import { api } from '../../api/client.js';

import styles from './AdminDashboard.module.css';

const money = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN')}`;

function getProductName(product) {
  return product?.name || product?.title || 'Untitled Product';
}

function getProductImage(product) {
  const images = Array.isArray(product?.images)
    ? product.images
    : [];

  const primary =
    images.find((image) => image?.isPrimary) ||
    images[0];

  const image =
    product?.primaryImage ||
    primary ||
    product?.colors?.[0]?.images?.front ||
    product?.sideImage ||
    '';

  if (typeof image === 'string') return image;

  return image?.url || image?.secure_url || image?.src || '';
}

function getProductStatus(product) {
  if (product?.status === 'draft') return 'Draft';

  if (product?.isActive === false) return 'Inactive';

  return 'Published';
}

function getCategoryName(product) {
  const category =
    product?.categoryId?.name ||
    product?.category?.name ||
    product?.category ||
    'Uncategorised';

  if (typeof category === 'object') {
    return category.name || 'Uncategorised';
  }

  return String(category).replaceAll('-', ' ');
}

export default function AdminDashboard() {
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async (manual = false) => {
    try {
      if (manual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');

      const result = await api(
        '/products/admin?page=1&limit=100'
      );

      const list =
        result.products ||
        result.items ||
        [];

      const safeProducts = Array.isArray(list)
        ? list
        : [];

      setProducts(safeProducts);

      setTotalProducts(
        Number(result.total ?? safeProducts.length)
      );
    } catch (err) {
      setError(
        err.message || 'Dashboard data load nahi ho paaya.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const publishedProducts = products.filter(
    (product) =>
      product.status !== 'draft' &&
      product.isActive !== false
  ).length;

  const draftProducts = products.filter(
    (product) => product.status === 'draft'
  ).length;

  const lowStockProducts = products.filter(
    (product) =>
      Number(product.stock || 0) <=
      Number(product.lowStockThreshold ?? 5)
  );

  const totalStock = products.reduce(
    (total, product) =>
      total + Math.max(0, Number(product.stock || 0)),
    0
  );

  const recentProducts = [...products]
    .sort((a, b) => {
      return (
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
      );
    })
    .slice(0, 5);

    

  const stats = [
    {
      title: 'Total Products',
      value: totalProducts,
      description: 'Products in your catalogue',
      icon: Package,
      theme: 'blue',
      footer: 'Manage your inventory',
      link: '/admin/products',
    },
    {
      title: 'Published Products',
      value: publishedProducts,
      description: 'Visible in current results',
      icon: CheckCircle2,
      theme: 'green',
      footer: 'Live catalogue',
      link: '/admin/products',
    },
    {
      title: 'Low Stock Alerts',
      value: lowStockProducts.length,
      description: 'Products needing attention',
      icon: AlertTriangle,
      theme: 'orange',
      footer: 'Check stock levels',
      link: '/admin/products',
    },
    {
      title: 'Draft Products',
      value: draftProducts,
      description: 'Unpublished listings',
      icon: FileEdit,
      theme: 'purple',
      footer: 'Complete your listings',
      link: '/admin/products',
    },
  ];

  const quickActions = [
    {
      title: 'Add New Product',
      description: 'Create a new product listing',
      icon: Plus,
      theme: 'blue',
      link: '/admin/products/add',
    },
    {
      title: 'Manage Products',
      description: 'Update products, prices and stock',
      icon: ShoppingBag,
      theme: 'green',
      link: '/admin/products',
    },
    {
      title: 'Manage Categories',
      description: 'Organise your product catalogue',
      icon: Layers,
      theme: 'orange',
      link: '/admin/categories',
    },
    {
      title: 'Promotional Banners',
      description: 'Manage homepage promotions',
      icon: Image,
      theme: 'purple',
      link: '/admin/banners',
    },
  ];

  return (
    <div className={styles.dashboard}>

      {/* PAGE INTRODUCTION */}

      <section className={styles.heroSection}>
        <div className={styles.heroContent}>
          <span className={styles.heroEyebrow}>
            <span className={styles.heroDot} />
            YOUR STORE AT A GLANCE
          </span>

          <h2>
            Store Overview
            <span>.</span>
          </h2>

          <p>
            Manage your products, inventory and store
            operations from one place.
          </p>

          <div className={styles.heroActions}>
            <Link
              to="/admin/products/add"
              className={styles.primaryButton}
            >
              <Plus size={18} />
              Add New Product
            </Link>

            <Link
              to="/admin/products"
              className={styles.secondaryButton}
            >
              View Products
              <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>

        <div className={styles.heroArtwork}>
          <div className={styles.artCircleOne} />
          <div className={styles.artCircleTwo} />

          <div className={styles.artCard}>
            <div className={styles.artCardTop}>
              <span className={styles.artIcon}>
                <ShoppingBag size={25} />
              </span>

              <span className={styles.artLive}>
                <i />
                LIVE STORE
              </span>
            </div>

            <div className={styles.artBrand}>
              APNA
              <strong>MENS WEAR</strong>
            </div>

            <div className={styles.artLine} />

            <div className={styles.artBottom}>
              <span>STORE MANAGEMENT</span>
              <ArrowUpRight size={18} />
            </div>
          </div>

          <div className={styles.floatingTag}>
            <CheckCircle2 size={15} />
            Your store is active
          </div>
        </div>
      </section>

      {/* SECTION HEADING */}

      <div className={styles.sectionHeading}>
        <div>
          <span className={styles.sectionEyebrow}>
            PERFORMANCE
          </span>

          <h3>Store Statistics</h3>

          <p>Your current catalogue performance.</p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={() => loadDashboard(true)}
          disabled={loading || refreshing}
        >
          <RefreshCw
            size={15}
            className={refreshing ? styles.spinning : ''}
          />

          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {/* ERROR */}

      {error && (
        <div className={styles.errorBox}>
          <AlertTriangle size={19} />

          <span>{error}</span>

          <button
            type="button"
            onClick={() => loadDashboard(true)}
          >
            Try Again
          </button>
        </div>
      )}

      {/* STATISTICS */}

      <section className={styles.statsGrid}>
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Link
              to={stat.link}
              className={styles.statCard}
              key={stat.title}
            >
              <div className={styles.statTop}>
                <span className={styles.statTitle}>
                  {stat.title}
                </span>

                <span
                  className={[
                    styles.statIcon,
                    styles[stat.theme],
                  ].join(' ')}
                >
                  <Icon size={21} strokeWidth={2} />
                </span>
              </div>

              <div className={styles.statValue}>
                {loading ? (
                  <span className={styles.skeletonValue} />
                ) : (
                  stat.value.toLocaleString('en-IN')
                )}
              </div>

              <p className={styles.statDescription}>
                {stat.description}
              </p>

              <div className={styles.statFooter}>
                <span>{stat.footer}</span>
                <ArrowUpRight size={16} />
              </div>
            </Link>
          );
        })}
      </section>

      {/* INVENTORY + QUICK ACTIONS */}

      <section className={styles.middleGrid}>

        {/* INVENTORY SUMMARY */}

        <article className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>
                INVENTORY
              </span>

              <h3>Inventory Overview</h3>

              <p>Current stock summary.</p>
            </div>

            <span className={styles.panelHeaderIcon}>
              <Boxes size={20} />
            </span>
          </div>

          <div className={styles.inventoryStats}>
            <div className={styles.inventoryBox}>
              <span className={styles.inventoryIconBlue}>
                <Package size={19} />
              </span>

              <div>
                <small>Total Products</small>

                <strong>
                  {loading ? '—' : totalProducts}
                </strong>
              </div>
            </div>

            <div className={styles.inventoryBox}>
              <span className={styles.inventoryIconGreen}>
                <Boxes size={19} />
              </span>

              <div>
                <small>Total Stock Units</small>

                <strong>
                  {loading
                    ? '—'
                    : totalStock.toLocaleString('en-IN')}
                </strong>
              </div>
            </div>

            <div className={styles.inventoryBox}>
              <span className={styles.inventoryIconOrange}>
                <AlertTriangle size={19} />
              </span>

              <div>
                <small>Low Stock Products</small>

                <strong>
                  {loading ? '—' : lowStockProducts.length}
                </strong>
              </div>
            </div>
          </div>

          <Link
            to="/admin/products"
            className={styles.panelLink}
          >
            Manage Inventory
            <ArrowRight size={17} />
          </Link>
        </article>

        {/* QUICK ACTIONS */}

        <article className={styles.panel}>
          <div className={styles.panelHeader}>
            <div>
              <span className={styles.panelEyebrow}>
                SHORTCUTS
              </span>

              <h3>Quick Actions</h3>

              <p>Common store operations.</p>
            </div>

            <span className={styles.panelHeaderIcon}>
              <TrendingUp size={20} />
            </span>
          </div>

          <div className={styles.quickActions}>
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <Link
                  to={action.link}
                  key={action.title}
                  className={styles.quickAction}
                >
                  <span
                    className={[
                      styles.quickIcon,
                      styles[action.theme],
                    ].join(' ')}
                  >
                    <Icon size={19} />
                  </span>

                  <span className={styles.quickText}>
                    <strong>{action.title}</strong>
                    <small>{action.description}</small>
                  </span>

                  <ChevronRightIcon />
                </Link>
              );
            })}
          </div>
        </article>
      </section>

      {/* RECENT PRODUCTS */}

      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <div>
            <span className={styles.panelEyebrow}>
              CATALOGUE ACTIVITY
            </span>

            <h3>Recently Added Products</h3>

            <p>
              Latest products added to your store.
            </p>
          </div>

          <Link
            to="/admin/products"
            className={styles.panelLink}
          >
            View All
            <ArrowRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className={styles.loadingState}>
            <RefreshCw
              size={21}
              className={styles.spinning}
            />

            Loading products...
          </div>
        ) : recentProducts.length === 0 ? (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>
              <Package size={27} />
            </span>

            <strong>No products added yet</strong>

            <p>
              Add your first sellable product to get started.
            </p>

            <Link
              to="/admin/products/add"
              className={styles.primaryButton}
            >
              <Plus size={17} />
              Add First Product
            </Link>
          </div>
        ) : (
          <div className={styles.productList}>
            {recentProducts.map((product) => {
              const image = getProductImage(product);
              const status = getProductStatus(product);

              return (
                <div
                  className={styles.productRow}
                  key={product._id}
                >
                  <div className={styles.productImage}>
                    {image ? (
                      <img
                        src={image}
                        alt={getProductName(product)}
                        loading="lazy"
                      />
                    ) : (
                      <Package size={23} />
                    )}
                  </div>

                  <div className={styles.productInfo}>
                    <strong>
                      {getProductName(product)}
                    </strong>

                    <small>
                      {getCategoryName(product)}
                    </small>
                  </div>

                  <div className={styles.productPrice}>
                    <strong>
                      {money(
                        product.pricePerPiece ??
                        product.price ??
                        0
                      )}
                    </strong>

                    <small>Per piece</small>
                  </div>

                  <div className={styles.productStock}>
                    <strong>
                      {Number(product.stock || 0)} pcs
                    </strong>

                    <small>Available stock</small>
                  </div>

                  <span
                    className={[
                      styles.statusBadge,
                      status === 'Published'
                        ? styles.statusPublished
                        : status === 'Draft'
                          ? styles.statusDraft
                          : styles.statusInactive,
                    ].join(' ')}
                  >
                    {status}
                  </span>

                  <Link
                    to={`/admin/products/edit/${product._id}`}
                    className={styles.viewProduct}
                    title="Edit product"
                  >
                    <Eye size={17} />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* LOW STOCK ALERT */}

      <section className={styles.lowStockPanel}>
        <div className={styles.lowStockIcon}>
          <AlertTriangle size={22} />
        </div>

        <div className={styles.lowStockContent}>
          <strong>Inventory Attention</strong>

          <p>
            {loading
              ? 'Checking inventory...'
              : lowStockProducts.length > 0
                ? `${lowStockProducts.length} product(s) have reached their low stock threshold. Please review inventory.`
                : 'No low stock products found in the loaded catalogue.'}
          </p>
        </div>

        <Link
          to="/admin/products"
          className={styles.lowStockLink}
        >
          Review Stock
          <ArrowRight size={16} />
        </Link>
      </section>

      {/* ANALYTICS PLACEHOLDER */}

      <section className={styles.analyticsPanel}>
        <div className={styles.panelHeader}>
          <div>
            <span className={styles.panelEyebrow}>
              BUSINESS ANALYTICS
            </span>

            <h3>Sales & Revenue Analytics</h3>

            <p>
              Sales performance will appear here when
              order analytics are connected.
            </p>
          </div>

          <span className={styles.analyticsIcon}>
            <TrendingUp size={21} />
          </span>
        </div>

        <div className={styles.analyticsEmpty}>
          <div className={styles.analyticsGraphic}>
            <div className={styles.analyticsBarOne} />
            <div className={styles.analyticsBarTwo} />
            <div className={styles.analyticsBarThree} />
            <div className={styles.analyticsBarFour} />
            <div className={styles.analyticsBarFive} />
          </div>

          <div>
            <strong>Analytics integration pending</strong>

            <p>
              Real order and payment data will be displayed
              here after the analytics API is connected.
            </p>
          </div>
        </div>
      </section>

      {/* DASHBOARD FOOT NOTE */}

      <div className={styles.dashboardNote}>
        <Clock3 size={14} />

        <span>
          Dashboard data is based on your current product
          catalogue.
        </span>
      </div>
    </div>
  );
}

function ChevronRightIcon() {
  return <ArrowRight size={17} className={styles.actionArrow} />;
}