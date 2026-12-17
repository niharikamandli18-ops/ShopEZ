import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { sellerNavItems } from './SellerDashboard';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const SellerOrdersPage = () => {
  const [orderItems, setOrderItems] = useState([]);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordRes, retRes] = await Promise.all([api.get('/sellers/orders'), api.get('/sellers/returns')]);
      setOrderItems(ordRes.data.orderItems || []);
      setReturns(retRes.data.returns || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load seller orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateItemStatus = async (orderId, itemId, status) => {
    try {
      await api.put(`/sellers/orders/${orderId}/items/${itemId}/status`, { status });
      toast.success(`Item marked as ${status.replace(/_/g, ' ')}.`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const handleReturnDecision = async (id, status) => {
    try {
      await api.put(`/sellers/returns/${id}`, { status });
      toast.success(`Return ${status}.`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update return.');
    }
  };

  return (
    <DashboardLayout title="Seller Orders & Fulfillment" navItems={sellerNavItems}>
      <div className="shopez-card p-4 mb-4">
        <h6 className="fw-bold text-navy mb-3">Incoming Orders</h6>
        {loading ? (
          <div className="skeleton" style={{ height: 200 }} />
        ) : orderItems.length === 0 ? (
          <p className="text-muted small mb-0">No customer orders received yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Item</th>
                  <th>Total</th>
                  <th>Order Status</th>
                  <th>Seller Fulfillment</th>
                  <th>Next Action</th>
                </tr>
              </thead>
              <tbody>
                {orderItems.map((item) => {
                  const ord = item.order || {};
                  const nextMap = {
                    pending: { label: 'Accept', next: 'accepted' },
                    accepted: { label: 'Process', next: 'processing' },
                    processing: { label: 'Pack', next: 'packed' },
                    packed: { label: 'Ready Dispatch', next: 'ready_for_dispatch' }
                  };
                  const action = nextMap[item.sellerStatus];
                  return (
                    <tr key={item._id}>
                      <td>
                        <div className="fw-bold text-navy">{ord.orderNumber}</div>
                        <small className="text-muted">{formatDateTime(ord.createdAt)}</small>
                      </td>
                      <td className="small">
                        {ord.customer?.name}
                        <div className="text-muted">{ord.customer?.phone}</div>
                      </td>
                      <td>
                        <div className="fw-semibold">{item.name}</div>
                        <small className="text-muted">Qty: {item.quantity}</small>
                      </td>
                      <td className="fw-bold">{formatCurrency(item.subtotal)}</td>
                      <td>
                        <StatusBadge status={ord.orderStatus} />
                      </td>
                      <td>
                        <StatusBadge status={item.sellerStatus} />
                      </td>
                      <td>
                        {action && ord.orderStatus !== 'cancelled' ? (
                          <button
                            type="button"
                            onClick={() => updateItemStatus(ord._id, item._id, action.next)}
                            className="btn btn-shopez-purple btn-sm"
                          >
                            {action.label}
                          </button>
                        ) : (
                          <span className="text-muted small">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="shopez-card p-4">
        <h6 className="fw-bold text-navy mb-3">Return Requests</h6>
        {returns.length === 0 ? (
          <p className="text-muted small mb-0">No return requests for your products.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Reason</th>
                  <th>Refund</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {returns.map((ret) => (
                  <tr key={ret._id}>
                    <td className="fw-bold">{ret.order?.orderNumber}</td>
                    <td className="small">{ret.customer?.name}</td>
                    <td className="small">{ret.reason}</td>
                    <td>{formatCurrency(ret.refundAmount)}</td>
                    <td>
                      <StatusBadge status={ret.status} />
                    </td>
                    <td>
                      {ret.status === 'requested' ? (
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleReturnDecision(ret._id, 'approved')}
                            className="btn btn-success btn-sm"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReturnDecision(ret._id, 'rejected')}
                            className="btn btn-outline-danger btn-sm"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="small text-muted">Processed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default SellerOrdersPage;
