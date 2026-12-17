"""Flask server, live SSE stream, and REST API for AETHER STRIKE."""

from __future__ import annotations

import hmac
import json
import os
import queue
import threading
import time
from typing import Any

from flask import Flask, Response, jsonify, request, send_from_directory, stream_with_context
from werkzeug.middleware.proxy_fix import ProxyFix

import db

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(BASE_DIR, "static")


class SSEBroadcaster:
    """Thread-safe Server-Sent Events hub for live leaderboard updates."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._subscribers: set[queue.Queue[str]] = set()

    def subscribe(self) -> queue.Queue[str]:
        q: queue.Queue[str] = queue.Queue(maxsize=32)
        with self._lock:
            self._subscribers.add(q)
        return q

    def unsubscribe(self, q: queue.Queue[str]) -> None:
        with self._lock:
            self._subscribers.discard(q)

    def publish(self, event_name: str, payload: dict[str, Any]) -> None:
        msg = f"event: {event_name}\ndata: {json.dumps(payload)}\n\n"
        with self._lock:
            dead: list[queue.Queue[str]] = []
            for q in self._subscribers:
                try:
                    q.put_nowait(msg)
                except queue.Full:
                    dead.append(q)
            for q in dead:
                self._subscribers.discard(q)


broadcaster = SSEBroadcaster()


def get_admin_pin() -> str:
    return os.environ.get("APEX_ADMIN_PIN", "2026")


def _extract_pin(payload: dict[str, Any] | None = None) -> str:
    header_pin = request.headers.get("X-Admin-Pin", "")
    if header_pin:
        return header_pin.strip()
    query_pin = request.args.get("pin", "")
    if query_pin:
        return query_pin.strip()
    if payload and isinstance(payload.get("pin"), str):
        return payload["pin"].strip()
    return ""


def _is_pin_valid(provided: str) -> bool:
    expected = get_admin_pin()
    if not provided or not expected:
        return False
    return hmac.compare_digest(provided.encode("utf-8"), expected.encode("utf-8"))


def _build_snapshot(extra: dict[str, Any] | None = None) -> dict[str, Any]:
    snap: dict[str, Any] = {
        "ok": True,
        "leaderboard": db.get_leaderboard(15),
        "events": db.get_recent_events(12),
        "stats": db.get_stats_summary(),
        "server_time": int(time.time()),
    }
    if extra:
        snap.update(extra)
    return snap


def create_app() -> Flask:
    app = Flask(__name__, static_folder=STATIC_DIR, static_url_path="/static")
    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)  # type: ignore[method-assign]
    app.config["JSON_SORT_KEYS"] = False

    db.init_db()

    @app.after_request
    def _security_headers(resp: Response) -> Response:
        resp.headers.setdefault("X-Content-Type-Options", "nosniff")
        return resp

    @app.route("/")
    def index_page() -> Response:
        return send_from_directory(STATIC_DIR, "index.html")

    @app.route("/website")
    @app.route("/display")
    def display_page() -> Response:
        return send_from_directory(STATIC_DIR, "display.html")

    @app.route("/favicon.ico")
    def favicon() -> Response:
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
            '<rect width="64" height="64" rx="14" fill="#060d20"/>'
            '<polygon points="32,8 54,50 32,40 10,50" fill="#24e8ff"/>'
            '</svg>'
        )
        return Response(svg, mimetype="image/svg+xml")

    @app.route("/api/health")
    def api_health() -> Response:
        conn = db.get_connection()
        try:
            mode = conn.execute("PRAGMA journal_mode;").fetchone()[0]
        finally:
            conn.close()
        stats = db.get_stats_summary()
        return jsonify(
            {
                "status": "ok",
                "app": "aether-strike",
                "db_wal": str(mode).lower() == "wal",
                "stats": stats,
            }
        )

    @app.route("/api/leaderboard")
    def api_leaderboard() -> Response:
        limit = request.args.get("limit", default=15, type=int) or 15
        snap = {
            "ok": True,
            "leaderboard": db.get_leaderboard(limit),
            "events": db.get_recent_events(12),
            "stats": db.get_stats_summary(),
        }
        return jsonify(snap)

    @app.route("/api/register", methods=["POST"])
    def api_register() -> tuple[Response, int] | Response:
        data = request.get_json(silent=True) or {}
        username = data.get("username", "")
        ship = data.get("ship", "valkyrie")
        player, created, err = db.register_player(username, preferred_ship=ship)
        if err or player is None:
            return jsonify({"ok": False, "error": err or "Invalid callsign."}), 400

        snap = _build_snapshot({"player": player, "created": created})
        broadcaster.publish("leaderboard", snap)
        return jsonify(snap), (201 if created else 200)

    @app.route("/api/scores", methods=["POST"])
    def api_scores() -> tuple[Response, int] | Response:
        data = request.get_json(silent=True) or {}
        username = data.get("username", "")
        if "score" not in data:
            return jsonify({"ok": False, "error": "Missing score field."}), 400

        result, err = db.submit_score(
            username=username,
            score=data.get("score"),
            zone=data.get("zone", 1),
            bosses_defeated=data.get("bosses_defeated", 0),
            peak_combo=data.get("peak_combo", 1.0),
            accuracy=data.get("accuracy", 0.0),
            ship=data.get("ship", "valkyrie"),
            duration_sec=data.get("duration_sec", 0.0),
            math_points=data.get("math_points", 0),
            combat_points=data.get("combat_points", 0),
            bonus_points=data.get("bonus_points", 0),
            math_accuracy=data.get("math_accuracy", 0.0),
            difficulty_class=data.get("difficulty_class", 6),
        )
        if err or result is None:
            return jsonify({"ok": False, "error": err or "Invalid score payload."}), 400

        snap = _build_snapshot(result)
        broadcaster.publish("leaderboard", snap)
        return jsonify(snap), 200

    @app.route("/api/stream")
    def api_stream() -> Response:
        q = broadcaster.subscribe()

        def event_stream():
            try:
                initial = _build_snapshot()
                yield f"event: leaderboard\ndata: {json.dumps(initial)}\n\n"
                while True:
                    try:
                        msg = q.get(timeout=15.0)
                        yield msg
                    except queue.Empty:
                        yield ": keepalive\n\n"
            finally:
                broadcaster.unsubscribe(q)

        headers = {
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        }
        return Response(stream_with_context(event_stream()), mimetype="text/event-stream", headers=headers)

    @app.route("/api/admin/verify", methods=["POST"])
    def api_admin_verify() -> tuple[Response, int] | Response:
        data = request.get_json(silent=True) or {}
        pin = _extract_pin(data)
        if not _is_pin_valid(pin):
            return jsonify({"ok": False, "error": "Invalid Organizer PIN."}), 403
        return jsonify({"ok": True}), 200

    @app.route("/api/players/<path:username>", methods=["DELETE"])
    def api_delete_player(username: str) -> tuple[Response, int] | Response:
        data = request.get_json(silent=True) or {}
        pin = _extract_pin(data)
        if not _is_pin_valid(pin):
            return jsonify({"ok": False, "error": "Invalid Organizer PIN."}), 403

        deleted = db.delete_player(username)
        if not deleted:
            return jsonify({"ok": False, "error": "Pilot not found."}), 404

        snap = _build_snapshot({"deleted": username})
        broadcaster.publish("leaderboard", snap)
        return jsonify(snap), 200

    @app.route("/api/admin/reset-event", methods=["POST"])
    def api_admin_reset() -> tuple[Response, int] | Response:
        data = request.get_json(silent=True) or {}
        pin = _extract_pin(data)
        if not _is_pin_valid(pin):
            return jsonify({"ok": False, "error": "Invalid Organizer PIN."}), 403

        backup_file = db.reset_event()
        snap = _build_snapshot({"backup_file": backup_file})
        broadcaster.publish("leaderboard", snap)
        return jsonify(snap), 200

    @app.route("/api/export.csv")
    def api_export_csv() -> tuple[Response, int] | Response:
        pin = _extract_pin()
        if not _is_pin_valid(pin):
            return jsonify({"ok": False, "error": "Invalid Organizer PIN."}), 403

        csv_body = db.export_leaderboard_csv()
        return Response(
            csv_body,
            mimetype="text/csv; charset=utf-8",
            headers={
                "Content-Disposition": 'attachment; filename="aether-strike-leaderboard.csv"',
                "Cache-Control": "no-store",
            },
        )

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, threaded=True, debug=False)
