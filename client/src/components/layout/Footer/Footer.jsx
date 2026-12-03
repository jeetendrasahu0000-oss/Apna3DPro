import { Link } from 'react-router-dom';
import { FiArrowUpRight } from 'react-icons/fi';

import styles from './Footer.module.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        {/* BRAND */}
        <div className={styles.brand}>
          <Link to="/" className={styles.logo} aria-label="APNA MENS WEAR Home">
            APNA <span>MENS WEAR</span>
          </Link>

          <p className={styles.tagline}>
            Style that speaks. Quality that lasts.
          </p>

          <p className={styles.description}>
            Menswear made for everyday comfort and confidence.
          </p>

          <Link to="/shop" className={styles.cta}>
            Shop all
            <FiArrowUpRight aria-hidden="true" />
          </Link>
        </div>

        {/* LINKS */}
        <nav className={styles.links} aria-label="Footer">
          <div className={styles.column}>
            <h3>Shop</h3>

            <Link to="/shop">All products</Link>
            <Link to="/shop?sort=newest">New arrivals</Link>
            <Link to="/shop?bestSeller=true">Best sellers</Link>
            <Link to="/shop?featured=true">Featured</Link>
          </div>

          <div className={styles.column}>
            <h3>Help</h3>

            <Link to="/contact">Contact us</Link>
            <Link to="/account">My account</Link>
            <Link to="/orders">My orders</Link>
            <Link to="/track-order">Track order</Link>
          </div>

          <div className={styles.column}>
            <h3>Policies</h3>

            <Link to="/privacy-policy">Privacy policy</Link>
            <Link to="/terms-and-conditions">Terms &amp; conditions</Link>
            <Link to="/shipping-policy">Shipping policy</Link>
            <Link to="/return-policy">Return policy</Link>
          </div>
        </nav>
      </div>

      {/* BOTTOM BAR */}
      <div className={styles.bottomBar}>
        <p>© {currentYear} APNA MENS WEAR. All rights reserved.</p>
      </div>
    </footer>
  );
}