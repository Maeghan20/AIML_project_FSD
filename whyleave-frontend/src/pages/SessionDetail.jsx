
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { getExplanation, getInsight } from "../api";
import RiskBadge from "../components/RiskBadge";
import FixItCard from "../components/FixItCard";
import {
  ArrowLeft,
  TrendingDown,
  TrendingUp,
  Sparkles,
  RefreshCw,
} from "lucide-react";

export default function SessionDetail() {
  const { id } = useParams();
  const [explanation, setExplanation] = useState(null);
  const [insight, setInsight] = useState(null);
  const [lang, setLang] = useState("en");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const [e, i] = await Promise.all([
        getExplanation(id, lang),
        getInsight(id, lang, true),
      ]);

      setExplanation(e.data);
      setInsight(i.data);
    } catch {
      setError("Unable to load session analysis.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [id, lang]);

  if (loading) return <div className="page-loading">Analysing session...</div>;

  if (error) {
    return (
      <div className="error-panel">
        <p>{error}</p>
        <button className="primary-btn" onClick={load}>
          Retry
        </button>
      </div>
    );
  }

  if (!explanation) return null;

  const drivers = explanation.drivers || [];

  return (
    <div className="page">
      <Link to="/sessions" className="back-link">
        <ArrowLeft size={16} /> Back to sessions
      </Link>

      <div className="page-header">
        <div>
          <div className="eyebrow">SESSION ANALYSIS</div>
          <h1>Session #{id}</h1>
          <p className="page-description">
            Understand what influenced this session's predicted risk.
          </p>
        </div>

        <div className="header-actions">
          <select
            className="filter-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            <option value="en">English</option>
            <option value="hi">Hinglish</option>
          </select>

          <button className="secondary-btn" onClick={load}>
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      <div className="session-summary">
        <div className="session-summary-main">
          <div className="mini-label">ABANDONMENT RISK</div>
          <div className="session-risk-value">
            {(explanation.risk * 100).toFixed(1)}%
          </div>
          <RiskBadge level={explanation.level} />
          <p className="session-summary-note">
            Estimated probability that this session will not result in a purchase.
          </p>
        </div>

        <div className="session-summary-side">
          <div className="mini-label">RISK CLASSIFICATION</div>
          <h2>{explanation.level} risk</h2>
          <p>{explanation.note}</p>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Why this session is at risk</h2>
            <p>Top features influencing the prediction</p>
          </div>
        </div>

        <div className="driver-list">
          {drivers.map((driver, index) => {
            const positive = driver.effect === "raises_abandonment_risk";

            return (
              <div className="driver-row" key={driver.feature}>
                <div className="driver-number">{index + 1}</div>

                <div className="driver-content">
                  <div className="driver-head">
                    <strong>{driver.label}</strong>
                    <span
                      className={`driver-direction ${
                        positive ? "negative" : "positive"
                      }`}
                    >
                      {positive ? (
                        <TrendingUp size={15} />
                      ) : (
                        <TrendingDown size={15} />
                      )}
                      {positive
                        ? "Raises abandonment risk"
                        : "Lowers abandonment risk"}
                    </span>
                  </div>

                  <div className="driver-bar-track">
                    <div
                      className={`driver-bar ${
                        positive ? "driver-bar-risk" : "driver-bar-good"
                      }`}
                      style={{
                        width: `${Math.max(4, driver.share * 100)}%`,
                      }}
                    />
                  </div>

                  <div className="driver-meta">
                    <span>Contribution share: {(driver.share * 100).toFixed(1)}%</span>
                    {driver.is_context && <span>Contextual feature</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="chart-note">
          SHAP shows how the model's prediction is influenced by features. It
          does not establish causality.
        </div>
      </div>

      {insight?.ai_summary && (
        <div className="ai-summary">
          <div className="ai-summary-icon">
            <Sparkles size={18} />
          </div>
          <div>
            <div className="mini-label">WHYLEAVE SUMMARY</div>
            <p>{insight.ai_summary}</p>
          </div>
        </div>
      )}

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Fix-It recommendations</h2>
            <p>Suggested actions for this session's patterns</p>
          </div>
        </div>

        {insight?.cards?.length > 0 ? (
          <div className="fix-grid">
            {insight.cards.map((card) => (
              <FixItCard
                key={card.key}
                card={card}
                sessionId={Number(id)}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            No session-specific recommendations were generated.
          </div>
        )}
      </div>

      <div className="disclaimer">
        These explanations describe patterns used by the model. They are not
        proven reasons for a shopper's decision.
      </div>
    </div>
  );
}
