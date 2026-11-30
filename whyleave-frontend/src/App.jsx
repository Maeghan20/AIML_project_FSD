
import React, { useState } from "react";
import "./styles.css";

const API = "http://127.0.0.1:8000";

function Icon({ type }) {
  const icons = {
    home: "⌂",
    analyse: "◈",
    insights: "✳",
    actions: "↗",
    history: "◷",
    settings: "⚙",
  };
  return <span className="icon">{icons[type] || "◈"}</span>;
}

function BarChart({ data, color = "green" }) {
  if (!data?.length) return null;
  const max = Math.max(...data.map(d => Number(d.value) || 0), 1);

  return (
    <div className="bar-chart">
      {data.slice(0, 7).map((d, i) => (
        <div className="bar-item" key={i}>
          <div className="bar-track">
            <div
              className={`bar-fill ${color}`}
              style={{
                height: `${Math.max(5, (Number(d.value) / max) * 100)}%`,
              }}
            />
          </div>
          <div className="bar-label">
            {String(d.name).length > 12
              ? String(d.name).slice(0, 12) + "…"
              : d.name}
          </div>
          <div className="bar-number">
            {Number(d.value).toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function TrendChart({ data }) {
  if (!data?.length) return null;

  const width = 700;
  const height = 210;
  const padding = 24;
  const max = Math.max(...data.map(d => d.value), 1);

  const pts = data.map((d, i) => {
    const x = padding + (i / Math.max(data.length - 1, 1)) *
      (width - padding * 2);
    const y = height - padding - (d.value / max) *
      (height - padding * 2);
    return [x, y];
  });

  const line = pts.map(p => p.join(",")).join(" ");
  const area = `${padding},${height - padding} ${line} ${
    width - padding},${height - padding}`;

  return (
    <div className="trend-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="trend-svg">
        {[0, 1, 2, 3].map(i => (
          <line
            key={i}
            x1={padding}
            x2={width - padding}
            y1={padding + i * ((height - padding * 2) / 3)}
            y2={padding + i * ((height - padding * 2) / 3)}
            stroke="#e7e8df"
            strokeDasharray="4 5"
          />
        ))}
        <polygon points={area} fill="#c9f27c" opacity="0.3" />
        <polyline
          points={line}
          fill="none"
          stroke="#263b25"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.map((p, i) => (
          <circle key={i} cx={p[0]} cy={p[1]} r="5" fill="#263b25" />
        ))}
      </svg>
      <div className="trend-labels">
        {data.map((d, i) => (
          <span key={i}>{d.name}</span>
        ))}
      </div>
    </div>
  );
}

function App() {
  const [file, setFile] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState("home");
  const [dragging, setDragging] = useState(false);

  const upload = async (selected) => {
    if (!selected) return;

    setFile(selected);
    setData(null);
    setError("");
    setLoading(true);
    setPage("analyse");

    const form = new FormData();
    form.append("file", selected);

    try {
      const res = await fetch(`${API}/analyze-upload`, {
        method: "POST",
        body: form,
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.detail || "Analysis failed.");
      }

      setData(result);
      setPage("insights");
    } catch (err) {
      setError(
        err.message ||
        "Could not connect to WhyLeave. Check that the backend is running."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFile = (e) => {
    upload(e.target.files?.[0]);
    e.target.value = "";
  };

  const reset = () => {
    setData(null);
    setFile(null);
    setError("");
    setPage("home");
  };

  const go = (p) => setPage(p);

  const downloadReport = () => {
    if (!data) return;
    const report = [
      "WHYLeave ANALYSIS REPORT",
      `File: ${data.filename}`,
      `Records: ${data.rows}`,
      `Columns: ${data.columns}`,
      "",
      "INSIGHTS",
      ...data.insights.map(
        (i, n) =>
          `${n + 1}. ${i.title}\n${i.description}\nEvidence: ${i.evidence}\n`
      ),
      "",
      "RECOMMENDATIONS",
      ...data.recommendations.map(
        (r, n) => `${n + 1}. ${r.title}\n${r.description}\n`
      ),
    ].join("\n");

    const blob = new Blob([report], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "WhyLeave-analysis.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderUpload = () => (
    <div
      className={`upload-box ${dragging ? "drag-active" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        upload(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="upload-graphic">
        <div className="upload-orbit orbit1" />
        <div className="upload-orbit orbit2" />
        <div className="upload-core">↑</div>
      </div>

      <h3>Drop your data here.</h3>
      <p>We'll find the patterns worth paying attention to.</p>

      <label className="upload-button">
        Choose a file
        <input
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFile}
          hidden
        />
      </label>

      <span className="upload-caption">
        CSV or Excel · Your analysis is based on the file you upload
      </span>
    </div>
  );

  const sidebar = (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">w.</div>
        <span>whyleave</span>
      </div>

      <div className="sidebar-label">WORKSPACE</div>

      {[
        ["home", "home", "Overview"],
        ["analyse", "analyse", "Analyse data"],
        ["insights", "insights", "Insights"],
        ["actions", "actions", "Action plan"],
      ].map(([id, icon, label]) => (
        <button
          key={id}
          className={`nav-item ${page === id ? "active" : ""}`}
          onClick={() => go(id)}
        >
          <Icon type={icon} />
          {label}
          {id === "insights" && data && (
            <span className="nav-dot" />
          )}
        </button>
      ))}

      <div className="sidebar-bottom">
        <div className="sidebar-mini-card">
          <div className="mini-star">✳</div>
          <div className="mini-heading">Curiosity is a good start.</div>
          <p>Upload your data. Leave the guesswork behind.</p>
        </div>
        <div className="profile-row">
          <div className="profile-avatar">W</div>
          <div>
            <div className="profile-name">Business workspace</div>
            <div className="profile-caption">Personal analytics</div>
          </div>
        </div>
      </div>
    </aside>
  );

  const header = (
    <header className="topbar">
      <div className="breadcrumb">
        <span>Workspace</span>
        <span className="crumb-slash">/</span>
        <strong>
          {page === "home" ? "Overview" :
           page === "analyse" ? "Analyse data" :
           page === "insights" ? "Insights" : "Action plan"}
        </strong>
      </div>
      <div className="topbar-right">
        <span className="status-dot" />
        <span>Data-first intelligence</span>
      </div>
    </header>
  );

  const home = (
    <>
      <section className="hero">
        <div className="hero-text">
          <span className="eyebrow">YOUR BUSINESS, DECODED</span>
          <h1>
            There's more
            <br />
            <em>to your data.</em>
          </h1>
          <p>
            Your business generates the numbers.
            WhyLeave helps you discover what they mean
            and what to do next.
          </p>
          <button className="primary-button" onClick={() => go("analyse")}>
            Start exploring <span>↗</span>
          </button>
        </div>

        <div className="hero-art">
          <div className="art-glow" />
          <div className="art-circle circle-outer" />
          <div className="art-circle circle-inner" />
          <div className="art-spark spark1">✳</div>
          <div className="art-spark spark2">✦</div>
          <div className="art-spark spark3">✳</div>
          <div className="art-card card-one">
            <div className="art-card-label">THE BIG PICTURE</div>
            <div className="art-card-value">Patterns</div>
            <div className="art-card-line">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="art-card card-two">
            <div className="art-card-label">WHAT'S NEXT?</div>
            <div className="art-card-value">Take action.</div>
            <div className="art-card-small">
              <span className="green-pill">↗ Opportunity</span>
            </div>
          </div>
          <div className="art-center">
            <div className="art-center-symbol">w</div>
            <div className="art-center-text">Look closer.</div>
          </div>
        </div>
      </section>

      <section className="section-title-row">
        <div>
          <span className="eyebrow">A BETTER WAY TO UNDERSTAND</span>
          <h2>From data to direction.</h2>
        </div>
      </section>

      <div className="feature-grid">
        <div className="feature-card feature-dark">
          <div className="feature-number">01</div>
          <div className="feature-illustration graph-ill">
            <div className="graph-bars">
              {[36, 58, 44, 78, 60, 94, 72].map((v, i) => (
                <span key={i} style={{ height: `${v}%` }} />
              ))}
            </div>
            <div className="graph-arrow">↗</div>
          </div>
          <h3>Find the patterns.</h3>
          <p>See what's happening across your business, without digging through spreadsheets.</p>
        </div>

        <div className="feature-card feature-lime">
          <div className="feature-number">02</div>
          <div className="feature-illustration insight-ill">
            <div className="insight-orb">✳</div>
            <div className="insight-ring" />
            <div className="insight-bubble">Aha!</div>
          </div>
          <h3>Understand the why.</h3>
          <p>Turn patterns into understandable findings backed by your data.</p>
        </div>

        <div className="feature-card feature-cream">
          <div className="feature-number">03</div>
          <div className="feature-illustration action-ill">
            <div className="action-sheet">
              <span>✓</span> Explore
              <span>✓</span> Prioritize
              <span>✓</span> Improve
            </div>
          </div>
          <h3>Make your next move.</h3>
          <p>Get practical recommendations to help you make informed decisions.</p>
        </div>
      </div>

      <section className="bottom-cta">
        <div>
          <span className="eyebrow">READY WHEN YOU ARE</span>
          <h2>Let's make sense of it.</h2>
          <p>Bring a spreadsheet. Leave with a better question.</p>
        </div>
        <button className="primary-button" onClick={() => go("analyse")}>
          Analyse my data ↗
        </button>
      </section>
    </>
  );

  const analyse = (
    <>
      <div className="page-heading">
        <span className="eyebrow">DATA EXPLORATION</span>
        <h1>Let's get to know <em>your data.</em></h1>
        <p>
          Upload a spreadsheet to uncover patterns, trends and
          opportunities hiding in the numbers.
        </p>
      </div>

      {renderUpload()}

      {loading && (
        <div className="loading-panel">
          <div className="loading-orb">✳</div>
          <h3>Looking closer...</h3>
          <p>Reading your data and looking for patterns.</p>
          <div className="loading-track">
            <div />
          </div>
        </div>
      )}

      {error && (
        <div className="error-box">
          <strong>Something didn't work.</strong>
          <p>{error}</p>
          <button className="secondary-button" onClick={() => setError("")}>
            Try again
          </button>
        </div>
      )}

      {data && !loading && (
        <div className="upload-success">
          <span>✓</span> {data.filename} · {data.rows.toLocaleString()} records
          <button onClick={() => go("insights")}>View results ↗</button>
        </div>
      )}

      <div className="data-note">
        <span>◈</span>
        <div>
          <strong>What can you upload?</strong>
          <p>
            Sales reports, customer records, product data,
            transaction spreadsheets and other tabular data.
            Insights depend on the fields present in your file.
          </p>
        </div>
      </div>
    </>
  );

  const insights = (
    <>
      {!data ? (
        <div className="empty-state">
          <div className="empty-symbol">✳</div>
          <h2>Insights start with data.</h2>
          <p>Upload a dataset to uncover patterns in your business.</p>
          <button className="primary-button" onClick={() => go("analyse")}>
            Upload data ↗
          </button>
        </div>
      ) : (
        <>
          <div className="results-heading">
            <div>
              <span className="eyebrow">YOUR DATA REPORT</span>
              <h1>Here's what <em>we found.</em></h1>
              <p>
                Analysis of <strong>{data.filename}</strong>
                <span className="file-chip">
                  {data.rows.toLocaleString()} records
                </span>
              </p>
            </div>
            <button className="secondary-button" onClick={downloadReport}>
              ↓ Export report
            </button>
          </div>

          <div className="metric-grid">
            {data.metrics.map((m, i) => (
              <div className={`metric-card mc-${i}`} key={i}>
                <span className="metric-label">{m.label}</span>
                <div className="metric-value">{m.value}</div>
                <span className="metric-detail">{m.detail}</span>
                <div className="metric-decoration">✳</div>
              </div>
            ))}
          </div>

          <div className="results-section">
            <div className="section-header">
              <div>
                <span className="eyebrow">OBSERVATIONS</span>
                <h2>Patterns worth noticing.</h2>
              </div>
              <span className="count-pill">
                {data.insights.length} findings
              </span>
            </div>

            <div className="insight-grid">
              {data.insights.map((insight, i) => (
                <div className="insight-card" key={i}>
                  <div className="insight-card-top">
                    <span className={`insight-type ${insight.type}`}>
                      {insight.type}
                    </span>
                    <span className="insight-index">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3>{insight.title}</h3>
                  <p>{insight.description}</p>
                  <div className="evidence">
                    <span>◈</span>
                    <div>
                      <span className="evidence-label">DATA EVIDENCE</span>
                      <p>{insight.evidence}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {data.charts?.trend?.length > 0 && (
            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <span className="eyebrow">TIME SERIES</span>
                  <h2>Activity over time.</h2>
                  <p>Record volume grouped by month.</p>
                </div>
                <span className="chart-tag">MONTHLY</span>
              </div>
              <TrendChart data={data.charts.trend} />
            </div>
          )}

          {data.charts?.category?.length > 0 && (
            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <span className="eyebrow">SEGMENT BREAKDOWN</span>
                  <h2>Where records cluster.</h2>
                  <p>Top categories by record count.</p>
                </div>
              </div>
              <BarChart data={data.charts.category} />
            </div>
          )}

          {data.charts?.revenue_by_category?.length > 0 && (
            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <span className="eyebrow">SEGMENT VALUE</span>
                  <h2>Value by category.</h2>
                  <p>Aggregated values from your data.</p>
                </div>
              </div>
              <BarChart
                data={data.charts.revenue_by_category}
                color="purple"
              />
            </div>
          )}

          {data.charts?.numeric?.length > 0 && (
            <div className="chart-panel">
              <div className="chart-panel-heading">
                <div>
                  <span className="eyebrow">NUMERIC OVERVIEW</span>
                  <h2>Explore the distributions.</h2>
                </div>
              </div>
              <div className="numeric-table-wrap">
                <table className="numeric-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Mean</th>
                      <th>Median</th>
                      <th>Minimum</th>
                      <th>Maximum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.charts.numeric.map((n, i) => (
                      <tr key={i}>
                        <td>{n.name}</td>
                        <td>{n.mean.toLocaleString()}</td>
                        <td>{n.median.toLocaleString()}</td>
                        <td>{n.min.toLocaleString()}</td>
                        <td>{n.max.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="results-section">
            <div className="section-header">
              <div>
                <span className="eyebrow">WHAT TO DO NEXT</span>
                <h2>Ideas worth acting on.</h2>
              </div>
            </div>

            <div className="recommendation-list">
              {data.recommendations.map((r, i) => (
                <div className="recommendation" key={i}>
                  <div className="rec-number">
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div className="rec-body">
                    <h3>{r.title}</h3>
                    <p>{r.description}</p>
                  </div>
                  <span className={`priority ${r.priority.toLowerCase()}`}>
                    {r.priority}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="data-preview-panel">
            <div className="chart-panel-heading">
              <div>
                <span className="eyebrow">SOURCE DATA</span>
                <h2>Inside your spreadsheet.</h2>
                <p>Preview of the first eight records.</p>
              </div>
              <button className="text-button" onClick={() => go("analyse")}>
                Upload another ↗
              </button>
            </div>
            <div className="table-scroll">
              <table className="preview-table">
                <thead>
                  <tr>
                    {data.column_names.map((c, i) => (
                      <th key={i}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.preview.map((row, i) => (
                    <tr key={i}>
                      {data.column_names.map((c, j) => (
                        <td key={j}>
                          {row[c] == null ? "—" : String(row[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );

  const actions = (
    <>
      <div className="page-heading">
        <span className="eyebrow">NEXT STEPS</span>
        <h1>Turn insight <em>into action.</em></h1>
        <p>Practical steps derived from the patterns in your uploaded data.</p>
      </div>
      {!data ? (
        <div className="empty-state">
          <div className="empty-symbol">↗</div>
          <h2>No analysis yet.</h2>
          <p>Upload your data to get recommendations.</p>
          <button className="primary-button" onClick={() => go("analyse")}>
            Analyse data ↗
          </button>
        </div>
      ) : (
        <div className="recommendation-list">
          {data.recommendations.map((r, i) => (
            <div className="recommendation" key={i}>
              <div className="rec-number">{String(i + 1).padStart(2, "0")}</div>
              <div className="rec-body">
                <h3>{r.title}</h3>
                <p>{r.description}</p>
              </div>
              <span className={`priority ${r.priority.toLowerCase()}`}>
                {r.priority}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className="app-shell">
      {sidebar}
      <div className="main-shell">
        {header}
        <main className="main-content">
          {page === "home" && home}
          {page === "analyse" && analyse}
          {page === "insights" && insights}
          {page === "actions" && actions}
        </main>
        <footer className="footer">
          <span>whyleave © 2026</span>
          <span>See the pattern. Make the move.</span>
        </footer>
      </div>
    </div>
  );
}

export default App;
