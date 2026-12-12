import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import {
  UserRound,
  Package,
  LogOut,
  ShoppingBag,
  ArrowLeft,
  LoaderCircle,
  CalendarDays,
  FileText,
  ShieldCheck,
  ArrowUpRight,
  Truck,
  CreditCard,
} from 'lucide-react';

import {
  api,
  clearAuthSession,
} from '../../api/client.js';

import styles from './Account.module.css';

// API server URL for relative product images
const API_URL = String(import.meta.env.VITE_API_URL || '')
  .trim()
  .replace(/\/+$/, '');

const API_ORIGIN = API_URL
  .replace(/\/api$/i, '');

// Format Date
function formatDate(date) {
  if (!date) return 'Date unavailable';

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Date unavailable';
  }

  return parsedDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Format Amount
function formatAmount(amount) {
  return Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  });
}

// Order Status
function getStatus(order) {
  return String(order.orderStatus || 'placed').toLowerCase();
}

function getStatusLabel(status) {
  return status.replace(/[-_]/g, ' ');
}

// Customer Initials
function getInitials(name) {
  return String(name || 'Customer')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

// Get Product Image
function getOrderProductImage(item) {
  const product = item.product || item.productId || {};

  const images = [
    item.image,
    item.imageUrl,
    item.thumbnail,
    item.productImage,
    item.img,
    item.images?.[0],
    item.productImages?.[0],
    product.image,
    product.imageUrl,
    product.thumbnail,
    product.productImage,
    product.images?.[0],
  ];

  const image = images.find(
    (value) => typeof value === 'string' && value.trim()
  );

  if (!image) return '';

  const imageUrl = image.trim();

  // Already a complete URL
  if (
    imageUrl.startsWith('http://') ||
    imageUrl.startsWith('https://') ||
    imageUrl.startsWith('data:') ||
    imageUrl.startsWith('blob:')
  ) {
    return imageUrl;
  }

  // Resolve relative backend image path
  if (API_ORIGIN) {
    return `${API_ORIGIN}/${imageUrl.replace(/^\/+/, '')}`;
  }

  return imageUrl;
}

// Account Component
export default function Account() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  // Load Account Data
  useEffect(() => {
    let ignore = false;

    async function loadAccount() {
      try {
        setLoading(true);
        setError('');

        // Login is required for the account page itself.
        const userData = await api('/auth/me');
        const orderData = await api('/orders/my');

        if (ignore) return;

        const currentUser = userData.user || userData;

        const accountOrders = Array.isArray(orderData)
          ? orderData
          : orderData.orders || [];

        // Guest checkout tokens are stored on this browser.
        // Read both sessionStorage (older Checkout version)
        // and localStorage (persistent Checkout version).
        let guestOrderIds = [];

        try {
          const sessionIds = JSON.parse(
            sessionStorage.getItem('guest-order-ids') || '[]'
          );

          const localIds = JSON.parse(
            localStorage.getItem('guest-order-ids') || '[]'
          );

          guestOrderIds = [
            ...new Set([
              ...(Array.isArray(sessionIds) ? sessionIds : []),
              ...(Array.isArray(localIds) ? localIds : []),
            ].map(String)),
          ];
        } catch (storageError) {
          console.warn('Unable to read saved guest orders:', storageError);
        }

        const guestOrders = await Promise.all(
          guestOrderIds.map(async (orderId) => {
            let guestToken = '';

            try {
              guestToken =
                sessionStorage.getItem(`guest-order-token-${orderId}`) ||
                localStorage.getItem(`guest-order-token-${orderId}`) ||
                '';
            } catch {
              guestToken = '';
            }

            if (!guestToken) return null;

            try {
              const response = await api(`/orders/${encodeURIComponent(orderId)}`, {
                headers: {
                  'x-guest-order-token': guestToken,
                },
              });

              return response.order || null;
            } catch (guestOrderError) {
              // A token can be invalidated or an order may no longer exist.
              console.warn(
                `Unable to load guest order ${orderId}:`,
                guestOrderError.message
              );
              return null;
            }
          })
        );

        // Merge account orders and verified guest orders.
        // The backend verifies each guest token before returning an order.
        const mergedOrders = [
          ...accountOrders,
          ...guestOrders.filter(Boolean),
        ];

        const uniqueOrders = Array.from(
          new Map(
            mergedOrders
              .filter((order) => order?._id)
              .map((order) => [String(order._id), order])
          ).values()
        ).sort(
          (a, b) =>
            new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );

        setUser(currentUser);
        setOrders(uniqueOrders);

        window.dispatchEvent(
          new CustomEvent('auth-changed', {
            detail: { authenticated: true },
          })
        );
      } catch (err) {
        if (ignore) return;

        if (
          err.status === 401 ||
          err.statusCode === 401
        ) {
          clearAuthSession();

          window.dispatchEvent(
            new CustomEvent('auth-changed', {
              detail: { authenticated: false },
            })
          );

          navigate('/login', { replace: true });
          return;
        }

        setError(
          err.message || 'Unable to load your account.'
        );
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    loadAccount();

    return () => {
      ignore = true;
    };
  }, [navigate]);

  // Logout
  function handleLogout() {
    try {
      setLoggingOut(true);

      clearAuthSession();

      window.dispatchEvent(
        new CustomEvent('auth-changed', {
          detail: { authenticated: false },
        })
      );

      setUser(null);
      setOrders([]);

      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to logout.');
      setLoggingOut(false);
    }
  }

  // Loading Screen
  if (loading) {
    return (
      <main className={styles.status}>
        <div className={styles.loadingIcon}>
          <LoaderCircle size={34} />
        </div>

        <h2>Preparing Your Account</h2>

        <p>Please wait while we load your details.</p>
      </main>
    );
  }

  // Account Error
  if (error && !user) {
    return (
      <main className={styles.status}>
        <div className={styles.statusIcon}>
          <UserRound size={34} />
        </div>

        <h2>Account Unavailable</h2>

        <p>{error}</p>

        <Link to="/login" className={styles.statusButton}>
          Login to Continue
        </Link>

        <Link to="/" className={styles.statusBack}>
          Back to Home
        </Link>
      </main>
    );
  }

  // Guest Screen
  if (!user) {
    return (
      <main className={styles.status}>
        <div className={styles.statusIcon}>
          <UserRound size={34} />
        </div>

        <span className={styles.statusEyebrow}>
          APNA MENS WEAR
        </span>

        <h2>Welcome to Your Account</h2>

        <p>
          Login to manage your profile and keep track of
          your orders.
        </p>

        <Link to="/login" className={styles.statusButton}>
          Login / Register
        </Link>

        <Link to="/" className={styles.statusBack}>
          Back to Home
        </Link>
      </main>
    );
  }

  const customerName =
    user.name || user.fullName || 'Customer';

  const customerEmail =
    user.email || 'Email not available';

  const customerPhone =
    user.phone || user.mobile || 'Not available';

  // Total Pieces
  const totalPieces = orders.reduce((total, order) => {
    return (
      total +
      (order.items || []).reduce(
        (sum, item) => sum + Number(item.qty || 0),
        0
      )
    );
  }, 0);

  // Delivered Orders
  const deliveredOrders = orders.filter(
    (order) => getStatus(order) === 'delivered'
  ).length;

  return (
    <main className={styles.page}>
      <div className={styles.container}>

        {/* TOP NAVIGATION */}
        <div className={styles.topNavigation}>
          <Link to="/" className={styles.backLink}>
            <ArrowLeft size={16} />
            <span>Back to Store</span>
          </Link>

          <span className={styles.accountLabel}>
            CUSTOMER ACCOUNT
          </span>
        </div>

        {/* HEADER */}
        <header className={styles.header}>
          <div>
            <h1>
              My <span>Account.</span>
            </h1>

            <p>
              Manage your profile, track orders and stay
              connected with APNA MENS WEAR.
            </p>
          </div>

          <div className={styles.memberBadge}>
            <ShieldCheck size={18} />
            <span>Verified Customer</span>
          </div>
        </header>

        <div className={styles.layout}>

          {/* PROFILE CARD */}
          <aside className={styles.profileCard}>

            <div className={styles.profileTop}>
              <span className={styles.profileTag}>
                CUSTOMER PROFILE
              </span>

              <span className={styles.profileDot} />
            </div>

            <div className={styles.avatar}>
              <span>{getInitials(customerName)}</span>
            </div>

            <div className={styles.profileIdentity}>
              <h2>{customerName}</h2>
              <p>{customerEmail}</p>
            </div>

            <div className={styles.profileDivider} />

            <div className={styles.profileDetails}>

              <div className={styles.detailItem}>
                <span className={styles.detailIcon}>
                  <UserRound size={16} />
                </span>

                <div>
                  <span className={styles.detailLabel}>
                    Full Name
                  </span>

                  <strong>{customerName}</strong>
                </div>
              </div>

              <div className={styles.detailItem}>
                <span className={styles.detailIcon}>
                  <CreditCard size={16} />
                </span>

                <div>
                  <span className={styles.detailLabel}>
                    Mobile Number
                  </span>

                  <strong>{customerPhone}</strong>
                </div>
              </div>

              <div className={styles.detailItem}>
                <span className={styles.detailIcon}>
                  <ShieldCheck size={16} />
                </span>

                <div>
                  <span className={styles.detailLabel}>
                    Account Status
                  </span>

                  <strong className={styles.activeStatus}>
                    Active Member
                  </strong>
                </div>
              </div>

            </div>

            <div className={styles.profileFooter}>
              <div>
                <ShieldCheck size={15} />
                <span>Your account is protected</span>
              </div>

              <button
                type="button"
                className={styles.logoutButton}
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? (
                  <LoaderCircle
                    size={17}
                    className={styles.loader}
                  />
                ) : (
                  <LogOut size={17} />
                )}

                {loggingOut ? 'Logging Out...' : 'Logout'}
              </button>
            </div>

          </aside>

          {/* MAIN CONTENT */}
          <section className={styles.mainContent}>

            {/* STATS */}
            <div className={styles.statsGrid}>

              <div className={styles.statCard}>
                <div className={styles.statIcon}>
                  <Package size={21} />
                </div>

                <div>
                  <span>Total Orders</span>
                  <strong>{orders.length}</strong>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon}>
                  <ShoppingBag size={21} />
                </div>

                <div>
                  <span>Total Pieces</span>
                  <strong>{totalPieces}</strong>
                </div>
              </div>

              <div className={styles.statCard}>
                <div className={styles.statIcon}>
                  <Truck size={21} />
                </div>

                <div>
                  <span>Delivered</span>
                  <strong>{deliveredOrders}</strong>
                </div>
              </div>

            </div>

            {/* MY ORDERS */}
            <section className={styles.content}>

              <div className={styles.sectionHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>
                    ORDER HISTORY
                  </span>

                  <h2>My Orders</h2>

                  <p>
                    All your purchases in one place.
                  </p>
                </div>

                <span className={styles.orderCount}>
                  {orders.length} ORDERS
                </span>
              </div>

              {error && (
                <p role="alert" className={styles.message}>
                  {error}
                </p>
              )}

              {/* EMPTY ORDERS */}
              {orders.length === 0 ? (
                <div className={styles.emptyOrders}>

                  <div className={styles.emptyIcon}>
                    <ShoppingBag size={35} />
                  </div>

                  <span className={styles.emptyEyebrow}>
                    YOUR STYLE JOURNEY STARTS HERE
                  </span>

                  <h3>No Orders Yet</h3>

                  <p>
                    You haven't placed any orders yet.
                    Explore our collection and find your
                    next favourite outfit.
                  </p>

                  <Link
                    to="/shop"
                    className={styles.shopButton}
                  >
                    Start Shopping
                    <ArrowUpRight size={17} />
                  </Link>

                </div>
              ) : (

                /* ORDERS LIST */
                <div className={styles.ordersList}>

                  {orders.map((order, index) => {
                    const status = getStatus(order);

                    const items = Array.isArray(order.items)
                      ? order.items
                      : [];

                    const totalQuantity = items.reduce(
                      (total, item) =>
                        total + Number(item.qty || 0),
                      0
                    );

                    const orderNumber =
                      order.challanNo || order._id;

                    return (
                      <article
                        className={styles.orderCard}
                        key={order._id || index}
                      >

                        {/* ORDER TOP */}
                        <div className={styles.orderTop}>

                          <div className={styles.orderNumber}>
                            <span>ORDER NUMBER</span>

                            <strong>
                              #{String(orderNumber || '').slice(-12)}
                            </strong>
                          </div>

                          <span
                            className={`${styles.orderStatus} ${styles[
                              `status_${status.replace(
                                /[^a-z0-9_-]/g,
                                ''
                              )}`
                              ] || ''
                              }`}
                          >
                            <span className={styles.statusDot} />
                            {getStatusLabel(status)}
                          </span>

                        </div>

                        {/* ORDER META */}
                        <div className={styles.orderMeta}>
                          <span>
                            <CalendarDays size={15} />
                            {formatDate(order.createdAt)}
                          </span>

                          <span>
                            <Package size={15} />
                            {totalQuantity} Pieces
                          </span>
                        </div>

                        {/* ORDER PRODUCTS WITH IMAGES */}
                        <div className={styles.orderProducts}>

                          {items.map((item, itemIndex) => {
                            const productImage =
                              getOrderProductImage(item);

                            return (
                              <div
                                className={styles.orderProduct}
                                key={`${order._id}-${itemIndex}`}
                              >

                                <div className={styles.productInfo}>

                                  {/* PRODUCT IMAGE */}
                                  <div className={styles.productImage}>
                                    {productImage ? (
                                      <img
                                        src={productImage}
                                        alt={
                                          item.name ||
                                          item.title ||
                                          'Ordered Product'
                                        }
                                        loading="lazy"
                                        onError={(event) => {
                                          event.currentTarget.style.display =
                                            'none';

                                          const fallback =
                                            event.currentTarget
                                              .nextElementSibling;

                                          if (fallback) {
                                            fallback.style.display = 'flex';
                                          }
                                        }}
                                      />
                                    ) : null}

                                    {/* FALLBACK */}
                                    <div
                                      className={
                                        styles.productImageFallback
                                      }
                                      style={{
                                        display: productImage
                                          ? 'none'
                                          : 'flex',
                                      }}
                                    >
                                      <ShoppingBag size={22} />
                                    </div>
                                  </div>

                                  {/* PRODUCT DETAILS */}
                                  <div className={styles.productDetails}>
                                    <strong>
                                      {item.name ||
                                        item.title ||
                                        item.product?.name ||
                                        'Product'}
                                    </strong>

                                    <small>
                                      {item.colorName ||
                                        item.color ||
                                        'Standard'}

                                      {item.size
                                        ? ` · Size ${item.size}`
                                        : ''}
                                    </small>

                                    {item.price !== undefined && (
                                      <small>
                                        ₹{formatAmount(item.price)}
                                      </small>
                                    )}
                                  </div>

                                </div>

                                {/* QUANTITY */}
                                <span
                                  className={styles.productQuantity}
                                >
                                  × {item.qty || 0}
                                </span>

                              </div>
                            );
                          })}

                        </div>

                        {/* ORDER BOTTOM */}
                        <div className={styles.orderBottom}>

                          <div>
                            <span>Payment Status</span>

                            <strong>
                              {order.paymentStatus || 'Pending'}
                            </strong>
                          </div>

                          <div>
                            <span>GST</span>

                            <strong>
                              ₹{formatAmount(order.gstAmount)}
                            </strong>
                          </div>

                          <div className={styles.totalAmount}>
                            <span>Total Amount</span>

                            <strong>
                              ₹{formatAmount(order.totalAmount)}
                            </strong>
                          </div>

                        </div>

                        {/* ORDER ACTIONS */}
                        <div className={styles.orderActions}>

                          {order._id && (
                            <Link
                              to={`/account/orders/${order._id}`}
                              className={styles.orderDetailsLink}
                            >
                              <FileText size={15} />
                              Order Details
                              <ArrowUpRight size={14} />
                            </Link>
                          )}

                          {order._id && (
                            <a
                              href={`/api/orders/${order._id}/challan`}
                              className={styles.orderDetailsLink}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <FileText size={15} />
                              Download Challan
                            </a>
                          )}

                        </div>

                      </article>
                    );
                  })}

                </div>
              )}

            </section>

          </section>

        </div>

        {/* FOOTER */}
        <div className={styles.bottomNote}>
          <span>APNA MENS WEAR</span>
          <span>CRAFTED FOR YOUR STYLE.</span>
        </div>

      </div>
    </main>
  );
}