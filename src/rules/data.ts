import actionData from '../data/actions.json' with { type: 'json' };
import configData from '../data/config.json' with { type: 'json' };
import doomData from '../data/doom.json' with { type: 'json' };
import kitData from '../data/kits.json' with { type: 'json' };
import supplyData from '../data/supplies.json' with { type: 'json' };
import type { ActionDef, DisasterDef, Severity, SubKitDef, SupplyDef } from './types.ts';

export const config = configData;
export const actions = actionData as Record<string, ActionDef>;
export const supplies = supplyData as Record<string, SupplyDef>;
export const subKits = kitData.subKits as Record<string, SubKitDef>;
export const disasters = kitData.disasters as Record<string, DisasterDef>;
export const events = doomData.events as Record<string, { name: string; text: string }>;
export const acts = doomData.acts as {
  name: string; rounds: number; events: string[]; warnings: Severity[]; falseAlarms: Severity[]; sudden: Severity[];
  /** Built kits are used up by the disaster they protect from. */
  kitsBreak?: boolean;
  /** Full kits break too. */
  fullKitsBreak?: boolean;
}[];

/** Supplies and actions share one id space. */
export const isSupply = (id: string) => id in supplies;
export const cardName = (id: string) => (supplies[id] ?? actions[id]).name;
export const injuries = kitData.injuries as Record<string, { name: string; cure: string }>;
