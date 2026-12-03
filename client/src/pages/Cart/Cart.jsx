import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  ArrowLeft,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';

import styles from './Cart.module.css';

const CART_KEY = 'apna-cart';

const UPPER_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const BOTTOM_SIZES = ['28', '30', '32', '34', '36'];

// =====================================
// IMAGE URL
// =====================================

function getImageUrl(image) {
  if (!image) return '';

  if (typeof image === 'string') {
    return image.trim();
  }

  if (typeof image === 'object') {
    return (
      image.url ||
      image.secure_url ||
      image.src ||
      image.path ||
      ''
    );
  }

  return '';
}

// =====================================
// GET CART ITEM IMAGE
// =====================================

function getCartItemImage(item) {
  return (
    getImageUrl(item.image) ||
    getImageUrl(item.primaryImage) ||
    getImageUrl(item.images?.find?.((image) => image.isPrimary)) ||
    getImageUrl(item.images?.[0]) ||
    ''
  );
}

// =====================================
// SIZE TYPE
// =====================================

function getProductSizeType(item) {
  if (
    item.category === 'cord-set' ||
    item.type === 'cord-set'
  ) {
    return 'cord-set';
  }

  if (
    ['lower-trackpants', 'shorts'].includes(item.category) ||
    BOTTOM_SIZES.includes(String(item.size))
  ) {
    return 'bottom';
  }

  return 'upper';
}

// =====================================
// SIZE BREAKUP
// =====================================

function getSizeBreakup(item) {
  return {
    S: 0,
    M: 0,
    L: 0,
    XL: 0,
    XXL: 0,
    28: 0,
    30: 0,
    32: 0,
    34: 0,
    36: 0,
    ...(item.sizeBreakup || {}),
  };
}

// =====================================
// CART COMPONENT
// =====================================

export default function Cart() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(CART_KEY) || '[]'
      );

      setItems(Array.isArray(saved) ? saved : []);
    } catch {
      setItems([]);
    }
  }, []);

  // =====================================
  // SAVE CART
  // =====================================

  function saveCart(updatedItems) {
    try {
      localStorage.setItem(
        CART_KEY,
        JSON.stringify(updatedItems)
      );

      setItems(updatedItems);

      window.dispatchEvent(
        new Event('cart-updated')
      );
    } catch {
      alert('Unable to update cart. Please try again.');
    }
  }

  // =====================================
  // UPDATE QUANTITY
  // =====================================

  function updateQuantity(index, amount) {
    const updated = [...items];
    const item = updated[index];

    const minimum = Math.max(
      1,
      Number(item.moq || 1)
    );

    const currentQuantity = Number(
      item.quantity || minimum
    );

    const nextQuantity = Math.max(
      minimum,
      currentQuantity + amount
    );

    const stock = Number(item.stock);

    if (
      item.stock !== undefined &&
      item.stock !== null &&
      nextQuantity > stock
    ) {
      alert(`Only ${item.stock} pieces are available.`);
      return;
    }

    const sizeBreakup = getSizeBreakup(item);
    const size = String(item.size || '');

    if (!Object.hasOwn(sizeBreakup, size)) {
      alert(
        'Invalid product size. Please remove and add the product again.'
      );
      return;
    }

    sizeBreakup[size] = nextQuantity;

    const updatedItem = {
      ...item,
      quantity: nextQuantity,
      sizeBreakup,
    };

    // Cord Set: upper and bottom quantity update together
    if (
      item.category === 'cord-set' ||
      item.type === 'cord-set'
    ) {
      const pairSize = String(item.pairSize || '');

      if (!pairSize || !Object.hasOwn(sizeBreakup, pairSize)) {
        alert(
          'Cord Set size information is incomplete. Please add it again.'
        );
        return;
      }

      sizeBreakup[pairSize] = nextQuantity;
    }

    updated[index] = updatedItem;

    saveCart(updated);
  }

  // =====================================
  // REMOVE ITEM
  // =====================================

  function removeItem(index) {
    saveCart(
      items.filter((_, i) => i !== index)
    );
  }

  // =====================================
  // CLEAR CART
  // =====================================

  function clearCart() {
    if (
      window.confirm(
        'Are you sure you want to clear your cart?'
      )
    ) {
      saveCart([]);
    }
  }

  // =====================================
  // TOTAL ITEMS
  // =====================================

  const totalItems = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total + Number(item.quantity || 0),
        0
      ),
    [items]
  );

  // =====================================
  // SUBTOTAL
  // =====================================

  const subtotal = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total +
          Number(item.price || 0) *
            Number(item.quantity || 0),
        0
      ),
    [items]
  );

  // =====================================
  // UI
  // =====================================

  return (
    <main className={styles.page}>
      <div className={styles.container}>

        <Link to="/shop" className={styles.backLink}>
          <ArrowLeft size={17} />
          Continue Shopping
        </Link>

        <header className={styles.header}>
          <span className={styles.eyebrow}>
            YOUR SELECTION
          </span>

          <h1>Shopping Cart</h1>

          <p>{totalItems} items in your bag</p>
        </header>

        {items.length === 0 ? (
          <section className={styles.empty}>
            <ShoppingBag
              size={48}
              strokeWidth={1.2}
            />

            <h2>Your cart is empty</h2>

            <p>
              Discover our collection and find your style.
            </p>

            <Link
              to="/shop"
              className={styles.shopButton}
            >
              Explore Collection
            </Link>
          </section>
        ) : (
          <div className={styles.layout}>

            {/* CART ITEMS */}

            <section className={styles.itemsSection}>
              <div className={styles.itemsHeading}>
                <h2>Cart Items</h2>

                <button
                  type="button"
                  onClick={clearCart}
                >
                  Clear Cart
                </button>
              </div>

              <div className={styles.itemsList}>
                {items.map((item, index) => {
                  const quantity = Number(
                    item.quantity || 0
                  );

                  const price = Number(
                    item.price || 0
                  );

                  const minimum = Math.max(
                    1,
                    Number(item.moq || 1)
                  );

                  const stock = Number(item.stock);

                  const hasStockLimit =
                    item.stock !== undefined &&
                    item.stock !== null;

                  const sizeType =
                    getProductSizeType(item);

                  const imageUrl =
                    getCartItemImage(item);

                  const sizeBreakup =
                    getSizeBreakup(item);

                  return (
                    <article
                      className={styles.item}
                      key={`${item.productId}-${item.colorSlug || item.color}-${item.size}-${item.pairSize || ''}-${index}`}
                    >

                      {/* PRODUCT IMAGE */}

                      <Link
                        to={`/product/${item.slug || item.productId}`}
                        className={styles.itemImage}
                      >
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={item.name || 'Product'}
                            loading="lazy"
                            onError={(event) => {
                              event.currentTarget.style.display = 'none';
                            }}
                          />
                        ) : (
                          <span>
                            APNA MENS WEAR
                          </span>
                        )}
                      </Link>

                      {/* PRODUCT INFORMATION */}

                      <div className={styles.itemInfo}>
                        <h3>{item.name}</h3>

                        {item.color && (
                          <p>
                            Colour: {item.color}
                          </p>
                        )}

                        {sizeType === 'cord-set' ? (
                          <p>
                            Upper: {item.size}
                            {' | '}
                            Bottom: {item.pairSize || 'Not selected'}
                          </p>
                        ) : (
                          <p>
                            Size: {item.size}
                          </p>
                        )}

                        <strong>
                          ₹{price.toLocaleString('en-IN')} / piece
                        </strong>

                        {/* QUANTITY */}

                        <div className={styles.itemActions}>
                          <div className={styles.quantity}>
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(index, -1)
                              }
                              disabled={quantity <= minimum}
                              aria-label="Decrease quantity"
                            >
                              <Minus size={14} />
                            </button>

                            <span>{quantity}</span>

                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(index, 1)
                              }
                              disabled={
                                hasStockLimit &&
                                quantity >= stock
                              }
                              aria-label="Increase quantity"
                            >
                              <Plus size={14} />
                            </button>
                          </div>

                          {/* REMOVE */}

                          <button
                            type="button"
                            className={styles.removeButton}
                            onClick={() =>
                              removeItem(index)
                            }
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 size={15} />
                            Remove
                          </button>
                        </div>

                        {minimum > 1 && (
                          <small>
                            Minimum order: {minimum} pieces
                          </small>
                        )}
                      </div>

                      {/* ITEM TOTAL */}

                      <div className={styles.itemTotal}>
                        ₹
                        {(price * quantity).toLocaleString('en-IN')}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            {/* ORDER SUMMARY */}

            <aside className={styles.summary}>
              <h2>Order Summary</h2>

              <div className={styles.summaryRow}>
                <span>Total Items</span>
                <span>{totalItems}</span>
              </div>

              <div className={styles.summaryRow}>
                <span>Subtotal</span>

                <span>
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>

              <div className={styles.summaryRow}>
                <span>Shipping</span>
                <span>Calculated at checkout</span>
              </div>

              <div className={styles.summaryDivider} />

              <div className={styles.grandTotal}>
                <span>Total</span>

                <strong>
                  ₹{subtotal.toLocaleString('en-IN')}
                </strong>
              </div>

              <Link
                to="/checkout"
                className={styles.checkoutButton}
              >
                Proceed to Checkout
              </Link>

              <p className={styles.summaryNote}>
                Final prices, stock availability and shipping
                charges will be verified during checkout.
              </p>
            </aside>
          </div>
        )}
      </div>
    </main>
  );
}