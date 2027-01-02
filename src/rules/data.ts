import actionData from '../data/actions.json' with { type: 'json' };
import configData from '../data/config.json' with { type: 'json' };
import doomData from '../data/doom.json' with { type: 'json' };
import kitData from '../data/kits.json' with { type: 'json' };
import supplyData from '../data/supplies.json' with { type: 'json' };
import type { Act, ActionDef, DisasterDef, Overrides, SubKitDef, SupplyDef } from './types.ts';

const fill = <T,>(ids: string[], value: T) => Object.fromEntries(ids.map((id) => [id, value]));

/** Everything that settings can change, at its default. */
export const defaults = {
  config: {
    ...configData,
    startingDeck: { ...fill([...Object.keys(actionData), ...Object.keys(supplyData)], 0), ...configData.startingDeck } as Record<string, number>,
  },
  actions: Object.fromEntries(Object.entries(actionData as Record<string, ActionDef>).map(([id, a]) => [id, { singleUse: false, ...a }])) as Record<string, ActionDef>,
  supplies: Object.fromEntries(Object.entries(supplyData as Record<string, SupplyDef>).map(([id, x]) => [id, { copies: 1, ...x }])) as Record<string, SupplyDef>,
  acts: doomData.acts as Act[],
  /** Disasters in play. */
  on: fill(Object.keys(kitData.disasters), true) as Record<string, boolean>,
};

// The values in play. `applySettings` changes what is in these, so always read them fresh.
export const config = structuredClone(defaults.config);
export const actions = structuredClone(defaults.actions);
export const supplies: Record<string, SupplyDef> = {};
export const subKits: Record<string, SubKitDef> = {};
export const disasters: Record<string, DisasterDef> = {};
export const acts = structuredClone(defaults.acts);
export const events = doomData.events as Record<string, { name: string; text: string }>;
export const injuries = kitData.injuries as Record<string, { name: string; cure: string }>;
export const disasterNames = Object.fromEntries(Object.entries(kitData.disasters).map(([id, d]) => [id, d.name]));
let current: Overrides = {};
export const currentSettings = () => current;

/** The default at a path, or undefined if there's no such setting. */
export function defaultAt(path: string): unknown {
  return path.split('.').reduce<unknown>((at, key) => (at && typeof at === 'object' && Object.hasOwn(at, key) ? (at as Record<string, unknown>)[key] : undefined), defaults);
}

function replace(target: object, from: object) {
  for (const key of Object.keys(target)) delete (target as Record<string, unknown>)[key];
  Object.assign(target, from);
}
const only = <T,>(from: Record<string, T>, keep: (id: string) => boolean) => Object.fromEntries(Object.entries(from).filter(([id]) => keep(id)));

/** Puts the defaults plus these changes in play. Paths that don't exist are ignored. */
export function applySettings(overrides: Overrides) {
  const next = structuredClone(defaults);
  for (const [path, value] of Object.entries(overrides)) {
    if (typeof value !== typeof defaultAt(path)) continue;
    const keys = path.split('.');
    const last = keys.pop()!;
    (keys.reduce<unknown>((at, key) => (at as Record<string, unknown>)[key], next) as Record<string, unknown>)[last] = value;
  }
  // Without a disaster, its kits go too, and supplies that no kit or injury needs.
  replace(disasters, only(kitData.disasters as Record<string, DisasterDef>, (id) => next.on[id]));
  replace(subKits, only(kitData.subKits as Record<string, SubKitDef>, (id) => Object.values(disasters).some((d) => d.needs.includes(id))));
  const needed = new Set([...Object.values(subKits).flatMap((k) => k.needs), ...Object.values(subKits).map((k) => injuries[k.hurt].cure)]);
  replace(supplies, only(next.supplies, (id) => needed.has(id)));
  next.config.startingDeck = only(next.config.startingDeck, (id) => needed.has(id) || id in actionData);
  replace(config, next.config);
  replace(actions, next.actions);
  acts.splice(0, acts.length, ...next.acts);
  current = overrides;
}
applySettings({});

/** Supplies and actions share one id space. */
export const isSupply = (id: string) => id in supplies;
export const cardName = (id: string) => (supplies[id] ?? actions[id]).name;
export const plural = (n: number, word: string) => `${n} ${n === 1 ? word : word.endsWith('y') ? `${word.slice(0, -1)}ies` : `${word}s`}`;

/** What an action card does, with its current numbers. */
export function actionText(id: string): string {
  const card = actions[id] as unknown as Record<string, number>;
  return actions[id].text.replace(/\{(\w+)(?:\|([^}]+))?\}/g, (_, key: string, word?: string) => {
    if (key === 'maxCaches') return String(config.maxCaches);
    if (key === 'patients') return config.bedsLast ? 'you can use again and again' : 'for one patient';
    return word ? plural(card[key], word) : String(card[key]);
  });
}
