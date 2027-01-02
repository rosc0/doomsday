import { useEffect, useRef, useState } from 'react';
import { runBots } from '../rules/bots.ts';
import { actions, applySettings, cardName, config, isSupply } from '../rules/data.ts';
import { blocked, createGame, findCure, freeBeds, reduce } from '../rules/game.ts';
import type { Action, GameState } from '../rules/types.ts';
import { CachePanel } from './CachePanel.tsx';
import { DeckCount, explain, Face, Piles, Riffle, supplyInReach } from './Cards.tsx';
import { Brace, DeckList, GameOver, Help, KitList, Look, Peek, PickRival, PickSupply, Patient, PickTrash, Reveal, Rivals } from './Dialogs.tsx';
import { Icon } from './icons.tsx';
import { savedSettings, Settings } from './Settings.tsx';
import { Camp, Family, Standing, Threat } from './Status.tsx';

const SAVE = 'doomsday-6';
const ME = 0;
const SEATS = [
  { name: 'You', bot: null },
  { name: 'Hoopers', bot: 'specialist' }, { name: 'Flints', bot: 'generalist' }, { name: 'Marlowes', bot: 'engineer' },
];
/** Actions that show nothing new, so they can be taken back. */
const UNDOABLE = new Set(['cache', 'selectCache']);

function newGame() {
  applySettings(savedSettings());
  return createGame(SEATS.slice(0, config.rivals + 1), Number(new URLSearchParams(location.search).get('seed')) || Date.now() % 2147483647);
}
/** The saved game, with the settings it was started with put in play. */
function load(): GameState | null {
  try {
    const game = JSON.parse(localStorage.getItem(SAVE) ?? 'null') as GameState | null;
    if (game) applySettings(game.settings ?? {});
    return game;
  } catch { return null; }
}

function localStorageHas(key: string): boolean {
  try { return localStorage.getItem(key) !== null; } catch { return false; }
}

export function App() {
  const [game, setGame] = useState(() => load() ?? newGame());
  const [past, setPast] = useState<GameState[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [dialog, setDialog] = useState<'help' | 'kits' | 'rivals' | 'sabotage' | 'repack' | 'trash' | 'deck' | 'settings' | null>(() => (localStorageHas(SAVE) ? null : 'help'));

  const [patient, setPatient] = useState<number | null>(null);

  useEffect(() => { try { localStorage.setItem(SAVE, JSON.stringify(game)); } catch { /* play on without saving */ } }, [game]);

  const send = (action: Action) => {
    const next = reduce(game, action);
    if (next === game) return;
    setPast(UNDOABLE.has(action.type) ? [...past, game] : []);
    if (action.type !== 'selectCache') setSelected(null);
    let after = runBots(next);
    // With nobody left to play for, let the rivals finish and show the result.
    while (action.type === 'continue' && after.players[ME].out && after.phase !== 'over') after = runBots(reduce(after, action));
    setGame(after);
  };
  const close = () => setDialog(null);
  const restart = () => { setPast([]); setSelected(null); setGame(newGame()); close(); };
  const undo = () => { setGame(past[past.length - 1]); setPast(past.slice(0, -1)); setSelected(null); };

  const me = game.players[ME];
  const shufflesSeen = useRef(me.shuffles);
  const card = selected === null ? undefined : me.hand[selected];
  const why = selected === null || !card ? null : blocked(game, me, selected);
  const use = () => {
    if (selected === null || !card) return;
    if (isSupply(card)) return send({ type: 'cache', card: selected });
    const { effect } = actions[card];
    if (effect === 'sabotage') return setDialog('sabotage');
    if (effect === 'repack') return setDialog('repack');
    if (effect === 'trash') return setDialog('trash');
    send({ type: 'play', card: selected });
  };
  const canStash = me.stash > 0 && me.hand.some((_, i) => isSupply(me.hand[i]) && !blocked(game, me, i));
  const canTreat = me.family.findIndex((f, i) => f.bed && me.actions > 0 && findCure(me, i));
  const needsBed = freeBeds(me) > 0 ? me.family.findIndex((f) => f.hurt && !f.bed) : -1;
  const idle = me.picks < 1 && canTreat < 0 && needsBed < 0 && !canStash && !me.hand.some((_, i) => !blocked(game, me, i));
  const hint = canTreat >= 0 ? `You can treat ${me.family[canTreat].name}. Tap them.`
    : needsBed >= 0 ? `${me.family[needsBed].name} needs the bed. Tap them.`
    : canStash ? `Choose a supply to cache. ${me.stash} left.`
    : idle ? 'Nothing left to do. Your hand stays with you until the doom card.' : me.shuffled ? `Your discards were shuffled into a new deck of ${me.shuffled} cards.` : 'Tap a card to see what it does.';

  return (
    <>
      <header>
        <h1>Doomsday</h1>
        <nav>
          <button className="quiet" aria-label="Settings" onClick={() => setDialog('settings')}><Icon id="gear" /></button>
          <button className="quiet" onClick={() => setDialog('help')}>Help</button>
        </nav>
        <Standing game={game} me={ME} open={() => setDialog('rivals')} />
      </header>
      <main>
        <div className="col">
          <Threat game={game} me={me} />
          <Family me={me} open={setPatient} />
          <Camp me={me} />
          <Piles game={game} me={me} send={send} />
        </div>
        <CachePanel me={me} send={send} showKits={() => setDialog('kits')} />
      </main>

      <footer>
        {me.shuffled > 0 && me.shuffles > shufflesSeen.current && <Riffle key={me.shuffles} count={me.shuffled} />}
        <div className="purse">
          <DeckCount me={me} open={() => setDialog('deck')} />
          <span className="left" data-testid="left"><b>{me.actions}</b> {me.actions === 1 ? 'action' : 'actions'} <b>{me.picks}</b> {me.picks === 1 ? 'pick' : 'picks'}</span>
        </div>
        <div className="hand" role="group" aria-label="Your hand">
          {me.hand.map((id, i) => (
            <button key={`${i}-${id}`} aria-pressed={selected === i} onClick={() => setSelected(selected === i ? null : i)}
              className={`card ${isSupply(id) ? 'supply' : 'action'} ${canStash && isSupply(id) ? 'ready' : ''}`}><Face id={id} have={supplyInReach(me)} /></button>
          ))}
          {!me.hand.length && <p>Your hand is empty.</p>}
        </div>
        <p className="about" aria-live="polite">
          {card ? <><b>{cardName(card)}.</b> {isSupply(card) ? explain(card) : why ?? explain(card)}{isSupply(card) && why && ` ${why}`}</>
            : hint}
        </p>
        <div className="turn">
          {past.length > 0 && !card ? <button onClick={undo}>Undo</button>
            : <button className={card && !why ? 'go' : ''} disabled={!card || !!why} onClick={use}>{card && !isSupply(card) ? 'Play it' : 'Cache it'}</button>}
          <button className={idle ? 'go' : ''} onClick={() => send({ type: 'endTurn' })}>End turn</button>
        </div>
      </footer>

      {me.look && <Look cards={me.look} have={supplyInReach(me)} keep={(index) => send({ type: 'keep', index })} />}
      {me.peek && <Peek cards={me.peek} close={() => send({ type: 'closePeek' })} />}
      {game.phase === 'brace' && <Brace key={game.round} game={game} me={me} send={send} />}
      {game.phase === 'reveal' && <Reveal game={game} me={ME} send={send} />}
      {game.phase === 'over' && <GameOver game={game} me={ME} restart={restart} />}
      {dialog === 'sabotage' && selected !== null && (
        <PickRival game={game} me={ME} cancel={close} pick={(target) => { send({ type: 'play', card: selected, target }); close(); }} />
      )}
      {dialog === 'repack' && selected !== null && (
        <PickSupply me={me} cancel={close} pick={(cache, supply) => { send({ type: 'play', card: selected, from: { cache, supply } }); close(); }} />
      )}
      {dialog === 'trash' && selected !== null && (
        <PickTrash hand={me.hand} not={selected} cancel={close} pick={(trash) => { send({ type: 'play', card: selected, trash }); close(); }} />
      )}
      {patient !== null && <Patient me={me} person={patient} send={send} close={() => setPatient(null)} />}
      {dialog === 'deck' && <DeckList me={me} close={close} />}
      {dialog === 'kits' && <KitList cache={me.caches[me.active]} close={close} />}
      {dialog === 'rivals' && <Rivals game={game} me={ME} close={close} />}
      {dialog === 'settings' && <Settings close={close} play={restart} />}
      {dialog === 'help' && <Help close={close} restart={restart} />}
    </>
  );
}
