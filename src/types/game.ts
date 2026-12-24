export type Rarity =
  | 'comun'
  | 'poco_comun'
  | 'raro'
  | 'epico'
  | 'mitico'
  | 'legendario';

export type Alignment = 'heroe' | 'villano';

export type AbilityEffectType =
  // Común & Core
  | 'power_shot'
  | 'shield'
  | 'speed_boost'
  | 'freeze_wave'
  | 'titan_push'
  | 'puck_magnet'
  | 'ghost_dribble'
  | 'high_lob'
  | 'team_aura'
  | 'whirlwind'
  // Poco Común / Raro / Épico / Mítico / Legendario upgraded interactive effects
  | 'chain_lightning'
  | 'web_snare'
  | 'optic_laser'
  | 'gamma_quake'
  | 'symbiote_tendrils'
  | 'mjolnir_thunder'
  | 'eldritch_portal'
  | 'chaos_hex'
  | 'hellfire_vortex'
  | 'time_freeze'
  | 'paralyze_shield'
  | 'infinity_snap'
  | 'phoenix_nova'
  | 'bifrost_strike'
  | 'nanotech_swarm'
  | 'solar_supernova';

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

export type HeadStyle =
  | 'iron_man'
  | 'spider_mask'
  | 'cap_helm'
  | 'panther_mask'
  | 'wolverine_mask'
  | 'doom_hood'
  | 'loki_horns'
  | 'thor_helm'
  | 'thanos_helm'
  | 'venom_head'
  | 'carnage_head'
  | 'mysterio_dome'
  | 'magneto_helm'
  | 'galactus_helm'
  | 'hela_crown'
  | 'skull_flame'
  | 'skull_red'
  | 'skull_mask'
  | 'antman_helm'
  | 'ultron_head'
  | 'scarlet_tiara'
  | 'cyclops_visor'
  | 'electro_star'
  | 'goblin_hood'
  | 'strange_hair'
  | 'human_hero'
  | 'human_long_hair'
  | 'groot_head'
  | 'rocket_head'
  | 'rhino_helm'
  | 'moon_hood'
  | 'kang_helm'
  | 'vision_head'
  | 'iron_fist_mask'
  | 'daredevil_mask'
  | 'deadpool_mask'
  | 'starlord_helm'
  | 'falcon_goggles'
  | 'bucky_mask'
  | 'doc_ock_goggles'
  | 'vulture_visor'
  | 'shocker_mask'
  | 'hulk_head'
  | 'silver_head'
  | 'mbaku_mask'
  | 'korg_rock'
  | 'wong_head'
  | 'blob_head'
  | 'colossus_steel'
  | 'thing_rock'
  | 'invisible_woman'
  | 'juggernaut_dome'
  | 'heimdall_helm'
  | 'abomination_head'
  | 'odin_helm'
  | 'watcher_head';

export type ChestEmblem =
  | 'none'
  | 'arc_reactor'
  | 'spider_logo'
  | 'cap_star'
  | 'punisher_skull'
  | 'thor_discs'
  | 'strange_eye'
  | 'panther_necklace'
  | 'moon_crescent'
  | 'phoenix_bird'
  | 'sentry_s'
  | 'hulk_muscles'
  | 'doom_clasps'
  | 'iron_fist_dragon'
  | 'dd_logo'
  | 'marvel_star'
  | 'x_belt'
  | 'hydra_red'
  | 'avengers_v'
  | 'drax_tattoos'
  | 'sand_stripes'
  | 'f4_emblem'
  | 'asgard_crest'
  | 'steel_bands'
  | 'mystic_sash'
  | 'jabari_fur';

export interface HeroCostume {
  headStyle: HeadStyle;
  chestEmblem: ChestEmblem;
  skinColor: string;
  hairColor: string;
  suitPrimary: string;
  suitSecondary: string;
  suitAccent: string;
  pantsColor: string;
  eyeColor: string;
  stickColor: string;
  capeColor?: string;
  capeCollar?: boolean;
  bulky?: boolean;
  hasWings?: boolean;
  wingColor?: string;
  hasShieldBack?: boolean;
  hasDocOckArms?: boolean;
  hasIronSpiderLegs?: boolean;
  hasKatanas?: boolean;
  hasInfinityGauntlet?: boolean;
  hasClaws?: boolean;
  hasMetalArm?: boolean;
  auraStyle?: 'none' | 'lightning' | 'fire' | 'chaos' | 'cosmic' | 'magic' | 'gamma' | 'web';
  auraColor?: string;
}

export interface PlayerAbility {
  name: string;
  description: string;
  effectType: AbilityEffectType;
  color: string;
  durationMs: number;
  powerMult: number;
  tierLabel?: string;
}

export interface GoalkeeperStats {
  /** Velocidad de desplazamiento y salidas */
  speed: number;
  /** Parada: alcance de estirada y bloqueo de tiros potentes */
  diving: number;
  /** Reflejos: reacción rápida ante disparos a bocajarro */
  reflexes: number;
}

export interface MarvelCharacter {
  id: string;
  number: number;
  name: string;
  alias: string;
  alignment: Alignment;
  rarity: Rarity;
  role: 'Portero' | 'Defensa' | 'Centro' | 'Extremo' | 'Delantero';
  isGoalkeeper: boolean;
  /** Nivel actual (1..10, donde Nivel 1 = 20 en todo y Nivel 10 = 100 NIVEL MAX) */
  level: number;
  stats: {
    strength: number;
    speed: number;
    shooting: number;
  };
  gkStats?: GoalkeeperStats;
  /** Los porteros no tienen habilidad activa (null) */
  ability: PlayerAbility | null;
  animation: {
    style: AnimationStyle;
    speed: number;
    greeting: string;
  };
  unlockCost: number;
  costume: HeroCostume;
}

export type AnimalPlayer = MarvelCharacter;

export interface LineupSlot {
  playerId: string;
  /** 0.08 = propia portería, 0.90 = línea central del medio campo */
  x: number;
  /** 0.12 = banda superior, 0.88 = banda inferior */
  y: number;
}

export type AppScreen =
  | 'MENU'
  | 'SHOP'
  | 'PLAYERS'
  | 'LINEUP'
  | 'TROPHY_ROAD'
  | 'PRE_MATCH'
  | 'MATCH'
  | 'ONLINE_SEARCH'
  | 'FRIENDLY_LOBBY'
  | 'ONLINE_MATCH'
  | 'TRAINING'
  | 'TUTORIAL'
  | 'POST_MATCH';

export type ControlButtonId = 'elevar' | 'racha' | 'sprint' | 'cambiar' | 'habilidad';

export interface ControlSlotConfig {
  /** Horizontal center position as percentage of viewport width (4..96) */
  xPct: number;
  /** Vertical center position as percentage of viewport height (12..94) */
  yPct: number;
  /** Scale multiplier (0.65..1.65) */
  scale: number;
}

export interface ControlsLayout {
  buttons: Record<ControlButtonId, ControlSlotConfig>;
  /** Scale multiplier for virtual left/right joysticks (0.7..1.5) */
  joystickScale: number;
}

export interface DailyShopOffer {
  offerId: string;
  playerId: string;
  points: number;
  coinCost: number;
}

export interface DailyFreeReward {
  kind: 'coins' | 'points';
  amount: number;
  playerId?: string;
}

export interface PackOpenResult {
  coinsWon: number;
  bonusCoinsFromMaxed?: number;
  pointsAwards: Array<{ playerId: string; amount: number }>;
  newCharacter: MarvelCharacter | null;
  rolledRarity: Rarity | null;
}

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

export interface HeroMatchContribution {
  playerId: string;
  goals: number;
  shots: number;
  tackles: number;
  abilities: number;
  saves: number;
  isGoalkeeper: boolean;
}

export interface MatchTrophyOutcome {
  globalDelta: number;
  globalBefore: number;
  globalAfter: number;
  heroDeltas: Array<{
    playerId: string;
    delta: number;
    before: number;
    after: number;
    rankBefore: number;
    rankAfter: number;
  }>;
  teamRankUsed?: number;
}

export interface MatchSummaryData {
  playerGoals: number;
  aiGoals: number;
  difficulty: Rarity;
  playerTeam: MarvelCharacter[];
  aiTeam: MarvelCharacter[];
  shotsTaken: number;
  cleanTackles: number;
  foulsCommitted: number;
  abilitiesUsed: number;
  possessionPct: number;
  goalScorers: Array<{ playerName: string; team: 'player' | 'ai'; clock: string }>;
  heroContributions?: HeroMatchContribution[];
  trophyOutcome?: MatchTrophyOutcome;
  coinsEarned: number;
  isOnline?: boolean;
  isFriendly?: boolean;
  friendlyRoomId?: string;
  opponentName?: string;
  opponentTag?: string;
  opponentAvatarType?: 'sprite' | 'custom';
  opponentAvatarValue?: string;
  opponentIsGuest?: boolean;
  forfeitReason?: string;
  forcedOutcome?: 'win' | 'loss' | 'draw';
  matchId?: string;
}

export type AuthMode = 'checking' | 'login' | 'guest' | 'google';

export interface PlayerProfile {
  uid: string;
  email: string;
  playerTag: string; // e.g. "#334244"
  username: string; // lowercase a-z0-9._-
  avatarType: 'sprite' | 'custom';
  avatarValue: string; // characterId or "rank:<characterId>" when 'sprite', compact data URL when 'custom'
  titles: string[]; // up to 3 selected titles
}

export interface GuestIdentity {
  playerId: string; // e.g. "guest_k9a3x2p1"
  playerTag: string; // e.g. "#482913"
  username: string; // e.g. "invitado_482913"
  avatarType: 'sprite';
  avatarValue: string; // auto-assigned starter Avenger sprite ID
}

export interface OnlinePlayerPublicProfile {
  playerId: string;
  playerTag: string;
  username: string;
  avatarType: 'sprite' | 'custom';
  avatarValue: string;
  isGuest: boolean;
  lineup: LineupSlot[];
  characterLevels: Record<string, number>;
}

export interface OnlineMatchSession {
  matchId: string;
  role: 'host' | 'guest';
  localPlayer: OnlinePlayerPublicProfile;
  opponent: OnlinePlayerPublicProfile;
  isFriendly?: boolean;
  friendlyRoomId?: string;
}

export interface FriendlyRoomDoc {
  roomId: string;
  status: 'waiting' | 'starting' | 'closed';
  hostUid: string;
  hostProfile: OnlinePlayerPublicProfile;
  hostReady: boolean;
  invitedUid: string;
  invitedUsername: string;
  guestId: string;
  guestProfile: OnlinePlayerPublicProfile | null;
  guestReady: boolean;
  matchId: string;
  createdAtMs: number | null;
  updatedAtMs: number | null;
}

export interface PersistedGameState {
  unlockedIds: string[];
  lineup: LineupSlot[];
  coins: number;
  difficulty: Rarity;
  characterLevels: Record<string, number>;
  avengerPoints: Record<string, number>;
  dailyFreeClaimDate: string | null;
  purchasedDailyOffers: Record<string, string[]>;
  starterPackOpened: boolean;
  globalTrophies: number;
  highestGlobalTrophies: number;
  heroTrophies: Record<string, number>;
  claimedGlobalRewards: number[];
  claimedHeroRewards: Record<string, number[]>;
  unlockedHeroTitles: string[];
  unlockedHeroAvatars: string[];
  controlsLayout?: ControlsLayout;
}

export interface PublicPlayerProfile {
  uid: string;
  playerTag: string;
  username: string;
  avatarType: 'sprite' | 'custom';
  avatarValue: string;
  titles: string[];
  globalTrophies: number;
  highestGlobalTrophies: number;
  heroTrophies: Record<string, number>;
  unlockedIds: string[];
  lineup: LineupSlot[];
  isOnline?: boolean;
  lastSeenAtMs?: number | null;
}

export interface FriendRequestRecord {
  requestId: string;
  fromUid: string;
  toUid: string;
  fromUsername: string;
  fromTag: string;
  fromAvatarValue: string;
  fromGlobalTrophies: number;
  toUsername: string;
  toTag: string;
  toAvatarValue: string;
  toGlobalTrophies: number;
}

export interface FriendshipRecord {
  pairId: string;
  friendUid: string;
  acceptedBy: string;
}


