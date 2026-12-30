export type TeamId = 'A' | 'B';

export type AllocationMode = 'off_low' | 'individual';
export type BirdieMode = 'net' | 'gross';
export type GameMode = 'high_low' | 'stroke' | 'best_ball';
export type AppTab = 'rounds' | 'golfers' | 'card';

export interface SourceCitation {
  url: string;
  title?: string;
}

export interface TeeBox {
  name: string;
  gender: 'M' | 'F' | 'Unisex';
  rating: number;
  slope: number;
  par: number;
  yardage: number;
}

export interface HoleDefinition {
  number: number; // 1–18
  par: number; // 3–6
  handicapIndex: number; // 1–18 (1 = hardest)
  yardage?: number;
}

export interface Course {
  id: string;
  name: string;
  cityState: string;
  description?: string;
  tees: TeeBox[];
  holes: HoleDefinition[];
  sources?: SourceCitation[];
  verificationNote?: string;
  isBuiltIn?: boolean;
  updatedAt: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  /** Standard numeric sign: 12.4 for 12.4, -1.4 for +1.4 plus handicap */
  ghinIndex: number;
  ghinNumber?: string;
  preferredTeeName?: string;
}

export interface RoundPlayer {
  id: string;
  profileId?: string;
  name: string;
  ghinIndex: number;
  ghinNumber?: string;
  teeName: string;
  team: TeamId;
}

export interface HighLowRules {
  highLowPoints: number; // default 2
  birdiePoints: number; // default 1
  birdieMode: BirdieMode; // default 'net'
  eagleBonus: boolean; // default true (eagle = 2x birdie points)
  kpPoints: number; // default 1
}

export interface StrokePlayRules {
  scoring: 'net' | 'gross';
}

export interface BestBallRules {
  scoring: 'net' | 'gross';
  format: 'total' | 'match'; // total team score or hole-by-hole match play
}

export interface RoundConfig {
  courseId: string;
  courseSnapshot: Course;
  players: RoundPlayer[];
  allocationMode: AllocationMode; // 'off_low' | 'individual'
  gameMode: GameMode; // defaults to 'high_low'
  teamNames: {
    A: string;
    B: string;
  };
  highLowRules: HighLowRules;
  strokeRules?: StrokePlayRules;
  bestBallRules?: BestBallRules;
}

export interface RoundState {
  id: string;
  status: 'active' | 'completed';
  startedAt: string;
  completedAt?: string;
  currentHole: number;
  config: RoundConfig;
  /** scores[playerId][holeNumber] = gross strokes */
  scores: Record<string, Record<number, number>>;
  /** kpWinners[holeNumber] = 'A' | 'B' | null */
  kpWinners: Record<number, TeamId | null>;
}

export interface CalculatedPlayerHandicap {
  playerId: string;
  tee: TeeBox;
  unroundedCourseHandicap: number;
  courseHandicap: number;
  unroundedPlayingHandicap: number;
  playingHandicap: number;
  strokesReceived: number;
  strokesByHole: Record<number, number>;
}

export interface PlayerHoleResult {
  playerId: string;
  name: string;
  team: TeamId;
  gross?: number;
  net?: number;
  strokesOnHole: number;
  relToParGross?: number;
  relToParNet?: number;
  isBirdie: boolean;
  isEagleOrBetter: boolean;
}

export interface HighLowHoleResult {
  holeNumber: number;
  par: number;
  isComplete: boolean;
  teamALow?: number;
  teamBLow?: number;
  teamAHigh?: number;
  teamBHigh?: number;
  lowWinner: TeamId | 'tie' | null;
  highLoser: TeamId | 'tie' | null;
  highWinner: TeamId | 'tie' | null;
  birdiesA: number;
  birdiesB: number;
  eaglesA: number;
  eaglesB: number;
  birdiePtsA: number;
  birdiePtsB: number;
  birdieNamesA: string[];
  birdieNamesB: string[];
  kpWinner: TeamId | null;
  kpPtsA: number;
  kpPtsB: number;
  totalA: number;
  totalB: number;
  playerResults: PlayerHoleResult[];
}

export interface HighLowSummary {
  holes: HighLowHoleResult[];
  frontA: number;
  frontB: number;
  backA: number;
  backB: number;
  totalA: number;
  totalB: number;
  netDiffA: number; // totalA - totalB
  lowWinsA: number;
  lowWinsB: number;
  highWinsA: number;
  highWinsB: number;
  birdiePtsA: number;
  birdiePtsB: number;
  kpPtsA: number;
  kpPtsB: number;
  holesScored: number;
}

export interface BestBallHoleResult {
  holeNumber: number;
  par: number;
  isComplete: boolean;
  teamABest?: number;
  teamBBest?: number;
  winner: TeamId | 'tie' | null;
}

export interface BestBallSummary {
  holes: BestBallHoleResult[];
  frontA: number;
  frontB: number;
  backA: number;
  backB: number;
  totalA: number;
  totalB: number;
  relA: number;
  relB: number;
  winsA: number;
  winsB: number;
  ties: number;
  holesScored: number;
  matchDiffA: number;
  statusText: string;
}

export interface StrokePlayerTotals {
  playerId: string;
  name: string;
  team: TeamId;
  holesPlayed: number;
  frontGross: number;
  backGross: number;
  totalGross: number;
  frontNet: number;
  backNet: number;
  totalNet: number;
  relGross: number;
  relNet: number;
  birdiesGross: number;
  birdiesNet: number;
  parsOrBetterGross: number;
}

export interface PersistedAppData {
  version: number;
  courses: Course[];
  players: PlayerProfile[];
  activeRound: RoundState | null;
  history: RoundState[];
}
