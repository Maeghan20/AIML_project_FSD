"""SQLite helpers. Tables: sessions, predictions, insights, feedback, chat_logs."""
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "whyleave.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS sessions(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  source TEXT,                -- 'seed' | 'demo_store'
  features TEXT NOT NULL,     -- JSON of model features
  purchased INTEGER           -- 1/0, NULL if unknown
);
CREATE TABLE IF NOT EXISTS predictions(
  session_id INTEGER PRIMARY KEY REFERENCES sessions(id),
  p_buy REAL, risk REAL, level TEXT, model TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS insights(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER, lang TEXT, payload TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS feedback(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER, card_key TEXT, rating INTEGER, comment TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS chat_logs(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT, answer TEXT, lang TEXT, used_llm INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
"""


def conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


def init():
    with conn() as c:
        c.executescript(SCHEMA)


def query(sql, args=()):
    with conn() as c:
        return [dict(r) for r in c.execute(sql, args).fetchall()]


def execute(sql, args=()):
    with conn() as c:
        cur = c.execute(sql, args)
        return cur.lastrowid