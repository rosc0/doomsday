# Decisions made for the prototype

[DESIGN.md](DESIGN.md) is the original design. Where this page differs, this page is what the game does. Most numbers are in `src/data/config.json`.

## Changed from the original, at Ross's request (1 January 2027)

- **Your family is your health.** Disasters hurt people, not your deck.
- **No money.** Your deck is supplies and action cards. There is no shop.
- **You work from your hand of five.** Caching, combining and opening caches all need the right action card.
- **The supply piles hold only supplies, and every supply belongs to a kit.** One is face up, and one is face down with a choice from the top five.
- **Start with one cache, four at most.**
- **In a disaster you use one cache plus your current hand,** and for each thing it asks for you choose what to spend or who takes the hit.
- **A hit hurts, it doesn't kill.** You need a medical bed and the right supply, within a few rounds.
- **Intel matters.** Knowing how bad a disaster is lets you hold supplies back.
- **Combine makes small kits only.** The full kit needs a rarer card.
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
| Injuries | Each missing set tells you how someone gets hurt: wounded (first aid), sick (medicine) or freezing (sleeping bag) |
| Time to live | 3 rounds, and 2 more once in a bed. At zero they die |
| Medical bed | One-use card, one in the starting deck in place of Coffee. Each bed is for one patient, and you can have one set up at a time |
| Treating | Only in the bed. Costs 1 action and the supply, from your hand or any cache |
| Second hit | Kills someone already hurt. Each hit needs a different person unless everyone left is taking one |
| Barricade | Blocks one hit, when you choose |
| A turn | Draw 5, then 2 actions and 3 picks |
| Your hand | What you don't play stays in hand until the doom card, then is discarded at the start of your next turn |
| Face-up supplies | A pick takes the top card into your hand now |
| Face-down supplies | A pick looks at 5 and takes 1 into your hand. The other 4 go face up |
| Supply stock | 3 of each per player (9 batteries, and 4 or 5 of anything that treats people), so 282 with four families. At 1 each the piles were nearly empty by round 20 |
| Gaining action cards | A separate face-down pile: a pick looks at 5 and takes 1 into your hand. Added so decks can still grow |
| Caching | Stash caches up to 2 supplies, Big haul up to 3 |
| Combining | Combine builds every small kit it can in a cache. Blueprint (2 in the pile) joins a disaster's 3 small kits into the full kit. Field kit builds a small one straight from your hand. The supplies used go back to the pile |
| Loose supplies | A full set protects you once, split between cache and hand if need be, and is then used up |
| Built kits | From round 9 a small kit breaks when used. Full kits hold until round 22, then break too |
| Cache size | Supplies and sub-kits take 1 spot, complete kits take 2. Shelving adds 2 |
| One-use cards | Shelving, New cache, Medical bed, Supply run, Field kit and Barricade. They go back to the action pile when played |
| Trash | +1 action. Puts another action card from your hand back in the pile, then draws 2 |
| Shuffling | When your deck runs out mid-draw, your discards become the new deck |
| Winner | The last family with anyone alive. If the last families fall in the same round, it's a draw |
| Escalation | Early signs (8 rounds), Things get worse (7), The end (6), then No way back, whose doom deck is all disasters and is dealt again whenever it runs out |
| Warnings | Name the disaster, not its severity, and say it may be a false alarm. It strikes at the end of the second round after the warning. Later stages have disasters with no warning |
| Lookout | Shows the coming disaster's true severity and the next 3 doom cards, and that stays on screen |
| Comms | One sub-kit serves both flood and blackout |

## Finding the sweet spot

The settings screen changes almost every number here for the next game, and can test them with 100 bot games. "Copy my settings" gives a short text with only the changes, which `npm run simulate` also accepts. To make a set the new normal, change the files in `src/data`.

## Balance

From 100 simulated games with four bots (`npm run simulate -- 100`). "Ready" means a family could cover everything a disaster asked for.

| Stage | Ready |
| --- | --- |
| Early signs | 66% |
| Things get worse | 41% |
| The end | 40% |
| No way back | 23% |

| Round | 10 | 15 | 20 | 25 | 30 | 35 |
| --- | --- | --- | --- | --- | --- | --- |
| People alive per family | 4.0 | 3.9 | 3.6 | 3.3 | 2.8 | 1.6 |

Half of games end by round 38, and about 10% are draws (over 400 games). About 70% of injuries are healed.

What the tests showed:

- With a bed that lasts forever, nobody died for 20 rounds and then everyone collapsed at once. Making each bed serve one patient, and putting more sudden disasters in the middle of the game, spread the losses out.
- A bot that sometimes takes a hit on purpose to save supplies wins about as often as the ones that always cover (27% against 24 to 25%, over 400 games), so neither is clearly better.
- Bots don't use intel to decide when to gamble. That is untested.
- A fourth starting cache spot or a sixth card in hand are the next levers if it feels too hard.

Left out for now: Food shortage, trading and online play.
