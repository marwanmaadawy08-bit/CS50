<<<<<<< HEAD
let currentState = window.INITIAL_DATA || {
    blocks: [],
    checkin: {},
    weekly: { total_blocks: 0, completed_blocks: 0, completed_mins: 0 },
    weekly_habits: { workouts: 0, study_days: 0, sleep_days: 0 }
};

let activeFilter = "All";
let selectedDate = window.INITIAL_DATE;
let calendarMonth = window.INITIAL_MONTH;
let calendarDays = window.INITIAL_CALENDAR || {};
let templates = [];
let noticeTimer;
let timerCompletionPending = false;
const FOCUS_TIMER_KEY = "pulseday-active-focus-timer";
const CATEGORY_COLORS = {
    Study: "#7557e8",
    Coding: "#4b83ef",
    Workout: "#f08c59",
    Routine: "#39a884",
    Rest: "#50b7b2",
    Others: "#d9a441"
};

const datePicker = document.getElementById("datePicker");
const blockForm = document.getElementById("blockForm");
const blockTitle = document.getElementById("blockTitle");
const blockCategory = document.getElementById("blockCategory");
const blockDuration = document.getElementById("blockDuration");
const blockStartTime = document.getElementById("blockStartTime");
const blockNotes = document.getElementById("blockNotes");
const formError = document.getElementById("formError");
const blockList = document.getElementById("blockList");
const emptyState = document.getElementById("emptyState");
const checkinForm = document.getElementById("checkinForm");
const workoutDone = document.getElementById("workoutDone");
const studyTargetMet = document.getElementById("studyTargetMet");
const onTimeSleep = document.getElementById("onTimeSleep");
const checkinNotes = document.getElementById("checkinNotes");
const checkinStatus = document.getElementById("checkinStatus");
const appNotice = document.getElementById("appNotice");
const activeTimer = document.getElementById("activeTimer");
const activeTimerTitle = document.getElementById("activeTimerTitle");
const activeTimerRemaining = document.getElementById("activeTimerRemaining");
const timerPauseButton = document.getElementById("timerPauseButton");
const timerCancelButton = document.getElementById("timerCancelButton");
const templateName = document.getElementById("templateName");
const templateSelect = document.getElementById("templateSelect");
const applyTemplateButton = document.getElementById("applyTemplateButton");
const deleteTemplateButton = document.getElementById("deleteTemplateButton");

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function dateFromIso(isoDate) {
    const [year, month, day] = isoDate.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function getTodayIso() {
    const today = new Date();
    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
}

function showNotice(message) {
    appNotice.textContent = message;
    appNotice.classList.add("visible");
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => appNotice.classList.remove("visible"), 4200);
}

async function requestJson(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
    }
    return data;
}

function updateSelectedDayInCalendar() {
    const blocks = currentState.blocks || [];
    const checkin = currentState.checkin || {};
    const totalMins = blocks.reduce((total, block) => total + block.duration_mins, 0);
    calendarDays[selectedDate] = {
        total_blocks: blocks.length,
        completed_blocks: blocks.filter((block) => block.completed === 1).length,
        total_mins: totalMins,
        completed_mins: blocks
            .filter((block) => block.completed === 1)
            .reduce((total, block) => total + block.duration_mins, 0),
        habits: [checkin.workout_done, checkin.study_target_met, checkin.on_time_sleep]
            .filter(Boolean).length
    };
}

function renderStats() {
    const blocks = currentState.blocks || [];
    const totalMins = blocks.reduce((acc, block) => acc + block.duration_mins, 0);
    const doneMins = blocks
        .filter((block) => block.completed === 1)
        .reduce((acc, block) => acc + block.duration_mins, 0);
    const pct = totalMins > 0 ? Math.round((doneMins / totalMins) * 100) : 0;
    document.getElementById("todayCompletion").textContent = `${pct}%`;
    document.getElementById("todayProgressBar").style.width = `${pct}%`;
    document.querySelector(".progress-track").setAttribute("aria-valuenow", String(pct));
    document.getElementById("todayMinutes").textContent = `${doneMins} of ${totalMins} min`;

    const weekly = currentState.weekly || {};
    const mins = weekly.completed_mins || 0;
    document.getElementById("weeklyMinutes").textContent =
        mins >= 60 ? `${(mins / 60).toFixed(mins % 60 ? 1 : 0)} hr` : `${mins} min`;
    document.getElementById("weeklyBlocks").textContent =
        `${weekly.completed_blocks || 0} of ${weekly.total_blocks || 0} blocks done`;

    const habits = currentState.weekly_habits || {};
    document.getElementById("weeklyHabitsSummary").textContent =
        `${habits.workouts || 0} / ${habits.study_days || 0} / ${habits.sleep_days || 0}`;
    const streak = currentState.completed_streak || 0;
    document.getElementById("completedStreak").textContent =
        `${streak} ${streak === 1 ? "day" : "days"}`;
}

function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (hours === 0) return `${minutes} min`;
    return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

function renderCategoryChart() {
    const completedByCategory = new Map();
    (currentState.blocks || [])
        .filter((block) => block.completed === 1)
        .forEach((block) => {
            completedByCategory.set(
                block.category,
                (completedByCategory.get(block.category) || 0) + block.duration_mins
            );
        });

    const entries = Array.from(completedByCategory.entries()).filter(([, minutes]) => minutes > 0);
    const totalMinutes = entries.reduce((total, [, minutes]) => total + minutes, 0);
    const chart = document.getElementById("categoryChart");
    const legend = document.getElementById("categoryChartLegend");
    const emptyMessage = document.getElementById("categoryChartEmpty");
    legend.innerHTML = "";
    document.getElementById("categoryChartTotal").textContent = formatDuration(totalMinutes);
    emptyMessage.hidden = entries.length > 0;

    if (totalMinutes === 0) {
        chart.style.background = "var(--chart-track)";
        chart.setAttribute("aria-label", "No completed focus time");
        return;
    }

    let startPercent = 0;
    const segments = entries.map(([category, minutes], index) => {
        const endPercent = index === entries.length - 1
            ? 100
            : startPercent + (minutes / totalMinutes) * 100;
        const segment = `${CATEGORY_COLORS[category] || "#8c8fa3"} ${startPercent}% ${endPercent}%`;
        startPercent = endPercent;

        const item = document.createElement("li");
        const swatch = document.createElement("span");
        swatch.className = "category-swatch";
        swatch.style.backgroundColor = CATEGORY_COLORS[category] || "#8c8fa3";
        swatch.setAttribute("aria-hidden", "true");

        const label = document.createElement("span");
        label.className = "category-name";
        label.textContent = category;

        const value = document.createElement("span");
        value.className = "category-value";
        const percent = Math.round((minutes / totalMinutes) * 100);
        value.textContent = `${formatDuration(minutes)} · ${percent}%`;

        item.append(swatch, label, value);
        legend.appendChild(item);
        return segment;
    });

    chart.style.background = `conic-gradient(${segments.join(", ")})`;
    chart.setAttribute(
        "aria-label",
        `Completed focus time: ${entries.map(([category, minutes]) =>
            `${category}, ${formatDuration(minutes)}`
        ).join("; ")}`
    );
}

function renderWeeklyTrend() {
    const chart = document.getElementById("weeklyTrend");
    const trend = currentState.weekly_trend || [];
    const maxMinutes = Math.max(0, ...trend.map((day) => day.completed_mins || 0));
    chart.innerHTML = "";
    chart.setAttribute(
        "aria-label",
        trend.map((day) => {
            const label = dateFromIso(day.date).toLocaleDateString(undefined, { weekday: "long" });
            return `${label}: ${day.completed_mins || 0} completed minutes`;
        }).join("; ")
    );

    trend.forEach((day) => {
        const minutes = day.completed_mins || 0;
        const column = document.createElement("div");
        column.className = "trend-column";
        column.setAttribute("aria-hidden", "true");

        const value = document.createElement("span");
        value.className = "trend-value";
        value.textContent = minutes ? String(minutes) : "";

        const track = document.createElement("span");
        track.className = "trend-bar-track";
        const bar = document.createElement("span");
        bar.className = "trend-bar";
        bar.style.height = maxMinutes && minutes
            ? `${Math.max(6, (minutes / maxMinutes) * 100)}%`
            : "0";
        track.appendChild(bar);

        const dayLabel = document.createElement("span");
        dayLabel.className = "trend-day";
        dayLabel.textContent = dateFromIso(day.date).toLocaleDateString(undefined, { weekday: "short" });

        column.append(value, track, dayLabel);
        chart.appendChild(column);
    });
}

function renderDateLabels() {
    const formatted = dateFromIso(selectedDate).toLocaleDateString(undefined, {
        weekday: "long", month: "long", day: "numeric", year: "numeric"
    });
    document.getElementById("selectedDateLabel").textContent = formatted;
    document.getElementById("agendaDate").textContent =
        dateFromIso(selectedDate).toLocaleDateString(undefined, {
            weekday: "long", month: "long", day: "numeric"
        });
    document.getElementById("agendaTitle").textContent =
        selectedDate === getTodayIso() ? "Today's plan" : "Your plan";
}

function renderCalendar() {
    const [year, month] = calendarMonth.split("-").map(Number);
    const firstOfMonth = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
    const cellCount = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
    const grid = document.getElementById("calendarGrid");
    const todayIso = getTodayIso();

    document.getElementById("calendarMonthLabel").textContent =
        firstOfMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    grid.innerHTML = "";

    for (let index = 0; index < cellCount; index += 1) {
        const dayNumber = index - mondayOffset + 1;
        const cellDate = new Date(year, month - 1, dayNumber);
        const isoDate = [
            cellDate.getFullYear(),
            String(cellDate.getMonth() + 1).padStart(2, "0"),
            String(cellDate.getDate()).padStart(2, "0")
        ].join("-");
        const inMonth = cellDate.getMonth() === month - 1;
        const info = calendarDays[isoDate] || {};
        const hasActivity = (info.total_blocks || 0) > 0 || (info.habits || 0) > 0;
        const totalMins = info.total_mins || 0;
        const completedMins = info.completed_mins || 0;
        const progress = totalMins > 0
            ? Math.min(100, Math.round((completedMins / totalMins) * 100))
            : 0;
        const hasCompleted = completedMins > 0 || (info.habits || 0) > 0;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "calendar-day";
        if (!inMonth) button.classList.add("outside-month");
        if (isoDate === todayIso) button.classList.add("is-today");
        if (isoDate === selectedDate) button.classList.add("selected");
        if (hasActivity) button.classList.add("has-activity");
        if (hasCompleted) button.classList.add("has-completed");
        button.setAttribute("aria-pressed", String(isoDate === selectedDate));
        const activityDescription = totalMins > 0
            ? `, ${completedMins} of ${totalMins} focus minutes complete (${progress}%)`
            : hasActivity ? ", habits checked in" : "";
        button.setAttribute("aria-label", `${cellDate.toLocaleDateString(undefined, {
            weekday: "long", month: "long", day: "numeric", year: "numeric"
        })}${activityDescription}`);
        button.style.setProperty("--day-progress", `${progress}%`);
        if (isoDate === selectedDate) {
            button.style.setProperty("--day-chart-inner", "var(--violet)");
        }
        button.innerHTML = `<span class="day-chart${totalMins > 0 ? " has-progress" : ""}">
                <span class="day-number">${cellDate.getDate()}</span>
            </span>
            <span class="day-indicators">${info.habits ? "<i></i>" : ""}</span>`;
        button.addEventListener("click", () => selectDate(isoDate));
        grid.appendChild(button);
    }
}

function renderCheckin() {
    const checkin = currentState.checkin || {};
    workoutDone.checked = Boolean(checkin.workout_done);
    studyTargetMet.checked = Boolean(checkin.study_target_met);
    onTimeSleep.checked = Boolean(checkin.on_time_sleep);
    checkinNotes.value = checkin.notes || "";
}

function timeToMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function formatTimeLabel(minutes) {
    const time = new Date(2000, 0, minutes === 24 * 60 ? 2 : 1, Math.floor(minutes / 60) % 24, minutes % 60);
    return time.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function findOverlappingBlocks(blocks) {
    const scheduled = blocks.filter((block) => block.start_time);
    const overlaps = new Set();
    for (let first = 0; first < scheduled.length; first += 1) {
        const firstStart = timeToMinutes(scheduled[first].start_time);
        const firstEnd = firstStart + scheduled[first].duration_mins;
        for (let second = first + 1; second < scheduled.length; second += 1) {
            const secondStart = timeToMinutes(scheduled[second].start_time);
            const secondEnd = secondStart + scheduled[second].duration_mins;
            if (firstStart < secondEnd && secondStart < firstEnd) {
                overlaps.add(scheduled[first].id);
                overlaps.add(scheduled[second].id);
            }
        }
    }
    return overlaps;
}

function readFocusTimer() {
    const stored = localStorage.getItem(FOCUS_TIMER_KEY);
    if (!stored) return null;

    let timer;
    try {
        timer = JSON.parse(stored);
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        localStorage.removeItem(FOCUS_TIMER_KEY);
        showNotice("Saved focus timer data was invalid and has been cleared.");
        return null;
    }

    const validTimer = timer
        && Number.isInteger(timer.block_id)
        && typeof timer.date === "string"
        && typeof timer.title === "string"
        && Number.isFinite(timer.remaining_ms)
        && timer.remaining_ms >= 0
        && typeof timer.paused === "boolean"
        && (timer.paused || Number.isFinite(timer.deadline_ms));
    if (!validTimer) {
        localStorage.removeItem(FOCUS_TIMER_KEY);
        showNotice("Saved focus timer data was invalid and has been cleared.");
        return null;
    }
    return timer;
}

function getTimerRemainingMs(timer) {
    return timer.paused ? timer.remaining_ms : Math.max(0, timer.deadline_ms - Date.now());
}

function formatTimerTime(milliseconds) {
    const totalSeconds = Math.ceil(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function renderActiveTimer(timer = readFocusTimer()) {
    if (!timer) {
        activeTimer.hidden = true;
        return;
    }
    activeTimer.hidden = false;
    activeTimerTitle.textContent = timer.title;
    activeTimerRemaining.textContent = formatTimerTime(getTimerRemainingMs(timer));
    timerPauseButton.textContent = timer.paused ? "Resume" : "Pause";
    timerPauseButton.setAttribute(
        "aria-label",
        timer.paused ? "Resume focus timer" : "Pause focus timer"
    );
}

function startFocusTimer(block) {
    if (block.completed) return;
    const existingTimer = readFocusTimer();
    if (existingTimer) {
        showNotice(existingTimer.block_id === block.id
            ? "This focus timer is already active."
            : "Stop the active timer before starting another block.");
        return;
    }

    const durationMs = block.duration_mins * 60 * 1000;
    localStorage.setItem(FOCUS_TIMER_KEY, JSON.stringify({
        block_id: block.id,
        date: selectedDate,
        title: block.title,
        remaining_ms: durationMs,
        deadline_ms: Date.now() + durationMs,
        paused: false
    }));
    renderActiveTimer();
    renderBlocks();
}

function toggleFocusTimer() {
    const timer = readFocusTimer();
    if (!timer) return;
    if (timer.paused) {
        timer.deadline_ms = Date.now() + timer.remaining_ms;
        timer.paused = false;
    } else {
        timer.remaining_ms = getTimerRemainingMs(timer);
        timer.paused = true;
    }
    localStorage.setItem(FOCUS_TIMER_KEY, JSON.stringify(timer));
    renderActiveTimer(timer);
}

function stopFocusTimer() {
    localStorage.removeItem(FOCUS_TIMER_KEY);
    renderActiveTimer(null);
    renderBlocks();
}

async function completeFocusTimer(timer) {
    if (timerCompletionPending) return;
    timerCompletionPending = true;
    localStorage.removeItem(FOCUS_TIMER_KEY);
    renderActiveTimer(null);
    renderBlocks();
    try {
        const data = await requestJson(`/api/blocks/${timer.block_id}/complete`, { method: "PATCH" });
        if (selectedDate === data.date) {
            currentState = data;
            renderAll();
        }
        showNotice(`Focus block complete: ${timer.title}`);
    } catch (error) {
        showNotice(error.message);
    } finally {
        timerCompletionPending = false;
    }
}

function updateFocusTimer() {
    const timer = readFocusTimer();
    if (!timer) {
        renderActiveTimer(null);
        return;
    }
    if (!timer.paused && getTimerRemainingMs(timer) === 0) {
        completeFocusTimer(timer);
        return;
    }
    renderActiveTimer(timer);
}

function renderBlocks() {
    const allBlocks = currentState.blocks || [];
    const blocks = allBlocks.filter((block) =>
        activeFilter === "All" || block.category === activeFilter
    ).sort((first, second) => {
        if (first.start_time && second.start_time) {
            return first.start_time.localeCompare(second.start_time) || first.id - second.id;
        }
        if (first.start_time) return -1;
        if (second.start_time) return 1;
        return first.id - second.id;
    });
    const overlappingIds = findOverlappingBlocks(allBlocks);
    const timer = readFocusTimer();
    blockList.innerHTML = "";
    emptyState.hidden = blocks.length > 0;
    document.getElementById("agendaCount").textContent =
        `${allBlocks.length} ${allBlocks.length === 1 ? "block" : "blocks"}`;

    blocks.forEach((block) => {
        const item = document.createElement("li");
        item.className = `block-item${block.completed ? " done" : ""}`;
        const noteHtml = block.notes ? ` · ${escapeHtml(block.notes)}` : "";
        const timerIsForBlock = timer && timer.block_id === block.id;
        const endTime = block.start_time
            ? formatTimeLabel(timeToMinutes(block.start_time) + block.duration_mins)
            : "";
        const scheduleLabel = block.start_time
            ? `${formatTimeLabel(timeToMinutes(block.start_time))}–${endTime}`
            : "Unscheduled";
        item.innerHTML = `
            <div class="block-main">
                <input type="checkbox" ${block.completed ? "checked" : ""} aria-label="Mark ${escapeHtml(block.title)} complete">
                <div>
                    <div class="block-time">${scheduleLabel}${overlappingIds.has(block.id) ? '<span class="overlap-warning">Overlap</span>' : ""}</div>
                    <div class="block-title">${escapeHtml(block.title)}</div>
                    <div class="block-meta"><span class="badge">${escapeHtml(block.category)}</span>${block.duration_mins} min${noteHtml}</div>
                </div>
            </div>
            <div class="block-actions">
                <label class="block-time-edit">
                    <span class="visually-hidden">Start time for ${escapeHtml(block.title)}</span>
                    <input type="time" value="${escapeHtml(block.start_time || "")}" aria-label="Start time for ${escapeHtml(block.title)}">
                </label>
                <button type="button" class="focus-btn" aria-label="${timerIsForBlock ? "Focus timer active for" : "Start focus timer for"} ${escapeHtml(block.title)}" ${block.completed || timerIsForBlock ? "disabled" : ""}>${timerIsForBlock ? (timer.paused ? "Paused" : "Focusing") : "Start focus"}</button>
                <button type="button" class="delete-btn" aria-label="Delete ${escapeHtml(block.title)}">Remove</button>
            </div>
        `;
        item.querySelector('input[type="checkbox"]').addEventListener("change", () => toggleBlock(block.id));
        item.querySelector('input[type="time"]').addEventListener(
            "change",
            (event) => updateBlockSchedule(block.id, event.currentTarget.value)
        );
        item.querySelector(".focus-btn").addEventListener("click", () => startFocusTimer(block));
        item.querySelector(".delete-btn").addEventListener("click", () => deleteBlock(block.id));
        blockList.appendChild(item);
    });
}

function renderAll() {
    updateSelectedDayInCalendar();
    renderStats();
    renderCategoryChart();
    renderWeeklyTrend();
    renderDateLabels();
    renderCalendar();
    renderCheckin();
    renderBlocks();
    renderActiveTimer();
}

async function loadDay(isoDate) {
    const data = await requestJson(`/api/day?date=${encodeURIComponent(isoDate)}`);
    selectedDate = isoDate;
    datePicker.value = isoDate;
    currentState = data;
    checkinStatus.textContent = "";
    renderAll();
}

async function loadCalendar(month) {
    const data = await requestJson(`/api/calendar?month=${encodeURIComponent(month)}`);
    calendarMonth = data.month;
    calendarDays = data.days;
    renderCalendar();
}

async function loadTemplates() {
    const data = await requestJson("/api/templates");
    templates = data.templates;
    templateSelect.innerHTML = "";
    if (templates.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No saved plans yet";
        templateSelect.appendChild(option);
    } else {
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Choose a saved plan";
        templateSelect.appendChild(placeholder);
        templates.forEach((template) => {
            const option = document.createElement("option");
            option.value = String(template.id);
            option.textContent = `${template.name} (${template.block_count})`;
            templateSelect.appendChild(option);
        });
    }
    applyTemplateButton.disabled = true;
    deleteTemplateButton.disabled = true;
}

async function selectDate(isoDate) {
    try {
        const month = isoDate.slice(0, 7);
        if (month !== calendarMonth) await loadCalendar(month);
        await loadDay(isoDate);
    } catch (error) {
        showNotice(error.message);
    }
}

async function changeMonth(offset) {
    const [year, month] = calendarMonth.split("-").map(Number);
    const nextMonth = new Date(year, month - 1 + offset, 1);
    const monthValue = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`;
    try {
        await loadCalendar(monthValue);
    } catch (error) {
        showNotice(error.message);
    }
}

async function updateBlockSchedule(id, startTime) {
    try {
        const data = await requestJson(`/api/blocks/${id}/schedule`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ start_time: startTime || null })
        });
        if (selectedDate === data.date) {
            currentState = data;
            renderAll();
            if (findOverlappingBlocks(data.blocks).has(id)) {
                showNotice("Schedule updated. This block overlaps another block.");
            }
        }
    } catch (error) {
        renderBlocks();
        showNotice(error.message);
    }
}

async function saveDayTemplate() {
    const name = templateName.value.trim();
    if (!name) {
        showNotice("Enter a name for this template.");
        templateName.focus();
        return;
    }
    try {
        const result = await requestJson("/api/templates", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, date: selectedDate })
        });
        await loadTemplates();
        templateSelect.value = String(result.id);
        applyTemplateButton.disabled = false;
        deleteTemplateButton.disabled = false;
        templateName.value = "";
        showNotice(`Saved "${result.name}" with ${result.block_count} blocks.`);
    } catch (error) {
        showNotice(error.message);
    }
}

async function applyDayTemplate() {
    const templateId = Number(templateSelect.value);
    if (!templateId) return;
    try {
        const data = await requestJson(`/api/templates/${templateId}/apply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: selectedDate })
        });
        if (selectedDate === data.date) {
            currentState = data;
            renderAll();
        }
        showNotice(`Added ${data.added_blocks} blocks to this day.`);
    } catch (error) {
        showNotice(error.message);
    }
}

async function removeDayTemplate() {
    const templateId = Number(templateSelect.value);
    if (!templateId) return;
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
        showNotice("Select a saved template.");
        await loadTemplates();
        return;
    }
    if (!window.confirm(`Delete the "${template.name}" template?`)) return;
    try {
        await requestJson(`/api/templates/${templateId}`, { method: "DELETE" });
        await loadTemplates();
        showNotice(`Deleted "${template.name}".`);
    } catch (error) {
        showNotice(error.message);
    }
}

async function toggleBlock(id) {
    try {
        const data = await requestJson(`/api/blocks/${id}/toggle`, { method: "PATCH" });
        if (selectedDate === data.date) {
            currentState = data;
            const block = data.blocks.find((item) => item.id === id);
            const timer = readFocusTimer();
            if (block && block.completed && timer && timer.block_id === id) {
                stopFocusTimer();
            }
            renderAll();
        }
    } catch (error) {
        showNotice(error.message);
    }
}

async function deleteBlock(id) {
    try {
        currentState = await requestJson(`/api/blocks/${id}`, { method: "DELETE" });
        const timer = readFocusTimer();
        if (timer && timer.block_id === id) stopFocusTimer();
        renderAll();
    } catch (error) {
        showNotice(error.message);
    }
}

function updateThemeButton() {
    const isDark = document.body.dataset.theme === "dark";
    document.getElementById("themeToggle").setAttribute("aria-pressed", String(isDark));
    document.getElementById("themeToggle").setAttribute(
        "aria-label",
        isDark ? "Switch to light mode" : "Switch to dark mode"
    );
    document.getElementById("themeLabel").textContent = isDark ? "Light mode" : "Dark mode";
}

const themeToggle = document.getElementById("themeToggle");
function applyTheme(theme) {
    document.body.dataset.theme = theme;
    localStorage.setItem("pulseday-theme", theme);
    updateThemeButton();
}

themeToggle.addEventListener("click", () => {
    const nextTheme = document.body.dataset.theme === "dark" ? "light" : "dark";
    document.body.classList.add("theme-ready");
    if (document.startViewTransition) {
        document.startViewTransition(() => applyTheme(nextTheme));
    } else {
        themeToggle.disabled = true;
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
                applyTheme(nextTheme);
                themeToggle.disabled = false;
            });
        });
    }
});

datePicker.addEventListener("change", () => selectDate(datePicker.value));
document.getElementById("todayButton").addEventListener("click", () => {
    selectDate(getTodayIso());
});
document.getElementById("previousMonth").addEventListener("click", () => changeMonth(-1));
document.getElementById("nextMonth").addEventListener("click", () => changeMonth(1));
document.getElementById("saveTemplateButton").addEventListener("click", saveDayTemplate);
applyTemplateButton.addEventListener("click", applyDayTemplate);
deleteTemplateButton.addEventListener("click", removeDayTemplate);
templateSelect.addEventListener("change", () => {
    const hasSelection = Boolean(templateSelect.value);
    applyTemplateButton.disabled = !hasSelection;
    deleteTemplateButton.disabled = !hasSelection;
});
timerPauseButton.addEventListener("click", toggleFocusTimer);
timerCancelButton.addEventListener("click", stopFocusTimer);

document.querySelectorAll(".preset-btn").forEach((button) => {
    button.addEventListener("click", () => {
        blockTitle.value = button.dataset.title;
        blockCategory.value = button.dataset.category;
        blockDuration.value = button.dataset.mins;
        blockTitle.focus();
    });
});

document.querySelectorAll(".filter-btn").forEach((button) => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach((filter) => filter.classList.remove("active"));
        button.classList.add("active");
        activeFilter = button.dataset.filter;
        renderBlocks();
    });
});

blockForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.textContent = "";
    const payload = {
        block_date: datePicker.value,
        title: blockTitle.value,
        category: blockCategory.value,
        duration_mins: Number(blockDuration.value),
        start_time: blockStartTime.value || null,
        notes: blockNotes.value
    };

    try {
        currentState = await requestJson("/api/blocks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        blockTitle.value = "";
        blockNotes.value = "";
        renderAll();
    } catch (error) {
        formError.textContent = error.message;
    }
});

checkinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    checkinStatus.textContent = "";
    const payload = {
        checkin_date: datePicker.value,
        workout_done: workoutDone.checked,
        study_target_met: studyTargetMet.checked,
        on_time_sleep: onTimeSleep.checked,
        notes: checkinNotes.value
    };

    try {
        currentState = await requestJson("/api/checkin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        renderAll();
        checkinStatus.textContent = "Saved.";
    } catch (error) {
        showNotice(error.message);
    }
});

updateThemeButton();
renderAll();
updateFocusTimer();
window.setInterval(updateFocusTimer, 1000);
loadTemplates().catch((error) => showNotice(error.message));
=======
let currentState = window.INITIAL_DATA || {
    blocks: [],
    checkin: {},
    weekly: { total_blocks: 0, completed_blocks: 0, completed_mins: 0 },
    weekly_habits: { workouts: 0, study_days: 0, sleep_days: 0 }
};

let activeFilter = "All";
let selectedDate = window.INITIAL_DATE;
let calendarMonth = window.INITIAL_MONTH;
let calendarDays = window.INITIAL_CALENDAR || {};
let templates = [];
let noticeTimer;
let timerCompletionPending = false;
const FOCUS_TIMER_KEY = "pulseday-active-focus-timer";
const CATEGORY_COLORS = {
    Study: "#7557e8",
    Coding: "#4b83ef",
    Workout: "#f08c59",
    Routine: "#39a884",
    Rest: "#50b7b2",
    Others: "#d9a441"
};

const datePicker = document.getElementById("datePicker");
const blockForm = document.getElementById("blockForm");
const blockTitle = document.getElementById("blockTitle");
const blockCategory = document.getElementById("blockCategory");
const blockDuration = document.getElementById("blockDuration");
const blockStartTime = document.getElementById("blockStartTime");
const blockNotes = document.getElementById("blockNotes");
const formError = document.getElementById("formError");
const blockList = document.getElementById("blockList");
const emptyState = document.getElementById("emptyState");
const checkinForm = document.getElementById("checkinForm");
const workoutDone = document.getElementById("workoutDone");
const studyTargetMet = document.getElementById("studyTargetMet");
const onTimeSleep = document.getElementById("onTimeSleep");
const checkinNotes = document.getElementById("checkinNotes");
const checkinStatus = document.getElementById("checkinStatus");
const appNotice = document.getElementById("appNotice");
const activeTimer = document.getElementById("activeTimer");
const activeTimerTitle = document.getElementById("activeTimerTitle");
const activeTimerRemaining = document.getElementById("activeTimerRemaining");
const timerPauseButton = document.getElementById("timerPauseButton");
const timerCancelButton = document.getElementById("timerCancelButton");
const templateName = document.getElementById("templateName");
const templateSelect = document.getElementById("templateSelect");
const applyTemplateButton = document.getElementById("applyTemplateButton");
const deleteTemplateButton = document.getElementById("deleteTemplateButton");

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function dateFromIso(isoDate) {
    const [year, month, day] = isoDate.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function getTodayIso() {
    const today = new Date();
    return [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");
}

function showNotice(message) {
    appNotice.textContent = message;
    appNotice.classList.add("visible");
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => appNotice.classList.remove("visible"), 4200);
}

async function requestJson(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || "Something went wrong. Please try again.");
    }
    return data;
}

function updateSelectedDayInCalendar() {
    const blocks = currentState.blocks || [];
    const checkin = currentState.checkin || {};
    const totalMins = blocks.reduce((total, block) => total + block.duration_mins, 0);
    calendarDays[selectedDate] = {
        total_blocks: blocks.length,
        completed_blocks: blocks.filter((block) => block.completed === 1).length,
        total_mins: totalMins,
        completed_mins: blocks
            .filter((block) => block.completed === 1)
            .reduce((total, block) => total + block.duration_mins, 0),
        habits: [checkin.workout_done, checkin.study_target_met, checkin.on_time_sleep]
            .filter(Boolean).length
    };
}

function renderStats() {
    const blocks = currentState.blocks || [];
    const totalMins = blocks.reduce((acc, block) => acc + block.duration_mins, 0);
    const doneMins = blocks
        .filter((block) => block.completed === 1)
        .reduce((acc, block) => acc + block.duration_mins, 0);
    const pct = totalMins > 0 ? Math.round((doneMins / totalMins) * 100) : 0;
    document.getElementById("todayCompletion").textContent = `${pct}%`;
    document.getElementById("todayProgressBar").style.width = `${pct}%`;
    document.querySelector(".progress-track").setAttribute("aria-valuenow", String(pct));
    document.getElementById("todayMinutes").textContent = `${doneMins} of ${totalMins} min`;

    const weekly = currentState.weekly || {};
    const mins = weekly.completed_mins || 0;
    document.getElementById("weeklyMinutes").textContent =
        mins >= 60 ? `${(mins / 60).toFixed(mins % 60 ? 1 : 0)} hr` : `${mins} min`;
    document.getElementById("weeklyBlocks").textContent =
        `${weekly.completed_blocks || 0} of ${weekly.total_blocks || 0} blocks done`;

    const habits = currentState.weekly_habits || {};
    document.getElementById("weeklyHabitsSummary").textContent =
        `${habits.workouts || 0} / ${habits.study_days || 0} / ${habits.sleep_days || 0}`;
    const streak = currentState.completed_streak || 0;
    document.getElementById("completedStreak").textContent =
        `${streak} ${streak === 1 ? "day" : "days"}`;
}

function formatDuration(minutes) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    if (hours === 0) return `${minutes} min`;
    return remainingMinutes ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
}

function renderCategoryChart() {
    const completedByCategory = new Map();
    (currentState.blocks || [])
        .filter((block) => block.completed === 1)
        .forEach((block) => {
            completedByCategory.set(
                block.category,
                (completedByCategory.get(block.category) || 0) + block.duration_mins
            );
        });

    const entries = Array.from(completedByCategory.entries()).filter(([, minutes]) => minutes > 0);
    const totalMinutes = entries.reduce((total, [, minutes]) => total + minutes, 0);
    const chart = document.getElementById("categoryChart");
    const legend = document.getElementById("categoryChartLegend");
    const emptyMessage = document.getElementById("categoryChartEmpty");
    legend.innerHTML = "";
    document.getElementById("categoryChartTotal").textContent = formatDuration(totalMinutes);
    emptyMessage.hidden = entries.length > 0;

    if (totalMinutes === 0) {
        chart.style.background = "var(--chart-track)";
        chart.setAttribute("aria-label", "No completed focus time");
        return;
    }

    let startPercent = 0;
    const segments = entries.map(([category, minutes], index) => {
        const endPercent = index === entries.length - 1
            ? 100
            : startPercent + (minutes / totalMinutes) * 100;
        const segment = `${CATEGORY_COLORS[category] || "#8c8fa3"} ${startPercent}% ${endPercent}%`;
        startPercent = endPercent;

        const item = document.createElement("li");
        const swatch = document.createElement("span");
        swatch.className = "category-swatch";
        swatch.style.backgroundColor = CATEGORY_COLORS[category] || "#8c8fa3";
        swatch.setAttribute("aria-hidden", "true");

        const label = document.createElement("span");
        label.className = "category-name";
        label.textContent = category;

        const value = document.createElement("span");
        value.className = "category-value";
        const percent = Math.round((minutes / totalMinutes) * 100);
        value.textContent = `${formatDuration(minutes)} · ${percent}%`;

        item.append(swatch, label, value);
        legend.appendChild(item);
        return segment;
    });

    chart.style.background = `conic-gradient(${segments.join(", ")})`;
    chart.setAttribute(
        "aria-label",
        `Completed focus time: ${entries.map(([category, minutes]) =>
            `${category}, ${formatDuration(minutes)}`
        ).join("; ")}`
    );
}

function renderWeeklyTrend() {
    const chart = document.getElementById("weeklyTrend");
    const trend = currentState.weekly_trend || [];
    const maxMinutes = Math.max(0, ...trend.map((day) => day.completed_mins || 0));
    chart.innerHTML = "";
    chart.setAttribute(
        "aria-label",
        trend.map((day) => {
            const label = dateFromIso(day.date).toLocaleDateString(undefined, { weekday: "long" });
            return `${label}: ${day.completed_mins || 0} completed minutes`;
        }).join("; ")
    );

    trend.forEach((day) => {
        const minutes = day.completed_mins || 0;
        const column = document.createElement("div");
        column.className = "trend-column";
        column.setAttribute("aria-hidden", "true");

        const value = document.createElement("span");
        value.className = "trend-value";
        value.textContent = minutes ? String(minutes) : "";

        const track = document.createElement("span");
        track.className = "trend-bar-track";
        const bar = document.createElement("span");
        bar.className = "trend-bar";
        bar.style.height = maxMinutes && minutes
            ? `${Math.max(6, (minutes / maxMinutes) * 100)}%`
            : "0";
        track.appendChild(bar);

        const dayLabel = document.createElement("span");
        dayLabel.className = "trend-day";
        dayLabel.textContent = dateFromIso(day.date).toLocaleDateString(undefined, { weekday: "short" });

        column.append(value, track, dayLabel);
        chart.appendChild(column);
    });
}

function renderDateLabels() {
    const formatted = dateFromIso(selectedDate).toLocaleDateString(undefined, {
        weekday: "long", month: "long", day: "numeric", year: "numeric"
    });
    document.getElementById("selectedDateLabel").textContent = formatted;
    document.getElementById("agendaDate").textContent =
        dateFromIso(selectedDate).toLocaleDateString(undefined, {
            weekday: "long", month: "long", day: "numeric"
        });
    document.getElementById("agendaTitle").textContent =
        selectedDate === getTodayIso() ? "Today's plan" : "Your plan";
}

function renderCalendar() {
    const [year, month] = calendarMonth.split("-").map(Number);
    const firstOfMonth = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const mondayOffset = (firstOfMonth.getDay() + 6) % 7;
    const cellCount = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
    const grid = document.getElementById("calendarGrid");
    const todayIso = getTodayIso();

    document.getElementById("calendarMonthLabel").textContent =
        firstOfMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    grid.innerHTML = "";

    for (let index = 0; index < cellCount; index += 1) {
        const dayNumber = index - mondayOffset + 1;
        const cellDate = new Date(year, month - 1, dayNumber);
        const isoDate = [
            cellDate.getFullYear(),
            String(cellDate.getMonth() + 1).padStart(2, "0"),
            String(cellDate.getDate()).padStart(2, "0")
        ].join("-");
        const inMonth = cellDate.getMonth() === month - 1;
        const info = calendarDays[isoDate] || {};
        const hasActivity = (info.total_blocks || 0) > 0 || (info.habits || 0) > 0;
        const totalMins = info.total_mins || 0;
        const completedMins = info.completed_mins || 0;
        const progress = totalMins > 0
            ? Math.min(100, Math.round((completedMins / totalMins) * 100))
            : 0;
        const hasCompleted = completedMins > 0 || (info.habits || 0) > 0;
        const button = document.createElement("button");
        button.type = "button";
        button.className = "calendar-day";
        if (!inMonth) button.classList.add("outside-month");
        if (isoDate === todayIso) button.classList.add("is-today");
        if (isoDate === selectedDate) button.classList.add("selected");
        if (hasActivity) button.classList.add("has-activity");
        if (hasCompleted) button.classList.add("has-completed");
        button.setAttribute("aria-pressed", String(isoDate === selectedDate));
        const activityDescription = totalMins > 0
            ? `, ${completedMins} of ${totalMins} focus minutes complete (${progress}%)`
            : hasActivity ? ", habits checked in" : "";
        button.setAttribute("aria-label", `${cellDate.toLocaleDateString(undefined, {
            weekday: "long", month: "long", day: "numeric", year: "numeric"
        })}${activityDescription}`);
        button.style.setProperty("--day-progress", `${progress}%`);
        if (isoDate === selectedDate) {
            button.style.setProperty("--day-chart-inner", "var(--violet)");
        }
        button.innerHTML = `<span class="day-chart${totalMins > 0 ? " has-progress" : ""}">
                <span class="day-number">${cellDate.getDate()}</span>
            </span>
            <span class="day-indicators">${info.habits ? "<i></i>" : ""}</span>`;
        button.addEventListener("click", () => selectDate(isoDate));
        grid.appendChild(button);
    }
}

function renderCheckin() {
    const checkin = currentState.checkin || {};
    workoutDone.checked = Boolean(checkin.workout_done);
    studyTargetMet.checked = Boolean(checkin.study_target_met);
    onTimeSleep.checked = Boolean(checkin.on_time_sleep);
    checkinNotes.value = checkin.notes || "";
}

function timeToMinutes(time) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function formatTimeLabel(minutes) {
    const time = new Date(2000, 0, minutes === 24 * 60 ? 2 : 1, Math.floor(minutes / 60) % 24, minutes % 60);
    return time.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function findOverlappingBlocks(blocks) {
    const scheduled = blocks.filter((block) => block.start_time);
    const overlaps = new Set();
    for (let first = 0; first < scheduled.length; first += 1) {
        const firstStart = timeToMinutes(scheduled[first].start_time);
        const firstEnd = firstStart + scheduled[first].duration_mins;
        for (let second = first + 1; second < scheduled.length; second += 1) {
            const secondStart = timeToMinutes(scheduled[second].start_time);
            const secondEnd = secondStart + scheduled[second].duration_mins;
            if (firstStart < secondEnd && secondStart < firstEnd) {
                overlaps.add(scheduled[first].id);
                overlaps.add(scheduled[second].id);
            }
        }
    }
    return overlaps;
}

function readFocusTimer() {
    const stored = localStorage.getItem(FOCUS_TIMER_KEY);
    if (!stored) return null;

    let timer;
    try {
        timer = JSON.parse(stored);
    } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        localStorage.removeItem(FOCUS_TIMER_KEY);
        showNotice("Saved focus timer data was invalid and has been cleared.");
        return null;
    }

    const validTimer = timer
        && Number.isInteger(timer.block_id)
        && typeof timer.date === "string"
        && typeof timer.title === "string"
        && Number.isFinite(timer.remaining_ms)
        && timer.remaining_ms >= 0
        && typeof timer.paused === "boolean"
        && (timer.paused || Number.isFinite(timer.deadline_ms));
    if (!validTimer) {
        localStorage.removeItem(FOCUS_TIMER_KEY);
        showNotice("Saved focus timer data was invalid and has been cleared.");
        return null;
    }
    return timer;
}

function getTimerRemainingMs(timer) {
    return timer.paused ? timer.remaining_ms : Math.max(0, timer.deadline_ms - Date.now());
}

function formatTimerTime(milliseconds) {
    const totalSeconds = Math.ceil(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function renderActiveTimer(timer = readFocusTimer()) {
    if (!timer) {
        activeTimer.hidden = true;
        return;
    }
    activeTimer.hidden = false;
    activeTimerTitle.textContent = timer.title;
    activeTimerRemaining.textContent = formatTimerTime(getTimerRemainingMs(timer));
    timerPauseButton.textContent = timer.paused ? "Resume" : "Pause";
    timerPauseButton.setAttribute(
        "aria-label",
        timer.paused ? "Resume focus timer" : "Pause focus timer"
    );
}

function startFocusTimer(block) {
    if (block.completed) return;
    const existingTimer = readFocusTimer();
    if (existingTimer) {
        showNotice(existingTimer.block_id === block.id
            ? "This focus timer is already active."
            : "Stop the active timer before starting another block.");
        return;
    }

    const durationMs = block.duration_mins * 60 * 1000;
    localStorage.setItem(FOCUS_TIMER_KEY, JSON.stringify({
        block_id: block.id,
        date: selectedDate,
        title: block.title,
        remaining_ms: durationMs,
        deadline_ms: Date.now() + durationMs,
        paused: false
    }));
    renderActiveTimer();
    renderBlocks();
}

function toggleFocusTimer() {
    const timer = readFocusTimer();
    if (!timer) return;
    if (timer.paused) {
        timer.deadline_ms = Date.now() + timer.remaining_ms;
        timer.paused = false;
    } else {
        timer.remaining_ms = getTimerRemainingMs(timer);
        timer.paused = true;
    }
    localStorage.setItem(FOCUS_TIMER_KEY, JSON.stringify(timer));
    renderActiveTimer(timer);
}

function stopFocusTimer() {
    localStorage.removeItem(FOCUS_TIMER_KEY);
    renderActiveTimer(null);
    renderBlocks();
}

async function completeFocusTimer(timer) {
    if (timerCompletionPending) return;
    timerCompletionPending = true;
    localStorage.removeItem(FOCUS_TIMER_KEY);
    renderActiveTimer(null);
    renderBlocks();
    try {
        const data = await requestJson(`/api/blocks/${timer.block_id}/complete`, { method: "PATCH" });
        if (selectedDate === data.date) {
            currentState = data;
            renderAll();
        }
        showNotice(`Focus block complete: ${timer.title}`);
    } catch (error) {
        showNotice(error.message);
    } finally {
        timerCompletionPending = false;
    }
}

function updateFocusTimer() {
    const timer = readFocusTimer();
    if (!timer) {
        renderActiveTimer(null);
        return;
    }
    if (!timer.paused && getTimerRemainingMs(timer) === 0) {
        completeFocusTimer(timer);
        return;
    }
    renderActiveTimer(timer);
}

function renderBlocks() {
    const allBlocks = currentState.blocks || [];
    const blocks = allBlocks.filter((block) =>
        activeFilter === "All" || block.category === activeFilter
    ).sort((first, second) => {
        if (first.start_time && second.start_time) {
            return first.start_time.localeCompare(second.start_time) || first.id - second.id;
        }
        if (first.start_time) return -1;
        if (second.start_time) return 1;
        return first.id - second.id;
    });
    const overlappingIds = findOverlappingBlocks(allBlocks);
    const timer = readFocusTimer();
    blockList.innerHTML = "";
    emptyState.hidden = blocks.length > 0;
    document.getElementById("agendaCount").textContent =
        `${allBlocks.length} ${allBlocks.length === 1 ? "block" : "blocks"}`;

    blocks.forEach((block) => {
        const item = document.createElement("li");
        item.className = `block-item${block.completed ? " done" : ""}`;
        const noteHtml = block.notes ? ` · ${escapeHtml(block.notes)}` : "";
        const timerIsForBlock = timer && timer.block_id === block.id;
        const endTime = block.start_time
            ? formatTimeLabel(timeToMinutes(block.start_time) + block.duration_mins)
            : "";
        const scheduleLabel = block.start_time
            ? `${formatTimeLabel(timeToMinutes(block.start_time))}–${endTime}`
            : "Unscheduled";
        item.innerHTML = `
            <div class="block-main">
                <input type="checkbox" ${block.completed ? "checked" : ""} aria-label="Mark ${escapeHtml(block.title)} complete">
                <div>
                    <div class="block-time">${scheduleLabel}${overlappingIds.has(block.id) ? '<span class="overlap-warning">Overlap</span>' : ""}</div>
                    <div class="block-title">${escapeHtml(block.title)}</div>
                    <div class="block-meta"><span class="badge">${escapeHtml(block.category)}</span>${block.duration_mins} min${noteHtml}</div>
                </div>
            </div>
            <div class="block-actions">
                <label class="block-time-edit">
                    <span class="visually-hidden">Start time for ${escapeHtml(block.title)}</span>
                    <input type="time" value="${escapeHtml(block.start_time || "")}" aria-label="Start time for ${escapeHtml(block.title)}">
                </label>
                <button type="button" class="focus-btn" aria-label="${timerIsForBlock ? "Focus timer active for" : "Start focus timer for"} ${escapeHtml(block.title)}" ${block.completed || timerIsForBlock ? "disabled" : ""}>${timerIsForBlock ? (timer.paused ? "Paused" : "Focusing") : "Start focus"}</button>
                <button type="button" class="delete-btn" aria-label="Delete ${escapeHtml(block.title)}">Remove</button>
            </div>
        `;
        item.querySelector('input[type="checkbox"]').addEventListener("change", () => toggleBlock(block.id));
        item.querySelector('input[type="time"]').addEventListener(
            "change",
            (event) => updateBlockSchedule(block.id, event.currentTarget.value)
        );
        item.querySelector(".focus-btn").addEventListener("click", () => startFocusTimer(block));
        item.querySelector(".delete-btn").addEventListener("click", () => deleteBlock(block.id));
        blockList.appendChild(item);
    });
}

function renderAll() {
    updateSelectedDayInCalendar();
    renderStats();
    renderCategoryChart();
    renderWeeklyTrend();
    renderDateLabels();
    renderCalendar();
    renderCheckin();
    renderBlocks();
    renderActiveTimer();
}

async function loadDay(isoDate) {
    const data = await requestJson(`/api/day?date=${encodeURIComponent(isoDate)}`);
    selectedDate = isoDate;
    datePicker.value = isoDate;
    currentState = data;
    checkinStatus.textContent = "";
    renderAll();
}

async function loadCalendar(month) {
    const data = await requestJson(`/api/calendar?month=${encodeURIComponent(month)}`);
    calendarMonth = data.month;
    calendarDays = data.days;
    renderCalendar();
}

async function loadTemplates() {
    const data = await requestJson("/api/templates");
    templates = data.templates;
    templateSelect.innerHTML = "";
    if (templates.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No saved plans yet";
        templateSelect.appendChild(option);
    } else {
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Choose a saved plan";
        templateSelect.appendChild(placeholder);
        templates.forEach((template) => {
            const option = document.createElement("option");
            option.value = String(template.id);
            option.textContent = `${template.name} (${template.block_count})`;
            templateSelect.appendChild(option);
        });
    }
    applyTemplateButton.disabled = true;
    deleteTemplateButton.disabled = true;
}

async function selectDate(isoDate) {
    try {
        const month = isoDate.slice(0, 7);
        if (month !== calendarMonth) await loadCalendar(month);
        await loadDay(isoDate);
    } catch (error) {
        showNotice(error.message);
    }
}

async function changeMonth(offset) {
    const [year, month] = calendarMonth.split("-").map(Number);
    const nextMonth = new Date(year, month - 1 + offset, 1);
    const monthValue = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`;
    try {
        await loadCalendar(monthValue);
    } catch (error) {
        showNotice(error.message);
    }
}

async function updateBlockSchedule(id, startTime) {
    try {
        const data = await requestJson(`/api/blocks/${id}/schedule`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ start_time: startTime || null })
        });
        if (selectedDate === data.date) {
            currentState = data;
            renderAll();
            if (findOverlappingBlocks(data.blocks).has(id)) {
                showNotice("Schedule updated. This block overlaps another block.");
            }
        }
    } catch (error) {
        renderBlocks();
        showNotice(error.message);
    }
}

async function saveDayTemplate() {
    const name = templateName.value.trim();
    if (!name) {
        showNotice("Enter a name for this template.");
        templateName.focus();
        return;
    }
    try {
        const result = await requestJson("/api/templates", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, date: selectedDate })
        });
        await loadTemplates();
        templateSelect.value = String(result.id);
        applyTemplateButton.disabled = false;
        deleteTemplateButton.disabled = false;
        templateName.value = "";
        showNotice(`Saved "${result.name}" with ${result.block_count} blocks.`);
    } catch (error) {
        showNotice(error.message);
    }
}

async function applyDayTemplate() {
    const templateId = Number(templateSelect.value);
    if (!templateId) return;
    try {
        const data = await requestJson(`/api/templates/${templateId}/apply`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ date: selectedDate })
        });
        if (selectedDate === data.date) {
            currentState = data;
            renderAll();
        }
        showNotice(`Added ${data.added_blocks} blocks to this day.`);
    } catch (error) {
        showNotice(error.message);
    }
}

async function removeDayTemplate() {
    const templateId = Number(templateSelect.value);
    if (!templateId) return;
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
        showNotice("Select a saved template.");
        await loadTemplates();
        return;
    }
    if (!window.confirm(`Delete the "${template.name}" template?`)) return;
    try {
        await requestJson(`/api/templates/${templateId}`, { method: "DELETE" });
        await loadTemplates();
        showNotice(`Deleted "${template.name}".`);
    } catch (error) {
        showNotice(error.message);
    }
}

async function toggleBlock(id) {
    try {
        const data = await requestJson(`/api/blocks/${id}/toggle`, { method: "PATCH" });
        if (selectedDate === data.date) {
            currentState = data;
            const block = data.blocks.find((item) => item.id === id);
            const timer = readFocusTimer();
            if (block && block.completed && timer && timer.block_id === id) {
                stopFocusTimer();
            }
            renderAll();
        }
    } catch (error) {
        showNotice(error.message);
    }
}

async function deleteBlock(id) {
    try {
        currentState = await requestJson(`/api/blocks/${id}`, { method: "DELETE" });
        const timer = readFocusTimer();
        if (timer && timer.block_id === id) stopFocusTimer();
        renderAll();
    } catch (error) {
        showNotice(error.message);
    }
}

function updateThemeButton() {
    const isDark = document.body.dataset.theme === "dark";
    document.getElementById("themeToggle").setAttribute("aria-pressed", String(isDark));
    document.getElementById("themeToggle").setAttribute(
        "aria-label",
        isDark ? "Switch to light mode" : "Switch to dark mode"
    );
    document.getElementById("themeLabel").textContent = isDark ? "Light mode" : "Dark mode";
}

const themeToggle = document.getElementById("themeToggle");
function applyTheme(theme) {
    document.body.dataset.theme = theme;
    localStorage.setItem("pulseday-theme", theme);
    updateThemeButton();
}

themeToggle.addEventListener("click", () => {
    const nextTheme = document.body.dataset.theme === "dark" ? "light" : "dark";
    document.body.classList.add("theme-ready");
    if (document.startViewTransition) {
        document.startViewTransition(() => applyTheme(nextTheme));
    } else {
        themeToggle.disabled = true;
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
                applyTheme(nextTheme);
                themeToggle.disabled = false;
            });
        });
    }
});

datePicker.addEventListener("change", () => selectDate(datePicker.value));
document.getElementById("todayButton").addEventListener("click", () => {
    selectDate(getTodayIso());
});
document.getElementById("previousMonth").addEventListener("click", () => changeMonth(-1));
document.getElementById("nextMonth").addEventListener("click", () => changeMonth(1));
document.getElementById("saveTemplateButton").addEventListener("click", saveDayTemplate);
applyTemplateButton.addEventListener("click", applyDayTemplate);
deleteTemplateButton.addEventListener("click", removeDayTemplate);
templateSelect.addEventListener("change", () => {
    const hasSelection = Boolean(templateSelect.value);
    applyTemplateButton.disabled = !hasSelection;
    deleteTemplateButton.disabled = !hasSelection;
});
timerPauseButton.addEventListener("click", toggleFocusTimer);
timerCancelButton.addEventListener("click", stopFocusTimer);

document.querySelectorAll(".preset-btn").forEach((button) => {
    button.addEventListener("click", () => {
        blockTitle.value = button.dataset.title;
        blockCategory.value = button.dataset.category;
        blockDuration.value = button.dataset.mins;
        blockTitle.focus();
    });
});

document.querySelectorAll(".filter-btn").forEach((button) => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".filter-btn").forEach((filter) => filter.classList.remove("active"));
        button.classList.add("active");
        activeFilter = button.dataset.filter;
        renderBlocks();
    });
});

blockForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    formError.textContent = "";
    const payload = {
        block_date: datePicker.value,
        title: blockTitle.value,
        category: blockCategory.value,
        duration_mins: Number(blockDuration.value),
        start_time: blockStartTime.value || null,
        notes: blockNotes.value
    };

    try {
        currentState = await requestJson("/api/blocks", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        blockTitle.value = "";
        blockNotes.value = "";
        renderAll();
    } catch (error) {
        formError.textContent = error.message;
    }
});

checkinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    checkinStatus.textContent = "";
    const payload = {
        checkin_date: datePicker.value,
        workout_done: workoutDone.checked,
        study_target_met: studyTargetMet.checked,
        on_time_sleep: onTimeSleep.checked,
        notes: checkinNotes.value
    };

    try {
        currentState = await requestJson("/api/checkin", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });
        renderAll();
        checkinStatus.textContent = "Saved.";
    } catch (error) {
        showNotice(error.message);
    }
});

updateThemeButton();
renderAll();
updateFocusTimer();
window.setInterval(updateFocusTimer, 1000);
loadTemplates().catch((error) => showNotice(error.message));
>>>>>>> d088b69344fe3bac4f770caead3fc3a7178d25c1
