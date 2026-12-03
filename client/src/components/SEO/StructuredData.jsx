const SITE_URL = 'https://apnamenswear.shop';

export default function StructuredData() {
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: 'APNA MENS WEAR',
        alternateName: 'APNA Menswear',
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/favicon.png`,
        },
        description:
          "APNA MENS WEAR is an online men's fashion store offering T-shirts, shirts, jeans, trousers, hoodies and co-ord sets.",
      },
      {
        '@type': 'OnlineStore',
        '@id': `${SITE_URL}/#store`,
        name: 'APNA MENS WEAR',
        url: SITE_URL,
        image: `${SITE_URL}/favicon.png`,
        description:
          "Shop men's clothing online at APNA MENS WEAR. Discover stylish T-shirts, shirts, jeans, hoodies and more.",
        currenciesAccepted: 'INR',
        priceRange: '₹₹',
        parentOrganization: {
          '@id': `${SITE_URL}/#organization`,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: 'APNA MENS WEAR',
        publisher: {
          '@id': `${SITE_URL}/#organization`,
        },
        inLanguage: 'en-IN',
      },
    ],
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