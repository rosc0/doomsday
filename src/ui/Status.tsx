import { acts, config, disasters, subKits } from '../rules/data.ts';
import { actOf, protection } from '../rules/game.ts';
import type { GameState, Person, Player } from '../rules/types.ts';
import { Figure, Icon, Sign } from './icons.tsx';

export function RoundTrack({ game }: { game: GameState }) {
  return (
    <div className="track">
      <span>Round {game.round} of {config.rounds}: {acts[actOf(game.round)].name}</span>
      <div aria-hidden="true">
        {Array.from({ length: config.rounds }, (_, i) => (
          <i key={i} className={`act${actOf(i + 1)} ${i + 1 < game.round ? 'done' : i + 1 === game.round ? 'now' : ''}`} />
        ))}
      </div>
    </div>
  );
}

const state = (f: Person) => (f.health === config.healthEach ? 'well' : f.health > 0 ? 'hurt' : 'lost');
const words = { well: 'Safe', hurt: 'Hurt', lost: 'Lost' };

export function Family({ family, shield }: { family: Person[]; shield: number }) {
  return (
    <ul className="family" aria-label="Your family">
      {family.map((f, i) => (
        <li key={f.name} className={state(f)}>
          <Figure index={i} /><div><b>{f.name}</b><span>{words[state(f)]}</span></div>
        </li>
      ))}
      {shield > 0 && <li className="shield"><Icon id="barricade" /><span>Blocks {shield}</span></li>}
    </ul>
  );
}

export function Threat({ game, me }: { game: GameState; me: Player }) {
  const { pending } = game;
  if (!pending) {
    return <section className="threat clear"><p><b>No warnings.</b> {game.round > config.roundsPerAct ? 'A disaster could still strike without one.' : 'Stock up while it lasts.'}</p></section>;
  }
  const d = disasters[pending.disaster];
  const needs = d.severity[pending.severity];
  const { covered } = protection(me.caches[me.active], needs);
  return (
    <section className="threat">
      <Sign id={pending.disaster} />
      <div>
        <h2>{pending.severity[0].toUpperCase() + pending.severity.slice(1)} {d.name.toLowerCase()} warning</h2>
        <p>Strikes when this round ends.</p>
        <ul className="needs">
          {needs.map((n) => {
            const ok = covered.includes(n);
            return <li key={n} className={ok ? 'ok' : ''}>{subKits[n].name}{ok ? ' ready' : ' missing'}</li>;
          })}
        </ul>
      </div>
    </section>
  );
}
