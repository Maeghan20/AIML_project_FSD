"""Optional LLM layer. Every function returns None on any failure so callers fall back to templates."""
import os

import httpx
from dotenv import load_dotenv

load_dotenv()
PROVIDER = os.getenv("LLM_PROVIDER", "none").strip().lower()
KEY = os.getenv("LLM_API_KEY", "").strip()
DEFAULT_MODELS = {
    "anthropic": "claude-sonnet-4-6",
    "openai": "gpt-4o-mini",
    "gemini": "gemini-2.0-flash",
}
MODEL = os.getenv("LLM_MODEL", "").strip() or DEFAULT_MODELS.get(PROVIDER, "")


def available() -> bool:
    return PROVIDER in DEFAULT_MODELS and bool(KEY)


def complete(system: str, user: str, max_tokens: int = 500):
    if not available():
        return None
    try:
        if PROVIDER == "anthropic":
            r = httpx.post(
                "https://api.anthropic.com/v1/messages",
                headers={"x-api-key": KEY, "anthropic-version": "2023-06-01"},
                json={"model": MODEL, "max_tokens": max_tokens, "system": system,
                      "messages": [{"role": "user", "content": user}]},
                timeout=25)
            r.raise_for_status()
            return r.json()["content"][0]["text"].strip()
        if PROVIDER == "openai":
            r = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {KEY}"},
                json={"model": MODEL, "max_tokens": max_tokens,
                      "messages": [{"role": "system", "content": system},
                                   {"role": "user", "content": user}]},
                timeout=25)
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"].strip()
        if PROVIDER == "gemini":
            r = httpx.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                params={"key": KEY},
                json={"systemInstruction": {"parts": [{"text": system}]},
                      "contents": [{"role": "user", "parts": [{"text": user}]}],
                      "generationConfig": {"maxOutputTokens": max_tokens}},
                timeout=25)
            r.raise_for_status()
            return r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
    except Exception as e:  # network, auth, quota, parsing... never crash the app
        print(f"[llm] failed, using template fallback: {e}")
    return None