import { getStatusBadgeClass, formatStatusLabel } from '../utils/formatters';

const StatusBadge = ({ status, className = '' }) => (
  <span className={`badge rounded-pill px-3 py-2 fw-semibold ${getStatusBadgeClass(status)} ${className}`}>
    {formatStatusLabel(status)}
  </span>
);

export default StatusBadge;
