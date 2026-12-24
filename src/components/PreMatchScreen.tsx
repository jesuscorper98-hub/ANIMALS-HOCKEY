import { useEffect, useState } from 'react';
import { RARITY_META } from '../data/animals';
import type { AnimalPlayer, Rarity } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { soundEngine } from '../game/soundEngine';

interface PreMatchScreenProps {
  playerTeam: AnimalPlayer[];
  aiTeam: AnimalPlayer[];
  difficulty: Rarity;
  onStartMatch: () => void;
}

export function PreMatchScreen({
  playerTeam,
  aiTeam,
  difficulty,
  onStartMatch,
}: PreMatchScreenProps) {
  const [countdown, setCountdown] = useState(3);

  useEffect(() => {
    soundEngine.playCountdown(false);
    const t1 = window.setTimeout(() => {
      setCountdown(2);
      soundEngine.playCountdown(false);
    }, 1000);
    const t2 = window.setTimeout(() => {
      setCountdown(1);
      soundEngine.playCountdown(false);
    }, 2000);
    const t3 = window.setTimeout(() => {
      setCountdown(0);
      soundEngine.playCountdown(true);
      onStartMatch();
    }, 3000);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onStartMatch]);

  const diffMeta = RARITY_META[difficulty];

  return (
    <div className="relative z-20 flex flex-col items-center justify-center h-full w-full px-3 py-3 bg-[#090E1C]/96 backdrop-blur-xs overflow-hidden">
      {/* Sweeping Stadium Intro Searchlights */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="animate-stadium-beam absolute -top-20 left-[14%] w-[28vw] max-w-[360px] h-[120%] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,185,129,0.25) 0%, rgba(56,189,248,0.08) 48%, rgba(0,0,0,0) 100%)',
            clipPath: 'polygon(38% 0%, 62% 0%, 100% 100%, 0% 100%)',
          }}
        />
        <div
          className="animate-stadium-beam-alt absolute -top-20 right-[14%] w-[28vw] max-w-[360px] h-[120%] origin-top"
          style={{
            background:
              'linear-gradient(180deg, rgba(244,63,94,0.24) 0%, rgba(250,204,21,0.07) 48%, rgba(0,0,0,0) 100%)',
            clipPath: 'polygon(38% 0%, 62% 0%, 100% 100%, 0% 100%)',
          }}
        />
      </div>

      <div className="relative z-10 text-center mb-3 sm:mb-5 animate-screen-enter">
        <div className="text-[10px] sm:text-xs font-mono text-amber-300 tracking-widest mb-0.5">
          PARTIDO 5V5 · DIFICULTAD IA {diffMeta.shortLabel}
        </div>
        <h1 className="font-pixel text-lg sm:text-4xl text-white tracking-wider drop-shadow-[0_3px_0_#040914]">
          ¡A LA PISTA DE HIELO!
        </h1>
      </div>

      <div className="relative z-10 w-full max-w-6xl grid grid-cols-11 gap-2 sm:gap-3 items-center">
        {/* Player's 5 Battle Cards */}
        <div className="col-span-5 animate-team-slide-left bg-[#121933]/95 border-2 border-emerald-400/75 p-2 sm:p-3.5 rounded-sm shadow-[0_8px_24px_rgba(16,185,129,0.18)]">
          <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-emerald-400/25">
            <span className="font-pixel text-[10px] sm:text-sm text-emerald-300">TU EQUIPO</span>
            <span className="text-[9px] sm:text-xs font-mono text-emerald-200/80">IZQUIERDA</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {playerTeam.map((p, idx) => (
              <div
                key={p.id}
                style={{
                  borderColor: RARITY_META[p.rarity].color,
                  animationDelay: `${idx * 55}ms`,
                }}
                className="animate-stat-tile flex flex-col items-center bg-[#0A0F22] border p-1 rounded-sm"
              >
                <span className="font-mono text-[7px] text-emerald-300 font-bold">
                  {p.level >= 10 ? 'MAX' : `NV${p.level}`}
                </span>
                <PixelAnimalCanvas player={p} size={46} animate action="celebrate" facing={1} />
                <span className="font-pixel text-[7px] sm:text-[8px] text-white truncate w-full text-center mt-0.5">
                  {p.name}
                </span>
                <span
                  className="text-[7px] sm:text-[8px] font-mono font-bold truncate"
                  style={{ color: p.isGoalkeeper ? '#FBBF24' : RARITY_META[p.rarity].text }}
                >
                  {p.isGoalkeeper && p.gkStats
                    ? `POR ${p.gkStats.diving}`
                    : `${p.stats.strength}/${p.stats.speed}/${p.stats.shooting}`}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Center VS + Animated Shockwave 3-2-1 Countdown */}
        <div className="col-span-1 flex flex-col items-center justify-center py-1 relative">
          <div className="animate-vs-clash font-pixel text-base sm:text-3xl text-amber-400 drop-shadow-[0_3px_0_#040914]">
            VS
          </div>
          <div className="relative mt-1.5 flex items-center justify-center">
            <span
              key={`ring-${countdown}`}
              aria-hidden="true"
              className="animate-levelup-ring pointer-events-none absolute inset-0 rounded-sm border-2 border-amber-300"
            />
            <div
              key={`num-${countdown}`}
              className={`animate-countdown-pop w-10 h-10 sm:w-16 sm:h-16 flex items-center justify-center border-2 rounded-sm font-pixel text-lg sm:text-3xl tabular-nums shadow-[0_0_24px_rgba(250,204,21,0.4)] ${
                countdown === 1
                  ? 'bg-amber-400 border-white text-slate-950'
                  : 'bg-[#181230] border-amber-400 text-white'
              }`}
            >
              {countdown > 0 ? countdown : 'YA'}
            </div>
          </div>
        </div>

        {/* AI's 5 Real Battle Cards */}
        <div className="col-span-5 animate-team-slide-right bg-[#241126]/95 border-2 border-rose-500/75 p-2 sm:p-3.5 rounded-sm shadow-[0_8px_24px_rgba(244,63,94,0.18)]">
          <div className="flex items-center justify-between mb-1.5 pb-1 border-b border-rose-400/25">
            <span className="font-pixel text-[10px] sm:text-sm text-rose-300">
              IA ({diffMeta.label})
            </span>
            <span className="text-[9px] sm:text-xs font-mono text-rose-200/80">DERECHA</span>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {aiTeam.map((p, idx) => (
              <div
                key={p.id}
                style={{
                  borderColor: RARITY_META[p.rarity].color,
                  animationDelay: `${idx * 55}ms`,
                }}
                className="animate-stat-tile flex flex-col items-center bg-[#140A19] border p-1 rounded-sm"
              >
                <span className="font-mono text-[7px] text-rose-300 font-bold">
                  {p.level >= 10 ? 'MAX' : `NV${p.level}`}
                </span>
                <PixelAnimalCanvas player={p} size={46} animate action="celebrate" facing={-1} />
                <span className="font-pixel text-[7px] sm:text-[8px] text-white truncate w-full text-center mt-0.5">
                  {p.name}
                </span>
                <span
                  className="text-[7px] sm:text-[8px] font-mono font-bold truncate"
                  style={{ color: p.isGoalkeeper ? '#FBBF24' : RARITY_META[p.rarity].text }}
                >
                  {p.isGoalkeeper && p.gkStats
                    ? `POR ${p.gkStats.diving}`
                    : `${p.stats.strength}/${p.stats.speed}/${p.stats.shooting}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="relative z-10 mt-3 sm:mt-5 text-[10px] sm:text-xs text-slate-300/85 font-mono">
        Duración 3:00 · Descanso automático en 1:30 · Gana quien más goles anote
      </p>
    </div>
  );
}
