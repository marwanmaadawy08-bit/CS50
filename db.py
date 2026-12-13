<<<<<<< HEAD
import os
import sqlite3
import calendar
from contextlib import contextmanager
from datetime import date, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "pulseday.db")
SCHEMA_PATH = os.path.join(BASE_DIR, "schema.sql")


@contextmanager
def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    with get_connection() as conn:
        with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
            conn.executescript(f.read())
        block_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(blocks)")
        }
        if "start_time" not in block_columns:
            conn.execute("ALTER TABLE blocks ADD COLUMN start_time TEXT")
        conn.commit()


def ensure_checkin_row(checkin_date: str):
    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO daily_checkins (checkin_date)
            VALUES (?)
            """,
            (checkin_date,),
        )
        conn.commit()


def get_day_summary(target_date: str):
    ensure_checkin_row(target_date)
    with get_connection() as conn:
        blocks = conn.execute(
            """
            SELECT id, block_date, title, category, duration_mins, start_time,
                   completed, notes, created_at
            FROM blocks
            WHERE block_date = ?
            ORDER BY completed ASC, id DESC
            """,
            (target_date,),
        ).fetchall()

        checkin = conn.execute(
            """
            SELECT checkin_date, workout_done, study_target_met, on_time_sleep, notes
            FROM daily_checkins
            WHERE checkin_date = ?
            """,
            (target_date,),
        ).fetchone()

        seven_days_ago = (date.fromisoformat(target_date) - timedelta(days=6)).isoformat()
        weekly = conn.execute(
            """
            SELECT
                COUNT(*) AS total_blocks,
                COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_blocks,
                COALESCE(SUM(CASE WHEN completed = 1 THEN duration_mins ELSE 0 END), 0) AS completed_mins
            FROM blocks
            WHERE block_date BETWEEN ? AND ?
            """,
            (seven_days_ago, target_date),
        ).fetchone()

        weekly_habits = conn.execute(
            """
            SELECT
                COALESCE(SUM(workout_done), 0) AS workouts,
                COALESCE(SUM(study_target_met), 0) AS study_days,
                COALESCE(SUM(on_time_sleep), 0) AS sleep_days
            FROM daily_checkins
            WHERE checkin_date BETWEEN ? AND ?
            """,
            (seven_days_ago, target_date),
        ).fetchone()
        trend_rows = conn.execute(
            """
            SELECT block_date, COUNT(*) AS completed_blocks,
                   COALESCE(SUM(duration_mins), 0) AS completed_mins
            FROM blocks
            WHERE block_date BETWEEN ? AND ? AND completed = 1
            GROUP BY block_date
            """,
            (seven_days_ago, target_date),
        ).fetchall()
        completed_dates = conn.execute(
            """
            SELECT DISTINCT block_date
            FROM blocks
            WHERE block_date <= ? AND completed = 1
            ORDER BY block_date DESC
            """,
            (target_date,),
        ).fetchall()

    trend_by_date = {
        row["block_date"]: {
            "completed_blocks": row["completed_blocks"],
            "completed_mins": row["completed_mins"],
        }
        for row in trend_rows
    }
    weekly_trend = []
    for day_offset in range(6, -1, -1):
        trend_date = (date.fromisoformat(target_date) - timedelta(days=day_offset)).isoformat()
        weekly_trend.append({
            "date": trend_date,
            **trend_by_date.get(trend_date, {"completed_blocks": 0, "completed_mins": 0}),
        })

    expected_date = date.fromisoformat(target_date)
    completed_streak = 0
    for row in completed_dates:
        completed_date = date.fromisoformat(row["block_date"])
        if completed_date != expected_date:
            break
        completed_streak += 1
        expected_date -= timedelta(days=1)

    return {
        "blocks": [dict(row) for row in blocks],
        "checkin": dict(checkin),
        "weekly": dict(weekly),
        "weekly_habits": dict(weekly_habits),
        "weekly_trend": weekly_trend,
        "completed_streak": completed_streak,
    }


def get_month_summary(target_month: str):
    month_date = date.fromisoformat(f"{target_month}-01")
    month_start = month_date.replace(day=1).isoformat()
    month_end = month_date.replace(
        day=calendar.monthrange(month_date.year, month_date.month)[1]
    ).isoformat()

    with get_connection() as conn:
        block_rows = conn.execute(
            """
            SELECT
                block_date,
                COUNT(*) AS total_blocks,
                COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_blocks,
                COALESCE(SUM(duration_mins), 0) AS total_mins,
                COALESCE(SUM(CASE WHEN completed = 1 THEN duration_mins ELSE 0 END), 0) AS completed_mins
            FROM blocks
            WHERE block_date BETWEEN ? AND ?
            GROUP BY block_date
            """,
            (month_start, month_end),
        ).fetchall()
        checkin_rows = conn.execute(
            """
            SELECT checkin_date, workout_done, study_target_met, on_time_sleep
            FROM daily_checkins
            WHERE checkin_date BETWEEN ? AND ?
            """,
            (month_start, month_end),
        ).fetchall()

    days = {}
    for row in block_rows:
        days[row["block_date"]] = {
            "total_blocks": row["total_blocks"],
            "completed_blocks": row["completed_blocks"],
            "total_mins": row["total_mins"],
            "completed_mins": row["completed_mins"],
            "habits": 0,
        }

    for row in checkin_rows:
        day = days.setdefault(
            row["checkin_date"],
            {
                "total_blocks": 0,
                "completed_blocks": 0,
                "total_mins": 0,
                "completed_mins": 0,
                "habits": 0,
            },
        )
        day["habits"] = sum(
            (row["workout_done"], row["study_target_met"], row["on_time_sleep"])
        )

=======
import os
import sqlite3
import calendar
from contextlib import contextmanager
from datetime import date, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "pulseday.db")
SCHEMA_PATH = os.path.join(BASE_DIR, "schema.sql")


@contextmanager
def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    finally:
        conn.close()


def init_db():
    with get_connection() as conn:
        with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
            conn.executescript(f.read())
        block_columns = {
            row["name"] for row in conn.execute("PRAGMA table_info(blocks)")
        }
        if "start_time" not in block_columns:
            conn.execute("ALTER TABLE blocks ADD COLUMN start_time TEXT")
        conn.commit()


def ensure_checkin_row(checkin_date: str):
    with get_connection() as conn:
        conn.execute(
            """
            INSERT OR IGNORE INTO daily_checkins (checkin_date)
            VALUES (?)
            """,
            (checkin_date,),
        )
        conn.commit()


def get_day_summary(target_date: str):
    ensure_checkin_row(target_date)
    with get_connection() as conn:
        blocks = conn.execute(
            """
            SELECT id, block_date, title, category, duration_mins, start_time,
                   completed, notes, created_at
            FROM blocks
            WHERE block_date = ?
            ORDER BY completed ASC, id DESC
            """,
            (target_date,),
        ).fetchall()

        checkin = conn.execute(
            """
            SELECT checkin_date, workout_done, study_target_met, on_time_sleep, notes
            FROM daily_checkins
            WHERE checkin_date = ?
            """,
            (target_date,),
        ).fetchone()

        seven_days_ago = (date.fromisoformat(target_date) - timedelta(days=6)).isoformat()
        weekly = conn.execute(
            """
            SELECT
                COUNT(*) AS total_blocks,
                COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_blocks,
                COALESCE(SUM(CASE WHEN completed = 1 THEN duration_mins ELSE 0 END), 0) AS completed_mins
            FROM blocks
            WHERE block_date BETWEEN ? AND ?
            """,
            (seven_days_ago, target_date),
        ).fetchone()

        weekly_habits = conn.execute(
            """
            SELECT
                COALESCE(SUM(workout_done), 0) AS workouts,
                COALESCE(SUM(study_target_met), 0) AS study_days,
                COALESCE(SUM(on_time_sleep), 0) AS sleep_days
            FROM daily_checkins
            WHERE checkin_date BETWEEN ? AND ?
            """,
            (seven_days_ago, target_date),
        ).fetchone()
        trend_rows = conn.execute(
            """
            SELECT block_date, COUNT(*) AS completed_blocks,
                   COALESCE(SUM(duration_mins), 0) AS completed_mins
            FROM blocks
            WHERE block_date BETWEEN ? AND ? AND completed = 1
            GROUP BY block_date
            """,
            (seven_days_ago, target_date),
        ).fetchall()
        completed_dates = conn.execute(
            """
            SELECT DISTINCT block_date
            FROM blocks
            WHERE block_date <= ? AND completed = 1
            ORDER BY block_date DESC
            """,
            (target_date,),
        ).fetchall()

    trend_by_date = {
        row["block_date"]: {
            "completed_blocks": row["completed_blocks"],
            "completed_mins": row["completed_mins"],
        }
        for row in trend_rows
    }
    weekly_trend = []
    for day_offset in range(6, -1, -1):
        trend_date = (date.fromisoformat(target_date) - timedelta(days=day_offset)).isoformat()
        weekly_trend.append({
            "date": trend_date,
            **trend_by_date.get(trend_date, {"completed_blocks": 0, "completed_mins": 0}),
        })

    expected_date = date.fromisoformat(target_date)
    completed_streak = 0
    for row in completed_dates:
        completed_date = date.fromisoformat(row["block_date"])
        if completed_date != expected_date:
            break
        completed_streak += 1
        expected_date -= timedelta(days=1)

    return {
        "blocks": [dict(row) for row in blocks],
        "checkin": dict(checkin),
        "weekly": dict(weekly),
        "weekly_habits": dict(weekly_habits),
        "weekly_trend": weekly_trend,
        "completed_streak": completed_streak,
    }


def get_month_summary(target_month: str):
    month_date = date.fromisoformat(f"{target_month}-01")
    month_start = month_date.replace(day=1).isoformat()
    month_end = month_date.replace(
        day=calendar.monthrange(month_date.year, month_date.month)[1]
    ).isoformat()

    with get_connection() as conn:
        block_rows = conn.execute(
            """
            SELECT
                block_date,
                COUNT(*) AS total_blocks,
                COALESCE(SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END), 0) AS completed_blocks,
                COALESCE(SUM(duration_mins), 0) AS total_mins,
                COALESCE(SUM(CASE WHEN completed = 1 THEN duration_mins ELSE 0 END), 0) AS completed_mins
            FROM blocks
            WHERE block_date BETWEEN ? AND ?
            GROUP BY block_date
            """,
            (month_start, month_end),
        ).fetchall()
        checkin_rows = conn.execute(
            """
            SELECT checkin_date, workout_done, study_target_met, on_time_sleep
            FROM daily_checkins
            WHERE checkin_date BETWEEN ? AND ?
            """,
            (month_start, month_end),
        ).fetchall()

    days = {}
    for row in block_rows:
        days[row["block_date"]] = {
            "total_blocks": row["total_blocks"],
            "completed_blocks": row["completed_blocks"],
            "total_mins": row["total_mins"],
            "completed_mins": row["completed_mins"],
            "habits": 0,
        }

    for row in checkin_rows:
        day = days.setdefault(
            row["checkin_date"],
            {
                "total_blocks": 0,
                "completed_blocks": 0,
                "total_mins": 0,
                "completed_mins": 0,
                "habits": 0,
            },
        )
        day["habits"] = sum(
            (row["workout_done"], row["study_target_met"], row["on_time_sleep"])
        )

>>>>>>> d088b69344fe3bac4f770caead3fc3a7178d25c1
    return days