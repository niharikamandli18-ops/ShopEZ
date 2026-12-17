import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import EmptyState from '../../components/EmptyState';
import { formatCurrency } from '../../utils/formatters';

const PAYMENT_OPTIONS = [
  {
    code: 'UPI',
    label: 'UPI Payment',
    icon: 'bi-phone',
    tag: 'Demo Instant',
    description: 'Simulate instant UPI payment (no UPI PIN required)'
  },
  {
    code: 'CREDIT_CARD',
    label: 'Credit Card',
    icon: 'bi-credit-card-2-front',
    tag: 'Demo Card',
    description: 'Simulated Credit Card authorization (no CVV or card number required)'
  },
  {
    code: 'DEBIT_CARD',
    label: 'Debit Card',
    icon: 'bi-credit-card',
    tag: 'Demo Card',
    description: 'Simulated Debit Card authorization (no PIN or CVV required)'
  },
  {
    code: 'NET_BANKING',
    label: 'Net Banking',
    icon: 'bi-bank',
    tag: 'Demo Bank',
    description: 'Simulated bank transfer (no banking password or OTP required)'
  },
  {
    code: 'COD',
    label: 'Cash on Delivery (COD)',
    icon: 'bi-cash-stack',
    tag: 'Pay at Doorstep',
    description: 'Pay in cash when your order arrives with delivery OTP confirmation'
  }
];

const createIdempotencyKey = () => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `sez-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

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

  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [couponCode, setCouponCode] = useState('');
  const [notes, setNotes] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const idempotencyKeyRef = useRef(createIdempotencyKey());
  const submitLockRef = useRef(false);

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
  }, []);

  // Refresh idempotency key when cart total or item count changes
  useEffect(() => {
    idempotencyKeyRef.current = createIdempotencyKey();
  }, [cart.totalAmount, cart.items?.length]);

  if (!cart.items?.length) {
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

  const selectedOption = PAYMENT_OPTIONS.find((opt) => opt.code === paymentMethod) || PAYMENT_OPTIONS[0];
  const isDemoOnline = paymentMethod !== 'COD';

  const handlePlaceOrder = async () => {
    if (submitLockRef.current || placingOrder) return;
    if (!selectedAddressId) {
      toast.error('Please select or add a delivery address.');
      return;
    }

    submitLockRef.current = true;
    setPlacingOrder(true);

    try {
      const { data } = await api.post('/orders', {
        addressId: selectedAddressId,
        paymentMethod,
        couponCode: cart.couponCode,
        notes,
        idempotencyKey: idempotencyKeyRef.current
      });

      await fetchCart();
      toast.success(
        isDemoOnline
          ? `Demo payment succeeded (${data.order.transactionReference})`
          : `COD Order ${data.order.orderNumber} confirmed!`
      );
      navigate(`/orders/${data.order._id}?confirmed=1`, { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete checkout.');
    } finally {
      submitLockRef.current = false;
      setPlacingOrder(false);
    }
  };

  return (
    <div className="container py-4 py-md-5">
      <h3 className="fw-bold text-navy mb-4">Checkout</h3>
      <div className="row g-4">
        <div className="col-lg-8">
          {/* 1. Delivery Address */}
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
                      className={`d-block p-3 rounded-3 border h-100 payment-option-card ${
                        selectedAddressId === addr._id ? 'selected' : ''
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

          {/* 2. Payment Method Selection */}
          <div className="shopez-card p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="fw-bold text-navy mb-0">2. Select Payment Method</h5>
              <span className="badge bg-purple-soft px-3 py-2">
                Selected: {selectedOption.label}
              </span>
            </div>

            {isDemoOnline && (
              <div className="alert alert-info border-0 bg-purple-soft d-flex align-items-center gap-2 small mb-3">
                <i className="bi bi-info-circle-fill fs-5 text-purple" />
                <div>
                  <strong>DEMO PAYMENT – NO REAL MONEY TRANSFERRED.</strong> This is an educational simulation. No
                  UPI PIN, card CVV, OTP, or banking password is collected.
                </div>
              </div>
            )}

            <div className="row g-3">
              {PAYMENT_OPTIONS.map((option) => {
                const isSelected = paymentMethod === option.code;
                return (
                  <div className={option.code === 'COD' ? 'col-12' : 'col-sm-6'} key={option.code}>
                    <label
                      className={`d-flex align-items-start gap-3 p-3 h-100 payment-option-card ${
                        isSelected ? 'selected' : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        value={option.code}
                        checked={isSelected}
                        onChange={() => setPaymentMethod(option.code)}
                        className="form-check-input mt-1 flex-shrink-0"
                      />
                      <div className="flex-grow-1">
                        <div className="d-flex justify-content-between align-items-center gap-2">
                          <span className="fw-bold text-navy">
                            <i className={`bi ${option.icon} text-purple me-2`} />
                            {option.label}
                          </span>
                          <span className="badge bg-light text-navy border small">{option.tag}</span>
                        </div>
                        <small className="text-muted d-block mt-1">{option.description}</small>
                      </div>
                    </label>
                  </div>
                );
              })}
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

        {/* Summary & Action */}
        <div className="col-lg-4">
          <div className="shopez-card p-4 sticky-lg-top" style={{ top: 88 }}>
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
              <span className="text-muted">Payment Method</span>
              <span className="fw-semibold text-navy">{selectedOption.label}</span>
            </div>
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
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="fw-bold text-navy">Grand Total</span>
              <span className="fs-4 fw-bold text-purple">{formatCurrency(cart.totalAmount)}</span>
            </div>

            {isDemoOnline && (
              <div className="small text-center text-muted mb-2">
                <i className="bi bi-shield-check text-success me-1" />
                DEMO PAYMENT – NO REAL MONEY TRANSFERRED
              </div>
            )}

            <button
              type="button"
              disabled={placingOrder || cart.hasStockIssues}
              onClick={handlePlaceOrder}
              className="btn btn-shopez-primary w-100 py-2"
            >
              {placingOrder
                ? isDemoOnline
                  ? 'Processing Demo Payment...'
                  : 'Confirming Order...'
                : isDemoOnline
                ? `Pay Now (${formatCurrency(cart.totalAmount)})`
                : `Confirm Cash on Delivery (${formatCurrency(cart.totalAmount)})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
