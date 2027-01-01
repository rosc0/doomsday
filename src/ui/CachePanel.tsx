import { disasters, subKits, supplies } from '../rules/data.ts';
import { slotsUsed } from '../rules/game.ts';
import type { Action, Cache, Player } from '../rules/types.ts';
import { Icon } from './icons.tsx';

/** With `pick`, loose supplies become buttons. */
export function Shelf({ cache, pick }: { cache: Cache; pick?: (i: number) => void }) {
  const empty = cache.capacity - slotsUsed(cache);
  return (
    <ul className={`shelf ${cache.capacity === 3 ? 'three' : ''}`}>
      {cache.kits.map((id) => <li key={id} className={`kit ${id}`}><Icon id={id} /><span>{disasters[id].kit}</span></li>)}
      {cache.subKits.map((id) => <li key={id} className="sub"><Icon id={subKits[id].needs[0]} /><span>{subKits[id].name}</span></li>)}
      {cache.supplies.map((id, i) => (
        <li key={`${id}-${i}`}>
          {pick ? <button onClick={() => pick(i)}><Icon id={id} /><span>{supplies[id].name}</span></button>
            : <><Icon id={id} /><span>{supplies[id].name}</span></>}
        </li>
      ))}
      {Array.from({ length: empty }, (_, i) => <li key={`e${i}`} className="empty">Empty</li>)}
    </ul>
  );
}

export function CachePanel({ me, send, showKits }: { me: Player; send: (a: Action) => void; showKits: () => void }) {
  return (
    <section className="cache">
      <div className="tabs" role="group" aria-label="Your caches">
        {me.caches.map((c, i) => (
          <button key={i} aria-pressed={i === me.active} aria-label={`Cache ${i + 1}, ${slotsUsed(c)} of ${c.capacity} full`} onClick={() => send({ type: 'selectCache', cache: i })}>
            {me.caches.length > 3 || me.caches.length > 2 && i !== me.active ? '' : 'Cache '}{me.caches.length > 1 ? `${i + 1} ` : ''}<small>{slotsUsed(c)}/{c.capacity}</small>
          </button>
        ))}
        <button className="guide" onClick={showKits}>Kit list</button>
      </div>
      <Shelf cache={me.caches[me.active]} />
    </section>
  );
}
