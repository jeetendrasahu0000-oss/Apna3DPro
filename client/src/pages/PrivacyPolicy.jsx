import React from 'react';
import styles from './PrivacyPolicy.module.css';
import FloatingNav from '../components/layout/FloatingNav/FloatingNav';
import Footer from '../components/layout/Footer/Footer';

const PrivacyPolicy = () => {
  return (
    <>
    <FloatingNav/>
    <main className={styles.page}>
      <div className={styles.container}>
        <div className={styles.hero}>
          <span className={styles.label}>APNA MENS WEAR</span>
          <h1>Privacy Policy</h1>
          <p>
            Your privacy matters to us. Learn how we collect,
            use and protect your personal information.
          </p>
          <span className={styles.updated}>
            Last Updated: 7 December 2026
          </span>
        </div>

        <div className={styles.content}>
          <section>
            <h2>1. Introduction</h2>
            <p>
              Welcome to APNA MENS WEAR. We respect your privacy
              and are committed to protecting your personal
              information when you visit our website or place
              an order with us.
            </p>
          </section>

          <section>
            <h2>2. Information We Collect</h2>
            <p>We may collect the following information:</p>
            <ul>
              <li>Your name and mobile number.</li>
              <li>Shipping and billing address.</li>
              <li>Order details and purchase history.</li>
              <li>Business details and GST number, if provided.</li>
              <li>Payment status and transaction-related information.</li>
              <li>Information you submit through our contact form.</li>
            </ul>
          </section>

          <section>
            <h2>3. How We Use Your Information</h2>
            <p>We use your information to:</p>
            <ul>
              <li>Process and deliver your orders.</li>
              <li>Contact you regarding your orders.</li>
              <li>Provide customer support.</li>
              <li>Manage payments and refunds.</li>
              <li>Improve our website and shopping experience.</li>
              <li>Prevent fraud and unauthorized activities.</li>
            </ul>
          </section>

          <section>
            <h2>4. Payment Information</h2>
            <p>
              Payments may be processed through third-party
              payment providers. Your payment information is
              handled according to the privacy and security
              practices of the applicable payment provider.
              We do not intentionally store complete card
              or banking credentials on our website.
            </p>
          </section>

          <section>
            <h2>5. Sharing of Information</h2>
            <p>
              We do not sell your personal information. We may
              share necessary information with trusted service
              providers, such as delivery partners, payment
              providers and technical service providers, only
              when required to operate our services.
            </p>
          </section>

          <section>
            <h2>6. Cookies and Website Data</h2>
            <p>
              Our website may use cookies or similar technologies
              to support essential website functions, improve
              performance and provide a better user experience.
              You can manage cookies through your browser settings.
            </p>
          </section>

          <section>
            <h2>7. Data Security</h2>
            <p>
              We take reasonable measures to protect your
              personal information against unauthorized access,
              misuse, alteration or disclosure. However, no
              internet-based service can guarantee absolute
              security.
            </p>
          </section>

          <section>
            <h2>8. Data Retention</h2>
            <p>
              We retain personal information for as long as
              necessary to fulfil orders, provide services,
              resolve disputes and meet applicable legal
              requirements.
            </p>
          </section>

          <section>
            <h2>9. Your Privacy Rights</h2>
            <p>
              You may contact us to request access to, correction
              of or deletion of your personal information,
              subject to applicable legal requirements and
              necessary business records.
            </p>
          </section>

          <section>
            <h2>10. Third-Party Services</h2>
            <p>
              Our website may use third-party services for
              payments, delivery or other functions. Their
              services are governed by their own privacy policies.
            </p>
          </section>

          <section>
            <h2>11. Children's Privacy</h2>
            <p>
              Our website is not intended to knowingly collect
              personal information from children without
              appropriate authorization.
            </p>
          </section>

          <section>
            <h2>12. Changes to This Policy</h2>
            <p>
              We may update this Privacy Policy from time to
              time. Any changes will be published on this page
              with an updated revision date.
            </p>
          </section>

          <section className={styles.contact}>
            <h2>13. Contact Us</h2>
            <p>
              If you have questions or concerns about this
              Privacy Policy or your personal information,
              please contact us through the Contact Us page
              on our website.
            </p>
            <a href="/contact">Contact Us →</a>
          </section>
        </div>
      </div>
    </main>
    <Footer/>
    </>
  );
};

export default PrivacyPolicy;