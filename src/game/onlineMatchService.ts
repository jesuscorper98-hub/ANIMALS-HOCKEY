import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type QuerySnapshot,
  type DocumentData,
} from 'firebase/firestore';
import { ANIMAL_BY_ID, STARTER_PACK_IDS } from '../data/animals';
import { db } from '../firebase';
import { parseHeroRankAvatar } from './trophies';
import { sanitizeLineupSlots } from './userAccountService';
import type {
  GuestIdentity,
  LineupSlot,
  OnlineMatchSession,
  OnlinePlayerPublicProfile,
} from '../types/game';

const GUEST_IDENTITY_STORAGE_KEY = 'avengers_hockey_guest_identity_v1';
const QUEUE_STALE_MS = 75_000;
const QUEUE_CLEANUP_STALE_MS = 120_000;
const HEARTBEAT_INTERVAL_MS = 10_000;
const POOL_POLL_INTERVAL_MS = 2_500;
const REVERSE_PAIR_DELAY_MS = 900;
const RETRY_PAIR_INTERVAL_MS = 1_500;

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

/**
 * Generates or loads a permanent automatic Guest ID + non-editable handle & sprite avatar
 * so guest players can also play real Online 1v1 matches with a real #XXXXXX ID.
 */
export function getOrCreateGuestIdentity(): GuestIdentity {
  try {
    const raw = localStorage.getItem(GUEST_IDENTITY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestIdentity>;
      if (
        typeof parsed.playerId === 'string' &&
        /^guest_[a-zA-Z0-9_-]{6,40}$/.test(parsed.playerId) &&
        typeof parsed.playerTag === 'string' &&
        /^#[0-9]{6}$/.test(parsed.playerTag) &&
        typeof parsed.username === 'string' &&
        /^invitado_[0-9]{6}$/.test(parsed.username) &&
        typeof parsed.avatarValue === 'string' &&
        Boolean(ANIMAL_BY_ID[parsed.avatarValue])
      ) {
        return {
          playerId: parsed.playerId,
          playerTag: parsed.playerTag,
          username: parsed.username,
          avatarType: 'sprite',
          avatarValue: parsed.avatarValue,
        };
      }
    }
  } catch {
    // Ignore storage read errors and generate a fresh identity
  }

  const tagNum = String(Math.floor(100000 + Math.random() * 900000));
  const suffix = Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, 'a');
  const autoSprites = STARTER_PACK_IDS.filter((id) => Boolean(ANIMAL_BY_ID[id]));
  const pickedSprite =
    autoSprites[Number(tagNum) % Math.max(1, autoSprites.length)] ?? 'spider-man';

  const identity: GuestIdentity = {
    playerId: `guest_${tagNum}_${suffix}`,
    playerTag: `#${tagNum}`,
    username: `invitado_${tagNum}`,
    avatarType: 'sprite',
    avatarValue: pickedSprite,
  };

  try {
    localStorage.setItem(GUEST_IDENTITY_STORAGE_KEY, JSON.stringify(identity));
  } catch {
    // Ignore storage write errors
  }

  return identity;
}

function sanitizeLevelsForMatch(
  lineup: LineupSlot[],
  rawLevels: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const slot of lineup) {
    const lvl = rawLevels[slot.playerId];
    if (typeof lvl === 'number' && Number.isFinite(lvl)) {
      out[slot.playerId] = Math.max(1, Math.min(10, Math.floor(lvl)));
    } else {
      out[slot.playerId] = 1;
    }
  }
  return out;
}

function normalizeTag(rawTag: string): string {
  const digits = rawTag.replace(/[^0-9]/g, '').slice(0, 6).padEnd(6, '0');
  return `#${digits}`;
}

function normalizeUsername(rawName: string, isGuest: boolean, safeTag: string): string {
  if (isGuest) {
    return `invitado_${safeTag.slice(1)}`;
  }
  const cleaned = rawName
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 20);
  if (cleaned.length >= 3) return cleaned;
  return `hero_${safeTag.slice(1)}`.slice(0, 20);
}

function toStrictLineup(slots: LineupSlot[]): LineupSlot[] {
  return slots.slice(0, 5).map((s) => ({
    playerId: String(s.playerId),
    x: Number.isFinite(s.x) ? s.x : 0.3,
    y: Number.isFinite(s.y) ? s.y : 0.5,
  }));
}

export function buildPublicMatchProfile(params: {
  playerId: string;
  playerTag: string;
  username: string;
  avatarType: 'sprite' | 'custom';
  avatarValue: string;
  isGuest: boolean;
  lineup: LineupSlot[];
  unlockedIds: string[];
  characterLevels: Record<string, number>;
}): OnlinePlayerPublicProfile {
  const cleanLineup = toStrictLineup(sanitizeLineupSlots(params.lineup, params.unlockedIds));
  const safeTag = normalizeTag(params.playerTag);
  const safeUsername = normalizeUsername(params.username, params.isGuest, safeTag);
  const safeAvatarType: 'sprite' = 'sprite';
  const rankId = parseHeroRankAvatar(params.avatarValue);
  const safeAvatarValue =
    (rankId && ANIMAL_BY_ID[rankId]) || ANIMAL_BY_ID[params.avatarValue]
      ? params.avatarValue
      : 'spider-man';

  return {
    playerId: params.playerId,
    playerTag: safeTag,
    username: safeUsername,
    avatarType: safeAvatarType,
    avatarValue: safeAvatarValue.length > 0 ? safeAvatarValue : 'spider-man',
    isGuest: params.isGuest,
    lineup: cleanLineup,
    characterLevels: sanitizeLevelsForMatch(cleanLineup, params.characterLevels),
  };
}

function parsePublicProfile(raw: unknown): OnlinePlayerPublicProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.playerId !== 'string' ||
    typeof obj.playerTag !== 'string' ||
    typeof obj.username !== 'string' ||
    !Array.isArray(obj.lineup)
  ) {
    return null;
  }
  const lineup = obj.lineup
    .filter(
      (s): s is LineupSlot =>
        Boolean(s) &&
        typeof s === 'object' &&
        typeof (s as LineupSlot).playerId === 'string' &&
        typeof (s as LineupSlot).x === 'number' &&
        typeof (s as LineupSlot).y === 'number',
    )
    .slice(0, 5)
    .map((s) => ({
      playerId: s.playerId,
      x: s.x,
      y: s.y,
    }));
  if (lineup.length === 0) return null;

  const isGuest = Boolean(obj.isGuest);
  const safeTag = normalizeTag(obj.playerTag);
  const safeUsername = normalizeUsername(obj.username, isGuest, safeTag);
  const safeAvatarType: 'sprite' = 'sprite';
  const rawAvatar =
    typeof obj.avatarValue === 'string' && obj.avatarValue.length > 0
      ? obj.avatarValue.slice(0, 64)
      : 'spider-man';
  const parsedRankId = parseHeroRankAvatar(rawAvatar);
  const safeAvatarValue =
    (parsedRankId && ANIMAL_BY_ID[parsedRankId]) || ANIMAL_BY_ID[rawAvatar]
      ? rawAvatar
      : 'spider-man';

  const levels: Record<string, number> = {};
  if (obj.characterLevels && typeof obj.characterLevels === 'object') {
    for (const [k, v] of Object.entries(obj.characterLevels as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        levels[k] = Math.max(1, Math.min(10, Math.floor(v)));
      }
    }
  }
  return {
    playerId: obj.playerId,
    playerTag: safeTag,
    username: safeUsername,
    avatarType: safeAvatarType,
    avatarValue: safeAvatarValue,
    isGuest,
    lineup,
    characterLevels: levels,
  };
}

function readTimestampMs(value: unknown): number | null {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    try {
      const ms = (value as { toMillis: () => number }).toMillis();
      return Number.isFinite(ms) ? ms : null;
    } catch {
      return null;
    }
  }
  return null;
}

export interface MatchmakingController {
  cancel: () => Promise<void>;
}

interface QueueCandidate {
  id: string;
  updatedAtMs: number | null;
  createdAtMs: number;
}

/**
 * Enters the real-time Firestore matchmaking queue and pairs IMMEDIATELY
 * with the very first real human player detected searching.
 * Never spawns bots or simulated opponents.
 */
export function startOnlineMatchmaking(params: {
  localProfile: OnlinePlayerPublicProfile;
  onQueueCountChange?: (waitingOthers: number) => void;
  onMatched: (session: OnlineMatchSession) => void;
  onError: (message: string) => void;
}): MatchmakingController {
  const { localProfile, onQueueCountChange, onMatched, onError } = params;
  const myId = localProfile.playerId;
  const myDocRef = doc(db, 'onlineQueue', myId);

  let stopped = false;
  let matched = false;
  let pairingInFlight = false;
  let serverOffsetMs = 0;
  let serverOffsetKnown = false;
  let consecutivePermissionErrors = 0;

  let unsubSelf: (() => void) | null = null;
  let unsubPool: (() => void) | null = null;
  let heartbeatTimer: number | null = null;
  let retryPairTimer: number | null = null;
  let reversePairTimeout: number | null = null;
  let poolPollTimer: number | null = null;
  let latestCandidates: QueueCandidate[] = [];

  const getEstimatedServerNow = () => Date.now() + serverOffsetMs;

  const isCandidateFresh = (updatedAtMs: number | null): boolean => {
    // Never reject a candidate whose server timestamp hasn't resolved yet
    // or before our own server clock offset has been calibrated!
    if (!serverOffsetKnown || updatedAtMs === null) return true;
    return getEstimatedServerNow() - updatedAtMs <= QUEUE_STALE_MS;
  };

  const cleanupListeners = () => {
    if (unsubSelf) {
      unsubSelf();
      unsubSelf = null;
    }
    if (unsubPool) {
      unsubPool();
      unsubPool = null;
    }
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (retryPairTimer !== null) {
      window.clearInterval(retryPairTimer);
      retryPairTimer = null;
    }
    if (reversePairTimeout !== null) {
      window.clearTimeout(reversePairTimeout);
      reversePairTimeout = null;
    }
    if (poolPollTimer !== null) {
      window.clearInterval(poolPollTimer);
      poolPollTimer = null;
    }
  };

  const resolveMatchedSession = async (matchId: string, role: 'host' | 'guest') => {
    if (matched || stopped) return;
    matched = true;
    cleanupListeners();

    try {
      const snap = await getDoc(doc(db, 'onlineMatches', matchId));
      if (!snap.exists()) {
        matched = false;
        onError('La sala de partido desapareció antes de conectar. Intenta buscar de nuevo.');
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      const hostProf = parsePublicProfile(data.hostProfile);
      const guestProf = parsePublicProfile(data.guestProfile);
      if (!hostProf || !guestProf) {
        matched = false;
        onError('Datos del rival incompletos. Intenta buscar de nuevo.');
        return;
      }

      // Clean up our own matched queue ticket in background
      void deleteDoc(myDocRef).catch(() => {});

      const opponent = role === 'host' ? guestProf : hostProf;
      onMatched({
        matchId,
        role,
        localPlayer: localProfile,
        opponent,
      });
    } catch (err) {
      matched = false;
      console.error('Failed to resolve online match:', err);
      onError('Error de red al abrir la sala online. Intenta de nuevo.');
    }
  };

  const tryPairWithCandidate = async (candidateId: string) => {
    if (stopped || matched || pairingInFlight) return;
    pairingInFlight = true;
    const matchId = `match_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    const candRef = doc(db, 'onlineQueue', candidateId);
    const matchRef = doc(db, 'onlineMatches', matchId);

    try {
      const outcome = await runTransaction(db, async (tx) => {
        const [mySnap, candSnap] = await Promise.all([tx.get(myDocRef), tx.get(candRef)]);
        if (!mySnap.exists() || !candSnap.exists()) {
          return null;
        }
        const myData = mySnap.data() as Record<string, unknown>;
        const candData = candSnap.data() as Record<string, unknown>;
        if (myData.status !== 'waiting' || candData.status !== 'waiting') {
          return null;
        }

        const candServerUpdatedMs = readTimestampMs(candData.updatedAt);
        if (!isCandidateFresh(candServerUpdatedMs)) {
          return null;
        }

        const candProfile = parsePublicProfile(candData);
        if (!candProfile) return null;

        const nowTs = serverTimestamp();

        tx.set(matchRef, {
          matchId,
          status: 'signaling',
          hostId: myId,
          guestId: candidateId,
          hostProfile: localProfile,
          guestProfile: candProfile,
          offer: '',
          answer: '',
          hostIce: [],
          guestIce: [],
          hostSnapshot: '',
          guestInput: '',
          winnerSide: '',
          finalHostGoals: 0,
          finalGuestGoals: 0,
          forfeitBy: '',
          createdAt: nowTs,
          updatedAt: nowTs,
        });

        tx.update(myDocRef, {
          status: 'matched',
          matchId,
          matchedRole: 'host',
          updatedAt: nowTs,
        });

        tx.update(candRef, {
          status: 'matched',
          matchId,
          matchedRole: 'guest',
          updatedAt: nowTs,
        });

        return { matchId, opponent: candProfile };
      });

      consecutivePermissionErrors = 0;

      if (outcome && !stopped && !matched) {
        matched = true;
        cleanupListeners();
        void deleteDoc(myDocRef).catch(() => {});
        onMatched({
          matchId: outcome.matchId,
          role: 'host',
          localPlayer: localProfile,
          opponent: outcome.opponent,
        });
      }
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      console.warn('[OnlineMatchmaking] Pair transaction aborted/retrying:', code || err);
      if (code === 'permission-denied') {
        consecutivePermissionErrors += 1;
        if (consecutivePermissionErrors >= 2 && !stopped && !matched) {
          onError('Error de permisos al emparejar la sala. Pulsa REINTENTAR.');
        }
      }
    } finally {
      pairingInFlight = false;
    }
  };

  const attemptPairFromCandidates = (allowReverseOrder: boolean) => {
    if (stopped || matched || pairingInFlight) return;
    const fresh = latestCandidates.filter((c) => isCandidateFresh(c.updatedAtMs));
    if (fresh.length === 0) return;

    // Pair immediately with the first valid waiting player!
    // Use lexical order for instant 0ms contention-free pairing, and allow reverse order
    // after 900ms so pairing never stalls regardless of which device joined first.
    const preferred =
      fresh.find((c) => myId < c.id) ?? (allowReverseOrder ? fresh[0] : undefined);
    if (preferred) {
      void tryPairWithCandidate(preferred.id);
    } else if (reversePairTimeout === null) {
      reversePairTimeout = window.setTimeout(() => {
        reversePairTimeout = null;
        attemptPairFromCandidates(true);
      }, REVERSE_PAIR_DELAY_MS);
    }
  };

  const processPoolSnapshot = (snap: QuerySnapshot<DocumentData>) => {
    if (stopped || matched) return;
    const others: QueueCandidate[] = [];
    const serverNow = getEstimatedServerNow();

    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const updatedMs = readTimestampMs(d.updatedAt);

      if (docSnap.id === myId) {
        // Calibrate local-to-Firestore server clock offset from our own ticket!
        if (updatedMs !== null) {
          serverOffsetMs = updatedMs - Date.now();
          serverOffsetKnown = true;
        }
        return;
      }

      if (isCandidateFresh(updatedMs)) {
        const createdMs = readTimestampMs(d.createdAt) ?? updatedMs ?? serverNow;
        others.push({
          id: docSnap.id,
          updatedAtMs: updatedMs,
          createdAtMs: createdMs,
        });
      } else if (
        serverOffsetKnown &&
        updatedMs !== null &&
        serverNow - updatedMs > QUEUE_CLEANUP_STALE_MS
      ) {
        // Clean up clearly abandoned stale tickets (>2 minutes without server heartbeat)
        void deleteDoc(doc(db, 'onlineQueue', docSnap.id)).catch(() => {});
      }
    });

    // Oldest waiting player first for fair first-come, first-matched pairing
    others.sort((a, b) => a.createdAtMs - b.createdAtMs || a.id.localeCompare(b.id));

    latestCandidates = others;
    onQueueCountChange?.(others.length);
    attemptPairFromCandidates(false);
  };

  const bootQueue = async () => {
    try {
      // Remove any leftover ticket from an earlier aborted search so create is clean
      await deleteDoc(myDocRef).catch(() => {});
      if (stopped) return;

      const nowTs = serverTimestamp();
      await setDoc(myDocRef, {
        ...localProfile,
        status: 'waiting',
        matchId: '',
        matchedRole: '',
        heartbeatMs: Date.now(),
        createdAt: nowTs,
        updatedAt: nowTs,
      });
      if (stopped) {
        void deleteDoc(myDocRef).catch(() => {});
        return;
      }

      // 1. Listen to our own ticket for instant match notification & server-clock calibration
      unsubSelf = onSnapshot(
        myDocRef,
        (snap) => {
          if (stopped || matched || !snap.exists()) return;
          const data = snap.data() as Record<string, unknown>;
          const selfUpdatedMs = readTimestampMs(data.updatedAt);
          if (selfUpdatedMs !== null) {
            serverOffsetMs = selfUpdatedMs - Date.now();
            serverOffsetKnown = true;
          }
          if (
            data.status === 'matched' &&
            typeof data.matchId === 'string' &&
            data.matchId.length >= 8 &&
            (data.matchedRole === 'host' || data.matchedRole === 'guest')
          ) {
            void resolveMatchedSession(data.matchId, data.matchedRole);
          }
        },
        (err) => {
          console.error('Online self queue listener error:', err);
        },
      );

      // 2. Listen to waiting pool (strictly bounded query matching security rules)
      const q = query(
        collection(db, 'onlineQueue'),
        where('status', '==', 'waiting'),
        limit(15),
      );
      unsubPool = onSnapshot(
        q,
        (snap) => {
          processPoolSnapshot(snap);
        },
        (err) => {
          console.error('Online pool listener error:', err);
          onError('No se pudo conectar con la cola online. Comprueba tu conexión.');
        },
      );

      // 3. Keep heartbeat fresh every 10s so real opponents know we are online
      heartbeatTimer = window.setInterval(() => {
        if (stopped || matched) return;
        void updateDoc(myDocRef, {
          heartbeatMs: Date.now(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }, HEARTBEAT_INTERVAL_MS);

      // 4. Fast retry trigger every 1.5s to ensure immediate first-opponent pairing
      retryPairTimer = window.setInterval(() => {
        if (stopped || matched) return;
        attemptPairFromCandidates(true);
      }, RETRY_PAIR_INTERVAL_MS);

      // 5. Safety active poll every 2.5s in case mobile long-polling delays an onSnapshot push
      poolPollTimer = window.setInterval(() => {
        if (stopped || matched || pairingInFlight) return;
        void getDocs(q)
          .then((snap) => processPoolSnapshot(snap))
          .catch(() => {});
      }, POOL_POLL_INTERVAL_MS);
    } catch (err) {
      console.error('Error joining online queue:', err);
      onError('No se pudo entrar en la cola online. Inténtalo de nuevo.');
    }
  };

  void bootQueue();

  return {
    cancel: async () => {
      if (stopped) return;
      stopped = true;
      cleanupListeners();
      if (!matched) {
        await deleteDoc(myDocRef).catch(() => {});
      }
    },
  };
}

// ==================== LIVE ONLINE MATCH SYNC PROTOCOL ====================

export interface OnlineActionEvent {
  id: number;
  type: 'shoot' | 'tackle' | 'ability' | 'switch' | 'dive';
  dx?: number;
  dy?: number;
  power?: number;
  lob?: boolean;
}

export interface OnlineGuestInputPacket {
  seq: number;
  mx: number;
  my: number;
  sprint: boolean;
  actions: OnlineActionEvent[];
}

export interface OnlineSkaterNetState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  f: 1 | -1; // facing
  st: number; // stamina 0..100
  ab: number; // abilityCharge 0..100
  fl: number; // bitmask: 1=stun, 2=tackle, 4=dive, 8=ability, 16=shoot, 32=penalized, 64=frozen, 128=webbed, 256=shield
}

export interface OnlineWorldSnapshot {
  seq: number;
  clk: number; // clockSec
  h: 1 | 2; // half
  ps: 'left' | 'right'; // host side ('playerSide' on host)
  sh: number; // host score
  sg: number; // guest score
  ch: string; // host controlled skater id
  cg: string; // guest controlled skater id
  gf: number; // remaining goalFreezeMs
  ht: number; // remaining halftimeIntermissionMs
  sk: OnlineSkaterNetState[]; // 10 skaters in exact [host0..4, guest0..4] order
  pk: {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    ow: string | null; // ownerId
  };
  sp: {
    kind: 'goal_kick' | 'corner' | 'throw_in' | 'free_hit';
    team: 'player' | 'ai';
    takerId: string;
    waitLeftMs: number;
  } | null;
  bn: {
    title: string;
    subtitle: string;
    team: 'player' | 'ai';
  } | null;
  ev?: {
    id: number;
    sfx: 'goal' | 'pass' | 'shoot' | 'tackle' | 'whistle' | 'ability' | 'board';
    px?: number;
    py?: number;
    col?: string;
  };
}

export interface OnlineMatchFinishPayload {
  winnerSide: 'host' | 'guest' | 'draw';
  finalHostGoals: number;
  finalGuestGoals: number;
  forfeitBy: '' | 'host' | 'guest';
}

export type TransportMode = 'connecting' | 'webrtc' | 'ws' | 'firestore';

export interface OnlineMatchChannel {
  getTransportMode: () => TransportMode;
  isCongested: () => boolean;
  isLocalConnected: () => boolean;
  getEstimatedRttMs: () => number;
  sendWorldSnapshot: (snapshot: OnlineWorldSnapshot, priority?: boolean) => void;
  sendGuestInput: (input: OnlineGuestInputPacket, priority?: boolean) => void;
  sendForfeitImmediate: (payload: OnlineMatchFinishPayload) => void;
  notifyTabLeave: (payload: OnlineMatchFinishPayload) => void;
  commitMatchFinished: (payload: OnlineMatchFinishPayload) => Promise<void>;
  getLastPeerActivityMs: () => number;
  close: () => void;
}

// Compact MTU-friendly wire codecs (slashes JSON payload by ~65% to fit a single UDP packet!)
function encodeWorldSnapshotWire(snap: OnlineWorldSnapshot): string {
  const skCompact = snap.sk.map((s) => [
    Math.round(s.x),
    Math.round(s.y),
    Math.round(s.vx),
    Math.round(s.vy),
    s.f,
    Math.round(s.st),
    Math.round(s.ab),
    s.fl,
  ]);
  const pkCompact = [
    Math.round(snap.pk.x),
    Math.round(snap.pk.y),
    Math.round(snap.pk.z),
    Math.round(snap.pk.vx),
    Math.round(snap.pk.vy),
    Math.round(snap.pk.vz),
    snap.pk.ow ?? '',
  ];
  const wire: Record<string, unknown> = {
    v: 2,
    s: snap.seq,
    c: snap.clk,
    h: snap.h,
    p: snap.ps === 'left' ? 0 : 1,
    sh: snap.sh,
    sg: snap.sg,
    ch: snap.ch,
    cg: snap.cg,
    k: skCompact,
    q: pkCompact,
  };
  if (snap.gf > 0) wire.gf = snap.gf;
  if (snap.ht > 0) wire.ht = snap.ht;
  if (snap.sp) {
    wire.sp = [snap.sp.kind, snap.sp.team === 'player' ? 0 : 1, snap.sp.takerId, snap.sp.waitLeftMs];
  }
  if (snap.bn) {
    wire.bn = [snap.bn.title, snap.bn.subtitle, snap.bn.team === 'player' ? 0 : 1];
  }
  if (snap.ev) {
    wire.ev = [
      snap.ev.id,
      snap.ev.sfx,
      snap.ev.px !== undefined ? Math.round(snap.ev.px) : null,
      snap.ev.py !== undefined ? Math.round(snap.ev.py) : null,
      snap.ev.col ?? null,
    ];
  }
  return JSON.stringify(wire);
}

function decodeWorldSnapshotWire(parsed: Record<string, unknown>): OnlineWorldSnapshot | null {
  if (parsed.v === 2 && typeof parsed.s === 'number' && Array.isArray(parsed.k) && Array.isArray(parsed.q)) {
    const skArr = parsed.k as number[][];
    const pkArr = parsed.q as [number, number, number, number, number, number, string];
    const spRaw = Array.isArray(parsed.sp) ? (parsed.sp as [string, number, string, number]) : null;
    const bnRaw = Array.isArray(parsed.bn) ? (parsed.bn as [string, string, number]) : null;
    const evRaw = Array.isArray(parsed.ev)
      ? (parsed.ev as [number, string, number | null, number | null, string | null])
      : null;

    return {
      seq: parsed.s,
      clk: typeof parsed.c === 'number' ? parsed.c : 0,
      h: parsed.h === 2 ? 2 : 1,
      ps: parsed.p === 1 ? 'right' : 'left',
      sh: typeof parsed.sh === 'number' ? parsed.sh : 0,
      sg: typeof parsed.sg === 'number' ? parsed.sg : 0,
      ch: typeof parsed.ch === 'string' ? parsed.ch : '',
      cg: typeof parsed.cg === 'string' ? parsed.cg : '',
      gf: typeof parsed.gf === 'number' ? parsed.gf : 0,
      ht: typeof parsed.ht === 'number' ? parsed.ht : 0,
      sk: skArr.map((t) => ({
        x: t[0] ?? 0,
        y: t[1] ?? 0,
        vx: t[2] ?? 0,
        vy: t[3] ?? 0,
        f: t[4] === -1 ? -1 : 1,
        st: t[5] ?? 100,
        ab: t[6] ?? 0,
        fl: t[7] ?? 0,
      })),
      pk: {
        x: pkArr[0] ?? 0,
        y: pkArr[1] ?? 0,
        z: pkArr[2] ?? 0,
        vx: pkArr[3] ?? 0,
        vy: pkArr[4] ?? 0,
        vz: pkArr[5] ?? 0,
        ow: pkArr[6] ? String(pkArr[6]) : null,
      },
      sp: spRaw
        ? {
            kind: spRaw[0] as NonNullable<OnlineWorldSnapshot['sp']>['kind'],
            team: spRaw[1] === 1 ? 'ai' : 'player',
            takerId: spRaw[2],
            waitLeftMs: spRaw[3] ?? 0,
          }
        : null,
      bn: bnRaw
        ? {
            title: bnRaw[0],
            subtitle: bnRaw[1],
            team: bnRaw[2] === 1 ? 'ai' : 'player',
          }
        : null,
      ev: evRaw
        ? {
            id: evRaw[0],
            sfx: evRaw[1] as NonNullable<OnlineWorldSnapshot['ev']>['sfx'],
            px: evRaw[2] ?? undefined,
            py: evRaw[3] ?? undefined,
            col: evRaw[4] ?? undefined,
          }
        : undefined,
    };
  }
  if (typeof parsed.seq === 'number' && Array.isArray(parsed.sk)) {
    return parsed as unknown as OnlineWorldSnapshot;
  }
  return null;
}

function encodeGuestInputWire(input: OnlineGuestInputPacket): string {
  const wire: Record<string, unknown> = {
    v: 2,
    s: input.seq,
    x: Math.round(input.mx * 100),
    y: Math.round(input.my * 100),
    r: input.sprint ? 1 : 0,
  };
  if (input.actions.length > 0) {
    wire.a = input.actions.map((a) => [
      a.id,
      a.type,
      a.dx !== undefined ? Math.round(a.dx * 100) : null,
      a.dy !== undefined ? Math.round(a.dy * 100) : null,
      a.power !== undefined ? Math.round(a.power * 100) : null,
      a.lob ? 1 : 0,
    ]);
  }
  return JSON.stringify(wire);
}

function decodeGuestInputWire(parsed: Record<string, unknown>): OnlineGuestInputPacket | null {
  if (parsed.v === 2 && typeof parsed.s === 'number') {
    const rawActs = Array.isArray(parsed.a)
      ? (parsed.a as [number, string, number | null, number | null, number | null, number][])
      : [];
    return {
      seq: parsed.s,
      mx: typeof parsed.x === 'number' ? parsed.x / 100 : 0,
      my: typeof parsed.y === 'number' ? parsed.y / 100 : 0,
      sprint: parsed.r === 1,
      actions: rawActs.map((a) => ({
        id: a[0],
        type: a[1] as OnlineActionEvent['type'],
        dx: a[2] !== null && a[2] !== undefined ? a[2] / 100 : undefined,
        dy: a[3] !== null && a[3] !== undefined ? a[3] / 100 : undefined,
        power: a[4] !== null && a[4] !== undefined ? a[4] / 100 : undefined,
        lob: a[5] === 1,
      })),
    };
  }
  if (typeof parsed.seq === 'number') {
    return parsed as unknown as OnlineGuestInputPacket;
  }
  return null;
}

/**
 * Establishes a triple-tier ultra-low-latency channel between Host and Guest:
 *  1) WebRTC P2P DataChannel (direct UDP, ordered:false, maxRetransmits:0 — zero server hops)
 *  2) Dedicated WebSocket Match Relay (/ws/match on port 3000 — bypasses all mobile/CGNAT firewalls at 30-60Hz!)
 *  3) Firestore Fallback (only if both WebRTC and WebSocket are unavailable)
 * Includes live RTT ping/pong estimation, compact MTU-friendly packets, and congestion backpressure drops.
 */
export function createOnlineMatchChannel(params: {
  session: OnlineMatchSession;
  onWorldSnapshot?: (snap: OnlineWorldSnapshot) => void;
  onGuestInput?: (input: OnlineGuestInputPacket) => void;
  onMatchFinished?: (payload: OnlineMatchFinishPayload) => void;
  onPeerDisconnected?: (reason: 'leave' | 'disconnect') => void;
  onLocalDisconnected?: () => void;
  onTransportChange?: (mode: TransportMode) => void;
}): OnlineMatchChannel {
  const {
    session,
    onWorldSnapshot,
    onGuestInput,
    onMatchFinished,
    onPeerDisconnected,
    onLocalDisconnected,
    onTransportChange,
  } = params;
  const matchRef = doc(db, 'onlineMatches', session.matchId);
  const isHost = session.role === 'host';

  let closed = false;
  let transport: TransportMode = 'connecting';
  let pc: RTCPeerConnection | null = null;
  let dc: RTCDataChannel | null = null;
  let ws: WebSocket | null = null;
  let wsPeerReady = false;
  let wsEverOpened = false;
  let wsReconnectAttempts = 0;
  let wsReconnectTimer: number | null = null;
  let unsubMatch: (() => void) | null = null;
  let lastPeerActivityMs = Date.now();
  let estimatedRttMs = 65;
  let lastProcessedSnapSeq = -1;
  let lastProcessedInputSeq = -1;
  let finishReported = false;
  let localDisconnectReported = false;
  let localOfflineSinceMs: number | null =
    typeof navigator !== 'undefined' && navigator.onLine === false ? Date.now() : null;
  let remoteDescSet = false;
  let pendingRemoteIce: RTCIceCandidateInit[] = [];
  const addedRemoteIce = new Set<string>();
  const localIceBuffer: string[] = [];
  let iceFlushCount = 0;
  let iceFlushTimer: number | null = null;
  let fallbackTimer: number | null = null;
  let keepaliveTimer: number | null = null;
  let fsRetryTimer: number | null = null;
  let lastFsWriteMs = 0;
  let fsWriteInFlight = false;
  let pendingFsPayload: { field: 'hostSnapshot' | 'guestInput'; encoded: string; priority: boolean } | null = null;
  let lastFsGuestSig = '';

  const isWebRtcOpen = () => Boolean(dc && dc.readyState === 'open');
  const isWsOpen = () => Boolean(ws && ws.readyState === WebSocket.OPEN);
  const isNavigatorOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;

  const setTransport = (next: TransportMode) => {
    if (transport === next) return;
    transport = next;
    onTransportChange?.(next);
  };

  const recalcTransport = () => {
    if (closed) return;
    if (isWebRtcOpen()) {
      setTransport('webrtc');
    } else if (isWsOpen() && wsPeerReady) {
      setTransport('ws');
    } else if (transport === 'webrtc' || transport === 'ws') {
      setTransport(isWsOpen() ? 'ws' : 'firestore');
    }
  };

  const sendRawFast = (payload: string, maxBuf = 8192): boolean => {
    if (dc && dc.readyState === 'open') {
      if (dc.bufferedAmount > maxBuf) return true; // Drop cleanly on congestion
      try {
        dc.send(payload);
        return true;
      } catch {
        // Fall through to WebSocket
      }
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      if (ws.bufferedAmount > maxBuf) return true;
      try {
        ws.send(payload);
        return true;
      } catch {
        // Fall through to Firestore
      }
    }
    return false;
  };

  const handleIncomingJson = (raw: string, viaWs = false) => {
    if (closed || !raw) return;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;

      // WebSocket relay control messages
      if (viaWs && typeof parsed.t === 'string') {
        if (parsed.t === 'ready') {
          wsPeerReady = Boolean(parsed.peer);
          if (wsPeerReady) {
            lastPeerActivityMs = Date.now();
            recalcTransport();
          }
          return;
        }
        if (parsed.t === 'peer') {
          wsPeerReady = Boolean(parsed.ready);
          if (wsPeerReady) {
            lastPeerActivityMs = Date.now();
          }
          recalcTransport();
          return;
        }
        if (parsed.t === 'peer_left') {
          wsPeerReady = false;
          if (!finishReported) {
            const reason = parsed.reason === 'leave' ? 'leave' : 'disconnect';
            onPeerDisconnected?.(reason);
          }
          return;
        }
        if (parsed.t === 'pong') {
          return;
        }
      }

      // Instant peer forfeit / match finish signal over WebRTC or WebSocket (<50ms!)
      if (parsed.f === 1 && parsed.p && typeof parsed.p === 'object') {
        if (!finishReported) {
          finishReported = true;
          const p = parsed.p as Record<string, unknown>;
          const wsVal = p.winnerSide;
          const winnerSide: 'host' | 'guest' | 'draw' =
            wsVal === 'host' || wsVal === 'guest' || wsVal === 'draw' ? wsVal : 'draw';
          const fb = p.forfeitBy;
          const forfeitBy: '' | 'host' | 'guest' = fb === 'host' || fb === 'guest' ? fb : '';
          onMatchFinished?.({
            winnerSide,
            finalHostGoals: typeof p.finalHostGoals === 'number' ? p.finalHostGoals : 0,
            finalGuestGoals: typeof p.finalGuestGoals === 'number' ? p.finalGuestGoals : 0,
            forfeitBy,
          });
        }
        return;
      }

      lastPeerActivityMs = Date.now();
      if (viaWs && !wsPeerReady) {
        wsPeerReady = true;
        recalcTransport();
      }

      // Peer-to-peer RTT ping / pong (measures exact cross-region round-trip latency!)
      if (parsed.p === 1 && typeof parsed.ts === 'number') {
        sendRawFast(`{"p":2,"ts":${parsed.ts}}`, 24576);
        return;
      }
      if (parsed.p === 2 && typeof parsed.ts === 'number') {
        const sample = Math.max(8, Math.min(850, performance.now() - parsed.ts));
        estimatedRttMs = estimatedRttMs * 0.72 + sample * 0.28;
        return;
      }
      if (parsed.ka === 1) return;

      if (isHost) {
        const input = decodeGuestInputWire(parsed);
        if (input && input.seq > lastProcessedInputSeq) {
          lastProcessedInputSeq = input.seq;
          onGuestInput?.(input);
        }
      } else {
        const snap = decodeWorldSnapshotWire(parsed);
        if (snap && snap.seq > lastProcessedSnapSeq) {
          lastProcessedSnapSeq = snap.seq;
          onWorldSnapshot?.(snap);
        }
      }
    } catch {
      // Ignore malformed packet
    }
  };

  // ==================== TIER 2: DEDICATED WEBSOCKET MATCH RELAY (/ws/match) ====================
  const connectWebSocketRelay = () => {
    if (closed || typeof window === 'undefined' || typeof WebSocket === 'undefined') return;
    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/match?matchId=${encodeURIComponent(
        session.matchId,
      )}&role=${isHost ? 'host' : 'guest'}`;
      const sock = new WebSocket(url);
      ws = sock;

      sock.onopen = () => {
        if (closed || ws !== sock) {
          try {
            sock.close();
          } catch {
            // Ignore
          }
          return;
        }
        wsEverOpened = true;
        wsReconnectAttempts = 0;
        localOfflineSinceMs = null;
        // Immediately mark WS usable if WebRTC isn't open yet (zero 2.6s wait!)
        if (!isWebRtcOpen()) {
          setTransport('ws');
        }
        try {
          sock.send(`{"p":1,"ts":${Math.round(performance.now())}}`);
        } catch {
          // Ignore
        }
      };

      sock.onmessage = (ev) => {
        if (typeof ev.data === 'string') {
          handleIncomingJson(ev.data, true);
        }
      };

      const scheduleReconnect = () => {
        if (closed || ws !== sock) return;
        ws = null;
        wsPeerReady = false;
        recalcTransport();
        if (wsReconnectAttempts >= 6) return;
        const delayMs = Math.min(4000, 800 * Math.pow(1.6, wsReconnectAttempts));
        wsReconnectAttempts += 1;
        if (wsReconnectTimer !== null) window.clearTimeout(wsReconnectTimer);
        wsReconnectTimer = window.setTimeout(() => {
          wsReconnectTimer = null;
          connectWebSocketRelay();
        }, delayMs);
      };

      sock.onclose = scheduleReconnect;
      sock.onerror = () => {
        // onclose will handle cleanup/reconnect
      };
    } catch {
      // WebSocket not available on this host; WebRTC + Firestore remain active
    }
  };

  const flushLocalIce = async () => {
    if (closed || localIceBuffer.length === 0) return;
    const toWrite = localIceBuffer.slice(0, 38);
    try {
      await updateDoc(matchRef, {
        ...(isHost ? { hostIce: toWrite } : { guestIce: toWrite }),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore signaling race if match already finished
    }
  };

  const scheduleIceFlush = () => {
    if (iceFlushTimer !== null) return;
    // Ultra-fast initial ICE trickle (75ms) so WebRTC opens immediately across regions!
    const delayMs = iceFlushCount === 0 ? 75 : 150;
    iceFlushTimer = window.setTimeout(() => {
      iceFlushTimer = null;
      iceFlushCount += 1;
      void flushLocalIce();
    }, delayMs);
  };

  const attachDataChannel = (channel: RTCDataChannel) => {
    dc = channel;
    channel.bufferedAmountLowThreshold = 4096;
    channel.onopen = () => {
      if (closed) return;
      lastPeerActivityMs = Date.now();
      setTransport('webrtc');
      try {
        channel.send(`{"p":1,"ts":${Math.round(performance.now())}}`);
      } catch {
        // Ignore
      }
      void updateDoc(matchRef, {
        status: 'active',
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    };
    channel.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        handleIncomingJson(ev.data, false);
      }
    };
    channel.onclose = () => {
      if (!closed) {
        recalcTransport();
      }
    };
  };

  const initWebRTC = async () => {
    if (typeof RTCPeerConnection === 'undefined') {
      if (!isWsOpen()) setTransport('firestore');
      return;
    }

    try {
      pc = new RTCPeerConnection({
        iceServers: RTC_ICE_SERVERS,
        iceCandidatePoolSize: 6,
      });

      pc.onicecandidate = (ev) => {
        if (closed || !ev.candidate) return;
        const serialized = JSON.stringify(ev.candidate.toJSON());
        if (serialized.length <= 1000 && localIceBuffer.length < 38) {
          localIceBuffer.push(serialized);
          scheduleIceFlush();
        }
      };

      pc.onconnectionstatechange = () => {
        if (closed || !pc) return;
        if (pc.connectionState === 'connected' && dc && dc.readyState === 'open') {
          setTransport('webrtc');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          recalcTransport();
        }
      };

      if (isHost) {
        const channel = pc.createDataChannel('avengers-hockey', {
          ordered: false,
          maxRetransmits: 0,
        });
        attachDataChannel(channel);

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (closed) return;

        await updateDoc(matchRef, {
          offer: JSON.stringify(offer),
          status: 'active',
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      } else {
        pc.ondatachannel = (ev) => {
          attachDataChannel(ev.channel);
        };
      }
    } catch {
      recalcTransport();
    }
  };

  // Fallback timer: if neither WebRTC nor WebSocket opened in 2.2s, activate Firestore relay immediately
  fallbackTimer = window.setTimeout(() => {
    if (!closed && transport === 'connecting') {
      setTransport(isWsOpen() ? 'ws' : 'firestore');
    }
  }, 2200);

  const handleWindowOffline = () => {
    if (localOfflineSinceMs === null) {
      localOfflineSinceMs = Date.now();
    }
  };
  const handleWindowOnline = () => {
    localOfflineSinceMs = null;
    if (!closed && !isWsOpen()) {
      wsReconnectAttempts = 0;
      connectWebSocketRelay();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('offline', handleWindowOffline);
    window.addEventListener('online', handleWindowOnline);
  }

  // Active RTT ping + NAT/proxy keepalive + local disconnect watchdog every 1.2s
  keepaliveTimer = window.setInterval(() => {
    if (closed) return;
    const nowMs = Date.now();

    // Detect if OUR OWN internet dropped (offline or lost both WS + WebRTC after being connected)
    const localDown =
      !isNavigatorOnline() ||
      (wsEverOpened && !isWsOpen() && !isWebRtcOpen() && wsReconnectAttempts >= 2);
    if (localDown) {
      if (localOfflineSinceMs === null) {
        localOfflineSinceMs = nowMs;
      } else if (!finishReported && !localDisconnectReported && nowMs - localOfflineSinceMs >= 4500) {
        localDisconnectReported = true;
        onLocalDisconnected?.();
        return;
      }
    } else {
      localOfflineSinceMs = null;
    }

    const ts = Math.round(performance.now());
    if (isWebRtcOpen() || isWsOpen()) {
      sendRawFast(`{"p":1,"ts":${ts}}`, 12288);
    }
    // Keep idle WebSocket warm even while WebRTC is primary for 0ms instant failover
    if (isWebRtcOpen() && ws && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 1024) {
      try {
        ws.send(`{"t":"ping","ts":${ts}}`);
      } catch {
        // Ignore
      }
    }
  }, 1200);

  // Boot BOTH WebSocket Relay (instant NAT traversal!) and WebRTC P2P (direct UDP!) in parallel
  connectWebSocketRelay();
  void initWebRTC();

  // Listen to match room for WebRTC signaling, fallback sync payloads, and terminal finished state
  unsubMatch = onSnapshot(
    matchRef,
    async (snap) => {
      if (closed || !snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;

      if (data.status === 'finished' && !finishReported) {
        finishReported = true;
        const wsVal = data.winnerSide;
        const winnerSide: 'host' | 'guest' | 'draw' =
          wsVal === 'host' || wsVal === 'guest' || wsVal === 'draw' ? wsVal : 'draw';
        const fb = data.forfeitBy;
        const forfeitBy: '' | 'host' | 'guest' = fb === 'host' || fb === 'guest' ? fb : '';
        onMatchFinished?.({
          winnerSide,
          finalHostGoals: typeof data.finalHostGoals === 'number' ? data.finalHostGoals : 0,
          finalGuestGoals: typeof data.finalGuestGoals === 'number' ? data.finalGuestGoals : 0,
          forfeitBy,
        });
        return;
      }

      // Process WebRTC SDP signaling
      if (pc && !remoteDescSet) {
        if (isHost && typeof data.answer === 'string' && data.answer.length > 0) {
          try {
            const ans = JSON.parse(data.answer) as RTCSessionDescriptionInit;
            await pc.setRemoteDescription(new RTCSessionDescription(ans));
            remoteDescSet = true;
            for (const c of pendingRemoteIce) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            pendingRemoteIce = [];
          } catch {
            // Ignore duplicate/late SDP
          }
        } else if (!isHost && typeof data.offer === 'string' && data.offer.length > 0) {
          try {
            const off = JSON.parse(data.offer) as RTCSessionDescriptionInit;
            await pc.setRemoteDescription(new RTCSessionDescription(off));
            remoteDescSet = true;
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (!closed) {
              await updateDoc(matchRef, {
                answer: JSON.stringify(answer),
                status: 'active',
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            }
            for (const c of pendingRemoteIce) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            pendingRemoteIce = [];
          } catch {
            // Ignore duplicate/late SDP
          }
        }
      }

      // Process remote ICE candidates
      const remoteIceArr = isHost ? data.guestIce : data.hostIce;
      if (pc && Array.isArray(remoteIceArr)) {
        for (const item of remoteIceArr) {
          if (typeof item !== 'string' || addedRemoteIce.has(item)) continue;
          addedRemoteIce.add(item);
          try {
            const cand = JSON.parse(item) as RTCIceCandidateInit;
            if (remoteDescSet) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            } else {
              pendingRemoteIce.push(cand);
            }
          } catch {
            // Ignore malformed ICE
          }
        }
      }

      // Fallback Firestore sync payloads (ONLY used when neither WebRTC nor WS is active)
      if (transport === 'firestore' || transport === 'connecting') {
        const payloadStr = isHost ? data.guestInput : data.hostSnapshot;
        if (typeof payloadStr === 'string' && payloadStr.length > 0) {
          handleIncomingJson(payloadStr, false);
        }
      }
    },
    (err) => {
      console.error('Online match listener error:', err);
    },
  );

  const flushFirestoreFallback = (
    field: 'hostSnapshot' | 'guestInput',
    encoded: string,
    priority = false,
  ) => {
    if (closed || isWebRtcOpen() || isWsOpen()) return;
    const nowMs = Date.now();
    // Responsive fallback (~8-9Hz, or immediate on priority goals/shots/actions)
    const minGapMs = priority ? 55 : isHost ? 125 : 105;
    if (fsWriteInFlight || nowMs - lastFsWriteMs < minGapMs) {
      pendingFsPayload = {
        field,
        encoded,
        priority: priority || Boolean(pendingFsPayload?.priority),
      };
      if (!fsWriteInFlight && fsRetryTimer === null) {
        const waitMs = Math.max(25, minGapMs - (nowMs - lastFsWriteMs));
        fsRetryTimer = window.setTimeout(() => {
          fsRetryTimer = null;
          if (pendingFsPayload && !closed && !isWebRtcOpen() && !isWsOpen()) {
            const next = pendingFsPayload;
            pendingFsPayload = null;
            flushFirestoreFallback(next.field, next.encoded, next.priority);
          }
        }, waitMs);
      }
      return;
    }
    fsWriteInFlight = true;
    lastFsWriteMs = nowMs;
    pendingFsPayload = null;
    void updateDoc(matchRef, {
      [field]: encoded,
      updatedAt: serverTimestamp(),
    })
      .catch(() => {})
      .finally(() => {
        fsWriteInFlight = false;
        if (pendingFsPayload && !closed && !isWebRtcOpen() && !isWsOpen()) {
          const next = pendingFsPayload;
          pendingFsPayload = null;
          const waitMs = next.priority ? 30 : 45;
          if (fsRetryTimer !== null) window.clearTimeout(fsRetryTimer);
          fsRetryTimer = window.setTimeout(() => {
            fsRetryTimer = null;
            flushFirestoreFallback(next.field, next.encoded, next.priority);
          }, waitMs);
        }
      });
  };

  const sendCriticalControl = (payload: OnlineMatchFinishPayload) => {
    const encoded = JSON.stringify({ f: 1, p: payload });
    if (dc && dc.readyState === 'open') {
      try {
        dc.send(encoded);
      } catch {
        // Ignore
      }
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(encoded);
      } catch {
        // Ignore
      }
    }
  };

  return {
    getTransportMode: () => transport,

    getEstimatedRttMs: () => Math.round(estimatedRttMs),

    isLocalConnected: () =>
      isNavigatorOnline() && (isWebRtcOpen() || isWsOpen() || !wsEverOpened),

    isCongested: () => {
      if (dc && dc.readyState === 'open') {
        return dc.bufferedAmount > 6144;
      }
      if (ws && ws.readyState === WebSocket.OPEN) {
        return ws.bufferedAmount > 6144;
      }
      return fsWriteInFlight;
    },

    sendWorldSnapshot: (snapshot: OnlineWorldSnapshot, priority = false) => {
      if (closed || !isHost) return;
      const encoded = encodeWorldSnapshotWire(snapshot);
      const maxBuf = priority ? 24576 : 8192;
      if (sendRawFast(encoded, maxBuf)) return;
      if (encoded.length <= 11800) {
        flushFirestoreFallback('hostSnapshot', encoded, priority);
      }
    },

    sendGuestInput: (input: OnlineGuestInputPacket, priority = false) => {
      if (closed || isHost) return;
      const encoded = encodeGuestInputWire(input);
      const maxBuf = priority ? 24576 : 8192;
      if (sendRawFast(encoded, maxBuf)) return;
      // On Firestore fallback, skip writing identical unchanged input unless heartbeat > 750ms
      const sig = `${Math.round(input.mx * 20)},${Math.round(input.my * 20)},${input.sprint ? 1 : 0},${input.actions.length}`;
      const nowMs = Date.now();
      if (!priority && input.actions.length === 0 && sig === lastFsGuestSig && nowMs - lastFsWriteMs < 750) {
        return;
      }
      lastFsGuestSig = sig;
      if (encoded.length <= 3900) {
        flushFirestoreFallback('guestInput', encoded, priority || input.actions.length > 0);
      }
    },

    sendForfeitImmediate: (payload: OnlineMatchFinishPayload) => {
      sendCriticalControl(payload);
    },

    notifyTabLeave: (payload: OnlineMatchFinishPayload) => {
      if (finishReported) return;
      sendCriticalControl(payload);
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
          const body = JSON.stringify({ matchId: session.matchId, role: session.role });
          navigator.sendBeacon('/api/online/leave', new Blob([body], { type: 'text/plain' }));
        }
      } catch {
        // Ignore beacon error
      }
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.close(4001, 'player_left');
        } catch {
          // Ignore
        }
      }
      // Best-effort Firestore terminal commit (may complete during pagehide)
      void updateDoc(matchRef, {
        status: 'finished',
        winnerSide: payload.winnerSide,
        finalHostGoals: Math.max(0, Math.min(99, Math.floor(payload.finalHostGoals))),
        finalGuestGoals: Math.max(0, Math.min(99, Math.floor(payload.finalGuestGoals))),
        forfeitBy: payload.forfeitBy,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    },

    commitMatchFinished: async (payload: OnlineMatchFinishPayload) => {
      if (finishReported) return;
      finishReported = true;
      sendCriticalControl(payload);
      try {
        await updateDoc(matchRef, {
          status: 'finished',
          winnerSide: payload.winnerSide,
          finalHostGoals: Math.max(0, Math.min(99, Math.floor(payload.finalHostGoals))),
          finalGuestGoals: Math.max(0, Math.min(99, Math.floor(payload.finalGuestGoals))),
          forfeitBy: payload.forfeitBy,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Already committed by opponent
      }
    },

    getLastPeerActivityMs: () => lastPeerActivityMs,

    close: () => {
      if (closed) return;
      closed = true;
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', handleWindowOffline);
        window.removeEventListener('online', handleWindowOnline);
      }
      if (iceFlushTimer !== null) {
        window.clearTimeout(iceFlushTimer);
        iceFlushTimer = null;
      }
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (keepaliveTimer !== null) {
        window.clearInterval(keepaliveTimer);
        keepaliveTimer = null;
      }
      if (wsReconnectTimer !== null) {
        window.clearTimeout(wsReconnectTimer);
        wsReconnectTimer = null;
      }
      if (fsRetryTimer !== null) {
        window.clearTimeout(fsRetryTimer);
        fsRetryTimer = null;
      }
      if (unsubMatch) {
        unsubMatch();
        unsubMatch = null;
      }
      if (ws) {
        try {
          ws.close(1000, 'match_end');
        } catch {
          // Ignore
        }
        ws = null;
      }
      if (dc) {
        try {
          dc.close();
        } catch {
          // Ignore
        }
        dc = null;
      }
      if (pc) {
        try {
          pc.close();
        } catch {
          // Ignore
        }
        pc = null;
      }
    },
  };
}

// ==================== ABANDONED ONLINE MATCH TRACKING & PENALTY SETTLEMENT ====================
// Ensures closing the tab, refreshing, or losing internet mid-match still deducts trophies like a normal defeat!

const PENDING_ONLINE_KEY_PREFIX = 'avengers_hockey_pending_online_v1_';
const SETTLED_ONLINE_KEY_PREFIX = 'avengers_hockey_settled_online_v1_';

export interface PendingOnlineMatchRecord {
  matchId: string;
  role: 'host' | 'guest';
  squadIds: string[];
  opponentName: string;
  opponentTag: string;
  startedAt: number;
}

export function savePendingOnlineMatch(accountKey: string, record: PendingOnlineMatchRecord): void {
  try {
    localStorage.setItem(`${PENDING_ONLINE_KEY_PREFIX}${accountKey}`, JSON.stringify(record));
  } catch {
    // Ignore storage errors
  }
}

export function loadPendingOnlineMatch(accountKey: string): PendingOnlineMatchRecord | null {
  try {
    const raw = localStorage.getItem(`${PENDING_ONLINE_KEY_PREFIX}${accountKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingOnlineMatchRecord>;
    if (
      typeof parsed.matchId === 'string' &&
      parsed.matchId.length >= 8 &&
      (parsed.role === 'host' || parsed.role === 'guest') &&
      Array.isArray(parsed.squadIds)
    ) {
      return {
        matchId: parsed.matchId,
        role: parsed.role,
        squadIds: parsed.squadIds.filter((id): id is string => typeof id === 'string'),
        opponentName: typeof parsed.opponentName === 'string' ? parsed.opponentName : 'rival',
        opponentTag: typeof parsed.opponentTag === 'string' ? parsed.opponentTag : '',
        startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : Date.now(),
      };
    }
  } catch {
    // Ignore parse errors
  }
  return null;
}

export function clearPendingOnlineMatch(accountKey: string): void {
  try {
    localStorage.removeItem(`${PENDING_ONLINE_KEY_PREFIX}${accountKey}`);
  } catch {
    // Ignore storage errors
  }
}

export function hasSettledOnlineMatch(accountKey: string, matchId: string): boolean {
  if (!matchId) return false;
  try {
    const raw = localStorage.getItem(`${SETTLED_ONLINE_KEY_PREFIX}${accountKey}`);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.includes(matchId);
  } catch {
    return false;
  }
}

export function markOnlineMatchSettled(accountKey: string, matchId: string): void {
  if (!matchId) return;
  try {
    const key = `${SETTLED_ONLINE_KEY_PREFIX}${accountKey}`;
    const raw = localStorage.getItem(key);
    const prev: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.isArray(prev)
      ? Array.from(new Set([...prev.filter((s) => typeof s === 'string'), matchId])).slice(-30)
      : [matchId];
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Inspects Firestore for an abandoned online match when the player returns after closing/refreshing/disconnecting.
 * If the rival had not already forfeited first, commits our forfeit to Firestore and returns 'loss'.
 */
export async function fetchAndSettleAbandonedOnlineMatch(
  matchId: string,
  myRole: 'host' | 'guest',
): Promise<'win' | 'loss'> {
  const oppRole: 'host' | 'guest' = myRole === 'host' ? 'guest' : 'host';
  const matchRef = doc(db, 'onlineMatches', matchId);
  try {
    const snap = await getDoc(matchRef);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      if (data.status === 'finished') {
        if (data.winnerSide === myRole) {
          return 'win';
        }
        return 'loss';
      }
      // Match was still active when we left -> commit our forfeit so the rival gets their win immediately
      await updateDoc(matchRef, {
        status: 'finished',
        winnerSide: oppRole,
        finalHostGoals: 0,
        finalGuestGoals: 0,
        forfeitBy: myRole,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch {
    // Even if offline or doc unreachable, leaving mid-match counts as a defeat
  }
  return 'loss';
}
