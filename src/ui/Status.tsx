import { acts, disasters, subKits } from '../rules/data.ts';
import { actOf, protection } from '../rules/game.ts';
import type { GameState, Person, Player } from '../rules/types.ts';
import { Figure, Icon, Sign } from './icons.tsx';

/** The round, and how many people each rival has left. */
export function Standing({ game, me, open }: { game: GameState; me: number; open: () => void }) {
  return (
    <button className="standing" onClick={open}>
      <b>Round {game.round}</b>
      {game.players.map((p, i) => i !== me && (
        <span key={p.name} className={p.out ? 'out' : ''} aria-label={`${p.name}: ${p.family.filter((f) => f.alive).length} alive`}>
          {p.name}<i aria-hidden="true">{p.family.map((f) => <em key={f.name} className={f.alive ? 'on' : ''} />)}</i>
        </span>
      ))}
    </button>
  );
}

export function Family({ family, shield }: { family: Person[]; shield: number }) {
  return (
    <ul className="family" aria-label="Your family">
      {family.map((f, i) => (
        <li key={f.name} className={f.alive ? '' : 'lost'}>
          <Figure index={i} /><div><b>{f.name}</b><span>{f.alive ? 'Alive' : 'Lost'}</span></div>
        </li>
      ))}
      {shield > 0 && <li className="shield"><Icon id="barricade" /><span>Saves {shield}</span></li>}
    </ul>
  );
}

export function Threat({ game, me }: { game: GameState; me: Player }) {
  const { pending } = game;
  const act = acts[actOf(game.round)];
  if (!pending) {
    return (
      <section className="threat clear">
        <p><b>{act.name}.</b> {act.kitsBreak ? 'Kits now break when they save you.' : act.sudden.length ? 'No warning, but stay ready.' : 'No warnings yet.'}</p>
      </section>
    );
  }
  const d = disasters[pending.disaster];
  const needs = d.severity[pending.severity];
  const { covered } = protection(me.caches[me.active], needs, me.hand);
  return (
    <section className="threat">
      <Sign id={pending.disaster} />
      <div>
        <h2>{pending.severity[0].toUpperCase() + pending.severity.slice(1)} {d.name.toLowerCase()} warning</h2>
        <p>{pending.rounds > 1 ? `${pending.rounds} rounds left to prepare.` : 'Strikes when this round ends.'} Your hand counts too.</p>
        <ul className="needs">
          {needs.map((n) => {
            const ok = covered.includes(n);
            return <li key={n} className={ok ? 'ok' : ''}><span aria-hidden="true">{ok ? '✓' : '✗'}</span> {subKits[n].name}<span className="sr">{ok ? ' ready' : ' missing'}</span></li>;
          })}
        </ul>
      </div>
    </section>
  );
}
