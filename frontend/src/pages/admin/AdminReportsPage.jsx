import { useState, useEffect, useCallback } from 'react';
import {
  ResponsiveContainer,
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
import { adminNavItems } from './AdminDashboard';
import { formatCurrency } from '../../utils/formatters';

const AdminReportsPage = () => {
  const [period, setPeriod] = useState('monthly');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/reports', { params: { period } });
      setReport(data);
    } catch (err) {
      toast.error('Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <DashboardLayout title="Business Analytics & Reports" navItems={adminNavItems}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div className="btn-group btn-group-sm">
          {['daily', 'weekly', 'monthly', 'annual'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`btn text-capitalize ${period === p ? 'btn-shopez-purple' : 'btn-outline-secondary'}`}
            >
              {p} Sales
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 320 }} />
      ) : (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <div className="shopez-stat-card">
                <div className="small text-muted">Total SKUs</div>
                <div className="fs-4 fw-bold text-navy">{report?.inventorySummary?.totalSkus || 0}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="shopez-stat-card">
                <div className="small text-muted">Total Inventory Units</div>
                <div className="fs-4 fw-bold text-navy">{report?.inventorySummary?.totalUnits || 0}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="shopez-stat-card">
                <div className="small text-muted">Inventory Valuation</div>
                <div className="fs-4 fw-bold text-purple">
                  {formatCurrency(report?.inventorySummary?.inventoryValue)}
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="shopez-stat-card">
                <div className="small text-muted">Low / Out Stock</div>
                <div className="fs-4 fw-bold text-danger">
                  {report?.inventorySummary?.lowStockCount || 0} /{' '}
                  {report?.inventorySummary?.outOfStockCount || 0}
                </div>
              </div>
            </div>
          </div>

          <div className="shopez-card p-4 mb-4">
            <h6 className="fw-bold text-navy mb-3 text-capitalize">{period} Sales & Revenue Report</h6>
            {report?.salesSeries?.length ? (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={report.salesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="revenue" fill="#6d28d9" radius={[6, 6, 0, 0]} name="Revenue (₹)" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-muted small py-4 text-center">No sales records for this period.</p>
            )}
          </div>

          <div className="row g-4">
            <div className="col-lg-6">
              <div className="shopez-card p-4 h-100">
                <h6 className="fw-bold text-navy mb-3">Top Product Performance</h6>
                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Units Sold</th>
                        <th className="text-end">Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report?.productPerformance || []).map((p) => (
                        <tr key={p._id}>
                          <td className="fw-semibold">{p.name}</td>
                          <td>{p.unitsSold}</td>
                          <td className="text-end fw-bold text-purple">{formatCurrency(p.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="shopez-card p-4 h-100">
                <h6 className="fw-bold text-navy mb-3">Seller Performance & Order Breakdown</h6>
                <div className="table-responsive mb-4">
                  <table className="table table-sm align-middle">
                    <thead>
                      <tr>
                        <th>Seller</th>
                        <th>Sales</th>
                        <th>Net Earnings</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(report?.sellerPerformance || []).map((s) => (
                        <tr key={s._id}>
                          <td className="fw-semibold">{s.businessName}</td>
                          <td>{formatCurrency(s.totalSales)}</td>
                          <td className="fw-bold text-success">{formatCurrency(s.totalEarnings)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h6 className="fw-bold text-navy mb-2 small">Order Status Summary</h6>
                <div className="d-flex flex-wrap gap-2">
                  {(report?.orderStatusBreakdown || []).map((st) => (
                    <div key={st._id} className="border rounded-3 px-3 py-2 small bg-light">
                      <StatusBadge status={st._id} className="me-2" />
                      <strong>{st.count}</strong> ({formatCurrency(st.value)})
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
};

export default AdminReportsPage;
