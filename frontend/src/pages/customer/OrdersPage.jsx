import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import { formatCurrency, formatDateTime } from '../../utils/formatters';

const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/orders')
      .then((res) => setOrders(res.data.orders || []))
      .catch(() => toast.error('Failed to fetch order history.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="container py-5">
        <div className="skeleton mb-3" style={{ height: 90 }} />
        <div className="skeleton mb-3" style={{ height: 90 }} />
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="container py-5">
        <EmptyState
          icon="bi-box-seam"
          title="No orders placed yet"
          description="When you place an order on ShopEZ, you can track delivery status and download invoices here."
          actionText="Browse Products"
          actionLink="/products"
        />
      </div>
    );
  }

  return (
    <div className="container py-4 py-md-5">
      <h3 className="fw-bold text-navy mb-4">My Orders ({orders.length})</h3>
      <div className="d-flex flex-column gap-3">
        {orders.map((order) => (
          <div key={order._id} className="shopez-card p-3 p-md-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 pb-3 border-bottom mb-3">
              <div>
                <div className="fw-bold text-navy">Order #{order.orderNumber}</div>
                <small className="text-muted">Placed on {formatDateTime(order.createdAt)}</small>
              </div>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <StatusBadge status={order.orderStatus} />
                <StatusBadge status={order.paymentStatus} />
                <Link to={`/orders/${order._id}`} className="btn btn-shopez-outline btn-sm px-3">
                  View Details
                </Link>
              </div>
            </div>

            <div className="row align-items-center g-2">
              <div className="col-md-8">
                {order.items?.map((item) => (
                  <div key={item._id} className="small text-muted">
                    • <strong className="text-navy">{item.name}</strong> × {item.quantity} (
                    {formatCurrency(item.subtotal)})
                  </div>
                ))}
              </div>
              <div className="col-md-4 text-md-end">
                <small className="text-muted d-block">Total Amount ({order.paymentMethod})</small>
                <span className="fs-5 fw-bold text-purple">{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default OrdersPage;
