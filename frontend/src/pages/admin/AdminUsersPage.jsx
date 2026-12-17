import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { adminNavItems } from './AdminDashboard';
import { formatCurrency } from '../../utils/formatters';

const AdminUsersPage = () => {
  const [tab, setTab] = useState('sellers');
  const [users, setUsers] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [partners, setPartners] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const loadAll = async () => {
    try {
      const [uRes, sRes, dRes] = await Promise.all([
        api.get('/admin/users', { params: { search, role: roleFilter } }),
        api.get('/admin/sellers'),
        api.get('/admin/delivery-partners')
      ]);
      setUsers(uRes.data.users || []);
      setSellers(sRes.data.sellers || []);
      setPartners(dRes.data.deliveryPartners || []);
    } catch (err) {
      toast.error('Failed to load user records.');
    }
  };

  useEffect(() => {
    loadAll();
  }, [search, roleFilter]);

  const toggleUserActive = async (user) => {
    try {
      await api.put(`/admin/users/${user._id}`, { isActive: !user.isActive });
      toast.success(`Account ${!user.isActive ? 'activated' : 'deactivated'}.`);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    }
  };

  const updateSellerStatus = async (sellerId, verificationStatus) => {
    try {
      await api.put(`/admin/sellers/${sellerId}/status`, { verificationStatus });
      toast.success(`Seller marked as ${verificationStatus}.`);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed.');
    }
  };

  const togglePartnerVerified = async (partner) => {
    try {
      await api.put(`/admin/delivery-partners/${partner._id}`, { isVerified: !partner.isVerified });
      toast.success('Delivery partner updated.');
      loadAll();
    } catch (err) {
      toast.error('Update failed.');
    }
  };

  return (
    <DashboardLayout title="Users, Sellers & Delivery Partners" navItems={adminNavItems}>
      <div className="d-flex flex-wrap gap-2 mb-4">
        {[
          { key: 'sellers', label: `Seller Applications (${sellers.length})` },
          { key: 'users', label: `All Users (${users.length})` },
          { key: 'delivery', label: `Delivery Partners (${partners.length})` }
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`btn btn-sm px-3 ${tab === t.key ? 'btn-shopez-purple' : 'btn-outline-secondary'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'sellers' && (
        <div className="shopez-card p-4">
          <h6 className="fw-bold text-navy mb-3">Seller Verification & Performance</h6>
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Business</th>
                  <th>Owner</th>
                  <th>Sales / Earnings</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sellers.map((s) => (
                  <tr key={s._id}>
                    <td>
                      <div className="fw-bold text-navy">{s.businessName}</div>
                      <small className="text-muted">GST: {s.gstNumber || 'N/A'}</small>
                    </td>
                    <td className="small">
                      {s.user?.name}
                      <div className="text-muted">{s.user?.email}</div>
                    </td>
                    <td className="small">
                      Sales: <strong>{formatCurrency(s.totalSales)}</strong>
                      <div>Net: {formatCurrency(s.totalEarnings)}</div>
                    </td>
                    <td>
                      <StatusBadge status={s.verificationStatus} />
                    </td>
                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-1 flex-wrap">
                        {s.verificationStatus !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => updateSellerStatus(s._id, 'approved')}
                            className="btn btn-success btn-sm"
                          >
                            Approve
                          </button>
                        )}
                        {s.verificationStatus === 'pending' && (
                          <button
                            type="button"
                            onClick={() => updateSellerStatus(s._id, 'rejected')}
                            className="btn btn-outline-danger btn-sm"
                          >
                            Reject
                          </button>
                        )}
                        {s.verificationStatus === 'approved' && (
                          <button
                            type="button"
                            onClick={() => updateSellerStatus(s._id, 'suspended')}
                            className="btn btn-outline-warning btn-sm"
                          >
                            Suspend
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="shopez-card p-4">
          <div className="row g-2 mb-3">
            <div className="col-md-5">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search by name, email, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-md-3">
              <select
                className="form-select form-select-sm"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="">All Roles</option>
                <option value="customer">Customer</option>
                <option value="seller">Seller</option>
                <option value="delivery">Delivery</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>

          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Account</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="fw-semibold">{u.name}</td>
                    <td className="small">{u.email}</td>
                    <td className="small">{u.phone}</td>
                    <td>
                      <span className="badge bg-purple-soft text-capitalize">{u.role}</span>
                    </td>
                    <td>
                      <span className={`badge ${u.isActive ? 'bg-success' : 'bg-danger'}`}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u)}
                        className={`btn btn-sm ${u.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'delivery' && (
        <div className="shopez-card p-4">
          <h6 className="fw-bold text-navy mb-3">Registered Delivery Partners</h6>
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Partner</th>
                  <th>Vehicle</th>
                  <th>Deliveries</th>
                  <th>Earnings</th>
                  <th>Status</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {partners.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="fw-bold">{p.user?.name}</div>
                      <small className="text-muted">{p.user?.phone}</small>
                    </td>
                    <td className="small text-capitalize">
                      {p.vehicleType} ({p.vehicleNumber || '—'})
                    </td>
                    <td>{p.totalDeliveries}</td>
                    <td className="fw-semibold">{formatCurrency(p.totalEarnings)}</td>
                    <td>
                      <span className={`badge ${p.isVerified ? 'bg-success' : 'bg-warning text-dark'}`}>
                        {p.isVerified ? 'Verified' : 'Unverified'}
                      </span>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        onClick={() => togglePartnerVerified(p)}
                        className="btn btn-sm btn-shopez-outline"
                      >
                        {p.isVerified ? 'Revoke Verification' : 'Verify Partner'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminUsersPage;
