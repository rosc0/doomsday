# Decisions made for the prototype

[DESIGN.md](DESIGN.md) is the original design. Where this page differs, this page is what the game does. Most numbers are in `src/data/config.json`.

## Changed from the original, at Ross's request (1 January 2027)

- **Your family is your health.** Disasters hurt people, not your deck.
- **No money.** Your deck is supplies and action cards. There is no shop.
- **You work from your hand of five.** Caching, combining and opening caches all need the right action card.
- **The supply piles hold only supplies, and every supply belongs to a kit.** One is face up, and one is face down with a choice from the top five.
- **Start with one cache, four at most.**
- **In a disaster you use one cache plus your current hand.** If that doesn't cover everything, you lose one life.
- **Start with a deck of 10 cards and a cache of 3 spots.** An action card adds spots.
- **Some action cards are one use,** and one trashes other action cards to draw new ones.
- **Play until everyone else is dead.** No round limit and no points.
- **Show the deck,** and make the shuffle visible.
- **Cards show their kit** and what they pair with.
- **More time to prepare.** Early signs lasts 8 rounds, and warnings give 2 rounds.

## How that works for now

These fill the gaps, and are starting points for playtesting.

| Question | Prototype answer |
| --- | --- |
| Lives | Four people, one life each. A failed disaster costs one life, however much is missing. Who dies is random |
| A turn | Draw 5, then 2 actions and 3 picks |
| Your hand | What you don't play stays in hand until the doom card, then is discarded at the start of your next turn |
| Face-up supplies | A pick takes the top card into your hand now |
| Face-down supplies | A pick looks at 5 and takes 1 into your hand. The other 4 go face up |
| Gaining action cards | A separate face-down pile: a pick looks at 5 and takes 1 into your hand. Added so decks can still grow |
| Caching | Stash caches up to 2 supplies, Big haul up to 3 |
| Combining | Combine builds every full set in a cache. Field kit builds one straight from your hand. The supplies used go back to the pile |
| Loose supplies | A full set protects you once, split between cache and hand if need be, and is then used up |
| Built kits | Last until round 15. From then on, a kit breaks when it saves you, so nobody can become safe forever |
| Cache size | Supplies and sub-kits take 1 spot, complete kits take 2. Shelving adds 2 |
| One-use cards | Shelving, New cache, Supply run, Field kit and Barricade. They go back to the action pile when played |
| Trash | +1 action. Puts another action card from your hand back in the pile, then draws 2 |
| Shuffling | When your deck runs out mid-draw, your discards become the new deck |
| Winner | The last family with anyone alive. If the last families fall in the same round, it's a draw |
| Escalation | Early signs (8 rounds), Things get worse (6), The end (4), then No way back, whose doom deck is all disasters and is dealt again whenever it runs out |
| Warnings | The disaster strikes at the end of the second round after the warning. Some are false alarms, and later stages have disasters with no warning |
| Comms | One sub-kit serves both flood and blackout |

## Balance

From 100 simulated games with four bots (`npm run simulate -- 100`). "Ready" means a family covered everything a disaster asked for, so nobody died.

| Stage | Ready |
| --- | --- |
| Early signs | 69% |
| Things get worse | 66% |
| The end | 58% |
| No way back | 26% |

By severity: minor 72%, major 43%, catastrophic 20%. Games last 22 to 45 rounds, half of them 32 or fewer, and 13% are draws.

What the tests showed:

- Extra picks alone make things worse late on, because supplies silt up the deck faster than they can be cached. They help once Stash caches 2.
- A fourth starting spot, or a sixth card in hand, raises overall readiness by about 7 points. Those are the next levers if the game feels too hard.
- A third warning round or a third action changes almost nothing.

Left out for now: Food shortage, trading and online play.
