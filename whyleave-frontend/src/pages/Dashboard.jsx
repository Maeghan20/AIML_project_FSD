
import { useEffect, useState } from "react";
import {
  getStats,
  getModelInfo,
  getCards,
  getHealth,
  getFeedbackSummary,
} from "../api";
import StatCard from "../components/StatCard";
import FixItCard from "../components/FixItCard";
import {
  Users,
  ShoppingCart,
  TrendingDown,
  Activity,
  RefreshCw,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [model, setModel] = useState(null);
  const [cards, setCards] = useState([]);
  const [health, setHealth] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const [s, m, c, h, f] = await Promise.all([
        getStats(),
        getModelInfo(),
        getCards(),
        getHealth(),
        getFeedbackSummary(),
      ]);

      setStats(s.data);
      setModel(m.data);
      setCards(c.data.cards || []);
      setHealth(h.data);
      setFeedback(f.data);
    } catch (e) {
      setError(
        "Unable to load dashboard. Make sure the FastAPI backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return <div className="page-loading">Loading WhyLeave dashboard...</div>;
  }

  if (error) {
    return (
      <div className="error-panel">
        <h3>Dashboard unavailable</h3>
        <p>{error}</p>
        <button className="primary-btn" onClick={load}>
          Retry
        </button>
      </div>
    );
  }

  if (!stats) return null;

  const sessions = stats.sessions || 0;
  const abandonment = stats.abandonment_rate || 0;
  const conversion = stats.conversion_rate || 0;
  const risk = stats.risk_levels || {};

  const funnel = stats.funnel || [];

  const comparison = model?.comparison || [];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="eyebrow">STORE OVERVIEW</div>
          <h1>Good evening.</h1>
          <p className="page-description">
            Understand what's happening in your store and what to fix next.
          </p>
        </div>

        <button className="secondary-btn" onClick={load}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="connection-strip">
        <span className="status-dot" />
        <span>
          API connected · {health?.sessions ?? sessions} stored sessions
        </span>
        <span className="connection-model">
          {health?.llm_enabled
            ? `AI assistant enabled (${health.llm_provider})`
            : "Template-based insights enabled"}
        </span>
      </div>

      <div className="stats-grid">
        <StatCard
          title="Total sessions"
          value={sessions.toLocaleString()}
          subtitle="Sessions in database"
          icon={<Users size={20} />}
          color="purple"
        />

        <StatCard
          title="Abandonment rate"
          value={`${(abandonment * 100).toFixed(1)}%`}
          subtitle="Sessions without purchase"
          icon={<TrendingDown size={20} />}
          color="red"
        />

        <StatCard
          title="Purchase rate"
          value={`${(conversion * 100).toFixed(1)}%`}
          subtitle="Observed or estimated"
          icon={<ShoppingCart size={20} />}
          color="green"
        />

        <StatCard
          title="High-risk sessions"
          value={(risk.High || 0).toLocaleString()}
          subtitle="Classified as high risk"
          icon={<Activity size={20} />}
          color="orange"
        />
      </div>

      <div className="content-grid dashboard-grid">
        <div className="panel funnel-panel">
          <div className="panel-heading">
            <div>
              <h2>Store funnel</h2>
              <p>How sessions move through the shopping journey</p>
            </div>
          </div>

          {funnel.length > 0 ? (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={funnel}
                  layout="vertical"
                  margin={{ left: 10, right: 20, top: 10, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" />
                  <YAxis
                    dataKey="stage"
                    type="category"
                    width={170}
                    tick={{ fontSize: 12 }}
                  />
                  <Tooltip />
                  <Bar
                    dataKey="count"
                    fill="#7165e3"
                    radius={[0, 6, 6, 0]}
                    barSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="empty-state">No funnel data available.</div>
          )}

          {stats.funnel_note && (
            <div className="chart-note">{stats.funnel_note}</div>
          )}
        </div>

        <div className="panel risk-panel">
          <div className="panel-heading">
            <div>
              <h2>Risk distribution</h2>
              <p>Predicted shopping intent</p>
            </div>
          </div>

          {[
            { label: "High", value: risk.High || 0, cls: "high" },
            { label: "Medium", value: risk.Medium || 0, cls: "medium" },
            { label: "Low", value: risk.Low || 0, cls: "low" },
          ].map((item) => (
            <div className="risk-distribution" key={item.label}>
              <div className="risk-distribution-head">
                <span>{item.label} risk</span>
                <strong>{item.value.toLocaleString()}</strong>
              </div>
              <div className="distribution-track">
                <div
                  className={`distribution-fill ${item.cls}`}
                  style={{
                    width: sessions
                      ? `${(item.value / sessions) * 100}%`
                      : "0%",
                  }}
                />
              </div>
              <div className="distribution-percent">
                {sessions
                  ? `${((item.value / sessions) * 100).toFixed(1)}%`
                  : "0%"}
              </div>
            </div>
          ))}

          <div className="risk-note">
            <Sparkles size={16} />
            Risk is based on calibrated purchase probability.
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Model performance</h2>
            <p>Compared models on the held-out test set</p>
          </div>
          <div className="model-chip">
            <Activity size={14} />
            {model?.model_name || "XGBoost"}
          </div>
        </div>

        {model?.final_metrics && (
          <div className="model-metric-grid">
            {[
              ["ROC-AUC", model.final_metrics.roc_auc],
              ["PR-AUC", model.final_metrics.pr_auc],
              ["Precision", model.final_metrics.precision],
              ["Recall", model.final_metrics.recall],
              ["F1", model.final_metrics.f1],
            ].map(([name, value]) => (
              <div className="model-metric" key={name}>
                <div className="mini-label">{name}</div>
                <div className="model-metric-value">
                  {(value * 100).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="chart-container comparison-chart">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={comparison}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="Model" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 1]} />
              <Tooltip formatter={(value) => Number(value).toFixed(3)} />
              <Bar dataKey="ROC-AUC" fill="#7165e3" radius={[6, 6, 0, 0]} />
              <Bar dataKey="PR-AUC" fill="#a99df6" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-note">
          The saved final metrics and the comparison metrics may use different
          threshold selections for Precision, Recall and F1. ROC-AUC and PR-AUC
          are threshold-independent.
        </div>
      </div>

      <div className="panel">
        <div className="panel-heading">
          <div>
            <h2>Recommended actions</h2>
            <p>Patterns across sessions classified as at risk</p>
          </div>
          <div className="model-chip">
            <Sparkles size={14} /> Fix-It
          </div>
        </div>

        {cards.length > 0 ? (
          <div className="fix-grid">
            {cards.map((card) => (
              <FixItCard key={card.key} card={card} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            Not enough at-risk sessions to generate store recommendations yet.
          </div>
        )}
      </div>

      <div className="panel feedback-panel">
        <div className="panel-heading">
          <div>
            <h2>Recommendation feedback</h2>
            <p>Feedback collected from the application</p>
          </div>
        </div>

        <div className="feedback-summary-grid">
          <div>
            <div className="mini-label">HELPFUL</div>
            <div className="feedback-summary-value">
              {feedback?.helpful_rate != null
                ? `${(feedback.helpful_rate * 100).toFixed(1)}%`
                : "—"}
            </div>
          </div>
          <div>
            <div className="mini-label">POSITIVE</div>
            <div className="feedback-summary-value">
              {feedback?.total_up ?? 0}
            </div>
          </div>
          <div>
            <div className="mini-label">NEGATIVE</div>
            <div className="feedback-summary-value">
              {feedback?.total_down ?? 0}
            </div>
          </div>
        </div>
      </div>

      <div className="disclaimer">
        WhyLeave is a research prototype trained on public data. Model
        explanations show patterns, not proven causes. Impact figures are
        estimates, not guaranteed results.
      </div>
    </div>
  );
}
