const SkeletonCard = () => (
  <div className="shopez-card overflow-hidden">
    <div className="skeleton" style={{ height: 210, borderRadius: '12px 12px 0 0' }} />
    <div className="p-3">
      <div className="skeleton mb-2" style={{ height: 14, width: '40%' }} />
      <div className="skeleton mb-2" style={{ height: 18, width: '85%' }} />
      <div className="skeleton mb-3" style={{ height: 14, width: '60%' }} />
      <div className="d-flex justify-content-between align-items-center">
        <div className="skeleton" style={{ height: 24, width: '35%' }} />
        <div className="skeleton" style={{ height: 34, width: '38%' }} />
      </div>
    </div>
  </div>
);

export default SkeletonCard;
