# Decisions made for the prototype

[DESIGN.md](DESIGN.md) is the original design. Where this page differs, this page is what the game does. Most numbers are in `src/data/config.json`.

## Changed from the original, at Ross's request (1 January 2027)

- **Your family is your health.** Disasters hurt people, not your deck.
- **No money.** Your deck is supplies and action cards. There is no shop.
- **You work from your hand of five.** Caching, combining and opening caches all need the right action card.
- **The supply piles hold only supplies.** One is face up, and one is face down with a choice from the top three.
- **Start with one cache, three at most.**
- **In a disaster you use one cache plus your current hand.** If that doesn't cover everything, you lose one life.

## How that works for now

These fill the gaps, and are starting points for playtesting.

| Question | Prototype answer |
| --- | --- |
| Lives | Four people, one life each. A failed disaster costs one life, however much is missing. Who dies is random |
| A turn | Draw 5, then 2 actions and 2 picks |
| Your hand | What you don't play stays in hand until the doom card, then is discarded at the start of your next turn |
| Face-up supplies | A pick takes the top card into your hand now |
| Face-down supplies | A pick looks at 3 and keeps 1 for a later hand. The other 2 go face up |
| Gaining action cards | A separate face-down pile: a pick looks at 3 and keeps 1. Added so decks can still grow |
| Caching | Stash caches 1 supply, Big haul up to 3 |
| Combining | Combine builds every full set in a cache. Field kit builds one straight from your hand |
| Loose supplies | A full set protects you once, split between cache and hand if need be, and is then used up |
| Built kits | Sub-kits and complete kits last all game |
| Cache size | 8 slots. Supplies and sub-kits take 1, complete kits take 2. Shelving adds 2 |
| Winner | After 15 rounds: 5 points per life, 1 per sub-kit, 3 per complete kit. A family with nobody left ranks last |
| Warnings | The disaster strikes at the end of the next round. Some are false alarms, and later acts have a disaster with no warning |
| Comms | One sub-kit serves both flood and blackout |

Balance notes from simulation: with one life lost per failure, 6-slot caches and one pick wiped out half of the families. At 8 slots, 2 picks and slightly fewer disasters, about 2 of 4 people survive and 1 family in 8 is wiped out. Bots never open a second cache, so that choice is untested.

Left out for now: Wildfire, Food shortage, trading and online play.
