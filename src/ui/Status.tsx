import { acts, disasters, injuries, subKits } from '../rules/data.ts';
import { actOf, findCure, freeBeds, protection, threat } from '../rules/game.ts';
import type { DoomCard, GameState, Player, Severity } from '../rules/types.ts';
import { Figure, Icon, Sign } from './icons.tsx';

/** The round, and how many people each rival has left. */
export function Standing({ game, me, open }: { game: GameState; me: number; open: () => void }) {
  return (
    <button className="standing" onClick={open}>
      <b>Round {game.round}</b>
      {game.players.map((p, i) => i !== me && (
        <span key={p.name} className={p.out ? 'out' : ''} aria-label={`${p.name}: ${p.family.filter((f) => f.alive).length} alive`}>
          {p.name}<i aria-hidden="true">{p.family.map((f) => <em key={f.name} className={f.hurt ? 'on hurt' : f.alive ? 'on' : ''} />)}</i>
        </span>
      ))}
    </button>
  );
}

/** The family. Anyone hurt shows what's wrong and how long they have. */
export function Family({ me, open }: { me: Player; open: (person: number) => void }) {
  return (
    <div className="family" role="group" aria-label="Your family">
      {me.family.map((f, i) => (
        <button key={f.name} disabled={!f.alive} onClick={() => open(i)}
          className={!f.alive ? 'lost' : !f.hurt ? '' : f.bed && findCure(me, i) ? 'hurt ready' : 'hurt'}>
          {f.bed ? <Icon id="bed" /> : <Figure index={i} />}
          <span><b>{f.name}</b>{!f.alive ? 'Lost' : f.hurt ? <>{injuries[f.hurt.kind].name}<br />{f.hurt.left} left<span className="sr"> rounds to live</span></> : 'Well'}</span>
        </button>
      ))}
    </div>
  );
}
/** Things standing ready in camp. */
export function Camp({ me }: { me: Player }) {
  const free = freeBeds(me);
  if (!free && !me.shield) return null;
  return (
    <p className="camp">
      {free > 0 && <span><Icon id="bed" />Bed free</span>}
      {me.shield > 0 && <span><Icon id="barricade" />Blocks {me.shield} {me.shield === 1 ? 'hit' : 'hits'}</span>}
    </p>
  );
}

const short = (c: DoomCard) => (c.kind === 'event' ? 'an event' : `${c.severity} ${disasters[c.disaster].name.toLowerCase()}${c.kind === 'warning' && c.falseAlarm ? ' (false alarm)' : ''}`);
const Intel = ({ next }: { next: DoomCard[] }) => next.length > 0 && <p className="intel"><Icon id="lookout" />Next: {next.map(short).join(', then ')}.</p>;
const or = (words: string[]) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`);

/** What the warning means to this player, without giving away what they don't know. */
export function outlook(t: NonNullable<ReturnType<typeof threat>>): string {
  if (t.falseAlarm === true) return 'Your intel says it’s a false alarm.';
  if (t.known) return `Your intel says it’s ${t.possible[0]}, and it’s real.`;
  return `Could be ${or(t.possible)}${t.falseAlarm ? ', or a false alarm' : ''}.`;
}

export function Threat({ game, me }: { game: GameState; me: Player }) {
  const pending = threat(game, me);
  const act = acts[actOf(game.round)];
  if (!pending) {
    return (
      <section className="threat clear">
        <p><b>{act.name}.</b> {act.fullKitsBreak ? 'All kits now break when used.' : act.kitsBreak ? 'Small kits now break when used.' : Object.values(act.sudden).some((n) => n > 0) ? 'No warning, but stay ready.' : 'No warnings yet.'}</p>
        <Intel next={me.intel.next} />
      </section>
    );
  }
  const d = disasters[pending.disaster];
  const worst = pending.possible[pending.possible.length - 1];
  const needs = pending.falseAlarm === true ? [] : d.severity[worst];
  const { covered } = protection(me.caches[me.active], needs, me.hand);
  /** The mildest version that asks for this. */
  const from = (n: string): Severity => pending.possible.find((x) => d.severity[x].includes(n))!;
  return (
    <section className="threat">
      <Sign id={pending.disaster} />
      <div>
        <h2>{d.name} warning</h2>
        <p>{pending.rounds > 1 ? `${pending.rounds} rounds left.` : 'Strikes when this round ends.'} {outlook(pending)}</p>
        <ul className="needs">
          {needs.map((n) => {
            const ok = covered.includes(n);
            return (
              <li key={n} className={ok ? 'ok' : ''}>
                <span aria-hidden="true">{ok ? '✓' : '✗'}</span> {subKits[n].name}{from(n) !== pending.possible[0] && <small> if {from(n)}</small>}
                <span className="sr">{ok ? ' ready' : ' missing'}</span>
              </li>
            );
          })}
        </ul>
        <Intel next={me.intel.next} />
      </div>
    </section>
  );
}
