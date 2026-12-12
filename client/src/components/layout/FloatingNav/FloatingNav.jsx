import { useEffect, useRef, useState } from 'react';

import {
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import { api } from '../../../api/client';
import styles from './FloatingNav.module.css';
import { CATEGORIES } from '../../../data/categories.js';
import {
  getWishlistCount,
  subscribeWishlist,
} from '../../../utils/wishlist.js';

import AIAssistant, {
  AuraOrb,
} from '../AIAssistant/AIAssistant';

const CART_KEY = 'apna-cart';

const displayCount = (count) => {
  const value = Math.max(0, Number(count) || 0);
  return value > 99 ? '99+' : value;
};

// ---------------------------------------------
// CART COUNT
// ---------------------------------------------

function getCartCountFromStorage() {
  try {
    const cart = JSON.parse(
      localStorage.getItem(CART_KEY) || '[]'
    );

    if (!Array.isArray(cart)) return 0;

    return cart.reduce((total, item) => {
      return total + Math.max(
        0,
        Number(item.quantity) || 1
      );
    }, 0);
  } catch {
    return 0;
  }
}

// ---------------------------------------------
// PRODUCT RESPONSE
// ---------------------------------------------

function getProductsFromResponse(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.products)) return result.products;
  if (Array.isArray(result?.data?.products)) return result.data.products;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.results)) return result.results;

  return [];
}

// ---------------------------------------------
// PRODUCT IMAGE
// ---------------------------------------------

function getProductImage(product) {
  return (
    product?.primaryImage ||
    product?.images?.find((image) => image.isPrimary)?.url ||
    product?.images?.[0]?.url ||
    product?.image ||
    product?.colors?.[0]?.images?.front ||
    '/placeholder.png'
  );
}

// ---------------------------------------------
// PRODUCT PRICE
// ---------------------------------------------

function getProductPrice(product) {
  return (
    product?.salePrice ??
    product?.discountPrice ??
    product?.price ??
    0
  );
}

// ---------------------------------------------
// ICON COMPONENT
// ---------------------------------------------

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

    // NEW MY ORDERS ICON
    orders: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 8h8" />
        <path d="M8 12h8" />
        <path d="M8 16h5" />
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

// =============================================
// FLOATING NAVIGATION
// =============================================

export default function FloatingNav({ cartCount = 0 }) {
  const [open, setOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const [wishlistCount, setWishlistCount] = useState(0);

  const [liveCartCount, setLiveCartCount] = useState(() =>
    getCartCountFromStorage()
  );

  // LIVE SEARCH STATES
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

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
      setIsLoggedIn(
        Boolean(event.detail?.authenticated)
      );
    };

    window.addEventListener(
      'auth-changed',
      handleAuthChange
    );

    return () => {
      mounted = false;

      window.removeEventListener(
        'auth-changed',
        handleAuthChange
      );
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

    const unsubscribe = subscribeWishlist(
      updateWishlistCount
    );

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
    setQuery('');
    setSearchResults([]);
  }, [location.pathname, location.search]);

  // ---------------------------------------------
  // SHOP MENU OUTSIDE CLICK
  // ---------------------------------------------

  useEffect(() => {
    if (!open) return undefined;

    const onDown = (event) => {
      if (
        shopRef.current &&
        !shopRef.current.contains(event.target)
      ) {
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
  // SEARCH PANEL OUTSIDE CLICK
  // ---------------------------------------------

  useEffect(() => {
    if (!searchOpen) return undefined;

    searchInputRef.current?.focus();

    const onDown = (event) => {
      const insidePanel =
        searchPanelRef.current?.contains(event.target);

      const insideButton =
        searchButtonRef.current?.contains(event.target);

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
  // LIVE PRODUCT SEARCH
  // ---------------------------------------------

  useEffect(() => {
    const term = query.trim();

    if (!searchOpen || term.length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      setSearchError('');
      return undefined;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setSearchLoading(true);
        setSearchError('');

        const result = await api(
          '/products?page=1&limit=100&sort=newest'
        );

        if (cancelled) return;

        const products = getProductsFromResponse(result);

        const words = term
          .toLowerCase()
          .split(/\s+/)
          .filter(Boolean);

        const filtered = products.filter((product) => {
          const searchableText = [
            product.name,
            product.title,
            product.description,
            product.category,
            product.categoryName,
            product.subcategory,
            product.brand,
            product.slug,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();

          return words.every((word) =>
            searchableText.includes(word)
          );
        });

        setSearchResults(filtered.slice(0, 7));
      } catch (error) {
        if (!cancelled) {
          setSearchResults([]);

          setSearchError(
            error.message || 'Products load nahi ho paaye.'
          );
        }
      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, searchOpen]);

  // ---------------------------------------------
  // SEARCH ACTIONS
  // ---------------------------------------------

  const toggleSearch = () => {
    if (!searchOpen) {
      setOpen(false);
      setQuery('');
      setSearchResults([]);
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

    if (!term) {
      searchInputRef.current?.focus();
      return;
    }

    setSearchOpen(false);

    navigate(
      `/search?query=${encodeURIComponent(term)}`
    );
  };

  const openProduct = (product) => {
    const slug =
      product.slug || product._id || product.id;

    if (!slug) return;

    setSearchOpen(false);
    setQuery('');

    navigate(`/product/${slug}`);
  };

  const accountPath = isLoggedIn
    ? '/account'
    : '/login';

  // =============================================
  // RENDER
  // =============================================

  return (
    <>
      {/* TOP NAVIGATION */}
      <header className={styles.nav}>

        {/* SHOP MENU */}
        <div
          className={styles.shopWrap}
          ref={shopRef}
        >
          <button
            type="button"
            className={`${styles.pill} ${styles.shopBtn}`}
            aria-label="Open shop menu"
            aria-expanded={open}
            onClick={toggleShopMenu}
          >
            <span className={styles.shopText}>
              Shop
            </span>

            <svg
              className={`${styles.chev} ${
                open ? styles.chevOpen : ''
              }`}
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
                <Link
                  to="/shop"
                  onClick={() => setOpen(false)}
                >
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

        {/* DESKTOP NAVIGATION ICONS */}
        <div className={`${styles.pill} ${styles.icons}`}>

          {/* APNA AI */}
          <button
            type="button"
            className={`${styles.aiButton} ${
              aiOpen ? styles.aiButtonActive : ''
            }`}
            onClick={() => {
              setSearchOpen(false);
              setOpen(false);
              setAiOpen((value) => !value);
            }}
            aria-label="Open APNA AI Assistant"
            aria-expanded={aiOpen}
            title="Ask APNA AI"
          >
            <AuraOrb
              size={36}
              className={styles.aiOrb}
            />
          </button>

          {/* SEARCH */}
          <button
            type="button"
            ref={searchButtonRef}
            className={`${styles.iconBtn} ${
              searchOpen ? styles.iconActive : ''
            }`}
            aria-label={
              searchOpen
                ? 'Close search'
                : 'Search products'
            }
            aria-expanded={searchOpen}
            onClick={toggleSearch}
          >
            <Icon
              name={searchOpen ? 'close' : 'search'}
            />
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
            aria-label={
              isLoggedIn ? 'My account' : 'Login'
            }
          >
            <Icon name="user" />
          </Link>

          {/* NEW MY ORDERS */}
          <Link
            to="/my-orders"
            className={styles.iconBtn}
            aria-label="My Orders"
            title="My Orders"
          >
            <Icon name="orders" />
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

      {/* APNA AI ASSISTANT */}
      <AIAssistant
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
      />

      {/* LIVE SEARCH PANEL */}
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
              onChange={(event) =>
                setQuery(event.target.value)
              }
              placeholder="Search shirts, hoodies, trousers..."
              aria-label="Search products"
              enterKeyHint="search"
              autoComplete="off"
            />

            <button
              type="submit"
              aria-label="Search"
            >
              <Icon name="search" />
            </button>
          </form>

          {/* SEARCH RESULTS */}
          {query.trim().length >= 2 && (
            <div className={styles.liveResults}>

              {searchLoading && (
                <p className={styles.searchMessage}>
                  Searching products...
                </p>
              )}

              {!searchLoading && searchError && (
                <p className={styles.searchMessage}>
                  {searchError}
                </p>
              )}

              {!searchLoading &&
                !searchError &&
                searchResults.length === 0 && (
                  <p className={styles.searchMessage}>
                    No products found for "{query}".
                  </p>
                )}

              {!searchLoading &&
                searchResults.length > 0 && (
                  <>
                    <div className={styles.resultHeading}>
                      Products
                    </div>

                    {searchResults.map((product) => (
                      <button
                        type="button"
                        key={product._id || product.id}
                        className={styles.searchResult}
                        onClick={() =>
                          openProduct(product)
                        }
                      >
                        <img
                          src={getProductImage(product)}
                          alt={
                            product.name ||
                            product.title ||
                            'Product'
                          }
                          onError={(event) => {
                            event.currentTarget.src =
                              '/placeholder.png';
                          }}
                        />

                        <span className={styles.resultInfo}>
                          <span className={styles.resultName}>
                            {product.name || product.title}
                          </span>

                          <span className={styles.resultPrice}>
                            ₹
                            {Number(
                              getProductPrice(product)
                            ).toLocaleString('en-IN')}
                          </span>
                        </span>
                      </button>
                    ))}

                    <button
                      type="button"
                      className={styles.viewAllResults}
                      onClick={submitSearch}
                    >
                      View all results for "{query}"
                    </button>
                  </>
                )}
            </div>
          )}

          {/* CATEGORY SUGGESTIONS */}
          {query.trim().length < 2 &&
            CATEGORIES.length > 0 && (
              <div className={styles.suggest}>
                <span>Browse by category</span>

                <div className={styles.chips}>
                  {CATEGORIES.slice(0, 8).map(
                    (category) => (
                      <Link
                        key={category.slug}
                        to={`/shop?cat=${category.slug}`}
                        onClick={() =>
                          setSearchOpen(false)
                        }
                      >
                        {category.label}
                      </Link>
                    )
                  )}
                </div>
              </div>
            )}
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav
        className={styles.bottomNav}
        aria-label="Mobile navigation"
      >

        {/* HOME */}
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `${styles.bottomItem} ${
              isActive ? styles.bottomActive : ''
            }`
          }
        >
          <Icon name="home" />
          <span>Home</span>
        </NavLink>

        {/* SHOP */}
        <NavLink
          to="/shop"
          className={({ isActive }) =>
            `${styles.bottomItem} ${
              isActive ? styles.bottomActive : ''
            }`
          }
        >
          <Icon name="shop" />
          <span>Shop</span>
        </NavLink>

        {/* WISHLIST */}
        <NavLink
          to="/wishlist"
          className={({ isActive }) =>
            `${styles.bottomItem} ${
              isActive ? styles.bottomActive : ''
            }`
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

        {/* NEW MY ORDERS */}
        <NavLink
          to="/my-orders"
          className={({ isActive }) =>
            `${styles.bottomItem} ${
              isActive ? styles.bottomActive : ''
            }`
          }
        >
          <Icon name="orders" />
          <span>My Orders</span>
        </NavLink>

        {/* CART */}
        <NavLink
          to="/cart"
          className={({ isActive }) =>
            `${styles.bottomItem} ${
              isActive ? styles.bottomActive : ''
            }`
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
            `${styles.bottomItem} ${
              isActive ? styles.bottomActive : ''
            }`
          }
        >
          <Icon name="user" />
          <span>Account</span>
        </NavLink>

      </nav>
    </>
  );
}