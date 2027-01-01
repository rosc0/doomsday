# Decisions made for the prototype

The design doc ([DESIGN.md](DESIGN.md)) left these open. Each is a starting point for playtesting, and most are a number in `src/data`.

| Question | Prototype answer | Where |
| --- | --- | --- |
| Starting deck | 7 Cash, 2 Coffee, 1 Scavenger | `config.json` |
| Game length | 15 rounds: 3 acts of 5, each with its own Doom Deck | `config.json`, `doom.json` |
| Warnings | The named disaster strikes at the end of the next round. Some are false alarms, and later acts also have disasters with no warning | `doom.json` |
| Buying | Spend as much as you have; no limit on purchases. Unspent money is lost | `game.ts` |
| Supply stock | Shared and limited: one of each supply per player, three of batteries. Crafted supplies go back to the stock | `config.json`, `supplies.json` |
| Cache size | 6 slots. A supply or sub-kit takes 1, a complete kit takes 2 | `config.json` |
| Cache prices | $6, $9, $12 (the doc suggested $8, $12, $16) | `config.json` |
| Crafting cost | Sub-kits free, complete kits $2. No action card needed | `config.json` |
| After a disaster | Sub-kits that protected you are used up. Complete kits stay | `config.json` |
| Several caches in one disaster | Costs an emergency transfer. You start with one | `config.json` |
| Penalty | 1 card per missing sub-kit (the doc suggested 2) | `config.json` |
| Minor disasters | Cards come off your next hand, not the top of your deck | `game.ts` |
| Major and catastrophic | Cards are destroyed from the top of your deck | `game.ts` |
| Knocked out | Fewer than 5 cards left in total | `config.json` |
| Winner | Most survival points. Anyone knocked out ranks last | `config.json` |

Two changes from the doc worth knowing about:

- **Minor damage hits your next hand.** Moving the top cards of a shuffled deck to the discard pile costs nothing on average, because the cards under them are just as good.
- **One Communications sub-kit.** The doc has separate ones for flood and blackout. Sharing one gives a supply that works for two disasters.

Left out for now: Wildfire, Food shortage, Barter, Hoard, Double agent, cache damage and online play.
