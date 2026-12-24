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
  Timestamp,
  where,
} from 'firebase/firestore';
import { ANIMAL_BY_ID, DEFAULT_LINEUP, STARTER_PACK_IDS } from '../data/animals';
import { isValidTitleId } from '../data/profileTitles';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  FriendRequestRecord,
  FriendshipRecord,
  PlayerProfile,
  PublicPlayerProfile,
} from '../types/game';
import { sanitizeLineupSlots } from './userAccountService';

/** Deterministic sorted friendship document ID: smallerUid__largerUid */
export function getFriendshipPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

/** Strips '#' and non-digits, clamping to the 6 numeric digits of a player tag */
export function normalizeTagDigits(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

function parsePublicProfile(uid: string, data: Record<string, unknown>): PublicPlayerProfile {
  const rawUnlocked = Array.isArray(data.unlockedIds)
    ? (data.unlockedIds as string[]).filter((id) => Boolean(ANIMAL_BY_ID[id]))
    : [...STARTER_PACK_IDS];
  const unlockedIds =
    rawUnlocked.length >= 5 && rawUnlocked.some((id) => ANIMAL_BY_ID[id]?.isGoalkeeper)
      ? rawUnlocked
      : [...STARTER_PACK_IDS];

  const heroTrophies: Record<string, number> = {};
  if (data.heroTrophies && typeof data.heroTrophies === 'object') {
    for (const [k, v] of Object.entries(data.heroTrophies as Record<string, unknown>)) {
      if (ANIMAL_BY_ID[k] && typeof v === 'number' && Number.isFinite(v)) {
        heroTrophies[k] = Math.max(0, Math.floor(v));
      }
    }
  }

  const globalTrophies =
    typeof data.globalTrophies === 'number' && Number.isFinite(data.globalTrophies)
      ? Math.max(0, Math.floor(data.globalTrophies))
      : 0;
  const highestGlobalTrophies =
    typeof data.highestGlobalTrophies === 'number' && Number.isFinite(data.highestGlobalTrophies)
      ? Math.max(globalTrophies, Math.floor(data.highestGlobalTrophies))
      : globalTrophies;

  const avatarValue =
    typeof data.avatarValue === 'string' && data.avatarValue.length > 0
      ? data.avatarValue
      : 'spider-man';

  const lastSeenAtMs = readFirestoreTimestampMs(data.lastSeenAt ?? data.updatedAt);

  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    playerTag: typeof data.playerTag === 'string' ? data.playerTag : '#000000',
    username: typeof data.username === 'string' ? data.username : 'vengador',
    avatarType: 'sprite',
    avatarValue,
    titles: Array.isArray(data.titles)
      ? (data.titles as string[])
          .filter((t) => typeof t === 'string' && isValidTitleId(t))
          .slice(0, 3)
      : [],
    globalTrophies,
    highestGlobalTrophies,
    heroTrophies,
    unlockedIds,
    lineup: sanitizeLineupSlots(data.lineup, unlockedIds),
    isOnline: data.isOnline === true,
    lastSeenAtMs,
  };
}

export const FRIEND_ONLINE_THRESHOLD_MS = 95_000;

function readFirestoreTimestampMs(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toMillis();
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

/** True only when the friend's profile reports isOnline === true AND their server heartbeat is fresh (<95s) */
export function isFriendCurrentlyOnline(
  profile: PublicPlayerProfile,
  nowMs: number = Date.now(),
  serverOffsetMs: number = 0,
): boolean {
  if (!profile.isOnline || !profile.lastSeenAtMs) return false;
  const estServerNow = nowMs + serverOffsetMs;
  return estServerNow - profile.lastSeenAtMs <= FRIEND_ONLINE_THRESHOLD_MS;
}

export function formatFriendPresenceLabel(
  profile: PublicPlayerProfile,
  nowMs: number = Date.now(),
  serverOffsetMs: number = 0,
): { online: boolean; label: string } {
  if (isFriendCurrentlyOnline(profile, nowMs, serverOffsetMs)) {
    return { online: true, label: 'En línea' };
  }
  if (!profile.lastSeenAtMs) {
    return { online: false, label: 'Desconectado' };
  }
  const diffSec = Math.max(0, Math.floor((nowMs + serverOffsetMs - profile.lastSeenAtMs) / 1000));
  if (diffSec < 120) return { online: false, label: 'Desconectado' };
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return { online: false, label: `Desconectado · hace ${diffMin}m` };
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return { online: false, label: `Desconectado · hace ${diffHours}h` };
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 30) return { online: false, label: `Desconectado · hace ${diffDays}d` };
  return { online: false, label: 'Desconectado' };
}

function parseFriendRequest(id: string, data: Record<string, unknown>): FriendRequestRecord {
  return {
    requestId: typeof data.requestId === 'string' ? data.requestId : id,
    fromUid: typeof data.fromUid === 'string' ? data.fromUid : '',
    toUid: typeof data.toUid === 'string' ? data.toUid : '',
    fromUsername: typeof data.fromUsername === 'string' ? data.fromUsername : 'vengador',
    fromTag: typeof data.fromTag === 'string' ? data.fromTag : '#000000',
    fromAvatarValue:
      typeof data.fromAvatarValue === 'string' && data.fromAvatarValue.length > 0
        ? data.fromAvatarValue
        : 'spider-man',
    fromGlobalTrophies:
      typeof data.fromGlobalTrophies === 'number' && Number.isFinite(data.fromGlobalTrophies)
        ? Math.max(0, Math.floor(data.fromGlobalTrophies))
        : 0,
    toUsername: typeof data.toUsername === 'string' ? data.toUsername : 'vengador',
    toTag: typeof data.toTag === 'string' ? data.toTag : '#000000',
    toAvatarValue:
      typeof data.toAvatarValue === 'string' && data.toAvatarValue.length > 0
        ? data.toAvatarValue
        : 'spider-man',
    toGlobalTrophies:
      typeof data.toGlobalTrophies === 'number' && Number.isFinite(data.toGlobalTrophies)
        ? Math.max(0, Math.floor(data.toGlobalTrophies))
        : 0,
  };
}

export function createFallbackPublicProfile(uid: string): PublicPlayerProfile {
  return {
    uid,
    playerTag: '#000000',
    username: 'vengador',
    avatarType: 'sprite',
    avatarValue: 'spider-man',
    titles: [],
    globalTrophies: 0,
    highestGlobalTrophies: 0,
    heroTrophies: {},
    unlockedIds: [...STARTER_PACK_IDS],
    lineup: DEFAULT_LINEUP.map((s) => ({ ...s })),
  };
}

/** Fetches a single PII-free public player profile by UID */
export async function fetchPublicPlayerProfile(uid: string): Promise<PublicPlayerProfile | null> {
  const path = `publicProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'publicProfiles', uid));
    if (!snap.exists()) return null;
    return parsePublicProfile(uid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/** Batch-fetches public profiles for a list of friend UIDs (deduplicated) */
export async function fetchPublicProfilesMap(
  uids: string[],
): Promise<Record<string, PublicPlayerProfile>> {
  const uniqueUids = Array.from(new Set(uids.filter(Boolean)));
  const out: Record<string, PublicPlayerProfile> = {};
  await Promise.all(
    uniqueUids.map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, 'publicProfiles', uid));
        if (snap.exists()) {
          out[uid] = parsePublicProfile(uid, snap.data() as Record<string, unknown>);
        }
      } catch (err) {
        console.error(`Failed to read publicProfiles/${uid}:`, err);
      }
    }),
  );
  return out;
}

/**
 * Live-subscribes to publicProfiles/{uid} for open Friends modal so online/offline badges
 * and trophy changes update in real time, then immediately unsubscribes on close.
 * Caps live listeners to 35 docs and uses one-time fetch for any overflow to protect Firestore quota.
 */
export function subscribePublicProfilesMap(
  uids: string[],
  onProfile: (uid: string, profile: PublicPlayerProfile) => void,
): () => void {
  const uniqueUids = Array.from(new Set(uids.filter(Boolean)));
  const liveUids = uniqueUids.slice(0, 35);
  const restUids = uniqueUids.slice(35);

  const unsubs = liveUids.map((uid) =>
    onSnapshot(
      doc(db, 'publicProfiles', uid),
      (snap) => {
        if (snap.exists()) {
          onProfile(uid, parsePublicProfile(uid, snap.data() as Record<string, unknown>));
        }
      },
      (err) => {
        console.error(`Failed to listen publicProfiles/${uid}:`, err);
      },
    ),
  );

  if (restUids.length > 0) {
    void fetchPublicProfilesMap(restUids).then((map) => {
      for (const [uid, prof] of Object.entries(map)) {
        onProfile(uid, prof);
      }
    });
  }

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

/**
 * Attaches real-time Firestore subscriptions for Received Requests, Sent Requests,
 * and Accepted Friendships for the signed-in Google user.
 */
export function subscribeFriendSystem(
  myUid: string,
  callbacks: {
    onReceived: (requests: FriendRequestRecord[]) => void;
    onSent: (requests: FriendRequestRecord[]) => void;
    onFriendships: (friendships: FriendshipRecord[]) => void;
  },
): () => void {
  const receivedQuery = query(
    collection(db, 'friendRequests'),
    where('toUid', '==', myUid),
    limit(50),
  );
  const sentQuery = query(
    collection(db, 'friendRequests'),
    where('fromUid', '==', myUid),
    limit(50),
  );
  const friendsQuery = query(
    collection(db, 'friendships'),
    where('memberUids', 'array-contains', myUid),
    limit(100),
  );

  const unsubReceived = onSnapshot(
    receivedQuery,
    (snap) => {
      const items: FriendRequestRecord[] = [];
      snap.forEach((d) => {
        items.push(parseFriendRequest(d.id, d.data() as Record<string, unknown>));
      });
      callbacks.onReceived(items);
    },
    (error) => {
      console.error('friendRequests (received) listener error:', error);
    },
  );

  const unsubSent = onSnapshot(
    sentQuery,
    (snap) => {
      const items: FriendRequestRecord[] = [];
      snap.forEach((d) => {
        items.push(parseFriendRequest(d.id, d.data() as Record<string, unknown>));
      });
      callbacks.onSent(items);
    },
    (error) => {
      console.error('friendRequests (sent) listener error:', error);
    },
  );

  const unsubFriends = onSnapshot(
    friendsQuery,
    (snap) => {
      const items: FriendshipRecord[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        const userA = typeof data.userA === 'string' ? data.userA : '';
        const userB = typeof data.userB === 'string' ? data.userB : '';
        const friendUid = userA === myUid ? userB : userA;
        if (friendUid) {
          items.push({
            pairId: d.id,
            friendUid,
            acceptedBy: typeof data.acceptedBy === 'string' ? data.acceptedBy : '',
          });
        }
      });
      callbacks.onFriendships(items);
    },
    (error) => {
      console.error('friendships listener error:', error);
    },
  );

  return () => {
    unsubReceived();
    unsubSent();
    unsubFriends();
  };
}

export type SendFriendRequestResult =
  | { ok: true; targetUsername: string; targetTag: string }
  | { ok: false; message: string };

/**
 * Looks up a 6-digit player tag in /playerTags/{digits}.
 * If the account exists, sends a friend request into /friendRequests/{fromUid__toUid}.
 * If it does not exist, returns the exact message: "Este ID no está vinculado a ninguna cuenta."
 */
export async function sendFriendRequestByTag(params: {
  myProfile: PlayerProfile;
  myGlobalTrophies: number;
  rawDigits: string;
}): Promise<SendFriendRequestResult> {
  const { myProfile, myGlobalTrophies, rawDigits } = params;
  const digits = normalizeTagDigits(rawDigits);
  if (digits.length !== 6) {
    return {
      ok: false,
      message: 'Introduce los 6 dígitos del ID del jugador.',
    };
  }

  const targetTag = `#${digits}`;
  if (targetTag === myProfile.playerTag) {
    return {
      ok: false,
      message: 'No puedes enviarte una solicitud a ti mismo.',
    };
  }

  // 1. Check if /playerTags/{digits} exists in the database
  const tagPath = `playerTags/${digits}`;
  let tagData: Record<string, unknown> | null = null;
  try {
    const tagSnap = await getDoc(doc(db, 'playerTags', digits));
    if (!tagSnap.exists()) {
      return {
        ok: false,
        message: 'Este ID no está vinculado a ninguna cuenta.',
      };
    }
    tagData = tagSnap.data() as Record<string, unknown>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, tagPath);
  }

  const targetUid = typeof tagData?.uid === 'string' ? tagData.uid : '';
  if (!targetUid) {
    return {
      ok: false,
      message: 'Este ID no está vinculado a ninguna cuenta.',
    };
  }
  if (targetUid === myProfile.uid) {
    return {
      ok: false,
      message: 'No puedes enviarte una solicitud a ti mismo.',
    };
  }

  // 2. Check existing friendship, duplicate outgoing request, reverse incoming request, and public profile
  const pairId = getFriendshipPairId(myProfile.uid, targetUid);
  const outgoingId = `${myProfile.uid}__${targetUid}`;
  const incomingId = `${targetUid}__${myProfile.uid}`;

  try {
    const [friendSnap, outSnap, inSnap, targetPublicSnap] = await Promise.all([
      getDoc(doc(db, 'friendships', pairId)),
      getDoc(doc(db, 'friendRequests', outgoingId)),
      getDoc(doc(db, 'friendRequests', incomingId)),
      getDoc(doc(db, 'publicProfiles', targetUid)),
    ]);

    if (friendSnap.exists()) {
      return { ok: false, message: 'Este jugador ya está en tu lista de amigos.' };
    }
    if (outSnap.exists()) {
      return { ok: false, message: 'Ya enviaste una solicitud a este jugador.' };
    }
    if (inSnap.exists()) {
      return {
        ok: false,
        message: 'Este jugador ya te envió una solicitud. Acéptala en Solicitudes recibidas.',
      };
    }

    const targetProfile = targetPublicSnap.exists()
      ? parsePublicProfile(targetUid, targetPublicSnap.data() as Record<string, unknown>)
      : null;

    const toUsername = targetProfile?.username ?? `jugador_${digits}`;
    const toAvatarValue = (targetProfile?.avatarValue ?? 'spider-man').slice(0, 64);
    const toGlobalTrophies = targetProfile?.globalTrophies ?? 0;

    const safeFromAvatar = (myProfile.avatarValue || 'spider-man').slice(0, 64);
    const safeFromTrophies = Math.max(0, Math.min(10_000_000, Math.floor(myGlobalTrophies || 0)));

    await setDoc(doc(db, 'friendRequests', outgoingId), {
      requestId: outgoingId,
      fromUid: myProfile.uid,
      toUid: targetUid,
      fromUsername: myProfile.username,
      fromTag: myProfile.playerTag,
      fromAvatarValue: safeFromAvatar,
      fromGlobalTrophies: safeFromTrophies,
      toUsername,
      toTag: targetTag,
      toAvatarValue,
      toGlobalTrophies,
      createdAt: serverTimestamp(),
    });

    return {
      ok: true,
      targetUsername: toUsername,
      targetTag,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `friendRequests/${outgoingId}`);
  }
}

/**
 * Atomically accepts an incoming friend request:
 * Deletes /friendRequests/{fromUid__toUid} AND creates /friendships/{userA__userB} in ONE transaction,
 * so the request disappears from both players and both immediately see each other in their Friends list.
 */
export async function acceptFriendRequest(
  request: FriendRequestRecord,
  myUid: string,
): Promise<void> {
  if (request.toUid !== myUid) {
    throw new Error('Solo el destinatario puede aceptar esta solicitud.');
  }
  const reqRef = doc(db, 'friendRequests', request.requestId);
  const [userA, userB] =
    request.fromUid < myUid ? [request.fromUid, myUid] : [myUid, request.fromUid];
  const pairId = `${userA}__${userB}`;
  const friendshipRef = doc(db, 'friendships', pairId);

  try {
    await runTransaction(db, async (tx) => {
      const [reqSnap, friendSnap] = await Promise.all([tx.get(reqRef), tx.get(friendshipRef)]);
      if (!reqSnap.exists()) {
        throw new Error('La solicitud ya no está disponible.');
      }
      tx.delete(reqRef);
      if (!friendSnap.exists()) {
        tx.set(friendshipRef, {
          pairId,
          userA,
          userB,
          memberUids: [userA, userB],
          acceptedBy: myUid,
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'La solicitud ya no está disponible.') {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `friendships/${pairId}`);
  }
}

/** Rejects a received friend request or cancels a sent friend request */
export async function deleteFriendRequest(requestId: string): Promise<void> {
  const path = `friendRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'friendRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/** Removes an accepted friendship for both players */
export async function removeFriendship(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
