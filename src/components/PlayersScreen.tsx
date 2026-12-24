import { useMemo, useState } from 'react';
import {
  Lock,
  X,
  Check,
  Shield,
  Zap,
  Crosshair,
  Snowflake,
  Hand,
  Eye,
  ArrowUp,
  ArrowUpCircle,
  ShoppingBag,
  Coins,
  Crown,
  Trophy,
} from 'lucide-react';
import { RARITY_META, RARITY_ORDER } from '../data/animals';
import { MAX_CHARACTER_LEVEL, getStatForLevel, getUpgradeCost } from '../game/progression';
import {
  countUnclaimedHeroRewards,
  getHeroRank,
  type HeroRoadMilestone,
} from '../game/trophies';
import type { AnimalPlayer, LineupSlot, Rarity } from '../types/game';
import type { SpriteAction } from '../game/pixelSpriteEngine';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { MjolnirIcon } from './MjolnirIcon';
import { AvengerRankCrest } from './AvengerRankCrest';
import { HeroTrophyRoadModal } from './HeroTrophyRoadModal';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

const INSPECT_POSE_CYCLE: SpriteAction[] = ['celebrate', 'shoot', 'look_at_user', 'showcase'];

interface PlayersScreenProps {
  animals: AnimalPlayer[];
  unlockedIds: string[];
  newUnlockedIds: string[];
  lineup: LineupSlot[];
  coins: number;
  avengerPoints: Record<string, number>;
  heroTrophies: Record<string, number>;
  claimedHeroRewards: Record<string, number[]>;
  onClaimHeroMilestone: (charId: string, milestone: HeroRoadMilestone) => void;
  onMarkAvengerSeen: (playerId: string) => void;
  onUpgradeCharacter: (playerId: string) => void;
  onToggleLineup: (playerId: string) => void;
  onGoToShop: () => void;
}

export function PlayersScreen({
  animals,
  unlockedIds,
  newUnlockedIds,
  lineup,
  coins,
  avengerPoints,
  heroTrophies,
  claimedHeroRewards,
  onClaimHeroMilestone,
  onMarkAvengerSeen,
  onUpgradeCharacter,
  onToggleLineup,
  onGoToShop,
}: PlayersScreenProps) {
  const compact = useIsCompactMobile();
  const [rarityFilter, setRarityFilter] = useState<'all' | Rarity>('all');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'heroe' | 'villano' | 'portero' | 'unlocked' | 'lineup'
  >('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [trophyRoadHeroId, setTrophyRoadHeroId] = useState<string | null>(null);
  const [hoveredCardId, setHoveredCardId] = useState<string | null>(null);
  const [greetingActive, setGreetingActive] = useState(false);
  const [inspectPoseIdx, setInspectPoseIdx] = useState(0);
  const [poseBurstKey, setPoseBurstKey] = useState(0);
  const [levelUpBurstKey, setLevelUpBurstKey] = useState(0);
  const [levelUpCelebrating, setLevelUpCelebrating] = useState(false);

  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);
  const newSet = useMemo(() => new Set(newUnlockedIds), [newUnlockedIds]);
  const lineupSet = useMemo(() => new Set(lineup.map((s) => s.playerId)), [lineup]);

  const selected = useMemo(
    () => (selectedId ? animals.find((a) => a.id === selectedId) ?? null : null),
    [selectedId, animals],
  );

  const trophyRoadHero = useMemo(
    () => (trophyRoadHeroId ? animals.find((a) => a.id === trophyRoadHeroId) ?? null : null),
    [trophyRoadHeroId, animals],
  );

  const { unlockedFiltered, lockedFiltered } = useMemo(() => {
    const rarityRank = (r: Rarity) => {
      const idx = RARITY_ORDER.indexOf(r);
      return idx === -1 ? 99 : RARITY_ORDER.length - 1 - idx;
    };

    const matching = animals.filter((a) => {
      if (rarityFilter !== 'all' && a.rarity !== rarityFilter) return false;
      if (statusFilter === 'heroe' && a.alignment !== 'heroe') return false;
      if (statusFilter === 'villano' && a.alignment !== 'villano') return false;
      if (statusFilter === 'portero' && !a.isGoalkeeper) return false;
      if (statusFilter === 'unlocked' && !unlockedSet.has(a.id)) return false;
      if (statusFilter === 'lineup' && !lineupSet.has(a.id)) return false;
      return true;
    });

    const sortByRarity = (a: AnimalPlayer, b: AnimalPlayer) => {
      const diff = rarityRank(a.rarity) - rarityRank(b.rarity);
      if (diff !== 0) return diff;
      if (a.isGoalkeeper !== b.isGoalkeeper) return a.isGoalkeeper ? 1 : -1;
      return a.name.localeCompare(b.name, 'es');
    };

    const unlocked: AnimalPlayer[] = [];
    const locked: AnimalPlayer[] = [];
    for (const char of matching) {
      if (unlockedSet.has(char.id)) {
        unlocked.push(char);
      } else {
        locked.push(char);
      }
    }

    unlocked.sort(sortByRarity);
    locked.sort(sortByRarity);

    return { unlockedFiltered: unlocked, lockedFiltered: locked };
  }, [animals, rarityFilter, statusFilter, unlockedSet, lineupSet]);

  const fieldLineupCount = lineup.slice(1).length;

  const handleOpenModal = (player: AnimalPlayer) => {
    soundEngine.playClick();
    if (newSet.has(player.id)) {
      onMarkAvengerSeen(player.id);
    }
    setSelectedId(player.id);
    setGreetingActive(false);
    setInspectPoseIdx(0);
    setPoseBurstKey(0);
  };

  const handleTapModalSprite = () => {
    soundEngine.playGreet();
    setInspectPoseIdx((prev) => (prev + 1) % INSPECT_POSE_CYCLE.length);
    setPoseBurstKey((k) => k + 1);
    setGreetingActive(true);
    window.setTimeout(() => setGreetingActive(false), 1650);
  };

  const selectedCost = selected
    ? getUpgradeCost(selected.level, selected.isGoalkeeper)
    : null;
  const selectedPts = selected ? avengerPoints[selected.id] ?? 0 : 0;
  const canUpgradeSelected =
    selected &&
    !selected.isGoalkeeper &&
    unlockedSet.has(selected.id) &&
    selectedCost !== null &&
    coins >= selectedCost.coins &&
    selectedPts >= selectedCost.points;

  const renderPlayerCard = (player: AnimalPlayer, idx: number) => {
    const isUnlocked = unlockedSet.has(player.id);
    const isNew = isUnlocked && newSet.has(player.id);
    const inLineup = lineupSet.has(player.id);
    const isHovered = hoveredCardId === player.id;
    const isLiveShowcase = isUnlocked && (inLineup || isHovered);
    const meta = RARITY_META[player.rarity];
    const heroAura =
      player.costume.auraColor ||
      player.ability?.color ||
      player.costume.suitAccent ||
      meta.color;
    const pts = avengerPoints[player.id] ?? 0;
    const upCost = getUpgradeCost(player.level, player.isGoalkeeper);
    const canUpgrade =
      isUnlocked &&
      !player.isGoalkeeper &&
      upCost !== null &&
      coins >= upCost.coins &&
      pts >= upCost.points;
    const isMax = isUnlocked && !player.isGoalkeeper && player.level >= MAX_CHARACTER_LEVEL;
    const hTrophies = Math.max(0, Math.floor(heroTrophies[player.id] ?? 0));
    const unclaimedHeroCount = isUnlocked
      ? countUnclaimedHeroRewards(player.id, hTrophies, claimedHeroRewards[player.id] ?? [])
      : 0;

    const cardSurfaceClass = isMax
      ? 'bg-gradient-to-b from-yellow-300 via-amber-400 to-amber-500 shadow-[0_0_20px_rgba(250,204,21,0.55)]'
      : canUpgrade
        ? 'bg-gradient-to-b from-emerald-900/95 via-[#0F2F2A]/95 to-[#0B1E23]/95 shadow-[0_0_16px_rgba(52,211,153,0.38)]'
        : isUnlocked
          ? 'bg-[#141A33]/95'
          : 'bg-[#0D1020]/90';

    const cardBorderColor = isMax
      ? '#FEF08A'
      : canUpgrade
        ? '#34D399'
        : inLineup
          ? player.isGoalkeeper
            ? '#FBBF24'
            : '#34D399'
          : `${meta.color}77`;

    return (
      <div
        key={player.id}
        style={{ animationDelay: `${Math.min(idx, 10) * 26}ms` }}
        className="animate-stat-tile flex flex-col"
      >
        {/* Ornate Per-Avenger Rank Frame crowning each unlocked Avenger (click to open Hero Trophy Road) */}
        {isUnlocked && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTrophyRoadHeroId(player.id);
            }}
            title={`Camino de Trofeos de ${player.name} (${hTrophies} copas · Rango ${getHeroRank(hTrophies)})`}
            className="w-full mb-1 transition-transform duration-150 hover:scale-[1.02] cursor-pointer text-left"
          >
            <AvengerRankCrest
              trophies={hTrophies}
              size={compact ? 'xs' : 'sm'}
              hasClaimable={unclaimedHeroCount > 0}
            />
          </button>
        )}

        <button
          onClick={() => handleOpenModal(player)}
          onMouseEnter={() => setHoveredCardId(player.id)}
          onMouseLeave={() => setHoveredCardId((prev) => (prev === player.id ? null : prev))}
          style={{
            borderColor: cardBorderColor,
            boxShadow:
              inLineup && !isMax && !canUpgrade
                ? `0 0 18px ${heroAura}40`
                : undefined,
          }}
          className={`group relative overflow-hidden flex-1 flex flex-col items-center text-left rounded-sm border-2 transition-transform duration-150 hover:-translate-y-1 hover:scale-[1.025] active:scale-[0.98] cursor-pointer ${
            compact ? 'p-1.5' : 'p-2.5'
          } ${cardSurfaceClass}`}
        >
          {/* Holographic foil shimmer sweep for MAX, Legendario, Mitico, or active Titular Avengers */}
          {isUnlocked && (isMax || inLineup || player.rarity === 'legendario' || player.rarity === 'mitico') && (
            <span
              aria-hidden="true"
              className="animate-holo-sheen pointer-events-none absolute -inset-y-6 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/30 to-transparent"
            />
          )}
          {/* Top-Right Notification Badge: RED DOT (new Avenger, highest priority!) OR GREEN UP ARROW (can upgrade!) */}
          {isNew ? (
            <span
              title="¡Nuevo Vengador desbloqueado!"
              className="absolute -top-1.5 -right-1.5 z-20 flex items-center justify-center w-4 h-4 rounded-full bg-red-500 border-2 border-white shadow-[0_0_10px_rgba(239,68,68,0.95)] animate-pulse"
            />
          ) : canUpgrade ? (
            <span
              title="¡Listo para mejorar!"
              className="animate-badge-wobble absolute -top-2 -right-1.5 z-20 flex items-center justify-center w-5 h-5 rounded-full bg-emerald-400 text-slate-950 border-2 border-white shadow-[0_0_10px_rgba(52,211,153,0.9)]"
            >
              <ArrowUp className="w-3.5 h-3.5 stroke-[3]" />
            </span>
          ) : isMax ? (
            <span
              title="¡Mejorado al NIVEL MÁXIMO!"
              className="absolute -top-2 -right-1.5 z-20 flex items-center justify-center w-5 h-5 rounded-full bg-yellow-200 text-amber-950 border-2 border-amber-700 shadow-md"
            >
              <Crown className="w-3 h-3" />
            </span>
          ) : null}

          {/* Top line: rarity & level / fixed GK / lock */}
          <div
            className={`w-full flex items-center justify-between font-mono tabular-nums mb-0.5 ${
              compact ? 'text-[8px]' : 'text-[10px]'
            }`}
          >
          <span
            style={{ color: isMax ? '#451A03' : meta.text }}
            className="font-bold"
          >
            {meta.shortLabel.slice(0, compact ? 4 : 10)}
          </span>
          {isUnlocked ? (
            player.isGoalkeeper ? (
              <span className="font-bold flex items-center gap-0.5 text-amber-300">
                FIJO
                {inLineup && <Check className="w-2.5 h-2.5" />}
              </span>
            ) : (
              <span
                className={`font-bold flex items-center gap-0.5 ${
                  isMax
                    ? 'text-slate-950'
                    : canUpgrade
                      ? 'text-emerald-300'
                      : 'text-sky-300'
                }`}
              >
                {isMax ? 'MAX' : `NV ${player.level}`}
                {inLineup && <Check className="w-2.5 h-2.5" />}
              </span>
            )
          ) : (
            <span className="text-slate-400 flex items-center gap-0.5">
              <Lock className="w-2.5 h-2.5" /> SOBRE
            </span>
          )}
        </div>

        {/* Ultra-HD pixel sprite with glowing hero halo for selected lineup & hovered Avengers */}
        <div className="relative my-0.5 flex items-center justify-center">
          {isLiveShowcase && (
            <span
              aria-hidden="true"
              className="animate-hero-halo pointer-events-none absolute -inset-1 rounded-full blur-md"
              style={{
                background: `radial-gradient(circle, ${heroAura}66 0%, transparent 72%)`,
              }}
            />
          )}
          <PixelAnimalCanvas
            player={player}
            size={compact ? 56 : 86}
            animate={isUnlocked}
            action={isLiveShowcase ? 'showcase' : 'idle'}
            abilityActive={isLiveShowcase}
            locked={!isUnlocked}
            className="relative z-10"
          />
        </div>

        {/* Character identity */}
        <div className="w-full text-center mt-0.5">
          <div
            className={`font-pixel truncate ${
              isMax ? 'text-slate-950' : 'text-white'
            } ${compact ? 'text-[9px]' : 'text-xs'}`}
          >
            {player.name}
          </div>
          <div
            className={`truncate ${
              isMax ? 'text-amber-950/85 font-semibold' : 'text-slate-300/80'
            } ${compact ? 'text-[8px]' : 'text-[10px]'}`}
          >
            {player.isGoalkeeper ? (
              <span className="text-amber-300 font-semibold">Portero · Rareza</span>
            ) : (
              <>
                <span
                  className={
                    isMax
                      ? 'text-amber-950 font-bold'
                      : player.alignment === 'heroe'
                        ? 'text-emerald-300'
                        : 'text-rose-400'
                  }
                >
                  {player.alignment === 'heroe' ? 'Héroe' : 'Villano'}
                </span>{' '}
                ·{' '}
                <span
                  className={`inline-flex items-center gap-0.5 font-mono ${
                    isMax ? 'text-slate-950 font-bold' : 'text-sky-300'
                  }`}
                >
                  <MjolnirIcon size={10} />
                  {isMax ? 'MAX' : pts}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Compact 3-stat readout */}
        {player.isGoalkeeper && player.gkStats ? (
          <div
            className={`w-full grid grid-cols-3 gap-0.5 mt-1.5 pt-1 border-t border-amber-400/20 text-center font-mono tabular-nums ${
              compact ? 'text-[9px]' : 'text-[11px]'
            }`}
          >
            <div>
              <div className="text-[8px] text-sky-300/75">VEL</div>
              <div className="font-bold text-sky-300">{player.gkStats.speed}</div>
            </div>
            <div>
              <div className="text-[8px] text-amber-300/75">PAR</div>
              <div className="font-bold text-amber-300">{player.gkStats.diving}</div>
            </div>
            <div>
              <div className="text-[8px] text-emerald-300/75">REF</div>
              <div className="font-bold text-emerald-300">{player.gkStats.reflexes}</div>
            </div>
          </div>
        ) : (
          <div
            className={`w-full grid grid-cols-3 gap-0.5 mt-1.5 pt-1 border-t text-center font-mono tabular-nums ${
              isMax ? 'border-amber-900/30' : 'border-slate-500/20'
            } ${compact ? 'text-[9px]' : 'text-[11px]'}`}
          >
            <div>
              <div className={`text-[8px] ${isMax ? 'text-amber-950/75' : 'text-amber-300/75'}`}>
                FUE
              </div>
              <div className={`font-bold ${isMax ? 'text-slate-950' : 'text-amber-300'}`}>
                {player.stats.strength}
              </div>
            </div>
            <div>
              <div className={`text-[8px] ${isMax ? 'text-amber-950/75' : 'text-sky-300/75'}`}>
                VEL
              </div>
              <div className={`font-bold ${isMax ? 'text-slate-950' : 'text-sky-300'}`}>
                {player.stats.speed}
              </div>
            </div>
            <div>
              <div className={`text-[8px] ${isMax ? 'text-amber-950/75' : 'text-rose-300/75'}`}>
                TIR
              </div>
              <div className={`font-bold ${isMax ? 'text-slate-950' : 'text-rose-300'}`}>
                {player.stats.shooting}
              </div>
            </div>
          </div>
        )}
        </button>
      </div>
    );
  };

  return (
    <div
      className={`relative z-10 flex flex-col h-full w-full max-w-6xl mx-auto overflow-hidden ${
        compact ? 'pt-1.5 pb-1.5 px-1' : 'pt-3 pb-3'
      }`}
    >
      {/* Header strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-emerald-400/25 shrink-0 ${
          compact ? 'pb-1.5 pr-20' : 'pb-2.5 pr-24'
        }`}
      >
        <div>
          <h1
            className={`font-pixel text-white tracking-wide ${
              compact ? 'text-xs' : 'text-base sm:text-xl'
            }`}
          >
            VENGADORES Y VILLANOS
          </h1>
          <p className={`text-emerald-200/85 tabular-nums ${compact ? 'text-[10px]' : 'text-xs'}`}>
            {unlockedIds.length} / {animals.length} desbloqueados · Campo: NV 1→10 MAX (Dorado) · Porteros: Stats fijas por rareza
          </p>
        </div>

        <button
          onClick={() => {
            soundEngine.playClick();
            onGoToShop();
          }}
          className={`relative overflow-hidden flex items-center gap-1.5 font-pixel bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white transition-transform active:translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-2 py-1 text-[9px]' : 'px-3.5 py-2 text-xs'
          }`}
        >
          <span
            aria-hidden="true"
            className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent"
          />
          <ShoppingBag className={`relative z-10 ${compact ? 'w-3 h-3' : 'w-4 h-4'}`} />
          <span className="relative z-10">IR A LA TIENDA</span>
        </button>
      </div>

      {/* Filters bar */}
      <div className={`flex flex-wrap items-center justify-between gap-1.5 shrink-0 ${compact ? 'py-1' : 'py-2'}`}>
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <button
            onClick={() => {
              soundEngine.playClick();
              setRarityFilter('all');
            }}
            className={`font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
            } ${
              rarityFilter === 'all'
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-[#161C36] text-slate-200 hover:bg-[#222B52]'
            }`}
          >
            Todos ({animals.length})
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
                  backgroundColor: active ? meta.color : '#161C36',
                }}
                className={`font-semibold rounded-sm border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 bg-[#12162C] p-0.5 rounded-sm border border-emerald-400/25 overflow-x-auto">
          {(
            [
              ['all', 'Todos'],
              ['portero', 'Porteros'],
              ['heroe', 'Héroes'],
              ['villano', 'Villanos'],
              ['unlocked', 'Míos'],
              ['lineup', 'Titulares'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              onClick={() => {
                soundEngine.playClick();
                setStatusFilter(val);
              }}
              className={`font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'
              } ${
                statusFilter === val
                  ? val === 'portero'
                    ? 'bg-amber-400 text-slate-950 font-semibold'
                    : val === 'villano'
                      ? 'bg-rose-500 text-white font-semibold'
                      : 'bg-emerald-400 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Unified scrollable roster split into DESBLOQUEADOS (by rarity) + divider + BLOQUEADOS */}
      <div className="flex-1 overflow-y-auto pr-1 pb-4 space-y-3">
        {unlockedFiltered.length === 0 && lockedFiltered.length === 0 ? (
          <div className="flex items-center justify-center py-12 text-slate-400 font-pixel text-xs">
            No hay personajes en este filtro
          </div>
        ) : (
          <>
            {/* ZONA 1: DESBLOQUEADOS (ordenados por rareza) */}
            {unlockedFiltered.length > 0 && (
              <section>
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className={`font-pixel text-emerald-300 tracking-wide whitespace-nowrap ${
                      compact ? 'text-[9px]' : 'text-[11px]'
                    }`}
                  >
                    DESBLOQUEADOS ({unlockedFiltered.length})
                  </span>
                  <div className="h-[1px] flex-1 bg-emerald-400/30" />
                </div>
                <div
                  className={`grid content-start ${
                    compact
                      ? 'grid-cols-4 gap-1.5'
                      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5'
                  }`}
                >
                  {unlockedFiltered.map(renderPlayerCard)}
                </div>
              </section>
            )}

            {/* RAYA DIVISORIA + ZONA 2: BLOQUEADOS */}
            {lockedFiltered.length > 0 && (
              <section className={unlockedFiltered.length > 0 ? 'pt-1' : ''}>
                <div className={`flex items-center gap-2.5 ${compact ? 'my-1.5' : 'my-3'}`}>
                  <div className="h-[2px] flex-1 bg-slate-500/45" />
                  <span
                    className={`inline-flex items-center gap-1.5 font-pixel text-slate-300 bg-[#0F1429] border border-slate-500/45 rounded-sm whitespace-nowrap ${
                      compact ? 'px-2 py-0.5 text-[9px]' : 'px-3 py-1 text-[11px]'
                    }`}
                  >
                    <Lock className={compact ? 'w-2.5 h-2.5 text-slate-400' : 'w-3.5 h-3.5 text-slate-400'} />
                    <span>BLOQUEADOS ({lockedFiltered.length})</span>
                  </span>
                  <div className="h-[2px] flex-1 bg-slate-500/45" />
                </div>
                <div
                  className={`grid content-start ${
                    compact
                      ? 'grid-cols-4 gap-1.5'
                      : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5'
                  }`}
                >
                  {lockedFiltered.map(renderPlayerCard)}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* ==================== FLOATING CHARACTER INSPECT & UPGRADE MODAL ==================== */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/82 backdrop-blur-xs"
          onClick={() => setSelectedId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              borderColor:
                !selected.isGoalkeeper && selected.level >= MAX_CHARACTER_LEVEL
                  ? '#FACC15'
                  : RARITY_META[selected.rarity].color,
            }}
            className={`animate-modal-pop relative w-full max-w-2xl bg-gradient-to-br from-[#161933] to-[#0D1326] border-2 rounded-sm shadow-2xl max-h-[94vh] overflow-y-auto ${
              compact ? 'p-3' : 'p-5 sm:p-6'
            }`}
          >
            <button
              onClick={() => {
                soundEngine.playClick();
                setSelectedId(null);
              }}
              aria-label="Cerrar ventana"
              className="absolute top-2.5 right-2.5 p-1.5 text-slate-200 hover:text-white bg-[#23294F] rounded-sm cursor-pointer"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>

            <div className="grid grid-cols-12 gap-3 sm:gap-5 items-center">
              {/* Left: Live animated HD pixel sprite + Hero Showcase Stage */}
              {(() => {
                const selectedUnlocked = unlockedSet.has(selected.id);
                const stageAura =
                  selected.costume.auraColor ||
                  selected.ability?.color ||
                  selected.costume.suitAccent ||
                  RARITY_META[selected.rarity].color;
                const activeModalPose: SpriteAction = levelUpCelebrating
                  ? 'celebrate'
                  : greetingActive
                    ? INSPECT_POSE_CYCLE[inspectPoseIdx] ?? 'celebrate'
                    : selectedUnlocked
                      ? 'showcase'
                      : 'idle';

                return (
                  <div
                    className={`col-span-5 flex flex-col items-center justify-center border rounded-sm p-3 relative overflow-hidden ${
                      !selected.isGoalkeeper && selected.level >= MAX_CHARACTER_LEVEL
                        ? 'bg-gradient-to-b from-amber-500/30 via-yellow-500/15 to-[#0B0F21] border-yellow-400'
                        : 'bg-[#0B0F21] border-slate-500/25'
                    }`}
                  >
                    {/* Ambient rotating hero rarity spotlight & rising energy sparks */}
                    {selectedUnlocked && (
                      <>
                        <div
                          aria-hidden="true"
                          className="animate-victory-rays pointer-events-none absolute -inset-12 opacity-22"
                          style={{
                            background: `repeating-conic-gradient(from 0deg, ${stageAura}77 0deg 14deg, transparent 14deg 30deg)`,
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="animate-hero-halo pointer-events-none absolute bottom-10 left-1/2 -translate-x-1/2 w-32 h-10 rounded-full blur-md"
                          style={{
                            background: `radial-gradient(ellipse, ${stageAura}99 0%, transparent 72%)`,
                          }}
                        />
                        {[0, 1, 2, 3].map((spIdx) => (
                          <span
                            key={`stage-sp-${spIdx}`}
                            aria-hidden="true"
                            className="animate-hero-spark pointer-events-none absolute bottom-12 w-1.5 h-1.5 rounded-full"
                            style={{
                              left: `${24 + spIdx * 17}%`,
                              backgroundColor: spIdx % 2 === 0 ? stageAura : '#FFFFFF',
                              boxShadow: `0 0 8px ${stageAura}`,
                              animationDelay: `${spIdx * 0.42}s`,
                              animationDuration: `${1.5 + (spIdx % 2) * 0.35}s`,
                            }}
                          />
                        ))}
                      </>
                    )}

                    {/* Avenger Rank Crest above sprite inside inspect modal */}
                    {selectedUnlocked && (
                      <div className="relative z-10 w-full max-w-[165px] mb-1.5">
                        <AvengerRankCrest
                          trophies={heroTrophies[selected.id] ?? 0}
                          size={compact ? 'xs' : 'sm'}
                          hasClaimable={
                            countUnclaimedHeroRewards(
                              selected.id,
                              heroTrophies[selected.id] ?? 0,
                              claimedHeroRewards[selected.id] ?? [],
                            ) > 0
                          }
                        />
                      </div>
                    )}

                    <div className="relative z-10 text-[10px] font-mono text-slate-300 mb-1 text-center">
                      <span style={{ color: RARITY_META[selected.rarity].color }} className="font-bold">
                        {RARITY_META[selected.rarity].shortLabel}
                      </span>{' '}
                      ·{' '}
                      {selected.isGoalkeeper ? (
                        <span className="text-amber-300 font-bold">STATS FIJAS</span>
                      ) : (
                        <span
                          className={
                            selected.level >= MAX_CHARACTER_LEVEL
                              ? 'text-yellow-300 font-bold'
                              : 'text-emerald-300 font-bold'
                          }
                        >
                          {selected.level >= MAX_CHARACTER_LEVEL
                            ? 'NIVEL MAX'
                            : `NIVEL ${selected.level}/${MAX_CHARACTER_LEVEL}`}
                        </span>
                      )}
                    </div>

                    {levelUpCelebrating && levelUpBurstKey > 0 && (
                      <>
                        <div
                          key={`lv-rays-${levelUpBurstKey}`}
                          aria-hidden="true"
                          className="animate-victory-rays pointer-events-none absolute -inset-10 opacity-45"
                          style={{
                            background:
                              'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.7) 0deg 16deg, transparent 16deg 32deg)',
                          }}
                        />
                        <span
                          key={`lv-ring-${levelUpBurstKey}`}
                          aria-hidden="true"
                          className="animate-levelup-ring pointer-events-none absolute inset-6 rounded-full border-4 border-yellow-300 z-20"
                        />
                        <div
                          key={`lv-tag-${levelUpBurstKey}`}
                          className="animate-levelup-tag pointer-events-none absolute top-7 px-2.5 py-1 bg-yellow-300 text-slate-950 border-2 border-white font-pixel text-[9px] sm:text-[10px] rounded-sm shadow-lg z-30 whitespace-nowrap"
                        >
                          ¡NIVEL {selected.level}!
                        </div>
                      </>
                    )}

                    {/* Pose tap shockwave ring */}
                    {poseBurstKey > 0 && greetingActive && !levelUpCelebrating && (
                      <span
                        key={`pose-ring-${poseBurstKey}`}
                        aria-hidden="true"
                        style={{ borderColor: stageAura }}
                        className="animate-levelup-ring pointer-events-none absolute inset-8 rounded-full border-4 z-20"
                      />
                    )}

                    {greetingActive && !levelUpCelebrating && (
                      <div
                        key={`quip-${poseBurstKey}`}
                        className="animate-hero-quip pointer-events-none absolute top-9 px-2.5 py-0.5 bg-white text-slate-950 border border-slate-900 font-pixel text-[9px] rounded-sm shadow-md z-30 whitespace-nowrap"
                      >
                        {selected.animation.greeting}
                      </div>
                    )}

                    <button
                      onClick={handleTapModalSprite}
                      title="Toca para cambiar de pose"
                      className="relative z-10 cursor-pointer rounded-sm transition-transform hover:scale-105 active:scale-95"
                    >
                      <PixelAnimalCanvas
                        player={selected}
                        size={compact ? 104 : 152}
                        animate
                        action={activeModalPose}
                        abilityActive={selectedUnlocked}
                        locked={!selectedUnlocked}
                      />
                    </button>

                    {selectedUnlocked && (
                      <div className="relative z-10 font-mono text-[8px] text-sky-200/70 tracking-wider mt-0.5">
                        TOCA PARA POSE
                      </div>
                    )}

                    {/* Avenger Points pill (only for upgradeable outfield Avengers) */}
                    {!selected.isGoalkeeper && (
                      <div className="relative z-10 mt-1.5 flex items-center gap-1.5 bg-[#151B36] border border-sky-400/35 px-2.5 py-1 rounded-sm">
                        <MjolnirIcon size={15} />
                        <span className="font-mono text-xs font-bold text-sky-300 tabular-nums">
                          {selectedPts} pts
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Right: Stats, Rarity Ability, Upgrade Button & Lineup Button */}
              <div className="col-span-7 flex flex-col gap-2.5">
                <div>
                  <h2
                    className={`font-pixel text-white ${
                      compact ? 'text-sm' : 'text-lg sm:text-xl'
                    }`}
                  >
                    {selected.name}
                  </h2>
                  <p className="text-[11px] sm:text-xs text-slate-300">
                    <span
                      className={
                        selected.isGoalkeeper
                          ? 'text-amber-300 font-semibold'
                          : selected.alignment === 'heroe'
                            ? 'text-emerald-300 font-semibold'
                            : 'text-rose-400 font-semibold'
                      }
                    >
                      {selected.isGoalkeeper
                        ? 'Portero Exclusivo'
                        : selected.alignment === 'heroe'
                          ? 'Vengador / Héroe'
                          : 'Villano Marvel'}
                    </span>{' '}
                    · {selected.alias} · {selected.role}
                  </p>
                </div>

                {/* 3 Core Stats with Next-Level Preview (only for non-GK) */}
                <div className="space-y-1.5 py-1.5 border-y border-slate-500/20">
                  {(selected.isGoalkeeper && selected.gkStats
                    ? [
                        { label: 'Velocidad', value: selected.gkStats.speed, color: '#38BDF8', Icon: Zap },
                        { label: 'Parada', value: selected.gkStats.diving, color: '#F59E0B', Icon: Hand },
                        { label: 'Reflejos', value: selected.gkStats.reflexes, color: '#34D399', Icon: Eye },
                      ]
                    : [
                        { label: 'Fuerza', value: selected.stats.strength, color: '#F59E0B', Icon: Shield },
                        { label: 'Velocidad', value: selected.stats.speed, color: '#38BDF8', Icon: Zap },
                        { label: 'Tiro', value: selected.stats.shooting, color: '#FB7185', Icon: Crosshair },
                      ]
                  ).map(({ label, value, color, Icon }) => {
                    const nextVal =
                      !selected.isGoalkeeper && selected.level < MAX_CHARACTER_LEVEL
                        ? getStatForLevel(selected.level + 1)
                        : null;
                    return (
                      <div key={label}>
                        <div className="flex items-center justify-between text-[11px] mb-0.5">
                          <span className="flex items-center gap-1 text-slate-100">
                            <Icon className="w-3.5 h-3.5" style={{ color }} />
                            {label}
                          </span>
                          <span className="font-mono font-bold tabular-nums text-white">
                            {value}
                            {nextVal !== null && (
                              <span className="text-emerald-300 text-[10px]"> → {nextVal}</span>
                            )}
                            <span className="text-slate-400"> / 100</span>
                          </span>
                        </div>
                        <div className="relative w-full h-2 bg-[#080C1A] border border-slate-600/35 overflow-hidden">
                          <div
                            className="relative h-full overflow-hidden transition-all duration-300"
                            style={{ width: `${value}%`, backgroundColor: color }}
                          >
                            <span
                              aria-hidden="true"
                              className="animate-progress-glint pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Unique Rarity-Tiered Ability OR Fixed-Stat Goalkeeper info */}
                {selected.isGoalkeeper || !selected.ability ? (
                  <div className="bg-[#0B0F21] border border-amber-400/45 p-2.5 rounded-sm">
                    <div className="flex items-center justify-between text-[11px] mb-0.5">
                      <span className="font-pixel text-amber-300 flex items-center gap-1">
                        <Hand className="w-3.5 h-3.5 text-amber-300" />
                        ESTADÍSTICAS FIJAS POR RAREZA
                      </span>
                      <span
                        className="text-[10px] font-mono font-bold"
                        style={{ color: RARITY_META[selected.rarity].color }}
                      >
                        {RARITY_META[selected.rarity].shortLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-200/85 leading-snug">
                      Los porteros no tienen habilidad única ni mejoras: cuanto mayor sea su rareza (de Común a Legendario), mejores serán su velocidad, parada y reflejos en el partido.
                    </p>
                  </div>
                ) : (
                  <div
                    style={{ borderColor: `${RARITY_META[selected.rarity].color}55` }}
                    className="bg-[#0B0F21] border p-2.5 rounded-sm"
                  >
                    <div className="flex items-center justify-between text-[11px] mb-0.5">
                      <span className="font-pixel text-white flex items-center gap-1">
                        <Snowflake
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: selected.ability.color }}
                        />
                        {selected.ability.name}
                      </span>
                      <span
                        className="text-[10px] font-mono font-bold"
                        style={{ color: RARITY_META[selected.rarity].color }}
                      >
                        {RARITY_META[selected.rarity].shortLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-200/85 leading-snug">
                      {selected.ability.description}
                    </p>
                  </div>
                )}

                {/* Upgrade & Lineup Action Row */}
                <div className="flex flex-col gap-1.5 pt-0.5">
                  {unlockedSet.has(selected.id) ? (
                    <>
                      {/* LEVEL UPGRADE BUTTON (Field Avengers ONLY — GKs have fixed stats!) */}
                      {!selected.isGoalkeeper && (
                        selectedCost === null ? (
                          <div className="flex items-center justify-center gap-2 py-2 px-3 font-pixel text-xs bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-300 text-slate-950 border-2 border-yellow-100 rounded-sm shadow-lg">
                            <Crown className="w-4 h-4" />
                            <span>NIVEL MAX (100 EN TODO)</span>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              if (!canUpgradeSelected) return;
                              soundEngine.playAbility();
                              onUpgradeCharacter(selected.id);
                              setLevelUpBurstKey((k) => k + 1);
                              setLevelUpCelebrating(true);
                              setGreetingActive(true);
                              window.setTimeout(() => {
                                setLevelUpCelebrating(false);
                                setGreetingActive(false);
                              }, 1550);
                            }}
                            disabled={!canUpgradeSelected}
                            className={`relative overflow-hidden w-full flex items-center justify-center flex-wrap gap-2 py-2 px-3 font-pixel text-[10px] sm:text-xs border-2 transition-transform active:translate-y-0.5 ${
                              canUpgradeSelected
                                ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-white cursor-pointer'
                                : 'bg-slate-800/90 text-slate-400 border-slate-700 cursor-not-allowed'
                            }`}
                          >
                            {canUpgradeSelected && (
                              <span
                                aria-hidden="true"
                                className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                              />
                            )}
                            <ArrowUpCircle className="relative z-10 w-4 h-4 shrink-0" />
                            <span className="relative z-10">MEJORAR A NV {selected.level + 1}</span>
                            <span className="relative z-10 inline-flex items-center gap-1 font-mono text-[11px] font-bold">
                              <Coins className="w-3 h-3" />
                              {selectedCost.coins}
                            </span>
                            <span className="relative z-10 inline-flex items-center gap-1 font-mono text-[11px] font-bold">
                              <MjolnirIcon size={13} />
                              {selectedPts}/{selectedCost.points}
                            </span>
                          </button>
                        )
                      )}

                      {/* PER-AVENGER TROPHY ROAD CTA */}
                      {(() => {
                        const selTrophies = Math.max(0, Math.floor(heroTrophies[selected.id] ?? 0));
                        const selUnclaimed = countUnclaimedHeroRewards(
                          selected.id,
                          selTrophies,
                          claimedHeroRewards[selected.id] ?? [],
                        );
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setTrophyRoadHeroId(selected.id);
                            }}
                            className="w-full flex items-center justify-center gap-2 py-2 px-3 font-pixel text-[10px] sm:text-xs bg-gradient-to-r from-amber-500/25 via-yellow-500/20 to-amber-500/25 hover:from-amber-400/35 hover:to-yellow-400/35 text-amber-200 border-2 border-amber-400/75 rounded-sm cursor-pointer transition-colors"
                          >
                            <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                            <span>
                              CAMINO DE TROFEOS ({selTrophies} · R{getHeroRank(selTrophies)})
                            </span>
                            {selUnclaimed > 0 && (
                              <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 font-mono text-[9px] font-bold rounded-sm">
                                +{selUnclaimed}
                              </span>
                            )}
                          </button>
                        );
                      })()}

                      {/* LINEUP BUTTON */}
                      {selected.isGoalkeeper ? (
                        <button
                          disabled={lineup[0]?.playerId === selected.id}
                          onClick={() => {
                            soundEngine.playClick();
                            onToggleLineup(selected.id);
                          }}
                          className={`w-full py-2 px-3 font-pixel text-[10px] sm:text-xs border-2 transition-colors ${
                            lineup[0]?.playerId === selected.id
                              ? 'bg-amber-950/60 text-amber-300 border-amber-400/60 cursor-default'
                              : 'bg-amber-400 text-slate-950 border-amber-200 hover:bg-amber-300 cursor-pointer'
                          }`}
                        >
                          {lineup[0]?.playerId === selected.id
                            ? 'PORTERO TITULAR ACTUAL'
                            : 'PONER DE PORTERO TITULAR'}
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            onToggleLineup(selected.id);
                          }}
                          className={`w-full py-2 px-3 font-pixel text-[10px] sm:text-xs border-2 cursor-pointer transition-colors ${
                            lineupSet.has(selected.id)
                              ? 'bg-slate-800 text-rose-300 border-rose-400/60 hover:bg-rose-950/50'
                              : 'bg-sky-400 text-slate-950 border-white hover:bg-sky-300'
                          }`}
                        >
                          {lineupSet.has(selected.id)
                            ? 'QUITAR DE ALINEACIÓN'
                            : fieldLineupCount >= 4
                              ? 'CAMPO LLENO (4/4)'
                              : 'AÑADIR A ALINEACIÓN'}
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedId(null);
                        onGoToShop();
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 font-pixel text-xs bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white cursor-pointer"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>SOLO EN SOBRES · IR A LA TIENDA</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== PER-AVENGER TROPHY ROAD MODAL ==================== */}
      {trophyRoadHero && (
        <HeroTrophyRoadModal
          character={trophyRoadHero}
          trophies={heroTrophies[trophyRoadHero.id] ?? 0}
          claimedMilestones={claimedHeroRewards[trophyRoadHero.id] ?? []}
          onClaimMilestone={onClaimHeroMilestone}
          onClose={() => setTrophyRoadHeroId(null)}
        />
      )}
    </div>
  );
}
