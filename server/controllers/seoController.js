import Product from '../models/Product.js';

const SITE_URL = 'https://apnamenswear.shop';

export const getSitemap = async (req, res) => {
  try {
    const products = await Product.find({
      source: 'admin',
      status: 'published',
      isActive: true,
      slug: { $exists: true, $ne: '' },
    })
      .select('slug updatedAt createdAt')
      .sort({ updatedAt: -1 })
      .lean();

    const staticPages = [
      {
        url: `${SITE_URL}/`,
        priority: '1.0',
        changefreq: 'daily',
      },
      {
        url: `${SITE_URL}/shop`,
        priority: '0.9',
        changefreq: 'daily',
      },
    ];

    const productPages = products.map((product) => ({
      url: `${SITE_URL}/product/${encodeURIComponent(product.slug)}`,
      lastmod: product.updatedAt || product.createdAt,
      priority: '0.8',
      changefreq: 'weekly',
    }));

    const allPages = [...staticPages, ...productPages];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allPages
  .map(
    (page) => `
  <url>
    <loc>${escapeXml(page.url)}</loc>
    ${page.lastmod ? `<lastmod>${new Date(page.lastmod).toISOString()}</lastmod>` : ''}
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`
  )
  .join('')}
</urlset>`;

    res.set({
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    });

    return res.status(200).send(xml);
  } catch (error) {
    console.error('Sitemap generation error:', error);

    return res.status(500).send('Unable to generate sitemap.');
  }
};

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (character) => {
    const entities = {
      '<': '&lt;',
      '>': '&gt;',
      '&': '&amp;',
      "'": '&apos;',
      '"': '&quot;',
    };

    return entities[character];
  });
}