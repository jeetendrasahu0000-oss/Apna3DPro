import { useEffect, useState } from 'react';

import {
  Store,
  Truck,
  Share2,
  Save,
  CheckCircle2,
} from 'lucide-react';

import { api } from '../../../api/client.js';
import styles from './AdminSettings.module.css';

/* lucide-react ke naye versions me brand icons nahi hain,
   isliye Instagram aur Facebook ke icons yahin banaye hain. */

function InstagramIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function FacebookIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

const initialSettings = {
  storeName: 'APNA MENS WEAR',
  email: '',
  phone: '',
  address: '',
  currency: 'INR',
  shippingCharge: '0',
  freeShipping: false,
  returnPolicy: 'No return policy.',
  deliveryNote: 'Delivery charges apply on all orders.',
  instagram: '',
  facebook: '',
};

export default function AdminSettings() {
  const [form, setForm] = useState(initialSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    let ignore = false;

    async function loadSettings() {
      try {
        setLoading(true);
        setError('');

        const data = await api('/settings');

        if (ignore) return;

        setForm({
          ...initialSettings,
          ...(data.settings || {}),
          shippingCharge: String(
            data.settings?.shippingCharge ?? 0
          ),
          freeShipping: false,
          returnPolicy: 'No return policy.',
        });
      } catch (err) {
        if (!ignore) {
          setError(
            err.message || 'Unable to load store settings.'
          );
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadSettings();

    return () => {
      ignore = true;
    };
  }, []);

  function change(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setSuccess('');
  }

  async function saveSettings(event) {
    event.preventDefault();

    setSaving(true);
    setError('');
    setSuccess('');

    const payload = {
      ...form,
      shippingCharge: Number(form.shippingCharge || 0),
      freeShipping: false,
      returnPolicy: 'No return policy.',
    };

    try {
      await api('/settings', {
        method: 'PUT',
        body: payload,
      });

      setSuccess('Store settings saved successfully.');
    } catch (err) {
      setError(
        err.message || 'Unable to save store settings.'
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.loading}>
          <span className={styles.loader} />
          <p>Loading store settings...</p>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>

      {/* PAGE HEADING
          (Page ka title aur welcome bar AdminLayout me pehle se hai,
          isliye yahan ek hi chhota heading rakha hai) */}

      <div className={styles.sectionHeading}>
        <span className={styles.eyebrow}>
          STORE MANAGEMENT
        </span>

        <h2>General Settings</h2>

        <p>
          Manage your store details, shipping and social profiles.
        </p>
      </div>

      {/* ALERTS */}

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className={styles.success} role="status">
          <CheckCircle2 size={17} />
          {success}
        </div>
      )}

      <form
        className={styles.form}
        onSubmit={saveSettings}
      >

        {/* STORE INFORMATION */}

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div className={styles.sectionIcon}>
              <Store size={19} />
            </div>

            <div>
              <h3>Store Information</h3>
              <p>
                Basic information about your business.
              </p>
            </div>
          </div>

          <div className={styles.formGrid}>

            <div className={styles.field}>
              <label htmlFor="storeName">
                Store Name
              </label>

              <input
                id="storeName"
                className={styles.input}
                value={form.storeName}
                onChange={(e) =>
                  change('storeName', e.target.value)
                }
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="email">
                Contact Email
              </label>

              <input
                id="email"
                className={styles.input}
                type="email"
                value={form.email}
                onChange={(e) =>
                  change('email', e.target.value)
                }
                placeholder="store@example.com"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="phone">
                Contact Mobile
              </label>

              <input
                id="phone"
                className={styles.input}
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(e) =>
                  change('phone', e.target.value)
                }
                placeholder="Enter mobile number"
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="currency">
                Currency
              </label>

              <select
                id="currency"
                className={styles.select}
                value={form.currency}
                onChange={(e) =>
                  change('currency', e.target.value)
                }
              >
                <option value="INR">
                  INR - Indian Rupee
                </option>
              </select>
            </div>

            <div className={`${styles.field} ${styles.full}`}>
              <label htmlFor="address">
                Store Address
              </label>

              <textarea
                id="address"
                className={styles.textarea}
                rows={3}
                value={form.address}
                onChange={(e) =>
                  change('address', e.target.value)
                }
                placeholder="Enter complete store address"
              />
            </div>

          </div>
        </section>

        {/* SHIPPING */}

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div className={styles.sectionIcon}>
              <Truck size={19} />
            </div>

            <div>
              <h3>Shipping & Returns</h3>
              <p>
                Configure shipping charges and delivery information.
              </p>
            </div>
          </div>

          <div className={styles.formGrid}>

            <div className={styles.field}>
              <label htmlFor="shippingCharge">
                Shipping Charge (₹)
              </label>

              <input
                id="shippingCharge"
                className={styles.input}
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                value={form.shippingCharge}
                onChange={(e) =>
                  change('shippingCharge', e.target.value)
                }
              />

              <small>
                Default shipping charge.
              </small>
            </div>

            <div className={styles.field}>
              <span className={styles.fieldLabel}>
                Free Shipping
              </span>

              <div className={styles.disabledField}>
                <span>Disabled</span>

                <span className={styles.disabledBadge}>
                  Not Available
                </span>
              </div>

              <small>
                Free delivery is not available.
              </small>
            </div>

            <div className={`${styles.field} ${styles.full}`}>
              <span className={styles.fieldLabel}>
                Return Policy
              </span>

              <div className={styles.policyBox}>
                <strong>No return policy.</strong>

                <span>
                  Products cannot be returned.
                </span>
              </div>
            </div>

            <div className={`${styles.field} ${styles.full}`}>
              <label htmlFor="deliveryNote">
                Delivery Information
              </label>

              <textarea
                id="deliveryNote"
                className={styles.textarea}
                rows={3}
                value={form.deliveryNote}
                onChange={(e) =>
                  change('deliveryNote', e.target.value)
                }
                placeholder="Enter delivery information"
              />
            </div>

          </div>
        </section>

        {/* SOCIAL MEDIA */}

        <section className={styles.panel}>
          <div className={styles.panelHeader}>
            <div className={styles.sectionIcon}>
              <Share2 size={19} />
            </div>

            <div>
              <h3>Social Media</h3>
              <p>
                Connect your store's social media profiles.
              </p>
            </div>
          </div>

          <div className={styles.formGrid}>

            <div className={styles.field}>
              <label htmlFor="instagram">
                Instagram URL
              </label>

              <div className={styles.socialInput}>
                <InstagramIcon />

                <input
                  id="instagram"
                  type="url"
                  inputMode="url"
                  value={form.instagram}
                  onChange={(e) =>
                    change('instagram', e.target.value)
                  }
                  placeholder="https://instagram.com/..."
                />
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="facebook">
                Facebook URL
              </label>

              <div className={styles.socialInput}>
                <FacebookIcon />

                <input
                  id="facebook"
                  type="url"
                  inputMode="url"
                  value={form.facebook}
                  onChange={(e) =>
                    change('facebook', e.target.value)
                  }
                  placeholder="https://facebook.com/..."
                />
              </div>
            </div>

          </div>
        </section>

        {/* SAVE */}

        <div className={styles.footer}>
          <div className={styles.footerText}>
            <strong>Save Store Configuration</strong>

            <p>
              Your changes will be applied to store settings.
            </p>
          </div>

          <button
            className={styles.saveButton}
            type="submit"
            disabled={saving}
          >
            <Save size={17} />

            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

      </form>
    </main>
  );
}