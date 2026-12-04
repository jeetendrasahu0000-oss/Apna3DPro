import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';

import styles from './Home.module.css';

import SEO from '../../components/SEO/SEO.jsx';
import StructuredData from '../../components/SEO/StructuredData.jsx';

import Scene from '../../components/showcase/Scene.jsx';
import HangerRail from '../../components/showcase/HangerRail.jsx';
import ProductViewer from '../../components/showcase/ProductViewer.jsx';

import CategoryCircles from '../../components/Home/CategoryCircles.jsx';
import BestSellerSection from '../../components/Home/BestSellerSection.jsx';
import FeaturedProducts from '../../components/Home/FeaturedProducts.jsx';
import NewArrivals from '../../components/Home/NewArrivals.jsx';

import { FiArrowUpRight } from 'react-icons/fi';



import PromotionalBanners from '../../components/PromotionalBanners/PromotionalBanners.jsx';

import { products } from '../../data/products.js';
import { DEFAULT_CAPTION } from '../../config.js';

import AnnouncementBar from '../../components/layout/AnnouncementBar/AnnouncementBar.jsx';
import FabricBanner from '../../components/FabricBanner/FabricBanner.jsx';

export default function Home() {
  const [hovered, setHovered] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(null);

  const caption = hovered ? hovered.name : DEFAULT_CAPTION;

  const handleSelect = useCallback((product) => {
    const index = products.findIndex(
      (item) => item.id === product.id
    );

    if (index === -1) return;

    setHovered(null);
    setSelectedIndex(index);
  }, []);

  const handleClose = useCallback(() => {
    setSelectedIndex(null);
  }, []);

  return (
    <>
      {/* HOMEPAGE SEO */}
      <SEO
        title="Men's Clothing Store & Premium Fashion Online"
        description="Shop premium men's fashion at APNA MENS WEAR. Explore oversized T-shirts, shirts, jeans, cargo pants, joggers, hoodies and co-ord sets. Discover stylish men's clothing online in India."
        path="/"
      />

      {/* ORGANIZATION + WEBSITE STRUCTURED DATA */}
      <StructuredData />

      <main className={styles.page}>

        {/* EXISTING 3D SHOWCASE */}

        <section className={styles.hero}>
          <Scene />

          <HangerRail
            products={products}
            onHover={setHovered}
            onSelect={handleSelect}
          />

          <div className={styles.caption}>
            <h1 className={styles.title} key={caption}>
              {caption}
            </h1>

          <Link className={styles.shopAll} to="/shop">
  SHOP ALL
  <FiArrowUpRight
    className={styles.shopIcon}
    aria-hidden="true"
  />
</Link>
          </div>
        </section>

        {/* 3D PRODUCT VIEWER */}

        {selectedIndex !== null && (
          <ProductViewer
            products={products}
            startIndex={selectedIndex}
            onClose={handleClose}
          />
        )}

        {/* ANNOUNCEMENT BAR */}

        <AnnouncementBar />

        {/* HOMEPAGE SECTIONS */}

        <div className={styles.homeSections}>

          {/* CATEGORIES */}

          <CategoryCircles />

          {/* BEST SELLERS */}

          <BestSellerSection />

          {/* DYNAMIC ADMIN PROMOTIONAL BANNERS */}

          <PromotionalBanners />

          {/* FEATURED PRODUCTS */}

          <FeaturedProducts />

          {/* NEW ARRIVALS */}

          <NewArrivals />
          <FabricBanner/>

        </div>
      </main>
    </>
  );
}