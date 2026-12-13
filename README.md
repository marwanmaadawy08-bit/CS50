<<<<<<< HEAD
# PulseDay
#### Video Demo: <URL HERE>
#### Description:

PulseDay is a full-stack web application built with Python (Flask), JavaScript, and SQLite for planning daily time blocks, tracking study and workout sprints, and logging core daily routine habits. Designed around structured daily execution, PulseDay combines focused time-block management with a daily habit check-in and rolling 7-day consistency analytics in a clean, distraction-free interface.

## Motivation and Problem Solved

Many productivity tools become overly complex, requiring nested workspaces, rigid recurring calendars, or heavy configuration before a user can log a single study or workout session. PulseDay solves this by focusing strictly on daily execution: organizing a single day into concrete, time-boxed blocks across six categories (`Study`, `Coding`, `Workout`, `Routine`, `Rest`, and `Others`), tracking completion in real time, and pairing those blocks with a concise three-item daily habit check-in.

## Project Architecture and File Breakdown

- **`app.py`**: The Flask web server and REST API layer. It serves the planner dashboard, daily summaries and calendar data, creates and schedules blocks, toggles completion, updates block start times, saves check-ins, and creates, applies, lists, and deletes day templates. Input validation covers titles, categories, durations, dates, and start times.
- **`db.py`**: Encapsulates SQLite interactions and aggregation queries. It migrates existing databases to add block start times, ensures a default check-in exists for viewed dates, and computes daily summaries, weekly focus trends, completion streaks, and monthly calendar activity.
- **`schema.sql`**: Defines four relational tables:
  1. `blocks`: Stores planned work (`id`, `block_date`, `title`, `category`, `duration_mins`, `start_time`, `completed`, `notes`, `created_at`); positive durations are enforced with a `CHECK` constraint.
  2. `daily_checkins`: Stores one daily habit reflection per date, enforced with a `UNIQUE` constraint on `checkin_date`.
  3. `day_templates`: Stores uniquely named reusable day plans.
  4. `day_template_blocks`: Stores template blocks, including schedule, duration, category, and notes.
- **`templates/index.html`**: The responsive dashboard, including the calendar, progress cards, block form, daily check-in, category filters, saved-template controls, and active focus timer.
- **`static/app.js`**: Manages calendar navigation, schedule and overlap display, persisted focus timer controls, reusable templates, weekly insights, theme switching, and Fetch API interactions.
- **`static/styles.css`**: Provides responsive light and dark themes, the daily schedule, timer and analytics visuals, category badges, and mobile-friendly layouts.

## Key Design Decisions

1. **SQLite Over an External Database Server**: Using SQLite keeps the application self-contained, fast, and portable with zero external service setup while still demonstrating relational schema design, `UNIQUE` and `CHECK` constraints, parameterized SQL queries, and date-range aggregations.
2. **Server-Computed Aggregations**: Rather than computing 7-day totals purely in browser memory, `db.py` aggregates completed minutes and block counts in SQL, then derives a consecutive-day completion streak from the resulting date records.
3. **One-Click Block Presets**: Common blocks (such as a 90-minute Deep Study Sprint or 75-minute Workout Session) are surfaced as quick presets that populate the form in one click while still letting the user customize titles, durations, and notes before saving.
4. **Upsert Pattern for Daily Check-Ins**: Because each date has at most one habit check-in record, `/api/checkin` uses SQLite's `INSERT ... ON CONFLICT(checkin_date) DO UPDATE` syntax so repeated saves remain idempotent without creating duplicate rows.
5. **Additive Day Templates**: Applying a saved template adds its blocks to the selected date without deleting or replacing existing plans.
6. **Single Persisted Focus Timer**: The active countdown is stored in browser local storage so it survives a page refresh; the timer automatically completes its associated block when time expires.

## How to Run Locally

1. Navigate to the `project/` directory.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
=======
# PulseDay
#### Video Demo: <URL HERE>
#### Description:

PulseDay is a full-stack web application built with Python (Flask), JavaScript, and SQLite for planning daily time blocks, tracking study and workout sprints, and logging core daily routine habits. Designed around structured daily execution, PulseDay combines focused time-block management with a daily habit check-in and rolling 7-day consistency analytics in a clean, distraction-free interface.

## Motivation and Problem Solved

Many productivity tools become overly complex, requiring nested workspaces, rigid recurring calendars, or heavy configuration before a user can log a single study or workout session. PulseDay solves this by focusing strictly on daily execution: organizing a single day into concrete, time-boxed blocks across six categories (`Study`, `Coding`, `Workout`, `Routine`, `Rest`, and `Others`), tracking completion in real time, and pairing those blocks with a concise three-item daily habit check-in.

## Project Architecture and File Breakdown

- **`app.py`**: The Flask web server and REST API layer. It serves the planner dashboard, daily summaries and calendar data, creates and schedules blocks, toggles completion, updates block start times, saves check-ins, and creates, applies, lists, and deletes day templates. Input validation covers titles, categories, durations, dates, and start times.
- **`db.py`**: Encapsulates SQLite interactions and aggregation queries. It migrates existing databases to add block start times, ensures a default check-in exists for viewed dates, and computes daily summaries, weekly focus trends, completion streaks, and monthly calendar activity.
- **`schema.sql`**: Defines four relational tables:
  1. `blocks`: Stores planned work (`id`, `block_date`, `title`, `category`, `duration_mins`, `start_time`, `completed`, `notes`, `created_at`); positive durations are enforced with a `CHECK` constraint.
  2. `daily_checkins`: Stores one daily habit reflection per date (`workout_done`, `study_target_met`, `on_time_sleep`, `notes`), enforced with a `UNIQUE` constraint on `checkin_date`.
  3. `day_templates`: Stores uniquely named reusable day plans.
  4. `day_template_blocks`: Stores template blocks, including schedule, duration, category, and notes.
- **`templates/index.html`**: The responsive dashboard, including the calendar, progress cards, block form, daily check-in, category filters, saved-template controls, and active focus timer.
- **`static/app.js`**: Manages calendar navigation, schedule and overlap display, persisted focus timer controls, reusable templates, weekly insights, theme switching, and Fetch API interactions.
- **`static/styles.css`**: Provides responsive light and dark themes, the daily schedule, timer and analytics visuals, category badges, and mobile-friendly layouts.
- **`tests/test_planner_features.py`**: A `unittest` suite covering block creation and validation, completion toggling, check-in upserts, day templates, and the daily/weekly summary queries.

## Key Design Decisions

1. **SQLite Over an External Database Server**: Using SQLite keeps the application self-contained, fast, and portable with zero external service setup while still demonstrating relational schema design, `UNIQUE` and `CHECK` constraints, parameterized SQL queries, and date-range aggregations.
2. **Server-Computed Aggregations**: Rather than computing 7-day totals purely in browser memory, `db.py` aggregates completed minutes and block counts in SQL, then derives a consecutive-day completion streak from the resulting date records.
3. **One-Click Block Presets**: Common blocks (Deep study, Coding, Workout, Wind down) are surfaced as quick presets that populate the form in one click while still letting the user customize titles, durations, and notes before saving.
4. **Upsert Pattern for Daily Check-Ins**: Because each date has at most one habit check-in record, `/api/checkin` uses SQLite's `INSERT ... ON CONFLICT(checkin_date) DO UPDATE` syntax so repeated saves remain idempotent without creating duplicate rows.
5. **Additive Day Templates**: Applying a saved template adds its blocks to the selected date without deleting or replacing existing plans.
6. **Single Persisted Focus Timer**: The active countdown is stored in browser local storage so it survives a page refresh; the timer automatically completes its associated block when time expires.

## How to Run Locally

1. Clone the repository and enter the project directory.
2. Create and activate a virtual environment:

   ```bash
   python -m venv .venv
   source .venv/bin/activate
   ```

3. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

4. Start the development server:

   ```bash
   flask run
   ```

5. Open `http://127.0.0.1:5000` in your browser. The SQLite database (`pulseday.db`) is created automatically from `schema.sql` on first start, so no manual database setup is required.

## Running the Tests

```bash
pip install pytest
pytest tests
```
>>>>>>> d088b69344fe3bac4f770caead3fc3a7178d25c1
