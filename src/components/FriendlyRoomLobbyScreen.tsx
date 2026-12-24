import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Link2,
  Loader2,
  LogOut,
  Shield,
  Swords,
  Users,
  X,
} from 'lucide-react';
import { ANIMAL_BY_ID } from '../data/animals';
import {
  buildFriendlyRoomShareUrl,
  launchFriendlyMatchFromRoom,
  leaveOrCloseFriendlyRoom,
  resetFriendlyRoomForRematch,
  subscribeFriendlyRoom,
  updateFriendlyRoomPlayer,
} from '../game/friendlyRoomService';
import { withCharacterLevel } from '../game/progression';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';
import type {
  AnimalPlayer,
  FriendlyRoomDoc,
  LineupSlot,
  OnlineMatchSession,
  OnlinePlayerPublicProfile,
  Rarity,
} from '../types/game';
import { LineupScreen } from './LineupScreen';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';

interface FriendlyRoomLobbyScreenProps {
  roomId: string;
  previousMatchId?: string | null;
  localProfile: OnlinePlayerPublicProfile;
  lineup: LineupSlot[];
  unlockedIds: string[];
  difficulty: Rarity;
  leveledById: Record<string, AnimalPlayer>;
  onChangeLineup: (next: LineupSlot[]) => void;
  onMatchStarted: (session: OnlineMatchSession) => void;
  onExitRoom: (reason?: string) => void;
}

export function copyTextReliably(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackExecCopy(text));
  }
  return Promise.resolve(fallbackExecCopy(text));
}

function fallbackExecCopy(text: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function buildSquadPreview(profile: OnlinePlayerPublicProfile): AnimalPlayer[] {
  return profile.lineup
    .map((slot) => {
      const base = ANIMAL_BY_ID[slot.playerId];
      if (!base) return null;
      return withCharacterLevel(base, profile.characterLevels[slot.playerId] ?? 1);
    })
    .filter((p): p is AnimalPlayer => Boolean(p));
}

export function FriendlyRoomLobbyScreen({
  roomId,
  previousMatchId,
  localProfile,
  lineup,
  unlockedIds,
  difficulty,
  leveledById,
  onChangeLineup,
  onMatchStarted,
  onExitRoom,
}: FriendlyRoomLobbyScreenProps) {
  const compact = useIsCompactMobile();
  const [room, setRoom] = useState<FriendlyRoomDoc | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editingLineup, setEditingLineup] = useState(false);
  const [busyReady, setBusyReady] = useState(false);
  const [busyExit, setBusyExit] = useState(false);
  const [launching, setLaunching] = useState(false);

  const launchedMatchRef = useRef<string | null>(null);
  const hostLaunchInFlightRef = useRef(false);
  const resetRematchCalledRef = useRef(false);

  const shareUrl = useMemo(() => buildFriendlyRoomShareUrl(roomId), [roomId]);

  const myRole: 'host' | 'guest' | null = useMemo(() => {
    if (!room) return null;
    if (room.hostUid === localProfile.playerId) return 'host';
    if (room.guestId === localProfile.playerId) return 'guest';
    return null;
  }, [room, localProfile.playerId]);

  const myReady = useMemo(() => {
    if (!room || !myRole) return false;
    return myRole === 'host' ? room.hostReady : room.guestReady;
  }, [room, myRole]);

  const isLocalLineupValid = useMemo(() => {
    if (lineup.length !== 5) return false;
    const gk = ANIMAL_BY_ID[lineup[0]?.playerId ?? ''];
    if (!gk?.isGoalkeeper) return false;
    const fieldCount = lineup
      .slice(1)
      .filter((s) => {
        const c = ANIMAL_BY_ID[s.playerId];
        return Boolean(c && !c.isGoalkeeper);
      }).length;
    return fieldCount === 4;
  }, [lineup]);

  // Keep latest callbacks in refs so parent re-renders never tear down the live Firestore room subscription
  const onExitRoomRef = useRef(onExitRoom);
  const onMatchStartedRef = useRef(onMatchStarted);
  useEffect(() => {
    onExitRoomRef.current = onExitRoom;
  }, [onExitRoom]);
  useEffect(() => {
    onMatchStartedRef.current = onMatchStarted;
  }, [onMatchStarted]);

  // Subscribe live to the friendly room document
  useEffect(() => {
    launchedMatchRef.current = null;
    hostLaunchInFlightRef.current = false;
    resetRematchCalledRef.current = false;

    const unsub = subscribeFriendlyRoom(roomId, {
      onRoom: (nextRoom) => {
        if (nextRoom.status === 'closed') {
          onExitRoomRef.current('El anfitrión ha cerrado la sala amistosa.');
          return;
        }
        setRoom(nextRoom);
        setErrorMsg(null);
      },
      onClosedOrMissing: (reason) => {
        onExitRoomRef.current(reason);
      },
    });
    return unsub;
  }, [roomId]);

  // If returning to the room after a finished friendly match, Host resets status back to 'waiting'
  useEffect(() => {
    if (!room || !myRole) return;
    if (
      room.status === 'starting' &&
      previousMatchId &&
      room.matchId === previousMatchId &&
      myRole === 'host' &&
      !resetRematchCalledRef.current
    ) {
      resetRematchCalledRef.current = true;
      void resetFriendlyRoomForRematch(room.roomId);
    }
  }, [room, myRole, previousMatchId]);

  // Sync local lineup edits to Firestore whenever closing the lineup editor or lineup fingerprint changes
  const buildSquadSig = useCallback((p: OnlinePlayerPublicProfile | null): string => {
    if (!p) return '';
    return JSON.stringify({
      username: p.username,
      avatarValue: p.avatarValue,
      lineup: p.lineup,
      levels: p.lineup.map((slot) => p.characterLevels[slot.playerId] ?? 1),
    });
  }, []);

  const localProfileSig = useMemo(() => buildSquadSig(localProfile), [buildSquadSig, localProfile]);
  const lastSyncedSigRef = useRef<string>('');

  useEffect(() => {
    if (!room || !myRole || room.status !== 'waiting' || editingLineup) return;
    const roomStoredProfile = myRole === 'host' ? room.hostProfile : room.guestProfile;
    const roomStoredSig = buildSquadSig(roomStoredProfile);
    if (roomStoredSig === localProfileSig || lastSyncedSigRef.current === localProfileSig) {
      return;
    }
    if (!isLocalLineupValid) return;
    lastSyncedSigRef.current = localProfileSig;
    // Editing formation un-readies the player so both confirm the updated squad
    void updateFriendlyRoomPlayer({
      roomId: room.roomId,
      role: myRole,
      profile: localProfile,
      ready: false,
    }).catch((err) => {
      console.error('Failed to sync friendly room lineup:', err);
      lastSyncedSigRef.current = '';
    });
  }, [room, myRole, editingLineup, localProfile, localProfileSig, buildSquadSig, isLocalLineupValid]);

  // Host automatically launches the 1v1 friendly match once BOTH players are ready!
  useEffect(() => {
    if (!room || myRole !== 'host') return;
    if (
      room.status === 'waiting' &&
      room.guestId !== '' &&
      room.guestProfile !== null &&
      room.hostReady &&
      room.guestReady &&
      !hostLaunchInFlightRef.current
    ) {
      hostLaunchInFlightRef.current = true;
      setLaunching(true);
      soundEngine.playAbility();
      void launchFriendlyMatchFromRoom(room).catch((err) => {
        console.error('Failed to launch friendly match:', err);
        hostLaunchInFlightRef.current = false;
        setLaunching(false);
        setErrorMsg('No se pudo iniciar el partido. Pulsa LISTO de nuevo.');
      });
    }
  }, [room, myRole]);

  // Both Host & Guest transition immediately into ONLINE_MATCH when room enters 'starting' with a fresh matchId
  useEffect(() => {
    if (!room || !myRole) return;
    if (room.status !== 'starting' || !room.matchId) return;
    if (previousMatchId && room.matchId === previousMatchId) return;
    if (!room.guestProfile) return;
    if (launchedMatchRef.current === room.matchId) return;

    launchedMatchRef.current = room.matchId;
    const localProf = myRole === 'host' ? room.hostProfile : room.guestProfile;
    const opponentProf = myRole === 'host' ? room.guestProfile : room.hostProfile;

    onMatchStartedRef.current({
      matchId: room.matchId,
      role: myRole,
      localPlayer: localProf,
      opponent: opponentProf,
      isFriendly: true,
      friendlyRoomId: room.roomId,
    });
  }, [room, myRole, previousMatchId]);

  const handleCopyLink = useCallback(() => {
    soundEngine.playClick();
    void copyTextReliably(shareUrl).then(() => {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    });
  }, [shareUrl]);

  const handleToggleReady = useCallback(async () => {
    if (!room || !myRole || room.status !== 'waiting' || busyReady) return;
    if (!isLocalLineupValid) {
      setErrorMsg('Tu alineación necesita 1 portero y 4 jugadores de campo.');
      return;
    }
    soundEngine.playClick();
    setBusyReady(true);
    setErrorMsg(null);
    const nextReady = !myReady;
    try {
      await updateFriendlyRoomPlayer({
        roomId: room.roomId,
        role: myRole,
        profile: localProfile,
        ready: nextReady,
      });
      if (nextReady) soundEngine.playAbility();
    } catch (err) {
      console.error('Failed to update friendly ready state:', err);
      setErrorMsg('No se pudo actualizar tu estado. Inténtalo de nuevo.');
    } finally {
      setBusyReady(false);
    }
  }, [room, myRole, busyReady, isLocalLineupValid, myReady, localProfile]);

  const handleLeave = useCallback(async () => {
    if (busyExit) return;
    soundEngine.playClick();
    setBusyExit(true);
    try {
      if (room && myRole) {
        await leaveOrCloseFriendlyRoom({ roomId: room.roomId, role: myRole });
      }
    } finally {
      setBusyExit(false);
      onExitRoom();
    }
  }, [busyExit, room, myRole, onExitRoom]);

  const hostSquad = useMemo(
    () => (room ? buildSquadPreview(room.hostProfile) : []),
    [room],
  );
  const guestSquad = useMemo(
    () => (room?.guestProfile ? buildSquadPreview(room.guestProfile) : []),
    [room],
  );

  const bothReady = Boolean(
    room && room.guestProfile && room.hostReady && room.guestReady,
  );
  const waitingRematchReset = Boolean(
    room && room.status === 'starting' && previousMatchId && room.matchId === previousMatchId,
  );

  return (
    <div className="relative z-20 w-full h-full flex flex-col bg-[#07101F]/95 text-white overflow-hidden animate-screen-enter">
      {/* Subtle sweeping stadium searchlights in waiting room backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-0">
        <div
          className="animate-stadium-beam absolute -top-24 left-[15%] w-[26vw] max-w-[320px] h-[115%] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(56,189,248,0.22) 0%, rgba(56,189,248,0.05) 50%, transparent 100%)',
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="animate-stadium-beam-alt absolute -top-24 right-[15%] w-[26vw] max-w-[320px] h-[115%] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(244,63,94,0.2) 0%, rgba(250,204,21,0.05) 50%, transparent 100%)',
            clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
          }}
        />
      </div>

      {/* ==================== TOP HEADER BAR ==================== */}
      <header
        className={`relative z-10 flex items-center justify-between gap-2 bg-[#0E1B33] border-b-2 border-[#040914] shrink-0 ${
          compact ? 'px-2.5 py-1.5' : 'px-4 sm:px-6 py-3'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`flex items-center justify-center bg-[#38BDF8] text-[#051018] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)] shrink-0 ${
              compact ? 'w-7 h-7' : 'w-9 h-9'
            }`}
          >
            <Swords className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
          </div>
          <div className="min-w-0">
            <h1
              className={`font-pixel text-white truncate ${
                compact ? 'text-[10px]' : 'text-xs sm:text-base'
              }`}
            >
              SALA AMISTOSA 1V1
            </h1>
            <p className="font-mono text-[10px] sm:text-xs text-sky-300/90 truncate">
              Partido amistoso contra amigos · Sin copas ni recompensas
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className={`flex items-center gap-1.5 border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel cursor-pointer transition-colors ${
              compact ? 'px-2.5 py-1.5 text-[8px]' : 'px-3.5 py-2 text-[9px] sm:text-[10px]'
            } ${
              copiedLink
                ? 'bg-[#10B981] text-[#051018]'
                : 'bg-[#F59E0B] hover:bg-[#FBBF24] text-[#08101E]'
            }`}
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? '¡ENLACE COPIADO!' : 'COPIAR ENLACE'}</span>
          </button>

          <button
            type="button"
            disabled={busyExit}
            onClick={() => void handleLeave()}
            className={`flex items-center gap-1.5 bg-[#1B2B4A] hover:bg-[#DC2626] text-slate-100 border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel cursor-pointer disabled:opacity-50 ${
              compact ? 'px-2.5 py-1.5 text-[8px]' : 'px-3 py-2 text-[9px] sm:text-[10px]'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{myRole === 'host' ? 'CERRAR SALA' : 'SALIR'}</span>
          </button>
        </div>
      </header>

      {/* ==================== MAIN FACE-OFF STAGE ==================== */}
      <div
        className={`flex-1 min-h-0 overflow-y-auto flex flex-col justify-center ${
          compact ? 'px-2.5 py-2 gap-2' : 'px-4 sm:px-8 py-4 gap-4'
        }`}
      >
        {!room ? (
          <div className="flex flex-col items-center justify-center gap-3 py-10">
            <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
            <div className="font-pixel text-xs text-sky-200">CONECTANDO CON LA SALA...</div>
          </div>
        ) : (
          <div className="w-full max-w-5xl mx-auto flex flex-col gap-2.5 sm:gap-4">
            {/* Status Banner */}
            {(bothReady || launching || waitingRematchReset || errorMsg) && (
              <div
                className={`animate-goal-slam flex items-center justify-center gap-2 border-2 px-3 py-2 font-pixel text-[9px] sm:text-xs text-center ${
                  errorMsg
                    ? 'bg-rose-950/90 border-rose-500 text-rose-100'
                    : 'bg-emerald-950/90 border-emerald-400 text-emerald-200 shadow-[0_0_24px_rgba(16,185,129,0.35)]'
                }`}
              >
                {errorMsg ? (
                  <span>{errorMsg}</span>
                ) : (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>
                      {waitingRematchReset
                        ? 'PREPARANDO LA SALA PARA UNA NUEVA PARTIDA...'
                        : '¡AMBOS LISTOS! SALTANDO AL HIELO...'}
                    </span>
                  </>
                )}
              </div>
            )}

            {/* 2-PLAYER MATCHUP CARDS */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-5 items-stretch">
              {/* LEFT: HOST CARD */}
              <PlayerRoomCard
                roleLabel="ANFITRIÓN"
                accent="sky"
                isLocal={myRole === 'host'}
                profile={room.hostProfile}
                squad={hostSquad}
                ready={room.hostReady}
                compact={compact}
              />

              {/* RIGHT: GUEST CARD OR WAITING INVITE SLOT */}
              {room.guestProfile ? (
                <PlayerRoomCard
                  roleLabel="RIVAL"
                  accent="rose"
                  isLocal={myRole === 'guest'}
                  profile={room.guestProfile}
                  squad={guestSquad}
                  ready={room.guestReady}
                  compact={compact}
                />
              ) : (
                <div
                  className={`flex flex-col items-center justify-center text-center bg-[#0C172B] border-2 border-dashed border-[#2C4775] ${
                    compact ? 'p-3 gap-2' : 'p-5 sm:p-6 gap-3.5'
                  }`}
                >
                  <div
                    className={`flex items-center justify-center bg-[#132544] border-2 border-[#040914] text-sky-300 ${
                      compact ? 'w-10 h-10' : 'w-14 h-14'
                    }`}
                  >
                    <Clock className={compact ? 'w-5 h-5 animate-pulse' : 'w-7 h-7 animate-pulse'} />
                  </div>

                  <div className="space-y-1 max-w-xs">
                    <div
                      className={`font-pixel text-amber-300 ${
                        compact ? 'text-[9px]' : 'text-xs sm:text-sm'
                      }`}
                    >
                      {room.invitedUsername
                        ? `ESPERANDO A @${room.invitedUsername}`
                        : 'ESPERANDO RIVAL...'}
                    </div>
                    <p
                      className={`text-slate-300/90 leading-snug ${
                        compact ? 'text-[10px]' : 'text-xs'
                      }`}
                    >
                      {room.invitedUsername
                        ? 'Le hemos enviado una invitación directa en el juego. También puedes enviarle el enlace:'
                        : 'Copia y envía este enlace por WhatsApp, Discord o donde quieras para que entre directo a la sala:'}
                    </p>
                  </div>

                  <div className="w-full max-w-sm flex items-stretch gap-1.5">
                    <div className="flex-1 min-w-0 px-2.5 py-1.5 bg-[#07101F] border-2 border-[#040914] font-mono text-[10px] sm:text-xs text-sky-200 truncate text-left select-all">
                      {shareUrl}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className={`flex items-center gap-1 px-3 border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[8px] sm:text-[9px] cursor-pointer shrink-0 ${
                        copiedLink
                          ? 'bg-[#10B981] text-[#051018]'
                          : 'bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#051018]'
                      }`}
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'COPIADO' : 'COPIAR'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ==================== BOTTOM CONTROLS BAR ==================== */}
      <footer
        className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 bg-[#0E1B33] border-t-2 border-[#040914] shrink-0 ${
          compact ? 'px-2.5 py-2' : 'px-4 sm:px-6 py-3'
        }`}
      >
        <button
          type="button"
          disabled={!room || room.status !== 'waiting' || launching}
          onClick={() => {
            soundEngine.playClick();
            setEditingLineup(true);
          }}
          className={`flex items-center justify-center gap-2 bg-[#1B3159] hover:bg-[#25447A] text-white border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.18),0_4px_0_#040914] active:translate-y-0.5 font-pixel cursor-pointer disabled:opacity-45 ${
            compact ? 'px-3 py-2 text-[9px]' : 'px-5 py-3 text-[10px] sm:text-xs'
          }`}
        >
          <Users className="w-4 h-4 text-sky-300 shrink-0" />
          <span>EDITAR FORMACIÓN</span>
        </button>

        <div className="hidden md:flex items-center gap-2 text-xs font-mono text-slate-300">
          <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>
            {!room?.guestProfile
              ? 'Puedes editar tu formación y marcar LISTO mientras llega tu amigo.'
              : bothReady
                ? '¡Ambos jugadores están listos!'
                : 'Cuando ambos pulséis LISTO el partido empezará automáticamente.'}
          </span>
        </div>

        <button
          type="button"
          disabled={!room || !myRole || room.status !== 'waiting' || busyReady || launching}
          onClick={() => void handleToggleReady()}
          className={`relative overflow-hidden flex items-center justify-center gap-2 border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_4px_0_#040914] active:translate-y-0.5 font-pixel cursor-pointer disabled:opacity-50 min-w-[160px] sm:min-w-[210px] ${
            compact ? 'px-4 py-2 text-[9px]' : 'px-6 py-3 text-[10px] sm:text-xs'
          } ${
            myReady
              ? 'bg-[#F59E0B] hover:bg-[#FBBF24] text-[#08101E]'
              : 'bg-[#10B981] hover:bg-[#34D399] text-[#051018]'
          }`}
        >
          {!myReady && (
            <span
              aria-hidden="true"
              className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/40 to-transparent"
            />
          )}
          {busyReady ? (
            <Loader2 className="relative z-10 w-4 h-4 animate-spin" />
          ) : myReady ? (
            <X className="relative z-10 w-4 h-4 stroke-[3]" />
          ) : (
            <CheckCircle2 className="relative z-10 w-4 h-4 stroke-[2.5]" />
          )}
          <span className="relative z-10">{myReady ? 'CANCELAR LISTO' : 'ESTOY LISTO'}</span>
        </button>
      </footer>

      {/* ==================== EMBEDDED FORMATION EDITOR OVERLAY ==================== */}
      {editingLineup && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#081122]">
          <div
            className={`flex items-center justify-between gap-2 bg-[#11213D] border-b-2 border-[#040914] shrink-0 ${
              compact ? 'px-3 py-1.5' : 'px-5 py-2.5'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Users className="w-4 h-4 text-sky-300 shrink-0" />
              <span className="font-pixel text-[9px] sm:text-xs text-white truncate">
                EDITAR FORMACIÓN · SALA AMISTOSA
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setEditingLineup(false);
              }}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-[#10B981] hover:bg-[#34D399] text-[#051018] border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 font-pixel text-[9px] sm:text-[10px] cursor-pointer shrink-0"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>VOLVER A LA SALA</span>
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <LineupScreen
              lineup={lineup}
              unlockedIds={unlockedIds}
              difficulty={difficulty}
              leveledById={leveledById}
              onChangeLineup={onChangeLineup}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface PlayerRoomCardProps {
  roleLabel: string;
  accent: 'sky' | 'rose';
  isLocal: boolean;
  profile: OnlinePlayerPublicProfile;
  squad: AnimalPlayer[];
  ready: boolean;
  compact: boolean;
}

function PlayerRoomCard({
  roleLabel,
  accent,
  isLocal,
  profile,
  squad,
  ready,
  compact,
}: PlayerRoomCardProps) {
  const borderClass = ready
    ? 'border-[#10B981]'
    : accent === 'sky'
      ? 'border-[#38BDF8]/65'
      : 'border-[#F43F5E]/65';

  return (
    <div
      className={`relative z-10 flex flex-col justify-between bg-[#0E1B33] border-2 ${borderClass} ${
        ready ? 'animate-ready-pulse' : 'shadow-[0_6px_0_#040914]'
      } transition-colors ${
        compact ? 'p-2.5 gap-2' : 'p-4 sm:p-5 gap-3.5'
      }`}
    >
      {/* Top Player Identity & Ready Banner */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="border-2 border-[#040914] bg-[#081224] shrink-0">
            <PlayerAvatarBadge
              avatarType={profile.avatarType}
              avatarValue={profile.avatarValue}
              size={compact ? 38 : 52}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`font-pixel text-[7px] sm:text-[8px] px-1.5 py-0.5 border border-[#040914] ${
                  accent === 'sky'
                    ? 'bg-[#38BDF8] text-[#051018]'
                    : 'bg-[#F43F5E] text-white'
                }`}
              >
                {roleLabel}
                {isLocal ? ' · TÚ' : ''}
              </span>
              <span className="font-mono font-bold text-[10px] text-amber-300">
                {profile.playerTag}
              </span>
            </div>
            <div
              className={`font-bold text-white truncate mt-0.5 ${
                compact ? 'text-xs' : 'text-sm sm:text-base'
              }`}
            >
              @{profile.username}
            </div>
          </div>
        </div>

        <div
          className={`flex items-center gap-1 px-2 py-1 border-2 border-[#040914] font-pixel shrink-0 ${
            compact ? 'text-[7px]' : 'text-[8px] sm:text-[9px]'
          } ${
            ready
              ? 'bg-[#10B981] text-[#051018]'
              : 'bg-[#1A2B4C] text-amber-300'
          }`}
        >
          {ready ? (
            <Check className="w-3 h-3 stroke-[3]" />
          ) : (
            <Clock className="w-3 h-3" />
          )}
          <span>{ready ? 'LISTO' : 'PREPARANDO'}</span>
        </div>
      </div>

      {/* 5-Player Formation Preview */}
      <div className="bg-[#081224] border-2 border-[#040914] p-2">
        <div className="flex items-center justify-between text-[9px] font-mono text-sky-300/80 mb-1.5 px-0.5">
          <span>FORMACIÓN TITULAR (5V5)</span>
          <span>{squad.length}/5</span>
        </div>
        <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
          {squad.map((char) => (
            <div
              key={char.id}
              className="flex flex-col items-center bg-[#122342] border border-[#243B63] p-1"
            >
              <PixelAnimalCanvas
                player={char}
                size={compact ? 28 : 42}
                animate={ready}
                action={ready ? 'celebrate' : 'idle'}
              />
              <span className="font-pixel text-[6px] sm:text-[7px] text-white truncate w-full text-center mt-0.5">
                {char.name}
              </span>
              <span className="font-mono text-[8px] text-sky-300/85">
                {char.isGoalkeeper ? 'POR' : `NV${char.level}`}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
