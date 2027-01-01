import { cards, config, disasters, subKits } from './data.ts';
import { cachePrice, canComplete, check, covers, craftUses, hasRoom, reduce, score, slotsUsed, supplyPrice } from './game.ts';
import type { Action, GameState, Player } from './types.ts';

/** How a bot plays. Bots only use what a person in their seat could see. */
interface Style {
  label: string;
  /** Rounds spent building the deck before supplies come first. */
  buildRounds: number;
  /** Kits it aims for. */
  kits: number;
  /** Action cards it likes, and how many of each. */
  likes: Record<string, number>;
}
export const styles: Record<string, Style> = {
  specialist: { label: 'Specialist', buildRounds: 3, kits: 2, likes: { blackMarket: 1, insurance: 1 } },
  generalist: { label: 'Generalist', buildRounds: 3, kits: 3, likes: { blackMarket: 2, expand: 1 } },
  engineer: { label: 'Engineer', buildRounds: 6, kits: 3, likes: { planning: 2, blackMarket: 1, realEstate: 1 } },
};

const order = (s: GameState, me: number) => {
  const all = Object.keys(disasters);
  return all.map((_, i) => all[(i + me) % all.length]);
};
const count = (p: Player, id: string) => [...p.deck, ...p.hand, ...p.played, ...p.discard].filter((c) => c === id).length;

/** Sub-kits it wants in the active cache, most urgent first. */
function wanted(s: GameState, p: Player, me: number, style: Style): string[] {
  const list: string[] = [];
  if (s.pending) list.push(...disasters[s.pending.disaster].severity[s.pending.severity]);
  for (const id of order(s, me).slice(0, style.kits)) {
    if (!p.caches.some((c) => c.kits.includes(id))) list.push(...disasters[id].needs);
  }
  return [...new Set(list)].filter((id) => !covers(p.caches[p.active], id));
}

export function botAction(s: GameState): Action {
  const me = s.current;
  const p = s.players[me];
  const style = styles[p.bot ?? 'generalist'];

  if (s.phase === 'reveal') return { type: 'continue' };
  if (s.phase === 'brace' && s.doomNow?.kind === 'disaster') {
    const { disaster, severity } = s.doomNow;
    const missing = (i: number, all: boolean) => check(p, disaster, severity, i, all).missing.length;
    let best = 0;
    p.caches.forEach((_, i) => { if (missing(i, false) < missing(best, false)) best = i; });
    return { type: 'brace', cache: best, transfer: p.transfers > 0 && missing(best, true) < missing(best, false) };
  }
  if (p.peek) return { type: 'closePeek' };

  // Cards that keep the turn going first, then the rest, then money.
  const actions = p.hand.map((id, i) => ({ card: cards[id], i })).filter((x) => x.card.type === 'action');
  if (p.actions > 0 && actions.length) {
    actions.sort((a, b) => (b.card.actions ?? 0) - (a.card.actions ?? 0) || (b.card.cards ?? 0) - (a.card.cards ?? 0));
    const rivals = s.players.map((_, i) => i).filter((i) => i !== me && !s.players[i].out);
    rivals.sort((a, b) => score(s.players[b]) - score(s.players[a]));
    return { type: 'play', card: actions[0].i, target: rivals[0] };
  }
  if (p.hand.some((id) => cards[id].type === 'money')) return { type: 'playMoney' };

  const cache = p.caches[p.active];
  const want = wanted(s, p, me, style);
  for (const id of Object.keys(disasters)) if (canComplete(p, id)) return { type: 'complete', id };
  for (const id of want) if (craftUses(cache, id)) return { type: 'craft', id };

  const urgent = !!s.pending && check(p, s.pending.disaster, s.pending.severity, p.active, false).missing.length > 0;
  if (s.round <= style.buildRounds && !urgent || p.money >= 6 && s.round <= 8 && count(p, 'investment') < 2) {
    if (p.money >= 6) return { type: 'buyCard', id: 'investment' };
    const liked = Object.entries(style.likes).find(([id, n]) => count(p, id) < n && p.money >= cards[id].cost!);
    if (liked && count(p, 'hustle') > 0) return { type: 'buyCard', id: liked[0] };
    if (p.money >= 3 && count(p, 'hustle') < 4) return { type: 'buyCard', id: 'hustle' };
  }
  const room = cache.capacity - slotsUsed(cache);
  for (const id of want) {
    const missing = [...subKits[id].needs];
    for (const have of cache.supplies) { const at = missing.indexOf(have); if (at >= 0) missing.splice(at, 1); }
    if (missing.length > room) continue;
    const buy = missing.find((m) => s.stock[m] > 0 && p.money >= supplyPrice(s, p, m));
    if (buy) return { type: 'buySupply', id: buy };
  }
  const price = cachePrice(p);
  if (price !== null && p.money >= price && (!hasRoom(cache) || room < 3) && s.round < config.rounds - 2) return { type: 'buyCache' };
  if (s.round < config.rounds - 4 && p.money >= 3 && count(p, 'hustle') < 5) {
    return { type: 'buyCard', id: p.money >= 6 ? 'investment' : 'hustle' };
  }
  return { type: 'endTurn' };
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
