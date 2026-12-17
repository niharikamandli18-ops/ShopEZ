import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import ProductCard from '../../components/ProductCard';
import { formatCurrency, formatDate, resolveImageUrl } from '../../utils/formatters';

const ProductDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { addToCart, toggleWishlist, isInWishlist } = useCart();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);

  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/products/${id}`);
      setProduct(data.product);
      setReviews(data.reviews || []);
      setRelated(data.relatedProducts || []);
      setActiveImage(0);
      setSelectedVariant(data.product?.variants?.[0] || null);
      setQuantity(1);
    } catch (err) {
      toast.error('Product not found.');
      navigate('/products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
  }, [id]);

  if (loading) {
    return (
      <div className="container py-5">
        <div className="row g-4">
          <div className="col-md-6">
            <div className="skeleton" style={{ height: 420 }} />
          </div>
          <div className="col-md-6">
            <div className="skeleton mb-3" style={{ height: 34, width: '75%' }} />
            <div className="skeleton mb-3" style={{ height: 22, width: '40%' }} />
            <div className="skeleton mb-4" style={{ height: 120 }} />
            <div className="skeleton" style={{ height: 48, width: '60%' }} />
          </div>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    product.discountPrice < product.price;
  const displayPrice =
    selectedVariant?.price !== undefined && selectedVariant?.price !== null
      ? selectedVariant.price
      : hasDiscount
      ? product.discountPrice
      : product.price;

  const availableStock = selectedVariant ? Math.min(product.stock, selectedVariant.stock) : product.stock;
  const images = product.images?.length ? product.images : [{ url: '' }];
  const wishlisted = isInWishlist(product._id);

  const handleAddToCart = async () => {
    if (!isAuthenticated) {
      toast.info('Please sign in to add items to cart.');
      navigate('/login');
      return;
    }
    if (user?.role !== 'customer') {
      toast.info('Please use a customer account to shop.');
      return;
    }
    try {
      await addToCart({
        productId: product._id,
        variantId: selectedVariant?._id || null,
        size: selectedVariant?.size || '',
        color: selectedVariant?.color || '',
        quantity
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to add to cart.');
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSubmittingReview(true);
    try {
      await api.post(`/products/${product._id}/reviews`, reviewForm);
      toast.success('Review submitted!');
      setReviewForm({ rating: 5, title: '', comment: '' });
      loadProduct();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="container py-4 py-md-5">
      <div className="row g-4 g-lg-5">
        {/* Image Gallery */}
        <div className="col-lg-6">
          <div className="shopez-card p-3 mb-3 text-center bg-light">
            <img
              src={resolveImageUrl(images[activeImage]?.url)}
              alt={product.name}
              className="img-fluid rounded-3"
              style={{ maxHeight: 420, objectFit: 'contain', width: '100%' }}
            />
          </div>
          {images.length > 1 && (
            <div className="d-flex gap-2 overflow-auto pb-1">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`btn p-1 border rounded-3 ${
                    activeImage === idx ? 'border-primary border-2' : ''
                  }`}
                  style={{ width: 74, height: 74 }}
                >
                  <img
                    src={resolveImageUrl(img.url)}
                    alt={`${product.name} ${idx + 1}`}
                    className="w-100 h-100 object-fit-cover rounded-2"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="col-lg-6">
          <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
            <span className="badge bg-purple-soft px-3 py-1">{product.category?.name}</span>
            {product.brand?.name && (
              <span className="badge bg-light text-navy border px-3 py-1">{product.brand.name}</span>
            )}
            <span className="small text-muted">SKU: {product.sku}</span>
          </div>

          <h2 className="fw-bold text-navy mb-2">{product.name}</h2>

          <div className="d-flex align-items-center gap-3 mb-3">
            <span className="badge bg-warning-subtle text-warning-emphasis px-2 py-1">
              <i className="bi bi-star-fill me-1" />
              {Number(product.ratingAverage || 0).toFixed(1)} ({product.ratingCount || 0} reviews)
            </span>
            <small className="text-muted">Sold by: {product.seller?.businessName || 'ShopEZ Partner'}</small>
          </div>

          <div className="p-3 rounded-3 bg-light border mb-4">
            <div className="d-flex align-items-baseline gap-3">
              <span className="fs-2 fw-bold text-navy">{formatCurrency(displayPrice)}</span>
              {hasDiscount && (
                <>
                  <span className="text-muted text-decoration-line-through fs-5">
                    {formatCurrency(product.price)}
                  </span>
                  <span className="badge bg-success">
                    Save {Math.round(((product.price - product.discountPrice) / product.price) * 100)}%
                  </span>
                </>
              )}
            </div>
            <div className="mt-2 small">
              {availableStock > 0 ? (
                <span className="text-success fw-semibold">
                  <i className="bi bi-check-circle-fill me-1" />
                  In Stock ({availableStock} available)
                </span>
              ) : (
                <span className="text-danger fw-semibold">
                  <i className="bi bi-x-circle-fill me-1" />
                  Currently Out of Stock
                </span>
              )}
            </div>
          </div>

          {product.variants?.length > 0 && (
            <div className="mb-4">
              <label className="form-label fw-bold small text-navy">Select Variant</label>
              <div className="d-flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v._id}
                    type="button"
                    onClick={() => {
                      setSelectedVariant(v);
                      setQuantity(1);
                    }}
                    className={`btn btn-sm px-3 py-2 ${
                      selectedVariant?._id === v._id ? 'btn-shopez-purple' : 'btn-outline-secondary'
                    }`}
                  >
                    {[v.size, v.color].filter(Boolean).join(' • ') || 'Default'} ({v.stock})
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
            <div className="input-group" style={{ width: 130 }}>
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                -
              </button>
              <input type="text" readOnly className="form-control text-center fw-bold" value={quantity} />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={availableStock === 0}
              onClick={handleAddToCart}
              className="btn btn-shopez-primary px-4 py-2 flex-grow-1"
            >
              <i className="bi bi-cart-plus me-2" />
              Add to Cart
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  navigate('/login');
                  return;
                }
                toggleWishlist(product._id);
              }}
              className={`btn px-3 py-2 ${wishlisted ? 'btn-danger' : 'btn-outline-secondary'}`}
              title="Toggle Wishlist"
            >
              <i className={`bi ${wishlisted ? 'bi-heart-fill' : 'bi-heart'}`} />
            </button>
          </div>

          <div className="mb-3">
            <h6 className="fw-bold text-navy">Product Description</h6>
            <p className="text-muted" style={{ whiteSpace: 'pre-line' }}>
              {product.description}
            </p>
          </div>

          {product.specifications?.length > 0 && (
            <div>
              <h6 className="fw-bold text-navy">Specifications</h6>
              <table className="table table-sm table-bordered">
                <tbody>
                  {product.specifications.map((spec, idx) => (
                    <tr key={idx}>
                      <th className="bg-light text-navy w-40">{spec.key}</th>
                      <td>{spec.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-5 pt-4 border-top">
        <div className="row g-4">
          <div className="col-lg-5">
            <div className="shopez-card p-4">
              <h5 className="fw-bold text-navy mb-3">Write a Customer Review</h5>
              <form onSubmit={handleReviewSubmit}>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Rating</label>
                  <select
                    className="form-select"
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                  >
                    <option value={5}>5 Stars — Excellent</option>
                    <option value={4}>4 Stars — Very Good</option>
                    <option value={3}>3 Stars — Good</option>
                    <option value={2}>2 Stars — Fair</option>
                    <option value={1}>1 Star — Poor</option>
                  </select>
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Headline</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Summary of your experience"
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-semibold">Review</label>
                  <textarea
                    rows={3}
                    required
                    className="form-control"
                    placeholder="What did you like or dislike?"
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                  />
                </div>
                <button type="submit" disabled={submittingReview} className="btn btn-shopez-primary w-100">
                  {submittingReview ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            </div>
          </div>

          <div className="col-lg-7">
            <h5 className="fw-bold text-navy mb-3">Customer Reviews ({reviews.length})</h5>
            {reviews.length === 0 ? (
              <div className="shopez-card p-4 text-muted">No reviews yet. Be the first to review!</div>
            ) : (
              <div className="d-flex flex-column gap-3">
                {reviews.map((r) => (
                  <div key={r._id} className="shopez-card p-3">
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <div className="fw-bold text-navy">{r.user?.name || 'Customer'}</div>
                      <small className="text-muted">{formatDate(r.createdAt)}</small>
                    </div>
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <span className="badge bg-warning-subtle text-warning-emphasis">
                        <i className="bi bi-star-fill me-1" />
                        {r.rating}/5
                      </span>
                      {r.isVerifiedPurchase && (
                        <span className="badge bg-success-subtle text-success">Verified Purchase</span>
                      )}
                    </div>
                    {r.title && <div className="fw-semibold small mb-1">{r.title}</div>}
                    <p className="small text-muted mb-0">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-5 pt-4 border-top">
          <h4 className="fw-bold text-navy mb-3">Related Products</h4>
          <div className="row g-3 g-md-4">
            {related.map((item) => (
              <div className="col-6 col-md-3" key={item._id}>
                <ProductCard product={item} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default ProductDetailPage;
