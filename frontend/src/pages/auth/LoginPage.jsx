import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { getRoleHomePath } from '../../utils/formatters';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(form.email, form.password);
      toast.success(`Welcome back, ${data.user.name}!`);
      const redirectTo = location.state?.from?.pathname || getRoleHomePath(data.user.role);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="shopez-card p-4 p-md-5">
            <div className="text-center mb-4">
              <div
                className="mx-auto mb-3 d-inline-flex align-items-center justify-content-center rounded-3 text-white"
                style={{
                  width: 52,
                  height: 52,
                  background: 'linear-gradient(135deg, #14213d 0%, #6d28d9 100%)'
                }}
              >
                <i className="bi bi-shield-lock-fill fs-4" />
              </div>
              <h3 className="fw-bold text-navy mb-1">Sign In to ShopEZ</h3>
              <p className="text-muted small mb-0">Access your shopping, seller, delivery, or admin account</p>
            </div>

            {error && <div className="alert alert-danger py-2 small">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label htmlFor="login-email" className="form-label fw-semibold small text-navy">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  className="form-control"
                  required
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>

              <div className="mb-3">
                <div className="d-flex justify-content-between align-items-center">
                  <label htmlFor="login-password" className="form-label fw-semibold small text-navy mb-1">
                    Password
                  </label>
                  <Link to="/forgot-password" className="small text-purple text-decoration-none">
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="login-password"
                  type="password"
                  className="form-control"
                  required
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>

              <button type="submit" disabled={submitting} className="btn btn-shopez-primary w-100 py-2 mt-2">
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            <div className="text-center mt-4 small">
              <span className="text-muted">New to ShopEZ? </span>
              <Link to="/register" className="text-purple fw-semibold text-decoration-none">
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
