# Gravity Grudge

A 3D downhill mountain bike championship for phones and desktop browsers: eight maps, five rivals, 24 stunts. Installs as an app and plays offline.

- `game/` is the whole game: plain scripts and three.js, no build step.
- `node tools/serve.js` runs it at http://localhost:8123.
- `node tools/test_app.js` checks installing and offline play (needs Chrome or Edge).
- Every push to `main` publishes `game/` to GitHub Pages.

## Racing with friends

`game/net.js` connects up to six phones directly to each other (WebRTC, through PeerJS and its free matchmaking service). There is no game server and no relay, so two phones on strict mobile networks may not be able to connect. Raise `VERSION` in that file whenever the messages between phones change.

`node tools/test_friends.js` races three browser pages in a real room. `node tools/test_friends.js host` tests the host's phone dying mid-race.
