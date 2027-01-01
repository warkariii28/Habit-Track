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
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const $ = (id) => document.getElementById(id);
const form = $('form');
const dialog = new bootstrap.Modal($('dialog'));

// ---- Storage ----

/** { habits: [...], days: { habitId: { date: number | 'rest' } }, backedUp: date | null } */
let state = load();
let today = Rules.today();
let viewing = today;
let view = 'today';
let editing = null;

function load() {
  return tidy(JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? { habits: [], days: {} });
}

function tidy({ habits, days, backedUp }) {
  const icon = (name) => OLD_ICONS[name] ?? (Object.hasOwn(ICONS, name) ? name : 'star');
  return {
    habits: habits.map((habit) => ({ ...habit, icon: icon(habit.icon) })),
    days,
    backedUp: backedUp ?? null,
  };
}

function save() {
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
  $('count').textContent = state.habits.length ? 'Tap one to edit it' : 'None yet';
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
          textContent: scheduleText(habit) + (habit.target ? `, ${habit.target} ${habit.unit}` : ''),
        }),
      );
      item.addEventListener('click', () => openForm(habit));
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
  if (value) days[viewing] = value;
  else delete days[viewing];
  save();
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
  rows.set(id, row);
  return row;
}

function updateRow(habit) {
  const row = rowFor(habit.id);
  const day = dayOf(habit.id);
  const value = Number(day) || 0;
  const done = Rules.isDone(habit, day);
  const resting = day === 'rest';
  const streak = Rules.streak(habit, state.days[habit.id] ?? {}, today);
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
  find('.streak').hidden = !streak;
  find('.streak').title = `${streak}-${habit.schedule === 'weekly' ? 'week' : 'day'} streak`;
  find('.number').textContent = streak;
  find('.steps').hidden = habit.target == null || resting;
  find('.amount').textContent = `${value} / ${habit.target} ${habit.unit ?? ''}`;
  find('.minus').disabled = value === 0;
  find('.minus').ariaLabel = `Less ${habit.name}`;
  find('.plus').ariaLabel = `More ${habit.name}`;
}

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
  state = tidy(data);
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

// Asks the browser not to clear the habits when it runs short of space.
navigator.storage?.persist?.();

render();
