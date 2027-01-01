import assert from 'node:assert/strict';
import { test } from 'node:test';
import { botAction, runBots, styles } from '../src/rules/bots.ts';
import { actions, acts, config, disasters, events, isSupply, subKits, supplies } from '../src/rules/data.ts';
import { alive, createGame, deckSize, firstRound, protection, ranking, reduce, slotsUsed, winners } from '../src/rules/game.ts';
import type { Action, DoomCard, GameState } from '../src/rules/types.ts';

const people = (n = 2) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, bot: null }));
const play = (s: GameState, ...list: Action[]) => list.reduce((t, a) => {
  const next = reduce(t, a);
  assert.notEqual(next, t, `not allowed: ${JSON.stringify(a)}`);
  return next;
}, s);
const refused = (s: GameState, a: Action) => assert.equal(reduce(s, a), s);
const end: Action = { type: 'endTurn' };
const brace: Action = { type: 'brace', cache: 0 };
/** A game where the first player holds these cards. */
function holding(...hand: string[]) {
  const s = createGame(people(), 1);
  s.players[0].hand = hand;
  return s;
}
/** A game where the given card is the next one revealed. */
function withDoom(card: DoomCard) {
  const s = createGame(people(), 1);
  s.doomDecks[0].push(card);
  return s;
}
const disaster = (severity: 'minor' | 'major' | 'catastrophic'): DoomCard => ({ kind: 'disaster', disaster: 'flood', severity });

test('data refers only to things that exist, and every supply belongs to a kit', () => {
  for (const id of Object.keys(supplies)) assert.ok(Object.values(subKits).some((k) => k.needs.includes(id)), id);
  for (const id of Object.keys(subKits)) assert.ok(Object.values(disasters).some((d) => d.needs.includes(id)), id);
  for (const k of Object.values(subKits)) for (const n of k.needs) assert.ok(supplies[n], n);
  for (const d of Object.values(disasters)) {
    for (const n of [...d.needs, ...Object.values(d.severity).flat()]) assert.ok(subKits[n], n);
    for (const needs of Object.values(d.severity)) for (const n of needs) assert.ok(d.needs.includes(n), n);
  }
  for (const a of acts) for (const e of a.events) assert.ok(events[e], e);
  for (const id of Object.keys(config.startingDeck)) assert.ok(supplies[id] ?? actions[id], id);
  for (const id of Object.keys(actions)) assert.ok(!isSupply(id), `${id} is both a supply and an action`);
  for (const st of Object.values(styles)) for (const id of Object.keys(st.likes)) assert.ok(actions[id], id);
});

test('each turn starts with five cards', () => {
  let s = createGame(people(), 1);
  assert.equal(s.players[0].hand.length, 5);
  s = play(s, end);
  assert.equal(s.current, 1);
  assert.equal(s.players[1].hand.length, 5);
  assert.ok(s.players.every((p) => deckSize(p) === 10));
  assert.ok(s.players.every((p) => p.caches.length === 1 && p.caches[0].capacity === 3));
});

test('piles hold supplies and actions separately', () => {
  const s = createGame(people(4), 1);
  assert.ok([...s.faceDown, ...s.faceUp].every(isSupply));
  assert.ok(s.actionPile.length > 0 && !s.actionPile.some(isSupply));
});

test('supplies are cached only with a card that lets you', () => {
  const s = holding('rope', 'soap', 'raft', 'stash', 'haul');
  refused(s, { type: 'cache', card: 0 });
  const t = play(s, { type: 'play', card: 3 }, { type: 'cache', card: 0 }, { type: 'cache', card: 0 });
  assert.deepEqual(t.players[0].caches[0].supplies, ['rope', 'soap']);
  refused(t, { type: 'cache', card: 0 });
  s.players[0].caches[0].capacity = 0;
  refused(s, { type: 'play', card: 3 });
});

test('the face-up card goes to your hand, and uses a pick', () => {
  const s = holding();
  s.faceUp = ['rope', 'raft'];
  s.players[0].picks = 1;
  const t = play(s, { type: 'takeFaceUp' });
  assert.deepEqual(t.players[0].hand, ['raft']);
  assert.deepEqual(t.faceUp, ['rope']);
  refused(t, { type: 'takeFaceUp' });
  refused(t, { type: 'look', pile: 'supplies' });
});

test('searching keeps one and turns the others face up', () => {
  const s = holding('soap');
  s.faceDown.push('torch', 'solar', 'raft', 'rope', 'radio');
  let t = play(s, { type: 'look', pile: 'supplies' });
  assert.deepEqual(t.players[0].look, ['radio', 'rope', 'raft', 'solar', 'torch']);
  refused(t, end);
  refused(t, { type: 'cache', card: 0 });
  refused(t, { type: 'keep', index: 5 });
  t = play(t, { type: 'keep', index: 1 });
  assert.deepEqual(t.players[0].hand, ['soap', 'rope']);
  assert.deepEqual(t.faceUp.slice(-4), ['radio', 'raft', 'solar', 'torch']);
  play(t, end);
});

test('searching actions keeps one and puts the others under the pile', () => {
  const s = holding();
  const top = s.actionPile.slice(-3).reverse();
  const t = play(s, { type: 'look', pile: 'actions' }, { type: 'keep', index: 0 });
  assert.deepEqual(t.players[0].hand, [top[0]]);
  assert.equal(t.actionPile.length, s.actionPile.length - 1);
  assert.deepEqual(t.faceUp, s.faceUp);
});

test('when the face-down pile runs out, the face-up pile is reshuffled', () => {
  const s = holding();
  s.faceDown = ['soap'];
  s.faceUp = ['rope', 'raft', 'radio'];
  const t = play(s, { type: 'look', pile: 'supplies' });
  assert.equal(t.players[0].look!.length, 3);
  assert.deepEqual(t.faceUp, ['radio']);
});

test('a loose set protects once, and each battery counts once', () => {
  const cache = (...list: string[]) => ({ capacity: 9, supplies: list, subKits: [], kits: [] });
  const power = ['lighting', 'power'];
  assert.deepEqual(protection(cache('torch', 'solar', 'batteries'), power).missing, ['power']);
  assert.deepEqual(protection(cache('torch', 'solar', 'batteries', 'batteries'), power).missing, []);

  let s = withDoom(disaster('minor'));
  s.players[0].caches[0].supplies = ['filter', 'soap', 'tablets'];
  s = play(s, end, end, brace);
  assert.deepEqual(s.players[0].caches[0].supplies, ['soap']);
  assert.equal(alive(s.players[0]), 4);
});

test('your hand counts in a disaster, then is discarded', () => {
  let s = withDoom(disaster('minor'));
  s.players[0].hand = ['filter', 'rope'];
  s.players[0].caches[0].supplies = ['tablets'];
  s.players[1].hand = [];
  s = play(s, end, end);
  assert.deepEqual(s.players[0].hand, ['filter', 'rope']);
  s = play(s, brace, brace);
  assert.equal(s.outcomes[0].lost, null);
  assert.deepEqual(s.outcomes[0].usedUp.sort(), ['filter', 'tablets']);
  assert.deepEqual(s.players[0].hand, ['rope']);
  s = play(s, { type: 'continue' });
  assert.equal(s.players[0].hand.length, 5);
});

test('a second cache does not help the first', () => {
  let s = withDoom(disaster('major'));
  s.players[0].hand = [];
  s.players[0].caches = [['water'], ['evacuation']].map((subKits) => ({ capacity: 8, supplies: [], subKits, kits: [] }));
  s = play(s, end, end, brace);
  assert.deepEqual(s.outcomes[0].missing, ['evacuation']);
});

test('building needs a Combine, and built kits last', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[0].hand = ['combine', 'combine'];
  s.players[0].caches[0] = { capacity: 9, supplies: ['filter', 'tablets', 'soap', 'raft', 'rope'], subKits: [], kits: [] };
  s = play(s, { type: 'play', card: 0 });
  assert.deepEqual(s.players[0].caches[0].subKits, ['water', 'evacuation']);
  assert.deepEqual(s.players[0].caches[0].supplies, ['soap']);
  refused(s, { type: 'play', card: 0 });
  s.players[0].caches[0].supplies.push('radio', 'batteries');
  s = play(s, { type: 'play', card: 0 });
  assert.deepEqual(s.players[0].caches[0], { capacity: 9, supplies: ['soap'], subKits: [], kits: ['flood'] });
  s = play(s, end, end, brace);
  assert.equal(s.outcomes[0].missing.length, 0);
  assert.deepEqual(s.players[0].caches[0].kits, ['flood']);
});

test('a failed disaster costs one life, however much is missing', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[0].shield = 1;
  for (const p of s.players) p.hand = [];
  s = play(s, end, end, brace, brace);
  assert.equal(s.outcomes[0].saved, true);
  assert.equal(s.players[0].shield, 0);
  assert.equal(alive(s.players[0]), 4);
  assert.equal(s.outcomes[1].missing.length, 3);
  assert.equal(alive(s.players[1]), 3);
  assert.equal(s.phase, 'reveal');
});

test('losing everyone ends your game', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[1].hand = [];
  s.players[1].family.forEach((f, i) => { f.alive = i === 0; });
  s = play(s, end, end, brace, brace);
  assert.equal(s.players[1].out, true);
  assert.equal(s.outcomes[1].lost, s.players[1].family[0].name);
  assert.equal(play(s, { type: 'continue' }).phase, 'over');
});

test('a field kit builds straight from your hand', () => {
  const s = holding('fieldkit', 'filter', 'rope', 'tablets');
  const t = play(s, { type: 'play', card: 0 });
  assert.deepEqual(t.players[0].hand, ['rope']);
  assert.deepEqual(t.players[0].caches[0].subKits, ['water']);
  refused(holding('fieldkit', 'filter'), { type: 'play', card: 0 });
});

test('repack moves a supply to hand, and a hideout adds a cache', () => {
  const s = holding('repack', 'hideout');
  s.players[0].caches[0].supplies = ['rope', 'soap'];
  refused(s, { type: 'play', card: 0 });
  const t = play(s, { type: 'play', card: 0, from: { cache: 0, supply: 1 } }, { type: 'play', card: 0 });
  assert.deepEqual(t.players[0].hand, ['soap']);
  assert.deepEqual(t.players[0].caches.map((c) => c.supplies), [['rope'], []]);
  const full = holding('hideout');
  full.players[0].caches = Array.from({ length: config.maxCaches }, () => structuredClone(full.players[0].caches[0]));
  refused(full, { type: 'play', card: 0 });
  assert.ok(!t.players[0].played.includes('hideout'), 'single use');
});

test('sabotage only hits loose supplies of a rival', () => {
  const s = holding('sabotage');
  s.players[1].caches[0] = { capacity: 6, supplies: ['rope'], subKits: ['water'], kits: [] };
  refused(s, { type: 'play', card: 0, target: 0 });
  const t = play(s, { type: 'play', card: 0, target: 1 });
  assert.deepEqual(t.players[1].caches[0], { capacity: 6, supplies: [], subKits: ['water'], kits: [] });
});

test('a warning gives its rounds of notice, then strikes unless it was a false alarm', () => {
  for (const falseAlarm of [false, true]) {
    let s = withDoom({ kind: 'warning', disaster: 'flood', severity: 'minor', falseAlarm });
    s = play(s, end, end);
    assert.equal(s.doomNow?.kind, 'warning');
    for (let i = 1; i < config.warningRounds; i++) {
      s = play(s, { type: 'continue' }, end, end);
      assert.equal(s.doomNow?.kind, 'closer');
    }
    s = play(s, { type: 'continue' }, end, end);
    assert.equal(s.doomNow?.kind, falseAlarm ? 'falseAlarm' : 'disaster');
    assert.equal(s.pending, null);
  }
});

test('an empty deck reshuffles the discards, and says so', () => {
  const s = holding('planning');
  Object.assign(s.players[0], { deck: ['rope'], discard: ['soap', 'gloves', 'raft'] });
  const t = play(s, { type: 'play', card: 0 });
  assert.equal(t.players[0].hand.length, 2);
  assert.equal(t.players[0].deck.length, 2);
  assert.equal(t.players[0].shuffles, 1);
  assert.equal(t.players[0].shuffled, 3);
});

test('trash swaps an action card for two new cards', () => {
  const s = holding('rope', 'trash', 'stash');
  const pile = s.actionPile.length;
  refused(s, { type: 'play', card: 1 });
  refused(s, { type: 'play', card: 1, trash: 0 });
  refused(s, { type: 'play', card: 1, trash: 1 });
  const t = play(s, { type: 'play', card: 1, trash: 2 });
  assert.equal(t.players[0].hand.length, 3);
  assert.equal(t.players[0].hand[0], 'rope');
  assert.equal(t.actionPile.length, pile + 1);
  assert.deepEqual(t.players[0].played, ['trash']);
  refused(holding('trash', 'rope'), { type: 'play', card: 0, trash: 1 });
});

test('one-use cards leave your deck, and shelving adds spots', () => {
  const t = play(holding('shelving', 'run'), { type: 'play', card: 0 }, { type: 'play', card: 0 });
  assert.equal(t.players[0].caches[0].capacity, config.cacheCapacity + 2);
  assert.equal(t.players[0].hand.length, 2);
  assert.ok(t.players[0].hand.every(isSupply));
  assert.deepEqual(t.players[0].played, []);
});

test('late in the game, kits break when they save you', () => {
  const act = acts.findIndex((a) => a.kitsBreak);
  const s = createGame(people(), 1);
  s.round = firstRound(act);
  s.doomDecks[act].push(disaster('major'));
  s.players[0].caches[0] = { capacity: 9, supplies: [], subKits: ['water', 'medical'], kits: ['flood', 'blackout'] };
  const t = play(s, end, end, brace);
  assert.equal(t.outcomes[0].lost, null);
  assert.deepEqual(t.players[0].caches[0].subKits, ['medical']);
  assert.deepEqual(t.players[0].caches[0].kits, ['blackout']);
});

test('the last family standing wins, and falling together is a draw', () => {
  const s = withDoom(disaster('catastrophic'));
  for (const p of s.players) { p.hand = []; p.family.forEach((f, i) => { f.alive = i === 0; }); }
  s.players[0].shield = 1;
  let t = play(s, end, end, brace, brace, { type: 'continue' });
  assert.equal(t.phase, 'over');
  assert.deepEqual(winners(t), [0]);
  assert.deepEqual(ranking(t), [0, 1]);
  s.players[0].shield = 0;
  t = play(s, end, end, brace, brace, { type: 'continue' });
  assert.deepEqual(winners(t), [0, 1]);
});

test('a lookout shows the cards that really come next', () => {
  for (let seed = 1; seed <= 30; seed++) {
    let s = createGame(people(), seed);
    s.players[0].hand = ['lookout'];
    s = play(s, { type: 'play', card: 0 });
    const seen = s.players[0].peek!;
    const drawn: DoomCard[] = [];
    while (drawn.length < seen.length) {
      const wasPending = s.pending;
      s = play(s, end, end);
      if (!wasPending) drawn.push(s.doomNow!);
      while (s.phase === 'brace') s = play(s, brace);
      if (drawn.length < seen.length) s = play(s, { type: 'continue' });
    }
    assert.deepEqual(drawn, seen);
  }
});

test('bots always finish, and cards never appear or vanish', () => {
  const total = (s: GameState) => s.faceDown.length + s.faceUp.length + s.actionPile.length + s.players.reduce((n, p) =>
    n + deckSize(p) + (p.look?.length ?? 0) + p.caches.reduce((m, c) => m + c.supplies.length, 0), 0);
  for (let seed = 1; seed <= 40; seed++) {
    let s = createGame(['specialist', 'generalist', 'engineer'].map((bot) => ({ name: bot, bot })), seed);
    const start = total(s);
    for (let i = 0; s.phase !== 'over'; i++) {
      assert.ok(i < 20000, 'game never ended');
      s = play(s, botAction(s));
      assert.equal(total(s), start);
      for (const c of s.players.flatMap((p) => p.caches)) assert.ok(slotsUsed(c) <= c.capacity);
    }
    assert.ok(s.players.filter((p) => !p.out).length <= 1);
  }
});

test('runBots hands control back to a person', () => {
  let s = createGame([{ name: 'You', bot: null }, { name: 'Bot', bot: 'generalist' }], 3);
  s = runBots(reduce(s, end));
  assert.ok(s.phase === 'reveal' || s.current === 0);
});
