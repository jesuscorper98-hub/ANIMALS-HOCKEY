import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  ANIMAL_BY_ID,
  DEFAULT_LINEUP,
  RARITY_ORDER,
  STARTER_PACK_IDS,
} from '../data/animals';
import { PLAYER_TITLE_BY_ID, validateUsernameFormat } from '../data/profileTitles';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import { getDefaultControlsLayout, sanitizeControlsLayout } from './controlsLayout';
import type {
  ControlsLayout,
  LineupSlot,
  PersistedGameState,
  PlayerProfile,
  Rarity,
} from '../types/game';

export const SUPER_ADMIN_EMAIL = 'jesuscorper98@gmail.com';

export interface LoadedCloudAccount {
  profile: PlayerProfile;
  state: PersistedGameState;
}

export function createFreshStarterState(compact = false): PersistedGameState {
  return {
    unlockedIds: [...STARTER_PACK_IDS],
    lineup: DEFAULT_LINEUP.map((s) => ({ ...s })),
    coins: 600,
    difficulty: 'comun',
    characterLevels: {},
    avengerPoints: {
      mbaku: 20,
      'ant-man': 20,
      'black-widow': 20,
      crossbones: 20,
      rocket: 20,
      'spider-man': 25,
    },
    dailyFreeClaimDate: null,
    purchasedDailyOffers: {},
    starterPackOpened: false,
    controlsLayout: getDefaultControlsLayout(compact),
  };
}

export function sanitizeLineupSlots(
  rawLineup: unknown,
  unlockedIds: string[],
): LineupSlot[] {
  const unlockedSet = new Set(unlockedIds);
  const arr = Array.isArray(rawLineup) ? rawLineup : [];
  const validSlots: LineupSlot[] = arr
    .filter(
      (s): s is LineupSlot =>
        Boolean(s) &&
        typeof s === 'object' &&
        typeof (s as LineupSlot).playerId === 'string' &&
        Boolean(ANIMAL_BY_ID[(s as LineupSlot).playerId]) &&
        unlockedSet.has((s as LineupSlot).playerId) &&
        typeof (s as LineupSlot).x === 'number' &&
        typeof (s as LineupSlot).y === 'number',
    )
    .map((s) => ({
      playerId: s.playerId,
      x: Math.max(0.06, Math.min(0.92, s.x)),
      y: Math.max(0.1, Math.min(0.9, s.y)),
    }));

  let gkSlot = validSlots.find((s) => ANIMAL_BY_ID[s.playerId]?.isGoalkeeper);
  if (!gkSlot) {
    const fallbackGk =
      unlockedIds.find((id) => ANIMAL_BY_ID[id]?.isGoalkeeper) ?? DEFAULT_LINEUP[0].playerId;
    gkSlot = { playerId: fallbackGk, x: 0.1, y: 0.5 };
  }

  const fieldSlots = validSlots
    .filter((s) => !ANIMAL_BY_ID[s.playerId]?.isGoalkeeper)
    .slice(0, 4);

  if (fieldSlots.length < 4) {
    const used = new Set(fieldSlots.map((s) => s.playerId));
    const availableField = unlockedIds.filter(
      (id) => !ANIMAL_BY_ID[id]?.isGoalkeeper && !used.has(id),
    );
    for (const id of availableField) {
      if (fieldSlots.length >= 4) break;
      const fallbackPos = DEFAULT_LINEUP[fieldSlots.length + 1] ?? { x: 0.55, y: 0.5 };
      fieldSlots.push({ playerId: id, x: fallbackPos.x, y: fallbackPos.y });
    }
  }

  if (fieldSlots.length === 0) {
    return DEFAULT_LINEUP.map((s) => ({ ...s }));
  }

  return [
    {
      playerId: gkSlot.playerId,
      x: Math.max(0.08, Math.min(0.18, gkSlot.x)),
      y: Math.max(0.32, Math.min(0.68, gkSlot.y)),
    },
    ...fieldSlots,
  ];
}

function sanitizePurchasedDailyOffers(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object') return {};
  const entries = Object.entries(raw as Record<string, unknown>)
    .filter(([k, v]) => typeof k === 'string' && k.length <= 16 && Array.isArray(v))
    .slice(-5); // Keep only recent 5 days so doc stays compact forever
  const out: Record<string, string[]> = {};
  for (const [k, v] of entries) {
    out[k] = (v as unknown[])
      .filter((item): item is string => typeof item === 'string')
      .slice(0, 20);
  }
  return out;
}

function sanitizeNumberMap(raw: unknown, minVal: number, maxVal: number): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (ANIMAL_BY_ID[k] && typeof v === 'number' && Number.isFinite(v)) {
      out[k] = Math.max(minVal, Math.min(maxVal, Math.floor(v)));
    }
  }
  return out;
}

function sanitizeStateForWrite(state: PersistedGameState, compact = false) {
  const validUnlocked = Array.from(
    new Set(state.unlockedIds.filter((id) => Boolean(ANIMAL_BY_ID[id]))),
  ).slice(0, 100);
  const hasGk = validUnlocked.some((id) => ANIMAL_BY_ID[id]?.isGoalkeeper);
  const unlockedIds =
    validUnlocked.length >= 5 && hasGk ? validUnlocked : [...STARTER_PACK_IDS];
  const lineup = sanitizeLineupSlots(state.lineup, unlockedIds);
  const difficulty: Rarity = RARITY_ORDER.includes(state.difficulty)
    ? state.difficulty
    : 'comun';
  const coins = Math.max(0, Math.min(100_000_000, Math.floor(state.coins || 0)));
  const characterLevels = sanitizeNumberMap(state.characterLevels, 1, 10);
  const avengerPoints = sanitizeNumberMap(state.avengerPoints, 0, 1_000_000);
  const dailyFreeClaimDate =
    typeof state.dailyFreeClaimDate === 'string'
      ? state.dailyFreeClaimDate.slice(0, 16)
      : '';
  const purchasedDailyOffers = sanitizePurchasedDailyOffers(state.purchasedDailyOffers);
  const controlsLayout: ControlsLayout = sanitizeControlsLayout(
    state.controlsLayout,
    compact,
  );

  return {
    unlockedIds,
    lineup,
    coins,
    difficulty,
    characterLevels,
    avengerPoints,
    dailyFreeClaimDate,
    purchasedDailyOffers,
    starterPackOpened: Boolean(state.starterPackOpened),
    controlsLayout,
  };
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFromGoogle(): Promise<void> {
  await signOut(auth);
}

function parseCloudAccountDoc(
  uid: string,
  data: Record<string, unknown>,
  compact = false,
): LoadedCloudAccount {
  const rawUnlocked = Array.isArray(data.unlockedIds)
    ? (data.unlockedIds as string[]).filter((id) => Boolean(ANIMAL_BY_ID[id]))
    : [...STARTER_PACK_IDS];
  const unlockedIds =
    rawUnlocked.length >= 5 && rawUnlocked.some((id) => ANIMAL_BY_ID[id]?.isGoalkeeper)
      ? rawUnlocked
      : [...STARTER_PACK_IDS];

  const avatarType: 'sprite' | 'custom' = data.avatarType === 'custom' ? 'custom' : 'sprite';
  const rawAvatarValue =
    typeof data.avatarValue === 'string' && data.avatarValue.length > 0
      ? data.avatarValue
      : unlockedIds[0] ?? 'spider-man';
  const avatarValue =
    avatarType === 'sprite' && !unlockedIds.includes(rawAvatarValue)
      ? unlockedIds.includes('spider-man')
        ? 'spider-man'
        : unlockedIds[0] ?? 'spider-man'
      : rawAvatarValue;

  const profile: PlayerProfile = {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    email: typeof data.email === 'string' ? data.email : '',
    playerTag: typeof data.playerTag === 'string' ? data.playerTag : '#000000',
    username: typeof data.username === 'string' ? data.username : 'vengador',
    avatarType,
    avatarValue,
    titles: Array.isArray(data.titles)
      ? (data.titles as string[])
          .filter((t) => typeof t === 'string' && Boolean(PLAYER_TITLE_BY_ID[t]))
          .slice(0, 3)
      : [],
  };

  const state: PersistedGameState = {
    unlockedIds,
    lineup: sanitizeLineupSlots(data.lineup, unlockedIds),
    coins: typeof data.coins === 'number' && data.coins >= 0 ? data.coins : 600,
    difficulty:
      typeof data.difficulty === 'string' &&
      RARITY_ORDER.includes(data.difficulty as Rarity)
        ? (data.difficulty as Rarity)
        : 'comun',
    characterLevels: sanitizeNumberMap(data.characterLevels, 1, 10),
    avengerPoints: sanitizeNumberMap(data.avengerPoints, 0, 1_000_000),
    dailyFreeClaimDate:
      typeof data.dailyFreeClaimDate === 'string' && data.dailyFreeClaimDate.length > 0
        ? data.dailyFreeClaimDate
        : null,
    purchasedDailyOffers: sanitizePurchasedDailyOffers(data.purchasedDailyOffers),
    starterPackOpened: Boolean(data.starterPackOpened),
  };

  return { profile, state };
}

/** Checks whether the signed-in user is the Super-Admin or has an /admins/{uid} grant */
export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === SUPER_ADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function isTransientFirestoreError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('unavailable')
  );
}

async function withTransientReadRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isTransientFirestoreError(error) || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 650 * (attempt + 1)));
    }
  }
  throw lastError;
}

/** Fetches an existing user document from Firestore, or returns null for brand-new Google accounts */
export async function loadCloudAccount(
  uid: string,
  compact = false,
): Promise<LoadedCloudAccount | null> {
  const path = `users/${uid}`;
  try {
    await auth.authStateReady();
    if (auth.currentUser) {
      await auth.currentUser.getIdToken().catch(() => undefined);
    }
    const snap = await withTransientReadRetry(() => getDoc(doc(db, 'users', uid)));
    if (!snap.exists()) return null;
    return parseCloudAccountDoc(uid, snap.data() as Record<string, unknown>, compact);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/** Real-time listener on the signed-in user's doc so Admin Panel or cross-device edits apply LIVE */
export function subscribeCloudAccount(
  uid: string,
  compact: boolean,
  onRemoteUpdate: (account: LoadedCloudAccount) => void,
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists() || snap.metadata.hasPendingWrites) return;
      const parsed = parseCloudAccountDoc(
        uid,
        snap.data() as Record<string, unknown>,
        compact,
      );
      onRemoteUpdate(parsed);
    },
    (error) => {
      console.error('Live account sync listener error:', path, error);
    },
  );
}

/** Checks Firestore in real time whether a lowercase username is already claimed */
export async function checkUsernameAvailability(
  rawUsername: string,
  currentUid?: string,
): Promise<{ available: boolean; error: string | null }> {
  const format = validateUsernameFormat(rawUsername);
  if (!format.valid) {
    return { available: false, error: format.error };
  }
  const path = `usernames/${rawUsername}`;
  try {
    const snap = await withTransientReadRetry(() => getDoc(doc(db, 'usernames', rawUsername)));
    if (!snap.exists()) {
      return { available: true, error: null };
    }
    const data = snap.data();
    if (currentUid && data?.uid === currentUid) {
      return { available: true, error: null };
    }
    return { available: false, error: 'Ese nombre de usuario ya está en uso.' };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

function generateSixDigitTagId(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

/**
 * Atomically registers a brand-new Google user in Firestore:
 * 1. Reserves unique lowercase `/usernames/{username}`
 * 2. Generates & reserves unique permanent `/playerTags/{tagId}` (`#123456`)
 * 3. Creates `/users/{uid}` with starter 6-Avenger roster ready to open the Starter Pack!
 */
export async function registerNewGoogleAccount(params: {
  user: User;
  username: string;
  avatarType: 'sprite' | 'custom';
  avatarValue: string;
  titles: string[];
  initialProgress?: PersistedGameState;
  compact?: boolean;
}): Promise<LoadedCloudAccount> {
  const { user, username, avatarType, avatarValue, titles, initialProgress, compact } = params;
  const check = validateUsernameFormat(username);
  if (!check.valid) {
    throw new Error(check.error ?? 'Nombre de usuario inválido.');
  }

  const email = user.email ?? '';
  if (!email) {
    throw new Error('Tu cuenta de Google no devolvió un correo electrónico válido.');
  }

  const cleanTitles = titles
    .filter((id) => Boolean(PLAYER_TITLE_BY_ID[id]))
    .slice(0, 3);
  const sanitizedProgress = sanitizeStateForWrite(
    initialProgress ?? createFreshStarterState(Boolean(compact)),
    Boolean(compact),
  );
  // Only allow selecting sprites from Avengers the player actually owns!
  const cleanAvatarValue =
    avatarType === 'sprite'
      ? sanitizedProgress.unlockedIds.includes(avatarValue) && ANIMAL_BY_ID[avatarValue]
        ? avatarValue
        : sanitizedProgress.unlockedIds[0] ?? 'spider-man'
      : avatarValue.slice(0, 44900);

  // Try up to 8 times in the rare event of a 6-digit #ID collision
  for (let attempt = 0; attempt < 8; attempt++) {
    const tagId = generateSixDigitTagId();
    const playerTag = `#${tagId}`;
    const userRef = doc(db, 'users', user.uid);
    const unameRef = doc(db, 'usernames', username);
    const tagRef = doc(db, 'playerTags', tagId);

    try {
      const outcome = await runTransaction(db, async (tx) => {
        const [existingUser, existingUname, existingTag] = await Promise.all([
          tx.get(userRef),
          tx.get(unameRef),
          tx.get(tagRef),
        ]);

        if (existingUser.exists()) {
          return { status: 'already_registered' as const };
        }
        if (existingUname.exists()) {
          return { status: 'username_taken' as const };
        }
        if (existingTag.exists()) {
          return { status: 'tag_collision' as const };
        }

        const nowTs = serverTimestamp();

        tx.set(unameRef, {
          uid: user.uid,
          username,
          playerTag,
          createdAt: nowTs,
        });

        tx.set(tagRef, {
          uid: user.uid,
          playerTag,
          createdAt: nowTs,
        });

        tx.set(userRef, {
          uid: user.uid,
          email,
          playerTag,
          username,
          avatarType,
          avatarValue: cleanAvatarValue,
          titles: cleanTitles,
          ...sanitizedProgress,
          createdAt: nowTs,
          updatedAt: nowTs,
        });

        return { status: 'created' as const, playerTag };
      });

      if (outcome.status === 'already_registered') {
        const loaded = await loadCloudAccount(user.uid, compact);
        if (loaded) return loaded;
      }
      if (outcome.status === 'username_taken') {
        throw new Error('USERNAME_TAKEN');
      }
      if (outcome.status === 'created') {
        return {
          profile: {
            uid: user.uid,
            email,
            playerTag: outcome.playerTag,
            username,
            avatarType,
            avatarValue: cleanAvatarValue,
            titles: cleanTitles,
          },
          state: {
            ...sanitizedProgress,
            dailyFreeClaimDate: sanitizedProgress.dailyFreeClaimDate || null,
          },
        };
      }
      // tag_collision -> retry loop with new 6-digit ID
    } catch (error) {
      if (error instanceof Error && error.message === 'USERNAME_TAKEN') {
        throw new Error('Ese nombre de usuario ya está en uso. Elige otro distinto.');
      }
      handleFirestoreError(error, OperationType.CREATE, `users/${user.uid}`);
    }
  }

  throw new Error('No se pudo generar un ID único. Inténtalo de nuevo.');
}

/** Atomically updates player profile (username with duplicate protection, avatar, and up to 3 titles) */
export async function updateCloudProfile(params: {
  uid: string;
  currentProfile: PlayerProfile;
  nextUsername: string;
  avatarType: 'sprite' | 'custom';
  avatarValue: string;
  titles: string[];
  unlockedIds?: string[];
}): Promise<PlayerProfile> {
  const { uid, currentProfile, nextUsername, avatarType, avatarValue, titles, unlockedIds } = params;
  const check = validateUsernameFormat(nextUsername);
  if (!check.valid) {
    throw new Error(check.error ?? 'Nombre de usuario inválido.');
  }

  const cleanTitles = titles
    .filter((id) => Boolean(PLAYER_TITLE_BY_ID[id]))
    .slice(0, 3);
  const allowedSprites = unlockedIds && unlockedIds.length > 0 ? unlockedIds : STARTER_PACK_IDS;
  const cleanAvatarValue =
    avatarType === 'sprite'
      ? allowedSprites.includes(avatarValue) && ANIMAL_BY_ID[avatarValue]
        ? avatarValue
        : allowedSprites[0] ?? 'spider-man'
      : avatarValue.slice(0, 44900);

  const userRef = doc(db, 'users', uid);
  const changingName = nextUsername !== currentProfile.username;

  try {
    await runTransaction(db, async (tx) => {
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) {
        throw new Error('Cuenta no encontrada.');
      }

      if (changingName) {
        const newUnameRef = doc(db, 'usernames', nextUsername);
        const oldUnameRef = doc(db, 'usernames', currentProfile.username);
        const newUnameSnap = await tx.get(newUnameRef);
        if (newUnameSnap.exists() && newUnameSnap.data()?.uid !== uid) {
          throw new Error('USERNAME_TAKEN');
        }
        tx.set(newUnameRef, {
          uid,
          username: nextUsername,
          playerTag: currentProfile.playerTag,
          createdAt: serverTimestamp(),
        });
        tx.delete(oldUnameRef);
      }

      tx.update(userRef, {
        username: nextUsername,
        avatarType,
        avatarValue: cleanAvatarValue,
        titles: cleanTitles,
        updatedAt: serverTimestamp(),
      });
    });

    return {
      ...currentProfile,
      username: nextUsername,
      avatarType,
      avatarValue: cleanAvatarValue,
      titles: cleanTitles,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'USERNAME_TAKEN') {
      throw new Error('Ese nombre de usuario ya está en uso. Prueba con otro.');
    }
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

/** Debounced/targeted progress save syncing all game state across devices (controls stay strictly local per device!) */
export async function syncCloudProgress(
  uid: string,
  state: PersistedGameState,
  compact = false,
): Promise<void> {
  const path = `users/${uid}`;
  const { controlsLayout: _omitControls, ...progressWithoutControls } = sanitizeStateForWrite(
    state,
    compact,
  );
  void _omitControls;
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...progressWithoutControls,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/** SUPER-ADMIN: Lists registered player accounts from Firestore (bounded to 100 docs) */
export async function adminListAllUsers(compact = false): Promise<LoadedCloudAccount[]> {
  const path = 'users';
  try {
    await auth.authStateReady();
    if (auth.currentUser) {
      await auth.currentUser.getIdToken();
    }
    const snap = await withTransientReadRetry(() =>
      getDocs(query(collection(db, 'users'), limit(100))),
    );
    const accounts: LoadedCloudAccount[] = [];
    snap.forEach((docSnap) => {
      accounts.push(
        parseCloudAccountDoc(docSnap.id, docSnap.data() as Record<string, unknown>, compact),
      );
    });
    return accounts.sort((a, b) => a.profile.username.localeCompare(b.profile.username, 'es'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/** SUPER-ADMIN: Modifies coins, unlocked Avengers, levels, points, lineup, titles, avatar, etc. for ANY user */
export async function adminUpdateUserAccount(params: {
  targetUid: string;
  nextProfile: PlayerProfile;
  nextState: PersistedGameState;
  compact?: boolean;
}): Promise<LoadedCloudAccount> {
  const { targetUid, nextProfile, nextState, compact = false } = params;
  const path = `users/${targetUid}`;
  const sanitized = sanitizeStateForWrite(nextState, compact);
  const cleanTitles = nextProfile.titles
    .filter((id) => Boolean(PLAYER_TITLE_BY_ID[id]))
    .slice(0, 3);
  const cleanAvatarType: 'sprite' | 'custom' =
    nextProfile.avatarType === 'custom' ? 'custom' : 'sprite';
  const cleanAvatarValue =
    cleanAvatarType === 'sprite'
      ? sanitized.unlockedIds.includes(nextProfile.avatarValue) && ANIMAL_BY_ID[nextProfile.avatarValue]
        ? nextProfile.avatarValue
        : sanitized.unlockedIds[0] ?? 'spider-man'
      : nextProfile.avatarValue.slice(0, 44900);

  try {
    await updateDoc(doc(db, 'users', targetUid), {
      ...sanitized,
      avatarType: cleanAvatarType,
      avatarValue: cleanAvatarValue,
      titles: cleanTitles,
      updatedAt: serverTimestamp(),
    });

    return {
      profile: {
        ...nextProfile,
        avatarType: cleanAvatarType,
        avatarValue: cleanAvatarValue,
        titles: cleanTitles,
      },
      state: {
        ...sanitized,
        dailyFreeClaimDate: sanitized.dailyFreeClaimDate || null,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
