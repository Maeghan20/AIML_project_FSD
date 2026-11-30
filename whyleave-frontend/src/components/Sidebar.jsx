
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  SlidersHorizontal,
  MessageSquare,
  ShoppingBag,
  ChevronRight,
  Activity,
} from "lucide-react";

const links = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/sessions", label: "At-risk sessions", icon: Users },
  { to: "/simulator", label: "What-if simulator", icon: SlidersHorizontal },
  { to: "/assistant", label: "Ask WhyLeave", icon: MessageSquare },
  { to: "/store", label: "Demo store", icon: ShoppingBag },
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Activity size={22} />
        </div>
        <div>
          <div className="brand-name">WhyLeave</div>
          <div className="brand-sub">Behaviour intelligence</div>
        </div>
      </div>

      <div className="nav-label">WORKSPACE</div>

      <nav className="nav-list">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `nav-link ${isActive ? "active" : ""}`
            }
          >
            <Icon size={19} />
            <span>{label}</span>
            {to === "/sessions" && <ChevronRight size={14} className="nav-arrow" />}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-help">
          <div className="help-icon">
            <Activity size={17} />
          </div>
          <div>
            <div className="help-title">Powered by ML</div>
            <div className="help-sub">XGBoost + SHAP</div>
          </div>
        </div>

        <div className="sidebar-footer">
          <span className="status-dot" />
          WhyLeave prototype
        </div>
      </div>
    </aside>
  );
}
