import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  ShoppingBag,
  ArrowLeft,
  RefreshCw,
  LoaderCircle,
  ChevronDown,
} from 'lucide-react';

import {
  api,
  getAuthToken,
} from '../../api/client.js';

import styles from './MyOrders.module.css';

const GUEST_ORDER_IDS_KEY = 'guest-order-ids';

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

function formatDate(date) {
  if (!date) return 'Date unavailable';

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return 'Date unavailable';
  }

  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function money(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  });
}

function getStatus(order) {
  return String(order.orderStatus || 'placed')
    .toLowerCase()
    .replace(/[-_]/g, ' ');
}

// Status ke hisaab se badge ka colour
function getTone(status) {
  if (/deliver|complete/.test(status)) return 'success';
  if (/cancel|return|fail|refund/.test(status)) return 'danger';
  if (/ship|dispatch|transit|out for/.test(status)) return 'info';
  return 'pending';
}

function getGuestOrderIds() {
  try {
    const ids = JSON.parse(
      localStorage.getItem(GUEST_ORDER_IDS_KEY) || '[]'
    );

    return Array.isArray(ids)
      ? [...new Set(ids.map(String))]
      : [];
  } catch {
    return [];
  }
}

function getGuestToken(orderId) {
  try {
    return (
      localStorage.getItem(
        `guest-order-token-${orderId}`
      ) ||
      sessionStorage.getItem(
        `guest-order-token-${orderId}`
      ) ||
      ''
    );
  } catch {
    return '';
  }
}

function getProductImage(item) {
  const product = item.product || item.productId || {};

  let image =
    item.image ||
    item.imageUrl ||
    item.thumbnail ||
    product.image ||
    product.imageUrl ||
    product.primaryImage ||
    product.images?.[0];

  if (image && typeof image === 'object') {
    image = image.url || image.src || '';
  }

  if (!image) return '';

  if (/^https?:\/\//i.test(image)) {
    return image;
  }

  const base = String(
    import.meta.env.VITE_API_URL || ''
  )
    .trim()
    .replace(/\/api\/?$/i, '')
    .replace(/\/+$/, '');

  return base
    ? `${base}/${String(image).replace(/^\/+/, '')}`
    : image;
}

function formatSizes(sizeBreakup) {
  if (!sizeBreakup) return '';

  return Object.entries(sizeBreakup)
    .filter(([, qty]) => Number(qty) > 0)
    .map(([size, qty]) => `${size} × ${qty}`)
    .join(', ');
}

// ---------------------------------------------
// COMPONENT
// ---------------------------------------------

export default function MyOrders() {
  const [orders, setOrders] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState('');

  async function loadAccountOrders() {
    const token = getAuthToken();

    // Guest user ke liye account API call nahi karni.
    if (!token) {
      return [];
    }

    try {
      const response = await api('/orders/my');

      if (Array.isArray(response)) {
        return response;
      }

      return Array.isArray(response.orders)
        ? response.orders
        : [];
    } catch (err) {
      console.warn(
        'Account orders could not be loaded:',
        err.message
      );

      return [];
    }
  }

  async function loadGuestOrders() {
    const guestIds = getGuestOrderIds();

    if (guestIds.length === 0) {
      return [];
    }

    const results = await Promise.all(
      guestIds.map(async (id) => {
        const token = getGuestToken(id);

        if (!token) {
          console.warn(
            `Guest token missing for order ${id}`
          );

          return null;
        }

        try {
          const response = await api(
            `/orders/${encodeURIComponent(id)}`,
            {
              headers: {
                'x-guest-order-token': token,
              },
            }
          );

          return response.order || null;
        } catch (err) {
          console.warn(
            `Guest order ${id} could not be loaded:`,
            err.message
          );

          return null;
        }
      })
    );

    return results.filter(Boolean);
  }

  async function loadOrders(isRefresh = false) {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');

      const [accountOrders, guestOrders] =
        await Promise.all([
          loadAccountOrders(),
          loadGuestOrders(),
        ]);

      const combined = [
        ...accountOrders,
        ...guestOrders,
      ];

      // Duplicate order IDs hatao.
      const unique = Array.from(
        new Map(
          combined
            .filter((order) => order?._id)
            .map((order) => [
              String(order._id),
              order,
            ])
        ).values()
      );

      // Latest order pehle.
      unique.sort(
        (a, b) =>
          new Date(b.createdAt || 0) -
          new Date(a.createdAt || 0)
      );

      setOrders(unique);
    } catch (err) {
      console.error('My Orders Error:', err);

      setError(
        err.message || 'Unable to load your orders.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  // ---------------------------------------------
  // LOADING
  // ---------------------------------------------

  if (loading) {
    return (
      <main className={styles.loading}>
        <LoaderCircle
          size={28}
          className={styles.spin}
        />

        <p>Loading your orders…</p>
      </main>
    );
  }

  const totalPieces = orders.reduce(
    (sum, order) =>
      sum +
      (order.items || []).reduce(
        (qty, item) =>
          qty + Number(item.qty || 0),
        0
      ),
    0
  );

  // ---------------------------------------------
  // PAGE
  // ---------------------------------------------

  return (
    <main className={styles.page}>
      <div className={styles.container}>

        <Link to="/shop" className={styles.backLink}>
          <ArrowLeft size={15} />
          Continue shopping
        </Link>

        <header className={styles.header}>
          <div>
            <h1>My orders</h1>

            <p>
              {orders.length}{' '}
              {orders.length === 1 ? 'order' : 'orders'}
              {' '}· {totalPieces}{' '}
              {totalPieces === 1 ? 'piece' : 'pieces'}
            </p>
          </div>

          <button
            type="button"
            className={styles.refreshButton}
            onClick={() => loadOrders(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={15}
              className={refreshing ? styles.spin : ''}
            />
            Refresh
          </button>
        </header>

        {error && (
          <div className={styles.error} role="alert">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => loadOrders(true)}
            >
              Try again
            </button>
          </div>
        )}

        {!error && orders.length === 0 ? (
          <section className={styles.empty}>
            <ShoppingBag size={30} />

            <h2>No orders yet</h2>

            <p>
              Orders you place will show up here.
            </p>

            <Link to="/shop">Browse the shop</Link>
          </section>
        ) : (
          <section className={styles.ordersList}>
            {orders.map((order) => {
              const items = Array.isArray(order.items)
                ? order.items
                : [];

              const address = order.shippingAddress || {};
              const status = getStatus(order);

              const cityLine =
                [address.city, address.state, address.pincode]
                  .filter(Boolean)
                  .join(', ') || 'Address unavailable';

              return (
                <article
                  className={styles.orderCard}
                  key={order._id}
                >
                  {/* HEADER */}
                  <div className={styles.orderHeader}>
                    <div className={styles.orderId}>
                      <strong>
                        #{order.challanNo || order._id}
                      </strong>
                      <small>
                        {formatDate(order.createdAt)}
                      </small>
                    </div>

                    <span
                      className={styles.pill}
                      data-tone={getTone(status)}
                    >
                      {status}
                    </span>

                    <div className={styles.orderTotal}>
                      <small>Total</small>
                      <strong>
                        ₹{money(order.totalAmount)}
                      </strong>
                    </div>
                  </div>

                  {/* ITEMS */}
                  <ul className={styles.items}>
                    {items.map((item, index) => {
                      const image = getProductImage(item);
                      const sizes = formatSizes(item.sizeBreakup);

                      return (
                        <li
                          className={styles.item}
                          key={`${order._id}-${index}`}
                        >
                          <div className={styles.thumb}>
                            {image ? (
                              <img
                                src={image}
                                alt={item.name || 'Product'}
                                loading="lazy"
                                onError={(event) => {
                                  event.currentTarget.style.display =
                                    'none';
                                }}
                              />
                            ) : (
                              <ShoppingBag size={16} />
                            )}
                          </div>

                          <div className={styles.itemInfo}>
                            <strong>
                              {item.name ||
                                item.product?.name ||
                                'Product'}
                            </strong>

                            <span>
                              {item.colorName ||
                                item.color ||
                                'Standard'}
                              {sizes ? ` · ${sizes}` : ''}
                            </span>
                          </div>

                          <div className={styles.itemPrice}>
                            <strong>₹{money(item.price)}</strong>
                            <span>Qty {item.qty || 0}</span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {/* DETAILS (collapsed) */}
                  <details className={styles.details}>
                    <summary>
                      <span>Order details</span>
                      <ChevronDown size={16} />
                    </summary>

                    <div className={styles.detailsBody}>
                      <dl className={styles.facts}>
                        <div>
                          <dt>Payment</dt>
                          <dd>
                            {order.payment?.method ||
                              order.paymentMethod ||
                              'N/A'}
                            {' — '}
                            {order.payment?.status ||
                              order.paymentStatus ||
                              'Pending'}
                          </dd>
                        </div>

                        <div>
                          <dt>Shipping</dt>
                          <dd>
                            {order.shipping?.status || 'Pending'}
                          </dd>
                        </div>

                        <div className={styles.wide}>
                          <dt>Deliver to</dt>
                          <dd>
                            {[address.fullName, address.line1]
                              .filter(Boolean)
                              .join(', ')}
                            {address.fullName || address.line1
                              ? ', '
                              : ''}
                            {cityLine}
                            {address.phone
                              ? ` · ${address.phone}`
                              : ''}
                          </dd>
                        </div>
                      </dl>

                      <dl className={styles.amounts}>
                        <div>
                          <dt>Subtotal</dt>
                          <dd>₹{money(order.subtotal)}</dd>
                        </div>
                        <div>
                          <dt>GST</dt>
                          <dd>₹{money(order.gstAmount)}</dd>
                        </div>
                        <div>
                          <dt>Shipping</dt>
                          <dd>₹{money(order.shippingCharge)}</dd>
                        </div>
                        <div className={styles.grandTotal}>
                          <dt>Total</dt>
                          <dd>₹{money(order.totalAmount)}</dd>
                        </div>
                      </dl>
                    </div>
                  </details>
                </article>
              );
            })}
          </section>
        )}
      </div>
    </main>
  );
}