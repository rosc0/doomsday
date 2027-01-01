/**
 * Plays many games between bots and reports balance.
 *   npm run simulate -- [games]
 */
import { botAction } from '../src/rules/bots.ts';
import { config } from '../src/rules/data.ts';
import { alive, createGame, deckSize, ranking, reduce, score } from '../src/rules/game.ts';

const games = Number(process.argv[2] ?? 400);
const base = ['specialist', 'generalist', 'engineer', 'generalist'];
const stats = Object.fromEntries([...new Set(base)].map((b) => [b, { seats: 0, wins: 0, points: 0, alive: 0, kits: 0, subs: 0, caches: 0, deck: 0, out: 0 }]));
const met = { minor: [0, 0], major: [0, 0], catastrophic: [0, 0] };
let stuck = 0;
for (let g = 0; g < games; g++) {
  const seats = base.map((_, i) => base[(i + g) % base.length]).map((bot) => ({ name: bot, bot }));
  let s = createGame(seats, g * 7919 + 1);
  for (let i = 0; s.phase !== 'over'; i++) {
    if (i > 9000) throw new Error(`game ${g} never ended`);
    const next = reduce(s, botAction(s));
    if (next === s) { stuck++; s = reduce(s, { type: 'endTurn' }); continue; }
    if (next.phase === 'reveal' && s.phase === 'brace' && next.doomNow?.kind === 'disaster') {
      for (const o of next.outcomes) { met[next.doomNow.severity][1]++; if (!o.missing.length) met[next.doomNow.severity][0]++; }
    }
    s = next;
  }
  const order = ranking(s);
  s.players.forEach((p, i) => {
    const t = stats[p.bot!];
    t.seats++;
    if (order[0] === i) t.wins++;
    t.points += score(p); t.alive += alive(p); t.caches += p.caches.length; t.deck += deckSize(p); t.out += Number(p.out);
    t.kits += p.caches.reduce((n, c) => n + c.kits.length, 0); t.subs += p.caches.reduce((n, c) => n + c.subKits.length, 0);
  });
}
console.log(`${games} games of ${config.rounds} rounds, ${stuck} illegal bot moves`);
console.table(Object.fromEntries(Object.entries(stats).map(([k, t]) => {
  const avg = (n: number) => +(n / t.seats).toFixed(2);
  return [k, {
    'win % per seat': Math.round(t.wins / t.seats * 100), points: avg(t.points), 'family alive': avg(t.alive), kits: avg(t.kits),
    'sub-kits': avg(t.subs), caches: avg(t.caches), 'final deck': avg(t.deck), 'out %': Math.round(t.out / t.seats * 100),
  }];
})));
for (const [k, [ok, all]] of Object.entries(met)) console.log(`${k}: fully prepared ${Math.round(ok / all * 100)}% of ${all}`);
