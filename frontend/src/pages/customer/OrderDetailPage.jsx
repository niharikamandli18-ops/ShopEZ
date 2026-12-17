import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import {
  formatCurrency,
  formatDateTime,
  formatStatusLabel,
  formatPaymentMethod,
  resolveImageUrl
} from '../../utils/formatters';

const OrderDetailPage = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const isConfirmationView = searchParams.get('confirmed') === '1';

  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelReason, setCancelReason] = useState('');
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [returnForm, setReturnForm] = useState({ reason: '', description: '' });

  const loadOrder = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/orders/${id}`);
      setOrderData(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load order.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleDownloadInvoice = async () => {
    try {
      const response = await api.get(`/orders/${id}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ShopEZ-Receipt-${orderData.order.orderNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to download receipt PDF.');
    }
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const handleCancelOrder = async () => {
    try {
      await api.put(`/orders/${id}/cancel`, { reason: cancelReason || 'Cancelled by customer' });
      toast.success('Order cancelled and inventory restored.');
      loadOrder();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to cancel order.');
    }
  };

  const handleRequestReturn = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/orders/${id}/return`, returnForm);
      toast.success('Return request submitted.');
      setShowReturnForm(false);
      loadOrder();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to request return.');
    }
  };

  if (loading) {
    return (
      <div className="container py-5">
        <div className="skeleton" style={{ height: 340 }} />
      </div>
    );
  }

  if (!orderData?.order) return null;

  const { order, items, assignment, returnRequests } = orderData;
  const isDemoPaid = String(order.paymentStatus).toUpperCase() === 'DEMO_PAID';
  const isCodPending =
    order.paymentMethod === 'COD' && String(order.paymentStatus).toUpperCase() === 'PENDING';

  const canCancel = ['CONFIRMED', 'placed', 'confirmed', 'processing', 'packed'].includes(
    order.orderStatus
  );
  const canReturn = order.orderStatus === 'delivered' && (!returnRequests || returnRequests.length === 0);

  return (
    <div className="container py-4 py-md-5">
      {/* Top Action Bar */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4 no-print">
        <div>
          <Link to="/orders" className="text-purple text-decoration-none small fw-semibold">
            <i className="bi bi-arrow-left me-1" /> Back to My Orders
          </Link>
          <h3 className="fw-bold text-navy mt-1 mb-0">Order #{order.orderNumber}</h3>
          <small className="text-muted">Placed on {formatDateTime(order.createdAt)}</small>
        </div>

        <div className="d-flex flex-wrap gap-2">
          <button type="button" onClick={handleDownloadInvoice} className="btn btn-shopez-primary btn-sm px-3">
            <i className="bi bi-file-earmark-pdf me-1" /> Download Receipt (PDF)
          </button>
          <button type="button" onClick={handlePrintReceipt} className="btn btn-shopez-outline btn-sm px-3">
            <i className="bi bi-printer me-1" /> Print Receipt
          </button>
          <Link to="/products" className="btn btn-outline-secondary btn-sm px-3">
            Continue Shopping
          </Link>
          <Link to="/orders" className="btn btn-outline-secondary btn-sm px-3">
            View My Orders
          </Link>
          {canReturn && (
            <button
              type="button"
              onClick={() => setShowReturnForm((s) => !s)}
              className="btn btn-outline-warning btn-sm"
            >
              Request Return
            </button>
          )}
        </div>
      </div>

      {/* Payment / Order Confirmation Banner */}
      {isDemoPaid && (
        <div className="alert border-0 shadow-sm mb-4 no-print" style={{ background: '#dcfce7', color: '#14532d' }}>
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2">
            <div>
              <h5 className="fw-bold mb-1">
                <i className="bi bi-check-circle-fill text-success me-2" />
                {isConfirmationView ? 'Payment Successful & Order Confirmed!' : 'Demo Payment Verified'}
              </h5>
              <div className="small fw-semibold">
                DEMO PAYMENT – NO REAL MONEY TRANSFERRED • Paid via {formatPaymentMethod(order.paymentMethod)}
              </div>
            </div>
            {order.transactionReference && (
              <div className="bg-white border rounded-3 px-3 py-2 small">
                <div className="text-muted">Transaction Reference</div>
                <div className="fw-bold text-navy">{order.transactionReference}</div>
              </div>
            )}
          </div>
        </div>
      )}

      {isCodPending && (
        <div className="alert border-0 shadow-sm mb-4 no-print" style={{ background: '#fef3c7', color: '#78350f' }}>
          <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-2">
            <div>
              <h5 className="fw-bold mb-1">
                <i className="bi bi-cash-coin me-2" />
                {isConfirmationView ? 'Cash on Delivery Order Confirmed!' : 'Cash on Delivery Order'}
              </h5>
              <div className="small fw-bold">PAYMENT PENDING – CASH ON DELIVERY</div>
            </div>
            <div className="bg-white border rounded-3 px-3 py-2 small text-navy">
              Amount Due on Delivery: <strong>{formatCurrency(order.totalAmount)}</strong>
            </div>
          </div>
        </div>
      )}

      {/* Customer Delivery OTP Banner */}
      {order.deliveryOtp && (
        <div className="alert border-0 shadow-sm mb-4 no-print" style={{ background: '#f3e8ff', color: '#14213d' }}>
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2">
            <div>
              <h6 className="fw-bold mb-1">
                <i className="bi bi-shield-lock-fill text-purple me-2" />
                Delivery Verification OTP
              </h6>
              <p className="small mb-0">
                Share this OTP only with the ShopEZ delivery partner when receiving your package.
              </p>
            </div>
            <div className="fs-3 fw-bold px-4 py-2 rounded-3 bg-white text-purple border">
              {order.deliveryOtp}
            </div>
          </div>
        </div>
      )}

      {showReturnForm && (
        <div className="shopez-card p-4 mb-4 border-warning no-print">
          <h6 className="fw-bold text-navy mb-3">Request Order Return</h6>
          <form onSubmit={handleRequestReturn}>
            <div className="mb-2">
              <label className="form-label small fw-semibold">Reason</label>
              <select
                className="form-select form-select-sm"
                required
                value={returnForm.reason}
                onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
              >
                <option value="">Select reason...</option>
                <option value="Damaged product">Damaged product</option>
                <option value="Wrong item delivered">Wrong item delivered</option>
                <option value="Quality not as expected">Quality not as expected</option>
                <option value="Size/fit issue">Size/fit issue</option>
              </select>
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Additional Details</label>
              <textarea
                className="form-control form-control-sm"
                rows={2}
                value={returnForm.description}
                onChange={(e) => setReturnForm({ ...returnForm, description: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-warning btn-sm fw-semibold">
              Submit Return Request
            </button>
          </form>
        </div>
      )}

      <div className="row g-4">
        {/* Printable A4 Order Receipt */}
        <div className="col-lg-8 print-only-full">
          <div id="printable-receipt" className="shopez-card p-4 mb-4 bg-white">
            {/* Receipt Header */}
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 pb-3 border-bottom mb-3">
              <div className="d-flex align-items-center gap-2">
                <span
                  className="d-inline-flex align-items-center justify-content-center rounded-3 text-white fw-bold"
                  style={{
                    width: 42,
                    height: 42,
                    background: 'linear-gradient(135deg, #14213d 0%, #6d28d9 100%)'
                  }}
                >
                  <i className="bi bi-bag-check-fill fs-5" />
                </span>
                <div>
                  <h4 className="fw-bold text-navy brand-font mb-0">
                    Shop<span className="text-purple">EZ</span>
                  </h4>
                  <small className="text-muted">Official Order Receipt / Tax Invoice</small>
                </div>
              </div>

              <div className="text-md-end small">
                <div className="fw-bold text-navy">Order ID: {order.orderNumber}</div>
                <div className="text-muted">Date & Time: {formatDateTime(order.createdAt)}</div>
                {order.transactionReference && (
                  <div className="text-purple fw-semibold">Txn Ref: {order.transactionReference}</div>
                )}
              </div>
            </div>

            {isDemoPaid && (
              <div className="rounded-3 px-3 py-2 mb-3 small fw-bold text-center" style={{ background: '#dcfce7', color: '#166534' }}>
                DEMO PAYMENT – NO REAL MONEY TRANSFERRED
              </div>
            )}
            {isCodPending && (
              <div className="rounded-3 px-3 py-2 mb-3 small fw-bold text-center" style={{ background: '#fef3c7', color: '#92400e' }}>
                PAYMENT PENDING – CASH ON DELIVERY
              </div>
            )}

            {/* Customer, Address & Payment Metadata */}
            <div className="row g-3 mb-4 small">
              <div className="col-md-6">
                <div className="p-3 rounded-3 bg-light border h-100">
                  <div className="fw-bold text-navy mb-1">Customer & Delivery Address</div>
                  <div className="fw-semibold text-navy">{order.shippingAddress?.fullName}</div>
                  <div className="text-muted">
                    {order.shippingAddress?.street}
                    {order.shippingAddress?.landmark ? `, ${order.shippingAddress.landmark}` : ''}
                  </div>
                  <div className="text-muted">
                    {order.shippingAddress?.city}, {order.shippingAddress?.state} -{' '}
                    {order.shippingAddress?.postalCode}
                  </div>
                  <div className="text-muted mt-1">Contact: {order.shippingAddress?.phone}</div>
                </div>
              </div>

              <div className="col-md-6">
                <div className="p-3 rounded-3 bg-light border h-100">
                  <div className="fw-bold text-navy mb-2">Payment & Order Status</div>
                  <div className="d-flex justify-content-between mb-1">
                    <span className="text-muted">Payment Method:</span>
                    <span className="fw-semibold text-navy">{formatPaymentMethod(order.paymentMethod)}</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="text-muted">Payment Status:</span>
                    <StatusBadge
                      status={
                        isCodPending
                          ? 'PAYMENT PENDING – CASH ON DELIVERY'
                          : order.paymentStatus
                      }
                    />
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="text-muted">Order Status:</span>
                    <StatusBadge status={order.orderStatus} />
                  </div>
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="table-responsive mb-3">
              <table className="table table-sm align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Product</th>
                    <th className="text-center">Qty</th>
                    <th className="text-end">Price</th>
                    <th className="text-end">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <img
                            src={resolveImageUrl(item.image)}
                            alt={item.name}
                            className="rounded-2 border"
                            style={{ width: 46, height: 46, objectFit: 'cover' }}
                          />
                          <div>
                            <div className="fw-semibold text-navy">{item.name}</div>
                            {(item.size || item.color) && (
                              <small className="text-muted">
                                {[item.size, item.color].filter(Boolean).join(' / ')}
                              </small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-center fw-semibold">{item.quantity}</td>
                      <td className="text-end">{formatCurrency(item.price)}</td>
                      <td className="text-end fw-bold text-navy">{formatCurrency(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Breakdown */}
            <div className="row justify-content-end">
              <div className="col-sm-6 col-md-5 small">
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-muted">Subtotal</span>
                  <span>{formatCurrency(order.subtotal)}</span>
                </div>
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-muted">Discount</span>
                  <span className="text-success">- {formatCurrency(order.discountAmount)}</span>
                </div>
                <div className="d-flex justify-content-between mb-2">
                  <span className="text-muted">Delivery Charges</span>
                  <span>
                    {order.deliveryCharge === 0 ? 'FREE' : formatCurrency(order.deliveryCharge)}
                  </span>
                </div>
                <hr className="my-2" />
                <div className="d-flex justify-content-between fw-bold fs-6">
                  <span className="text-navy">Final Total</span>
                  <span className="text-purple">{formatCurrency(order.totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Tracking Timeline */}
          <div className="shopez-card p-4 no-print">
            <h5 className="fw-bold text-navy mb-3">Order Tracking Timeline</h5>
            <div className="d-flex flex-column gap-3">
              {(order.statusHistory || []).map((entry, idx) => (
                <div key={idx} className="d-flex gap-3">
                  <div
                    className="rounded-circle bg-purple-soft d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: 32, height: 32 }}
                  >
                    <i className="bi bi-check2 text-purple fw-bold" />
                  </div>
                  <div>
                    <div className="fw-semibold text-navy">{formatStatusLabel(entry.status)}</div>
                    <div className="small text-muted">{entry.note}</div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                      {formatDateTime(entry.timestamp)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column Actions */}
        <div className="col-lg-4 no-print">
          <div className="shopez-card p-4 mb-4">
            <h6 className="fw-bold text-navy mb-3">Receipt Actions</h6>
            <div className="d-grid gap-2">
              <button type="button" onClick={handleDownloadInvoice} className="btn btn-shopez-primary btn-sm">
                <i className="bi bi-file-earmark-pdf me-2" /> Download Receipt (PDF)
              </button>
              <button type="button" onClick={handlePrintReceipt} className="btn btn-shopez-outline btn-sm">
                <i className="bi bi-printer me-2" /> Print Receipt
              </button>
              <Link to="/products" className="btn btn-outline-secondary btn-sm">
                <i className="bi bi-bag me-2" /> Continue Shopping
              </Link>
              <Link to="/orders" className="btn btn-outline-secondary btn-sm">
                <i className="bi bi-list-ul me-2" /> View My Orders
              </Link>
            </div>

            {assignment?.deliveryPartner?.user && (
              <div className="mt-3 pt-3 border-top small">
                <div className="fw-bold text-navy">Assigned Delivery Partner</div>
                <div>{assignment.deliveryPartner.user.name}</div>
                <div className="text-muted">Phone: {assignment.deliveryPartner.user.phone}</div>
              </div>
            )}
          </div>

          {canCancel && (
            <div className="shopez-card p-4">
              <h6 className="fw-bold text-danger mb-2">Cancel Order</h6>
              <input
                type="text"
                className="form-control form-control-sm mb-2"
                placeholder="Reason for cancellation (optional)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
              <button type="button" onClick={handleCancelOrder} className="btn btn-outline-danger btn-sm w-100">
                Cancel Eligible Order
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderDetailPage;
