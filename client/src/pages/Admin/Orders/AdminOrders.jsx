import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

import { api } from '../../../api/client.js';
import styles from './AdminOrders.module.css';

const money = (value) =>
  `₹${Number(value || 0).toLocaleString('en-IN')}`;

const STATUSES = [
  'pending',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

// Sheet band hone ke animation ka time (CSS ke saath same rakhein)
const SHEET_ANIMATION_MS = 350;

const statusClass = (status) =>
  styles[`status_${String(status || 'pending').toLowerCase()}`] || '';

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const [selected, setSelected] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState('');

  const closeTimer = useRef(null);

  async function loadOrders() {
    setLoading(true);
    setError('');

    try {
      const data = await api('/orders');
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || 'Orders load nahi ho sake.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();

    return () => clearTimeout(closeTimer.current);
  }, []);

  // =====================================
  // DETAILS SHEET: neeche se upar slide
  // =====================================

  function openDetails(order) {
    clearTimeout(closeTimer.current);
    setSelected(order);

    // Do frames baad open class lagti hai, taaki slide-up animation chale
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setSheetOpen(true));
    });
  }

  function closeDetails() {
    setSheetOpen(false);

    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      setSelected(null);
    }, SHEET_ANIMATION_MS);
  }

  // Escape se band + peeche ka scroll lock
  useEffect(() => {
    if (!selected) return undefined;

    const content = document.getElementById('admin-page-content');
    const previousOverflow = content?.style.overflow;

    if (content) content.style.overflow = 'hidden';

    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeDetails();
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);

      if (content) content.style.overflow = previousOverflow || '';
    };
  }, [selected]);

  async function updateStatus(id, newStatus) {
    try {
      setUpdatingStatus(newStatus);
      setError('');

      await api(`/orders/${id}/status`, {
        method: 'PUT',
        body: { orderStatus: newStatus },
      });

      setOrders((previous) =>
        previous.map((order) =>
          order._id === id
            ? { ...order, orderStatus: newStatus }
            : order
        )
      );

      closeDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingStatus('');
    }
  }

  const filtered = orders.filter((order) => {
    const customer =
      order.user?.name ||
      order.shippingAddress?.fullName ||
      '';

    const orderStatus = order.orderStatus || 'pending';

    const query = search.toLowerCase();

    const matchSearch =
      customer.toLowerCase().includes(query) ||
      String(order.challanNo || order._id)
        .toLowerCase()
        .includes(query);

    const matchStatus =
      status === 'all' || orderStatus === status;

    return matchSearch && matchStatus;
  });

  const totalRevenue = orders.reduce(
    (sum, order) =>
      sum + Number(order.totalAmount || 0),
    0
  );

  const selectedStatus = selected?.orderStatus || 'pending';

  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h2>Orders Management</h2>
          <p>Manage customer orders and delivery status.</p>
        </div>

        <button
          type="button"
          className={styles.secondaryButton}
          onClick={loadOrders}
        >
          Refresh Orders
        </button>
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span>Total Orders</span>
          <strong>{orders.length}</strong>
        </div>

        <div className={styles.stat}>
          <span>Pending Orders</span>
          <strong>
            {orders.filter(
              (o) => o.orderStatus === 'pending'
            ).length}
          </strong>
        </div>

        <div className={styles.stat}>
          <span>Delivered</span>
          <strong>
            {orders.filter(
              (o) => o.orderStatus === 'delivered'
            ).length}
          </strong>
        </div>

        <div className={styles.stat}>
          <span>Order Value</span>
          <strong>{money(totalRevenue)}</strong>
        </div>
      </div>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <input
            className={styles.input}
            placeholder="Search order or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className={styles.select}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All Status</option>

            {STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className={styles.error}>{error}</div>
        )}

        {loading ? (
          <div className={styles.empty}>Loading orders...</div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>No orders found.</div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((order) => (
                  <tr key={order._id}>
                    <td>
                      {order.challanNo || order._id.slice(-8)}
                    </td>

                    <td>
                      {order.user?.name ||
                        order.shippingAddress?.fullName ||
                        'Customer'}
                    </td>

                    <td>
                      {order.shippingAddress?.phone ||
                        order.user?.phone ||
                        '-'}
                    </td>

                    <td>{order.items?.length || 0}</td>

                    <td>{money(order.totalAmount)}</td>

                    <td>
                      <span className={styles.badge}>
                        {order.paymentStatus ||
                          order.paymentMethod ||
                          'Pending'}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`${styles.badge} ${statusClass(
                          order.orderStatus
                        )}`}
                      >
                        {order.orderStatus || 'pending'}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => openDetails(order)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ORDER DETAILS: neeche se 70% screen ki sheet */}

      {selected && (
        <div
          className={`${styles.sheetRoot} ${
            sheetOpen ? styles.sheetRootOpen : ''
          }`}
        >
          <button
            type="button"
            className={styles.sheetOverlay}
            onClick={closeDetails}
            aria-label="Close order details"
          />

          <section
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-sheet-title"
          >
            <div className={styles.sheetHandle} />

            <header className={styles.sheetHeader}>
              <div>
                <h2 id="order-sheet-title">Order Details</h2>

                <p>
                  Order: {selected.challanNo || selected._id}
                </p>
              </div>

              <button
                type="button"
                className={styles.sheetClose}
                onClick={closeDetails}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>

            <div className={styles.sheetBody}>
              <div className={styles.infoGrid}>
                <div className={styles.infoItem}>
                  <span>Customer</span>

                  <strong>
                    {selected.shippingAddress?.fullName ||
                      selected.user?.name ||
                      'Customer'}
                  </strong>
                </div>

                <div className={styles.infoItem}>
                  <span>Phone</span>

                  <strong>
                    {selected.shippingAddress?.phone ||
                      selected.user?.phone ||
                      '-'}
                  </strong>
                </div>

                <div className={styles.infoItem}>
                  <span>Total</span>
                  <strong>{money(selected.totalAmount)}</strong>
                </div>

                <div className={styles.infoItem}>
                  <span>Status</span>

                  <strong>
                    <span
                      className={`${styles.badge} ${statusClass(
                        selectedStatus
                      )}`}
                    >
                      {selectedStatus}
                    </span>
                  </strong>
                </div>

                <div
                  className={`${styles.infoItem} ${styles.infoWide}`}
                >
                  <span>Address</span>

                  <strong>
                    {selected.shippingAddress?.line1 || '-'}
                    {selected.shippingAddress?.city
                      ? `, ${selected.shippingAddress.city}`
                      : ''}
                    {selected.shippingAddress?.state
                      ? `, ${selected.shippingAddress.state}`
                      : ''}
                    {selected.shippingAddress?.pincode
                      ? ` - ${selected.shippingAddress.pincode}`
                      : ''}
                  </strong>
                </div>
              </div>

              {Array.isArray(selected.items) &&
                selected.items.length > 0 && (
                  <>
                    <h3 className={styles.sheetSubheading}>
                      Items ({selected.items.length})
                    </h3>

                    <div className={styles.itemList}>
                      {selected.items.map((item, index) => (
                        <div
                          className={styles.itemRow}
                          key={`${selected._id}-${index}`}
                        >
                          <div>
                            <strong>
                              {item.name || item.title || 'Product'}
                            </strong>

                            <small>
                              {item.colorName || item.color || 'Standard'}
                              {item.size ? ` · Size ${item.size}` : ''}
                            </small>
                          </div>

                          <span>× {item.qty || 0}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}

              <h3 className={styles.sheetSubheading}>
                Update Order Status
              </h3>

              <div className={styles.statusButtons}>
                {STATUSES.map((item) => (
                  <button
                    type="button"
                    key={item}
                    className={
                      selectedStatus === item
                        ? styles.statusCurrent
                        : styles.statusButton
                    }
                    disabled={
                      selectedStatus === item || Boolean(updatingStatus)
                    }
                    onClick={() => updateStatus(selected._id, item)}
                  >
                    {updatingStatus === item ? 'Updating...' : item}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}