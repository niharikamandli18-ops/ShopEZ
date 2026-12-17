import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout';
import ProtectedRoute from '../components/ProtectedRoute';

// Auth
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '../pages/auth/ResetPasswordPage';

// Customer
import HomePage from '../pages/customer/HomePage';
import ProductsPage from '../pages/customer/ProductsPage';
import ProductDetailPage from '../pages/customer/ProductDetailPage';
import CartPage from '../pages/customer/CartPage';
import WishlistPage from '../pages/customer/WishlistPage';
import CheckoutPage from '../pages/customer/CheckoutPage';
import OrdersPage from '../pages/customer/OrdersPage';
import OrderDetailPage from '../pages/customer/OrderDetailPage';
import ProfilePage from '../pages/customer/ProfilePage';

// Seller
import SellerDashboard from '../pages/seller/SellerDashboard';
import SellerProductsPage from '../pages/seller/SellerProductsPage';
import SellerInventoryPage from '../pages/seller/SellerInventoryPage';
import SellerOrdersPage from '../pages/seller/SellerOrdersPage';
import SellerEarningsPage from '../pages/seller/SellerEarningsPage';
import SellerProfilePage from '../pages/seller/SellerProfilePage';

// Admin
import AdminDashboard from '../pages/admin/AdminDashboard';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import AdminCatalogPage from '../pages/admin/AdminCatalogPage';
import AdminOrdersPage from '../pages/admin/AdminOrdersPage';
import AdminInventoryPage from '../pages/admin/AdminInventoryPage';
import AdminFinancePage from '../pages/admin/AdminFinancePage';
import AdminPlatformPage from '../pages/admin/AdminPlatformPage';
import AdminReportsPage from '../pages/admin/AdminReportsPage';

// Delivery
import DeliveryDashboard from '../pages/delivery/DeliveryDashboard';
import DeliveryAssignmentsPage from '../pages/delivery/DeliveryAssignmentsPage';

const AppRoutes = () => (
  <Routes>
    {/* Public Storefront & Auth */}
    <Route
      path="/"
      element={
        <MainLayout>
          <HomePage />
        </MainLayout>
      }
    />
    <Route
      path="/products"
      element={
        <MainLayout>
          <ProductsPage />
        </MainLayout>
      }
    />
    <Route
      path="/products/:id"
      element={
        <MainLayout>
          <ProductDetailPage />
        </MainLayout>
      }
    />
    <Route
      path="/login"
      element={
        <MainLayout>
          <LoginPage />
        </MainLayout>
      }
    />
    <Route
      path="/register"
      element={
        <MainLayout>
          <RegisterPage />
        </MainLayout>
      }
    />
    <Route
      path="/forgot-password"
      element={
        <MainLayout>
          <ForgotPasswordPage />
        </MainLayout>
      }
    />
    <Route
      path="/reset-password/:token"
      element={
        <MainLayout>
          <ResetPasswordPage />
        </MainLayout>
      }
    />

    {/* Customer Protected Routes */}
    <Route
      path="/cart"
      element={
        <ProtectedRoute allowedRoles={['customer']}>
          <MainLayout>
            <CartPage />
          </MainLayout>
        </ProtectedRoute>
      }
    />
    <Route
      path="/wishlist"
      element={
        <ProtectedRoute allowedRoles={['customer']}>
          <MainLayout>
            <WishlistPage />
          </MainLayout>
        </ProtectedRoute>
      }
    />
    <Route
      path="/checkout"
      element={
        <ProtectedRoute allowedRoles={['customer']}>
          <MainLayout>
            <CheckoutPage />
          </MainLayout>
        </ProtectedRoute>
      }
    />
    <Route
      path="/orders"
      element={
        <ProtectedRoute allowedRoles={['customer']}>
          <MainLayout>
            <OrdersPage />
          </MainLayout>
        </ProtectedRoute>
      }
    />
    <Route
      path="/orders/:id"
      element={
        <ProtectedRoute allowedRoles={['customer', 'admin']}>
          <MainLayout>
            <OrderDetailPage />
          </MainLayout>
        </ProtectedRoute>
      }
    />
    <Route
      path="/profile"
      element={
        <ProtectedRoute allowedRoles={['customer']}>
          <MainLayout>
            <ProfilePage />
          </MainLayout>
        </ProtectedRoute>
      }
    />

    {/* Seller Protected Routes */}
    <Route
      path="/seller/dashboard"
      element={
        <ProtectedRoute allowedRoles={['seller']}>
          <SellerDashboard />
        </ProtectedRoute>
      }
    />
    <Route
      path="/seller/products"
      element={
        <ProtectedRoute allowedRoles={['seller']}>
          <SellerProductsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/seller/inventory"
      element={
        <ProtectedRoute allowedRoles={['seller']}>
          <SellerInventoryPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/seller/orders"
      element={
        <ProtectedRoute allowedRoles={['seller']}>
          <SellerOrdersPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/seller/earnings"
      element={
        <ProtectedRoute allowedRoles={['seller']}>
          <SellerEarningsPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/seller/profile"
      element={
        <ProtectedRoute allowedRoles={['seller']}>
          <SellerProfilePage />
        </ProtectedRoute>
      }
    />

    {/* Admin Protected Routes */}
    <Route
      path="/admin/dashboard"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminDashboard />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/users"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminUsersPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/sellers"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminUsersPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/catalog"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminCatalogPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/orders"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminOrdersPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/inventory"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminInventoryPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/finance"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminFinancePage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/platform"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminPlatformPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/reports"
      element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AdminReportsPage />
        </ProtectedRoute>
      }
    />

    {/* Delivery Partner Protected Routes */}
    <Route
      path="/delivery/dashboard"
      element={
        <ProtectedRoute allowedRoles={['delivery']}>
          <DeliveryDashboard />
        </ProtectedRoute>
      }
    />
    <Route
      path="/delivery/assignments"
      element={
        <ProtectedRoute allowedRoles={['delivery']}>
          <DeliveryAssignmentsPage />
        </ProtectedRoute>
      }
    />

    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export default AppRoutes;
