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

const BOTTOM_SIZES = ['28', '30', '32', '34', '36'];

const ALL_SIZES = [
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  '28',
  '30',
  '32',
  '34',
  '36',
];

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

function getCartItemImage(item) {
  return (
    getImageUrl(item.image) ||
    getImageUrl(item.primaryImage) ||
    getImageUrl(item.images?.find?.((image) => image?.isPrimary)) ||
    getImageUrl(item.images?.[0]) ||
    getImageUrl(item.colors?.[0]?.images?.front) ||
    ''
  );
}

function getCategoryValue(item) {
  const category =
    item.category?.slug ||
    item.category?.name ||
    item.category ||
    item.type ||
    '';

  return String(category).toLowerCase().replaceAll('_', '-');
}

function getProductSizeType(item) {
  const category = getCategoryValue(item);

  if (
    category.includes('cord-set') ||
    category.includes('co-ord') ||
    category.includes('coord')
  ) {
    return 'cord-set';
  }

  if (
    ['lower-trackpants', 'shorts', 'trousers', 'jeans'].some(
      (value) => category.includes(value)
    ) ||
    BOTTOM_SIZES.includes(String(item.size))
  ) {
    return 'bottom';
  }

  return 'upper';
}

function getSizeBreakup(item) {
  return {
    ...Object.fromEntries(ALL_SIZES.map((size) => [size, 0])),
    ...(item.sizeBreakup || {}),
  };
}

function getItemPrice(item) {
  const regularPrice = Number(
    item.pricePerPiece ?? item.price ?? 0
  );

  const discountedPrice = Number(item.discountPrice || 0);

  if (
    discountedPrice > 0 &&
    regularPrice > 0 &&
    discountedPrice < regularPrice
  ) {
    return discountedPrice;
  }

  return regularPrice;
}

function formatPrice(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function readCart() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(CART_KEY) || '[]'
    );

    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function dispatchCartEvents() {
  window.dispatchEvent(new Event('cart-updated'));
  window.dispatchEvent(new Event('cart-changed'));
}

export default function Cart() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const savedItems = readCart();

    setItems(savedItems);
    dispatchCartEvents();
  }, []);

  function saveCart(updatedItems) {
    try {
      localStorage.setItem(
        CART_KEY,
        JSON.stringify(updatedItems)
      );

      setItems(updatedItems);
      dispatchCartEvents();
    } catch {
      window.alert(
        'Unable to update cart. Please try again.'
      );
    }
  }

  function updateQuantity(index, amount) {
    const updated = [...items];
    const item = updated[index];

    if (!item) return;

    const minimum = Math.max(
      1,
      Number(item.moq || 1)
    );

    const currentQuantity = Math.max(
      minimum,
      Number(item.quantity || minimum)
    );

    const nextQuantity = Math.max(
      minimum,
      currentQuantity + amount
    );

    const hasStockLimit =
      item.stock !== undefined &&
      item.stock !== null &&
      item.stock !== '';

    const stock = Number(item.stock);

    if (hasStockLimit && nextQuantity > stock) {
      window.alert(
        `Only ${item.stock} pieces are available.`
      );
      return;
    }

    const sizeBreakup = getSizeBreakup(item);
    const size = String(item.size || '');

    if (!Object.hasOwn(sizeBreakup, size)) {
      window.alert(
        'Invalid product size. Please remove and add the product again.'
      );
      return;
    }

    sizeBreakup[size] = nextQuantity;

    const sizeType = getProductSizeType(item);

    if (sizeType === 'cord-set') {
      const pairSize = String(item.pairSize || '');

      if (
        !pairSize ||
        !Object.hasOwn(sizeBreakup, pairSize)
      ) {
        window.alert(
          'Cord Set size information is incomplete. Please add it again.'
        );
        return;
      }

      sizeBreakup[pairSize] = nextQuantity;
    }

    updated[index] = {
      ...item,
      quantity: nextQuantity,
      sizeBreakup,
    };

    saveCart(updated);
  }

  function removeItem(index) {
    const updated = items.filter(
      (_, itemIndex) => itemIndex !== index
    );

    saveCart(updated);
  }

  function clearCart() {
    const confirmed = window.confirm(
      'Are you sure you want to clear your cart?'
    );

    if (confirmed) {
      saveCart([]);
    }
  }

  const totalItems = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total + Math.max(0, Number(item.quantity || 0)),
        0
      ),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (total, item) =>
          total +
          getItemPrice(item) *
            Math.max(0, Number(item.quantity || 0)),
        0
      ),
    [items]
  );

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
                  const quantity = Math.max(
                    0,
                    Number(item.quantity || 0)
                  );

                  const price = getItemPrice(item);

                  const minimum = Math.max(
                    1,
                    Number(item.moq || 1)
                  );

                  const hasStockLimit =
                    item.stock !== undefined &&
                    item.stock !== null &&
                    item.stock !== '';

                  const stock = Number(item.stock);

                  const sizeType = getProductSizeType(item);
                  const imageUrl = getCartItemImage(item);

                  const productPath =
                    `/product/${item.slug || item.productId}`;

                  return (
                    <article
                      className={styles.item}
                      key={[
                        item.productId || item._id || item.name,
                        item.colorSlug || item.color || '',
                        item.size || '',
                        item.pairSize || '',
                      ].join('-')}
                    >
                      <Link
                        to={productPath}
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
                          <span>APNA MENS WEAR</span>
                        )}
                      </Link>

                      <div className={styles.itemInfo}>
                        <h3>{item.name || item.title || 'Product'}</h3>

                        {item.color && (
                          <p>Colour: {item.color}</p>
                        )}

                        {sizeType === 'cord-set' ? (
                          <p>
                            Upper: {item.size}
                            {' | '}
                            Bottom: {item.pairSize || 'Not selected'}
                          </p>
                        ) : (
                          <p>Size: {item.size || 'Not selected'}</p>
                        )}

                        <strong>
                          {formatPrice(price)} / piece
                        </strong>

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

                          <button
                            type="button"
                            className={styles.removeButton}
                            onClick={() => removeItem(index)}
                            aria-label={`Remove ${item.name || 'product'}`}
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

                      <div className={styles.itemTotal}>
                        {formatPrice(price * quantity)}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <aside className={styles.summary}>
              <h2>Order Summary</h2>

              <div className={styles.summaryRow}>
                <span>Total Items</span>
                <span>{totalItems}</span>
              </div>

              <div className={styles.summaryRow}>
                <span>Subtotal</span>
                <span>{formatPrice(subtotal)}</span>
              </div>

              <div className={styles.summaryRow}>
                <span>Shipping</span>
                <span>Calculated at checkout</span>
              </div>

              <div className={styles.summaryDivider} />

              <div className={styles.grandTotal}>
                <span>Total</span>
                <strong>{formatPrice(subtotal)}</strong>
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