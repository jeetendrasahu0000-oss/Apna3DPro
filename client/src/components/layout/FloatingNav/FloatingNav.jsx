import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';

import { api } from '../../../api/client';
import styles from './FloatingNav.module.css';
import { CATEGORIES } from '../../../data/categories.js';

import {
  getWishlistCount,
  subscribeWishlist,
} from '../../../utils/wishlist.js';

const CART_KEY = 'apna-cart';

const displayCount = (count) => {
  const value = Math.max(0, Number(count) || 0);
  return value > 99 ? '99+' : value;
};

function getCartCountFromStorage() {
  try {
    const cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]');

    if (!Array.isArray(cart)) return 0;

    return cart.reduce((total, item) => {
      return total + Math.max(0, Number(item.quantity) || 1);
    }, 0);
  } catch {
    return 0;
  }
}

const Icon = ({ name }) => {
  const common = {
    width: 21,
    height: 21,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  const paths = {
    home: (
      <>
        <path d="m3 10 9-7 9 7" />
        <path d="M5 9v11h14V9" />
        <path d="M9 20v-7h6v7" />
      </>
    ),

    shop: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),

    best: (
      <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
    ),

    wishlist: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
    ),

    cart: (
      <>
        <path d="M5.5 8h13l-.9 12h-11.2z" />
        <path d="M9 10V7a3 3 0 0 1 6 0v3" />
      </>
    ),

    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 20.5c.8-4 4-6 7.5-6s6.7 2 7.5 6" />
      </>
    ),

    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),

    close: <path d="M6 6 18 18M18 6 6 18" />,
  };

  return <svg {...common}>{paths[name]}</svg>;
};

export default function FloatingNav({ cartCount = 0 }) {
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const [wishlistCount, setWishlistCount] = useState(0);
  const [liveCartCount, setLiveCartCount] = useState(() =>
    getCartCountFromStorage()
  );

  const shopRef = useRef(null);
  const searchButtonRef = useRef(null);
  const searchPanelRef = useRef(null);
  const searchInputRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();

  // ---------------------------------------------
  // AUTH
  // ---------------------------------------------

  useEffect(() => {
    let mounted = true;

    const checkAuth = async () => {
      try {
        const result = await api('/auth/me');

        if (mounted) {
          setIsLoggedIn(Boolean(result.user));
        }
      } catch {
        if (mounted) setIsLoggedIn(false);
      }
    };

    checkAuth();

    const handleAuthChange = (event) => {
      setIsLoggedIn(Boolean(event.detail?.authenticated));
    };

    window.addEventListener('auth-changed', handleAuthChange);

    return () => {
      mounted = false;
      window.removeEventListener('auth-changed', handleAuthChange);
    };
  }, []);

  // ---------------------------------------------
  // WISHLIST COUNT
  // ---------------------------------------------

  useEffect(() => {
    const updateWishlistCount = () => {
      setWishlistCount(getWishlistCount());
    };

    updateWishlistCount();

    const unsubscribe = subscribeWishlist(updateWishlistCount);

    return unsubscribe;
  }, []);

  // ---------------------------------------------
  // CART COUNT
  // ---------------------------------------------

  useEffect(() => {
    const updateCartCount = () => {
      setLiveCartCount(getCartCountFromStorage());
    };

    updateCartCount();

    window.addEventListener('storage', updateCartCount);
    window.addEventListener('cart-updated', updateCartCount);
    window.addEventListener('cart-changed', updateCartCount);

    return () => {
      window.removeEventListener('storage', updateCartCount);
      window.removeEventListener('cart-updated', updateCartCount);
      window.removeEventListener('cart-changed', updateCartCount);
    };
  }, []);

  // Parent prop aur localStorage count mein se latest non-zero value.
  const finalCartCount = Math.max(
    Number(cartCount) || 0,
    liveCartCount
  );

  // ---------------------------------------------
  // CLOSE MENUS WHEN PAGE CHANGES
  // ---------------------------------------------

  useEffect(() => {
    setOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  // ---------------------------------------------
  // SHOP MENU OUTSIDE CLICK
  // ---------------------------------------------

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (event) => {
      if (shopRef.current && !shopRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // ---------------------------------------------
  // SEARCH PANEL
  // ---------------------------------------------

  useEffect(() => {
    if (!searchOpen) return undefined;

    searchInputRef.current?.focus();

    const onDown = (event) => {
      const insidePanel = searchPanelRef.current?.contains(event.target);
      const insideButton = searchButtonRef.current?.contains(event.target);

      if (!insidePanel && !insideButton) {
        setSearchOpen(false);
      }
    };

    const onKey = (event) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        searchButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [searchOpen]);

  // ---------------------------------------------
  // SEARCH ACTIONS
  // ---------------------------------------------

  const toggleSearch = () => {
    if (!searchOpen) {
      const current =
        new URLSearchParams(location.search).get('search') || '';

      setQuery(current);
      setOpen(false);
    }

    setSearchOpen((value) => !value);
  };

  const toggleShopMenu = () => {
    setSearchOpen(false);
    setOpen((value) => !value);
  };

  const submitSearch = (event) => {
    event.preventDefault();

    const term = query.trim();

    setSearchOpen(false);

    navigate(
      term ? `/shop?search=${encodeURIComponent(term)}` : '/shop'
    );
  };

  const accountPath = isLoggedIn ? '/account' : '/login';

  return (
    <>
      {/* TOP NAVIGATION */}

      <header className={styles.nav}>
        {/* SHOP MENU */}

        <div className={styles.shopWrap} ref={shopRef}>
          <button
            type="button"
            className={`${styles.pill} ${styles.shopBtn}`}
            aria-label="Open shop menu"
            aria-expanded={open}
            onClick={toggleShopMenu}
          >
            <span className={styles.shopText}>Shop</span>

            <svg
              className={`${styles.chev} ${open ? styles.chevOpen : ''}`}
              viewBox="0 0 12 8"
              width="12"
              height="8"
              aria-hidden="true"
            >
              <path
                d="M1 1.5 6 6.5 11 1.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>

            <svg
              className={styles.menuIcon}
              viewBox="0 0 24 24"
              width="23"
              height="23"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {open ? (
                <path d="M6 6 18 18M18 6 6 18" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" />
              )}
            </svg>
          </button>

          {open && (
            <ul className={styles.menu}>
              <li>
                <Link to="/shop" onClick={() => setOpen(false)}>
                  All collections
                </Link>
              </li>

              <li>
                <Link
                  to="/shop?newArrival=true"
                  onClick={() => setOpen(false)}
                >
                  New Arrivals
                </Link>
              </li>

              <li>
                <Link
                  to="/shop?featured=true"
                  onClick={() => setOpen(false)}
                >
                  Featured Products
                </Link>
              </li>

              <li>
                <Link
                  to="/shop?bestSeller=true"
                  onClick={() => setOpen(false)}
                >
                  Best Sellers
                </Link>
              </li>

              {CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link
                    to={`/shop?cat=${category.slug}`}
                    onClick={() => setOpen(false)}
                  >
                    {category.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* LOGO */}

        <Link
          to="/"
          className={`${styles.pill} ${styles.logo}`}
          aria-label="APNA MENS WEAR Home"
        >
          <img
            src="/logo.png"
            alt="APNA MENS WEAR"
            className={styles.logoImage}
          />
        </Link>

        {/* DESKTOP ICONS */}

        <div className={`${styles.pill} ${styles.icons}`}>
          {/* SEARCH */}

          <button
            type="button"
            ref={searchButtonRef}
            className={`${styles.iconBtn} ${
              searchOpen ? styles.iconActive : ''
            }`}
            aria-label={searchOpen ? 'Close search' : 'Search products'}
            aria-expanded={searchOpen}
            onClick={toggleSearch}
          >
            <Icon name={searchOpen ? 'close' : 'search'} />
          </button>

          {/* WISHLIST */}

          <Link
            to="/wishlist"
            className={styles.iconBtn}
            aria-label={`Wishlist, ${wishlistCount} items`}
          >
            <Icon name="wishlist" />

            {wishlistCount > 0 && (
              <span className={styles.badge}>
                {displayCount(wishlistCount)}
              </span>
            )}
          </Link>

          {/* ACCOUNT */}

          <Link
            to={accountPath}
            className={styles.iconBtn}
            aria-label={isLoggedIn ? 'My account' : 'Login'}
          >
            <Icon name="user" />
          </Link>

          {/* CART */}

          <Link
            to="/cart"
            className={styles.iconBtn}
            aria-label={`Cart, ${finalCartCount} items`}
          >
            <Icon name="cart" />

            {finalCartCount > 0 && (
              <span className={styles.badge}>
                {displayCount(finalCartCount)}
              </span>
            )}
          </Link>
        </div>
      </header>

      {/* SEARCH PANEL */}

      {searchOpen && (
        <div
          className={styles.searchPanel}
          ref={searchPanelRef}
          role="dialog"
          aria-label="Search products"
        >
          <form
            className={styles.searchForm}
            role="search"
            onSubmit={submitSearch}
          >
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search shirts, hoodies, trousers"
              aria-label="Search products"
              enterKeyHint="search"
              autoComplete="off"
            />

            <button type="submit" aria-label="Search">
              <Icon name="search" />
            </button>
          </form>

          {CATEGORIES.length > 0 && (
            <div className={styles.suggest}>
              <span>Browse by category</span>

              <div className={styles.chips}>
                {CATEGORIES.slice(0, 8).map((category) => (
                  <Link
                    key={category.slug}
                    to={`/shop?cat=${category.slug}`}
                    onClick={() => setSearchOpen(false)}
                  >
                    {category.label}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION */}

      <nav className={styles.bottomNav} aria-label="Mobile navigation">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `${styles.bottomItem} ${isActive ? styles.bottomActive : ''}`
          }
        >
          <Icon name="home" />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/shop"
          className={({ isActive }) =>
            `${styles.bottomItem} ${isActive ? styles.bottomActive : ''}`
          }
        >
          <Icon name="shop" />
          <span>Shop</span>
        </NavLink>

        {/* WISHLIST */}

        <NavLink
          to="/wishlist"
          className={({ isActive }) =>
            `${styles.bottomItem} ${isActive ? styles.bottomActive : ''}`
          }
        >
          <span className={styles.bottomIconWrap}>
            <Icon name="wishlist" />

            {wishlistCount > 0 && (
              <span className={styles.bottomBadge}>
                {displayCount(wishlistCount)}
              </span>
            )}
          </span>

          <span>Wishlist</span>
        </NavLink>

        {/* CART */}

        <NavLink
          to="/cart"
          className={({ isActive }) =>
            `${styles.bottomItem} ${isActive ? styles.bottomActive : ''}`
          }
        >
          <span className={styles.bottomIconWrap}>
            <Icon name="cart" />

            {finalCartCount > 0 && (
              <span className={styles.bottomBadge}>
                {displayCount(finalCartCount)}
              </span>
            )}
          </span>

          <span>Cart</span>
        </NavLink>

        {/* ACCOUNT */}

        <NavLink
          to={accountPath}
          className={({ isActive }) =>
            `${styles.bottomItem} ${isActive ? styles.bottomActive : ''}`
          }
        >
          <Icon name="user" />
          <span>Account</span>
        </NavLink>
      </nav>
    </>
  );
}