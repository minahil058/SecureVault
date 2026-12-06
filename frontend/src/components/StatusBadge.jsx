function StatusBadge({ label, tone = 'blue' }) {
  return (
    <span className={`sv-badge sv-badge-${tone}`}>
      <span className="sv-badge-dot" />
      {label}
    </span>
  );
}

export default StatusBadge;
