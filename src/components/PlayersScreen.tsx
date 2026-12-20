import { useMemo, useState } from 'react';
import { Lock, Sparkles, X, Check, Shield, Zap, Crosshair, Snowflake } from 'lucide-react';
import { ANIMALS, RARITY_META, RARITY_ORDER } from '../data/animals';
import type { AnimalPlayer, LineupSlot, Rarity } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { soundEngine } from '../game/soundEngine';

interface PlayersScreenProps {
  unlockedIds: string[];
  lineup: LineupSlot[];
  coins: number;
  onUnlockPlayer: (player: AnimalPlayer) => void;
  onOpenPack: () => AnimalPlayer | null;
  onToggleLineup: (playerId: string) => void;
}

export function PlayersScreen({
  unlockedIds,
  lineup,
  coins,
  onUnlockPlayer,
  onOpenPack,
  onToggleLineup,
}: PlayersScreenProps) {
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'heroe' | 'villano' | 'unlocked' | 'lineup'
  >('all');
  const [selected, setSelected] = useState<AnimalPlayer | null>(null);
  const [greetingActive, setGreetingActive] = useState(false);
  const [packMessage, setPackMessage] = useState<string | null>(null);

  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);
  const lineupSet = useMemo(() => new Set(lineup.map((s) => s.playerId)), [lineup]);

  const filtered = useMemo(() => {
    return ANIMALS.filter((a) => {
      if (rarityFilter !== 'all' && a.rarity !== rarityFilter) return false;
      if (statusFilter === 'heroe' && a.alignment !== 'heroe') return false;
      if (statusFilter === 'villano' && a.alignment !== 'villano') return false;
      if (statusFilter === 'unlocked' && !unlockedSet.has(a.id)) return false;
      if (statusFilter === 'lineup' && !lineupSet.has(a.id)) return false;
      return true;
    });
  }, [rarityFilter, statusFilter, unlockedSet, lineupSet]);

  const lockedCount = ANIMALS.length - unlockedIds.length;

  const handlePack = () => {
    soundEngine.playClick();
    const won = onOpenPack();
    if (won) {
      soundEngine.playAbility();
      setSelected(won);
      setGreetingActive(true);
      setPackMessage(`¡Nuevo personaje desbloqueado: ${won.name} (${RARITY_META[won.rarity].label})!`);
      setTimeout(() => setGreetingActive(false), 1800);
    }
  };

  const handleOpenModal = (player: AnimalPlayer) => {
    soundEngine.playClick();
    setSelected(player);
    setGreetingActive(false);
    setPackMessage(null);
  };

  const handleTapModalSprite = () => {
    soundEngine.playGreet();
    setGreetingActive(true);
    setTimeout(() => setGreetingActive(false), 1600);
  };

  return (
    <div className="relative z-10 flex flex-col h-full w-full max-w-6xl mx-auto px-4 pt-3 pb-4 overflow-hidden">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-sky-400/20 shrink-0">
        <div>
          <h1 className="font-pixel text-lg sm:text-xl text-sky-50 tracking-wide">
            VENGADORES Y VILLANOS
          </h1>
          <p className="text-xs sm:text-sm text-sky-200/80 tabular-nums">
            {unlockedIds.length} / {ANIMALS.length} desbloqueados · {lineup.length}/5 en alineación titular
          </p>
        </div>

        <div className="flex items-center gap-3">
          {lockedCount > 0 && (
            <button
              onClick={handlePack}
              disabled={coins < 200}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-pixel border-2 transition-transform active:translate-y-0.5 whitespace-nowrap shrink-0 ${
                coins >= 200
                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 border-sky-200 cursor-pointer'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700 cursor-not-allowed'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>SOBRE VENGADOR · 200</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          <button
            onClick={() => {
              soundEngine.playClick();
              setRarityFilter('all');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              rarityFilter === 'all'
                ? 'bg-sky-500 text-slate-950'
                : 'bg-[#11243E] text-sky-200 hover:bg-[#193458]'
            }`}
          >
            Todos ({ANIMALS.length})
          </button>
          {RARITY_ORDER.map((r) => {
            const meta = RARITY_META[r];
            const active = rarityFilter === r;
            return (
              <button
                key={r}
                onClick={() => {
                  soundEngine.playClick();
                  setRarityFilter(r);
                }}
                style={{
                  borderColor: active ? meta.color : 'transparent',
                  color: active ? '#081322' : meta.text,
                  backgroundColor: active ? meta.color : '#11243E',
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-sm border transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 bg-[#0D1E34] p-1 rounded-sm border border-sky-400/20 overflow-x-auto">
          {(
            [
              ['all', 'Todos'],
              ['heroe', 'Héroes'],
              ['villano', 'Villanos'],
              ['unlocked', 'Desbloqueados'],
              ['lineup', 'Titulares'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              onClick={() => {
                soundEngine.playClick();
                setStatusFilter(val);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === val
                  ? 'bg-sky-400 text-slate-950 font-semibold'
                  : 'text-sky-200/80 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* 60-character Marvel grid */}
      <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 content-start pb-6">
        {filtered.map((player) => {
          const isUnlocked = unlockedSet.has(player.id);
          const inLineup = lineupSet.has(player.id);
          const meta = RARITY_META[player.rarity];

          return (
            <button
              key={player.id}
              onClick={() => handleOpenModal(player)}
              style={{ borderColor: inLineup ? '#38BDF8' : `${meta.color}66` }}
              className={`group relative flex flex-col items-center p-3 text-left rounded-sm border-2 transition-transform duration-150 hover:-translate-y-0.5 cursor-pointer ${
                isUnlocked ? 'bg-[#10243E]/95' : 'bg-[#0B1729]/90'
              }`}
            >
              {/* Top line: number & lineup status (clean unboxed text) */}
              <div className="w-full flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                <span style={{ color: meta.text }} className="font-bold">
                  {meta.shortLabel}
                </span>
                {inLineup ? (
                  <span className="text-sky-300 font-bold flex items-center gap-1">
                    <Check className="w-3 h-3" /> TITULAR
                  </span>
                ) : !isUnlocked ? (
                  <span className="text-slate-400 flex items-center gap-1">
                    <Lock className="w-3 h-3" /> {player.unlockCost}
                  </span>
                ) : (
                  <span className="text-sky-300/60">#{player.number}</span>
                )}
              </div>

              {/* Crisp pixel sprite */}
              <div className="relative my-1">
                <PixelAnimalCanvas
                  player={player}
                  size={84}
                  animate={isUnlocked}
                  locked={!isUnlocked}
                />
              </div>

              {/* Player identity */}
              <div className="w-full text-center mt-1">
                <div className="font-pixel text-xs text-white truncate">
                  {player.name}
                </div>
                <div className="text-[11px] text-sky-200/75 truncate">
                  <span className={player.alignment === 'heroe' ? 'text-sky-300' : 'text-rose-400'}>
                    {player.alignment === 'heroe' ? 'Héroe' : 'Villano'}
                  </span>{' '}
                  · {player.alias}
                </div>
              </div>

              {/* Compact 3-stat readout */}
              <div className="w-full grid grid-cols-3 gap-1 mt-2 pt-2 border-t border-sky-400/15 text-center font-mono text-[11px] tabular-nums">
                <div>
                  <div className="text-[9px] text-sky-300/60">FUE</div>
                  <div className="font-bold text-amber-300">{player.stats.strength}</div>
                </div>
                <div>
                  <div className="text-[9px] text-sky-300/60">VEL</div>
                  <div className="font-bold text-sky-300">{player.stats.speed}</div>
                </div>
                <div>
                  <div className="text-[9px] text-sky-300/60">TIR</div>
                  <div className="font-bold text-rose-300">{player.stats.shooting}</div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Floating Modal for inspecting character sprite + stats + ability */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs"
          onClick={() => setSelected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ borderColor: RARITY_META[selected.rarity].color }}
            className="relative w-full max-w-2xl bg-[#0D1E34] border-2 rounded-sm p-5 sm:p-6 shadow-2xl"
          >
            <button
              onClick={() => {
                soundEngine.playClick();
                setSelected(null);
              }}
              aria-label="Cerrar ventana"
              className="absolute top-3 right-3 p-2 text-sky-200 hover:text-white bg-[#152E4F] rounded-sm cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {packMessage && (
              <div className="mb-3 px-3 py-2 bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs font-semibold">
                {packMessage}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
              {/* Left: Big live animated pixel sprite */}
              <div className="sm:col-span-5 flex flex-col items-center justify-center bg-[#091526] border border-sky-400/20 rounded-sm p-4 relative">
                <div className="text-[11px] font-mono text-sky-300/80 mb-1">
                  <span style={{ color: RARITY_META[selected.rarity].color }} className="font-bold">
                    {RARITY_META[selected.rarity].shortLabel}
                  </span>{' '}
                  · #{selected.number} · {selected.role}
                </div>

                {greetingActive && (
                  <div className="absolute top-9 px-2.5 py-1 bg-white text-slate-950 font-pixel text-[10px] rounded-sm shadow-md z-10">
                    {selected.animation.greeting}
                  </div>
                )}

                <button
                  onClick={handleTapModalSprite}
                  title="Toca para saludar"
                  className="cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400 rounded-sm"
                >
                  <PixelAnimalCanvas
                    player={selected}
                    size={168}
                    animate
                    action={greetingActive ? 'look_at_user' : 'idle'}
                    locked={!unlockedSet.has(selected.id)}
                  />
                </button>

                <span className="text-[11px] text-sky-300/70 mt-1">
                  Toca al personaje para ver su gesto
                </span>
              </div>

              {/* Right: Stats, Unique Ability & Action */}
              <div className="sm:col-span-7 flex flex-col gap-3">
                <div>
                  <h2 className="font-pixel text-lg sm:text-xl text-white">
                    {selected.name}
                  </h2>
                  <p className="text-xs text-sky-200/80">
                    <span className={selected.alignment === 'heroe' ? 'text-sky-300 font-semibold' : 'text-rose-400 font-semibold'}>
                      {selected.alignment === 'heroe' ? 'Vengador / Héroe' : 'Villano Marvel'}
                    </span>{' '}
                    · {selected.alias} · {selected.role}
                  </p>
                </div>

                {/* 3 Core Stats */}
                <div className="space-y-2.5 py-2 border-y border-sky-400/15">
                  {[
                    {
                      label: 'Fuerza (Empujón)',
                      value: selected.stats.strength,
                      color: '#F59E0B',
                      Icon: Shield,
                    },
                    {
                      label: 'Velocidad (Patinaje)',
                      value: selected.stats.speed,
                      color: '#38BDF8',
                      Icon: Zap,
                    },
                    {
                      label: 'Tiro (Potencia y Colocación)',
                      value: selected.stats.shooting,
                      color: '#FB7185',
                      Icon: Crosshair,
                    },
                  ].map(({ label, value, color, Icon }) => (
                    <div key={label}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="flex items-center gap-1.5 text-sky-100">
                          <Icon className="w-3.5 h-3.5" style={{ color }} />
                          {label}
                        </span>
                        <span className="font-mono font-bold tabular-nums text-white">
                          {value} / 100
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#081322] border border-sky-400/20 overflow-hidden">
                        <div
                          className="h-full transition-all duration-300"
                          style={{ width: `${value}%`, backgroundColor: color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Unique Ability */}
                <div className="bg-[#091526] border border-sky-400/20 p-3 rounded-sm">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-pixel text-sky-300 flex items-center gap-1.5">
                      <Snowflake className="w-3.5 h-3.5" style={{ color: selected.ability.color }} />
                      {selected.ability.name}
                    </span>
                    <span className="text-[11px] text-sky-200/70">Habilidad Única</span>
                  </div>
                  <p className="text-xs text-sky-100/85 leading-relaxed">
                    {selected.ability.description}
                  </p>
                </div>

                {/* Action Button */}
                <div className="pt-1 flex items-center gap-3">
                  {unlockedSet.has(selected.id) ? (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        onToggleLineup(selected.id);
                      }}
                      className={`flex-1 py-2.5 px-4 font-pixel text-xs border-2 cursor-pointer transition-colors ${
                        lineupSet.has(selected.id)
                          ? 'bg-slate-800 text-rose-300 border-rose-400/60 hover:bg-rose-950/50'
                          : 'bg-sky-500 text-slate-950 border-sky-200 hover:bg-sky-400'
                      }`}
                    >
                      {lineupSet.has(selected.id)
                        ? 'QUITAR DE ALINEACIÓN'
                        : lineup.length >= 5
                          ? 'ALINEACIÓN LLENA (5/5)'
                          : 'AÑADIR A ALINEACIÓN'}
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        if (coins >= selected.unlockCost) {
                          soundEngine.playAbility();
                          onUnlockPlayer(selected);
                          setGreetingActive(true);
                        }
                      }}
                      disabled={coins < selected.unlockCost}
                      className={`flex-1 py-2.5 px-4 font-pixel text-xs border-2 transition-colors ${
                        coins >= selected.unlockCost
                          ? 'bg-amber-400 text-slate-950 border-amber-200 hover:bg-amber-300 cursor-pointer'
                          : 'bg-slate-800 text-slate-400 border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {coins >= selected.unlockCost
                        ? `DESBLOQUEAR · ${selected.unlockCost} MONEDAS`
                        : `FALTAN ${selected.unlockCost - coins} MONEDAS`}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
