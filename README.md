# Case Closed

A two-player courtroom card game. Play it at **https://ido1224.github.io/case-closed/**

- **Online:** one player taps *Open a table* and sends the invite link; the other opens it and taps *Join*. No accounts. The game runs on the host's device, so the host keeps the page open.
- **Against the computer** and **pass and play** work offline once the page has loaded.
- **Language:** English or Hebrew (עברית), switched on the main menu. Each player sees the game in their own language, online too.

Online play sends moves through a free public MQTT server over secure WebSockets (EMQX, with HiveMQ as a backup), so it works on any network, mobile data included.

## Development
`sh build.sh` builds `index.html` from `src/`. `node test/sim.js 300` runs 300 computer-vs-computer games as a rules check. `node test/i18n.js 300` checks that every text exists in both languages.
