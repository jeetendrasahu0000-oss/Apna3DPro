import { useEffect, useState } from 'react';
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';

import {
  Search,
  Store,
  ChevronDown,
  Menu,
  X,
  LogOut,
  UserRound,
  Bell,
  Command,
} from 'lucide-react';

import AdminSidebar from '../Admin/AdminSidebar.jsx';

import {
  clearAuthSession,
  getSavedUser,
} from '../../api/client.js';

import styles from './AdminLayout.module.css';

const pageTitles = [
  {
    path: '/admin',
    title: 'Dashboard',
    subtitle: 'Here is what is happening with your store today.',
  },
  {
    path: '/admin/products/add',
    title: 'Add Product',
    subtitle: 'Create a new product listing for your store.',
  },
  {
    path: '/admin/products',
    title: 'Products',
    subtitle: 'Manage your product catalogue and inventory.',
  },
  {
    path: '/admin/orders',
    title: 'Orders',
    subtitle: 'Manage and track customer orders.',
  },
  {
    path: '/admin/customers',
    title: 'Customers',
    subtitle: 'View and manage your customers.',
  },
  {
    path: '/admin/categories',
    title: 'Categories',
    subtitle: 'Organise your store categories.',
  },
  {
    path: '/admin/subcategories',
    title: 'Subcategories',
    subtitle: 'Manage your product subcategories.',
  },
  {
    path: '/admin/banners',
    title: 'Banners',
    subtitle: 'Manage your promotional banners.',
  },
  {
    path: '/admin/settings',
    title: 'Settings',
    subtitle: 'Manage your store settings.',
  },
];

function getPageDetails(pathname) {
  const exactMatch = pageTitles.find(
    (item) => item.path === pathname
  );

  if (exactMatch) return exactMatch;

  if (pathname.startsWith('/admin/products/edit/')) {
    return {
      title: 'Edit Product',
      subtitle: 'Update your product information.',
    };
  }

  if (pathname.startsWith('/admin/products/')) {
    return {
      title: 'Product Details',
      subtitle: 'Manage product information.',
    };
  }

  return {
    title: 'Admin Panel',
    subtitle: 'APNA MENS WEAR store management.',
  };
}

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';

  return 'Good Evening';
}

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);

  const user = getSavedUser?.() || {};

  const adminName =
    user.name ||
    user.fullName ||
    user.phone ||
    'Administrator';

  const initial = adminName.charAt(0).toUpperCase();

  const page = getPageDetails(location.pathname);

  const currentDate = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  useEffect(() => {
    setSidebarOpen(false);
    setProfileOpen(false);

    const content = document.getElementById(
      'admin-page-content'
    );

    content?.scrollTo({
      top: 0,
      behavior: 'auto',
    });
  }, [location.pathname]);

  useEffect(() => {
    document.body.classList.add('admin-layout-active');

    return () => {
      document.body.classList.remove('admin-layout-active');
    };
  }, []);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        setProfileOpen(false);
      }
    };

    window.addEventListener('keydown', closeOnEscape);

    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    navigate('/admin/login', { replace: true });
  };

  const handleSearch = (event) => {
    event.preventDefault();

    const query = searchValue.trim();

    if (!query) return;

    navigate(
      `/admin/products?search=${encodeURIComponent(query)}`
    );

    setSearchValue('');
  };

  return (
    <div className={styles.adminLayout}>
      <AdminSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      {sidebarOpen && (
        <button
          type="button"
          className={styles.mobileOverlay}
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <div className={styles.rightPanel}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <button
              type="button"
              className={styles.menuButton}
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div className={styles.headingContent}>
              <div className={styles.breadcrumb}>
                <span>APNA MENS WEAR</span>
                <span className={styles.breadcrumbDivider}>/</span>
                <span>ADMIN</span>
              </div>

              <h1>{page.title}</h1>
            </div>
          </div>

          <div className={styles.headerRight}>
            <form
              className={styles.searchBox}
              onSubmit={handleSearch}
            >
              <Search size={17} />

              <input
                type="search"
                placeholder="Search products..."
                value={searchValue}
                onChange={(event) =>
                  setSearchValue(event.target.value)
                }
                aria-label="Search products"
              />

              {searchValue && (
                <button
                  type="button"
                  className={styles.clearSearch}
                  onClick={() => setSearchValue('')}
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}

              {!searchValue && (
                <span className={styles.searchShortcut}>
                  <Command size={12} />
                  K
                </span>
              )}
            </form>

            <div className={styles.dateBadge}>
              {currentDate}
            </div>

            <button
              type="button"
              className={styles.notificationButton}
              aria-label="Notifications"
              title="Notifications"
            >
              <Bell size={19} />
              <span className={styles.notificationDot} />
            </button>

            <Link
              to="/"
              className={styles.visitStore}
              title="Visit customer website"
            >
              <Store size={17} />
              <span>Visit Store</span>
            </Link>

            <div className={styles.profileWrapper}>
              <button
                type="button"
                className={styles.profileButton}
                onClick={() =>
                  setProfileOpen((value) => !value)
                }
                aria-expanded={profileOpen}
              >
                <span className={styles.avatar}>
                  {initial}
                </span>

                <span className={styles.profileName}>
                  <strong>{adminName}</strong>
                  <small>Administrator</small>
                </span>

                <ChevronDown
                  size={15}
                  className={profileOpen ? styles.rotated : ''}
                />
              </button>

              {profileOpen && (
                <>
                  <button
                    type="button"
                    className={styles.dropdownBackdrop}
                    onClick={() => setProfileOpen(false)}
                    aria-label="Close profile menu"
                  />

                  <div className={styles.profileDropdown}>
                    <div className={styles.dropdownUser}>
                      <span className={styles.dropdownAvatar}>
                        {initial}
                      </span>

                      <div>
                        <strong>{adminName}</strong>
                        <small>Store Administrator</small>
                      </div>
                    </div>

                    <div className={styles.dropdownDivider} />

                    <Link
                      to="/admin/settings"
                      onClick={() => setProfileOpen(false)}
                    >
                      <UserRound size={16} />
                      Account Settings
                    </Link>

                    <button
                      type="button"
                      className={styles.logoutButton}
                      onClick={handleLogout}
                    >
                      <LogOut size={16} />
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main
          id="admin-page-content"
          className={styles.pageContent}
        >
          <div className={styles.pageContainer}>
            <div className={styles.welcomeBar}>
              <div>
                <span className={styles.welcomeEyebrow}>
                  STORE OVERVIEW
                </span>

                <h2>
                  {getGreeting()}, {adminName.split(' ')[0]}!
                </h2>

                <p>{page.subtitle}</p>
              </div>

              <div className={styles.welcomeDate}>
                <span className={styles.liveDot} />
                Store management active
              </div>
            </div>

            <Outlet />
          </div>

          <footer className={styles.footer}>
            <span>
              © {new Date().getFullYear()} APNA MENS WEAR
            </span>

            <span>
              Crafted for better store management
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}