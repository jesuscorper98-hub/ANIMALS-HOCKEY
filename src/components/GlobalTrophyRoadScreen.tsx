import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Trophy,
  Coins,
  Package,
  Crown,
  Check,
  Lock,
  Sparkles,
  Compass,
  Shield,
} from 'lucide-react';
import { ANIMAL_BY_ID, RARITY_META } from '../data/animals';
import {
  GAME_LOGO_URL,
  GLOBAL_ROAD_MAX_TROPHIES,
  countUnclaimedGlobalRewards,
  getGlobalTrophyRoadMilestones,
  type GlobalRoadMilestone,
} from '../game/trophies';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface GlobalTrophyRoadScreenProps {
  globalTrophies: number;
  highestGlobalTrophies: number;
  claimedGlobalRewards: number[];
  unlockedIds: string[];
  onClaimMilestone: (milestone: GlobalRoadMilestone) => void;
  onBack: () => void;
}

interface RoadChapter {
  id: string;
  title: string;
  rangeLabel: string;
  min: number;
  max: number;
  accent: string;
}

const ROAD_CHAPTERS: RoadChapter[] = [
  { id: 'c1', title: 'Liga Recluta', rangeLabel: '0 – 5k', min: 250, max: 5000, accent: '#38BDF8' },
  { id: 'c2', title: 'Liga Hielo', rangeLabel: '5k – 15k', min: 5250, max: 15000, accent: '#34D399' },
  { id: 'c3', title: 'Liga Vibranium', rangeLabel: '15k – 30k', min: 15250, max: 30000, accent: '#A855F7' },
  { id: 'c4', title: 'Liga Asgard', rangeLabel: '30k – 50k', min: 30250, max: 50000, accent: '#F59E0B' },
  { id: 'c5', title: 'Liga Cósmica', rangeLabel: '50k – 75k', min: 50250, max: 75000, accent: '#FB7185' },
  { id: 'c6', title: 'Liga Infinita', rangeLabel: '75k – 100k', min: 75250, max: 100000, accent: '#FACC15' },
];

function findChapterForTrophies(trophies: number): string {
  for (const ch of ROAD_CHAPTERS) {
    if (trophies <= ch.max) return ch.id;
  }
  return ROAD_CHAPTERS[ROAD_CHAPTERS.length - 1].id;
}

export function GlobalTrophyRoadScreen({
  globalTrophies,
  highestGlobalTrophies,
  claimedGlobalRewards,
  unlockedIds,
  onClaimMilestone,
  onBack,
}: GlobalTrophyRoadScreenProps) {
  const compact = useIsCompactMobile();
  const safeCurrent = Math.max(0, Math.floor(globalTrophies || 0));
  const safePeak = Math.max(safeCurrent, Math.floor(highestGlobalTrophies || 0));
  const claimedSet = useMemo(() => new Set(claimedGlobalRewards), [claimedGlobalRewards]);
  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);

  const allMilestones = useMemo(() => getGlobalTrophyRoadMilestones(), []);

  // Default to the first chapter with an unclaimed reward, otherwise the player's current chapter
  const initialChapterId = useMemo(() => {
    const firstUnclaimed = allMilestones.find(
      (m) => m.trophies <= safePeak && !claimedSet.has(m.trophies),
    );
    if (firstUnclaimed) return findChapterForTrophies(firstUnclaimed.trophies);
    return findChapterForTrophies(safeCurrent);
  }, [allMilestones, safePeak, safeCurrent, claimedSet]);

  const [activeChapterId, setActiveChapterId] = useState<string>(initialChapterId);

  const totalUnclaimed = useMemo(
    () => countUnclaimedGlobalRewards(safePeak, claimedGlobalRewards),
    [safePeak, claimedGlobalRewards],
  );

  const unclaimedByChapter = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ch of ROAD_CHAPTERS) counts[ch.id] = 0;
    for (const m of allMilestones) {
      if (m.trophies <= safePeak && !claimedSet.has(m.trophies)) {
        const cid = findChapterForTrophies(m.trophies);
        counts[cid] = (counts[cid] ?? 0) + 1;
      }
    }
    return counts;
  }, [allMilestones, safePeak, claimedSet]);

  const activeChapter = useMemo(
    () => ROAD_CHAPTERS.find((c) => c.id === activeChapterId) ?? ROAD_CHAPTERS[0],
    [activeChapterId],
  );

  const visibleMilestones = useMemo(
    () =>
      allMilestones.filter(
        (m) => m.trophies >= activeChapter.min && m.trophies <= activeChapter.max,
      ),
    [allMilestones, activeChapter],
  );

  const overallPct = Math.min(100, (safeCurrent / GLOBAL_ROAD_MAX_TROPHIES) * 100);

  const handleJumpToProgress = () => {
    soundEngine.playClick();
    const firstReady = allMilestones.find(
      (m) => m.trophies <= safePeak && !claimedSet.has(m.trophies),
    );
    setActiveChapterId(findChapterForTrophies(firstReady ? firstReady.trophies : safeCurrent));
  };

  return (
    <div
      className={`relative z-10 flex flex-col h-full w-full max-w-6xl mx-auto overflow-hidden ${
        compact ? 'px-2 pt-1.5 pb-1.5' : 'px-3 sm:px-5 pt-3 pb-3'
      }`}
    >
      {/* ==================== DECORATED TOP BANNER ==================== */}
      <div
        className={`relative bg-gradient-to-r from-[#1A1338]/95 via-[#131D3D]/95 to-[#1F1634]/95 border-2 border-amber-400/80 rounded-sm shadow-2xl shrink-0 overflow-hidden ${
          compact ? 'p-2 mb-1.5' : 'p-3 sm:p-4 mb-2.5'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onBack();
              }}
              className={`flex items-center gap-1.5 font-pixel bg-[#1B2348] hover:bg-sky-500 hover:text-slate-950 text-sky-200 border border-sky-400/60 rounded-sm cursor-pointer shrink-0 transition-colors ${
                compact ? 'px-2 py-1 text-[8px]' : 'px-3 py-1.5 text-[10px]'
              }`}
            >
              <ArrowLeft className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
              <span>MENÚ</span>
            </button>

            <img
              src={GAME_LOGO_URL}
              alt="Avengers Hockey"
              draggable={false}
              className={`rounded-sm border-2 border-amber-300 object-cover shrink-0 shadow-md ${
                compact ? 'w-7 h-7' : 'w-10 h-10'
              }`}
            />

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Trophy className={compact ? 'w-3.5 h-3.5 text-amber-300' : 'w-5 h-5 text-amber-300'} />
                <h1
                  className={`font-pixel text-white tracking-wide truncate ${
                    compact ? 'text-[10px]' : 'text-sm sm:text-lg'
                  }`}
                >
                  CAMINO DE TROFEOS GLOBAL
                </h1>
              </div>
              <div
                className={`font-mono text-amber-200/85 truncate ${
                  compact ? 'text-[8px]' : 'text-[10px] sm:text-xs'
                }`}
              >
                Recompensas cada 250 copas hasta 100.000 · IA (+8 / -4) y Online (+8 / según rango)
              </div>
            </div>
          </div>

          {/* Right: Current Trophies + Jump Button */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              className={`flex items-center gap-2 bg-[#0B1024]/95 border-2 border-amber-400/75 rounded-sm ${
                compact ? 'px-2 py-1' : 'px-3 py-1.5'
              }`}
            >
              <Trophy className={compact ? 'w-3.5 h-3.5 text-amber-300' : 'w-5 h-5 text-amber-300'} />
              <div className="leading-none">
                <div
                  className={`font-mono font-bold text-amber-300 tabular-nums ${
                    compact ? 'text-xs' : 'text-base sm:text-lg'
                  }`}
                >
                  {safeCurrent.toLocaleString('es-ES')}
                </div>
                <div className="font-mono text-[8px] text-slate-300 tabular-nums mt-0.5">
                  Récord: {safePeak.toLocaleString('es-ES')} / 100.000
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleJumpToProgress}
              title="Ir a tu capítulo actual o siguiente recompensa lista"
              className={`relative overflow-hidden flex items-center gap-1 font-pixel rounded-sm border-2 cursor-pointer transition-transform active:scale-95 ${
                totalUnclaimed > 0
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 border-white shadow-[0_0_14px_rgba(250,204,21,0.55)]'
                  : 'bg-[#192347] hover:bg-[#233163] text-sky-200 border-sky-400/50'
              } ${compact ? 'px-2 py-1.5 text-[8px]' : 'px-3 py-2 text-[9px]'}`}
            >
              {totalUnclaimed > 0 && (
                <span
                  aria-hidden="true"
                  className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/55 to-transparent"
                />
              )}
              <Compass className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10">
                {totalUnclaimed > 0 ? `RECLAMAR (${totalUnclaimed})` : 'MI PROGRESO'}
              </span>
            </button>
          </div>
        </div>

        {/* Global 0 -> 100,000 Progress Bar */}
        <div className={compact ? 'mt-1.5' : 'mt-2.5'}>
          <div className="flex items-center justify-between font-mono text-[9px] text-slate-300 mb-0.5 tabular-nums">
            <span>Progreso total: {overallPct.toFixed(1)}%</span>
            <span>
              Reclamadas: {claimedGlobalRewards.length} / {allMilestones.length}
            </span>
          </div>
          <div className="relative w-full h-2.5 bg-[#070B1A] border border-amber-400/40 rounded-sm overflow-hidden">
            <div
              className="relative h-full overflow-hidden bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(0.6, overallPct)}%` }}
            >
              <span
                aria-hidden="true"
                className="animate-progress-glint pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ==================== CHAPTER TABS (0-5k ... 75k-100k) ==================== */}
      <div className={`flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0 ${compact ? 'mb-1' : 'mb-2'}`}>
        {ROAD_CHAPTERS.map((ch) => {
          const active = ch.id === activeChapter.id;
          const readyCount = unclaimedByChapter[ch.id] ?? 0;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveChapterId(ch.id);
              }}
              style={{
                borderColor: active ? ch.accent : 'rgba(148,163,184,0.28)',
                backgroundColor: active ? `${ch.accent}24` : '#11162D',
              }}
              className={`relative flex items-center gap-1.5 rounded-sm border-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                compact ? 'px-2 py-1' : 'px-3 py-1.5'
              }`}
            >
              <span
                className={`font-pixel ${compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'}`}
                style={{ color: active ? '#FFFFFF' : ch.accent }}
              >
                {ch.rangeLabel}
              </span>
              {!compact && (
                <span className="text-[10px] text-slate-300/85 hidden sm:inline">
                  · {ch.title}
                </span>
              )}
              {readyCount > 0 && (
                <span className="animate-badge-wobble px-1.5 py-0.5 bg-amber-400 text-slate-950 font-mono font-bold text-[8px] rounded-sm shadow">
                  {readyCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== MILESTONES GRID (EVERY 250 TROPHIES) ==================== */}
      <div className="flex-1 overflow-y-auto pr-1 pb-4">
        <div
          className={`grid ${
            compact
              ? 'grid-cols-3 gap-1.5'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5'
          }`}
        >
          {visibleMilestones.map((m, idx) => {
            const reached = safePeak >= m.trophies;
            const claimed = claimedSet.has(m.trophies);
            const canClaim = reached && !claimed;
            const missing = Math.max(0, m.trophies - safeCurrent);

            const rewardHero = m.heroId ? ANIMAL_BY_ID[m.heroId] : null;
            const heroAlreadyOwned = rewardHero ? unlockedSet.has(rewardHero.id) : false;
            const heroRarityMeta = rewardHero ? RARITY_META[rewardHero.rarity] : null;

            const isSpecial = m.kind === 'hero' || m.kind === 'mega';
            const borderCol = canClaim
              ? '#FACC15'
              : claimed
                ? '#34D39988'
                : m.kind === 'mega'
                  ? '#F59E0B88'
                  : m.kind === 'hero' && heroRarityMeta
                    ? `${heroRarityMeta.color}99`
                    : m.kind === 'pack'
                      ? '#38BDF866'
                      : 'rgba(148,163,184,0.26)';

            return (
              <div
                key={`${activeChapter.id}-${m.trophies}`}
                style={{
                  borderColor: borderCol,
                  animationDelay: `${Math.min(idx, 12) * 24}ms`,
                }}
                className={`animate-stat-tile relative overflow-hidden flex flex-col justify-between rounded-sm border-2 transition-transform duration-150 hover:-translate-y-0.5 ${
                  compact ? 'p-1.5' : 'p-2.5'
                } ${
                  canClaim
                    ? 'bg-gradient-to-b from-amber-500/25 via-[#1C2347] to-[#11162F] shadow-[0_0_16px_rgba(250,204,21,0.35)]'
                    : claimed
                      ? 'bg-[#0E1E26]/85'
                      : isSpecial
                        ? 'bg-gradient-to-b from-[#1B173D]/95 to-[#0D1226]/95'
                        : 'bg-[#10152B]/90'
                }`}
              >
                {/* Rotating golden rays on claimable or special milestones */}
                {(canClaim || m.kind === 'mega') && (
                  <div
                    aria-hidden="true"
                    className="animate-victory-rays pointer-events-none absolute -inset-10 opacity-20"
                    style={{
                      background:
                        'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.7) 0deg 15deg, transparent 15deg 32deg)',
                    }}
                  />
                )}

                {/* Top checkpoint trophy bar */}
                <div className="relative z-10 flex items-center justify-between gap-1 border-b border-slate-600/30 pb-1 mb-1.5">
                  <span
                    className={`inline-flex items-center gap-1 font-mono font-bold tabular-nums ${
                      reached ? 'text-amber-300' : 'text-slate-300'
                    } ${compact ? 'text-[9px]' : 'text-xs'}`}
                  >
                    <Trophy className={compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'} />
                    {m.trophies.toLocaleString('es-ES')}
                  </span>

                  {claimed ? (
                    <span className="inline-flex items-center gap-0.5 text-emerald-300 font-pixel text-[7px]">
                      <Check className="w-3 h-3" />
                      OK
                    </span>
                  ) : canClaim ? (
                    <span className="text-amber-300 font-pixel text-[7px] animate-pulse">
                      ¡LISTO!
                    </span>
                  ) : (
                    <span className="font-mono text-[8px] text-slate-400 tabular-nums">
                      -{missing.toLocaleString('es-ES')}
                    </span>
                  )}
                </div>

                {/* Center reward showcase */}
                <div className="relative z-10 flex flex-col items-center text-center my-1 min-h-[68px] justify-center">
                  {m.kind === 'hero' && rewardHero && heroRarityMeta ? (
                    <>
                      <span
                        style={{ color: heroRarityMeta.color, borderColor: `${heroRarityMeta.color}77` }}
                        className="px-1.5 py-0.5 bg-[#0A0E1F] border rounded-sm font-mono font-bold text-[7px] mb-1"
                      >
                        <Shield className="w-2.5 h-2.5 inline mr-0.5" />
                        {heroRarityMeta.label.toUpperCase()}
                      </span>
                      <div className="relative flex items-center justify-center">
                        <span
                          aria-hidden="true"
                          className="animate-hero-halo pointer-events-none absolute -inset-1 rounded-full blur-md"
                          style={{
                            background: `radial-gradient(circle, ${heroRarityMeta.color}66 0%, transparent 72%)`,
                          }}
                        />
                        <PixelAnimalCanvas
                          player={rewardHero}
                          size={compact ? 42 : 56}
                          animate
                          action={canClaim ? 'celebrate' : 'showcase'}
                          abilityActive={canClaim}
                          className="relative z-10"
                        />
                      </div>
                      <div
                        className={`font-pixel text-white truncate w-full mt-0.5 ${
                          compact ? 'text-[8px]' : 'text-[10px]'
                        }`}
                      >
                        {rewardHero.name}
                      </div>
                      {heroAlreadyOwned && (
                        <div className="font-mono text-[8px] text-amber-300">
                          Ya lo tienes → +600 mon.
                        </div>
                      )}
                    </>
                  ) : m.kind === 'mega' ? (
                    <>
                      <div className="animate-float-gentle w-11 h-11 rounded-sm bg-gradient-to-br from-amber-400 via-yellow-300 to-rose-500 flex items-center justify-center border-2 border-white shadow-[0_0_16px_rgba(250,204,21,0.6)] mb-1">
                        <Crown className="w-6 h-6 text-slate-950" />
                      </div>
                      <div
                        className={`font-pixel text-amber-200 leading-snug ${
                          compact ? 'text-[7px]' : 'text-[9px]'
                        }`}
                      >
                        MEGA HITO
                      </div>
                      <div
                        className={`font-mono font-bold text-white mt-0.5 ${
                          compact ? 'text-[8px]' : 'text-[10px]'
                        }`}
                      >
                        {m.label}
                      </div>
                    </>
                  ) : m.kind === 'pack' ? (
                    <>
                      <div
                        className={`w-10 h-10 rounded-sm bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center border-2 border-sky-200 shadow-md mb-1 ${
                          canClaim ? 'animate-float-gentle shadow-[0_0_16px_rgba(56,189,248,0.65)]' : ''
                        }`}
                      >
                        <Package className="w-5 h-5 text-white" />
                      </div>
                      <div
                        className={`font-pixel text-sky-200 leading-snug ${
                          compact ? 'text-[8px]' : 'text-[9px]'
                        }`}
                      >
                        {m.label}
                      </div>
                    </>
                  ) : (
                    <>
                      <div
                        className={`w-9 h-9 rounded-sm bg-amber-500/20 border border-amber-400/70 flex items-center justify-center mb-1 ${
                          canClaim ? 'animate-float-gentle shadow-[0_0_14px_rgba(251,191,36,0.55)]' : ''
                        }`}
                      >
                        <Coins className="w-5 h-5 text-amber-300" />
                      </div>
                      <div
                        className={`font-mono font-bold text-amber-200 tabular-nums ${
                          compact ? 'text-[9px]' : 'text-xs'
                        }`}
                      >
                        {m.label}
                      </div>
                    </>
                  )}
                </div>

                {/* Bottom Action Button / Status */}
                <div className="relative z-10 mt-1.5">
                  {canClaim ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playAbility();
                        onClaimMilestone(m);
                      }}
                      className={`relative overflow-hidden w-full flex items-center justify-center gap-1 font-pixel bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 hover:brightness-110 active:translate-y-0.5 text-slate-950 border-2 border-white rounded-sm shadow-md cursor-pointer ${
                        compact ? 'py-1 text-[8px]' : 'py-1.5 text-[9px]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                      />
                      <Sparkles className="relative z-10 w-3 h-3 shrink-0" />
                      <span className="relative z-10">RECLAMAR</span>
                    </button>
                  ) : claimed ? (
                    <div
                      className={`w-full flex items-center justify-center gap-1 font-pixel bg-emerald-950/70 text-emerald-300 border border-emerald-500/40 rounded-sm ${
                        compact ? 'py-1 text-[7px]' : 'py-1.5 text-[8px]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>RECLAMADO</span>
                    </div>
                  ) : (
                    <div
                      className={`w-full flex items-center justify-center gap-1 font-mono bg-[#0B0F20] text-slate-400 border border-slate-700/60 rounded-sm ${
                        compact ? 'py-1 text-[8px]' : 'py-1.5 text-[9px]'
                      }`}
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span>Bloqueado</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
