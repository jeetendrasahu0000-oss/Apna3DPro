import { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Users,
  Layers,
  Image,
  Settings,
  ChevronDown,
  X,
  MessageSquare,
} from 'lucide-react';

import styles from './AdminSidebar.module.css';

const menuItems = [
  {
    label: 'DASHBOARD',
    path: '/admin',
    icon: LayoutDashboard,
    color: 'purple',
    end: true,
  },
  {
    label: 'PRODUCTS',
    path: '/admin/products',
    icon: Package,
    color: 'blue',
  },
  {
    label: 'ORDERS',
    path: '/admin/orders',
    icon: ShoppingCart,
    color: 'green',
  },
  {
    label: 'CUSTOMER',
    path: '/admin/customers',
    icon: Users,
    color: 'pink',
  },
  {
    label: 'CATEGORY',
    path: '/admin/categories',
    icon: Layers,
    color: 'orange',
    children: [
      {
        label: 'Subcategory',
        path: '/admin/subcategories',
      },
    ],
  },
  {
    label: 'BANNER',
    path: '/admin/banners',
    icon: Image,
    color: 'cyan',
  },

  // CONTACT MESSAGES
  {
    label: 'CONTACT MESSAGES',
    path: '/admin/contacts',
    icon: MessageSquare,
    color: 'blue',
  },

  {
    label: 'SETTINGS',
    path: '/admin/settings',
    icon: Settings,
    color: 'slate',
  },
];

export default function AdminSidebar({
  isOpen = false,
  onClose = () => {},
  onLogout,
}) {
  const location = useLocation();

  const [categoryOpen, setCategoryOpen] = useState(
    location.pathname.startsWith('/admin/categories') ||
    location.pathname.startsWith('/admin/subcategories')
  );

  const isActive = (item) => {
    if (item.path === '/admin') {
      return location.pathname === '/admin';
    }

    return (
      location.pathname === item.path ||
      location.pathname.startsWith(`${item.path}/`)
    );
  };

  const handleCategory = () => {
    setCategoryOpen((previous) => !previous);
  };

  return (
    <aside
      className={[
        styles.sidebar,
        isOpen ? styles.sidebarOpen : '',
      ].join(' ')}
    >
      {/* BRAND */}

      <div className={styles.brandArea}>
        <div className={styles.brand}>
          <span className={styles.brandLogo}>A</span>

          <span className={styles.brandName}>
            APNA
            <small>MENS WEAR</small>
          </span>
        </div>

        <button
          type="button"
          className={styles.mobileClose}
          onClick={onClose}
          aria-label="Close sidebar"
        >
          <X size={20} />
        </button>
      </div>

      {/* NAVIGATION */}

      <nav className={styles.navigation}>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);

          if (item.children) {
            return (
              <div className={styles.menuGroup} key={item.path}>
                <button
                  type="button"
                  onClick={handleCategory}
                  className={[
                    styles.menuItem,
                    active ||
                    location.pathname.startsWith('/admin/subcategories')
                      ? styles.activeItem
                      : '',
                  ].join(' ')}
                >
                  <span
                    className={[
                      styles.menuIcon,
                      styles[item.color],
                    ].join(' ')}
                  >
                    <Icon size={19} />
                  </span>

                  <span className={styles.menuLabel}>
                    {item.label}
                  </span>

                  <ChevronDown
                    size={16}
                    className={[
                      styles.categoryArrow,
                      categoryOpen ? styles.arrowOpen : '',
                    ].join(' ')}
                  />
                </button>

                {categoryOpen && (
                  <div className={styles.submenu}>
                    <NavLink
                      to={item.path}
                      end
                      onClick={onClose}
                      className={({ isActive: linkActive }) =>
                        [
                          styles.submenuItem,
                          linkActive ? styles.submenuActive : '',
                        ].join(' ')
                      }
                    >
                      Categories
                    </NavLink>

                    {item.children.map((child) => (
                      <NavLink
                        key={child.path}
                        to={child.path}
                        onClick={onClose}
                        className={({ isActive: linkActive }) =>
                          [
                            styles.submenuItem,
                            linkActive ? styles.submenuActive : '',
                          ].join(' ')
                        }
                      >
                        {child.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.end}
              onClick={onClose}
              className={[
                styles.menuItem,
                active ? styles.activeItem : '',
              ].join(' ')}
            >
              <span
                className={[
                  styles.menuIcon,
                  styles[item.color],
                ].join(' ')}
              >
                <Icon size={19} />
              </span>

              <span className={styles.menuLabel}>
                {item.label}
              </span>

              {active && (
                <span className={styles.activeDot} />
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* LOGOUT */}

      {onLogout && (
        <div className={styles.sidebarBottom}>
          <button
            type="button"
            className={styles.logoutButton}
            onClick={onLogout}
          >
            <span className={styles.logoutIcon}>↪</span>
            <span>LOG OUT</span>
          </button>
        </div>
      )}
    </aside>
  );
}