# Gravity Grudge

A 3D downhill mountain bike championship for phones and desktop browsers: eight maps, five rivals, 24 stunts. Installs as an app and plays offline.

- `game/` is the whole game: plain scripts and three.js, no build step.
- `node tools/serve.js` runs it at http://localhost:8123.
- `node tools/test_app.js` checks installing and offline play (needs Chrome or Edge).
- Every push to `main` publishes `game/` to GitHub Pages.
