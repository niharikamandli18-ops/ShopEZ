import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import { getRoleHomePath } from '../../utils/formatters';

const RegisterPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { register } = useAuth();

  const initialRole = ['customer', 'seller', 'delivery'].includes(searchParams.get('role'))
    ? searchParams.get('role')
    : 'customer';

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: initialRole,
    businessName: '',
    gstNumber: '',
    vehicleType: 'bike',
    vehicleNumber: '',
    licenseNumber: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const r = searchParams.get('role');
    if (['customer', 'seller', 'delivery'].includes(r)) {
      setForm((prev) => ({ ...prev, role: r }));
    }
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        password: form.password,
        role: form.role
      };
      if (form.role === 'seller') {
        payload.businessName = form.businessName;
        payload.gstNumber = form.gstNumber;
      } else if (form.role === 'delivery') {
        payload.vehicleType = form.vehicleType;
        payload.vehicleNumber = form.vehicleNumber;
        payload.licenseNumber = form.licenseNumber;
      }

      const data = await register(payload);
      toast.success(
        form.role === 'seller'
          ? 'Seller account registered! Awaiting administrator approval.'
          : 'Welcome to ShopEZ!'
      );
      navigate(getRoleHomePath(data.user.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-6">
          <div className="shopez-card p-4 p-md-5">
            <div className="text-center mb-4">
              <h3 className="fw-bold text-navy mb-1">Create Your ShopEZ Account</h3>
              <p className="text-muted small mb-0">Join as a Customer, Seller, or Delivery Partner</p>
            </div>

            {error && <div className="alert alert-danger py-2 small">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold small text-navy">Account Type</label>
                <div className="row g-2">
                  {[
                    { value: 'customer', label: 'Customer', icon: 'bi-bag-heart' },
                    { value: 'seller', label: 'Seller', icon: 'bi-shop' },
                    { value: 'delivery', label: 'Delivery Partner', icon: 'bi-truck' }
                  ].map((opt) => (
                    <div className="col-4" key={opt.value}>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, role: opt.value })}
                        className={`btn w-100 py-2 small fw-semibold ${
                          form.role === opt.value ? 'btn-shopez-purple' : 'btn-outline-secondary'
                        }`}
                      >
                        <i className={`bi ${opt.icon} d-block fs-5 mb-1`} />
                        {opt.label}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="row g-3">
                <div className="col-md-6">
                  <label htmlFor="reg-name" className="form-label fw-semibold small text-navy">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    className="form-control"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="reg-phone" className="form-label fw-semibold small text-navy">
                    Phone Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    className="form-control"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <label htmlFor="reg-email" className="form-label fw-semibold small text-navy">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    className="form-control"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="reg-password" className="form-label fw-semibold small text-navy">
                    Password
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    className="form-control"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="reg-confirm-password" className="form-label fw-semibold small text-navy">
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm-password"
                    type="password"
                    className="form-control"
                    required
                    minLength={6}
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  />
                </div>

                {form.role === 'seller' && (
                  <>
                    <div className="col-md-7">
                      <label className="form-label fw-semibold small text-navy">Business / Store Name</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        value={form.businessName}
                        onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                      />
                    </div>
                    <div className="col-md-5">
                      <label className="form-label fw-semibold small text-navy">GST Number (Optional)</label>
                      <input
                        type="text"
                        className="form-control"
                        value={form.gstNumber}
                        onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
                      />
                    </div>
                  </>
                )}

                {form.role === 'delivery' && (
                  <>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold small text-navy">Vehicle Type</label>
                      <select
                        className="form-select"
                        value={form.vehicleType}
                        onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                      >
                        <option value="bike">Bike</option>
                        <option value="scooter">Scooter</option>
                        <option value="car">Car</option>
                        <option value="van">Van</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold small text-navy">Vehicle Number</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        value={form.vehicleNumber}
                        onChange={(e) => setForm({ ...form, vehicleNumber: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label fw-semibold small text-navy">License Number</label>
                      <input
                        type="text"
                        className="form-control"
                        required
                        value={form.licenseNumber}
                        onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                      />
                    </div>
                  </>
                )}
              </div>

              <button type="submit" disabled={submitting} className="btn btn-shopez-primary w-100 py-2 mt-4">
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>

            <div className="text-center mt-4 small">
              <span className="text-muted">Already registered? </span>
              <Link to="/login" className="text-purple fw-semibold text-decoration-none">
                Sign In
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
