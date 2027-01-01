# Habit Tracker

A habit tracker for one person, in one web page. It is made for a phone and
hosted on GitHub Pages: open https://warkariii28.github.io/Habit-Track/ in
Chrome and choose "Add to Home screen". It needs a connection to open.

Your habits are saved only in the browser you use, never on GitHub. Deleting
only Chrome's browsing history keeps them, but deleting "Cookies and site data"
erases them, so use "Save backup" now and then; "Restore"
loads that file back, on this or another device.

- `index.html`, `style.css`: the page
- `manifest.json`, `icon-*.png`: how it looks on the home screen
- `vendor/`: Bootstrap 5.3.9 and Bootstrap Icons 1.13.2, both MIT licensed
- `habits.js`: dates, schedules and streaks
- `app.js`: storage and what happens on screen
- `habits.test.js`: tests for the rules, run with `node --test`

After changing `style.css`, `habits.js` or `app.js`, raise the `?v=` number in
`index.html` so phones load the new files.

An earlier version with an Angular app, an ASP.NET Core API and PostgreSQL is in
the git history at commit `c64b2e8`.
