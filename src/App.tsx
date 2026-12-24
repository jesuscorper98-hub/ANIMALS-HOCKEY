import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Play,
  Users,
  Shield,
  ShoppingBag,
  Volume2,
  VolumeX,
  Coins,
  Swords,
  Globe,
  AlertTriangle,
  Settings,
  Dumbbell,
  RotateCcw,
  X,
  Cloud,
  LogOut,
  Pencil,
  Loader2,
  Crown,
  ArrowUp,
  Trophy,
  ChevronRight,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  ANIMALS,
  ANIMAL_BY_ID,
  DEFAULT_LINEUP,
  RARITY_META,
  RARITY_ORDER,
  STARTER_PACK_IDS,
  getPlayersByRarity,
  pickAiTeamForDifficulty,
} from './data/animals';
import {
  getMotivationalGoogleMessage,
  resolvePlayerTitle,
} from './data/profileTitles';
import {
  MAX_CHARACTER_LEVEL,
  MAX_DAILY_OFFERS,
  PACK_PRICE,
  generateDailyShopOffers,
  getRemainingPointsToMaxLevel,
  getTodayKey,
  getUpgradeCost,
  isDailyOfferPurchased,
  rollAvengerPack,
  rollDailyFreeReward,
  withCharacterLevel,
} from './game/progression';
import {
  GLOBAL_ROAD_STEP,
  computeMatchTrophyOutcome,
  countUnclaimedGlobalRewards,
  countUnclaimedHeroRewards,
  getNextGlobalMilestone,
  type GlobalRoadMilestone,
  type HeroRoadMilestone,
} from './game/trophies';
import type {
  AnimalPlayer,
  AppScreen,
  AuthMode,
  ControlsLayout,
  DailyShopOffer,
  FriendlyRoomDoc,
  FriendRequestRecord,
  FriendshipRecord,
  LineupSlot,
  MatchSummaryData,
  OnlineMatchSession,
  OnlinePlayerPublicProfile,
  PackOpenResult,
  PersistedGameState,
  PlayerProfile,
  PublicPlayerProfile,
  Rarity,
} from './types/game';
import {
  getDefaultControlsLayout,
  loadControlsLayout,
  saveControlsLayout,
} from './game/controlsLayout';
import { auth } from './firebase';
import {
  checkIsAdminUser,
  createFreshStarterState,
  loadCloudAccount,
  registerNewGoogleAccount,
  sanitizeLineupSlots,
  signInWithGooglePopup,
  signOutFromGoogle,
  subscribeCloudAccount,
  syncCloudProgress,
  syncPublicProfileDoc,
  updateCloudProfile,
  updateUserPresence,
} from './game/userAccountService';
import { subscribeFriendSystem } from './game/friendsService';
import {
  clearFriendlyRoomIdFromUrl,
  createFriendlyRoom,
  joinFriendlyRoom,
  leaveOrCloseFriendlyRoom,
  parseFriendlyRoomIdFromUrl,
  subscribeIncomingFriendlyInvites,
} from './game/friendlyRoomService';
import { RetroArenaBackdrop } from './components/RetroArenaBackdrop';
import { MainMenuLobby } from './components/MainMenuLobby';
import { PlayersScreen } from './components/PlayersScreen';
import { LineupScreen } from './components/LineupScreen';
import { ShopScreen } from './components/ShopScreen';
import { GlobalTrophyRoadScreen } from './components/GlobalTrophyRoadScreen';
import { PreMatchScreen } from './components/PreMatchScreen';
import { HockeyMatchScreen } from './components/HockeyMatchScreen';
import { PostMatchScreen } from './components/PostMatchScreen';
import { OnlineMatchmakingScreen } from './components/OnlineMatchmakingScreen';
import {
  FriendlyRoomLobbyScreen,
  copyTextReliably,
} from './components/FriendlyRoomLobbyScreen';
import { LoginScreen } from './components/LoginScreen';
import { ProfileModal } from './components/ProfileModal';
import { FriendsModal } from './components/FriendsModal';
import { PackOpeningModal } from './components/PackOpeningModal';
import { PlayerAvatarBadge } from './components/PlayerAvatarBadge';
import { AdminPanelModal } from './components/AdminPanelModal';
import {
  LandscapeLockOverlay,
  tryLockLandscape,
  useIsPortrait,
} from './components/LandscapeLockOverlay';
import {
  buildPublicMatchProfile,
  clearPendingOnlineMatch,
  fetchAndSettleAbandonedOnlineMatch,
  getOrCreateGuestIdentity,
  hasSettledOnlineMatch,
  loadPendingOnlineMatch,
  markOnlineMatchSettled,
  savePendingOnlineMatch,
} from './game/onlineMatchService';
import { soundEngine } from './game/soundEngine';
import { useIsCompactMobile } from './hooks/useIsCompactMobile';
import { PWAInstallButton } from './components/PWAInstallButton';

const GUEST_STORAGE_KEY = 'avengers_hockey_guest_v4';
const LEGACY_STORAGE_KEY_V3 = 'avengers_hockey_save_v3';
const LEGACY_STORAGE_KEY_V2 = 'avengers_hockey_save_v2';
const GUEST_DEVICE_ID_KEY = 'avengers_hockey_device_id';
const SEEN_UNLOCKED_KEY_PREFIX = 'avengers_hockey_seen_v1_';
const TUTORIAL_DONE_KEY_PREFIX = 'avengers_hockey_tutorial_v1_';

function hasCompletedTutorial(accountKey: string): boolean {
  try {
    return localStorage.getItem(`${TUTORIAL_DONE_KEY_PREFIX}${accountKey}`) === 'done';
  } catch {
    return false;
  }
}

function markTutorialCompleted(accountKey: string): void {
  try {
    localStorage.setItem(`${TUTORIAL_DONE_KEY_PREFIX}${accountKey}`, 'done');
  } catch {
    // Ignore storage errors
  }
}

function loadSeenUnlockedIds(accountKey: string, seedUnlocked: string[]): string[] {
  const key = `${SEEN_UNLOCKED_KEY_PREFIX}${accountKey}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === 'string');
      }
    }
    localStorage.setItem(key, JSON.stringify(seedUnlocked));
  } catch {
    // Ignore storage errors
  }
  return [...seedUnlocked];
}

function saveSeenUnlockedIds(accountKey: string, ids: string[]): void {
  try {
    localStorage.setItem(`${SEEN_UNLOCKED_KEY_PREFIX}${accountKey}`, JSON.stringify(ids));
  } catch {
    // Ignore storage errors
  }
}

function getOrCreateGuestDeviceId(): string {
  try {
    const existing = localStorage.getItem(GUEST_DEVICE_ID_KEY);
    if (existing && existing.length >= 6) return existing;
    const generated = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(GUEST_DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'guest_default_player';
  }
}

function loadGuestProgress(compact: boolean): { exists: boolean; state: PersistedGameState } {
  try {
    const rawV4 = localStorage.getItem(GUEST_STORAGE_KEY);
    const rawLegacy =
      !rawV4
        ? localStorage.getItem(LEGACY_STORAGE_KEY_V3) ?? localStorage.getItem(LEGACY_STORAGE_KEY_V2)
        : null;
    const raw = rawV4 ?? rawLegacy;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedGameState>;
      const validUnlocked = Array.isArray(parsed.unlockedIds)
        ? parsed.unlockedIds.filter((id) => Boolean(ANIMAL_BY_ID[id]))
        : [...STARTER_PACK_IDS];
      const hasGk = validUnlocked.some((id) => ANIMAL_BY_ID[id]?.isGoalkeeper);
      const unlockedIds =
        validUnlocked.length >= 5 && hasGk ? validUnlocked : [...STARTER_PACK_IDS];
      const lineup = Array.isArray(parsed.lineup)
        ? sanitizeLineupSlots(parsed.lineup, unlockedIds)
        : DEFAULT_LINEUP.map((s) => ({ ...s }));
      const coins = typeof parsed.coins === 'number' && parsed.coins >= 0 ? parsed.coins : 600;
      const difficulty =
        parsed.difficulty && RARITY_ORDER.includes(parsed.difficulty)
          ? parsed.difficulty
          : 'comun';
      const characterLevels =
        parsed.characterLevels && typeof parsed.characterLevels === 'object'
          ? parsed.characterLevels
          : {};
      const avengerPoints =
        parsed.avengerPoints && typeof parsed.avengerPoints === 'object'
          ? parsed.avengerPoints
          : {};
      const dailyFreeClaimDate =
        typeof parsed.dailyFreeClaimDate === 'string' && parsed.dailyFreeClaimDate.length > 0
          ? parsed.dailyFreeClaimDate
          : null;
      const purchasedDailyOffers =
        parsed.purchasedDailyOffers && typeof parsed.purchasedDailyOffers === 'object'
          ? parsed.purchasedDailyOffers
          : {};
      const starterPackOpened =
        typeof parsed.starterPackOpened === 'boolean'
          ? parsed.starterPackOpened
          : Boolean(rawLegacy);
      const globalTrophies =
        typeof parsed.globalTrophies === 'number' && parsed.globalTrophies >= 0
          ? Math.floor(parsed.globalTrophies)
          : 0;
      const highestGlobalTrophies = Math.max(
        globalTrophies,
        typeof parsed.highestGlobalTrophies === 'number' && parsed.highestGlobalTrophies >= 0
          ? Math.floor(parsed.highestGlobalTrophies)
          : 0,
      );
      const heroTrophies: Record<string, number> = {};
      if (parsed.heroTrophies && typeof parsed.heroTrophies === 'object') {
        for (const [k, v] of Object.entries(parsed.heroTrophies)) {
          if (ANIMAL_BY_ID[k] && typeof v === 'number' && v >= 0) {
            heroTrophies[k] = Math.floor(v);
          }
        }
      }
      const claimedGlobalRewards = Array.isArray(parsed.claimedGlobalRewards)
        ? Array.from(
            new Set(
              parsed.claimedGlobalRewards.filter(
                (n): n is number => typeof n === 'number' && n >= 250 && n <= 100000,
              ),
            ),
          )
        : [];
      const claimedHeroRewards: Record<string, number[]> = {};
      if (parsed.claimedHeroRewards && typeof parsed.claimedHeroRewards === 'object') {
        for (const [k, arr] of Object.entries(parsed.claimedHeroRewards)) {
          if (ANIMAL_BY_ID[k] && Array.isArray(arr)) {
            const valid = Array.from(
              new Set(arr.filter((n): n is number => typeof n === 'number' && n >= 50 && n <= 1000)),
            );
            if (valid.length > 0) claimedHeroRewards[k] = valid;
          }
        }
      }
      const unlockedHeroTitles = Array.isArray(parsed.unlockedHeroTitles)
        ? Array.from(
            new Set(
              parsed.unlockedHeroTitles.filter((s): s is string => typeof s === 'string'),
            ),
          )
        : [];
      const unlockedHeroAvatars = Array.isArray(parsed.unlockedHeroAvatars)
        ? Array.from(
            new Set(
              parsed.unlockedHeroAvatars.filter((s): s is string => typeof s === 'string'),
            ),
          )
        : [];
      return {
        exists: true,
        state: {
          unlockedIds,
          lineup,
          coins,
          difficulty,
          characterLevels,
          avengerPoints,
          dailyFreeClaimDate,
          purchasedDailyOffers,
          starterPackOpened,
          globalTrophies,
          highestGlobalTrophies,
          heroTrophies,
          claimedGlobalRewards,
          claimedHeroRewards,
          unlockedHeroTitles,
          unlockedHeroAvatars,
        },
      };
    }
  } catch {
    // Ignore parse errors and create fresh starter state
  }

  return {
    exists: false,
    state: createFreshStarterState(compact),
  };
}

function buildStateFingerprint(state: PersistedGameState): string {
  return JSON.stringify(state);
}

function formatGoogleAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const lower = rawMessage.toLowerCase();

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Se cerró la ventana de Google antes de terminar. Inténtalo de nuevo.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Tu navegador bloqueó la ventana de Google. Permite ventanas emergentes para iniciar sesión.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Este dominio aún no está autorizado en Firebase Console (Authentication → Authorized domains).';
  }
  if (
    code === 'auth/network-request-failed' ||
    code === 'unavailable' ||
    lower.includes('client is offline') ||
    lower.includes('could not reach cloud firestore') ||
    lower.includes('unavailable')
  ) {
    return 'No se pudo conectar con la nube ahora mismo. Comprueba tu conexión y pulsa de nuevo para reintentar.';
  }
  if (lower.includes('missing or insufficient permissions')) {
    return 'No tienes permisos para acceder a esta cuenta en Firestore. Vuelve a iniciar sesión.';
  }
  return rawMessage && !rawMessage.trim().startsWith('{')
    ? rawMessage
    : 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.';
}

function buildSquadFromProfile(prof: OnlinePlayerPublicProfile): AnimalPlayer[] {
  const built = prof.lineup
    .map((slot) => {
      const base = ANIMAL_BY_ID[slot.playerId];
      if (!base) return null;
      return withCharacterLevel(base, prof.characterLevels[slot.playerId] ?? 1);
    })
    .filter((p): p is AnimalPlayer => Boolean(p));
  if (built.length === 5) return built;
  return DEFAULT_LINEUP.map((slot) => {
    const base = ANIMAL_BY_ID[slot.playerId] ?? ANIMALS[0];
    return withCharacterLevel(base, prof.characterLevels[slot.playerId] ?? 1);
  });
}

export default function App() {
  const isPortrait = useIsPortrait();
  const compact = useIsCompactMobile();
  const initialCompact = typeof window !== 'undefined' && window.innerHeight <= 460;
  const initialGuest = useMemo(() => loadGuestProgress(initialCompact), [initialCompact]);
  const guestDeviceId = useMemo(() => getOrCreateGuestDeviceId(), []);
  const guestIdentity = useMemo(() => getOrCreateGuestIdentity(), []);
  const motivationalMessage = useMemo(
    () => getMotivationalGoogleMessage(guestDeviceId),
    [guestDeviceId],
  );

  const [authMode, setAuthMode] = useState<AuthMode>('checking');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [hasExistingGuestProgress, setHasExistingGuestProgress] = useState<boolean>(
    initialGuest.exists,
  );
  const [showOnboardingModal, setShowOnboardingModal] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showGuestProfileModal, setShowGuestProfileModal] = useState(false);
  const [showStarterPackModal, setShowStarterPackModal] = useState(false);
  const [rewardPackQueue, setRewardPackQueue] = useState<PackOpenResult[]>([]);
  const [rewardToast, setRewardToast] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);

  const [screen, setScreen] = useState<AppScreen>('MENU');
  const [unlockedIds, setUnlockedIds] = useState<string[]>(initialGuest.state.unlockedIds);
  const [lineup, setLineup] = useState<LineupSlot[]>(initialGuest.state.lineup);
  const [coins, setCoins] = useState<number>(initialGuest.state.coins);
  const [difficulty, setDifficulty] = useState<Rarity>(initialGuest.state.difficulty);
  const [characterLevels, setCharacterLevels] = useState<Record<string, number>>(
    initialGuest.state.characterLevels,
  );
  const [avengerPoints, setAvengerPoints] = useState<Record<string, number>>(
    initialGuest.state.avengerPoints,
  );
  const [dailyFreeClaimDate, setDailyFreeClaimDate] = useState<string | null>(
    initialGuest.state.dailyFreeClaimDate,
  );
  const [purchasedDailyOffers, setPurchasedDailyOffers] = useState<
    Record<string, string[]>
  >(initialGuest.state.purchasedDailyOffers);
  const [starterPackOpened, setStarterPackOpened] = useState<boolean>(
    initialGuest.state.starterPackOpened,
  );
  const [globalTrophies, setGlobalTrophies] = useState<number>(
    initialGuest.state.globalTrophies,
  );
  const [highestGlobalTrophies, setHighestGlobalTrophies] = useState<number>(
    initialGuest.state.highestGlobalTrophies,
  );
  const [heroTrophies, setHeroTrophies] = useState<Record<string, number>>(
    initialGuest.state.heroTrophies,
  );
  const [claimedGlobalRewards, setClaimedGlobalRewards] = useState<number[]>(
    initialGuest.state.claimedGlobalRewards,
  );
  const [claimedHeroRewards, setClaimedHeroRewards] = useState<Record<string, number[]>>(
    initialGuest.state.claimedHeroRewards,
  );
  const [unlockedHeroTitles, setUnlockedHeroTitles] = useState<string[]>(
    initialGuest.state.unlockedHeroTitles,
  );
  const [unlockedHeroAvatars, setUnlockedHeroAvatars] = useState<string[]>(
    initialGuest.state.unlockedHeroAvatars,
  );
  const [muted, setMuted] = useState(false);
  const [lineupAlert, setLineupAlert] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [friendsModalOpen, setFriendsModalOpen] = useState(false);
  const [receivedFriendRequests, setReceivedFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [sentFriendRequests, setSentFriendRequests] = useState<FriendRequestRecord[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRecord[]>([]);
  const [incomingFriendlyInvites, setIncomingFriendlyInvites] = useState<FriendlyRoomDoc[]>([]);
  const [dismissedInviteIds, setDismissedInviteIds] = useState<string[]>([]);
  const [activeFriendlyRoomId, setActiveFriendlyRoomId] = useState<string | null>(null);
  const [lastFinishedFriendlyMatchId, setLastFinishedFriendlyMatchId] = useState<string | null>(null);
  const [pendingJoinRoomId, setPendingJoinRoomId] = useState<string | null>(() =>
    parseFriendlyRoomIdFromUrl(),
  );
  // Controls layout is strictly per-device (stored only in this device's localStorage, NEVER synced via Google/Firestore)
  const [controlsLayout, setControlsLayout] = useState<ControlsLayout>(() =>
    loadControlsLayout(initialCompact),
  );

  // Active match teams, online session & post-match summary
  const [activeAiTeam, setActiveAiTeam] = useState<AnimalPlayer[]>([]);
  const [onlineSession, setOnlineSession] = useState<OnlineMatchSession | null>(null);
  const [matchSummary, setMatchSummary] = useState<MatchSummaryData | null>(null);
  const [matchKey, setMatchKey] = useState(0);
  const lastAiIdsRef = useRef<string[]>([]);
  const authModeRef = useRef<AuthMode>('checking');
  const linkingFromGuestRef = useRef<boolean>(false);
  const isHydratingRef = useRef<boolean>(false);
  const lastSyncedFingerprintRef = useRef<string>('');
  const latestLocalFpRef = useRef<string>('');
  const inFlightSyncCountRef = useRef<number>(0);
  const lastFriendlyRoleRef = useRef<'host' | 'guest' | null>(null);
  const boughtDailyLockRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const hasProfile = Boolean(profile);

  const showRewardToast = useCallback((msg: string) => {
    setRewardToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setRewardToast(null), 3400);
  }, []);

  useEffect(() => {
    authModeRef.current = authMode;
  }, [authMode]);

  const [seenUnlockedIds, setSeenUnlockedIds] = useState<string[]>(() =>
    loadSeenUnlockedIds('guest', initialGuest.state.unlockedIds),
  );

  // Live Spain (Europe/Madrid) date key: auto-refreshes right at 00:00 hora española
  const [todayKey, setTodayKey] = useState<string>(() => getTodayKey());
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getTodayKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const dailyFreeClaimed = dailyFreeClaimDate === todayKey;

  const applyPersistedState = useCallback(
    (nextState: PersistedGameState) => {
      isHydratingRef.current = true;
      setUnlockedIds(nextState.unlockedIds);
      setLineup(nextState.lineup);
      setCoins(nextState.coins);
      setDifficulty(nextState.difficulty);
      setCharacterLevels(nextState.characterLevels);
      setAvengerPoints(nextState.avengerPoints);
      setDailyFreeClaimDate(nextState.dailyFreeClaimDate);
      setPurchasedDailyOffers(nextState.purchasedDailyOffers);
      setStarterPackOpened(nextState.starterPackOpened);
      setGlobalTrophies(nextState.globalTrophies ?? 0);
      setHighestGlobalTrophies(
        Math.max(nextState.globalTrophies ?? 0, nextState.highestGlobalTrophies ?? 0),
      );
      setHeroTrophies(nextState.heroTrophies ?? {});
      setClaimedGlobalRewards(nextState.claimedGlobalRewards ?? []);
      setClaimedHeroRewards(nextState.claimedHeroRewards ?? {});
      setUnlockedHeroTitles(nextState.unlockedHeroTitles ?? []);
      setUnlockedHeroAvatars(nextState.unlockedHeroAvatars ?? []);
      // Intentionally NEVER overwrite local device controlsLayout from cloud/account state!
      lastSyncedFingerprintRef.current = buildStateFingerprint(nextState);
      window.setTimeout(() => {
        isHydratingRef.current = false;
      }, 60);
    },
    [],
  );

  const currentPersistedState = useMemo<PersistedGameState>(
    () => ({
      unlockedIds,
      lineup,
      coins,
      difficulty,
      characterLevels,
      avengerPoints,
      dailyFreeClaimDate,
      purchasedDailyOffers,
      starterPackOpened,
      globalTrophies,
      highestGlobalTrophies,
      heroTrophies,
      claimedGlobalRewards,
      claimedHeroRewards,
      unlockedHeroTitles,
      unlockedHeroAvatars,
    }),
    [
      unlockedIds,
      lineup,
      coins,
      difficulty,
      characterLevels,
      avengerPoints,
      dailyFreeClaimDate,
      purchasedDailyOffers,
      starterPackOpened,
      globalTrophies,
      highestGlobalTrophies,
      heroTrophies,
      claimedGlobalRewards,
      claimedHeroRewards,
      unlockedHeroTitles,
      unlockedHeroAvatars,
    ],
  );

  const hydrateGoogleUser = useCallback(
    async (fbUser: User, isStillActive: () => boolean = () => true) => {
      setFirebaseUser(fbUser);
      setAuthError(null);
      try {
        const [existingAccount, adminFlag] = await Promise.all([
          loadCloudAccount(fbUser.uid, initialCompact),
          checkIsAdminUser(fbUser),
        ]);
        if (!isStillActive()) return;

        setIsAdmin(adminFlag);

        if (existingAccount) {
          linkingFromGuestRef.current = false;
          setProfile(existingAccount.profile);
          applyPersistedState(existingAccount.state);
          // Ensure PII-free public profile showcase exists & is fresh for Friends lists
          void syncPublicProfileDoc(existingAccount.profile, existingAccount.state, initialCompact);
          setSeenUnlockedIds(
            loadSeenUnlockedIds(fbUser.uid, existingAccount.state.unlockedIds),
          );
          setShowOnboardingModal(false);
          setSettingsOpen(false);
          setAuthMode('google');
          if (!existingAccount.state.starterPackOpened) {
            setShowStarterPackModal(true);
          }
        } else {
          // First-time Google user: show profile setup -> then open Starter Pack of 6 Avengers
          setProfile(null);
          setShowOnboardingModal(true);
          if (authModeRef.current === 'checking') {
            setAuthMode('login');
          }
        }
      } catch (err) {
        if (!isStillActive()) return;
        setAuthError(formatGoogleAuthError(err));
        if (authModeRef.current === 'checking') {
          setAuthMode('login');
        }
      }
    },
    [applyPersistedState, initialCompact],
  );

  // Firebase Auth Listener: auto-restores existing Google accounts across any device
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;

      if (!fbUser) {
        setFirebaseUser(null);
        setProfile(null);
        setIsAdmin(false);
        setAdminPanelOpen(false);
        setShowOnboardingModal(false);
        setShowEditProfileModal(false);
        if (authModeRef.current !== 'guest') {
          setAuthMode('login');
        }
        return;
      }

      await hydrateGoogleUser(fbUser, () => active);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateGoogleUser]);

  // Track latest local fingerprint synchronously on render so remote snapshots never revert pending local edits
  const currentLocalFingerprint = useMemo(
    () => buildStateFingerprint(currentPersistedState),
    [currentPersistedState],
  );
  latestLocalFpRef.current = currentLocalFingerprint;

  // Real-time Firestore listener: Admin Panel edits or cross-device changes apply LIVE!
  useEffect(() => {
    if (authMode !== 'google' || !firebaseUser?.uid) return;
    const unsubscribe = subscribeCloudAccount(
      firebaseUser.uid,
      initialCompact,
      (remote) => {
        setProfile(remote.profile);
        const remoteFp = buildStateFingerprint(remote.state);
        if (remoteFp === lastSyncedFingerprintRef.current) return;
        // If this snapshot matches our current local state, simply confirm sync
        if (remoteFp === latestLocalFpRef.current) {
          lastSyncedFingerprintRef.current = remoteFp;
          return;
        }
        // Never overwrite un-synced local edits while a local write is queued or in-flight
        const hasPendingLocalEdit =
          inFlightSyncCountRef.current > 0 ||
          (lastSyncedFingerprintRef.current !== '' &&
            latestLocalFpRef.current !== lastSyncedFingerprintRef.current);
        if (hasPendingLocalEdit) {
          return;
        }
        applyPersistedState(remote.state);
        if (!remote.state.starterPackOpened) {
          setShowStarterPackModal(true);
        }
      },
    );
    return unsubscribe;
  }, [authMode, firebaseUser?.uid, initialCompact, applyPersistedState]);

  // Real-time Friends system listener (Google-signed-in accounts only)
  useEffect(() => {
    if (authMode !== 'google' || !firebaseUser?.uid || !hasProfile) {
      setReceivedFriendRequests([]);
      setSentFriendRequests([]);
      setFriendships([]);
      setIncomingFriendlyInvites([]);
      return;
    }
    const unsubFriends = subscribeFriendSystem(firebaseUser.uid, {
      onReceived: setReceivedFriendRequests,
      onSent: setSentFriendRequests,
      onFriendships: setFriendships,
    });
    const unsubInvites = subscribeIncomingFriendlyInvites(
      firebaseUser.uid,
      setIncomingFriendlyInvites,
    );
    return () => {
      unsubFriends();
      unsubInvites();
    };
  }, [authMode, firebaseUser?.uid, hasProfile]);

  // Real-time Online/Offline Presence Heartbeat for Google-signed-in accounts (visible to Friends)
  useEffect(() => {
    if (authMode !== 'google' || !firebaseUser?.uid || !hasProfile) return;
    const uid = firebaseUser.uid;

    const reportOnline = () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void updateUserPresence(uid, true);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        void updateUserPresence(uid, false);
      } else {
        void updateUserPresence(uid, true);
      }
    };

    const handlePageHide = () => {
      void updateUserPresence(uid, false);
    };

    reportOnline();
    const heartbeatId = window.setInterval(reportOnline, 45_000);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(heartbeatId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [authMode, firebaseUser?.uid, hasProfile]);

  // Persist Guest progress locally in localStorage whenever playing as Guest
  useEffect(() => {
    if (authMode !== 'guest' || isHydratingRef.current) return;
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(currentPersistedState));
      setHasExistingGuestProgress(true);
    } catch {
      // Ignore storage quota errors
    }
  }, [authMode, currentPersistedState]);

  // Cross-device debounced Firestore sync for signed-in Google accounts (skips no-op writes)
  useEffect(() => {
    if (
      authMode !== 'google' ||
      !firebaseUser ||
      !profile ||
      isHydratingRef.current
    ) {
      return;
    }

    const fingerprint = currentLocalFingerprint;
    if (fingerprint === lastSyncedFingerprintRef.current) return;

    const timer = window.setTimeout(() => {
      inFlightSyncCountRef.current += 1;
      syncCloudProgress(firebaseUser.uid, currentPersistedState, compact, profile)
        .then(() => {
          lastSyncedFingerprintRef.current = fingerprint;
        })
        .catch((err) => {
          console.error('Firestore cloud sync error:', err);
        })
        .finally(() => {
          inFlightSyncCountRef.current = Math.max(0, inFlightSyncCountRef.current - 1);
        });
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [authMode, firebaseUser, profile, currentPersistedState, currentLocalFingerprint, compact]);

  const handleLoginWithGoogle = async (fromGuest = false) => {
    linkingFromGuestRef.current = fromGuest;
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const signedInUser =
        !fromGuest && auth.currentUser ? auth.currentUser : await signInWithGooglePopup();
      if (signedInUser && authModeRef.current !== 'google') {
        await hydrateGoogleUser(signedInUser);
      }
    } catch (err) {
      linkingFromGuestRef.current = false;
      setAuthError(formatGoogleAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleContinueAsGuest = () => {
    const loaded = loadGuestProgress(compact);
    applyPersistedState(loaded.state);
    setSeenUnlockedIds(loadSeenUnlockedIds('guest', loaded.state.unlockedIds));
    setAuthError(null);
    setAuthMode('guest');
    if (!loaded.state.starterPackOpened) {
      setScreen('MENU');
      setShowStarterPackModal(true);
    } else if (!hasCompletedTutorial('guest')) {
      tryLockLandscape();
      setActiveAiTeam(pickAiTeamForDifficulty('comun'));
      setOnlineSession(null);
      setMatchSummary(null);
      setMatchKey((k) => k + 1);
      setScreen('TUTORIAL');
    } else {
      setScreen('MENU');
    }
  };

  const handleCompleteOnboarding = async (formData: {
    username: string;
    avatarType: 'sprite' | 'custom';
    avatarValue: string;
    titles: string[];
  }) => {
    if (!firebaseUser) return;
    const baseState = linkingFromGuestRef.current
      ? currentPersistedState
      : createFreshStarterState(compact);

    const created = await registerNewGoogleAccount({
      user: firebaseUser,
      username: formData.username,
      avatarType: formData.avatarType,
      avatarValue: formData.avatarValue,
      titles: formData.titles,
      initialProgress: baseState,
      compact,
    });

    linkingFromGuestRef.current = false;
    setProfile(created.profile);
    applyPersistedState(created.state);
    setSeenUnlockedIds(loadSeenUnlockedIds(firebaseUser.uid, created.state.unlockedIds));
    setShowOnboardingModal(false);
    setSettingsOpen(false);
    setAuthMode('google');
    setScreen('MENU');
    if (!created.state.starterPackOpened) {
      setShowStarterPackModal(true);
    }
  };

  const handleSaveProfileEdit = async (formData: {
    username: string;
    avatarType: 'sprite' | 'custom';
    avatarValue: string;
    titles: string[];
  }) => {
    if (!firebaseUser || !profile) return;
    const updated = await updateCloudProfile({
      uid: firebaseUser.uid,
      currentProfile: profile,
      nextUsername: formData.username,
      avatarType: formData.avatarType,
      avatarValue: formData.avatarValue,
      titles: formData.titles,
      unlockedIds,
      unlockedHeroAvatars,
    });
    setProfile(updated);
    setShowEditProfileModal(false);
  };

  const handleSignOut = async () => {
    soundEngine.playClick();
    try {
      if (firebaseUser?.uid) {
        await updateUserPresence(firebaseUser.uid, false).catch(() => {});
      }
      await signOutFromGoogle();
    } finally {
      setProfile(null);
      setFirebaseUser(null);
      setIsAdmin(false);
      setAdminPanelOpen(false);
      setSettingsOpen(false);
      setFriendsModalOpen(false);
      setShowEditProfileModal(false);
      setShowStarterPackModal(false);
      setScreen('MENU');
      setAuthMode('login');
    }
  };

  const handleStarterPackComplete = () => {
    setStarterPackOpened(true);
    setShowStarterPackModal(false);
    const accountKey =
      authMode === 'google' && firebaseUser?.uid ? firebaseUser.uid : 'guest';
    if (!hasCompletedTutorial(accountKey)) {
      tryLockLandscape();
      setActiveAiTeam(pickAiTeamForDifficulty('comun'));
      setOnlineSession(null);
      setMatchSummary(null);
      setMatchKey((k) => k + 1);
      setScreen('TUTORIAL');
    }
  };

  const leveledAnimals = useMemo(
    () => ANIMALS.map((c) => withCharacterLevel(c, characterLevels[c.id] ?? 1)),
    [characterLevels],
  );

  const leveledById = useMemo(
    () =>
      Object.fromEntries(leveledAnimals.map((c) => [c.id, c])) as Record<
        string,
        AnimalPlayer
      >,
    [leveledAnimals],
  );

  const starterPlayers = useMemo(
    () =>
      STARTER_PACK_IDS.map((id) => leveledById[id]).filter((p): p is AnimalPlayer =>
        Boolean(p),
      ),
    [leveledById],
  );

  const playerTeam = useMemo(
    () =>
      lineup
        .map((s) => leveledById[s.playerId])
        .filter((p): p is AnimalPlayer => Boolean(p)),
    [lineup, leveledById],
  );

  // Keep synchronous daily offer lock aligned with persisted state (including Admin resets & midnight rollover)
  useEffect(() => {
    const nextLock = new Set<string>();
    for (const id of purchasedDailyOffers[todayKey] ?? []) {
      nextLock.add(`${todayKey}::${id}`);
    }
    boughtDailyLockRef.current = nextLock;
  }, [purchasedDailyOffers, todayKey]);

  // Strictly daily Spain-midnight (00:00 Europe/Madrid) shop offers & free gift — ONLY owned Avengers!
  const dailyOffers = useMemo(
    () =>
      generateDailyShopOffers(
        todayKey,
        ANIMALS,
        unlockedIds,
        characterLevels,
        avengerPoints,
        purchasedDailyOffers[todayKey] ?? [],
      ),
    [todayKey, unlockedIds, characterLevels, avengerPoints, purchasedDailyOffers],
  );

  const dailyFreeReward = useMemo(
    () =>
      rollDailyFreeReward(
        todayKey,
        ANIMALS,
        unlockedIds,
        characterLevels,
        avengerPoints,
      ),
    [todayKey, unlockedIds, characterLevels, avengerPoints],
  );

  const seenAccountKey =
    authMode === 'google' && firebaseUser?.uid ? firebaseUser.uid : 'guest';

  const newUnlockedIds = useMemo(() => {
    const seenSet = new Set(seenUnlockedIds);
    return unlockedIds.filter((id) => !seenSet.has(id));
  }, [unlockedIds, seenUnlockedIds]);

  const hasNewAvengers = newUnlockedIds.length > 0;

  const hasUpgradeableAvenger = useMemo(() => {
    return unlockedIds.some((id) => {
      const char = ANIMAL_BY_ID[id];
      if (!char || char.isGoalkeeper) return false;
      const lvl = characterLevels[id] ?? 1;
      if (lvl >= MAX_CHARACTER_LEVEL) return false;
      const cost = getUpgradeCost(lvl, false);
      if (!cost) return false;
      return coins >= cost.coins && (avengerPoints[id] ?? 0) >= cost.points;
    });
  }, [unlockedIds, characterLevels, coins, avengerPoints]);

  const unclaimedGlobalCount = useMemo(
    () => countUnclaimedGlobalRewards(highestGlobalTrophies, claimedGlobalRewards),
    [highestGlobalTrophies, claimedGlobalRewards],
  );

  const unclaimedAnyHeroCount = useMemo(() => {
    let total = 0;
    for (const id of unlockedIds) {
      total += countUnclaimedHeroRewards(id, heroTrophies[id] ?? 0, claimedHeroRewards[id] ?? []);
    }
    return total;
  }, [unlockedIds, heroTrophies, claimedHeroRewards]);

  const nextGlobalMilestone = useMemo(
    () => getNextGlobalMilestone(globalTrophies, claimedGlobalRewards),
    [globalTrophies, claimedGlobalRewards],
  );

  const handleMarkAvengerSeen = useCallback(
    (playerId: string) => {
      setSeenUnlockedIds((prev) => {
        if (prev.includes(playerId)) return prev;
        const next = [...prev, playerId];
        saveSeenUnlockedIds(seenAccountKey, next);
        return next;
      });
    },
    [seenAccountKey],
  );

  const toggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
    if (!next) soundEngine.playClick();
  };

  // Seamless audio routing:
  // - Menu, Shop, Heroes, Lineup, Trophy Road, Pre-Match, Post-Match & Online Matchmaking: loop main theme indefinitely without restarting.
  // - Active Match (AI, Online, Training, Tutorial): stop menu theme and play realistic stadium crowd & arena ambiance.
  const isInActiveMatch =
    (authMode === 'google' || authMode === 'guest') &&
    (screen === 'MATCH' ||
      screen === 'ONLINE_MATCH' ||
      screen === 'TRAINING' ||
      screen === 'TUTORIAL');

  useEffect(() => {
    soundEngine.setAudioMode(isInActiveMatch ? 'match' : 'menu');
  }, [isInActiveMatch]);

  const flushImmediateState = useCallback(
    (immediateNextState: PersistedGameState) => {
      const fp = buildStateFingerprint(immediateNextState);
      latestLocalFpRef.current = fp;
      if (authMode === 'guest') {
        try {
          localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(immediateNextState));
        } catch {
          // Ignore storage quota errors
        }
      } else if (authMode === 'google' && firebaseUser && profile) {
        inFlightSyncCountRef.current += 1;
        syncCloudProgress(firebaseUser.uid, immediateNextState, compact, profile)
          .then(() => {
            lastSyncedFingerprintRef.current = fp;
          })
          .catch((err) => {
            console.error('Firestore immediate sync error:', err);
          })
          .finally(() => {
            inFlightSyncCountRef.current = Math.max(0, inFlightSyncCountRef.current - 1);
          });
      }
    },
    [authMode, firebaseUser, profile, compact],
  );

  useEffect(() => {
    return () => {
      soundEngine.setAudioMode('none');
    };
  }, []);

  /** Upgrade any unlocked outfield Avenger from Level 1 up to Level 10 MAX (Goalkeepers have fixed rarity stats) */
  const handleUpgradeCharacter = (playerId: string) => {
    if (!unlockedIds.includes(playerId)) return;
    const char = ANIMAL_BY_ID[playerId];
    if (!char || char.isGoalkeeper) return;
    const currentLevel = characterLevels[playerId] ?? 1;
    if (currentLevel >= MAX_CHARACTER_LEVEL) return;
    const cost = getUpgradeCost(currentLevel, false);
    if (!cost) return;
    const currentPts = avengerPoints[playerId] ?? 0;
    if (coins < cost.coins || currentPts < cost.points) return;

    const nextCoins = coins - cost.coins;
    const nextAvengerPoints = {
      ...avengerPoints,
      [playerId]: Math.max(0, currentPts - cost.points),
    };
    const nextCharacterLevels = {
      ...characterLevels,
      [playerId]: currentLevel + 1,
    };

    setCoins(nextCoins);
    setAvengerPoints(nextAvengerPoints);
    setCharacterLevels(nextCharacterLevels);
    flushImmediateState({
      ...currentPersistedState,
      coins: nextCoins,
      avengerPoints: nextAvengerPoints,
      characterLevels: nextCharacterLevels,
    });
  };

  /** Buy a 1,000-coin Avenger Pack with owned-only points capped to Level 10 MAX + coin overflow */
  const handleBuyPack = (): PackOpenResult | null => {
    if (coins < PACK_PRICE) return null;
    const result = rollAvengerPack(ANIMALS, unlockedIds, characterLevels, avengerPoints);
    const nextCoins = coins - PACK_PRICE + result.coinsWon;
    const nextAvengerPoints = { ...avengerPoints };
    if (result.pointsAwards.length > 0) {
      for (const award of result.pointsAwards) {
        const char = ANIMAL_BY_ID[award.playerId];
        const maxAdd = getRemainingPointsToMaxLevel(
          char,
          characterLevels[award.playerId] ?? 1,
          nextAvengerPoints[award.playerId] ?? 0,
        );
        const actualAdd = Math.min(award.amount, maxAdd);
        if (actualAdd > 0) {
          nextAvengerPoints[award.playerId] = (nextAvengerPoints[award.playerId] ?? 0) + actualAdd;
        }
      }
    }
    const nextUnlockedIds =
      result.newCharacter && !unlockedIds.includes(result.newCharacter.id)
        ? [...unlockedIds, result.newCharacter.id]
        : unlockedIds;

    setCoins(nextCoins);
    if (result.pointsAwards.length > 0) {
      setAvengerPoints(nextAvengerPoints);
    }
    if (nextUnlockedIds !== unlockedIds) {
      setUnlockedIds(nextUnlockedIds);
    }
    flushImmediateState({
      ...currentPersistedState,
      coins: nextCoins,
      avengerPoints: nextAvengerPoints,
      unlockedIds: nextUnlockedIds,
    });
    return result;
  };

  /** Claim today's FREE daily gift (coins or owned Avenger Points capped to Level 10 MAX) */
  const handleClaimDailyFree = () => {
    if (dailyFreeClaimed) return;
    let nextCoins = coins;
    let nextAvengerPoints = avengerPoints;

    if (dailyFreeReward.kind === 'coins') {
      nextCoins = coins + dailyFreeReward.amount;
      setCoins(nextCoins);
    } else if (dailyFreeReward.playerId && unlockedIds.includes(dailyFreeReward.playerId)) {
      const pid = dailyFreeReward.playerId;
      const cap = getRemainingPointsToMaxLevel(
        ANIMAL_BY_ID[pid],
        characterLevels[pid] ?? 1,
        avengerPoints[pid] ?? 0,
      );
      const actualAdd = Math.min(dailyFreeReward.amount, cap);
      if (actualAdd > 0) {
        nextAvengerPoints = {
          ...avengerPoints,
          [pid]: (avengerPoints[pid] ?? 0) + actualAdd,
        };
        setAvengerPoints(nextAvengerPoints);
      } else {
        nextCoins = coins + 250;
        setCoins(nextCoins);
      }
    }

    setDailyFreeClaimDate(todayKey);

    flushImmediateState({
      ...currentPersistedState,
      coins: nextCoins,
      avengerPoints: nextAvengerPoints,
      dailyFreeClaimDate: todayKey,
    });
  };

  /** Purchase a daily Avenger Points offer STRICTLY ONCE per day (owned heroes only, immediate persistence) */
  const handleBuyDailyOffer = (offer: DailyShopOffer) => {
    if (!unlockedIds.includes(offer.playerId)) return;
    const todayBought = purchasedDailyOffers[todayKey] ?? [];
    if (todayBought.length >= MAX_DAILY_OFFERS) return;
    if (isDailyOfferPurchased(todayBought, todayKey, offer.offerId, offer.playerId)) return;

    const lockKey = `${todayKey}::${offer.offerId}`;
    const charLockKey = `${todayKey}::${todayKey}_char_${offer.playerId}`;
    if (
      boughtDailyLockRef.current.has(lockKey) ||
      boughtDailyLockRef.current.has(charLockKey)
    ) {
      return;
    }
    if (coins < offer.coinCost) return;

    const remainingCap = getRemainingPointsToMaxLevel(
      ANIMAL_BY_ID[offer.playerId],
      characterLevels[offer.playerId] ?? 1,
      avengerPoints[offer.playerId] ?? 0,
    );
    const awardedPts = Math.min(offer.points, remainingCap);
    if (awardedPts <= 0) return;

    // Synchronous lock prevents any double-click or race condition from ever buying an offer twice
    boughtDailyLockRef.current.add(lockKey);
    boughtDailyLockRef.current.add(charLockKey);

    const nextCoins = coins - offer.coinCost;
    const nextAvengerPoints = {
      ...avengerPoints,
      [offer.playerId]: (avengerPoints[offer.playerId] ?? 0) + awardedPts,
    };
    const nextPurchasedDailyOffers: Record<string, string[]> = {
      ...purchasedDailyOffers,
      [todayKey]: [...todayBought, offer.offerId],
    };

    setCoins(nextCoins);
    setAvengerPoints(nextAvengerPoints);
    setPurchasedDailyOffers(nextPurchasedDailyOffers);

    // Flush immediately (no 1.1s debounce window) so refreshing right after buying keeps it locked as COMPRADO
    flushImmediateState({
      ...currentPersistedState,
      coins: nextCoins,
      avengerPoints: nextAvengerPoints,
      purchasedDailyOffers: nextPurchasedDailyOffers,
    });
  };

  // Enforces strict Goalkeeper (slot 0) vs Outfield (slots 1-4) rules
  const handleToggleLineup = (playerId: string) => {
    if (!unlockedIds.includes(playerId)) return;
    const target = ANIMAL_BY_ID[playerId];
    if (!target) return;

    if (target.isGoalkeeper) {
      setLineup((prev) => {
        const rest = prev.slice(1).filter((s) => !ANIMAL_BY_ID[s.playerId]?.isGoalkeeper);
        return [{ playerId, x: prev[0]?.x ?? 0.1, y: prev[0]?.y ?? 0.5 }, ...rest];
      });
      return;
    }

    const exists = lineup.some((s, idx) => idx > 0 && s.playerId === playerId);
    if (exists) {
      setLineup((prev) => prev.filter((s, idx) => idx === 0 || s.playerId !== playerId));
    } else if (lineup.length < 5) {
      const fallbackPos = DEFAULT_LINEUP[lineup.length] ?? { x: 0.5, y: 0.5 };
      setLineup((prev) => [...prev, { playerId, x: fallbackPos.x, y: fallbackPos.y }]);
    }
  };

  const handleLaunchMatch = () => {
    soundEngine.playClick();
    tryLockLandscape();
    const hasValidGk = playerTeam[0]?.isGoalkeeper === true;
    const validFieldCount = playerTeam.slice(1).filter((p) => !p.isGoalkeeper).length;
    if (playerTeam.length !== 5 || !hasValidGk || validFieldCount !== 4) {
      setLineupAlert(
        'Necesitas 1 portero exclusivo y 4 jugadores de campo en tu alineación antes de saltar al hielo.',
      );
      return;
    }
    setLineupAlert(null);
    // Rotate rivals so each match brings fresh opponents!
    const aiSquad = pickAiTeamForDifficulty(difficulty, lastAiIdsRef.current);
    lastAiIdsRef.current = aiSquad.map((p) => p.id);
    setActiveAiTeam(aiSquad);
    setOnlineSession(null);
    setMatchSummary(null);
    setMatchKey((k) => k + 1);
    setScreen('PRE_MATCH');
  };

  const localOnlineProfile = useMemo<OnlinePlayerPublicProfile>(() => {
    if (authMode === 'google' && profile) {
      return buildPublicMatchProfile({
        playerId: profile.uid,
        playerTag: profile.playerTag,
        username: profile.username,
        avatarType: profile.avatarType,
        avatarValue: profile.avatarValue,
        isGuest: false,
        lineup,
        unlockedIds,
        characterLevels,
      });
    }
    return buildPublicMatchProfile({
      playerId: guestIdentity.playerId,
      playerTag: guestIdentity.playerTag,
      username: guestIdentity.username,
      avatarType: guestIdentity.avatarType,
      avatarValue: guestIdentity.avatarValue,
      isGuest: true,
      lineup,
      unlockedIds,
      characterLevels,
    });
  }, [authMode, profile, guestIdentity, lineup, unlockedIds, characterLevels]);

  const onlineMatchTeams = useMemo(() => {
    if (!onlineSession) return null;
    const hostProfile =
      onlineSession.role === 'host' ? onlineSession.localPlayer : onlineSession.opponent;
    const guestProfile =
      onlineSession.role === 'guest' ? onlineSession.localPlayer : onlineSession.opponent;
    return {
      hostProfile,
      guestProfile,
      hostSquad: buildSquadFromProfile(hostProfile),
      guestSquad: buildSquadFromProfile(guestProfile),
    };
  }, [onlineSession]);

  const handleLaunchOnline = () => {
    soundEngine.playClick();
    tryLockLandscape();
    const hasValidGk = playerTeam[0]?.isGoalkeeper === true;
    const validFieldCount = playerTeam.slice(1).filter((p) => !p.isGoalkeeper).length;
    if (playerTeam.length !== 5 || !hasValidGk || validFieldCount !== 4) {
      setLineupAlert(
        'Necesitas 1 portero exclusivo y 4 jugadores de campo en tu alineación antes de buscar partido online.',
      );
      return;
    }
    setLineupAlert(null);
    setMatchSummary(null);
    setOnlineSession(null);
    setActiveFriendlyRoomId(null);
    setScreen('ONLINE_SEARCH');
  };

  const ensureValidLineupForFriendly = useCallback((): boolean => {
    const hasValidGk = playerTeam[0]?.isGoalkeeper === true;
    const validFieldCount = playerTeam.slice(1).filter((p) => !p.isGoalkeeper).length;
    if (playerTeam.length !== 5 || !hasValidGk || validFieldCount !== 4) {
      const msg =
        'Necesitas 1 portero exclusivo y 4 jugadores de campo en tu alineación antes de entrar a una sala amistosa.';
      setLineupAlert(msg);
      showRewardToast(msg);
      return false;
    }
    setLineupAlert(null);
    return true;
  }, [playerTeam, showRewardToast]);

  const handleJoinFriendlyRoomById = useCallback(
    async (roomId: string) => {
      if (!ensureValidLineupForFriendly()) return;
      tryLockLandscape();
      try {
        const res = await joinFriendlyRoom({
          roomId,
          localProfile: localOnlineProfile,
        });
        if (!res.ok) {
          showRewardToast(res.error);
          return;
        }
        lastFriendlyRoleRef.current = res.role;
        setFriendsModalOpen(false);
        setSettingsOpen(false);
        setMatchSummary(null);
        setOnlineSession(null);
        setLastFinishedFriendlyMatchId(null);
        setActiveFriendlyRoomId(roomId);
        setScreen('FRIENDLY_LOBBY');
      } catch (err) {
        console.error('Error joining friendly room:', err);
        showRewardToast('No se pudo entrar en la sala amistosa. Inténtalo de nuevo.');
      }
    },
    [ensureValidLineupForFriendly, localOnlineProfile, showRewardToast],
  );

  const handleChallengeFriendInvite = useCallback(
    async (friend: PublicPlayerProfile) => {
      if (authMode !== 'google' || !profile) return;
      if (!ensureValidLineupForFriendly()) return;
      tryLockLandscape();
      try {
        const { roomId } = await createFriendlyRoom({
          hostProfile: localOnlineProfile,
          invitedFriend: { uid: friend.uid, username: friend.username },
        });
        lastFriendlyRoleRef.current = 'host';
        setFriendsModalOpen(false);
        setMatchSummary(null);
        setOnlineSession(null);
        setLastFinishedFriendlyMatchId(null);
        setActiveFriendlyRoomId(roomId);
        setScreen('FRIENDLY_LOBBY');
        showRewardToast(`Invitación enviada a @${friend.username}. ¡Esperando en la sala!`);
      } catch (err) {
        console.error('Error creating friendly room invite:', err);
        showRewardToast('No se pudo crear la sala amistosa. Inténtalo de nuevo.');
      }
    },
    [authMode, profile, ensureValidLineupForFriendly, localOnlineProfile, showRewardToast],
  );

  const handleChallengeFriendCopyLink = useCallback(
    async (friend: PublicPlayerProfile) => {
      if (authMode !== 'google' || !profile) return;
      if (!ensureValidLineupForFriendly()) return;
      tryLockLandscape();
      try {
        const { roomId, shareUrl } = await createFriendlyRoom({
          hostProfile: localOnlineProfile,
          invitedFriend: { uid: friend.uid, username: friend.username },
        });
        await copyTextReliably(shareUrl);
        lastFriendlyRoleRef.current = 'host';
        setFriendsModalOpen(false);
        setMatchSummary(null);
        setOnlineSession(null);
        setLastFinishedFriendlyMatchId(null);
        setActiveFriendlyRoomId(roomId);
        setScreen('FRIENDLY_LOBBY');
        showRewardToast(
          `¡Enlace copiado! Compártelo con @${friend.username} por donde quieras.`,
        );
      } catch (err) {
        console.error('Error creating friendly room link:', err);
        showRewardToast('No se pudo crear el enlace de la sala. Inténtalo de nuevo.');
      }
    },
    [authMode, profile, ensureValidLineupForFriendly, localOnlineProfile, showRewardToast],
  );

  // Auto-join shared friendly room URL (?sala=fr_...) once authenticated (Google or Guest)
  useEffect(() => {
    if (!pendingJoinRoomId) return;
    const readyToJoin =
      (authMode === 'google' && Boolean(profile)) || authMode === 'guest';
    if (!readyToJoin || showOnboardingModal || showStarterPackModal) return;

    const targetRoomId = pendingJoinRoomId;
    setPendingJoinRoomId(null);
    clearFriendlyRoomIdFromUrl();
    void handleJoinFriendlyRoomById(targetRoomId);
  }, [
    pendingJoinRoomId,
    authMode,
    profile,
    showOnboardingModal,
    showStarterPackModal,
    handleJoinFriendlyRoomById,
  ]);

  const rollRewardPacksBundle = useCallback(
    (
      packCount: number,
      startCoins: number,
      startUnlocked: string[],
      startPoints: Record<string, number>,
    ) => {
      let wCoins = startCoins;
      const wUnlocked = [...startUnlocked];
      const wPoints = { ...startPoints };
      const results: PackOpenResult[] = [];

      for (let i = 0; i < packCount; i++) {
        const res = rollAvengerPack(ANIMALS, wUnlocked, characterLevels, wPoints);
        wCoins += res.coinsWon;
        for (const award of res.pointsAwards) {
          const char = ANIMAL_BY_ID[award.playerId];
          const maxAdd = getRemainingPointsToMaxLevel(
            char,
            characterLevels[award.playerId] ?? 1,
            wPoints[award.playerId] ?? 0,
          );
          const actualAdd = Math.min(award.amount, maxAdd);
          if (actualAdd > 0) {
            wPoints[award.playerId] = (wPoints[award.playerId] ?? 0) + actualAdd;
          }
        }
        if (res.newCharacter && !wUnlocked.includes(res.newCharacter.id)) {
          wUnlocked.push(res.newCharacter.id);
        }
        results.push(res);
      }

      return { results, nextCoins: wCoins, nextUnlockedIds: wUnlocked, nextAvengerPoints: wPoints };
    },
    [characterLevels],
  );

  const handleClaimGlobalMilestone = useCallback(
    (milestone: GlobalRoadMilestone) => {
      const peak = Math.max(globalTrophies, highestGlobalTrophies);
      if (peak < milestone.trophies) return;
      if (claimedGlobalRewards.includes(milestone.trophies)) return;

      let nextCoins = coins;
      let nextUnlocked = unlockedIds;
      let nextPoints = avengerPoints;
      const packsToShow: PackOpenResult[] = [];

      if (milestone.kind === 'coins' && milestone.coins) {
        nextCoins += milestone.coins;
        showRewardToast(`+${milestone.coins.toLocaleString('es-ES')} monedas reclamadas (${milestone.trophies.toLocaleString('es-ES')} copas)`);
      } else if (milestone.kind === 'hero' && milestone.heroId) {
        const hero = ANIMAL_BY_ID[milestone.heroId];
        if (hero && !unlockedIds.includes(hero.id)) {
          nextUnlocked = [...unlockedIds, hero.id];
          packsToShow.push({
            newCharacter: hero,
            rolledRarity: hero.rarity,
            pointsAwards: [],
            coinsWon: 0,
          });
        } else {
          nextCoins += 600;
          showRewardToast(`¡Ya tenías a ${hero?.name ?? 'ese Vengador'}! Recibes +600 monedas extra.`);
        }
      } else if (milestone.kind === 'pack' || milestone.kind === 'mega') {
        const bonusCoins = milestone.coins ?? 0;
        const packCount = Math.max(1, milestone.packs ?? 1);
        const rolled = rollRewardPacksBundle(packCount, nextCoins + bonusCoins, nextUnlocked, nextPoints);
        nextCoins = rolled.nextCoins;
        nextUnlocked = rolled.nextUnlockedIds;
        nextPoints = rolled.nextAvengerPoints;
        packsToShow.push(...rolled.results);
      }

      const nextClaimedGlobal = [...claimedGlobalRewards, milestone.trophies];
      setCoins(nextCoins);
      setUnlockedIds(nextUnlocked);
      setAvengerPoints(nextPoints);
      setClaimedGlobalRewards(nextClaimedGlobal);
      if (packsToShow.length > 0) {
        setRewardPackQueue((prev) => [...prev, ...packsToShow]);
      }

      flushImmediateState({
        ...currentPersistedState,
        coins: nextCoins,
        unlockedIds: nextUnlocked,
        avengerPoints: nextPoints,
        claimedGlobalRewards: nextClaimedGlobal,
      });
    },
    [
      globalTrophies,
      highestGlobalTrophies,
      claimedGlobalRewards,
      coins,
      unlockedIds,
      avengerPoints,
      currentPersistedState,
      rollRewardPacksBundle,
      flushImmediateState,
      showRewardToast,
    ],
  );

  const handleClaimHeroMilestone = useCallback(
    (charId: string, milestone: HeroRoadMilestone) => {
      const hTrophies = Math.max(0, Math.floor(heroTrophies[charId] ?? 0));
      const existingClaimed = claimedHeroRewards[charId] ?? [];
      if (hTrophies < milestone.trophies) return;
      if (existingClaimed.includes(milestone.trophies)) return;

      let nextCoins = coins;
      let nextUnlocked = unlockedIds;
      let nextPoints = avengerPoints;
      let nextHeroTitles = unlockedHeroTitles;
      let nextHeroAvatars = unlockedHeroAvatars;
      const packsToShow: PackOpenResult[] = [];

      if (milestone.kind === 'coins' && milestone.coins) {
        nextCoins += milestone.coins;
        showRewardToast(`+${milestone.coins.toLocaleString('es-ES')} monedas (Rango ${milestone.rank})`);
      } else if (milestone.kind === 'hero_title' && milestone.titleId) {
        if (!unlockedHeroTitles.includes(milestone.titleId)) {
          nextHeroTitles = [...unlockedHeroTitles, milestone.titleId];
        }
        showRewardToast(`¡Título exclusivo desbloqueado: "${milestone.titleLabel}"! Equípalo en tu Perfil.`);
      } else if (milestone.kind === 'hero_avatar' && milestone.avatarValue) {
        if (!unlockedHeroAvatars.includes(milestone.avatarValue)) {
          nextHeroAvatars = [...unlockedHeroAvatars, milestone.avatarValue];
        }
        showRewardToast(`¡${milestone.label} desbloqueada! Equípala en tu Perfil.`);
      } else if (milestone.kind === 'pack' || milestone.kind === 'mega') {
        const bonusCoins = milestone.coins ?? 0;
        const packCount = Math.max(1, milestone.packs ?? 1);
        const rolled = rollRewardPacksBundle(packCount, nextCoins + bonusCoins, nextUnlocked, nextPoints);
        nextCoins = rolled.nextCoins;
        nextUnlocked = rolled.nextUnlockedIds;
        nextPoints = rolled.nextAvengerPoints;
        packsToShow.push(...rolled.results);
      }

      const nextClaimedHeroRewards: Record<string, number[]> = {
        ...claimedHeroRewards,
        [charId]: [...existingClaimed, milestone.trophies],
      };

      setCoins(nextCoins);
      setUnlockedIds(nextUnlocked);
      setAvengerPoints(nextPoints);
      setClaimedHeroRewards(nextClaimedHeroRewards);
      setUnlockedHeroTitles(nextHeroTitles);
      setUnlockedHeroAvatars(nextHeroAvatars);
      if (packsToShow.length > 0) {
        setRewardPackQueue((prev) => [...prev, ...packsToShow]);
      }

      flushImmediateState({
        ...currentPersistedState,
        coins: nextCoins,
        unlockedIds: nextUnlocked,
        avengerPoints: nextPoints,
        claimedHeroRewards: nextClaimedHeroRewards,
        unlockedHeroTitles: nextHeroTitles,
        unlockedHeroAvatars: nextHeroAvatars,
      });
    },
    [
      heroTrophies,
      claimedHeroRewards,
      coins,
      unlockedIds,
      avengerPoints,
      unlockedHeroTitles,
      unlockedHeroAvatars,
      currentPersistedState,
      rollRewardPacksBundle,
      flushImmediateState,
      showRewardToast,
    ],
  );

  const handleFinishMatch = useCallback(
    (summary: MatchSummaryData) => {
      // Friendly 1v1 matches NEVER grant or deduct trophies or coins!
      if (summary.isFriendly || onlineSession?.isFriendly) {
        const finishedMatchId = summary.matchId ?? onlineSession?.matchId ?? null;
        setLastFinishedFriendlyMatchId(finishedMatchId);
        setMatchSummary({
          ...summary,
          isFriendly: true,
          friendlyRoomId: summary.friendlyRoomId ?? onlineSession?.friendlyRoomId ?? activeFriendlyRoomId ?? undefined,
          coinsEarned: 0,
          trophyOutcome: undefined,
        });
        setScreen('POST_MATCH');
        return;
      }

      const accountKey =
        authMode === 'google' && firebaseUser?.uid ? firebaseUser.uid : 'guest';
      const squadIds =
        summary.isOnline && onlineSession
          ? onlineSession.localPlayer.lineup.map((s) => s.playerId)
          : playerTeam.map((p) => p.id);

      // Guard against duplicate online match settlement
      const matchId = summary.matchId ?? onlineSession?.matchId;
      const alreadySettled = Boolean(summary.isOnline && matchId && hasSettledOnlineMatch(accountKey, matchId));
      const isGoogleOnlineSync = Boolean(summary.isOnline && authMode === 'google' && firebaseUser && profile);
      if (summary.isOnline && !isGoogleOnlineSync) {
        clearPendingOnlineMatch(accountKey);
        if (matchId) markOnlineMatchSettled(accountKey, matchId);
      }

      const outcome = computeMatchTrophyOutcome({
        isOnline: Boolean(summary.isOnline),
        playerGoals: summary.playerGoals,
        aiGoals: summary.aiGoals,
        forcedOutcome: summary.forcedOutcome,
        playerTeamIds: squadIds,
        contributions: summary.heroContributions ?? [],
        currentGlobalTrophies: globalTrophies,
        currentHeroTrophies: heroTrophies,
      });

      if (!alreadySettled) {
        const nextCoins = coins + summary.coinsEarned;
        const nextGlobal = outcome.globalAfter;
        const nextPeak = Math.max(highestGlobalTrophies, nextGlobal);
        const nextHeroTrophies = { ...heroTrophies };
        if (summary.isOnline) {
          for (const hd of outcome.heroDeltas) {
            nextHeroTrophies[hd.playerId] = hd.after;
          }
        }

        setCoins(nextCoins);
        setGlobalTrophies(nextGlobal);
        setHighestGlobalTrophies(nextPeak);
        if (summary.isOnline) {
          setHeroTrophies(nextHeroTrophies);
        }

        const immediateNextState: PersistedGameState = {
          ...currentPersistedState,
          coins: nextCoins,
          globalTrophies: nextGlobal,
          highestGlobalTrophies: nextPeak,
          heroTrophies: nextHeroTrophies,
        };

        if (isGoogleOnlineSync && firebaseUser && profile) {
          const fp = buildStateFingerprint(immediateNextState);
          const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
          if (isOnlineNow) {
            if (matchId) markOnlineMatchSettled(accountKey, matchId);
            clearPendingOnlineMatch(accountKey);
          }
          syncCloudProgress(firebaseUser.uid, immediateNextState, compact, profile)
            .then(() => {
              lastSyncedFingerprintRef.current = fp;
              if (matchId) markOnlineMatchSettled(accountKey, matchId);
              clearPendingOnlineMatch(accountKey);
            })
            .catch((err) => {
              console.error('Firestore match finish sync error:', err);
            });
        } else {
          flushImmediateState(immediateNextState);
        }
      }

      setMatchSummary({
        ...summary,
        trophyOutcome: outcome,
      });
      setScreen('POST_MATCH');
    },
    [
      authMode,
      firebaseUser,
      profile,
      compact,
      onlineSession,
      activeFriendlyRoomId,
      playerTeam,
      globalTrophies,
      highestGlobalTrophies,
      heroTrophies,
      coins,
      currentPersistedState,
      flushImmediateState,
    ],
  );

  // Synchronous trophy deduction for Guest accounts if they close/reload the tab mid-online-match
  // (Google accounts settle reliably on reload via pendingOnlineMatch so Firestore never misses or double-deducts!)
  const handleAbruptOnlineLeave = useCallback(() => {
    if (!onlineSession || onlineSession.isFriendly || authMode !== 'guest') return;
    const matchId = onlineSession.matchId;
    if (hasSettledOnlineMatch('guest', matchId)) return;

    const squadIds = onlineSession.localPlayer.lineup.map((s) => s.playerId);
    const outcome = computeMatchTrophyOutcome({
      isOnline: true,
      playerGoals: 0,
      aiGoals: 0,
      forcedOutcome: 'loss',
      playerTeamIds: squadIds,
      contributions: [],
      currentGlobalTrophies: globalTrophies,
      currentHeroTrophies: heroTrophies,
    });

    const nextHeroTrophies = { ...heroTrophies };
    for (const hd of outcome.heroDeltas) {
      nextHeroTrophies[hd.playerId] = hd.after;
    }

    markOnlineMatchSettled('guest', matchId);
    clearPendingOnlineMatch('guest');
    try {
      localStorage.setItem(
        GUEST_STORAGE_KEY,
        JSON.stringify({
          ...currentPersistedState,
          globalTrophies: outcome.globalAfter,
          heroTrophies: nextHeroTrophies,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [onlineSession, authMode, globalTrophies, heroTrophies, currentPersistedState]);

  // Keep latest state in a ref so in-flight abandoned match settlement is never cancelled by unrelated re-renders
  const settlementCtxRef = useRef({
    coins,
    globalTrophies,
    highestGlobalTrophies,
    heroTrophies,
    currentPersistedState,
    flushImmediateState,
  });
  settlementCtxRef.current = {
    coins,
    globalTrophies,
    highestGlobalTrophies,
    heroTrophies,
    currentPersistedState,
    flushImmediateState,
  };

  // Settle any abandoned online match (e.g., player closed tab, refreshed, or lost connection mid-match)
  const settlingAbandonedRef = useRef<string | null>(null);
  useEffect(() => {
    if (screen === 'ONLINE_MATCH') return;
    if (authMode !== 'guest' && !(authMode === 'google' && firebaseUser?.uid && hasProfile)) return;

    const accountKey = authMode === 'google' && firebaseUser?.uid ? firebaseUser.uid : 'guest';
    const pending = loadPendingOnlineMatch(accountKey);
    if (!pending) return;
    if (onlineSession?.matchId === pending.matchId) return;
    if (hasSettledOnlineMatch(accountKey, pending.matchId)) {
      clearPendingOnlineMatch(accountKey);
      return;
    }
    if (settlingAbandonedRef.current === pending.matchId) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled || isHydratingRef.current) return;
      if (settlingAbandonedRef.current === pending.matchId) return;
      settlingAbandonedRef.current = pending.matchId;

      void fetchAndSettleAbandonedOnlineMatch(pending.matchId, pending.role)
        .then((result) => {
          if (cancelled) return;
          markOnlineMatchSettled(accountKey, pending.matchId);
          clearPendingOnlineMatch(accountKey);

          const latest = settlementCtxRef.current;
          const outcome = computeMatchTrophyOutcome({
            isOnline: true,
            playerGoals: 0,
            aiGoals: 0,
            forcedOutcome: result,
            playerTeamIds: pending.squadIds,
            contributions: [],
            currentGlobalTrophies: latest.globalTrophies,
            currentHeroTrophies: latest.heroTrophies,
          });

          const nextCoins = result === 'win' ? latest.coins + 260 : latest.coins;
          const nextGlobal = outcome.globalAfter;
          const nextPeak = Math.max(latest.highestGlobalTrophies, nextGlobal);
          const nextHeroTrophies = { ...latest.heroTrophies };
          for (const hd of outcome.heroDeltas) {
            nextHeroTrophies[hd.playerId] = hd.after;
          }

          setCoins(nextCoins);
          setGlobalTrophies(nextGlobal);
          setHighestGlobalTrophies(nextPeak);
          setHeroTrophies(nextHeroTrophies);
          latest.flushImmediateState({
            ...latest.currentPersistedState,
            coins: nextCoins,
            globalTrophies: nextGlobal,
            highestGlobalTrophies: nextPeak,
            heroTrophies: nextHeroTrophies,
          });

          if (result === 'win') {
            showRewardToast(
              `¡Victoria automática contra @${pending.opponentName}! +${outcome.globalDelta} copas y +260 monedas.`,
            );
          } else {
            showRewardToast(
              `Te desconectaste del partido online contra @${pending.opponentName}: derrota automática (${outcome.globalDelta} copas).`,
            );
          }
        })
        .finally(() => {
          if (settlingAbandonedRef.current === pending.matchId) {
            settlingAbandonedRef.current = null;
          }
        });
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    screen,
    authMode,
    firebaseUser?.uid,
    hasProfile,
    onlineSession?.matchId,
    showRewardToast,
  ]);

  const handleSaveControlsLayout = useCallback((nextLayout: ControlsLayout) => {
    setControlsLayout(nextLayout);
    saveControlsLayout(nextLayout);
  }, []);

  const handleLaunchTraining = () => {
    soundEngine.playClick();
    tryLockLandscape();
    setSettingsOpen(false);
    setMatchKey((k) => k + 1);
    setScreen('TRAINING');
  };

  const handleLaunchTutorial = () => {
    soundEngine.playClick();
    tryLockLandscape();
    setSettingsOpen(false);
    setActiveAiTeam(pickAiTeamForDifficulty('comun'));
    setOnlineSession(null);
    setMatchSummary(null);
    setMatchKey((k) => k + 1);
    setScreen('TUTORIAL');
  };

  const handleCompleteTutorial = () => {
    markTutorialCompleted(seenAccountKey);
    setScreen('MENU');
  };

  const isAuthenticatedOrGuest = authMode === 'guest' || authMode === 'google';

  const showMenuChrome =
    isAuthenticatedOrGuest &&
    (screen === 'SHOP' || screen === 'PLAYERS' || screen === 'LINEUP');

  const diffPreviewPlayers = useMemo(() => {
    const all = getPlayersByRarity(difficulty);
    const gk = all.find((p) => p.isGoalkeeper);
    const skaters = all.filter((p) => !p.isGoalkeeper).slice(0, 4);
    return gk ? [gk, ...skaters] : all.slice(0, 5);
  }, [difficulty]);

  return (
    <div className="relative w-full h-full flex bg-[#0C0F1D] text-slate-50 overflow-hidden">
      {/* Mandatory Landscape Mode Enforcer */}
      <LandscapeLockOverlay isPortrait={isPortrait} />

      {/* Live 2D Pixel-Art Hockey Stadium Backdrop */}
      {(showMenuChrome || screen === 'TROPHY_ROAD' || !isAuthenticatedOrGuest) && <RetroArenaBackdrop />}

      {/* ==================== AUTH CHECKING / LOGIN GATE ==================== */}
      {authMode === 'checking' && (
        <div className="relative z-20 w-full h-full flex items-center justify-center p-4">
          <div className="flex flex-col items-center gap-3 px-6 py-5 bg-[#10162E]/95 border-2 border-sky-400/70 rounded-sm shadow-2xl">
            <img
              src="/assets/aistudio/7950A517-ECA3-425F-A272-8E16FB0A730C_7412b41e.jpeg"
              alt="Avengers Hockey"
              draggable={false}
              className="w-16 h-16 rounded-sm border-2 border-sky-300 shadow-[0_0_20px_rgba(56,189,248,0.5)] object-cover"
            />
            <Loader2 className="w-6 h-6 text-sky-400 animate-spin" />
            <div className="font-pixel text-xs text-white">CONECTANDO CON AVENGERS CLOUD...</div>
          </div>
        </div>
      )}

      {authMode === 'login' && !showOnboardingModal && (
        <LoginScreen
          hasExistingGuestProgress={hasExistingGuestProgress}
          isSigningIn={isSigningIn}
          authError={authError}
          onLoginWithGoogle={() => handleLoginWithGoogle(false)}
          onContinueAsGuest={handleContinueAsGuest}
        />
      )}

      {/* ==================== COLORFUL COMPACT LEFT SIDE ICON NAVIGATION ==================== */}
      {showMenuChrome && (
        <nav
          aria-label="Navegación lateral"
          className={`fixed top-1/2 -translate-y-1/2 z-30 flex flex-col items-center bg-[#101326]/95 border-2 border-amber-400/40 rounded-sm shadow-2xl ${
            compact ? 'left-1.5 gap-1 p-1' : 'left-2 sm:left-3 gap-2 p-1.5'
          }`}
        >
          {(
            [
              [
                'MENU',
                'JUGAR',
                Play,
                'Pantalla principal · Jugar',
                'bg-rose-500 text-white border-white shadow-rose-500/40',
                'text-rose-300 border-rose-500/30 hover:bg-rose-950/70',
              ],
              [
                'SHOP',
                'TIENDA',
                ShoppingBag,
                'Tienda · Sobres y Ofertas Diarias',
                'bg-amber-400 text-slate-950 border-white shadow-amber-400/40',
                'text-amber-300 border-amber-400/30 hover:bg-amber-950/60',
              ],
              [
                'PLAYERS',
                'HÉROES',
                Shield,
                'Vengadores y Villanos · Mejoras',
                'bg-emerald-400 text-slate-950 border-white shadow-emerald-400/40',
                'text-emerald-300 border-emerald-400/30 hover:bg-emerald-950/60',
              ],
              [
                'LINEUP',
                'TÁCTICA',
                Users,
                'Alineación y Portero',
                'bg-sky-400 text-slate-950 border-white shadow-sky-400/40',
                'text-sky-300 border-sky-400/30 hover:bg-sky-950/60',
              ],
            ] as const
          ).map(([tab, microLabel, Icon, tooltip, activeStyle, idleStyle]) => {
            const active = screen === tab;
            const showShopDot = tab === 'SHOP' && !dailyFreeClaimed;
            // On Vengadores (PLAYERS): red dot ALWAYS has priority if any new Avenger; otherwise green up-arrow if upgradeable!
            const showHeroesNewDot = tab === 'PLAYERS' && hasNewAvengers;
            const showHeroesTrophyDot =
              tab === 'PLAYERS' && !hasNewAvengers && unclaimedAnyHeroCount > 0;
            const showHeroesUpgradeArrow =
              tab === 'PLAYERS' && !hasNewAvengers && !showHeroesTrophyDot && hasUpgradeableAvenger;
            return (
              <button
                key={tab}
                onClick={() => {
                  soundEngine.playClick();
                  setScreen(tab);
                }}
                title={tooltip}
                aria-label={tooltip}
                className={`relative group flex flex-col items-center justify-center rounded-sm border-2 transition-all cursor-pointer ${
                  compact ? 'w-10 h-10' : 'w-12 h-12 sm:w-13 sm:h-13'
                } ${active ? `${activeStyle} shadow-lg scale-105` : `bg-[#171C36]/95 ${idleStyle}`}`}
              >
                {showShopDot && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border border-slate-950 rounded-full animate-pulse" />
                )}
                {showHeroesNewDot && (
                  <span
                    title="¡Nuevo Vengador desbloqueado!"
                    className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 bg-red-500 border-2 border-white rounded-full shadow-[0_0_8px_rgba(239,68,68,0.95)] animate-pulse"
                  />
                )}
                {showHeroesTrophyDot && (
                  <span
                    title="¡Tienes recompensas de Camino de Trofeos de Vengador listas!"
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 flex items-center justify-center bg-amber-400 text-slate-950 border border-white rounded-full shadow-[0_0_8px_rgba(250,204,21,0.95)]"
                  >
                    <Trophy className="w-2.5 h-2.5" />
                  </span>
                )}
                {showHeroesUpgradeArrow && (
                  <span
                    title="¡Tienes un Vengador listo para mejorar!"
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 flex items-center justify-center bg-emerald-400 text-slate-950 border border-white rounded-full shadow-[0_0_8px_rgba(52,211,153,0.95)] animate-bounce"
                  >
                    <ArrowUp className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
                <Icon className={compact ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'} />
                <span
                  className={`font-pixel leading-none mt-0.5 tracking-tight ${
                    compact ? 'text-[6px]' : 'text-[7px]'
                  }`}
                >
                  {microLabel}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* ==================== COMPACT RIGHT SIDE UTILITY ICONS (TROPHIES, COINS & AUDIO) ==================== */}
      {showMenuChrome && (
        <div
          className={`fixed z-30 flex flex-col items-end ${
            compact ? 'right-1.5 top-1.5 gap-1' : 'right-2 sm:right-3 top-2.5 gap-1.5'
          }`}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setScreen('TROPHY_ROAD');
              }}
              title="Abrir Camino de Trofeos Global"
              className={`relative flex items-center gap-1.5 bg-[#191536]/95 hover:bg-[#241E4E] border border-amber-400/75 rounded-sm shadow-lg cursor-pointer transition-colors ${
                compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
              }`}
            >
              <Trophy className={compact ? 'w-3 h-3 text-amber-300' : 'w-3.5 h-3.5 text-amber-300'} />
              <span
                className={`font-mono font-bold text-amber-200 tabular-nums ${
                  compact ? 'text-[11px]' : 'text-xs'
                }`}
              >
                {globalTrophies.toLocaleString('es-ES')}
              </span>
              {unclaimedGlobalCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(250,204,21,0.95)]" />
              )}
            </button>
            <div
              className={`flex items-center gap-1.5 bg-[#12152A]/95 border border-amber-400/55 rounded-sm shadow-lg ${
                compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
              }`}
            >
              <Coins className={compact ? 'w-3 h-3 text-amber-400' : 'w-3.5 h-3.5 text-amber-400'} />
              <span
                className={`font-mono font-bold text-amber-300 tabular-nums ${
                  compact ? 'text-[11px]' : 'text-xs'
                }`}
              >
                {coins.toLocaleString('es-ES')}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {isAdmin && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setAdminPanelOpen(true);
                }}
                title="Panel de Administrador (Firebase)"
                aria-label="Panel de Administrador"
                className={`flex items-center justify-center bg-gradient-to-br from-amber-400 to-yellow-500 hover:brightness-110 text-slate-950 border-2 border-white rounded-sm shadow-lg cursor-pointer ${
                  compact ? 'w-7 h-7' : 'w-9 h-9'
                }`}
              >
                <Crown className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </button>
            )}
            <button
              onClick={() => {
                soundEngine.playClick();
                setSettingsOpen(true);
              }}
              title="Ajustes del juego y Entrenamiento"
              aria-label="Ajustes del juego"
              className={`flex items-center justify-center bg-[#12152A]/95 hover:bg-[#1E2447] text-sky-300 hover:text-white border border-sky-400/45 rounded-sm shadow-lg cursor-pointer ${
                compact ? 'w-7 h-7' : 'w-9 h-9'
              }`}
            >
              <Settings className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            </button>
            <button
              onClick={toggleMute}
              title={muted ? 'Activar sonido' : 'Silenciar sonido'}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className={`flex items-center justify-center bg-[#12152A]/95 hover:bg-[#1E2447] text-amber-200 hover:text-white border border-amber-400/35 rounded-sm shadow-lg cursor-pointer ${
                compact ? 'w-7 h-7' : 'w-9 h-9'
              }`}
            >
              {muted ? (
                <VolumeX className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              ) : (
                <Volume2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              )}
            </button>
          </div>
        </div>
      )}

      {/* ==================== FULL-SCREEN MAIN CONTENT AREA ==================== */}
      {isAuthenticatedOrGuest && (
        <main
          className={`relative flex-1 min-w-0 h-full overflow-hidden ${
            showMenuChrome
              ? compact
                ? 'pl-13 pr-2'
                : 'pl-16 sm:pl-20 pr-3 sm:pr-14'
              : ''
          }`}
        >
          {screen === 'MENU' && (
            <MainMenuLobby
              compact={compact}
              authMode={authMode}
              profile={profile}
              guestIdentity={guestIdentity}
              isAdmin={isAdmin}
              coins={coins}
              globalTrophies={globalTrophies}
              unclaimedGlobalCount={unclaimedGlobalCount}
              nextGlobalMilestone={nextGlobalMilestone}
              playerTeam={playerTeam}
              difficulty={difficulty}
              diffPreviewPlayers={diffPreviewPlayers}
              lineupAlert={lineupAlert}
              muted={muted}
              dailyFreeClaimed={dailyFreeClaimed}
              hasNewAvengers={hasNewAvengers}
              unclaimedAnyHeroCount={unclaimedAnyHeroCount}
              hasUpgradeableAvenger={hasUpgradeableAvenger}
              pendingFriendRequestsCount={
                receivedFriendRequests.length + incomingFriendlyInvites.length
              }
              onSelectDifficulty={setDifficulty}
              onLaunchMatch={handleLaunchMatch}
              onLaunchOnline={handleLaunchOnline}
              onNavigate={setScreen}
              onOpenProfile={() => {
                if (authMode === 'google' && profile) {
                  setShowEditProfileModal(true);
                } else {
                  setShowGuestProfileModal(true);
                }
              }}
              onOpenFriends={() => setFriendsModalOpen(true)}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenAdmin={() => setAdminPanelOpen(true)}
              onToggleMute={toggleMute}
            />
          )}

        {screen === 'SHOP' && (
          <div className="w-full h-full animate-screen-enter">
            <ShopScreen
              coins={coins}
              avengerPoints={avengerPoints}
              unlockedIds={unlockedIds}
              leveledById={leveledById}
              todayKey={todayKey}
              dailyOffers={dailyOffers}
              purchasedOfferIds={purchasedDailyOffers[todayKey] ?? []}
              dailyFreeReward={dailyFreeReward}
              dailyFreeClaimed={dailyFreeClaimed}
              onBuyPack={handleBuyPack}
              onClaimDailyFree={handleClaimDailyFree}
              onBuyDailyOffer={handleBuyDailyOffer}
            />
          </div>
        )}

        {screen === 'PLAYERS' && (
          <div className="w-full h-full animate-screen-enter">
            <PlayersScreen
              animals={leveledAnimals}
              unlockedIds={unlockedIds}
              newUnlockedIds={newUnlockedIds}
              lineup={lineup}
              coins={coins}
              avengerPoints={avengerPoints}
              heroTrophies={heroTrophies}
              claimedHeroRewards={claimedHeroRewards}
              onClaimHeroMilestone={handleClaimHeroMilestone}
              onUpgradeCharacter={handleUpgradeCharacter}
              onToggleLineup={handleToggleLineup}
              onMarkAvengerSeen={handleMarkAvengerSeen}
              onGoToShop={() => setScreen('SHOP')}
            />
          </div>
        )}

        {screen === 'TROPHY_ROAD' && (
          <div className="w-full h-full animate-screen-enter">
            <GlobalTrophyRoadScreen
              globalTrophies={globalTrophies}
              highestGlobalTrophies={highestGlobalTrophies}
              claimedGlobalRewards={claimedGlobalRewards}
              unlockedIds={unlockedIds}
              onClaimMilestone={handleClaimGlobalMilestone}
              onBack={() => setScreen('MENU')}
            />
          </div>
        )}

        {screen === 'LINEUP' && (
          <div className="w-full h-full animate-screen-enter">
            <LineupScreen
              lineup={lineup}
              unlockedIds={unlockedIds}
              difficulty={difficulty}
              leveledById={leveledById}
              onChangeLineup={setLineup}
            />
          </div>
        )}

        {screen === 'PRE_MATCH' && (
          <PreMatchScreen
            playerTeam={playerTeam}
            aiTeam={activeAiTeam}
            difficulty={difficulty}
            onStartMatch={() => setScreen('MATCH')}
          />
        )}

        {screen === 'MATCH' && (
          <HockeyMatchScreen
            key={matchKey}
            mode="match"
            playerTeam={playerTeam}
            playerLineup={lineup}
            aiTeam={activeAiTeam}
            difficulty={difficulty}
            forcePaused={isPortrait}
            controlsLayout={controlsLayout}
            onSaveControlsLayout={handleSaveControlsLayout}
            onFinishMatch={handleFinishMatch}
            onExitToMenu={() => setScreen('MENU')}
          />
        )}

        {screen === 'ONLINE_SEARCH' && (
          <OnlineMatchmakingScreen
            localProfile={localOnlineProfile}
            onCancel={() => {
              setOnlineSession(null);
              setScreen('MENU');
            }}
            onMatchFound={(session) => {
              const accountKey =
                authMode === 'google' && firebaseUser?.uid ? firebaseUser.uid : 'guest';
              savePendingOnlineMatch(accountKey, {
                matchId: session.matchId,
                role: session.role,
                squadIds: session.localPlayer.lineup.map((s) => s.playerId),
                opponentName: session.opponent.username,
                opponentTag: session.opponent.playerTag,
                startedAt: Date.now(),
              });
              setOnlineSession(session);
              setMatchKey((k) => k + 1);
              setScreen('ONLINE_MATCH');
            }}
          />
        )}

        {screen === 'FRIENDLY_LOBBY' && activeFriendlyRoomId && (
          <FriendlyRoomLobbyScreen
            roomId={activeFriendlyRoomId}
            previousMatchId={lastFinishedFriendlyMatchId}
            localProfile={localOnlineProfile}
            lineup={lineup}
            unlockedIds={unlockedIds}
            difficulty={difficulty}
            leveledById={leveledById}
            onChangeLineup={setLineup}
            onMatchStarted={(session) => {
              tryLockLandscape();
              lastFriendlyRoleRef.current = session.role;
              setOnlineSession(session);
              setMatchKey((k) => k + 1);
              setScreen('ONLINE_MATCH');
            }}
            onExitRoom={(reason) => {
              lastFriendlyRoleRef.current = null;
              setActiveFriendlyRoomId(null);
              setLastFinishedFriendlyMatchId(null);
              setOnlineSession(null);
              setScreen('MENU');
              if (reason) showRewardToast(reason);
            }}
          />
        )}

        {screen === 'ONLINE_MATCH' && onlineSession && onlineMatchTeams && (
          <HockeyMatchScreen
            key={`online-${onlineSession.matchId}-${matchKey}`}
            mode="match"
            playerTeam={onlineMatchTeams.hostSquad}
            playerLineup={onlineMatchTeams.hostProfile.lineup}
            aiTeam={onlineMatchTeams.guestSquad}
            opponentLineup={onlineMatchTeams.guestProfile.lineup}
            difficulty="epico"
            onlineSession={onlineSession}
            forcePaused={false}
            controlsLayout={controlsLayout}
            onSaveControlsLayout={handleSaveControlsLayout}
            onFinishMatch={handleFinishMatch}
            onAbruptOnlineLeave={handleAbruptOnlineLeave}
            onExitToMenu={() => {
              const roomToLeave = onlineSession.friendlyRoomId ?? activeFriendlyRoomId;
              const roleToLeave = onlineSession.role ?? lastFriendlyRoleRef.current;
              if (onlineSession.isFriendly && roomToLeave && roleToLeave) {
                void leaveOrCloseFriendlyRoom({
                  roomId: roomToLeave,
                  role: roleToLeave,
                });
              }
              lastFriendlyRoleRef.current = null;
              setActiveFriendlyRoomId(null);
              setLastFinishedFriendlyMatchId(null);
              setOnlineSession(null);
              setScreen('MENU');
            }}
          />
        )}

        {screen === 'TRAINING' && (
          <HockeyMatchScreen
            key={`training-${matchKey}`}
            mode="training"
            playerTeam={playerTeam}
            playerLineup={lineup}
            aiTeam={activeAiTeam.length > 0 ? activeAiTeam : playerTeam}
            difficulty={difficulty}
            forcePaused={isPortrait}
            controlsLayout={controlsLayout}
            onSaveControlsLayout={handleSaveControlsLayout}
            onFinishMatch={handleFinishMatch}
            onExitToMenu={() => setScreen('MENU')}
          />
        )}

        {screen === 'TUTORIAL' && (
          <HockeyMatchScreen
            key={`tutorial-${matchKey}`}
            mode="tutorial"
            playerTeam={playerTeam}
            playerLineup={lineup}
            aiTeam={activeAiTeam.length === 5 ? activeAiTeam : pickAiTeamForDifficulty('comun')}
            difficulty="comun"
            forcePaused={isPortrait}
            controlsLayout={controlsLayout}
            onSaveControlsLayout={handleSaveControlsLayout}
            onFinishMatch={handleFinishMatch}
            onExitToMenu={handleCompleteTutorial}
            onCompleteTutorial={handleCompleteTutorial}
          />
        )}

        {screen === 'POST_MATCH' && matchSummary && (
          <PostMatchScreen
            summary={matchSummary}
            onPlayAgain={() => {
              if (matchSummary.isFriendly) {
                const targetRoomId = matchSummary.friendlyRoomId ?? activeFriendlyRoomId;
                if (targetRoomId) {
                  setActiveFriendlyRoomId(targetRoomId);
                  setOnlineSession(null);
                  setScreen('FRIENDLY_LOBBY');
                  return;
                }
              }
              if (matchSummary.isOnline) {
                handleLaunchOnline();
              } else {
                handleLaunchMatch();
              }
            }}
            onReturnMenu={() => {
              const roomToLeave = matchSummary.friendlyRoomId ?? activeFriendlyRoomId;
              const roleToLeave = onlineSession?.role ?? lastFriendlyRoleRef.current;
              if (matchSummary.isFriendly && roomToLeave && roleToLeave) {
                void leaveOrCloseFriendlyRoom({
                  roomId: roomToLeave,
                  role: roleToLeave,
                });
              }
              lastFriendlyRoleRef.current = null;
              setActiveFriendlyRoomId(null);
              setLastFinishedFriendlyMatchId(null);
              setOnlineSession(null);
              setScreen('MENU');
            }}
          />
        )}
        </main>
      )}

      {/* ==================== SETTINGS MODAL (PERFIL + GOOGLE + AJUSTES + ENTRENAMIENTO) ==================== */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/82 backdrop-blur-xs"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-lg max-h-[92vh] overflow-y-auto bg-gradient-to-br from-[#141933] via-[#10142A] to-[#0C182C] border-2 border-sky-400/75 rounded-sm shadow-2xl ${
              compact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-3.5'
            }`}
          >
            <div className="flex items-center justify-between border-b border-sky-400/25 pb-2.5">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-sky-400" />
                <h2 className={`font-pixel text-white ${compact ? 'text-xs' : 'text-base'}`}>
                  AJUSTES Y CUENTA
                </h2>
              </div>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setSettingsOpen(false);
                }}
                aria-label="Cerrar ajustes"
                className="p-1.5 bg-[#1B2242] hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-500/40 rounded-sm cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* SUPER-ADMIN PANEL ACCESS (ONLY VISIBLE TO ADMIN) */}
            {isAdmin && (
              <div className="bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-emerald-500/20 border-2 border-amber-400 rounded-sm p-3 space-y-2">
                <div className="flex items-center gap-1.5 font-pixel text-[10px] text-amber-300">
                  <Crown className="w-4 h-4" />
                  <span>PANEL DE ADMINISTRADOR (FIREBASE)</span>
                </div>
                <p className="text-[11px] text-slate-200/90 leading-snug">
                  Modifica en tiempo real monedas, Vengadores desbloqueados, niveles, puntos y perfil de cualquier jugador registrado.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSettingsOpen(false);
                    setAdminPanelOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2 px-4 font-pixel text-[10px] bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white shadow-lg cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  <span>ABRIR PANEL DE ADMIN</span>
                </button>
              </div>
            )}

            {/* ACCOUNT / PROFILE CARD */}
            {authMode === 'google' && profile ? (
              <div className="bg-[#0B1126] border-2 border-emerald-400/55 rounded-sm p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatarBadge
                      avatarType={profile.avatarType}
                      avatarValue={profile.avatarValue}
                      size={compact ? 40 : 48}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-pixel text-xs text-white truncate">
                          @{profile.username}
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/60 text-amber-300 font-mono font-bold text-[10px] rounded-sm">
                          {profile.playerTag}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-emerald-300 mt-0.5">
                        <Cloud className="w-3 h-3 shrink-0" />
                        <span className="truncate">Sincronizado con Google ({profile.email})</span>
                      </div>
                    </div>
                  </div>
                </div>

                {profile.titles.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {profile.titles.map((tid) => {
                      const def = resolvePlayerTitle(tid);
                      if (!def) return null;
                      return (
                        <span
                          key={tid}
                          style={{ borderColor: `${def.color}99`, color: def.color }}
                          className="px-2 py-0.5 bg-[#141D3D] border rounded-sm font-mono text-[9px] font-bold"
                        >
                          {def.label}
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSettingsOpen(false);
                      setShowEditProfileModal(true);
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 font-pixel text-[9px] sm:text-[10px] bg-sky-400 hover:bg-sky-300 text-slate-950 border border-white rounded-sm cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>PERSONALIZAR PERFIL</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 font-pixel text-[9px] sm:text-[10px] bg-rose-950/90 hover:bg-rose-800 text-rose-100 border border-rose-400/60 rounded-sm cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>SALIR</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-br from-[#1C1438] via-[#121D3E] to-[#0B233D] border-2 border-amber-400/70 rounded-sm p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatarBadge
                      avatarType={guestIdentity.avatarType}
                      avatarValue={guestIdentity.avatarValue}
                      size={compact ? 36 : 44}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-pixel text-xs text-white truncate">
                          @{guestIdentity.username}
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/60 text-amber-300 font-mono font-bold text-[10px] rounded-sm">
                          {guestIdentity.playerTag}
                        </span>
                      </div>
                      <div className="font-mono text-[10px] text-amber-200/90 mt-0.5">
                        ID automático de invitado · Listo para jugar Online
                      </div>
                    </div>
                  </div>
                  <Cloud className="w-4 h-4 text-sky-300 shrink-0" />
                </div>
                <p className="text-[11px] text-sky-100/95 leading-relaxed">
                  Tu nombre y foto de invitado se asignan automáticamente y no se pueden editar. {motivationalMessage}
                </p>
                {authError && (
                  <div className="flex items-start gap-1.5 p-2 bg-rose-950/80 border border-rose-400/60 text-rose-100 text-[10px] rounded-sm">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={() => handleLoginWithGoogle(true)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 font-pixel text-[10px] sm:text-xs bg-white hover:bg-sky-50 text-slate-950 border-2 border-sky-300 shadow-lg cursor-pointer disabled:opacity-60"
                >
                  {isSigningIn ? (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                  )}
                  <span>
                    {isSigningIn ? 'CONECTANDO...' : 'INICIAR SESIÓN CON GOOGLE'}
                  </span>
                </button>
              </div>
            )}

            {/* Audio Setting */}
            <div className="flex items-center justify-between bg-[#0B1022] border border-sky-400/20 rounded-sm px-3 py-2.5">
              <div>
                <div className="font-pixel text-[10px] text-amber-300">SONIDO Y EFECTOS</div>
                <div className="text-[11px] text-slate-300/80 mt-0.5">
                  {muted ? 'Audio silenciado' : 'Música principal, afición del estadio y efectos activos'}
                </div>
              </div>
              <button
                onClick={toggleMute}
                className={`flex items-center gap-1.5 px-3 py-1.5 font-pixel text-[9px] rounded-sm border-2 cursor-pointer ${
                  muted
                    ? 'bg-rose-950 text-rose-200 border-rose-400/60'
                    : 'bg-emerald-500 text-slate-950 border-white'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{muted ? 'OFF' : 'ON'}</span>
              </button>
            </div>

            {/* Install App / Add to Home Screen (iOS & Android with official logo) */}
            <PWAInstallButton />

            {/* Training & Custom Controls CTA */}
            <div className="bg-gradient-to-br from-sky-950/80 to-indigo-950/75 border-2 border-amber-400/65 rounded-sm p-3 space-y-2">
              <div className="font-pixel text-[11px] text-amber-300">
                PISTA DE ENTRENAMIENTO Y CONTROLES
              </div>
              <p className="text-[11px] text-slate-200/85 leading-relaxed">
                Salta tú solo al hielo con un Vengador, pulsa <strong className="text-white">EDITAR CONTROLES</strong> para mover y cambiar el tamaño de cada botón y pruébalos al instante.
              </p>
              <button
                onClick={handleLaunchTraining}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 font-pixel text-xs bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:brightness-110 active:translate-y-0.5 text-slate-950 border-2 border-white shadow-lg cursor-pointer"
              >
                <Dumbbell className="w-4 h-4" />
                <span>ENTRENAMIENTO</span>
              </button>
              <button
                type="button"
                onClick={handleLaunchTutorial}
                className="w-full flex items-center justify-center gap-2 py-2 px-4 font-pixel text-[10px] bg-gradient-to-r from-sky-600 via-indigo-600 to-emerald-600 hover:brightness-110 active:translate-y-0.5 text-white border-2 border-sky-200 shadow-lg cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>TUTORIAL INTERACTIVO (THOR Y DOOM)</span>
              </button>
            </div>

            {/* Reset Controls Layout */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  handleSaveControlsLayout(getDefaultControlsLayout(compact));
                }}
                className="flex items-center gap-1.5 px-3 py-2 font-pixel text-[9px] bg-[#161E3B] hover:bg-[#222D54] text-sky-200 border border-sky-400/35 rounded-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>RESTABLECER CONTROLES</span>
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setSettingsOpen(false);
                }}
                className="px-4 py-2 font-pixel text-[10px] bg-sky-500 hover:bg-sky-400 text-slate-950 border-2 border-sky-200 rounded-sm cursor-pointer"
              >
                LISTO
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FIRST-TIME GOOGLE PROFILE ONBOARDING ==================== */}
      {showOnboardingModal && firebaseUser && (
        <ProfileModal
          mode="onboarding"
          uid={firebaseUser.uid}
          email={firebaseUser.email ?? ''}
          unlockedIds={unlockedIds}
          globalTrophies={globalTrophies}
          highestGlobalTrophies={highestGlobalTrophies}
          heroTrophies={heroTrophies}
          unlockedHeroTitles={unlockedHeroTitles}
          unlockedHeroAvatars={unlockedHeroAvatars}
          onSubmit={handleCompleteOnboarding}
        />
      )}

      {/* ==================== PROFILE CUSTOMIZATION EDITOR ==================== */}
      {showEditProfileModal && firebaseUser && profile && (
        <ProfileModal
          mode="edit"
          uid={firebaseUser.uid}
          email={profile.email}
          initialProfile={profile}
          unlockedIds={unlockedIds}
          globalTrophies={globalTrophies}
          highestGlobalTrophies={highestGlobalTrophies}
          heroTrophies={heroTrophies}
          unlockedHeroTitles={unlockedHeroTitles}
          unlockedHeroAvatars={unlockedHeroAvatars}
          onSubmit={handleSaveProfileEdit}
          onClose={() => setShowEditProfileModal(false)}
        />
      )}

      {/* ==================== GUEST PROFILE TROPHY SHOWCASE ==================== */}
      {showGuestProfileModal && authMode === 'guest' && (
        <ProfileModal
          mode="guest_view"
          uid={guestIdentity.playerId}
          email=""
          guestIdentity={{
            username: guestIdentity.username,
            playerTag: guestIdentity.playerTag,
            avatarType: guestIdentity.avatarType,
            avatarValue: guestIdentity.avatarValue,
          }}
          unlockedIds={unlockedIds}
          globalTrophies={globalTrophies}
          highestGlobalTrophies={highestGlobalTrophies}
          heroTrophies={heroTrophies}
          unlockedHeroTitles={unlockedHeroTitles}
          unlockedHeroAvatars={unlockedHeroAvatars}
          onSignInGoogle={() => {
            setShowGuestProfileModal(false);
            handleLoginWithGoogle(true);
          }}
          onClose={() => setShowGuestProfileModal(false)}
        />
      )}

      {/* ==================== ANIMATED STARTER PACK (6 STARTER AVENGERS) ==================== */}
      {showStarterPackModal && (
        <PackOpeningModal
          mode="starter"
          starterPlayers={starterPlayers}
          leveledById={leveledById}
          onComplete={handleStarterPackComplete}
        />
      )}

      {/* ==================== TROPHY ROAD REWARD PACK / HERO UNLOCK QUEUE ==================== */}
      {rewardPackQueue.length > 0 && (
        <PackOpeningModal
          key={`reward-pack-${rewardPackQueue.length}-${rewardPackQueue[0].newCharacter?.id ?? rewardPackQueue[0].coinsWon}`}
          mode="shop"
          packResult={rewardPackQueue[0]}
          leveledById={leveledById}
          onComplete={() => setRewardPackQueue((prev) => prev.slice(1))}
        />
      )}

      {/* ==================== REWARD CLAIMED TOAST ==================== */}
      {rewardToast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 text-slate-950 border-2 border-white rounded-sm shadow-2xl max-w-[92vw]">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="font-pixel text-[9px] sm:text-[11px] leading-snug">
            {rewardToast}
          </span>
        </div>
      )}

      {/* ==================== LIVE INCOMING 1V1 FRIENDLY INVITE TOAST ==================== */}
      {isAuthenticatedOrGuest &&
        !isInActiveMatch &&
        screen !== 'FRIENDLY_LOBBY' &&
        screen !== 'ONLINE_SEARCH' &&
        !friendsModalOpen &&
        (() => {
          const activeInvite = incomingFriendlyInvites.find(
            (inv) => !dismissedInviteIds.includes(inv.roomId),
          );
          if (!activeInvite) return null;
          return (
            <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[55] flex items-center gap-2.5 px-3 py-2 bg-[#0B1E38]/98 border-2 border-[#38BDF8] shadow-[0_6px_0_#040914,0_16px_32px_rgba(0,0,0,0.8)] max-w-[94vw]">
              <PlayerAvatarBadge
                avatarType={activeInvite.hostProfile.avatarType}
                avatarValue={activeInvite.hostProfile.avatarValue}
                size={32}
              />
              <div className="min-w-0">
                <div className="font-pixel text-[8px] sm:text-[9px] text-amber-300 truncate">
                  RETO AMISTOSO 1V1
                </div>
                <div className="text-xs text-white truncate">
                  <strong>@{activeInvite.hostProfile.username}</strong> te invita a su sala
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  void handleJoinFriendlyRoomById(activeInvite.roomId);
                }}
                className="flex items-center gap-1 px-3 py-1.5 bg-[#10B981] hover:bg-[#34D399] text-[#051018] border-2 border-[#040914] font-pixel text-[8px] sm:text-[9px] cursor-pointer shrink-0"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>UNIRSE</span>
              </button>
              <button
                type="button"
                aria-label="Ignorar invitación"
                onClick={() => {
                  soundEngine.playClick();
                  setDismissedInviteIds((prev) => [...prev, activeInvite.roomId]);
                }}
                className="p-1 bg-[#1B2D50] hover:bg-rose-600 text-slate-200 border border-[#040914] cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

      {/* ==================== FRIENDS HUB MODAL (GOOGLE ACCOUNTS ONLY) ==================== */}
      {friendsModalOpen && (
        <FriendsModal
          authMode={authMode}
          myProfile={profile}
          myGlobalTrophies={globalTrophies}
          receivedRequests={receivedFriendRequests}
          sentRequests={sentFriendRequests}
          friendships={friendships}
          incomingFriendlyInvites={incomingFriendlyInvites}
          onChallengeFriendInvite={handleChallengeFriendInvite}
          onChallengeFriendCopyLink={handleChallengeFriendCopyLink}
          onJoinFriendlyRoom={handleJoinFriendlyRoomById}
          onSignInGoogle={() => handleLoginWithGoogle(authMode === 'guest')}
          onClose={() => setFriendsModalOpen(false)}
        />
      )}

      {/* ==================== SUPER-ADMIN FIREBASE CONTROL PANEL ==================== */}
      {adminPanelOpen && isAdmin && firebaseUser && (
        <AdminPanelModal
          currentAdminUid={firebaseUser.uid}
          onClose={() => setAdminPanelOpen(false)}
          onSavedAccount={(updated) => {
            if (updated.profile.uid === firebaseUser.uid) {
              setProfile(updated.profile);
              applyPersistedState(updated.state);
              if (!updated.state.starterPackOpened) {
                setShowStarterPackModal(true);
              }
            }
          }}
        />
      )}
    </div>
  );
}
