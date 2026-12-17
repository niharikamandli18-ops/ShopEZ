import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { adminNavItems } from './AdminDashboard';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const AdminFinancePage = () => {
  const [settings, setSettings] = useState({
    defaultCommissionRate: 10,
    deliveryCharge: 49,
    freeDeliveryThreshold: 499,
    deliveryPartnerPayoutPerOrder: 40
  });
  const [payouts, setPayouts] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [txRef, setTxRef] = useState({});

  const loadFinance = async () => {
    try {
      const [sRes, poRes, cRes, payRes] = await Promise.all([
        api.get('/admin/settings'),
        api.get('/admin/payouts'),
        api.get('/admin/commissions'),
        api.get('/admin/payments')
      ]);
      if (sRes.data.settings) setSettings(sRes.data.settings);
      setPayouts(poRes.data.payouts || []);
      setCommissions(cRes.data.commissions || []);
      setPayments(payRes.data.payments || []);
    } catch (err) {
      toast.error('Failed to load financial records.');
    }
  };

  useEffect(() => {
    loadFinance();
  }, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', settings);
      toast.success('Platform commission & delivery settings saved.');
    } catch (err) {
      toast.error('Failed to save settings.');
    }
  };

  const handlePayout = async (id, status) => {
    try {
      await api.put(`/admin/payouts/${id}`, {
        status,
        transactionReference: txRef[id] || `TXN-${Date.now().toString(36).toUpperCase()}`
      });
      toast.success(`Payout marked ${status}.`);
      loadFinance();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payout update failed.');
    }
  };

  return (
    <DashboardLayout title="Financials, Commissions & Payouts" navItems={adminNavItems}>
      <div className="shopez-card p-4 mb-4">
        <h6 className="fw-bold text-navy mb-3">Platform Commission & Delivery Charge Configuration</h6>
        <form onSubmit={saveSettings} className="row g-3 align-items-end">
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Default Commission (%)</label>
            <input
              type="number"
              className="form-control form-control-sm"
              min={0}
              max={50}
              value={settings.defaultCommissionRate}
              onChange={(e) => setSettings({ ...settings, defaultCommissionRate: Number(e.target.value) })}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Delivery Charge (₹)</label>
            <input
              type="number"
              className="form-control form-control-sm"
              min={0}
              value={settings.deliveryCharge}
              onChange={(e) => setSettings({ ...settings, deliveryCharge: Number(e.target.value) })}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Free Delivery Above (₹)</label>
            <input
              type="number"
              className="form-control form-control-sm"
              min={0}
              value={settings.freeDeliveryThreshold}
              onChange={(e) => setSettings({ ...settings, freeDeliveryThreshold: Number(e.target.value) })}
            />
          </div>
          <div className="col-md-3">
            <button type="submit" className="btn btn-shopez-primary btn-sm w-100">
              Save Settings
            </button>
          </div>
        </form>
      </div>

      <div className="shopez-card p-4 mb-4">
        <h6 className="fw-bold text-navy mb-3">Seller Payout Requests</h6>
        {payouts.length === 0 ? (
          <p className="text-muted small mb-0">No payout requests yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Seller</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Status</th>
                  <th>Reference</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p._id}>
                    <td className="fw-semibold">{p.seller?.businessName}</td>
                    <td className="fw-bold text-purple">{formatCurrency(p.amount)}</td>
                    <td className="small text-capitalize">{p.payoutMethod.replace(/_/g, ' ')}</td>
                    <td>
                      <StatusBadge status={p.status} />
                    </td>
                    <td>
                      {p.status === 'pending' || p.status === 'processing' ? (
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Bank Ref #"
                          value={txRef[p._id] || ''}
                          onChange={(e) => setTxRef({ ...txRef, [p._id]: e.target.value })}
                        />
                      ) : (
                        <span className="small">{p.transactionReference || '—'}</span>
                      )}
                    </td>
                    <td className="text-end">
                      {(p.status === 'pending' || p.status === 'processing') && (
                        <div className="d-flex justify-content-end gap-1">
                          <button
                            type="button"
                            onClick={() => handlePayout(p._id, 'paid')}
                            className="btn btn-sm btn-success"
                          >
                            Mark Paid
                          </button>
                          <button
                            type="button"
                            onClick={() => handlePayout(p._id, 'rejected')}
                            className="btn btn-sm btn-outline-danger"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="shopez-card p-4">
            <h6 className="fw-bold text-navy mb-3">Recent Commissions</h6>
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Seller</th>
                    <th>Commission</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {commissions.slice(0, 12).map((c) => (
                    <tr key={c._id}>
                      <td className="small">{c.order?.orderNumber}</td>
                      <td className="small">{c.seller?.businessName}</td>
                      <td className="fw-semibold">{formatCurrency(c.commissionAmount)}</td>
                      <td>
                        <StatusBadge status={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="shopez-card p-4">
            <h6 className="fw-bold text-navy mb-3">Payment Transactions</h6>
            <div className="table-responsive">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Method</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.slice(0, 12).map((pay) => (
                    <tr key={pay._id}>
                      <td className="small">
                        {pay.order?.orderNumber}
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {formatDateTime(pay.createdAt)}
                        </div>
                      </td>
                      <td className="small">{pay.method}</td>
                      <td className="fw-bold">{formatCurrency(pay.amount)}</td>
                      <td>
                        <StatusBadge status={pay.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminFinancePage;
