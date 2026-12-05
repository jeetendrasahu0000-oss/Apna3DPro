import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FiHeart,
  FiPlus,
  FiX,
  FiShoppingBag,
  FiCheck,
} from 'react-icons/fi';

import {
  isWishlisted,
  toggleWishlist,
} from '../../utils/wishlist.js';

import styles from './ProductCardActions.module.css';

const CART_KEY = 'apna-cart';

const UPPER_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const BOTTOM_SIZES = ['28', '30', '32', '34', '36'];
const ALL_SIZES = [...UPPER_SIZES, ...BOTTOM_SIZES];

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

function getImage(product, color) {
  const colorImage = color?.images?.front;

  if (colorImage) return colorImage;

  if (typeof product.primaryImage === 'string') {
    return product.primaryImage;
  }

  if (product.primaryImage?.url) {
    return product.primaryImage.url;
  }

  if (Array.isArray(product.images)) {
    const primary = product.images.find((image) => image.isPrimary);
    return primary?.url || product.images[0]?.url || '';
  }

  return product.sideImage || product.image || '';
}

function getProductSizes(product) {
  const category = String(
    product.category?.slug ||
    product.category?.name ||
    product.category ||
    ''
  ).toLowerCase();

  const isBottom =
    /lower|trackpants|trouser|jeans|shorts|bottom/.test(category);

  const isCordSet =
    /cord.?set|co.?ord/.test(category);

  const sizes = Array.isArray(product.sizes)
    ? product.sizes
        .map((item) =>
          typeof item === 'string' ? item : item?.name
        )
        .filter(Boolean)
    : [];

  const bottomSizes = Array.isArray(product.bottomSizes)
    ? product.bottomSizes
        .map((item) =>
          typeof item === 'string' ? item : item?.name
        )
        .filter(Boolean)
    : [];

  return {
    isBottom,
    isCordSet,
    sizes: sizes.length
      ? sizes
      : isBottom
        ? BOTTOM_SIZES
        : UPPER_SIZES,
    bottomSizes: bottomSizes.length
      ? bottomSizes
      : BOTTOM_SIZES,
  };
}

export default function ProductCardActions({ product }) {
  const [wishlistActive, setWishlistActive] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedBottomSize, setSelectedBottomSize] = useState('');

  const [toast, setToast] = useState(null);

  const [error, setError] = useState('');

  const colors = useMemo(
    () =>
      (product.colors || []).filter(
        (color) => color.isActive !== false
      ),
    [product]
  );

  const sizeConfig = useMemo(
    () => getProductSizes(product),
    [product]
  );

  const activeColor =
    colors.find((color) => color.slug === selectedColor) ||
    colors[0];

  const basePrice = Number(
    product.pricePerPiece ?? product.price ?? 0
  );

  const discountPrice = Number(product.discountPrice || 0);

  const finalPrice =
    discountPrice > 0 && discountPrice < basePrice
      ? discountPrice
      : basePrice;

  const minimumQuantity = Math.max(
    1,
    Number(product.moq || 1)
  );

  const stock = Number(product.stock);

  const hasStockLimit =
    product.stock !== undefined &&
    product.stock !== null;

  const outOfStock =
    hasStockLimit &&
    (!Number.isFinite(stock) || stock < minimumQuantity);

  useEffect(() => {
    setWishlistActive(
      isWishlisted(product._id || product.id)
    );
  }, [product._id, product.id]);

  useEffect(() => {
    if (!toast) return undefined;

    const timer = setTimeout(() => {
      setToast(null);
    }, 3000);

    return () => clearTimeout(timer);
  }, [toast]);

  function showToast(type) {
    setToast({
      type,
      title:
        type === 'cart'
          ? 'Added to Cart'
          : 'Added to Wishlist',
      message:
        type === 'cart'
          ? 'Your product is ready in your cart.'
          : 'Product saved to your wishlist.',
    });
  }

  function handleWishlist() {
    const productId = product._id || product.id;

    if (!productId) return;

    const result = toggleWishlist(product);

    const active =
      typeof result === 'boolean'
        ? result
        : isWishlisted(productId);

    setWishlistActive(active);

    if (active) {
      showToast('wishlist');
    }
  }

  function openQuickAdd() {
    if (outOfStock) {
      setToast({
        type: 'error',
        title: 'Out of Stock',
        message: 'This product is currently unavailable.',
      });
      return;
    }

    if (!colors.length) {
      setToast({
        type: 'error',
        title: 'Colour unavailable',
        message: 'Please check this product again later.',
      });
      return;
    }

    setSelectedColor(colors[0].slug);
    setSelectedSize('');
    setSelectedBottomSize('');
    setError('');
    setQuickAddOpen(true);
  }

  function addToCart() {
    if (!activeColor?.slug) {
      setError('Please select a colour.');
      return;
    }

    if (
      !selectedSize ||
      !sizeConfig.sizes.includes(selectedSize)
    ) {
      setError('Please select a size.');
      return;
    }

    if (
      sizeConfig.isCordSet &&
      (
        !selectedBottomSize ||
        !sizeConfig.bottomSizes.includes(selectedBottomSize)
      )
    ) {
      setError('Please select a bottom size.');
      return;
    }

    const productId = product._id || product.id;

    if (!productId) {
      setError('Product information is incomplete.');
      return;
    }

    const image = getImage(product, activeColor);

    const sizeBreakup = Object.fromEntries(
      ALL_SIZES.map((size) => [size, 0])
    );

    sizeBreakup[selectedSize] = minimumQuantity;

    if (sizeConfig.isCordSet) {
      sizeBreakup[selectedBottomSize] = minimumQuantity;
    }

    const cartItem = {
      productId,
      name: product.name || product.title,
      slug: product.slug,
      category:
        typeof product.category === 'object'
          ? product.category.slug || product.category.name
          : product.category,
      price: finalPrice,
      image,
      color: activeColor.name,
      colorSlug: activeColor.slug,
      size: selectedSize,
      pairSize: sizeConfig.isCordSet
        ? selectedBottomSize
        : '',
      sizeBreakup,
      quantity: minimumQuantity,
      moq: minimumQuantity,
      stock: product.stock,
    };

    try {
      const cart = readCart();

      const existingIndex = cart.findIndex(
        (item) =>
          String(item.productId) === String(productId) &&
          item.colorSlug === cartItem.colorSlug &&
          item.size === cartItem.size &&
          (item.pairSize || '') === cartItem.pairSize
      );

      const updatedQuantity =
        existingIndex >= 0
          ? Number(cart[existingIndex].quantity || 0) +
            minimumQuantity
          : minimumQuantity;

      if (
        hasStockLimit &&
        updatedQuantity > stock
      ) {
        setError(`Only ${stock} pieces are available.`);
        return;
      }

      if (existingIndex >= 0) {
        const existing = cart[existingIndex];

        const updatedBreakup = {
          ...existing.sizeBreakup,
        };

        updatedBreakup[selectedSize] =
          Number(updatedBreakup[selectedSize] || 0) +
          minimumQuantity;

        if (sizeConfig.isCordSet) {
          updatedBreakup[selectedBottomSize] =
            Number(updatedBreakup[selectedBottomSize] || 0) +
            minimumQuantity;
        }

        cart[existingIndex] = {
          ...existing,
          quantity: updatedQuantity,
          sizeBreakup: updatedBreakup,
        };
      } else {
        cart.push(cartItem);
      }

      localStorage.setItem(CART_KEY, JSON.stringify(cart));

      window.dispatchEvent(new Event('cart-updated'));
      window.dispatchEvent(new Event('cart-changed'));

      setQuickAddOpen(false);
      showToast('cart');
    } catch {
      setError('Unable to update cart. Please try again.');
    }
  }

  return (
    <>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.cartButton}
          onClick={openQuickAdd}
          aria-label={`Add ${product.name || product.title} to cart`}
        >
          <FiPlus />
        </button>

        <button
          type="button"
          className={`${styles.wishlistButton} ${
            wishlistActive ? styles.active : ''
          }`}
          onClick={handleWishlist}
          aria-label={
            wishlistActive
              ? 'Remove from wishlist'
              : 'Add to wishlist'
          }
          aria-pressed={wishlistActive}
        >
          <FiHeart />
        </button>
      </div>

      {quickAddOpen && (
        <div
          className={styles.modalOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setQuickAddOpen(false);
            }
          }}
        >
          <section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-label="Quick add product"
          >
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => setQuickAddOpen(false)}
              aria-label="Close"
            >
              <FiX />
            </button>

            <h3>Quick Add</h3>
            <p className={styles.productName}>
              {product.name || product.title}
            </p>

            <label>Colour</label>

            <div className={styles.colorOptions}>
              {colors.map((color) => (
                <button
                  key={color.slug}
                  type="button"
                  className={
                    selectedColor === color.slug
                      ? styles.selectedOption
                      : ''
                  }
                  onClick={() => setSelectedColor(color.slug)}
                >
                  {color.name}
                </button>
              ))}
            </div>

            <label>
              {sizeConfig.isBottom ? 'Select Bottom Size' : 'Select Size'}
            </label>

            <div className={styles.sizeOptions}>
              {sizeConfig.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  className={
                    selectedSize === size
                      ? styles.selectedOption
                      : ''
                  }
                  onClick={() => setSelectedSize(size)}
                >
                  {size}
                </button>
              ))}
            </div>

            {sizeConfig.isCordSet && (
              <>
                <label>Bottom Size</label>

                <div className={styles.sizeOptions}>
                  {sizeConfig.bottomSizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      className={
                        selectedBottomSize === size
                          ? styles.selectedOption
                          : ''
                      }
                      onClick={() => setSelectedBottomSize(size)}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </>
            )}

            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}

            <button
              type="button"
              className={styles.confirmButton}
              onClick={addToCart}
            >
              <FiShoppingBag />
              Add to Cart · ₹{finalPrice.toLocaleString('en-IN')}
            </button>
          </section>
        </div>
      )}

      {toast && (
        <div
          className={`${styles.toast} ${
            toast.type === 'error' ? styles.toastError : ''
          }`}
          role="status"
          aria-live="polite"
        >
          <span className={styles.toastIcon}>
            {toast.type === 'error' ? <FiX /> : <FiCheck />}
          </span>

          <div className={styles.toastText}>
            <strong>{toast.title}</strong>
            <span>{toast.message}</span>

            {toast.type === 'cart' && (
              <Link to="/cart">View Cart</Link>
            )}

            {toast.type === 'wishlist' && (
              <Link to="/wishlist">View Wishlist</Link>
            )}
          </div>

          <button
            type="button"
            className={styles.toastClose}
            onClick={() => setToast(null)}
            aria-label="Close notification"
          >
            <FiX />
          </button>
        </div>
      )}
    </>
  );
}