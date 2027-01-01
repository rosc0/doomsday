import { actions, cardName, config, disasters, isSupply, subKits, supplies } from '../rules/data.ts';
import type { Action, GameState, Player } from '../rules/types.ts';
import { Icon } from './icons.tsx';

/** What a card does, in a sentence. */
export function explain(id: string): string {
  if (!isSupply(id)) return actions[id].text;
  if (supplies[id].wild) return 'Stands in for any supply you are missing.';
  const list = Object.values(subKits).filter((k) => k.needs.includes(id)).map((k) => {
    const rest = k.needs.filter((n) => n !== id).map((n) => supplies[n].name.toLowerCase());
    return `${k.name} (with ${rest.join(' and ')})`;
  });
  return `For ${list.join(', ')}.`;
}
/** Disasters a supply helps with, as colour stripes on the card. */
const helps = (id: string) => Object.entries(disasters)
  .filter(([, d]) => d.needs.some((n) => subKits[n].needs.includes(id))).map(([k]) => k);

export const Face = ({ id }: { id: string }) => (
  <>
    <Icon id={id} /><b>{cardName(id)}</b>
    <span className="stripes">{helps(id).map((k) => <i key={k} className={k} />)}</span>
  </>
);

export function Piles({ game, me, send }: { game: GameState; me: Player; send: (a: Action) => void }) {
  const top = game.faceUp[game.faceUp.length - 1];
  const off = me.picks < 1;
  return (
    <section className="piles" aria-label="Piles">
      <button disabled={off || !top} onClick={() => send({ type: 'takeFaceUp' })}>
        <span className="card supply">{top && <Face id={top} />}</span>
        <b>Take it</b><span>Into your hand</span>
      </button>
      <button disabled={off} onClick={() => send({ type: 'look', pile: 'supplies' })}>
        <span className="card back"><Icon id="crate" /></span>
        <b>Supplies</b><span>See {config.lookAt}, keep 1</span>
      </button>
      <button disabled={off || !game.actionPile.length} onClick={() => send({ type: 'look', pile: 'actions' })}>
        <span className="card back gold"><Icon id="bolt" /></span>
        <b>Actions</b><span>See {config.lookAt}, keep 1</span>
      </button>
    </section>
  );
}
