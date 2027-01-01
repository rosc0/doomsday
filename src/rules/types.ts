export type Severity = 'minor' | 'major' | 'catastrophic';

export interface CardDef {
  name: string; type: string; text: string; cost?: number;
  money?: number; cards?: number; actions?: number;
  effect?: string; singleUse?: boolean;
}
export interface SupplyDef { name: string; cost: number; stock?: number; wild?: boolean }
export interface SubKitDef { name: string; needs: string[] }
export interface DisasterDef { name: string; kit: string; needs: string[]; severity: Record<Severity, string[]> }

/** `supplies`, `subKits` and `kits` hold ids; a kit's id is its disaster's. */
export interface Cache { capacity: number; supplies: string[]; subKits: string[]; kits: string[] }

export interface Player {
  name: string;
  /** Bot style, or null for a person. */
  bot: string | null;
  deck: string[]; hand: string[]; played: string[]; discard: string[];
  caches: Cache[]; active: number;
  money: number; actions: number;
  supplyDiscount: number; cacheDiscount: number;
  insurance: number; transfers: number;
  /** Applied to the next hand, then reset. */
  handLoss: number; bonusMoney: number;
  /** Doom cards this player is looking at. */
  peek: DoomCard[] | null;
  survivalPoints: number;
  out: boolean;
}

export type DoomCard =
  | { kind: 'event'; event: string }
  | { kind: 'warning'; disaster: string; severity: Severity; falseAlarm: boolean }
  | { kind: 'disaster'; disaster: string; severity: Severity }
  | { kind: 'falseAlarm'; disaster: string; severity: Severity };

export interface Outcome {
  player: number; covered: string[]; missing: string[];
  blocked: number; handLoss: number; destroyed: string[]; usedUp: string[]; out: boolean;
}

export interface GameState {
  /** turn: `current` is playing. brace: `current` picks a cache. reveal: showing `doomNow`. */
  phase: 'turn' | 'brace' | 'reveal' | 'over';
  rng: number; round: number; current: number;
  players: Player[];
  stock: Record<string, number>;
  doomDecks: DoomCard[][];
  pending: Extract<DoomCard, { kind: 'warning' }> | null;
  doomNow: DoomCard | null;
  outcomes: Outcome[];
  /** Added to supply prices this round. */
  priceShift: number;
  log: { round: number; player: number; text: string }[];
}

export type Action =
  | { type: 'play'; card: number; target?: number }
  | { type: 'playMoney' }
  | { type: 'buyCard'; id: string }
  | { type: 'buySupply'; id: string }
  | { type: 'buyCache' }
  | { type: 'selectCache'; cache: number }
  | { type: 'scrap'; supply: number }
  | { type: 'craft'; id: string }
  | { type: 'complete'; id: string }
  | { type: 'closePeek' }
  | { type: 'endTurn' }
  | { type: 'brace'; cache: number; transfer: boolean }
  | { type: 'continue' };
