import { Link } from 'react-router-dom';

import {
  FiArrowUpRight,
  FiPhone,
  FiMail,
} from 'react-icons/fi';

import {
  FaWhatsapp,
  FaInstagram,
} from 'react-icons/fa';

import styles from './Footer.module.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  // DUMMY DETAILS - Replace with your actual details
  const phoneNumber = '+91 98765 43210';
  const whatsappNumber = '919876543210';
  const email = 'apnamenswear@gmail.com';

  const instagramUrl = 'https://www.instagram.com/apnamenswear/';
  const whatsappUrl = `https://wa.me/${whatsappNumber}`;

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>

        {/* BRAND */}
        <div className={styles.brand}>

          <Link
            to="/"
            className={styles.logo}
            aria-label="APNA MENS WEAR Home"
          >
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

          {/* SOCIAL MEDIA */}
          <div className={styles.socialSection}>
            <h3>Follow Us</h3>

            <div className={styles.socialIcons}>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.whatsapp}
                aria-label="Chat with us on WhatsApp"
              >
                <FaWhatsapp />
              </a>

              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.instagram}
                aria-label="Follow us on Instagram"
              >
                <FaInstagram />
              </a>
            </div>
          </div>

        </div>

        {/* LINKS */}
        <nav className={styles.links} aria-label="Footer">

          {/* SHOP */}
          <div className={styles.column}>
            <h3>Shop</h3>

            <Link to="/shop">All products</Link>
            <Link to="/shop?sort=newest">New arrivals</Link>
            <Link to="/shop?bestSeller=true">Best sellers</Link>
            <Link to="/shop?featured=true">Featured</Link>
          </div>

          {/* HELP */}
          <div className={styles.column}>
            <h3>Help</h3>

            <Link to="/contact">Contact us</Link>
            <Link to="/account">My account</Link>
          </div>

          {/* POLICIES */}
          <div className={styles.column}>
            <h3>Policies</h3>

            <Link to="/privacy-policy">Privacy policy</Link>

            <Link to="/terms-and-conditions">
              Terms &amp; conditions
            </Link>

            <Link to="/shipping-policy">
              Shipping policy
            </Link>

            <Link to="/return-policy">
              Return policy
            </Link>
          </div>

          {/* CONTACT DETAILS */}
          <div className={styles.column}>
            <h3>Get In Touch</h3>

            <a
              href={`tel:${phoneNumber.replace(/\s/g, '')}`}
              className={styles.contactLink}
            >
              <FiPhone />
              <span>{phoneNumber}</span>
            </a>

            <a
              href={`mailto:${email}`}
              className={styles.contactLink}
            >
              <FiMail />
              <span>{email}</span>
            </a>
          </div>

        </nav>
      </div>

      {/* BOTTOM BAR */}
      <div className={styles.bottomBar}>
        <p>
          © {currentYear} APNA MENS WEAR. All rights reserved.
        </p>
      </div>
    </footer>
  );
}