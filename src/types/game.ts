export type Rarity =
  | 'comun'
  | 'poco_comun'
  | 'raro'
  | 'epico'
  | 'mitico'
  | 'legendario';

export type AbilityEffectType =
  | 'power_shot'
  | 'shield'
  | 'speed_boost'
  | 'freeze_wave'
  | 'titan_push'
  | 'puck_magnet'
  | 'ghost_dribble'
  | 'high_lob'
  | 'team_aura'
  | 'whirlwind';

export type AnimationStyle =
  | 'hop_cheer'
  | 'stick_spin'
  | 'chest_beat'
  | 'wing_flap'
  | 'tail_whip'
  | 'roar_shake'
  | 'ice_moonwalk'
  | 'one_skate_balance'
  | 'puck_juggle'
  | 'frost_pulse'
  | 'horn_charge'
  | 'slide_pose'
  | 'backflip_hop'
  | 'shadow_dash'
  | 'crown_glow'
  | 'tail_bounce';

export type EarType =
  | 'none'
  | 'round'
  | 'pointed'
  | 'long_rabbit'
  | 'floppy'
  | 'cat'
  | 'tufted'
  | 'fin';

export type HornType =
  | 'none'
  | 'bull'
  | 'antlers'
  | 'ram'
  | 'rhino'
  | 'narwhal'
  | 'dragon'
  | 'crown'
  | 'crest';

export type SnoutType =
  | 'muzzle'
  | 'beak_short'
  | 'beak_hook'
  | 'duck_bill'
  | 'snout_pig'
  | 'trunk'
  | 'fangs'
  | 'tusks'
  | 'shark'
  | 'reptile';

export type TailType =
  | 'none'
  | 'bushy'
  | 'cat'
  | 'short'
  | 'beaver'
  | 'fin'
  | 'feathers'
  | 'reptile'
  | 'dragon'
  | 'tentacles';

export type HelmetStyle =
  | 'classic'
  | 'visor'
  | 'cage'
  | 'pro_aero'
  | 'viking'
  | 'royal';

export interface AnimalAnatomy {
  earType: EarType;
  hornType: HornType;
  snoutType: SnoutType;
  tailType: TailType;
  hasWings?: boolean;
  hasMane?: boolean;
  pattern?: 'none' | 'stripes' | 'spots' | 'mask' | 'belly' | 'scar';
  helmetStyle: HelmetStyle;
  helmetColor: string;
  visorColor: string;
  jerseyPrimary: string;
  jerseySecondary: string;
  furPrimary: string;
  furSecondary: string;
  furAccent: string;
  eyeColor: string;
  stickColor: string;
}

export interface PlayerAbility {
  name: string;
  description: string;
  effectType: AbilityEffectType;
  color: string;
  durationMs: number;
  powerMult: number;
}

export interface AnimalPlayer {
  id: string;
  number: number;
  name: string;
  species: string;
  rarity: Rarity;
  role: 'Portero' | 'Defensa' | 'Centro' | 'Extremo' | 'Delantero';
  stats: {
    strength: number; // 1-100: empujar rivales y resistencia física
    speed: number; // 1-100: velocidad de patinaje
    shooting: number; // 1-100: potencia y colocación de tiro
  };
  ability: PlayerAbility;
  animation: {
    style: AnimationStyle;
    speed: number;
    greeting: string;
  };
  unlockCost: number;
  anatomy: AnimalAnatomy;
}

export interface LineupSlot {
  playerId: string;
  /** 0.08 = propia portería, 0.90 = línea central del medio campo */
  x: number;
  /** 0.12 = banda superior, 0.88 = banda inferior */
  y: number;
}

export type AppScreen =
  | 'MENU'
  | 'PLAYERS'
  | 'LINEUP'
  | 'PRE_MATCH'
  | 'MATCH'
  | 'POST_MATCH';

export interface RefereeVerdict {
  isFoul: boolean;
  foulProbability: number;
  foulConfidence: number;
  infractionType: string;
  infractionProbabilities: Record<string, number>;
  severityScore: number;
  severityMax: number;
  severityConfidence: number;
  severityLegend: string[];
}

export interface LineupReviewResult {
  tacticalStyle: string;
  styleConfidence: number;
  styleProbabilities: Record<string, number>;
  goalProtected: boolean;
  goalProtectedProb: number;
  readyForDifficulty: boolean;
  readyForDifficultyProb: number;
  synergyScore: number;
  synergyMax: number;
  synergyConfidence: number;
  synergyLegend: string[];
}

export interface MatchGradeResult {
  gradeScore: number;
  gradeMax: number;
  gradeConfidence: number;
  gradeLegend: string[];
  playstyleAward: string;
  playstyleConfidence: number;
  fairPlay: boolean;
  fairPlayProb: number;
}

export interface MatchSummaryData {
  playerGoals: number;
  aiGoals: number;
  difficulty: Rarity;
  playerTeam: AnimalPlayer[];
  aiTeam: AnimalPlayer[];
  shotsTaken: number;
  cleanTackles: number;
  foulsCommitted: number;
  abilitiesUsed: number;
  possessionPct: number;
  goalScorers: Array<{ playerName: string; team: 'player' | 'ai'; clock: string }>;
  coinsEarned: number;
}
