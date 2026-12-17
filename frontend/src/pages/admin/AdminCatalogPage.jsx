import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { adminNavItems } from './AdminDashboard';
import { formatCurrency } from '../../utils/formatters';

const AdminCatalogPage = () => {
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [catForm, setCatForm] = useState({ name: '', icon: 'bi-tag', description: '' });
  const [brandForm, setBrandForm] = useState({ name: '', description: '' });

  const loadAll = async () => {
    try {
      const [pRes, cRes, bRes] = await Promise.all([
        api.get('/admin/products'),
        api.get('/admin/categories'),
        api.get('/admin/brands')
      ]);
      setProducts(pRes.data.products || []);
      setCategories(cRes.data.categories || []);
      setBrands(bRes.data.brands || []);
    } catch (err) {
      toast.error('Failed to load catalog.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateProduct = async (id, payload) => {
    try {
      await api.put(`/admin/products/${id}`, payload);
      toast.success('Product updated.');
      loadAll();
    } catch (err) {
      toast.error('Failed to update product.');
    }
  };

  const deleteProduct = async (id) => {
    try {
      await api.delete(`/admin/products/${id}`);
      toast.info('Product deleted.');
      loadAll();
    } catch (err) {
      toast.error('Delete failed.');
    }
  };

  const createCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', catForm);
      setCatForm({ name: '', icon: 'bi-tag', description: '' });
      toast.success('Category added.');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add category.');
    }
  };

  const createBrand = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/brands', brandForm);
      setBrandForm({ name: '', description: '' });
      toast.success('Brand added.');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add brand.');
    }
  };

  return (
    <DashboardLayout title="Catalog, Categories & Brands" navItems={adminNavItems}>
      <div className="d-flex gap-2 mb-4">
        {[
          { key: 'products', label: `Products (${products.length})` },
          { key: 'categories', label: `Categories (${categories.length})` },
          { key: 'brands', label: `Brands (${brands.length})` }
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

      {tab === 'products' && (
        <div className="shopez-card p-4">
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Seller</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Approval</th>
                  <th className="text-end">Moderation</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="fw-semibold text-navy">{p.name}</div>
                      <small className="text-muted">{p.category?.name}</small>
                    </td>
                    <td className="small">{p.seller?.businessName}</td>
                    <td>{formatCurrency(p.discountPrice ?? p.price)}</td>
                    <td>{p.stock}</td>
                    <td>
                      <StatusBadge status={p.approvalStatus} />
                    </td>
                    <td className="text-end">
                      <div className="d-flex justify-content-end gap-1 flex-wrap">
                        <button
                          type="button"
                          onClick={() => updateProduct(p._id, { isFeatured: !p.isFeatured })}
                          className={`btn btn-sm ${p.isFeatured ? 'btn-warning' : 'btn-outline-secondary'}`}
                        >
                          {p.isFeatured ? 'Featured' : 'Feature'}
                        </button>
                        {p.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => updateProduct(p._id, { approvalStatus: 'approved' })}
                            className="btn btn-sm btn-success"
                          >
                            Approve
                          </button>
                        )}
                        {p.approvalStatus !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => updateProduct(p._id, { approvalStatus: 'rejected' })}
                            className="btn btn-sm btn-outline-warning"
                          >
                            Reject
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteProduct(p._id)}
                          className="btn btn-sm btn-outline-danger"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="shopez-card p-4">
              <h6 className="fw-bold text-navy mb-3">Add Category</h6>
              <form onSubmit={createCategory}>
                <div className="mb-2">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Category Name"
                    required
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  />
                </div>
                <div className="mb-2">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Bootstrap icon class (e.g. bi-laptop)"
                    value={catForm.icon}
                    onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Description"
                    value={catForm.description}
                    onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-shopez-primary btn-sm w-100">
                  Create Category
                </button>
              </form>
            </div>
          </div>
          <div className="col-lg-8">
            <div className="shopez-card p-4">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Slug</th>
                    <th>Description</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c._id}>
                      <td className="fw-semibold">
                        <i className={`bi ${c.icon} me-2 text-purple`} />
                        {c.name}
                      </td>
                      <td className="small text-muted">{c.slug}</td>
                      <td className="small">{c.description}</td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={async () => {
                            await api.delete(`/admin/categories/${c._id}`);
                            loadAll();
                          }}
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
      )}

      {tab === 'brands' && (
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="shopez-card p-4">
              <h6 className="fw-bold text-navy mb-3">Add Brand</h6>
              <form onSubmit={createBrand}>
                <div className="mb-2">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Brand Name"
                    required
                    value={brandForm.name}
                    onChange={(e) => setBrandForm({ ...brandForm, name: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Description"
                    value={brandForm.description}
                    onChange={(e) => setBrandForm({ ...brandForm, description: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-shopez-primary btn-sm w-100">
                  Create Brand
                </button>
              </form>
            </div>
          </div>
          <div className="col-lg-8">
            <div className="shopez-card p-4">
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Slug</th>
                    <th className="text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {brands.map((b) => (
                    <tr key={b._id}>
                      <td className="fw-semibold">{b.name}</td>
                      <td className="small text-muted">{b.slug}</td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={async () => {
                            await api.delete(`/admin/brands/${b._id}`);
                            loadAll();
                          }}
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
      )}
    </DashboardLayout>
  );
};

export default AdminCatalogPage;
