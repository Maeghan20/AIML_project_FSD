
import { useState } from "react";
import { simulateWhatIf } from "../api";
import { SlidersHorizontal, TrendingUp, RefreshCw } from "lucide-react";

const controls = [
  {
    feature: "ExitRates",
    label: "Exit rate",
    description: "Reduce the share of sessions ending on a page.",
    mode: "multiply",
    min: 0.5,
    max: 1,
    step: 0.05,
    defaultValue: 0.75,
    suffix: "%",
    display: true,
  },
  {
    feature: "BounceRates",
    label: "Bounce rate",
    description: "Reduce the share of sessions leaving after a single page.",
    mode: "multiply",
    min: 0.5,
    max: 1,
    step: 0.05,
    defaultValue: 0.75,
    suffix: "%",
    display: true,
  },
  {
    feature: "ProductRelated",
    label: "Product pages viewed",
    description: "Increase browsing depth.",
    mode: "multiply",
    min: 1,
    max: 2,
    step: 0.1,
    defaultValue: 1.4,
    suffix: "x",
    display: false,
  },
  {
    feature: "ProductRelated_Duration",
    label: "Time on product pages",
    description: "Increase engagement duration.",
    mode: "multiply",
    min: 1,
    max: 2,
    step: 0.1,
    defaultValue: 1.3,
    suffix: "x",
    display: false,
  },
];

export default function Simulator() {
  const [values, setValues] = useState(
    Object.fromEntries(controls.map((c) => [c.feature, c.defaultValue]))
  );
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function changeValue(feature, value) {
    setValues((old) => ({ ...old, [feature]: Number(value) }));
  }

  function reset() {
    setValues(
      Object.fromEntries(controls.map((c) => [c.feature, c.defaultValue]))
    );
    setResult(null);
    setError("");
  }

  async function runSimulation() {
    setLoading(true);
    setError("");

    const changes = controls.map((c) => ({
      feature: c.feature,
      mode: c.mode,
      value: values[c.feature],
    }));

    try {
      const res = await simulateWhatIf({
        scope: "store",
        changes,
      });

      setResult(res.data);
    } catch {
      setError("Simulation failed. Check the backend connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <div className="eyebrow">SCENARIO ANALYSIS</div>
          <h1>What-if simulator</h1>
          <p className="page-description">
            Explore how changes to shopping behaviour could influence predicted
            purchases.
          </p>
        </div>
      </div>

      <div className="simulator-grid">
        <div className="panel simulator-controls">
          <div className="panel-heading">
            <div>
              <h2>Adjust behaviour</h2>
              <p>Change the assumptions used in the simulation.</p>
            </div>
            <SlidersHorizontal size={20} className="heading-icon" />
          </div>

          {controls.map((c) => (
            <div className="slider-control" key={c.feature}>
              <div className="slider-header">
                <strong>{c.label}</strong>
                <span className="slider-value">
                  {c.display
                    ? `${((1 - values[c.feature]) * 100).toFixed(0)}% reduction`
                    : `${values[c.feature].toFixed(1)}x`}
                </span>
              </div>

              <p>{c.description}</p>

              <input
                type="range"
                min={c.min}
                max={c.max}
                step={c.step}
                value={values[c.feature]}
                onChange={(e) =>
                  changeValue(c.feature, e.target.value)
                }
              />

              <div className="slider-range">
                <span>{c.min}</span>
                <span>{c.max}</span>
              </div>
            </div>
          ))}

          <div className="simulator-actions">
            <button className="primary-btn" onClick={runSimulation} disabled={loading}>
              {loading ? "Calculating..." : "Run simulation"}
            </button>

            <button className="secondary-btn" onClick={reset}>
              <RefreshCw size={16} /> Reset
            </button>
          </div>

          {error && <div className="error-text">{error}</div>}
        </div>

        <div className="panel simulator-results">
          <div className="panel-heading">
            <div>
              <h2>Simulation results</h2>
              <p>Model-estimated change in store performance</p>
            </div>
          </div>

          {!result ? (
            <div className="simulation-empty">
              <div className="simulation-empty-icon">
                <TrendingUp size={30} />
              </div>
              <h3>Explore a scenario</h3>
              <p>
                Adjust the controls and run a simulation to see the predicted
                change.
              </p>
            </div>
          ) : (
            <>
              <div className="simulation-result">
                <div className="mini-label">PURCHASE PROBABILITY</div>

                <div className="result-comparison">
                  <div>
                    <div className="mini-label">Before</div>
                    <div className="result-value">
                      {(result.p_buy_before * 100).toFixed(1)}%
                    </div>
                  </div>

                  <div className="result-arrow">→</div>

                  <div>
                    <div className="mini-label">After</div>
                    <div className="result-value result-after">
                      {(result.p_buy_after * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>

                <div className="result-delta">
                  {(result.p_buy_after - result.p_buy_before >= 0 ? "+" : "") +
                    (
                      (result.p_buy_after - result.p_buy_before) *
                      100
                    ).toFixed(2)}{" "}
                  percentage points
                </div>
              </div>

              <div className="simulation-result">
                <div className="mini-label">ABANDONMENT PROBABILITY</div>

                <div className="result-comparison">
                  <div>
                    <div className="mini-label">Before</div>
                    <div className="result-value">
                      {(result.risk_before * 100).toFixed(1)}%
                    </div>
                  </div>

                  <div className="result-arrow">→</div>

                  <div>
                    <div className="mini-label">After</div>
                    <div className="result-value result-after">
                      {(result.risk_after * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>

              <div className="impact-box">
                <TrendingUp size={20} />
                <div>
                  <div className="mini-label">ESTIMATED CHANGE</div>
                  <p>
                    {result.extra_purchases_per_100 >= 0 ? "+" : ""}
                    {result.extra_purchases_per_100.toFixed(2)} predicted
                    purchases per 100 sessions under this scenario.
                  </p>
                </div>
              </div>

              <div className="simulation-disclaimer">
                <strong>Important:</strong> These are model-based estimates
                using patterns in public data. They do not represent guaranteed
                gains or the results of a real intervention.
              </div>
            </>
          )}
        </div>
      </div>

      <div className="disclaimer">
        The simulator changes features in a trained model. It does not simulate
        causal effects. Real improvements must be measured with experiments.
      </div>
    </div>
  );
}
