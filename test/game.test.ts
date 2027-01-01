import assert from 'node:assert/strict';
import { test } from 'node:test';
import { botAction, runBots, styles } from '../src/rules/bots.ts';
import { actions, acts, config, disasters, events, isSupply, subKits, supplies } from '../src/rules/data.ts';
import { createGame, deckSize, health, protection, reduce, slotsUsed } from '../src/rules/game.ts';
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

test('data refers only to things that exist', () => {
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
  assert.equal(deckSize(s.players[0]), 10);
});

test('supplies are cached only from the hand, one action each', () => {
  const s = holding('rope', 'soap', 'raft', 'coffee');
  refused(s, { type: 'cache', card: 3 });
  const t = play(s, { type: 'cache', card: 0 }, { type: 'cache', card: 0 });
  assert.deepEqual(t.players[0].caches[0].supplies, ['rope', 'soap']);
  assert.deepEqual(t.players[0].hand, ['raft', 'coffee']);
  refused(t, { type: 'cache', card: 0 });
  s.players[0].caches[0].capacity = 0;
  refused(s, { type: 'cache', card: 0 });
});

test('the face-up card goes to your hand, once a turn', () => {
  const s = holding();
  s.faceUp = ['rope', 'raft'];
  const t = play(s, { type: 'takeFaceUp' });
  assert.deepEqual(t.players[0].hand, ['raft']);
  assert.deepEqual(t.faceUp, ['rope']);
  refused(t, { type: 'takeFaceUp' });
  refused(t, { type: 'look' });
});

test('searching keeps one of three and turns the others face up', () => {
  const s = holding('soap');
  s.faceDown.push('raft', 'rope', 'radio');
  let t = play(s, { type: 'look' });
  assert.deepEqual(t.players[0].look, ['radio', 'rope', 'raft']);
  refused(t, end);
  refused(t, { type: 'cache', card: 0 });
  refused(t, { type: 'keep', index: 3 });
  t = play(t, { type: 'keep', index: 1 });
  assert.deepEqual(t.players[0].discard, ['rope']);
  assert.deepEqual(t.faceUp.slice(-2), ['radio', 'raft']);
  play(t, end);
});

test('when the face-down pile runs out, the face-up pile is reshuffled', () => {
  const s = holding();
  s.faceDown = ['soap'];
  s.faceUp = ['rope', 'raft', 'radio'];
  const t = play(s, { type: 'look' });
  assert.equal(t.players[0].look!.length, 3);
  assert.deepEqual(t.faceUp, ['radio']);
});

test('a loose set protects once; each battery counts once; tape fills a gap', () => {
  const cache = (...list: string[]) => ({ capacity: 9, supplies: list, subKits: [], kits: [] });
  const power = ['lighting', 'power'];
  assert.deepEqual(protection(cache('torch', 'solar', 'batteries'), power).missing, ['power']);
  assert.deepEqual(protection(cache('torch', 'solar', 'batteries', 'tape'), power).missing, []);
  assert.deepEqual(protection(cache('tape', 'filter', 'tablets'), ['water']).uses, ['filter', 'tablets']);

  let s = withDoom(disaster('minor'));
  s.players[0].caches[0].supplies = ['filter', 'soap', 'tablets'];
  s = play(s, end, end, brace);
  assert.deepEqual(s.players[0].caches[0].supplies, ['soap']);
  assert.equal(health(s.players[0]), 8);
});

test('building needs a Workshop, and built kits last', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[0].hand = ['workshop', 'workshop'];
  s.players[0].caches[0] = { capacity: 9, supplies: ['filter', 'tablets', 'soap', 'raft', 'rope', 'drybag'], subKits: [], kits: [] };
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

test('disasters hurt the family, and a barricade blocks one harm', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[0].shield = 1;
  s = play(s, end, end, brace, brace);
  assert.equal(health(s.players[0]), 8 - 2 * config.harmPerMissing);
  assert.equal(s.players[0].shield, 0);
  assert.equal(health(s.players[1]), 8 - 3 * config.harmPerMissing);
  assert.equal(s.phase, 'reveal');
});

test('losing everyone ends your game', () => {
  let s = withDoom(disaster('catastrophic'));
  s.players[1].family.forEach((f, i) => { f.health = i ? 0 : 1; });
  s = play(s, end, end, brace, brace);
  assert.equal(s.players[1].out, true);
  assert.equal(s.outcomes[1].lost.length, 1);
  assert.equal(play(s, { type: 'continue' }).phase, 'over');
});

test('a check-up heals the hurt but not the lost', () => {
  const s = holding('checkup', 'checkup');
  refused(s, { type: 'play', card: 0 });
  s.players[0].family[0].health = 0;
  refused(s, { type: 'play', card: 0 });
  s.players[0].family[1].health = 1;
  const t = play(s, { type: 'play', card: 0 });
  assert.deepEqual(t.players[0].family.map((f) => f.health), [0, 2, 2, 2]);
});

test('repack moves a supply to hand, and a hideout adds a cache', () => {
  const s = holding('repack', 'hideout');
  s.players[0].caches[0].supplies = ['rope', 'soap'];
  refused(s, { type: 'play', card: 0 });
  const t = play(s, { type: 'play', card: 0, from: { cache: 0, supply: 1 } }, { type: 'play', card: 0 }, { type: 'cache', card: 0 });
  assert.deepEqual(t.players[0].caches.map((c) => c.supplies), [['rope'], ['soap']]);
  assert.ok(!t.players[0].played.includes('hideout'), 'single use');
});

test('sabotage only hits loose supplies of a rival', () => {
  const s = holding('sabotage');
  s.players[1].caches[0] = { capacity: 6, supplies: ['rope'], subKits: ['water'], kits: [] };
  refused(s, { type: 'play', card: 0, target: 0 });
  const t = play(s, { type: 'play', card: 0, target: 1 });
  assert.deepEqual(t.players[1].caches[0], { capacity: 6, supplies: [], subKits: ['water'], kits: [] });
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
  const total = (s: GameState) => s.faceDown.length + s.faceUp.length + s.players.reduce((n, p) =>
    n + deckSize(p) + (p.look?.length ?? 0) + p.caches.reduce((m, c) => m + c.supplies.length
      + [...c.subKits, ...c.kits.flatMap((k) => disasters[k].needs)].reduce((x, id) => x + subKits[id].needs.length, 0), 0), 0);
  for (let seed = 1; seed <= 60; seed++) {
    let s = createGame(['specialist', 'generalist', 'engineer'].map((bot) => ({ name: bot, bot })), seed);
    const start = total(s);
    for (let i = 0; s.phase !== 'over'; i++) {
      assert.ok(i < 5000, 'game never ended');
      s = play(s, botAction(s));
      // A second complete kit can share a sub-kit with the first, so only check until then.
      if (s.players.every((p) => p.caches.every((c) => c.kits.length < 2))) assert.ok(total(s) >= start && total(s) <= start + 6, `${total(s)} from ${start}`);
      for (const c of s.players.flatMap((p) => p.caches)) assert.ok(slotsUsed(c) <= c.capacity);
    }
  }
});

test('runBots hands control back to a person', () => {
  let s = createGame([{ name: 'You', bot: null }, { name: 'Bot', bot: 'generalist' }], 3);
  s = runBots(reduce(s, end));
  assert.ok(s.phase === 'reveal' || s.current === 0);
});
