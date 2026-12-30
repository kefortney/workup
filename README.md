# workup

A 12-week home workout plan and a private, offline phone app to follow it.

- `docs/Three month home workout plan.md`: the plan, with sources
- `docs/research/`: research notes behind it
- `app/`: the app. Plain HTML and JavaScript, no build step, no accounts, no server
- `app/plan.js`: sets, reps, weights and minutes. Edit this to change the plan
- `app/figures.js`: exercise diagrams and form tips
- `app/logic.js`: progression, scheduling and blood pressure rules

The Plan tab lists every exercise in each session, for any week, with diagrams. Progress > History shows past entries and removes mistakes.

Entries are stored only in the phone's browser. Use Settings > Back up to save a copy. **Do not commit backups or personal readings.**

## Try it on a computer

    npm start        # then open http://localhost:8080
    npm test

## Install on the phone

Same as my-todo, carrier and turnaround: open https://kefortney.github.io/workup/ in Chrome, then menu > **Add to Home screen** > **Install**. After that it runs from the phone, offline. Chrome only contacts the site again to check for app updates; entries are never sent.

Clearing Chrome's site data for kefortney.github.io erases the entries here and in the other apps hosted there. Back up first.

## Publish

Pushing to `main` runs the tests and publishes only the `app` folder to GitHub Pages. After changing any app file, raise the version in `app/sw.js` so the phone picks up the update.
