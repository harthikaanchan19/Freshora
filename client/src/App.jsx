import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CustomerAuthProvider, useCustomerAuth } from './context/CustomerAuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { LoadingSpinner } from './components/UI';

import AdminLayout from './layouts/AdminLayout';
import StorefrontLayout from './layouts/StorefrontLayout';

// Admin Pages
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ProductsPage from './pages/ProductsPage';
import CategoriesPage from './pages/CategoriesPage';
import IngredientsPage from './pages/IngredientsPage';
import SuppliersPage from './pages/SuppliersPage';
import InventoryPage from './pages/InventoryPage';
import PromotionsPage from './pages/PromotionsPage';
import CouponsPage from './pages/CouponsPage';
import TaxesPage from './pages/TaxesPage';
import OrdersPage from './pages/OrdersPage';
import ShipmentTrackingPage from './pages/ShipmentTrackingPage';
import PaymentsPage from './pages/PaymentsPage';
import CustomersPage from './pages/CustomersPage';
import ContentPage from './pages/ContentPage';
import ShippingPage from './pages/ShippingPage';
import SettingsPage from './pages/SettingsPage';
import NotificationsPage from './pages/NotificationsPage';
import AuditLogsPage from './pages/AuditLogsPage';

// Storefront Pages
import HomePage from './pages/storefront/HomePage';
import ShopPage from './pages/storefront/ShopPage';
import ProductDetailPage from './pages/storefront/ProductDetailPage';
import WishlistPage from './pages/storefront/WishlistPage';
import CartPage from './pages/storefront/CartPage';
import CheckoutPage from './pages/storefront/CheckoutPage';
import CustomerOrderDetailPage from './pages/storefront/CustomerOrderDetailPage';
import OrderConfirmationPage from './pages/storefront/OrderConfirmationPage';
import CustomerAccountPage from './pages/storefront/CustomerAccountPage';
import {
  CustomerLoginPage,
  CustomerRegisterPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from './pages/storefront/CustomerAuthPages';
import {
  AboutPage,
  BenefitsPage,
  ContactPage,
  FaqPage,
  PolicyPage,
} from './pages/storefront/SupportingPages';

function ProtectedAdminRoute({ children }) {
  const { admin, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-warm-cream">
        <LoadingSpinner label="Verifying admin session..." />
      </div>
    );
  }
  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }
  return children;
}

function AdminLoginGuard() {
  const { admin, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-warm-cream">
        <LoadingSpinner label="Checking session..." />
      </div>
    );
  }
  if (admin) {
    return <Navigate to="/admin" replace />;
  }
  return <LoginPage />;
}

function ProtectedCustomerRoute({ children }) {
  const { isAuthenticated, loading } = useCustomerAuth();
  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <LoadingSpinner label="Loading account..." />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CustomerAuthProvider>
          <CartProvider>
            <WishlistProvider>
              <BrowserRouter>
                <Routes>
                  {/* Customer Storefront Routes */}
                  <Route path="/" element={<StorefrontLayout />}>
                    <Route index element={<HomePage />} />
                    <Route path="shop" element={<ShopPage />} />
                    <Route path="product/:slug" element={<ProductDetailPage />} />
                    <Route path="wishlist" element={<WishlistPage />} />
                    <Route path="cart" element={<CartPage />} />
                    <Route path="checkout" element={<CheckoutPage />} />
                    <Route path="login" element={<CustomerLoginPage />} />
                    <Route path="register" element={<CustomerRegisterPage />} />
                    <Route path="forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="reset-password" element={<ResetPasswordPage />} />
                    <Route
                      path="account"
                      element={
                        <ProtectedCustomerRoute>
                          <CustomerAccountPage />
                        </ProtectedCustomerRoute>
                      }
                    />
                    <Route
                      path="account/orders/:id"
                      element={
                        <ProtectedCustomerRoute>
                          <CustomerOrderDetailPage />
                        </ProtectedCustomerRoute>
                      }
                    />
                    <Route
                      path="order-confirmation/:id"
                      element={
                        <ProtectedCustomerRoute>
                          <OrderConfirmationPage />
                        </ProtectedCustomerRoute>
                      }
                    />
                    <Route path="about" element={<AboutPage />} />
                    <Route path="benefits" element={<BenefitsPage />} />
                    <Route path="contact" element={<ContactPage />} />
                    <Route path="faq" element={<FaqPage />} />
                    <Route path="policies/shipping" element={<PolicyPage title="Shipping Policy" />} />
                    <Route path="policies/refund" element={<PolicyPage title="Cancellation & Refund Policy" />} />
                    <Route path="policies/privacy" element={<PolicyPage title="Privacy Policy" />} />
                    <Route path="policies/terms" element={<PolicyPage title="Terms & Conditions" />} />
                  </Route>

                  {/* Admin Panel Routes */}
                  <Route path="/admin/login" element={<AdminLoginGuard />} />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedAdminRoute>
                        <AdminLayout />
                      </ProtectedAdminRoute>
                    }
                  >
                    <Route index element={<DashboardPage />} />
                    <Route path="products" element={<ProductsPage />} />
                    <Route path="categories" element={<CategoriesPage />} />
                    <Route path="ingredients" element={<IngredientsPage />} />
                    <Route path="suppliers" element={<SuppliersPage />} />
                    <Route path="inventory" element={<InventoryPage />} />
                    <Route path="promotions" element={<PromotionsPage />} />
                    <Route path="coupons" element={<CouponsPage />} />
                    <Route path="taxes" element={<TaxesPage />} />
                    <Route path="orders" element={<OrdersPage />} />
                    <Route path="orders/:id" element={<OrdersPage />} />
                    <Route path="shipments" element={<ShipmentTrackingPage />} />
                    <Route path="shipments/:orderId" element={<ShipmentTrackingPage />} />
                    <Route path="payments" element={<PaymentsPage />} />
                    <Route path="customers" element={<CustomersPage />} />
                    <Route path="content" element={<ContentPage />} />
                    <Route path="shipping" element={<ShippingPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="audit-logs" element={<AuditLogsPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </BrowserRouter>
            </WishlistProvider>
          </CartProvider>
        </CustomerAuthProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
