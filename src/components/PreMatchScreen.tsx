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
    <div className="relative z-20 flex flex-col items-center justify-center h-full w-full px-4 py-6 bg-[#071324]/92 backdrop-blur-xs overflow-y-auto">
      <div className="text-center mb-5">
        <div className="text-xs font-mono text-sky-300 tracking-widest mb-1">
          PARTIDO 5V5 · DIFICULTAD IA {diffMeta.shortLabel}
        </div>
        <h1 className="font-pixel text-2xl sm:text-4xl text-white tracking-wider">
          ¡A LA PISTA DE HIELO!
        </h1>
      </div>

      <div className="w-full max-w-6xl grid grid-cols-11 gap-3 items-center">
        {/* Player's 5 Battle Cards */}
        <div className="col-span-5 bg-[#0D213B]/95 border-2 border-sky-400/60 p-2.5 sm:p-3.5 rounded-sm">
          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-sky-400/20">
            <span className="font-pixel text-[10px] sm:text-sm text-sky-300">TU EQUIPO</span>
            <span className="text-[10px] sm:text-xs font-mono text-sky-200/80">IZQUIERDA</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {playerTeam.map((p) => (
              <div
                key={p.id}
                style={{ borderColor: RARITY_META[p.rarity].color }}
                className="flex flex-col items-center bg-[#081526] border p-1 rounded-sm"
              >
                <PixelAnimalCanvas player={p} size={52} animate action="celebrate" facing={1} />
                <span className="font-pixel text-[8px] text-white truncate w-full text-center mt-0.5">
                  {p.name.split(' ')[0]}
                </span>
                <span
                  className="text-[8px] font-mono font-bold truncate"
                  style={{ color: RARITY_META[p.rarity].text }}
                >
                  {p.stats.strength}/{p.stats.speed}/{p.stats.shooting}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Center VS + 3-second countdown */}
        <div className="col-span-1 flex flex-col items-center justify-center py-1">
          <div className="font-pixel text-lg sm:text-3xl text-amber-400">VS</div>
          <div className="mt-1.5 w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center bg-[#09182D] border-2 border-sky-300 rounded-sm font-pixel text-xl sm:text-3xl text-white tabular-nums shadow-lg">
            {countdown > 0 ? countdown : 'YA'}
          </div>
        </div>

        {/* AI's 5 Real Battle Cards */}
        <div className="col-span-5 bg-[#1B1226]/95 border-2 border-rose-400/60 p-2.5 sm:p-3.5 rounded-sm">
          <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-rose-400/20">
            <span className="font-pixel text-[10px] sm:text-sm text-rose-300">
              IA ({diffMeta.label})
            </span>
            <span className="text-[10px] sm:text-xs font-mono text-rose-200/80">DERECHA</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {aiTeam.map((p) => (
              <div
                key={p.id}
                style={{ borderColor: RARITY_META[p.rarity].color }}
                className="flex flex-col items-center bg-[#100A19] border p-1 rounded-sm"
              >
                <PixelAnimalCanvas player={p} size={52} animate action="celebrate" facing={-1} />
                <span className="font-pixel text-[8px] text-white truncate w-full text-center mt-0.5">
                  {p.name.split(' ')[0]}
                </span>
                <span
                  className="text-[8px] font-mono font-bold truncate"
                  style={{ color: RARITY_META[p.rarity].text }}
                >
                  {p.stats.strength}/{p.stats.speed}/{p.stats.shooting}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <p className="mt-5 text-xs text-sky-200/80 font-mono">
        Duración 3:00 · Descanso automático en 1:30 · Gana quien más goles anote
      </p>
    </div>
  );
}
