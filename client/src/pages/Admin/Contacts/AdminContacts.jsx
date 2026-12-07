import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  ArrowLeft,
  RefreshCw,
  Trash2,
  MessageSquare,
  Phone,
  Clock,
  Eye,
  CheckCircle2,
} from 'lucide-react';

import { api } from '../../../api/client.js';

import styles from './AdminContacts.module.css';

export default function AdminContacts() {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(null);

  // Load Contact Messages
  const loadContacts = useCallback(async (manual = false) => {
    try {
      if (manual) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError('');

      const response = await api('/contact');

      if (!response?.success) {
        throw new Error(
          response?.message || 'Unable to load messages.'
        );
      }

      setContacts(
        Array.isArray(response.data) ? response.data : []
      );
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  // Delete Message
  async function deleteMessage(id) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this message?'
    );

    if (!confirmed) return;

    try {
      setError('');

      const response = await api(`/contact/${id}`, {
        method: 'DELETE',
      });

      if (!response?.success) {
        throw new Error(
          response?.message || 'Delete failed.'
        );
      }

      setContacts((previous) =>
        previous.filter((item) => item._id !== id)
      );

      setSelected(null);
    } catch (err) {
      setError(err.message || 'Unable to delete message.');
    }
  }

  // Filter Messages
  const filteredContacts =
    filter === 'all'
      ? contacts
      : contacts.filter((item) => item.status === filter);

  // Statistics
  const newCount = contacts.filter(
    (item) => item.status === 'new'
  ).length;

  const repliedCount = contacts.filter(
    (item) => item.status === 'replied'
  ).length;

  // Format Date
  function formatDate(date) {
    if (!date) return 'Date unavailable';

    return new Date(date).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  return (
    <main className={styles.page}>

      {/* Header */}
      <header className={styles.header}>
        <div>
          <Link to="/admin" className={styles.backLink}>
            <ArrowLeft size={16} />
            Dashboard
          </Link>

          <span className={styles.eyebrow}>
            CUSTOMER SUPPORT
          </span>

          <h1>Contact Messages</h1>

          <p>
            Manage customer enquiries and messages.
          </p>
        </div>

        <button
          type="button"
          className={styles.refresh}
          onClick={() => loadContacts(true)}
          disabled={refreshing}
        >
          <RefreshCw size={16} />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      {/* Statistics */}
      <section className={styles.stats}>
        <article>
          <MessageSquare />

          <div>
            <span>Total Messages</span>
            <strong>{contacts.length}</strong>
          </div>
        </article>

        <article>
          <Clock />

          <div>
            <span>New Messages</span>
            <strong>{newCount}</strong>
          </div>
        </article>

        <article>
          <CheckCircle2 />

          <div>
            <span>Replied</span>
            <strong>{repliedCount}</strong>
          </div>
        </article>
      </section>

      {/* Error */}
      {error && (
        <div className={styles.error}>
          {error}

          <button
            type="button"
            onClick={() => loadContacts(true)}
          >
            Retry
          </button>
        </div>
      )}

      {/* Messages Panel */}
      <section className={styles.panel}>
        <div className={styles.panelHeader}>
          <h2>Customer Enquiries</h2>

          <select
            value={filter}
            onChange={(event) =>
              setFilter(event.target.value)
            }
          >
            <option value="all">All Messages</option>
            <option value="new">New</option>
            <option value="read">Read</option>
            <option value="replied">Replied</option>
          </select>
        </div>

        {/* Loading */}
        {loading ? (
          <div className={styles.empty}>
            Loading messages...
          </div>
        ) : filteredContacts.length === 0 ? (

          /* Empty State */
          <div className={styles.empty}>
            <MessageSquare size={35} />

            <strong>No messages found</strong>

            <span>
              Customer enquiries will appear here.
            </span>
          </div>

        ) : (

          /* Message List */
          <div className={styles.messageList}>
            {filteredContacts.map((item) => (
              <article
                key={item._id}
                className={styles.message}
              >
                <div className={styles.messageMain}>
                  <div className={styles.messageTop}>
                    <strong>{item.name}</strong>

                    <span
                      className={`${styles.badge} ${
                        styles[item.status]
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <span className={styles.subject}>
                    {item.subject}
                  </span>

                  <p>
                    {item.message?.length > 120
                      ? `${item.message.slice(0, 120)}...`
                      : item.message}
                  </p>

                  <small>
                    {formatDate(item.createdAt)}
                  </small>
                </div>

                {/* Actions */}
                <div className={styles.actions}>
                  <button
                    type="button"
                    title="View message"
                    onClick={() => setSelected(item)}
                  >
                    <Eye size={17} />
                  </button>

                  <button
                    type="button"
                    title="Delete message"
                    onClick={() => deleteMessage(item._id)}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Message Details Modal */}
      {selected && (
        <div
          className={styles.overlay}
          onClick={() => setSelected(null)}
        >
          <section
            className={styles.modal}
            onClick={(event) => event.stopPropagation()}
          >
            {/* Modal Header */}
            <div className={styles.modalHeader}>
              <h2>Message Details</h2>

              <button
                type="button"
                onClick={() => setSelected(null)}
              >
                ✕
              </button>
            </div>

            {/* Customer Name */}
            <div className={styles.detail}>
              <span>Customer Name</span>

              <strong>{selected.name}</strong>
            </div>

            {/* Phone */}
            <div className={styles.detail}>
              <span>Phone Number</span>

              <strong className={styles.phone}>
                <Phone size={16} />

                <a href={`tel:${selected.phone}`}>
                  {selected.phone}
                </a>
              </strong>
            </div>

            {/* Subject */}
            <div className={styles.detail}>
              <span>Subject</span>

              <strong>{selected.subject}</strong>
            </div>

            {/* Date */}
            <div className={styles.detail}>
              <span>Date</span>

              <strong>
                {formatDate(selected.createdAt)}
              </strong>
            </div>

            {/* Status Display Only */}
            <div className={styles.detail}>
              <span>Status</span>

              <strong>
                {selected.status || 'new'}
              </strong>
            </div>

            {/* Message */}
            <div className={styles.detail}>
              <span>Message</span>

              <p>{selected.message}</p>
            </div>

            {/* Delete Button */}
            <button
              type="button"
              className={styles.deleteButton}
              onClick={() => deleteMessage(selected._id)}
            >
              <Trash2 size={16} />
              Delete Message
            </button>
          </section>
        </div>
      )}

    </main>
  );
}