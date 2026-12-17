import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import { adminNavItems } from './AdminDashboard';
import { formatDateTime } from '../../utils/formatters';

const AdminInventoryPage = () => {
  const [data, setData] = useState({ products: [], lowStock: [], outOfStock: [], logs: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/inventory')
      .then((res) => setData(res.data))
      .catch(() => toast.error('Failed to load inventory.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout title="Platform Inventory Overview" navItems={adminNavItems}>
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="shopez-stat-card">
            <div className="small text-muted">Total Tracked SKUs</div>
            <div className="fs-3 fw-bold text-navy">{data.products.length}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="shopez-stat-card border-warning">
            <div className="small text-warning-emphasis fw-semibold">Low-Stock Products</div>
            <div className="fs-3 fw-bold text-warning-emphasis">{data.lowStock.length}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="shopez-stat-card border-danger">
            <div className="small text-danger fw-semibold">Out-of-Stock Products</div>
            <div className="fs-3 fw-bold text-danger">{data.outOfStock.length}</div>
          </div>
        </div>
      </div>

      <div className="shopez-card p-4 mb-4">
        <h6 className="fw-bold text-navy mb-3">Global Stock Levels</h6>
        {loading ? (
          <div className="skeleton" style={{ height: 200 }} />
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Seller</th>
                  <th>SKU</th>
                  <th>Stock</th>
                  <th>Min Level</th>
                  <th>Reorder Pt</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p._id}>
                    <td className="fw-semibold">{p.name}</td>
                    <td className="small">{p.seller?.businessName}</td>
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="shopez-card p-4">
        <h6 className="fw-bold text-navy mb-3">Recent Inventory Transactions</h6>
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr>
                <th>Time</th>
                <th>Product</th>
                <th>Seller</th>
                <th>Type</th>
                <th>Change</th>
                <th>New Stock</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((l) => (
                <tr key={l._id}>
                  <td className="small text-muted">{formatDateTime(l.createdAt)}</td>
                  <td className="fw-semibold">{l.product?.name}</td>
                  <td className="small">{l.seller?.businessName}</td>
                  <td>
                    <span className="badge bg-light text-navy border text-capitalize">{l.changeType}</span>
                  </td>
                  <td className={l.quantityChange >= 0 ? 'text-success fw-bold' : 'text-danger fw-bold'}>
                    {l.quantityChange >= 0 ? `+${l.quantityChange}` : l.quantityChange}
                  </td>
                  <td>{l.newStock}</td>
                  <td className="small text-muted">{l.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default AdminInventoryPage;
