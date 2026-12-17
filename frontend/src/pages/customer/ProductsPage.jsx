import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import ProductCard from '../../components/ProductCard';
import SkeletonCard from '../../components/SkeletonCard';
import EmptyState from '../../components/EmptyState';

const ProductsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    brand: searchParams.get('brand') || '',
    minPrice: searchParams.get('minPrice') || '',
    maxPrice: searchParams.get('maxPrice') || '',
    minRating: searchParams.get('minRating') || '',
    sort: searchParams.get('sort') || 'newest',
    featured: searchParams.get('featured') || '',
    trending: searchParams.get('trending') || '',
    page: Number(searchParams.get('page')) || 1
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      search: searchParams.get('search') || '',
      category: searchParams.get('category') || '',
      brand: searchParams.get('brand') || '',
      sort: searchParams.get('sort') || 'newest',
      featured: searchParams.get('featured') || '',
      trending: searchParams.get('trending') || '',
      page: Number(searchParams.get('page')) || 1
    }));
  }, [searchParams]);

  useEffect(() => {
    Promise.all([api.get('/categories'), api.get('/brands')])
      .then(([catRes, brandRes]) => {
        setCategories(catRes.data.categories || []);
        setBrands(brandRes.data.brands || []);
      })
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) params[k] = v;
      });
      const { data } = await api.get('/products', { params });
      setProducts(data.products || []);
      setPagination(data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      toast.error('Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const updateFilter = (key, value) => {
    const next = { ...filters, [key]: value, page: key === 'page' ? value : 1 };
    setFilters(next);
    const urlParams = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v !== '' && v !== null && !(k === 'page' && v === 1)) {
        urlParams.set(k, String(v));
      }
    });
    setSearchParams(urlParams);
  };

  const resetFilters = () => {
    setFilters({
      search: '',
      category: '',
      brand: '',
      minPrice: '',
      maxPrice: '',
      minRating: '',
      sort: 'newest',
      featured: '',
      trending: '',
      page: 1
    });
    setSearchParams({});
  };

  return (
    <div className="container py-4">
      <div className="row g-4">
        {/* Sidebar Filters */}
        <div className="col-lg-3">
          <div className="shopez-card p-3 p-md-4 sticky-lg-top" style={{ top: 88 }}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h6 className="fw-bold text-navy mb-0">
                <i className="bi bi-sliders me-2 text-purple" />
                Filters
              </h6>
              <button type="button" onClick={resetFilters} className="btn btn-link btn-sm p-0 text-purple">
                Reset
              </button>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold text-navy">Search</label>
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Product keyword..."
                value={filters.search}
                onChange={(e) => updateFilter('search', e.target.value)}
              />
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold text-navy">Category</label>
              <select
                className="form-select form-select-sm"
                value={filters.category}
                onChange={(e) => updateFilter('category', e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold text-navy">Brand</label>
              <select
                className="form-select form-select-sm"
                value={filters.brand}
                onChange={(e) => updateFilter('brand', e.target.value)}
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-3">
              <label className="form-label small fw-semibold text-navy">Price Range (₹)</label>
              <div className="row g-2">
                <div className="col-6">
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder="Min"
                    min={0}
                    value={filters.minPrice}
                    onChange={(e) => updateFilter('minPrice', e.target.value)}
                  />
                </div>
                <div className="col-6">
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    placeholder="Max"
                    min={0}
                    value={filters.maxPrice}
                    onChange={(e) => updateFilter('maxPrice', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="mb-2">
              <label className="form-label small fw-semibold text-navy">Minimum Rating</label>
              <select
                className="form-select form-select-sm"
                value={filters.minRating}
                onChange={(e) => updateFilter('minRating', e.target.value)}
              >
                <option value="">Any Rating</option>
                <option value="4">4★ & above</option>
                <option value="3">3★ & above</option>
                <option value="2">2★ & above</option>
              </select>
            </div>
          </div>
        </div>

        {/* Product Grid */}
        <div className="col-lg-9">
          <div className="d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-2 mb-4">
            <div>
              <h4 className="fw-bold text-navy mb-0">Browse Products</h4>
              <small className="text-muted">Showing {pagination.total} product(s)</small>
            </div>
            <div className="d-flex align-items-center gap-2">
              <label className="small text-muted text-nowrap">Sort by:</label>
              <select
                className="form-select form-select-sm"
                style={{ width: 190 }}
                value={filters.sort}
                onChange={(e) => updateFilter('sort', e.target.value)}
              >
                <option value="newest">Newest Arrivals</option>
                <option value="popularity">Popularity</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="rating">Customer Rating</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="row g-3 g-md-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <div className="col-6 col-md-4" key={i}>
                  <SkeletonCard />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon="bi-search"
              title="No matching products found"
              description="Try adjusting your search keyword, category, brand, or price filters."
              actionText="Reset All Filters"
              onAction={resetFilters}
            />
          ) : (
            <>
              <div className="row g-3 g-md-4">
                {products.map((product) => (
                  <div className="col-6 col-md-4" key={product._id}>
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <nav className="mt-4 d-flex justify-content-center">
                  <ul className="pagination">
                    <li className={`page-item ${pagination.page <= 1 ? 'disabled' : ''}`}>
                      <button
                        type="button"
                        className="page-link"
                        onClick={() => updateFilter('page', pagination.page - 1)}
                      >
                        Previous
                      </button>
                    </li>
                    {Array.from({ length: pagination.totalPages }).map((_, idx) => (
                      <li
                        key={idx}
                        className={`page-item ${pagination.page === idx + 1 ? 'active' : ''}`}
                      >
                        <button
                          type="button"
                          className="page-link"
                          onClick={() => updateFilter('page', idx + 1)}
                        >
                          {idx + 1}
                        </button>
                      </li>
                    ))}
                    <li className={`page-item ${pagination.page >= pagination.totalPages ? 'disabled' : ''}`}>
                      <button
                        type="button"
                        className="page-link"
                        onClick={() => updateFilter('page', pagination.page + 1)}
                      >
                        Next
                      </button>
                    </li>
                  </ul>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductsPage;
