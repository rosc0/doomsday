import { actions, actionText, cardName, config, disasters, injuries, isSupply, subKits, supplies } from '../rules/data.ts';
import type { Action, GameState, Player } from '../rules/types.ts';
import { Icon } from './icons.tsx';

/** Who a supply can treat, if anyone. */
export function treats(id: string): string {
  const injury = Object.values(injuries).find((x) => x.cure === id);
  return injury ? `. Treats someone ${injury.name.toLowerCase()}` : '';
}
/** What a card does, in a sentence. */
export function explain(id: string): string {
  if (!isSupply(id)) return actionText(id) + (actions[id].singleUse ? ' One use, then it leaves your deck.' : '');
  const list = Object.values(subKits).filter((k) => k.needs.includes(id)).map((k) => {
    const rest = k.needs.filter((n) => n !== id).map((n) => supplies[n].name.toLowerCase());
    return `${k.name} (with ${rest.join(' and ')})`;
  });
  return `For ${list.join(', ')}${treats(id)}.`;
}
/** Disasters a supply helps with, as colour stripes on the card. */
const helps = (id: string) => Object.entries(disasters)
  .filter(([, d]) => d.needs.some((n) => subKits[n].needs.includes(id))).map(([k]) => k);

/** The kits a supply goes into, and what it pairs with. Partners you already have turn green. */
function KitInfo({ id, have }: { id: string; have: string[] }) {
  const kits = Object.values(subKits).filter((k) => k.needs.includes(id));
  return (
    <span className="pair">
      {kits.length === 1 ? kits[0].name : `${kits.length} kits`}
      <span>{kits.length === 1 && '+'}{kits.flatMap((k) => k.needs).filter((n) => n !== id).map((n) => <i key={n} className={have.includes(n) ? 'got' : ''}><Icon id={n} /></i>)}</span>
    </span>
  );
}

/** `have` is the supplies in your hand and open cache. */
export const Face = ({ id, have = [] }: { id: string; have?: string[] }) => (
  <>
    <Icon id={id} /><b>{cardName(id)}</b>
    {isSupply(id) ? <KitInfo id={id} have={have} /> : actions[id].singleUse && <small>One use</small>}
    <span className="stripes">{helps(id).map((k) => <i key={k} className={k} />)}</span>
  </>
);
export const supplyInReach = (p: Player) => [...p.hand.filter(isSupply), ...p.caches[p.active].supplies];

export function Piles({ game, me, send }: { game: GameState; me: Player; send: (a: Action) => void }) {
  const top = game.faceUp[game.faceUp.length - 1];
  const off = me.picks < 1;
  return (
    <section className="piles" aria-label="Piles">
      <button disabled={off || !top} onClick={() => send({ type: 'takeFaceUp' })}>
        <span className="card supply">{top && <Face id={top} have={supplyInReach(me)} />}</span>
        <b>Take it</b><span>Into your hand</span>
      </button>
      <button disabled={off || !top} onClick={() => send({ type: 'look', pile: 'supplies' })}>
        <span className="card back"><Icon id="crate" /></span>
        <b>Supplies</b><span>See {config.lookAt}, take 1</span>
      </button>
      <button disabled={off || !game.actionPile.length} onClick={() => send({ type: 'look', pile: 'actions' })}>
        <span className="card back gold"><Icon id="bolt" /></span>
        <b>Actions</b><span>See {config.lookAt}, take 1</span>
      </button>
    </section>
  );
}

/** Draw and discard piles, with counts. */
export function DeckCount({ me, open }: { me: Player; open: () => void }) {
  return (
    <button className="deck" onClick={open}>
      <span key={me.shuffles} className={me.shuffled ? 'chip fresh' : 'chip'}>{me.deck.length}</span>Deck
      <span className="chip used">{me.discard.length + me.played.length}</span>Discard
    </button>
  );
}

/** Plays once over the hand when the discard pile becomes the new deck. */
export const Riffle = ({ count }: { count: number }) => (
  <div className="riffle" aria-hidden="true">
    <div>{Array.from({ length: 6 }, (_, i) => <i key={i} style={{ animationDelay: `${i * 70}ms` }} />)}</div>
    <b>Shuffling {count} cards</b>
  </div>
);
