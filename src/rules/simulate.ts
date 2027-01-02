import { botAction } from './bots.ts';
import { acts, config } from './data.ts';
import { actOf, alive, createGame, deckSize, step, winners } from './game.ts';
import type { Severity } from './types.ts';

const STYLES = ['specialist', 'generalist', 'engineer', 'generalist'];
/** Rounds at which to count who is still alive. */
export const CHECKS = [10, 20, 30, 40];
/** Games still going by now are stopped. */
const LONGEST = 150;

type Tally = [ready: number, all: number];
export interface Result {
  rounds: number; finished: boolean; winners: number; firstGone: number;
  ready: Tally[]; severity: Record<Severity, Tally>;
  /** Share of people alive at each check. */
  alive: number[];
  hurt: number; healed: number; timedOut: number; secondHit: number; refused: number;
  players: { bot: string; won: number; lasted: number; caches: number; deck: number; shuffles: number }[];
}

/** Plays one game between bots, with the settings in play. */
export function playOut(seed: number): Result {
  const seats = Array.from({ length: config.rivals + 1 }, (_, i) => STYLES[(i + seed) % STYLES.length]).map((bot) => ({ name: bot, bot }));
  const s = createGame(seats, seed * 7919 + 1);
  const r: Result = {
    rounds: 0, finished: true, winners: 0, firstGone: 0, ready: acts.map(() => [0, 0]),
    severity: { minor: [0, 0], major: [0, 0], catastrophic: [0, 0] },
    alive: [], hurt: 0, healed: 0, timedOut: 0, secondHit: 0, refused: 0, players: [],
  };
  const people = () => s.players.reduce((n, p) => n + alive(p), 0) / (seats.length * config.familySize);
  while (s.phase !== 'over' && s.round <= LONGEST) {
    const before = s.phase;
    if (before === 'turn' && s.round === CHECKS[r.alive.length]) r.alive.push(people());
    if (!step(s, botAction(s))) { r.refused++; step(s, { type: 'endTurn' }); }
    if (s.phase !== 'reveal' || before === 'reveal') continue;
    r.timedOut += s.died.length;
    r.healed += s.log.filter((l) => l.text.startsWith('healed')).length;
    for (const o of s.outcomes) {
      if (s.doomNow?.kind !== 'disaster') break;
      for (const tally of [r.ready[actOf(s.round)], r.severity[s.doomNow.severity]]) { tally[1]++; if (!o.missing.length) tally[0]++; }
      r.hurt += o.hurt.length;
      r.secondHit += o.lost.length;
    }
  }
  while (r.alive.length < CHECKS.length) r.alive.push(s.phase === 'over' ? 0 : people());
  const won = winners(s);
  r.finished = s.phase === 'over';
  r.rounds = s.round;
  r.winners = won.length;
  r.firstGone = Math.min(...s.players.map((p) => p.fellOn ?? Infinity));
  r.players = s.players.map((p, i) => ({
    bot: p.bot!, won: won.includes(i) ? 1 / won.length : 0, lasted: p.fellOn ?? s.round, caches: p.caches.length, deck: deckSize(p), shuffles: p.shuffles,
  }));
  return r;
}

export interface Summary {
  games: number; unfinished: number; draws: number;
  rounds: { low: number; middle: number; high: number }; firstGone: number;
  /** Percentages, or null where nothing happened. */
  ready: (number | null)[]; alive: number[]; healed: number | null;
}
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const percent = (part: number, all: number) => (all ? Math.round(part / all * 100) : null);
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

export function summarise(results: Result[]): Summary {
  const rounds = results.map((r) => r.rounds);
  return {
    games: results.length,
    unfinished: results.filter((r) => !r.finished).length,
    draws: percent(results.filter((r) => r.finished && r.winners > 1).length, results.length)!,
    rounds: { low: Math.min(...rounds), middle: middle(rounds), high: Math.max(...rounds) },
    firstGone: middle(results.map((r) => r.firstGone)),
    ready: results[0].ready.map((_, i) => percent(sum(results.map((r) => r.ready[i][0])), sum(results.map((r) => r.ready[i][1])))),
    alive: CHECKS.map((_, i) => sum(results.map((r) => r.alive[i])) / results.length),
    healed: percent(sum(results.map((r) => r.healed)), sum(results.map((r) => r.hurt))),
  };
}
