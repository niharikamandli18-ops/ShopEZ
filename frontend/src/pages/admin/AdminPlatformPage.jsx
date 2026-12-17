import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import { adminNavItems } from './AdminDashboard';
import { formatCurrency, formatDate } from '../../utils/formatters';

const AdminPlatformPage = () => {
  const [banners, setBanners] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [bannerForm, setBannerForm] = useState({
    title: '',
    subtitle: '',
    badge: 'FEATURED',
    ctaText: 'Shop Now',
    ctaLink: '/products'
  });
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'percentage',
    discountValue: 10,
    minOrderAmount: 500,
    maxDiscountAmount: 500,
    validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  });
  const [broadcast, setBroadcast] = useState({ role: 'all', title: '', message: '' });

  const loadData = async () => {
    try {
      const [bRes, cRes] = await Promise.all([api.get('/admin/banners'), api.get('/admin/coupons')]);
      setBanners(bRes.data.banners || []);
      setCoupons(cRes.data.coupons || []);
    } catch (err) {
      toast.error('Failed to load platform promotions.');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const createBanner = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/banners', bannerForm);
      setBannerForm({ title: '', subtitle: '', badge: 'FEATURED', ctaText: 'Shop Now', ctaLink: '/products' });
      toast.success('Banner created.');
      loadData();
    } catch (err) {
      toast.error('Failed to create banner.');
    }
  };

  const createCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/coupons', couponForm);
      setCouponForm({ ...couponForm, code: '', description: '' });
      toast.success('Coupon created.');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create coupon.');
    }
  };

  const sendBroadcast = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/admin/notifications/broadcast', broadcast);
      toast.success(data.message);
      setBroadcast({ role: 'all', title: '', message: '' });
    } catch (err) {
      toast.error('Broadcast failed.');
    }
  };

  return (
    <DashboardLayout title="Banners, Coupons & Notifications" navItems={adminNavItems}>
      <div className="row g-4 mb-4">
        <div className="col-lg-5">
          <div className="shopez-card p-4 h-100">
            <h6 className="fw-bold text-navy mb-3">Add Homepage Banner</h6>
            <form onSubmit={createBanner}>
              <input
                type="text"
                className="form-control form-control-sm mb-2"
                placeholder="Banner Title"
                required
                value={bannerForm.title}
                onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
              />
              <input
                type="text"
                className="form-control form-control-sm mb-2"
                placeholder="Subtitle"
                value={bannerForm.subtitle}
                onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
              />
              <div className="row g-2 mb-3">
                <div className="col-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Badge"
                    value={bannerForm.badge}
                    onChange={(e) => setBannerForm({ ...bannerForm, badge: e.target.value })}
                  />
                </div>
                <div className="col-6">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="CTA Link"
                    value={bannerForm.ctaLink}
                    onChange={(e) => setBannerForm({ ...bannerForm, ctaLink: e.target.value })}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-shopez-primary btn-sm w-100">
                Publish Banner
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="shopez-card p-4 h-100">
            <h6 className="fw-bold text-navy mb-3">Active Homepage Banners</h6>
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Badge</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {banners.map((b) => (
                    <tr key={b._id}>
                      <td>
                        <div className="fw-semibold">{b.title}</div>
                        <small className="text-muted">{b.subtitle}</small>
                      </td>
                      <td>
                        <span className="badge bg-purple-soft">{b.badge}</span>
                      </td>
                      <td className="text-end">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete(`/admin/banners/${b._id}`);
                            loadData();
                          }}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-lg-5">
          <div className="shopez-card p-4">
            <h6 className="fw-bold text-navy mb-3">Create Promotional Coupon</h6>
            <form onSubmit={createCoupon}>
              <input
                type="text"
                className="form-control form-control-sm text-uppercase mb-2"
                placeholder="Code (e.g. SAVE15)"
                required
                value={couponForm.code}
                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
              />
              <input
                type="text"
                className="form-control form-control-sm mb-2"
                placeholder="Description"
                value={couponForm.description}
                onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
              />
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <select
                    className="form-select form-select-sm"
                    value={couponForm.discountType}
                    onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed (₹)</option>
                  </select>
                </div>
                <div className="col-6">
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder="Value"
                    required
                    value={couponForm.discountValue}
                    onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })}
                  />
                </div>
                <div className="col-6">
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder="Min Order ₹"
                    value={couponForm.minOrderAmount}
                    onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: Number(e.target.value) })}
                  />
                </div>
                <div className="col-6">
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    required
                    value={couponForm.validUntil}
                    onChange={(e) => setCouponForm({ ...couponForm, validUntil: e.target.value })}
                  />
                </div>
              </div>
              <button type="submit" className="btn btn-shopez-purple btn-sm w-100 mt-2">
                Create Coupon
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="shopez-card p-4">
            <h6 className="fw-bold text-navy mb-3">Coupons</h6>
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Min Order</th>
                    <th>Expires</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c._id}>
                      <td className="fw-bold text-purple">{c.code}</td>
                      <td>
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}%`
                          : formatCurrency(c.discountValue)}
                      </td>
                      <td>{formatCurrency(c.minOrderAmount)}</td>
                      <td className="small">{formatDate(c.validUntil)}</td>
                      <td className="text-end">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete(`/admin/coupons/${c._id}`);
                            loadData();
                          }}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div className="shopez-card p-4">
        <h6 className="fw-bold text-navy mb-3">Broadcast Platform Notification</h6>
        <form onSubmit={sendBroadcast} className="row g-2 align-items-end">
          <div className="col-md-2">
            <select
              className="form-select form-select-sm"
              value={broadcast.role}
              onChange={(e) => setBroadcast({ ...broadcast, role: e.target.value })}
            >
              <option value="all">All Users</option>
              <option value="customer">Customers</option>
              <option value="seller">Sellers</option>
              <option value="delivery">Delivery Partners</option>
            </select>
          </div>
          <div className="col-md-3">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Title"
              required
              value={broadcast.title}
              onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
            />
          </div>
          <div className="col-md-5">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Notification message..."
              required
              value={broadcast.message}
              onChange={(e) => setBroadcast({ ...broadcast, message: e.target.value })}
            />
          </div>
          <div className="col-md-2">
            <button type="submit" className="btn btn-shopez-primary btn-sm w-100">
              Send Alert
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default AdminPlatformPage;
