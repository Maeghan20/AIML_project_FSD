import { Lightbulb, ThumbsUp, ThumbsDown, TrendingUp } from "lucide-react";
import { postFeedback } from "../api";
import { useState } from "react";

export default function FixItCard({ card, sessionId = null }) {
  const [feedback, setFeedback] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendFeedback(rating) {
    setLoading(true);
    setError("");

    try {
      await postFeedback({
        session_id: sessionId,
        card_key: card.key,
        rating,
      });

      setFeedback(rating);
    } catch {
      setError("Feedback could not be saved.");
    } finally {
      setLoading(false);
    }
  }

  const evidence = Array.isArray(card.what_is_happening)
    ? card.what_is_happening
    : [];

  const actions = Array.isArray(card.what_to_do)
    ? card.what_to_do
    : [];

  return (
    <div className="fix-card">
      <div className="fix-card-heading">
        <div className="fix-icon">
          <Lightbulb size={19} />
        </div>
        <div className="fix-card-title">{card.title}</div>
      </div>

      {evidence.length > 0 && (
        <div className="evidence-box">
          <div className="mini-label">WHAT WE OBSERVED</div>
          {evidence.map((item, i) => (
            <p key={i} className="evidence-text">
              {item}
            </p>
          ))}
        </div>
      )}

      <div className="fix-section">
        <div className="mini-label">LIKELY WHY</div>
        <p>{card.likely_why}</p>
      </div>

      <div className="fix-section">
        <div className="mini-label">WHAT TO TRY</div>
        <ul className="action-list">
          {actions.map((action, i) => (
            <li key={i}>{action}</li>
          ))}
        </ul>
      </div>

      {card.impact && (
        <div className="impact-box">
          <TrendingUp size={18} />
          <div>
            <div className="mini-label">ESTIMATED IMPACT</div>
            <p>{card.impact.text}</p>
          </div>
        </div>
      )}

      <div className="feedback-row">
        <span>Was this recommendation helpful?</span>

        <div className="feedback-buttons">
          <button
            className={`feedback-btn ${feedback === 1 ? "selected" : ""}`}
            onClick={() => sendFeedback(1)}
            disabled={loading || feedback !== null}
            title="Helpful"
          >
            <ThumbsUp size={16} />
          </button>

          <button
            className={`feedback-btn ${feedback === -1 ? "selected" : ""}`}
            onClick={() => sendFeedback(-1)}
            disabled={loading || feedback !== null}
            title="Not helpful"
          >
            <ThumbsDown size={16} />
          </button>
        </div>
      </div>

      {feedback !== null && (
        <div className="feedback-success">
          Thank you. Your feedback was saved.
        </div>
      )}

      {error && <div className="error-text">{error}</div>}
    </div>
  );
}
