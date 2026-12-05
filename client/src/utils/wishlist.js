const WISHLIST_KEY = 'apna-wishlist';

function readWishlist() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(WISHLIST_KEY) || '[]'
    );

    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function notifyWishlistChange() {
  window.dispatchEvent(
    new CustomEvent('wishlist-updated', {
      detail: {
        wishlist: readWishlist(),
        count: readWishlist().length,
      },
    })
  );
}

export function getWishlist() {
  return readWishlist();
}

export function isWishlisted(productId) {
  return readWishlist().some(
    (item) => String(item._id) === String(productId)
  );
}

export function toggleWishlist(product) {
  if (!product?._id) return false;

  const wishlist = readWishlist();

  const exists = wishlist.some(
    (item) => String(item._id) === String(product._id)
  );

  let updated;

  if (exists) {
    updated = wishlist.filter(
      (item) => String(item._id) !== String(product._id)
    );
  } else {
    updated = [...wishlist, product];
  }

  localStorage.setItem(
    WISHLIST_KEY,
    JSON.stringify(updated)
  );

  notifyWishlistChange();

  return !exists;
}

export function removeFromWishlist(productId) {
  const updated = readWishlist().filter(
    (item) => String(item._id) !== String(productId)
  );

  localStorage.setItem(
    WISHLIST_KEY,
    JSON.stringify(updated)
  );

  notifyWishlistChange();

  return updated;
}

export function clearWishlist() {
  localStorage.setItem(WISHLIST_KEY, JSON.stringify([]));
  notifyWishlistChange();
}

export function getWishlistCount() {
  return readWishlist().length;
}

export function subscribeWishlist(callback) {
  const handler = () => callback(readWishlist());

  window.addEventListener('wishlist-updated', handler);

  return () => {
    window.removeEventListener('wishlist-updated', handler);
  };
}