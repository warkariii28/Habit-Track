const test = require('node:test');
const assert = require('node:assert/strict');
const Rules = require('./habits.js');

const streak = (...args) => Rules.streaks(...args).current;

// 2027-01-01 is a Friday.
const FRIDAY = '2027-01-01';
const daily = { schedule: 'daily', start: '2026-12-01' };
const weekly = { schedule: 'weekly', times: 2, start: '2026-12-01' };

test('dates cross months and weeks start on Monday', () => {
  assert.equal(Rules.today(new Date(2027, 0, 1, 0, 5)), FRIDAY);
  assert.equal(Rules.addDays(FRIDAY, -1), '2026-12-31');
  assert.equal(Rules.weekday(FRIDAY), 4);
  assert.equal(Rules.weekday('2027-01-03'), 6);
});

test('a count is done only at its target', () => {
  const study = { ...daily, target: 120 };
  assert.equal(Rules.isDone(study, 110), false);
  assert.equal(Rules.isDone(study, 120), true);
  assert.equal(Rules.isDone(daily, 'rest'), false);
});

test('due follows the start date and schedule', () => {
  const weekend = { schedule: 'weekdays', weekdays: [5, 6], start: '2026-12-01' };
  assert.equal(Rules.isDue(daily, {}, FRIDAY), true);
  assert.equal(Rules.isDue({ ...daily, start: '2027-01-02' }, {}, FRIDAY), false);
  assert.equal(Rules.isDue(weekend, {}, FRIDAY), false);
  assert.equal(Rules.isDue(weekend, {}, '2027-01-02'), true);
});

test('a times-a-week habit drops off once its target is met', () => {
  const met = { '2026-12-28': 1, '2026-12-29': 1 };
  assert.equal(Rules.isDue(weekly, { '2026-12-27': 1, '2026-12-28': 1 }, FRIDAY), true);
  assert.equal(Rules.isDue(weekly, met, FRIDAY), false);
  assert.equal(Rules.isDue(weekly, { '2026-12-28': 1, [FRIDAY]: 1 }, FRIDAY), true);
});

test('rest keeps a daily streak, a missed day ends it', () => {
  const days = { '2026-12-28': 1, '2026-12-29': 1, '2026-12-30': 'rest', '2026-12-31': 1 };
  assert.equal(streak(daily, days, FRIDAY), 3);
  assert.equal(streak(daily, { ...days, [FRIDAY]: 1 }, FRIDAY), 4);
  assert.equal(streak(daily, { ...days, '2026-12-30': undefined }, FRIDAY), 1);
  assert.equal(streak(daily, days, '2027-01-02'), 0);
});

test('unscheduled days never break a streak', () => {
  const mondays = { schedule: 'weekdays', weekdays: [0], start: '2026-12-01' };
  assert.equal(streak(mondays, { '2026-12-21': 1, '2026-12-28': 1 }, FRIDAY), 2);
});

test('a times-a-week streak counts weeks, and this week can still be met', () => {
  const days = { '2026-12-14': 1, '2026-12-15': 1, '2026-12-21': 1, '2026-12-27': 1 };
  assert.equal(streak(weekly, days, FRIDAY), 2);
  assert.equal(streak(weekly, { ...days, '2026-12-28': 1, '2026-12-29': 1 }, FRIDAY), 3);
  assert.equal(streak(weekly, { ...days, '2026-12-27': 'rest' }, FRIDAY), 1);
  assert.equal(streak(weekly, { ...days, '2026-12-27': undefined }, FRIDAY), 0);
});

test('progress leaves rest days out of the total', () => {
  const habits = ['a', 'b', 'c'].map((id) => ({ ...daily, id }));
  const days = { a: { [FRIDAY]: 1 }, b: { [FRIDAY]: 'rest' } };
  const { due, asked, done } = Rules.progress(habits, days, FRIDAY);
  assert.deepEqual([due.length, asked.length, done.length], [3, 2, 1]);
});

test('days between dates', () => {
  assert.equal(Rules.daysBetween('2026-12-25', FRIDAY), 7);
});

test('the best streak outlives a missed day', () => {
  const days = { '2026-12-10': 1, '2026-12-11': 1, '2026-12-12': 1, '2026-12-31': 1 };
  assert.deepEqual(Rules.streaks(daily, days, FRIDAY), { current: 1, best: 3 });
});

test('a pause hides the habit and keeps the streak', () => {
  const paused = { ...daily, pauses: [{ from: '2026-12-21', to: '2026-12-31' }] };
  const days = { '2026-12-19': 1, '2026-12-20': 1, '2026-12-31': 1 };
  assert.equal(Rules.isDue(paused, days, '2026-12-30'), false);
  assert.equal(Rules.isDue(paused, {}, '2026-12-31'), true);
  assert.equal(streak(paused, days, FRIDAY), 3);
  assert.equal(Rules.isDue({ ...daily, pauses: [{ from: FRIDAY }] }, {}, '2027-06-01'), false);

  const weeklyPaused = { ...weekly, pauses: [{ from: '2026-12-23', to: '2026-12-29' }] };
  const weeks = { '2026-12-14': 1, '2026-12-15': 1, '2026-12-28': 1, '2026-12-30': 1 };
  assert.equal(streak(weeklyPaused, weeks, FRIDAY), 2);
});

test('completion covers only days that were due', () => {
  const since = (start, rest = {}) => ({ ...daily, start, ...rest });
  const days = { '2026-12-29': 1, '2026-12-30': 'rest', '2026-12-31': 1 };
  assert.equal(Rules.completion(since('2026-12-28'), days, FRIDAY), 67);
  assert.equal(Rules.completion(since(FRIDAY), {}, FRIDAY), null);
  assert.equal(Rules.completion(since(FRIDAY), { [FRIDAY]: 1 }, FRIDAY), 100);
  const week = { schedule: 'weekly', times: 2, start: '2026-12-25' };
  assert.equal(Rules.completion(week, { '2026-12-28': 1 }, FRIDAY), 50);
});

test('only habits counted in minutes are timed', () => {
  const timed = (unit) => Rules.isTimed({ target: 30, unit });
  assert.deepEqual(['minutes', 'Min', 'glasses', ''].map(timed), [true, true, false, false]);
});

test('every file kept for offline use exists', () => {
  const fs = require('node:fs');
  const list = fs.readFileSync(`${__dirname}/sw.js`, 'utf8').match(/FILES = \[([^\]]+)\]/)[1];
  for (const [, file] of list.matchAll(/'([^']+)'/g)) assert.ok(fs.existsSync(`${__dirname}/${file}`), file);
});
