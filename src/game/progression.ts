import type {
  DailyFreeReward,
  DailyShopOffer,
  MarvelCharacter,
  PackOpenResult,
  Rarity,
} from '../types/game';

export const MAX_CHARACTER_LEVEL = 10;
export const PACK_PRICE = 1000;
export const SPAIN_TIMEZONE = 'Europe/Madrid';

export const PACK_DROP_RATES: Record<Rarity, number> = {
  comun: 5,
  poco_comun: 4,
  raro: 3,
  epico: 2,
  mitico: 1,
  legendario: 0.5,
};

const OFFER_POINT_COST_MULT: Record<Rarity, number> = {
  comun: 6.5,
  poco_comun: 7.2,
  raro: 8.0,
  epico: 8.8,
  mitico: 9.6,
  legendario: 10.5,
};

/**
 * Exact Level 1..10 stat curve for field Avengers:
 * Level 1 = 20 in every stat -> Level 10 ("NIVEL MAX") = 100 in every stat!
 */
export function getStatForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.round(level)));
  return Math.round(20 + ((clamped - 1) * 80) / (MAX_CHARACTER_LEVEL - 1));
}

/**
 * Exact Upgrade Cost curve for outfield Avengers:
 * starts at 20 coins + 20 Avenger Points for Lv 1->2, doubles (x2) every level up to Level 10 MAX.
 * Goalkeepers are NEVER upgradeable (they have fixed rarity-tiered stats).
 */
export function getUpgradeCost(
  currentLevel: number,
  isGoalkeeper = false,
): { coins: number; points: number } | null {
  if (isGoalkeeper) return null;
  if (currentLevel >= MAX_CHARACTER_LEVEL) return null;
  const lvl = Math.max(1, Math.round(currentLevel));
  const cost = 20 * Math.pow(2, lvl - 1);
  return { coins: cost, points: cost };
}

/**
 * Applies a character's current level (1..10) to outfield Avengers.
 * Goalkeepers keep their own unique fixed rarity-tiered stats (cannot be upgraded!).
 */
export function withCharacterLevel(
  char: MarvelCharacter,
  level: number,
): MarvelCharacter {
  if (char.isGoalkeeper) {
    return {
      ...char,
      level: 1,
    };
  }
  const clamped = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.round(level)));
  const statVal = getStatForLevel(clamped);
  return {
    ...char,
    level: clamped,
    stats: {
      strength: statVal,
      speed: statVal,
      shooting: statVal,
    },
  };
}

/**
 * Strictly computes the current YYYY-MM-DD calendar date in Spanish time (Europe/Madrid).
 * Daily shop offers & daily free gift ONLY renew at 00:00 hora española!
 */
export function getTodayKey(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: SPAIN_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback below
  }
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns remaining HH:MM:SS until 00:00:00 hora española (Europe/Madrid).
 */
export function getSpainMidnightCountdown(now: Date = new Date()): {
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
} {
  let h = 0;
  let m = 0;
  let s = 0;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: SPAIN_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(now);
    h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
    m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    s = Number(parts.find((p) => p.type === 'second')?.value ?? '0');
  } catch {
    h = now.getUTCHours();
    m = now.getUTCMinutes();
    s = now.getUTCSeconds();
  }

  const elapsedSec = h * 3600 + m * 60 + s;
  const remainingSec = Math.max(1, 86400 - elapsedSec);
  const hours = Math.floor(remainingSec / 3600);
  const minutes = Math.floor((remainingSec % 3600) / 60);
  const seconds = remainingSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    hours,
    minutes,
    seconds,
    formatted: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
  };
}

/** Deterministic PRNG seeded from Spanish date string so daily offers NEVER change before 00:00 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Generates 6 STRICTLY DAILY Avenger Points offers (10–80 points each, scaled coin price).
 * Purely seeded by the Spanish calendar day (Europe/Madrid): unlocking characters, reloading,
 * or changing devices NEVER refreshes or resets these 6 offers before 00:00 hora española!
 * Excludes Goalkeepers because GKs have fixed stats and cannot be upgraded.
 */
export function generateDailyShopOffers(
  dateKey: string,
  allCharacters: MarvelCharacter[],
): DailyShopOffer[] {
  const rand = mulberry32(hashString(`avengers-daily-shop-es-v2-${dateKey}`));
  const upgradeablePool = allCharacters.filter((c) => !c.isGoalkeeper);
  const pool = [...upgradeablePool];

  // Deterministic Fisher-Yates shuffle locked to dateKey
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = pool.slice(0, 6);
  // 6 balanced tiers strictly within 10..80 points
  const pointTiers = [14, 24, 36, 48, 62, 76];

  return chosen.map((char, idx) => {
    const basePts = pointTiers[idx % pointTiers.length];
    const jitter = Math.floor(rand() * 9) - 4; // -4..+4
    const points = Math.max(10, Math.min(80, basePts + jitter));
    const rate = OFFER_POINT_COST_MULT[char.rarity] ?? 7.5;
    const coinCost = Math.max(60, Math.round((points * rate) / 5) * 5);
    return {
      offerId: `${dateKey}_slot_${idx}_${char.id}`,
      playerId: char.id,
      points,
      coinCost,
    };
  });
}

/**
 * Rolls today's FREE daily gift strictly from the Spanish calendar day (00:00 Europe/Madrid).
 * Only picks upgradeable outfield Avengers when awarding points.
 */
export function rollDailyFreeReward(
  dateKey: string,
  allCharacters: MarvelCharacter[],
): DailyFreeReward {
  const rand = mulberry32(hashString(`avengers-daily-free-es-v2-${dateKey}`));
  const isCoins = rand() < 0.5;
  if (isCoins) {
    const amount = 200 + Math.floor(rand() * 251); // 200 - 450 coins
    return { kind: 'coins', amount };
  }
  const pool = allCharacters.filter((c) => !c.isGoalkeeper);
  const chosen = pool[Math.floor(rand() * pool.length)] ?? allCharacters[0];
  const amount = 15 + Math.floor(rand() * 36); // 15 - 50 Avenger Points
  return {
    kind: 'points',
    amount,
    playerId: chosen.id,
  };
}

/**
 * Opens a 1,000-coin Avenger Pack with exact user-specified rewards & odds:
 * - 200 to 450 coins
 * - 10 to 150 Avenger Points (on 1..3 upgradeable outfield Avengers — never wasted on Goalkeepers)
 * - New character odds: 5% Común, 4% Poco Común, 3% Raro, 2% Épico, 1% Mítico, 0.5% Legendario
 *   (can unlock BOTH outfield Avengers and rare/legendary Goalkeepers!)
 */
export function rollAvengerPack(
  allCharacters: MarvelCharacter[],
  unlockedIds: string[],
): PackOpenResult {
  const unlockedSet = new Set(unlockedIds);
  const coinsWon = 200 + Math.floor(Math.random() * 251); // 200..450
  const totalPoints = 10 + Math.floor(Math.random() * 141); // 10..150

  // Pick 1..3 unlocked UPGRADEABLE (non-goalkeeper) characters to receive the Avenger Points
  const unlockedOutfield = allCharacters.filter(
    (c) => !c.isGoalkeeper && unlockedSet.has(c.id),
  );
  const allOutfield = allCharacters.filter((c) => !c.isGoalkeeper);
  const pointsPool = unlockedOutfield.length > 0 ? unlockedOutfield : allOutfield;

  const splitCount =
    totalPoints >= 30 && pointsPool.length >= 2
      ? Math.random() < 0.45
        ? 1
        : Math.random() < 0.72
          ? 2
          : Math.min(3, pointsPool.length)
      : 1;

  const shuffledPool = [...pointsPool].sort(() => Math.random() - 0.5);
  const recipients = shuffledPool.slice(0, splitCount);
  const pointsAwards: Array<{ playerId: string; amount: number }> = [];

  let remaining = totalPoints;
  recipients.forEach((char, idx) => {
    if (idx === recipients.length - 1) {
      pointsAwards.push({ playerId: char.id, amount: Math.max(1, remaining) });
    } else {
      const share = Math.max(
        5,
        Math.floor(remaining * (0.3 + Math.random() * 0.4)),
      );
      const actual = Math.min(remaining - (recipients.length - 1 - idx) * 5, share);
      remaining -= actual;
      pointsAwards.push({ playerId: char.id, amount: actual });
    }
  });

  // Exact cumulative roll for NEW character unlock (total 15.5% chance!)
  const roll = Math.random() * 100;
  let rolledRarity: Rarity | null = null;
  if (roll < 0.5) rolledRarity = 'legendario';
  else if (roll < 1.5) rolledRarity = 'mitico';
  else if (roll < 3.5) rolledRarity = 'epico';
  else if (roll < 6.5) rolledRarity = 'raro';
  else if (roll < 10.5) rolledRarity = 'poco_comun';
  else if (roll < 15.5) rolledRarity = 'comun';

  let newCharacter: MarvelCharacter | null = null;
  if (rolledRarity) {
    const lockedOfRarity = allCharacters.filter(
      (c) => c.rarity === rolledRarity && !unlockedSet.has(c.id),
    );
    if (lockedOfRarity.length > 0) {
      newCharacter =
        lockedOfRarity[Math.floor(Math.random() * lockedOfRarity.length)];
    } else {
      // Player already owns every hero of that rarity -> award bonus points to an upgradeable hero of that rarity!
      const ofRarity = allOutfield.filter((c) => c.rarity === rolledRarity);
      const bonusTarget =
        ofRarity[Math.floor(Math.random() * ofRarity.length)] ??
        allOutfield[Math.floor(Math.random() * allOutfield.length)];
      if (bonusTarget) {
        pointsAwards.push({ playerId: bonusTarget.id, amount: 75 });
      }
    }
  }

  return {
    coinsWon,
    pointsAwards,
    newCharacter,
    rolledRarity,
  };
}
