import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import EmptyState from '../../components/EmptyState';
import { formatCurrency, resolveImageUrl } from '../../utils/formatters';

const WishlistPage = () => {
  const { wishlist, toggleWishlist, moveWishlistToCart } = useCart();

  if (!wishlist.length) {
    return (
      <div className="container py-5">
        <EmptyState
          icon="bi-heart"
          title="Your wishlist is empty"
          description="Save items you love so you can easily move them to your cart later."
          actionText="Explore Products"
          actionLink="/products"
        />
      </div>
    );
  }

  return (
    <div className="container py-4 py-md-5">
      <h3 className="fw-bold text-navy mb-4">My Wishlist ({wishlist.length})</h3>
      <div className="row g-3 g-md-4">
        {wishlist.map((product) => {
          const price =
            product.discountPrice !== null && product.discountPrice !== undefined && product.discountPrice < product.price
              ? product.discountPrice
              : product.price;
          return (
            <div className="col-6 col-md-4 col-lg-3" key={product._id}>
              <div className="shopez-card h-100 d-flex flex-column">
                <Link to={`/products/${product._id}`} className="shopez-product-img-wrap">
                  <img src={resolveImageUrl(product.images?.[0]?.url)} alt={product.name} />
                </Link>
                <div className="p-3 d-flex flex-column flex-grow-1">
                  <Link
                    to={`/products/${product._id}`}
                    className="fw-semibold text-navy text-decoration-none mb-2"
                  >
                    {product.name}
                  </Link>
                  <div className="fw-bold text-purple mb-3">{formatCurrency(price)}</div>
                  <div className="mt-auto d-flex flex-column gap-2">
                    <button
                      type="button"
                      disabled={product.stock === 0}
                      onClick={() => moveWishlistToCart(product._id)}
                      className="btn btn-shopez-primary btn-sm"
                    >
                      <i className="bi bi-cart-plus me-1" />
                      {product.stock === 0 ? 'Out of Stock' : 'Move to Cart'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product._id)}
                      className="btn btn-outline-danger btn-sm"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default WishlistPage;
