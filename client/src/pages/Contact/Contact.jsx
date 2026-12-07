import { useState } from 'react';

import {
  FiPhone,
  FiMapPin,
  FiClock,
  FiSend,
  FiCheckCircle,
} from 'react-icons/fi';

import { api } from '../../api/client.js';
import SEO from '../../components/SEO/SEO.jsx';

import styles from './Contact.module.css';

const INITIAL_FORM = {
  name: '',
  phone: '',
  subject: '',
  message: '',
};

export default function Contact() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  // Handle input changes
  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError('');
  }

  // Submit contact form
  async function handleSubmit(event) {
    event.preventDefault();

    setSuccess('');
    setError('');

    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      subject: form.subject.trim(),
      message: form.message.trim(),
    };

    // Required fields validation
    if (
      !payload.name ||
      !payload.phone ||
      !payload.subject ||
      !payload.message
    ) {
      setError('Please fill in all fields.');
      return;
    }

    // Name validation
    if (payload.name.length < 2) {
      setError('Name must contain at least 2 characters.');
      return;
    }

    // Phone validation
    if (!/^[0-9+\-\s()]{7,15}$/.test(payload.phone)) {
      setError('Please enter a valid phone number.');
      return;
    }

    // Message validation
    if (payload.message.length < 5) {
      setError('Message must contain at least 5 characters.');
      return;
    }

    try {
      setLoading(true);

      // IMPORTANT: Send object directly.
      // client.js automatically performs JSON.stringify().
      const response = await api('/contact', {
        method: 'POST',
        body: payload,
      });

      if (!response?.success) {
        throw new Error(
          response?.message || 'Unable to send your message.'
        );
      }

      setSuccess(
        'Your message has been sent successfully!'
      );

      setForm(INITIAL_FORM);

    } catch (err) {
      console.error('Contact form error:', err);

      setError(
        err.message || 'Something went wrong. Please try again.'
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <SEO
        title="Contact Us | APNA MENS WEAR"
        description="Contact APNA MENS WEAR for product enquiries and business support."
      />

      <main className={styles.contactPage}>

        {/* Hero Section */}
        <section className={styles.hero}>
          <span>WE ARE HERE TO HELP</span>

          <h1>Get In Touch</h1>

          <p>
            Have a question or need assistance?
            Send us a message and our team will get back to you.
          </p>
        </section>

        {/* Contact Section */}
        <section className={styles.contactSection}>

          {/* Contact Information */}
          <div className={styles.contactInfo}>
            <span className={styles.eyebrow}>
              CONTACT APNA MENS WEAR
            </span>

            <h2>Let's Talk</h2>

            <p className={styles.infoDescription}>
              We are happy to help you with product enquiries,
              bulk orders and other business questions.
            </p>

            <div className={styles.infoItem}>
              <div className={styles.icon}>
                <FiPhone />
              </div>

              <div>
                <h3>Phone Support</h3>
                <p>Contact details will be updated soon.</p>
              </div>
            </div>

            <div className={styles.infoItem}>
              <div className={styles.icon}>
                <FiMapPin />
              </div>

              <div>
                <h3>Location</h3>
                <p>India</p>
              </div>
            </div>

            <div className={styles.infoItem}>
              <div className={styles.icon}>
                <FiClock />
              </div>

              <div>
                <h3>Working Hours</h3>
                <p>Monday - Saturday</p>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className={styles.formCard}>
            <h2>Send Us A Message</h2>

            <p className={styles.formDescription}>
              Fill out the form below and our team will contact you.
            </p>

            {/* Success Message */}
            {success && (
              <div
                className={styles.success}
                role="status"
                aria-live="polite"
              >
                <FiCheckCircle />
                <span>{success}</span>
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div
                className={styles.error}
                role="alert"
                aria-live="assertive"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>

              {/* Full Name */}
              <div className={styles.field}>
                <label htmlFor="name">
                  Full Name *
                </label>

                <input
                  id="name"
                  type="text"
                  name="name"
                  placeholder="Enter your name"
                  value={form.name}
                  onChange={handleChange}
                  maxLength={80}
                  autoComplete="name"
                  required
                />
              </div>

              {/* Phone Number */}
              <div className={styles.field}>
                <label htmlFor="phone">
                  Phone Number *
                </label>

                <input
                  id="phone"
                  type="tel"
                  name="phone"
                  placeholder="Enter your phone number"
                  value={form.phone}
                  onChange={handleChange}
                  maxLength={15}
                  autoComplete="tel"
                  required
                />
              </div>

              {/* Subject */}
              <div className={styles.field}>
                <label htmlFor="subject">
                  Subject *
                </label>

                <select
                  id="subject"
                  name="subject"
                  value={form.subject}
                  onChange={handleChange}
                  required
                >
                  <option value="">
                    Select subject
                  </option>

                  <option value="Product Enquiry">
                    Product Enquiry
                  </option>

                  <option value="Bulk Order">
                    Bulk Order
                  </option>

                  <option value="Order Support">
                    Order Support
                  </option>

                  <option value="Other">
                    Other
                  </option>
                </select>
              </div>

              {/* Message */}
              <div className={styles.field}>
                <label htmlFor="message">
                  Message *
                </label>

                <textarea
                  id="message"
                  name="message"
                  placeholder="Write your message..."
                  rows={5}
                  value={form.message}
                  onChange={handleChange}
                  maxLength={2000}
                  required
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className={styles.submitButton}
                disabled={loading}
              >
                {loading ? 'Sending...' : 'Send Message'}

                <FiSend />
              </button>

            </form>
          </div>
        </section>
      </main>
    </>
  );
}