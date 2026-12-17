import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import TestPaymentModal from '../../components/TestPaymentModal';
import { formatCurrency, formatDateTime, formatStatusLabel, resolveImageUrl } from '../../utils/formatters';
import { openRazorpayCheckout } from '../../utils/razorpayHelper';

const OrderDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelReason, setCancelReason] = useState('');
  const [showReturnForm, setShowReturnForm] = useState(false);
  const [returnForm, setReturnForm] = useState({ reason: '', description: '' });
  const [payingNow, setPayingNow] = useState(false);
  const [testGatewaySession, setTestGatewaySession] = useState(null);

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
      link.setAttribute('download', `ShopEZ-Invoice-${orderData.order.orderNumber}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to download invoice PDF.');
    }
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

  const handlePayNow = async () => {
    if (!orderData?.order) return;
    const ord = orderData.order;
    setPayingNow(true);
    try {
      if (ord.paymentMethod === 'RAZORPAY') {
        await openRazorpayCheckout({
          order: ord,
          user,
          onSuccess: () => {
            toast.success('Razorpay payment verified and order confirmed!');
            loadOrder();
          },
          onFailure: (msg) => {
            toast.error(msg);
            loadOrder();
          }
        });
      } else if (ord.paymentMethod === 'ONLINE_TEST') {
        const { data: session } = await api.post('/payments/create-test-session', { orderId: ord._id });
        setTestGatewaySession({ orderId: ord._id, ...session });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to process payment.');
    } finally {
      setPayingNow(false);
    }
  };

  const handleAuthorizeTestPayment = async (channel) => {
    if (!testGatewaySession) return;
    setPayingNow(true);
    try {
      await api.post('/payments/verify-test', {
        orderId: testGatewaySession.orderId,
        gatewayOrderId: testGatewaySession.gatewayOrderId,
        gatewayPaymentId: testGatewaySession.gatewayPaymentId,
        challengeSignature: testGatewaySession.challengeSignature,
        paymentChannel: channel
      });
      toast.success('Online payment verified and order confirmed!');
      setTestGatewaySession(null);
      loadOrder();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment verification failed.');
    } finally {
      setPayingNow(false);
    }
  };

  const handleCancelTestPayment = async () => {
    if (!testGatewaySession) return;
    setPayingNow(true);
    try {
      await api.post('/payments/fail', {
        orderId: testGatewaySession.orderId,
        reason: 'Payment cancelled by customer'
      });
      toast.warning('Payment cancelled. Reserved stock released.');
      setTestGatewaySession(null);
      loadOrder();
    } catch (err) {
      toast.error('Failed to cancel payment.');
    } finally {
      setPayingNow(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5">
        <div className="skeleton" style={{ height: 300 }} />
      </div>
    );
  }

  if (!orderData?.order) return null;

  const { order, items, assignment, returnRequests } = orderData;
  const canCancel = ['pending_payment', 'placed', 'confirmed', 'processing', 'packed'].includes(
    order.orderStatus
  );
  const canReturn = order.orderStatus === 'delivered' && (!returnRequests || returnRequests.length === 0);

  return (
    <div className="container py-4 py-md-5">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <Link to="/orders" className="text-purple text-decoration-none small fw-semibold">
            <i className="bi bi-arrow-left me-1" /> Back to Orders
          </Link>
          <h3 className="fw-bold text-navy mt-1 mb-0">Order #{order.orderNumber}</h3>
          <small className="text-muted">Placed on {formatDateTime(order.createdAt)}</small>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {order.orderStatus === 'pending_payment' && order.paymentStatus !== 'paid' && (
            <button
              type="button"
              disabled={payingNow}
              onClick={handlePayNow}
              className="btn btn-shopez-primary btn-sm"
            >
              <i className="bi bi-credit-card me-1" />
              {payingNow ? 'Processing...' : `Pay ${formatCurrency(order.totalAmount)} Now`}
            </button>
          )}
          <button type="button" onClick={handleDownloadInvoice} className="btn btn-shopez-outline btn-sm">
            <i className="bi bi-file-earmark-pdf me-1" /> Download Invoice PDF
          </button>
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

      {/* Customer Delivery OTP Banner */}
      {order.deliveryOtp && (
        <div className="alert border-0 shadow-sm mb-4" style={{ background: '#f3e8ff', color: '#14213d' }}>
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
        <div className="shopez-card p-4 mb-4 border-warning">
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
        <div className="col-lg-8">
          <div className="shopez-card p-4 mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold text-navy mb-0">Items Ordered</h5>
              <div className="d-flex gap-2">
                <StatusBadge status={order.orderStatus} />
                <StatusBadge status={order.paymentStatus} />
              </div>
            </div>

            {items.map((item) => (
              <div key={item._id} className="d-flex align-items-center justify-content-between py-3 border-bottom">
                <div className="d-flex align-items-center gap-3">
                  <img
                    src={resolveImageUrl(item.image)}
                    alt={item.name}
                    className="rounded-3 border"
                    style={{ width: 64, height: 64, objectFit: 'cover' }}
                  />
                  <div>
                    <div className="fw-bold text-navy">{item.name}</div>
                    <small className="text-muted">
                      Seller: {item.seller?.businessName || 'ShopEZ Seller'} • Qty: {item.quantity} ×{' '}
                      {formatCurrency(item.price)}
                    </small>
                    <div>
                      <span className="badge bg-light text-navy border mt-1">
                        Seller Status: {formatStatusLabel(item.sellerStatus)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="fw-bold text-navy">{formatCurrency(item.subtotal)}</div>
              </div>
            ))}
          </div>

          <div className="shopez-card p-4">
            <h5 className="fw-bold text-navy mb-3">Tracking Timeline</h5>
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

        <div className="col-lg-4">
          <div className="shopez-card p-4 mb-4">
            <h6 className="fw-bold text-navy mb-3">Shipping Details</h6>
            <div className="small text-muted">
              <div className="fw-bold text-navy">{order.shippingAddress?.fullName}</div>
              <div>{order.shippingAddress?.street}</div>
              <div>
                {order.shippingAddress?.city}, {order.shippingAddress?.state} -{' '}
                {order.shippingAddress?.postalCode}
              </div>
              <div>Phone: {order.shippingAddress?.phone}</div>
            </div>

            {assignment?.deliveryPartner?.user && (
              <div className="mt-3 pt-3 border-top small">
                <div className="fw-bold text-navy">Assigned Delivery Partner</div>
                <div>{assignment.deliveryPartner.user.name}</div>
                <div className="text-muted">Phone: {assignment.deliveryPartner.user.phone}</div>
              </div>
            )}
          </div>

          <div className="shopez-card p-4 mb-4">
            <h6 className="fw-bold text-navy mb-3">Payment Breakdown</h6>
            <div className="d-flex justify-content-between small mb-2">
              <span className="text-muted">Method</span>
              <span className="fw-semibold">{order.paymentMethod}</span>
            </div>
            <div className="d-flex justify-content-between small mb-2">
              <span className="text-muted">Subtotal</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
            <div className="d-flex justify-content-between small mb-2">
              <span className="text-muted">Discount</span>
              <span className="text-success">- {formatCurrency(order.discountAmount)}</span>
            </div>
            <div className="d-flex justify-content-between small mb-3">
              <span className="text-muted">Delivery</span>
              <span>{order.deliveryCharge === 0 ? 'FREE' : formatCurrency(order.deliveryCharge)}</span>
            </div>
            <hr />
            <div className="d-flex justify-content-between fw-bold">
              <span className="text-navy">Total</span>
              <span className="text-purple fs-5">{formatCurrency(order.totalAmount)}</span>
            </div>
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

      <TestPaymentModal
        session={testGatewaySession}
        processing={payingNow}
        onAuthorize={handleAuthorizeTestPayment}
        onCancel={handleCancelTestPayment}
      />
    </div>
  );
};

export default OrderDetailPage;
