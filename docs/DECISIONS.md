# Decisions made for the prototype

[DESIGN.md](DESIGN.md) is the original design. Where this page differs, this page is what the game does. Most numbers are in `src/data/config.json`.

## Changed from the original, at Ross's request (1 January 2027)

- **Your family is your health.** Disasters hurt people, not your deck.
- **No money.** Your deck is supplies and action cards. There is no shop.
- **You work from your hand of five.** Caching, combining and opening caches all need the right action card.
- **The supply piles hold only supplies.** One is face up, and one is face down with a choice from the top three.
- **Start with one cache, three at most.**
- **In a disaster you use one cache plus your current hand.** If that doesn't cover everything, you lose one life.
- **Start with a deck of 10 cards and a cache of 3 spots.** An action card adds spots.
- **Some action cards are one use,** and one trashes other action cards to draw new ones.
- **Play until everyone else is dead.** No round limit and no points.
- **Show the deck,** and make the shuffle visible.

## How that works for now

These fill the gaps, and are starting points for playtesting.

| Question | Prototype answer |
| --- | --- |
| Lives | Four people, one life each. A failed disaster costs one life, however much is missing. Who dies is random |
| A turn | Draw 5, then 2 actions and 2 picks |
| Your hand | What you don't play stays in hand until the doom card, then is discarded at the start of your next turn |
| Face-up supplies | A pick takes the top card into your hand now |
| Face-down supplies | A pick looks at 3 and takes 1 into your hand. The other 2 go face up |
| Gaining action cards | A separate face-down pile: a pick looks at 3 and takes 1 into your hand. Added so decks can still grow |
| Caching | Stash caches 1 supply, Big haul up to 3 |
| Combining | Combine builds every full set in a cache. Field kit builds one straight from your hand. The supplies used go back to the pile |
| Loose supplies | A full set protects you once, split between cache and hand if need be, and is then used up |
| Built kits | Last until round 11. From then on, a kit breaks when it saves you, so nobody can become safe forever |
| Cache size | Supplies and sub-kits take 1 spot, complete kits take 2. Shelving adds 2 |
| One-use cards | Shelving, New cache, Supply run, Field kit and Barricade. They go back to the action pile when played |
| Trash | +1 action. Puts another action card from your hand back in the pile, then draws 2 |
| Shuffling | When your deck runs out mid-draw, your discards become the new deck |
| Winner | The last family with anyone alive. If the last families fall in the same round, it's a draw |
| Escalation | Five rounds each of Early signs, Things get worse and The end, then No way back, whose doom deck is dealt again whenever it runs out |
| Warnings | The disaster strikes at the end of the next round. Some are false alarms, and later acts have a disaster with no warning |
| Comms | One sub-kit serves both flood and blackout |

Balance notes from simulation (400 games, four bots): games last 11 to 43 rounds, half of them 23 or fewer. The first family usually goes around round 17, and 15% of games are draws. When searched cards went to the discard pile instead of the hand, families were prepared about half as often and a third of games were draws. Bots never open a second cache, so that choice is untested.

Left out for now: Food shortage, trading and online play.
