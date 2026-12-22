import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Coins,
  Sparkles,
  ChevronRight,
  Check,
  Crown,
} from 'lucide-react';
import { ANIMAL_BY_ID, RARITY_META } from '../data/animals';
import type { AnimalPlayer, PackOpenResult } from '../types/game';
import { AvengerPackArt } from './AvengerPackArt';
import { AvengerCardReveal } from './AvengerCardReveal';
import { HeroUnlockCutscene } from './HeroUnlockCutscene';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { MjolnirIcon } from './MjolnirIcon';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface PackOpeningModalProps {
  mode: 'starter' | 'shop';
  starterPlayers?: AnimalPlayer[];
  packResult?: PackOpenResult | null;
  leveledById: Record<string, AnimalPlayer>;
  onComplete: () => void;
}

type Stage =
  | 'entering'
  | 'ready'
  | 'shaking'
  | 'ripping'
  | 'hero_cutscene'
  | 'new_spotlight'
  | 'summary';

interface BurstShard {
  id: number;
  sx: string;
  sy: string;
  sr: string;
  size: number;
  isPrimary: boolean;
}

export function PackOpeningModal({
  mode,
  starterPlayers = [],
  packResult = null,
  leveledById,
  onComplete,
}: PackOpeningModalProps) {
  const compact = useIsCompactMobile();
  const [stage, setStage] = useState<Stage>('entering');
  const [starterRevealCount, setStarterRevealCount] = useState(0);
  const [burstKey, setBurstKey] = useState(0);

  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const hasNewHero = mode === 'shop' && Boolean(packResult?.newCharacter);
  const newHero: AnimalPlayer | null =
    hasNewHero && packResult?.newCharacter
      ? leveledById[packResult.newCharacter.id] ?? packResult.newCharacter
      : null;

  // 24 deterministic radial pixel shards for the explosive hero reveal burst
  const burstShards = useMemo<BurstShard[]>(() => {
    return Array.from({ length: 24 }, (_, idx) => {
      const angle = (idx / 24) * Math.PI * 2 + (idx % 2 === 0 ? 0.08 : -0.06);
      const dist = (compact ? 115 : 195) + ((idx * 37) % (compact ? 85 : 145));
      return {
        id: idx,
        sx: `${Math.round(Math.cos(angle) * dist)}px`,
        sy: `${Math.round(Math.sin(angle) * dist)}px`,
        sr: `${((idx % 2 === 0 ? 1 : -1) * (140 + idx * 19))}deg`,
        size: idx % 3 === 0 ? 12 : idx % 2 === 0 ? 9 : 6,
        isPrimary: idx % 2 === 0,
      };
    });
  }, [compact]);

  // Entrance drop animation -> ready to tap
  useEffect(() => {
    const t = window.setTimeout(() => {
      setStage('ready');
    }, 620);
    return () => window.clearTimeout(t);
  }, []);

  // Starter pack sequential card reveal cascade
  useEffect(() => {
    if (mode !== 'starter' || stage !== 'summary') return;
    if (starterRevealCount >= starterPlayers.length) return;
    const t = window.setTimeout(() => {
      soundEngine.playAbility();
      setStarterRevealCount((c) => Math.min(starterPlayers.length, c + 1));
    }, 340);
    return () => window.clearTimeout(t);
  }, [mode, stage, starterRevealCount, starterPlayers.length]);

  const handleCutsceneFinish = useCallback(() => {
    clearTimers();
    setBurstKey((k) => k + 1);
    soundEngine.playAbility();
    setStage('new_spotlight');
  }, [clearTimers]);

  const handleTapOpen = () => {
    if (stage !== 'ready') return;
    clearTimers();
    soundEngine.playClick();
    setStage('shaking');

    if (hasNewHero) {
      // Intense pulsing pack overcharge buildup -> blackout exclusive hero cutscene!
      soundEngine.playPackHeartbeat(1);
      schedule(() => soundEngine.playPackHeartbeat(2), 400);
      schedule(() => soundEngine.playPackHeartbeat(3), 780);

      schedule(() => {
        soundEngine.playTackle();
        setStage('ripping');

        schedule(() => {
          setStage('hero_cutscene');
        }, 560);
      }, 1080);
      return;
    }

    // Standard pack / starter pack snappy flow
    const shakeMs = mode === 'starter' ? 800 : 500;
    const ripMs = mode === 'starter' ? 520 : 440;

    schedule(() => {
      soundEngine.playTackle();
      setStage('ripping');

      schedule(() => {
        if (mode === 'starter') {
          soundEngine.playGoalHorn();
          setStarterRevealCount(1);
          setStage('summary');
        } else {
          soundEngine.playAbility();
          setStage('summary');
        }
      }, ripMs);
    }, shakeMs);
  };

  const heroMeta = newHero ? RARITY_META[newHero.rarity] : RARITY_META.comun;
  const spotlightColor = newHero ? heroMeta.color : '#FACC15';
  const heroSecondaryColor = newHero?.costume.suitPrimary || '#38BDF8';

  const alignmentLabel = newHero
    ? newHero.isGoalkeeper
      ? 'GUARDIÁN DE LA PORTERÍA'
      : newHero.alignment === 'heroe'
        ? 'HÉROE DE LOS VENGADORES'
        : 'VILLANO DE MARVEL'
    : '';

  // Full-screen pitch-black exclusive pixel-art hero cutscene!
  if (stage === 'hero_cutscene' && newHero) {
    return <HeroUnlockCutscene hero={newHero} onFinish={handleCutsceneFinish} />;
  }

  return (
    <div
      key={stage === 'new_spotlight' ? `spotlight-${burstKey}` : 'pack-modal'}
      className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#040814]/95 backdrop-blur-sm overflow-hidden ${
        stage === 'new_spotlight' ? 'animate-epic-shake' : ''
      }`}
    >
      {/* Ambient cinematic radial aura matching active rarity */}
      <div
        style={{
          background:
            stage === 'new_spotlight'
              ? `radial-gradient(circle at 50% 50%, ${spotlightColor}42 0%, ${spotlightColor}18 32%, rgba(4,8,20,0.96) 72%)`
              : 'radial-gradient(circle at 50% 50%, rgba(29,78,216,0.22) 0%, rgba(4,8,20,0.94) 70%)',
        }}
        className="absolute inset-0 transition-colors duration-300 pointer-events-none"
      />

      {/* Radiant spinning rays during ripping, explosive reveal & starter showcase */}
      {(stage === 'ripping' ||
        stage === 'new_spotlight' ||
        (mode === 'starter' && stage === 'summary')) && (
        <div
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, ${spotlightColor}44 16deg, transparent 34deg, ${spotlightColor}24 72deg, transparent 102deg, ${spotlightColor}44 148deg, transparent 186deg, ${spotlightColor}28 232deg, transparent 274deg, ${spotlightColor}44 322deg, transparent 360deg)`,
          }}
          className="absolute w-[150vmax] h-[150vmax] animate-spin-rays pointer-events-none opacity-85"
        />
      )}

      {/* ==================== STAGE 1-3: INTERACTIVE BOOSTER PACK ==================== */}
      {(stage === 'entering' || stage === 'ready' || stage === 'shaking' || stage === 'ripping') && (
        <div className="relative z-10 flex flex-col items-center justify-center text-center max-w-md w-full">
          <div className="font-mono text-[10px] sm:text-xs text-amber-300 tracking-widest mb-1">
            {mode === 'starter'
              ? '¡BIENVENIDO A AVENGERS HOCKEY!'
              : 'SOBRE VENGADOR · EDICIÓN CROMOS'}
          </div>
          <h2
            className={`font-pixel text-white mb-3 ${
              compact ? 'text-xs' : 'text-lg sm:text-2xl'
            }`}
          >
            {mode === 'starter'
              ? 'TU SOBRE INICIAL DE 6 VENGADORES'
              : stage === 'shaking' || stage === 'ripping'
                ? hasNewHero
                  ? '¡¡ALTA ENERGÍA DETECTADA!!'
                  : '¡ABRIENDO SOBRE!'
                : 'TOCA EL SOBRE PARA ABRIRLO'}
          </h2>

          <button
            type="button"
            onClick={handleTapOpen}
            disabled={stage !== 'ready'}
            className="relative group cursor-pointer focus:outline-none my-1"
            aria-label="Abrir sobre de vengadores"
          >
            {/* Electric energy rings escaping the pack when a new hero is inside */}
            {hasNewHero && (stage === 'shaking' || stage === 'ripping') && (
              <>
                <div
                  style={{ borderColor: heroMeta.color }}
                  className="absolute -inset-6 rounded-full border-4 opacity-75 animate-ping pointer-events-none"
                />
                <div
                  style={{
                    boxShadow: `0 0 60px ${heroMeta.color}, 0 0 110px ${heroMeta.color}88`,
                  }}
                  className="absolute inset-0 rounded-sm pointer-events-none"
                />
              </>
            )}

            <AvengerPackArt
              variant={mode === 'starter' ? 'starter' : 'standard'}
              size={compact ? 'md' : 'lg'}
              phase={stage === 'ready' ? 'idle' : stage}
            />
            {stage === 'ripping' && (
              <div className="absolute inset-0 bg-white/90 rounded-sm animate-ping pointer-events-none" />
            )}
          </button>

          <div className="mt-4 h-10 flex items-center justify-center">
            {stage === 'ready' ? (
              <button
                type="button"
                onClick={handleTapOpen}
                className="flex items-center gap-2 px-5 py-2.5 font-pixel text-xs bg-gradient-to-r from-red-600 via-white to-blue-600 text-slate-950 border-2 border-white shadow-xl hover:brightness-110 active:translate-y-0.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-red-600" />
                <span>ABRIR SOBRE</span>
              </button>
            ) : (
              <span
                style={hasNewHero ? { color: heroMeta.text } : undefined}
                className="font-pixel text-[10px] sm:text-xs text-sky-300 animate-pulse"
              >
                {stage === 'entering'
                  ? 'PREPARANDO SOBRE...'
                  : hasNewHero
                    ? '¡ALGO PODEROSO QUIERE SALIR!'
                    : 'RASGANDO ENVOLTORIO...'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* ==================== STAGE 5: EXPLOSIVE NEW HERO GRAND SPOTLIGHT ==================== */}
      {stage === 'new_spotlight' && newHero && (
        <>
          {/* Blinding comic impact flash */}
          <div
            style={{
              background: `radial-gradient(circle, #FFFFFF 0%, ${heroMeta.color}CC 55%, transparent 100%)`,
            }}
            className="fixed inset-0 z-40 animate-reveal-flash pointer-events-none"
          />

          {/* Twin expanding shockwave rings */}
          <div
            style={{ borderColor: '#FFFFFF', boxShadow: `0 0 36px ${heroMeta.color}` }}
            className="fixed w-56 h-56 sm:w-80 sm:h-80 rounded-full border-4 animate-shockwave pointer-events-none z-20"
          />
          <div
            style={{ borderColor: heroMeta.color }}
            className="fixed w-56 h-56 sm:w-80 sm:h-80 rounded-full border-4 animate-shockwave-delayed pointer-events-none z-20"
          />

          {/* 24 Radial Pixel Energy Shards exploding outward */}
          <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-20">
            {burstShards.map((shard) => {
              const shardStyle = {
                width: shard.size,
                height: shard.size,
                backgroundColor: shard.isPrimary ? heroMeta.color : heroSecondaryColor,
                boxShadow: `0 0 10px ${shard.isPrimary ? heroMeta.color : '#FFFFFF'}`,
                '--sx': shard.sx,
                '--sy': shard.sy,
                '--sr': shard.sr,
              } as CSSProperties;
              return (
                <div
                  key={shard.id}
                  style={shardStyle}
                  className="absolute rounded-[1px] border border-white/80 animate-shard-burst"
                />
              );
            })}
          </div>

          {/* Grand Reveal Stage Content */}
          <div
            className={`relative z-30 flex flex-col items-center justify-center w-full max-w-3xl max-h-[94vh] ${
              compact ? 'gap-1.5' : 'gap-3'
            }`}
          >
            {/* Rarity & Unlock Title */}
            <div className="text-center">
              <div
                style={{ color: heroMeta.text }}
                className="font-mono text-[10px] sm:text-xs font-bold tracking-[0.24em] uppercase"
              >
                {alignmentLabel} · {heroMeta.shortLabel}
              </div>
              <h2
                style={{ textShadow: `0 0 24px ${heroMeta.color}CC` }}
                className={`font-pixel text-white animate-rarity-slam ${
                  compact ? 'text-sm' : 'text-2xl sm:text-3xl'
                }`}
              >
                ¡{newHero.name.toUpperCase()} SE UNE AL EQUIPO!
              </h2>
            </div>

            {/* Hero Showcase Split: Giant Celebrating Sprite + Full Collectible Card */}
            <div
              className={`w-full flex items-center justify-center ${
                compact
                  ? 'flex-row gap-3'
                  : 'flex-col sm:flex-row gap-4 sm:gap-6'
              }`}
            >
              {/* Left: Giant Dramatic Celebrating Pixel-Art Hero Pedestal */}
              <div className="flex flex-col items-center justify-center animate-hero-emergence">
                <div
                  style={{
                    borderColor: heroMeta.color,
                    background: `radial-gradient(circle at 50% 45%, ${heroMeta.color}48 0%, rgba(8,14,32,0.92) 72%)`,
                    boxShadow: `0 0 42px ${heroMeta.color}88, inset 0 0 24px ${heroMeta.color}44`,
                  }}
                  className={`relative flex items-center justify-center rounded-sm border-2 ${
                    compact ? 'w-32 h-32 p-1' : 'w-48 h-48 sm:w-56 sm:h-56 p-2'
                  }`}
                >
                  <div className="absolute inset-y-0 w-12 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-foil-shimmer pointer-events-none" />
                  <PixelAnimalCanvas
                    player={newHero}
                    size={compact ? 114 : 196}
                    animate
                    action="celebrate"
                  />
                </div>

                {/* Iconic Hero Quote Bubble */}
                {newHero.animation.greeting && (
                  <div
                    style={{ borderColor: `${heroMeta.color}88` }}
                    className={`mt-2 max-w-[240px] text-center bg-[#090F22]/95 border rounded-sm px-2.5 py-1 text-slate-100 italic ${
                      compact ? 'text-[9px]' : 'text-xs'
                    }`}
                  >
                    &ldquo;{newHero.animation.greeting}&rdquo;
                  </div>
                )}
              </div>

              {/* Right: Full Gleaming Collectible Trading Card */}
              <div className={compact ? 'w-[200px] shrink-0' : 'w-full max-w-[265px] shrink-0'}>
                <AvengerCardReveal player={newHero} isNew dramatic compact={compact} />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setStage('summary');
              }}
              className={`flex items-center gap-2 font-pixel bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white shadow-xl cursor-pointer ${
                compact ? 'px-5 py-1.5 text-[10px]' : 'mt-1 px-7 py-2.5 text-xs sm:text-sm'
              }`}
            >
              <span>VER TODO EL BOTÍN</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </>
      )}

      {/* ==================== STAGE 6: FULL REWARDS / STARTER 6-CARD SHOWCASE ==================== */}
      {stage === 'summary' && mode === 'starter' && (
        <div className="relative z-10 w-full max-w-5xl max-h-[94vh] flex flex-col bg-gradient-to-b from-[#171235]/96 via-[#101834]/96 to-[#0A1024]/96 border-2 border-white rounded-sm shadow-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-sky-400/30 bg-gradient-to-r from-red-700/40 via-slate-900/60 to-blue-700/40 shrink-0">
            <div>
              <div className="font-mono text-[10px] text-amber-300 tracking-widest">
                SOBRE INICIAL DESBLOQUEADO · TU PRIMER EQUIPO
              </div>
              <h2 className={`font-pixel text-white ${compact ? 'text-xs' : 'text-base sm:text-xl'}`}>
                ¡TUS 6 VENGADORES INICIALES!
              </h2>
            </div>
            {starterRevealCount < starterPlayers.length ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playAbility();
                  setStarterRevealCount(starterPlayers.length);
                }}
                className="px-3 py-1.5 font-pixel text-[10px] bg-sky-400 text-slate-950 border border-white rounded-sm cursor-pointer"
              >
                REVELAR TODAS ({starterRevealCount}/{starterPlayers.length})
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 font-pixel text-[10px] text-emerald-300">
                <Check className="w-3.5 h-3.5" />
                LISTOS PARA TU PRIMER PARTIDO
              </span>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 sm:p-4">
            <div
              className={`grid gap-2 sm:gap-3 ${
                compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              }`}
            >
              {starterPlayers.slice(0, starterRevealCount).map((p) => (
                <AvengerCardReveal key={p.id} player={p} isNew compact={compact} />
              ))}
            </div>
          </div>

          <div className="px-3 sm:px-5 py-2.5 border-t border-sky-400/25 bg-[#0A0F22]/90 flex items-center justify-between gap-3 shrink-0">
            <p className="text-[10px] sm:text-xs text-slate-300">
              M&apos;Baku cubre tu portería y ya tienes tu alineación lista para jugar tu primer partido 5v5.
            </p>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onComplete();
              }}
              className="px-5 py-2.5 font-pixel text-[10px] sm:text-xs bg-gradient-to-r from-emerald-400 to-sky-400 hover:brightness-110 text-slate-950 border-2 border-white shadow-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              ¡EMPEZAR A JUGAR!
            </button>
          </div>
        </div>
      )}

      {stage === 'summary' && mode === 'shop' && packResult && (
        <div className="relative z-10 w-full max-w-4xl max-h-[94vh] flex flex-col bg-gradient-to-b from-[#1A1338]/96 via-[#101833]/96 to-[#090F22]/96 border-2 border-amber-400 rounded-sm shadow-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-amber-400/30 bg-gradient-to-r from-red-700/35 via-slate-900/60 to-blue-700/35 shrink-0">
            <div>
              <div className="font-mono text-[10px] text-amber-300 tracking-widest">
                BOTÍN DEL SOBRE VENGADOR
              </div>
              <h2 className={`font-pixel text-white ${compact ? 'text-xs' : 'text-base sm:text-lg'}`}>
                {newHero ? '¡NUEVO VENGADOR Y RECOMPENSAS!' : '¡CARTAS Y PUNTOS RECIBIDOS!'}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 bg-amber-400/20 border border-amber-300 px-3 py-1 rounded-sm">
              <Coins className="w-4 h-4 text-amber-300" />
              <span className="font-pixel text-xs text-amber-300 tabular-nums">
                +{packResult.coinsWon} MONEDAS
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
            <div
              className={`grid gap-2.5 sm:gap-3 ${
                compact
                  ? 'grid-cols-3'
                  : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
              }`}
            >
              {newHero && (
                <AvengerCardReveal player={newHero} isNew compact={compact} />
              )}

              {packResult.pointsAwards.map((award, idx) => {
                const target =
                  leveledById[award.playerId] ?? ANIMAL_BY_ID[award.playerId];
                if (!target) return null;
                return (
                  <AvengerCardReveal
                    key={`${award.playerId}-${idx}`}
                    player={target}
                    pointsAwarded={award.amount}
                    compact={compact}
                  />
                );
              })}

              {packResult.bonusCoinsFromMaxed && packResult.bonusCoinsFromMaxed > 0 && (
                <div className="flex flex-col items-center justify-center text-center rounded-sm border-2 border-amber-300 bg-gradient-to-b from-amber-500/25 via-amber-900/35 to-[#151833]/95 p-3 shadow-[0_0_24px_rgba(251,191,36,0.3)]">
                  <div className="w-11 h-11 flex items-center justify-center rounded-sm bg-amber-400/25 border border-amber-300 mb-2">
                    <Crown className="w-6 h-6 text-amber-300" />
                  </div>
                  <div className="font-mono text-[9px] font-bold text-amber-200 tracking-wider uppercase">
                    VENGADORES AL MÁXIMO
                  </div>
                  <div className="flex items-center gap-1 font-pixel text-sm sm:text-base text-amber-300 tabular-nums mt-1">
                    <Coins className="w-4 h-4 shrink-0" />
                    <span>+{packResult.bonusCoinsFromMaxed}</span>
                  </div>
                  <div className="text-[10px] text-amber-100/85 mt-1 leading-tight">
                    Monedas extra en lugar de puntos sobrantes
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="px-3 sm:px-5 py-2.5 border-t border-amber-400/25 bg-[#090E1F]/90 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-[10px] sm:text-xs text-sky-200">
              {packResult.pointsAwards.length === 0 && packResult.bonusCoinsFromMaxed ? (
                <>
                  <Coins className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    ¡Todos tus Vengadores ya tienen los puntos del Nivel 10 MAX! Recibes monedas extra.
                  </span>
                </>
              ) : (
                <>
                  <MjolnirIcon size={14} />
                  <span>Puntos sumados a tus Vengadores para subirlos hasta Nivel 10 MAX.</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onComplete();
              }}
              className="px-6 py-2.5 font-pixel text-xs bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white shadow-lg cursor-pointer shrink-0"
            >
              CONTINUAR
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
