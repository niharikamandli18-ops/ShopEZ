import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { adminNavItems } from './AdminDashboard';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const AdminOrdersPage = () => {
  const [tab, setTab] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [returns, setReturns] = useState([]);
  const [partners, setPartners] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState({});

  const loadData = async () => {
    try {
      const [oRes, rRes, dRes] = await Promise.all([
        api.get('/admin/orders'),
        api.get('/admin/returns'),
        api.get('/admin/delivery-partners')
      ]);
      setOrders(oRes.data.orders || []);
      setReturns(rRes.data.returns || []);
      setPartners(dRes.data.deliveryPartners || []);
    } catch (err) {
      toast.error('Failed to load orders.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const assignPartner = async (orderId) => {
    const deliveryPartnerId = selectedPartner[orderId];
    if (!deliveryPartnerId) {
      toast.error('Select a delivery partner first.');
      return;
    }
    try {
      await api.put(`/admin/orders/${orderId}/assign-delivery`, { deliveryPartnerId });
      toast.success('Delivery partner assigned.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Assignment failed.');
    }
  };

  const updateReturn = async (id, payload) => {
    try {
      await api.put(`/admin/returns/${id}`, payload);
      toast.success('Return request updated.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Return update failed.');
    }
  };

  return (
    <DashboardLayout title="Orders & Return Management" navItems={adminNavItems}>
      <div className="d-flex gap-2 mb-4">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`btn btn-sm px-3 ${tab === 'orders' ? 'btn-shopez-purple' : 'btn-outline-secondary'}`}
        >
          All Orders ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('returns')}
          className={`btn btn-sm px-3 ${tab === 'returns' ? 'btn-shopez-purple' : 'btn-outline-secondary'}`}
        >
          Return Requests ({returns.length})
        </button>
      </div>

      {tab === 'orders' && (
        <div className="shopez-card p-4">
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Total / Payment</th>
                  <th>Status</th>
                  <th>Delivery Assignment</th>
                  <th className="text-end">Admin Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td>
                      <div className="fw-bold text-navy">{o.orderNumber}</div>
                      <small className="text-muted">{formatDateTime(o.createdAt)}</small>
                    </td>
                    <td className="small">
                      {o.customer?.name}
                      <div className="text-muted">{o.shippingAddress?.city}</div>
                    </td>
                    <td>
                      <div className="fw-bold">{formatCurrency(o.totalAmount)}</div>
                      <small className="text-muted">
                        {o.paymentMethod} ({o.paymentStatus})
                      </small>
                    </td>
                    <td>
                      <StatusBadge status={o.orderStatus} />
                    </td>
                    <td>
                      {o.deliveryAssignment?.deliveryPartner?.user ? (
                        <div className="small">
                          <strong>{o.deliveryAssignment.deliveryPartner.user.name}</strong>
                          <div className="text-muted">Status: {o.deliveryAssignment.status}</div>
                        </div>
                      ) : !['cancelled', 'delivered', 'returned'].includes(o.orderStatus) ? (
                        <div className="input-group input-group-sm" style={{ minWidth: 220 }}>
                          <select
                            className="form-select"
                            value={selectedPartner[o._id] || ''}
                            onChange={(e) =>
                              setSelectedPartner({ ...selectedPartner, [o._id]: e.target.value })
                            }
                          >
                            <option value="">Select partner...</option>
                            {partners.map((dp) => (
                              <option key={dp._id} value={dp._id}>
                                {dp.user?.name} ({dp.vehicleType})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => assignPartner(o._id)}
                            className="btn btn-shopez-purple"
                          >
                            Assign
                          </button>
                        </div>
                      ) : (
                        <span className="small text-muted">—</span>
                      )}
                    </td>
                    <td className="text-end">
                      {!['cancelled', 'delivered', 'returned'].includes(o.orderStatus) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.put(`/admin/orders/${o._id}/status`, {
                              status: 'cancelled',
                              note: 'Cancelled by administrator'
                            });
                            toast.info('Order cancelled.');
                            loadData();
                          }}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'returns' && (
        <div className="shopez-card p-4">
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Reason</th>
                  <th>Refund Amount</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {returns.map((r) => (
                  <tr key={r._id}>
                    <td className="fw-bold">{r.order?.orderNumber}</td>
                    <td className="small">{r.customer?.name}</td>
                    <td className="small">{r.reason}</td>
                    <td className="fw-bold">{formatCurrency(r.refundAmount)}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-1 flex-wrap">
                        {r.status === 'requested' && (
                          <button
                            type="button"
                            onClick={() => updateReturn(r._id, { status: 'approved' })}
                            className="btn btn-sm btn-success"
                          >
                            Approve
                          </button>
                        )}
                        {['approved', 'received', 'picked_up'].includes(r.status) && (
                          <button
                            type="button"
                            onClick={() => updateReturn(r._id, { status: 'refunded' })}
                            className="btn btn-sm btn-shopez-purple"
                          >
                            Mark Refunded
                          </button>
                        )}
                        {r.status === 'requested' && (
                          <button
                            type="button"
                            onClick={() => updateReturn(r._id, { status: 'rejected' })}
                            className="btn btn-sm btn-outline-danger"
                          >
                            Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminOrdersPage;
