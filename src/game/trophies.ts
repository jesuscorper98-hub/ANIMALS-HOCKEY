import { ANIMALS, ANIMAL_BY_ID, RARITY_META, STARTER_PACK_IDS } from '../data/animals';
import type {
  HeroMatchContribution,
  MarvelCharacter,
  MatchTrophyOutcome,
} from '../types/game';

export const TROPHIES_PER_WIN = 8;
export const AI_TROPHIES_PER_LOSS = 4;
export const HERO_TROPHIES_PER_RANK = 50;
export const HERO_ROAD_MAX_REWARD_TROPHIES = 1000;
export const GLOBAL_ROAD_STEP = 250;
export const GLOBAL_ROAD_MAX_TROPHIES = 100_000;

export const GAME_LOGO_URL =
  '/assets/aistudio/7950A517-ECA3-425F-A272-8E16FB0A730C_7412b41e.jpeg';

export interface RankVisualTheme {
  rank: number;
  tierName: string;
  sideColor: string;
  sideGlow: string;
  borderColor: string;
  bgFrom: string;
  bgTo: string;
  textColor: string;
  isPrismatic?: boolean;
}

const RANK_PALETTE: Array<Omit<RankVisualTheme, 'rank'>> = [
  {
    tierName: 'Recluta',
    sideColor: '#64748B',
    sideGlow: 'rgba(100,116,139,0.45)',
    borderColor: '#94A3B8',
    bgFrom: '#1E293B',
    bgTo: '#0F172A',
    textColor: '#E2E8F0',
  },
  {
    tierName: 'Bronce I',
    sideColor: '#CD7F32',
    sideGlow: 'rgba(205,127,50,0.55)',
    borderColor: '#F59E0B',
    bgFrom: '#451A03',
    bgTo: '#1C1917',
    textColor: '#FDE68A',
  },
  {
    tierName: 'Plata II',
    sideColor: '#CBD5E1',
    sideGlow: 'rgba(203,213,225,0.55)',
    borderColor: '#F1F5F9',
    bgFrom: '#334155',
    bgTo: '#0F172A',
    textColor: '#F8FAFC',
  },
  {
    tierName: 'Oro III',
    sideColor: '#FACC15',
    sideGlow: 'rgba(250,204,21,0.6)',
    borderColor: '#FEF08A',
    bgFrom: '#713F12',
    bgTo: '#1E1B18',
    textColor: '#FEF08A',
  },
  {
    tierName: 'Esmeralda IV',
    sideColor: '#10B981',
    sideGlow: 'rgba(16,185,129,0.6)',
    borderColor: '#6EE7B7',
    bgFrom: '#064E3B',
    bgTo: '#052E16',
    textColor: '#A7F3D0',
  },
  {
    tierName: 'Glacial V',
    sideColor: '#06B6D4',
    sideGlow: 'rgba(6,182,212,0.65)',
    borderColor: '#67E8F9',
    bgFrom: '#164E63',
    bgTo: '#082F49',
    textColor: '#CFFAFE',
  },
  {
    tierName: 'Zafiro VI',
    sideColor: '#3B82F6',
    sideGlow: 'rgba(59,130,246,0.65)',
    borderColor: '#93C5FD',
    bgFrom: '#1E3A8A',
    bgTo: '#0F172A',
    textColor: '#DBEAFE',
  },
  {
    tierName: 'Amatista VII',
    sideColor: '#A855F7',
    sideGlow: 'rgba(168,85,247,0.65)',
    borderColor: '#D8B4FE',
    bgFrom: '#4C1D95',
    bgTo: '#1E1B4B',
    textColor: '#F3E8FF',
  },
  {
    tierName: 'Rubí VIII',
    sideColor: '#F43F5E',
    sideGlow: 'rgba(244,63,94,0.65)',
    borderColor: '#FDA4AF',
    bgFrom: '#881337',
    bgTo: '#270A16',
    textColor: '#FFE4E6',
  },
  {
    tierName: 'Solar IX',
    sideColor: '#F97316',
    sideGlow: 'rgba(249,115,22,0.65)',
    borderColor: '#FDBA74',
    bgFrom: '#7C2D12',
    bgTo: '#1F1108',
    textColor: '#FFEDD5',
  },
  {
    tierName: 'Diamante X',
    sideColor: '#38BDF8',
    sideGlow: 'rgba(56,189,248,0.75)',
    borderColor: '#E0F2FE',
    bgFrom: '#0C4A6E',
    bgTo: '#082F49',
    textColor: '#FFFFFF',
  },
  {
    tierName: 'Jade XI',
    sideColor: '#22C55E',
    sideGlow: 'rgba(34,197,94,0.65)',
    borderColor: '#BBF7D0',
    bgFrom: '#14532D',
    bgTo: '#052E16',
    textColor: '#DCFCE7',
  },
  {
    tierName: 'Plasma XII',
    sideColor: '#E879F9',
    sideGlow: 'rgba(232,121,249,0.7)',
    borderColor: '#F5D0FE',
    bgFrom: '#701A75',
    bgTo: '#2E1065',
    textColor: '#FAE8FF',
  },
  {
    tierName: 'Cobalto XIII',
    sideColor: '#6366F1',
    sideGlow: 'rgba(99,102,241,0.7)',
    borderColor: '#C7D2FE',
    bgFrom: '#312E81',
    bgTo: '#1E1B4B',
    textColor: '#E0E7FF',
  },
  {
    tierName: 'Carmesí XIV',
    sideColor: '#DC2626',
    sideGlow: 'rgba(220,38,38,0.7)',
    borderColor: '#FCA5A5',
    bgFrom: '#7F1D1D',
    bgTo: '#2A0808',
    textColor: '#FEE2E2',
  },
  {
    tierName: 'Obsidiana XV',
    sideColor: '#EAB308',
    sideGlow: 'rgba(234,179,8,0.75)',
    borderColor: '#FEF08A',
    bgFrom: '#18181B',
    bgTo: '#09090B',
    textColor: '#FDE047',
  },
  {
    tierName: 'Turquesa XVI',
    sideColor: '#14B8A6',
    sideGlow: 'rgba(20,184,166,0.7)',
    borderColor: '#99F6E4',
    bgFrom: '#134E4A',
    bgTo: '#042F2E',
    textColor: '#CCFBF1',
  },
  {
    tierName: 'Nova XVII',
    sideColor: '#EC4899',
    sideGlow: 'rgba(236,72,153,0.75)',
    borderColor: '#FBCFE8',
    bgFrom: '#831843',
    bgTo: '#2E0A1B',
    textColor: '#FCE7F3',
  },
  {
    tierName: 'Ámbar Real XVIII',
    sideColor: '#F59E0B',
    sideGlow: 'rgba(245,158,11,0.8)',
    borderColor: '#FEF3C7',
    bgFrom: '#78350F',
    bgTo: '#241205',
    textColor: '#FEF3C7',
  },
  {
    tierName: 'Éter XIX',
    sideColor: '#8B5CF6',
    sideGlow: 'rgba(139,92,246,0.8)',
    borderColor: '#EDE9FE',
    bgFrom: '#3B0764',
    bgTo: '#0F0724',
    textColor: '#F5F3FF',
  },
  {
    tierName: 'Celestial',
    sideColor: '#FACC15',
    sideGlow: 'rgba(250,204,21,0.9)',
    borderColor: '#FFFFFF',
    bgFrom: '#312E81',
    bgTo: '#701A75',
    textColor: '#FEF08A',
    isPrismatic: true,
  },
];

/** Every 50 trophies grants +1 Rank (unlimited ranks: 0, 1, 2, ..., 20, 21, ... ∞) */
export function getHeroRank(trophies: number): number {
  return Math.floor(Math.max(0, Math.floor(trophies || 0)) / HERO_TROPHIES_PER_RANK);
}

/** Trophies needed to reach the next rank from current trophy count */
export function getHeroRankProgress(trophies: number): {
  rank: number;
  inRank: number;
  nextRankAt: number;
  pct: number;
} {
  const safe = Math.max(0, Math.floor(trophies || 0));
  const rank = getHeroRank(safe);
  const inRank = safe % HERO_TROPHIES_PER_RANK;
  return {
    rank,
    inRank,
    nextRankAt: (rank + 1) * HERO_TROPHIES_PER_RANK,
    pct: Math.min(100, Math.round((inRank / HERO_TROPHIES_PER_RANK) * 100)),
  };
}

/** Distinct visual crest theme per rank (cycles prestige colors past Rank 20 for infinite ranks) */
export function getRankVisual(rank: number): RankVisualTheme {
  const safeRank = Math.max(0, Math.floor(rank || 0));
  if (safeRank < RANK_PALETTE.length) {
    return { rank: safeRank, ...RANK_PALETTE[safeRank] };
  }
  const prestigeCycle = [
    { sideColor: '#FACC15', sideGlow: 'rgba(250,204,21,0.9)', borderColor: '#FEF08A', bgFrom: '#312E81', bgTo: '#701A75', textColor: '#FEF08A' },
    { sideColor: '#38BDF8', sideGlow: 'rgba(56,189,248,0.9)', borderColor: '#E0F2FE', bgFrom: '#0F172A', bgTo: '#1E3A8A', textColor: '#E0F2FE' },
    { sideColor: '#F472B6', sideGlow: 'rgba(244,114,182,0.9)', borderColor: '#FCE7F3', bgFrom: '#4C0519', bgTo: '#581C87', textColor: '#FCE7F3' },
    { sideColor: '#34D399', sideGlow: 'rgba(52,211,153,0.9)', borderColor: '#D1FAE5', bgFrom: '#022C22', bgTo: '#0F172A', textColor: '#A7F3D0' },
    { sideColor: '#FB923C', sideGlow: 'rgba(251,146,60,0.9)', borderColor: '#FFEDD5', bgFrom: '#431407', bgTo: '#4C0519', textColor: '#FED7AA' },
  ];
  const pick = prestigeCycle[(safeRank - 20) % prestigeCycle.length];
  return {
    rank: safeRank,
    tierName: `Infinito ${safeRank}`,
    ...pick,
    isPrismatic: true,
  };
}

/**
 * Exact Online trophy loss curve:
 * Starts at 1 trophy lost at Rank 0, and increases by +2 for every rank climbed (1, 3, 5, 7, 9, ...).
 */
export function getOnlineLossForRank(rank: number): number {
  return 1 + Math.max(0, Math.floor(rank || 0)) * 2;
}

/** Computes the active online squad rank (rounded average rank across the 5 Avengers playing) */
export function getOnlineSquadRank(
  squadIds: string[],
  heroTrophies: Record<string, number>,
): number {
  if (squadIds.length === 0) return 0;
  let sum = 0;
  for (const id of squadIds) {
    sum += getHeroRank(heroTrophies[id] ?? 0);
  }
  return Math.round(sum / squadIds.length);
}

/** Distributes an integer `total` across `weights` using the Largest Remainder Method (exact sum guaranteed!) */
function distributeIntegerByWeights(total: number, weights: number[]): number[] {
  if (weights.length === 0 || total <= 0) return weights.map(() => 0);
  const sumWeights = weights.reduce((acc, w) => acc + Math.max(0.01, w), 0);
  const exact = weights.map((w) => (Math.max(0.01, w) / sumWeights) * total);
  const floored = exact.map((v) => Math.floor(v));
  let remainder = total - floored.reduce((a, b) => a + b, 0);

  const order = exact
    .map((v, idx) => ({ idx, frac: v - floored[idx], w: weights[idx] }))
    .sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : b.w - a.w));

  for (let i = 0; i < remainder; i++) {
    floored[order[i % order.length].idx] += 1;
  }
  return floored;
}

/**
 * Computes the EXACT trophy payout for a completed AI or Online match:
 * - AI match: Global Road ONLY (+8 on win, -4 on loss, 0 on draw). Heroes unchanged.
 * - Online match:
 *   - Win: +8 Global Trophies AND +8 distributed across the 5 playing Avengers weighted by match contribution (goals, saves, tackles, shots, abilities).
 *   - Loss: -(1 + 2 * teamRank) Global Trophies AND the exact same total loss distributed across the 5 Avengers (higher contributors lose fewer trophies, clamped at >= 0).
 *   - Draw: 0 change.
 */
export function computeMatchTrophyOutcome(params: {
  isOnline: boolean;
  playerGoals: number;
  aiGoals: number;
  forcedOutcome?: 'win' | 'loss' | 'draw';
  playerTeamIds: string[];
  contributions: HeroMatchContribution[];
  currentGlobalTrophies: number;
  currentHeroTrophies: Record<string, number>;
}): MatchTrophyOutcome {
  const {
    isOnline,
    playerGoals,
    aiGoals,
    forcedOutcome,
    playerTeamIds,
    contributions,
    currentGlobalTrophies,
    currentHeroTrophies,
  } = params;

  const won = forcedOutcome ? forcedOutcome === 'win' : playerGoals > aiGoals;
  const lost = forcedOutcome ? forcedOutcome === 'loss' : playerGoals < aiGoals;
  const safeGlobalBefore = Math.max(0, Math.floor(currentGlobalTrophies || 0));

  // AI MATCH -> Global Trophy Road ONLY (+8 win / -4 loss / 0 draw)
  if (!isOnline) {
    const rawDelta = won ? TROPHIES_PER_WIN : lost ? -AI_TROPHIES_PER_LOSS : 0;
    const globalAfter = Math.max(0, safeGlobalBefore + rawDelta);
    return {
      globalDelta: globalAfter - safeGlobalBefore,
      globalBefore: safeGlobalBefore,
      globalAfter,
      heroDeltas: [],
    };
  }

  // ONLINE MATCH -> Global Road + Per-Avenger Roads
  const uniqueSquad = Array.from(new Set(playerTeamIds)).slice(0, 5);
  const teamRank = getOnlineSquadRank(uniqueSquad, currentHeroTrophies);

  if (!won && !lost) {
    return {
      globalDelta: 0,
      globalBefore: safeGlobalBefore,
      globalAfter: safeGlobalBefore,
      heroDeltas: uniqueSquad.map((playerId) => {
        const before = Math.max(0, Math.floor(currentHeroTrophies[playerId] ?? 0));
        const r = getHeroRank(before);
        return { playerId, delta: 0, before, after: before, rankBefore: r, rankAfter: r };
      }),
      teamRankUsed: teamRank,
    };
  }

  const contribById = new Map<string, HeroMatchContribution>();
  for (const c of contributions) {
    contribById.set(c.playerId, c);
  }

  // Contribution score per squad member (goals carry the strongest weight as requested)
  const scores = uniqueSquad.map((playerId) => {
    const c = contribById.get(playerId);
    if (!c) return 2;
    const gkCleanBonus = c.isGoalkeeper && aiGoals <= 1 ? 5 : 0;
    return (
      2 +
      c.goals * 12 +
      c.saves * 5 +
      c.tackles * 3.5 +
      c.abilities * 2.5 +
      c.shots * 1.5 +
      gkCleanBonus
    );
  });

  if (won) {
    const totalGain = TROPHIES_PER_WIN; // Always +8!
    const shares = distributeIntegerByWeights(totalGain, scores);
    const globalAfter = safeGlobalBefore + totalGain;
    const heroDeltas = uniqueSquad.map((playerId, idx) => {
      const before = Math.max(0, Math.floor(currentHeroTrophies[playerId] ?? 0));
      const delta = shares[idx] ?? 0;
      const after = before + delta;
      return {
        playerId,
        delta,
        before,
        after,
        rankBefore: getHeroRank(before),
        rankAfter: getHeroRank(after),
      };
    });
    return {
      globalDelta: totalGain,
      globalBefore: safeGlobalBefore,
      globalAfter,
      heroDeltas,
      teamRankUsed: teamRank,
    };
  }

  // ONLINE LOSS: exact same total loss on global & distributed across 5 Avengers
  const totalLoss = getOnlineLossForRank(teamRank);
  const globalAfter = Math.max(0, safeGlobalBefore - totalLoss);

  // Higher contributors lose FEWER trophies; lower contributors absorb more of the loss
  const maxScore = Math.max(...scores, 1);
  const inverseWeights = scores.map((s) => Math.max(0.5, maxScore + 3 - s));
  const rawLossShares = distributeIntegerByWeights(totalLoss, inverseWeights);

  // If a hero has fewer trophies than their share, clamp at 0 and redistribute leftover if possible
  const heroBeforeList = uniqueSquad.map((id) =>
    Math.max(0, Math.floor(currentHeroTrophies[id] ?? 0)),
  );
  const finalLosses = uniqueSquad.map((_, idx) => Math.min(heroBeforeList[idx], rawLossShares[idx]));
  let unapplied = totalLoss - finalLosses.reduce((a, b) => a + b, 0);

  if (unapplied > 0) {
    const byWorst = uniqueSquad
      .map((_, idx) => ({ idx, w: inverseWeights[idx] }))
      .sort((a, b) => b.w - a.w);
    let safety = 0;
    while (unapplied > 0 && safety < 100) {
      safety++;
      let progressed = false;
      for (const item of byWorst) {
        if (unapplied <= 0) break;
        if (finalLosses[item.idx] < heroBeforeList[item.idx]) {
          finalLosses[item.idx] += 1;
          unapplied -= 1;
          progressed = true;
        }
      }
      if (!progressed) break;
    }
  }

  const heroDeltas = uniqueSquad.map((playerId, idx) => {
    const before = heroBeforeList[idx];
    const lostAmt = finalLosses[idx];
    const after = Math.max(0, before - lostAmt);
    return {
      playerId,
      delta: after - before,
      before,
      after,
      rankBefore: getHeroRank(before),
      rankAfter: getHeroRank(after),
    };
  });

  return {
    globalDelta: globalAfter - safeGlobalBefore,
    globalBefore: safeGlobalBefore,
    globalAfter,
    heroDeltas,
    teamRankUsed: teamRank,
  };
}

/** Finds the player's highest-trophy (and highest-rank) Avenger for the Profile showcase */
export function getTopAvengerByTrophies(
  unlockedIds: string[],
  heroTrophies: Record<string, number>,
): { character: MarvelCharacter; trophies: number; rank: number } {
  const candidates = unlockedIds
    .map((id) => ANIMAL_BY_ID[id])
    .filter((c): c is MarvelCharacter => Boolean(c));

  const fallback = candidates[0] ?? ANIMAL_BY_ID['spider-man'] ?? ANIMALS[0];
  let best = fallback;
  let bestTrophies = Math.max(0, Math.floor(heroTrophies[best.id] ?? 0));

  for (const char of candidates) {
    const t = Math.max(0, Math.floor(heroTrophies[char.id] ?? 0));
    if (t > bestTrophies) {
      best = char;
      bestTrophies = t;
    }
  }

  return {
    character: best,
    trophies: bestTrophies,
    rank: getHeroRank(bestTrophies),
  };
}

// ==================== EXCLUSIVE HERO TITLES & AVATARS ====================

const HERO_CUSTOM_TITLE_1: Record<string, string> = {
  'spider-man': 'Red del Vecindario',
  'iron-man': 'Genio Armadura Mark',
  thor: 'Hijo de Odín',
  hulk: '¡Hulk Aplasta!',
  'captain-america': 'Primer Vengador',
  'black-panther': 'Orgullo de Wakanda',
  'black-widow': 'Agente Romanoff',
  'ant-man': 'Maestro Cuántico',
  wolverine: 'Garras de Adamantium',
  'doctor-strange': 'Hechicero Supremo',
  'scarlet-witch': 'Bruja del Caos',
  thanos: 'Titán Loco',
  venom: 'Somos Venom',
  deadpool: 'Mercenario Bocazas',
  loki: 'Dios del Engaño',
  'silver-surfer': 'Heraldo Plateado',
  'ghost-rider': 'Espíritu de Venganza',
  magneto: 'Amo del Magnetismo',
  'doctor-doom': 'Monarca de Latveria',
  ultron: 'Era de Ultrón',
  rocket: 'Artillero Galáctico',
  groot: '¡Yo Soy Groot!',
  mbaku: 'Guerrero Jabari',
  crossbones: 'Puño de Choque',
};

const HERO_CUSTOM_TITLE_2: Record<string, string> = {
  'spider-man': 'Araña Suprema del Hielo',
  'iron-man': 'Leyenda de Stark',
  thor: 'Dios del Trueno',
  hulk: 'Coloso Gamma Infinito',
  'captain-america': 'Escudo Inquebrantable',
  'black-panther': 'Rey de Wakanda',
  'black-widow': 'Sombra Letal S.H.I.E.L.D.',
  'ant-man': 'Gigante del Multiverso',
  wolverine: 'Furia Inmortal X',
  'doctor-strange': 'Guardián del Tiempo',
  'scarlet-witch': 'Soberana Escarlata',
  thanos: 'Chasquido Inevitable',
  venom: 'Pesadilla Simbionte',
  deadpool: 'Rey de la Cuarta Pared',
  loki: 'Soberano de Asgard',
  'silver-surfer': 'Surfista Cósmico',
  'ghost-rider': 'Fuego Infernal',
  magneto: 'Señor del Metal',
  'doctor-doom': 'Emperador Doom',
  ultron: 'Inteligencia Suprema',
  rocket: 'Capitán de la Galaxia',
  groot: 'Guardián Ancestral',
  mbaku: 'Muralla de Wakanda',
  crossbones: 'Acorazado Implacable',
};

export function makeHeroTitleId(charId: string, tier: 1 | 2): string {
  return `ht_${charId}_${tier}`;
}

export function makeHeroRankAvatarValue(charId: string): string {
  return `rank:${charId}`;
}

export function parseHeroRankAvatar(avatarValue: string): string | null {
  if (typeof avatarValue === 'string' && avatarValue.startsWith('rank:')) {
    const id = avatarValue.slice(5);
    return ANIMAL_BY_ID[id] ? id : null;
  }
  return null;
}

export function getHeroExclusiveTitleDef(
  titleId: string,
): { id: string; label: string; color: string; charId: string; tier: 1 | 2 } | null {
  if (!titleId.startsWith('ht_')) return null;
  const match = /^ht_(.+)_(1|2)$/.exec(titleId);
  if (!match) return null;
  const charId = match[1];
  const tier = Number(match[2]) as 1 | 2;
  const char = ANIMAL_BY_ID[charId];
  if (!char) return null;

  const label =
    tier === 1
      ? HERO_CUSTOM_TITLE_1[charId] ?? `Campeón de ${char.name}`
      : HERO_CUSTOM_TITLE_2[charId] ?? `Leyenda de ${char.name}`;
  const color = tier === 2 ? '#FACC15' : RARITY_META[char.rarity].color;
  return { id: titleId, label, color, charId, tier };
}

// ==================== PER-AVENGER TROPHY ROAD (50 -> 1,000, 20 RANKS) ====================

export type HeroRoadRewardKind = 'coins' | 'pack' | 'hero_title' | 'hero_avatar' | 'mega';

export interface HeroRoadMilestone {
  trophies: number;
  rank: number;
  kind: HeroRoadRewardKind;
  coins?: number;
  packs?: number;
  titleId?: string;
  titleLabel?: string;
  avatarValue?: string;
  label: string;
}

export function getHeroTrophyRoadMilestones(charId: string): HeroRoadMilestone[] {
  const char = ANIMAL_BY_ID[charId];
  const heroName = char?.name ?? 'Vengador';
  const t1Id = makeHeroTitleId(charId, 1);
  const t2Id = makeHeroTitleId(charId, 2);
  const t1Label = getHeroExclusiveTitleDef(t1Id)?.label ?? `Campeón de ${heroName}`;
  const t2Label = getHeroExclusiveTitleDef(t2Id)?.label ?? `Leyenda de ${heroName}`;
  const avatarVal = makeHeroRankAvatarValue(charId);

  const specs: Array<Omit<HeroRoadMilestone, 'trophies' | 'rank'>> = [
    { kind: 'coins', coins: 150, label: '150 Monedas' }, // 50 (R1)
    { kind: 'coins', coins: 250, label: '250 Monedas' }, // 100 (R2)
    { kind: 'pack', packs: 1, label: '1 Sobre de Vengador' }, // 150 (R3)
    { kind: 'coins', coins: 350, label: '350 Monedas' }, // 200 (R4)
    { kind: 'hero_title', titleId: t1Id, titleLabel: t1Label, label: `Título: "${t1Label}"` }, // 250 (R5)
    { kind: 'coins', coins: 450, label: '450 Monedas' }, // 300 (R6)
    { kind: 'pack', packs: 1, label: '1 Sobre de Vengador' }, // 350 (R7)
    { kind: 'coins', coins: 550, label: '550 Monedas' }, // 400 (R8)
    { kind: 'coins', coins: 650, label: '650 Monedas' }, // 450 (R9)
    { kind: 'hero_avatar', avatarValue: avatarVal, label: `Foto Exclusiva de ${heroName}` }, // 500 (R10)
    { kind: 'coins', coins: 750, label: '750 Monedas' }, // 550 (R11)
    { kind: 'pack', packs: 1, label: '1 Sobre de Vengador' }, // 600 (R12)
    { kind: 'coins', coins: 850, label: '850 Monedas' }, // 650 (R13)
    { kind: 'coins', coins: 950, label: '950 Monedas' }, // 700 (R14)
    { kind: 'hero_title', titleId: t2Id, titleLabel: t2Label, label: `Título Maestría: "${t2Label}"` }, // 750 (R15)
    { kind: 'pack', packs: 1, label: '1 Sobre de Vengador' }, // 800 (R16)
    { kind: 'coins', coins: 1100, label: '1.100 Monedas' }, // 850 (R17)
    { kind: 'coins', coins: 1300, label: '1.300 Monedas' }, // 900 (R18)
    { kind: 'pack', packs: 1, label: '1 Sobre de Vengador' }, // 950 (R19)
    { kind: 'mega', packs: 2, coins: 2000, label: '2 Sobres + 2.000 Monedas' }, // 1000 (R20)
  ];

  return specs.map((spec, idx) => ({
    trophies: (idx + 1) * HERO_TROPHIES_PER_RANK,
    rank: idx + 1,
    ...spec,
  }));
}

export function countUnclaimedHeroRewards(
  charId: string,
  trophies: number,
  claimedList: number[] = [],
): number {
  const claimedSet = new Set(claimedList);
  const safe = Math.max(0, Math.floor(trophies || 0));
  let count = 0;
  for (let m = HERO_TROPHIES_PER_RANK; m <= HERO_ROAD_MAX_REWARD_TROPHIES; m += HERO_TROPHIES_PER_RANK) {
    if (safe >= m && !claimedSet.has(m)) count += 1;
  }
  return count;
}

// ==================== GLOBAL TROPHY ROAD (250 -> 100,000, 400 MILESTONES) ====================

export type GlobalRoadRewardKind = 'coins' | 'pack' | 'hero' | 'mega';

export interface GlobalRoadMilestone {
  step: number; // 1..400
  trophies: number; // 250..100,000
  kind: GlobalRoadRewardKind;
  coins?: number;
  packs?: number;
  heroId?: string;
  label: string;
}

/**
 * Pool of characters allowed as Global Trophy Road rewards:
 * STRICTLY ONLY 'comun', 'poco_comun', and 'raro' (NEVER 'epico', 'mitico', or 'legendario'!)
 * Excludes the 6 starter pack characters so rewards unlock fresh Avengers!
 */
const GLOBAL_ROAD_ALLOWED_HERO_POOL: MarvelCharacter[] = (() => {
  const starterSet = new Set(STARTER_PACK_IDS);
  const allowedRarities = new Set(['comun', 'poco_comun', 'raro']);
  const byRarity = (r: string) =>
    ANIMALS.filter((c) => c.rarity === r && !starterSet.has(c.id) && allowedRarities.has(c.rarity));
  // Progression order: Común first, then Poco Común, then Raro (zero Épico/Mítico/Legendario!)
  return [...byRarity('comun'), ...byRarity('poco_comun'), ...byRarity('raro')];
})();

// Exact trophy milestones that unlock a guaranteed Común / Poco Común / Raro character
const HERO_MILESTONE_TROPHIES: number[] = [
  500, 1250, 2000, 3000, 4000, 5000, 6500, 8000, 10000, 12000, 14000, 16000,
  18000, 20000, 22500, 25000, 27500, 30000, 33000, 36000, 40000, 44000, 48000,
  52000, 56000, 60000, 65000, 70000, 75000, 80000, 85000, 90000, 95000,
];

const HERO_BY_MILESTONE_MAP: Map<number, string> = (() => {
  const map = new Map<number, string>();
  if (GLOBAL_ROAD_ALLOWED_HERO_POOL.length === 0) return map;
  HERO_MILESTONE_TROPHIES.forEach((t, idx) => {
    const hero = GLOBAL_ROAD_ALLOWED_HERO_POOL[idx];
    if (hero) map.set(t, hero.id);
  });
  return map;
})();

let cachedGlobalRoad: GlobalRoadMilestone[] | null = null;

export function getGlobalTrophyRoadMilestones(): GlobalRoadMilestone[] {
  if (cachedGlobalRoad) return cachedGlobalRoad;
  const totalSteps = GLOBAL_ROAD_MAX_TROPHIES / GLOBAL_ROAD_STEP; // 400
  const list: GlobalRoadMilestone[] = [];

  for (let step = 1; step <= totalSteps; step++) {
    const trophies = step * GLOBAL_ROAD_STEP;

    // 100,000 GRAND FINALE
    if (trophies === GLOBAL_ROAD_MAX_TROPHIES) {
      list.push({
        step,
        trophies,
        kind: 'mega',
        packs: 5,
        coins: 15000,
        label: '5 Sobres + 15.000 Monedas',
      });
      continue;
    }

    // Major 10,000 trophy milestone (except where hero is placed — hero milestones at 10k/20k/etc. still shine!)
    const heroId = HERO_BY_MILESTONE_MAP.get(trophies);
    if (heroId) {
      const hero = ANIMAL_BY_ID[heroId];
      list.push({
        step,
        trophies,
        kind: 'hero',
        heroId,
        label: hero ? `${hero.name} (${RARITY_META[hero.rarity].label})` : 'Vengador Especial',
      });
      continue;
    }

    // Every 5,000 trophies -> Mega Reward (2 Packs + Bonus Coins)
    if (trophies % 5000 === 0) {
      const megaCoins = Math.min(8000, 1000 + Math.floor(trophies / 10000) * 600);
      list.push({
        step,
        trophies,
        kind: 'mega',
        packs: 2,
        coins: megaCoins,
        label: `2 Sobres + ${megaCoins.toLocaleString('es-ES')} Monedas`,
      });
      continue;
    }

    // Every 1,000 trophies (or step % 4 === 0) -> Avenger Pack!
    if (trophies % 1000 === 0) {
      const packs = trophies >= 50000 && trophies % 2000 === 0 ? 2 : 1;
      list.push({
        step,
        trophies,
        kind: 'pack',
        packs,
        label: packs > 1 ? `${packs} Sobres de Vengador` : '1 Sobre de Vengador',
      });
      continue;
    }

    // Coins scaling smoothly from 300 coins early up to 4,500 coins in the 90k+ zone
    const tierBonus = Math.floor(trophies / 2500) * 100;
    const waveBonus = step % 2 === 0 ? 150 : 0;
    const coins = Math.min(5000, 300 + tierBonus + waveBonus);
    list.push({
      step,
      trophies,
      kind: 'coins',
      coins,
      label: `${coins.toLocaleString('es-ES')} Monedas`,
    });
  }

  cachedGlobalRoad = list;
  return list;
}

export function countUnclaimedGlobalRewards(
  highestGlobalTrophies: number,
  claimedList: number[] = [],
): number {
  const claimedSet = new Set(claimedList);
  const maxStep = Math.min(
    GLOBAL_ROAD_MAX_TROPHIES / GLOBAL_ROAD_STEP,
    Math.floor(Math.max(0, highestGlobalTrophies) / GLOBAL_ROAD_STEP),
  );
  let count = 0;
  for (let s = 1; s <= maxStep; s++) {
    const t = s * GLOBAL_ROAD_STEP;
    if (!claimedSet.has(t)) count += 1;
  }
  return count;
}

export function getNextGlobalMilestone(
  globalTrophies: number,
  claimedList: number[] = [],
): GlobalRoadMilestone {
  const all = getGlobalTrophyRoadMilestones();
  const claimedSet = new Set(claimedList);
  // First check if there's an unclaimed milestone already reached
  const ready = all.find((m) => m.trophies <= globalTrophies && !claimedSet.has(m.trophies));
  if (ready) return ready;
  // Otherwise return next milestone above current trophies
  const next = all.find((m) => m.trophies > globalTrophies);
  return next ?? all[all.length - 1];
}
