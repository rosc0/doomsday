import { actions, config, disasters, injuries, isSupply, subKits } from './data.ts';
import { blocked, buildAll, built, defaultChoices, findCure, freeBeds, pendingNeeds, protection, ranking, reduce, slotsUsed } from './game.ts';
import type { Action, Cache, Choice, GameState, Player } from './types.ts';

/** How a bot plays. Bots only use what a person in their seat could see. */
interface Style {
  /** How many kinds of disaster it prepares for before the rest. */
  kinds: number;
  /** How much it wants each action card. A needed supply is worth about 3. */
  likes: Record<string, number>;
  /** Takes a hit it could have covered, to save supplies, when it can treat the injury. */
  gambles?: boolean;
}
const common = { stash: 2.8, haul: 2.6, combine: 2.4, blueprint: 1.8, bed: 2.2, fieldkit: 1.2, forage: 2.2, coffee: 2, planning: 2.6, shelving: 3.4, trash: 1.8, run: 2.6, hideout: 2.4, barricade: 2, lookout: 1.6, repack: 0.2, sabotage: 0.8 };
export const styles: Record<string, Style> = {
  specialist: { kinds: 1, likes: common },
  generalist: { kinds: 3, likes: { ...common, shelving: 3.8 } },
  engineer: { gambles: true, kinds: 2, likes: { ...common, planning: 3.4, forage: 3, haul: 3.2, sabotage: 0.4 } },
};

const owned = (p: Player) => [...p.deck, ...p.hand, ...p.played, ...p.discard];

/** Kits a cache is for. Each extra cache takes over some of the disasters, since only one can be used at a time. */
function plan(p: Player, me: number, cache: number): string[] {
  const kinds = Object.keys(disasters);
  const mine = kinds.filter((_, i) => (i + me) % kinds.length % p.caches.length === cache);
  return [...new Set(mine.flatMap((k) => disasters[k].needs))];
}

/** The cache that would do best against the coming disaster. */
function shelterFor(s: GameState, p: Player): Cache {
  const missing = (c: Cache) => protection(c, pendingNeeds(s, p), p.hand).missing.length;
  return s.pending ? [...p.caches].sort((a, b) => missing(a) - missing(b))[0] : p.caches[p.active];
}

/** Supplies that would cure someone and aren't to hand. */
const curesWanted = (p: Player) => p.family.flatMap((f, i) => (f.hurt && !findCure(p, i) ? [injuries[f.hurt.kind].cure] : []));

/** How much a card would help, given what is cached and already in the deck. */
function worth(s: GameState, p: Player, me: number, id: string): number {
  const style = styles[p.bot ?? 'generalist'];
  const mine = owned(p);
  if (!isSupply(id)) {
    if (id === 'hideout' && p.caches.length + mine.filter((c) => c === id).length >= config.maxCaches) return 0;
    if (id === 'shelving' && p.caches.every((c) => c.capacity >= (p.caches.length > 1 ? 5 : 9))) return 0;
    const copies = mine.filter((c) => c === id).length;
    if (id === 'bed') {
      if (p.beds + copies >= config.maxBeds) return 0;
      if (p.family.some((f) => f.hurt && !f.bed) && !p.hand.includes(id)) return 7;
    }
    return (style.likes[id] ?? 0) / (1 + copies * 0.5);
  }
  if (curesWanted(p).includes(id)) return 8;
  const urgent = pendingNeeds(s, p);
  // With a disaster coming, only cards within reach count: a copy deep in the deck may not turn up in time.
  const shelter = shelterFor(s, p);
  const reach = [...p.hand, ...shelter.supplies];
  for (const key of protection(shelter, urgent, p.hand).missing) {
    const { needs } = subKits[key];
    if (needs.includes(id) && !reach.includes(id)) return needs.some((n) => n !== id && reach.includes(n)) ? 7 : 5;
  }
  const kinds = Object.keys(disasters);
  let best = 0;
  let wantedBy = 0;
  p.caches.forEach((cache, c) => {
    const have = [...cache.supplies, ...mine];
    for (const key of plan(p, me, c)) {
      const { needs } = subKits[key];
      if (!needs.includes(id) || built(cache, key)) continue;
      wantedBy++;
      const others = needs.filter((n) => n !== id);
      const progress = others.filter((n) => have.includes(n)).length / others.length;
      const rank = Math.min(...kinds.map((k, i) => (disasters[k].needs.includes(key) ? (i + kinds.length - me % kinds.length) % kinds.length : 9)));
      best = Math.max(best, 1.6 + progress * 2 + (urgent.includes(key) ? 2 : 0) + (rank < style.kinds ? 0.6 : 0));
    }
  });
  const held = [...mine, ...p.caches.flatMap((c) => c.supplies)].filter((x) => x === id).length;
  return held >= wantedBy ? 0.1 : best;
}

export function botAction(s: GameState): Action {
  const me = s.current;
  const p = s.players[me];
  const style = styles[p.bot ?? 'generalist'];
  const value = (id: string) => worth(s, p, me, id);

  if (s.phase === 'reveal') return { type: 'continue' };
  if (s.phase === 'brace' && s.doomNow?.kind === 'disaster') {
    const needs = disasters[s.doomNow.disaster].severity[s.doomNow.severity];
    const missing = p.caches.map((c) => protection(c, needs, p.hand).missing.length);
    const cache = missing.indexOf(Math.min(...missing));
    const choices: Choice[] = defaultChoices(p, cache, needs);
    if (style.gambles && !choices.some((c) => c !== 'cover') && freeBeds(p) > 0 && !p.family.some((f) => f.hurt)) {
      const shelf = p.caches.flatMap((c) => c.supplies);
      const cheap = needs.findIndex((n) => !built(p.caches[cache], n) && shelf.includes(injuries[subKits[n].hurt].cure));
      if (cheap >= 0) choices[cheap] = p.family.findIndex((f) => f.alive);
    }
    return { type: 'brace', cache, choices };
  }
  if (p.look) {
    const values = p.look.map(value);
    return { type: 'keep', index: values.indexOf(Math.max(...values)) };
  }
  if (p.peek) return { type: 'closePeek' };

  // Look after the hurt, those with least time first.
  const patients = p.family.map((f, i) => ({ f, i })).filter(({ f }) => f.hurt).sort((a, b) => a.f.hurt!.left - b.f.hurt!.left);
  for (const { f, i } of patients) {
    if (f.bed && p.actions > 0 && findCure(p, i)) return { type: 'treat', person: i };
    if (!f.bed && freeBeds(p) > 0) return { type: 'useBed', person: i };
  }

  const cache = p.caches[p.active];
  const usable = p.hand.map((id, i) => ({ id, i })).filter(({ i }) => !blocked(s, p, i));
  // Cards that pay for themselves come first.
  const free = usable.find(({ id }) => !isSupply(id) && (actions[id].actions ?? 0) >= 1
    && !['stash', 'repack', 'trash'].includes(id) && (id !== 'shelving' || cache.capacity < (p.caches.length > 1 ? 5 : 9)));
  if (free && p.stash < 1) return { type: 'play', card: free.i };
  const bin = usable.find(({ id }) => id === 'trash');
  if (bin && p.stash < 1) {
    // Only bins cards it can't use now and doesn't much want.
    const junk = p.hand.map((id, i) => ({ id, i })).filter(({ id, i }) => i !== bin.i && !isSupply(id)
      && (style.likes[id] < 1.5 || blocked(s, p, i) && (style.likes[id] < 2.7 || id === 'shelving')));
    junk.sort((a, b) => style.likes[a.id] - style.likes[b.id]);
    if (junk.length) return { type: 'play', card: bin.i, trash: junk[0].i };
  }
  if (p.picks > 0 && p.stash < 1) {
    const mine = owned(p);
    const share = mine.filter((id) => !isSupply(id)).length / mine.length;
    const top = s.faceUp[s.faceUp.length - 1];
    if (top && value(top) >= 3) return { type: 'takeFaceUp' };
    const needBed = patients.length > p.beds && p.beds < config.maxBeds && !p.hand.includes('bed');
    if ((needBed || share < 0.5 && !s.pending) && s.actionPile.length) return { type: 'look', pile: 'actions' };
    if (s.faceDown.length + s.faceUp.length > 1) return { type: 'look', pile: 'supplies' };
  }

  // Spend what is left on the most useful thing in hand, in whichever cache it helps most.
  const urgency = pendingNeeds(s, p);
  const gain = (id: string, at: number): number => {
    const c = p.caches[at];
    if (isSupply(id)) {
      const withIt = { ...c, supplies: [...c.supplies, id] };
      const finishes = protection(withIt, urgency).covered.length - protection(c, urgency).covered.length;
      const spare = c.capacity - slotsUsed(c);
      const copies = c.supplies.filter((x) => x === id).length;
      const pool = [...c.supplies, ...owned(p)];
      let fit = 0;
      const urgent = c === shelterFor(s, p) && !c.supplies.includes(id)
        && urgency.some((key) => !built(c, key) && subKits[key].needs.includes(id));
      // On the last round before it strikes, holding the supply in hand works just as well.
      if (urgent && s.pending!.rounds > 1) fit = 6;
      if (patients.some(({ f }) => injuries[f.hurt!.kind].cure === id) && copies < 1) fit = 7;
      for (const key of plan(p, me, at)) {
        const { needs } = subKits[key];
        if (built(c, key) || !needs.includes(id) || copies > 0 && id !== 'batteries') continue;
        const others = needs.filter((n) => n !== id);
        const ready = others.every((n) => c.supplies.includes(n));
        const coming = others.every((n) => pool.includes(n));
        // Loose ends are only worth shelf space while there is plenty of it.
        if (ready || coming && spare > 0 || spare > 2) fit = Math.max(fit, 1 + (ready ? 2 : 0) + (coming ? 1 : 0));
      }
      return fit && fit + finishes * 3;
    }
    const { effect, stash } = actions[id];
    if (stash) {
      const loads = p.hand.filter(isSupply).map((x) => gain(x, at)).filter((g) => g > 0).sort((x, y) => y - x);
      return loads.slice(0, stash).reduce((n, g) => n + g, 0);
    }
    if (effect === 'build') return buildAll(c).made.length * 2.5;
    if (effect === 'assemble') return 4;
    if (effect === 'fieldkit') return 4;
    if (effect === 'shield') return 3;
    if (effect === 'sabotage') return 1;
    return 0;
  };
  const options = p.caches.flatMap((_, at) => p.hand.map((id, i) => ({ id, i, at, gain: 0 }))
    .filter(({ i }) => !blocked(s, { ...p, active: at }, i)).map((o) => ({ ...o, gain: gain(o.id, at) })));
  const best = options.sort((x, y) => y.gain - x.gain)[0];
  if (!best || best.gain <= 0) return { type: 'endTurn' };
  if (best.at !== p.active) return { type: 'selectCache', cache: best.at };
  if (isSupply(best.id)) return { type: 'cache', card: best.i };
  const rivals = ranking(s).filter((i) => i !== me && !s.players[i].out && s.players[i].caches.some((c) => c.supplies.length));
  return { type: 'play', card: best.i, target: rivals[0] };
}

/** Plays bot seats until a person has something to do or the game ends. */
export function runBots(state: GameState): GameState {
  let s = state;
  while (s.phase !== 'over' && s.phase !== 'reveal' && s.players[s.current].bot) {
    const next = reduce(s, botAction(s));
    s = next === s ? reduce(s, { type: 'endTurn' }) : next;
  }
  return s;
}
