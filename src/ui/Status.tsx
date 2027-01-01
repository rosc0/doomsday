import { acts, config, disasters, subKits } from '../rules/data.ts';
import { actOf, covers } from '../rules/game.ts';
import type { GameState, Player } from '../rules/types.ts';
import { Sign } from './icons.tsx';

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

export function Threat({ game, me }: { game: GameState; me: Player }) {
  const { pending } = game;
  if (!pending) {
    return <section className="threat clear"><p><b>No warnings.</b> {game.round > config.roundsPerAct ? 'A disaster could still strike without one.' : 'Build up while it lasts.'}</p></section>;
  }
  const d = disasters[pending.disaster];
  return (
    <section className="threat">
      <Sign id={pending.disaster} />
      <div>
        <h2>{pending.severity[0].toUpperCase() + pending.severity.slice(1)} {d.name.toLowerCase()} warning</h2>
        <p>Strikes at the end of this round. This cache needs:</p>
        <ul className="needs">
          {d.severity[pending.severity].map((n) => {
            const ok = covers(me.caches[me.active], n);
            return <li key={n} className={ok ? 'ok' : ''}>{subKits[n].name}{ok ? ' ready' : ' missing'}</li>;
          })}
        </ul>
      </div>
    </section>
  );
}
