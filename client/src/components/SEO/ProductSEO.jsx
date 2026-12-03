const SITE_URL = 'https://apnamenswear.shop';

export default function ProductSEO({ product }) {
  if (!product) return null;

  const name = product.name || product.title || 'Men Fashion Product';

  const slug = product.slug || '';

  const description =
    product.seo?.description ||
    product.description ||
    `Shop ${name} online at APNA MENS WEAR. Discover premium men's fashion.`;

  const regularPrice = Number(
    product.pricePerPiece ?? product.price ?? 0
  );

  const discountPrice = Number(product.discountPrice || 0);

  const price =
    discountPrice > 0 && discountPrice < regularPrice
      ? discountPrice
      : regularPrice;

  const image =
    product.primaryImage?.url ||
    (typeof product.primaryImage === 'string'
      ? product.primaryImage
      : '') ||
    product.images?.find((item) => item?.isPrimary)?.url ||
    product.images?.find((item) => item?.url)?.url ||
    product.image ||
    '';

  const imageUrl = image
    ? image.startsWith('http')
      ? image
      : `${SITE_URL}${image.startsWith('/') ? '' : '/'}${image}`
    : undefined;

  const isAvailable =
    product.status === 'published' &&
    product.isActive !== false &&
    Number(product.stock || 0) > 0;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name,
    description,
    sku: String(product.sku || product._id || slug),
    brand: {
      '@type': 'Brand',
      name: product.brand || 'APNA MENS WEAR',
    },
    category: product.category || product.type || "Men's Clothing",
    ...(imageUrl ? { image: [imageUrl] } : {}),
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/product/${slug}`,
      priceCurrency: 'INR',
      price: price.toFixed(2),
      availability: isAvailable
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: 'APNA MENS WEAR',
      },
    },
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(schema),
      }}
    />
  );
}