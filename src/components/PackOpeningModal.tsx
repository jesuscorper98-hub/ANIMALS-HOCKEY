import { useEffect, useState } from 'react';
import { Coins, Sparkles, ChevronRight, Check, Crown } from 'lucide-react';
import { ANIMAL_BY_ID, RARITY_META } from '../data/animals';
import type { AnimalPlayer, PackOpenResult } from '../types/game';
import { AvengerPackArt } from './AvengerPackArt';
import { AvengerCardReveal } from './AvengerCardReveal';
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
  | 'new_spotlight'
  | 'summary';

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

  const hasNewHero = mode === 'shop' && Boolean(packResult?.newCharacter);
  const newHero: AnimalPlayer | null =
    hasNewHero && packResult?.newCharacter
      ? leveledById[packResult.newCharacter.id] ?? packResult.newCharacter
      : null;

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

  const handleTapOpen = () => {
    if (stage !== 'ready') return;
    soundEngine.playClick();
    setStage('shaking');

    // Longer, more dramatic anticipation when a brand-new Avenger or Starter Pack is inside!
    const shakeMs = hasNewHero ? 950 : mode === 'starter' ? 800 : 520;
    const ripMs = hasNewHero ? 720 : 480;

    window.setTimeout(() => {
      soundEngine.playTackle();
      setStage('ripping');

      window.setTimeout(() => {
        if (hasNewHero) {
          soundEngine.playGoalHorn();
          setStage('new_spotlight');
        } else if (mode === 'starter') {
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

  const spotlightColor = newHero ? RARITY_META[newHero.rarity].color : '#FACC15';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#050915]/92 backdrop-blur-sm overflow-hidden">
      {/* Radiant background rays when spotlighting a new hero or starter pack */}
      {(stage === 'new_spotlight' || stage === 'ripping' || (mode === 'starter' && stage === 'summary')) && (
        <div
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, ${spotlightColor}33 20deg, transparent 40deg, ${spotlightColor}22 80deg, transparent 110deg, ${spotlightColor}33 160deg, transparent 200deg, ${spotlightColor}22 250deg, transparent 300deg, ${spotlightColor}33 340deg, transparent 360deg)`,
          }}
          className="absolute w-[140vmax] h-[140vmax] animate-spin-rays pointer-events-none opacity-80"
        />
      )}

      {/* STAGE 1-3: INTERACTIVE BOOSTER PACK */}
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
                  ? '¡ENERGÍA DETECTADA EN EL SOBRE!'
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
            <AvengerPackArt
              variant={mode === 'starter' ? 'starter' : 'standard'}
              size={compact ? 'md' : 'lg'}
              phase={stage === 'ready' ? 'idle' : stage}
            />
            {stage === 'ripping' && (
              <div className="absolute inset-0 bg-white/85 rounded-sm animate-ping pointer-events-none" />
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
              <span className="font-pixel text-[10px] text-sky-300 animate-pulse">
                {stage === 'entering'
                  ? 'PREPARANDO SOBRE...'
                  : hasNewHero
                    ? '¡ALGO ÉPICO ESTÁ SALIENDO!'
                    : 'RASGANDO ENVOLTORIO...'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* STAGE 4 (SHOP PACK ONLY WHEN NEW HERO DROPPED): SLOW DRAMATIC NEW AVENGER SPOTLIGHT */}
      {stage === 'new_spotlight' && newHero && (
        <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-sm text-center">
          <div
            style={{ color: spotlightColor }}
            className="font-mono text-xs font-bold tracking-widest uppercase mb-1 animate-pulse"
          >
            ¡DESBLOQUEO {RARITY_META[newHero.rarity].shortLabel}!
          </div>
          <h2
            className={`font-pixel text-white mb-3 ${
              compact ? 'text-sm' : 'text-xl sm:text-2xl'
            }`}
          >
            ¡NUEVO VENGADOR!
          </h2>

          <div className="w-full max-w-[270px]">
            <AvengerCardReveal player={newHero} isNew dramatic compact={compact} />
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setStage('summary');
            }}
            className="mt-4 flex items-center gap-2 px-6 py-2.5 font-pixel text-xs bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white shadow-xl cursor-pointer"
          >
            <span>VER TODO EL BOTÍN</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* STAGE 5: FULL REWARDS / STARTER 6-CARD SHOWCASE */}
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
