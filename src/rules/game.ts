import { actions, acts, cardName, config, disasters, isSupply, subKits, supplies } from './data.ts';
import type { Action, Cache, DoomCard, GameState, Player } from './types.ts';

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
export const health = (p: Player) => p.family.reduce((n, f) => n + f.health, 0);
export const alive = (p: Player) => p.family.filter((f) => f.health > 0).length;

/** Whether a sub-kit has been built here, alone or inside a complete kit. */
export const built = (c: Cache, subKit: string) =>
  c.subKits.includes(subKit) || c.kits.some((k) => disasters[k].needs.includes(subKit));

/** Removes what a sub-kit needs from `left` and returns it, or null if it can't be made. */
function takeFor(left: string[], id: string, useWild: boolean): string[] | null {
  const rest = [...left];
  const uses: string[] = [];
  for (const need of subKits[id].needs) {
    let at = rest.indexOf(need);
    if (at < 0 && useWild) at = rest.findIndex((x) => supplies[x].wild);
    if (at < 0) return null;
    uses.push(...rest.splice(at, 1));
  }
  left.splice(0, left.length, ...rest);
  return uses;
}

/**
 * How well a cache meets a list of sub-kits. Built ones count, and so do loose supplies
 * that make up a full set. `uses` is the loose supplies that would be spent.
 */
export function protection(c: Cache, needs: string[]) {
  const left = [...c.supplies];
  const uses: string[] = [];
  const covered = new Set(needs.filter((n) => built(c, n)));
  for (const wild of [false, true]) {
    for (const n of needs) {
      if (covered.has(n)) continue;
      const spent = takeFor(left, n, wild);
      if (spent) { covered.add(n); uses.push(...spent); }
    }
  }
  return { covered: needs.filter((n) => covered.has(n)), missing: needs.filter((n) => !covered.has(n)), uses };
}
/** What the pending warning asks for, or nothing. */
export const pendingNeeds = (s: GameState) => (s.pending ? disasters[s.pending.disaster].severity[s.pending.severity] : []);

/** The cache after a Toolbox: sub-kits first, those a warning asks for before others, then complete kits. */
export function buildAll(s: GameState, cache: Cache): { cache: Cache; made: string[] } {
  const c = structuredClone(cache);
  const made: string[] = [];
  const order = [...new Set([...pendingNeeds(s), ...Object.keys(subKits)])];
  for (const wild of [false, true]) {
    for (const id of order) {
      if (built(c, id) || !takeFor(c.supplies, id, wild)) continue;
      c.subKits.push(id);
      made.push(subKits[id].name);
    }
  }
  for (const [id, d] of Object.entries(disasters)) {
    if (c.kits.includes(id) || !d.needs.every((n) => built(c, n)) || !d.needs.some((n) => c.subKits.includes(n))) continue;
    c.subKits = c.subKits.filter((n) => !d.needs.includes(n));
    c.kits.push(id);
    made.push(d.kit);
  }
  return { cache: c, made };
}

/** Why a card in hand can't be used now, or null if it can. */
export function blocked(s: GameState, p: Player, index: number): string | null {
  const id = p.hand[index];
  if (!id) return 'No card';
  if (p.actions < 1) return 'No actions left this turn.';
  if (isSupply(id)) return hasRoom(p.caches[p.active]) ? null : 'This cache is full.';
  switch (actions[id].effect) {
    case 'build': return buildAll(s, p.caches[p.active]).made.length ? null : 'Nothing to build in this cache yet.';
    case 'repack': return p.caches.some((c) => c.supplies.length) ? null : 'You have no loose supplies to move.';
    case 'heal': return p.family.some((f) => f.health > 0 && f.health < config.healthEach) ? null : 'Nobody is hurt.';
    case 'sabotage': return s.players.some((r) => r !== p && !r.out && r.caches.some((c) => c.supplies.length)) ? null : 'No rival has loose supplies.';
    default: return null;
  }
}

export function score(p: Player): number {
  const { points } = config;
  return health(p) * points.health + p.caches.reduce((n, c) =>
    n + c.subKits.length * points.subKit + c.kits.length * points.completeKit, 0);
}

/** Player indexes from first to last place. A family that is gone ranks below all others. */
export const ranking = (s: GameState) =>
  s.players.map((_, i) => i).sort((a, b) =>
    Number(s.players[a].out) - Number(s.players[b].out) || score(s.players[b]) - score(s.players[a]));

// --- Setup ---

const newCache = (): Cache => ({ capacity: config.cacheCapacity, supplies: [], subKits: [], kits: [] });

export function createGame(seats: { name: string; bot: string | null }[], seed: number): GameState {
  const s: GameState = {
    phase: 'turn', rng: seed, round: 1, current: 0, players: [], faceDown: [], faceUp: [], doomDecks: [],
    pending: null, doomNow: null, outcomes: [], log: [],
  };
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
  s.faceDown = shuffle(s, [...Object.entries(supplies), ...Object.entries(actions)].flatMap(([id, def]) =>
    Array<string>(Math.round((def.copies ?? 1) * config.copiesPerPlayer * seats.length)).fill(id)));
  turnUp(s);
  s.players = seats.map(({ name, bot }) => ({
    name, bot, hand: [], played: [], discard: [],
    family: config.family.map((who) => ({ name: who, health: config.healthEach })),
    deck: shuffle(s, Object.entries(config.startingDeck).flatMap(([id, n]) => Array<string>(n).fill(id))),
    caches: [newCache()], active: 0, actions: 0, picks: 0, look: null,
    shield: 0, handLoss: 0, bonusActions: 0, peek: null, out: false,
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

/** Takes the top face-down card, reshuffling all but the top face-up card when it runs out. */
function takeFaceDown(s: GameState): string | undefined {
  if (!s.faceDown.length) s.faceDown = shuffle(s, s.faceUp.splice(0, Math.max(0, s.faceUp.length - 1)));
  return s.faceDown.pop();
}
/** Keeps a card showing on the face-up pile. */
function turnUp(s: GameState) {
  if (s.faceUp.length) return;
  const card = takeFaceDown(s);
  if (card) s.faceUp.push(card);
}
/** Spent cards go under the face-up pile, to come round again. */
const recycle = (s: GameState, ids: string[]) => s.faceUp.unshift(...ids);

function startTurn(s: GameState) {
  const p = s.players[s.current];
  s.phase = 'turn';
  p.actions = config.actionsPerTurn + p.bonusActions;
  p.picks = config.picksPerTurn;
  draw(s, p, Math.max(0, config.handSize - p.handLoss));
  p.handLoss = 0; p.bonusActions = 0;
}

function loseRandomSupply(s: GameState, i: number, how: string) {
  const all = s.players[i].caches.flatMap((c) => c.supplies.map((id, at) => ({ c, id, at })));
  if (!all.length) return;
  const lost = all[pickIndex(s, all.length)];
  lost.c.supplies.splice(lost.at, 1);
  recycle(s, [lost.id]);
  say(s, i, `lost ${cardName(lost.id).toLowerCase()} to ${how}`);
}
function heal(p: Player): string | null {
  const hurt = p.family.find((f) => f.health > 0 && f.health < config.healthEach);
  if (hurt) hurt.health++;
  return hurt?.name ?? null;
}

function playAction(s: GameState, a: Extract<Action, { type: 'play' }>): boolean {
  const p = s.players[s.current];
  const id = p.hand[a.card];
  if (!id || isSupply(id) || blocked(s, p, a.card)) return false;
  const card = actions[id];
  const rival = a.target === undefined ? undefined : s.players[a.target];
  if (card.effect === 'sabotage' && (!rival || rival === p || rival.out || !rival.caches.some((c) => c.supplies.length))) return false;
  if (card.effect === 'repack' && !(a.from && p.caches[a.from.cache]?.supplies[a.from.supply])) return false;

  p.hand.splice(a.card, 1);
  if (card.singleUse) recycle(s, [id]); else p.played.push(id);
  say(s, s.current, `played ${card.name}`);
  p.actions += (card.actions ?? 0) - 1;
  p.picks += card.picks ?? 0;
  draw(s, p, card.cards ?? 0);
  switch (card.effect) {
    case 'build': {
      const result = buildAll(s, p.caches[p.active]);
      p.caches[p.active] = result.cache;
      say(s, s.current, `built ${result.made.join(' and ')}`);
      break;
    }
    case 'repack': p.hand.push(...p.caches[a.from!.cache].supplies.splice(a.from!.supply, 1)); break;
    case 'hideout':
      p.caches.push(newCache());
      p.active = p.caches.length - 1;
      say(s, s.current, 'opened a new cache');
      break;
    case 'expand': p.caches[p.active].capacity += 2; break;
    case 'peek': p.peek = upcoming(s, 3); break;
    case 'heal': say(s, s.current, `healed ${heal(p)}`); break;
    case 'shield': p.shield++; break;
    case 'sabotage': loseRandomSupply(s, a.target!, `the ${p.name}' sabotage`); break;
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
  p.hand = []; p.played = []; p.peek = null; p.actions = 0; p.picks = 0;
  const next = nextAlive(s, s.current + 1);
  if (next >= 0) { s.current = next; startTurn(s); } else revealDoom(s);
}

function revealDoom(s: GameState) {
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
  s.players.forEach((p, i) => {
    if (p.out) return;
    if (event === 'drop') {
      const card = takeFaceDown(s);
      if (card) { p.discard.push(card); say(s, i, `found ${cardName(card).toLowerCase()}`); }
    }
    if (event === 'looting') loseRandomSupply(s, i, 'looters');
    if (event === 'roadblock') p.handLoss += 1;
    if (event === 'daylight') p.bonusActions += 1;
    if (event === 'neighbours') { const who = heal(p); if (who) say(s, i, `healed ${who}`); }
  });
}

function brace(s: GameState, index: number): boolean {
  const p = s.players[s.current];
  const doom = s.doomNow;
  const cache = p.caches[index];
  if (doom?.kind !== 'disaster' || !cache) return false;
  const { covered, missing, uses } = protection(cache, disasters[doom.disaster].severity[doom.severity]);
  for (const id of uses) cache.supplies.splice(cache.supplies.indexOf(id), 1);
  recycle(s, uses);
  const harm = missing.length * config.harmPerMissing;
  const stopped = Math.min(harm, p.shield);
  p.shield -= stopped;
  const hurt: string[] = [];
  const lost: string[] = [];
  for (let i = 0; i < harm - stopped; i++) {
    const living = p.family.filter((f) => f.health > 0);
    if (!living.length) break;
    const who = living[pickIndex(s, living.length)];
    who.health--;
    if (who.health) hurt.push(who.name); else lost.push(who.name);
  }
  p.out = alive(p) === 0;
  s.outcomes.push({
    player: s.current, covered, missing, blocked: stopped, usedUp: uses, out: p.out, lost,
    hurt: hurt.filter((n) => !lost.includes(n)),
  });
  const next = nextAlive(s, s.current + 1);
  if (next >= 0) s.current = next; else s.phase = 'reveal';
  return true;
}

function nextRound(s: GameState) {
  s.doomNow = null;
  const standing = s.players.filter((p) => !p.out).length;
  if (s.round >= config.rounds || standing <= 1) { s.phase = 'over'; return; }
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
  if (a.type === 'brace') return s.phase === 'brace' && brace(s, a.cache);
  if (a.type === 'continue') { if (s.phase !== 'reveal') return false; nextRound(s); return true; }
  if (s.phase !== 'turn') return false;
  const p = s.players[s.current];
  if (p.look && a.type !== 'keep') return false;
  switch (a.type) {
    case 'cache': {
      const id = p.hand[a.card];
      if (!id || !isSupply(id) || blocked(s, p, a.card)) return false;
      p.hand.splice(a.card, 1);
      p.actions--;
      p.caches[p.active].supplies.push(id);
      say(s, s.current, `cached ${cardName(id).toLowerCase()}`);
      return true;
    }
    case 'play': return playAction(s, a);
    case 'takeFaceUp': {
      if (p.picks < 1 || !s.faceUp.length) return false;
      p.picks--;
      const id = s.faceUp.pop()!;
      p.hand.push(id);
      turnUp(s);
      say(s, s.current, `took ${cardName(id).toLowerCase()}`);
      return true;
    }
    case 'look': {
      if (p.picks < 1) return false;
      const seen: string[] = [];
      while (seen.length < config.lookAt) {
        const card = takeFaceDown(s);
        if (!card) break;
        seen.push(card);
      }
      if (!seen.length) return false;
      p.picks--;
      p.look = seen;
      return true;
    }
    case 'keep': {
      if (!p.look?.[a.index]) return false;
      p.discard.push(...p.look.splice(a.index, 1));
      s.faceUp.push(...p.look);
      p.look = null;
      say(s, s.current, 'searched the face-down pile');
      return true;
    }
    case 'selectCache':
      if (!p.caches[a.cache]) return false;
      p.active = a.cache;
      return true;
    case 'closePeek': p.peek = null; return true;
    case 'endTurn': endTurn(s); return true;
  }
}
