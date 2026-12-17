import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import api from '../../services/api';
import DashboardLayout from '../../layouts/DashboardLayout';
import { sellerNavItems } from './SellerDashboard';
import { formatCurrency, resolveImageUrl } from '../../utils/formatters';

const initialForm = {
  name: '',
  shortDescription: '',
  description: '',
  category: '',
  brand: '',
  price: '',
  discountPrice: '',
  stock: 10,
  minStockLevel: 5,
  reorderPoint: 10,
  sku: '',
  imageUrls: '',
  tags: '',
  isFeatured: false,
  isTrending: false
};

const SellerProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [files, setFiles] = useState([]);
  const [variants, setVariants] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [prodRes, catRes, brandRes] = await Promise.all([
        api.get('/sellers/products'),
        api.get('/categories'),
        api.get('/brands')
      ]);
      setProducts(prodRes.data.products || []);
      setCategories(catRes.data.categories || []);
      setBrands(brandRes.data.brands || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load seller products.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...initialForm, category: categories[0]?._id || '' });
    setVariants([]);
    setFiles([]);
    setShowForm(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name,
      shortDescription: p.shortDescription || '',
      description: p.description || '',
      category: p.category?._id || p.category || '',
      brand: p.brand?._id || p.brand || '',
      price: p.price,
      discountPrice: p.discountPrice ?? '',
      stock: p.stock,
      minStockLevel: p.minStockLevel ?? 5,
      reorderPoint: p.reorderPoint ?? 10,
      sku: p.sku || '',
      imageUrls: (p.images || []).map((i) => i.url).join(', '),
      tags: (p.tags || []).join(', '),
      isFeatured: Boolean(p.isFeatured),
      isTrending: Boolean(p.isTrending)
    });
    setVariants(p.variants || []);
    setFiles([]);
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== undefined && v !== null) fd.append(k, v);
      });
      fd.append('variants', JSON.stringify(variants));
      for (const file of files) {
        fd.append('images', file);
      }

      if (editingId) {
        await api.put(`/sellers/products/${editingId}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Product updated.');
      } else {
        await api.post('/sellers/products', fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        toast.success('Product added.');
      }

      setShowForm(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (p) => {
    try {
      await api.put(`/sellers/products/${p._id}`, { isActive: !p.isActive });
      toast.info(`Product ${!p.isActive ? 'activated' : 'deactivated'}.`);
      loadData();
    } catch (err) {
      toast.error('Unable to update product status.');
    }
  };

  const addVariantRow = () => {
    setVariants([...variants, { size: '', color: '', price: form.discountPrice || form.price || 0, stock: 5 }]);
  };

  return (
    <DashboardLayout title="Manage Products" navItems={sellerNavItems}>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div className="text-muted small">Add, edit, upload images, and manage variants</div>
        <button type="button" onClick={openCreate} className="btn btn-shopez-primary btn-sm px-3">
          <i className="bi bi-plus-lg me-1" /> Add Product
        </button>
      </div>

      {showForm && (
        <div className="shopez-card p-4 mb-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h5 className="fw-bold text-navy mb-0">{editingId ? 'Edit Product' : 'New Product'}</h5>
            <button type="button" className="btn btn-sm btn-light" onClick={() => setShowForm(false)}>
              Close
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-8">
                <label className="form-label small fw-semibold">Product Name</label>
                <input
                  type="text"
                  className="form-control"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">SKU (Auto if blank)</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Category</label>
                <select
                  className="form-select"
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option value="">Select category...</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Brand</label>
                <select
                  className="form-select"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                >
                  <option value="">None / Generic</option>
                  {brands.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Price (₹)</label>
                <input
                  type="number"
                  className="form-control"
                  required
                  min={0}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Discount Price (₹)</label>
                <input
                  type="number"
                  className="form-control"
                  min={0}
                  value={form.discountPrice}
                  onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-semibold">Stock</label>
                <input
                  type="number"
                  className="form-control"
                  required
                  min={0}
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-semibold">Min Alert</label>
                <input
                  type="number"
                  className="form-control"
                  min={0}
                  value={form.minStockLevel}
                  onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })}
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-semibold">Reorder Pt</label>
                <input
                  type="number"
                  className="form-control"
                  min={0}
                  value={form.reorderPoint}
                  onChange={(e) => setForm({ ...form, reorderPoint: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Short Description</label>
                <input
                  type="text"
                  className="form-control"
                  value={form.shortDescription}
                  onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Full Description</label>
                <textarea
                  rows={3}
                  className="form-control"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Upload Product Images (JPG/PNG/WEBP)</label>
                <input
                  type="file"
                  className="form-control"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setFiles(Array.from(e.target.files || []))}
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Or Image URLs (comma-separated)</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="https://..."
                  value={form.imageUrls}
                  onChange={(e) => setForm({ ...form, imageUrls: e.target.value })}
                />
              </div>
              <div className="col-12">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <label className="form-label small fw-semibold mb-0">Variants (Size / Color)</label>
                  <button type="button" onClick={addVariantRow} className="btn btn-sm btn-outline-secondary">
                    + Add Variant
                  </button>
                </div>
                {variants.map((v, idx) => (
                  <div className="row g-2 mb-2" key={idx}>
                    <div className="col-3">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Size"
                        value={v.size}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx].size = e.target.value;
                          setVariants(next);
                        }}
                      />
                    </div>
                    <div className="col-3">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Color"
                        value={v.color}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx].color = e.target.value;
                          setVariants(next);
                        }}
                      />
                    </div>
                    <div className="col-3">
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="Price"
                        value={v.price}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx].price = Number(e.target.value);
                          setVariants(next);
                        }}
                      />
                    </div>
                    <div className="col-2">
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        placeholder="Stock"
                        value={v.stock}
                        onChange={(e) => {
                          const next = [...variants];
                          next[idx].stock = Number(e.target.value);
                          setVariants(next);
                        }}
                      />
                    </div>
                    <div className="col-1">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger w-100"
                        onClick={() => setVariants(variants.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="col-12 d-flex gap-4">
                <div className="form-check">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                  />
                  <label className="form-check-label small">Featured</label>
                </div>
                <div className="form-check">
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={form.isTrending}
                    onChange={(e) => setForm({ ...form, isTrending: e.target.checked })}
                  />
                  <label className="form-check-label small">Trending</label>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <button type="submit" disabled={saving} className="btn btn-shopez-primary px-4">
                {saving ? 'Saving...' : editingId ? 'Update Product' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="shopez-card p-3 p-md-4">
        {loading ? (
          <div className="skeleton" style={{ height: 220 }} />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <img
                          src={resolveImageUrl(p.images?.[0]?.url)}
                          alt={p.name}
                          className="rounded-2 border"
                          style={{ width: 44, height: 44, objectFit: 'cover' }}
                        />
                        <div>
                          <div className="fw-semibold text-navy">{p.name}</div>
                          <small className="text-muted">{p.sku}</small>
                        </div>
                      </div>
                    </td>
                    <td>{p.category?.name || '—'}</td>
                    <td>
                      <div className="fw-bold">{formatCurrency(p.discountPrice ?? p.price)}</div>
                      {p.discountPrice && (
                        <small className="text-muted text-decoration-line-through">
                          {formatCurrency(p.price)}
                        </small>
                      )}
                    </td>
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
                    <td>
                      <span className={`badge ${p.isActive ? 'bg-success' : 'bg-secondary'}`}>
                        {p.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="text-end">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="btn btn-sm btn-outline-primary me-2"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(p)}
                        className="btn btn-sm btn-outline-secondary"
                      >
                        {p.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default SellerProductsPage;
