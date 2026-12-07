import React from 'react';
import styles from './ReturnPolicy.module.css';
import Footer from '../components/layout/Footer/Footer';
import FloatingNav from '../components/layout/FloatingNav/FloatingNav';

const ReturnPolicy = () => {
  return (
    <>
    <FloatingNav/>
    <main className={styles.page}>
      <div className={styles.container}>

        <header className={styles.hero}>
          <span className={styles.label}>APNA MENS WEAR</span>

          <h1>Return & Refund Policy</h1>

          <p>
            Please read our return and refund policy carefully
            before placing your order.
          </p>

          <span className={styles.updated}>
            Last Updated: 7 December 2026
          </span>
        </header>

        <div className={styles.content}>

          <div className={styles.notice}>
            <h2>NO RETURN • NO REFUND</h2>
            <p>
              All sales are final. We do not accept returns,
              exchanges or provide refunds once an order has
              been confirmed and delivered, subject to
              applicable consumer laws.
            </p>
          </div>

          <section>
            <h2>1. No Return Policy</h2>
            <p>
              APNA MENS WEAR follows a strict No Return Policy.
              Once an order has been delivered, customers
              cannot return products for reasons such as
              change of mind, size preference, colour
              preference or personal choice.
            </p>
          </section>

          <section>
            <h2>2. No Refund Policy</h2>
            <p>
              Payments made for confirmed orders are
              non-refundable under our standard policy.
              Customers are requested to carefully review
              their order details before completing a purchase.
            </p>
          </section>

          <section>
            <h2>3. Check Your Order Before Purchase</h2>
            <p>
              Before placing an order, please carefully check:
            </p>
            <ul>
              <li>Product name and description.</li>
              <li>Selected colour and size.</li>
              <li>Quantity and size-wise breakup.</li>
              <li>Minimum Order Quantity (MOQ).</li>
              <li>Shipping and billing details.</li>
            </ul>
          </section>

          <section>
            <h2>4. Damaged, Defective or Incorrect Products</h2>
            <p>
              If you receive a damaged, defective or incorrect
              product, please contact our customer support
              with your order details and supporting photographs.
              We will review the issue and determine an
              appropriate resolution in accordance with
              applicable consumer laws.
            </p>
          </section>

          <section>
            <h2>5. Order Cancellation</h2>
            <p>
              Once an order has been confirmed or processed,
              cancellation may not be possible. Please contact
              our support team as soon as possible if you need
              assistance with an order.
            </p>
          </section>

          <section>
            <h2>6. Contact Us</h2>
            <p>
              For assistance regarding damaged, defective
              or incorrect products, please contact us
              through our Contact Us page.
            </p>

            <a href="/contact">
              Contact Customer Support →
            </a>
          </section>

          <div className={styles.footerNote}>
            Thank you for shopping with APNA MENS WEAR.
          </div>

        </div>
      </div>
    </main>
    <Footer/>
    </>
  );
};

export default ReturnPolicy;