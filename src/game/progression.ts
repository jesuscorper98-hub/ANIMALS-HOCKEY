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
export const MAX_DAILY_OFFERS = 6;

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
 * Total Avenger Points required to upgrade an outfield Avenger from `currentLevel` all the way to Level 10 MAX.
 * Example: From Level 1 -> Level 10 = 20 + 40 + 80 + 160 + 320 + 640 + 1280 + 2560 + 5120 = 10,220 points.
 */
export function getTotalPointsNeededFromLevel(currentLevel: number): number {
  const lvl = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.round(currentLevel || 1)));
  if (lvl >= MAX_CHARACTER_LEVEL) return 0;
  let total = 0;
  for (let l = lvl; l < MAX_CHARACTER_LEVEL; l++) {
    const cost = getUpgradeCost(l, false);
    if (cost) total += cost.points;
  }
  return total;
}

/**
 * Exact remaining Avenger Points a character can still receive before having enough to reach Level 10 MAX.
 * Returns 0 if:
 * - character is a Goalkeeper (fixed rarity stats, not upgradeable)
 * - character is already Level 10 MAX
 * - character already holds enough Avenger Points to reach Level 10 MAX
 */
export function getRemainingPointsToMaxLevel(
  char: MarvelCharacter | undefined,
  currentLevel: number,
  currentPoints: number,
): number {
  if (!char || char.isGoalkeeper) return 0;
  const totalNeeded = getTotalPointsNeededFromLevel(currentLevel);
  if (totalNeeded <= 0) return 0;
  const ownedPts = Math.max(0, Math.floor(currentPoints || 0));
  return Math.max(0, totalNeeded - ownedPts);
}

/**
 * Checks whether a purchased offer record list already includes a given character/offer for `dateKey`.
 * Supports both new stable `${dateKey}_char_${playerId}` IDs and legacy `${dateKey}_slot_${idx}_${playerId}` IDs.
 */
export function isDailyOfferPurchased(
  purchasedOfferIds: string[],
  dateKey: string,
  offerId: string,
  playerId: string,
): boolean {
  const charKey = `${dateKey}_char_${playerId}`;
  return purchasedOfferIds.some(
    (entry) =>
      entry === offerId ||
      entry === charKey ||
      (entry.startsWith(`${dateKey}_slot_`) && entry.endsWith(`_${playerId}`)),
  );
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
 * Generates up to 6 STRICTLY DAILY Avenger Points offers (10–80 points each, scaled coin price).
 * Rules:
 * - ONLY owned upgradeable outfield Avengers (`unlockedIds`) can ever appear!
 * - Excludes Goalkeepers (fixed stats) and heroes already maxed out to Level 10 (unless already bought today).
 * - Any hero already purchased today stays pinned in its slot as COMPRADO so buying an offer never spawns a replacement offer mid-day.
 * - Unbought offers cap their points to `getRemainingPointsToMaxLevel` so you never overbuy past Level 10 MAX.
 * - Each offer uses a stable daily character key (`${dateKey}_char_${char.id}`) so it can strictly be purchased ONCE per day until 00:00 hora española.
 */
export function generateDailyShopOffers(
  dateKey: string,
  allCharacters: MarvelCharacter[],
  unlockedIds: string[],
  characterLevels: Record<string, number> = {},
  avengerPoints: Record<string, number> = {},
  purchasedTodayIds: string[] = [],
): DailyShopOffer[] {
  const unlockedSet = new Set(unlockedIds);
  const rand = mulberry32(hashString(`avengers-daily-shop-es-v3-${dateKey}`));
  const upgradeablePool = allCharacters.filter((c) => !c.isGoalkeeper);
  const shuffledAll = [...upgradeablePool];

  // Deterministic Fisher-Yates shuffle locked strictly to Spanish dateKey
  for (let i = shuffledAll.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [shuffledAll[i], shuffledAll[j]] = [shuffledAll[j], shuffledAll[i]];
  }

  // Only heroes the player currently owns
  const ownedShuffled = shuffledAll.filter((c) => unlockedSet.has(c.id));
  const dailyRank = new Map<string, number>();
  ownedShuffled.forEach((c, idx) => dailyRank.set(c.id, idx));

  // 1. Always pin owned heroes already purchased today so they stay visible as COMPRADO
  const boughtOwned: MarvelCharacter[] = [];
  const unboughtEligible: MarvelCharacter[] = [];

  for (const char of ownedShuffled) {
    const offerId = `${dateKey}_char_${char.id}`;
    const alreadyBought = isDailyOfferPurchased(
      purchasedTodayIds,
      dateKey,
      offerId,
      char.id,
    );
    if (alreadyBought) {
      boughtOwned.push(char);
    } else {
      const remainingToMax = getRemainingPointsToMaxLevel(
        char,
        characterLevels[char.id] ?? 1,
        avengerPoints[char.id] ?? 0,
      );
      if (remainingToMax > 0) {
        unboughtEligible.push(char);
      }
    }
  }

  const chosen = [
    ...boughtOwned.slice(0, MAX_DAILY_OFFERS),
    ...unboughtEligible.slice(0, Math.max(0, MAX_DAILY_OFFERS - boughtOwned.length)),
  ].sort((a, b) => (dailyRank.get(a.id) ?? 0) - (dailyRank.get(b.id) ?? 0));

  // Deterministic 10..80 point tiers per character (derived from dateKey + char.id so prices never jitter mid-day)
  const pointTiers = [14, 24, 36, 48, 62, 76];

  return chosen.map((char) => {
    const offerId = `${dateKey}_char_${char.id}`;
    const charRand = mulberry32(hashString(`avengers-daily-offer-pts-${dateKey}-${char.id}`));
    const basePts = pointTiers[Math.floor(charRand() * pointTiers.length)];
    const jitter = Math.floor(charRand() * 9) - 4; // -4..+4
    const rawPoints = Math.max(10, Math.min(80, basePts + jitter));

    const alreadyBought = isDailyOfferPurchased(
      purchasedTodayIds,
      dateKey,
      offerId,
      char.id,
    );
    const remainingToMax = getRemainingPointsToMaxLevel(
      char,
      characterLevels[char.id] ?? 1,
      avengerPoints[char.id] ?? 0,
    );
    const points = alreadyBought
      ? rawPoints
      : Math.max(1, Math.min(rawPoints, remainingToMax));

    const rate = OFFER_POINT_COST_MULT[char.rarity] ?? 7.5;
    const coinCost = Math.max(15, Math.round((points * rate) / 5) * 5);

    return {
      offerId,
      playerId: char.id,
      points,
      coinCost,
    };
  });
}

/**
 * Rolls today's FREE daily gift strictly from the Spanish calendar day (00:00 Europe/Madrid).
 * Only picks owned upgradeable outfield Avengers that still need points for Level 10 MAX.
 * If all owned Avengers are already maxed out, awards bonus coins instead!
 */
export function rollDailyFreeReward(
  dateKey: string,
  allCharacters: MarvelCharacter[],
  unlockedIds: string[],
  characterLevels: Record<string, number> = {},
  avengerPoints: Record<string, number> = {},
): DailyFreeReward {
  const unlockedSet = new Set(unlockedIds);
  const rand = mulberry32(hashString(`avengers-daily-free-es-v3-${dateKey}`));
  const isCoins = rand() < 0.5;
  const coinFallbackAmount = 200 + Math.floor(rand() * 251); // 200 - 450 coins

  if (isCoins) {
    return { kind: 'coins', amount: coinFallbackAmount };
  }

  const eligibleOwned = allCharacters.filter((c) => {
    if (c.isGoalkeeper || !unlockedSet.has(c.id)) return false;
    return (
      getRemainingPointsToMaxLevel(
        c,
        characterLevels[c.id] ?? 1,
        avengerPoints[c.id] ?? 0,
      ) > 0
    );
  });

  if (eligibleOwned.length === 0) {
    // All owned outfield Avengers are already maxed out -> give coins instead!
    return { kind: 'coins', amount: coinFallbackAmount + 100 };
  }

  const chosen = eligibleOwned[Math.floor(rand() * eligibleOwned.length)] ?? eligibleOwned[0];
  const rawAmount = 15 + Math.floor(rand() * 36); // 15 - 50 Avenger Points
  const remaining = getRemainingPointsToMaxLevel(
    chosen,
    characterLevels[chosen.id] ?? 1,
    avengerPoints[chosen.id] ?? 0,
  );
  const amount = Math.max(1, Math.min(rawAmount, remaining));

  return {
    kind: 'points',
    amount,
    playerId: chosen.id,
  };
}

/**
 * Opens a 1,000-coin Avenger Pack with exact user-specified rewards & rules:
 * - Base 200 to 450 coins
 * - New character odds: 5% Común, 4% Poco Común, 3% Raro, 2% Épico, 1% Mítico, 0.5% Legendario
 *   (can unlock BOTH outfield Avengers and Goalkeepers!)
 * - 10 to 150 Avenger Points STRICTLY ONLY for owned upgradeable outfield Avengers (`unlockedIds` + newly unlocked hero)
 *   and STRICTLY capped so NO Avenger can EVER exceed the exact points needed to reach Level 10 MAX!
 * - If an Avenger hits their exact Level 10 cap, excess points roll over to OTHER owned Avengers that still need points.
 * - If ALL owned Avengers are already at Level 10 MAX (or have enough points for Level 10), all leftover points convert
 *   into EXTRA BONUS COINS!
 */
export function rollAvengerPack(
  allCharacters: MarvelCharacter[],
  unlockedIds: string[],
  characterLevels: Record<string, number> = {},
  avengerPoints: Record<string, number> = {},
): PackOpenResult {
  const unlockedSet = new Set(unlockedIds);
  const baseCoinsWon = 200 + Math.floor(Math.random() * 251); // 200..450
  const basePointsBudget = 10 + Math.floor(Math.random() * 141); // 10..150

  // 1. Roll NEW character unlock FIRST (total 15.5% chance!)
  const roll = Math.random() * 100;
  let rolledRarity: Rarity | null = null;
  if (roll < 0.5) rolledRarity = 'legendario';
  else if (roll < 1.5) rolledRarity = 'mitico';
  else if (roll < 3.5) rolledRarity = 'epico';
  else if (roll < 6.5) rolledRarity = 'raro';
  else if (roll < 10.5) rolledRarity = 'poco_comun';
  else if (roll < 15.5) rolledRarity = 'comun';

  let newCharacter: MarvelCharacter | null = null;
  let duplicateRarityBonusPoints = 0;

  if (rolledRarity) {
    const lockedOfRarity = allCharacters.filter(
      (c) => c.rarity === rolledRarity && !unlockedSet.has(c.id),
    );
    if (lockedOfRarity.length > 0) {
      newCharacter =
        lockedOfRarity[Math.floor(Math.random() * lockedOfRarity.length)];
    } else {
      // Player already owns every hero of that rarity -> convert duplicate drop into +75 extra point budget
      duplicateRarityBonusPoints = 75;
    }
  }

  // 2. Build remaining Level-10 capacity map ONLY for owned upgradeable outfield Avengers!
  const effectiveOwnedSet = new Set(unlockedSet);
  if (newCharacter) {
    effectiveOwnedSet.add(newCharacter.id);
  }

  const remainingCapById = new Map<string, number>();
  const eligibleOwnedOutfield: MarvelCharacter[] = [];

  for (const char of allCharacters) {
    if (char.isGoalkeeper || !effectiveOwnedSet.has(char.id)) continue;
    const cap = getRemainingPointsToMaxLevel(
      char,
      characterLevels[char.id] ?? 1,
      avengerPoints[char.id] ?? 0,
    );
    if (cap > 0) {
      remainingCapById.set(char.id, cap);
      eligibleOwnedOutfield.push(char);
    }
  }

  const awardsById = new Map<string, number>();
  const grantPoints = (charId: string, desired: number): number => {
    const cap = remainingCapById.get(charId) ?? 0;
    if (cap <= 0 || desired <= 0) return 0;
    const actual = Math.min(cap, Math.floor(desired));
    if (actual <= 0) return 0;
    remainingCapById.set(charId, cap - actual);
    awardsById.set(charId, (awardsById.get(charId) ?? 0) + actual);
    return actual;
  };

  let unallocatedPoints = basePointsBudget;

  // Allocate base points across 1..3 random owned Avengers that still need points
  if (eligibleOwnedOutfield.length > 0 && unallocatedPoints > 0) {
    const splitCount =
      unallocatedPoints >= 30 && eligibleOwnedOutfield.length >= 2
        ? Math.random() < 0.45
          ? 1
          : Math.random() < 0.72
            ? 2
            : Math.min(3, eligibleOwnedOutfield.length)
        : 1;

    const shuffled = [...eligibleOwnedOutfield].sort(() => Math.random() - 0.5);
    const primaryRecipients = shuffled.slice(0, splitCount);

    let budgetLeft = unallocatedPoints;
    primaryRecipients.forEach((char, idx) => {
      if (budgetLeft <= 0) return;
      const desired =
        idx === primaryRecipients.length - 1
          ? budgetLeft
          : Math.min(
              budgetLeft - (primaryRecipients.length - 1 - idx) * 5,
              Math.max(5, Math.floor(budgetLeft * (0.3 + Math.random() * 0.4))),
            );
      const granted = grantPoints(char.id, desired);
      budgetLeft -= granted;
    });

    unallocatedPoints = budgetLeft;
  }

  // Allocate duplicate-rarity bonus (+75 pts) preferentially to an owned hero of that rarity who still needs points
  if (duplicateRarityBonusPoints > 0) {
    let dupLeft = duplicateRarityBonusPoints;
    if (rolledRarity) {
      const sameRarityEligible = eligibleOwnedOutfield
        .filter((c) => c.rarity === rolledRarity && (remainingCapById.get(c.id) ?? 0) > 0)
        .sort(() => Math.random() - 0.5);
      for (const char of sameRarityEligible) {
        if (dupLeft <= 0) break;
        dupLeft -= grantPoints(char.id, dupLeft);
      }
    }
    unallocatedPoints += dupLeft;
  }

  // Spillover pass: if any hero hit their exact Level-10 point cap, pour the remaining points into OTHER owned Avengers!
  if (unallocatedPoints > 0 && eligibleOwnedOutfield.length > 0) {
    const others = eligibleOwnedOutfield
      .filter((c) => (remainingCapById.get(c.id) ?? 0) > 0)
      .sort(() => Math.random() - 0.5);
    for (const char of others) {
      if (unallocatedPoints <= 0) break;
      unallocatedPoints -= grantPoints(char.id, unallocatedPoints);
    }
  }

  const pointsAwards = Array.from(awardsById.entries()).map(([playerId, amount]) => ({
    playerId,
    amount,
  }));

  // 3. Any remaining unallocated points (because ALL owned Avengers are maxed to Level 10!) become EXTRA BONUS COINS!
  let bonusCoinsFromMaxed = 0;
  if (unallocatedPoints > 0) {
    // 5 coins per overflow point; guarantee at least +250 extra coins when every owned Avenger is at MAX!
    const rawBonus = Math.round((unallocatedPoints * 5) / 5) * 5;
    bonusCoinsFromMaxed =
      pointsAwards.length === 0 ? Math.max(250, rawBonus) : Math.max(50, rawBonus);
  }

  return {
    coinsWon: baseCoinsWon + bonusCoinsFromMaxed,
    bonusCoinsFromMaxed: bonusCoinsFromMaxed > 0 ? bonusCoinsFromMaxed : undefined,
    pointsAwards,
    newCharacter,
    rolledRarity,
  };
}
