"""Penta Minds Student Research Community — Flask + MySQL backend.

Serves the static site and a small JSON API. All SQL is parameterised.
Run:  python app.py      (development)
      gunicorn -w 3 app:app   (production)
"""
import os
import re
import time
from collections import defaultdict, deque

import mysql.connector
from mysql.connector import pooling
from flask import Flask, jsonify, request, send_from_directory

BASE = os.path.dirname(os.path.abspath(__file__))
app = Flask(__name__, static_folder=os.path.join(BASE, "static"), static_url_path="")

DB_CFG = dict(
    host=os.environ.get("DB_HOST", "127.0.0.1"),
    port=int(os.environ.get("DB_PORT", "3306")),
    user=os.environ.get("DB_USER", "root"),
    password=os.environ.get("DB_PASSWORD", ""),
    database=os.environ.get("DB_NAME", "pentaminds"),
    charset="utf8mb4",
)
_pool = None


def get_conn():
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(pool_name="penta", pool_size=5, **DB_CFG)
    return _pool.get_connection()


def query(sql, params=(), *, write=False):
    conn = get_conn()
    try:
        cur = conn.cursor(dictionary=True)
        cur.execute(sql, params)
        if write:
            conn.commit()
            return cur.lastrowid
        return cur.fetchall()
    finally:
        conn.close()


# ---------- very small in-memory rate limiter (per IP, per minute) ----------
_hits = defaultdict(deque)


def too_many(limit=8, window=60):
    ip = request.headers.get("X-Forwarded-For", request.remote_addr or "?").split(",")[0].strip()
    now = time.time()
    q = _hits[ip]
    while q and now - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        return True
    q.append(now)
    return False


EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


def clean(v, n):
    return (v or "").strip()[:n]


def jerr(msg, code=400):
    return jsonify(error=msg), code


@app.errorhandler(mysql.connector.Error)
def db_error(e):
    app.logger.error("MySQL error: %s", e)
    return jsonify(error="The database is unavailable right now. Please try again later."), 503


def iso(v):
    return v.isoformat() if v is not None else None


# ---------------------------- pages ----------------------------
@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


# ---------------------------- read API ----------------------------
@app.get("/api/stats")
def stats():
    rows = query("SELECT stat_key, stat_value FROM site_stats WHERE is_verified = 1 AND stat_value IS NOT NULL")
    return jsonify(stats={r["stat_key"]: r["stat_value"] for r in rows})


@app.get("/api/achievements")
def achievements():
    rows = query("SELECT id, title, description, year FROM achievements WHERE is_verified = 1 ORDER BY year DESC, id DESC")
    return jsonify(achievements=rows)


@app.get("/api/chapters")
def chapters():
    rows = query(
        "SELECT id, institution_name, logo_url, city, location, status, introduction, activities, "
        "CASE WHEN show_leadership = 1 THEN leadership ELSE NULL END AS leadership "
        "FROM chapters WHERE is_approved = 1 AND status = 'active' ORDER BY institution_name"
    )
    return jsonify(chapters=rows)


@app.get("/api/events")
def events():
    rows = query(
        "SELECT id, title, category, description, poster_url, event_date, event_time, location, organizer, "
        "registration_deadline FROM events "
        "WHERE is_published = 1 AND (event_date IS NULL OR event_date >= CURDATE()) "
        "ORDER BY event_date IS NULL, event_date, event_time"
    )
    for r in rows:
        r["event_date"] = iso(r["event_date"])
        r["registration_deadline"] = iso(r["registration_deadline"])
        r["event_time"] = str(r["event_time"]) if r["event_time"] is not None else None
    return jsonify(events=rows)


@app.get("/api/testimonials")
def testimonials():
    rows = query(
        "SELECT id, student_name, institution, division, role, quote, photo_url, highlight "
        "FROM testimonials WHERE is_approved = 1 AND consent_given = 1 ORDER BY id DESC"
    )
    return jsonify(testimonials=rows)


# ---------------------------- write API ----------------------------
@app.post("/api/applications")
def apply():
    d = request.get_json(silent=True) or {}
    if d.get("website"):                       # honeypot field: bots fill it, people never see it
        return jsonify(message="Thank you! Your application has been received.")
    if too_many():
        return jerr("Too many requests. Please wait a minute and try again.", 429)
    name, email = clean(d.get("full_name"), 120), clean(d.get("email"), 160).lower()
    inst = clean(d.get("institution"), 160)
    if not name or not inst:
        return jerr("Name and institution are required.")
    if not EMAIL_RE.match(email):
        return jerr("Enter a valid email address.")
    try:
        query(
            "INSERT INTO join_applications (full_name, email, institution, division, motivation) VALUES (%s,%s,%s,%s,%s)",
            (name, email, inst, clean(d.get("division"), 80) or None, clean(d.get("motivation"), 1000) or None),
            write=True,
        )
    except mysql.connector.IntegrityError:
        return jerr("An application with this email has already been submitted.", 409)
    return jsonify(message="Thank you! Your application has been received."), 201


@app.post("/api/events/<int:event_id>/register")
def register(event_id):
    d = request.get_json(silent=True) or {}
    if d.get("website"):
        return jsonify(message="You are registered. See you there!")
    if too_many():
        return jerr("Too many requests. Please wait a minute and try again.", 429)
    name, email = clean(d.get("full_name"), 120), clean(d.get("email"), 160).lower()
    if not name:
        return jerr("Name is required.")
    if not EMAIL_RE.match(email):
        return jerr("Enter a valid email address.")
    ev = query("SELECT id, registration_deadline FROM events WHERE id = %s AND is_published = 1", (event_id,))
    if not ev:
        return jerr("This event is not available.", 404)
    dl = ev[0]["registration_deadline"]
    if dl is not None and dl < __import__("datetime").date.today():
        return jerr("Registration for this event has closed.", 410)
    try:
        query(
            "INSERT INTO event_registrations (event_id, full_name, email, institution) VALUES (%s,%s,%s,%s)",
            (event_id, name, email, clean(d.get("institution"), 160) or None),
            write=True,
        )
    except mysql.connector.IntegrityError:
        return jerr("This email is already registered for the event.", 409)
    return jsonify(message="You are registered. See you there!"), 201


@app.get("/api/health")
def health():
    query("SELECT 1")
    return jsonify(status="ok")


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5005")), debug=os.environ.get("FLASK_DEBUG") == "1")
