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

function formatAmount(amount) {
  return Number(amount || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  });
}

function getStatus(order) {
  return String(order.orderStatus || 'placed').toLowerCase();
}

function getStatusLabel(status) {
  return status.replace(/[-_]/g, ' ');
}

function getInitials(name) {
  return String(name || 'Customer')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export default function Account() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function loadAccount() {
      try {
        setLoading(true);
        setError('');

        const [userData, orderData] = await Promise.all([
          api('/auth/me'),
          api('/orders/my'),
        ]);

        if (ignore) return;

        const currentUser = userData.user || userData;

        setUser(currentUser);

        setOrders(
          Array.isArray(orderData)
            ? orderData
            : orderData.orders || []
        );

        window.dispatchEvent(
          new CustomEvent('auth-changed', {
            detail: { authenticated: true },
          })
        );
      } catch (err) {
        if (ignore) return;

        // Invalid or expired session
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

  function handleLogout() {
    try {
      setLoggingOut(true);

      // Clear saved authentication session
      clearAuthSession();

      // Notify navbar
      window.dispatchEvent(
        new CustomEvent('auth-changed', {
          detail: { authenticated: false },
        })
      );

      // Clear customer information
      setUser(null);
      setOrders([]);

      // Redirect to login
      navigate('/login', { replace: true });

    } catch (err) {
      setError(err.message || 'Unable to logout.');
      setLoggingOut(false);
    }
  }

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

  const totalPieces = orders.reduce((total, order) => {
    return (
      total +
      (order.items || []).reduce(
        (sum, item) => sum + Number(item.qty || 0),
        0
      )
    );
  }, 0);

  const deliveredOrders = orders.filter(
    (order) => getStatus(order) === 'delivered'
  ).length;

  return (
    <main className={styles.page}>
      <div className={styles.container}>

        <div className={styles.topNavigation}>
          <Link to="/" className={styles.backLink}>
            <ArrowLeft size={16} />
            <span>Back to Store</span>
          </Link>

          <span className={styles.accountLabel}>
            CUSTOMER ACCOUNT
          </span>
        </div>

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

                  <Link to="/shop" className={styles.shopButton}>
                    Start Shopping
                    <ArrowUpRight size={17} />
                  </Link>

                </div>
              ) : (
                <div className={styles.ordersList}>

                  {orders.map((order, index) => {
                    const status = getStatus(order);

                    const totalQuantity = (
                      order.items || []
                    ).reduce(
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

                        <div className={styles.orderTop}>

                          <div className={styles.orderNumber}>
                            <span>ORDER NUMBER</span>

                            <strong>
                              #{String(orderNumber || '').slice(-12)}
                            </strong>
                          </div>

                          <span
                            className={`${styles.orderStatus} ${
                              styles[
                                `status_${status.replace(/[^a-z0-9_-]/g, '')}`
                              ] || ''
                            }`}
                          >
                            <span className={styles.statusDot} />
                            {getStatusLabel(status)}
                          </span>

                        </div>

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

                        <div className={styles.orderProducts}>
                          {(order.items || []).map(
                            (item, itemIndex) => (
                              <div
                                className={styles.orderProduct}
                                key={`${order._id}-${itemIndex}`}
                              >
                                <div className={styles.productInfo}>
                                  <div className={styles.productIcon}>
                                    <ShoppingBag size={17} />
                                  </div>

                                  <div>
                                    <strong>
                                      {item.name || item.title || 'Product'}
                                    </strong>

                                    <small>
                                      {item.colorName || item.color || 'Standard'}
                                      {item.size ? ` · Size ${item.size}` : ''}
                                    </small>
                                  </div>
                                </div>

                                <span className={styles.productQuantity}>
                                  × {item.qty || 0}
                                </span>
                              </div>
                            )
                          )}
                        </div>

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

        <div className={styles.bottomNote}>
          <span>APNA MENS WEAR</span>
          <span>CRAFTED FOR YOUR STYLE.</span>
        </div>

      </div>
    </main>
  );
}