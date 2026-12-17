import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [devResetInfo, setDevResetInfo] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      toast.success(data.message);
      if (data.resetToken) {
        setDevResetInfo({ token: data.resetToken, url: data.resetUrl });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to process request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="shopez-card p-4 p-md-5">
            <h3 className="fw-bold text-navy mb-2">Forgot Password</h3>
            <p className="text-muted small mb-4">
              Enter your registered email address to generate a secure password reset link.
            </p>
            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold small text-navy">Email Address</label>
                <input
                  type="email"
                  className="form-control"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button type="submit" disabled={loading} className="btn btn-shopez-primary w-100 py-2">
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>

            {devResetInfo && (
              <div className="alert alert-info mt-3 small">
                <div className="fw-bold mb-1">Development Reset Token Ready</div>
                <Link to={`/reset-password/${devResetInfo.token}`} className="btn btn-sm btn-shopez-purple mt-1">
                  Proceed to Reset Password
                </Link>
              </div>
            )}

            <div className="text-center mt-4 small">
              <Link to="/login" className="text-purple text-decoration-none fw-semibold">
                Back to Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
