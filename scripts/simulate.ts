/**
 * Plays many games between bots and reports balance.
 *   npm run simulate -- [games]
 */
import { botAction } from '../src/rules/bots.ts';
import { createGame, deckSize, reduce, winners } from '../src/rules/game.ts';

const games = Number(process.argv[2] ?? 400);
const base = ['specialist', 'generalist', 'engineer', 'generalist'];
const stats = Object.fromEntries([...new Set(base)].map((b) => [b, { seats: 0, wins: 0, lasted: 0, size: 0, deck: 0, shuffles: 0 }]));
const met = { minor: [0, 0], major: [0, 0], catastrophic: [0, 0] };
const lengths: number[] = [];
const firstOut: number[] = [];
let stuck = 0;
let draws = 0;
for (let g = 0; g < games; g++) {
  const seats = base.map((_, i) => base[(i + g) % base.length]).map((bot) => ({ name: bot, bot }));
  let s = createGame(seats, g * 7919 + 1);
  for (let i = 0; s.phase !== 'over'; i++) {
    if (i > 30000) throw new Error(`game ${g} never ended`);
    const next = reduce(s, botAction(s));
    if (next === s) { stuck++; s = reduce(s, { type: 'endTurn' }); continue; }
    if (next.phase === 'reveal' && s.phase === 'brace' && next.doomNow?.kind === 'disaster') {
      for (const o of next.outcomes) { met[next.doomNow.severity][1]++; if (!o.missing.length) met[next.doomNow.severity][0]++; }
    }
    s = next;
  }
  const won = winners(s);
  if (won.length > 1) draws++;
  lengths.push(s.round);
  firstOut.push(Math.min(...s.players.map((p) => p.fellOn ?? Infinity)));
  s.players.forEach((p, i) => {
    const t = stats[p.bot!];
    t.seats++;
    if (won.includes(i)) t.wins += 1 / won.length;
    t.lasted += p.fellOn ?? s.round; t.deck += deckSize(p); t.shuffles += p.shuffles;
    t.size += Math.max(...p.caches.map((c) => c.capacity));
  });
}
const spread = (list: number[]) => {
  const l = [...list].sort((a, b) => a - b);
  return `${l[0]} to ${l[l.length - 1]}, half by ${l[Math.floor(l.length / 2)]}`;
};
console.log(`${games} games, ${draws} draws, ${stuck} illegal bot moves`);
console.log(`Rounds played: ${spread(lengths)}. First family gone: round ${spread(firstOut)}`);
console.table(Object.fromEntries(Object.entries(stats).map(([k, t]) => {
  const avg = (n: number) => +(n / t.seats).toFixed(1);
  return [k, { 'win % per seat': Math.round(t.wins / t.seats * 100), 'rounds lasted': avg(t.lasted), 'cache size': avg(t.size), 'final deck': avg(t.deck), shuffles: avg(t.shuffles) }];
})));
for (const [k, [ok, all]] of Object.entries(met)) console.log(`${k}: fully prepared ${Math.round(ok / all * 100)}% of ${all}`);
