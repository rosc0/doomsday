import { defaultAt, defaults, disasterNames, events } from './data.ts';
import type { Overrides } from './types.ts';

export interface Setting {
  path: string; label: string;
  /** Left out for on and off settings. */
  min?: number; max?: number; step?: number;
  /** Shows the value times this. */
  scale?: number;
}
export interface Group { title: string; note?: string; settings: Setting[] }

const c = (key: string, label: string, min: number, max: number, step = 1): Setting => ({ path: `config.${key}`, label, min, max, step });
const on = (path: string, label: string): Setting => ({ path, label });
const byName = <T extends { name: string }>(defs: Record<string, T>) => Object.entries(defs).sort(([, a], [, b]) => a.name.localeCompare(b.name));
const actionList = byName(defaults.actions);
const supplyList = byName(defaults.supplies);
const severities = [['minor', 'Minor'], ['major', 'Major'], ['catastrophic', 'Catastrophic']];

/** Every setting a player can change, in the order shown. */
export const groups: Group[] = [
  {
    title: 'Your turn', settings: [
      c('handSize', 'Cards in hand', 1, 10), c('actionsPerTurn', 'Actions', 1, 8), c('picksPerTurn', 'Picks from the piles', 0, 8),
      c('lookAt', 'Cards seen when searching', 1, 8),
    ],
  },
  {
    title: 'Family and healing', settings: [
      c('familySize', 'People in each family', 1, 6), c('roundsToLive', 'Rounds to live when hurt', 1, 10), c('bedRounds', 'Extra rounds in a bed', 0, 10),
      c('maxBeds', 'Beds at once', 1, 4), on('config.bedsLast', 'Beds can be reused'),
    ],
  },
  {
    title: 'Caches', settings: [
      c('cacheCapacity', 'Spots in a new cache', 1, 12), c('maxCaches', 'Most caches', 1, 4), c('completeKitSlots', 'Spots a full kit takes', 1, 4),
    ],
  },
  {
    title: 'Disasters', settings: [
      c('warningRounds', 'Rounds of warning', 1, 6), ...Object.entries(disasterNames).map(([id, name]) => on(`on.${id}`, name)),
    ],
  },
  ...defaults.acts.map((act, i): Group => ({
    title: `Stage ${i + 1}: ${act.name}`,
    note: `One card is turned over each round${i < defaults.acts.length - 1 ? '' : ', and this stage lasts until the game ends'}. These are how many of each are in its deck.`,
    settings: [
      ...(i < defaults.acts.length - 1 ? [{ path: `acts.${i}.rounds`, label: 'Rounds it lasts', min: 1, max: 30 }] : []),
      ...severities.map(([id, name]) => ({ path: `acts.${i}.warnings.${id}`, label: `${name}, with a warning`, min: 0, max: 10 })),
      ...severities.map(([id, name]) => ({ path: `acts.${i}.sudden.${id}`, label: `${name}, no warning`, min: 0, max: 10 })),
      ...severities.map(([id, name]) => ({ path: `acts.${i}.falseAlarms.${id}`, label: `${name} false alarm`, min: 0, max: 10 })),
      ...Object.entries(events).map(([id, e]) => ({ path: `acts.${i}.events.${id}`, label: `Event: ${e.name.toLowerCase()}`, min: 0, max: 10 })),
      on(`acts.${i}.kitsBreak`, 'Small kits break when used'), on(`acts.${i}.fullKitsBreak`, 'Full kits break when used'),
    ],
  })),
  {
    title: 'Starting deck', settings: [...actionList, ...supplyList].map(([id, { name }]) => c(`startingDeck.${id}`, name, 0, 10)),
  },
  {
    title: 'Action card strength', settings: [
      { path: 'actions.stash.stash', label: 'Stash: supplies cached', min: 1, max: 6 },
      { path: 'actions.haul.stash', label: 'Big haul: supplies cached', min: 1, max: 10 },
      { path: 'actions.shelving.amount', label: 'Shelving: spots added', min: 1, max: 6 },
      { path: 'actions.run.amount', label: 'Supply run: supplies gained', min: 1, max: 6 },
      { path: 'actions.lookout.amount', label: 'Lookout: doom cards seen', min: 1, max: 6 },
      { path: 'actions.forage.picks', label: 'Forage: extra picks', min: 1, max: 5 },
      { path: 'actions.trash.cards', label: 'Trash: cards drawn', min: 0, max: 5 },
      { path: 'actions.coffee.cards', label: 'Coffee: cards drawn', min: 0, max: 5 },
      { path: 'actions.coffee.actions', label: 'Coffee: actions gained', min: 1, max: 5 },
      { path: 'actions.planning.cards', label: 'Planning: cards drawn', min: 1, max: 6 },
      { path: 'actions.planning.actions', label: 'Planning: actions gained', min: 0, max: 5 },
    ],
  },
  {
    title: 'Action cards in the pile', note: 'How many of each with four families.',
    settings: actionList.map(([id, { name }]) => ({ path: `actions.${id}.copies`, label: name, min: 0, max: 5, step: 0.25, scale: 4 })),
  },
  { title: 'One-use action cards', settings: actionList.map(([id, { name }]) => on(`actions.${id}.singleUse`, name)) },
  {
    title: 'Supplies in the piles', note: 'How many of each per family: the first number times the supply’s own.',
    settings: [c('supplyCopies', 'All supplies', 0.5, 8, 0.5), ...supplyList.map(([id, { name }]) => ({ path: `supplies.${id}.copies`, label: name, min: 0.5, max: 6, step: 0.5 }))],
  },
  { title: 'Rivals', settings: [c('rivals', 'Other families', 1, 3)] },
];
const byPath = new Map(groups.flatMap((g) => g.settings).map((x) => [x.path, x]));

/** Keeps only real settings within their limits that differ from the default. Safe to give anything. */
export function clean(input: unknown): Overrides {
  const out: Overrides = {};
  if (!input || typeof input !== 'object') return out;
  for (const [path, value] of Object.entries(input)) {
    const setting = byPath.get(path);
    const usual = defaultAt(path);
    if (!setting || typeof value !== typeof usual || value === usual) continue;
    if (typeof value === 'boolean') out[path] = value;
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const step = setting.step ?? 1;
    const fixed = Math.min(setting.max!, Math.max(setting.min!, Math.round(value / step) * step));
    if (fixed !== usual) out[path] = fixed;
  }
  // There has to be something to survive.
  if (Object.keys(disasterNames).every((id) => out[`on.${id}`] === false)) delete out[`on.${Object.keys(disasterNames)[0]}`];
  return out;
}
