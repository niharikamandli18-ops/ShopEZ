import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export const adminNavItems = [
  { to: '/admin/dashboard', label: 'Overview', icon: 'bi-speedometer2', end: true },
  { to: '/admin/users', label: 'Users & Sellers', icon: 'bi-people' },
  { to: '/admin/catalog', label: 'Products & Catalog', icon: 'bi-grid' },
  { to: '/admin/orders', label: 'Orders & Returns', icon: 'bi-bag-check' },
  { to: '/admin/inventory', label: 'Inventory', icon: 'bi-boxes' },
  { to: '/admin/finance', label: 'Finance & Payouts', icon: 'bi-currency-rupee' },
  { to: '/admin/platform', label: 'Banners & Coupons', icon: 'bi-megaphone' },
  { to: '/admin/reports', label: 'Analytics & Reports', icon: 'bi-bar-chart-line' }
];

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data))
      .catch(() => toast.error('Failed to load admin dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const s = data?.stats || {};

  return (
    <DashboardLayout title="Administrator Control Center" navItems={adminNavItems}>
      {loading ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : (
        <>
          <div className="row g-3 mb-4">
            {[
              { label: 'Total Revenue', val: formatCurrency(s.totalRevenue), icon: 'bi-currency-rupee', bg: '#ede9fe', color: '#6d28d9' },
              { label: 'Total Orders', val: s.totalOrders || 0, icon: 'bi-bag-check', bg: '#e0f2fe', color: '#0369a1' },
              { label: 'Pending Orders', val: s.pendingOrders || 0, icon: 'bi-hourglass-split', bg: '#fef3c7', color: '#b45309' },
              { label: 'Customers', val: s.totalCustomers || 0, icon: 'bi-people', bg: '#dcfce7', color: '#15803d' },
              { label: 'Sellers (Pending)', val: `${s.totalSellers || 0} (${s.pendingSellers || 0})`, icon: 'bi-shop', bg: '#f3e8ff', color: '#6d28d9' },
              { label: 'Delivery Partners', val: s.totalDeliveryPartners || 0, icon: 'bi-truck', bg: '#e0e7ff', color: '#4338ca' },
              { label: 'Products', val: s.totalProducts || 0, icon: 'bi-box-seam', bg: '#f1f5f9', color: '#14213d' },
              { label: 'Low Stock / Returns', val: `${s.lowStockCount || 0} / ${s.totalReturns || 0}`, icon: 'bi-exclamation-triangle', bg: '#fee2e2', color: '#b91c1c' }
            ].map((c, idx) => (
              <div className="col-6 col-md-4 col-xl-3" key={idx}>
                <div className="shopez-stat-card h-100 d-flex align-items-center gap-3">
                  <div className="shopez-stat-icon flex-shrink-0" style={{ background: c.bg, color: c.color }}>
                    <i className={`bi ${c.icon}`} />
                  </div>
                  <div>
                    <div className="small text-muted">{c.label}</div>
                    <div className="fs-5 fw-bold text-navy">{c.val}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="row g-4 mb-4">
            <div className="col-lg-7">
              <div className="shopez-card p-4 h-100">
                <h6 className="fw-bold text-navy mb-3">Platform Revenue Analytics</h6>
                {data?.revenueChart?.length ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={data.revenueChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="revenue" stroke="#6d28d9" fill="#ddd6fe" name="Revenue (₹)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted small py-5 text-center">No order revenue recorded yet.</p>
                )}
              </div>
            </div>

            <div className="col-lg-5">
              <div className="shopez-card p-4 h-100">
                <h6 className="fw-bold text-navy mb-3">Monthly Orders Volume</h6>
                {data?.revenueChart?.length ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={data.revenueChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="orders" fill="#14213d" radius={[6, 6, 0, 0]} name="Orders" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted small py-5 text-center">No order volume data yet.</p>
                )}
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-lg-7">
              <div className="shopez-card p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold text-navy mb-0">Recent Platform Orders</h6>
                  <Link to="/admin/orders" className="small text-purple text-decoration-none fw-semibold">
                    View All Orders
                  </Link>
                </div>
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Order #</th>
                        <th>Customer</th>
                        <th>Total</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data?.recentOrders || []).map((o) => (
                        <tr key={o._id}>
                          <td className="fw-semibold">{o.orderNumber}</td>
                          <td className="small">{o.customer?.name}</td>
                          <td className="fw-bold text-purple">{formatCurrency(o.totalAmount)}</td>
                          <td>
                            <StatusBadge status={o.orderStatus} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="col-lg-5">
              <div className="shopez-card p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold text-navy mb-0">Recent Registrations</h6>
                  <Link to="/admin/users" className="small text-purple text-decoration-none fw-semibold">
                    Manage Users
                  </Link>
                </div>
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Role</th>
                        <th>Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data?.recentUsers || []).map((u) => (
                        <tr key={u._id}>
                          <td className="small fw-semibold">{u.name}</td>
                          <td>
                            <span className="badge bg-purple-soft text-capitalize">{u.role}</span>
                          </td>
                          <td className="small text-muted">{formatDateTime(u.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
};

export default AdminDashboard;
