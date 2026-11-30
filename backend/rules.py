"""
Rules layer: turns SHAP drivers into plain-language Fix-It Cards (English + Hinglish).
Everything shown to the owner is template-based and number-grounded, so it never hallucinates.
The optional LLM only adds a short summary on top (see main.py).

Each card = what's happening (with numbers) + likely why + what to do + estimated impact.
"""
import numpy as np

import ml

# ------------------------------------------------------------------ feature labels
LABEL = {
    "PageValues": {"en": "Page value", "hi": "Page value"},
    "ExitRates": {"en": "Exit rate", "hi": "Exit rate"},
    "BounceRates": {"en": "Bounce rate", "hi": "Bounce rate"},
    "ProductRelated": {"en": "Product pages viewed", "hi": "Product pages dekhe"},
    "ProductRelated_Duration": {"en": "Time on product pages", "hi": "Product pages par time"},
    "Informational": {"en": "Info/help pages viewed", "hi": "Info/help pages dekhe"},
    "Informational_Duration": {"en": "Time on info/help pages", "hi": "Info/help pages par time"},
    "Administrative": {"en": "Account/checkout pages viewed", "hi": "Account/checkout pages dekhe"},
    "Administrative_Duration": {"en": "Time on account/checkout pages", "hi": "Account/checkout pages par time"},
    "SpecialDay": {"en": "Closeness to a special day", "hi": "Special day ke kitne paas"},
    "Weekend": {"en": "Weekend visit", "hi": "Weekend visit"},
    "VisitorType_Returning_Visitor": {"en": "Returning visitor", "hi": "Purana visitor"},
    "VisitorType_New_Visitor": {"en": "New visitor", "hi": "Naya visitor"},
    "VisitorType_Other": {"en": "Other visitor type", "hi": "Doosra visitor type"},
}


def label_of(feature: str, lang: str) -> str:
    if feature.startswith("Month_"):
        m = feature[6:]
        return f"Month: {m}" if lang == "en" else f"Mahina: {m}"
    return LABEL.get(feature, {}).get(lang, feature)


CONTEXT_FEATURES = {"SpecialDay", "Weekend", "VisitorType_Other"}


def is_context(feature: str) -> bool:
    return feature.startswith("Month_") or feature in CONTEXT_FEATURES


# ------------------------------------------------------------------ card text
TXT = {
    "page_value": {
        "en": {"title": "Shoppers aren't reaching the pages that lead to a sale",
               "why": "Their visits include few of the pages that usually end in a purchase, so they likely haven't found a strong reason to buy.",
               "actions": ["Add customer reviews and clear photos to your product pages",
                           "Show price, delivery time and a bold 'Buy now' button without scrolling",
                           "Link your best-selling products from the landing page"]},
        "hi": {"title": "Shoppers un pages tak nahi pahunch rahe jo sale tak le jaate hain",
               "why": "Inki visits mein woh pages kam hain jo aam taur par purchase par khatam hote hain, matlab shayad khareedne ka strong reason nahi mila.",
               "actions": ["Product pages par customer reviews aur saaf photos lagayein",
                           "Price, delivery time aur bada 'Buy now' button bina scroll kiye dikhayein",
                           "Landing page par apne best-selling products ka link dein"]},
    },
    "exit": {
        "en": {"title": "Many shoppers leave from the page they're on",
               "why": "A high share of visits end on the same page. This is often a sign the page doesn't answer their question or doesn't feel trustworthy yet.",
               "actions": ["Show delivery cost and return policy on the product page",
                           "Add trust signals: reviews, secure-payment badges, a WhatsApp support button",
                           "Add a 'You may also like' section so there is always a next step"]},
        "hi": {"title": "Kai shoppers usi page se nikal jaate hain jis par hain",
               "why": "Bahut visits ek hi page par khatam ho jaati hain. Aksar iska matlab hota hai ki page unke sawal ka jawab nahi deta ya bharosa nahi dilata.",
               "actions": ["Product page par delivery charge aur return policy dikhayein",
                           "Trust signals lagayein: reviews, secure-payment badge, WhatsApp support button",
                           "'You may also like' section jodein taaki agla step hamesha dikhe"]},
    },
    "bounce": {
        "en": {"title": "Shoppers leave after seeing just one page",
               "why": "They land, don't find what they expected, and go. Slow pages or ads that point to the wrong page often cause this.",
               "actions": ["Check your pages load in under 3 seconds on a mobile phone",
                           "Make each ad or Instagram post link to the exact product shown in it",
                           "Put the main photo and offer at the very top of the page"]},
        "hi": {"title": "Shoppers sirf ek page dekh kar chale jaate hain",
               "why": "Woh aate hain, jo expect kiya woh nahi milta, aur chale jaate hain. Slow pages ya galat page par le jaane wale ads aksar iski wajah hote hain.",
               "actions": ["Check karein ki pages mobile par 3 second se kam mein khulein",
                           "Har ad ya Instagram post ko usi product ke page se link karein jo dikhaya gaya hai",
                           "Main photo aur offer page ke sabse upar rakhein"]},
    },
    "product_low": {
        "en": {"title": "Shoppers look at very few products",
               "why": "They aren't exploring your catalogue, so they get fewer chances to find something they like.",
               "actions": ["Show 'Best sellers' and 'Related products' on every product page",
                           "Add clear categories and a search bar",
                           "Use bundles or 'Buy 2' offers to encourage browsing more items"]},
        "hi": {"title": "Shoppers bahut kam products dekhte hain",
               "why": "Woh aapka catalogue explore nahi kar rahe, isliye unhe kuch pasand aane ke chance kam milte hain.",
               "actions": ["Har product page par 'Best sellers' aur 'Related products' dikhayein",
                           "Saaf categories aur search bar jodein",
                           "Bundles ya 'Buy 2' offers se zyada items dekhne ko protsahit karein"]},
    },
    "product_browse": {
        "en": {"title": "Shoppers browse a lot but don't decide",
               "why": "They are interested but likely unsure about price, quality or fit.",
               "actions": ["Add a size guide or comparison table",
                           "Show a limited-time offer or low-stock note (only if it is true)",
                           "Highlight easy returns and Cash on Delivery near the Buy button"]},
        "hi": {"title": "Shoppers bahut browse karte hain par decide nahi karte",
               "why": "Woh interested hain par shayad price, quality ya fit ko lekar sure nahi hain.",
               "actions": ["Size guide ya comparison table jodein",
                           "Limited-time offer ya low-stock note dikhayein (sirf agar sach ho)",
                           "Buy button ke paas easy returns aur Cash on Delivery highlight karein"]},
    },
    "info": {
        "en": {"title": "Visitors are hunting for information before buying",
               "why": "Time spent on help or info pages suggests questions the product page didn't answer.",
               "actions": ["Put an FAQ (sizing, shipping, returns) directly on the product page",
                           "Add a WhatsApp chat button for quick questions",
                           "Show delivery dates up front"]},
        "hi": {"title": "Visitors khareedne se pehle information dhoondh rahe hain",
               "why": "Help ya info pages par time bitana batata hai ki product page ne unke sawalon ka jawab nahi diya.",
               "actions": ["FAQ (sizing, shipping, returns) seedha product page par rakhein",
                           "Jaldi sawalon ke liye WhatsApp chat button jodein",
                           "Delivery dates pehle hi dikhayein"]},
    },
    "account": {
        "en": {"title": "Shoppers get stuck on account or checkout-type pages",
               "why": "Long forms and forced sign-ups are a common reason people drop off right before paying.",
               "actions": ["Offer guest checkout (no account needed)",
                           "Cut form fields to the minimum",
                           "Offer UPI and Cash on Delivery options"]},
        "hi": {"title": "Shoppers account ya checkout jaise pages par atak jaate hain",
               "why": "Lambe forms aur zabardasti sign-up aksar payment se theek pehle log chhodne ki wajah hote hain.",
               "actions": ["Guest checkout dein (account zaroori na ho)",
                           "Form ke fields kam se kam rakhein",
                           "UPI aur Cash on Delivery ka option dein"]},
    },
    "returning": {
        "en": {"title": "Returning shoppers are leaving without buying",
               "why": "These people already know your store, so something is holding them back: price, stock or no reason to act now.",
               "actions": ["Send returning customers a small discount code",
                           "Add back-in-stock or wishlist reminders on WhatsApp or email",
                           "Start a simple loyalty-points offer"]},
        "hi": {"title": "Purane shoppers bina khareede ja rahe hain",
               "why": "Yeh log aapki store ko pehle se jaante hain, isliye kuch rok raha hai: price, stock ya abhi khareedne ki koi wajah nahi.",
               "actions": ["Purane customers ko chhota discount code bhejein",
                           "WhatsApp ya email par back-in-stock ya wishlist reminders dein",
                           "Simple loyalty-points offer shuru karein"]},
    },
    "new": {
        "en": {"title": "First-time visitors aren't convinced yet",
               "why": "New visitors don't know yet whether they can trust your store.",
               "actions": ["Offer a first-order discount code",
                           "Show real customer reviews and photos",
                           "Make your return and refund policy easy to find"]},
        "hi": {"title": "Pehli baar aane wale visitors abhi convince nahi hue",
               "why": "Naye visitors ko abhi pata nahi ki aap par bharosa kar sakte hain ya nahi.",
               "actions": ["Pehle order par discount code dein",
                           "Asli customer reviews aur photos dikhayein",
                           "Return aur refund policy aasani se milne layak banayein"]},
    },
}

# which numbers to show as evidence for each card: (feature, kind)
EVIDENCE = {
    "page_value": [("PageValues", "num")],
    "exit": [("ExitRates", "pct")],
    "bounce": [("BounceRates", "pct")],
    "product_low": [("ProductRelated", "int"), ("ProductRelated_Duration", "min")],
    "product_browse": [("ProductRelated", "int"), ("ProductRelated_Duration", "min")],
    "info": [("Informational", "num")],
    "account": [("Administrative", "num")],
}


def _fmt(v: float, kind: str) -> str:
    return {"pct": f"{v*100:.1f}%", "min": f"{v/60:.1f} min", "int": f"{v:.0f}", "num": f"{v:.1f}"}[kind]


def _levers(key: str):
    """What we simulate for the impact estimate. None = can't be estimated from this data."""
    # NOTE: no lever for 'page_value' or 'product_browse'. PageValues is computed from pages that precede a
    # purchase, so it behaves almost like the outcome itself; simulating it gives unrealistically huge gains.
    return {
        "exit": [{"feature": "ExitRates", "mode": "multiply", "value": 0.75}],
        "bounce": [{"feature": "BounceRates", "mode": "multiply", "value": 0.75}],
        "product_low": [{"feature": "ProductRelated", "mode": "multiply", "value": 1.4},
                        {"feature": "ProductRelated_Duration", "mode": "multiply", "value": 1.3}],
    }.get(key)


LEVER_NOTE = {
    "page_value": {"en": "if these visits reached half the 'page value' typical buyers reach",
                   "hi": "agar yeh visits aadhe tak pahunch jaayein jitna aam buyers ka 'page value' hota hai"},
    "exit": {"en": "if the exit rate dropped by 25%", "hi": "agar exit rate 25% kam ho jaaye"},
    "bounce": {"en": "if the bounce rate dropped by 25%", "hi": "agar bounce rate 25% kam ho jaaye"},
    "product_low": {"en": "if shoppers viewed 40% more products and stayed 30% longer",
                    "hi": "agar shoppers 40% zyada products dekhein aur 30% zyada rukein"},
    "product_browse": {"en": "if a quarter of the usual buyer 'page value' were reached",
                       "hi": "agar aam buyer ke 'page value' ka ek chauthai hissa mil jaaye"},
}


def _card_key(feature: str, group_means: dict):
    if feature == "PageValues": return "page_value"
    if feature == "ExitRates": return "exit"
    if feature == "BounceRates": return "bounce"
    if feature in ("ProductRelated", "ProductRelated_Duration"):
        return "product_browse" if group_means.get("ProductRelated", 0) >= ml.REF["nonbuyer"]["ProductRelated"] else "product_low"
    if feature in ("Informational", "Informational_Duration"): return "info"
    if feature in ("Administrative", "Administrative_Duration"): return "account"
    if feature == "VisitorType_Returning_Visitor": return "returning"
    if feature == "VisitorType_New_Visitor": return "new"
    return None


def build_cards(rows: list[dict], shap_df, lang: str = "en", top_n: int = 3, scope: str = "session") -> dict:
    """rows + matching shap_df -> {cards, context_note}. For store scope, rows = group of at-risk sessions."""
    lang = "hi" if lang == "hi" else "en"
    means = {f: float(np.mean([r[f] for r in rows])) for f in ml.FEATURES}
    sh = shap_df.mean()                                   # mean abandonment-push per feature
    total_push = float(sh[sh > 0].sum()) or 1.0

    scores: dict[str, float] = {}
    for f, v in sh.items():
        if is_context(f):
            continue
        k = _card_key(f, means)
        if k:
            scores[k] = scores.get(k, 0.0) + float(v)

    ranked = [(k, s) for k, s in sorted(scores.items(), key=lambda kv: -kv[1]) if s > 0.02][:top_n]

    cards = []
    for key, s in ranked:
        t = TXT[key][lang]
        ev = []
        for feat, kind in EVIDENCE.get(key, []):
            mine = means[feat]
            typ = ml.REF["buyer"][feat]
            lab = label_of(feat, lang)
            if lang == "en":
                ev.append(f"{lab}: {_fmt(mine, kind)} here vs {_fmt(typ, kind)} for shoppers who bought")
            else:
                ev.append(f"{lab}: yahan {_fmt(mine, kind)}, khareedne walon mein {_fmt(typ, kind)}")
        if key in ("returning", "new"):
            share = float(np.mean([r["VisitorType_Returning_Visitor" if key == "returning" else "VisitorType_New_Visitor"] for r in rows]))
            ev.append(f"{share*100:.0f}% of these visits are from {'returning' if key=='returning' else 'new'} visitors" if lang == "en"
                      else f"In visits mein {share*100:.0f}% {'purane' if key=='returning' else 'naye'} visitors hain")

        impact = None
        lev = _levers(key)
        if lev:
            w = ml.whatif(rows, lev)
            x = w["extra_purchases_per_100"]
            if x >= 0.1:
                impact = {"extra_purchases_per_100": round(x, 1), "assumption": LEVER_NOTE[key][lang], "is_estimate": True,
                          "text": (f"Estimate: about {x:.1f} extra purchases per 100 visits like these, {LEVER_NOTE[key]['en']}. "
                                   "This is a model estimate, so test it before relying on it.") if lang == "en" else
                                  (f"Andaaza: aise 100 visits mein lagbhag {x:.1f} extra purchases, {LEVER_NOTE[key]['hi']}. "
                                   "Yeh model ka estimate hai, pehle test karke dekhein.")}
        if impact is None:
            if key in ("page_value", "product_browse"):
                txt = ("We can't give a reliable number here: this signal is closely tied to purchases themselves. Try the fix as a small experiment and compare results."
                       if lang == "en" else
                       "Yahan bharosemand number nahi de sakte: yeh signal khud purchases se bahut juda hai. Fix ko chhote experiment ki tarah try karke results compare karein.")
            else:
                txt = ("The effect looks small in this data. Try the fix as a small experiment and compare results." if lang == "en"
                       else "Is data mein asar chhota dikhta hai. Fix ko chhote experiment ki tarah try karke results compare karein.")
            impact = {"extra_purchases_per_100": None, "is_estimate": True, "text": txt}

        cards.append({
            "key": key, "title": t["title"], "share_of_problem": round(s / total_push, 3),
            "what_is_happening": ev, "likely_why": t["why"], "what_to_do": t["actions"], "impact": impact,
        })

    ctx_push = sum(float(v) for f, v in sh.items() if is_context(f) and v > 0)
    context_note = None
    if ctx_push / total_push > 0.25:
        context_note = ("Timing (month or season) is also lowering buying chances. You can't change this, but you can plan offers around it."
                        if lang == "en" else
                        "Timing (mahina ya season) bhi khareedne ke chance kam kar raha hai. Ise badal nahi sakte, par offers uske hisaab se plan kar sakte hain.")
    return {"cards": cards, "context_note": context_note}


def explain_session(row: dict, shap_row, lang: str = "en", top_n: int = 5) -> list[dict]:
    """Top drivers for one session, in plain words."""
    lang = "hi" if lang == "hi" else "en"
    s = shap_row.copy()
    total = float(np.abs(s).sum()) or 1.0
    top = s.reindex(s.abs().sort_values(ascending=False).index).head(top_n)
    out = []
    for f, v in top.items():
        out.append({
            "feature": f, "label": label_of(f, lang), "value": round(float(row[f]), 4),
            "effect": "raises_abandonment_risk" if v > 0 else "lowers_abandonment_risk",
            "share": round(abs(float(v)) / total, 3), "is_context": is_context(f),
        })
    return out