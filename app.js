const STORAGE_KEY = 'habit-tracker';
const LONG_PRESS_MS = 500;
const BACKUP_EVERY_DAYS = 7;
// Names from Bootstrap Icons.
const ICONS = {
  book: 'Books', 'lightning-charge': 'Workout', 'person-walking': 'Walking', bicycle: 'Cycling',
  'heart-pulse': 'Health', flower1: 'Meditation', droplet: 'Water', 'egg-fried': 'Food',
  'cup-hot': 'Hot drink', 'moon-stars': 'Sleep', laptop: 'Computer', 'code-slash': 'Coding',
  pencil: 'Writing', 'music-note-beamed': 'Music', house: 'Home', 'piggy-bank': 'Saving',
  people: 'People', star: 'Star',
};
// Habits and backups made before the icons changed hold an emoji.
const OLD_ICONS = {
  '📚': 'book', '🏋️': 'lightning-charge', '🏃': 'person-walking', '🧘': 'flower1',
  '💧': 'droplet', '🥗': 'egg-fried', '😴': 'moon-stars', '💻': 'laptop',
  '✍️': 'pencil', '🎸': 'music-note-beamed', '🧹': 'house', '⭐': 'star',
};
const MILESTONES = [7, 30, 50, 100, 200, 365, 500, 1000];
const LONG_TIMER_MINUTES = 180;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const $ = (id) => document.getElementById(id);
const form = $('form');
const dialog = new bootstrap.Modal($('dialog'));
const details = new bootstrap.Modal($('details'));

// ---- Storage ----

/**
 * habits: [...]
 * days: { habitId: { date: number | 'rest' } }
 * notes: { habitId: { date: text } }
 * timer: { id, start } while one is running, start in milliseconds
 * backedUp: date of the last backup
 */
let state = load();
let today = Rules.today();
let viewing = today;
let view = 'today';
let editing = null;
let openId = null;

function load() {
  return tidy(JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? { habits: [], days: {} });
}

function tidy({ habits, days, notes, timer, backedUp }) {
  const icon = (name) => OLD_ICONS[name] ?? (Object.hasOwn(ICONS, name) ? name : 'star');
  return {
    habits: habits.map((habit) => ({ ...habit, icon: icon(habit.icon) })),
    days,
    notes: notes ?? {},
    timer: timer ?? null,
    backedUp: backedUp ?? null,
  };
}

function save() {
  const timed = state.timer && habitById(state.timer.id);
  if (!timed || !Rules.isTimed(timed)) state.timer = null;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function toast(text) {
  $('toast').firstElementChild.textContent = text;
  bootstrap.Toast.getOrCreateInstance($('toast')).show();
}

// ---- Drawing ----

const rows = new Map();
const dayOf = (id) => state.days[id]?.[viewing];
const habitById = (id) => state.habits.find((h) => h.id === id);

function formatDate(date, options) {
  return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

function render() {
  today = Rules.today();
  $('today-view').hidden = view !== 'today';
  $('habits-view').hidden = view !== 'habits';
  for (const tab of document.querySelectorAll('[data-view]')) {
    if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  renderHero();
  renderWeek();
  renderList();
  renderHabits();
  renderBackup();
  if (openId) renderDetails();
}

function renderHero() {
  const { due, asked, done } = Rules.progress(state.habits, state.days, viewing);
  const left = asked.length - done.length;
  $('heading').textContent =
    viewing === today ? 'Today'
    : viewing === Rules.addDays(today, -1) ? 'Yesterday'
    : formatDate(viewing, { weekday: 'long' });
  $('date').textContent = formatDate(viewing, { weekday: 'short', day: 'numeric', month: 'long' });
  $('summary').textContent =
    !state.habits.length ? 'No habits yet'
    : !due.length ? 'Nothing due'
    : !asked.length ? 'Resting'
    : !left ? 'All done'
    : viewing === today ? `${left} to go`
    : `${done.length} of ${asked.length} done`;
  $('ring').style.strokeDasharray = `${asked.length ? (100 * done.length) / asked.length : 0} 100`;
  // A zero-length dash would still draw its round cap.
  $('ring').style.opacity = done.length ? 1 : 0;
  $('ring-text').textContent = asked.length ? `${done.length}/${asked.length}` : '–';
}

function renderWeek() {
  const monday = Rules.addDays(viewing, -Rules.weekday(viewing));
  $('next').disabled = Rules.addDays(monday, 7) > today;
  const days = WEEKDAYS.map((label, i) => {
    const date = Rules.addDays(monday, i);
    const { asked, done } = Rules.progress(state.habits, state.days, date);
    const complete = asked.length > 0 && done.length === asked.length;
    const button = document.createElement('button');
    button.type = 'button';
    button.disabled = date > today;
    button.className = complete ? 'complete' : done.length ? 'some' : '';
    button.ariaLabel =
      formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' }) +
      (date > today ? '' : `, ${done.length} of ${asked.length} done`);
    if (date === viewing) button.setAttribute('aria-current', 'date');
    const number = document.createElement('span');
    number.textContent = Number(date.slice(8));
    button.append(label[0], number);
    button.addEventListener('click', () => show(date));
    return button;
  });
  // Redrawing drops focus, so give it back to the same place.
  const focused = [...$('week').children].indexOf(document.activeElement);
  $('week').replaceChildren(...days);
  if (focused >= 0) days[focused].focus();
}

function renderList() {
  const { due } = Rules.progress(state.habits, state.days, viewing);
  const list = $('list');
  const wanted = due.map((habit) => rowFor(habit.id));
  // Leave the rows in place when they haven't changed, so focus isn't lost.
  if (wanted.length !== list.children.length || wanted.some((row, i) => row !== list.children[i])) {
    list.replaceChildren(...wanted);
  }
  due.forEach(updateRow);
  $('hint').hidden = !due.length;
  $('empty').hidden = due.length > 0;
  $('first').hidden = state.habits.length > 0;
  $('empty-text').textContent = state.habits.length
    ? 'Nothing is due on this day.'
    : 'Pick one small thing to do every day. It will show up here.';
}

function scheduleText(habit) {
  if (habit.schedule === 'weekly') return habit.times === 1 ? 'Once a week' : `${habit.times} times a week`;
  if (habit.schedule === 'weekdays' && habit.weekdays.length < 7) {
    return habit.weekdays.map((i) => WEEKDAYS[i]).join(', ');
  }
  return 'Every day';
}

function renderHabits() {
  $('count').textContent = state.habits.length ? 'Tap one for its history' : 'None yet';
  $('all').replaceChildren(
    ...state.habits.map((habit) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'list-group-item list-group-item-action';
      item.append(
        Object.assign(document.createElement('i'), {
          className: `badge-icon bi bi-${habit.icon}`, ariaHidden: 'true',
        }),
        Object.assign(document.createElement('span'), { className: 'name', textContent: habit.name }),
        Object.assign(document.createElement('span'), {
          className: 'detail',
          textContent: (Rules.isPaused(habit, today) ? 'Paused, ' : '') + scheduleText(habit) + (habit.target ? `, ${habit.target} ${habit.unit}` : ''),
        }),
      );
      item.addEventListener('click', () => openDetails(habit.id));
      return item;
    }),
  );
}

function renderBackup() {
  const firstStart = state.habits.map((h) => h.start).sort()[0];
  const since = Rules.daysBetween(state.backedUp ?? firstStart ?? today, today);
  $('reminder').hidden = since < BACKUP_EVERY_DAYS;
  $('reminder-text').textContent = state.backedUp
    ? `Your last backup was ${since} days ago.`
    : 'You haven’t saved a backup yet.';
  $('backup-note').textContent = state.backedUp
    ? `Last backup: ${formatDate(state.backedUp, { day: 'numeric', month: 'long', year: 'numeric' })}`
    : 'No backup saved yet.';
}

// ---- Marking a habit ----

function setDay(id, value) {
  const days = (state.days[id] ??= {});
  const before = Rules.streaks(habitById(id), days, today).current;
  if (value) days[viewing] = value;
  else delete days[viewing];
  save();

  const habit = habitById(id);
  const streak = Rules.streaks(habit, days, today).current;
  if (streak > before && MILESTONES.includes(streak)) {
    toast(`${habit.name}: ${streak} ${habit.schedule === 'weekly' ? 'weeks' : 'days'} in a row!`);
  }
}

function rowFor(id) {
  if (rows.has(id)) return rows.get(id);
  const row = $('row').content.firstElementChild.cloneNode(true);
  const bar = row.querySelector('.bar');
  const toggleRest = () => setDay(id, dayOf(id) === 'rest' ? 0 : 'rest');
  const change = (direction) => {
    const { target } = habitById(id);
    const value = (Number(dayOf(id)) || 0) + direction * Rules.step(target);
    setDay(id, Math.min(100_000, Math.max(0, value)));
  };

  let timer;
  let longPressed = false;
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const longPress = () => {
    stop();
    longPressed = true;
    navigator.vibrate?.(30);
    toggleRest();
  };
  bar.addEventListener('pointerdown', (event) => {
    longPressed = false;
    if (event.button === 0) timer = setTimeout(longPress, LONG_PRESS_MS);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
    bar.addEventListener(type, stop);
  }
  // A long press is followed by a click, which on touch can come late. It is
  // ignored until the next press or key.
  bar.addEventListener('keydown', () => (longPressed = false));
  bar.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (timer !== undefined) longPress();
    else if (!longPressed) toggleRest();
  });
  bar.addEventListener('click', () => {
    if (longPressed) return;
    const habit = habitById(id);
    setDay(id, Rules.isDone(habit, dayOf(id)) ? 0 : (habit.target ?? 1));
  });
  row.querySelector('.minus').addEventListener('click', () => change(-1));
  row.querySelector('.plus').addEventListener('click', () => change(1));
  row.querySelector('.timer').addEventListener('click', () => toggleTimer(id));
  row.querySelector('.more').addEventListener('click', () => openDetails(id));
  rows.set(id, row);
  return row;
}

function updateRow(habit) {
  const row = rowFor(habit.id);
  const day = dayOf(habit.id);
  const value = Number(day) || 0;
  const done = Rules.isDone(habit, day);
  const resting = day === 'rest';
  const streak = Rules.streaks(habit, state.days[habit.id] ?? {}, today).current;
  const running = viewing === today && state.timer?.id === habit.id;
  const find = (selector) => row.querySelector(selector);

  row.classList.toggle('done', done);
  row.classList.toggle('rest', resting);
  find('.bar').setAttribute('aria-pressed', done);
  find('.fill').style.transform = `scaleX(${Math.min(1, value / (habit.target ?? 1))})`;
  find('.badge-icon').className = `badge-icon bi bi-${resting ? 'cup-hot' : habit.icon}`;
  find('.name').textContent = habit.name;
  find('.detail').textContent =
    resting ? 'Rest day'
    : habit.schedule === 'weekly'
      ? `${Rules.week(habit, state.days[habit.id] ?? {}, viewing).done} of ${habit.times} this week`
      : scheduleText(habit);
  if (state.notes[habit.id]?.[viewing]) find('.detail').textContent += ', has a note';
  find('.streak').hidden = !streak;
  find('.streak').title = `${streak}-${habit.schedule === 'weekly' ? 'week' : 'day'} streak`;
  find('.number').textContent = streak;
  find('.steps').hidden = habit.target == null || resting;
  find('.amount').textContent = running
    ? `${clock(Date.now() - state.timer.start)} running`
    : `${value} / ${habit.target} ${habit.unit ?? ''}`;
  find('.timer').hidden = !Rules.isTimed(habit) || viewing !== today;
  find('.timer').ariaLabel = `${running ? 'Stop' : 'Start'} timer for ${habit.name}`;
  find('.timer i').className = `bi bi-${running ? 'stop-fill' : 'play-fill'}`;
  find('.more').ariaLabel = `History and notes for ${habit.name}`;
  find('.minus').disabled = value === 0;
  find('.minus').ariaLabel = `Less ${habit.name}`;
  find('.plus').ariaLabel = `More ${habit.name}`;
}

// ---- Timer ----

// Only the start time is kept, so it goes on counting with the page closed.

function clock(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const two = (n) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const rest = `${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
  return hours ? `${hours}:${rest}` : rest;
}

function toggleTimer(id) {
  const wasRunning = state.timer?.id === id;
  if (state.timer) stopTimer();
  if (!wasRunning) state.timer = { id, start: Date.now() };
  save();
}

function stopTimer() {
  const { id, start } = state.timer;
  const habit = habitById(id);
  const minutes = Math.round((Date.now() - start) / 60_000);
  state.timer = null;
  if (minutes < 1) {
    toast('Under a minute, so nothing was added');
    return;
  }
  if (
    minutes > LONG_TIMER_MINUTES &&
    !confirm(`The ${habit.name} timer ran for ${clock(Date.now() - start)}. Add all of it? Cancel adds nothing.`)
  ) {
    return;
  }
  // The minutes belong to the day the timer was started.
  const date = Rules.today(new Date(start));
  const days = (state.days[id] ??= {});
  days[date] = Math.min(100_000, (Number(days[date]) || 0) + minutes);
  toast(`Added ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} to ${habit.name}`);
}

setInterval(() => {
  if (!state.timer || document.hidden) return;
  const habit = habitById(state.timer.id);
  if (rows.has(habit.id) && viewing === today) updateRow(habit);
}, 1000);

// ---- History and notes ----

function openDetails(id) {
  openId = id;
  renderDetails();
  $('note').value = state.notes[id]?.[viewing] ?? '';
  details.show();
}

$('details').addEventListener('shown.bs.modal', () => {
  const scroller = $('heatmap').parentElement;
  scroller.scrollLeft = scroller.scrollWidth;
});
$('details').addEventListener('hidden.bs.modal', () => (openId = null));

function renderDetails() {
  const habit = habitById(openId);
  if (!habit) {
    details.hide();
    return;
  }
  const days = state.days[habit.id] ?? {};
  const { current, best } = Rules.streaks(habit, days, today);
  const month = Rules.completion(habit, days, today);
  const total = Object.values(days).filter((day) => Rules.isDone(habit, day)).length;
  const unit = (n) => `${n} ${habit.schedule === 'weekly' ? 'week' : 'day'}${n === 1 ? '' : 's'}`;
  const paused = Rules.isPaused(habit, today);
  const index = state.habits.indexOf(habit);

  $('details-title').textContent = habit.name;
  $('stat-current').textContent = unit(current);
  $('stat-best').textContent = unit(best);
  $('stat-month').textContent = month === null ? '–' : `${month}%`;
  $('stat-total').textContent = total;
  renderHeatmap(habit, days);

  $('note-label').textContent = `Note for ${formatDate(viewing, { weekday: 'short', day: 'numeric', month: 'long' })}`;
  const others = Object.entries(state.notes[habit.id] ?? {}).filter(([date]) => date !== viewing);
  $('notes').replaceChildren(
    ...others.sort().reverse().map(([date, text]) => {
      const item = document.createElement('li');
      const when = document.createElement('strong');
      when.textContent = formatDate(date, { day: 'numeric', month: 'short', year: 'numeric' });
      item.append(when, ` ${text}`);
      return item;
    }),
  );

  $('up').disabled = index === 0;
  $('down').disabled = index === state.habits.length - 1;
  $('pause').textContent = paused ? 'Resume habit' : 'Pause habit, keeping its streak';
}

function renderHeatmap(habit, days) {
  const first = Rules.addDays(today, -364 - Rules.weekday(Rules.addDays(today, -364)));
  const cells = [];
  let done = 0;
  for (let i = 0, date = first; date <= today; i++, date = Rules.addDays(date, 1)) {
    const column = Math.floor(i / 7) + 1;
    if (date.endsWith('-01')) {
      const month = document.createElement('span');
      month.className = 'month';
      month.style.gridArea = `1 / ${column} / auto / span 4`;
      month.textContent = formatDate(date, { month: 'short' });
      cells.push(month);
    }
    const cell = document.createElement('i');
    cell.style.gridArea = `${(i % 7) + 2} / ${column}`;
    if (Rules.isDone(habit, days[date])) {
      cell.className = 'done';
      done++;
    } else if (days[date]) {
      cell.className = days[date] === 'rest' ? 'rest' : 'some';
    }
    cells.push(cell);
  }
  $('heatmap').replaceChildren(...cells);
  $('heatmap').ariaLabel = `Done on ${done} days in the past year`;
}

$('note').addEventListener('input', () => {
  const notes = (state.notes[openId] ??= {});
  const text = $('note').value.trim();
  if (text) notes[viewing] = text;
  else delete notes[viewing];
  save();
});

function move(by) {
  const from = state.habits.findIndex((h) => h.id === openId);
  const [habit] = state.habits.splice(from, 1);
  state.habits.splice(from + by, 0, habit);
  save();
}
$('up').addEventListener('click', () => move(-1));
$('down').addEventListener('click', () => move(1));

$('pause').addEventListener('click', () => {
  const habit = habitById(openId);
  const paused = Rules.isPaused(habit, today);
  if (!paused && state.timer?.id === habit.id) stopTimer();
  habit.pauses = paused
    ? habit.pauses.map((p) => (p.to ? p : { ...p, to: today })).filter((p) => p.from !== p.to)
    : [...(habit.pauses ?? []), { from: today }];
  save();
  toast(paused ? 'Habit resumed' : 'Habit paused');
});

$('edit').addEventListener('click', () => {
  const habit = habitById(openId);
  // Bootstrap shows one modal at a time.
  $('details').addEventListener('hidden.bs.modal', () => openForm(habit), { once: true });
  details.hide();
});

// A web page can't ring while it's closed, so the calendar does the reminding.
$('calendar').addEventListener('click', () => {
  const time = $('reminder-time');
  if (!time.reportValidity()) return;
  const habit = habitById(openId);
  const codes = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
  const wanted = habit.schedule === 'weekdays' ? habit.weekdays : [0, 1, 2, 3, 4, 5, 6];
  let date = today;
  while (!wanted.includes(Rules.weekday(date))) date = Rules.addDays(date, 1);
  const start = new Date(`${date}T${time.value}`);
  const stamp = (at) => `${Rules.today(at)}T${at.toTimeString().slice(0, 8)}`.replace(/[-:]/g, '');
  const link = new URL('https://calendar.google.com/calendar/render');
  link.search = new URLSearchParams({
    action: 'TEMPLATE',
    text: habit.name,
    dates: `${stamp(start)}/${stamp(new Date(start.getTime() + 15 * 60_000))}`,
    ctz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    recur: `RRULE:FREQ=WEEKLY;BYDAY=${wanted.map((i) => codes[i]).join(',')}`,
  });
  window.open(link, '_blank', 'noopener');
});

// ---- Add and edit ----

function addChoice(parent, type, name, value, label, icon) {
  const id = `${name}-${value}`;
  const input = Object.assign(document.createElement('input'), {
    type, name, value, id, className: 'btn-check', autocomplete: 'off',
  });
  const face = Object.assign(document.createElement('label'), {
    htmlFor: id, className: 'btn btn-outline-primary',
  });
  if (icon) {
    input.ariaLabel = label;
    face.append(Object.assign(document.createElement('i'), { className: `bi bi-${icon}`, ariaHidden: 'true' }));
  } else {
    face.textContent = label;
  }
  $(parent).append(input, face);
}

Object.entries(ICONS).forEach(([icon, label]) => addChoice('icons', 'radio', 'icon', icon, label, icon));
addChoice('kinds', 'radio', 'kind', 'check', 'Done or not');
addChoice('kinds', 'radio', 'kind', 'count', 'Count to a target');
addChoice('schedules', 'radio', 'schedule', 'daily', 'Every day');
addChoice('schedules', 'radio', 'schedule', 'weekdays', 'Chosen days');
addChoice('schedules', 'radio', 'schedule', 'weekly', 'Times a week');
WEEKDAYS.forEach((label, i) => addChoice('weekdays', 'checkbox', 'weekdays', i, label));

/** Hides the parts the chosen options don't use; disabled fields aren't validated. */
function showRelevantFields() {
  for (const part of form.querySelectorAll('[data-when]')) {
    const [name, value] = part.dataset.when.split('=');
    part.hidden = form.elements[name].value !== value;
    part.querySelectorAll('input').forEach((input) => (input.disabled = part.hidden));
  }
  const boxes = [...form.elements.weekdays];
  const none = !boxes[0].disabled && !boxes.some((box) => box.checked);
  boxes[0].setCustomValidity(none ? 'Choose at least one day.' : '');
}

function openForm(habit) {
  editing = habit ?? null;
  const fields = form.elements;
  $('dialog-title').textContent = habit ? 'Edit habit' : 'Add habit';
  $('delete').hidden = !habit;
  fields.name.value = habit?.name ?? '';
  fields.icon.value = habit?.icon ?? Object.keys(ICONS)[0];
  fields.kind.value = habit?.target != null ? 'count' : 'check';
  fields.target.value = habit?.target ?? 30;
  fields.unit.value = habit?.unit ?? 'minutes';
  fields.schedule.value = habit?.schedule ?? 'daily';
  fields.times.value = habit?.times ?? 3;
  fields.start.value = habit?.start ?? today;
  fields.start.max = today;
  const chosen = habit?.weekdays ?? [0, 1, 2, 3, 4, 5, 6];
  fields.weekdays.forEach((box) => (box.checked = chosen.includes(Number(box.value))));
  showRelevantFields();
  dialog.show();
}

form.addEventListener('change', showRelevantFields);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const habit = {
    id: editing?.id ?? crypto.randomUUID(),
    name: data.get('name').trim(),
    icon: data.get('icon'),
    schedule: data.get('schedule'),
    start: data.get('start'),
  };
  if (data.get('kind') === 'count') {
    habit.target = Number(data.get('target'));
    habit.unit = data.get('unit').trim();
  }
  if (habit.schedule === 'weekdays') habit.weekdays = data.getAll('weekdays').map(Number);
  if (habit.schedule === 'weekly') habit.times = Number(data.get('times'));
  if (editing?.pauses) habit.pauses = editing.pauses;

  state.habits = editing
    ? state.habits.map((h) => (h.id === habit.id ? habit : h))
    : [...state.habits, habit];
  dialog.hide();
  save();
  toast(editing ? 'Habit saved' : 'Habit added');
});

$('delete').addEventListener('click', () => {
  if (!confirm(`Delete “${editing.name}” and its history?`)) return;
  state.habits = state.habits.filter((h) => h.id !== editing.id);
  delete state.days[editing.id];
  delete state.notes[editing.id];
  dialog.hide();
  save();
  toast('Habit deleted');
});

// ---- Backup ----

function backup() {
  state.backedUp = today;
  save();
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `habits-backup-${today}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Backup saved to your downloads');
}

$('restore').addEventListener('click', () => $('file').click());

$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  if (!file) return;
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    data = null;
  }
  $('file').value = '';
  const valid =
    Array.isArray(data?.habits) &&
    data.habits.every((h) => h?.id && h.name && h.start && h.schedule) &&
    data.days !== null && typeof data.days === 'object';
  if (!valid) {
    toast('That file isn’t a habits backup. Nothing was changed.');
    return;
  }
  if (state.habits.length && !confirm('Replace everything here with this backup?')) return;
  state = tidy({ ...data, timer: null });
  save();
  toast('Backup restored');
});

// ---- Getting around ----

function show(date) {
  viewing = date > today ? today : date;
  render();
}
$('previous').addEventListener('click', () => show(Rules.addDays(viewing, -7)));
$('next').addEventListener('click', () => show(Rules.addDays(viewing, 7)));

document.addEventListener('click', ({ target }) => {
  const button = target.closest('[data-view], [data-action]');
  if (button?.dataset.action === 'add') openForm();
  if (button?.dataset.action === 'backup') backup();
  if (button?.dataset.view) {
    view = button.dataset.view;
    // Today's tab always leads back to today.
    viewing = Rules.today();
    render();
    window.scrollTo(0, 0);
  }
});

// A page left open overnight moves on to the new day.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Rules.today() !== today) {
    today = Rules.today();
    show(today);
  }
});

// Keep two open tabs in step.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY || event.key === null) {
    state = load();
    render();
  }
});

// Lets the page open without a connection. Not available when opened from disk.
if (location.protocol.startsWith('http')) navigator.serviceWorker?.register('sw.js');

// Asks the browser not to clear the habits when it runs short of space.
navigator.storage?.persist?.();

render();
