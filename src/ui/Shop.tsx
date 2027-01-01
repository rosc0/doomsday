import { useState } from 'react';
import { cards, config, disasters, subKits, supplies } from '../rules/data.ts';
import { canComplete, covers, craftUses, hasRoom, supplyPrice } from '../rules/game.ts';
import type { Action, GameState, Player } from '../rules/types.ts';
import { Icon } from './icons.tsx';

interface Props { game: GameState; me: Player; send: (a: Action) => void }

function Supply({ id, game, me, send }: Props & { id: string }) {
  const cache = me.caches[me.active];
  const held = cache.supplies.includes(id);
  const price = supplyPrice(game, me, id);
  const sold = game.stock[id] < 1;
  return (
    <button className={`supply ${held ? 'held' : ''}`} disabled={sold || me.money < price || !hasRoom(cache)}
      onClick={() => send({ type: 'buySupply', id })}>
      <Icon id={id} /><b>{supplies[id].name}</b>
      <span>{held ? 'Have it' : sold ? 'Sold out' : `$${price}`}</span>
    </button>
  );
}

function Recipes(props: Props) {
  const { me, send } = props;
  const cache = me.caches[me.active];
  return (
    <>
      {!hasRoom(cache) && <p className="note">This cache is full. Craft a kit, throw something out or buy another cache.</p>}
      {Object.entries(disasters).map(([id, d]) => {
        const owned = cache.kits.includes(id);
        const ready = d.needs.filter((n) => covers(cache, n)).length;
        return (
          <section key={id} className={`recipe ${id}`}>
            <div className="head">
              <Icon id={id} /><h2>{d.name}</h2>{!owned && <span>{ready} of {d.needs.length}</span>}
              {owned ? <span>Complete</span>
                : <button className="go" disabled={!canComplete(me, id)} onClick={() => send({ type: 'complete', id })}>
                  Complete kit ${config.completeKitCost}
                </button>}
            </div>
            {d.needs.map((n) => {
              const have = covers(cache, n);
              const can = craftUses(cache, n) !== null;
              return (
                <div key={n} className={`sub ${have ? 'have' : ''}`}>
                  <div><h3>{subKits[n].name}</h3>
                    {have && !can ? <span className="tick">Ready</span>
                      : <button className={can ? 'go' : ''} disabled={!can} onClick={() => send({ type: 'craft', id: n })}>{have ? 'Craft another' : 'Craft'}</button>}
                  </div>
                  <div className={`parts n${subKits[n].needs.length}`}>{subKits[n].needs.map((x) => <Supply key={x} id={x} {...props} />)}</div>
                </div>
              );
            })}
          </section>
        );
      })}
      <section className="recipe any">
        <div className="sub"><div><h3>Stands in for any missing supply</h3></div>
          <div className="parts"><Supply id="tape" {...props} /></div></div>
      </section>
    </>
  );
}

function Market({ me, send }: Props) {
  return (
    <div className="market">
      {Object.entries(cards).filter(([, c]) => c.cost !== undefined).map(([id, c]) => (
        <button key={id} className={`card ${c.type}`} disabled={me.money < c.cost!} onClick={() => send({ type: 'buyCard', id })}>
          <b>{c.name}</b><span>{c.text}</span><strong>${c.cost}</strong>
        </button>
      ))}
    </div>
  );
}

export function Shop(props: Props) {
  const [tab, setTab] = useState<'supplies' | 'cards'>('supplies');
  return (
    <section className="shop">
      <div className="tabs" role="group" aria-label="Shop">
        <button aria-pressed={tab === 'supplies'} onClick={() => setTab('supplies')}>Supplies and kits</button>
        <button aria-pressed={tab === 'cards'} onClick={() => setTab('cards')}>Cards for your deck</button>
      </div>
      {tab === 'supplies' ? <Recipes {...props} /> : <Market {...props} />}
    </section>
  );
}
