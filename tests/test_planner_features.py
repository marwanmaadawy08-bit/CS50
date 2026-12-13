<<<<<<< HEAD
import os
import tempfile
import unittest

import db


_bootstrap = tempfile.NamedTemporaryFile(delete=False)
_BOOTSTRAP_DB = _bootstrap.name
_bootstrap.close()
db.DB_PATH = _BOOTSTRAP_DB

import app as app_module


def remove_database(path):
    for suffix in ("", "-shm", "-wal"):
        try:
            os.remove(path + suffix)
        except FileNotFoundError:
            pass


class PlannerFeatureTests(unittest.TestCase):
    def setUp(self):
        handle = tempfile.NamedTemporaryFile(delete=False)
        self.database_path = handle.name
        handle.close()
        db.DB_PATH = self.database_path
        db.init_db()
        app_module.app.config.update(TESTING=True)
        self.client = app_module.app.test_client()

    def tearDown(self):
        db.DB_PATH = _BOOTSTRAP_DB
        remove_database(self.database_path)

    def test_existing_database_migration_adds_start_time(self):
        with db.get_connection() as conn:
            conn.execute("DROP TABLE day_template_blocks")
            conn.execute("DROP TABLE day_templates")
            conn.execute("DROP TABLE blocks")
            conn.execute(
                """
                CREATE TABLE blocks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    block_date TEXT NOT NULL,
                    title TEXT NOT NULL,
                    category TEXT NOT NULL,
                    duration_mins INTEGER NOT NULL,
                    completed INTEGER NOT NULL DEFAULT 0,
                    notes TEXT
                )
                """
            )
            conn.execute(
                """
                INSERT INTO blocks (block_date, title, category, duration_mins)
                VALUES ('2026-02-01', 'Legacy block', 'Study', 30)
                """
            )
            conn.commit()

        db.init_db()
        with db.get_connection() as conn:
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(blocks)")}
            legacy = conn.execute("SELECT title, start_time FROM blocks").fetchone()
        self.assertIn("start_time", columns)
        self.assertEqual(legacy["title"], "Legacy block")
        self.assertIsNone(legacy["start_time"])

    def test_schedule_validation_and_weekly_insights(self):
        created = self.client.post(
            "/api/blocks",
            json={
                "block_date": "2026-03-02",
                "title": "Review notes",
                "category": "Study",
                "duration_mins": 60,
                "start_time": "09:00",
            },
        )
        self.assertEqual(created.status_code, 201)
        block_id = created.get_json()["blocks"][0]["id"]

        bad_time = self.client.patch(
            f"/api/blocks/{block_id}/schedule",
            json={"start_time": "23:30"},
        )
        self.assertEqual(bad_time.status_code, 400)

        updated = self.client.patch(
            f"/api/blocks/{block_id}/schedule",
            json={"start_time": "10:30"},
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["blocks"][0]["start_time"], "10:30")

        first_completion = self.client.patch(f"/api/blocks/{block_id}/complete")
        second_completion = self.client.patch(f"/api/blocks/{block_id}/complete")
        self.assertEqual(first_completion.status_code, 200)
        self.assertEqual(second_completion.get_json()["blocks"][0]["completed"], 1)

        with db.get_connection() as conn:
            conn.execute(
                """
                INSERT INTO blocks
                    (block_date, title, category, duration_mins, completed)
                VALUES ('2026-03-01', 'Yesterday', 'Study', 25, 1)
                """
            )
            conn.execute(
                "UPDATE blocks SET completed = 1 WHERE id = ?",
                (block_id,),
            )
            conn.commit()

        summary = self.client.get("/api/day?date=2026-03-02").get_json()
        self.assertEqual(summary["completed_streak"], 2)
        self.assertEqual(len(summary["weekly_trend"]), 7)
        self.assertEqual(summary["weekly_trend"][-1]["completed_mins"], 60)

    def test_template_application_adds_without_replacing(self):
        source = self.client.post(
            "/api/blocks",
            json={
                "block_date": "2026-04-01",
                "title": "Morning study",
                "category": "Study",
                "duration_mins": 45,
                "start_time": "08:00",
            },
        )
        self.assertEqual(source.status_code, 201)

        template = self.client.post(
            "/api/templates",
            json={"name": "Study day", "date": "2026-04-01"},
        )
        self.assertEqual(template.status_code, 201)
        template_id = template.get_json()["id"]

        duplicate = self.client.post(
            "/api/templates",
            json={"name": "study day", "date": "2026-04-01"},
        )
        self.assertEqual(duplicate.status_code, 409)

        existing = self.client.post(
            "/api/blocks",
            json={
                "block_date": "2026-04-02",
                "title": "Existing block",
                "category": "Coding",
                "duration_mins": 30,
                "start_time": "09:00",
            },
        )
        self.assertEqual(existing.status_code, 201)

        applied = self.client.post(
            f"/api/templates/{template_id}/apply",
            json={"date": "2026-04-02"},
        )
        self.assertEqual(applied.status_code, 200)
        result = applied.get_json()
        self.assertEqual(result["added_blocks"], 1)
        self.assertEqual(len(result["blocks"]), 2)
        self.assertEqual(result["blocks"][0]["start_time"], "08:00")

        deleted = self.client.delete(f"/api/templates/{template_id}")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(self.client.get("/api/templates").get_json()["templates"], [])


def tearDownModule():
    db.DB_PATH = _BOOTSTRAP_DB
    remove_database(_BOOTSTRAP_DB)


if __name__ == "__main__":
    unittest.main()
=======
import os
import tempfile
import unittest

import db


_bootstrap = tempfile.NamedTemporaryFile(delete=False)
_BOOTSTRAP_DB = _bootstrap.name
_bootstrap.close()
db.DB_PATH = _BOOTSTRAP_DB

import app as app_module


def remove_database(path):
    for suffix in ("", "-shm", "-wal"):
        try:
            os.remove(path + suffix)
        except FileNotFoundError:
            pass


class PlannerFeatureTests(unittest.TestCase):
    def setUp(self):
        handle = tempfile.NamedTemporaryFile(delete=False)
        self.database_path = handle.name
        handle.close()
        db.DB_PATH = self.database_path
        db.init_db()
        app_module.app.config.update(TESTING=True)
        self.client = app_module.app.test_client()

    def tearDown(self):
        db.DB_PATH = _BOOTSTRAP_DB
        remove_database(self.database_path)

    def test_existing_database_migration_adds_start_time(self):
        with db.get_connection() as conn:
            conn.execute("DROP TABLE day_template_blocks")
            conn.execute("DROP TABLE day_templates")
            conn.execute("DROP TABLE blocks")
            conn.execute(
                """
                CREATE TABLE blocks (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    block_date TEXT NOT NULL,
                    title TEXT NOT NULL,
                    category TEXT NOT NULL,
                    duration_mins INTEGER NOT NULL,
                    completed INTEGER NOT NULL DEFAULT 0,
                    notes TEXT
                )
                """
            )
            conn.execute(
                """
                INSERT INTO blocks (block_date, title, category, duration_mins)
                VALUES ('2026-02-01', 'Legacy block', 'Study', 30)
                """
            )
            conn.commit()

        db.init_db()
        with db.get_connection() as conn:
            columns = {row["name"] for row in conn.execute("PRAGMA table_info(blocks)")}
            legacy = conn.execute("SELECT title, start_time FROM blocks").fetchone()
        self.assertIn("start_time", columns)
        self.assertEqual(legacy["title"], "Legacy block")
        self.assertIsNone(legacy["start_time"])

    def test_schedule_validation_and_weekly_insights(self):
        created = self.client.post(
            "/api/blocks",
            json={
                "block_date": "2026-03-02",
                "title": "Review notes",
                "category": "Study",
                "duration_mins": 60,
                "start_time": "09:00",
            },
        )
        self.assertEqual(created.status_code, 201)
        block_id = created.get_json()["blocks"][0]["id"]

        bad_time = self.client.patch(
            f"/api/blocks/{block_id}/schedule",
            json={"start_time": "23:30"},
        )
        self.assertEqual(bad_time.status_code, 400)

        updated = self.client.patch(
            f"/api/blocks/{block_id}/schedule",
            json={"start_time": "10:30"},
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.get_json()["blocks"][0]["start_time"], "10:30")

        first_completion = self.client.patch(f"/api/blocks/{block_id}/complete")
        second_completion = self.client.patch(f"/api/blocks/{block_id}/complete")
        self.assertEqual(first_completion.status_code, 200)
        self.assertEqual(second_completion.get_json()["blocks"][0]["completed"], 1)

        with db.get_connection() as conn:
            conn.execute(
                """
                INSERT INTO blocks
                    (block_date, title, category, duration_mins, completed)
                VALUES ('2026-03-01', 'Yesterday', 'Study', 25, 1)
                """
            )
            conn.execute(
                "UPDATE blocks SET completed = 1 WHERE id = ?",
                (block_id,),
            )
            conn.commit()

        summary = self.client.get("/api/day?date=2026-03-02").get_json()
        self.assertEqual(summary["completed_streak"], 2)
        self.assertEqual(len(summary["weekly_trend"]), 7)
        self.assertEqual(summary["weekly_trend"][-1]["completed_mins"], 60)

    def test_template_application_adds_without_replacing(self):
        source = self.client.post(
            "/api/blocks",
            json={
                "block_date": "2026-04-01",
                "title": "Morning study",
                "category": "Study",
                "duration_mins": 45,
                "start_time": "08:00",
            },
        )
        self.assertEqual(source.status_code, 201)

        template = self.client.post(
            "/api/templates",
            json={"name": "Study day", "date": "2026-04-01"},
        )
        self.assertEqual(template.status_code, 201)
        template_id = template.get_json()["id"]

        duplicate = self.client.post(
            "/api/templates",
            json={"name": "study day", "date": "2026-04-01"},
        )
        self.assertEqual(duplicate.status_code, 409)

        existing = self.client.post(
            "/api/blocks",
            json={
                "block_date": "2026-04-02",
                "title": "Existing block",
                "category": "Coding",
                "duration_mins": 30,
                "start_time": "09:00",
            },
        )
        self.assertEqual(existing.status_code, 201)

        applied = self.client.post(
            f"/api/templates/{template_id}/apply",
            json={"date": "2026-04-02"},
        )
        self.assertEqual(applied.status_code, 200)
        result = applied.get_json()
        self.assertEqual(result["added_blocks"], 1)
        self.assertEqual(len(result["blocks"]), 2)
        self.assertEqual(result["blocks"][0]["start_time"], "08:00")

        deleted = self.client.delete(f"/api/templates/{template_id}")
        self.assertEqual(deleted.status_code, 200)
        self.assertEqual(self.client.get("/api/templates").get_json()["templates"], [])


def tearDownModule():
    db.DB_PATH = _BOOTSTRAP_DB
    remove_database(_BOOTSTRAP_DB)


if __name__ == "__main__":
    unittest.main()
>>>>>>> d088b69344fe3bac4f770caead3fc3a7178d25c1
