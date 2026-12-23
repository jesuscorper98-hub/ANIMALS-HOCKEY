import { Trophy } from 'lucide-react';
import {
  GAME_LOGO_URL,
  getHeroRank,
  getRankVisual,
} from '../game/trophies';

interface AvengerRankCrestProps {
  trophies: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showTrophies?: boolean;
  hasClaimable?: boolean;
  className?: string;
}

/**
 * Ornate per-Avenger Rank Frame displayed above each Avenger card & on Profile:
 * - Distinct rank color on LEFT & RIGHT wings/sides
 * - Official Game Logo centered in the emblem frame
 * - Rank label ("RANGO X") anchored cleanly at the bottom
 */
export function AvengerRankCrest({
  trophies,
  size = 'sm',
  showTrophies = true,
  hasClaimable = false,
  className = '',
}: AvengerRankCrestProps) {
  const safeTrophies = Math.max(0, Math.floor(trophies || 0));
  const rank = getHeroRank(safeTrophies);
  const theme = getRankVisual(rank);

  const isXs = size === 'xs';
  const isSm = size === 'sm';
  const isLg = size === 'lg';

  const logoSize = isXs ? 14 : isSm ? 18 : isLg ? 28 : 22;
  const sideW = isXs ? 5 : isSm ? 7 : isLg ? 11 : 9;

  return (
    <div
      style={{
        borderColor: theme.borderColor,
        background: `linear-gradient(180deg, ${theme.bgFrom} 0%, ${theme.bgTo} 100%)`,
        boxShadow: theme.isPrismatic
          ? `0 0 14px ${theme.sideGlow}, inset 0 0 8px rgba(255,255,255,0.22)`
          : `0 2px 8px ${theme.sideGlow}`,
      }}
      className={`relative inline-flex items-stretch overflow-hidden rounded-sm border select-none ${
        isXs ? 'w-full' : isSm ? 'w-full' : ''
      } ${className}`}
    >
      {/* Left Distinct Rank-Colored Wing */}
      <div
        aria-hidden="true"
        style={{
          width: sideW,
          background: theme.isPrismatic
            ? 'linear-gradient(180deg, #FACC15 0%, #38BDF8 50%, #F472B6 100%)'
            : `linear-gradient(180deg, ${theme.borderColor} 0%, ${theme.sideColor} 65%, ${theme.bgTo} 100%)`,
        }}
        className="shrink-0 relative"
      >
        <div
          className="absolute inset-y-0 right-0 w-[1px] bg-white/40"
        />
      </div>

      {/* Center Emblem: Game Logo + Trophies + Rank Label Below */}
      <div
        className={`flex-1 flex flex-col items-center justify-center min-w-0 ${
          isXs
            ? 'px-1 py-0.5'
            : isSm
              ? 'px-1.5 py-1'
              : isLg
                ? 'px-3.5 py-2'
                : 'px-2.5 py-1.5'
        }`}
      >
        <div className="flex items-center justify-center gap-1.5">
          <img
            src={GAME_LOGO_URL}
            alt="Logo Avengers Hockey"
            draggable={false}
            style={{
              width: logoSize,
              height: logoSize,
              borderColor: theme.sideColor,
            }}
            className="rounded-[2px] border object-cover shrink-0 shadow-sm"
          />
          {showTrophies && (
            <span
              className={`inline-flex items-center gap-0.5 font-mono font-bold tabular-nums leading-none text-amber-300 ${
                isXs ? 'text-[8px]' : isSm ? 'text-[10px]' : isLg ? 'text-sm' : 'text-xs'
              }`}
            >
              <Trophy className={isXs ? 'w-2.5 h-2.5' : isLg ? 'w-4 h-4' : 'w-3 h-3'} />
              <span>{safeTrophies.toLocaleString('es-ES')}</span>
            </span>
          )}
        </div>

        {/* Bottom Rank Plate */}
        <div
          style={{
            color: theme.textColor,
            borderColor: `${theme.sideColor}66`,
          }}
          className={`w-full text-center font-pixel leading-none border-t mt-0.5 pt-0.5 truncate ${
            isXs
              ? 'text-[6.5px]'
              : isSm
                ? 'text-[8px]'
                : isLg
                  ? 'text-[11px] pt-1 mt-1'
                  : 'text-[9px]'
          }`}
        >
          RANGO {rank}
        </div>
      </div>

      {/* Right Distinct Rank-Colored Wing */}
      <div
        aria-hidden="true"
        style={{
          width: sideW,
          background: theme.isPrismatic
            ? 'linear-gradient(180deg, #F472B6 0%, #38BDF8 50%, #FACC15 100%)'
            : `linear-gradient(180deg, ${theme.borderColor} 0%, ${theme.sideColor} 65%, ${theme.bgTo} 100%)`,
        }}
        className="shrink-0 relative"
      >
        <div
          className="absolute inset-y-0 left-0 w-[1px] bg-white/40"
        />
      </div>

      {/* Unclaimed Reward Indicator */}
      {hasClaimable && (
        <span
          title="¡Recompensa de Camino de Trofeos lista para reclamar!"
          className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 border border-slate-950 shadow-[0_0_8px_rgba(250,204,21,0.95)]"
        />
      )}
    </div>
  );
}
