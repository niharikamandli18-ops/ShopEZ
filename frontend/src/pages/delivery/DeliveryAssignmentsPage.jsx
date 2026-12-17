import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { deliveryNavItems } from './DeliveryDashboard';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const DeliveryAssignmentsPage = () => {
  const [assignments, setAssignments] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [otpInputs, setOtpInputs] = useState({});

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filter === 'pending' || filter === 'completed') params.status = filter;
      else if (filter === 'return_pickup') params.type = 'return_pickup';
      const { data } = await api.get('/delivery/assignments', { params });
      setAssignments(data.assignments || []);
    } catch (err) {
      toast.error('Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadAssignments();
  }, [loadAssignments]);

  const updateStatus = async (id, status) => {
    try {
      await api.put(`/delivery/assignments/${id}/status`, { status });
      toast.success(`Updated to ${status.replace(/_/g, ' ')}.`);
      loadAssignments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed.');
    }
  };

  const verifyOtpAndDeliver = async (e, id) => {
    e.preventDefault();
    const otp = otpInputs[id];
    if (!otp) {
      toast.error('Enter the 6-digit OTP from the customer.');
      return;
    }
    try {
      await api.post(`/delivery/assignments/${id}/verify-otp`, { otp });
      toast.success('OTP verified! Order marked as delivered.');
      loadAssignments();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid OTP.');
    }
  };

  return (
    <DashboardLayout title="Delivery Assignments & OTP Verification" navItems={deliveryNavItems}>
      <div className="d-flex flex-wrap gap-2 mb-4">
        {[
          { key: 'pending', label: 'Pending Deliveries' },
          { key: 'completed', label: 'Completed History' },
          { key: 'return_pickup', label: 'Return Pickups' },
          { key: 'all', label: 'All Assignments' }
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`btn btn-sm px-3 ${filter === tab.key ? 'btn-shopez-purple' : 'btn-outline-secondary'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 240 }} />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon="bi-truck"
          title="No delivery assignments found"
          description="Assigned deliveries and return pickups will appear here."
        />
      ) : (
        <div className="row g-3">
          {assignments.map((a) => {
            const ord = a.order || {};
            const addr = ord.shippingAddress || {};
            return (
              <div className="col-lg-6" key={a._id}>
                <div className="shopez-card p-4 h-100 d-flex flex-column justify-content-between">
                  <div>
                    <div className="d-flex justify-content-between align-items-start mb-3">
                      <div>
                        <div className="fw-bold text-navy fs-5">Order #{ord.orderNumber}</div>
                        <small className="text-muted">
                          {a.type === 'return_pickup' ? 'Return Pickup' : 'Order Delivery'} •{' '}
                          {formatDateTime(a.createdAt)}
                        </small>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>

                    <div className="p-3 rounded-3 bg-light border mb-3 small">
                      <div className="fw-bold text-navy">{addr.fullName || ord.customer?.name}</div>
                      <div>
                        {addr.street}, {addr.city}, {addr.state} - {addr.postalCode}
                      </div>
                      <div className="mt-1">
                        Phone: <strong>{addr.phone || ord.customer?.phone}</strong>
                      </div>
                      <div className="mt-1">
                        Amount: <strong>{formatCurrency(ord.totalAmount)}</strong> ({ord.paymentMethod} —{' '}
                        {ord.paymentStatus})
                      </div>
                    </div>
                  </div>

                  <div className="d-flex flex-column gap-2">
                    <div className="d-flex flex-wrap gap-2">
                      {a.status === 'assigned' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(a._id, 'accepted')}
                          className="btn btn-shopez-purple btn-sm"
                        >
                          Accept Assignment
                        </button>
                      )}
                      {a.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(a._id, 'picked_up')}
                          className="btn btn-shopez-purple btn-sm"
                        >
                          Mark Picked Up
                        </button>
                      )}
                      {a.status === 'picked_up' && a.type === 'delivery' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(a._id, 'out_for_delivery')}
                          className="btn btn-shopez-primary btn-sm"
                        >
                          Mark Out for Delivery
                        </button>
                      )}
                      {a.status === 'picked_up' && a.type === 'return_pickup' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(a._id, 'delivered')}
                          className="btn btn-success btn-sm"
                        >
                          Complete Return Handover
                        </button>
                      )}
                    </div>

                    {a.type === 'delivery' && ['picked_up', 'out_for_delivery'].includes(a.status) && (
                      <form onSubmit={(e) => verifyOtpAndDeliver(e, a._id)} className="input-group input-group-sm mt-2">
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Enter customer 6-digit OTP"
                          value={otpInputs[a._id] || ''}
                          onChange={(e) => setOtpInputs({ ...otpInputs, [a._id]: e.target.value })}
                        />
                        <button type="submit" className="btn btn-success fw-semibold">
                          Verify OTP & Complete
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
};

export default DeliveryAssignmentsPage;
