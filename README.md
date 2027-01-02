# Gravity Grudge

A 3D downhill mountain bike championship for phones and desktop browsers: eight maps, five rivals, 24 stunts. Installs as an app and plays offline.

- `game/` is the whole game: plain scripts and three.js, no build step.
- `node tools/serve.js` runs it at http://localhost:8123.
- `node tools/test_app.js` checks installing and offline play (needs Chrome or Edge).
- Every push to `main` publishes `game/` to GitHub Pages.

## Racing with friends

`game/net.js` connects up to six phones directly to each other (WebRTC, through PeerJS and its free matchmaking service). There is no game server and no relay, so two phones on strict mobile networks may not be able to connect. Raise `VERSION` in that file whenever the messages between phones change.

`node tools/test_friends.js` races three browser pages in a real room. `node tools/test_friends.js host` tests the host's phone dying mid-race, and `crystal` tests the time crystal between phones, `battle` a Trick Battle, and `rally` cars ramming each other.

## Snowboarding

`game/board.js` holds the boards, their stunts, the rider's pose and the winter version of each map (`winter()`). It uses the same race rules as the bikes; anything that differs checks `C.board`.

`node tools/test_tracks.js board 0 3` races maps 1 to 4 to the finish (also `bike` and `car`). On a copy of the project, `node tools/test_app.js button` checks the in-app update button.

`node tools/test_fun.js` checks time crystals, ghosts, challenge links and the daily challenge (about 15 seconds).
If track shapes change, raise `FORMAT` in `game/challenge.js`, or old ghosts will ride through the scenery.

`node tools/test_battle.js` checks Trick Battle alone (about 45 seconds). Its rules are at the top of the trick battle section in `game/game.js`.
- `node tools/test_rivals.js [mood | style]`: taunts, grudges and payback, or ten races that measure how each rival rides
- `node tools/test_shop.js [looks | money]`: the shop and the combo rules, or eight races that add up what combos pay

## Rally

`game/car.js` holds the five cars, their animation and the long stage version of each map (`rally()`). Anything that differs from the bikes checks `C.car`. There is no hit button: `ram()` in `game/game.js` turns contact into damage, shoves and takedowns, and its numbers are in `RAM`.

- `node tools/test_rally.js [rules | play]`: what a ram does, menus and ghosts, or five races with a driver who hunts rivals
