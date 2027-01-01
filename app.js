const STORAGE_KEY = 'habit-tracker';
const LONG_PRESS_MS = 500;
const ICONS = {
  '📚': 'Books', '🏋️': 'Weights', '🏃': 'Running', '🧘': 'Meditation',
  '💧': 'Water', '🥗': 'Food', '😴': 'Sleep', '💻': 'Computer',
  '✍️': 'Writing', '🎸': 'Music', '🧹': 'Cleaning', '⭐': 'Star',
};
const COLORS = {
  '#2f6fdb': 'Blue', '#0b7285': 'Teal', '#2e7d5b': 'Green', '#b77900': 'Amber',
  '#d9480f': 'Orange', '#c2255c': 'Pink', '#6741d9': 'Violet', '#5c677d': 'Grey',
};
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const $ = (id) => document.getElementById(id);
const form = $('form');

// ---- Storage ----

/** { habits: [...], days: { habitId: { date: number | 'rest' } }, backedUp: date | null } */
let state = load();
let today = Rules.today();
let viewing = today;
let editing = null;

function load() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? { habits: [], days: {}, backedUp: null };
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

// ---- The day ----

const rows = new Map();

function render() {
  today = Rules.today();
  $('heading').textContent = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC',
  }).format(new Date(`${viewing}T00:00:00Z`));
  $('next').disabled = viewing >= today;

  const due = state.habits.filter((h) => Rules.isDue(h, state.days[h.id] ?? {}, viewing));
  const list = $('list');
  const wanted = due.map((habit) => rowFor(habit.id));
  // Leave the rows in place when they haven't changed, so focus isn't lost.
  if (wanted.length !== list.children.length || wanted.some((row, i) => row !== list.children[i])) {
    list.replaceChildren(...wanted);
  }
  due.forEach(updateRow);

  // Rest days aren't asked for, so they don't count towards the total.
  const asked = due.filter((h) => dayOf(h.id) !== 'rest');
  const done = asked.filter((h) => Rules.isDone(h, dayOf(h.id))).length;
  $('summary').textContent = !due.length ? '' : asked.length ? `${done} of ${asked.length} done` : 'Resting';
  $('message').textContent = due.length
    ? 'Click to mark done. Press and hold, or right-click, for a rest day.'
    : state.habits.length
      ? 'Nothing is due on this day.'
      : 'Add your first habit and it will show up here on the days it’s due.';
  // Habits that aren't due still need a way to be edited.
  const others = state.habits.filter((h) => !due.includes(h));
  $('others').hidden = !others.length;
  $('others').replaceChildren('Not due:', ...others.map((habit) => {
    const button = Object.assign(document.createElement('button'), {
      type: 'button', className: 'link', textContent: habit.name, ariaLabel: `Edit ${habit.name}`,
    });
    button.addEventListener('click', () => openForm(habit));
    return button;
  }));
  $('backup-note').textContent = !state.habits.length
    ? ''
    : state.backedUp
      ? `Last backup: ${state.backedUp}`
      : 'Saved in this browser only. Save a backup now and then.';
}

const dayOf = (id) => state.days[id]?.[viewing];
const habitById = (id) => state.habits.find((h) => h.id === id);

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
    toggleRest();
  };
  bar.addEventListener('pointerdown', (event) => {
    longPressed = false;
    if (event.button === 0) timer = setTimeout(longPress, LONG_PRESS_MS);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
    bar.addEventListener(type, () => {
      stop();
      // The click of a long press arrives right after this and must be ignored.
      setTimeout(() => (longPressed = false));
    });
  }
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
  row.querySelector('.edit').addEventListener('click', () => openForm(habitById(id)));
  rows.set(id, row);
  return row;
}

function updateRow(habit) {
  const row = rowFor(habit.id);
  const day = dayOf(habit.id);
  const days = state.days[habit.id] ?? {};
  const value = Number(day) || 0;
  const done = Rules.isDone(habit, day);
  const resting = day === 'rest';
  const counting = habit.target != null && !resting;
  const find = (selector) => row.querySelector(selector);

  const detail = [];
  if (resting) detail.push('Rest day');
  if (counting) detail.push(`${value} of ${habit.target} ${habit.unit}`.trim());
  if (habit.schedule === 'weekly' && !resting) {
    detail.push(`${Rules.week(habit, days, viewing).done} of ${habit.times} this week`);
  }
  const streak = Rules.streak(habit, days, today);
  if (streak) detail.push(`${streak}-${habit.schedule === 'weekly' ? 'week' : 'day'} streak`);

  row.style.setProperty('--habit', habit.color);
  row.classList.toggle('done', done);
  row.classList.toggle('rest', resting);
  find('.bar').setAttribute('aria-pressed', done);
  find('.fill').style.transform = `scaleX(${Math.min(1, value / (habit.target ?? 1))})`;
  find('.icon').textContent = habit.icon;
  find('.name').textContent = habit.name;
  find('.detail').textContent = detail.join(', ');
  find('.minus').hidden = find('.plus').hidden = !counting;
  find('.minus').disabled = value === 0;
  find('.minus').ariaLabel = `Less ${habit.name}`;
  find('.plus').ariaLabel = `More ${habit.name}`;
  find('.edit').ariaLabel = `Edit ${habit.name}`;
}

// ---- Add and edit ----

function addChoice(parent, type, name, value, label, text) {
  const choice = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type, name, value });
  const face = document.createElement('span');
  choice.className = `choice ${name}`;
  input.ariaLabel = label;
  face.textContent = text;
  if (name === 'color') face.style.background = value;
  choice.append(input, face);
  parent.append(choice);
}

Object.entries(ICONS).forEach(([icon, label]) => addChoice($('icons'), 'radio', 'icon', icon, label, icon));
Object.entries(COLORS).forEach(([color, label]) => addChoice($('colors'), 'radio', 'color', color, label, ''));
WEEKDAYS.forEach((label, i) => addChoice($('weekdays'), 'checkbox', 'weekdays', i, label, label));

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
  fields.color.value = habit?.color ?? Object.keys(COLORS)[0];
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
  $('dialog').showModal();
}

form.addEventListener('change', showRelevantFields);

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const habit = {
    id: editing?.id ?? crypto.randomUUID(),
    name: data.get('name').trim(),
    icon: data.get('icon'),
    color: data.get('color'),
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
  $('dialog').close();
  save();
});

$('delete').addEventListener('click', () => {
  if (!confirm(`Delete “${editing.name}” and its history?`)) return;
  state.habits = state.habits.filter((h) => h.id !== editing.id);
  delete state.days[editing.id];
  $('dialog').close();
  save();
});

// ---- Backup ----

$('backup').addEventListener('click', () => {
  state.backedUp = today;
  save();
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `habits-backup-${today}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('restore').addEventListener('click', () => $('file').click());

$('file').addEventListener('change', async () => {
  const [file] = $('file').files;
  $('file').value = '';
  if (!file) return;
  let backup;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    backup = null;
  }
  const valid =
    Array.isArray(backup?.habits) &&
    backup.habits.every((h) => h?.id && h.name && h.start && h.schedule) &&
    backup.days !== null && typeof backup.days === 'object';
  if (!valid) {
    alert('That file isn’t a habits backup. Nothing was changed.');
    return;
  }
  if (state.habits.length && !confirm('Replace everything here with this backup?')) return;
  state = { habits: backup.habits, days: backup.days, backedUp: backup.backedUp ?? null };
  save();
});

// ---- Everything else on the page ----

$('add').addEventListener('click', () => openForm());
$('cancel').addEventListener('click', () => $('dialog').close());

function view(date) {
  viewing = date;
  render();
}
$('previous').addEventListener('click', () => view(Rules.addDays(viewing, -1)));
$('next').addEventListener('click', () => view(Rules.addDays(viewing, 1)));

// A page left open overnight moves on to the new day.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Rules.today() !== today) view(Rules.today());
});

// Keep two open tabs in step.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) {
    state = load();
    render();
  }
});

render();
