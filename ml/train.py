"""
WhyLeave - Block 1: model training
Run:  python train.py
Needs: pandas numpy scikit-learn xgboost shap matplotlib joblib

Target note: in the UCI dataset, Revenue = True means the session ended in a purchase.
WhyLeave defines  abandonment_risk = 1 - P(purchase).
"""
import json
import warnings
from pathlib import Path

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (ConfusionMatrixDisplay, average_precision_score,
                             confusion_matrix, f1_score, precision_recall_curve,
                             precision_score, recall_score, roc_auc_score, roc_curve)
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

warnings.filterwarnings("ignore")
HERE = Path(__file__).parent
OUT = HERE / "artifacts"
OUT.mkdir(exist_ok=True)
SEED = 42

# ------------------------------------------------------------------ 1. Load
df = pd.read_csv(HERE / "data" / "online_shoppers_intention.csv")
df["Revenue"] = df["Revenue"].astype(int)
df["Weekend"] = df["Weekend"].astype(int)
print(f"Rows: {len(df)} | Purchases: {df.Revenue.sum()} ({df.Revenue.mean():.1%}) "
      f"| Abandoned: {(1 - df.Revenue).sum()} ({1 - df.Revenue.mean():.1%})")

# Drop technical ID columns: an owner can't act on 'Browser 7' or 'Region 3',
# and dropping them keeps explanations understandable.
df = df.drop(columns=["OperatingSystems", "Browser", "Region", "TrafficType"])

# ------------------------------------------------------------------ 2. Features
X = pd.get_dummies(df.drop(columns=["Revenue"]), columns=["Month", "VisitorType"], dtype=int)
y = df["Revenue"]
FEATURES = list(X.columns)

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, stratify=y, random_state=SEED)
neg, pos = (y_train == 0).sum(), (y_train == 1).sum()
spw = neg / pos  # imbalance ratio

# ------------------------------------------------------------------ 3. Models
models = {
    "Logistic Regression": make_pipeline(
        StandardScaler(), LogisticRegression(max_iter=2000, class_weight="balanced")),
    "Random Forest": RandomForestClassifier(
        n_estimators=300, min_samples_leaf=3, class_weight="balanced_subsample",
        n_jobs=-1, random_state=SEED),
    "XGBoost": XGBClassifier(
        n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.9,
        colsample_bytree=0.9, scale_pos_weight=spw, eval_metric="logloss",
        random_state=SEED, n_jobs=-1),
}

rows, fitted, probs = [], {}, {}
for name, m in models.items():
    m.fit(X_train, y_train)
    p = m.predict_proba(X_test)[:, 1]
    pred = (p >= 0.5).astype(int)
    rows.append({
        "Model": name,
        "ROC-AUC": roc_auc_score(y_test, p),
        "PR-AUC": average_precision_score(y_test, p),
        "Precision": precision_score(y_test, pred),
        "Recall": recall_score(y_test, pred),
        "F1": f1_score(y_test, pred),
    })
    fitted[name], probs[name] = m, p

results = pd.DataFrame(rows).round(4)
results.to_csv(OUT / "model_comparison.csv", index=False)
print("\n=== Model comparison (test set, purchase = positive class, threshold 0.5) ===")
print(results.to_string(index=False))

# Deployed model: best tree model by ROC-AUC (SHAP TreeExplainer needs a tree model).
tree_results = results[results.Model != "Logistic Regression"]
best_name = tree_results.sort_values("ROC-AUC", ascending=False).iloc[0]["Model"]
best = fitted[best_name]
print(f"\nDeployed model: {best_name}")

# ------------------------------------------------------------------ 4. Threshold
# Pick the F1-optimal threshold using cross-validated predictions on TRAIN only
# (no peeking at the test set).
cv_p = cross_val_predict(best, X_train, y_train, cv=StratifiedKFold(5, shuffle=True, random_state=SEED),
                         method="predict_proba")[:, 1]
prec, rec, thr = precision_recall_curve(y_train, cv_p)
f1s = 2 * prec * rec / (prec + rec + 1e-9)
threshold = float(thr[np.argmax(f1s[:-1])])
p_best = probs[best_name]
pred_best = (p_best >= threshold).astype(int)
final = {
    "model": best_name, "threshold": round(threshold, 3),
    "roc_auc": round(roc_auc_score(y_test, p_best), 4),
    "pr_auc": round(average_precision_score(y_test, p_best), 4),
    "precision": round(precision_score(y_test, pred_best), 4),
    "recall": round(recall_score(y_test, pred_best), 4),
    "f1": round(f1_score(y_test, pred_best), 4),
}
print(f"Tuned threshold: {threshold:.3f}")
print("Final test metrics @ tuned threshold:", final)

# ------------------------------------------------------------------ 5. Plots
plt.figure(figsize=(6, 5))
for name, p in probs.items():
    fpr, tpr, _ = roc_curve(y_test, p)
    plt.plot(fpr, tpr, label=f"{name} (AUC {roc_auc_score(y_test, p):.3f})")
plt.plot([0, 1], [0, 1], "k--", alpha=.4)
plt.xlabel("False positive rate"); plt.ylabel("True positive rate")
plt.title("ROC curves"); plt.legend(); plt.tight_layout()
plt.savefig(OUT / "roc_curves.png", dpi=150); plt.close()

cm = confusion_matrix(y_test, pred_best)
ConfusionMatrixDisplay(cm, display_labels=["Abandoned", "Purchased"]).plot(cmap="Blues", values_format="d")
plt.title(f"Confusion matrix - {best_name}"); plt.tight_layout()
plt.savefig(OUT / "confusion_matrix.png", dpi=150); plt.close()

# ------------------------------------------------------------------ 6. SHAP
explainer = shap.TreeExplainer(best)
sv = explainer.shap_values(X_test)
if isinstance(sv, list):          # older shap: list per class
    sv = sv[1]
elif getattr(sv, "ndim", 2) == 3:  # newer shap: (n, features, classes)
    sv = sv[:, :, 1]

plt.figure(); shap.summary_plot(sv, X_test, show=False, max_display=12)
plt.title("What drives purchase vs. abandonment (SHAP)"); plt.tight_layout()
plt.savefig(OUT / "shap_summary.png", dpi=150, bbox_inches="tight"); plt.close()

plt.figure(); shap.summary_plot(sv, X_test, plot_type="bar", show=False, max_display=12)
plt.tight_layout(); plt.savefig(OUT / "shap_bar.png", dpi=150, bbox_inches="tight"); plt.close()

global_imp = pd.Series(np.abs(sv).mean(axis=0), index=FEATURES).sort_values(ascending=False)
print("\nTop 8 features by mean |SHAP|:")
print(global_imp.head(8).round(4).to_string())

# ------------------------------------------------------------------ 7. Save
joblib.dump(best, OUT / "model.joblib")
meta = {
    "model_name": best_name,
    "features": FEATURES,
    "threshold": final["threshold"],
    "final_metrics": final,
    "comparison": results.to_dict(orient="records"),
    "class_balance": {"purchased": int(y.sum()), "abandoned": int((1 - y).sum())},
    "feature_medians": X_train.median().round(4).to_dict(),
    "feature_means": X_train.mean().round(4).to_dict(),
    "global_importance": global_imp.round(4).to_dict(),
}
(OUT / "meta.json").write_text(json.dumps(meta, indent=2))

# Seed sessions for the dashboard / backend demo (held-out rows, never trained on).
seed = X_test.copy()
seed["purchased"] = y_test.values
seed.sample(min(400, len(seed)), random_state=SEED).to_csv(OUT / "seed_sessions.csv", index=False)

print(f"\nSaved to {OUT}: model.joblib, meta.json, model_comparison.csv, seed_sessions.csv, "
      "roc_curves.png, confusion_matrix.png, shap_summary.png, shap_bar.png")