import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { sellerNavItems } from './SellerDashboard';

const SellerProfilePage = () => {
  const [seller, setSeller] = useState(null);
  const [form, setForm] = useState({
    businessName: '',
    businessEmail: '',
    businessPhone: '',
    gstNumber: '',
    businessDescription: '',
    businessAddress: { street: '', city: '', state: '', postalCode: '', country: 'India' },
    bankDetails: { accountHolderName: '', bankName: '', accountNumberLast4: '', ifscCode: '', upiId: '' }
  });

  useEffect(() => {
    api.get('/sellers/profile').then((res) => {
      const s = res.data.seller;
      setSeller(s);
      setForm({
        businessName: s.businessName || '',
        businessEmail: s.businessEmail || '',
        businessPhone: s.businessPhone || '',
        gstNumber: s.gstNumber || '',
        businessDescription: s.businessDescription || '',
        businessAddress: {
          street: s.businessAddress?.street || '',
          city: s.businessAddress?.city || '',
          state: s.businessAddress?.state || '',
          postalCode: s.businessAddress?.postalCode || '',
          country: s.businessAddress?.country || 'India'
        },
        bankDetails: {
          accountHolderName: s.bankDetails?.accountHolderName || '',
          bankName: s.bankDetails?.bankName || '',
          accountNumberLast4: s.bankDetails?.accountNumberLast4 || '',
          ifscCode: s.bankDetails?.ifscCode || '',
          upiId: s.bankDetails?.upiId || ''
        }
      });
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/sellers/profile', form);
      setSeller(data.seller);
      toast.success('Seller business profile updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  return (
    <DashboardLayout title="Seller Business & Payout Profile" navItems={sellerNavItems}>
      <div className="shopez-card p-4">
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h5 className="fw-bold text-navy mb-0">Verification & Business Details</h5>
          {seller && <StatusBadge status={seller.verificationStatus} />}
        </div>

        <form onSubmit={handleSave}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Business Name</label>
              <input
                type="text"
                className="form-control"
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">GST Number</label>
              <input
                type="text"
                className="form-control"
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Business Email</label>
              <input
                type="email"
                className="form-control"
                value={form.businessEmail}
                onChange={(e) => setForm({ ...form, businessEmail: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-semibold">Business Phone</label>
              <input
                type="text"
                className="form-control"
                value={form.businessPhone}
                onChange={(e) => setForm({ ...form, businessPhone: e.target.value })}
              />
            </div>
            <div className="col-12">
              <label className="form-label small fw-semibold">Business Description</label>
              <textarea
                rows={2}
                className="form-control"
                value={form.businessDescription}
                onChange={(e) => setForm({ ...form, businessDescription: e.target.value })}
              />
            </div>

            <div className="col-12 mt-4">
              <h6 className="fw-bold text-navy">Business Address</h6>
            </div>
            <div className="col-md-6">
              <input
                type="text"
                className="form-control"
                placeholder="Street"
                value={form.businessAddress.street}
                onChange={(e) =>
                  setForm({ ...form, businessAddress: { ...form.businessAddress, street: e.target.value } })
                }
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                className="form-control"
                placeholder="City"
                value={form.businessAddress.city}
                onChange={(e) =>
                  setForm({ ...form, businessAddress: { ...form.businessAddress, city: e.target.value } })
                }
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                className="form-control"
                placeholder="State"
                value={form.businessAddress.state}
                onChange={(e) =>
                  setForm({ ...form, businessAddress: { ...form.businessAddress, state: e.target.value } })
                }
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                className="form-control"
                placeholder="Postal Code"
                value={form.businessAddress.postalCode}
                onChange={(e) =>
                  setForm({ ...form, businessAddress: { ...form.businessAddress, postalCode: e.target.value } })
                }
              />
            </div>

            <div className="col-12 mt-4">
              <h6 className="fw-bold text-navy">Bank & Payout Information</h6>
            </div>
            <div className="col-md-4">
              <input
                type="text"
                className="form-control"
                placeholder="Account Holder Name"
                value={form.bankDetails.accountHolderName}
                onChange={(e) =>
                  setForm({ ...form, bankDetails: { ...form.bankDetails, accountHolderName: e.target.value } })
                }
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="form-control"
                placeholder="Bank Name"
                value={form.bankDetails.bankName}
                onChange={(e) =>
                  setForm({ ...form, bankDetails: { ...form.bankDetails, bankName: e.target.value } })
                }
              />
            </div>
            <div className="col-md-2">
              <input
                type="text"
                className="form-control"
                placeholder="Last 4 Digits"
                maxLength={4}
                value={form.bankDetails.accountNumberLast4}
                onChange={(e) =>
                  setForm({ ...form, bankDetails: { ...form.bankDetails, accountNumberLast4: e.target.value } })
                }
              />
            </div>
            <div className="col-md-3">
              <input
                type="text"
                className="form-control"
                placeholder="IFSC / UPI ID"
                value={form.bankDetails.ifscCode}
                onChange={(e) =>
                  setForm({ ...form, bankDetails: { ...form.bankDetails, ifscCode: e.target.value } })
                }
              />
            </div>
          </div>

          <button type="submit" className="btn btn-shopez-primary mt-4 px-4">
            Save Business Profile
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default SellerProfilePage;
