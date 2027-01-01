# Decisions made for the prototype

[DESIGN.md](DESIGN.md) is the original design. Where this page differs, this page is what the game does. Most numbers are in `src/data/config.json`.

## Changed from the original, at Ross's request (1 January 2027)

- **Your family is your health.** Disasters hurt people, not your deck.
- **No money.** Your deck is supplies and action cards. There is no shop.
- **You work from your hand of five.** You can only cache a supply, or change a cache, with a card you are holding.
- **Supplies come from two shared piles,** one face up and one face down, with a choice from the top three.

## How that works for now

These fill the gaps, and are starting points for playtesting.

| Question | Prototype answer |
| --- | --- |
| Family | Four people. The first hit hurts someone, a second loses them. Who gets hit is random |
| Harm | One per sub-kit missing from the cache you shelter with |
| A turn | Draw 5, then 2 actions and 1 pick from the piles. Caching a supply or playing a card costs an action |
| Face-up pile | Take the top card into your hand now |
| Face-down pile | Look at 3 and keep 1, which goes to your discard pile. The other 2 go face up, where the next player can take them |
| Action cards | Mixed into the same piles as supplies |
| Loose supplies | A full set protects you once and is then used up |
| Building | Needs a Toolbox. Builds everything possible in one cache. Built sub-kits and complete kits last all game |
| Cache size | 6 slots. Supplies and sub-kits take 1, complete kits take 2. Shelving adds 2, Hideout adds a cache |
| Several caches | You shelter with one, so spreading out has a cost |
| Winner | After 15 rounds: 2 points per health, 1 per sub-kit, 5 per complete kit. A family with nobody left ranks last |
| Warnings | The disaster strikes at the end of the next round. Some are false alarms, and later acts have disasters with no warning |
| Comms | One sub-kit serves both flood and blackout |

Cache size is the strongest balance lever found so far: at 8 slots, simulated families were almost never lost. Extra actions or picks changed little.

Left out for now: Wildfire, Food shortage, trading and online play.
