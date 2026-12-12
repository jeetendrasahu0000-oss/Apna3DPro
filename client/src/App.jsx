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
import Wishlist from './pages/Wishlist/Wishlist.jsx';
import Contact from './pages/Contact/Contact.jsx';
import SearchResults from './pages/SearchResults/SearchResults.jsx';
import MyOrders from './pages/MyOrders/MyOrders.jsx';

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
import AdminContacts from './pages/Admin/Contacts/AdminContacts.jsx';

// POLICY PAGES
import PrivacyPolicy from './pages/PrivacyPolicy.jsx';
import TermsConditions from './pages/TermsConditions.jsx';
import ReturnPolicy from './pages/ReturnPolicy.jsx';
import ShippingPolicy from './pages/ShippingPolicy.jsx';

// ---------------------------------------------
// CUSTOMER AUTH
// ---------------------------------------------

function CustomerOnly({ children }) {
  if (!getAuthToken()) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

// ---------------------------------------------
// CUSTOMER GUEST
// ---------------------------------------------

function GuestOnly({ children }) {
  if (getAuthToken()) {
    return <Navigate to="/account" replace />;
  }

  return children;
}

// ---------------------------------------------
// ADMIN GUEST
// ---------------------------------------------

function AdminGuestOnly({ children }) {
  if (getAuthToken()) {
    return <Navigate to="/admin" replace />;
  }

  return children;
}

// ---------------------------------------------
// MAIN APP
// ---------------------------------------------

export default function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* CUSTOMER WEBSITE */}
        <Route element={<CustomerLayout />}>

          <Route
            path="/"
            element={<Home />}
          />

          <Route
            path="/shop"
            element={<Shop />}
          />

          {/* MY ORDERS - GUEST + LOGGED IN */}
          <Route
            path="/my-orders"
            element={<MyOrders />}
          />

          {/* SEARCH RESULTS */}
          <Route
            path="/search"
            element={<SearchResults />}
          />

          {/* PRODUCT DETAILS */}
          <Route
            path="/product/:slug"
            element={<ProductDetails />}
          />

          {/* CART */}
          <Route
            path="/cart"
            element={<Cart />}
          />

          {/* CHECKOUT */}
          <Route
            path="/checkout"
            element={<Checkout />}
          />

          {/* CUSTOMER ACCOUNT - LOGIN REQUIRED */}
          <Route
            path="/account"
            element={
              <CustomerOnly>
                <Account />
              </CustomerOnly>
            }
          />

          {/* WISHLIST */}
          <Route
            path="/wishlist"
            element={<Wishlist />}
          />

          {/* CONTACT */}
          <Route
            path="/contact"
            element={<Contact />}
          />

          {/* LOGIN */}
          <Route
            path="/login"
            element={
              <GuestOnly>
                <Login />
              </GuestOnly>
            }
          />

          {/* SIGNUP */}
          <Route
            path="/signup"
            element={
              <GuestOnly>
                <Signup />
              </GuestOnly>
            }
          />

          {/* POLICY PAGES */}
          <Route
            path="/privacy-policy"
            element={<PrivacyPolicy />}
          />

          <Route
            path="/terms-and-conditions"
            element={<TermsConditions />}
          />

          <Route
            path="/return-policy"
            element={<ReturnPolicy />}
          />

          <Route
            path="/shipping-policy"
            element={<ShippingPolicy />}
          />

        </Route>

        {/* ---------------------------------- */}
        {/* ADMIN LOGIN */}
        {/* ---------------------------------- */}

        <Route
          path="/admin/login"
          element={
            <AdminGuestOnly>
              <AdminLogin />
            </AdminGuestOnly>
          }
        />

        {/* ---------------------------------- */}
        {/* ADMIN DASHBOARD */}
        {/* ---------------------------------- */}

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
            element={
              <Navigate to="/admin" replace />
            }
          />

          {/* ADMIN CONTACTS */}
          <Route
            path="contacts"
            element={<AdminContacts />}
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

          {/* SUBCATEGORIES */}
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

        {/* ---------------------------------- */}
        {/* NOT FOUND */}
        {/* ---------------------------------- */}

        <Route
          path="*"
          element={
            <Navigate to="/" replace />
          }
        />

      </Routes>
    </BrowserRouter>
  );
}