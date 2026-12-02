# Case Closed

A two-player courtroom card game. Play it at **https://ido1224.github.io/case-closed/**

- **Online:** one player taps *Open a table* and sends the invite link; the other opens it and taps *Join*. No accounts. The game runs on the host's device, so the host keeps the page open.
- **Against the computer** and **pass and play** work offline once the page has loaded.

Online play connects the two browsers directly (WebRTC via the free PeerJS service). On some strict mobile or school networks the direct connection can fail; switching one player to Wi-Fi usually fixes it.

## Development
`sh build.sh` builds `index.html` from `src/`. `node test/sim.js 300` runs 300 computer-vs-computer games as a rules check.
