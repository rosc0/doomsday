/**
 * Plays many games between bots and reports balance.
 *   npm run simulate -- [games] ['{"config.handSize":6}']
 * The second argument is settings, as copied from the game's settings screen.
 */
import { acts, applySettings } from '../src/rules/data.ts';
import { CHECKS, playOut, summarise } from '../src/rules/simulate.ts';
import { clean } from '../src/rules/settings.ts';

const games = Number(process.argv[2] ?? 400);
applySettings(clean(JSON.parse(process.argv[3] ?? '{}')));
const results = Array.from({ length: games }, (_, i) => playOut(i));
const s = summarise(results);
const total = (f: (r: (typeof results)[number]) => number) => results.reduce((n, r) => n + f(r), 0);

console.log(`${games} games, ${s.draws}% draws, ${s.unfinished} never finished, ${total((r) => r.refused)} illegal bot moves`);
console.log(`Rounds: ${s.rounds.low} to ${s.rounds.high}, half by ${s.rounds.middle}. First family gone: half by round ${s.firstGone}`);
console.log(`Still alive: ${CHECKS.map((c, i) => `round ${c} ${Math.round(s.alive[i] * 100)}%`).join(', ')}`);
s.ready.forEach((n, i) => console.log(`Ready, ${acts[i].name}: ${n ?? '-'}%`));
for (const k of ['minor', 'major', 'catastrophic'] as const) console.log(`Ready, ${k}: ${Math.round(total((r) => r.severity[k][0]) / total((r) => r.severity[k][1]) * 100)}%`);
console.log(`Per game: ${(total((r) => r.hurt) / games).toFixed(1)} hurt, ${s.healed}% healed, ${(total((r) => r.timedOut) / games).toFixed(1)} ran out of time, ${(total((r) => r.secondHit) / games).toFixed(1)} killed by a second hit`);
const players = results.flatMap((r) => r.players);
console.table(Object.fromEntries([...new Set(players.map((p) => p.bot))].map((bot) => {
  const mine = players.filter((p) => p.bot === bot);
  const avg = (f: (p: (typeof mine)[number]) => number) => +(mine.reduce((n, p) => n + f(p), 0) / mine.length).toFixed(1);
  return [bot, { 'win %': Math.round(avg((p) => p.won * 100)), 'rounds lasted': avg((p) => p.lasted), caches: avg((p) => p.caches), 'final deck': avg((p) => p.deck), shuffles: avg((p) => p.shuffles) }];
})));
