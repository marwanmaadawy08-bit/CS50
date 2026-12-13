<<<<<<< HEAD
import os
import sqlite3
from datetime import date, datetime
from flask import Flask, jsonify, render_template, request
from db import get_connection, get_day_summary, get_month_summary, init_db

app = Flask(__name__)

VALID_CATEGORIES = {"Study", "Coding", "Workout", "Routine", "Rest", "Others"}


def static_version(filename: str) -> int:
    return int(os.path.getmtime(os.path.join(app.static_folder, filename)) * 1000)


app.jinja_env.globals["static_version"] = static_version


def parse_date(raw_date: str | None) -> str:
    if not raw_date:
        return date.today().isoformat()
    try:
        return date.fromisoformat(raw_date).isoformat()
    except ValueError:
        return date.today().isoformat()


def parse_start_time(raw_time, duration_mins: int):
    if raw_time in (None, ""):
        return None, None
    if not isinstance(raw_time, str):
        return None, "Start time must use HH:MM format."
    try:
        parsed_time = datetime.strptime(raw_time, "%H:%M")
    except ValueError:
        return None, "Start time must use HH:MM format."
    if parsed_time.strftime("%H:%M") != raw_time:
        return None, "Start time must use HH:MM format."
    start_minutes = parsed_time.hour * 60 + parsed_time.minute
    if start_minutes + duration_mins > 24 * 60:
        return None, "This block would end after midnight."
    return raw_time, None


@app.route("/")
def index():
    selected_date = parse_date(request.args.get("date"))
    selected_month = selected_date[:7]
    summary = get_day_summary(selected_date)
    return render_template(
        "index.html",
        selected_date=selected_date,
        selected_month=selected_month,
        calendar_days=get_month_summary(selected_month),
        categories=sorted(VALID_CATEGORIES),
        summary=summary,
    )


@app.route("/api/day", methods=["GET"])
def api_day():
    selected_date = parse_date(request.args.get("date"))
    return jsonify({"date": selected_date, **get_day_summary(selected_date)})


@app.route("/api/calendar", methods=["GET"])
def api_calendar():
    selected_month = request.args.get("month", "")
    try:
        month_date = date.fromisoformat(f"{selected_month}-01")
    except ValueError:
        return jsonify({"error": "Month must use YYYY-MM format."}), 400

    if month_date.strftime("%Y-%m") != selected_month:
        return jsonify({"error": "Month must use YYYY-MM format."}), 400

    return jsonify(
        {"month": selected_month, "days": get_month_summary(selected_month)}
    )


@app.route("/api/blocks", methods=["POST"])
def create_block():
    data = request.get_json(silent=True) or {}
    block_date = parse_date(data.get("block_date"))
    title = (data.get("title") or "").strip()
    category = (data.get("category") or "Study").strip()
    notes = (data.get("notes") or "").strip()

    try:
        duration_mins = int(data.get("duration_mins", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Duration must be a whole number of minutes."}), 400
    start_time, time_error = parse_start_time(data.get("start_time"), duration_mins)

    if not title:
        return jsonify({"error": "Block title is required."}), 400
    if category not in VALID_CATEGORIES:
        return jsonify({"error": "Invalid category selected."}), 400
    if duration_mins <= 0 or duration_mins > 720:
        return jsonify({"error": "Duration must be between 1 and 720 minutes."}), 400
    if time_error:
        return jsonify({"error": time_error}), 400

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO blocks (block_date, title, category, duration_mins, start_time, notes)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (block_date, title, category, duration_mins, start_time, notes),
        )
        conn.commit()

    return jsonify({"date": block_date, **get_day_summary(block_date)}), 201


@app.route("/api/blocks/<int:block_id>/schedule", methods=["PATCH"])
def update_block_schedule(block_id: int):
    data = request.get_json(silent=True) or {}
    raw_start_time = data.get("start_time")
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date, duration_mins FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        start_time, time_error = parse_start_time(raw_start_time, row["duration_mins"])
        if time_error:
            return jsonify({"error": time_error}), 400

        conn.execute(
            "UPDATE blocks SET start_time = ? WHERE id = ?",
            (start_time, block_id),
        )
        conn.commit()
        block_date = row["block_date"]

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/blocks/<int:block_id>/toggle", methods=["PATCH"])
def toggle_block(block_id: int):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date, completed FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        new_status = 0 if row["completed"] else 1
        conn.execute(
            "UPDATE blocks SET completed = ? WHERE id = ?",
            (new_status, block_id),
        )
        conn.commit()
        block_date = row["block_date"]

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/blocks/<int:block_id>/complete", methods=["PATCH"])
def complete_block(block_id: int):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        conn.execute(
            "UPDATE blocks SET completed = 1 WHERE id = ?",
            (block_id,),
        )
        conn.commit()
        block_date = row["block_date"]

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/blocks/<int:block_id>", methods=["DELETE"])
def delete_block(block_id: int):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        block_date = row["block_date"]
        conn.execute("DELETE FROM blocks WHERE id = ?", (block_id,))
        conn.commit()

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/checkin", methods=["POST"])
def update_checkin():
    data = request.get_json(silent=True) or {}
    checkin_date = parse_date(data.get("checkin_date"))
    workout_done = 1 if data.get("workout_done") else 0
    study_target_met = 1 if data.get("study_target_met") else 0
    on_time_sleep = 1 if data.get("on_time_sleep") else 0
    notes = (data.get("notes") or "").strip()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO daily_checkins (checkin_date, workout_done, study_target_met, on_time_sleep, notes)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(checkin_date) DO UPDATE SET
                workout_done = excluded.workout_done,
                study_target_met = excluded.study_target_met,
                on_time_sleep = excluded.on_time_sleep,
                notes = excluded.notes
            """,
            (checkin_date, workout_done, study_target_met, on_time_sleep, notes),
        )
        conn.commit()

    return jsonify({"date": checkin_date, **get_day_summary(checkin_date)})


@app.route("/api/templates", methods=["GET"])
def list_templates():
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT t.id, t.name, COUNT(tb.id) AS block_count
            FROM day_templates t
            LEFT JOIN day_template_blocks tb ON tb.template_id = t.id
            GROUP BY t.id
            ORDER BY t.name COLLATE NOCASE
            """
        ).fetchall()
    return jsonify({"templates": [dict(row) for row in rows]})


@app.route("/api/templates", methods=["POST"])
def create_template():
    data = request.get_json(silent=True) or {}
    name = data.get("name")
    source_date = data.get("date")
    if not isinstance(name, str) or not name.strip():
        return jsonify({"error": "Template name is required."}), 400
    name = name.strip()
    if len(name) > 60:
        return jsonify({"error": "Template name must be 60 characters or fewer."}), 400
    try:
        source_date = date.fromisoformat(source_date).isoformat()
    except (TypeError, ValueError):
        return jsonify({"error": "A valid source date is required."}), 400

    with get_connection() as conn:
        source_blocks = conn.execute(
            """
            SELECT title, category, duration_mins, start_time, notes
            FROM blocks
            WHERE block_date = ?
            ORDER BY CASE WHEN start_time IS NULL THEN 1 ELSE 0 END,
                     start_time, id
            """,
            (source_date,),
        ).fetchall()
        if not source_blocks:
            return jsonify({"error": "Add at least one block before saving a template."}), 400

        try:
            cursor = conn.execute(
                "INSERT INTO day_templates (name) VALUES (?)",
                (name,),
            )
        except sqlite3.IntegrityError as error:
            if "UNIQUE constraint failed" in str(error):
                return jsonify({"error": "A template with that name already exists."}), 409
            raise
        template_id = cursor.lastrowid
        conn.executemany(
            """
            INSERT INTO day_template_blocks
                (template_id, title, category, duration_mins, start_time, notes)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (template_id, row["title"], row["category"], row["duration_mins"],
                 row["start_time"], row["notes"])
                for row in source_blocks
            ],
        )
        conn.commit()

    return jsonify({"id": template_id, "name": name, "block_count": len(source_blocks)}), 201


@app.route("/api/templates/<int:template_id>/apply", methods=["POST"])
def apply_template(template_id: int):
    data = request.get_json(silent=True) or {}
    try:
        target_date = date.fromisoformat(data.get("date")).isoformat()
    except (TypeError, ValueError):
        return jsonify({"error": "A valid target date is required."}), 400

    with get_connection() as conn:
        template = conn.execute(
            "SELECT id FROM day_templates WHERE id = ?",
            (template_id,),
        ).fetchone()
        if not template:
            return jsonify({"error": "Template not found."}), 404
        template_blocks = conn.execute(
            """
            SELECT title, category, duration_mins, start_time, notes
            FROM day_template_blocks
            WHERE template_id = ?
            """,
            (template_id,),
        ).fetchall()
        conn.executemany(
            """
            INSERT INTO blocks (block_date, title, category, duration_mins, start_time, notes)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (target_date, row["title"], row["category"], row["duration_mins"],
                 row["start_time"], row["notes"])
                for row in template_blocks
            ],
        )
        conn.commit()

    return jsonify({
        "date": target_date,
        "added_blocks": len(template_blocks),
        **get_day_summary(target_date),
    })


@app.route("/api/templates/<int:template_id>", methods=["DELETE"])
def delete_template(template_id: int):
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM day_templates WHERE id = ?", (template_id,))
        if cursor.rowcount == 0:
            return jsonify({"error": "Template not found."}), 404
        conn.commit()
    return jsonify({"deleted": True})


if __name__ == "__main__":
    init_db()
    app.run(debug=True)
else:
=======
import os
import sqlite3
from datetime import date, datetime
from flask import Flask, jsonify, render_template, request
from db import get_connection, get_day_summary, get_month_summary, init_db

app = Flask(__name__)

VALID_CATEGORIES = {"Study", "Coding", "Workout", "Routine", "Rest", "Others"}


def static_version(filename: str) -> int:
    return int(os.path.getmtime(os.path.join(app.static_folder, filename)) * 1000)


app.jinja_env.globals["static_version"] = static_version


def parse_date(raw_date: str | None) -> str:
    if not raw_date:
        return date.today().isoformat()
    try:
        return date.fromisoformat(raw_date).isoformat()
    except ValueError:
        return date.today().isoformat()


def parse_start_time(raw_time, duration_mins: int):
    if raw_time in (None, ""):
        return None, None
    if not isinstance(raw_time, str):
        return None, "Start time must use HH:MM format."
    try:
        parsed_time = datetime.strptime(raw_time, "%H:%M")
    except ValueError:
        return None, "Start time must use HH:MM format."
    if parsed_time.strftime("%H:%M") != raw_time:
        return None, "Start time must use HH:MM format."
    start_minutes = parsed_time.hour * 60 + parsed_time.minute
    if start_minutes + duration_mins > 24 * 60:
        return None, "This block would end after midnight."
    return raw_time, None


@app.route("/")
def index():
    selected_date = parse_date(request.args.get("date"))
    selected_month = selected_date[:7]
    summary = get_day_summary(selected_date)
    return render_template(
        "index.html",
        selected_date=selected_date,
        selected_month=selected_month,
        calendar_days=get_month_summary(selected_month),
        categories=sorted(VALID_CATEGORIES),
        summary=summary,
    )


@app.route("/api/day", methods=["GET"])
def api_day():
    selected_date = parse_date(request.args.get("date"))
    return jsonify({"date": selected_date, **get_day_summary(selected_date)})


@app.route("/api/calendar", methods=["GET"])
def api_calendar():
    selected_month = request.args.get("month", "")
    try:
        month_date = date.fromisoformat(f"{selected_month}-01")
    except ValueError:
        return jsonify({"error": "Month must use YYYY-MM format."}), 400

    if month_date.strftime("%Y-%m") != selected_month:
        return jsonify({"error": "Month must use YYYY-MM format."}), 400

    return jsonify(
        {"month": selected_month, "days": get_month_summary(selected_month)}
    )


@app.route("/api/blocks", methods=["POST"])
def create_block():
    data = request.get_json(silent=True) or {}
    block_date = parse_date(data.get("block_date"))
    title = (data.get("title") or "").strip()
    category = (data.get("category") or "Study").strip()
    notes = (data.get("notes") or "").strip()

    try:
        duration_mins = int(data.get("duration_mins", 0))
    except (TypeError, ValueError):
        return jsonify({"error": "Duration must be a whole number of minutes."}), 400
    start_time, time_error = parse_start_time(data.get("start_time"), duration_mins)

    if not title:
        return jsonify({"error": "Block title is required."}), 400
    if category not in VALID_CATEGORIES:
        return jsonify({"error": "Invalid category selected."}), 400
    if duration_mins <= 0 or duration_mins > 720:
        return jsonify({"error": "Duration must be between 1 and 720 minutes."}), 400
    if time_error:
        return jsonify({"error": time_error}), 400

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO blocks (block_date, title, category, duration_mins, start_time, notes)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (block_date, title, category, duration_mins, start_time, notes),
        )
        conn.commit()

    return jsonify({"date": block_date, **get_day_summary(block_date)}), 201


@app.route("/api/blocks/<int:block_id>/schedule", methods=["PATCH"])
def update_block_schedule(block_id: int):
    data = request.get_json(silent=True) or {}
    raw_start_time = data.get("start_time")
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date, duration_mins FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        start_time, time_error = parse_start_time(raw_start_time, row["duration_mins"])
        if time_error:
            return jsonify({"error": time_error}), 400

        conn.execute(
            "UPDATE blocks SET start_time = ? WHERE id = ?",
            (start_time, block_id),
        )
        conn.commit()
        block_date = row["block_date"]

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/blocks/<int:block_id>/toggle", methods=["PATCH"])
def toggle_block(block_id: int):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date, completed FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        new_status = 0 if row["completed"] else 1
        conn.execute(
            "UPDATE blocks SET completed = ? WHERE id = ?",
            (new_status, block_id),
        )
        conn.commit()
        block_date = row["block_date"]

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/blocks/<int:block_id>/complete", methods=["PATCH"])
def complete_block(block_id: int):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        conn.execute(
            "UPDATE blocks SET completed = 1 WHERE id = ?",
            (block_id,),
        )
        conn.commit()
        block_date = row["block_date"]

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/blocks/<int:block_id>", methods=["DELETE"])
def delete_block(block_id: int):
    with get_connection() as conn:
        row = conn.execute(
            "SELECT block_date FROM blocks WHERE id = ?",
            (block_id,),
        ).fetchone()
        if not row:
            return jsonify({"error": "Block not found."}), 404

        block_date = row["block_date"]
        conn.execute("DELETE FROM blocks WHERE id = ?", (block_id,))
        conn.commit()

    return jsonify({"date": block_date, **get_day_summary(block_date)})


@app.route("/api/checkin", methods=["POST"])
def update_checkin():
    data = request.get_json(silent=True) or {}
    checkin_date = parse_date(data.get("checkin_date"))
    workout_done = 1 if data.get("workout_done") else 0
    study_target_met = 1 if data.get("study_target_met") else 0
    on_time_sleep = 1 if data.get("on_time_sleep") else 0
    notes = (data.get("notes") or "").strip()

    with get_connection() as conn:
        conn.execute(
            """
            INSERT INTO daily_checkins (checkin_date, workout_done, study_target_met, on_time_sleep, notes)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(checkin_date) DO UPDATE SET
                workout_done = excluded.workout_done,
                study_target_met = excluded.study_target_met,
                on_time_sleep = excluded.on_time_sleep,
                notes = excluded.notes
            """,
            (checkin_date, workout_done, study_target_met, on_time_sleep, notes),
        )
        conn.commit()

    return jsonify({"date": checkin_date, **get_day_summary(checkin_date)})


@app.route("/api/templates", methods=["GET"])
def list_templates():
    with get_connection() as conn:
        rows = conn.execute(
            """
            SELECT t.id, t.name, COUNT(tb.id) AS block_count
            FROM day_templates t
            LEFT JOIN day_template_blocks tb ON tb.template_id = t.id
            GROUP BY t.id
            ORDER BY t.name COLLATE NOCASE
            """
        ).fetchall()
    return jsonify({"templates": [dict(row) for row in rows]})


@app.route("/api/templates", methods=["POST"])
def create_template():
    data = request.get_json(silent=True) or {}
    name = data.get("name")
    source_date = data.get("date")
    if not isinstance(name, str) or not name.strip():
        return jsonify({"error": "Template name is required."}), 400
    name = name.strip()
    if len(name) > 60:
        return jsonify({"error": "Template name must be 60 characters or fewer."}), 400
    try:
        source_date = date.fromisoformat(source_date).isoformat()
    except (TypeError, ValueError):
        return jsonify({"error": "A valid source date is required."}), 400

    with get_connection() as conn:
        source_blocks = conn.execute(
            """
            SELECT title, category, duration_mins, start_time, notes
            FROM blocks
            WHERE block_date = ?
            ORDER BY CASE WHEN start_time IS NULL THEN 1 ELSE 0 END,
                     start_time, id
            """,
            (source_date,),
        ).fetchall()
        if not source_blocks:
            return jsonify({"error": "Add at least one block before saving a template."}), 400

        try:
            cursor = conn.execute(
                "INSERT INTO day_templates (name) VALUES (?)",
                (name,),
            )
        except sqlite3.IntegrityError as error:
            if "UNIQUE constraint failed" in str(error):
                return jsonify({"error": "A template with that name already exists."}), 409
            raise
        template_id = cursor.lastrowid
        conn.executemany(
            """
            INSERT INTO day_template_blocks
                (template_id, title, category, duration_mins, start_time, notes)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (template_id, row["title"], row["category"], row["duration_mins"],
                 row["start_time"], row["notes"])
                for row in source_blocks
            ],
        )
        conn.commit()

    return jsonify({"id": template_id, "name": name, "block_count": len(source_blocks)}), 201


@app.route("/api/templates/<int:template_id>/apply", methods=["POST"])
def apply_template(template_id: int):
    data = request.get_json(silent=True) or {}
    try:
        target_date = date.fromisoformat(data.get("date")).isoformat()
    except (TypeError, ValueError):
        return jsonify({"error": "A valid target date is required."}), 400

    with get_connection() as conn:
        template = conn.execute(
            "SELECT id FROM day_templates WHERE id = ?",
            (template_id,),
        ).fetchone()
        if not template:
            return jsonify({"error": "Template not found."}), 404
        template_blocks = conn.execute(
            """
            SELECT title, category, duration_mins, start_time, notes
            FROM day_template_blocks
            WHERE template_id = ?
            """,
            (template_id,),
        ).fetchall()
        conn.executemany(
            """
            INSERT INTO blocks (block_date, title, category, duration_mins, start_time, notes)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            [
                (target_date, row["title"], row["category"], row["duration_mins"],
                 row["start_time"], row["notes"])
                for row in template_blocks
            ],
        )
        conn.commit()

    return jsonify({
        "date": target_date,
        "added_blocks": len(template_blocks),
        **get_day_summary(target_date),
    })


@app.route("/api/templates/<int:template_id>", methods=["DELETE"])
def delete_template(template_id: int):
    with get_connection() as conn:
        cursor = conn.execute("DELETE FROM day_templates WHERE id = ?", (template_id,))
        if cursor.rowcount == 0:
            return jsonify({"error": "Template not found."}), 404
        conn.commit()
    return jsonify({"deleted": True})


if __name__ == "__main__":
    init_db()
    app.run(debug=True)
else:
>>>>>>> d088b69344fe3bac4f770caead3fc3a7178d25c1
    init_db()