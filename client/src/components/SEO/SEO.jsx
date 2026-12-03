import { useEffect } from 'react';

const SITE_NAME = 'APNA MENS WEAR';
const SITE_URL = 'https://apnamenswear.shop';

export default function SEO({
  title,
  description,
  image,
  path = '/',
  noIndex = false,
}) {
  useEffect(() => {
    const pageTitle = title
      ? `${title} | ${SITE_NAME}`
      : `${SITE_NAME} | Premium Men's Fashion`;

    const pageDescription =
      description ||
      "Shop premium men's clothing, T-shirts, shirts, jeans, hoodies and co-ord sets at APNA MENS WEAR.";

    const canonicalUrl = `${SITE_URL}${path}`;

    document.title = pageTitle;

    const setMeta = (attribute, key, content) => {
      let element = document.head.querySelector(
        `meta[${attribute}="${key}"]`
      );

      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }

      element.setAttribute('content', content);
    };

    setMeta('name', 'description', pageDescription);
    setMeta(
      'name',
      'robots',
      noIndex ? 'noindex, nofollow' : 'index, follow'
    );

    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:title', pageTitle);
    setMeta('property', 'og:description', pageDescription);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:site_name', SITE_NAME);

    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', pageTitle);
    setMeta('name', 'twitter:description', pageDescription);

    if (image) {
      setMeta('property', 'og:image', image);
      setMeta('name', 'twitter:image', image);
    }

    let canonical = document.querySelector(
      'link[rel="canonical"]'
    );

    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }

    canonical.href = canonicalUrl;
  }, [title, description, image, path, noIndex]);

  return null;
}