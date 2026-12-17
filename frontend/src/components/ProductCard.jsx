import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency, resolveImageUrl } from '../utils/formatters';

const ProductCard = ({ product }) => {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const { addToCart, toggleWishlist, isInWishlist } = useCart();

  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    product.discountPrice < product.price;

  const effectivePrice = hasDiscount ? product.discountPrice : product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;

  const wishlisted = isInWishlist(product._id);

  const handleAddToCart = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info('Please sign in to add items to your cart');
      navigate('/login');
      return;
    }
    if (user?.role !== 'customer') {
      toast.info('Switch to a customer account to place orders');
      return;
    }
    try {
      await addToCart({ productId: product._id, quantity: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to add item');
    }
  };

  const handleToggleWishlist = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info('Please sign in to save items to your wishlist');
      navigate('/login');
      return;
    }
    if (user?.role !== 'customer') {
      toast.info('Wishlist is available for customer accounts');
      return;
    }
    try {
      await toggleWishlist(product._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update wishlist');
    }
  };

  return (
    <div className="shopez-card shopez-product-card h-100 d-flex flex-column">
      <Link to={`/products/${product._id}`} className="shopez-product-img-wrap text-decoration-none">
        <img src={resolveImageUrl(product.images?.[0]?.url)} alt={product.name} loading="lazy" />
        {discountPercent > 0 && (
          <span
            className="badge position-absolute top-0 start-0 m-2 px-2 py-1"
            style={{ backgroundColor: '#6d28d9', color: '#fff' }}
          >
            {discountPercent}% OFF
          </span>
        )}
        {product.stock === 0 && (
          <span className="badge bg-danger position-absolute bottom-0 start-0 m-2">Out of Stock</span>
        )}
        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label="Toggle wishlist"
          className="btn btn-light btn-sm rounded-circle position-absolute top-0 end-0 m-2 shadow-sm"
          style={{ width: 34, height: 34 }}
        >
          <i className={`bi ${wishlisted ? 'bi-heart-fill text-danger' : 'bi-heart text-navy'}`} />
        </button>
      </Link>

      <div className="p-3 d-flex flex-column flex-grow-1">
        <div className="d-flex justify-content-between align-items-center mb-1">
          <small className="text-purple fw-semibold text-truncate" style={{ maxWidth: '65%' }}>
            {product.category?.name || 'General'}
          </small>
          <small className="text-warning fw-semibold">
            <i className="bi bi-star-fill me-1" />
            {Number(product.ratingAverage || 0).toFixed(1)}
          </small>
        </div>

        <Link
          to={`/products/${product._id}`}
          className="text-decoration-none text-navy fw-semibold mb-1"
          style={{
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            minHeight: '2.6rem'
          }}
        >
          {product.name}
        </Link>

        {product.brand?.name && <small className="text-muted mb-2">{product.brand.name}</small>}

        <div className="mt-auto pt-2 d-flex align-items-center justify-content-between gap-2">
          <div>
            <div className="fw-bold text-navy fs-6">{formatCurrency(effectivePrice)}</div>
            {hasDiscount && (
              <small className="text-muted text-decoration-line-through">
                {formatCurrency(product.price)}
              </small>
            )}
          </div>

          <button
            type="button"
            disabled={product.stock === 0}
            onClick={handleAddToCart}
            className="btn btn-shopez-primary btn-sm px-3 py-2"
          >
            <i className="bi bi-cart-plus me-1" />
            {product.stock === 0 ? 'Sold Out' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
