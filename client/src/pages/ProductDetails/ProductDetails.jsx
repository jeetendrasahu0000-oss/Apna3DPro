import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import {
  FiArrowLeft,
  FiCheck,
  FiMinus,
  FiPlus,
  FiShoppingBag,
  FiHeart,
} from 'react-icons/fi';

import { api } from '../../api/client.js';
import RelatedProducts from './RelatedProducts.jsx';

import SEO from '../../components/SEO/SEO.jsx';
import ProductSEO from '../../components/SEO/ProductSEO.jsx';
import BreadcrumbSchema from '../../components/SEO/BreadcrumbSchema.jsx';

import {
  isWishlisted,
  toggleWishlist,
} from '../../utils/wishlist.js';

import styles from './ProductDetails.module.css';

const CART_KEY = 'apna-cart';

const UPPER_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const BOTTOM_SIZES = ['28', '30', '32', '34', '36'];
const ALL_SIZES = [...UPPER_SIZES, ...BOTTOM_SIZES];

const SWIPE_DISTANCE = 40;

const formatPrice = (value) =>
  Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

// IMAGE URL NORMALIZER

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

// GET ALL PRODUCT IMAGES

function getProductImages(product, color) {
  const productImages = Array.isArray(product?.images)
    ? product.images
    : [];

  const colorImages = color?.images || {};

  const images = [];

  // Colour-specific images first
  if (typeof colorImages === 'object') {
    ['front', 'back', 'side'].forEach((view) => {
      const url = getImageUrl(colorImages[view]);

      if (url) {
        images.push({
          url,
          alt: `${color?.name || ''} ${view} view`,
          isPrimary: view === 'front',
          view,
        });
      }
    });
  }

  // All uploaded product images
  productImages.forEach((image, index) => {
    const url = getImageUrl(image);

    if (!url) return;

    images.push({
      url,
      alt:
        typeof image === 'object' && image.alt
          ? image.alt
          : `${product?.name || 'Product'} image ${index + 1}`,
      isPrimary:
        typeof image === 'object' && image.isPrimary === true,
      sortOrder:
        typeof image === 'object'
          ? Number(image.sortOrder ?? index)
          : index,
      view: 'gallery',
    });
  });

  // Primary image fallback
  const primaryUrl =
    getImageUrl(product?.primaryImage) ||
    getImageUrl(product?.image);

  if (
    primaryUrl &&
    !images.some((image) => image.url === primaryUrl)
  ) {
    images.push({
      url: primaryUrl,
      alt: `${product?.name || 'Product'} primary image`,
      isPrimary: true,
      sortOrder: -1,
      view: 'primary',
    });
  }

  // Side image fallback
  const sideUrl = getImageUrl(product?.sideImage);

  if (
    sideUrl &&
    !images.some((image) => image.url === sideUrl)
  ) {
    images.push({
      url: sideUrl,
      alt: `${product?.name || 'Product'} side image`,
      isPrimary: false,
      sortOrder: 999,
      view: 'side',
    });
  }

  // Remove duplicate URLs
  const uniqueImages = [
    ...new Map(
      images.map((image) => [image.url, image])
    ).values(),
  ];

  // Primary image first
  uniqueImages.sort((a, b) => {
    if (a.isPrimary && !b.isPrimary) return -1;
    if (!a.isPrimary && b.isPrimary) return 1;

    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });

  return uniqueImages;
}

// SIZE NORMALIZER

function normalizeSizes(values, fallback) {
  if (!Array.isArray(values) || values.length === 0) {
    return fallback;
  }

  return values
    .map((size) =>
      typeof size === 'string' ? size : size?.name
    )
    .filter((size) => fallback.includes(size));
}

// CART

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

// PRODUCT DETAILS

export default function ProductDetails() {
  const { slug } = useParams();

  const [product, setProduct] = useState(null);

  const [selectedColor, setSelectedColor] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [selectedBottomSize, setSelectedBottomSize] =
    useState('');

  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const [notice, setNotice] = useState('');
  const [failedImages, setFailedImages] = useState({});

  // WISHLIST STATE
  const [wishlistActive, setWishlistActive] = useState(false);

  const touchStartX = useRef(null);

  // LOAD PRODUCT

  useEffect(() => {
    let ignore = false;

    async function loadProduct() {
      try {
        setLoading(true);
        setError('');
        setProduct(null);
        setFailedImages({});
        setAdded(false);
        setNotice('');

        const data = await api(
          `/products/${encodeURIComponent(slug)}`
        );

        const item = data.product || data.item || data;

        if (!item || !item._id) {
          throw new Error('Product is not available.');
        }

        if (!ignore) {
          setProduct(item);
          setSelectedColor(0);
          setActiveImageIndex(0);

          const firstSize = item.sizes?.[0];

          setSelectedSize(
            typeof firstSize === 'string'
              ? firstSize
              : firstSize?.name || ''
          );

          const firstBottomSize = item.bottomSizes?.[0];

          setSelectedBottomSize(
            typeof firstBottomSize === 'string'
              ? firstBottomSize
              : firstBottomSize?.name || ''
          );

          setWishlistActive(
            isWishlisted(item._id || item.id)
          );
        }
      } catch (err) {
        if (!ignore) {
          setError(
            err.message || 'Unable to load product.'
          );
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    if (slug) {
      loadProduct();
    } else {
      setError('Product URL is invalid.');
      setLoading(false);
    }

    return () => {
      ignore = true;
    };
  }, [slug]);

  // WISHLIST

  function handleWishlist() {
    if (!product) return;

    const productId = product._id || product.id;

    if (!productId) return;

    const result = toggleWishlist(product);

    const active =
      typeof result === 'boolean'
        ? result
        : isWishlisted(productId);

    setWishlistActive(active);
  }

  // PRODUCT DATA

  const colors = product?.colors || [];
  const currentColor = colors[selectedColor] || colors[0];

  const isCordSet =
    product?.type === 'cord-set' ||
    product?.category === 'cord-set';

  const isBottomProduct = [
    'lower-trackpants',
    'shorts',
    'pants',
    'bottom',
  ].includes(product?.category);

  const sizes = useMemo(() => {
    if (!product) return [];

    return normalizeSizes(
      product.sizes,
      isBottomProduct ? BOTTOM_SIZES : UPPER_SIZES
    );
  }, [product, isBottomProduct]);

  const bottomSizes = useMemo(() => {
    if (!product || !isCordSet) return [];

    return normalizeSizes(
      product.bottomSizes,
      BOTTOM_SIZES
    );
  }, [product, isCordSet]);

  // ALL PRODUCT IMAGES

  const images = useMemo(() => {
    return getProductImages(product, currentColor);
  }, [product, currentColor]);

  const availableImages = images.filter(
    (image) => !failedImages[image.url]
  );

  const currentImage =
    availableImages[activeImageIndex]?.url ||
    availableImages[0]?.url ||
    '';

  // PRICE

  const basePrice = Number(
    product?.pricePerPiece || product?.price || 0
  );

  const discountPrice = Number(
    product?.discountPrice || 0
  );

  const hasDiscount =
    basePrice > 0 &&
    discountPrice > 0 &&
    discountPrice < basePrice;

  const finalPrice = hasDiscount
    ? discountPrice
    : basePrice;

  const discountPercentage = hasDiscount
    ? Math.round(
        ((basePrice - discountPrice) / basePrice) * 100
      )
    : 0;

  // QUANTITY AND STOCK

  const minimumQuantity = Math.max(
    1,
    Number(product?.moq || 1)
  );

  const availableStock = Number(product?.stock);

  const hasStockLimit =
    product?.stock !== undefined &&
    product?.stock !== null;

  const outOfStock =
    hasStockLimit &&
    (!Number.isFinite(availableStock) ||
      availableStock < minimumQuantity);

  useEffect(() => {
    if (product) {
      setQuantity(minimumQuantity);
    }
  }, [product, minimumQuantity]);

  // Clear warning when options change

  useEffect(() => {
    setNotice('');
  }, [
    selectedColor,
    selectedSize,
    selectedBottomSize,
    quantity,
  ]);

  // ADDED MESSAGE TIMER

  useEffect(() => {
    if (!added) return undefined;

    const timer = setTimeout(() => {
      setAdded(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, [added]);

  // IMAGE EVENTS

  function handleImageError(imageUrl) {
    setFailedImages((previous) => ({
      ...previous,
      [imageUrl]: true,
    }));
  }

  function handleImageSelect(index) {
    setActiveImageIndex(index);
  }

  function handleColorChange(index) {
    setSelectedColor(index);
    setActiveImageIndex(0);
    setFailedImages({});
  }

  function changeImage(step) {
    const total = availableImages.length;

    if (total < 2) return;

    setActiveImageIndex(
      (current) => (current + step + total) % total
    );
  }

  function handleTouchStart(event) {
    touchStartX.current = event.touches[0].clientX;
  }

  function handleTouchEnd(event) {
    if (touchStartX.current === null) return;

    const delta =
      event.changedTouches[0].clientX -
      touchStartX.current;

    if (Math.abs(delta) > SWIPE_DISTANCE) {
      changeImage(delta < 0 ? 1 : -1);
    }

    touchStartX.current = null;
  }

  // ADD TO CART

  function addToCart() {
    if (outOfStock) {
      setNotice(
        'This product is currently out of stock.'
      );
      return;
    }

    if (!currentColor?.slug) {
      setNotice('Please select an available colour.');
      return;
    }

    if (!selectedSize || !sizes.includes(selectedSize)) {
      setNotice('Please select a valid size.');
      return;
    }

    if (
      isCordSet &&
      (!selectedBottomSize ||
        !bottomSizes.includes(selectedBottomSize))
    ) {
      setNotice('Please select a valid bottom size.');
      return;
    }

    if (
      hasStockLimit &&
      quantity > availableStock
    ) {
      setNotice(
        `Only ${availableStock} pieces are available.`
      );
      return;
    }

    const productId = product._id || product.id;

    if (!productId) {
      setNotice(
        'Product information is incomplete. Please try again.'
      );
      return;
    }

    const sizeBreakup = Object.fromEntries(
      ALL_SIZES.map((size) => [size, 0])
    );

    sizeBreakup[selectedSize] = quantity;

    if (isCordSet) {
      sizeBreakup[selectedBottomSize] = quantity;
    }

    const cartItem = {
      productId,
      name: product.name,
      slug: product.slug,
      category: product.category,
      price: Number(
        product.pricePerPiece || product.price || 0
      ),
      image: currentImage,
      color: currentColor.name,
      colorSlug: currentColor.slug,
      size: selectedSize,
      pairSize: isCordSet ? selectedBottomSize : '',
      sizeBreakup,
      quantity,
      moq: minimumQuantity,
      stock: product.stock,
    };

    try {
      const cart = readCart();

      const existingIndex = cart.findIndex(
        (item) =>
          String(item.productId) ===
            String(cartItem.productId) &&
          item.colorSlug === cartItem.colorSlug &&
          item.size === cartItem.size &&
          (item.pairSize || '') === cartItem.pairSize
      );

      const updatedQuantity =
        existingIndex >= 0
          ? Number(
              cart[existingIndex].quantity || 0
            ) + quantity
          : quantity;

      if (
        hasStockLimit &&
        updatedQuantity > availableStock
      ) {
        setNotice(
          `Only ${availableStock} pieces are available in total.`
        );
        return;
      }

      if (existingIndex >= 0) {
        const updatedBreakup = {
          ...Object.fromEntries(
            ALL_SIZES.map((size) => [size, 0])
          ),
          ...(cart[existingIndex].sizeBreakup || {}),
        };

        updatedBreakup[selectedSize] =
          updatedQuantity;

        if (isCordSet) {
          updatedBreakup[selectedBottomSize] =
            updatedQuantity;
        }

        cart[existingIndex] = {
          ...cart[existingIndex],
          quantity: updatedQuantity,
          sizeBreakup: updatedBreakup,
          image: currentImage,
          stock: product.stock,
        };
      } else {
        cart.push(cartItem);
      }

      localStorage.setItem(
        CART_KEY,
        JSON.stringify(cart)
      );

      window.dispatchEvent(
        new Event('cart-updated')
      );

      setNotice('');
      setAdded(true);
    } catch {
      setNotice(
        'Unable to add product to cart. Please try again.'
      );
    }
  }

  // SEO IMAGE

  const seoImage =
    product?.primaryImage?.url ||
    (typeof product?.primaryImage === 'string'
      ? product.primaryImage
      : '') ||
    product?.images?.find(
      (item) => item?.isPrimary
    )?.url ||
    product?.images?.find(
      (item) => item?.url
    )?.url ||
    product?.image ||
    '';

  // LOADING

  if (loading) {
    return (
      <main
        className={styles.page}
        aria-busy="true"
      >
        <div className={styles.container}>
          <div className={styles.productLayout}>
            <div className={styles.skeletonImage} />

            <div className={styles.skeletonDetails}>
              <div
                className={styles.skeletonLine}
                style={{ width: '30%' }}
              />

              <div
                className={styles.skeletonLine}
                style={{
                  width: '80%',
                  height: 26,
                }}
              />

              <div
                className={styles.skeletonLine}
                style={{ width: '40%' }}
              />

              <div
                className={styles.skeletonLine}
                style={{
                  width: '100%',
                  height: 70,
                }}
              />

              <div
                className={styles.skeletonLine}
                style={{
                  width: '60%',
                  height: 44,
                }}
              />
            </div>
          </div>
        </div>
      </main>
    );
  }

  // ERROR

  if (error || !product) {
    return (
      <>
        <SEO
          title="Product Not Found"
          description="The requested product is currently unavailable at APNA MENS WEAR."
          path={`/product/${slug || ''}`}
          noIndex
        />

        <main className={styles.status}>
          <h2>Product not found</h2>

          <p>
            {error || 'This product is not available.'}
          </p>

          <Link
            to="/shop"
            className={styles.statusLink}
          >
            Back to shop
          </Link>
        </main>
      </>
    );
  }

  // MAIN UI

  const hasThumbs = availableImages.length > 1;

  const activeNumber = Math.max(
    1,
    availableImages.findIndex(
      (image) => image.url === currentImage
    ) + 1
  );

  const categoryLabel =
    typeof product.category === 'string'
      ? product.category.replaceAll('-', ' ')
      : product.category?.name || '';

  return (
    <>
      {/* DYNAMIC PRODUCT SEO */}

      <SEO
        title={
          product.seo?.title ||
          product.name ||
          product.title
        }
        description={
          product.seo?.description ||
          product.description ||
          `Shop ${product.name || product.title} online at APNA MENS WEAR. Discover premium men's fashion.`
        }
        image={seoImage}
        path={`/product/${product.slug}`}
      />

      {/* PRODUCT STRUCTURED DATA */}

      <ProductSEO product={product} />

      {/* BREADCRUMB STRUCTURED DATA */}

      <BreadcrumbSchema
        items={[
          {
            name: 'Home',
            path: '/',
          },
          {
            name: 'Shop',
            path: '/shop',
          },
          {
            name: product.name || product.title,
            path: `/product/${product.slug}`,
          },
        ]}
      />

      <main className={styles.page}>
        <div className={styles.container}>
          <Link
            to="/shop"
            className={styles.backLink}
          >
            <FiArrowLeft aria-hidden="true" />
            Back to shop
          </Link>

          <div className={styles.productLayout}>

            {/* PRODUCT GALLERY */}

            <section
              className={`${styles.gallery} ${
                hasThumbs ? styles.withThumbs : ''
              }`}
              aria-label="Product images"
            >
              <div
                className={styles.mainImage}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
              >
                {currentImage ? (
                  <img
                    key={`${selectedColor}-${currentImage}`}
                    src={currentImage}
                    alt={`${product.name} product image`}
                    onError={() =>
                      handleImageError(currentImage)
                    }
                  />
                ) : (
                  <div className={styles.placeholder}>
                    Apna Mens Wear
                  </div>
                )}

                {hasThumbs && (
                  <span
                    className={styles.counter}
                    aria-hidden="true"
                  >
                    {activeNumber} / {availableImages.length}
                  </span>
                )}
              </div>

              {hasThumbs && (
                <div className={styles.thumbnails}>
                  {availableImages.map(
                    (image, index) => (
                      <button
                        key={`${image.url}-${index}`}
                        type="button"
                        className={
                          currentImage === image.url
                            ? styles.activeThumb
                            : ''
                        }
                        onClick={() =>
                          handleImageSelect(index)
                        }
                        aria-label={`View product image ${
                          index + 1
                        }`}
                        aria-pressed={
                          currentImage === image.url
                        }
                      >
                        <img
                          src={image.url}
                          alt=""
                          loading="lazy"
                          onError={() =>
                            handleImageError(image.url)
                          }
                        />
                      </button>
                    )
                  )}
                </div>
              )}
            </section>

            {/* PRODUCT DETAILS */}

            <section className={styles.details}>
              {categoryLabel && (
                <span className={styles.category}>
                  {categoryLabel}
                </span>
              )}

              <h1>{product.name || product.title}</h1>

              <div className={styles.priceRow}>
                <strong>
                  {formatPrice(finalPrice)}
                </strong>

                {hasDiscount && (
                  <>
                    <del>
                      {formatPrice(basePrice)}
                    </del>

                    <span className={styles.off}>
                      {discountPercentage}% off
                    </span>
                  </>
                )}
              </div>

              {(product.description || product.fabric) && (
                <div className={styles.about}>
                  {product.description && (
                    <p>{product.description}</p>
                  )}

                  {product.fabric && (
                    <p className={styles.fabric}>
                      Fabric <strong>{product.fabric}</strong>
                    </p>
                  )}
                </div>
              )}

              {/* COLORS */}

              {colors.length > 0 && (
                <div className={styles.optionGroup}>
                  <h3>
                    Colour
                    <span>{currentColor?.name}</span>
                  </h3>

                  <div className={styles.colorOptions}>
                    {colors.map((color, index) => (
                      <button
                        key={
                          color.slug ||
                          color.name ||
                          index
                        }
                        type="button"
                        className={
                          selectedColor === index
                            ? styles.activeColor
                            : ''
                        }
                        onClick={() =>
                          handleColorChange(index)
                        }
                        title={color.name}
                        aria-label={`Select ${color.name} colour`}
                        aria-pressed={
                          selectedColor === index
                        }
                      >
                        <span
                          style={{
                            backgroundColor:
                              color.hex || '#cccccc',
                          }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* UPPER SIZE */}

              {sizes.length > 0 && (
                <div className={styles.optionGroup}>
                  <h3>
                    {isCordSet ? 'Upper size' : 'Size'}
                  </h3>

                  <div className={styles.sizeOptions}>
                    {sizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={
                          selectedSize === size
                            ? styles.activeSize
                            : ''
                        }
                        onClick={() =>
                          setSelectedSize(size)
                        }
                        aria-pressed={
                          selectedSize === size
                        }
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* CORD SET BOTTOM SIZE */}

              {isCordSet && (
                <div className={styles.optionGroup}>
                  <h3>Bottom size</h3>

                  <div className={styles.sizeOptions}>
                    {bottomSizes.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={
                          selectedBottomSize === size
                            ? styles.activeSize
                            : ''
                        }
                        onClick={() =>
                          setSelectedBottomSize(size)
                        }
                        aria-pressed={
                          selectedBottomSize === size
                        }
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* QUANTITY */}

              <div className={styles.optionGroup}>
                <h3>Quantity</h3>

                <div className={styles.quantityControl}>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((value) =>
                        Math.max(
                          minimumQuantity,
                          value - 1
                        )
                      )
                    }
                    disabled={
                      quantity <= minimumQuantity
                    }
                    aria-label="Decrease quantity"
                  >
                    <FiMinus aria-hidden="true" />
                  </button>

                  <span aria-live="polite">
                    {quantity}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((value) =>
                        hasStockLimit
                          ? Math.min(
                              availableStock,
                              value + 1
                            )
                          : value + 1
                      )
                    }
                    disabled={
                      hasStockLimit &&
                      quantity >= availableStock
                    }
                    aria-label="Increase quantity"
                  >
                    <FiPlus aria-hidden="true" />
                  </button>
                </div>

                {(minimumQuantity > 1 ||
                  hasStockLimit) && (
                  <p className={styles.moq}>
                    {minimumQuantity > 1 &&
                      `Minimum order ${minimumQuantity} pieces`}

                    {minimumQuantity > 1 &&
                      hasStockLimit &&
                      '. '}

                    {hasStockLimit &&
                      `${availableStock} pieces in stock`}
                  </p>
                )}
              </div>

              {/* ADD TO CART + WISHLIST */}

              <div className={styles.actionBar}>
                {notice && (
                  <p
                    className={styles.notice}
                    role="alert"
                  >
                    {notice}
                  </p>
                )}

                <div className={styles.actionRow}>
                  <div className={styles.total}>
                    <span>Total</span>

                    <strong>
                      {formatPrice(
                        finalPrice * quantity
                      )}
                    </strong>
                  </div>

                  {/* WISHLIST BUTTON */}

                  <button
                    type="button"
                    className={`${styles.wishlistButton} ${
                      wishlistActive
                        ? styles.wishlistActive
                        : ''
                    }`}
                    onClick={handleWishlist}
                    aria-label={
                      wishlistActive
                        ? 'Remove from wishlist'
                        : 'Add to wishlist'
                    }
                    aria-pressed={wishlistActive}
                  >
                    <FiHeart
                      aria-hidden="true"
                    />

                    {wishlistActive
                      ? 'Wishlisted'
                      : 'Wishlist'}
                  </button>

                  {/* ADD TO CART BUTTON */}

                  <button
                    type="button"
                    className={styles.addButton}
                    onClick={addToCart}
                    disabled={outOfStock}
                  >
                    {outOfStock ? (
                      'Out of stock'
                    ) : added ? (
                      <>
                        <FiCheck aria-hidden="true" />
                        Added to cart
                      </>
                    ) : (
                      <>
                        <FiShoppingBag aria-hidden="true" />
                        Add to cart
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>
          </div>

          <RelatedProducts slug={product.slug} />
        </div>
      </main>
    </>
  );
}