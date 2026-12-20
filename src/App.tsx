import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Users,
  Shield,
  ShoppingBag,
  Volume2,
  VolumeX,
  Coins,
  Swords,
  Globe,
  AlertTriangle,
  Settings,
  Dumbbell,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  ANIMALS,
  ANIMAL_BY_ID,
  DEFAULT_LINEUP,
  INITIAL_UNLOCKED_IDS,
  RARITY_META,
  RARITY_ORDER,
  getPlayersByRarity,
  pickAiTeamForDifficulty,
} from './data/animals';
import {
  MAX_CHARACTER_LEVEL,
  PACK_PRICE,
  generateDailyShopOffers,
  getTodayKey,
  getUpgradeCost,
  rollAvengerPack,
  rollDailyFreeReward,
  withCharacterLevel,
} from './game/progression';
import type {
  AnimalPlayer,
  AppScreen,
  ControlsLayout,
  DailyShopOffer,
  LineupSlot,
  MatchSummaryData,
  PackOpenResult,
  Rarity,
} from './types/game';
import {
  getDefaultControlsLayout,
  loadControlsLayout,
  saveControlsLayout,
} from './game/controlsLayout';
import { RetroArenaBackdrop } from './components/RetroArenaBackdrop';
import { PixelAnimalCanvas } from './components/PixelAnimalCanvas';
import { PlayersScreen } from './components/PlayersScreen';
import { LineupScreen } from './components/LineupScreen';
import { ShopScreen } from './components/ShopScreen';
import { PreMatchScreen } from './components/PreMatchScreen';
import { HockeyMatchScreen } from './components/HockeyMatchScreen';
import { PostMatchScreen } from './components/PostMatchScreen';
import {
  LandscapeLockOverlay,
  tryLockLandscape,
  useIsPortrait,
} from './components/LandscapeLockOverlay';
import { soundEngine } from './game/soundEngine';
import { useIsCompactMobile } from './hooks/useIsCompactMobile';

const STORAGE_KEY = 'avengers_hockey_save_v3';
const LEGACY_STORAGE_KEY = 'avengers_hockey_save_v2';

interface SavedState {
  unlockedIds: string[];
  lineup: LineupSlot[];
  coins: number;
  difficulty: Rarity;
  characterLevels: Record<string, number>;
  avengerPoints: Record<string, number>;
  dailyFreeClaimDate: string | null;
  purchasedDailyOffers: Record<string, string[]>;
}

/** Ensures Slot 0 is always a valid Goalkeeper and Slots 1-4 are always valid outfield skaters */
function sanitizeLineup(rawLineup: LineupSlot[], unlockedIds: string[]): LineupSlot[] {
  const unlockedSet = new Set(unlockedIds);
  const validSlots = rawLineup.filter(
    (s) => s && ANIMAL_BY_ID[s.playerId] && unlockedSet.has(s.playerId),
  );

  let gkSlot = validSlots.find((s) => ANIMAL_BY_ID[s.playerId]?.isGoalkeeper);
  if (!gkSlot) {
    const fallbackGk =
      unlockedIds.find((id) => ANIMAL_BY_ID[id]?.isGoalkeeper) ?? DEFAULT_LINEUP[0].playerId;
    gkSlot = { playerId: fallbackGk, x: 0.1, y: 0.5 };
  }

  const fieldSlots = validSlots
    .filter((s) => !ANIMAL_BY_ID[s.playerId]?.isGoalkeeper)
    .slice(0, 4);

  if (fieldSlots.length === 0) {
    return DEFAULT_LINEUP;
  }

  return [
    {
      ...gkSlot,
      x: Math.max(0.08, Math.min(0.18, gkSlot.x)),
      y: Math.max(0.32, Math.min(0.68, gkSlot.y)),
    },
    ...fieldSlots,
  ];
}

function loadSavedState(): SavedState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedState>;
      const validUnlocked = Array.isArray(parsed.unlockedIds)
        ? parsed.unlockedIds.filter((id) => Boolean(ANIMAL_BY_ID[id]))
        : INITIAL_UNLOCKED_IDS;
      const hasGk = validUnlocked.some((id) => ANIMAL_BY_ID[id]?.isGoalkeeper);
      const unlockedIds =
        validUnlocked.length >= 5 && hasGk ? validUnlocked : INITIAL_UNLOCKED_IDS;
      const lineup = Array.isArray(parsed.lineup)
        ? sanitizeLineup(parsed.lineup, unlockedIds)
        : DEFAULT_LINEUP;
      const coins = typeof parsed.coins === 'number' && parsed.coins >= 0 ? parsed.coins : 600;
      const difficulty =
        parsed.difficulty && RARITY_ORDER.includes(parsed.difficulty)
          ? parsed.difficulty
          : 'comun';
      const characterLevels =
        parsed.characterLevels && typeof parsed.characterLevels === 'object'
          ? parsed.characterLevels
          : {};
      const avengerPoints =
        parsed.avengerPoints && typeof parsed.avengerPoints === 'object'
          ? parsed.avengerPoints
          : {};
      const dailyFreeClaimDate =
        typeof parsed.dailyFreeClaimDate === 'string' ? parsed.dailyFreeClaimDate : null;
      const purchasedDailyOffers =
        parsed.purchasedDailyOffers && typeof parsed.purchasedDailyOffers === 'object'
          ? parsed.purchasedDailyOffers
          : {};
      return {
        unlockedIds,
        lineup,
        coins,
        difficulty,
        characterLevels,
        avengerPoints,
        dailyFreeClaimDate,
        purchasedDailyOffers,
      };
    }
  } catch {
    // Ignore parse errors
  }
  return {
    unlockedIds: INITIAL_UNLOCKED_IDS,
    lineup: DEFAULT_LINEUP,
    coins: 600,
    difficulty: 'comun',
    characterLevels: {},
    avengerPoints: {
      spiderman: 25,
      capitan_america: 25,
      black_widow: 20,
      ant_man: 20,
      gk_colossus: 20,
    },
    dailyFreeClaimDate: null,
    purchasedDailyOffers: {},
  };
}

export default function App() {
  const initial = useMemo(() => loadSavedState(), []);
  const isPortrait = useIsPortrait();
  const compact = useIsCompactMobile();
  const [screen, setScreen] = useState<AppScreen>('MENU');
  const [unlockedIds, setUnlockedIds] = useState<string[]>(initial.unlockedIds);
  const [lineup, setLineup] = useState<LineupSlot[]>(initial.lineup);
  const [coins, setCoins] = useState<number>(initial.coins);
  const [difficulty, setDifficulty] = useState<Rarity>(initial.difficulty);
  const [characterLevels, setCharacterLevels] = useState<Record<string, number>>(
    initial.characterLevels,
  );
  const [avengerPoints, setAvengerPoints] = useState<Record<string, number>>(
    initial.avengerPoints,
  );
  const [dailyFreeClaimDate, setDailyFreeClaimDate] = useState<string | null>(
    initial.dailyFreeClaimDate,
  );
  const [purchasedDailyOffers, setPurchasedDailyOffers] = useState<
    Record<string, string[]>
  >(initial.purchasedDailyOffers);
  const [muted, setMuted] = useState(false);
  const [lineupAlert, setLineupAlert] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [controlsLayout, setControlsLayout] = useState<ControlsLayout>(() =>
    loadControlsLayout(typeof window !== 'undefined' && window.innerHeight <= 460),
  );

  // Active match teams & post-match summary
  const [activeAiTeam, setActiveAiTeam] = useState<AnimalPlayer[]>([]);
  const [matchSummary, setMatchSummary] = useState<MatchSummaryData | null>(null);
  const [matchKey, setMatchKey] = useState(0);
  const lastAiIdsRef = useRef<string[]>([]);

  const todayKey = useMemo(() => getTodayKey(), []);
  const dailyFreeClaimed = dailyFreeClaimDate === todayKey;

  // Persist to localStorage whenever progression changes
  useEffect(() => {
    try {
      const data: SavedState = {
        unlockedIds,
        lineup,
        coins,
        difficulty,
        characterLevels,
        avengerPoints,
        dailyFreeClaimDate,
        purchasedDailyOffers,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [
    unlockedIds,
    lineup,
    coins,
    difficulty,
    characterLevels,
    avengerPoints,
    dailyFreeClaimDate,
    purchasedDailyOffers,
  ]);

  const leveledAnimals = useMemo(
    () => ANIMALS.map((c) => withCharacterLevel(c, characterLevels[c.id] ?? 1)),
    [characterLevels],
  );

  const leveledById = useMemo(
    () =>
      Object.fromEntries(leveledAnimals.map((c) => [c.id, c])) as Record<
        string,
        AnimalPlayer
      >,
    [leveledAnimals],
  );

  const playerTeam = useMemo(
    () =>
      lineup
        .map((s) => leveledById[s.playerId])
        .filter((p): p is AnimalPlayer => Boolean(p)),
    [lineup, leveledById],
  );

  const dailyOffers = useMemo(
    () => generateDailyShopOffers(todayKey, ANIMALS, unlockedIds),
    [todayKey, unlockedIds],
  );

  const dailyFreeReward = useMemo(
    () => rollDailyFreeReward(todayKey, ANIMALS, unlockedIds),
    [todayKey, unlockedIds],
  );

  const toggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
    if (!next) soundEngine.playClick();
  };

  /** Upgrade any unlocked character (field Avenger OR Goalkeeper) from Level 1 up to Level 10 MAX */
  const handleUpgradeCharacter = (playerId: string) => {
    if (!unlockedIds.includes(playerId)) return;
    const currentLevel = characterLevels[playerId] ?? 1;
    if (currentLevel >= MAX_CHARACTER_LEVEL) return;
    const cost = getUpgradeCost(currentLevel);
    if (!cost) return;
    const currentPts = avengerPoints[playerId] ?? 0;
    if (coins < cost.coins || currentPts < cost.points) return;

    setCoins((c) => c - cost.coins);
    setAvengerPoints((prev) => ({
      ...prev,
      [playerId]: Math.max(0, (prev[playerId] ?? 0) - cost.points),
    }));
    setCharacterLevels((prev) => ({
      ...prev,
      [playerId]: currentLevel + 1,
    }));
  };

  /** Buy a 5,000-coin Avenger Pack with exact user-requested drops & odds */
  const handleBuyPack = (): PackOpenResult | null => {
    if (coins < PACK_PRICE) return null;
    const result = rollAvengerPack(ANIMALS, unlockedIds);
    setCoins((c) => c - PACK_PRICE + result.coinsWon);
    setAvengerPoints((prev) => {
      const next = { ...prev };
      for (const award of result.pointsAwards) {
        next[award.playerId] = (next[award.playerId] ?? 0) + award.amount;
      }
      return next;
    });
    if (result.newCharacter && !unlockedIds.includes(result.newCharacter.id)) {
      const newId = result.newCharacter.id;
      setUnlockedIds((prev) => [...prev, newId]);
    }
    return result;
  };

  /** Claim today's FREE daily gift (coins or Thor Hammer Avenger Points) */
  const handleClaimDailyFree = () => {
    if (dailyFreeClaimed) return;
    setDailyFreeClaimDate(todayKey);
    if (dailyFreeReward.kind === 'coins') {
      setCoins((c) => c + dailyFreeReward.amount);
    } else if (dailyFreeReward.playerId) {
      const pid = dailyFreeReward.playerId;
      setAvengerPoints((prev) => ({
        ...prev,
        [pid]: (prev[pid] ?? 0) + dailyFreeReward.amount,
      }));
    }
  };

  /** Purchase a daily rotating Avenger Points offer with coins */
  const handleBuyDailyOffer = (offer: DailyShopOffer) => {
    const todayBought = purchasedDailyOffers[todayKey] ?? [];
    if (todayBought.includes(offer.offerId)) return;
    if (coins < offer.coinCost) return;

    setCoins((c) => c - offer.coinCost);
    setAvengerPoints((prev) => ({
      ...prev,
      [offer.playerId]: (prev[offer.playerId] ?? 0) + offer.points,
    }));
    setPurchasedDailyOffers((prev) => ({
      ...prev,
      [todayKey]: [...(prev[todayKey] ?? []), offer.offerId],
    }));
  };

  // Enforces strict Goalkeeper (slot 0) vs Outfield (slots 1-4) rules
  const handleToggleLineup = (playerId: string) => {
    if (!unlockedIds.includes(playerId)) return;
    const target = ANIMAL_BY_ID[playerId];
    if (!target) return;

    if (target.isGoalkeeper) {
      setLineup((prev) => {
        const rest = prev.slice(1).filter((s) => !ANIMAL_BY_ID[s.playerId]?.isGoalkeeper);
        return [{ playerId, x: prev[0]?.x ?? 0.1, y: prev[0]?.y ?? 0.5 }, ...rest];
      });
      return;
    }

    const exists = lineup.some((s, idx) => idx > 0 && s.playerId === playerId);
    if (exists) {
      setLineup((prev) => prev.filter((s, idx) => idx === 0 || s.playerId !== playerId));
    } else if (lineup.length < 5) {
      const fallbackPos = DEFAULT_LINEUP[lineup.length] ?? { x: 0.5, y: 0.5 };
      setLineup((prev) => [...prev, { playerId, x: fallbackPos.x, y: fallbackPos.y }]);
    }
  };

  const handleLaunchMatch = () => {
    soundEngine.playClick();
    tryLockLandscape();
    const hasValidGk = playerTeam[0]?.isGoalkeeper === true;
    const validFieldCount = playerTeam.slice(1).filter((p) => !p.isGoalkeeper).length;
    if (playerTeam.length !== 5 || !hasValidGk || validFieldCount !== 4) {
      setLineupAlert(
        'Necesitas 1 portero exclusivo y 4 jugadores de campo en tu alineación antes de saltar al hielo.',
      );
      return;
    }
    setLineupAlert(null);
    // Rotate rivals so each match brings fresh opponents!
    const aiSquad = pickAiTeamForDifficulty(difficulty, lastAiIdsRef.current);
    lastAiIdsRef.current = aiSquad.map((p) => p.id);
    setActiveAiTeam(aiSquad);
    setMatchSummary(null);
    setMatchKey((k) => k + 1);
    setScreen('PRE_MATCH');
  };

  const handleFinishMatch = useCallback((summary: MatchSummaryData) => {
    setCoins((c) => c + summary.coinsEarned);
    setMatchSummary(summary);
    setScreen('POST_MATCH');
  }, []);

  const handleSaveControlsLayout = useCallback((nextLayout: ControlsLayout) => {
    setControlsLayout(nextLayout);
    saveControlsLayout(nextLayout);
  }, []);

  const handleLaunchTraining = () => {
    soundEngine.playClick();
    tryLockLandscape();
    setSettingsOpen(false);
    setMatchKey((k) => k + 1);
    setScreen('TRAINING');
  };

  const showMenuChrome =
    screen === 'MENU' ||
    screen === 'SHOP' ||
    screen === 'PLAYERS' ||
    screen === 'LINEUP';

  const diffPreviewPlayers = useMemo(() => {
    const all = getPlayersByRarity(difficulty);
    const gk = all.find((p) => p.isGoalkeeper);
    const skaters = all.filter((p) => !p.isGoalkeeper).slice(0, 4);
    return gk ? [gk, ...skaters] : all.slice(0, 5);
  }, [difficulty]);

  return (
    <div className="relative w-full h-full flex bg-[#0C0F1D] text-slate-50 overflow-hidden">
      {/* Mandatory Landscape Mode Enforcer */}
      <LandscapeLockOverlay isPortrait={isPortrait} />

      {/* Live 2D Pixel-Art Hockey Stadium Backdrop */}
      {showMenuChrome && <RetroArenaBackdrop />}

      {/* ==================== COLORFUL COMPACT LEFT SIDE ICON NAVIGATION ==================== */}
      {showMenuChrome && (
        <nav
          aria-label="Navegación lateral"
          className={`fixed top-1/2 -translate-y-1/2 z-30 flex flex-col items-center bg-[#101326]/95 border-2 border-amber-400/40 rounded-sm shadow-2xl ${
            compact ? 'left-1.5 gap-1 p-1' : 'left-2 sm:left-3 gap-2 p-1.5'
          }`}
        >
          {(
            [
              [
                'MENU',
                'JUGAR',
                Play,
                'Pantalla principal · Jugar',
                'bg-rose-500 text-white border-white shadow-rose-500/40',
                'text-rose-300 border-rose-500/30 hover:bg-rose-950/70',
              ],
              [
                'SHOP',
                'TIENDA',
                ShoppingBag,
                'Tienda · Sobres y Ofertas Diarias',
                'bg-amber-400 text-slate-950 border-white shadow-amber-400/40',
                'text-amber-300 border-amber-400/30 hover:bg-amber-950/60',
              ],
              [
                'PLAYERS',
                'HÉROES',
                Shield,
                'Vengadores y Villanos · Mejoras',
                'bg-emerald-400 text-slate-950 border-white shadow-emerald-400/40',
                'text-emerald-300 border-emerald-400/30 hover:bg-emerald-950/60',
              ],
              [
                'LINEUP',
                'TÁCTICA',
                Users,
                'Alineación y Portero',
                'bg-sky-400 text-slate-950 border-white shadow-sky-400/40',
                'text-sky-300 border-sky-400/30 hover:bg-sky-950/60',
              ],
            ] as const
          ).map(([tab, microLabel, Icon, tooltip, activeStyle, idleStyle]) => {
            const active = screen === tab;
            const showDot = tab === 'SHOP' && !dailyFreeClaimed;
            return (
              <button
                key={tab}
                onClick={() => {
                  soundEngine.playClick();
                  setScreen(tab);
                }}
                title={tooltip}
                aria-label={tooltip}
                className={`relative group flex flex-col items-center justify-center rounded-sm border-2 transition-all cursor-pointer ${
                  compact ? 'w-10 h-10' : 'w-12 h-12 sm:w-13 sm:h-13'
                } ${active ? `${activeStyle} shadow-lg scale-105` : `bg-[#171C36]/95 ${idleStyle}`}`}
              >
                {showDot && (
                  <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 border border-slate-950 rounded-full animate-pulse" />
                )}
                <Icon className={compact ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'} />
                <span
                  className={`font-pixel leading-none mt-0.5 tracking-tight ${
                    compact ? 'text-[6px]' : 'text-[7px]'
                  }`}
                >
                  {microLabel}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      {/* ==================== COMPACT RIGHT SIDE UTILITY ICONS (COINS & AUDIO) ==================== */}
      {showMenuChrome && (
        <div
          className={`fixed z-30 flex flex-col items-end ${
            compact ? 'right-1.5 top-1.5 gap-1' : 'right-2 sm:right-3 top-2.5 gap-1.5'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 bg-[#12152A]/95 border border-amber-400/55 rounded-sm shadow-lg ${
              compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
            }`}
          >
            <Coins className={compact ? 'w-3 h-3 text-amber-400' : 'w-3.5 h-3.5 text-amber-400'} />
            <span
              className={`font-mono font-bold text-amber-300 tabular-nums ${
                compact ? 'text-[11px]' : 'text-xs'
              }`}
            >
              {coins.toLocaleString('es-ES')}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                soundEngine.playClick();
                setSettingsOpen(true);
              }}
              title="Ajustes del juego y Entrenamiento"
              aria-label="Ajustes del juego"
              className={`flex items-center justify-center bg-[#12152A]/95 hover:bg-[#1E2447] text-sky-300 hover:text-white border border-sky-400/45 rounded-sm shadow-lg cursor-pointer ${
                compact ? 'w-7 h-7' : 'w-9 h-9'
              }`}
            >
              <Settings className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            </button>
            <button
              onClick={toggleMute}
              title={muted ? 'Activar sonido' : 'Silenciar sonido'}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className={`flex items-center justify-center bg-[#12152A]/95 hover:bg-[#1E2447] text-amber-200 hover:text-white border border-amber-400/35 rounded-sm shadow-lg cursor-pointer ${
                compact ? 'w-7 h-7' : 'w-9 h-9'
              }`}
            >
              {muted ? (
                <VolumeX className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              ) : (
                <Volume2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              )}
            </button>
          </div>
        </div>
      )}

      {/* ==================== FULL-SCREEN MAIN CONTENT AREA ==================== */}
      <main
        className={`relative flex-1 min-w-0 h-full overflow-hidden ${
          showMenuChrome
            ? compact
              ? 'pl-13 pr-2'
              : 'pl-16 sm:pl-20 pr-3 sm:pr-14'
            : ''
        }`}
      >
        {screen === 'MENU' && (
          <div
            className={`relative z-10 h-full w-full overflow-y-auto flex items-center justify-center ${
              compact ? 'py-1.5' : 'py-3 sm:py-4'
            }`}
          >
            <div
              className={`w-full max-w-5xl grid grid-cols-12 items-stretch ${
                compact ? 'gap-2' : 'gap-3.5 sm:gap-4'
              }`}
            >
              {/* LEFT: Main Match Launcher & Active 5-Player Squad Preview */}
              <div
                className={`col-span-7 flex flex-col justify-between bg-gradient-to-br from-[#191029]/94 via-[#11172E]/94 to-[#0F2138]/94 border-2 border-rose-500/60 rounded-sm shadow-2xl ${
                  compact ? 'p-2.5' : 'p-4 sm:p-5'
                }`}
              >
                <div>
                  <div
                    className={`font-mono text-amber-300 tracking-widest mb-0.5 ${
                      compact ? 'text-[8px]' : 'text-[10px] sm:text-[11px]'
                    }`}
                  >
                    MARVEL ICE ARENA · 5V5 RETRO PIXEL ART
                  </div>
                  <h1
                    className={`font-pixel text-white leading-tight [text-wrap:balance] ${
                      compact ? 'text-base' : 'text-xl sm:text-3xl'
                    }`}
                  >
                    AVENGERS{' '}
                    <span className="text-rose-400">HOCKEY</span>
                  </h1>
                  {!compact && (
                    <p className="text-xs text-slate-200/85 mt-1 max-w-lg leading-relaxed hidden sm:block">
                      {ANIMALS.length} Vengadores, Villanos y 12 Porteros de Marvel en pixel art HD. Abre sobres en la Tienda y súbelos hasta Nivel 10 MAX.
                    </p>
                  )}
                </div>

                {/* Current 5-Player Squad Strip */}
                <div className={compact ? 'my-1.5' : 'my-3'}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span
                      className={`font-pixel text-amber-300 ${
                        compact ? 'text-[8px]' : 'text-[10px] sm:text-[11px]'
                      }`}
                    >
                      TU ESCUADRÓN ({playerTeam.length}/5)
                    </span>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setScreen('LINEUP');
                      }}
                      className={`text-emerald-300 hover:text-white underline underline-offset-4 cursor-pointer ${
                        compact ? 'text-[10px]' : 'text-xs'
                      }`}
                    >
                      Editar táctica
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1 sm:gap-2">
                    {playerTeam.map((p, idx) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setScreen('LINEUP');
                        }}
                        style={{
                          borderColor:
                            idx === 0 ? '#FBBF24' : `${RARITY_META[p.rarity].color}99`,
                        }}
                        className={`flex flex-col items-center bg-[#121831]/95 border-2 rounded-sm hover:border-white transition-colors cursor-pointer ${
                          compact ? 'p-1' : 'p-1 sm:p-1.5'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between font-mono text-[7px] font-bold leading-none mb-0.5">
                          <span className={idx === 0 ? 'text-amber-300' : 'text-sky-300/80'}>
                            {idx === 0 ? 'POR' : p.role.slice(0, 3).toUpperCase()}
                          </span>
                          <span
                            className={
                              p.level >= MAX_CHARACTER_LEVEL
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                            }
                          >
                            {p.level >= MAX_CHARACTER_LEVEL ? 'MAX' : `N${p.level}`}
                          </span>
                        </div>
                        <PixelAnimalCanvas
                          player={p}
                          size={compact ? 36 : 56}
                          animate
                        />
                        <span
                          className={`font-pixel text-white truncate w-full text-center mt-0.5 ${
                            compact ? 'text-[7px]' : 'text-[8px] sm:text-[9px]'
                          }`}
                        >
                          {p.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {lineupAlert && (
                  <div className="mb-1.5 flex items-center gap-2 p-2 bg-amber-950/85 border border-amber-400/60 text-amber-200 text-[11px] rounded-sm">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{lineupAlert}</span>
                  </div>
                )}

                {/* Primary CTA: Start Match vs AI + Online Coming Soon */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleLaunchMatch}
                    className={`flex-1 flex items-center justify-center gap-2 font-pixel bg-gradient-to-r from-rose-500 via-red-500 to-amber-500 hover:brightness-110 active:translate-y-0.5 text-white border-2 border-white shadow-lg transition-transform cursor-pointer whitespace-nowrap ${
                      compact ? 'py-2 px-3 text-[10px]' : 'py-3 px-4 text-xs sm:text-sm'
                    }`}
                  >
                    <Swords className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4 sm:w-5 sm:h-5'} />
                    <span>INICIAR PARTIDO</span>
                  </button>

                  <button
                    disabled
                    title="El modo multijugador online llegará en la próxima actualización"
                    className={`flex items-center justify-center gap-1 font-pixel bg-[#161B33] text-slate-400 border border-slate-600/40 cursor-not-allowed whitespace-nowrap ${
                      compact ? 'py-2 px-2 text-[8px]' : 'py-3 px-3 text-[10px] sm:text-xs'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>ONLINE</span>
                  </button>
                </div>
              </div>

              {/* RIGHT: AI Difficulty Selector by Real Game Rarity */}
              <div
                className={`col-span-5 flex flex-col justify-between bg-gradient-to-br from-[#12162D]/94 to-[#0F1E30]/94 border-2 border-amber-400/45 rounded-sm shadow-2xl ${
                  compact ? 'p-2.5' : 'p-4'
                }`}
              >
                <div>
                  <div
                    className={`font-pixel text-amber-300 mb-0.5 ${
                      compact ? 'text-[9px]' : 'text-[11px] sm:text-xs'
                    }`}
                  >
                    DIFICULTAD DE LA IA
                  </div>
                  {!compact && (
                    <p className="text-[11px] text-slate-300/80 mb-2">
                      Rivales aleatorios distintos en cada partido:
                    </p>
                  )}

                  <div className={`grid grid-cols-2 ${compact ? 'gap-1 mt-1' : 'gap-1.5 sm:gap-2'}`}>
                    {RARITY_ORDER.map((r) => {
                      const meta = RARITY_META[r];
                      const active = difficulty === r;
                      return (
                        <button
                          key={r}
                          onClick={() => {
                            soundEngine.playClick();
                            setDifficulty(r);
                          }}
                          style={{
                            borderColor: active ? meta.color : 'rgba(148,163,184,0.2)',
                            backgroundColor: active ? meta.bgSoft : '#141A33',
                          }}
                          className={`flex flex-col items-start rounded-sm border-2 text-left transition-transform active:scale-98 cursor-pointer ${
                            compact ? 'px-2 py-1' : 'px-2.5 py-2'
                          }`}
                        >
                          <span
                            className={`font-pixel ${
                              compact ? 'text-[8px]' : 'text-[10px] sm:text-xs'
                            }`}
                            style={{ color: meta.color }}
                          >
                            {meta.label}
                          </span>
                          <span
                            className={`font-mono text-amber-200/85 tabular-nums ${
                              compact ? 'text-[8px]' : 'text-[10px] mt-0.5'
                            }`}
                          >
                            +{meta.rewardWin} mon.
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live preview of real AI rivals pool */}
                <div className={`${compact ? 'mt-1.5 pt-1.5' : 'mt-3 pt-2.5'} border-t border-amber-400/20`}>
                  <div
                    className={`flex items-center justify-between mb-1 ${
                      compact ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
                    }`}
                  >
                    <span className="text-slate-200/85">
                      Pool ({RARITY_META[difficulty].label}):
                    </span>
                    <span className="font-mono text-amber-300/90 tabular-nums">
                      {getPlayersByRarity(difficulty).length} cartas · rotación aleatoria
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 bg-[#0C1022] border border-amber-400/20 p-1 rounded-sm">
                    {diffPreviewPlayers.map((rival) => (
                      <div key={rival.id} className="flex flex-col items-center w-1/5">
                        <PixelAnimalCanvas
                          player={rival}
                          size={compact ? 28 : 38}
                          animate={false}
                          facing={-1}
                        />
                        <span
                          className={`text-[7px] sm:text-[8px] truncate w-full text-center ${
                            rival.isGoalkeeper ? 'text-amber-300 font-bold' : 'text-slate-200/80'
                          }`}
                        >
                          {rival.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {screen === 'SHOP' && (
          <ShopScreen
            coins={coins}
            avengerPoints={avengerPoints}
            dailyOffers={dailyOffers}
            purchasedOfferIds={purchasedDailyOffers[todayKey] ?? []}
            dailyFreeReward={dailyFreeReward}
            dailyFreeClaimed={dailyFreeClaimed}
            onBuyPack={handleBuyPack}
            onClaimDailyFree={handleClaimDailyFree}
            onBuyDailyOffer={handleBuyDailyOffer}
          />
        )}

        {screen === 'PLAYERS' && (
          <PlayersScreen
            animals={leveledAnimals}
            unlockedIds={unlockedIds}
            lineup={lineup}
            coins={coins}
            avengerPoints={avengerPoints}
            onUpgradeCharacter={handleUpgradeCharacter}
            onToggleLineup={handleToggleLineup}
            onGoToShop={() => setScreen('SHOP')}
          />
        )}

        {screen === 'LINEUP' && (
          <LineupScreen
            lineup={lineup}
            unlockedIds={unlockedIds}
            difficulty={difficulty}
            leveledById={leveledById}
            onChangeLineup={setLineup}
          />
        )}

        {screen === 'PRE_MATCH' && (
          <PreMatchScreen
            playerTeam={playerTeam}
            aiTeam={activeAiTeam}
            difficulty={difficulty}
            onStartMatch={() => setScreen('MATCH')}
          />
        )}

        {screen === 'MATCH' && (
          <HockeyMatchScreen
            key={matchKey}
            mode="match"
            playerTeam={playerTeam}
            playerLineup={lineup}
            aiTeam={activeAiTeam}
            difficulty={difficulty}
            forcePaused={isPortrait}
            controlsLayout={controlsLayout}
            onSaveControlsLayout={handleSaveControlsLayout}
            onFinishMatch={handleFinishMatch}
            onExitToMenu={() => setScreen('MENU')}
          />
        )}

        {screen === 'TRAINING' && (
          <HockeyMatchScreen
            key={`training-${matchKey}`}
            mode="training"
            playerTeam={playerTeam}
            playerLineup={lineup}
            aiTeam={activeAiTeam.length > 0 ? activeAiTeam : playerTeam}
            difficulty={difficulty}
            forcePaused={isPortrait}
            controlsLayout={controlsLayout}
            onSaveControlsLayout={handleSaveControlsLayout}
            onFinishMatch={handleFinishMatch}
            onExitToMenu={() => setScreen('MENU')}
          />
        )}

        {screen === 'POST_MATCH' && matchSummary && (
          <PostMatchScreen
            summary={matchSummary}
            onPlayAgain={handleLaunchMatch}
            onReturnMenu={() => setScreen('MENU')}
          />
        )}
      </main>

      {/* ==================== SETTINGS MODAL (AJUSTES + ENTRENAMIENTO) ==================== */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/82 backdrop-blur-xs"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md bg-gradient-to-br from-[#141933] via-[#10142A] to-[#0C182C] border-2 border-sky-400/75 rounded-sm shadow-2xl ${
              compact ? 'p-3.5 space-y-2.5' : 'p-5 space-y-4'
            }`}
          >
            <div className="flex items-center justify-between border-b border-sky-400/25 pb-2.5">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-sky-400" />
                <h2 className={`font-pixel text-white ${compact ? 'text-xs' : 'text-base'}`}>
                  AJUSTES DEL JUEGO
                </h2>
              </div>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setSettingsOpen(false);
                }}
                aria-label="Cerrar ajustes"
                className="p-1.5 bg-[#1B2242] hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-500/40 rounded-sm cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Audio Setting */}
            <div className="flex items-center justify-between bg-[#0B1022] border border-sky-400/20 rounded-sm px-3 py-2.5">
              <div>
                <div className="font-pixel text-[10px] text-amber-300">SONIDO Y EFECTOS</div>
                <div className="text-[11px] text-slate-300/80 mt-0.5">
                  {muted ? 'Audio silenciado' : 'Efectos retro y bocina activos'}
                </div>
              </div>
              <button
                onClick={toggleMute}
                className={`flex items-center gap-1.5 px-3 py-1.5 font-pixel text-[9px] rounded-sm border-2 cursor-pointer ${
                  muted
                    ? 'bg-rose-950 text-rose-200 border-rose-400/60'
                    : 'bg-emerald-500 text-slate-950 border-white'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{muted ? 'OFF' : 'ON'}</span>
              </button>
            </div>

            {/* Training & Custom Controls CTA */}
            <div className="bg-gradient-to-br from-sky-950/80 to-indigo-950/75 border-2 border-amber-400/65 rounded-sm p-3 space-y-2">
              <div className="font-pixel text-[11px] text-amber-300">
                PISTA DE ENTRENAMIENTO Y CONTROLES
              </div>
              <p className="text-[11px] text-slate-200/85 leading-relaxed">
                Salta tú solo al hielo con un Vengador, pulsa <strong className="text-white">EDITAR CONTROLES</strong> para mover y cambiar el tamaño de cada botón y pruébalos al instante.
              </p>
              <button
                onClick={handleLaunchTraining}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 font-pixel text-xs bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:brightness-110 active:translate-y-0.5 text-slate-950 border-2 border-white shadow-lg cursor-pointer"
              >
                <Dumbbell className="w-4 h-4" />
                <span>ENTRENAMIENTO</span>
              </button>
            </div>

            {/* Reset Controls Layout */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  handleSaveControlsLayout(getDefaultControlsLayout(compact));
                }}
                className="flex items-center gap-1.5 px-3 py-2 font-pixel text-[9px] bg-[#161E3B] hover:bg-[#222D54] text-sky-200 border border-sky-400/35 rounded-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>RESTABLECER CONTROLES</span>
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setSettingsOpen(false);
                }}
                className="px-4 py-2 font-pixel text-[10px] bg-sky-500 hover:bg-sky-400 text-slate-950 border-2 border-sky-200 rounded-sm cursor-pointer"
              >
                LISTO
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
