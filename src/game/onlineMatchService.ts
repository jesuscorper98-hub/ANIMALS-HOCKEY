import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ANIMAL_BY_ID, STARTER_PACK_IDS } from '../data/animals';
import { db } from '../firebase';
import { sanitizeLineupSlots } from './userAccountService';
import type {
  GuestIdentity,
  LineupSlot,
  OnlineMatchSession,
  OnlinePlayerPublicProfile,
} from '../types/game';

const GUEST_IDENTITY_STORAGE_KEY = 'avengers_hockey_guest_identity_v1';
const QUEUE_STALE_MS = 35_000;
const HEARTBEAT_INTERVAL_MS = 10_000;

const RTC_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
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
  const cleanLineup = sanitizeLineupSlots(params.lineup, params.unlockedIds);
  const safeAvatarType: 'sprite' | 'custom' = params.isGuest ? 'sprite' : params.avatarType;
  const safeAvatarValue =
    safeAvatarType === 'sprite'
      ? ANIMAL_BY_ID[params.avatarValue]
        ? params.avatarValue
        : 'spider-man'
      : params.avatarValue.slice(0, 44900);

  return {
    playerId: params.playerId,
    playerTag: params.playerTag,
    username: params.username,
    avatarType: safeAvatarType,
    avatarValue: safeAvatarValue,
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
    .slice(0, 5);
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
    playerTag: obj.playerTag,
    username: obj.username,
    avatarType: obj.avatarType === 'custom' ? 'custom' : 'sprite',
    avatarValue:
      typeof obj.avatarValue === 'string' && obj.avatarValue.length > 0
        ? obj.avatarValue
        : 'spider-man',
    isGuest: Boolean(obj.isGuest),
    lineup,
    characterLevels: levels,
  };
}

export interface MatchmakingController {
  cancel: () => Promise<void>;
}

/**
 * Enters the real-time Firestore matchmaking queue and waits ONLY for another real human player.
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
  let unsubSelf: (() => void) | null = null;
  let unsubPool: (() => void) | null = null;
  let heartbeatTimer: number | null = null;
  let retryPairTimer: number | null = null;
  let latestCandidates: Array<{ id: string; heartbeatMs: number }> = [];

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
        const candHb = typeof candData.heartbeatMs === 'number' ? candData.heartbeatMs : 0;
        if (Date.now() - candHb > QUEUE_STALE_MS) {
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
    } catch {
      // Contention with the other player claiming us first — Listener A will receive the match!
    } finally {
      pairingInFlight = false;
    }
  };

  const attemptPairFromCandidates = (allowReverseOrder: boolean) => {
    if (stopped || matched || pairingInFlight) return;
    const nowMs = Date.now();
    const fresh = latestCandidates.filter((c) => nowMs - c.heartbeatMs <= QUEUE_STALE_MS);
    if (fresh.length === 0) return;

    // Prefer deterministic lexical tie-breaker first so both clients don't race;
    // after 3 seconds allow reverse order in case the other client had a hiccup.
    const preferred =
      fresh.find((c) => myId < c.id) ?? (allowReverseOrder ? fresh[0] : undefined);
    if (preferred) {
      void tryPairWithCandidate(preferred.id);
    }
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

      // 1. Listen to our own ticket for instant match notification
      unsubSelf = onSnapshot(
        myDocRef,
        (snap) => {
          if (stopped || matched || !snap.exists()) return;
          const data = snap.data() as Record<string, unknown>;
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
          if (stopped || matched) return;
          const nowMs = Date.now();
          const others: Array<{ id: string; heartbeatMs: number }> = [];
          snap.forEach((docSnap) => {
            if (docSnap.id === myId) return;
            const d = docSnap.data() as Record<string, unknown>;
            const hb = typeof d.heartbeatMs === 'number' ? d.heartbeatMs : 0;
            if (nowMs - hb <= QUEUE_STALE_MS) {
              others.push({ id: docSnap.id, heartbeatMs: hb });
            } else if (nowMs - hb > 50_000) {
              // Clean up abandoned stale tickets (>50s old)
              void deleteDoc(doc(db, 'onlineQueue', docSnap.id)).catch(() => {});
            }
          });
          latestCandidates = others;
          onQueueCountChange?.(others.length);
          attemptPairFromCandidates(false);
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

      // 4. Fallback pair trigger every 3s if tie-breaker peer didn't initiate
      retryPairTimer = window.setInterval(() => {
        if (stopped || matched) return;
        attemptPairFromCandidates(true);
      }, 3000);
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

export type TransportMode = 'connecting' | 'webrtc' | 'firestore';

export interface OnlineMatchChannel {
  getTransportMode: () => TransportMode;
  sendWorldSnapshot: (snapshot: OnlineWorldSnapshot) => void;
  sendGuestInput: (input: OnlineGuestInputPacket) => void;
  commitMatchFinished: (payload: OnlineMatchFinishPayload) => Promise<void>;
  getLastPeerActivityMs: () => number;
  close: () => void;
}

/**
 * Establishes a low-latency WebRTC DataChannel (via Firestore signaling) between Host and Guest,
 * with automatic seamless fallback to throttled Firestore doc sync if strict NAT blocks P2P!
 */
export function createOnlineMatchChannel(params: {
  session: OnlineMatchSession;
  onWorldSnapshot?: (snap: OnlineWorldSnapshot) => void;
  onGuestInput?: (input: OnlineGuestInputPacket) => void;
  onMatchFinished?: (payload: OnlineMatchFinishPayload) => void;
  onTransportChange?: (mode: TransportMode) => void;
}): OnlineMatchChannel {
  const { session, onWorldSnapshot, onGuestInput, onMatchFinished, onTransportChange } = params;
  const matchRef = doc(db, 'onlineMatches', session.matchId);
  const isHost = session.role === 'host';

  let closed = false;
  let transport: TransportMode = 'connecting';
  let pc: RTCPeerConnection | null = null;
  let dc: RTCDataChannel | null = null;
  let unsubMatch: (() => void) | null = null;
  let lastPeerActivityMs = Date.now();
  let lastProcessedSnapSeq = -1;
  let lastProcessedInputSeq = -1;
  let finishReported = false;
  let remoteDescSet = false;
  let pendingRemoteIce: RTCIceCandidateInit[] = [];
  const addedRemoteIce = new Set<string>();
  const localIceBuffer: string[] = [];
  let iceFlushTimer: number | null = null;
  let fallbackTimer: number | null = null;
  let lastFsWriteMs = 0;
  let fsWriteInFlight = false;
  let pendingFsPayload: string | null = null;

  const setTransport = (next: TransportMode) => {
    if (transport === next) return;
    transport = next;
    onTransportChange?.(next);
  };

  const handleIncomingJson = (raw: string) => {
    if (closed || !raw) return;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      lastPeerActivityMs = Date.now();
      if (isHost) {
        const input = parsed as unknown as OnlineGuestInputPacket;
        if (typeof input.seq === 'number' && input.seq > lastProcessedInputSeq) {
          lastProcessedInputSeq = input.seq;
          onGuestInput?.(input);
        }
      } else {
        const snap = parsed as unknown as OnlineWorldSnapshot;
        if (typeof snap.seq === 'number' && snap.seq > lastProcessedSnapSeq) {
          lastProcessedSnapSeq = snap.seq;
          onWorldSnapshot?.(snap);
        }
      }
    } catch {
      // Ignore malformed packet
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
    iceFlushTimer = window.setTimeout(() => {
      iceFlushTimer = null;
      void flushLocalIce();
    }, 350);
  };

  const attachDataChannel = (channel: RTCDataChannel) => {
    dc = channel;
    channel.onopen = () => {
      if (closed) return;
      lastPeerActivityMs = Date.now();
      setTransport('webrtc');
      void updateDoc(matchRef, {
        status: 'active',
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    };
    channel.onmessage = (ev) => {
      if (typeof ev.data === 'string') {
        handleIncomingJson(ev.data);
      }
    };
    channel.onclose = () => {
      if (!closed && transport === 'webrtc') {
        setTransport('firestore');
      }
    };
  };

  const initWebRTC = async () => {
    if (typeof RTCPeerConnection === 'undefined') {
      setTransport('firestore');
      return;
    }

    try {
      pc = new RTCPeerConnection({ iceServers: RTC_ICE_SERVERS });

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
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          if (transport !== 'firestore') setTransport('firestore');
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
      setTransport('firestore');
    }
  };

  // Fallback timer: if WebRTC hasn't opened in 3.2s, activate Firestore relay immediately
  // so gameplay is live right away (and still upgrades to WebRTC if it opens later!).
  fallbackTimer = window.setTimeout(() => {
    if (!closed && transport === 'connecting') {
      setTransport('firestore');
    }
  }, 3200);

  void initWebRTC();

  // Listen to match room for WebRTC signaling, fallback sync payloads, and terminal finished state
  unsubMatch = onSnapshot(
    matchRef,
    async (snap) => {
      if (closed || !snap.exists()) return;
      const data = snap.data() as Record<string, unknown>;

      if (data.status === 'finished' && !finishReported) {
        finishReported = true;
        const ws = data.winnerSide;
        const winnerSide: 'host' | 'guest' | 'draw' =
          ws === 'host' || ws === 'guest' || ws === 'draw' ? ws : 'draw';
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

      // Fallback Firestore sync payloads (used only while WebRTC channel is not open)
      if (transport !== 'webrtc') {
        const payloadStr = isHost ? data.guestInput : data.hostSnapshot;
        if (typeof payloadStr === 'string' && payloadStr.length > 0) {
          handleIncomingJson(payloadStr);
        }
      }
    },
    (err) => {
      console.error('Online match listener error:', err);
    },
  );

  const flushFirestoreFallback = (field: 'hostSnapshot' | 'guestInput', encoded: string) => {
    if (closed || transport === 'webrtc') return;
    const nowMs = Date.now();
    const minGapMs = isHost ? 210 : 170; // ~5Hz fallback rate to protect Firestore quota
    if (fsWriteInFlight || nowMs - lastFsWriteMs < minGapMs) {
      pendingFsPayload = encoded;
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
        if (pendingFsPayload && !closed && transport !== 'webrtc') {
          const next = pendingFsPayload;
          pendingFsPayload = null;
          window.setTimeout(() => flushFirestoreFallback(field, next), 120);
        }
      });
  };

  return {
    getTransportMode: () => transport,

    sendWorldSnapshot: (snapshot: OnlineWorldSnapshot) => {
      if (closed || !isHost) return;
      const encoded = JSON.stringify(snapshot);
      if (dc && dc.readyState === 'open') {
        try {
          dc.send(encoded);
          return;
        } catch {
          // Fall through to Firestore fallback
        }
      }
      if (encoded.length <= 11800) {
        flushFirestoreFallback('hostSnapshot', encoded);
      }
    },

    sendGuestInput: (input: OnlineGuestInputPacket) => {
      if (closed || isHost) return;
      const encoded = JSON.stringify(input);
      if (dc && dc.readyState === 'open') {
        try {
          dc.send(encoded);
          return;
        } catch {
          // Fall through to Firestore fallback
        }
      }
      if (encoded.length <= 3900) {
        flushFirestoreFallback('guestInput', encoded);
      }
    },

    commitMatchFinished: async (payload: OnlineMatchFinishPayload) => {
      if (finishReported) return;
      finishReported = true;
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
      if (iceFlushTimer !== null) {
        window.clearTimeout(iceFlushTimer);
        iceFlushTimer = null;
      }
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      if (unsubMatch) {
        unsubMatch();
        unsubMatch = null;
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
