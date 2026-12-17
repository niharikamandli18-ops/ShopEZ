import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatDateTime, getRoleHomePath } from '../utils/formatters';

const Navbar = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { cartCount, wishlist, notifications, unreadCount, markNotificationRead, markAllNotificationsRead } =
    useCart();
  const [searchTerm, setSearchTerm] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
    setMenuOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky-top">
      <div className="shopez-promo-bar py-1 px-3 text-center d-none d-sm-block">
        <span>
          <i className="bi bi-lightning-charge-fill me-1 text-warning" />
          Free delivery on orders above ₹499 | Use code <strong>WELCOME10</strong> for 10% off
        </span>
      </div>

      <nav className="navbar navbar-expand-lg shopez-navbar py-2">
        <div className="container">
          <Link className="navbar-brand d-flex align-items-center gap-2 fw-bold text-navy brand-font fs-4" to="/">
            <span
              className="d-inline-flex align-items-center justify-content-center rounded-3 text-white"
              style={{
                width: 36,
                height: 36,
                background: 'linear-gradient(135deg, #14213d 0%, #6d28d9 100%)'
              }}
            >
              <i className="bi bi-bag-check-fill fs-5" />
            </span>
            <span>
              Shop<span className="text-purple">EZ</span>
            </span>
          </Link>

          <button
            className="navbar-toggler border-0"
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation"
          >
            <i className="bi bi-list fs-2 text-navy" />
          </button>

          <div className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`}>
            <form className="d-flex flex-grow-1 mx-lg-4 my-2 my-lg-0" onSubmit={handleSearch}>
              <input
                type="search"
                className="form-control shopez-search-input"
                placeholder="Search electronics, fashion, home essentials..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button className="btn shopez-search-btn" type="submit" aria-label="Search">
                <i className="bi bi-search" />
              </button>
            </form>

            <ul className="navbar-nav align-items-lg-center gap-2 ms-auto">
              <li className="nav-item">
                <Link className="nav-link fw-semibold text-navy" to="/products" onClick={() => setMenuOpen(false)}>
                  Shop
                </Link>
              </li>

              {isAuthenticated && user?.role !== 'customer' && (
                <li className="nav-item">
                  <Link
                    className="btn btn-shopez-purple btn-sm px-3"
                    to={getRoleHomePath(user.role)}
                    onClick={() => setMenuOpen(false)}
                  >
                    <i className="bi bi-speedometer2 me-1" />
                    Dashboard
                  </Link>
                </li>
              )}

              {(!isAuthenticated || user?.role === 'customer') && (
                <>
                  <li className="nav-item">
                    <Link
                      className="nav-link position-relative text-navy fw-medium"
                      to="/wishlist"
                      onClick={() => setMenuOpen(false)}
                    >
                      <i className="bi bi-heart fs-5" />
                      <span className="d-lg-none ms-2">Wishlist</span>
                      {wishlist.length > 0 && (
                        <span className="badge rounded-pill bg-danger ms-1">{wishlist.length}</span>
                      )}
                    </Link>
                  </li>

                  <li className="nav-item">
                    <Link
                      className="nav-link position-relative text-navy fw-medium"
                      to="/cart"
                      onClick={() => setMenuOpen(false)}
                    >
                      <i className="bi bi-cart3 fs-5" />
                      <span className="d-lg-none ms-2">Cart</span>
                      {cartCount > 0 && (
                        <span
                          className="badge rounded-pill ms-1"
                          style={{ backgroundColor: '#6d28d9', color: '#fff' }}
                        >
                          {cartCount}
                        </span>
                      )}
                    </Link>
                  </li>
                </>
              )}

              {isAuthenticated ? (
                <>
                  <li className="nav-item dropdown">
                    <button
                      type="button"
                      className="btn btn-light btn-sm position-relative rounded-circle"
                      data-bs-toggle="dropdown"
                      aria-expanded="false"
                      style={{ width: 38, height: 38 }}
                      title="Notifications"
                    >
                      <i className="bi bi-bell text-navy" />
                      {unreadCount > 0 && (
                        <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </button>
                    <div
                      className="dropdown-menu dropdown-menu-end shadow-lg border-0 p-0"
                      style={{ width: 320, maxHeight: 380, overflowY: 'auto' }}
                    >
                      <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom bg-light">
                        <span className="fw-bold text-navy small">Notifications</span>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-purple text-decoration-none"
                            onClick={markAllNotificationsRead}
                          >
                            Mark all read
                          </button>
                        )}
                      </div>
                      {notifications.length === 0 ? (
                        <div className="p-3 text-center text-muted small">No notifications yet.</div>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={async () => {
                              if (!n.isRead) await markNotificationRead(n._id);
                              if (n.link) navigate(n.link);
                            }}
                            className={`dropdown-item text-wrap py-2 px-3 border-bottom ${
                              !n.isRead ? 'bg-purple-soft bg-opacity-25' : ''
                            }`}
                          >
                            <div className="fw-semibold small text-navy">{n.title}</div>
                            <div className="small text-muted">{n.message}</div>
                            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                              {formatDateTime(n.createdAt)}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </li>

                  <li className="nav-item dropdown">
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm dropdown-toggle d-flex align-items-center gap-2 rounded-pill px-3"
                      data-bs-toggle="dropdown"
                      aria-expanded="false"
                    >
                      <i className="bi bi-person-circle text-purple" />
                      <span className="text-navy fw-semibold">{user.name.split(' ')[0]}</span>
                    </button>
                    <ul className="dropdown-menu dropdown-menu-end shadow border-0">
                      <li className="px-3 py-2 border-bottom">
                        <div className="fw-bold small text-navy">{user.name}</div>
                        <div className="text-muted small text-capitalize">{user.role} Account</div>
                      </li>
                      {user.role === 'customer' ? (
                        <>
                          <li>
                            <Link className="dropdown-item" to="/orders">
                              <i className="bi bi-box-seam me-2" />
                              My Orders
                            </Link>
                          </li>
                          <li>
                            <Link className="dropdown-item" to="/profile">
                              <i className="bi bi-person-gear me-2" />
                              Profile & Addresses
                            </Link>
                          </li>
                        </>
                      ) : (
                        <li>
                          <Link className="dropdown-item" to={getRoleHomePath(user.role)}>
                            <i className="bi bi-speedometer2 me-2" />
                            Go to Dashboard
                          </Link>
                        </li>
                      )}
                      <li>
                        <hr className="dropdown-divider" />
                      </li>
                      <li>
                        <button type="button" className="dropdown-item text-danger" onClick={handleLogout}>
                          <i className="bi bi-box-arrow-right me-2" />
                          Logout
                        </button>
                      </li>
                    </ul>
                  </li>
                </>
              ) : (
                <>
                  <li className="nav-item">
                    <Link
                      className="btn btn-shopez-outline btn-sm px-3"
                      to="/login"
                      onClick={() => setMenuOpen(false)}
                    >
                      Sign In
                    </Link>
                  </li>
                  <li className="nav-item">
                    <Link
                      className="btn btn-shopez-primary btn-sm px-3"
                      to="/register"
                      onClick={() => setMenuOpen(false)}
                    >
                      Register
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </div>
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
