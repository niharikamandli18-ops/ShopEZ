import { Link } from 'react-router-dom';

const Footer = () => (
  <footer className="bg-navy text-light mt-auto pt-5 pb-4">
    <div className="container">
      <div className="row g-4">
        <div className="col-lg-4">
          <h5 className="fw-bold brand-font mb-3">
            Shop<span style={{ color: '#a78bfa' }}>EZ</span>
          </h5>
          <p className="text-light opacity-75 small">
            Production-ready multi-vendor e-commerce, real-time inventory tracking, and OTP-verified last-mile
            delivery platform.
          </p>
        </div>
        <div className="col-6 col-lg-2">
          <h6 className="fw-bold mb-3">Shop</h6>
          <ul className="list-unstyled small d-flex flex-column gap-2">
            <li>
              <Link to="/products" className="text-light opacity-75 text-decoration-none">
                All Products
              </Link>
            </li>
            <li>
              <Link to="/products?featured=true" className="text-light opacity-75 text-decoration-none">
                Featured Deals
              </Link>
            </li>
            <li>
              <Link to="/products?sort=popularity" className="text-light opacity-75 text-decoration-none">
                Best Sellers
              </Link>
            </li>
          </ul>
        </div>
        <div className="col-6 col-lg-3">
          <h6 className="fw-bold mb-3">Customer Care</h6>
          <ul className="list-unstyled small d-flex flex-column gap-2">
            <li>
              <Link to="/orders" className="text-light opacity-75 text-decoration-none">
                Track Orders
              </Link>
            </li>
            <li>
              <Link to="/wishlist" className="text-light opacity-75 text-decoration-none">
                Saved Wishlist
              </Link>
            </li>
            <li>
              <Link to="/profile" className="text-light opacity-75 text-decoration-none">
                Account & Addresses
              </Link>
            </li>
          </ul>
        </div>
        <div className="col-lg-3">
          <h6 className="fw-bold mb-3">Partner With Us</h6>
          <ul className="list-unstyled small d-flex flex-column gap-2">
            <li>
              <Link to="/register?role=seller" className="text-light opacity-75 text-decoration-none">
                Become a ShopEZ Seller
              </Link>
            </li>
            <li>
              <Link to="/register?role=delivery" className="text-light opacity-75 text-decoration-none">
                Join as Delivery Partner
              </Link>
            </li>
            <li className="text-light opacity-75">support@shopez.com</li>
          </ul>
        </div>
      </div>
      <hr className="border-secondary my-4" />
      <div className="d-flex flex-column flex-sm-row justify-content-between align-items-center small opacity-75">
        <span>© {new Date().getFullYear()} ShopEZ Commerce Platform. All rights reserved.</span>
        <span>Built with MERN Stack • Secure JWT & Inventory Protection</span>
      </div>
    </div>
  </footer>
);

export default Footer;
