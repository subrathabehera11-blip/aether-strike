"""SQLite WAL database layer for AETHER STRIKE."""

from __future__ import annotations

import csv
import io
import os
import re
import shutil
import sqlite3
from datetime import datetime, timezone
from typing import Any

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "aether_strike.db")
DEFAULT_BACKUP_DIR = os.path.join(BASE_DIR, "backups")

VALID_SHIPS = {"valkyrie", "phantom", "titan"}

# School- and event-friendly profanity / offensive token filter.
_BAD_TOKENS = {
    "fuck",
    "shit",
    "bitch",
    "asshole",
    "cunt",
    "dick",
    "cock",
    "pussy",
    "whore",
    "slut",
    "bastard",
    "nigger",
    "nigga",
    "fag",
    "faggot",
    "retard",
    "porn",
    "rape",
    "nazi",
    "hitler",
    "kkk",
    "kys",
    "chink",
    "spic",
    "tranny",
    "wanker",
    "twat",
    "motherfucker",
    "jackass",
    "dumbass",
    "bullshit",
}

_LEET_MAP = str.maketrans({
    "0": "o",
    "1": "i",
    "3": "e",
    "4": "a",
    "5": "s",
    "7": "t",
    "@": "a",
    "$": "s",
})


def resolve_db_path(db_path: str | None = None) -> str:
    """Resolve active SQLite database path."""
    return (
        db_path
        or os.environ.get("AETHER_DB_PATH")
        or os.environ.get("DATABASE_PATH")
        or DEFAULT_DB_PATH
    )


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def get_connection(db_path: str | None = None) -> sqlite3.Connection:
    """Open a SQLite connection configured for WAL concurrency."""
    resolved = resolve_db_path(db_path)
    parent = os.path.dirname(resolved)
    if parent:
        os.makedirs(parent, exist_ok=True)
    conn = sqlite3.connect(resolved, timeout=10.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA busy_timeout=5000;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def _ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    cols = {r["name"] for r in conn.execute(f"PRAGMA table_info({table});").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition};")


def init_db(db_path: str | None = None) -> None:
    """Create schema tables and indices idempotently."""
    conn = get_connection(db_path)
    try:
        with conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS players (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL,
                    username_key TEXT NOT NULL UNIQUE,
                    best_score INTEGER NOT NULL DEFAULT 0,
                    highest_zone INTEGER NOT NULL DEFAULT 1,
                    bosses_defeated INTEGER NOT NULL DEFAULT 0,
                    peak_combo REAL NOT NULL DEFAULT 1.0,
                    best_accuracy REAL NOT NULL DEFAULT 0.0,
                    preferred_ship TEXT NOT NULL DEFAULT 'valkyrie',
                    flights_played INTEGER NOT NULL DEFAULT 0,
                    last_score INTEGER NOT NULL DEFAULT 0,
                    math_points INTEGER NOT NULL DEFAULT 0,
                    combat_points INTEGER NOT NULL DEFAULT 0,
                    bonus_points INTEGER NOT NULL DEFAULT 0,
                    math_accuracy REAL NOT NULL DEFAULT 0.0,
                    difficulty_class INTEGER NOT NULL DEFAULT 6,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_players_rank
                ON players (best_score DESC, highest_zone DESC, bosses_defeated DESC, updated_at ASC);

                CREATE TABLE IF NOT EXISTS scores (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
                    username TEXT NOT NULL,
                    score INTEGER NOT NULL,
                    zone INTEGER NOT NULL DEFAULT 1,
                    bosses_defeated INTEGER NOT NULL DEFAULT 0,
                    peak_combo REAL NOT NULL DEFAULT 1.0,
                    accuracy REAL NOT NULL DEFAULT 0.0,
                    ship TEXT NOT NULL DEFAULT 'valkyrie',
                    duration_sec REAL NOT NULL DEFAULT 0.0,
                    math_points INTEGER NOT NULL DEFAULT 0,
                    combat_points INTEGER NOT NULL DEFAULT 0,
                    bonus_points INTEGER NOT NULL DEFAULT 0,
                    math_accuracy REAL NOT NULL DEFAULT 0.0,
                    difficulty_class INTEGER NOT NULL DEFAULT 6,
                    created_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_scores_player ON scores (player_id, score DESC);

                CREATE TABLE IF NOT EXISTS events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    event_type TEXT NOT NULL,
                    message TEXT NOT NULL,
                    username TEXT NOT NULL DEFAULT '',
                    score INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL
                );
                """
            )
            for tbl in ("players", "scores"):
                _ensure_column(conn, tbl, "math_points", "INTEGER NOT NULL DEFAULT 0")
                _ensure_column(conn, tbl, "combat_points", "INTEGER NOT NULL DEFAULT 0")
                _ensure_column(conn, tbl, "bonus_points", "INTEGER NOT NULL DEFAULT 0")
                _ensure_column(conn, tbl, "math_accuracy", "REAL NOT NULL DEFAULT 0.0")
                _ensure_column(conn, tbl, "difficulty_class", "INTEGER NOT NULL DEFAULT 6")
    finally:
        conn.close()


def sanitize_username(raw: Any) -> tuple[str | None, str | None]:
    """Validate and sanitize a pilot callsign (2-18 chars, safe for display)."""
    if not isinstance(raw, str):
        return None, "Callsign must be text."

    # Strip control characters and collapse whitespace
    cleaned = re.sub(r"[\x00-\x1f\x7f<>\"'`\\/;&]", "", raw)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()

    if len(cleaned) < 2 or len(cleaned) > 18:
        return None, "Callsign must be 2 to 18 characters."

    if not re.match(r"^[A-Za-z0-9 _.\-]+$", cleaned):
        return None, "Use only letters, numbers, spaces, '-', '_', or '.'."

    # Check profanity across individual tokens and de-leeted collapsed string
    words = re.split(r"[\s_.\-]+", cleaned.lower())
    for word in words:
        normalized_word = word.translate(_LEET_MAP)
        if word in _BAD_TOKENS or normalized_word in _BAD_TOKENS:
            return None, "Please choose a school-friendly callsign."

    collapsed = re.sub(r"[^a-z0-9]", "", cleaned.lower()).translate(_LEET_MAP)
    for bad in _BAD_TOKENS:
        if len(bad) >= 4 and bad in collapsed:
            return None, "Please choose a school-friendly callsign."

    return cleaned, None


def _normalize_ship(ship: Any) -> str:
    if isinstance(ship, str) and ship.strip().lower() in VALID_SHIPS:
        return ship.strip().lower()
    return "valkyrie"


def _row_to_player(row: sqlite3.Row, rank: int | None = None) -> dict[str, Any]:
    keys = row.keys()
    data = {
        "id": row["id"],
        "username": row["username"],
        "best_score": int(row["best_score"]),
        "highest_zone": int(row["highest_zone"]),
        "bosses_defeated": int(row["bosses_defeated"]),
        "peak_combo": round(float(row["peak_combo"]), 2),
        "accuracy": round(float(row["best_accuracy"]), 1),
        "preferred_ship": row["preferred_ship"],
        "flights_played": int(row["flights_played"]),
        "last_score": int(row["last_score"]),
        "math_points": int(row["math_points"]) if "math_points" in keys else 0,
        "combat_points": int(row["combat_points"]) if "combat_points" in keys else 0,
        "bonus_points": int(row["bonus_points"]) if "bonus_points" in keys else 0,
        "math_accuracy": round(float(row["math_accuracy"]), 1) if "math_accuracy" in keys else 0.0,
        "difficulty_class": int(row["difficulty_class"]) if "difficulty_class" in keys else 6,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
    if rank is not None:
        data["rank"] = rank
    return data


def _add_event(
    conn: sqlite3.Connection,
    event_type: str,
    message: str,
    username: str = "",
    score: int = 0,
) -> dict[str, Any]:
    now = _utc_now_iso()
    cur = conn.execute(
        """
        INSERT INTO events (event_type, message, username, score, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (event_type, message, username, int(score), now),
    )
    return {
        "id": cur.lastrowid,
        "event_type": event_type,
        "message": message,
        "username": username,
        "score": int(score),
        "created_at": now,
    }


def register_player(
    username: str,
    preferred_ship: str = "valkyrie",
    db_path: str | None = None,
) -> tuple[dict[str, Any] | None, bool, str | None]:
    """Register or retrieve a pilot profile case-insensitively."""
    clean, err = sanitize_username(username)
    if err or clean is None:
        return None, False, err

    ship = _normalize_ship(preferred_ship)
    key = clean.lower()
    now = _utc_now_iso()

    conn = get_connection(db_path)
    try:
        with conn:
            row = conn.execute(
                "SELECT * FROM players WHERE username_key = ?",
                (key,),
            ).fetchone()
            if row is not None:
                conn.execute(
                    """
                    UPDATE players
                    SET preferred_ship = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (ship, now, row["id"]),
                )
                updated = conn.execute(
                    "SELECT * FROM players WHERE id = ?",
                    (row["id"],),
                ).fetchone()
                return _row_to_player(updated), False, None

            cur = conn.execute(
                """
                INSERT INTO players (
                    username, username_key, best_score, highest_zone,
                    bosses_defeated, peak_combo, best_accuracy,
                    preferred_ship, flights_played, last_score,
                    created_at, updated_at
                ) VALUES (?, ?, 0, 1, 0, 1.0, 0.0, ?, 0, 0, ?, ?)
                """,
                (clean, key, ship, now, now),
            )
            created_row = conn.execute(
                "SELECT * FROM players WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
            _add_event(
                conn,
                "joined",
                f"✈ PILOT READY: {clean} entered Aether Squadron!",
                username=clean,
                score=0,
            )
            return _row_to_player(created_row), True, None
    finally:
        conn.close()


def submit_score(
    username: str,
    score: Any,
    zone: Any = 1,
    bosses_defeated: Any = 0,
    peak_combo: Any = 1.0,
    accuracy: Any = 0.0,
    ship: str = "valkyrie",
    duration_sec: Any = 0.0,
    math_points: Any = 0,
    combat_points: Any = 0,
    bonus_points: Any = 0,
    math_accuracy: Any = 0.0,
    difficulty_class: Any = 6,
    db_path: str | None = None,
) -> tuple[dict[str, Any] | None, str | None]:
    """Record a flight run and update pilot statistics atomically."""
    clean, err = sanitize_username(username)
    if err or clean is None:
        return None, err

    try:
        score_val = max(0, min(99_999_999, int(float(score))))
    except (TypeError, ValueError):
        return None, "Invalid score value."

    def _clamp_int(v: Any, lo: int, hi: int, default: int) -> int:
        try:
            return max(lo, min(hi, int(float(v))))
        except (TypeError, ValueError):
            return default

    def _clamp_float(v: Any, lo: float, hi: float, default: float) -> float:
        try:
            return max(lo, min(hi, float(v)))
        except (TypeError, ValueError):
            return default

    zone_val = _clamp_int(zone, 1, 99, 1)
    boss_val = _clamp_int(bosses_defeated, 0, 999, 0)
    combo_val = round(_clamp_float(peak_combo, 1.0, 10.0, 1.0), 2)
    acc_val = round(_clamp_float(accuracy, 0.0, 100.0, 0.0), 1)
    dur_val = round(_clamp_float(duration_sec, 0.0, 86400.0, 0.0), 1)
    math_pts = _clamp_int(math_points, 0, 99_999_999, 0)
    combat_pts = _clamp_int(combat_points, 0, 99_999_999, 0)
    bonus_pts = _clamp_int(bonus_points, 0, 99_999_999, 0)
    if math_pts == 0 and combat_pts == 0 and bonus_pts == 0 and score_val > 0:
        combat_pts = score_val
    math_acc_val = round(_clamp_float(math_accuracy, 0.0, 100.0, 0.0), 1)
    diff_cls = _clamp_int(difficulty_class, 5, 8, 6)
    ship_val = _normalize_ship(ship)
    key = clean.lower()
    now = _utc_now_iso()

    conn = get_connection(db_path)
    try:
        with conn:
            prev_leader = conn.execute(
                """
                SELECT username_key, best_score
                FROM players
                WHERE flights_played > 0 OR best_score > 0
                ORDER BY best_score DESC, highest_zone DESC, bosses_defeated DESC, updated_at ASC
                LIMIT 1
                """
            ).fetchone()
            prev_top_score = int(prev_leader["best_score"]) if prev_leader else 0
            prev_top_key = prev_leader["username_key"] if prev_leader else None

            row = conn.execute(
                "SELECT * FROM players WHERE username_key = ?",
                (key,),
            ).fetchone()

            if row is None:
                cur = conn.execute(
                    """
                    INSERT INTO players (
                        username, username_key, best_score, highest_zone,
                        bosses_defeated, peak_combo, best_accuracy,
                        preferred_ship, flights_played, last_score,
                        math_points, combat_points, bonus_points,
                        math_accuracy, difficulty_class,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        clean,
                        key,
                        score_val,
                        zone_val,
                        boss_val,
                        combo_val,
                        acc_val,
                        ship_val,
                        score_val,
                        math_pts,
                        combat_pts,
                        bonus_pts,
                        math_acc_val,
                        diff_cls,
                        now,
                        now,
                    ),
                )
                player_id = cur.lastrowid
                display_name = clean
                is_new_best = True
            else:
                player_id = row["id"]
                display_name = row["username"]
                prev_best = int(row["best_score"])
                is_new_best = score_val > prev_best or int(row["flights_played"]) == 0
                new_best = max(prev_best, score_val)
                new_zone = max(int(row["highest_zone"]), zone_val)
                new_bosses = int(row["bosses_defeated"]) + boss_val
                new_combo = max(float(row["peak_combo"]), combo_val)
                new_acc = acc_val if score_val >= prev_best else max(float(row["best_accuracy"]), acc_val)
                new_math_pts = math_pts if score_val >= prev_best else int(row["math_points"])
                new_combat_pts = combat_pts if score_val >= prev_best else int(row["combat_points"])
                new_bonus_pts = bonus_pts if score_val >= prev_best else int(row["bonus_points"])
                new_math_acc = math_acc_val if score_val >= prev_best else max(float(row["math_accuracy"]), math_acc_val)
                new_diff_cls = diff_cls if score_val >= prev_best else int(row["difficulty_class"])
                conn.execute(
                    """
                    UPDATE players
                    SET best_score = ?,
                        highest_zone = ?,
                        bosses_defeated = ?,
                        peak_combo = ?,
                        best_accuracy = ?,
                        preferred_ship = ?,
                        flights_played = flights_played + 1,
                        last_score = ?,
                        math_points = ?,
                        combat_points = ?,
                        bonus_points = ?,
                        math_accuracy = ?,
                        difficulty_class = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        new_best,
                        new_zone,
                        new_bosses,
                        new_combo,
                        new_acc,
                        ship_val,
                        score_val,
                        new_math_pts,
                        new_combat_pts,
                        new_bonus_pts,
                        new_math_acc,
                        new_diff_cls,
                        now,
                        player_id,
                    ),
                )

            conn.execute(
                """
                INSERT INTO scores (
                    player_id, username, score, zone, bosses_defeated,
                    peak_combo, accuracy, ship, duration_sec,
                    math_points, combat_points, bonus_points,
                    math_accuracy, difficulty_class, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    player_id,
                    display_name,
                    score_val,
                    zone_val,
                    boss_val,
                    combo_val,
                    acc_val,
                    ship_val,
                    dur_val,
                    math_pts,
                    combat_pts,
                    bonus_pts,
                    math_acc_val,
                    diff_cls,
                    now,
                ),
            )

            is_new_leader = score_val > 0 and (
                prev_leader is None
                or (score_val > prev_top_score)
                or (prev_top_key == key and score_val > prev_top_score)
            )
            emitted_event = None
            if is_new_leader and (prev_top_key != key or score_val > prev_top_score):
                emitted_event = _add_event(
                    conn,
                    "new_leader",
                    f"🏆 NEW #1 ACE! {display_name} scored {score_val:,}!",
                    username=display_name,
                    score=score_val,
                )
            elif boss_val > 0:
                emitted_event = _add_event(
                    conn,
                    "boss_slain",
                    f"💥 BOSS DESTROYED! {display_name} downed {boss_val} Leviathan{'s' if boss_val > 1 else ''} ({score_val:,} pts)!",
                    username=display_name,
                    score=score_val,
                )
            elif is_new_best and score_val >= 1000:
                emitted_event = _add_event(
                    conn,
                    "flight_record",
                    f"⚡ PERSONAL BEST! {display_name} soared to {score_val:,} in Zone {zone_val}!",
                    username=display_name,
                    score=score_val,
                )

            updated_player = conn.execute(
                "SELECT * FROM players WHERE id = ?",
                (player_id,),
            ).fetchone()

            rank_row = conn.execute(
                """
                SELECT COUNT(*) + 1 AS r
                FROM players
                WHERE (flights_played > 0 OR best_score > 0)
                  AND (
                    best_score > ?
                    OR (best_score = ? AND highest_zone > ?)
                    OR (best_score = ? AND highest_zone = ? AND bosses_defeated > ?)
                    OR (best_score = ? AND highest_zone = ? AND bosses_defeated = ? AND updated_at < ?)
                  )
                """,
                (
                    updated_player["best_score"],
                    updated_player["best_score"],
                    updated_player["highest_zone"],
                    updated_player["best_score"],
                    updated_player["highest_zone"],
                    updated_player["bosses_defeated"],
                    updated_player["best_score"],
                    updated_player["highest_zone"],
                    updated_player["bosses_defeated"],
                    updated_player["updated_at"],
                ),
            ).fetchone()
            rank = int(rank_row["r"]) if rank_row else 1

        return {
            "player": _row_to_player(updated_player, rank=rank),
            "rank": rank,
            "is_new_best": is_new_best,
            "is_new_leader": is_new_leader,
            "event": emitted_event,
        }, None
    finally:
        conn.close()


def get_leaderboard(limit: int = 15, db_path: str | None = None) -> list[dict[str, Any]]:
    """Return top N pilots ordered by best score."""
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            """
            SELECT *
            FROM players
            WHERE flights_played > 0 OR best_score > 0
            ORDER BY best_score DESC, highest_zone DESC, bosses_defeated DESC, updated_at ASC
            LIMIT ?
            """,
            (max(1, min(100, int(limit))),),
        ).fetchall()
        return [_row_to_player(row, rank=idx + 1) for idx, row in enumerate(rows)]
    finally:
        conn.close()


def get_recent_events(limit: int = 12, db_path: str | None = None) -> list[dict[str, Any]]:
    """Return recent live ticker events."""
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            """
            SELECT id, event_type, message, username, score, created_at
            FROM events
            ORDER BY id DESC
            LIMIT ?
            """,
            (max(1, min(50, int(limit))),),
        ).fetchall()
        return [
            {
                "id": int(r["id"]),
                "event_type": r["event_type"],
                "message": r["message"],
                "username": r["username"],
                "score": int(r["score"]),
                "created_at": r["created_at"],
            }
            for r in rows
        ]
    finally:
        conn.close()


def get_stats_summary(db_path: str | None = None) -> dict[str, Any]:
    """Return aggregate leaderboard statistics."""
    conn = get_connection(db_path)
    try:
        row = conn.execute(
            """
            SELECT
                COUNT(*) AS total_pilots,
                COALESCE(SUM(flights_played), 0) AS total_flights,
                COALESCE(SUM(bosses_defeated), 0) AS total_bosses,
                COALESCE(MAX(best_score), 0) AS top_score
            FROM players
            """
        ).fetchone()
        return {
            "total_pilots": int(row["total_pilots"]),
            "total_flights": int(row["total_flights"]),
            "total_bosses": int(row["total_bosses"]),
            "top_score": int(row["top_score"]),
        }
    finally:
        conn.close()


def delete_player(username: str, db_path: str | None = None) -> bool:
    """Delete a pilot case-insensitively and cascade flight records."""
    clean, err = sanitize_username(username)
    key = (clean or username).strip().lower()
    if not key:
        return False
    conn = get_connection(db_path)
    try:
        with conn:
            cur = conn.execute(
                "DELETE FROM players WHERE username_key = ?",
                (key,),
            )
            if cur.rowcount > 0:
                _add_event(
                    conn,
                    "admin",
                    f"🛡 Squadron roster updated by organizer.",
                    username=clean or key,
                    score=0,
                )
                return True
            return False
    finally:
        conn.close()


def reset_event(
    backup_dir: str | None = None,
    db_path: str | None = None,
) -> str:
    """Archive current database to backups/ and reset leaderboard tables."""
    resolved = resolve_db_path(db_path)
    b_dir = backup_dir or os.environ.get("AETHER_BACKUP_DIR") or DEFAULT_BACKUP_DIR
    os.makedirs(b_dir, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    backup_name = f"aether_strike_{stamp}.db"
    backup_path = os.path.join(b_dir, backup_name)

    conn = get_connection(resolved)
    try:
        conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
    finally:
        conn.close()

    if os.path.exists(resolved):
        shutil.copy2(resolved, backup_path)

    conn = get_connection(resolved)
    try:
        with conn:
            conn.execute("DELETE FROM scores;")
            conn.execute("DELETE FROM players;")
            conn.execute("DELETE FROM events;")
            _add_event(
                conn,
                "reset",
                "🚀 NEW SECTOR EVENT STARTED! Skies cleared for fresh records.",
                username="",
                score=0,
            )
    finally:
        conn.close()

    return backup_name


def export_leaderboard_csv(db_path: str | None = None) -> str:
    """Export complete ranked pilot standings as CSV text."""
    conn = get_connection(db_path)
    try:
        rows = conn.execute(
            """
            SELECT *
            FROM players
            WHERE flights_played > 0 OR best_score > 0
            ORDER BY best_score DESC, highest_zone DESC, bosses_defeated DESC, updated_at ASC
            """
        ).fetchall()
    finally:
        conn.close()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Rank",
            "Pilot",
            "Best Score",
            "Math Points",
            "Combat Points",
            "Bonus Points",
            "Math Accuracy %",
            "Difficulty Class",
            "Highest Zone",
            "Bosses Defeated",
            "Peak Combo",
            "Accuracy %",
            "Preferred Ship",
            "Flights Played",
            "Last Flight UTC",
        ]
    )
    for idx, row in enumerate(rows, start=1):
        writer.writerow(
            [
                idx,
                row["username"],
                int(row["best_score"]),
                int(row["math_points"]),
                int(row["combat_points"]),
                int(row["bonus_points"]),
                f"{float(row['math_accuracy']):.1f}",
                f"Class {int(row['difficulty_class'])}",
                int(row["highest_zone"]),
                int(row["bosses_defeated"]),
                f"{float(row['peak_combo']):.2f}",
                f"{float(row['best_accuracy']):.1f}",
                row["preferred_ship"],
                int(row["flights_played"]),
                row["updated_at"],
            ]
        )
    return buf.getvalue()
