
import { useState } from "react";
import { askWhyLeave } from "../api";
import { Send, Sparkles, MessageSquare } from "lucide-react";

const suggestions = [
  "What is my abandonment rate?",
  "What should I fix first?",
  "Why are shoppers leaving?",
  "Explain my store funnel",
];

export default function Assistant() {
  const [lang, setLang] = useState("en");
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I'm WhyLeave. Ask me about your store's shopping behaviour, abandonment patterns or what you should improve next.",
    },
  ]);

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function sendQuestion(text = question) {
    const q = text.trim();
    if (!q || loading) return;

    setMessages((old) => [...old, { role: "user", content: q }]);
    setQuestion("");
    setLoading(true);
    setError("");

    try {
      const res = await askWhyLeave(q, lang);
      setMessages((old) => [
        ...old,
        {
          role: "assistant",
          content: res.data.answer,
          used_llm: res.data.used_llm,
        },
      ]);
    } catch {
      setError("Unable to get a response. Check your backend connection.");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendQuestion();
  }

  return (
    <div className="page assistant-page">
      <div className="page-header">
        <div>
          <div className="eyebrow">AI STORE ASSISTANT</div>
          <h1>Ask WhyLeave</h1>
          <p className="page-description">
            Understand your store data without needing analytics expertise.
          </p>
        </div>

        <select
          className="filter-select"
          value={lang}
          onChange={(e) => setLang(e.target.value)}
        >
          <option value="en">English</option>
          <option value="hi">Hinglish</option>
        </select>
      </div>

      <div className="chat-panel">
        <div className="chat-header">
          <div className="chat-avatar">
            <Sparkles size={20} />
          </div>
          <div>
            <strong>WhyLeave Assistant</strong>
            <div className="chat-status">Store data grounded</div>
          </div>
        </div>

        <div className="chat-messages">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`chat-message ${m.role === "user" ? "user" : "bot"}`}
            >
              {m.role === "assistant" && (
                <div className="message-avatar">
                  <Sparkles size={15} />
                </div>
              )}

              <div className="message-content">
                {m.content}
                {m.role === "assistant" && m.used_llm === false && i > 0 && (
                  <div className="message-source">
                    Template-based response
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="chat-message bot">
              <div className="message-avatar">
                <Sparkles size={15} />
              </div>
              <div className="message-content typing">
                Analysing store data...
              </div>
            </div>
          )}
        </div>

        {messages.length === 1 && (
          <div className="chat-suggestions">
            {suggestions.map((s) => (
              <button key={s} onClick={() => sendQuestion(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        {error && <div className="error-text">{error}</div>}

        <form className="chat-input-row" onSubmit={handleSubmit}>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              lang === "hi"
                ? "Apne store ke baare mein poochein..."
                : "Ask something about your store..."
            }
            disabled={loading}
          />

          <button
            className="send-btn"
            type="submit"
            disabled={loading || !question.trim()}
          >
            <Send size={18} />
          </button>
        </form>

        <div className="chat-footer-note">
          <MessageSquare size={14} />
          Responses use store-level analytics context. They may not answer
          questions outside the available data.
        </div>
      </div>
    </div>
  );
}
