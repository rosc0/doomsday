import { useEffect, useRef, useState, type ReactNode } from 'react';
import { config, disasters, events, isSupply, subKits, supplies } from '../rules/data.ts';
import { alive, built, protection, ranking, score } from '../rules/game.ts';
import type { Action, Cache, DoomCard, GameState, Outcome, Player } from '../rules/types.ts';
import { Shelf } from './CachePanel.tsx';
import { explain, Face } from './Cards.tsx';
import { Icon, Sign } from './icons.tsx';

type Send = (a: Action) => void;
const names = (ids: string[]) => ids.map((id) => subKits[id].name).join(', ');
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function Dialog({ title, sign, children }: { title: string; sign?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div className="veil">
      <div className="dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box}>
        {sign && <Sign id={sign} />}
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

function describe(c: DoomCard): { title: string; text: string; sign: string } {
  if (c.kind === 'event') return { title: events[c.event].name, text: events[c.event].text, sign: 'event' };
  const d = disasters[c.disaster];
  const what = `${c.severity} ${d.name.toLowerCase()}`;
  const needs = names(d.severity[c.severity]);
  if (c.kind === 'falseAlarm') return { title: 'False alarm', text: `The ${what} never came.`, sign: c.disaster };
  if (c.kind === 'disaster') return { title: `${what[0].toUpperCase()}${what.slice(1)}`, text: `You need: ${needs}.`, sign: c.disaster };
  return { title: `Warning: ${what}`, text: `It strikes at the end of next round. You will need: ${needs}.`, sign: c.disaster };
}

const list = (words: string[]) => words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
const survivors = (p: Player) => (p.out ? 'Nobody left' : `${alive(p)} of ${p.family.length} alive`);

export function Look({ cards, keep }: { cards: string[]; keep: (i: number) => void }) {
  return (
    <Dialog title="Keep one">
      <p>It joins your deck for a later hand. The rest go on the face-up pile, where the next family can take them.</p>
      <div className="look">
        {cards.map((id, i) => (
          <button key={i} onClick={() => keep(i)}>
            <span className={`card ${isSupply(id) ? 'supply' : 'action'}`}><Face id={id} /></span><span>{explain(id)}</span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

export function Brace({ game, me, send }: { game: GameState; me: Player; send: Send }) {
  const doom = game.doomNow;
  const needs = doom?.kind === 'disaster' ? disasters[doom.disaster].severity[doom.severity] : [];
  const results = me.caches.map((c) => protection(c, needs));
  const fewest = Math.min(...results.map((r) => r.missing.length));
  const [cache, setCache] = useState(results.findIndex((r) => r.missing.length === fewest));
  if (doom?.kind !== 'disaster') return null;
  const { title, text } = describe(doom);
  const risk = (n: number) => {
    if (!n) return 'Everyone is safe';
    const harm = Math.max(0, n * config.harmPerMissing - me.shield);
    return harm ? `Your family takes ${harm} harm` : 'Your barricade holds';
  };
  return (
    <Dialog title={title} sign={doom.disaster}>
      <p>{text} {me.caches.length > 1 && 'Choose the cache to shelter with.'}</p>
      <div className="choices">
        {results.map((r, i) => (
          <button key={i} aria-pressed={cache === i} onClick={() => setCache(i)}>
            <b>{me.caches.length > 1 ? `Cache ${i + 1}` : 'Your cache'}</b>
            <span>{r.missing.length ? `Missing ${names(r.missing)}` : 'Has everything'}</span>
            {r.uses.length > 0 && <span>Uses up {list(r.uses.map((id) => supplies[id].name.toLowerCase()))}</span>}
            <strong>{risk(r.missing.length)}</strong>
          </button>
        ))}
      </div>
      <button className="go wide" onClick={() => send({ type: 'brace', cache })}>Face the {disasters[doom.disaster].name.toLowerCase()}</button>
    </Dialog>
  );
}

function outcomeText(o: Outcome): string {
  const parts: string[] = [];
  if (!o.missing.length) return 'Everyone is safe.';
  if (o.blocked) parts.push('The barricade took some of it.');
  if (o.hurt.length) parts.push(`${list(o.hurt)} got hurt.`);
  if (o.lost.length) parts.push(`${list(o.lost)} didn’t make it.`);
  return parts.join(' ');
}

export function Reveal({ game, me, send }: { game: GameState; me: number; send: Send }) {
  const doom = game.doomNow!;
  const { title, text, sign } = describe(doom);
  const news = game.log.filter((l) => l.round === game.round && /^(built|lost|found|healed|opened)/.test(l.text));
  const mine = game.outcomes.find((o) => o.player === me);
  return (
    <Dialog title={title} sign={sign}>
      {doom.kind !== 'disaster' && <p>{text}</p>}
      {mine && mine.missing.length > 0 && <p>You were missing {names(mine.missing)}.</p>}
      {game.outcomes.length > 0 && (
        <ul className="results">
          {game.outcomes.map((o) => (
            <li key={o.player} className={o.missing.length ? 'bad' : 'good'}><b>{game.players[o.player].name}</b> {outcomeText(o)}</li>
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
      <button className="go wide" onClick={() => send({ type: 'continue' })}>{game.round >= config.rounds ? 'See who won' : 'Next round'}</button>
    </Dialog>
  );
}

export function GameOver({ game, me, restart }: { game: GameState; me: number; restart: () => void }) {
  const order = ranking(game);
  return (
    <Dialog title={game.players[me].out ? 'Your family is gone' : order[0] === me ? 'Your family came through best' : `The ${game.players[order[0]].name} came through best`}>
      <ol className="ranks">
        {order.map((i) => {
          const p = game.players[i];
          return <li key={i} className={i === me ? 'me' : ''}><b>{p.name}</b><span>{survivors(p)}</span><strong>{score(p)}</strong></li>;
        })}
      </ol>
      <button className="go wide" onClick={restart}>Play again</button>
    </Dialog>
  );
}

export function Peek({ cards: list, close }: { cards: DoomCard[]; close: () => void }) {
  return (
    <Dialog title="Coming up">
      <ol className="peek">
        {list.map((c, i) => {
          const d = describe(c);
          return <li key={i}><Sign id={d.sign} /><div><b>{d.title}</b><p>{c.kind === 'warning' && c.falseAlarm ? 'This one is a false alarm.' : c.kind === 'event' ? d.text : c.kind === 'disaster' ? 'Strikes with no warning.' : 'This one is real.'}</p></div></li>;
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
            <button key={i} disabled={!loose} onClick={() => pick(i)}><b>{p.name}</b><span>{plural(loose, 'loose supply').replace('supplys', 'supplies')}</span></button>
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
      <p>You have {score(game.players[me])} points.</p>
      {game.players.map((p, i) => i !== me && (
        <div key={i}><h3>{p.name}: {score(p)} points, {survivors(p).toLowerCase()}</h3>{p.caches.map((c, j) => <Shelf key={j} cache={c} />)}</div>
      ))}
      <button className="go wide" onClick={close}>Close</button>
    </Dialog>
  );
}

export function Help({ close, restart }: { close: () => void; restart: () => void }) {
  const { points } = config;
  return (
    <Dialog title="Keep your family alive">
      <ol className="how">
        <li><b>Cache supplies.</b> You get five cards and {config.actionsPerTurn} actions a turn. Each supply you cache or card you play uses one.</li>
        <li><b>Pick once from the piles.</b> Take the face-up card now, or search {config.lookAt} face-down cards and keep one for later.</li>
        <li><b>Match sets.</b> A full set of loose supplies protects you once, then it’s used up. Play a Toolbox to build it into a kit that lasts.</li>
        <li><b>Survive.</b> Each round ends with a doom card. Every set you’re missing hurts someone, and a second hit loses them.</li>
      </ol>
      <p>Warnings give you one round to prepare. Some are false alarms.</p>
      <p>After {config.rounds} rounds, each healthy person is worth {points.health * config.healthEach} points, each hurt person {points.health}, each built set {points.subKit} and each complete kit {points.completeKit}.</p>
      <button className="go wide" onClick={close}>Play</button>
      <button className="wide" onClick={restart}>Start a new game</button>
    </Dialog>
  );
}
