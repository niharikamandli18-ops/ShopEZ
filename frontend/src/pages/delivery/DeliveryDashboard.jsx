import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

export const deliveryNavItems = [
  { to: '/delivery/dashboard', label: 'Overview', icon: 'bi-speedometer2', end: true },
  { to: '/delivery/assignments', label: 'Deliveries & Pickups', icon: 'bi-truck' }
];

const DeliveryDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/delivery/dashboard');
      setData(res.data);
    } catch (err) {
      toast.error('Failed to load delivery dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const toggleAvailability = async () => {
    try {
      const next = !data.partner.isAvailable;
      await api.put('/delivery/availability', { isAvailable: next });
      toast.success(next ? 'You are now Online for deliveries.' : 'You are now Offline.');
      loadDashboard();
    } catch (err) {
      toast.error('Failed to update availability.');
    }
  };

  const stats = data?.stats || {};

  return (
    <DashboardLayout title="Delivery Partner Dashboard" navItems={deliveryNavItems}>
      {loading ? (
        <div className="skeleton" style={{ height: 280 }} />
      ) : (
        <>
          <div className="shopez-card p-4 mb-4 d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <h5 className="fw-bold text-navy mb-1">
                Vehicle: <span className="text-capitalize">{data?.partner?.vehicleType}</span> (
                {data?.partner?.vehicleNumber || 'N/A'})
              </h5>
              <small className="text-muted">License: {data?.partner?.licenseNumber || 'N/A'}</small>
            </div>
            <div className="d-flex align-items-center gap-3">
              <span className={`badge px-3 py-2 ${stats.isAvailable ? 'bg-success' : 'bg-secondary'}`}>
                {stats.isAvailable ? 'Available for Dispatch' : 'Offline'}
              </span>
              <button type="button" onClick={toggleAvailability} className="btn btn-shopez-outline btn-sm">
                {stats.isAvailable ? 'Go Offline' : 'Go Online'}
              </button>
            </div>
          </div>

          <div className="row g-3 mb-4">
            {[
              { label: 'Pending Deliveries', value: stats.pendingDeliveries || 0, icon: 'bi-clock-history', bg: '#fef3c7', color: '#b45309' },
              { label: 'Completed Deliveries', value: stats.completedDeliveries || 0, icon: 'bi-check-circle', bg: '#dcfce7', color: '#15803d' },
              { label: 'Return Pickups', value: stats.returnPickups || 0, icon: 'bi-arrow-return-left', bg: '#ede9fe', color: '#6d28d9' },
              { label: 'Total Earnings', value: formatCurrency(stats.totalEarnings), icon: 'bi-cash-coin', bg: '#e0f2fe', color: '#0369a1' }
            ].map((c, i) => (
              <div className="col-6 col-lg-3" key={i}>
                <div className="shopez-stat-card h-100">
                  <div className="shopez-stat-icon mb-2" style={{ background: c.bg, color: c.color }}>
                    <i className={`bi ${c.icon}`} />
                  </div>
                  <div className="small text-muted">{c.label}</div>
                  <div className="fs-4 fw-bold text-navy">{c.value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="shopez-card p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold text-navy mb-0">Recent Delivery Assignments</h6>
              <Link to="/delivery/assignments" className="btn btn-sm btn-shopez-purple">
                Manage All Assignments
              </Link>
            </div>
            {data?.recentAssignments?.length === 0 ? (
              <p className="text-muted small mb-0">No assignments yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Type</th>
                      <th>Customer</th>
                      <th>City</th>
                      <th>Status</th>
                      <th>Assigned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recentAssignments.map((a) => (
                      <tr key={a._id}>
                        <td className="fw-bold text-navy">{a.order?.orderNumber}</td>
                        <td className="text-capitalize small">{a.type.replace(/_/g, ' ')}</td>
                        <td className="small">{a.order?.shippingAddress?.fullName}</td>
                        <td className="small">{a.order?.shippingAddress?.city}</td>
                        <td>
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="small text-muted">{formatDateTime(a.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </DashboardLayout>
  );
};

export default DeliveryDashboard;
