"""Model wrapper: load model, predict, SHAP explain, what-if. Reads files produced by ml/train.py."""
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import shap

ROOT = Path(__file__).resolve().parent.parent / "ml"
ART = ROOT / "artifacts"
DATA = ROOT / "data" / "online_shoppers_intention.csv"

META = json.loads((ART / "meta.json").read_text())
FEATURES = META["features"]
MODEL = joblib.load(ART / "model.joblib")
EXPLAINER = shap.TreeExplainer(MODEL)

# The model was trained with class weights, so raw scores are inflated. This standard prior-shift
# correction turns them back into realistic purchase probabilities (checked against held-out data).
SPW = META["class_balance"]["abandoned"] / META["class_balance"]["purchased"]

LEVER_FEATURES = ["ExitRates", "BounceRates", "PageValues", "ProductRelated", "ProductRelated_Duration"]


def calibrate(p):
    p = np.asarray(p, dtype=float)
    return p / (p + (1 - p) * SPW)


def level_of(p_buy: float) -> str:
    # bands validated on held-out data: <10% -> ~2% bought, 10-40% -> ~25%, >=40% -> ~62%
    if p_buy >= 0.40:
        return "Low"
    if p_buy >= 0.10:
        return "Medium"
    return "High"


SEGMENT = {"Low": "Likely buyer", "Medium": "Persuadable", "High": "Unlikely to buy"}


def to_frame(rows: list[dict]) -> pd.DataFrame:
    return pd.DataFrame(rows).reindex(columns=FEATURES, fill_value=0).astype(float)


def event_to_features(ev: dict) -> dict:
    """Convert a friendly demo-store event into the model's feature dict."""
    f = {k: 0.0 for k in FEATURES}
    mapping = {
        "administrative": "Administrative", "administrative_duration": "Administrative_Duration",
        "informational": "Informational", "informational_duration": "Informational_Duration",
        "product_related": "ProductRelated", "product_related_duration": "ProductRelated_Duration",
        "bounce_rates": "BounceRates", "exit_rates": "ExitRates",
        "page_values": "PageValues", "special_day": "SpecialDay",
    }
    for src, dst in mapping.items():
        f[dst] = float(ev.get(src, 0) or 0)
    f["Weekend"] = 1.0 if ev.get("weekend") else 0.0
    m = f"Month_{ev.get('month', 'Nov')}"
    if m in f:
        f[m] = 1.0
    v = f"VisitorType_{ev.get('visitor_type', 'Returning_Visitor')}"
    if v in f:
        f[v] = 1.0
    return f


def predict(rows: list[dict]) -> np.ndarray:
    raw = MODEL.predict_proba(to_frame(rows))[:, 1]
    return calibrate(raw)


def abandon_shap(rows: list[dict]) -> pd.DataFrame:
    """SHAP values oriented so that POSITIVE = pushes toward abandonment."""
    sv = EXPLAINER.shap_values(to_frame(rows))
    if isinstance(sv, list):
        sv = sv[1]
    elif getattr(sv, "ndim", 2) == 3:
        sv = sv[:, :, 1]
    return pd.DataFrame(-sv, columns=FEATURES)


def visitor_type(f: dict) -> str:
    for k in ("Returning_Visitor", "New_Visitor", "Other"):
        if f.get(f"VisitorType_{k}"):
            return k
    return "Other"


def month_of(f: dict) -> str:
    for k in f:
        if k.startswith("Month_") and f[k]:
            return k[6:]
    return "-"


# ---- reference stats from the full public dataset (what buyers vs non-buyers typically look like) ----
def _build_reference():
    d = pd.read_csv(DATA)
    d["Weekend"] = d["Weekend"].astype(int)
    rev = d["Revenue"].astype(int)
    d = d.drop(columns=["Revenue", "OperatingSystems", "Browser", "Region", "TrafficType"])
    X = pd.get_dummies(d, columns=["Month", "VisitorType"], dtype=int).reindex(columns=FEATURES, fill_value=0)
    ref = {
        "buyer": X[rev == 1].median().to_dict(),
        "nonbuyer": X[rev == 0].median().to_dict(),
    }
    ref["buyer"]["PageValues_nonzero"] = float(X.loc[(rev == 1) & (X.PageValues > 0), "PageValues"].median())
    return ref


REF = _build_reference()


# ---- what-if ----
def apply_changes(rows: list[dict], changes: list[dict]) -> list[dict]:
    """changes: [{feature, mode: multiply|add|set|at_least, value}]"""
    out = []
    for r in rows:
        r = dict(r)
        for c in changes:
            ft, mode, val = c["feature"], c["mode"], float(c["value"])
            if ft not in r:
                continue
            if mode == "multiply":
                r[ft] = r[ft] * val
            elif mode == "add":
                r[ft] = r[ft] + val
            elif mode == "set":
                r[ft] = val
            elif mode == "at_least":
                r[ft] = max(r[ft], val)
            if ft in ("ExitRates", "BounceRates"):
                r[ft] = min(max(r[ft], 0.0), 0.2)
            else:
                r[ft] = max(r[ft], 0.0)
        out.append(r)
    return out


def whatif(rows: list[dict], changes: list[dict]) -> dict:
    before = predict(rows)
    after = predict(apply_changes(rows, changes))
    return {
        "p_buy_before": float(before.mean()), "p_buy_after": float(after.mean()),
        "risk_before": float(1 - before.mean()), "risk_after": float(1 - after.mean()),
        "extra_purchases_per_100": float((after.mean() - before.mean()) * 100),
    }