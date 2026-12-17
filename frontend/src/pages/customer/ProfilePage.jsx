import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { formatDateTime } from '../../utils/formatters';

const ProfilePage = () => {
  const { user, refreshUser } = useAuth();
  const { notifications, markAllNotificationsRead } = useCart();

  const [profile, setProfile] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [addresses, setAddresses] = useState([]);
  const [addrForm, setAddrForm] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    landmark: '',
    city: '',
    state: '',
    postalCode: '',
    label: 'Home',
    isDefault: false
  });

  const loadAddresses = async () => {
    try {
      const { data } = await api.get('/users/addresses');
      setAddresses(data.addresses || []);
    } catch (err) {}
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', profile);
      await refreshUser();
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/change-password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      toast.success('Password changed successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password.');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users/addresses', addrForm);
      setAddrForm({
        fullName: user?.name || '',
        phone: user?.phone || '',
        street: '',
        landmark: '',
        city: '',
        state: '',
        postalCode: '',
        label: 'Home',
        isDefault: false
      });
      toast.success('Address added.');
      loadAddresses();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add address.');
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await api.delete(`/users/addresses/${id}`);
      toast.info('Address deleted.');
      loadAddresses();
    } catch (err) {
      toast.error('Failed to delete address.');
    }
  };

  const handleSetDefault = async (id) => {
    try {
      await api.put(`/users/addresses/${id}`, { isDefault: true });
      toast.success('Default address updated.');
      loadAddresses();
    } catch (err) {
      toast.error('Failed to update default address.');
    }
  };

  return (
    <div className="container py-4 py-md-5">
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-2">
        <h3 className="fw-bold text-navy mb-0">My Profile & Settings</h3>
        <div className="d-flex gap-2">
          <Link to="/orders" className="btn btn-shopez-outline btn-sm">
            My Orders
          </Link>
          <Link to="/wishlist" className="btn btn-shopez-outline btn-sm">
            My Wishlist
          </Link>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="shopez-card p-4 mb-4">
            <h5 className="fw-bold text-navy mb-3">Personal Information</h5>
            <form onSubmit={handleUpdateProfile}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Full Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Email</label>
                <input type="email" className="form-control" disabled value={user?.email || ''} />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Phone</label>
                <input
                  type="tel"
                  className="form-control"
                  required
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-shopez-primary btn-sm px-4">
                Save Changes
              </button>
            </form>
          </div>

          <div className="shopez-card p-4 mb-4">
            <h5 className="fw-bold text-navy mb-3">Change Password</h5>
            <form onSubmit={handleChangePassword}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                />
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">New Password</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={6}
                  value={passwords.newPassword}
                  onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                />
              </div>
              <button type="submit" className="btn btn-shopez-purple btn-sm px-4">
                Update Password
              </button>
            </form>
          </div>

          <div className="shopez-card p-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold text-navy mb-0">Recent Notifications</h5>
              <button type="button" className="btn btn-link btn-sm text-purple p-0" onClick={markAllNotificationsRead}>
                Mark all read
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-muted small mb-0">No notifications yet.</p>
            ) : (
              <div className="d-flex flex-column gap-2">
                {notifications.slice(0, 6).map((n) => (
                  <div key={n._id} className="p-2 rounded-3 border bg-light small">
                    <div className="fw-bold text-navy">{n.title}</div>
                    <div className="text-muted">{n.message}</div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                      {formatDateTime(n.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="shopez-card p-4">
            <h5 className="fw-bold text-navy mb-3">Saved Delivery Addresses</h5>

            {addresses.map((addr) => (
              <div key={addr._id} className="p-3 rounded-3 border mb-3 d-flex justify-content-between gap-2">
                <div className="small">
                  <div className="fw-bold text-navy">
                    {addr.fullName} <span className="badge bg-light text-navy border ms-1">{addr.label}</span>
                    {addr.isDefault && <span className="badge bg-purple-soft ms-1">Default</span>}
                  </div>
                  <div className="text-muted mt-1">
                    {addr.street}, {addr.city}, {addr.state} - {addr.postalCode}
                    <br />
                    Phone: {addr.phone}
                  </div>
                </div>
                <div className="d-flex flex-column gap-1">
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(addr._id)}
                      className="btn btn-outline-primary btn-sm"
                    >
                      Set Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr._id)}
                    className="btn btn-outline-danger btn-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}

            <form onSubmit={handleAddAddress} className="border-top pt-3 mt-3">
              <h6 className="fw-bold text-navy mb-3">Add New Address</h6>
              <div className="row g-2">
                <div className="col-md-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Full Name"
                    required
                    value={addrForm.fullName}
                    onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <input
                    type="tel"
                    className="form-control form-control-sm"
                    placeholder="Phone"
                    required
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                  />
                </div>
                <div className="col-12">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Street Address"
                    required
                    value={addrForm.street}
                    onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })}
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="City"
                    required
                    value={addrForm.city}
                    onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="State"
                    required
                    value={addrForm.state}
                    onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Postal Code"
                    required
                    value={addrForm.postalCode}
                    onChange={(e) => setAddrForm({ ...addrForm, postalCode: e.target.value })}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-shopez-primary btn-sm mt-3 px-4">
                Add Address
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
