import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { sellerNavItems } from './SellerDashboard';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const SellerEarningsPage = () => {
  const [data, setData] = useState({ summary: {}, commissions: [], payouts: [] });
  const [amount, setAmount] = useState('');
  const [payoutMethod, setPayoutMethod] = useState('bank_transfer');
  const [loading, setLoading] = useState(true);

  const loadEarnings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/sellers/earnings');
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load earnings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEarnings();
  }, []);

  const handleRequestPayout = async (e) => {
    e.preventDefault();
    try {
      await api.post('/sellers/payouts', { amount: Number(amount), payoutMethod });
      toast.success('Payout request submitted!');
      setAmount('');
      loadEarnings();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payout request failed.');
    }
  };

  const s = data.summary || {};

  return (
    <DashboardLayout title="Seller Earnings & Payouts" navItems={sellerNavItems}>
      <div className="row g-3 mb-4">
        {[
          { label: 'Total Sales', val: formatCurrency(s.totalSales) },
          { label: 'Commission Deducted', val: formatCurrency(s.totalCommissionDeducted) },
          { label: 'Net Earnings', val: formatCurrency(s.netEarnings) },
          { label: 'Available for Payout', val: formatCurrency(s.pendingPayout) },
          { label: 'Total Paid Out', val: formatCurrency(s.paidOut) }
        ].map((card, i) => (
          <div className="col-6 col-md-4 col-lg" key={i}>
            <div className="shopez-stat-card h-100">
              <div className="small text-muted">{card.label}</div>
              <div className="fs-5 fw-bold text-navy mt-1">{card.val}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="shopez-card p-4">
            <h6 className="fw-bold text-navy mb-3">Request Payout</h6>
            <form onSubmit={handleRequestPayout}>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Amount (₹)</label>
                <input
                  type="number"
                  className="form-control"
                  required
                  min={1}
                  max={s.pendingPayout || 0}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                <small className="text-muted">Max available: {formatCurrency(s.pendingPayout)}</small>
              </div>
              <div className="mb-3">
                <label className="form-label small fw-semibold">Payout Method</label>
                <select
                  className="form-select"
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value)}
                >
                  <option value="bank_transfer">Bank Transfer (NEFT/IMPS)</option>
                  <option value="upi">UPI</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={!s.pendingPayout || s.pendingPayout <= 0}
                className="btn btn-shopez-primary w-100"
              >
                Request Withdrawal
              </button>
            </form>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="shopez-card p-4 mb-4">
            <h6 className="fw-bold text-navy mb-3">Payout History</h6>
            {loading ? (
              <div className="skeleton" style={{ height: 120 }} />
            ) : data.payouts.length === 0 ? (
              <p className="text-muted small mb-0">No payouts requested yet.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-sm align-middle">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Amount</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payouts.map((p) => (
                      <tr key={p._id}>
                        <td className="small text-muted">{formatDateTime(p.createdAt)}</td>
                        <td className="fw-bold">{formatCurrency(p.amount)}</td>
                        <td className="text-capitalize small">{p.payoutMethod.replace(/_/g, ' ')}</td>
                        <td className="small">{p.transactionReference || '—'}</td>
                        <td>
                          <StatusBadge status={p.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="shopez-card p-4">
            <h6 className="fw-bold text-navy mb-3">Order Commission Breakdown</h6>
            <div className="table-responsive">
              <table className="table table-sm align-middle">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Gross</th>
                    <th>Commission</th>
                    <th>Net Earning</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.commissions.map((c) => (
                    <tr key={c._id}>
                      <td className="small fw-semibold">{c.order?.orderNumber || '—'}</td>
                      <td>{formatCurrency(c.grossAmount)}</td>
                      <td className="text-danger small">
                        -{formatCurrency(c.commissionAmount)} ({c.commissionRate}%)
                      </td>
                      <td className="fw-bold text-success">{formatCurrency(c.netAmount)}</td>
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
      </div>
    </DashboardLayout>
  );
};

export default SellerEarningsPage;
