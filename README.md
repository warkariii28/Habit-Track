# Habit Tracker

A habit tracker for one person, in one web page. It is made for a phone and
hosted on GitHub Pages: open https://warkariii28.github.io/Habit-Track/ in
Chrome and choose "Add to Home screen". It needs a connection to open.

Your habits are saved only in the browser you use, never on GitHub. Clearing
Chrome's site data deletes them, so use "Save backup" now and then; "Restore"
loads that file back, on this or another device.

- `index.html`, `style.css`: the page
- `manifest.json`, `icon-*.png`: how it looks on the home screen
- `habits.js`: dates, schedules and streaks
- `app.js`: storage and what happens on screen
- `habits.test.js`: tests for the rules, run with `node --test`

An earlier version with an Angular app, an ASP.NET Core API and PostgreSQL is in
the git history at commit `c64b2e8`.
