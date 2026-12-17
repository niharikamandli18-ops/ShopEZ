import { normalizeApiBaseUrl } from '../services/api';

const normalizedApiUrl = normalizeApiBaseUrl(import.meta.env.VITE_API_URL);
const API_ORIGIN = normalizedApiUrl.startsWith('http') ? normalizedApiUrl.replace(/\/api$/i, '') : '';

export const formatCurrency = (amount) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2
  }).format(num);
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

export const formatDateTime = (dateStr) => {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export const resolveImageUrl = (url) => {
  if (!url) {
    return 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80';
  }
  if (url.startsWith('http://') || url.startsWith('data:')) return url;
  if (url.startsWith('https://')) return url;
  if (url.startsWith('/uploads')) return `${API_ORIGIN}${url}`;
  return url;
};

export const getRoleHomePath = (role) => {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'seller':
      return '/seller/dashboard';
    case 'delivery':
      return '/delivery/dashboard';
    default:
      return '/';
  }
};

export const getStatusBadgeClass = (status) => {
  const s = String(status || '').toLowerCase();
  if (['delivered', 'approved', 'paid', 'demo_paid', 'verified', 'settled', 'completed'].includes(s)) {
    return 'bg-success-subtle text-success border border-success-subtle';
  }
  if (['cancelled', 'rejected', 'failed', 'suspended', 'reversed'].includes(s)) {
    return 'bg-danger-subtle text-danger border border-danger-subtle';
  }
  if (['confirmed', 'out_for_delivery', 'picked_up', 'ready_for_dispatch', 'assigned', 'processing', 'packed'].includes(s)) {
    return 'bg-purple-soft border border-primary-subtle';
  }
  return 'bg-warning-subtle text-warning-emphasis border border-warning-subtle';
};

export const formatStatusLabel = (status) =>
  String(status || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

export const formatPaymentMethod = (method) => {
  const labels = {
    UPI: 'UPI Payment',
    CREDIT_CARD: 'Credit Card',
    DEBIT_CARD: 'Debit Card',
    NET_BANKING: 'Net Banking',
    COD: 'Cash on Delivery (COD)'
  };
  return labels[method] || method || '—';
};
