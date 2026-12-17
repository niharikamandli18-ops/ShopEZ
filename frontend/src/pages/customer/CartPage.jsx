import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useCart } from '../../context/CartContext';
import EmptyState from '../../components/EmptyState';
import { formatCurrency, resolveImageUrl } from '../../utils/formatters';

const CartPage = () => {
  const navigate = useNavigate();
  const { cart, updateCartQuantity, removeFromCart, applyCoupon, removeCoupon } = useCart();
  const [couponInput, setCouponInput] = useState('');
  const [applying, setApplying] = useState(false);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplying(true);
    try {
      await applyCoupon(couponInput.trim());
      setCouponInput('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid coupon code.');
    } finally {
      setApplying(false);
    }
  };

  if (!cart.items?.length) {
    return (
      <div className="container py-5">
        <EmptyState
          icon="bi-cart-x"
          title="Your shopping cart is empty"
          description="Looks like you haven't added any products yet. Explore our latest deals and essentials."
          actionText="Start Shopping"
          actionLink="/products"
        />
      </div>
    );
  }

  return (
    <div className="container py-4 py-md-5">
      <h3 className="fw-bold text-navy mb-4">Shopping Cart ({cart.items.length} items)</h3>

      {cart.hasStockIssues && (
        <div className="alert alert-warning">
          <i className="bi bi-exclamation-triangle-fill me-2" />
          One or more items exceed currently available stock. Please adjust quantities before checkout.
        </div>
      )}

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="shopez-card p-3 p-md-4 d-flex flex-column gap-3">
            {cart.items.map((item) => (
              <div key={item._id} className="row align-items-center g-3 pb-3 border-bottom">
                <div className="col-3 col-sm-2">
                  <img
                    src={resolveImageUrl(item.product?.images?.[0]?.url)}
                    alt={item.product?.name}
                    className="img-fluid rounded-3 border"
                    style={{ height: 78, width: 78, objectFit: 'cover' }}
                  />
                </div>
                <div className="col-9 col-sm-5">
                  <Link
                    to={`/products/${item.product?._id}`}
                    className="fw-bold text-navy text-decoration-none d-block"
                  >
                    {item.product?.name}
                  </Link>
                  {(item.size || item.color) && (
                    <small className="text-muted d-block">
                      {[item.size, item.color].filter(Boolean).join(' • ')}
                    </small>
                  )}
                  <small className="text-purple fw-semibold">{formatCurrency(item.unitPrice)} each</small>
                  {!item.inStock && (
                    <div className="text-danger small fw-semibold">
                      Only {item.availableStock} left in stock
                    </div>
                  )}
                </div>
                <div className="col-7 col-sm-3">
                  <div className="input-group input-group-sm">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() =>
                        item.quantity > 1
                          ? updateCartQuantity(item._id, item.quantity - 1)
                          : removeFromCart(item._id)
                      }
                    >
                      -
                    </button>
                    <input
                      type="text"
                      readOnly
                      className="form-control text-center fw-bold"
                      value={item.quantity}
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      disabled={item.quantity >= item.availableStock}
                      onClick={() => updateCartQuantity(item._id, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="col-5 col-sm-2 text-end">
                  <div className="fw-bold text-navy">{formatCurrency(item.itemTotal)}</div>
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-danger p-0 text-decoration-none"
                    onClick={() => removeFromCart(item._id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="shopez-card p-4">
            <h5 className="fw-bold text-navy mb-3">Order Summary</h5>

            <form onSubmit={handleApplyCoupon} className="mb-3">
              <label className="form-label small fw-semibold text-navy">Have a Coupon?</label>
              <div className="input-group input-group-sm">
                <input
                  type="text"
                  className="form-control text-uppercase"
                  placeholder="Enter code (e.g. WELCOME10)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                />
                <button type="submit" disabled={applying} className="btn btn-shopez-purple">
                  Apply
                </button>
              </div>
            </form>

            {cart.couponCode && (
              <div className="d-flex justify-content-between align-items-center bg-purple-soft rounded-3 px-3 py-2 mb-3 small">
                <span>
                  Coupon <strong>{cart.couponCode}</strong> applied
                </span>
                <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={removeCoupon}>
                  Remove
                </button>
              </div>
            )}

            <div className="d-flex justify-content-between mb-2 small">
              <span className="text-muted">Subtotal</span>
              <span className="fw-semibold">{formatCurrency(cart.subtotal)}</span>
            </div>
            <div className="d-flex justify-content-between mb-2 small">
              <span className="text-muted">Discount</span>
              <span className="text-success fw-semibold">- {formatCurrency(cart.discountAmount)}</span>
            </div>
            <div className="d-flex justify-content-between mb-3 small">
              <span className="text-muted">Delivery Charge</span>
              <span className="fw-semibold">
                {cart.deliveryCharge === 0 ? (
                  <span className="text-success">FREE</span>
                ) : (
                  formatCurrency(cart.deliveryCharge)
                )}
              </span>
            </div>

            <hr />

            <div className="d-flex justify-content-between align-items-center mb-4">
              <span className="fw-bold text-navy">Total Payable</span>
              <span className="fs-4 fw-bold text-purple">{formatCurrency(cart.totalAmount)}</span>
            </div>

            <button
              type="button"
              disabled={cart.hasStockIssues}
              onClick={() => navigate('/checkout')}
              className="btn btn-shopez-primary w-100 py-2"
            >
              Proceed to Checkout <i className="bi bi-arrow-right ms-1" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CartPage;
