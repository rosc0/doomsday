# Doomsday

Competitive survival deckbuilder in the browser. `docs/DECISIONS.md` is how the game works now and overrides the original design in `docs/DESIGN.md`. Update DECISIONS when a rule changes.

- `src/rules`: the whole game as `reduce(state, action)`. No React, no DOM, no `Math.random`.
- `src/data`: actions, supplies, kits, doom decks and balance, as JSON. Prefer a data change to a code change.
- `src/ui`: React. Only reads state and sends actions.
- Every balance number is a player setting, listed in `src/rules/settings.ts`. `applySettings` in `data.ts` puts changes in play; defaults live in `src/data`. Add new numbers to both.
- After a balance change, run `npm run simulate` and compare.
- Must work on a 360px wide phone and on desktop.
