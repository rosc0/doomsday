import { disasters, subKits, supplies } from '../rules/data.ts';
import { cachePrice, slotsUsed } from '../rules/game.ts';
import type { Action, Cache, GameState, Player } from '../rules/types.ts';
import { Icon } from './icons.tsx';

export function Shelf({ cache, scrap }: { cache: Cache; scrap?: (i: number) => void }) {
  const empty = cache.capacity - slotsUsed(cache);
  return (
    <ul className="shelf">
      {cache.kits.map((id) => <li key={id} className={`kit ${id}`}><Icon id={id} /><span>{disasters[id].kit}</span></li>)}
      {cache.subKits.map((id, i) => (
        <li key={`${id}${i}`} className="sub"><Icon id={subKits[id].needs[0]} /><span>{subKits[id].name}</span></li>
      ))}
      {cache.supplies.map((id, i) => (
        <li key={`${id}-${i}`} className="item">
          <Icon id={id} /><span>{supplies[id].name}</span>
          {scrap && <button onClick={() => scrap(i)} aria-label={`Throw out ${supplies[id].name}`}>×</button>}
        </li>
      ))}
      {Array.from({ length: empty }, (_, i) => <li key={i} className="empty">Empty</li>)}
    </ul>
  );
}

export function CachePanel({ me, send }: { game: GameState; me: Player; send: (a: Action) => void }) {
  const price = cachePrice(me);
  return (
    <section className="cache">
      <div className="tabs" role="group" aria-label="Your caches">
        {me.caches.map((c, i) => (
          <button key={i} aria-pressed={i === me.active} onClick={() => send({ type: 'selectCache', cache: i })}>
            Cache {i + 1} <small>{slotsUsed(c)}/{c.capacity}</small>
          </button>
        ))}
        {price !== null && <button className="buy" disabled={me.money < price} onClick={() => send({ type: 'buyCache' })}>Buy cache ${price}</button>}
      </div>
      <Shelf cache={me.caches[me.active]} scrap={(supply) => send({ type: 'scrap', supply })} />
    </section>
  );
}
