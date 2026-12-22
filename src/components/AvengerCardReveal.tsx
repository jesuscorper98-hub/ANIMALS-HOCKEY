import { Shield, Zap, Crosshair, Hand, Eye, Sparkles, Snowflake } from 'lucide-react';
import { RARITY_META } from '../data/animals';
import type { AnimalPlayer } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { MjolnirIcon } from './MjolnirIcon';

interface AvengerCardRevealProps {
  player: AnimalPlayer;
  isNew?: boolean;
  pointsAwarded?: number;
  compact?: boolean;
  dramatic?: boolean;
}

/**
 * Full 2D Pixel-Art Collectible Avenger Trading Card displayed when opening packs.
 * Shows animated sprite, name, rarity, all 3 stats with bars, and the character's ability & effect!
 */
export function AvengerCardReveal({
  player,
  isNew = false,
  pointsAwarded,
  compact = false,
  dramatic = false,
}: AvengerCardRevealProps) {
  const meta = RARITY_META[player.rarity];

  const statsList =
    player.isGoalkeeper && player.gkStats
      ? [
          { label: 'VEL', value: player.gkStats.speed, color: '#38BDF8', Icon: Zap },
          { label: 'PAR', value: player.gkStats.diving, color: '#F59E0B', Icon: Hand },
          { label: 'REF', value: player.gkStats.reflexes, color: '#34D399', Icon: Eye },
        ]
      : [
          { label: 'FUE', value: player.stats.strength, color: '#F59E0B', Icon: Shield },
          { label: 'VEL', value: player.stats.speed, color: '#38BDF8', Icon: Zap },
          { label: 'TIR', value: player.stats.shooting, color: '#FB7185', Icon: Crosshair },
        ];

  return (
    <div
      style={{
        borderColor: meta.color,
        boxShadow: isNew
          ? `0 0 28px ${meta.color}88, inset 0 0 18px ${meta.color}33`
          : `0 6px 18px rgba(0,0,0,0.6)`,
      }}
      className={`relative flex flex-col justify-between rounded-sm border-2 bg-gradient-to-b from-[#1A1636] via-[#101832] to-[#0A1022] overflow-hidden ${
        dramatic ? 'animate-legendary-reveal' : 'animate-card-reveal'
      } ${compact ? 'p-2' : 'p-3'}`}
    >
      {/* Top rarity banner shimmer */}
      <div
        style={{ backgroundColor: meta.color }}
        className="absolute top-0 inset-x-0 h-1"
      />

      {/* Holographic gloss sweep for newly unlocked Avengers */}
      {isNew && (
        <div className="absolute inset-y-0 w-12 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-foil-shimmer pointer-events-none" />
      )}

      {/* Card Header: Rarity + New/Points Badge */}
      <div className="relative z-10 flex items-center justify-between gap-1 mb-1">
        <span
          style={{ color: '#081322', backgroundColor: meta.color }}
          className="font-pixel text-[8px] px-1.5 py-0.5 rounded-[1px] tracking-tight"
        >
          {meta.shortLabel}
        </span>
        {isNew ? (
          <span className="inline-flex items-center gap-0.5 font-pixel text-[8px] px-1.5 py-0.5 bg-amber-400 text-slate-950 rounded-[1px] animate-pulse">
            <Sparkles className="w-2.5 h-2.5" />
            ¡NUEVO!
          </span>
        ) : pointsAwarded ? (
          <span className="inline-flex items-center gap-0.5 font-mono font-bold text-[10px] px-1.5 py-0.5 bg-sky-500/25 border border-sky-400/60 text-sky-200 rounded-[1px] tabular-nums">
            <MjolnirIcon size={11} />+{pointsAwarded}
          </span>
        ) : null}
      </div>

      {/* Animated 2D Pixel Sprite Stage */}
      <div
        style={{
          borderColor: `${meta.color}55`,
          background: `radial-gradient(circle at 50% 45%, ${meta.color}38 0%, rgba(10,16,34,0.95) 72%)`,
        }}
        className="relative z-10 flex flex-col items-center justify-center border rounded-sm py-1.5 px-1 my-1"
      >
        <img
          src="/assets/aistudio/7950A517-ECA3-425F-A272-8E16FB0A730C_7412b41e.jpeg"
          alt="Avengers Hockey"
          draggable={false}
          className={`absolute top-1 right-1 rounded-[2px] border border-white/75 shadow object-cover opacity-90 ${
            compact ? 'w-4 h-4' : 'w-5 h-5'
          }`}
        />
        <PixelAnimalCanvas
          player={player}
          size={compact ? 64 : isNew ? 104 : 78}
          animate
          action={isNew ? 'celebrate' : 'idle'}
        />
        <div className="w-full text-center mt-1">
          <div
            className={`font-pixel text-white truncate ${
              compact ? 'text-[9px]' : isNew ? 'text-sm' : 'text-[11px]'
            }`}
          >
            {player.name}
          </div>
          <div className="text-[9px] font-mono text-slate-300/85 truncate">
            {player.isGoalkeeper ? (
              <span className="text-amber-300 font-bold">PORTERO</span>
            ) : (
              <span className={player.alignment === 'heroe' ? 'text-emerald-300' : 'text-rose-400'}>
                {player.role.toUpperCase()}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 3 Stats with Numbers & Crisp Pixel Bars */}
      <div className="relative z-10 space-y-1 my-1">
        {statsList.map(({ label, value, color, Icon }) => (
          <div key={label} className="flex items-center gap-1.5">
            <Icon className="w-3 h-3 shrink-0" style={{ color }} />
            <span className="font-mono text-[9px] text-slate-300 w-6 shrink-0">{label}</span>
            <div className="flex-1 h-1.5 bg-[#060914] border border-slate-700/70 overflow-hidden">
              <div
                className="h-full"
                style={{ width: `${Math.min(100, value)}%`, backgroundColor: color }}
              />
            </div>
            <span className="font-mono font-bold text-[10px] text-white tabular-nums w-5 text-right">
              {value}
            </span>
          </div>
        ))}
      </div>

      {/* Unique Ability Box (name + what it does) */}
      <div
        style={{ borderColor: `${meta.color}44` }}
        className="relative z-10 mt-1 bg-[#080D1D]/95 border rounded-sm p-1.5"
      >
        {player.isGoalkeeper || !player.ability ? (
          <>
            <div className="flex items-center gap-1 font-pixel text-[8px] text-amber-300">
              <Hand className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">PORTERO · STATS POR RAREZA</span>
            </div>
            <p className="text-[9px] text-slate-300/85 leading-snug mt-0.5 line-clamp-2">
              Sin habilidad ni mejoras: sus estadísticas fijas dependen de su rareza.
            </p>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1 font-pixel text-[8px] text-white">
              <Snowflake
                className="w-2.5 h-2.5 shrink-0"
                style={{ color: player.ability.color }}
              />
              <span className="truncate">{player.ability.name}</span>
            </div>
            <p className="text-[9px] text-slate-300/85 leading-snug mt-0.5 line-clamp-2">
              {player.ability.description}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
