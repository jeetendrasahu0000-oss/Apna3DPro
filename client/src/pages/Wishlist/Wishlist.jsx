import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import {
  FiHeart,
  FiShoppingBag,
  FiTrash2,
  FiArrowRight,
} from 'react-icons/fi';

import {
  getWishlist,
  removeFromWishlist,
  subscribeWishlist,
} from '../../utils/wishlist.js';

import styles from './Wishlist.module.css';

function getImage(product) {
  const primary = product?.primaryImage;

  if (typeof primary === 'string') return primary;
  if (primary?.url) return primary.url;

  const images = Array.isArray(product?.images)
    ? product.images
    : [];

  const firstImage =
    images.find((image) => image?.isPrimary) ||
    images[0];

  if (typeof firstImage === 'string') return firstImage;
  if (firstImage?.url) return firstImage.url;

  const colorImage = product?.colors?.[0]?.images?.front;

  if (typeof colorImage === 'string') return colorImage;
  if (colorImage?.url) return colorImage.url;

  return product?.image || product?.sideImage || '';
}

function getPrice(product) {
  return Number(
    product?.discountPrice ||
    product?.pricePerPiece ||
    product?.price ||
    0
  );
}

export default function Wishlist() {
  const [products, setProducts] = useState(() => getWishlist());

  useEffect(() => {
    return subscribeWishlist(setProducts);
  }, []);

  const handleRemove = (productId) => {
    const updated = removeFromWishlist(productId);
    setProducts(updated);
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>

        {/* HEADER */}
        <header className={styles.header}>
          <div className={styles.heartIcon}>
            <FiHeart />
          </div>

          <h1>My Wishlist</h1>

          <p>
            Your favourite styles, all in one place.
          </p>

          <span className={styles.count}>
            {products.length} {products.length === 1 ? 'Item' : 'Items'}
          </span>
        </header>

        {/* EMPTY WISHLIST */}
        {products.length === 0 ? (
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>
              <FiHeart />
            </div>

            <h2>Your Wishlist is Empty</h2>

            <p>
              You haven't saved any products yet.
              Explore our collection and save your favourites.
            </p>

            <Link to="/shop" className={styles.shopButton}>
              <FiShoppingBag />
              Explore Collection
              <FiArrowRight />
            </Link>
          </div>
        ) : (

          /* PRODUCT GRID */
          <div className={styles.grid}>
            {products.map((product) => {
              const image = getImage(product);
              const price = getPrice(product);

              const productPath = product.slug
                ? `/product/${product.slug}`
                : `/product/${product._id}`;

              return (
                <article
                  className={styles.card}
                  key={product._id}
                >
                  {/* IMAGE */}
                  <div className={styles.imageWrap}>
                    <Link to={productPath}>
                      {image ? (
                        <img
                          src={image}
                          alt={product.title || product.name || 'Product'}
                          loading="lazy"
                        />
                      ) : (
                        <div className={styles.noImage}>
                          No Image
                        </div>
                      )}
                    </Link>

                    <button
                      type="button"
                      className={styles.removeButton}
                      onClick={() => handleRemove(product._id)}
                      aria-label="Remove from wishlist"
                    >
                      <FiTrash2 />
                    </button>
                  </div>

                  {/* DETAILS */}
                  <div className={styles.details}>
                    <Link
                      to={productPath}
                      className={styles.productName}
                    >
                      {product.title || product.name || 'Product'}
                    </Link>

                    <div className={styles.price}>
                      ₹{price.toLocaleString('en-IN')}
                    </div>

                    <Link
                      to={productPath}
                      className={styles.viewButton}
                    >
                      View Product
                      <FiArrowRight />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}

      </div>
    </main>
  );
}