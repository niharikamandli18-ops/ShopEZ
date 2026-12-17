import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import { sellerNavItems } from './SellerDashboard';
import { formatDateTime } from '../../utils/formatters';

const SellerInventoryPage = () => {
  const [data, setData] = useState({ products: [], logs: [], alerts: { lowStock: [], outOfStock: [] } });
  const [loading, setLoading] = useState(true);
  const [adjusting, setAdjusting] = useState(null);
  const [adjForm, setAdjForm] = useState({ quantityChange: 10, changeType: 'restock', reason: '' });

  const loadInventory = async () => {
    setLoading(true);
    try {
      const res = await api.get('/sellers/inventory');
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInventory();
  }, []);

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/sellers/inventory/${adjusting._id}/adjust`, adjForm);
      toast.success('Inventory updated.');
      setAdjusting(null);
      loadInventory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Adjustment failed.');
    }
  };

  return (
    <DashboardLayout title="Inventory & Stock Logs" navItems={sellerNavItems}>
      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <div className="shopez-card p-3 border-warning">
            <h6 className="fw-bold text-warning-emphasis mb-1">
              <i className="bi bi-exclamation-triangle-fill me-2" />
              Low-Stock Alerts ({data.alerts?.lowStock?.length || 0})
            </h6>
            <small className="text-muted">
              {data.alerts?.lowStock?.map((p) => `${p.name} (${p.stock})`).join(', ') || 'No low-stock alerts'}
            </small>
          </div>
        </div>
        <div className="col-md-6">
          <div className="shopez-card p-3 border-danger">
            <h6 className="fw-bold text-danger mb-1">
              <i className="bi bi-x-octagon-fill me-2" />
              Out-of-Stock Alerts ({data.alerts?.outOfStock?.length || 0})
            </h6>
            <small className="text-muted">
              {data.alerts?.outOfStock?.map((p) => p.name).join(', ') || 'No out-of-stock products'}
            </small>
          </div>
        </div>
      </div>

      {adjusting && (
        <div className="shopez-card p-4 mb-4 border-primary">
          <h6 className="fw-bold text-navy mb-3">Adjust Stock for: {adjusting.name}</h6>
          <form onSubmit={handleAdjust} className="row g-2 align-items-end">
            <div className="col-md-3">
              <label className="form-label small">Change Type</label>
              <select
                className="form-select form-select-sm"
                value={adjForm.changeType}
                onChange={(e) => setAdjForm({ ...adjForm, changeType: e.target.value })}
              >
                <option value="restock">Restock (+)</option>
                <option value="adjustment">Manual Adjustment (+/-)</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small">Quantity Change</label>
              <input
                type="number"
                className="form-control form-control-sm"
                required
                value={adjForm.quantityChange}
                onChange={(e) => setAdjForm({ ...adjForm, quantityChange: Number(e.target.value) })}
              />
            </div>
            <div className="col-md-4">
              <label className="form-label small">Reason</label>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="e.g. Supplier shipment received"
                value={adjForm.reason}
                onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
              />
            </div>
            <div className="col-md-2 d-flex gap-1">
              <button type="submit" className="btn btn-shopez-primary btn-sm flex-grow-1">
                Apply
              </button>
              <button type="button" className="btn btn-light btn-sm" onClick={() => setAdjusting(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="shopez-card p-4 mb-4">
        <h6 className="fw-bold text-navy mb-3">Current Product Inventory</h6>
        {loading ? (
          <div className="skeleton" style={{ height: 180 }} />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Current Stock</th>
                  <th>Min Level</th>
                  <th>Reorder Pt</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p._id}>
                    <td className="fw-semibold">{p.name}</td>
                    <td className="small text-muted">{p.sku}</td>
                    <td>
                      <span
                        className={`badge ${
                          p.stock === 0
                            ? 'bg-danger'
                            : p.stock <= p.minStockLevel
                            ? 'bg-warning text-dark'
                            : 'bg-success-subtle text-success'
                        }`}
                      >
                        {p.stock}
                      </span>
                    </td>
                    <td>{p.minStockLevel}</td>
                    <td>{p.reorderPoint}</td>
                    <td className="text-end">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjusting(p);
                          setAdjForm({ quantityChange: 10, changeType: 'restock', reason: '' });
                        }}
                        className="btn btn-sm btn-shopez-outline"
                      >
                        Adjust Stock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="shopez-card p-4">
        <h6 className="fw-bold text-navy mb-3">Stock Movement History</h6>
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr>
                <th>Date</th>
                <th>Product</th>
                <th>Type</th>
                <th>Change</th>
                <th>Before → After</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((log) => (
                <tr key={log._id}>
                  <td className="small text-muted">{formatDateTime(log.createdAt)}</td>
                  <td className="fw-semibold">{log.product?.name || '—'}</td>
                  <td>
                    <span className="badge bg-light text-navy border text-capitalize">{log.changeType}</span>
                  </td>
                  <td className={log.quantityChange >= 0 ? 'text-success fw-bold' : 'text-danger fw-bold'}>
                    {log.quantityChange >= 0 ? `+${log.quantityChange}` : log.quantityChange}
                  </td>
                  <td className="small">
                    {log.previousStock} → <strong>{log.newStock}</strong>
                  </td>
                  <td className="small text-muted">{log.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default SellerInventoryPage;
