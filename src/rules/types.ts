export type Severity = 'minor' | 'major' | 'catastrophic';
/** Changes from the default settings, by path, such as `config.handSize`. */
export type Overrides = Record<string, number | boolean>;

export interface Act {
  name: string; rounds: number;
  /** How many of each card its doom deck holds. */
  warnings: Record<Severity, number>; falseAlarms: Record<Severity, number>; sudden: Record<Severity, number>;
  events: Record<string, number>;
  /** Small kits are used up by the disaster they protect from. */
  kitsBreak: boolean;
  /** Full kits break too. */
  fullKitsBreak: boolean;
}

export interface ActionDef {
  name: string; text: string;
  /** How many go in the piles, per player. */
  copies: number;
  cards?: number; actions?: number; picks?: number;
  /** Supplies it lets you cache. */
  stash?: number;
  /** What the effect adds or shows, where that can vary. */
  amount?: number;
  effect?: string;
  /** Goes back to the pile when played, instead of your discard. */
  singleUse?: boolean;
}
/** `copies` is relative to other supplies. The config sets how many that is per player. */
export interface SupplyDef { name: string; copies?: number }
/** `hurt` is what happens to someone who takes the hit when this is missing. */
export interface SubKitDef { name: string; needs: string[]; hurt: string }
export interface DisasterDef { name: string; kit: string; needs: string[]; severity: Record<Severity, string[]> }

/** `supplies`, `subKits` and `kits` hold ids; a kit's id is its disaster's. */
export interface Cache { capacity: number; supplies: string[]; subKits: string[]; kits: string[] }

export interface Person {
  name: string; alive: boolean;
  /** An injury, and how many rounds they have left without treatment. */
  hurt: { kind: string; left: number } | null;
  bed: boolean;
}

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
  /** Hits that can be blocked. */
  shield: number;
  /** Medical beds, in use or not. */
  beds: number;
  /** Times the discard pile became a new deck, and how many cards the last one had. */
  shuffles: number; shuffled: number;
  /** Applied to the next turn, then reset. */
  handLoss: number; bonusActions: number; bonusPicks: number;
  /** Doom cards this player is looking at. */
  peek: DoomCard[] | null;
  /** What this player has learned: the truth about the coming disaster, and the doom cards after it. */
  intel: { pending: boolean; next: DoomCard[] };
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

/** How one thing a disaster asks for is met: with supplies or a kit, a barricade, or the person who takes the hit. */
export type Choice = 'cover' | 'shield' | number;

export interface Outcome {
  player: number; covered: string[]; missing: string[];
  /** Hits a barricade stopped. */
  blocked: number;
  hurt: { name: string; kind: string }[];
  /** Who died. */
  lost: string[];
  /** Loose supplies spent, from hand or cache. */
  usedUp: string[];
  /** Names of built kits that broke. */
  broke: string[]; out: boolean;
}

export interface GameState {
  /** Settings this game was started with. */
  settings: Overrides;
  /** turn: `current` is playing. brace: `current` decides how to face the disaster. reveal: showing `doomNow`. */
  phase: 'turn' | 'brace' | 'reveal' | 'over';
  rng: number; round: number; current: number;
  players: Player[];
  /** Shared supply piles, and a pile of action cards. The end of each is the top. */
  faceDown: string[]; faceUp: string[]; actionPile: string[];
  doomDecks: DoomCard[][];
  /** The warned disaster, and how many rounds are left before it strikes. */
  pending: (Extract<DoomCard, { kind: 'warning' }> & { rounds: number; act: number }) | null;
  doomNow: DoomCard | null;
  outcomes: Outcome[];
  /** People whose time ran out this round. */
  died: { player: number; name: string; kind: string }[];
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
  /** `choices` line up with what the disaster asks for. */
  | { type: 'brace'; cache: number; choices: Choice[] }
  | { type: 'useBed'; person: number }
  | { type: 'treat'; person: number }
  | { type: 'continue' };
