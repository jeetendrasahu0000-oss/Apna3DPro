import React from 'react';
import styles from './ShippingPolicy.module.css';
import Footer from '../components/layout/Footer/Footer';
import FloatingNav from '../components/layout/FloatingNav/FloatingNav';

const ShippingPolicy = () => {
  return (
    <>
    <FloatingNav/>
    <main className={styles.page}>
      <div className={styles.container}>

        <header className={styles.hero}>
          <span className={styles.label}>APNA MENS WEAR</span>

          <h1>Shipping Policy</h1>

          <p>
            Everything you need to know about order processing,
            shipping charges and delivery.
          </p>

          <span className={styles.updated}>
            Last Updated: 7 December 2026
          </span>
        </header>

        <div className={styles.content}>

          <div className={styles.notice}>
            <h2>SHIPPING CHARGES ARE PAID BY CUSTOMERS</h2>
            <p>
              Shipping charges are additional and must be paid
              by the customer. Charges may vary depending on
              delivery location and parcel weight.
            </p>
          </div>

          <section>
            <h2>1. Order Processing</h2>
            <p>
              Once your order is successfully placed and
              confirmed, we generally take 1–3 business days
              to process, pack and dispatch your order.
              Processing time may vary depending on product
              availability and order volume.
            </p>
          </section>

          <section>
            <h2>2. Shipping Charges</h2>
            <p>
              Shipping charges are payable by the customer
              and are not included in the product price unless
              specifically mentioned.
            </p>

            <ul>
              <li>Shipping charges depend on parcel weight.</li>
              <li>Charges may vary according to delivery location.</li>
              <li>Applicable shipping charges will be shown during checkout.</li>
              <li>We currently do not offer standard free shipping.</li>
            </ul>
          </section>

          <section>
            <h2>3. Delivery Time</h2>
            <p>
              After dispatch, delivery generally takes an
              estimated 4–8 business days, depending on the
              customer's location and courier service.
              Remote locations may require additional time.
            </p>
          </section>

          <section>
            <h2>4. Delivery Locations</h2>
            <p>
              We aim to deliver orders across India, subject
              to courier service availability at the customer's
              delivery address. Please enter your complete
              address and correct PIN code during checkout.
            </p>
          </section>

          <section>
            <h2>5. Order Tracking</h2>
            <p>
              Once your order is dispatched, tracking details
              will be shared with you whenever tracking is
              available through the courier or delivery partner.
            </p>
          </section>

          <section>
            <h2>6. Delivery Delays</h2>
            <p>
              Delivery timelines are estimates and are not
              guaranteed. Delays may occur due to weather
              conditions, public holidays, festivals, courier
              service disruptions or other circumstances
              beyond our control.
            </p>
          </section>

          <section>
            <h2>7. Incorrect Shipping Address</h2>
            <p>
              Customers are responsible for providing accurate
              delivery details, including name, phone number,
              complete address and PIN code.
            </p>
            <p>
              Additional shipping charges may apply if an
              order needs to be re-dispatched because of
              incorrect or incomplete address information.
            </p>
          </section>

          <section>
            <h2>8. Damaged Parcel</h2>
            <p>
              If your parcel appears damaged at the time of
              delivery, please report the issue to our customer
              support as soon as possible. Photographs or
              an unboxing video may help us review the issue.
            </p>
          </section>

          <section>
            <h2>9. Contact Us</h2>
            <p>
              For questions about shipping or delivery,
              please contact our customer support through
              the Contact Us page.
            </p>

            <a href="/contact">
              Contact Us →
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

export default ShippingPolicy;