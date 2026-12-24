import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Check,
  Copy,
  Crown,
  Inbox,
  Link2,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  Shield,
  Swords,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ANIMALS, ANIMAL_BY_ID } from '../data/animals';
import { resolvePlayerTitle } from '../data/profileTitles';
import {
  acceptFriendRequest,
  createFallbackPublicProfile,
  deleteFriendRequest,
  fetchPublicPlayerProfile,
  fetchPublicProfilesMap,
  formatFriendPresenceLabel,
  normalizeTagDigits,
  removeFriendship,
  sendFriendRequestByTag,
  subscribePublicProfilesMap,
} from '../game/friendsService';
import { soundEngine } from '../game/soundEngine';
import { getHeroRank, getTopAvengerByTrophies } from '../game/trophies';
import { updateUserPresence } from '../game/userAccountService';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';
import type {
  FriendlyRoomDoc,
  FriendRequestRecord,
  FriendshipRecord,
  PlayerProfile,
  PublicPlayerProfile,
} from '../types/game';
import { AvengerRankCrest } from './AvengerRankCrest';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';

type FriendsTab = 'friends' | 'received' | 'sent';

interface FriendsModalProps {
  authMode: 'checking' | 'login' | 'google' | 'guest';
  myProfile: PlayerProfile | null;
  myGlobalTrophies: number;
  receivedRequests: FriendRequestRecord[];
  sentRequests: FriendRequestRecord[];
  friendships: FriendshipRecord[];
  incomingFriendlyInvites: FriendlyRoomDoc[];
  onChallengeFriendInvite: (friend: PublicPlayerProfile) => Promise<void>;
  onChallengeFriendCopyLink: (friend: PublicPlayerProfile) => Promise<void>;
  onJoinFriendlyRoom: (roomId: string) => Promise<void>;
  onSignInGoogle: () => void;
  onClose: () => void;
}

export function FriendsModal({
  authMode,
  myProfile,
  myGlobalTrophies,
  receivedRequests,
  sentRequests,
  friendships,
  incomingFriendlyInvites,
  onChallengeFriendInvite,
  onChallengeFriendCopyLink,
  onJoinFriendlyRoom,
  onSignInGoogle,
  onClose,
}: FriendsModalProps) {
  const compact = useIsCompactMobile();
  const isGoogleUser = authMode === 'google' && Boolean(myProfile);

  const [activeTab, setActiveTab] = useState<FriendsTab>('friends');
  const [tagDigits, setTagDigits] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    null,
  );
  const [copiedMyTag, setCopiedMyTag] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Cache of live public profiles for friends & request participants
  const [profilesByUid, setProfilesByUid] = useState<Record<string, PublicPlayerProfile>>({});
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [presenceNowMs, setPresenceNowMs] = useState<number>(() => Date.now());
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);

  // Selected friend profile detail view
  const [viewingFriend, setViewingFriend] = useState<{
    profile: PublicPlayerProfile;
    pairId: string | null;
  } | null>(null);
  const [copiedFriendTag, setCopiedFriendTag] = useState(false);
  const [confirmRemovePairId, setConfirmRemovePairId] = useState<string | null>(null);
  const [challengeBusy, setChallengeBusy] = useState<'invite' | 'link' | null>(null);
  const [joiningRoomId, setJoiningRoomId] = useState<string | null>(null);

  const allRelatedUids = useMemo(() => {
    const uids = new Set<string>();
    for (const f of friendships) uids.add(f.friendUid);
    for (const r of receivedRequests) uids.add(r.fromUid);
    for (const r of sentRequests) uids.add(r.toUid);
    return Array.from(uids);
  }, [friendships, receivedRequests, sentRequests]);

  const relatedUidsKey = useMemo(() => allRelatedUids.slice().sort().join(','), [allRelatedUids]);

  const refreshProfiles = useCallback(async () => {
    if (!isGoogleUser || allRelatedUids.length === 0) return;
    setLoadingProfiles(true);
    try {
      const map = await fetchPublicProfilesMap(allRelatedUids);
      setProfilesByUid((prev) => ({ ...prev, ...map }));
      setPresenceNowMs(Date.now());
    } finally {
      setLoadingProfiles(false);
    }
  }, [isGoogleUser, allRelatedUids]);

  // Calibrate server-clock offset only after a freshly-written heartbeat so stale lastSeenAt never marks offline friends online
  useEffect(() => {
    if (!isGoogleUser || !myProfile?.uid) return;
    let cancelled = false;
    const t0 = Date.now();
    void updateUserPresence(myProfile.uid, true)
      .then(() => fetchPublicPlayerProfile(myProfile.uid))
      .then((mine) => {
        if (cancelled || !mine?.lastSeenAtMs) return;
        const t1 = Date.now();
        // Only trust calibration if round-trip was fast (< 3.5s) and device clock is genuinely skewed (> 60s)
        if (t1 - t0 < 3500) {
          const midpoint = Math.round((t0 + t1) / 2);
          const rawOffset = mine.lastSeenAtMs - midpoint;
          if (Math.abs(rawOffset) > 60_000 && Math.abs(rawOffset) < 24 * 3600 * 1000) {
            setServerOffsetMs(rawOffset);
          } else {
            setServerOffsetMs(0);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isGoogleUser, myProfile?.uid]);

  // Real-time subscription while Friends modal is open so En línea / Desconectado updates instantly!
  useEffect(() => {
    if (!isGoogleUser || !relatedUidsKey) return;
    const uids = relatedUidsKey.split(',').filter(Boolean);
    const unsub = subscribePublicProfilesMap(uids, (uid, freshProfile) => {
      setProfilesByUid((prev) => ({ ...prev, [uid]: freshProfile }));
      setViewingFriend((cur) =>
        cur && cur.profile.uid === uid ? { ...cur, profile: freshProfile } : cur,
      );
    });
    return unsub;
  }, [isGoogleUser, relatedUidsKey]);

  // Local 15s tick so stale heartbeats flip cleanly to Desconectado even without a new write
  useEffect(() => {
    const id = window.setInterval(() => {
      setPresenceNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Build friends list strictly sorted by highest Global Trophies descending
  const sortedFriends = useMemo(() => {
    return friendships
      .map((ship) => {
        const pub = profilesByUid[ship.friendUid] ?? createFallbackPublicProfile(ship.friendUid);
        const presence = formatFriendPresenceLabel(pub, presenceNowMs, serverOffsetMs);
        return {
          pairId: ship.pairId,
          friendUid: ship.friendUid,
          profile: pub,
          presence,
          loaded: Boolean(profilesByUid[ship.friendUid]),
        };
      })
      .sort(
        (a, b) =>
          b.profile.globalTrophies - a.profile.globalTrophies ||
          a.profile.username.localeCompare(b.profile.username, 'es'),
      );
  }, [friendships, profilesByUid, presenceNowMs, serverOffsetMs]);

  const onlineFriendsCount = useMemo(
    () => sortedFriends.filter((f) => f.presence.online).length,
    [sortedFriends],
  );

  const handleCopyMyTag = () => {
    if (!myProfile?.playerTag) return;
    soundEngine.playClick();
    navigator.clipboard?.writeText(myProfile.playerTag).catch(() => {});
    setCopiedMyTag(true);
    window.setTimeout(() => setCopiedMyTag(false), 1600);
  };

  const handleCopyFriendTag = (tag: string) => {
    soundEngine.playClick();
    navigator.clipboard?.writeText(tag).catch(() => {});
    setCopiedFriendTag(true);
    window.setTimeout(() => setCopiedFriendTag(false), 1600);
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myProfile || sending) return;
    soundEngine.playClick();
    setFeedback(null);
    setSending(true);
    try {
      const result = await sendFriendRequestByTag({
        myProfile,
        myGlobalTrophies,
        rawDigits: tagDigits,
      });
      if (!result.ok) {
        setFeedback({ kind: 'error', text: result.message });
      } else {
        soundEngine.playAbility();
        setTagDigits('');
        setFeedback({
          kind: 'success',
          text: `Solicitud enviada a @${result.targetUsername} (${result.targetTag}).`,
        });
      }
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error && !err.message.startsWith('{')
            ? err.message
            : 'No se pudo enviar la solicitud. Inténtalo de nuevo.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleAccept = async (req: FriendRequestRecord) => {
    if (!myProfile || busyActionId) return;
    soundEngine.playClick();
    setBusyActionId(req.requestId);
    setFeedback(null);
    try {
      await acceptFriendRequest(req, myProfile.uid);
      soundEngine.playAbility();
      const fresh = await fetchPublicPlayerProfile(req.fromUid).catch(() => null);
      if (fresh) {
        setProfilesByUid((prev) => ({ ...prev, [req.fromUid]: fresh }));
      }
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error && !err.message.startsWith('{')
            ? err.message
            : 'No se pudo aceptar la solicitud.',
      });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteRequest = async (requestId: string) => {
    if (busyActionId) return;
    soundEngine.playClick();
    setBusyActionId(requestId);
    setFeedback(null);
    try {
      await deleteFriendRequest(requestId);
    } catch {
      setFeedback({ kind: 'error', text: 'No se pudo eliminar la solicitud.' });
    } finally {
      setBusyActionId(null);
    }
  };

  const handleOpenProfile = async (uid: string, pairId: string | null) => {
    soundEngine.playClick();
    setConfirmRemovePairId(null);
    const cached = profilesByUid[uid] ?? createFallbackPublicProfile(uid);
    setViewingFriend({ profile: cached, pairId });
    try {
      const fresh = await fetchPublicPlayerProfile(uid);
      if (fresh) {
        setProfilesByUid((prev) => ({ ...prev, [uid]: fresh }));
        setViewingFriend((cur) =>
          cur && cur.profile.uid === uid ? { ...cur, profile: fresh } : cur,
        );
      }
    } catch {
      // Keep cached profile if refresh fails
    }
  };

  const handleConfirmRemoveFriend = async (pairId: string) => {
    if (busyActionId) return;
    soundEngine.playClick();
    setBusyActionId(pairId);
    try {
      await removeFriendship(pairId);
      setViewingFriend(null);
      setConfirmRemovePairId(null);
    } catch {
      setFeedback({ kind: 'error', text: 'No se pudo eliminar al amigo.' });
    } finally {
      setBusyActionId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#030712]/88 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-pop relative w-full max-w-2xl max-h-[94dvh] flex flex-col bg-[#0D182C] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_8px_0_#040914,0_22px_50px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        {/* ==================== TOP BAR ==================== */}
        <div
          className={`flex items-center justify-between gap-2 bg-[#132340] border-b-2 border-[#040914] shrink-0 ${
            compact ? 'px-3 py-2' : 'px-4 py-3'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {viewingFriend ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setViewingFriend(null);
                  setConfirmRemovePairId(null);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0D182C] hover:bg-[#192D52] text-white border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[9px] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>AMIGOS</span>
              </button>
            ) : (
              <div
                className={`flex items-center justify-center bg-[#10B981] text-[#051018] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.4)] shrink-0 ${
                  compact ? 'w-7 h-7' : 'w-9 h-9'
                }`}
              >
                <Users className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
              </div>
            )}

            <div className="min-w-0">
              <h2
                className={`font-pixel text-white truncate ${
                  compact ? 'text-xs' : 'text-sm sm:text-base'
                }`}
              >
                {viewingFriend ? `PERFIL DE @${viewingFriend.profile.username}` : 'AMIGOS'}
              </h2>
              {!compact && !viewingFriend && (
                <p className="text-[11px] text-slate-300/85 truncate">
                  {isGoogleUser
                    ? 'Agrega jugadores por su #ID, gestiona solicitudes y compara trofeos.'
                    : 'Disponible en exclusiva para cuentas conectadas con Google.'}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isGoogleUser && !viewingFriend && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  void refreshProfiles();
                }}
                disabled={loadingProfiles}
                title="Actualizar trofeos y perfiles"
                aria-label="Actualizar lista de amigos"
                className="flex items-center justify-center w-8 h-8 bg-[#0D182C] hover:bg-[#1A2D50] text-sky-300 border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${loadingProfiles ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              aria-label="Cerrar amigos"
              className="flex items-center justify-center w-8 h-8 bg-[#1E2F50] hover:bg-rose-600 text-slate-100 border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ==================== GATE FOR GUESTS (GOOGLE-ONLY) ==================== */}
        {!isGoogleUser ? (
          <div className="flex-1 overflow-y-auto p-5 sm:p-7 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-14 h-14 flex items-center justify-center bg-[#F59E0B] text-[#08101E] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_4px_0_#040914]">
              <Lock className="w-7 h-7 stroke-[2.5]" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="font-pixel text-sm sm:text-base text-white">
                SOLO PARA CUENTAS DE GOOGLE
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Para agregar amigos por su <strong className="text-amber-300">#ID</strong>, recibir
                solicitudes y ver el ranking de trofeos de tus amigos necesitas iniciar sesión con
                tu cuenta de Google.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
                onSignInGoogle();
              }}
              className="flex items-center justify-center gap-2 px-6 py-2.5 bg-white hover:bg-sky-50 text-slate-950 border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.8),0_4px_0_#040914] active:translate-y-0.5 font-pixel text-[10px] sm:text-xs cursor-pointer"
            >
              <span>INICIAR SESIÓN CON GOOGLE</span>
            </button>
          </div>
        ) : viewingFriend ? (
          /* ==================== FRIEND FULL PUBLIC PROFILE VIEW ==================== */
          <FriendProfileDetail
            profile={viewingFriend.profile}
            presence={formatFriendPresenceLabel(viewingFriend.profile, presenceNowMs, serverOffsetMs)}
            pairId={viewingFriend.pairId}
            compact={compact}
            copiedTag={copiedFriendTag}
            confirmingRemove={confirmRemovePairId === viewingFriend.pairId}
            busy={busyActionId === viewingFriend.pairId}
            challengeBusy={challengeBusy}
            onCopyTag={() => handleCopyFriendTag(viewingFriend.profile.playerTag)}
            onChallengeInvite={async () => {
              if (challengeBusy) return;
              soundEngine.playClick();
              setChallengeBusy('invite');
              try {
                await onChallengeFriendInvite(viewingFriend.profile);
              } finally {
                setChallengeBusy(null);
              }
            }}
            onChallengeCopyLink={async () => {
              if (challengeBusy) return;
              soundEngine.playClick();
              setChallengeBusy('link');
              try {
                await onChallengeFriendCopyLink(viewingFriend.profile);
              } finally {
                setChallengeBusy(null);
              }
            }}
            onRequestRemove={() => {
              soundEngine.playClick();
              setConfirmRemovePairId(viewingFriend.pairId);
            }}
            onCancelRemove={() => {
              soundEngine.playClick();
              setConfirmRemovePairId(null);
            }}
            onConfirmRemove={() => {
              if (viewingFriend.pairId) {
                void handleConfirmRemoveFriend(viewingFriend.pairId);
              }
            }}
          />
        ) : (
          /* ==================== GOOGLE USER 3-TAB FRIENDS HUB ==================== */
          <>
            {/* 3 TABS: LISTA DE AMIGOS | SOLICITUDES RECIBIDAS | SOLICITUDES ENVIADAS */}
            <div
              className={`grid grid-cols-3 gap-1.5 bg-[#091224] border-b-2 border-[#040914] shrink-0 ${
                compact ? 'p-1.5' : 'p-2.5'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('friends');
                  setFeedback(null);
                }}
                className={`flex items-center justify-center gap-1.5 border-2 border-[#040914] font-pixel transition-colors cursor-pointer ${
                  compact ? 'py-1.5 px-1.5 text-[8px]' : 'py-2 px-2 text-[9px] sm:text-[10px]'
                } ${
                  activeTab === 'friends'
                    ? 'bg-[#10B981] text-[#051018] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]'
                    : 'bg-[#13223D] hover:bg-[#1B3054] text-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">AMIGOS ({sortedFriends.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('received');
                  setFeedback(null);
                }}
                className={`relative flex items-center justify-center gap-1.5 border-2 border-[#040914] font-pixel transition-colors cursor-pointer ${
                  compact ? 'py-1.5 px-1.5 text-[8px]' : 'py-2 px-2 text-[9px] sm:text-[10px]'
                } ${
                  activeTab === 'received'
                    ? 'bg-[#F59E0B] text-[#08101E] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]'
                    : 'bg-[#13223D] hover:bg-[#1B3054] text-slate-200'
                }`}
              >
                <Inbox className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">RECIBIDAS ({receivedRequests.length})</span>
                {receivedRequests.length > 0 && activeTab !== 'received' && (
                  <span className="animate-badge-wobble absolute -top-1.5 -right-1.5 px-1.5 py-0.5 bg-[#EF4444] text-white border border-[#040914] font-mono font-extrabold text-[9px] leading-none">
                    {receivedRequests.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('sent');
                  setFeedback(null);
                }}
                className={`flex items-center justify-center gap-1.5 border-2 border-[#040914] font-pixel transition-colors cursor-pointer ${
                  compact ? 'py-1.5 px-1.5 text-[8px]' : 'py-2 px-2 text-[9px] sm:text-[10px]'
                } ${
                  activeTab === 'sent'
                    ? 'bg-[#38BDF8] text-[#06101E] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)]'
                    : 'bg-[#13223D] hover:bg-[#1B3054] text-slate-200'
                }`}
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">ENVIADAS ({sentRequests.length})</span>
              </button>
            </div>

            {/* BODY CONTENT */}
            <div className={`flex-1 overflow-y-auto ${compact ? 'p-2.5 space-y-2.5' : 'p-4 space-y-3.5'}`}>
              {/* ==================== TAB 1: LISTA DE AMIGOS + AGREGAR AMIGO POR #ID ==================== */}
              {activeTab === 'friends' && (
                <>
                  {/* LIVE INCOMING 1V1 FRIENDLY MATCH INVITATIONS */}
                  {incomingFriendlyInvites.length > 0 && (
                    <div className="bg-[#0B2239] border-2 border-[#38BDF8] p-2.5 sm:p-3 space-y-2 shadow-[0_4px_0_#040914]">
                      <div className="flex items-center gap-1.5 font-pixel text-[9px] sm:text-[10px] text-sky-300">
                        <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>INVITACIÓN A PARTIDO AMISTOSO 1V1</span>
                      </div>
                      {incomingFriendlyInvites.map((invite) => {
                        const isJoining = joiningRoomId === invite.roomId;
                        return (
                          <div
                            key={invite.roomId}
                            className="flex items-center justify-between gap-2 bg-[#081526] border border-[#244370] p-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <PlayerAvatarBadge
                                avatarType={invite.hostProfile.avatarType}
                                avatarValue={invite.hostProfile.avatarValue}
                                size={32}
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-xs sm:text-sm text-white truncate">
                                  @{invite.hostProfile.username}{' '}
                                  <span className="font-mono text-[10px] text-amber-300">
                                    {invite.hostProfile.playerTag}
                                  </span>
                                </div>
                                <div className="font-mono text-[10px] text-sky-300/90 truncate">
                                  Te reta a un amistoso 1v1 (sin copas)
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={Boolean(joiningRoomId)}
                              onClick={async () => {
                                soundEngine.playClick();
                                setJoiningRoomId(invite.roomId);
                                try {
                                  await onJoinFriendlyRoom(invite.roomId);
                                } finally {
                                  setJoiningRoomId(null);
                                }
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#10B981] hover:bg-[#34D399] text-[#051018] border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer disabled:opacity-50 shrink-0"
                            >
                              {isJoining ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Swords className="w-3.5 h-3.5" />
                              )}
                              <span>UNIRSE</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* ADD FRIEND BY #ID BAR (Automatic '#' prefix) */}
                  <form
                    onSubmit={handleSendRequest}
                    className={`bg-[#091224] border-2 border-[#1E3357] ${
                      compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-2.5'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="add-friend-tag-input"
                        className="flex items-center gap-1.5 font-pixel text-[9px] sm:text-[10px] text-amber-300"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>AGREGAR AMIGO POR ID</span>
                      </label>

                      {myProfile && (
                        <button
                          type="button"
                          onClick={handleCopyMyTag}
                          title="Copiar tu ID para compartirlo"
                          className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#132340] hover:bg-[#1D355E] border border-[#2C4775] text-sky-200 font-mono text-[10px] font-bold cursor-pointer"
                        >
                          <span className="text-slate-400">Tu ID:</span>
                          <span className="text-amber-300">{myProfile.playerTag}</span>
                          {copiedMyTag ? (
                            <Check className="w-3 h-3 text-emerald-300" />
                          ) : (
                            <Copy className="w-3 h-3 text-sky-300" />
                          )}
                        </button>
                      )}
                    </div>

                    <div className="flex items-stretch gap-2">
                      <div className="flex-1 flex items-stretch bg-[#11203B] border-2 border-[#040914] focus-within:border-amber-400">
                        <span
                          aria-hidden="true"
                          className="flex items-center justify-center px-3 bg-[#1B3159] border-r-2 border-[#040914] font-mono font-extrabold text-amber-300 text-base select-none"
                        >
                          #
                        </span>
                        <input
                          id="add-friend-tag-input"
                          type="text"
                          inputMode="numeric"
                          value={tagDigits}
                          onChange={(e) => {
                            setTagDigits(normalizeTagDigits(e.target.value));
                            if (feedback) setFeedback(null);
                          }}
                          placeholder="334244"
                          maxLength={7}
                          autoComplete="off"
                          spellCheck={false}
                          className="w-full px-3 py-2 bg-transparent text-white placeholder:text-slate-500 font-mono font-bold text-sm sm:text-base tracking-widest focus:outline-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={sending || tagDigits.length !== 6}
                        className="flex items-center justify-center gap-1.5 px-4 sm:px-5 bg-[#10B981] hover:bg-[#34D399] text-[#051018] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[9px] sm:text-[10px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                      >
                        {sending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <UserPlus className="w-4 h-4 stroke-[2.5]" />
                        )}
                        <span>{sending ? 'BUSCANDO...' : 'ENVIAR'}</span>
                      </button>
                    </div>

                    {feedback && (
                      <div
                        className={`flex items-center gap-2 px-3 py-2 border-2 text-xs font-semibold ${
                          feedback.kind === 'error'
                            ? 'bg-rose-950/90 border-rose-500/80 text-rose-100'
                            : 'bg-emerald-950/90 border-emerald-400/80 text-emerald-100'
                        }`}
                      >
                        {feedback.kind === 'error' ? (
                          <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                        ) : (
                          <UserCheck className="w-4 h-4 text-emerald-300 shrink-0" />
                        )}
                        <span>{feedback.text}</span>
                      </div>
                    )}
                  </form>

                  {/* FRIENDS LEADERBOARD LIST (SORTED BY HIGHEST GLOBAL TROPHIES) */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-pixel text-[9px] sm:text-[10px] text-sky-300">
                          LISTA DE AMIGOS · POR TROFEOS
                        </span>
                        {sortedFriends.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#0A1D2A] border border-emerald-400/50 text-emerald-300 font-mono text-[10px] font-bold">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
                            <span>{onlineFriendsCount} en línea</span>
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px] text-slate-400">
                        Toca un amigo para ver su perfil
                      </span>
                    </div>

                    {sortedFriends.length === 0 ? (
                      <div className="bg-[#0A1426] border-2 border-dashed border-[#243A61] p-6 text-center space-y-1.5">
                        <Users className="w-8 h-8 text-slate-500 mx-auto" />
                        <div className="font-pixel text-[10px] text-slate-200">
                          AÚN NO TIENES AMIGOS
                        </div>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                          Escribe el ID de 6 dígitos de otro jugador arriba (el # ya está puesto)
                          para enviarle una solicitud de amistad.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {sortedFriends.map((item, idx) => {
                          const rankPos = idx + 1;
                          const topHero = getTopAvengerByTrophies(
                            item.profile.unlockedIds,
                            item.profile.heroTrophies,
                          );
                          const isOnline = item.presence.online;
                          const medalStyle =
                            rankPos === 1
                              ? 'bg-[#FACC15] text-[#07101E]'
                              : rankPos === 2
                                ? 'bg-[#CBD5E1] text-[#07101E]'
                                : rankPos === 3
                                  ? 'bg-[#D97706] text-white'
                                  : 'bg-[#162744] text-slate-300';
                          return (
                            <button
                              key={item.pairId}
                              type="button"
                              onClick={() => void handleOpenProfile(item.friendUid, item.pairId)}
                              style={{ animationDelay: `${Math.min(idx, 10) * 35}ms` }}
                              className="animate-stat-tile w-full group flex items-center justify-between gap-2.5 p-2.5 bg-[#11203B] hover:bg-[#192F57] hover:-translate-y-0.5 border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.08),0_3px_0_#040914] active:translate-y-0.5 transition-all duration-150 cursor-pointer text-left"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {/* Trophy Leaderboard Rank */}
                                <div
                                  className={`w-7 h-7 flex items-center justify-center border-2 border-[#040914] font-mono font-extrabold text-xs shrink-0 ${medalStyle}`}
                                >
                                  {rankPos}
                                </div>

                                <div className="relative border-2 border-[#040914] bg-[#0B1426] shrink-0">
                                  <PlayerAvatarBadge
                                    avatarType={item.profile.avatarType}
                                    avatarValue={item.profile.avatarValue}
                                    size={compact ? 34 : 42}
                                  />
                                  <span
                                    title={item.presence.label}
                                    className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-[#0B1426] ${
                                      isOnline
                                        ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                                        : 'bg-slate-500'
                                    }`}
                                  />
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-white text-sm truncate max-w-[130px] sm:max-w-[190px]">
                                      @{item.profile.username}
                                    </span>
                                    <span className="font-mono font-bold text-[10px] text-sky-300">
                                      {item.profile.playerTag}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 flex-wrap text-[10px] mt-0.5">
                                    <span
                                      className={`inline-flex items-center gap-1 font-bold ${
                                        isOnline ? 'text-emerald-300' : 'text-slate-400'
                                      }`}
                                    >
                                      <span
                                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                          isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                                        }`}
                                      />
                                      <span>{item.presence.label}</span>
                                    </span>
                                    <span className="text-slate-400/80 hidden sm:inline">·</span>
                                    <span className="text-slate-300/85 truncate hidden sm:inline">
                                      Mejor: <strong className="text-white">{topHero.character.name}</strong> (R{topHero.rank})
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#091224] border-2 border-[#040914]">
                                  <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                  <span className="font-mono font-extrabold text-sm text-amber-300 tabular-nums">
                                    {item.profile.globalTrophies.toLocaleString('es-ES')}
                                  </span>
                                </div>
                                <span className="hidden sm:inline-block px-2 py-1 bg-[#1C335C] group-hover:bg-[#38BDF8] group-hover:text-[#06101E] text-sky-200 border border-[#040914] font-pixel text-[8px] transition-colors">
                                  VER PERFIL
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* ==================== TAB 2: SOLICITUDES RECIBIDAS ==================== */}
              {activeTab === 'received' && (
                <div className="space-y-2.5">
                  {feedback && (
                    <div
                      className={`flex items-center gap-2 px-3 py-2 border-2 text-xs font-semibold ${
                        feedback.kind === 'error'
                          ? 'bg-rose-950/90 border-rose-500/80 text-rose-100'
                          : 'bg-emerald-950/90 border-emerald-400/80 text-emerald-100'
                      }`}
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>{feedback.text}</span>
                    </div>
                  )}

                  {receivedRequests.length === 0 ? (
                    <div className="bg-[#0A1426] border-2 border-dashed border-[#243A61] p-6 text-center space-y-1.5">
                      <Inbox className="w-8 h-8 text-slate-500 mx-auto" />
                      <div className="font-pixel text-[10px] text-slate-200">
                        NO TIENES SOLICITUDES RECIBIDAS
                      </div>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        Comparte tu ID <strong className="text-amber-300">{myProfile?.playerTag}</strong> para que otros jugadores te envíen solicitud.
                      </p>
                    </div>
                  ) : (
                    receivedRequests.map((req) => {
                      const live = profilesByUid[req.fromUid];
                      const username = live?.username ?? req.fromUsername;
                      const avatarValue = live?.avatarValue ?? req.fromAvatarValue;
                      const trophies = live?.globalTrophies ?? req.fromGlobalTrophies;
                      const isBusy = busyActionId === req.requestId;

                      return (
                        <div
                          key={req.requestId}
                          className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 p-2.5 bg-[#11203B] border-2 border-[#040914] shadow-[0_3px_0_#040914]"
                        >
                          <button
                            type="button"
                            onClick={() => void handleOpenProfile(req.fromUid, null)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
                          >
                            <div className="border-2 border-[#040914] bg-[#0B1426] shrink-0">
                              <PlayerAvatarBadge
                                avatarType={live?.avatarType ?? 'sprite'}
                                avatarValue={avatarValue}
                                size={compact ? 34 : 42}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-white text-sm group-hover:text-sky-300 truncate">
                                  @{username}
                                </span>
                                <span className="font-mono font-bold text-[10px] text-sky-300">
                                  {req.fromTag}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-amber-300 font-mono font-bold mt-0.5">
                                <Trophy className="w-3 h-3" />
                                <span>{trophies.toLocaleString('es-ES')} copas</span>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAccept(req)}
                              className="flex items-center gap-1 px-3 py-2 bg-[#10B981] hover:bg-[#34D399] text-[#051018] border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              )}
                              <span>ACEPTAR</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteRequest(req.requestId)}
                              className="flex items-center gap-1 px-3 py-2 bg-[#DC2626] hover:bg-[#EF4444] text-white border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5 stroke-[3]" />
                              <span>RECHAZAR</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* ==================== TAB 3: SOLICITUDES ENVIADAS ==================== */}
              {activeTab === 'sent' && (
                <div className="space-y-2.5">
                  {sentRequests.length === 0 ? (
                    <div className="bg-[#0A1426] border-2 border-dashed border-[#243A61] p-6 text-center space-y-1.5">
                      <Send className="w-8 h-8 text-slate-500 mx-auto" />
                      <div className="font-pixel text-[10px] text-slate-200">
                        NO TIENES SOLICITUDES ENVIADAS
                      </div>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        Cuando envíes una solicitud de amistad por #ID desde la pestaña Amigos,
                        aparecerá aquí hasta que el otro jugador la acepte o la rechace.
                      </p>
                    </div>
                  ) : (
                    sentRequests.map((req) => {
                      const live = profilesByUid[req.toUid];
                      const username = live?.username ?? req.toUsername;
                      const avatarValue = live?.avatarValue ?? req.toAvatarValue;
                      const trophies = live?.globalTrophies ?? req.toGlobalTrophies;
                      const isBusy = busyActionId === req.requestId;

                      return (
                        <div
                          key={req.requestId}
                          className="flex items-center justify-between gap-2.5 p-2.5 bg-[#11203B] border-2 border-[#040914] shadow-[0_3px_0_#040914]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="border-2 border-[#040914] bg-[#0B1426] shrink-0">
                              <PlayerAvatarBadge
                                avatarType={live?.avatarType ?? 'sprite'}
                                avatarValue={avatarValue}
                                size={compact ? 34 : 42}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-white text-sm truncate">
                                  @{username}
                                </span>
                                <span className="font-mono font-bold text-[10px] text-sky-300">
                                  {req.toTag}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-300 mt-0.5">
                                <span className="inline-flex items-center gap-1 text-amber-300 font-mono font-bold">
                                  <Trophy className="w-3 h-3" />
                                  {trophies.toLocaleString('es-ES')}
                                </span>
                                <span className="text-sky-300/90 font-semibold">
                                  · Pendiente de respuesta
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDeleteRequest(req.requestId)}
                            className="flex items-center gap-1 px-3 py-2 bg-[#1D2F52] hover:bg-[#DC2626] text-slate-100 hover:text-white border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer disabled:opacity-50 shrink-0"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <X className="w-3.5 h-3.5" />
                            )}
                            <span>CANCELAR</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ==================== SUB-VIEW: FULL PUBLIC PROFILE OF A FRIEND ==================== */

interface FriendProfileDetailProps {
  profile: PublicPlayerProfile;
  presence: { online: boolean; label: string };
  pairId: string | null;
  compact: boolean;
  copiedTag: boolean;
  confirmingRemove: boolean;
  busy: boolean;
  challengeBusy: 'invite' | 'link' | null;
  onCopyTag: () => void;
  onChallengeInvite: () => Promise<void>;
  onChallengeCopyLink: () => Promise<void>;
  onRequestRemove: () => void;
  onCancelRemove: () => void;
  onConfirmRemove: () => void;
}

function FriendProfileDetail({
  profile,
  presence,
  pairId,
  compact,
  copiedTag,
  confirmingRemove,
  busy,
  challengeBusy,
  onCopyTag,
  onChallengeInvite,
  onChallengeCopyLink,
  onRequestRemove,
  onCancelRemove,
  onConfirmRemove,
}: FriendProfileDetailProps) {
  const [challengeOptionsOpen, setChallengeOptionsOpen] = useState(false);
  const topAvenger = useMemo(
    () => getTopAvengerByTrophies(profile.unlockedIds, profile.heroTrophies),
    [profile.unlockedIds, profile.heroTrophies],
  );

  const top5Avengers = useMemo(() => {
    return profile.unlockedIds
      .map((id) => {
        const char = ANIMAL_BY_ID[id];
        if (!char) return null;
        const trophies = Math.max(0, Math.floor(profile.heroTrophies[id] ?? 0));
        return { char, trophies, rank: getHeroRank(trophies) };
      })
      .filter((x): x is { char: (typeof ANIMALS)[number]; trophies: number; rank: number } =>
        Boolean(x),
      )
      .sort((a, b) => b.trophies - a.trophies || a.char.name.localeCompare(b.char.name, 'es'))
      .slice(0, 5);
  }, [profile.unlockedIds, profile.heroTrophies]);

  const activeSquad = useMemo(() => {
    return profile.lineup
      .map((slot) => ANIMAL_BY_ID[slot.playerId])
      .filter((c): c is (typeof ANIMALS)[number] => Boolean(c));
  }, [profile.lineup]);

  const resolvedTitles = useMemo(
    () =>
      profile.titles
        .map((tid) => resolvePlayerTitle(tid))
        .filter((d): d is NonNullable<ReturnType<typeof resolvePlayerTitle>> => Boolean(d)),
    [profile.titles],
  );

  return (
    <div className={`flex-1 overflow-y-auto ${compact ? 'p-2.5 space-y-2.5' : 'p-4 space-y-3.5'}`}>
      {/* TOP IDENTITY + TROPHY CARDS */}
      <div className="grid grid-cols-12 gap-2.5 bg-[#091224] border-2 border-[#040914] p-3">
        {/* Identity */}
        <div className="col-span-12 sm:col-span-6 flex items-center gap-3 min-w-0">
          <div className="relative border-2 border-[#040914] bg-[#132340] shrink-0">
            <PlayerAvatarBadge
              avatarType={profile.avatarType}
              avatarValue={profile.avatarValue}
              size={compact ? 48 : 62}
            />
            <span
              title={presence.label}
              className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-[#091224] ${
                presence.online
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                  : 'bg-slate-500'
              }`}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-pixel text-xs sm:text-sm text-white truncate">
                @{profile.username}
              </h3>
              <button
                type="button"
                onClick={onCopyTag}
                title="Copiar ID de este jugador"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#1B3159] hover:bg-[#244278] border border-[#38BDF8]/50 text-amber-300 font-mono font-bold text-[10px] cursor-pointer"
              >
                <span>{profile.playerTag}</span>
                {copiedTag ? (
                  <Check className="w-2.5 h-2.5 text-emerald-300" />
                ) : (
                  <Copy className="w-2.5 h-2.5" />
                )}
              </button>
            </div>

            <div className="mt-1">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 border font-mono text-[10px] font-bold ${
                  presence.online
                    ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-300'
                    : 'bg-slate-900/80 border-slate-600/60 text-slate-400'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    presence.online ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                <span>{presence.label}</span>
              </span>
            </div>

            {resolvedTitles.length > 0 ? (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {resolvedTitles.map((def) => (
                  <span
                    key={def.id}
                    style={{ borderColor: `${def.color}99`, color: def.color }}
                    className="px-1.5 py-0.5 bg-[#101C33] border font-mono text-[9px] font-bold"
                  >
                    {def.label}
                  </span>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-slate-400 mt-1">Sin títulos equipados</div>
            )}
          </div>
        </div>

        {/* Stat Cards: Global Trophies & Highest-Rank Avenger */}
        <div className="col-span-12 sm:col-span-6 grid grid-cols-2 gap-2">
          <div className="flex flex-col justify-between bg-[#101C33] border-2 border-[#040914] p-2.5">
            <div className="flex items-center gap-1 font-pixel text-[7px] sm:text-[8px] text-amber-300">
              <Trophy className="w-3 h-3 shrink-0" />
              <span>COPAS TOTALES</span>
            </div>
            <div className="font-mono font-extrabold text-lg sm:text-xl text-white tabular-nums mt-1">
              {profile.globalTrophies.toLocaleString('es-ES')}
            </div>
            <div className="font-mono text-[9px] text-slate-300/85 tabular-nums">
              Récord: {profile.highestGlobalTrophies.toLocaleString('es-ES')} ·{' '}
              {profile.unlockedIds.length}/{ANIMALS.length} héroes
            </div>
          </div>

          <div className="relative overflow-hidden flex items-center gap-2 bg-[#101C33] border-2 border-[#040914] p-2">
            <div className="relative flex items-center justify-center shrink-0">
              <span
                aria-hidden="true"
                className="animate-hero-halo pointer-events-none absolute -inset-1 rounded-full blur-md"
                style={{
                  background: `radial-gradient(circle, ${
                    topAvenger.character.costume.auraColor ||
                    topAvenger.character.ability?.color ||
                    '#FACC15'
                  }77 0%, transparent 72%)`,
                }}
              />
              <PixelAnimalCanvas
                player={topAvenger.character}
                size={compact ? 42 : 52}
                animate
                action="showcase"
                abilityActive
                className="relative z-10"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 font-pixel text-[7px] text-sky-300">
                <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                <span className="truncate">MAYOR RANGO</span>
              </div>
              <div className="font-pixel text-[9px] text-white truncate mt-0.5">
                {topAvenger.character.name}
              </div>
              <div className="mt-1">
                <AvengerRankCrest trophies={topAvenger.trophies} size="xs" showTrophies />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 1V1 FRIENDLY CHALLENGE PANEL (ONLY FOR ACCEPTED FRIENDS) */}
      {pairId && (
        <div className="bg-[#0B1C34] border-2 border-[#38BDF8]/75 p-3 space-y-2.5 shadow-[0_4px_0_#040914]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-pixel text-[9px] sm:text-[10px] text-amber-300">
                <Swords className="w-3.5 h-3.5 shrink-0" />
                <span>PARTIDO AMISTOSO 1V1</span>
              </div>
              <p className="text-[11px] text-sky-200/85 mt-0.5">
                Reta a <strong className="text-white">@{profile.username}</strong> a un duelo amistoso (sin copas ni recompensas).
              </p>
            </div>

            {!challengeOptionsOpen && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setChallengeOptionsOpen(true);
                }}
                className="relative overflow-hidden flex items-center gap-1.5 px-4 py-2 bg-[#10B981] hover:bg-[#34D399] text-[#051018] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[9px] sm:text-[10px] cursor-pointer shrink-0"
              >
                <span
                  aria-hidden="true"
                  className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                />
                <Swords className="relative z-10 w-4 h-4 stroke-[2.5]" />
                <span className="relative z-10">RETAR 1V1</span>
              </button>
            )}
          </div>

          {challengeOptionsOpen && (
            <div className="animate-modal-pop grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-sky-400/20">
              <button
                type="button"
                disabled={challengeBusy !== null}
                onClick={() => void onChallengeInvite()}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#10B981] hover:bg-[#34D399] text-[#051018] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[9px] sm:text-[10px] cursor-pointer disabled:opacity-55"
              >
                {challengeBusy === 'invite' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>
                  {challengeBusy === 'invite' ? 'CREANDO SALA...' : 'INVITAR A LA SALA'}
                </span>
              </button>

              <button
                type="button"
                disabled={challengeBusy !== null}
                onClick={() => void onChallengeCopyLink()}
                className="flex items-center justify-center gap-2 py-2.5 px-3 bg-[#F59E0B] hover:bg-[#FBBF24] text-[#08101E] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[9px] sm:text-[10px] cursor-pointer disabled:opacity-55"
              >
                {challengeBusy === 'link' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Link2 className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>
                  {challengeBusy === 'link' ? 'COPIANDO...' : 'ENVIAR ENLACE (COPIAR)'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* ACTIVE 5-AVENGER SQUAD */}
      <div className="bg-[#091224] border-2 border-[#040914] p-3">
        <div className="flex items-center gap-1.5 font-pixel text-[9px] text-sky-300 mb-2">
          <Shield className="w-3.5 h-3.5" />
          <span>EQUIPO TITULAR (5V5)</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {activeSquad.map((char, idx) => (
            <div
              key={char.id}
              style={{ animationDelay: `${idx * 45}ms` }}
              className="animate-stat-tile relative flex flex-col items-center bg-[#11203B] border border-[#243B63] p-1.5"
            >
              <PixelAnimalCanvas
                player={char}
                size={compact ? 36 : 46}
                animate
                action={idx === 2 ? 'showcase' : 'idle'}
                abilityActive={idx === 2}
              />
              <span className="font-pixel text-[7px] sm:text-[8px] text-white truncate w-full text-center mt-1">
                {char.name}
              </span>
              <span className="font-mono text-[8px] text-sky-300/80 uppercase">
                {char.isGoalkeeper ? 'POR' : char.role.slice(0, 3)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* TOP 5 AVENGERS BY TROPHIES */}
      <div className="bg-[#091224] border-2 border-[#040914] p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="flex items-center gap-1.5 font-pixel text-[9px] text-amber-300">
            <Award className="w-3.5 h-3.5" />
            <span>MEJORES VENGADORES EN TROFEOS</span>
          </span>
          <span className="font-mono text-[9px] text-slate-400">
            Máx: {topAvenger.trophies} copas (R{topAvenger.rank})
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
          {top5Avengers.map(({ char, trophies }) => (
            <div
              key={char.id}
              className="flex flex-col items-center bg-[#11203B] border border-[#243B63] p-1.5"
            >
              <AvengerRankCrest trophies={trophies} size="xs" />
              <div className="my-1">
                <PixelAnimalCanvas player={char} size={compact ? 34 : 44} animate={false} />
              </div>
              <span className="font-pixel text-[7px] sm:text-[8px] text-white truncate w-full text-center">
                {char.name}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* OPTIONAL REMOVE FRIEND ACTION */}
      {pairId && (
        <div className="flex items-center justify-end gap-2 pt-1">
          {confirmingRemove ? (
            <div className="flex items-center gap-2 bg-rose-950/85 border-2 border-rose-500/80 px-3 py-2">
              <span className="text-xs text-rose-100 font-semibold">
                ¿Eliminar a @{profile.username} de tus amigos?
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={onConfirmRemove}
                className="px-2.5 py-1 bg-[#DC2626] hover:bg-[#EF4444] text-white border border-[#040914] font-pixel text-[8px] cursor-pointer disabled:opacity-50"
              >
                {busy ? '...' : 'SÍ, ELIMINAR'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onCancelRemove}
                className="px-2.5 py-1 bg-[#1B2F52] hover:bg-[#274170] text-slate-100 border border-[#040914] font-pixel text-[8px] cursor-pointer"
              >
                NO
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onRequestRemove}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#142038] hover:bg-rose-900/80 text-slate-300 hover:text-rose-100 border border-[#2A3F66] hover:border-rose-500/70 font-pixel text-[8px] cursor-pointer"
            >
              <UserMinus className="w-3.5 h-3.5" />
              <span>ELIMINAR AMIGO</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
