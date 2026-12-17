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
import { formatCurrency, formatDate } from '../../utils/formatters';

export const sellerNavItems = [
  { to: '/seller/dashboard', label: 'Dashboard', icon: 'bi-grid-1x2-fill', end: true },
  { to: '/seller/products', label: 'Products', icon: 'bi-box-seam' },
  { to: '/seller/inventory', label: 'Inventory & Logs', icon: 'bi-clipboard-data' },
  { to: '/seller/orders', label: 'Orders & Returns', icon: 'bi-bag-check' },
  { to: '/seller/earnings', label: 'Earnings & Payouts', icon: 'bi-wallet2' },
  { to: '/seller/profile', label: 'Business Profile', icon: 'bi-shop' }
];

const SellerDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/sellers/dashboard')
      .then((res) => setData(res.data))
      .catch(() => toast.error('Failed to load seller dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const stats = data?.stats || {};

  return (
    <DashboardLayout title="Seller Overview" navItems={sellerNavItems}>
      {loading ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : (
        <>
          {stats.verificationStatus !== 'approved' && (
            <div className="alert alert-warning d-flex justify-content-between align-items-center mb-4">
              <div>
                <strong>Account Status: {String(stats.verificationStatus).toUpperCase()}</strong> — Administrator
                approval is required before listing products or receiving payouts.
              </div>
              <Link to="/seller/profile" className="btn btn-sm btn-warning fw-semibold">
                Review Profile
              </Link>
            </div>
          )}

          <div className="row g-3 mb-4">
            {[
              { label: 'Total Products', value: stats.totalProducts || 0, icon: 'bi-box-seam', bg: '#ede9fe', color: '#6d28d9' },
              { label: 'Total Orders', value: stats.totalOrders || 0, icon: 'bi-bag-check', bg: '#e0f2fe', color: '#0369a1' },
              { label: 'Gross Sales', value: formatCurrency(stats.totalSales), icon: 'bi-graph-up-arrow', bg: '#dcfce7', color: '#15803d' },
              { label: 'Net Revenue', value: formatCurrency(stats.totalRevenue), icon: 'bi-wallet2', bg: '#f3e8ff', color: '#6d28d9' },
              { label: 'Pending Orders', value: stats.pendingOrders || 0, icon: 'bi-hourglass-split', bg: '#fef3c7', color: '#b45309' },
              { label: 'Low Stock Items', value: stats.lowStockCount || 0, icon: 'bi-exclamation-triangle', bg: '#fee2e2', color: '#b91c1c' }
            ].map((card, i) => (
              <div className="col-6 col-md-4 col-xl-2" key={i}>
                <div className="shopez-stat-card h-100">
                  <div className="shopez-stat-icon mb-2" style={{ background: card.bg, color: card.color }}>
                    <i className={`bi ${card.icon}`} />
                  </div>
                  <div className="small text-muted">{card.label}</div>
                  <div className="fs-5 fw-bold text-navy">{card.value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="row g-4 mb-4">
            <div className="col-lg-7">
              <div className="shopez-card p-4 h-100">
                <h6 className="fw-bold text-navy mb-3">Sales & Net Earnings Trend</h6>
                {data?.salesChart?.length ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={data.salesChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="sales" stroke="#14213d" fill="#cbd5e1" name="Sales (₹)" />
                      <Area type="monotone" dataKey="earnings" stroke="#6d28d9" fill="#ddd6fe" name="Net Earnings (₹)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted small py-5 text-center">No sales chart data yet.</p>
                )}
              </div>
            </div>

            <div className="col-lg-5">
              <div className="shopez-card p-4 h-100">
                <h6 className="fw-bold text-navy mb-3">Top Performing Products</h6>
                {data?.topProductsChart?.length ? (
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={data.topProductsChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} hide />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="revenue" fill="#6d28d9" radius={[6, 6, 0, 0]} name="Revenue (₹)" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-muted small py-5 text-center">No product performance data yet.</p>
                )}
              </div>
            </div>
          </div>

          <div className="row g-4">
            <div className="col-lg-6">
              <div className="shopez-card p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold text-navy mb-0">Low-Stock Alerts</h6>
                  <Link to="/seller/inventory" className="small text-purple text-decoration-none fw-semibold">
                    Manage Inventory
                  </Link>
                </div>
                {data?.lowStockProducts?.length ? (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>SKU</th>
                          <th>Stock</th>
                          <th>Min</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.lowStockProducts.map((p) => (
                          <tr key={p._id}>
                            <td className="fw-semibold">{p.name}</td>
                            <td className="small text-muted">{p.sku}</td>
                            <td>
                              <span className={`badge ${p.stock === 0 ? 'bg-danger' : 'bg-warning text-dark'}`}>
                                {p.stock}
                              </span>
                            </td>
                            <td>{p.minStockLevel}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-muted small mb-0">All products are sufficiently stocked.</p>
                )}
              </div>
            </div>

            <div className="col-lg-6">
              <div className="shopez-card p-4">
                <h6 className="fw-bold text-navy mb-3">Recent Commission Transactions</h6>
                {data?.recentTransactions?.length ? (
                  <div className="table-responsive">
                    <table className="table table-sm align-middle mb-0">
                      <thead>
                        <tr>
                          <th>Order</th>
                          <th>Gross</th>
                          <th>Net</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.recentTransactions.map((tx) => (
                          <tr key={tx._id}>
                            <td className="small fw-semibold">
                              {tx.order?.orderNumber || '—'}
                              <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                                {formatDate(tx.createdAt)}
                              </div>
                            </td>
                            <td>{formatCurrency(tx.grossAmount)}</td>
                            <td className="fw-bold text-purple">{formatCurrency(tx.netAmount)}</td>
                            <td>
                              <StatusBadge status={tx.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-muted small mb-0">No recent transactions.</p>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
};

export default SellerDashboard;
