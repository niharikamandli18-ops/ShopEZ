import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatDateTime } from '../utils/formatters';

const DashboardLayout = ({ title, navItems, children }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markNotificationRead, markAllNotificationsRead } = useCart();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="shopez-dashboard-wrap">
      {sidebarOpen && <div className="shopez-sidebar-backdrop d-lg-none" onClick={() => setSidebarOpen(false)} />}

      <aside className={`shopez-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="p-4 border-bottom border-white border-opacity-10 d-flex align-items-center justify-content-between">
          <Link to="/" className="text-decoration-none text-white d-flex align-items-center gap-2 brand-font fs-4 fw-bold">
            <span
              className="d-inline-flex align-items-center justify-content-center rounded-3"
              style={{ width: 34, height: 34, background: '#6d28d9' }}
            >
              <i className="bi bi-bag-check-fill fs-6" />
            </span>
            <span>
              Shop<span style={{ color: '#a78bfa' }}>EZ</span>
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-sm text-white d-lg-none"
            onClick={() => setSidebarOpen(false)}
          >
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <div className="px-4 py-3 border-bottom border-white border-opacity-10">
          <div className="small text-uppercase text-white-50 fw-semibold" style={{ fontSize: '0.72rem' }}>
            {user?.role} Portal
          </div>
          <div className="fw-semibold text-white text-truncate">{user?.name}</div>
        </div>

        <nav className="py-3 flex-grow-1 overflow-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `shopez-sidebar-link ${isActive ? 'active' : ''}`}
            >
              <i className={`bi ${item.icon}`} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-top border-white border-opacity-10 d-flex flex-column gap-2">
          <Link to="/" className="btn btn-outline-light btn-sm w-100">
            <i className="bi bi-shop me-2" />
            Visit Storefront
          </Link>
          <button type="button" onClick={handleLogout} className="btn btn-danger btn-sm w-100">
            <i className="bi bi-box-arrow-right me-2" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-grow-1 d-flex flex-column min-w-0">
        <header className="bg-white border-bottom px-3 px-md-4 py-3 d-flex align-items-center justify-content-between sticky-top">
          <div className="d-flex align-items-center gap-3">
            <button
              type="button"
              className="btn btn-light border d-lg-none"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <i className="bi bi-list fs-5" />
            </button>
            <h5 className="mb-0 fw-bold text-navy">{title}</h5>
          </div>

          <div className="d-flex align-items-center gap-3">
            <div className="dropdown">
              <button
                type="button"
                className="btn btn-light border position-relative rounded-circle"
                data-bs-toggle="dropdown"
                aria-expanded="false"
                style={{ width: 40, height: 40 }}
              >
                <i className="bi bi-bell text-navy" />
                {unreadCount > 0 && (
                  <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
                    {unreadCount}
                  </span>
                )}
              </button>
              <div
                className="dropdown-menu dropdown-menu-end shadow-lg border-0 p-0"
                style={{ width: 320, maxHeight: 360, overflowY: 'auto' }}
              >
                <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom bg-light">
                  <span className="fw-bold small text-navy">Notifications</span>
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
            </div>

            <span className="d-none d-sm-inline badge bg-purple-soft px-3 py-2 text-capitalize">
              {user?.role}
            </span>
          </div>
        </header>

        <main className="p-3 p-md-4 flex-grow-1">{children}</main>
      </div>
    </div>
  );
};

export default DashboardLayout;
