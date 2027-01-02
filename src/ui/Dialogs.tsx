import { useEffect, useRef, useState, type ReactNode } from 'react';
import { actions, acts, cardName, config, disasters, events, injuries, isSupply, plural, subKits, supplies } from '../rules/data.ts';
import { actOf, alive, badPlan, built, deckSize, defaultChoices, findCure, firstRound, freeBeds, protection, ranking, threat, winners } from '../rules/game.ts';
import type { Action, Cache, Choice, DoomCard, GameState, Outcome, Player } from '../rules/types.ts';
import { Shelf } from './CachePanel.tsx';
import { explain, treats } from './Cards.tsx';
import { Icon, Sign } from './icons.tsx';
import { outlook } from './Status.tsx';

type Send = (a: Action) => void;
const names = (ids: string[]) => ids.map((id) => subKits[id].name).join(', ');

function Dialog({ title, sign, small, children }: { title: string; sign?: string; small?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div className="veil">
      <div className={small ? 'dialog small' : 'dialog'} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        {sign && <Sign id={sign} />}
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** A doom card in full. Warnings tell the truth here, so only show them to someone who has earned it. */
function describe(c: DoomCard): { title: string; text: string; sign: string } {
  if (c.kind === 'event') return { title: events[c.event].name, text: events[c.event].text, sign: 'event' };
  const d = disasters[c.disaster];
  const what = `${c.severity} ${d.name.toLowerCase()}`;
  const needs = names(d.severity[c.severity]);
  if (c.kind === 'closer') return { title: `The ${d.name.toLowerCase()} is closer`, text: 'It strikes at the end of next round.', sign: c.disaster };
  if (c.kind === 'falseAlarm') return { title: 'False alarm', text: `The ${what} never came.`, sign: c.disaster };
  if (c.kind === 'disaster') return { title: `${what[0].toUpperCase()}${what.slice(1)}`, text: `You need: ${needs}.`, sign: c.disaster };
  return { title: `${what[0].toUpperCase()}${what.slice(1)} warning`, text: c.falseAlarm ? 'A false alarm. Nothing will happen.' : `It’s real. It needs: ${needs}.`, sign: c.disaster };
}

const list = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
const survivors = (p: Player) => (p.out ? 'Nobody left' : `${alive(p)} of ${p.family.length} alive${p.family.some((f) => f.hurt) ? `, ${p.family.filter((f) => f.hurt).length} hurt` : ''}`);

export function Look({ cards, have, keep }: { cards: string[]; have: string[]; keep: (i: number) => void }) {
  return (
    <Dialog title="Take one">
      <p>It goes into your hand.{isSupply(cards[0]) && ' The rest go on the face-up pile, where the next family can take them.'}</p>
      <div className="look">
        {cards.map((id, i) => (
          <button key={i} className={isSupply(id) ? 'supply' : 'action'} onClick={() => keep(i)}>
            <Icon id={id} /><span><b>{cardName(id)}</b>{isSupply(id) ? kitLines(id, have) : explain(id)}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

/** Each kit a supply goes into, ticking partners you already have. */
function kitLines(id: string, have: string[]): string {
  return Object.values(subKits).filter((k) => k.needs.includes(id)).map((k) =>
    `${k.name}, with ${list(k.needs.filter((n) => n !== id).map((n) => supplies[n].name.toLowerCase() + (have.includes(n) ? ' ✓' : '')))}`).join('. ') + treats(id);
}

const cures = (kind: string) => supplies[injuries[kind].cure].name.toLowerCase();

export function Brace({ game, me, send }: { game: GameState; me: Player; send: Send }) {
  const doom = game.doomNow;
  const needs = doom?.kind === 'disaster' ? disasters[doom.disaster].severity[doom.severity] : [];
  const missing = me.caches.map((c) => protection(c, needs, me.hand).missing.length);
  const [cache, setCache] = useState(missing.indexOf(Math.min(...missing)));
  const [choices, setChoices] = useState<Choice[]>(() => defaultChoices(me, cache, needs));
  if (doom?.kind !== 'disaster') return null;
  const set = (i: number, c: Choice) => setChoices(choices.map((old, j) => (j === i ? c : old)));
  const problem = badPlan(me, cache, needs, choices);
  const act = acts[actOf(game.round)];
  const fate = (i: number): string => {
    const c = choices[i];
    if (c === 'cover') return 'Nobody gets hurt.';
    if (c === 'shield') return 'Your barricade takes it.';
    const f = me.family[c];
    const before = choices.slice(0, i).includes(c);
    const { hurt } = subKits[needs[i]];
    return f.hurt || before ? `${f.name} is already hurt. This would kill them.` : `${f.name} ends up ${injuries[hurt].name.toLowerCase()}. ${plural(config.roundsToLive, 'round')} to get a bed and ${cures(hurt)}.`;
  };
  return (
    <Dialog title={describe(doom).title} sign={doom.disaster} small>
      <p>Spend supplies, or choose who takes the hit.</p>
      {me.caches.length > 1 && (
        <div className="pickcache" role="group" aria-label="Cache to use">
          {me.caches.map((_, i) => (
            <button key={i} aria-label={`Cache ${i + 1}`} aria-pressed={cache === i} onClick={() => { setCache(i); setChoices(defaultChoices(me, i, needs)); }}>{me.caches.length > 3 ? '' : 'Cache '}{i + 1}</button>
          ))}
        </div>
      )}
      {needs.map((n, i) => {
        const c = me.caches[cache];
        const kit = built(c, n);
        const full = kit && !c.subKits.includes(n);
        const can = protection(c, [n], me.hand).missing.length === 0;
        const breaks = kit && (full ? act.fullKitsBreak : act.kitsBreak);
        return (
          <section key={n} className="demand">
            <h3>{subKits[n].name}</h3>
            <button aria-pressed={choices[i] === 'cover'} disabled={!can} onClick={() => set(i, 'cover')}>
              {!can ? `Needs ${list(subKits[n].needs.map((x) => supplies[x].name.toLowerCase()))}` : kit ? `Use your ${full ? 'full kit' : 'kit'}${breaks ? ' (it will break)' : ''}` : `Use up ${list(subKits[n].needs.map((x) => supplies[x].name.toLowerCase()))}`}
            </button>
            <div className="people">
              {me.family.map((f, j) => f.alive && (
                <button key={j} className={f.hurt ? 'hurt' : ''} aria-pressed={choices[i] === j} onClick={() => set(i, j)}>{f.name}</button>
              ))}
              {me.shield > 0 && <button aria-pressed={choices[i] === 'shield'} onClick={() => set(i, 'shield')}>Block</button>}
            </div>
            <p>{fate(i)}</p>
          </section>
        );
      })}
      <p className="note" aria-live="polite">{problem}</p>
      <button className="go wide" disabled={!!problem} onClick={() => send({ type: 'brace', cache, choices })}>Face the {disasters[doom.disaster].name.toLowerCase()}</button>
    </Dialog>
  );
}

export function Patient({ me, person, send, close }: { me: Player; person: number; send: Send; close: () => void }) {
  const f = me.family[person];
  if (!f.hurt) {
    return (
      <Dialog title={`${f.name} is well`}>
        <p>If {f.name} gets hurt, you’ll need a medical bed and the right supply to save them.</p>
        <button className="go wide" onClick={close}>Close</button>
      </Dialog>
    );
  }
  const { name, cure } = injuries[f.hurt.kind];
  const has = !!findCure(me, person);
  const taken = me.family.find((x) => x.bed);
  return (
    <Dialog title={`${f.name} is ${name.toLowerCase()}`}>
      <p>{f.hurt.left} {f.hurt.left === 1 ? 'round' : 'rounds'} to live. Another hit would kill them.</p>
      <ul className="steps">
        <li className={f.bed ? 'ok' : ''}><Icon id="bed" /><span>{f.bed ? 'In the medical bed' : freeBeds(me) ? 'The bed is free' : taken ? `${taken.name} is in the bed` : 'You need a Medical bed card. Look in the action pile.'}</span></li>
        <li className={has ? 'ok' : ''}><Icon id={cure} /><span>{supplies[cure].name}{has ? ' ready' : ': find one and keep it in your hand or a cache'}</span></li>
      </ul>
      {!f.bed && <button className={`wide ${freeBeds(me) ? 'go' : ''}`} disabled={!freeBeds(me)} onClick={() => send({ type: 'useBed', person })}>Put in bed{config.bedRounds > 0 && ` (+${plural(config.bedRounds, 'round')})`}</button>}
      {f.bed && <button className={`wide ${has && me.actions ? 'go' : ''}`} disabled={!has || !me.actions} onClick={() => { send({ type: 'treat', person }); close(); }}>{me.actions || !has ? `Use ${supplies[cure].name.toLowerCase()} (1 action)` : 'No actions left this turn'}</button>}
      <button className="wide" onClick={close}>Close</button>
    </Dialog>
  );
}

function outcomeText(o: Outcome): string {
  const parts: string[] = [];
  if (o.lost.length) parts.push(`${list(o.lost)} died.${o.out ? ' Nobody is left.' : ''}`);
  for (const h of o.hurt) parts.push(`${h.name} is ${injuries[h.kind].name.toLowerCase()}.`);
  if (!parts.length) parts.push('Everyone is safe.');
  if (o.blocked) parts.push('A barricade helped.');
  if (o.broke.length) parts.push(`Broke: ${list(o.broke)}.`);
  return parts.join(' ');
}

export function Reveal({ game, me, send }: { game: GameState; me: number; send: Send }) {
  const doom = game.doomNow!;
  const coming = threat(game, game.players[me]);
  const { title, text, sign } = describe(doom);
  const news = game.log.filter((l) => l.round === game.round && /^(built|lost|found|opened|healed)/.test(l.text));
  return (
    <Dialog title={doom.kind === 'warning' ? `${disasters[doom.disaster].name} warning` : title} sign={sign}>
      {doom.kind === 'warning' ? <p>You have {plural(config.warningRounds, 'round')} to prepare.</p> : doom.kind !== 'disaster' && <p>{text}</p>}
      {coming && <p>{outlook(coming)}</p>}
      {(game.died.length > 0 || game.outcomes.length > 0) && (
        <ul className="results">
          {game.died.map((d, i) => <li key={`d${i}`} className="bad"><b>{game.players[d.player].name}:</b> {d.name} died, still {injuries[d.kind].name.toLowerCase()}.{game.players[d.player].out && ' Nobody is left.'}</li>)}
          {game.outcomes.map((o) => (
            <li key={o.player} className={o.lost.length ? 'bad' : o.hurt.length ? 'hurt' : 'good'}><b>{game.players[o.player].name}:</b> {outcomeText(o)}</li>
          ))}
        </ul>
      )}
      {news.length > 0 && <h3>This round</h3>}
      <ul className="news">
        {game.players.map((p, i) => {
          const lines = news.filter((l) => l.player === i).map((l) => l.text);
          return lines.length > 0 && <li key={i}><b>{p.name}</b> {lines.join(', ')}</li>;
        })}
      </ul>
      <button className="go wide" onClick={() => send({ type: 'continue' })}>{game.players.filter((p) => !p.out).length <= 1 || game.players[me].out ? 'See who won' : 'Next round'}</button>
    </Dialog>
  );
}

export function GameOver({ game, me, restart }: { game: GameState; me: number; restart: () => void }) {
  const won = winners(game);
  const title = !won.includes(me) ? 'Your family is gone' : won.length > 1 ? 'You fell together' : 'You outlived them all';
  const others = won.filter((i) => i !== me).map((i) => `the ${game.players[i].name}`);
  return (
    <Dialog title={title}>
      {others.length > 0 && <p>{won.includes(me) ? `It’s a draw with ${list(others)}.` : `${list(others).replace(/^t/, 'T')} ${won.length > 1 ? 'lasted longest, and fell together' : 'outlived everyone'}.`}</p>}
      <ol className="ranks">
        {ranking(game).map((i) => {
          const p = game.players[i];
          return <li key={i} className={i === me ? 'me' : ''}><b>{p.name}</b><span>{p.fellOn ? `Lasted ${p.fellOn} rounds` : survivors(p)}</span></li>;
        })}
      </ol>
      <button className="go wide" onClick={restart}>Play again</button>
    </Dialog>
  );
}

const Tally = ({ cards }: { cards: string[] }) => (
  <ul className="tally">
    {[...new Set(cards)].sort((a, b) => Number(isSupply(a)) - Number(isSupply(b)) || cardName(a).localeCompare(cardName(b))).map((id) => (
      <li key={id} className={isSupply(id) ? '' : 'action'}><Icon id={id} />{cardName(id)} <b>{cards.filter((c) => c === id).length}</b></li>
    ))}
  </ul>
);

export function DeckList({ me, close }: { me: Player; close: () => void }) {
  const used = [...me.discard, ...me.played];
  return (
    <Dialog title={`Your ${deckSize(me)} cards`}>
      <h3>Still to draw: {me.deck.length}</h3>
      {me.deck.length ? <Tally cards={me.deck} /> : <p>None. Your discards get shuffled next time you draw.</p>}
      <h3>Discarded: {used.length}</h3>
      {used.length ? <Tally cards={used} /> : <p>None yet.</p>}
      <h3>In your hand: {me.hand.length}</h3>
      <button className="go wide" onClick={close}>Close</button>
    </Dialog>
  );
}

export function PickTrash({ hand, not, pick, cancel }: { hand: string[]; not: number; pick: (i: number) => void; cancel: () => void }) {
  return (
    <Dialog title="Trash which?">
      <p>It leaves your deck, and you draw {plural(actions.trash.cards ?? 0, 'card')}.</p>
      <div className="look">
        {hand.map((id, i) => i !== not && !isSupply(id) && (
          <button key={i} className="action" onClick={() => pick(i)}><Icon id={id} /><span><b>{cardName(id)}</b>{explain(id)}</span></button>
        ))}
      </div>
      <button className="wide" onClick={cancel}>Cancel</button>
    </Dialog>
  );
}

export function Peek({ cards: list, close }: { cards: DoomCard[]; close: () => void }) {
  return (
    <Dialog title="Coming up">
      <ol className="peek">
        {list.map((c, i) => {
          const d = describe(c);
          return <li key={i}><Sign id={d.sign} /><div><b>{d.title}</b><p>{c.kind === 'disaster' ? 'Strikes with no warning.' : d.text}</p></div></li>;
        })}
      </ol>
      <button className="go wide" onClick={close}>Keep it quiet</button>
    </Dialog>
  );
}

export function PickRival({ game, me, pick, cancel }: { game: GameState; me: number; pick: (i: number) => void; cancel: () => void }) {
  return (
    <Dialog title="Sabotage who?">
      <p>Destroys one random loose supply. Built kits are safe.</p>
      <div className="choices">
        {game.players.map((p, i) => {
          const loose = p.caches.flatMap((c) => c.supplies).length;
          return i !== me && !p.out && (
            <button key={i} disabled={!loose} onClick={() => pick(i)}><b>{p.name}</b><span>{plural(loose, 'loose supply')}</span></button>
          );
        })}
      </div>
      <button className="wide" onClick={cancel}>Cancel</button>
    </Dialog>
  );
}

export function PickSupply({ me, pick, cancel }: { me: Player; pick: (cache: number, supply: number) => void; cancel: () => void }) {
  return (
    <Dialog title="Take out which?">
      <p>Tap a loose supply to put it in your hand.</p>
      {me.caches.map((c, i) => <div key={i}>{me.caches.length > 1 && <h3>Cache {i + 1}</h3>}<Shelf cache={c} pick={(s) => pick(i, s)} /></div>)}
      <button className="wide" onClick={cancel}>Cancel</button>
    </Dialog>
  );
}

export function KitList({ cache, close }: { cache: Cache; close: () => void }) {
  return (
    <Dialog title="Kit list">
      <p>Ticks show what this cache has.</p>
      {Object.entries(disasters).map(([id, d]) => (
        <section key={id} className="recipe">
          <h3 className={id}><Icon id={id} />{d.name}</h3>
          {d.needs.map((n) => (
            <div key={n}><b>{subKits[n].name}</b>
              {built(cache, n) ? <span className="ok">Built</span>
                : <span>{subKits[n].needs.map((x, i) => <span key={x}>{i > 0 && ' + '}<span className={cache.supplies.includes(x) ? 'ok' : ''}>{supplies[x].name}{cache.supplies.includes(x) && ' ✓'}</span></span>)}</span>}
            </div>
          ))}
          <p>Minor needs {names(d.severity.minor)}. Major needs {names(d.severity.major)}. Catastrophic needs all three.</p>
        </section>
      ))}
      <button className="go wide" onClick={close}>Close</button>
    </Dialog>
  );
}

export function Rivals({ game, me, close }: { game: GameState; me: number; close: () => void }) {
  return (
    <Dialog title="Other families">
      <p>Outlive all of them to win.</p>
      {game.players.map((p, i) => i !== me && (
        <div key={i}><h3>{p.name}: {survivors(p).toLowerCase()}</h3>{!p.out && p.caches.map((c, j) => <Shelf key={j} cache={c} />)}</div>
      ))}
      <button className="go wide" onClick={close}>Close</button>
    </Dialog>
  );
}

/** How long a kind of kit holds, from the first act that breaks it. */
const lasts = (kind: string, act: number) => (act < 0 ? `${kind} last all game.` : act === 0 ? `${kind} break when used.` : `${kind} last until round ${firstRound(act)}, then break when used.`);

export function Help({ close, restart }: { close: () => void; restart: () => void }) {
  return (
    <Dialog title="Outlive the others">
      <ol className="how">
        <li><b>Pick {plural(config.picksPerTurn, 'card')} a turn.</b> Take the face-up supply now, or look at {config.lookAt} supplies or actions and take one.</li>
        <li><b>Play action cards.</b> You get {plural(config.actionsPerTurn, 'action')} a turn. Stash and Big haul cache supplies. Combine makes small kits. The rarer Blueprint joins three into a full kit.</li>
        <li><b>Face disasters.</b> Use one cache and the supplies in your hand. For each thing it asks for, spend supplies or choose who takes the hit.</li>
        <li><b>Treat the hurt.</b> They have {plural(config.roundsToLive, 'round')}. Put them in a medical bed, then use the right supply. {!config.bedsLast && 'Each bed is for one patient. '}A second hit kills.</li>
      </ol>
      <p>Warnings don’t say how bad it will be. Lookout tells you, so you know when to save your supplies.</p>
      <p>{lasts('Small kits', acts.findIndex((a) => a.kitsBreak))} {lasts('Full kits', acts.findIndex((a) => a.fullKitsBreak))} The last family alive wins.</p>
      <button className="go wide" onClick={close}>Play</button>
      <button className="wide" onClick={restart}>Start a new game</button>
    </Dialog>
  );
}
