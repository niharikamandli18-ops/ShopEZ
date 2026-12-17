import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import EmptyState from '../../components/EmptyState';
import TestPaymentModal from '../../components/TestPaymentModal';
import { formatCurrency } from '../../utils/formatters';
import { openRazorpayCheckout } from '../../utils/razorpayHelper';

const CheckoutPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { cart, fetchCart, applyCoupon, removeCoupon } = useCart();

  const [addresses, setAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    landmark: '',
    city: '',
    state: '',
    postalCode: '',
    label: 'Home',
    isDefault: true
  });

  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);
  const [testPaymentEnabled, setTestPaymentEnabled] = useState(false);
  const [testGatewaySession, setTestGatewaySession] = useState(null);
  const [processingTestPay, setProcessingTestPay] = useState(false);

  const [couponCode, setCouponCode] = useState('');
  const [notes, setNotes] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  const loadAddresses = async () => {
    try {
      const { data } = await api.get('/users/addresses');
      setAddresses(data.addresses || []);
      const def = data.addresses?.find((a) => a.isDefault) || data.addresses?.[0];
      if (def) setSelectedAddressId(def._id);
      else setShowNewAddress(true);
    } catch (err) {
      toast.error('Failed to load addresses.');
    }
  };

  useEffect(() => {
    loadAddresses();
    api
      .get('/payments/config')
      .then((res) => {
        setRazorpayEnabled(Boolean(res.data.razorpayEnabled));
        setTestPaymentEnabled(Boolean(res.data.testPaymentEnabled));
      })
      .catch(() => {});
  }, []);

  if (!cart.items?.length && !testGatewaySession) {
    return (
      <div className="container py-5">
        <EmptyState
          icon="bi-bag-check"
          title="No items to checkout"
          description="Add products to your cart before proceeding to checkout."
          actionText="Browse Products"
          actionLink="/products"
        />
      </div>
    );
  }

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/users/addresses', newAddress);
      toast.success('Delivery address saved.');
      setShowNewAddress(false);
      await loadAddresses();
      setSelectedAddressId(data.address._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save address.');
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      toast.error('Please select or add a delivery address.');
      return;
    }
    setPlacingOrder(true);

    try {
      const { data } = await api.post('/orders', {
        addressId: selectedAddressId,
        paymentMethod,
        couponCode: cart.couponCode,
        notes
      });

      const createdOrder = data.order;

      if (paymentMethod === 'COD') {
        await fetchCart();
        toast.success(`Order ${createdOrder.orderNumber} placed!`);
        navigate(`/orders/${createdOrder._id}`);
        return;
      }

      if (paymentMethod === 'ONLINE_TEST') {
        const { data: session } = await api.post('/payments/create-test-session', {
          orderId: createdOrder._id
        });
        setTestGatewaySession({
          orderId: createdOrder._id,
          ...session
        });
        return;
      }

      // Online Payment via Razorpay
      await openRazorpayCheckout({
        order: createdOrder,
        user,
        onSuccess: async () => {
          await fetchCart();
          toast.success('Razorpay payment verified and order confirmed!');
          navigate(`/orders/${createdOrder._id}`);
        },
        onFailure: (msg) => {
          toast.error(msg);
          navigate(`/orders/${createdOrder._id}`);
        }
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to place order.');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleAuthorizeTestPayment = async (channel) => {
    if (!testGatewaySession) return;
    setProcessingTestPay(true);
    try {
      await api.post('/payments/verify-test', {
        orderId: testGatewaySession.orderId,
        gatewayOrderId: testGatewaySession.gatewayOrderId,
        gatewayPaymentId: testGatewaySession.gatewayPaymentId,
        challengeSignature: testGatewaySession.challengeSignature,
        paymentChannel: channel
      });
      await fetchCart();
      toast.success('Online payment verified and order confirmed!');
      const targetOrderId = testGatewaySession.orderId;
      setTestGatewaySession(null);
      navigate(`/orders/${targetOrderId}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment verification failed.');
    } finally {
      setProcessingTestPay(false);
    }
  };

  const handleCancelTestPayment = async () => {
    if (!testGatewaySession) return;
    setProcessingTestPay(true);
    try {
      await api.post('/payments/fail', {
        orderId: testGatewaySession.orderId,
        reason: 'Online payment cancelled by customer'
      });
      toast.warning('Payment cancelled. Reserved stock has been released.');
      setTestGatewaySession(null);
    } catch (err) {
      toast.error('Could not cancel pending payment.');
    } finally {
      setProcessingTestPay(false);
    }
  };

  const onlineOptionValue = razorpayEnabled ? 'RAZORPAY' : testPaymentEnabled ? 'ONLINE_TEST' : null;

  return (
    <div className="container py-4 py-md-5">
      <h3 className="fw-bold text-navy mb-4">Checkout</h3>
      <div className="row g-4">
        <div className="col-lg-8">
          {/* Delivery Address */}
          <div className="shopez-card p-4 mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold text-navy mb-0">1. Delivery Address</h5>
              <button
                type="button"
                className="btn btn-sm btn-shopez-outline"
                onClick={() => setShowNewAddress((s) => !s)}
              >
                {showNewAddress ? 'Cancel' : '+ Add New Address'}
              </button>
            </div>

            {addresses.length > 0 && (
              <div className="row g-3 mb-3">
                {addresses.map((addr) => (
                  <div className="col-md-6" key={addr._id}>
                    <label
                      className={`d-block p-3 rounded-3 border h-100 cursor-pointer ${
                        selectedAddressId === addr._id ? 'border-primary bg-purple-soft bg-opacity-10' : ''
                      }`}
                    >
                      <div className="form-check">
                        <input
                          type="radio"
                          name="addressId"
                          className="form-check-input"
                          checked={selectedAddressId === addr._id}
                          onChange={() => setSelectedAddressId(addr._id)}
                        />
                        <span className="fw-bold text-navy">{addr.fullName}</span>
                        <span className="badge bg-light text-navy border ms-2">{addr.label}</span>
                      </div>
                      <div className="small text-muted mt-2">
                        {addr.street}
                        {addr.landmark ? `, ${addr.landmark}` : ''}
                        <br />
                        {addr.city}, {addr.state} - {addr.postalCode}
                        <br />
                        Phone: {addr.phone}
                      </div>
                    </label>
                  </div>
                ))}
              </div>
            )}

            {showNewAddress && (
              <form onSubmit={handleSaveAddress} className="border-top pt-3 mt-2">
                <h6 className="fw-bold text-navy mb-3">New Delivery Address</h6>
                <div className="row g-2">
                  <div className="col-md-6">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Full Name"
                      required
                      value={newAddress.fullName}
                      onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
                    />
                  </div>
                  <div className="col-md-6">
                    <input
                      type="tel"
                      className="form-control form-control-sm"
                      placeholder="Phone Number"
                      required
                      value={newAddress.phone}
                      onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                    />
                  </div>
                  <div className="col-12">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="House / Street / Area"
                      required
                      value={newAddress.street}
                      onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="City"
                      required
                      value={newAddress.city}
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="State"
                      required
                      value={newAddress.state}
                      onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                    />
                  </div>
                  <div className="col-md-4">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Postal Code"
                      required
                      value={newAddress.postalCode}
                      onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-shopez-purple btn-sm mt-3">
                  Save Address
                </button>
              </form>
            )}
          </div>

          {/* Payment Method */}
          <div className="shopez-card p-4">
            <h5 className="fw-bold text-navy mb-3">2. Payment Method</h5>
            <div className="row g-3">
              <div className="col-md-6">
                <label
                  className={`d-block p-3 rounded-3 border h-100 ${
                    paymentMethod === 'COD' ? 'border-primary bg-purple-soft bg-opacity-10' : ''
                  }`}
                >
                  <div className="form-check">
                    <input
                      type="radio"
                      name="paymentMethod"
                      className="form-check-input"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                    />
                    <span className="fw-bold text-navy">Cash on Delivery (COD)</span>
                  </div>
                  <small className="text-muted d-block mt-1">
                    Pay with cash or UPI when your order arrives with OTP verification.
                  </small>
                </label>
              </div>
              <div className="col-md-6">
                <label
                  className={`d-block p-3 rounded-3 border h-100 ${
                    paymentMethod === onlineOptionValue ? 'border-primary bg-purple-soft bg-opacity-10' : ''
                  } ${!onlineOptionValue ? 'opacity-75' : ''}`}
                >
                  <div className="form-check">
                    <input
                      type="radio"
                      name="paymentMethod"
                      className="form-check-input"
                      disabled={!onlineOptionValue}
                      checked={Boolean(onlineOptionValue && paymentMethod === onlineOptionValue)}
                      onChange={() => onlineOptionValue && setPaymentMethod(onlineOptionValue)}
                    />
                    <span className="fw-bold text-navy">
                      Razorpay Online Payment {razorpayEnabled ? '(Live)' : '(Test Checkout)'}
                    </span>
                  </div>
                  <small className="text-muted d-block mt-1">
                    {razorpayEnabled
                      ? 'Pay securely via Razorpay (Cards, UPI, NetBanking, Wallets) with verified signature confirmation.'
                      : testPaymentEnabled
                      ? 'Razorpay Test Mode: Pay amount via UPI, Card, or NetBanking with server HMAC verification (add RAZORPAY_KEY_ID & SECRET in backend/.env for live Razorpay).'
                      : 'Configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET on backend to enable.'}
                  </small>
                </label>
              </div>
            </div>

            <div className="mt-3">
              <label className="form-label small fw-semibold text-navy">Delivery Instructions (Optional)</label>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="e.g. Ring the doorbell or leave at security gate"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="col-lg-4">
          <div className="shopez-card p-4">
            <h5 className="fw-bold text-navy mb-3">Order Summary</h5>
            <div className="d-flex flex-column gap-2 mb-3">
              {cart.items.map((item) => (
                <div key={item._id} className="d-flex justify-content-between small">
                  <span className="text-truncate me-2">
                    {item.product?.name} × {item.quantity}
                  </span>
                  <span className="fw-semibold">{formatCurrency(item.itemTotal)}</span>
                </div>
              ))}
            </div>

            <div className="input-group input-group-sm mb-3">
              <input
                type="text"
                className="form-control text-uppercase"
                placeholder="Coupon code"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-shopez-purple"
                onClick={async () => {
                  try {
                    await applyCoupon(couponCode);
                    setCouponCode('');
                  } catch (err) {
                    toast.error(err.response?.data?.message || 'Invalid coupon');
                  }
                }}
              >
                Apply
              </button>
            </div>
            {cart.couponCode && (
              <div className="d-flex justify-content-between small text-purple mb-2">
                <span>Coupon: {cart.couponCode}</span>
                <button type="button" className="btn btn-link btn-sm p-0 text-danger" onClick={removeCoupon}>
                  Remove
                </button>
              </div>
            )}

            <hr />
            <div className="d-flex justify-content-between small mb-2">
              <span className="text-muted">Subtotal</span>
              <span>{formatCurrency(cart.subtotal)}</span>
            </div>
            <div className="d-flex justify-content-between small mb-2">
              <span className="text-muted">Discount</span>
              <span className="text-success">- {formatCurrency(cart.discountAmount)}</span>
            </div>
            <div className="d-flex justify-content-between small mb-3">
              <span className="text-muted">Delivery</span>
              <span>{cart.deliveryCharge === 0 ? 'FREE' : formatCurrency(cart.deliveryCharge)}</span>
            </div>
            <div className="d-flex justify-content-between align-items-center mb-4">
              <span className="fw-bold text-navy">Grand Total</span>
              <span className="fs-4 fw-bold text-purple">{formatCurrency(cart.totalAmount)}</span>
            </div>

            <button
              type="button"
              disabled={placingOrder || cart.hasStockIssues}
              onClick={handlePlaceOrder}
              className="btn btn-shopez-primary w-100 py-2"
            >
              {placingOrder
                ? 'Processing...'
                : paymentMethod === 'COD'
                ? `Place Order (${formatCurrency(cart.totalAmount)} COD)`
                : `Pay ${formatCurrency(cart.totalAmount)} via Razorpay`}
            </button>
          </div>
        </div>
      </div>

      <TestPaymentModal
        session={testGatewaySession}
        processing={processingTestPay}
        onAuthorize={handleAuthorizeTestPayment}
        onCancel={handleCancelTestPayment}
      />
    </div>
  );
};

export default CheckoutPage;
