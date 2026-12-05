import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import { getAuthToken } from './api/client.js';

// LAYOUTS
import AdminLayout from './components/Admin/AdminLayout.jsx';
import CustomerLayout from './components/layout/CustomerHeader/CustomerLayout.jsx';

// CUSTOMER PAGES
import Home from './pages/Home/Home.jsx';
import Shop from './pages/Shop/Shop.jsx';
import ProductDetails from './pages/ProductDetails/ProductDetails.jsx';
import Cart from './pages/Cart/Cart.jsx';
import Checkout from './pages/Checkout/Checkout.jsx';
import Account from './pages/Account/Account.jsx';

// AUTH PAGES
import Login from './pages/Auth/Login.jsx';
import Signup from './pages/Auth/Signup.jsx';
import AdminLogin from './pages/Auth/AdminLogin.jsx';

// ADMIN PAGES
import AdminDashboard from './pages/Admin/AdminDashboard.jsx';
import AdminProducts from './pages/Admin/Products/AdminProducts.jsx';
import AddProduct from './pages/Admin/AddProduct.jsx';

import CategoryManager from './pages/Admin/Categories/CategoryManager.jsx';
import SubcategoryManager from './pages/Admin/Subcategories/SubcategoryManager.jsx';

import AdminOrders from './pages/Admin/Orders/AdminOrders.jsx';
import AdminCustomers from './pages/Admin/Customers/AdminCustomers.jsx';
import AdminSettings from './pages/Admin/Settings/AdminSettings.jsx';

import BannerManager from './pages/Admin/Banners/BannerManager.jsx';
import Wishlist from './pages/Wishlist/Wishlist.jsx';

// CUSTOMER AUTH
function CustomerOnly({ children }) {
  if (!getAuthToken()) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// CUSTOMER GUEST
function GuestOnly({ children }) {
  if (getAuthToken()) {
    return <Navigate to="/account" replace />;
  }

  return children;
}

// ADMIN GUEST
function AdminGuestOnly({ children }) {
  if (getAuthToken()) {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* CUSTOMER WEBSITE */}

        <Route element={<CustomerLayout />}>
          <Route path="/" element={<Home />} />

          <Route path="/shop" element={<Shop />} />

          <Route
            path="/product/:slug"
            element={<ProductDetails />}
          />

          <Route path="/cart" element={<Cart />} />

          <Route path="/checkout" element={<Checkout />} />

          <Route
            path="/account"
            element={
              <CustomerOnly>
                <Account />
              </CustomerOnly>
            }
          />
          <Route path="/wishlist" element={<Wishlist/>} />

          <Route
            path="/login"
            element={
              <GuestOnly>
                <Login />
              </GuestOnly>
            }
          />

          <Route
            path="/signup"
            element={
              <GuestOnly>
                <Signup />
              </GuestOnly>
            }
          />
        </Route>

        {/* ADMIN LOGIN */}

        <Route
          path="/admin/login"
          element={
            <AdminGuestOnly>
              <AdminLogin />
            </AdminGuestOnly>
          }
        />

        {/* ADMIN DASHBOARD LAYOUT */}

        <Route
          path="/admin"
          element={<AdminLayout />}
        >
          <Route
            index
            element={<AdminDashboard />}
          />

          <Route
            path="dashboard"
            element={<Navigate to="/admin" replace />}
          />

          {/* PRODUCTS */}

          <Route
            path="products"
            element={<AdminProducts />}
          />

          <Route
            path="products/add"
            element={<AddProduct />}
          />

          <Route
            path="products/edit/:id"
            element={<AddProduct />}
          />

          {/* ORDERS */}

          <Route
            path="orders"
            element={<AdminOrders />}
          />

          {/* CUSTOMERS */}

          <Route
            path="customers"
            element={<AdminCustomers />}
          />

          {/* CATEGORIES */}

          <Route
            path="categories"
            element={<CategoryManager />}
          />

          <Route
            path="subcategories"
            element={<SubcategoryManager />}
          />

          {/* BANNERS */}

          <Route
            path="banners"
            element={<BannerManager />}
          />

          {/* SETTINGS */}

          <Route
            path="settings"
            element={<AdminSettings />}
          />
        </Route>

        {/* NOT FOUND */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}