import { Link } from 'react-router-dom';

const EmptyState = ({
  icon = 'bi-box-seam',
  title = 'Nothing here yet',
  description = 'Items you add or manage will appear here.',
  actionText,
  actionLink,
  onAction
}) => (
  <div className="shopez-card p-5 text-center my-4">
    <div
      className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle bg-purple-soft"
      style={{ width: 76, height: 76 }}
    >
      <i className={`bi ${icon} fs-1`} />
    </div>
    <h5 className="fw-bold text-navy mb-2">{title}</h5>
    <p className="text-muted mb-4 mx-auto" style={{ maxWidth: 420 }}>
      {description}
    </p>
    {actionText && actionLink && (
      <Link to={actionLink} className="btn btn-shopez-primary px-4 py-2">
        {actionText}
      </Link>
    )}
    {actionText && onAction && (
      <button type="button" className="btn btn-shopez-primary px-4 py-2" onClick={onAction}>
        {actionText}
      </button>
    )}
  </div>
);

export default EmptyState;
