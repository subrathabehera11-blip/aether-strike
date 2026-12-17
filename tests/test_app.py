"""Automated unit, API integration, NCERT Math Bank, asset, and DOM verification tests for AETHER STRIKE."""

from __future__ import annotations

import os
import re
import sys
import tempfile
import unittest

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

import db  # noqa: E402
from app import create_app  # noqa: E402


class AetherStrikeTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.tmpdir = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.tmpdir.name, "test_aether.db")
        self.backup_dir = os.path.join(self.tmpdir.name, "backups")
        os.environ["AETHER_DB_PATH"] = self.db_path
        os.environ["AETHER_BACKUP_DIR"] = self.backup_dir
        os.environ["APEX_ADMIN_PIN"] = "2026"
        self.app = create_app()
        self.client = self.app.test_client()

    def tearDown(self) -> None:
        os.environ.pop("AETHER_DB_PATH", None)
        os.environ.pop("AETHER_BACKUP_DIR", None)
        self.tmpdir.cleanup()

    def test_sqlite_wal_mode(self) -> None:
        conn = db.get_connection(self.db_path)
        try:
            mode = conn.execute("PRAGMA journal_mode;").fetchone()[0]
            self.assertEqual(str(mode).lower(), "wal")
        finally:
            conn.close()

    def test_username_sanitization(self) -> None:
        clean, err = db.sanitize_username("  Nova-7  ")
        self.assertIsNone(err)
        self.assertEqual(clean, "Nova-7")

        self.assertIsNotNone(db.sanitize_username("A")[1])
        self.assertIsNotNone(db.sanitize_username("A" * 19)[1])
        self.assertIsNotNone(db.sanitize_username("<>")[1])
        self.assertIsNotNone(db.sanitize_username("sh1tface")[1])
        self.assertIsNotNone(db.sanitize_username("bad bitch")[1])

    def test_register_and_case_insensitive_uniqueness(self) -> None:
        r1 = self.client.post("/api/register", json={"username": "ViperAce", "ship": "phantom"})
        self.assertEqual(r1.status_code, 201)
        d1 = r1.get_json()
        self.assertTrue(d1["ok"])
        self.assertTrue(d1["created"])
        self.assertEqual(d1["player"]["username"], "ViperAce")

        r2 = self.client.post("/api/register", json={"username": "viperace", "ship": "titan"})
        self.assertEqual(r2.status_code, 200)
        d2 = r2.get_json()
        self.assertFalse(d2["created"])
        self.assertEqual(d2["player"]["username"], "ViperAce")
        self.assertEqual(d2["player"]["preferred_ship"], "titan")

    def test_three_part_scoring_and_top_15_sorting(self) -> None:
        for idx in range(18):
            res = self.client.post(
                "/api/scores",
                json={
                    "username": f"Pilot_{idx:02d}",
                    "score": (idx + 1) * 500,
                    "math_points": (idx + 1) * 300,
                    "combat_points": (idx + 1) * 140,
                    "bonus_points": (idx + 1) * 60,
                    "math_accuracy": 92.5,
                    "difficulty_class": 5 + (idx % 4),
                    "zone": 1 + (idx % 3),
                    "bosses_defeated": idx % 2,
                    "peak_combo": 2.5,
                    "accuracy": 74.5,
                    "ship": "valkyrie",
                },
            )
            self.assertEqual(res.status_code, 200)
            self.assertTrue(res.get_json()["ok"])

        lb_res = self.client.get("/api/leaderboard")
        self.assertEqual(lb_res.status_code, 200)
        lb = lb_res.get_json()["leaderboard"]
        self.assertEqual(len(lb), 15)
        self.assertEqual(lb[0]["username"], "Pilot_17")
        self.assertEqual(lb[0]["best_score"], 9000)
        self.assertEqual(lb[0]["math_points"], 5400)
        self.assertEqual(lb[0]["combat_points"], 2520)
        self.assertEqual(lb[0]["bonus_points"], 1080)
        self.assertEqual(lb[0]["math_accuracy"], 92.5)
        self.assertEqual(lb[0]["difficulty_class"], 6)
        self.assertEqual(lb[0]["rank"], 1)
        self.assertEqual(lb[14]["best_score"], 2000)

    def test_admin_pin_protection_delete_csv_and_reset(self) -> None:
        self.client.post(
            "/api/scores",
            json={
                "username": "SkyKing",
                "score": 2250,
                "math_points": 1200,
                "combat_points": 750,
                "bonus_points": 300,
                "math_accuracy": 100.0,
                "difficulty_class": 7,
                "zone": 2,
                "bosses_defeated": 1,
            },
        )

        self.assertEqual(self.client.delete("/api/players/SkyKing").status_code, 403)
        self.assertEqual(self.client.delete("/api/players/SkyKing", headers={"X-Admin-Pin": "9999"}).status_code, 403)
        self.assertEqual(self.client.get("/api/export.csv").status_code, 403)
        self.assertEqual(self.client.post("/api/admin/reset-event").status_code, 403)

        csv_res = self.client.get("/api/export.csv?pin=2026")
        self.assertEqual(csv_res.status_code, 200)
        csv_text = csv_res.get_data(as_text=True)
        self.assertIn("Rank,Pilot,Best Score,Math Points,Combat Points,Bonus Points,Math Accuracy %,Difficulty Class", csv_text)
        self.assertIn("SkyKing,2250,1200,750,300,100.0,Class 7", csv_text)

        del_res = self.client.delete("/api/players/skyking", headers={"X-Admin-Pin": "2026"})
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(len(del_res.get_json()["leaderboard"]), 0)

        self.client.post("/api/scores", json={"username": "TempAce", "score": 1500})
        backup_name = db.reset_event(backup_dir=self.backup_dir, db_path=self.db_path)
        self.assertTrue(os.path.exists(os.path.join(self.backup_dir, backup_name)))
        self.assertEqual(len(db.get_leaderboard(15, db_path=self.db_path)), 0)

        self.client.post("/api/scores", json={"username": "RouteAce", "score": 1900})
        rst_res = self.client.post("/api/admin/reset-event", headers={"X-Admin-Pin": "2026"})
        self.assertEqual(rst_res.status_code, 200)
        self.assertEqual(len(rst_res.get_json()["leaderboard"]), 0)

    def test_ncert_math_bank_integrity(self) -> None:
        bank_path = os.path.join(PROJECT_ROOT, "static", "js", "math-bank.js")
        with open(bank_path, "r", encoding="utf-8") as f:
            js = f.read()

        self.assertNotIn("Fix needed", js)
        self.assertNotIn("Wait check", js)

        # Verify 24 unique IDs per class 5, 6, 7, 8 (96 total)
        for cls in (5, 6, 7, 8):
            ids = re.findall(rf"id:\s*'(c{cls}_\d+)'", js)
            self.assertGreaterEqual(len(ids), 24, f"Expected >=24 questions for Class {cls}")
            self.assertEqual(len(set(ids)), len(ids), f"Duplicate IDs in Class {cls}")

        # Verify all answer indices are 0..3 and options arrays have 4 entries
        options_matches = re.findall(r"options:\s*\[([^\]]+)\]", js)
        self.assertGreaterEqual(len(options_matches), 96)
        for opts in options_matches:
            parts = re.findall(r"'[^']*'", opts)
            self.assertEqual(len(parts), 4, f"Expected 4 options in {opts}")
            self.assertEqual(len(set(parts)), 4, f"Duplicate options in {opts}")

    def test_generated_assets_and_routes_and_dom_ids(self) -> None:
        required_assets = [
            "static/assets/jets/jet_valkyrie.png",
            "static/assets/jets/jet_phantom.png",
            "static/assets/jets/jet_titan.png",
            "static/assets/sky/sky_canyon_twilight.png",
            "static/assets/sky/sky_citadel_dusk.png",
            "static/assets/sky/sky_orbital_horizon.png",
            "static/assets/textures/jet_hull_albedo.png",
            "static/assets/textures/jet_hull_bump.png",
            "static/assets/textures/jet_hull_roughness.png",
            "static/assets/textures/cliff_rock_albedo.png",
            "static/assets/textures/bark_albedo.png",
            "static/assets/textures/pine_branch_alpha.png",
        ]
        for rel in required_assets:
            fp = os.path.join(PROJECT_ROOT, rel)
            self.assertTrue(os.path.exists(fp), f"Missing asset {rel}")
            self.assertGreater(os.path.getsize(fp), 10_000, f"Asset too small: {rel}")
            with self.client.get(f"/{rel}") as asset_res:
                self.assertEqual(asset_res.status_code, 200, f"HTTP failed for /{rel}")

        health = self.client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertTrue(health.get_json()["db_wal"])

        for route in ["/", "/website", "/display"]:
            with self.client.get(route) as r:
                self.assertEqual(r.status_code, 200)
                html = r.get_data(as_text=True)
                self.assertNotRegex(html, r"https?://", f"External CDN URL found in {route}")

        with self.client.get("/") as r_idx:
            index_html = r_idx.get_data(as_text=True)
        required_ids = [
            "gameCanvas",
            "screenMenu",
            "pilotNameInput",
            "classSelector",
            "menuHeroJetImg",
            "btnEnterHangar",
            "btnQuickLaunch",
            "leaderboardPanel",
            "btnMaximizeBoard",
            "btnRefreshBoard",
            "btnToggleOrganizer",
            "leaderboardBody",
            "screenHangar",
            "btnLaunchMission",
            "hudRoot",
            "pitchLadder",
            "hudScore",
            "hudCombo",
            "hudMathStreak",
            "hudZone",
            "turnWarningPill",
            "bossHealthWrap",
            "hudToast",
            "hudHullBar",
            "hudBoostBar",
            "hudMissiles",
            "hudMach",
            "threatRadar",
            "hudFlareBadge",
            "touchControls",
            "mathGateModal",
            "mathPrompt",
            "mathOptionsGrid",
            "settingsModal",
            "organizerModal",
            "screenPause",
            "screenGameOver",
            "goMathPts",
            "goCombatPts",
            "goBonusPts",
            "goMathAcc",
        ]
        for dom_id in required_ids:
            self.assertIn(f'id="{dom_id}"', index_html, f"Missing DOM ID #{dom_id}")

        with self.client.get("/display") as r_disp:
            display_html = r_disp.get_data(as_text=True)
        for dom_id in ["displayBoardBody", "tickerText", "statPilots", "statTopScore"]:
            self.assertIn(f'id="{dom_id}"', display_html, f"Missing display DOM ID #{dom_id}")

        for rel in [
            "static/css/styles.css",
            "static/js/engine.js",
            "static/js/world.js",
            "static/js/ships.js",
            "static/js/combat.js",
            "static/js/math-bank.js",
            "static/js/main.js",
        ]:
            with open(os.path.join(PROJECT_ROOT, rel), "r", encoding="utf-8") as f:
                content = f.read()
            self.assertIsNone(re.search(r"https?://", content), f"External URL found in {rel}")


if __name__ == "__main__":
    unittest.main()
