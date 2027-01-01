import { acts, cards, config, disasters, subKits, supplies } from './data.ts';
import type { Action, Cache, DoomCard, GameState, Player, Severity } from './types.ts';

/** Seeded generator kept in the state, so a seed and a list of actions replay the same game. */
function random(s: GameState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pickIndex = (s: GameState, length: number) => Math.floor(random(s) * length);
function shuffle<T>(s: GameState, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = pickIndex(s, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// --- Questions about a state ---

export const slotsUsed = (c: Cache) => c.supplies.length + c.subKits.length + c.kits.length * config.completeKitSlots;
export const hasRoom = (c: Cache) => slotsUsed(c) < c.capacity;
export const deckSize = (p: Player) => p.deck.length + p.hand.length + p.played.length + p.discard.length;
export const actOf = (round: number) => Math.min(acts.length - 1, Math.floor((round - 1) / config.roundsPerAct));

/** Sub-kits a cache protects with, counting those inside complete kits. */
export const covers = (c: Cache, subKit: string) =>
  c.subKits.includes(subKit) || c.kits.some((k) => disasters[k].needs.includes(subKit));

export const supplyPrice = (s: GameState, p: Player, id: string) =>
  Math.max(1, supplies[id].cost + s.priceShift - p.supplyDiscount);

/** Price of the next cache, or null when all are owned. */
export function cachePrice(p: Player): number | null {
  const base = config.cacheCosts[p.caches.length - 1];
  return base === undefined ? null : Math.max(0, base - p.cacheDiscount);
}

/** Supplies a craft would use up, with wildcards filling gaps, or null if it can't be made. */
export function craftUses(c: Cache, id: string): string[] | null {
  const left = [...c.supplies];
  const uses: string[] = [];
  for (const need of subKits[id].needs) {
    let at = left.indexOf(need);
    if (at < 0) at = left.findIndex((x) => supplies[x].wild);
    if (at < 0) return null;
    uses.push(...left.splice(at, 1));
  }
  return uses;
}
export const canComplete = (p: Player, id: string) =>
  p.money >= config.completeKitCost && disasters[id].needs.every((n) => p.caches[p.active].subKits.includes(n));

export const canPlay = (p: Player, index: number) => {
  const card = cards[p.hand[index]];
  return !!card && (card.type === 'money' || p.actions > 0);
};

export function score(p: Player): number {
  const sum = (f: (c: Cache) => number) => p.caches.reduce((n, c) => n + f(c), 0);
  const owned = new Set(p.caches.flatMap((c) => c.kits));
  const { points } = config;
  return p.survivalPoints
    + sum((c) => c.subKits.length) * points.subKit
    + sum((c) => c.kits.length) * points.completeKit
    + (p.caches.length - 1) * points.extraCache
    + Math.floor(sum((c) => c.supplies.length) * points.looseSupplies)
    + (owned.size === Object.keys(disasters).length ? points.allKits : 0);
}

/** Player indexes from first to last place. Anyone knocked out ranks below all survivors. */
export const ranking = (s: GameState) =>
  s.players.map((_, i) => i).sort((a, b) =>
    Number(s.players[a].out) - Number(s.players[b].out) || score(s.players[b]) - score(s.players[a]));

// --- Setup ---

export function createGame(seats: { name: string; bot: string | null }[], seed: number): GameState {
  const s: GameState = {
    phase: 'turn', rng: seed, round: 1, current: 0, players: [], stock: {}, doomDecks: [],
    pending: null, doomNow: null, outcomes: [], priceShift: 0, log: [],
  };
  for (const [id, def] of Object.entries(supplies)) {
    s.stock[id] = (def.stock ?? 1) * config.stockPerPlayer * seats.length;
  }
  const kinds = Object.keys(disasters);
  s.doomDecks = acts.map((act) => {
    // Deal disasters evenly, so an act never leans on one kind by luck.
    const bag: string[] = [];
    const kind = () => { if (!bag.length) bag.push(...shuffle(s, [...kinds])); return bag.pop()!; };
    const deck: DoomCard[] = [
      ...act.warnings.map((severity): DoomCard => ({ kind: 'warning', disaster: kind(), severity, falseAlarm: false })),
      ...act.sudden.map((severity): DoomCard => ({ kind: 'disaster', disaster: kind(), severity })),
      ...act.falseAlarms.map((severity): DoomCard => ({ kind: 'warning', disaster: kind(), severity, falseAlarm: true })),
      ...act.events.map((event): DoomCard => ({ kind: 'event', event })),
    ];
    return shuffle(s, deck);
  });
  s.players = seats.map(({ name, bot }) => ({
    name, bot, hand: [], played: [], discard: [],
    deck: shuffle(s, Object.entries(config.startingDeck).flatMap(([id, n]) => Array<string>(n).fill(id))),
    caches: [{ capacity: config.cacheCapacity, supplies: [], subKits: [], kits: [] }], active: 0,
    money: 0, actions: 1, supplyDiscount: 0, cacheDiscount: 0, insurance: 0, transfers: config.transferTokens,
    handLoss: 0, bonusMoney: 0, peek: null, survivalPoints: 0, out: false,
  }));
  startTurn(s);
  return s;
}

// --- Steps, which change the copy that `reduce` made ---

const say = (s: GameState, player: number, text: string) => s.log.push({ round: s.round, player, text });

/** Takes the top card of the deck, reshuffling the discard pile when the deck is empty. */
function takeTop(s: GameState, p: Player): string | undefined {
  if (!p.deck.length) { p.deck = shuffle(s, p.discard); p.discard = []; }
  return p.deck.pop();
}
function draw(s: GameState, p: Player, n: number) {
  for (let i = 0; i < n; i++) {
    const card = takeTop(s, p);
    if (!card) return;
    p.hand.push(card);
  }
}

function startTurn(s: GameState) {
  const p = s.players[s.current];
  s.phase = 'turn';
  p.money = p.bonusMoney; p.actions = 1; p.supplyDiscount = 0; p.cacheDiscount = 0;
  draw(s, p, Math.max(0, config.handSize - p.handLoss));
  p.handLoss = 0; p.bonusMoney = 0;
}

/** Puts a random in-stock supply in the active cache, or any cache with room. */
function gainRandomSupply(s: GameState, i: number) {
  const p = s.players[i];
  const cache = [p.caches[p.active], ...p.caches].find(hasRoom);
  const options = Object.keys(supplies).filter((id) => s.stock[id] > 0 && !supplies[id].wild);
  if (!cache || !options.length) return say(s, i, 'had no room for a found supply');
  const id = options[pickIndex(s, options.length)];
  s.stock[id]--;
  cache.supplies.push(id);
  say(s, i, `found ${supplies[id].name.toLowerCase()}`);
}
function loseRandomSupply(s: GameState, i: number, how: string) {
  const all = s.players[i].caches.flatMap((c) => c.supplies.map((id, at) => ({ c, id, at })));
  if (!all.length) return;
  const lost = all[pickIndex(s, all.length)];
  lost.c.supplies.splice(lost.at, 1);
  s.stock[lost.id]++;
  say(s, i, `lost ${supplies[lost.id].name.toLowerCase()} to ${how}`);
}

function playCard(s: GameState, index: number, target?: number): boolean {
  const p = s.players[s.current];
  if (!canPlay(p, index)) return false;
  const id = p.hand[index];
  const card = cards[id];
  if (card.effect === 'sabotage') {
    const rival = target === undefined ? undefined : s.players[target];
    if (!rival || rival.out || target === s.current) return false;
  }
  p.hand.splice(index, 1);
  if (!card.singleUse) p.played.push(id);
  if (card.type !== 'money') { p.actions--; say(s, s.current, `played ${card.name}`); }
  p.money += card.money ?? 0;
  p.actions += card.actions ?? 0;
  draw(s, p, card.cards ?? 0);
  switch (card.effect) {
    case 'scavenge': gainRandomSupply(s, s.current); break;
    case 'discount': p.supplyDiscount++; break;
    case 'cacheDiscount': p.cacheDiscount += 4; break;
    case 'expand': p.caches[p.active].capacity += 2; break;
    case 'peek': p.peek = upcoming(s, 3); break;
    case 'insure': p.insurance = Math.min(3, p.insurance + 1); break;
    case 'transfer': p.transfers++; break;
    case 'sabotage': loseRandomSupply(s, target!, `${p.name}'s sabotage`); break;
  }
  return true;
}

/** The next cards that will be drawn, allowing for the rounds left in this act. */
function upcoming(s: GameState, n: number): DoomCard[] {
  const out: DoomCard[] = [];
  const used = s.doomDecks.map(() => 0);
  let struck = s.pending !== null;
  for (let round = s.round; out.length < n && round <= config.rounds; round++) {
    if (struck) { struck = false; continue; }
    const act = actOf(round);
    const deck = s.doomDecks[act];
    const card = deck[deck.length - 1 - used[act]++];
    if (!card) continue;
    out.push(card);
    struck = card.kind === 'warning';
  }
  return out;
}

const nextAlive = (s: GameState, from: number) => s.players.findIndex((p, i) => i >= from && !p.out);

function endTurn(s: GameState) {
  const p = s.players[s.current];
  p.discard.push(...p.hand, ...p.played);
  p.hand = []; p.played = []; p.peek = null; p.money = 0;
  const next = nextAlive(s, s.current + 1);
  if (next >= 0) { s.current = next; startTurn(s); } else revealDoom(s);
}

function revealDoom(s: GameState) {
  s.priceShift = 0;
  s.outcomes = [];
  s.phase = 'reveal';
  if (s.pending) {
    const { disaster, severity, falseAlarm } = s.pending;
    s.pending = null;
    s.doomNow = { kind: falseAlarm ? 'falseAlarm' : 'disaster', disaster, severity };
  } else {
    const card: DoomCard = s.doomDecks[actOf(s.round)].pop() ?? { kind: 'event', event: 'quiet' };
    s.doomNow = card;
    if (card.kind === 'warning') {
      // A warning in the last round would never land, so it lands now.
      if (s.round === config.rounds) s.doomNow = { kind: 'disaster', disaster: card.disaster, severity: card.severity };
      else s.pending = card;
    }
    if (card.kind === 'event') applyEvent(s, card.event);
  }
  if (s.doomNow?.kind === 'disaster') { s.phase = 'brace'; s.current = nextAlive(s, 0); }
}

function applyEvent(s: GameState, event: string) {
  if (event === 'spike') s.priceShift = 1;
  if (event === 'surplus') s.priceShift = -1;
  s.players.forEach((p, i) => {
    if (p.out) return;
    if (event === 'drop') gainRandomSupply(s, i);
    if (event === 'looting') loseRandomSupply(s, i, 'looters');
    if (event === 'grant') p.bonusMoney += 2;
    if (event === 'roadblock') p.handLoss += 1;
  });
}

/** Sub-kits this cache has and lacks for a disaster. With `transfer`, all caches count. */
export function check(p: Player, disaster: string, severity: Severity, cache: number, transfer: boolean) {
  const pool = transfer ? p.caches : [p.caches[cache]];
  const needs = disasters[disaster].severity[severity];
  return {
    covered: needs.filter((n) => pool.some((c) => covers(c, n))),
    missing: needs.filter((n) => !pool.some((c) => covers(c, n))),
  };
}

function brace(s: GameState, cache: number, transfer: boolean): boolean {
  const p = s.players[s.current];
  const doom = s.doomNow;
  if (doom?.kind !== 'disaster' || !p.caches[cache] || (transfer && p.transfers < 1)) return false;
  if (transfer) p.transfers--;
  const { covered, missing } = check(p, doom.disaster, doom.severity, cache, transfer);
  const pool = transfer ? p.caches : [p.caches[cache]];
  const usedUp: string[] = [];
  if (config.subKitsUsedUp) {
    for (const id of covered) {
      if (pool.some((c) => c.kits.some((k) => disasters[k].needs.includes(id)))) continue;
      const from = pool.find((c) => c.subKits.includes(id))!;
      from.subKits.splice(from.subKits.indexOf(id), 1);
      usedUp.push(id);
    }
  }
  const loss = missing.length * config.cardsLostPerMissing;
  const blocked = Math.min(loss, p.insurance);
  p.insurance -= blocked;
  const destroyed: string[] = [];
  let handLoss = 0;
  if (doom.severity === 'minor') {
    handLoss = loss - blocked;
    p.handLoss += handLoss;
  } else {
    for (let i = 0; i < loss - blocked; i++) {
      const card = takeTop(s, p);
      if (card) destroyed.push(card);
    }
  }
  if (!missing.length) p.survivalPoints += config.points.survived[doom.severity];
  p.out = deckSize(p) < config.minimumDeck;
  s.outcomes.push({ player: s.current, covered, missing, blocked, handLoss, destroyed, usedUp, out: p.out });
  const next = nextAlive(s, s.current + 1);
  if (next >= 0) s.current = next; else s.phase = 'reveal';
  return true;
}

function nextRound(s: GameState) {
  s.doomNow = null;
  const alive = s.players.filter((p) => !p.out).length;
  if (s.round >= config.rounds || alive <= 1) { s.phase = 'over'; return; }
  s.round++;
  s.current = nextAlive(s, 0);
  startTurn(s);
}

/** Returns the next state, or the same object when the action isn't allowed. */
export function reduce(state: GameState, action: Action): GameState {
  const s = structuredClone(state);
  return step(s, action) ? s : state;
}

function step(s: GameState, a: Action): boolean {
  if (a.type === 'brace') return s.phase === 'brace' && brace(s, a.cache, a.transfer);
  if (a.type === 'continue') { if (s.phase !== 'reveal') return false; nextRound(s); return true; }
  if (s.phase !== 'turn') return false;
  const p = s.players[s.current];
  const cache = p.caches[p.active];
  switch (a.type) {
    case 'play': return playCard(s, a.card, a.target);
    case 'playMoney':
      if (!p.hand.some((id) => cards[id].type === 'money')) return false;
      for (let i = p.hand.length - 1; i >= 0; i--) if (cards[p.hand[i]].type === 'money') playCard(s, i);
      return true;
    case 'buyCard': {
      const cost = cards[a.id]?.cost;
      if (cost === undefined || p.money < cost) return false;
      p.money -= cost;
      p.discard.push(a.id);
      say(s, s.current, `bought ${cards[a.id].name}`);
      return true;
    }
    case 'buySupply': {
      if (!supplies[a.id] || s.stock[a.id] < 1 || !hasRoom(cache)) return false;
      const cost = supplyPrice(s, p, a.id);
      if (p.money < cost) return false;
      p.money -= cost;
      s.stock[a.id]--;
      cache.supplies.push(a.id);
      say(s, s.current, `bought ${supplies[a.id].name.toLowerCase()}`);
      return true;
    }
    case 'buyCache': {
      const cost = cachePrice(p);
      if (cost === null || p.money < cost) return false;
      p.money -= cost;
      p.caches.push({ capacity: config.cacheCapacity, supplies: [], subKits: [], kits: [] });
      p.active = p.caches.length - 1;
      say(s, s.current, 'bought a cache');
      return true;
    }
    case 'selectCache':
      if (!p.caches[a.cache]) return false;
      p.active = a.cache;
      return true;
    case 'scrap': {
      const [id] = cache.supplies.splice(a.supply, 1);
      if (!id) return false;
      s.stock[id]++;
      return true;
    }
    case 'craft': {
      const uses = subKits[a.id] && craftUses(cache, a.id);
      if (!uses) return false;
      for (const id of uses) { cache.supplies.splice(cache.supplies.indexOf(id), 1); s.stock[id]++; }
      cache.subKits.push(a.id);
      say(s, s.current, `made ${subKits[a.id].name}`);
      return true;
    }
    case 'complete': {
      if (!disasters[a.id] || !canComplete(p, a.id)) return false;
      p.money -= config.completeKitCost;
      for (const id of disasters[a.id].needs) cache.subKits.splice(cache.subKits.indexOf(id), 1);
      cache.kits.push(a.id);
      say(s, s.current, `completed the ${disasters[a.id].kit}`);
      return true;
    }
    case 'closePeek': p.peek = null; return true;
    case 'endTurn': endTurn(s); return true;
  }
}
