import { Outlet, useLocation } from 'react-router-dom';
import { useEffect } from 'react';

import styles from './CustomerLayout.module.css';

import Footer from '../Footer/Footer.jsx';
import FloatingNav from '../FloatingNav/FloatingNav.jsx';

export default function CustomerLayout() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: 'instant',
    });
  }, [location.pathname]);

  return (
    <div className={styles.layout}>
      <FloatingNav/>

      <main className={styles.main}>
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}