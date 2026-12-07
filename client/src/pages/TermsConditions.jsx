import React from 'react';
import styles from './TermsConditions.module.css';
import FloatingNav from '../components/layout/FloatingNav/FloatingNav';
import Footer from '../components/layout/Footer/Footer';

const sections = [
  ['1. Acceptance of Terms', 'By visiting our website, creating an account or placing an order, you agree to follow these Terms & Conditions and applicable laws.'],
  ['2. Products and Pricing', 'We make reasonable efforts to display accurate product descriptions, images, colours and prices. Actual colours may vary slightly. Prices and availability may change without prior notice. Applicable taxes will be calculated during checkout.'],
  ['3. Orders and Acceptance', 'All orders are subject to product availability and confirmation. We reserve the right to cancel orders for pricing errors, stock issues or suspected fraud. Customers must provide accurate delivery information.'],
  ['4. Wholesale and Minimum Order Quantity', 'Certain products may have a minimum order quantity (MOQ). Customers must meet the displayed MOQ and follow product-specific size and colour ordering requirements.'],
  ['5. Payments', 'Available payment methods may include Cash on Delivery (COD) and online payment. Online payments may be processed through third-party payment providers.'],
  ['6. Shipping and Delivery', 'Delivery timelines are estimates and may vary by location and courier service. Customers must provide a complete delivery address.'],
  ['7. Returns, Exchanges and Refunds', 'Returns, exchanges and refunds are subject to our applicable Return & Refund Policy. Customers should report eligible issues within the period specified in that policy.'],
  ['8. Customer Responsibilities', 'You agree to provide accurate information, use the website lawfully, and not attempt unauthorized access or fraudulent activities.'],
  ['9. Intellectual Property', 'Website content, including logos, text, images, graphics and designs, belongs to APNA MENS WEAR or its respective owners. Unauthorized reproduction is prohibited.'],
  ['10. Limitation of Liability', 'To the extent permitted by applicable law, APNA MENS WEAR is not liable for indirect losses or delays caused by third-party services.'],
  ['11. Privacy', 'Your personal information is handled according to our Privacy Policy.'],
  ['12. Changes to Terms', 'We may update these Terms & Conditions from time to time. Updated terms will be published on this page.'],
  ['13. Governing Law', 'These Terms & Conditions are governed by the applicable laws of India. Disputes shall be handled by courts having appropriate jurisdiction.'],
  ['14. Contact Us', 'For questions regarding these Terms & Conditions, please contact us through the Contact Us page on our website.'],
];

export default function TermsConditions() {
  return (
    <>
    <FloatingNav/>
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.hero}>
          <span className={styles.label}>APNA MENS WEAR</span>
          <h1>Terms & Conditions</h1>
          <p>
            Please read these terms carefully before using
            our website or placing an order.
          </p>
          <span className={styles.updated}>
            Last Updated: 7 December 2026
          </span>
        </header>

        <div className={styles.content}>
          {sections.map(([title, description]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p>{description}</p>
            </section>
          ))}

          <p>
            Thank you for choosing APNA MENS WEAR.
          </p>
        </div>
      </div>
    </main>
    <Footer/>
    </>
  );
}