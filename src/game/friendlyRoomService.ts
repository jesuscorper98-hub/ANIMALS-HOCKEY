import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ANIMAL_BY_ID } from '../data/animals';
import { db } from '../firebase';
import { parseHeroRankAvatar } from './trophies';
import type {
  FriendlyRoomDoc,
  LineupSlot,
  OnlinePlayerPublicProfile,
} from '../types/game';

const ROOM_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/;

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

function parseRoomPublicProfile(raw: unknown): OnlinePlayerPublicProfile | null {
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

  const lineup: LineupSlot[] = obj.lineup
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
    avatarType: 'sprite',
    avatarValue: safeAvatarValue,
    isGuest,
    lineup,
    characterLevels: levels,
  };
}

function parseFriendlyRoomDoc(
  roomId: string,
  data: Record<string, unknown>,
): FriendlyRoomDoc | null {
  const hostProfile = parseRoomPublicProfile(data.hostProfile);
  if (!hostProfile || typeof data.hostUid !== 'string') return null;

  const guestId = typeof data.guestId === 'string' ? data.guestId : '';
  const guestProfile = guestId ? parseRoomPublicProfile(data.guestProfile) : null;
  const rawStatus = data.status;
  const status: FriendlyRoomDoc['status'] =
    rawStatus === 'starting' || rawStatus === 'closed' ? rawStatus : 'waiting';

  return {
    roomId: typeof data.roomId === 'string' ? data.roomId : roomId,
    status,
    hostUid: data.hostUid,
    hostProfile,
    hostReady: Boolean(data.hostReady),
    invitedUid: typeof data.invitedUid === 'string' ? data.invitedUid : '',
    invitedUsername: typeof data.invitedUsername === 'string' ? data.invitedUsername : '',
    guestId,
    guestProfile,
    guestReady: Boolean(data.guestReady),
    matchId: typeof data.matchId === 'string' ? data.matchId : '',
    createdAtMs: readTimestampMs(data.createdAt),
    updatedAtMs: readTimestampMs(data.updatedAt),
  };
}

export function buildFriendlyRoomShareUrl(roomId: string): string {
  if (typeof window === 'undefined') return `?sala=${encodeURIComponent(roomId)}`;
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('sala', roomId);
  return url.toString();
}

export function parseFriendlyRoomIdFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('sala')?.trim() ?? '';
    return ROOM_ID_RE.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function clearFriendlyRoomIdFromUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('sala')) return;
    url.searchParams.delete('sala');
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    window.history.replaceState({}, '', nextUrl);
  } catch {
    // Ignore history API restrictions in sandboxed environments
  }
}

export async function createFriendlyRoom(params: {
  hostProfile: OnlinePlayerPublicProfile;
  invitedFriend?: { uid: string; username: string } | null;
}): Promise<{ roomId: string; shareUrl: string }> {
  const { hostProfile, invitedFriend } = params;
  const randomSuffix = Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, 'x');
  const roomId = `fr_${Date.now().toString(36)}_${randomSuffix}`;
  const roomRef = doc(db, 'friendlyRooms', roomId);
  const nowTs = serverTimestamp();

  await setDoc(roomRef, {
    roomId,
    status: 'waiting',
    hostUid: hostProfile.playerId,
    hostProfile,
    hostReady: false,
    invitedUid: invitedFriend?.uid ?? '',
    invitedUsername: (invitedFriend?.username ?? '').slice(0, 20),
    guestId: '',
    guestProfile: null,
    guestReady: false,
    matchId: '',
    createdAt: nowTs,
    updatedAt: nowTs,
  });

  return {
    roomId,
    shareUrl: buildFriendlyRoomShareUrl(roomId),
  };
}

export type JoinFriendlyRoomResult =
  | { ok: true; role: 'host' | 'guest'; room: FriendlyRoomDoc }
  | { ok: false; error: string };

export async function joinFriendlyRoom(params: {
  roomId: string;
  localProfile: OnlinePlayerPublicProfile;
}): Promise<JoinFriendlyRoomResult> {
  const { roomId, localProfile } = params;
  if (!ROOM_ID_RE.test(roomId)) {
    return { ok: false, error: 'El enlace de la sala amistosa no es válido.' };
  }

  const roomRef = doc(db, 'friendlyRooms', roomId);
  return runTransaction(db, async (tx): Promise<JoinFriendlyRoomResult> => {
    const snap = await tx.get(roomRef);
    if (!snap.exists()) {
      return { ok: false, error: 'Esta sala amistosa no existe o ya expiró.' };
    }

    const parsed = parseFriendlyRoomDoc(roomId, snap.data() as Record<string, unknown>);
    if (!parsed) {
      return { ok: false, error: 'Los datos de la sala están incompletos.' };
    }

    if (parsed.status === 'closed') {
      return { ok: false, error: 'El anfitrión ya cerró esta sala amistosa.' };
    }

    if (parsed.hostUid === localProfile.playerId) {
      return { ok: true, role: 'host', room: parsed };
    }

    if (parsed.guestId === localProfile.playerId) {
      return { ok: true, role: 'guest', room: parsed };
    }

    if (parsed.status !== 'waiting') {
      return { ok: false, error: 'El partido de esta sala ya ha comenzado.' };
    }

    if (parsed.guestId !== '') {
      return { ok: false, error: 'La sala ya está completa (2/2 jugadores).' };
    }

    tx.update(roomRef, {
      guestId: localProfile.playerId,
      guestProfile: localProfile,
      guestReady: false,
      updatedAt: serverTimestamp(),
    });

    return {
      ok: true,
      role: 'guest',
      room: {
        ...parsed,
        guestId: localProfile.playerId,
        guestProfile: localProfile,
        guestReady: false,
      },
    };
  });
}

export function subscribeFriendlyRoom(
  roomId: string,
  callbacks: {
    onRoom: (room: FriendlyRoomDoc) => void;
    onClosedOrMissing: (reason: string) => void;
  },
): () => void {
  const roomRef = doc(db, 'friendlyRooms', roomId);
  return onSnapshot(
    roomRef,
    (snap) => {
      if (!snap.exists()) {
        callbacks.onClosedOrMissing('La sala amistosa ya no está disponible.');
        return;
      }
      const parsed = parseFriendlyRoomDoc(roomId, snap.data() as Record<string, unknown>);
      if (!parsed) {
        callbacks.onClosedOrMissing('No se pudo leer la sala amistosa.');
        return;
      }
      callbacks.onRoom(parsed);
    },
    (err) => {
      console.error('Friendly room listener error:', err);
      callbacks.onClosedOrMissing('Se perdió la conexión con la sala amistosa.');
    },
  );
}

export function subscribeIncomingFriendlyInvites(
  myUid: string,
  onInvites: (rooms: FriendlyRoomDoc[]) => void,
): () => void {
  const q = query(
    collection(db, 'friendlyRooms'),
    where('invitedUid', '==', myUid),
    where('status', '==', 'waiting'),
    limit(5),
  );

  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const rooms: FriendlyRoomDoc[] = [];
      snap.forEach((docSnap) => {
        const parsed = parseFriendlyRoomDoc(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
        );
        if (!parsed) return;
        if (parsed.hostUid === myUid) return;
        // Skip if someone else already filled the room
        if (parsed.guestId && parsed.guestId !== myUid) return;
        // Ignore very old abandoned invitations (> 30 min) when timestamps are comparable
        if (parsed.updatedAtMs && nowMs - parsed.updatedAtMs > 30 * 60 * 1000) return;
        rooms.push(parsed);
      });
      rooms.sort((a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0));
      onInvites(rooms);
    },
    (err) => {
      console.warn('Incoming friendly invites listener error:', err);
    },
  );
}

export async function updateFriendlyRoomPlayer(params: {
  roomId: string;
  role: 'host' | 'guest';
  profile: OnlinePlayerPublicProfile;
  ready: boolean;
}): Promise<void> {
  const { roomId, role, profile, ready } = params;
  const roomRef = doc(db, 'friendlyRooms', roomId);
  if (role === 'host') {
    await updateDoc(roomRef, {
      hostProfile: profile,
      hostReady: ready,
      updatedAt: serverTimestamp(),
    });
  } else {
    await updateDoc(roomRef, {
      guestProfile: profile,
      guestReady: ready,
      updatedAt: serverTimestamp(),
    });
  }
}

export async function inviteFriendToFriendlyRoom(params: {
  roomId: string;
  friendUid: string;
  friendUsername: string;
}): Promise<void> {
  const roomRef = doc(db, 'friendlyRooms', params.roomId);
  await updateDoc(roomRef, {
    invitedUid: params.friendUid,
    invitedUsername: params.friendUsername.slice(0, 20),
    updatedAt: serverTimestamp(),
  });
}

export async function leaveOrCloseFriendlyRoom(params: {
  roomId: string;
  role: 'host' | 'guest';
}): Promise<void> {
  const roomRef = doc(db, 'friendlyRooms', params.roomId);
  if (params.role === 'host') {
    await updateDoc(roomRef, {
      status: 'closed',
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } else {
    await updateDoc(roomRef, {
      status: 'waiting',
      matchId: '',
      guestId: '',
      guestProfile: null,
      guestReady: false,
      hostReady: false,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }
}

export async function launchFriendlyMatchFromRoom(
  room: FriendlyRoomDoc,
): Promise<string> {
  if (!room.guestId || !room.guestProfile) {
    throw new Error('Falta el rival en la sala.');
  }
  const randomSuffix = Math.random().toString(36).slice(2, 9).replace(/[^a-z0-9]/g, 'x');
  const matchId = `fmatch_${Date.now().toString(36)}_${randomSuffix}`;
  const nowTs = serverTimestamp();

  const batch = writeBatch(db);
  batch.set(doc(db, 'onlineMatches', matchId), {
    matchId,
    status: 'signaling',
    hostId: room.hostUid,
    guestId: room.guestId,
    hostProfile: room.hostProfile,
    guestProfile: room.guestProfile,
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

  batch.update(doc(db, 'friendlyRooms', room.roomId), {
    status: 'starting',
    matchId,
    updatedAt: nowTs,
  });

  await batch.commit();
  return matchId;
}

export async function resetFriendlyRoomForRematch(roomId: string): Promise<void> {
  const roomRef = doc(db, 'friendlyRooms', roomId);
  await updateDoc(roomRef, {
    status: 'waiting',
    hostReady: false,
    guestReady: false,
    matchId: '',
    updatedAt: serverTimestamp(),
  }).catch(() => {});
}
