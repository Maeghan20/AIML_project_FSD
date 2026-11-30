
import { useEffect, useState } from "react";
import { getSessions } from "../api";
import RiskBadge from "../components/RiskBadge";
import { Link } from "react-router-dom";
import { Search, ArrowRight, RefreshCw } from "lucide-react";

export default function Sessions() {
  const [sessions, setSessions] = useState([]);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");

    try {
      const res = await getSessions(filter || undefined, 500);
      setSessions(res.data);
    } catch {
      setError("Could not load sessions. Check the backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [filter]);

  const filtered = sessions.filter((s) =>
    String(s.session_id).includes(search.trim())
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="eyebrow">SESSION INTELLIGENCE</div>
          <h1>At-risk sessions</h1>
          <p className="page-description">
            Identify shoppers who may leave without purchasing.
          </p>
        </div>

        <button className="secondary-btn" onClick={load}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      <div className="panel">
        <div className="session-toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              placeholder="Search session ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="filter-select"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All risk levels</option>
            <option value="High">High risk</option>
            <option value="Medium">Medium risk</option>
            <option value="Low">Low risk</option>
          </select>
        </div>

        {loading ? (
          <div className="page-loading">Loading sessions...</div>
        ) : error ? (
          <div className="error-text">{error}</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">No sessions found.</div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Session</th>
                  <th>Visitor</th>
                  <th>Product pages</th>
                  <th>Exit rate</th>
                  <th>Purchase probability</th>
                  <th>Abandonment risk</th>
                  <th>Classification</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {filtered.map((s) => (
                  <tr key={s.session_id}>
                    <td>
                      <span className="session-id">#{s.session_id}</span>
                    </td>
                    <td>{s.visitor_type?.replaceAll("_", " ") || "Unknown"}</td>
                    <td>{s.product_pages ?? "—"}</td>
                    <td>
                      {s.exit_rate != null
                        ? `${(s.exit_rate * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td>
                      {s.p_buy != null
                        ? `${(s.p_buy * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td>
                      <span className="risk-number">
                        {s.risk != null
                          ? `${(s.risk * 100).toFixed(1)}%`
                          : "—"}
                      </span>
                    </td>
                    <td>
                      <RiskBadge level={s.level} />
                    </td>
                    <td>
                      <Link
                        className="table-action"
                        to={`/sessions/${s.session_id}`}
                      >
                        View <ArrowRight size={15} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="table-footer">
          Showing {filtered.length} session{filtered.length !== 1 ? "s" : ""}
        </div>
      </div>

      <div className="disclaimer">
        Session-level risk is a prediction, not a guarantee that a shopper will
        abandon their visit.
      </div>
    </div>
  );
}
