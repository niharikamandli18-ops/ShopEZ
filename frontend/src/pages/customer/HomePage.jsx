import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import ProductCard from '../../components/ProductCard';
import SkeletonCard from '../../components/SkeletonCard';
import { formatCurrency } from '../../utils/formatters';

const HomePage = () => {
  const [data, setData] = useState({
    featured: [],
    trending: [],
    bestSelling: [],
    newArrivals: [],
    categories: [],
    banners: [],
    offers: []
  });
  const [loading, setLoading] = useState(true);
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);

  useEffect(() => {
    const fetchHome = async () => {
      try {
        const res = await api.get('/products/home');
        setData(res.data);
      } catch (err) {
        toast.error('Failed to load storefront data.');
      } finally {
        setLoading(false);
      }
    };
    fetchHome();
  }, []);

  const banners = data.banners?.length
    ? data.banners
    : [
        {
          _id: 'default',
          badge: 'SHOPEZ MARKETPLACE',
          title: 'Discover Quality Products with Verified Delivery',
          subtitle: 'Shop curated electronics, fashion, and everyday essentials from trusted sellers.',
          ctaText: 'Browse Catalog',
          ctaLink: '/products'
        }
      ];

  const activeBanner = banners[activeBannerIdx % banners.length];

  const renderProductSection = (title, subtitle, products, viewAllLink) => (
    <section className="my-5">
      <div className="d-flex justify-content-between align-items-end mb-3">
        <div>
          <h3 className="fw-bold text-navy mb-1">{title}</h3>
          <p className="text-muted small mb-0">{subtitle}</p>
        </div>
        <Link to={viewAllLink} className="btn btn-shopez-outline btn-sm px-3">
          View All <i className="bi bi-arrow-right ms-1" />
        </Link>
      </div>
      <div className="row g-3 g-md-4">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div className="col-6 col-md-4 col-lg-3" key={i}>
                <SkeletonCard />
              </div>
            ))
          : products.slice(0, 4).map((product) => (
              <div className="col-6 col-md-4 col-lg-3" key={product._id}>
                <ProductCard product={product} />
              </div>
            ))}
      </div>
    </section>
  );

  return (
    <div className="container py-4">
      {/* Hero Banner */}
      <section className="shopez-hero p-4 p-md-5 mb-5 shadow">
        <div className="row align-items-center position-relative" style={{ zIndex: 1 }}>
          <div className="col-lg-7">
            {activeBanner.badge && (
              <span className="badge rounded-pill bg-purple-soft px-3 py-2 mb-3 fw-bold">
                {activeBanner.badge}
              </span>
            )}
            <h1 className="display-5 fw-bold mb-3">{activeBanner.title}</h1>
            <p className="lead opacity-75 mb-4">{activeBanner.subtitle}</p>
            <div className="d-flex flex-wrap gap-3">
              <Link to={activeBanner.ctaLink || '/products'} className="btn btn-light fw-bold px-4 py-2 text-navy">
                {activeBanner.ctaText || 'Shop Now'} <i className="bi bi-arrow-right ms-1" />
              </Link>
              <Link to="/register?role=seller" className="btn btn-outline-light fw-semibold px-4 py-2">
                Sell on ShopEZ
              </Link>
            </div>
            {banners.length > 1 && (
              <div className="d-flex gap-2 mt-4">
                {banners.map((b, idx) => (
                  <button
                    key={b._id}
                    type="button"
                    onClick={() => setActiveBannerIdx(idx)}
                    className={`btn btn-sm rounded-pill px-3 ${
                      idx === activeBannerIdx ? 'btn-light text-navy fw-bold' : 'btn-outline-light'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="col-lg-5 d-none d-lg-block text-end">
            <div className="p-4 rounded-4 bg-white bg-opacity-10 border border-white border-opacity-25 text-start">
              <div className="d-flex align-items-center gap-3 mb-3">
                <i className="bi bi-shield-check fs-2 text-warning" />
                <div>
                  <div className="fw-bold">OTP-Verified Delivery</div>
                  <small className="opacity-75">Secure handover at your doorstep</small>
                </div>
              </div>
              <div className="d-flex align-items-center gap-3 mb-3">
                <i className="bi bi-box-seam fs-2 text-info" />
                <div>
                  <div className="fw-bold">Live Stock Protection</div>
                  <small className="opacity-75">Real-time inventory across sellers</small>
                </div>
              </div>
              <div className="d-flex align-items-center gap-3">
                <i className="bi bi-file-earmark-pdf fs-2 text-light" />
                <div>
                  <div className="fw-bold">Instant PDF Invoices</div>
                  <small className="opacity-75">Downloadable tax invoices anytime</small>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      {data.categories?.length > 0 && (
        <section className="mb-5">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h4 className="fw-bold text-navy mb-0">Shop by Category</h4>
            <Link to="/products" className="text-purple text-decoration-none fw-semibold small">
              Browse All Categories
            </Link>
          </div>
          <div className="row g-3">
            {data.categories.slice(0, 6).map((cat) => (
              <div className="col-6 col-sm-4 col-md-2" key={cat._id}>
                <Link to={`/products?category=${cat._id}`} className="shopez-category-pill h-100">
                  <i className={`bi ${cat.icon || 'bi-tag'} fs-3 text-purple d-block mb-2`} />
                  <div className="fw-semibold small">{cat.name}</div>
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Special Offers */}
      {data.offers?.length > 0 && (
        <section className="mb-5">
          <div className="shopez-card p-4" style={{ background: 'linear-gradient(135deg, #f8fafc 0%, #f3e8ff 100%)' }}>
            <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3 mb-3">
              <div>
                <h5 className="fw-bold text-navy mb-1">
                  <i className="bi bi-ticket-perforated-fill text-purple me-2" />
                  Special Promotional Offers
                </h5>
                <p className="text-muted small mb-0">Apply these active coupon codes in your cart or checkout</p>
              </div>
            </div>
            <div className="row g-3">
              {data.offers.map((coupon) => (
                <div className="col-md-6 col-lg-3" key={coupon._id}>
                  <div className="bg-white rounded-3 p-3 border h-100 d-flex flex-column justify-content-between">
                    <div>
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <span className="badge bg-navy px-2 py-1">{coupon.code}</span>
                        <small className="text-purple fw-bold">
                          {coupon.discountType === 'percentage'
                            ? `${coupon.discountValue}% OFF`
                            : `${formatCurrency(coupon.discountValue)} OFF`}
                        </small>
                      </div>
                      <p className="small text-muted mb-2">{coupon.description}</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary w-100"
                      onClick={() => {
                        navigator.clipboard?.writeText(coupon.code);
                        toast.success(`Copied coupon ${coupon.code}!`);
                      }}
                    >
                      <i className="bi bi-clipboard me-1" /> Copy Code
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Product Carousels / Grids */}
      {renderProductSection('Featured Products', 'Handpicked top-quality items', data.featured, '/products?featured=true')}
      {renderProductSection('Trending Now', 'Popular picks shoppers are loving right now', data.trending, '/products?trending=true')}
      {renderProductSection('Best Sellers', 'Most purchased items across ShopEZ', data.bestSelling, '/products?sort=popularity')}
      {renderProductSection('New Arrivals', 'Freshly stocked catalog additions', data.newArrivals, '/products?sort=newest')}
    </div>
  );
};

export default HomePage;
