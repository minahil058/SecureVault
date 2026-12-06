import StatusBadge from './StatusBadge';

function StatCard({ label, value, meta, icon: Icon, badgeLabel, badgeTone = 'blue' }) {
  return (
    <article className="sv-card sv-card-hover sv-stat-card">
      <div className="sv-stat-top">
        <span className="sv-stat-label">{label}</span>
        {Icon && (
          <span className="sv-icon-box" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
      </div>

      <div className="sv-stat-value">{value}</div>

      <div className="sv-stat-top">
        <span className="sv-stat-meta">{meta}</span>
        {badgeLabel && <StatusBadge label={badgeLabel} tone={badgeTone} />}
      </div>
    </article>
  );
}

export default StatCard;
