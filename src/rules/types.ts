export type Severity = 'minor' | 'major' | 'catastrophic';

export interface ActionDef {
  name: string; text: string;
  /** How many go in the piles, per player. */
  copies: number;
  cards?: number; actions?: number; picks?: number;
  /** Supplies it lets you cache. */
  stash?: number;
  effect?: string;
  /** Goes back to the pile when played, instead of your discard. */
  singleUse?: boolean;
}
/** `copies` is per player. */
export interface SupplyDef { name: string; copies?: number }
export interface SubKitDef { name: string; needs: string[] }
export interface DisasterDef { name: string; kit: string; needs: string[]; severity: Record<Severity, string[]> }

/** `supplies`, `subKits` and `kits` hold ids; a kit's id is its disaster's. */
export interface Cache { capacity: number; supplies: string[]; subKits: string[]; kits: string[] }

export interface Person { name: string; alive: boolean }

export interface Player {
  name: string;
  /** Bot style, or null for a person. */
  bot: string | null;
  family: Person[];
  /** Ids of supplies and actions, mixed. The end of `deck` is the top. */
  deck: string[]; hand: string[]; played: string[]; discard: string[];
  caches: Cache[]; active: number;
  actions: number;
  /** Cards this player may still take from the piles this turn. */
  picks: number;
  /** Supplies this player may still cache this turn. */
  stash: number;
  /** Face-down cards being looked at. One must be kept before anything else. */
  look: string[] | null;
  /** Lives that will be saved. */
  shield: number;
  /** Times the discard pile became a new deck, and how many cards the last one had. */
  shuffles: number; shuffled: number;
  /** Applied to the next turn, then reset. */
  handLoss: number; bonusActions: number; bonusPicks: number;
  /** Doom cards this player is looking at. */
  peek: DoomCard[] | null;
  out: boolean;
  /** The round the last of the family died. */
  fellOn: number | null;
}

export type DoomCard =
  | { kind: 'event'; event: string }
  | { kind: 'warning'; disaster: string; severity: Severity; falseAlarm: boolean }
  /** A warned disaster is one round closer. */
  | { kind: 'closer'; disaster: string; severity: Severity }
  | { kind: 'disaster'; disaster: string; severity: Severity }
  | { kind: 'falseAlarm'; disaster: string; severity: Severity };

export interface Outcome {
  player: number; covered: string[]; missing: string[];
  /** A barricade saved a life. */
  saved: boolean;
  /** Who died, if anyone. */
  lost: string | null;
  /** Loose supplies spent, from hand or cache. */
  usedUp: string[];
  /** Names of built kits that broke. */
  broke: string[]; out: boolean;
}

export interface GameState {
  /** turn: `current` is playing. brace: `current` picks a cache. reveal: showing `doomNow`. */
  phase: 'turn' | 'brace' | 'reveal' | 'over';
  rng: number; round: number; current: number;
  players: Player[];
  /** Shared supply piles, and a pile of action cards. The end of each is the top. */
  faceDown: string[]; faceUp: string[]; actionPile: string[];
  doomDecks: DoomCard[][];
  /** The warned disaster, and how many rounds are left before it strikes. */
  pending: (Extract<DoomCard, { kind: 'warning' }> & { rounds: number }) | null;
  doomNow: DoomCard | null;
  outcomes: Outcome[];
  log: { round: number; player: number; text: string }[];
}

export type Action =
  | { type: 'cache'; card: number }
  /** `target` is a rival for Sabotage; `from` is a loose supply for Repack; `trash` is a hand card for Trash. */
  | { type: 'play'; card: number; target?: number; trash?: number; from?: { cache: number; supply: number } }
  | { type: 'takeFaceUp' }
  | { type: 'look'; pile: 'supplies' | 'actions' }
  | { type: 'keep'; index: number }
  | { type: 'selectCache'; cache: number }
  | { type: 'closePeek' }
  | { type: 'endTurn' }
  | { type: 'brace'; cache: number }
  | { type: 'continue' };
