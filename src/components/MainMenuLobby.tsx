import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Globe,
  Lock,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Swords,
  Trophy,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getPlayersByRarity, RARITY_META, RARITY_ORDER } from '../data/animals';
import { resolvePlayerTitle } from '../data/profileTitles';
import { MAX_CHARACTER_LEVEL } from '../game/progression';
import { soundEngine } from '../game/soundEngine';
import { GLOBAL_ROAD_STEP, type GlobalRoadMilestone } from '../game/trophies';
import type {
  AnimalPlayer,
  AppScreen,
  GuestIdentity,
  PlayerProfile,
  Rarity,
} from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';
import type { SpriteAction } from '../game/pixelSpriteEngine';
import arenaBackdropUrl from '../assets/images/main_menu_ice_arena_1798041524002.jpg';

interface MainMenuLobbyProps {
  compact: boolean;
  authMode: 'checking' | 'login' | 'google' | 'guest';
  profile: PlayerProfile | null;
  guestIdentity: GuestIdentity;
  isAdmin: boolean;
  coins: number;
  globalTrophies: number;
  unclaimedGlobalCount: number;
  nextGlobalMilestone: GlobalRoadMilestone;
  playerTeam: AnimalPlayer[];
  difficulty: Rarity;
  diffPreviewPlayers: AnimalPlayer[];
  lineupAlert: string | null;
  muted: boolean;
  dailyFreeClaimed: boolean;
  hasNewAvengers: boolean;
  unclaimedAnyHeroCount: number;
  hasUpgradeableAvenger: boolean;
  pendingFriendRequestsCount: number;
  onSelectDifficulty: (rarity: Rarity) => void;
  onLaunchMatch: () => void;
  onLaunchOnline: () => void;
  onNavigate: (screen: AppScreen) => void;
  onOpenProfile: () => void;
  onOpenFriends: () => void;
  onOpenSettings: () => void;
  onOpenAdmin: () => void;
  onToggleMute: () => void;
}

type LobbyPlayMode = 'ai' | 'online';

/**
 * Hand-crafted Stadium Ice-Level Arcade Lobby.
 * Replaces generic multi-card layouts with an open center-ice arena where your
 * 5 active Avengers stand directly on the rink, flanked by crisp beveled arcade HUD controls.
 */
export function MainMenuLobby({
  compact,
  authMode,
  profile,
  guestIdentity,
  isAdmin,
  coins,
  globalTrophies,
  unclaimedGlobalCount,
  nextGlobalMilestone,
  playerTeam,
  difficulty,
  diffPreviewPlayers,
  lineupAlert,
  muted,
  dailyFreeClaimed,
  hasNewAvengers,
  unclaimedAnyHeroCount,
  hasUpgradeableAvenger,
  pendingFriendRequestsCount,
  onSelectDifficulty,
  onLaunchMatch,
  onLaunchOnline,
  onNavigate,
  onOpenProfile,
  onOpenFriends,
  onOpenSettings,
  onOpenAdmin,
  onToggleMute,
}: MainMenuLobbyProps) {
  const [playMode, setPlayMode] = useState<LobbyPlayMode>('ai');
  const [difficultyPickerOpen, setDifficultyPickerOpen] = useState(false);
  const [featuredSlotIdx, setFeaturedSlotIdx] = useState<number | null>(null);
  const [celebratingHeroId, setCelebratingHeroId] = useState<string | null>(null);
  const [captainBurstKey, setCaptainBurstKey] = useState(0);
  const [hoveredHeroId, setHoveredHeroId] = useState<string | null>(null);
  const [autoSpot, setAutoSpot] = useState<{
    heroId: string;
    action: SpriteAction;
    quip: string;
    tick: number;
  } | null>(null);
  const [backdropLoaded, setBackdropLoaded] = useState(true);

  const iceMotes = useMemo(
    () => [
      { left: '12%', bottom: '18%', size: 4, dur: '5.4s', delay: '0s', drift: '22px' },
      { left: '24%', bottom: '26%', size: 3, dur: '6.2s', delay: '1.1s', drift: '-18px' },
      { left: '36%', bottom: '16%', size: 5, dur: '4.9s', delay: '0.5s', drift: '28px' },
      { left: '49%', bottom: '22%', size: 3, dur: '5.8s', delay: '2.2s', drift: '-14px' },
      { left: '58%', bottom: '15%', size: 4, dur: '4.6s', delay: '1.7s', drift: '24px' },
      { left: '70%', bottom: '24%', size: 5, dur: '6.0s', delay: '0.8s', drift: '-22px' },
      { left: '81%', bottom: '19%', size: 3, dur: '5.1s', delay: '2.7s', drift: '16px' },
      { left: '89%', bottom: '28%', size: 4, dur: '6.5s', delay: '1.4s', drift: '-20px' },
    ],
    [],
  );

  // Autonomous Brawl-Stars-style choreography: every 3.2s one of your 5 selected Avengers
  // performs a signature action (power flex, slapshot, cheer, or wave) with aura burst & quip!
  useEffect(() => {
    if (playerTeam.length === 0) return;
    let step = 0;
    const actions: SpriteAction[] = ['celebrate', 'shoot', 'look_at_user', 'showcase'];
    let clearTimer: number | null = null;

    const runSpot = () => {
      const hero = playerTeam[step % playerTeam.length];
      if (!hero) return;
      const act = actions[step % actions.length];
      const quip =
        act === 'shoot' && hero.ability
          ? `¡${hero.ability.name}!`
          : hero.animation.greeting;
      step += 1;
      setAutoSpot({ heroId: hero.id, action: act, quip, tick: step });
      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(() => {
        setAutoSpot((cur) => (cur && cur.tick === step ? null : cur));
      }, 2100);
    };

    const startTimer = window.setTimeout(runSpot, 1400);
    const interval = window.setInterval(runSpot, 3400);
    return () => {
      window.clearTimeout(startTimer);
      window.clearInterval(interval);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [playerTeam]);

  const triggerCaptainSpotlight = (origIdx: number, heroId: string) => {
    setFeaturedSlotIdx(origIdx);
    setCelebratingHeroId(heroId);
    setCaptainBurstKey((k) => k + 1);
    window.setTimeout(() => {
      setCelebratingHeroId((curr) => (curr === heroId ? null : curr));
    }, 1450);
  };

  const prevStep = Math.floor(globalTrophies / GLOBAL_ROAD_STEP) * GLOBAL_ROAD_STEP;
  const trophyStepPct = Math.min(
    100,
    Math.round(((globalTrophies - prevStep) / GLOBAL_ROAD_STEP) * 100),
  );

  // Order the 5 starting Avengers in a dramatic center-ice V-formation:
  // [Left Back (GK), Left Wing, CENTER CAPTAIN (front & largest), Right Wing, Right Back]
  const iceStageFormation = useMemo(() => {
    if (playerTeam.length === 0) return [];
    const gkIdx = playerTeam.findIndex((p) => p.isGoalkeeper);
    const nonGks = playerTeam
      .map((p, origIdx) => ({ p, origIdx }))
      .filter(({ origIdx }) => origIdx !== gkIdx);

    // Pick center star: user's clicked hero OR strongest outfield forward
    let centerEntry = nonGks[nonGks.length - 1] ?? { p: playerTeam[0], origIdx: 0 };
    if (featuredSlotIdx !== null && playerTeam[featuredSlotIdx]) {
      centerEntry = { p: playerTeam[featuredSlotIdx], origIdx: featuredSlotIdx };
    } else if (nonGks.length > 0) {
      const sorted = [...nonGks].sort(
        (a, b) => b.p.level * 12 + b.p.stats.shooting - (a.p.level * 12 + a.p.stats.shooting),
      );
      centerEntry = sorted[0];
    }

    const remaining = playerTeam
      .map((p, origIdx) => ({ p, origIdx }))
      .filter(({ origIdx }) => origIdx !== centerEntry.origIdx);

    const gkEntry = remaining.find(({ p }) => p.isGoalkeeper) ?? remaining[0];
    const others = remaining.filter((item) => item !== gkEntry);

    // Build 5-slot visual stage positions left -> right
    const slots: Array<{
      player: AnimalPlayer;
      origIdx: number;
      tier: 'captain' | 'wing' | 'back';
      facing: 1 | -1;
    }> = [];

    if (gkEntry) {
      slots.push({ player: gkEntry.p, origIdx: gkEntry.origIdx, tier: 'back', facing: 1 });
    }
    if (others[0]) {
      slots.push({ player: others[0].p, origIdx: others[0].origIdx, tier: 'wing', facing: 1 });
    }
    slots.push({
      player: centerEntry.p,
      origIdx: centerEntry.origIdx,
      tier: 'captain',
      facing: 1,
    });
    if (others[1]) {
      slots.push({ player: others[1].p, origIdx: others[1].origIdx, tier: 'wing', facing: -1 });
    }
    if (others[2]) {
      slots.push({ player: others[2].p, origIdx: others[2].origIdx, tier: 'back', facing: -1 });
    }
    return slots;
  }, [playerTeam, featuredSlotIdx]);

  const activeDiffMeta = RARITY_META[difficulty];
  const activeDiffIndex = RARITY_ORDER.indexOf(difficulty);
  const activeDiffPoolCount = getPlayersByRarity(difficulty).length;

  const cycleDifficulty = (delta: -1 | 1) => {
    soundEngine.playClick();
    const nextIdx = (activeDiffIndex + delta + RARITY_ORDER.length) % RARITY_ORDER.length;
    onSelectDifficulty(RARITY_ORDER[nextIdx]);
  };

  const displayName =
    authMode === 'google' && profile ? `@${profile.username}` : `@${guestIdentity.username}`;
  const displayTag = authMode === 'google' && profile ? profile.playerTag : guestIdentity.playerTag;
  const displayAvatarType =
    authMode === 'google' && profile ? profile.avatarType : guestIdentity.avatarType;
  const displayAvatarValue =
    authMode === 'google' && profile ? profile.avatarValue : guestIdentity.avatarValue;
  const equippedTitles =
    authMode === 'google' && profile
      ? profile.titles
          .map((tid) => resolvePlayerTitle(tid))
          .filter((d): d is NonNullable<ReturnType<typeof resolvePlayerTitle>> => Boolean(d))
      : [];

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#071120]">
      {/* ==================== FULL-BLEED CUSTOM STADIUM ICE ARENA BACKDROP ==================== */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        {/* Styled CSS Arena Fallback (Zero-Broken-Image Policy) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 55% at 50% 68%, #bfe6ff 0%, #68a4d8 36%, #132847 72%, #07101f 100%)',
          }}
        />
        {backdropLoaded && (
          <img
            src={arenaBackdropUrl}
            alt="Estadio de hockey sobre hielo iluminado"
            referrerPolicy="no-referrer"
            draggable={false}
            onError={() => setBackdropLoaded(false)}
            className="w-full h-full object-cover object-center scale-[1.01]"
          />
        )}

        {/* Measured edge scrims for razor-crisp HUD contrast while keeping center ice bright & open */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,13,26,0.72) 0%, rgba(6,13,26,0.12) 26%, rgba(6,13,26,0.04) 56%, rgba(6,13,26,0.78) 100%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 48% at 50% 62%, rgba(224,244,255,0.12) 0%, rgba(5,12,24,0.42) 100%)',
          }}
        />

        {/* Animated Stadium Rafter Searchlight Beams (compositor-only transforms) */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            className="animate-stadium-beam absolute -top-24 left-[18%] w-[26vw] max-w-[340px] h-[115%] origin-top"
            style={{
              background:
                'linear-gradient(180deg, rgba(125,211,252,0.34) 0%, rgba(56,189,248,0.09) 46%, rgba(56,189,248,0) 100%)',
              clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
            }}
          />
          <div
            className="animate-stadium-beam-alt absolute -top-24 right-[16%] w-[26vw] max-w-[340px] h-[115%] origin-top"
            style={{
              background:
                'linear-gradient(180deg, rgba(250,204,21,0.24) 0%, rgba(186,230,253,0.08) 46%, rgba(56,189,248,0) 100%)',
              clipPath: 'polygon(40% 0%, 60% 0%, 100% 100%, 0% 100%)',
            }}
          />
          {/* Drifting Frost / Ice Crystal Sparkles rising from center ice */}
          {iceMotes.map((m, idx) => (
            <span
              key={idx}
              className="animate-ice-drift absolute rounded-xs bg-sky-100/85 shadow-[0_0_8px_rgba(186,230,253,0.9)]"
              style={
                {
                  left: m.left,
                  bottom: m.bottom,
                  width: compact ? Math.max(2, m.size - 1) : m.size,
                  height: compact ? Math.max(2, m.size - 1) : m.size,
                  animationDelay: m.delay,
                  '--drift-dur': m.dur,
                  '--drift-x': m.drift,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      </div>

      {/* ==================== TOP ARCADE HUD BAR ==================== */}
      <header
        className={`animate-top-hud-drop relative z-20 flex items-center justify-between ${
          compact ? 'gap-2 px-3 pt-1.5' : 'items-start gap-3 px-4 sm:px-6 pt-3 sm:pt-4'
        }`}
        style={
          compact
            ? {
                paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
                paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
              }
            : undefined
        }
      >
        {/* TOP-LEFT: Integrated Player Crest + Global Trophy Road Track */}
        <div className={`flex items-stretch min-w-0 ${compact ? 'gap-1.5' : 'gap-2'}`}>
          {/* Player Identity Plate */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenProfile();
            }}
            title={authMode === 'google' ? 'Editar tu perfil y trofeos' : 'Ver perfil de invitado'}
            className={`group flex items-center bg-[#0D182C] hover:bg-[#142542] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer text-left shrink-0 ${
              compact ? 'gap-1.5 px-1.5 py-0.5 h-8' : 'gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2'
            }`}
          >
            <div className="border border-[#040914] bg-[#162744] shrink-0">
              <PlayerAvatarBadge
                avatarType={displayAvatarType}
                avatarValue={displayAvatarValue}
                size={compact ? 22 : 36}
              />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="flex items-baseline gap-1">
                <span
                  className={`font-bold text-white truncate ${
                    compact ? 'text-[10px] max-w-[78px]' : 'text-xs sm:text-sm max-w-[110px] sm:max-w-[148px]'
                  }`}
                >
                  {displayName}
                </span>
                {!compact && (
                  <span className="font-mono font-bold text-sky-300/90 text-[10px] shrink-0">
                    {displayTag}
                  </span>
                )}
              </div>
              {compact ? (
                <div className="font-mono font-bold text-[8px] text-sky-300/90 leading-none">
                  {displayTag}
                </div>
              ) : equippedTitles.length > 0 ? (
                <div className="flex items-center gap-1.5 truncate max-w-[155px] sm:max-w-[190px] font-semibold text-[10px] mt-0.5">
                  {equippedTitles.slice(0, 2).map((t, idx) => (
                    <span key={t.id} className="inline-flex items-center gap-1.5 truncate">
                      {idx > 0 && <span className="text-slate-500">·</span>}
                      <span style={{ color: t.color }} className="truncate">
                        {t.label}
                      </span>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-slate-400 font-medium text-[10px] mt-0.5">
                  {authMode === 'google' ? 'Perfil' : 'Invitado · Perfil'}
                </div>
              )}
            </div>
          </button>

          {/* Connected Global Trophy Road Track */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onNavigate('TROPHY_ROAD');
            }}
            title="Abrir Camino de Trofeos Global"
            className={`group relative flex items-center bg-[#0D182C] hover:bg-[#152645] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer text-left ${
              compact
                ? 'gap-1.5 px-1.5 py-0.5 h-8 min-w-[104px]'
                : 'gap-2 px-3 py-1.5 min-w-[175px] sm:min-w-[218px]'
            }`}
          >
            <div
              className={`flex items-center justify-center bg-[#F59E0B] text-[#08101E] border border-[#040914] shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] shrink-0 ${
                compact ? 'w-5 h-5' : 'w-9 h-9 border-2'
              }`}
            >
              <Trophy className={compact ? 'w-3 h-3 stroke-[2.5]' : 'w-5 h-5 stroke-[2.5]'} />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`font-mono font-extrabold text-amber-300 tabular-nums leading-none ${
                    compact ? 'text-[10px]' : 'text-sm sm:text-base'
                  }`}
                >
                  {globalTrophies.toLocaleString('es-ES')}
                </span>
                {unclaimedGlobalCount > 0 ? (
                  <span
                    className={`bg-[#FACC15] text-[#07101E] border border-[#040914] font-pixel leading-none whitespace-nowrap shrink-0 ${
                      compact ? 'px-1 py-0.5 text-[7px]' : 'px-1.5 py-0.5 text-[8px]'
                    }`}
                  >
                    +{unclaimedGlobalCount}
                  </span>
                ) : (
                  <span
                    className={`font-mono text-slate-300/80 tabular-nums leading-none ${
                      compact ? 'text-[7px]' : 'text-[10px]'
                    }`}
                  >
                    /{nextGlobalMilestone.trophies.toLocaleString('es-ES')}
                  </span>
                )}
              </div>

              <div
                className={`relative w-full bg-[#060D1A] border border-[#24385A] overflow-hidden ${
                  compact ? 'mt-0.5 h-1.5' : 'mt-1 h-2'
                }`}
              >
                <div
                  className="relative h-full bg-gradient-to-r from-[#F59E0B] via-[#FDE047] to-[#F59E0B] transition-all duration-300 overflow-hidden"
                  style={{
                    width: `${unclaimedGlobalCount > 0 ? 100 : Math.max(6, trophyStepPct)}%`,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="animate-progress-glint pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/65 to-transparent"
                  />
                </div>
              </div>

              {!compact && (
                <div className="mt-0.5 text-[10px] text-slate-300/85 truncate leading-tight">
                  {unclaimedGlobalCount > 0
                    ? 'Recompensa lista para reclamar'
                    : nextGlobalMilestone.label}
                </div>
              )}
            </div>

            <ChevronRight
              className={`text-amber-300/85 group-hover:translate-x-0.5 transition-transform shrink-0 ${
                compact ? 'w-3 h-3' : 'w-4 h-4'
              }`}
            />
          </button>
        </div>

        {/* TOP-CENTER (COMPACT MOBILE ONLY): Integrated slim logo so center ice stays completely open */}
        {compact && (
          <div className="pointer-events-none hidden min-[640px]:flex items-center gap-1.5 shrink-0 px-1">
            <img
              src="/assets/aistudio/7950A517-ECA3-425F-A272-8E16FB0A730C_7412b41e.jpeg"
              alt="Escudo Avengers Hockey"
              draggable={false}
              className="w-5 h-5 border border-[#040914] shadow-[0_2px_0_#040914] object-cover shrink-0"
            />
            <h1
              className="font-pixel text-[11px] tracking-tight leading-none text-white whitespace-nowrap"
              style={{
                textShadow:
                  '0 2px 0 #050A14, -1px 0 0 #050A14, 1px 0 0 #050A14, 0 -1px 0 #050A14',
              }}
            >
              AVENGERS <span className="text-[#FACC15]">HOCKEY</span>
            </h1>
          </div>
        )}

        {/* TOP-RIGHT: Coins Counter + Tactile Utility Controls */}
        <div className={`flex items-center shrink-0 ${compact ? 'gap-1' : 'gap-1.5 sm:gap-2'}`}>
          {/* Coins Plate */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onNavigate('SHOP');
            }}
            title="Ir a la Tienda"
            className={`flex items-center bg-[#0D182C] hover:bg-[#142542] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
              compact ? 'gap-1 h-7 px-2' : 'gap-1.5 h-10 sm:h-11 px-3 sm:px-3.5'
            }`}
          >
            <Coins className={compact ? 'w-3 h-3 text-amber-400' : 'w-4 h-4 text-amber-400'} />
            <span
              className={`font-mono font-extrabold text-amber-200 tabular-nums whitespace-nowrap ${
                compact ? 'text-[10px]' : 'text-sm sm:text-base'
              }`}
            >
              {coins.toLocaleString('es-ES')}
            </span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenAdmin();
              }}
              title="Panel de Administrador"
              aria-label="Panel de Administrador"
              className={`flex items-center justify-center bg-[#FACC15] hover:bg-[#FDE047] text-[#08101E] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.5),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
                compact ? 'w-7 h-7' : 'w-10 h-10 sm:w-11 sm:h-11'
              }`}
            >
              <Crown className={compact ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Activar sonido' : 'Silenciar sonido'}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className={`flex items-center justify-center bg-[#0D182C] hover:bg-[#162746] text-slate-200 hover:text-white border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
              compact ? 'w-7 h-7' : 'w-10 h-10 sm:w-11 sm:h-11'
            }`}
          >
            {muted ? (
              <VolumeX className={compact ? 'w-3.5 h-3.5 text-rose-400' : 'w-5 h-5 text-rose-400'} />
            ) : (
              <Volume2 className={compact ? 'w-3.5 h-3.5 text-sky-300' : 'w-5 h-5 text-sky-300'} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenSettings();
            }}
            title="Ajustes, Cuenta y Entrenamiento"
            aria-label="Ajustes del juego"
            className={`flex items-center justify-center bg-[#0D182C] hover:bg-[#162746] text-slate-200 hover:text-white border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
              compact ? 'w-7 h-7' : 'w-10 h-10 sm:w-11 sm:h-11'
            }`}
          >
            <Settings className={compact ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
          </button>
        </div>
      </header>

      {/* ==================== CENTER-TOP STADIUM JUMBOTRON TITLE MARK (DESKTOP / IPAD) ==================== */}
      {!compact && (
        <div className="animate-top-hud-drop pointer-events-none absolute inset-x-0 top-16 sm:top-18 z-10 flex flex-col items-center">
          <div className="flex items-center gap-2 sm:gap-3">
            <img
              src="/assets/aistudio/7950A517-ECA3-425F-A272-8E16FB0A730C_7412b41e.jpeg"
              alt="Escudo Avengers Hockey"
              draggable={false}
              className="animate-float-gentle w-10 h-10 sm:w-12 sm:h-12 border-2 border-[#040914] shadow-[0_4px_0_#040914] object-cover shrink-0"
            />
            <h1
              className="font-pixel tracking-tight leading-none text-white text-2xl sm:text-4xl lg:text-[42px] [text-wrap:balance]"
              style={{
                textShadow:
                  '0 3px 0 #050A14, 0 6px 14px rgba(3,8,18,0.85), -2px 0 0 #050A14, 2px 0 0 #050A14, 0 -2px 0 #050A14',
              }}
            >
              AVENGERS <span className="text-[#FACC15]">HOCKEY</span>
            </h1>
          </div>
        </div>
      )}

      {/* ==================== LEFT EDGE TACTILE ARCADE DOCK ==================== */}
      <nav
        aria-label="Menú del estadio"
        className={`absolute -translate-y-1/2 z-20 flex flex-col ${
          compact ? 'top-[49%] left-3 gap-1.5' : 'top-1/2 left-4 sm:left-6 gap-2.5'
        }`}
        style={
          compact
            ? { left: 'max(0.75rem, env(safe-area-inset-left))' }
            : undefined
        }
      >
        {/* HÉROES (PLAYERS) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onNavigate('PLAYERS');
          }}
          style={{ animationDelay: '30ms' }}
          className={`animate-dock-slide relative group flex items-center bg-[#101C33] hover:bg-[#192B4D] hover:translate-x-1 text-white border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
            compact
              ? 'gap-1.5 px-1.5 py-1 min-w-[82px]'
              : 'gap-2.5 px-3.5 py-2.5 min-w-[132px] sm:min-w-[144px]'
          }`}
        >
          <div
            className={`flex items-center justify-center bg-[#DC2626] text-white border border-[#040914] shrink-0 transition-transform group-hover:scale-110 group-hover:-rotate-6 ${
              compact ? 'w-5 h-5' : 'w-9 h-9 border-2'
            }`}
          >
            <Shield className={compact ? 'w-3 h-3' : 'w-5 h-5'} />
          </div>
          <div className="text-left leading-tight">
            <div className={`font-pixel text-white whitespace-nowrap ${compact ? 'text-[7px]' : 'text-[10px] sm:text-xs'}`}>
              HÉROES
            </div>
            {!compact && (
              <div className="text-[10px] text-slate-300/80 whitespace-nowrap">
                Plantilla
              </div>
            )}
          </div>
          {hasNewAvengers && (
            <span
              title="Nuevo Vengador desbloqueado"
              className={`animate-badge-wobble absolute -top-1.5 -right-1.5 bg-[#EF4444] text-white border border-[#040914] font-pixel leading-none ${
                compact ? 'px-1 py-0.5 text-[6px]' : 'px-1.5 py-0.5 text-[7px] border-2'
              }`}
            >
              NUEVO
            </span>
          )}
          {!hasNewAvengers && unclaimedAnyHeroCount > 0 && (
            <span
              title="Recompensas de Camino de Trofeos de Vengador listas"
              className={`animate-badge-wobble absolute -top-1.5 -right-1.5 bg-[#FACC15] text-[#07101E] border border-[#040914] font-pixel leading-none flex items-center gap-0.5 ${
                compact ? 'px-1 py-0.5 text-[6px]' : 'px-1.5 py-0.5 text-[7px] border-2'
              }`}
            >
              <Trophy className="w-2 h-2" />
              {unclaimedAnyHeroCount}
            </span>
          )}
          {!hasNewAvengers && unclaimedAnyHeroCount === 0 && hasUpgradeableAvenger && (
            <span
              title="Tienes un Vengador listo para mejorar"
              className={`animate-bounce absolute -top-1.5 -right-1.5 flex items-center justify-center bg-[#10B981] text-[#051018] border border-[#040914] ${
                compact ? 'w-4 h-4' : 'w-5 h-5 border-2'
              }`}
            >
              <ArrowUp className={compact ? 'w-2.5 h-2.5 stroke-[3]' : 'w-3 h-3 stroke-[3]'} />
            </span>
          )}
        </button>

        {/* TÁCTICA (LINEUP) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onNavigate('LINEUP');
          }}
          style={{ animationDelay: '80ms' }}
          className={`animate-dock-slide relative group flex items-center bg-[#101C33] hover:bg-[#192B4D] hover:translate-x-1 text-white border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
            compact
              ? 'gap-1.5 px-1.5 py-1 min-w-[82px]'
              : 'gap-2.5 px-3.5 py-2.5 min-w-[132px] sm:min-w-[144px]'
          }`}
        >
          <div
            className={`flex items-center justify-center bg-[#0284C7] text-white border border-[#040914] shrink-0 transition-transform group-hover:scale-110 group-hover:rotate-6 ${
              compact ? 'w-5 h-5' : 'w-9 h-9 border-2'
            }`}
          >
            <Users className={compact ? 'w-3 h-3' : 'w-5 h-5'} />
          </div>
          <div className="text-left leading-tight">
            <div className={`font-pixel text-white whitespace-nowrap ${compact ? 'text-[7px]' : 'text-[10px] sm:text-xs'}`}>
              TÁCTICA
            </div>
            {!compact && (
              <div className="text-[10px] text-slate-300/80 font-mono tabular-nums whitespace-nowrap">
                {playerTeam.length}/5 titulares
              </div>
            )}
          </div>
        </button>

        {/* TIENDA (SHOP) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onNavigate('SHOP');
          }}
          style={{ animationDelay: '130ms' }}
          className={`animate-dock-slide relative group flex items-center bg-[#101C33] hover:bg-[#192B4D] hover:translate-x-1 text-white border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
            compact
              ? 'gap-1.5 px-1.5 py-1 min-w-[82px]'
              : 'gap-2.5 px-3.5 py-2.5 min-w-[132px] sm:min-w-[144px]'
          }`}
        >
          <div
            className={`flex items-center justify-center bg-[#F59E0B] text-[#08101E] border border-[#040914] shrink-0 transition-transform group-hover:scale-110 group-hover:-rotate-6 ${
              compact ? 'w-5 h-5' : 'w-9 h-9 border-2'
            }`}
          >
            <ShoppingBag className={compact ? 'w-3 h-3' : 'w-5 h-5'} />
          </div>
          <div className="text-left leading-tight">
            <div className={`font-pixel text-white whitespace-nowrap ${compact ? 'text-[7px]' : 'text-[10px] sm:text-xs'}`}>
              TIENDA
            </div>
            {!compact && (
              <div className="text-[10px] text-slate-300/80 whitespace-nowrap">
                Sobres y ofertas
              </div>
            )}
          </div>
          {!dailyFreeClaimed && (
            <span
              title="Regalo diario gratuito disponible"
              className={`animate-badge-wobble absolute -top-1.5 -right-1.5 bg-[#10B981] text-[#051018] border border-[#040914] font-pixel leading-none ${
                compact ? 'px-1 py-0.5 text-[6px]' : 'px-1.5 py-0.5 text-[7px] border-2'
              }`}
            >
              GRATIS
            </span>
          )}
        </button>

        {/* AMIGOS (GOOGLE-ONLY SOCIAL HUB) */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onOpenFriends();
          }}
          style={{ animationDelay: '180ms' }}
          title={
            authMode === 'google'
              ? 'Lista de amigos y solicitudes por #ID'
              : 'Amigos (solo para cuentas de Google)'
          }
          className={`animate-dock-slide relative group flex items-center bg-[#101C33] hover:bg-[#192B4D] hover:translate-x-1 text-white border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.14),0_3px_0_#040914] active:translate-y-0.5 active:shadow-[0_1px_0_#040914] transition-transform cursor-pointer ${
            compact
              ? 'gap-1.5 px-1.5 py-1 min-w-[82px]'
              : 'gap-2.5 px-3.5 py-2.5 min-w-[132px] sm:min-w-[144px]'
          }`}
        >
          <div
            className={`flex items-center justify-center border border-[#040914] shrink-0 transition-transform group-hover:scale-110 group-hover:rotate-6 ${
              authMode === 'google'
                ? 'bg-[#10B981] text-[#051018]'
                : 'bg-[#334155] text-slate-300'
            } ${compact ? 'w-5 h-5' : 'w-9 h-9 border-2'}`}
          >
            {authMode === 'google' ? (
              <UserPlus className={compact ? 'w-3 h-3' : 'w-5 h-5'} />
            ) : (
              <Lock className={compact ? 'w-3 h-3' : 'w-4 h-4'} />
            )}
          </div>
          <div className="text-left leading-tight">
            <div className={`font-pixel text-white whitespace-nowrap ${compact ? 'text-[7px]' : 'text-[10px] sm:text-xs'}`}>
              AMIGOS
            </div>
            {!compact && (
              <div className="text-[10px] text-slate-300/80 whitespace-nowrap">
                {authMode === 'google' ? 'Social · #ID' : 'Solo Google'}
              </div>
            )}
          </div>
          {authMode === 'google' && pendingFriendRequestsCount > 0 && (
            <span
              title={`${pendingFriendRequestsCount} solicitud(es) de amistad pendiente(s)`}
              className={`animate-badge-wobble absolute -top-1.5 -right-1.5 bg-[#EF4444] text-white border border-[#040914] font-pixel leading-none ${
                compact ? 'px-1 py-0.5 text-[6px]' : 'px-1.5 py-0.5 text-[8px] border-2'
              }`}
            >
              {pendingFriendRequestsCount}
            </span>
          )}
        </button>
      </nav>

      {/* ==================== CENTER-ICE LIVE 5-AVENGER SQUAD STAGE ==================== */}
      <div
        className={`absolute inset-x-0 z-10 flex items-end justify-center pointer-events-none ${
          compact
            ? 'bottom-[56px] pl-[104px] pr-6'
            : 'bottom-[96px] sm:bottom-[112px] pl-[148px] pr-6 sm:pl-[176px] sm:pr-12'
        }`}
      >
        <div
          className={`relative flex items-end justify-center w-full ${
            compact ? 'gap-2.5 max-w-xl' : 'gap-2 md:gap-4 max-w-4xl'
          }`}
        >
          {iceStageFormation.map(({ player, origIdx, tier, facing }, stageIdx) => {
            const isCaptain = tier === 'captain';
            const isWing = tier === 'wing';
            const isMaxed = !player.isGoalkeeper && player.level >= MAX_CHARACTER_LEVEL;
            const spriteSize = compact
              ? isCaptain
                ? 66
                : isWing
                  ? 52
                  : 44
              : isCaptain
                ? 148
                : isWing
                  ? 112
                  : 94;

            const depthOffsetClass = isCaptain
              ? compact
                ? 'z-30 translate-y-1'
                : 'z-30 translate-y-2'
              : isWing
                ? compact
                  ? 'z-20 -translate-y-1.5'
                  : 'z-20 -translate-y-4'
                : compact
                  ? 'z-10 -translate-y-3.5'
                  : 'z-10 -translate-y-9';

            const isCelebrating = celebratingHeroId === player.id;
            const isHovered = hoveredHeroId === player.id;
            const isAutoSpotted = autoSpot?.heroId === player.id && !isCelebrating;
            const rarityColor = RARITY_META[player.rarity].color;
            const auraColor =
              player.costume.auraColor || player.ability?.color || rarityColor;

            const liveAction: SpriteAction = isCelebrating
              ? 'celebrate'
              : isHovered
                ? 'showcase'
                : isAutoSpotted && autoSpot
                  ? autoSpot.action
                  : isCaptain
                    ? 'showcase'
                    : 'idle';
            const showPowerAura =
              isCelebrating || isHovered || isAutoSpotted || (isCaptain && isMaxed);

            return (
              <button
                key={player.id}
                type="button"
                onMouseEnter={() => setHoveredHeroId(player.id)}
                onMouseLeave={() => setHoveredHeroId((cur) => (cur === player.id ? null : cur))}
                onClick={() => {
                  if (isCaptain) {
                    soundEngine.playClick();
                    onNavigate('LINEUP');
                  } else {
                    soundEngine.playAbility();
                    triggerCaptainSpotlight(origIdx, player.id);
                  }
                }}
                style={{ animationDelay: `${stageIdx * 70}ms` }}
                title={
                  isCaptain
                    ? `${player.name} — Pulsa para editar la alineación`
                    : `Destacar a ${player.name} en el centro del hielo`
                }
                className={`animate-hero-stage-drop group pointer-events-auto relative flex flex-col items-center cursor-pointer transition-transform duration-200 hover:scale-[1.09] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-amber-300 ${depthOffsetClass}`}
              >
                {/* Captain-swap expanding golden shockwave burst + greeting pop */}
                {isCaptain && captainBurstKey > 0 && isCelebrating && (
                  <>
                    <div
                      key={`burst-${captainBurstKey}`}
                      className="animate-levelup-ring pointer-events-none absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full border-2 border-amber-300"
                      style={{
                        width: compact ? 54 : 112,
                        height: compact ? 16 : 32,
                      }}
                    />
                    <div
                      key={`greet-${captainBurstKey}`}
                      className="animate-levelup-tag pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 bg-amber-300 text-[#051018] border border-[#040914] font-pixel text-[8px] sm:text-[9px] shadow-md z-40"
                    >
                      {player.animation.greeting}
                    </div>
                  </>
                )}

                {/* Autonomous Hero Choreography Quip & Ice Shockwave Ring */}
                {isAutoSpotted && autoSpot && (
                  <>
                    <div
                      key={`autoring-${autoSpot.tick}`}
                      className="animate-levelup-ring pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full border-2"
                      style={{
                        borderColor: auraColor,
                        width: compact ? 42 : 94,
                        height: compact ? 12 : 24,
                      }}
                    />
                    <div
                      key={`autoquip-${autoSpot.tick}`}
                      style={{ borderColor: auraColor }}
                      className="animate-hero-quip pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 bg-[#071226]/95 text-white border font-pixel text-[7px] sm:text-[8px] shadow-lg z-40"
                    >
                      {autoSpot.quip}
                    </div>
                  </>
                )}

                {/* Animated Captain Golden Ice Pedestal / Living Rarity Ice Halos for ALL 5 Selected Avengers */}
                {isCaptain ? (
                  <>
                    <div
                      className="animate-captain-ring pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full"
                      style={{
                        width: compact ? 78 : 158,
                        height: compact ? 19 : 40,
                        background: `radial-gradient(ellipse at center, rgba(250,204,21,0.56) 0%, ${auraColor}38 48%, transparent 76%)`,
                      }}
                    />
                    {/* Rising hero-colored energy sparks around your Captain */}
                    {!compact &&
                      [
                        { left: '22%', dur: '2.1s', delay: '0s' },
                        { left: '50%', dur: '2.6s', delay: '0.7s' },
                        { left: '78%', dur: '2.3s', delay: '1.3s' },
                      ].map((sp, spIdx) => (
                        <span
                          key={spIdx}
                          aria-hidden="true"
                          className="animate-hero-spark pointer-events-none absolute bottom-6 w-1.5 h-1.5 rounded-[1px]"
                          style={
                            {
                              left: sp.left,
                              backgroundColor: spIdx === 1 ? '#FDE047' : auraColor,
                              boxShadow: `0 0 8px ${auraColor}`,
                              animationDelay: sp.delay,
                              '--sp-dur': sp.dur,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                  </>
                ) : (
                  <div
                    className={`pointer-events-none absolute -bottom-0.5 left-1/2 -translate-x-1/2 rounded-full transition-opacity ${
                      isHovered || isAutoSpotted ? 'animate-captain-ring opacity-100' : 'animate-hero-halo opacity-65'
                    }`}
                    style={{
                      width: compact ? 44 : 96,
                      height: compact ? 11 : 22,
                      background: `radial-gradient(ellipse at center, ${auraColor}80 0%, transparent 74%)`,
                    }}
                  />
                )}

                {/* Live Pixel-Art Marvel Skater directly on the ice (ALL 5 ALIVE & EXPRESSIVE!) */}
                <div className="relative">
                  <PixelAnimalCanvas
                    player={player}
                    size={spriteSize}
                    animate
                    action={liveAction}
                    abilityActive={showPowerAura}
                    facing={facing}
                  />
                  {/* Grounded ice floor contact shadow */}
                  <div
                    className="pointer-events-none mx-auto -mt-1.5 rounded-full bg-[#061428]/50"
                    style={{
                      width: Math.round(spriteSize * 0.62),
                      height: compact ? 5 : 11,
                      filter: 'blur(1px)',
                    }}
                  />
                </div>

                {/* Clean Broadcast Ice Nameplate (no boxy cards!) */}
                <div
                  className={`flex flex-col items-center text-center leading-tight ${
                    compact ? 'mt-0.5 max-w-[68px]' : 'mt-1'
                  } ${isCaptain ? 'opacity-100' : 'opacity-95 group-hover:opacity-100'}`}
                >
                  <span
                    className={`font-pixel tracking-tight truncate w-full ${
                      isMaxed ? 'text-[#FDE047]' : 'text-white'
                    } ${
                      compact
                        ? isCaptain
                          ? 'text-[7px]'
                          : 'text-[6px]'
                        : isCaptain
                          ? 'text-xs sm:text-sm'
                          : 'text-[9px] sm:text-[10px]'
                    }`}
                    style={{
                      textShadow:
                        '0 2px 0 #050A14, -1px 0 0 #050A14, 1px 0 0 #050A14, 0 -1px 0 #050A14',
                    }}
                  >
                    {player.name}
                  </span>
                  <div
                    className={`flex items-center gap-0.5 font-mono font-bold tabular-nums ${
                      compact ? 'text-[6px]' : 'text-[9px] sm:text-[10px] gap-1'
                    }`}
                    style={{ textShadow: '0 1px 2px #040914' }}
                  >
                    <span className="text-sky-200">
                      {player.isGoalkeeper ? 'POR' : player.role.slice(0, 3).toUpperCase()}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span
                      className={
                        player.isGoalkeeper
                          ? 'text-amber-300'
                          : isMaxed
                            ? 'text-[#FDE047]'
                            : 'text-emerald-300'
                      }
                    >
                      {player.isGoalkeeper ? 'FIJO' : isMaxed ? 'MAX' : `N${player.level}`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== BOTTOM LAUNCH DOCK (MODE SELECTOR + ONE HERO JUGAR CTA) ==================== */}
      <footer
        className={`animate-bottom-dock-rise absolute inset-x-0 bottom-0 z-20 flex flex-col gap-1 ${
          compact ? 'px-3 pb-1.5' : 'px-4 sm:px-6 pb-3 sm:pb-4 gap-1.5'
        }`}
        style={
          compact
            ? {
                paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
                paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
                paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom))',
              }
            : undefined
        }
      >
        {lineupAlert && (
          <div
            className={`mx-auto flex items-center gap-1.5 bg-[#3B171E] border-2 border-[#040914] shadow-[0_3px_0_#040914] text-amber-200 font-medium ${
              compact ? 'px-2.5 py-1 text-[10px]' : 'px-3 py-1.5 text-xs gap-2'
            }`}
          >
            <AlertTriangle className={compact ? 'w-3.5 h-3.5 text-amber-300 shrink-0' : 'w-4 h-4 text-amber-300 shrink-0'} />
            <span>{lineupAlert}</span>
          </div>
        )}

        <div className={`flex items-end justify-between ${compact ? 'gap-3' : 'gap-2.5 sm:gap-4'}`}>
          {/* BOTTOM-LEFT: Mode Switcher + Active Match Mode Plate (Single sleek row on mobile!) */}
          <div
            className={`flex min-w-0 flex-1 ${
              compact
                ? 'flex-row items-center gap-1.5 max-w-[440px]'
                : 'flex-col gap-1.5 max-w-2xl'
            }`}
          >
            {/* Clean Segmented Mode Tabs */}
            <div
              className={`inline-flex bg-[#091224] border-2 border-[#040914] p-0.5 shadow-[0_3px_0_#040914] shrink-0 ${
                compact ? 'h-8 items-stretch' : 'self-start'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setPlayMode('ai');
                }}
                className={`flex items-center gap-1 font-pixel transition-colors cursor-pointer whitespace-nowrap ${
                  compact ? 'px-2 text-[7px]' : 'px-3.5 py-1.5 text-[10px] gap-1.5'
                } ${
                  playMode === 'ai'
                    ? 'bg-[#DC2626] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Swords className={compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
                <span>VS IA</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setPlayMode('online');
                  setDifficultyPickerOpen(false);
                }}
                className={`flex items-center gap-1 font-pixel transition-colors cursor-pointer whitespace-nowrap ${
                  compact ? 'px-2 text-[7px]' : 'px-3.5 py-1.5 text-[10px] gap-1.5'
                } ${
                  playMode === 'online'
                    ? 'bg-[#0284C7] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Globe className={compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
                <span>{compact ? 'ONLINE' : 'ONLINE 1V1'}</span>
              </button>
            </div>

            {/* Active Mode Detail Plate */}
            {playMode === 'ai' ? (
              <div
                className={`flex items-stretch bg-[#0D182C] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.12),0_3px_0_#040914] min-w-0 ${
                  compact ? 'h-8 flex-1 max-w-[230px]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => cycleDifficulty(-1)}
                  aria-label="Dificultad anterior"
                  className={`flex items-center justify-center bg-[#13223D] hover:bg-[#1C3156] text-slate-200 border-r-2 border-[#040914] cursor-pointer shrink-0 ${
                    compact ? 'w-6' : 'w-10'
                  }`}
                >
                  <ChevronLeft className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setDifficultyPickerOpen(true);
                  }}
                  title="Abrir selector de dificultad y rivales"
                  className={`flex-1 flex items-center justify-between gap-2 hover:bg-[#142440] transition-colors cursor-pointer min-w-0 text-left ${
                    compact ? 'px-2' : 'px-3.5 py-2'
                  }`}
                >
                  <div className="min-w-0">
                    <div className={`flex items-center ${compact ? 'gap-1' : 'gap-2'}`}>
                      <span
                        className={`font-pixel whitespace-nowrap truncate ${
                          compact ? 'text-[8px]' : 'text-xs sm:text-sm'
                        }`}
                        style={{ color: activeDiffMeta.color }}
                      >
                        {compact ? activeDiffMeta.label : `IA ${activeDiffMeta.label}`}
                      </span>
                      <span className="text-slate-500" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-mono font-bold text-amber-300 tabular-nums whitespace-nowrap ${
                          compact ? 'text-[8px]' : 'text-xs'
                        }`}
                      >
                        +{activeDiffMeta.rewardWin}
                      </span>
                    </div>
                    {!compact && (
                      <div className="text-[11px] text-slate-300/80 truncate mt-0.5">
                        {activeDiffPoolCount} rivales posibles · Pulsa para elegir liga
                      </div>
                    )}
                  </div>

                  {/* Mini Rival Preview Faces (Desktop / Tablet only) */}
                  {!compact && (
                    <div className="hidden sm:flex items-center -space-x-1.5 shrink-0">
                      {diffPreviewPlayers.slice(0, 4).map((rival) => (
                        <div
                          key={rival.id}
                          className="w-9 h-9 flex items-center justify-center bg-[#091224] border border-[#24385A]"
                        >
                          <PixelAnimalCanvas player={rival} size={32} animate={false} facing={-1} />
                        </div>
                      ))}
                    </div>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => cycleDifficulty(1)}
                  aria-label="Siguiente dificultad"
                  className={`flex items-center justify-center bg-[#13223D] hover:bg-[#1C3156] text-slate-200 border-l-2 border-[#040914] cursor-pointer shrink-0 ${
                    compact ? 'w-6' : 'w-10'
                  }`}
                >
                  <ChevronRight className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                </button>
              </div>
            ) : (
              <div
                className={`flex items-center justify-between gap-2 bg-[#0D182C] border-2 border-[#040914] shadow-[inset_0_2px_0_rgba(56,189,248,0.22),0_3px_0_#040914] min-w-0 ${
                  compact ? 'h-8 px-2.5 flex-1 max-w-[220px]' : 'px-4 py-2.5 gap-3'
                }`}
              >
                <div className="min-w-0">
                  <div className={`flex items-center ${compact ? 'gap-1' : 'gap-2'}`}>
                    <span
                      className={`font-pixel text-sky-300 whitespace-nowrap ${
                        compact ? 'text-[8px]' : 'text-xs sm:text-sm'
                      }`}
                    >
                      {compact ? '1V1 REAL' : 'DUELO ONLINE 1V1'}
                    </span>
                    <span className="text-slate-500" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-mono font-bold text-amber-300 tabular-nums whitespace-nowrap ${
                        compact ? 'text-[8px]' : 'text-xs'
                      }`}
                    >
                      +8 copas
                    </span>
                  </div>
                  {!compact && (
                    <div className="text-[11px] text-slate-300/85 truncate mt-0.5">
                      Jugador real en directo · Cuenta para trofeos globales y de Vengadores
                    </div>
                  )}
                </div>
                {!compact && <Globe className="w-5 h-5 text-sky-400 shrink-0 hidden sm:block" />}
              </div>
            )}
          </div>

          {/* BOTTOM-RIGHT: ONE UNMISTAKABLE FOCAL ARCADE CTA BUTTON */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={playMode === 'ai' ? onLaunchMatch : onLaunchOnline}
              className={`group relative overflow-hidden -skew-x-6 border-2 border-[#040914] hover:brightness-110 hover:scale-[1.025] active:translate-y-0.5 active:scale-[0.98] transition-transform cursor-pointer ${
                playMode === 'ai'
                  ? 'bg-[#F59E0B] text-[#07101E]'
                  : 'bg-[#0EA5E9] text-[#04101E]'
              } ${
                compact
                  ? 'px-4 py-1.5 min-w-[118px] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_4px_0_#040914]'
                  : 'border-[3px] px-9 sm:px-12 py-3.5 sm:py-4 min-w-[200px] sm:min-w-[244px] shadow-[inset_0_3px_0_rgba(255,255,255,0.45),0_6px_0_#040914]'
              }`}
            >
              {/* Metallic arcade sheen sweep across CTA */}
              <span
                aria-hidden="true"
                className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
              <div className={`relative z-10 skew-x-6 flex items-center justify-center ${compact ? 'gap-1.5' : 'gap-2.5'}`}>
                {playMode === 'ai' ? (
                  <Play
                    className={`fill-current shrink-0 ${
                      compact ? 'w-3.5 h-3.5' : 'w-6 h-6 sm:w-7 sm:h-7'
                    }`}
                  />
                ) : (
                  <Globe
                    className={`shrink-0 stroke-[2.5] ${
                      compact ? 'w-3.5 h-3.5' : 'w-6 h-6 sm:w-7 sm:h-7'
                    }`}
                  />
                )}
                <div className="text-left leading-none">
                  <div
                    className={`font-pixel tracking-wide whitespace-nowrap ${
                      compact ? 'text-[10px]' : 'text-lg sm:text-xl'
                    }`}
                  >
                    {playMode === 'ai' ? 'JUGAR' : compact ? 'BUSCAR' : 'BUSCAR RIVAL'}
                  </div>
                  <div
                    className={`font-bold opacity-80 mt-0.5 whitespace-nowrap ${
                      compact ? 'text-[7px]' : 'text-[10px]'
                    }`}
                  >
                    {playMode === 'ai' ? `5v5 · ${activeDiffMeta.label}` : 'Online 1v1'}
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== DIFFICULTY & RIVAL POOL DRAWER MODAL ==================== */}
      {difficultyPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-[#040914]/80"
          onClick={() => setDifficultyPickerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`animate-modal-pop w-full max-w-2xl bg-[#0D182C] border-[3px] border-[#040914] shadow-[inset_0_2px_0_rgba(255,255,255,0.12),0_10px_0_#040914] ${
              compact ? 'p-3 max-h-[92vh] overflow-y-auto' : 'p-5'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-700/70 pb-3 mb-4">
              <div>
                <h2 className={`font-pixel text-white ${compact ? 'text-xs' : 'text-base'}`}>
                  DIFICULTAD DE LA IA
                </h2>
                <p className="text-xs text-slate-300/80 mt-0.5">
                  Elige la categoría de tus rivales y la recompensa por victoria
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDifficultyPickerOpen(false);
                }}
                aria-label="Cerrar selector"
                className="w-9 h-9 flex items-center justify-center bg-[#162642] hover:bg-[#DC2626] text-white border-2 border-[#040914] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {RARITY_ORDER.map((r) => {
                const meta = RARITY_META[r];
                const active = difficulty === r;
                const count = getPlayersByRarity(r).length;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectDifficulty(r);
                    }}
                    style={{
                      borderColor: active ? meta.color : '#040914',
                      backgroundColor: active ? meta.bgSoft : '#13223D',
                    }}
                    className="flex flex-col items-start p-3 border-2 shadow-[0_3px_0_#040914] active:translate-y-0.5 transition-transform cursor-pointer text-left"
                  >
                    <span
                      className="font-pixel text-xs whitespace-nowrap"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <div className="mt-1.5 flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                      <span className="font-bold text-amber-300">+{meta.rewardWin} mon.</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300/80">{count} cartas</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live Preview of Selected Difficulty Pool */}
            <div className="mt-4 pt-3.5 border-t border-slate-700/70">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-slate-200">
                  Muestra de rivales ({activeDiffMeta.label})
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  Rotación aleatoria cada partido
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2 bg-[#081020] border-2 border-[#040914] p-2">
                {diffPreviewPlayers.map((rival) => (
                  <div key={rival.id} className="flex flex-col items-center">
                    <PixelAnimalCanvas
                      player={rival}
                      size={compact ? 36 : 48}
                      animate={false}
                      facing={-1}
                    />
                    <span
                      className={`text-[10px] truncate w-full text-center mt-0.5 ${
                        rival.isGoalkeeper ? 'text-amber-300 font-bold' : 'text-slate-200'
                      }`}
                    >
                      {rival.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDifficultyPickerOpen(false);
                }}
                className="px-6 py-2.5 bg-[#F59E0B] hover:brightness-105 text-[#07101E] font-pixel text-xs border-2 border-[#040914] shadow-[0_3px_0_#040914] active:translate-y-0.5 cursor-pointer"
              >
                CONFIRMAR
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
