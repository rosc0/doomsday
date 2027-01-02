# Doomsday

Build. Cache. Survive. A deckbuilder about keeping your family alive when you don’t know which disaster is coming.

Play: https://rosc0.github.io/doomsday/

This is Prototype 1: you against three bots, with Flood, Blackout and Pandemic.

```
npm install
npm run build      # then open dist/index.html
npm test
npm run simulate   # bots play 400 games and report balance
npm run simulate -- 100 '{"config.handSize":6}'   # the same, with settings copied from the game
```

- [docs/DESIGN.md](docs/DESIGN.md): the original game design document
- [docs/DECISIONS.md](docs/DECISIONS.md): how the game works now, and what changed
