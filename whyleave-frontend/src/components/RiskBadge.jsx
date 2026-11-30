export default function RiskBadge({ level }) {
  const cls = String(level || "Low").toLowerCase();

  return (
    <span className={`risk-badge risk-${cls}`}>
      <span className="risk-dot" />
      {level || "Unknown"}
    </span>
  );
}
