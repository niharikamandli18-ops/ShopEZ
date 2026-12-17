import { useState } from 'react';
import { formatCurrency } from '../utils/formatters';

const TestPaymentModal = ({ session, processing, onAuthorize, onCancel }) => {
  const [paymentChannel, setPaymentChannel] = useState('UPI');
  const [upiId, setUpiId] = useState('customer@upi');

  if (!session) return null;

  return (
    <div
      className="modal show d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(11, 19, 43, 0.65)' }}
    >
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
          <div
            className="modal-header text-white border-0"
            style={{ background: 'linear-gradient(135deg, #14213d 0%, #6d28d9 100%)' }}
          >
            <div>
              <h5 className="modal-title fw-bold mb-0">Razorpay Checkout (Test Mode)</h5>
              <small className="opacity-75">
                Order #{session.orderNumber} • Server HMAC Verified
              </small>
            </div>
            <span className="badge bg-light text-navy fw-bold fs-6">
              {formatCurrency(session.amount)}
            </span>
          </div>

          <div className="modal-body p-4">
            <div className="btn-group w-100 mb-3">
              {['UPI', 'CARD', 'NETBANKING'].map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setPaymentChannel(ch)}
                  className={`btn btn-sm ${
                    paymentChannel === ch ? 'btn-shopez-purple' : 'btn-outline-secondary'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>

            {paymentChannel === 'UPI' && (
              <div className="mb-3">
                <label className="form-label small fw-semibold text-navy">UPI ID / VPA</label>
                <input
                  type="text"
                  className="form-control"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="username@upi"
                />
              </div>
            )}

            {paymentChannel === 'CARD' && (
              <div className="alert alert-light border small mb-3">
                <div className="fw-semibold text-navy mb-1">Test Card Tokenization</div>
                <div>Simulated test card authorization (no card numbers or CVV stored).</div>
              </div>
            )}

            {paymentChannel === 'NETBANKING' && (
              <div className="mb-3">
                <label className="form-label small fw-semibold text-navy">Select Bank</label>
                <select className="form-select">
                  <option>HDFC Bank (Test)</option>
                  <option>ICICI Bank (Test)</option>
                  <option>State Bank of India (Test)</option>
                </select>
              </div>
            )}

            <div className="small text-muted bg-light p-2 rounded-3 border">
              <div>
                <strong>Session ID:</strong> {session.gatewayOrderId}
              </div>
              <div>
                <strong>Verification:</strong> Server HMAC-SHA256 verified before marking paid.
              </div>
            </div>
          </div>

          <div className="modal-footer border-0 px-4 pb-4 pt-0 d-flex gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={onCancel}
              className="btn btn-outline-danger flex-grow-1"
            >
              Cancel / Fail Payment
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={() => onAuthorize(paymentChannel)}
              className="btn btn-shopez-primary flex-grow-1"
            >
              {processing
                ? 'Verifying...'
                : `Authorize & Pay ${formatCurrency(session.amount)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TestPaymentModal;
