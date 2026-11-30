"""
WhyLeave backend (FastAPI).  Run:  uvicorn main:app --reload
Docs (auto-generated):  http://127.0.0.1:8000/docs
"""
import json
from pathlib import Path
from typing import Literal, Optional

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from upload_analysis import router as upload_router

import db
import llm
import ml
import rules







app = FastAPI(title="WhyLeave API", version="1.0",
              description="Predict why shoppers abandon, explain it in plain language, and suggest fixes.")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(upload_router)

# ------------------------------------------------------------------ helpers
def store_session(features: dict, purchased: Optional[int], source: str) -> int:
    sid = db.execute("INSERT INTO sessions(source, features, purchased) VALUES (?,?,?)",
                     (source, json.dumps(features), purchased))
    p = float(ml.predict([features])[0])
    db.execute("INSERT INTO predictions(session_id, p_buy, risk, level, model) VALUES (?,?,?,?,?)",
               (sid, p, 1 - p, ml.level_of(p), ml.META["model_name"]))
    return sid


def load_sessions(where: str = "", args=()) -> list[dict]:
    rows = db.query(
        "SELECT s.id, s.created_at, s.source, s.features, s.purchased, p.p_buy, p.risk, p.level "
        f"FROM sessions s JOIN predictions p ON p.session_id = s.id {where}", args)
    for r in rows:
        r["features"] = json.loads(r["features"])
    return rows


def get_session(sid: int) -> dict:
    rows = load_sessions("WHERE s.id = ?", (sid,))
    if not rows:
        raise HTTPException(404, f"Session {sid} not found")
    return rows[0]


def seed_if_empty():
    db.init()
    if db.query("SELECT COUNT(*) AS n FROM sessions")[0]["n"] > 0:
        return
    seed_path = ml.ART / "seed_sessions.csv"
    if not seed_path.exists():
        return
    df = pd.read_csv(seed_path)
    for _, r in df.iterrows():
        feats = {f: float(r[f]) for f in ml.FEATURES}
        store_session(feats, int(r["purchased"]), "seed")
    print(f"[seed] loaded {len(df)} sessions")


@app.on_event("startup")
def _startup():
    seed_if_empty()


def lang_of(lang: str) -> str:
    return "hi" if lang in ("hi", "hinglish") else "en"


def stats_dict() -> dict:
    ss = load_sessions()
    n = len(ss)
    if n == 0:
        return {"sessions": 0}
    labeled = [s for s in ss if s["purchased"] is not None]
    conv = (sum(s["purchased"] for s in labeled) / len(labeled)) if labeled else float(np.mean([s["p_buy"] for s in ss]))
    F = [s["features"] for s in ss]
    visited = n
    browsed = sum(1 for f in F if f["ProductRelated"] >= 5)
    intent = sum(1 for f in F if f["PageValues"] > 0)
    bought = sum(s["purchased"] for s in labeled) if labeled else round(conv * n)
    levels = {"High": 0, "Medium": 0, "Low": 0}
    for s in ss:
        levels[s["level"]] += 1
    return {
        "sessions": n,
        "conversion_rate": round(conv, 4),
        "abandonment_rate": round(1 - conv, 4),
        "risk_levels": levels,
        "funnel": [
            {"stage": "Visited store", "count": visited},
            {"stage": "Browsed products (5+ product pages)", "count": browsed},
            {"stage": "Showed buying intent (visited sale-driving pages)", "count": intent},
            {"stage": "Purchased", "count": int(bought)},
        ],
        "funnel_note": "The public dataset has no cart events, so 'buying intent' is approximated with PageValues > 0.",
    }


def store_cards(lang: str, top_n: int = 3) -> dict:
    ss = [s for s in load_sessions() if s["p_buy"] < 0.40]   # sessions that are not likely buyers
    if len(ss) < 5:
        return {"cards": [], "context_note": None, "based_on_sessions": len(ss)}
    rows = [s["features"] for s in ss]
    out = rules.build_cards(rows, ml.abandon_shap(rows), lang, top_n, scope="store")
    out["based_on_sessions"] = len(ss)
    return out


# ------------------------------------------------------------------ schemas
class Event(BaseModel):
    """One shopper session summary, sent by the demo store when the visit ends."""
    administrative: int = 0
    administrative_duration: float = 0
    informational: int = 0
    informational_duration: float = 0
    product_related: int = Field(1, description="product pages viewed")
    product_related_duration: float = Field(0, description="seconds on product pages")
    bounce_rates: float = Field(0, ge=0, le=0.2)
    exit_rates: float = Field(0.05, ge=0, le=0.2)
    page_values: float = Field(0, ge=0)
    special_day: float = Field(0, ge=0, le=1)
    month: str = "Nov"
    visitor_type: Literal["Returning_Visitor", "New_Visitor", "Other"] = "Returning_Visitor"
    weekend: bool = False
    purchased: Optional[bool] = None


class Change(BaseModel):
    feature: Literal["ExitRates", "BounceRates", "PageValues", "ProductRelated", "ProductRelated_Duration"]
    mode: Literal["multiply", "add", "set", "at_least"] = "multiply"
    value: float


class WhatIfIn(BaseModel):
    scope: Literal["session", "store"] = "store"
    session_id: Optional[int] = None
    changes: list[Change]


class AskIn(BaseModel):
    question: str
    lang: str = "en"


class FeedbackIn(BaseModel):
    session_id: Optional[int] = None
    card_key: str
    rating: Literal[1, -1]
    comment: Optional[str] = None


# ------------------------------------------------------------------ endpoints
@app.get("/health")
def health():
    return {"status": "ok", "llm_enabled": llm.available(), "llm_provider": llm.PROVIDER, "sessions": db.query("SELECT COUNT(*) n FROM sessions")[0]["n"]}


@app.get("/model-info")
def model_info():
    return {k: v for k, v in ml.META.items() if k in ("model_name", "threshold", "final_metrics", "comparison", "class_balance", "global_importance")}


@app.post("/events")
def post_event(ev: Event):
    """Collect + store + predict in one go."""
    feats = ml.event_to_features(ev.model_dump())
    purchased = None if ev.purchased is None else int(ev.purchased)
    sid = store_session(feats, purchased, "demo_store")
    p = float(ml.predict([feats])[0])
    return {"session_id": sid, "p_buy": round(p, 4), "risk": round(1 - p, 4), "level": ml.level_of(p), "segment": ml.SEGMENT[ml.level_of(p)]}


@app.post("/predict")
def predict_only(ev: Event):
    """Score a session without saving it."""
    feats = ml.event_to_features(ev.model_dump())
    p = float(ml.predict([feats])[0])
    return {"p_buy": round(p, 4), "risk": round(1 - p, 4), "level": ml.level_of(p), "segment": ml.SEGMENT[ml.level_of(p)]}


@app.get("/sessions")
def list_sessions(level: Optional[Literal["High", "Medium", "Low"]] = None, limit: int = Query(50, le=500)):
    where, args = ("WHERE p.level = ?", (level,)) if level else ("", ())
    ss = load_sessions(where + " ORDER BY s.id DESC", args)[:limit]
    return [{
        "session_id": s["id"], "created_at": s["created_at"], "source": s["source"],
        "risk": round(s["risk"], 4), "p_buy": round(s["p_buy"], 4), "level": s["level"], "segment": ml.SEGMENT[s["level"]],
        "purchased": s["purchased"], "visitor_type": ml.visitor_type(s["features"]), "month": ml.month_of(s["features"]),
        "product_pages": int(s["features"]["ProductRelated"]), "exit_rate": round(s["features"]["ExitRates"], 4),
        "page_value": round(s["features"]["PageValues"], 2),
    } for s in ss]


@app.get("/explain/{session_id}")
def explain(session_id: int, lang: str = "en"):
    s = get_session(session_id)
    sh = ml.abandon_shap([s["features"]]).iloc[0]
    return {"session_id": session_id, "risk": round(s["risk"], 4), "level": s["level"],
            "drivers": rules.explain_session(s["features"], sh, lang_of(lang)),
            "note": "Drivers show what the model leaned on. They are likely contributors, not proven causes."}


@app.get("/insight/{session_id}")
def insight(session_id: int, lang: str = "en", ai: bool = True):
    """Fix-It Cards for one session (+ optional AI summary)."""
    lg = lang_of(lang)
    s = get_session(session_id)
    sh = ml.abandon_shap([s["features"]])
    out = rules.build_cards([s["features"]], sh, lg, top_n=3, scope="session")
    out.update({"session_id": session_id, "risk": round(s["risk"], 4), "level": s["level"], "segment": ml.SEGMENT[s["level"]],
                "ai_summary": None})
    if ai and out["cards"] and llm.available():
        system = ("You help a small online shop owner with no analytics background. Using ONLY the facts given, write a 2-3 sentence "
                  "plain-language summary of why this shopper likely left and the single best thing to try first. Say 'likely', never 'because'. "
                  "No jargon. " + ("Write in Hinglish (Hindi in Roman script)." if lg == "hi" else "Write in simple English."))
        user = json.dumps({"risk_of_not_buying": out["risk"], "cards": [{"title": c["title"], "evidence": c["what_is_happening"], "actions": c["what_to_do"]} for c in out["cards"]]})
        out["ai_summary"] = llm.complete(system, user, 250)
    return out


@app.get("/cards")
def cards(lang: str = "en"):
    """Store-level Fix-It Cards: the biggest reasons across all at-risk shoppers."""
    return store_cards(lang_of(lang))


@app.get("/stats")
def stats():
    return stats_dict()


@app.post("/whatif")
def what_if(body: WhatIfIn):
    changes = [c.model_dump() for c in body.changes]
    if body.scope == "session":
        if body.session_id is None:
            raise HTTPException(422, "session_id is required when scope='session'")
        rows = [get_session(body.session_id)["features"]]
    else:
        rows = [s["features"] for s in load_sessions()]
    out = ml.whatif(rows, changes)
    out["scope"] = body.scope
    out["n_sessions"] = len(rows)
    out["is_estimate"] = True
    out["note"] = "Model estimate based on public-data patterns. Test any change with a real experiment before relying on the number."
    return out


@app.post("/ask")
def ask(body: AskIn):
    lg = lang_of(body.lang)
    st = stats_dict()
    cs = store_cards(lg)
    ctx = {
        "sessions": st.get("sessions"), "abandonment_rate": st.get("abandonment_rate"), "funnel": st.get("funnel"),
        "top_problems": [{"title": c["title"], "share_of_problem": c["share_of_problem"], "evidence": c["what_is_happening"],
                          "actions": c["what_to_do"], "impact": c["impact"]["text"]} for c in cs["cards"]],
        "timing_note": cs.get("context_note"),
    }
    answer, used_llm = None, False
    if llm.available():
        system = ("You are WhyLeave, an assistant for small online shop owners who are NOT analysts. Answer the owner's question in at most 120 words "
                  "using ONLY the data in CONTEXT. Never invent numbers. Use plain words, no jargon, and say 'likely' instead of 'because' since "
                  "the data shows patterns, not proof. Finish with one concrete action for this week. If the question can't be answered from CONTEXT, say so. "
                  + ("Reply in Hinglish (Hindi written in Roman script)." if lg == "hi" else "Reply in simple English."))
        answer = llm.complete(system, f"CONTEXT:\n{json.dumps(ctx)}\n\nQUESTION: {body.question}", 400)
        used_llm = answer is not None
    if answer is None:
        answer = template_answer(body.question, ctx, lg)
    db.execute("INSERT INTO chat_logs(question, answer, lang, used_llm) VALUES (?,?,?,?)", (body.question, answer, lg, int(used_llm)))
    return {"answer": answer, "used_llm": used_llm, "lang": lg}


def template_answer(q: str, ctx: dict, lg: str) -> str:
    ql = q.lower()
    probs = ctx["top_problems"]
    rate = ctx["abandonment_rate"]
    if not probs:
        return ("I don't have enough visits yet to say. Send more sessions first." if lg == "en"
                else "Abhi mere paas itni visits nahi hain. Pehle aur sessions bhejein.")
    top = probs[0]
    if any(w in ql for w in ("first", "fix", "priority", "should", "pehle", "sabse", "kya karun", "kya karu")):
        a = "; ".join(top["actions"][:2])
        return (f"Start with this: {top['title']}. Try: {a}." if lg == "en"
                else f"Sabse pehle yeh: {top['title']}. Try karein: {a}.")
    if any(w in ql for w in ("why", "reason", "kyun", "kyu", "wajah", "not buying")):
        titles = " | ".join(p["title"] for p in probs)
        return (f"The likely reasons shoppers leave: {titles}. The biggest one is '{top['title']}'." if lg == "en"
                else f"Shoppers ke jaane ki mukhya wajah: {titles}. Sabse badi: '{top['title']}'.")
    if any(w in ql for w in ("rate", "how many", "kitne", "abandon", "percent")):
        return (f"About {rate*100:.0f}% of visits end without a purchase, across {ctx['sessions']} sessions." if lg == "en"
                else f"Lagbhag {rate*100:.0f}% visits bina purchase ke khatam hoti hain ({ctx['sessions']} sessions mein).")
    if "funnel" in ql:
        steps = ", ".join(f"{f['stage']}: {f['count']}" for f in ctx["funnel"])
        return steps
    return (f"About {rate*100:.0f}% of visits end without a purchase. The biggest likely reason: {top['title']}. Ask me 'what should I fix first?'" if lg == "en"
            else f"Lagbhag {rate*100:.0f}% visits bina purchase ke khatam hoti hain. Sabse badi wajah: {top['title']}. Mujhse poochein 'pehle kya fix karun?'")


@app.post("/feedback")
def feedback(body: FeedbackIn):
    fid = db.execute("INSERT INTO feedback(session_id, card_key, rating, comment) VALUES (?,?,?,?)",
                     (body.session_id, body.card_key, body.rating, body.comment))
    return {"id": fid, "saved": True}


@app.get("/feedback/summary")
def feedback_summary():
    rows = db.query("SELECT card_key, SUM(rating=1) AS up, SUM(rating=-1) AS down FROM feedback GROUP BY card_key")
    total_up = sum(r["up"] for r in rows)
    total_down = sum(r["down"] for r in rows)
    n = total_up + total_down
    return {"by_card": rows, "total_up": total_up, "total_down": total_down, "helpful_rate": round(total_up / n, 3) if n else None}