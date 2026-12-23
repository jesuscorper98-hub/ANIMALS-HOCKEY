import { useMemo } from 'react';
import {
  X,
  Trophy,
  Coins,
  Package,
  Tag,
  Sparkles,
  Check,
  Lock,
  Infinity as InfinityIcon,
  Crown,
  Globe,
} from 'lucide-react';
import { RARITY_META } from '../data/animals';
import {
  HERO_ROAD_MAX_REWARD_TROPHIES,
  getHeroRank,
  getHeroRankProgress,
  getHeroTrophyRoadMilestones,
  getOnlineLossForRank,
  getRankVisual,
  type HeroRoadMilestone,
} from '../game/trophies';
import type { AnimalPlayer } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { AvengerRankCrest } from './AvengerRankCrest';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface HeroTrophyRoadModalProps {
  character: AnimalPlayer;
  trophies: number;
  claimedMilestones: number[];
  onClaimMilestone: (charId: string, milestone: HeroRoadMilestone) => void;
  onClose: () => void;
}

export function HeroTrophyRoadModal({
  character,
  trophies,
  claimedMilestones,
  onClaimMilestone,
  onClose,
}: HeroTrophyRoadModalProps) {
  const compact = useIsCompactMobile();
  const safeTrophies = Math.max(0, Math.floor(trophies || 0));
  const progress = getHeroRankProgress(safeTrophies);
  const theme = getRankVisual(progress.rank);
  const lossRate = getOnlineLossForRank(progress.rank);
  const rarityMeta = RARITY_META[character.rarity];

  const milestones = useMemo(
    () => getHeroTrophyRoadMilestones(character.id),
    [character.id],
  );
  const claimedSet = useMemo(() => new Set(claimedMilestones), [claimedMilestones]);

  const unclaimedReady = useMemo(
    () => milestones.filter((m) => safeTrophies >= m.trophies && !claimedSet.has(m.trophies)),
    [milestones, safeTrophies, claimedSet],
  );

  const renderRewardIcon = (m: HeroRoadMilestone) => {
    if (m.kind === 'coins') {
      return (
        <div className="w-10 h-10 rounded-sm bg-amber-500/20 border border-amber-400/60 flex items-center justify-center shrink-0">
          <Coins className="w-5 h-5 text-amber-300" />
        </div>
      );
    }
    if (m.kind === 'pack') {
      return (
        <div className="w-10 h-10 rounded-sm bg-sky-500/20 border border-sky-400/60 flex items-center justify-center shrink-0">
          <Package className="w-5 h-5 text-sky-300" />
        </div>
      );
    }
    if (m.kind === 'hero_title') {
      return (
        <div className="w-10 h-10 rounded-sm bg-violet-500/25 border border-violet-400/70 flex items-center justify-center shrink-0">
          <Tag className="w-5 h-5 text-violet-300" />
        </div>
      );
    }
    if (m.kind === 'hero_avatar' && m.avatarValue) {
      return (
        <PlayerAvatarBadge
          avatarType="sprite"
          avatarValue={m.avatarValue}
          size={40}
        />
      );
    }
    return (
      <div className="w-10 h-10 rounded-sm bg-gradient-to-br from-amber-400/35 to-rose-500/35 border border-yellow-300 flex items-center justify-center shrink-0">
        <Crown className="w-5 h-5 text-yellow-300" />
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#050915]/90 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ borderColor: theme.borderColor }}
        className="relative w-full max-w-4xl max-h-[94vh] flex flex-col bg-gradient-to-br from-[#141736] via-[#0F1630] to-[#091124] border-2 rounded-sm shadow-2xl overflow-hidden"
      >
        {/* Header Showcase */}
        <div className="flex items-center justify-between gap-3 px-3 sm:px-5 py-2.5 sm:py-3 border-b border-sky-400/25 bg-[#0A1024]/95 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              style={{ borderColor: rarityMeta.color }}
              className="p-1 bg-[#111834] border-2 rounded-sm shrink-0"
            >
              <PixelAnimalCanvas player={character} size={compact ? 42 : 56} animate />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-[9px] sm:text-[10px] text-sky-300 flex items-center gap-1">
                  <Globe className="w-3 h-3 text-emerald-400" />
                  CAMINO INDIVIDUAL · SOLO ONLINE
                </span>
                <span className="text-slate-500">·</span>
                <span className="font-mono text-[9px] sm:text-[10px] text-amber-300 tabular-nums">
                  +8 victoria / -{lossRate} derrota (Rango {progress.rank})
                </span>
              </div>
              <h2 className={`font-pixel text-white truncate ${compact ? 'text-xs' : 'text-base sm:text-lg'}`}>
                {character.name}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-28 sm:w-44 h-2 bg-[#080C1B] border border-sky-400/35 overflow-hidden rounded-xs">
                  <div
                    style={{
                      width: `${progress.pct}%`,
                      backgroundColor: theme.sideColor,
                    }}
                    className="h-full transition-all duration-300"
                  />
                </div>
                <span className="font-mono text-[10px] text-slate-200 tabular-nums">
                  {safeTrophies.toLocaleString('es-ES')} / {progress.nextRankAt.toLocaleString('es-ES')} 🏆 (Rango {progress.rank + 1})
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <AvengerRankCrest
              trophies={safeTrophies}
              size={compact ? 'sm' : 'md'}
              showTrophies
              hasClaimable={unclaimedReady.length > 0}
            />
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              aria-label="Cerrar camino de trofeos del vengador"
              className="p-1.5 bg-[#1B2346] hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-500/40 rounded-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unlimited Ranks Prestige Strip */}
        {safeTrophies >= HERO_ROAD_MAX_REWARD_TROPHIES && (
          <div className="px-4 py-2 bg-gradient-to-r from-indigo-950 via-purple-950/90 to-amber-950/80 border-b border-yellow-400/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 text-xs text-yellow-200 font-semibold">
              <InfinityIcon className="w-4 h-4 text-yellow-300 shrink-0" />
              <span>
                ¡Maestría de 1.000 copas superada! Sigue ganando Online para subir rangos infinitos (Rango actual: {getHeroRank(safeTrophies)}).
              </span>
            </div>
          </div>
        )}

        {/* Milestones Grid (50 -> 1,000 going 50 by 50) */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
            <div className="text-slate-300">
              Recompensas cada <strong className="text-amber-300">50 trofeos</strong> hasta las{' '}
              <strong className="text-amber-300">1.000 copas</strong> (Rango 1 → Rango 20). Rangos ilimitados después.
            </div>
            <div className="font-mono text-[11px] text-emerald-300 tabular-nums">
              {claimedSet.size} / {milestones.length} reclamadas
            </div>
          </div>

          <div
            className={`grid gap-2 ${
              compact
                ? 'grid-cols-2'
                : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
            }`}
          >
            {milestones.map((m) => {
              const reached = safeTrophies >= m.trophies;
              const claimed = claimedSet.has(m.trophies);
              const canClaim = reached && !claimed;
              const rankTheme = getRankVisual(m.rank);
              const isSpecial =
                m.kind === 'hero_title' || m.kind === 'hero_avatar' || m.kind === 'mega';

              return (
                <div
                  key={m.trophies}
                  style={{
                    borderColor: canClaim
                      ? '#FACC15'
                      : claimed
                        ? 'rgba(52,211,153,0.45)'
                        : isSpecial
                          ? `${rankTheme.sideColor}99`
                          : 'rgba(148,163,184,0.22)',
                  }}
                  className={`flex flex-col justify-between p-2.5 rounded-sm border-2 transition-colors ${
                    canClaim
                      ? 'bg-gradient-to-b from-amber-500/20 via-[#192145] to-[#0E152E] shadow-[0_0_16px_rgba(250,204,21,0.3)]'
                      : claimed
                        ? 'bg-[#0C1C28]/90 opacity-85'
                        : 'bg-[#0D1328]/95'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span
                        style={{ color: rankTheme.textColor }}
                        className="font-pixel text-[9px]"
                      >
                        RANGO {m.rank}
                      </span>
                      <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[10px] text-amber-300 tabular-nums">
                        <Trophy className="w-3 h-3" />
                        {m.trophies}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      {renderRewardIcon(m)}
                      <div className="min-w-0">
                        <div className="font-mono text-[9px] text-slate-400">
                          {m.kind === 'hero_title'
                            ? 'TÍTULO EXCLUSIVO'
                            : m.kind === 'hero_avatar'
                              ? 'FOTO EXCLUSIVA'
                              : m.kind === 'pack'
                                ? 'SOBRE GRATIS'
                                : m.kind === 'mega'
                                  ? 'MAESTRÍA 1.000'
                                  : 'MONEDAS'}
                        </div>
                        <div className="text-xs font-semibold text-white leading-tight mt-0.5">
                          {m.label}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-slate-700/50">
                    {claimed ? (
                      <div className="flex items-center justify-center gap-1 py-1 text-[10px] font-pixel text-emerald-300">
                        <Check className="w-3.5 h-3.5" />
                        <span>RECLAMADO</span>
                      </div>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playAbility();
                          onClaimMilestone(character.id, m);
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 font-pixel text-[9px] bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-110 text-slate-950 border border-white rounded-sm cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>RECLAMAR</span>
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-1 py-1 text-[10px] font-mono text-slate-400 tabular-nums">
                        <Lock className="w-3 h-3" />
                        <span>Faltan {(m.trophies - safeTrophies).toLocaleString('es-ES')} 🏆</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
