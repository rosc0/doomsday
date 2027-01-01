import assert from 'node:assert/strict';
import { test } from 'node:test';
import { botAction, runBots } from '../src/rules/bots.ts';
import { acts, cards, config, disasters, events, subKits, supplies } from '../src/rules/data.ts';
import { createGame, deckSize, reduce, score, slotsUsed } from '../src/rules/game.ts';
import type { Action, DoomCard, GameState } from '../src/rules/types.ts';

const people = (n = 2) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, bot: null }));
const play = (s: GameState, ...actions: Action[]) => actions.reduce((t, a) => {
  const next = reduce(t, a);
  assert.notEqual(next, t, `not allowed: ${JSON.stringify(a)}`);
  return next;
}, s);
const refused = (s: GameState, a: Action) => assert.equal(reduce(s, a), s);
const end: Action = { type: 'endTurn' };
/** A game where the given card is the next one revealed. */
function withDoom(card: DoomCard, n = 2) {
  const s = createGame(people(n), 1);
  s.doomDecks[0].push(card);
  return s;
}
const disaster = (severity: 'minor' | 'major' | 'catastrophic'): DoomCard => ({ kind: 'disaster', disaster: 'flood', severity });

test('data refers only to things that exist', () => {
  for (const k of Object.values(subKits)) for (const n of k.needs) assert.ok(supplies[n], n);
  for (const d of Object.values(disasters)) {
    for (const n of [...d.needs, ...Object.values(d.severity).flat()]) assert.ok(subKits[n], n);
    for (const list of Object.values(d.severity)) for (const n of list) assert.ok(d.needs.includes(n), n);
  }
  for (const a of acts) for (const e of a.events) assert.ok(events[e], e);
  for (const id of Object.keys(config.startingDeck)) assert.ok(cards[id], id);
});

test('each turn draws a hand, and unspent money is lost', () => {
  let s = createGame(people(), 1);
  assert.equal(s.players[0].hand.length, 5);
  s = play(s, { type: 'playMoney' });
  assert.ok(s.players[0].money > 0);
  s = play(s, end);
  assert.equal(s.current, 1);
  assert.equal(s.players[0].money, 0);
  assert.equal(deckSize(s.players[0]), 10);
});

test('actions run out', () => {
  const s = createGame(people(), 1);
  s.players[0].hand = ['research', 'research'];
  refused(play(s, { type: 'play', card: 0 }), { type: 'play', card: 0 });
});

test('buying needs money, stock and room', () => {
  const s = createGame(people(), 1);
  refused(s, { type: 'buySupply', id: 'rope' });
  refused(s, { type: 'buyCard', id: 'cash' });
  s.players[0].money = 50;
  const t = play(s, { type: 'buySupply', id: 'rope' }, { type: 'buySupply', id: 'rope' });
  assert.equal(t.stock.rope, 0);
  refused(t, { type: 'buySupply', id: 'rope' });
  t.players[0].caches[0].capacity = 2;
  refused(t, { type: 'buySupply', id: 'soap' });
});

test('supplies become a sub-kit, and duct tape fills a gap', () => {
  const s = createGame(people(), 1);
  s.players[0].caches[0].supplies = ['filter', 'tape', 'soap'];
  const t = play(s, { type: 'craft', id: 'water' });
  assert.deepEqual(t.players[0].caches[0].supplies, ['soap']);
  assert.deepEqual(t.players[0].caches[0].subKits, ['water']);
  refused(t, { type: 'craft', id: 'water' });
});

test('sub-kits become a complete kit that outlasts disasters', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[0].money = 2;
  s.players[0].caches[0].subKits = ['water', 'evacuation', 'comms'];
  s = play(s, { type: 'complete', id: 'flood' });
  assert.equal(slotsUsed(s.players[0].caches[0]), 2);
  s = play(s, end, end, { type: 'brace', cache: 0, transfer: false });
  assert.deepEqual(s.players[0].caches[0].kits, ['flood']);
  assert.equal(s.outcomes[0].missing.length, 0);
  assert.equal(s.players[0].survivalPoints, 4);
  s = play(s, { type: 'brace', cache: 0, transfer: false });
  assert.equal(s.outcomes[1].destroyed.length, 3 * config.cardsLostPerMissing);
  assert.equal(s.phase, 'reveal');
});

test('sub-kits are used up, and minor damage shrinks the next hand', () => {
  let s = withDoom(disaster('minor'));
  s.players[0].caches[0].subKits = ['water'];
  const brace: Action = { type: 'brace', cache: 0, transfer: false };
  s = play(s, end, end, brace, brace, { type: 'continue' });
  assert.deepEqual(s.players[0].caches[0].subKits, []);
  assert.equal(s.players[0].hand.length, 5);
  s = play(s, end);
  assert.equal(s.players[1].hand.length, 5 - config.cardsLostPerMissing);
  assert.equal(deckSize(s.players[1]), 10);
});

test('an emergency transfer combines caches once', () => {
  let s = withDoom(disaster('major'));
  s.players[0].caches[0].subKits = ['water'];
  s.players[0].caches.push({ capacity: 6, supplies: [], subKits: ['evacuation'], kits: [] });
  s = play(s, end, end, { type: 'brace', cache: 0, transfer: true });
  assert.equal(s.outcomes[0].missing.length, 0);
  assert.equal(s.players[0].transfers, 0);
});

test('a warning strikes one round later, unless it was a false alarm', () => {
  for (const falseAlarm of [false, true]) {
    let s = withDoom({ kind: 'warning', disaster: 'flood', severity: 'minor', falseAlarm });
    s = play(s, end, end);
    assert.equal(s.doomNow?.kind, 'warning');
    s = play(s, { type: 'continue' }, end, end);
    assert.equal(s.doomNow?.kind, falseAlarm ? 'falseAlarm' : 'disaster');
    assert.equal(s.pending, null);
  }
});

test('insurance blocks lost cards, and a tiny deck knocks you out', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[0].insurance = 3;
  s.players[1].deck = ['cash', 'cash']; s.players[1].discard = ['cash', 'cash', 'cash'];
  s = play(s, end, end, { type: 'brace', cache: 0, transfer: false }, { type: 'brace', cache: 0, transfer: false });
  assert.equal(s.outcomes[0].destroyed.length, 0);
  assert.equal(s.players[1].out, true);
  assert.equal(play(s, { type: 'continue' }).phase, 'over');
});

test('sabotage only hits loose supplies of a rival', () => {
  const s = createGame(people(), 1);
  s.players[0].hand = ['sabotage'];
  s.players[1].caches[0] = { capacity: 6, supplies: ['rope'], subKits: ['water'], kits: [] };
  refused(s, { type: 'play', card: 0, target: 0 });
  const t = play(s, { type: 'play', card: 0, target: 1 });
  assert.deepEqual(t.players[1].caches[0], { capacity: 6, supplies: [], subKits: ['water'], kits: [] });
});

test('insider information shows the cards that really come next', () => {
  for (let seed = 1; seed <= 30; seed++) {
    let s = createGame(people(), seed);
    s.players[0].hand = ['insider'];
    s = play(s, { type: 'play', card: 0 });
    const seen = s.players[0].peek!;
    const drawn: DoomCard[] = [];
    while (drawn.length < seen.length) {
      const wasPending = s.pending;
      s = play(s, end, end);
      if (!wasPending) drawn.push(s.doomNow!);
      while (s.phase === 'brace') s = play(s, { type: 'brace', cache: 0, transfer: false });
      if (drawn.length < seen.length) s = play(s, { type: 'continue' });
    }
    assert.deepEqual(drawn, seen);
  }
});

test('bots always finish, with no supplies gained or lost', () => {
  const total = (s: GameState) => Object.values(s.stock).reduce((a, b) => a + b, 0)
    + s.players.flatMap((p) => p.caches).reduce((n, c) => n + c.supplies.length, 0);
  for (let seed = 1; seed <= 60; seed++) {
    let s = createGame(['specialist', 'generalist', 'engineer'].map((bot) => ({ name: bot, bot })), seed);
    const start = total(s);
    for (let i = 0; s.phase !== 'over'; i++) {
      assert.ok(i < 5000, 'game never ended');
      s = play(s, botAction(s));
      assert.equal(total(s), start);
      for (const c of s.players.flatMap((p) => p.caches)) assert.ok(slotsUsed(c) <= c.capacity);
    }
    assert.ok(s.players.every((p) => score(p) >= 0));
  }
});

test('runBots hands control back to a person', () => {
  let s = createGame([{ name: 'You', bot: null }, { name: 'Bot', bot: 'generalist' }], 3);
  s = runBots(reduce(s, end));
  assert.ok(s.phase === 'reveal' || s.current === 0);
});
