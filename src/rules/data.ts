import cardData from '../data/cards.json' with { type: 'json' };
import configData from '../data/config.json' with { type: 'json' };
import doomData from '../data/doom.json' with { type: 'json' };
import kitData from '../data/kits.json' with { type: 'json' };
import supplyData from '../data/supplies.json' with { type: 'json' };
import type { CardDef, DisasterDef, Severity, SubKitDef, SupplyDef } from './types.ts';

export const config = configData;
export const cards = cardData as Record<string, CardDef>;
export const supplies = supplyData as Record<string, SupplyDef>;
export const subKits = kitData.subKits as Record<string, SubKitDef>;
export const disasters = kitData.disasters as Record<string, DisasterDef>;
export const events = doomData.events as Record<string, { name: string; text: string }>;
export const acts = doomData.acts as {
  name: string; events: string[]; warnings: Severity[]; falseAlarms: Severity[]; sudden: Severity[];
}[];
