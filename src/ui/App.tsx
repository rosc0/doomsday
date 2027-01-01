import { useEffect, useState } from 'react';
import { runBots, styles } from '../rules/bots.ts';
import { cards, config } from '../rules/data.ts';
import { canPlay, createGame, reduce, score } from '../rules/game.ts';
import type { Action, GameState } from '../rules/types.ts';
import { CachePanel } from './CachePanel.tsx';
import { Brace, GameOver, Help, Peek, PickRival, Reveal, RivalView } from './Dialogs.tsx';
import { Shop } from './Shop.tsx';
import { RoundTrack, Threat } from './Status.tsx';

const SAVE = 'doomsday-1';
const ME = 0;
/** Actions that show nothing new, so they can be taken back. */
const UNDOABLE = new Set(['playMoney', 'buyCard', 'buySupply', 'buyCache', 'selectCache', 'scrap', 'craft', 'complete']);

function newGame(): GameState {
  const seed = Number(new URLSearchParams(location.search).get('seed')) || Date.now() % 2147483647;
  const bots = Object.entries(styles).map(([bot, { label }]) => ({ name: label, bot }));
  return createGame([{ name: 'You', bot: null }, ...bots], seed);
}
function load(): GameState | null {
  try { return JSON.parse(localStorage.getItem(SAVE) ?? 'null'); } catch { return null; }
}

export function App() {
  const [game, setGame] = useState(() => load() ?? newGame());
  const [past, setPast] = useState<GameState[]>([]);
  const [help, setHelp] = useState(() => !load());
  const [sabotage, setSabotage] = useState<number | null>(null);
  const [rival, setRival] = useState<number | null>(null);

  useEffect(() => { try { localStorage.setItem(SAVE, JSON.stringify(game)); } catch { /* play on without saving */ } }, [game]);

  const send = (action: Action) => {
    const next = reduce(game, action);
    if (next === game) return;
    setPast(UNDOABLE.has(action.type) ? [...past, game] : []);
    setGame(runBots(next));
  };
  const restart = () => { setPast([]); setGame(newGame()); };
  const undo = () => { setGame(past[past.length - 1]); setPast(past.slice(0, -1)); };

  const me = game.players[ME];
  const playHand = (i: number) => (cards[me.hand[i]].effect === 'sabotage' ? setSabotage(i) : send({ type: 'play', card: i }));
  const hasMoney = me.hand.some((id) => cards[id].type === 'money');

  return (
    <>
      <header>
        <h1>Doomsday</h1>
        <RoundTrack game={game} />
        <button className="quiet" onClick={() => setHelp(true)}>How to play</button>
      </header>
      <main>
        <div className="col">
          <Threat game={game} me={me} />
          <CachePanel game={game} me={me} send={send} />
          <section className="rivals" aria-label="Players">
            {game.players.map((p, i) => (
              <button key={i} onClick={() => setRival(i)} className={p.out ? 'out' : ''}>
                <b>{p.name}</b><span>{p.out ? 'Knocked out' : `${score(p)} points`}</span>
              </button>
            ))}
          </section>
        </div>
        <Shop game={game} me={me} send={send} />
      </main>

      <footer>
        <div className="purse">
          <span data-testid="money"><b>${me.money}</b> to spend</span>
          <span><b>{me.actions}</b> {me.actions === 1 ? 'action' : 'actions'}</span>
          {me.insurance > 0 && <span><b>{me.insurance}</b> insured</span>}
          <button className="quiet" disabled={!past.length} onClick={undo}>Undo</button>
        </div>
        <div className="hand">
          {me.hand.map((id, i) => (
            <button key={`${i}-${id}`} className={`card ${cards[id].type}`} disabled={!canPlay(me, i)} onClick={() => playHand(i)}>
              <b>{cards[id].name}</b><span>{cards[id].text}</span>
            </button>
          ))}
          {!me.hand.length && <p>Your hand is empty. Spend what you have, then end your turn.</p>}
        </div>
        <div className="turn">
          <button disabled={!hasMoney} onClick={() => send({ type: 'playMoney' })}>Play all money</button>
          <button className="go" onClick={() => send({ type: 'endTurn' })}>End turn</button>
        </div>
      </footer>

      {game.phase === 'brace' && <Brace key={game.round} game={game} me={me} send={send} />}
      {game.phase === 'reveal' && <Reveal game={game} me={ME} send={send} />}
      {game.phase === 'over' && <GameOver game={game} me={ME} restart={restart} />}
      {me.peek && <Peek cards={me.peek} close={() => send({ type: 'closePeek' })} />}
      {sabotage !== null && (
        <PickRival game={game} me={ME} cancel={() => setSabotage(null)}
          pick={(target) => { send({ type: 'play', card: sabotage, target }); setSabotage(null); }} />
      )}
      {rival !== null && <RivalView game={game} player={rival} close={() => setRival(null)} />}
      {help && <Help rounds={config.rounds} close={() => setHelp(false)} restart={() => { restart(); setHelp(false); }} />}
    </>
  );
}
