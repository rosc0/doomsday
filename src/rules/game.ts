import { actions, acts, cardName, config, currentSettings, disasters, injuries, isSupply, plural, subKits, supplies } from './data.ts';
import type { Act, Action, Cache, Choice, DoomCard, GameState, Player, Severity } from './types.ts';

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
export function actOf(round: number): number {
  let left = round;
  const i = acts.findIndex((act) => (left -= act.rounds) <= 0);
  return i < 0 ? acts.length - 1 : i;
}
export const firstRound = (act: number) => acts.slice(0, act).reduce((n, a) => n + a.rounds, 1);
export const alive = (p: Player) => p.family.filter((f) => f.alive).length;

/** Whether a sub-kit has been built here, alone or inside a complete kit. */
export const built = (c: Cache, subKit: string) =>
  c.subKits.includes(subKit) || c.kits.some((k) => disasters[k].needs.includes(subKit));

/** Removes what a sub-kit needs from `left` and returns it, or null if it can't be made. */
function takeFor(left: string[], id: string): string[] | null {
  const { needs } = subKits[id];
  if (!needs.every((n) => left.includes(n))) return null;
  for (const n of needs) left.splice(left.indexOf(n), 1);
  return needs;
}

/**
 * How well a cache and a hand together meet a list of sub-kits. Built ones count, and so do
 * loose supplies that make up a full set. `uses` is the loose supplies that would be spent.
 */
export function protection(c: Cache, needs: string[], hand: string[] = []) {
  const left = [...hand.filter(isSupply), ...c.supplies];
  const uses: string[] = [];
  const covered: string[] = [];
  for (const n of needs) {
    const spent = built(c, n) ? [] : takeFor(left, n);
    if (spent) { covered.push(n); uses.push(...spent); }
  }
  return { covered, missing: needs.filter((n) => !covered.includes(n)), uses };
}
const severities: Severity[] = ['minor', 'major', 'catastrophic'];
/** The coming disaster as this player understands it. Without intel, only what it could be. */
export function threat(s: GameState, p: Player) {
  if (!s.pending) return null;
  const { disaster, severity, falseAlarm, rounds, act } = s.pending;
  const known = p.intel.pending;
  const { warnings, falseAlarms } = acts[act];
  const possible = known ? [severity] : severities.filter((x) => warnings[x] > 0 || falseAlarms[x] > 0);
  return { disaster, rounds, known, possible, falseAlarm: known ? falseAlarm : severities.some((x) => falseAlarms[x] > 0) ? 'maybe' as const : false };
}
/** What a player should prepare for: the truth if they know it, otherwise the worst it could be. */
export function pendingNeeds(s: GameState, p: Player): string[] {
  const t = threat(s, p);
  return !t || t.falseAlarm === true ? [] : disasters[t.disaster].severity[t.possible[t.possible.length - 1]];
}

/** A sensible way to face a disaster: cover what you can, and spread the hits over the healthy. */
export function defaultChoices(p: Player, cache: number, needs: string[]): Choice[] {
  const { covered } = protection(p.caches[cache], needs, p.hand);
  const order = p.family.map((f, i) => ({ f, i })).filter(({ f }) => f.alive)
    .sort((a, b) => Number(!!a.f.hurt) - Number(!!b.f.hurt) || (a.f.hurt?.left ?? 0) - (b.f.hurt?.left ?? 0));
  const healthy = order.filter(({ f }) => !f.hurt).length;
  let shields = p.shield;
  let hits = 0;
  return needs.map((n) => {
    if (covered.includes(n)) return 'cover';
    if (hits >= healthy && shields > 0) { shields--; return 'shield'; }
    return order[hits++ % order.length].i;
  });
}

/** The pile holding the supply that would cure someone, or null. */
export function findCure(p: Player, person: number): string[] | null {
  const { hurt } = p.family[person];
  if (!hurt) return null;
  return [p.hand, ...p.caches.map((c) => c.supplies)].find((l) => l.includes(injuries[hurt.kind].cure)) ?? null;
}
export const freeBeds = (p: Player) => p.beds - p.family.filter((f) => f.bed).length;

/** The cache after a Combine, and the supplies it took. Kits in `first` are made before others. */
export function buildAll(cache: Cache, first: string[] = []): { cache: Cache; made: string[]; uses: string[] } {
  const c = structuredClone(cache);
  const made: string[] = [];
  const uses: string[] = [];
  for (const id of new Set([...first, ...Object.keys(subKits)])) {
    const spent = built(c, id) ? null : takeFor(c.supplies, id);
    if (!spent) continue;
    uses.push(...spent);
    c.subKits.push(id);
    made.push(subKits[id].name);
  }
  return { cache: c, made, uses };
}
/** The full kit a Blueprint would make here, or undefined. Comms may come from another full kit. */
export const fullKit = (c: Cache) => Object.keys(disasters).find((id) => !c.kits.includes(id)
  && disasters[id].needs.every((n) => built(c, n)) && disasters[id].needs.some((n) => c.subKits.includes(n)));

/** The set in hand that a Field kit would build, those a warning asks for first. */
export function fieldKit(s: GameState, p: Player): { id: string; uses: string[] } | null {
  const cache = p.caches[p.active];
  if (!hasRoom(cache)) return null;
  for (const id of new Set([...pendingNeeds(s, p), ...Object.keys(subKits)])) {
    const uses = built(cache, id) ? null : takeFor(p.hand.filter(isSupply), id);
    if (uses) return { id, uses };
  }
  return null;
}

/** Why a card in hand can't be used now, or null if it can. */
export function blocked(s: GameState, p: Player, index: number): string | null {
  const id = p.hand[index];
  if (!id) return 'No card';
  const room = hasRoom(p.caches[p.active]);
  if (isSupply(id)) return p.stash < 1 ? 'Play a Stash or Big haul to cache it, or hold it for a disaster.' : room ? null : 'This cache is full.';
  if (p.actions < 1) return 'No actions left this turn.';
  if (actions[id].stash) return !p.hand.some(isSupply) ? 'You have no supplies to cache.' : room ? null : 'This cache is full.';
  switch (actions[id].effect) {
    case 'build': return buildAll(p.caches[p.active]).made.length ? null : 'This cache has no full set to combine.';
    case 'assemble': return fullKit(p.caches[p.active]) ? null : 'This cache needs all 3 small kits for one disaster.';
    case 'bed': return p.beds < config.maxBeds ? null : `You already have ${plural(config.maxBeds, 'bed')}.`;
    case 'repack': return p.caches.some((c) => c.supplies.length) ? null : 'You have no loose supplies to move.';
    case 'fieldkit': return !room ? 'This cache is full.' : fieldKit(s, p) ? null : 'You have no full set in your hand.';
    case 'hideout': return p.caches.length < config.maxCaches ? null : `You already have ${plural(config.maxCaches, 'cache')}.`;
    case 'trash': return p.hand.some((x, i) => i !== index && !isSupply(x)) ? null : 'You have no other action card to trash.';
    case 'sabotage': return s.players.some((r, i) => i !== s.current && !r.out && r.caches.some((c) => c.supplies.length)) ? null : 'No rival has loose supplies.';
    default: return null;
  }
}

/** Player indexes from longest lasting to first gone, then by people still alive. */
export const ranking = (s: GameState) => {
  const lasted = (p: Player) => p.fellOn ?? Infinity;
  return s.players.map((_, i) => i).sort((a, b) => {
    const [x, y] = [s.players[a], s.players[b]];
    return lasted(x) === lasted(y) ? alive(y) - alive(x) : lasted(y) - lasted(x);
  });
};
/** Whoever is left, or everyone who fell in the final round if nobody is. */
export function winners(s: GameState): number[] {
  const last = s.players[ranking(s)[0]].fellOn;
  return s.players.flatMap((p, i) => (p.fellOn === last ? [i] : []));
}

// --- Setup ---

const newCache = (): Cache => ({ capacity: config.cacheCapacity, supplies: [], subKits: [], kits: [] });

function dealDoom(s: GameState, index: number): DoomCard[] {
  const act = acts[index];
  // Deal disasters evenly, so an act never leans on one kind by luck.
  const bag: string[] = [];
  const kind = () => { if (!bag.length) bag.push(...shuffle(s, Object.keys(disasters))); return bag.pop()!; };
  const each = <K extends string>(counts: Record<K, number>) => (Object.keys(counts) as K[]).flatMap((id) => Array<K>(counts[id]).fill(id));
  const cards = [
    ...each(act.warnings).map((severity): DoomCard => ({ kind: 'warning', disaster: kind(), severity, falseAlarm: false })),
    ...each(act.sudden).map((severity): DoomCard => ({ kind: 'disaster', disaster: kind(), severity })),
    ...each(act.falseAlarms).map((severity): DoomCard => ({ kind: 'warning', disaster: kind(), severity, falseAlarm: true })),
    ...each(act.events).map((event): DoomCard => ({ kind: 'event', event })),
  ];
  return cards.length ? shuffle(s, cards) : [{ kind: 'event', event: 'quiet' }];
}

export function createGame(seats: { name: string; bot: string | null }[], seed: number): GameState {
  const s: GameState = {
    settings: currentSettings(),
    phase: 'turn', rng: seed, round: 1, current: 0, players: [], faceDown: [], faceUp: [], actionPile: [], doomDecks: [],
    pending: null, doomNow: null, outcomes: [], died: [], log: [],
  };
  s.doomDecks = acts.map((_, i) => dealDoom(s, i));
  const pile = (defs: Record<string, { copies?: number }>, perPlayer: number) => shuffle(s, Object.entries(defs).flatMap(([id, def]) =>
    Array<string>(Math.round((def.copies ?? 1) * perPlayer * seats.length)).fill(id)));
  s.faceDown = pile(supplies, config.supplyCopies);
  s.actionPile = pile(actions, config.actionCopies);
  turnUp(s);
  s.players = seats.map(({ name, bot }) => ({
    name, bot, hand: [], played: [], discard: [],
    family: config.family.slice(0, config.familySize).map((who) => ({ name: who, alive: true, hurt: null, bed: false })),
    deck: shuffle(s, Object.entries(config.startingDeck).flatMap(([id, n]) => Array<string>(n).fill(id))),
    caches: [newCache()], active: 0, actions: 0, picks: 0, stash: 0, look: null,
    shield: 0, beds: 0, intel: { pending: false, next: [] }, handLoss: 0, bonusActions: 0, bonusPicks: 0, peek: null, shuffles: 0, shuffled: 0, out: false, fellOn: null,
  }));
  startTurn(s);
  return s;
}

// --- Steps, which change the copy that `reduce` made ---

const say = (s: GameState, player: number, text: string) => s.log.push({ round: s.round, player, text });

/** Takes the top card of the deck, reshuffling the discard pile when the deck is empty. */
function takeTop(s: GameState, p: Player): string | undefined {
  if (!p.deck.length && p.discard.length) {
    p.deck = shuffle(s, p.discard);
    p.discard = [];
    p.shuffles++;
    p.shuffled = p.deck.length;
  }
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
/** Spent cards go under their pile, to come round again. */
function recycle(s: GameState, ids: string[]) {
  for (const id of ids) (isSupply(id) ? s.faceUp : s.actionPile).unshift(id);
}

function startTurn(s: GameState) {
  const p = s.players[s.current];
  s.phase = 'turn';
  // Last turn's hand was kept until now, since it counts when a disaster strikes.
  p.discard.push(...p.hand);
  p.hand = [];
  p.shuffled = 0;
  p.actions = config.actionsPerTurn + p.bonusActions;
  p.picks = config.picksPerTurn + p.bonusPicks;
  draw(s, p, Math.max(0, config.handSize - p.handLoss));
  p.handLoss = 0; p.bonusActions = 0; p.bonusPicks = 0;
}

function loseRandomSupply(s: GameState, i: number, how: string) {
  const all = s.players[i].caches.flatMap((c) => c.supplies.map((id, at) => ({ c, id, at })));
  if (!all.length) return;
  const lost = all[pickIndex(s, all.length)];
  lost.c.supplies.splice(lost.at, 1);
  recycle(s, [lost.id]);
  say(s, i, `lost ${cardName(lost.id).toLowerCase()} to ${how}`);
}
function playAction(s: GameState, a: Extract<Action, { type: 'play' }>): boolean {
  const p = s.players[s.current];
  const id = p.hand[a.card];
  if (!id || isSupply(id) || blocked(s, p, a.card)) return false;
  const card = actions[id];
  const rival = a.target === undefined ? undefined : s.players[a.target];
  if (card.effect === 'sabotage' && (!rival || rival === p || rival.out || !rival.caches.some((c) => c.supplies.length))) return false;
  if (card.effect === 'repack' && !(a.from && p.caches[a.from.cache]?.supplies[a.from.supply])) return false;
  const trashed = a.trash === undefined ? undefined : p.hand[a.trash];
  if (card.effect === 'trash' && (!trashed || a.trash === a.card || isSupply(trashed))) return false;

  if (card.effect === 'trash') {
    p.hand = p.hand.filter((_, i) => i !== a.trash && i !== a.card);
    recycle(s, [trashed!]);
  } else p.hand.splice(a.card, 1);
  if (card.singleUse) recycle(s, [id]); else p.played.push(id);
  say(s, s.current, `played ${card.name}`);
  p.actions += (card.actions ?? 0) - 1;
  p.picks += card.picks ?? 0;
  p.stash += card.stash ?? 0;
  draw(s, p, card.cards ?? 0);
  switch (card.effect) {
    case 'build': {
      const result = buildAll(p.caches[p.active], pendingNeeds(s, p));
      p.caches[p.active] = result.cache;
      recycle(s, result.uses);
      say(s, s.current, `built ${result.made.join(' and ')}`);
      break;
    }
    case 'fieldkit': {
      const { id: kit, uses } = fieldKit(s, p)!;
      for (const x of uses) p.hand.splice(p.hand.indexOf(x), 1);
      recycle(s, uses);
      p.caches[p.active].subKits.push(kit);
      say(s, s.current, `built ${subKits[kit].name}`);
      break;
    }
    case 'assemble': {
      const c = p.caches[p.active];
      const kit = fullKit(c)!;
      c.subKits = c.subKits.filter((n) => !disasters[kit].needs.includes(n));
      c.kits.push(kit);
      say(s, s.current, `built the ${disasters[kit].kit}`);
      break;
    }
    case 'bed': p.beds++; break;
    case 'run':
      for (let i = 0; i < card.amount!; i++) { const found = takeFaceDown(s); if (found) p.hand.push(found); }
      break;
    case 'repack': p.hand.push(...p.caches[a.from!.cache].supplies.splice(a.from!.supply, 1)); break;
    case 'hideout':
      p.caches.push(newCache());
      p.active = p.caches.length - 1;
      say(s, s.current, 'opened a new cache');
      break;
    case 'expand': p.caches[p.active].capacity += card.amount!; break;
    case 'peek': {
      const next = upcoming(s, card.amount!);
      const { pending } = s;
      p.intel = { pending: !!pending, next };
      p.peek = pending ? [{ kind: 'warning', disaster: pending.disaster, severity: pending.severity, falseAlarm: pending.falseAlarm }, ...next] : [...next];
      break;
    }
    case 'shield': p.shield++; break;
    case 'sabotage': loseRandomSupply(s, a.target!, `the ${p.name}' sabotage`); break;
  }
  return true;
}

/** The next cards that will be drawn, allowing for the rounds left in this act. Deals more of the last act if it runs short. */
function upcoming(s: GameState, n: number): DoomCard[] {
  const out: DoomCard[] = [];
  const used = s.doomDecks.map(() => 0);
  let wait = s.pending?.rounds ?? 0;
  for (let round = s.round; out.length < n; round++) {
    if (wait > 0) { wait--; continue; }
    const act = actOf(round);
    const deck = s.doomDecks[act];
    if (used[act] >= deck.length) deck.unshift(...dealDoom(s, act));
    const card = deck[deck.length - 1 - used[act]++];
    out.push(card);
    if (card.kind === 'warning') wait = config.warningRounds;
  }
  return out;
}

const nextAlive = (s: GameState, from: number) => s.players.findIndex((p, i) => i >= from && !p.out);

function endTurn(s: GameState) {
  const p = s.players[s.current];
  p.discard.push(...p.played);
  p.played = []; p.peek = null; p.actions = 0; p.picks = 0; p.stash = 0;
  const next = nextAlive(s, s.current + 1);
  if (next >= 0) { s.current = next; startTurn(s); } else revealDoom(s);
}

function revealDoom(s: GameState) {
  s.outcomes = [];
  s.died = [];
  s.phase = 'reveal';
  runDownClocks(s);
  if (nextAlive(s, 0) < 0) { s.doomNow = { kind: 'event', event: 'quiet' }; return; }
  if (s.pending) {
    const { disaster, severity, falseAlarm } = s.pending;
    const due = --s.pending.rounds <= 0;
    s.doomNow = { kind: !due ? 'closer' : falseAlarm ? 'falseAlarm' : 'disaster', disaster, severity };
    if (due) { s.pending = null; for (const p of s.players) p.intel.pending = false; }
  } else {
    const act = actOf(s.round);
    if (!s.doomDecks[act].length) s.doomDecks[act] = dealDoom(s, act);
    const card = s.doomDecks[act].pop()!;
    s.doomNow = card;
    for (const p of s.players) p.intel.pending = !!p.intel.next.shift() && card.kind === 'warning';
    if (card.kind === 'warning') s.pending = { ...card, rounds: config.warningRounds, act };
    if (card.kind === 'event') applyEvent(s, card.event);
  }
  if (s.doomNow?.kind === 'disaster') { s.phase = 'brace'; s.current = nextAlive(s, 0); }
}

/** Everyone hurt is a round closer to dying. */
function runDownClocks(s: GameState) {
  s.players.forEach((p, i) => {
    for (const f of p.family) {
      if (!f.hurt || --f.hurt.left > 0) continue;
      s.died.push({ player: i, name: f.name, kind: f.hurt.kind });
      if (f.bed && !config.bedsLast) p.beds--;
      Object.assign(f, { alive: false, hurt: null, bed: false });
    }
    checkFallen(s, p);
  });
}
function checkFallen(s: GameState, p: Player) {
  if (p.out || alive(p)) return;
  p.out = true;
  p.fellOn = s.round;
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
    if (event === 'shop') p.bonusPicks += 1;
  });
}

/** Removes the built kits that met these needs, where this act breaks them. Small kits are used before full ones. */
function breakKits(c: Cache, needs: string[], act: Act): string[] {
  const broke: string[] = [];
  const whole = (n: string) => c.kits.find((k) => disasters[k].needs.includes(n));
  const worn = new Set<string>();
  for (const n of needs) {
    if (whole(n) && (!act.fullKitsBreak || worn.has(whole(n)!))) continue;
    if (c.subKits.includes(n)) {
      if (!act.kitsBreak) continue;
      c.subKits.splice(c.subKits.indexOf(n), 1);
      broke.push(subKits[n].name);
    } else if (whole(n)) worn.add(whole(n)!);
  }
  c.kits = c.kits.filter((k) => !worn.has(k));
  return [...broke, ...[...worn].map((k) => disasters[k].kit)];
}

/** Why a plan for facing a disaster isn't allowed, or null. */
export function badPlan(p: Player, cache: number, needs: string[], choices: Choice[]): string | null {
  if (!p.caches[cache] || choices.length !== needs.length) return 'Choose what to do about each one.';
  if (protection(p.caches[cache], needs.filter((_, i) => choices[i] === 'cover'), p.hand).missing.length) return 'You don’t have enough supplies for all of those.';
  if (choices.filter((c) => c === 'shield').length > p.shield) return 'You don’t have that many barricades.';
  const people = choices.filter((c) => typeof c === 'number');
  if (!people.every((i) => p.family[i]?.alive)) return 'They can’t take the hit.';
  // Nobody soaks up several hits while others stand by.
  const different = new Set(people).size;
  return different === people.length || different === alive(p) ? null : 'Each hit needs a different person.';
}

function brace(s: GameState, index: number, choices: Choice[]): boolean {
  const p = s.players[s.current];
  const doom = s.doomNow;
  if (doom?.kind !== 'disaster') return false;
  const needs = disasters[doom.disaster].severity[doom.severity];
  if (badPlan(p, index, needs, choices)) return false;
  const cache = p.caches[index];
  const covered = needs.filter((_, i) => choices[i] === 'cover');
  const { uses } = protection(cache, covered, p.hand);
  for (const id of uses) {
    const from = p.hand.includes(id) ? p.hand : cache.supplies;
    from.splice(from.indexOf(id), 1);
  }
  recycle(s, uses);
  const broke = breakKits(cache, covered, acts[actOf(s.round)]);
  const blocked = choices.filter((c) => c === 'shield').length;
  p.shield -= blocked;
  const hurt: { name: string; kind: string }[] = [];
  const lost: string[] = [];
  choices.forEach((c, i) => {
    if (typeof c !== 'number') return;
    const f = p.family[c];
    if (!f.alive) return;
    if (f.hurt) {
      lost.push(f.name);
      if (f.bed && !config.bedsLast) p.beds--;
      Object.assign(f, { alive: false, hurt: null, bed: false });
    } else {
      f.hurt = { kind: subKits[needs[i]].hurt, left: config.roundsToLive };
      hurt.push({ name: f.name, kind: f.hurt.kind });
    }
  });
  checkFallen(s, p);
  s.outcomes.push({
    player: s.current, covered, missing: needs.filter((n) => !covered.includes(n)), blocked,
    hurt: hurt.filter((h) => !lost.includes(h.name)), lost, usedUp: uses, broke, out: p.out,
  });
  const next = nextAlive(s, s.current + 1);
  if (next >= 0) s.current = next; else s.phase = 'reveal';
  return true;
}

function nextRound(s: GameState) {
  s.doomNow = null;
  if (s.players.filter((p) => !p.out).length <= 1) { s.phase = 'over'; return; }
  s.round++;
  s.log = [];
  s.current = nextAlive(s, 0);
  startTurn(s);
}

/** Returns the next state, or the same object when the action isn't allowed. */
export function reduce(state: GameState, action: Action): GameState {
  const s = structuredClone(state);
  return step(s, action) ? s : state;
}

/** Changes the state in place, for playing many games fast. False when the action isn't allowed. */
export function step(s: GameState, a: Action): boolean {
  if (a.type === 'brace') return s.phase === 'brace' && brace(s, a.cache, a.choices);
  if (a.type === 'continue') { if (s.phase !== 'reveal') return false; nextRound(s); return true; }
  if (s.phase !== 'turn') return false;
  const p = s.players[s.current];
  if (p.look && a.type !== 'keep') return false;
  switch (a.type) {
    case 'cache': {
      const id = p.hand[a.card];
      if (!id || !isSupply(id) || blocked(s, p, a.card)) return false;
      p.hand.splice(a.card, 1);
      p.stash--;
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
        const card = a.pile === 'actions' ? s.actionPile.pop() : takeFaceDown(s);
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
      const [kept] = p.look.splice(a.index, 1);
      p.hand.push(kept);
      if (isSupply(kept)) s.faceUp.push(...p.look); else recycle(s, p.look);
      p.look = null;
      say(s, s.current, isSupply(kept) ? 'searched for supplies' : 'picked an action card');
      return true;
    }
    case 'selectCache':
      if (!p.caches[a.cache]) return false;
      p.active = a.cache;
      return true;
    case 'useBed': {
      const f = p.family[a.person];
      if (!f?.hurt || f.bed || freeBeds(p) < 1) return false;
      f.bed = true;
      f.hurt.left += config.bedRounds;
      return true;
    }
    case 'treat': {
      const f = p.family[a.person];
      const from = f?.bed && p.actions > 0 ? findCure(p, a.person) : null;
      if (!from) return false;
      const { cure } = injuries[f.hurt!.kind];
      from.splice(from.indexOf(cure), 1);
      recycle(s, [cure]);
      p.actions--;
      if (!config.bedsLast) p.beds--;
      Object.assign(f, { hurt: null, bed: false });
      say(s, s.current, `healed ${f.name}`);
      return true;
    }
    case 'closePeek': p.peek = null; return true;
    case 'endTurn': endTurn(s); return true;
  }
}
