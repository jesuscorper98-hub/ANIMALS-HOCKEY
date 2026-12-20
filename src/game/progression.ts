import type {
  DailyFreeReward,
  DailyShopOffer,
  MarvelCharacter,
  PackOpenResult,
  Rarity,
} from '../types/game';

export const MAX_CHARACTER_LEVEL = 10;
export const PACK_PRICE = 5000;

export const PACK_DROP_RATES: Record<Rarity, number> = {
  comun: 5,
  poco_comun: 4,
  raro: 3,
  epico: 2,
  mitico: 1,
  legendario: 0.5,
};

/**
 * Exact Level 1..10 stat curve:
 * Level 1 = 20 in every stat -> Level 10 ("NIVEL MAX") = 100 in every stat!
 */
export function getStatForLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.round(level)));
  return Math.round(20 + ((clamped - 1) * 80) / (MAX_CHARACTER_LEVEL - 1));
}

/**
 * Exact Upgrade Cost curve: starts at 20 coins + 20 Avenger Points for Lv 1->2,
 * and doubles (x2) every single level up to Level 10 MAX!
 */
export function getUpgradeCost(
  currentLevel: number,
): { coins: number; points: number } | null {
  if (currentLevel >= MAX_CHARACTER_LEVEL) return null;
  const lvl = Math.max(1, Math.round(currentLevel));
  const cost = 20 * Math.pow(2, lvl - 1);
  return { coins: cost, points: cost };
}

/** Applies a character's current level (1..10) to their stats / gkStats */
export function withCharacterLevel(
  char: MarvelCharacter,
  level: number,
): MarvelCharacter {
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
    ...(char.isGoalkeeper
      ? {
          gkStats: {
            speed: statVal,
            diving: statVal,
            reflexes: statVal,
          },
        }
      : {}),
  };
}

/** Local YYYY-MM-DD key so daily shop offers & daily free gift refresh every calendar day */
export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Deterministic PRNG seeded from date string so daily offers stay consistent all day & rotate every day */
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

/** Generates 6 daily rotating Avenger Points offers for today's Shop */
export function generateDailyShopOffers(
  dateKey: string,
  allCharacters: MarvelCharacter[],
  unlockedIds: string[],
): DailyShopOffer[] {
  const rand = mulberry32(hashString(`avengers-shop-${dateKey}`));
  const unlockedChars = allCharacters.filter((c) => unlockedIds.includes(c.id));
  const pool = unlockedChars.length >= 6 ? [...unlockedChars] : [...allCharacters];

  // Deterministic Fisher-Yates shuffle for today
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const chosen = pool.slice(0, 6);
  const pointTiers = [25, 40, 60, 85, 120, 160];

  return chosen.map((char, idx) => {
    const basePts = pointTiers[idx % pointTiers.length];
    const jitter = Math.floor(rand() * 11) - 5;
    const points = Math.max(15, basePts + jitter);
    const coinCost = Math.round(points * 4.5);
    return {
      offerId: `${dateKey}_${char.id}_${idx}`,
      playerId: char.id,
      points,
      coinCost,
    };
  });
}

/** Rolls today's FREE daily gift (either Coins or Thor-Hammer Avenger Points) */
export function rollDailyFreeReward(
  dateKey: string,
  allCharacters: MarvelCharacter[],
  unlockedIds: string[],
): DailyFreeReward {
  const rand = mulberry32(hashString(`avengers-free-${dateKey}`));
  const isCoins = rand() < 0.48;
  if (isCoins) {
    const amount = 250 + Math.floor(rand() * 301); // 250 - 550 coins
    return { kind: 'coins', amount };
  }
  const pool = allCharacters.filter((c) => unlockedIds.includes(c.id));
  const chosen =
    pool[Math.floor(rand() * pool.length)] ?? allCharacters[0];
  const amount = 30 + Math.floor(rand() * 71); // 30 - 100 Avenger Points
  return {
    kind: 'points',
    amount,
    playerId: chosen.id,
  };
}

/**
 * Opens a 5,000-coin Avenger Pack with exact user-specified rewards & odds:
 * - 200 to 450 coins
 * - 10 to 150 Avenger Points (on 1 specific Avenger or split across 2-3 Avengers)
 * - New character odds: 5% Común, 4% Poco Común, 3% Raro, 2% Épico, 1% Mítico, 0.5% Legendario
 */
export function rollAvengerPack(
  allCharacters: MarvelCharacter[],
  unlockedIds: string[],
): PackOpenResult {
  const unlockedSet = new Set(unlockedIds);
  const coinsWon = 200 + Math.floor(Math.random() * 251); // 200..450
  const totalPoints = 10 + Math.floor(Math.random() * 141); // 10..150

  // Pick 1..3 unlocked characters to receive the Avenger Points
  const unlockedChars = allCharacters.filter((c) => unlockedSet.has(c.id));
  const pointsPool = unlockedChars.length > 0 ? unlockedChars : allCharacters;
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
      // Player already owns every hero of that rarity -> award juicy bonus points for a hero of that rarity!
      const ofRarity = allCharacters.filter((c) => c.rarity === rolledRarity);
      const bonusTarget = ofRarity[Math.floor(Math.random() * ofRarity.length)];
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
