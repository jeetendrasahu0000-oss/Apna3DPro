import { useEffect, useRef, useState } from 'react';
import { X, Phone, Mail } from 'lucide-react';

import { api } from '../../../api/client.js';
import styles from './AdminCustomers.module.css';

// Sheet band hone ke animation ka time (CSS ke saath same rakhein)
const SHEET_ANIMATION_MS = 350;

const getName = (customer) =>
  customer?.name || customer?.fullName || 'Customer';

const getInitial = (customer) =>
  getName(customer).trim().charAt(0).toUpperCase() || 'C';

const formatDate = (date) =>
  date ? new Date(date).toLocaleDateString('en-IN') : '-';

export default function AdminCustomers() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [selected, setSelected] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const closeTimer = useRef(null);

  async function loadCustomers() {
    setLoading(true);
    setError('');

    try {
      const data = await api('/customers/admin');
      setCustomers(data.customers || []);
    } catch (err) {
      setError(err.message || 'Customers load nahi ho sake.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCustomers();

    return () => clearTimeout(closeTimer.current);
  }, []);

  // =====================================
  // DETAILS SHEET: neeche se upar slide
  // =====================================

  function openDetails(customer) {
    clearTimeout(closeTimer.current);
    setSelected(customer);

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

  const filtered = customers.filter((customer) => {
    const name = customer.name || customer.fullName || '';
    const phone = customer.phone || '';
    const email = customer.email || '';

    const query = search.toLowerCase();

    return (
      name.toLowerCase().includes(query) ||
      phone.includes(search) ||
      email.toLowerCase().includes(query)
    );
  });

  const selectedActive = selected?.isActive !== false;

  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h2>Customers</h2>
          <p>View your registered customers and shopping activity.</p>
        </div>

        <button
          type="button"
          className={styles.secondaryButton}
          onClick={loadCustomers}
        >
          Refresh
        </button>
      </div>

      <div className={styles.stats}>
        <div className={styles.stat}>
          <span>Total Customers</span>
          <strong>{customers.length}</strong>
        </div>

        <div className={styles.stat}>
          <span>Active Customers</span>
          <strong>
            {customers.filter(
              (c) => c.isActive !== false
            ).length}
          </strong>
        </div>

        <div className={styles.stat}>
          <span>Google Accounts</span>
          <strong>
            {customers.filter(
              (c) => c.authProviders?.includes('google')
            ).length}
          </strong>
        </div>

        <div className={styles.stat}>
          <span>Phone Accounts</span>
          <strong>
            {customers.filter(
              (c) => c.authProviders?.includes('phone')
            ).length}
          </strong>
        </div>
      </div>

      <section className={styles.panel}>
        <div className={styles.toolbar}>
          <input
            className={styles.input}
            placeholder="Search customer name, mobile or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {error && (
          <div className={styles.error}>{error}</div>
        )}

        {loading ? (
          <div className={styles.empty}>
            Loading customers...
          </div>
        ) : filtered.length === 0 ? (
          <div className={styles.empty}>
            No customers found.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Mobile</th>
                  <th>Email</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th>Details</th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((customer) => (
                  <tr key={customer._id}>
                    <td>{getName(customer)}</td>

                    <td>{customer.phone || '-'}</td>
                    <td>{customer.email || '-'}</td>

                    <td>{formatDate(customer.createdAt)}</td>

                    <td>
                      <span
                        className={`${styles.badge} ${
                          customer.isActive === false
                            ? styles.inactive
                            : styles.active
                        }`}
                      >
                        {customer.isActive === false
                          ? 'Inactive'
                          : 'Active'}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => openDetails(customer)}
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

      {/* CUSTOMER DETAILS: neeche se 70% screen ki sheet */}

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
            aria-label="Close customer details"
          />

          <section
            className={styles.sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-sheet-title"
          >
            <div className={styles.sheetHandle} />

            <header className={styles.sheetHeader}>
              <div className={styles.sheetTitleArea}>
                <span className={styles.sheetAvatar}>
                  {getInitial(selected)}
                </span>

                <div>
                  <h2 id="customer-sheet-title">
                    {getName(selected)}
                  </h2>

                  <p>Customer Details</p>
                </div>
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
                  <span>Mobile</span>
                  <strong>{selected.phone || '-'}</strong>
                </div>

                <div className={styles.infoItem}>
                  <span>Joined</span>
                  <strong>{formatDate(selected.createdAt)}</strong>
                </div>

                <div className={styles.infoItem}>
                  <span>Account</span>

                  <strong>
                    <span
                      className={`${styles.badge} ${
                        selectedActive
                          ? styles.active
                          : styles.inactive
                      }`}
                    >
                      {selectedActive ? 'Active' : 'Inactive'}
                    </span>
                  </strong>
                </div>

                <div className={styles.infoItem}>
                  <span>Login Method</span>

                  <strong className={styles.capitalize}>
                    {selected.authProviders?.join(', ') || '-'}
                  </strong>
                </div>

                <div
                  className={`${styles.infoItem} ${styles.infoWide}`}
                >
                  <span>Email</span>
                  <strong>{selected.email || '-'}</strong>
                </div>
              </div>

              {(selected.phone || selected.email) && (
                <div className={styles.sheetActions}>
                  {selected.phone && (
                    <a
                      href={`tel:${selected.phone}`}
                      className={styles.actionLink}
                    >
                      <Phone size={16} />
                      Call
                    </a>
                  )}

                  {selected.email && (
                    <a
                      href={`mailto:${selected.email}`}
                      className={styles.actionLink}
                    >
                      <Mail size={16} />
                      Email
                    </a>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}