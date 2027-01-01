import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cards, config, disasters, events, subKits } from '../rules/data.ts';
import { check, deckSize, ranking, score } from '../rules/game.ts';
import type { Action, DoomCard, GameState, Outcome, Player } from '../rules/types.ts';
import { Shelf } from './CachePanel.tsx';
import { Sign } from './icons.tsx';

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

export function Brace({ game, me, send }: { game: GameState; me: Player; send: Send }) {
  const [cache, setCache] = useState(0);
  const doom = game.doomNow;
  if (doom?.kind !== 'disaster') return null;
  const { title, text } = describe(doom);
  const loss = (n: number) => {
    if (!n) return 'Fully covered';
    const lost = Math.max(0, n * config.cardsLostPerMissing - me.insurance);
    if (!lost) return 'Insurance covers the loss';
    return doom.severity === 'minor' ? `Draw ${plural(lost, 'card')} fewer next turn` : `${plural(lost, 'card')} destroyed`;
  };
  const all = check(me, doom.disaster, doom.severity, 0, true);
  return (
    <Dialog title={title} sign={doom.disaster}>
      <p>{text} Choose the cache to rely on.</p>
      <div className="choices">
        {me.caches.map((_, i) => {
          const r = check(me, doom.disaster, doom.severity, i, false);
          return (
            <button key={i} aria-pressed={cache === i} onClick={() => setCache(i)}>
              <b>Cache {i + 1}</b><span>{r.missing.length ? `Missing ${names(r.missing)}` : 'Has everything'}</span>
              <strong>{loss(r.missing.length)}</strong>
            </button>
          );
        })}
        {me.caches.length > 1 && me.transfers > 0 && (
          <button aria-pressed={cache === -1} onClick={() => setCache(-1)}>
            <b>Combine all caches</b><span>Uses an emergency transfer ({me.transfers} left)</span>
            <strong>{loss(all.missing.length)}</strong>
          </button>
        )}
      </div>
      <button className="go wide" onClick={() => send({ type: 'brace', cache: Math.max(0, cache), transfer: cache === -1 })}>Face the {disasters[doom.disaster].name.toLowerCase()}</button>
    </Dialog>
  );
}

function outcomeText(o: Outcome): string {
  if (o.out) return 'Knocked out';
  if (!o.missing.length) return 'Survived unharmed';
  const parts = [`missing ${names(o.missing)}`];
  if (o.blocked) parts.push(`insurance blocked ${o.blocked}`);
  if (o.handLoss) parts.push(`draws ${o.handLoss} fewer next turn`);
  if (o.destroyed.length) parts.push(`lost ${o.destroyed.map((id) => cards[id].name).join(', ')}`);
  const text = parts.join('; ');
  return text[0].toUpperCase() + text.slice(1);
}

export function Reveal({ game, me, send }: { game: GameState; me: number; send: Send }) {
  const doom = game.doomNow!;
  const { title, text, sign } = describe(doom);
  const news = game.log.filter((l) => l.round === game.round && !/^played/.test(l.text));
  return (
    <Dialog title={title} sign={sign}>
      {doom.kind !== 'disaster' && <p>{text}</p>}
      {game.outcomes.length > 0 && (
        <ul className="results">
          {game.outcomes.map((o) => (
            <li key={o.player} className={o.missing.length ? 'bad' : 'good'}>
              <b>{game.players[o.player].name}</b> {outcomeText(o)}
              {o.player === me && o.usedUp.length > 0 && ` Used up: ${names(o.usedUp)}.`}
            </li>
          ))}
        </ul>
      )}
      <h3>This round</h3>
      <ul className="news">
        {game.players.map((p, i) => {
          const lines = news.filter((l) => l.player === i).map((l) => l.text);
          return (!p.out || lines.length > 0) && <li key={i}><b>{p.name}</b> {lines.join(', ') || 'saved their strength'}</li>;
        })}
      </ul>
      <button className="go wide" onClick={() => send({ type: 'continue' })}>{game.round >= config.rounds ? 'See who won' : 'Next round'}</button>
    </Dialog>
  );
}

export function GameOver({ game, me, restart }: { game: GameState; me: number; restart: () => void }) {
  const order = ranking(game);
  return (
    <Dialog title={game.players[me].out ? 'You didn’t make it' : order[0] === me ? 'You survived best' : `${game.players[order[0]].name} wins`}>
      <ol className="ranks">
        {order.map((i) => {
          const p = game.players[i];
          const kits = p.caches.flatMap((c) => c.kits).length;
          return <li key={i} className={i === me ? 'me' : ''}><b>{p.name}</b><span>{p.out ? 'Knocked out' : plural(kits, 'complete kit')}</span><strong>{score(p)}</strong></li>;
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
      <p>Destroys one random loose supply. Kits are safe.</p>
      <div className="choices">
        {game.players.map((p, i) => i !== me && !p.out && (
          <button key={i} onClick={() => pick(i)}><b>{p.name}</b><span>{plural(p.caches.flatMap((c) => c.supplies).length, 'loose item')}</span><strong>{score(p)} points</strong></button>
        ))}
      </div>
      <button className="wide" onClick={cancel}>Cancel</button>
    </Dialog>
  );
}

export function RivalView({ game, player, close }: { game: GameState; player: number; close: () => void }) {
  const p = game.players[player];
  return (
    <Dialog title={p.name}>
      <p>{score(p)} points, {plural(deckSize(p), 'card')} in deck, {plural(p.transfers, 'emergency transfer')}.</p>
      {p.caches.map((c, i) => <div key={i}><h3>Cache {i + 1}</h3><Shelf cache={c} /></div>)}
      <button className="go wide" onClick={close}>Close</button>
    </Dialog>
  );
}

export function Help({ rounds, close, restart }: { rounds: number; close: () => void; restart: () => void }) {
  return (
    <Dialog title="Build. Cache. Survive.">
      <ol className="how">
        <li><b>Play cards</b> from your hand for money and extra draws.</li>
        <li><b>Buy</b> better cards for your deck, or supplies for your cache.</li>
        <li><b>Craft</b> supplies into sub-kits, then three sub-kits into a complete kit.</li>
        <li><b>Survive</b> what the Doom Deck reveals after each round. Warnings give you one round to prepare, but some are false alarms.</li>
      </ol>
      <p>When a disaster strikes, you rely on one cache. Each missing sub-kit costs you a card. Sub-kits are used up; complete kits last all game.</p>
      <p>Most points after {rounds} rounds wins: {config.points.completeKit} for a complete kit, {config.points.subKit} for a sub-kit, {config.points.extraCache} for an extra cache, and up to {config.points.survived.catastrophic} for surviving a disaster unharmed.</p>
      <button className="go wide" onClick={close}>Play</button>
      <button className="wide" onClick={restart}>Start a new game</button>
    </Dialog>
  );
}
