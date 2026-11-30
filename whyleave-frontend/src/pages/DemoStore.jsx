
import { useState } from "react";
import { postEvent } from "../api";
import {
  ShoppingBag,
  ArrowLeft,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from "lucide-react";

const products = [
  {
    id: 1,
    name: "Everyday Tote",
    category: "Accessories",
    price: 899,
    description:
      "A lightweight everyday bag designed for carrying your essentials.",
    image:
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 2,
    name: "Cloud Desk Lamp",
    category: "Home",
    price: 1499,
    description:
      "Soft ambient lighting for your desk or bedside.",
    image:
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 3,
    name: "Ceramic Coffee Cup",
    category: "Lifestyle",
    price: 599,
    description:
      "A minimal ceramic cup for your everyday coffee.",
    image:
      "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 4,
    name: "Daily Planner",
    category: "Stationery",
    price: 499,
    description:
      "A simple undated planner for organising your day.",
    image:
      "https://images.unsplash.com/photo-1517842645767-c639042777db?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 5,
    name: "Minimal Wallet",
    category: "Accessories",
    price: 749,
    description:
      "A compact wallet for your everyday essentials.",
    image:
      "https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: 6,
    name: "Soft Throw",
    category: "Home",
    price: 1799,
    description:
      "A soft, cosy throw for your living space.",
    image:
      "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=800&q=80",
  },
];

const initialEvent = {
  administrative: 0,
  administrative_duration: 0,
  informational: 0,
  informational_duration: 0,
  product_related: 0,
  product_related_duration: 0,
  bounce_rates: 0.02,
  exit_rates: 0.02,
  page_values: 0,
  special_day: 0,
  month: "Nov",
  visitor_type: "Returning_Visitor",
  weekend: false,
};

function getMonth() {
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "June",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return months[new Date().getMonth()];
}

export default function DemoStore() {
  const [cart, setCart] = useState([]);
  const [product, setProduct] = useState(null);
  const [visitorType, setVisitorType] = useState("Returning_Visitor");
  const [event, setEvent] = useState(initialEvent);
  const [seconds, setSeconds] = useState(0);
  const [finished, setFinished] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checkout, setCheckout] = useState(false);

  function browseProduct(p) {
    setProduct(p);
    setEvent((old) => ({
      ...old,
      product_related: old.product_related + 1,
      product_related_duration: old.product_related_duration + 30,
      page_values: old.page_values + 0.1,
    }));
    setSeconds((old) => old + 30);
  }

  function browseInfo() {
    setEvent((old) => ({
      ...old,
      informational: old.informational + 1,
      informational_duration: old.informational_duration + 20,
    }));
    setSeconds((old) => old + 20);
  }

  function browseAdministrative() {
    setEvent((old) => ({
      ...old,
      administrative: old.administrative + 1,
      administrative_duration: old.administrative_duration + 20,
    }));
    setSeconds((old) => old + 20);
  }

  function addToCart(p) {
    setCart((old) => {
      const found = old.find((x) => x.id === p.id);
      if (found) {
        return old.map((x) =>
          x.id === p.id ? { ...x, quantity: x.quantity + 1 } : x
        );
      }
      return [...old, { ...p, quantity: 1 }];
    });

    setEvent((old) => ({
      ...old,
      administrative: old.administrative + 1,
      administrative_duration: old.administrative_duration + 30,
      page_values: old.page_values + 1,
    }));
    setSeconds((old) => old + 30);
    setProduct(null);
  }

  function removeFromCart(id) {
    setCart((old) =>
      old
        .map((x) => (x.id === id ? { ...x, quantity: x.quantity - 1 } : x))
        .filter((x) => x.quantity > 0)
    );
  }

  const total = cart.reduce((sum, x) => sum + x.price * x.quantity, 0);

  async function endSession(purchased) {
    if (loading) return;

    setLoading(true);
    setError("");
    setFinished(null);

    const productCount = Math.max(
      event.product_related,
      1
    );

    const adjusted = {
      ...event,
      product_related: productCount,
      product_related_duration: Math.max(
        event.product_related_duration,
        productCount * 30
      ),
      page_values: purchased
        ? Math.max(event.page_values, 1)
        : event.page_values,
      visitor_type: visitorType,
      month: getMonth(),
      weekend: [0, 6].includes(new Date().getDay()),
      bounce_rates:
        event.product_related <= 1 && !purchased ? 0.08 : 0.02,
      exit_rates: purchased ? 0.01 : 0.05,
      purchased,
    };

    try {
      const res = await postEvent(adjusted);
      setFinished(res.data);
      setCart([]);
      setProduct(null);
      setCheckout(false);
      setEvent(initialEvent);
      setSeconds(0);
    } catch {
      setError(
        "Unable to submit session. Make sure the FastAPI backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  function resetStore() {
    setCart([]);
    setProduct(null);
    setCheckout(false);
    setFinished(null);
    setEvent(initialEvent);
    setSeconds(0);
    setError("");
  }

  if (finished) {
    return (
      <div className="page store-result-page">
        <div className="store-result">
          <div className="store-result-icon">
            <CheckCircle2 size={38} />
          </div>

          <div className="eyebrow">SESSION ANALYSIS COMPLETE</div>
          <h1>Session captured.</h1>
          <p className="page-description">
            The session was saved and analysed by WhyLeave.
          </p>

          <div className="store-result-grid">
            <div className="store-result-stat">
              <div className="mini-label">SESSION ID</div>
              <div className="store-result-value">
                #{finished.session_id}
              </div>
            </div>

            <div className="store-result-stat">
              <div className="mini-label">ABANDONMENT RISK</div>
              <div className="store-result-value">
                {(finished.risk * 100).toFixed(1)}%
              </div>
            </div>

            <div className="store-result-stat">
              <div className="mini-label">CLASSIFICATION</div>
              <div className="store-result-value">
                {finished.level}
              </div>
            </div>
          </div>

          <p className="store-result-segment">
            {finished.segment}
          </p>

          <div className="store-result-actions">
            <a
              className="primary-btn"
              href={`/sessions/${finished.session_id}`}
            >
              Analyse session
            </a>

            <button className="secondary-btn" onClick={resetStore}>
              Continue shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page demo-store-page">
      <div className="store-demo-banner">
        <Sparkles size={16} />
        <span>
          Demo environment · Shopping interactions are simulated.
        </span>
      </div>

      <div className="store-header">
        <div className="store-brand">morrow<span>.</span></div>

        <div className="store-header-actions">
          <select
            className="filter-select"
            value={visitorType}
            onChange={(e) => setVisitorType(e.target.value)}
          >
            <option value="Returning_Visitor">Returning visitor</option>
            <option value="New_Visitor">New visitor</option>
            <option value="Other">Other visitor</option>
          </select>

          <button
            className="store-cart-btn"
            onClick={() => setCheckout(true)}
          >
            <ShoppingBag size={18} />
            Bag ({cart.reduce((s, x) => s + x.quantity, 0)})
          </button>
        </div>
      </div>

      <div className="store-hero">
        <div>
          <div className="store-hero-eyebrow">THE EVERYDAY COLLECTION</div>
          <h1>Things that make everyday feel better.</h1>
          <p>
            Thoughtfully designed essentials for your home, desk and daily life.
          </p>
        </div>
      </div>

      <div className="store-grid">
        {products.map((p) => (
          <div className="store-product" key={p.id}>
            <div
              className="store-product-image"
              onClick={() => browseProduct(p)}
            >
              <img src={p.image} alt={p.name} loading="lazy" />
              <button
                className="store-quick-add"
                onClick={(e) => {
                  e.stopPropagation();
                  addToCart(p);
                }}
              >
                <Plus size={16} />
              </button>
            </div>

            <div className="store-product-category">{p.category}</div>
            <div className="store-product-name">{p.name}</div>
            <div className="store-product-price">
              ₹{p.price.toLocaleString("en-IN")}
            </div>

            <button
              className="store-view-btn"
              onClick={() => browseProduct(p)}
            >
              View product
            </button>
          </div>
        ))}
      </div>

      {product && (
        <div className="store-overlay">
          <div className="store-modal">
            <button
              className="modal-back"
              onClick={() => setProduct(null)}
            >
              <ArrowLeft size={16} /> Back to collection
            </button>

            <div className="store-modal-grid">
              <img src={product.image} alt={product.name} />

              <div className="store-modal-content">
                <div className="store-product-category">
                  {product.category}
                </div>
                <h2>{product.name}</h2>
                <div className="store-product-price modal-price">
                  ₹{product.price.toLocaleString("en-IN")}
                </div>
                <p>{product.description}</p>

                <div className="store-trust">
                  Easy returns · Secure checkout · Customer support
                </div>

                <button
                  className="primary-btn store-add-btn"
                  onClick={() => addToCart(product)}
                >
                  <ShoppingBag size={17} /> Add to bag
                </button>

                <button
                  className="secondary-btn store-info-btn"
                  onClick={browseInfo}
                >
                  View product information
                </button>

                <button
                  className="secondary-btn store-info-btn"
                  onClick={browseAdministrative}
                >
                  View delivery & returns
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {checkout && (
        <div className="store-overlay">
          <div className="store-modal store-cart-modal">
            <button
              className="modal-back"
              onClick={() => setCheckout(false)}
            >
              <ArrowLeft size={16} /> Continue browsing
            </button>

            <h2>Your bag</h2>

            {cart.length === 0 ? (
              <div className="empty-state">Your bag is empty.</div>
            ) : (
              <>
                {cart.map((x) => (
                  <div className="cart-row" key={x.id}>
                    <img src={x.image} alt={x.name} />
                    <div className="cart-item-details">
                      <strong>{x.name}</strong>
                      <div>₹{x.price.toLocaleString("en-IN")}</div>
                      <div className="cart-quantity">
                        <button onClick={() => removeFromCart(x.id)}>
                          <Minus size={14} />
                        </button>
                        <span>{x.quantity}</span>
                        <button onClick={() => addToCart(x)}>
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="cart-total">
                  <span>Total</span>
                  <strong>₹{total.toLocaleString("en-IN")}</strong>
                </div>

                <button
                  className="primary-btn store-add-btn"
                  onClick={() => endSession(true)}
                  disabled={loading}
                >
                  {loading ? "Submitting..." : "Simulate purchase"}
                </button>
              </>
            )}

            <button
              className="secondary-btn store-info-btn"
              onClick={() => endSession(false)}
              disabled={loading}
            >
              {loading ? "Submitting..." : "End session without purchase"}
            </button>
          </div>
        </div>
      )}

      <div className="store-demo-footer">
        This is a fictional storefront used to generate simulated behavioural
        data for the WhyLeave prototype.
      </div>

      {error && (
        <div className="store-error">
          <AlertCircle size={16} />
          {error}
        </div>
      )}
    </div>
  );
}
