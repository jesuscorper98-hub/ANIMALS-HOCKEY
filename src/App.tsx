import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Play,
  Users,
  LayoutGrid,
  Volume2,
  VolumeX,
  Coins,
  Swords,
  Globe,
  AlertTriangle,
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
import type {
  AnimalPlayer,
  AppScreen,
  LineupSlot,
  MatchSummaryData,
  Rarity,
} from './types/game';
import { RetroArenaBackdrop } from './components/RetroArenaBackdrop';
import { PixelAnimalCanvas } from './components/PixelAnimalCanvas';
import { PlayersScreen } from './components/PlayersScreen';
import { LineupScreen } from './components/LineupScreen';
import { PreMatchScreen } from './components/PreMatchScreen';
import { HockeyMatchScreen } from './components/HockeyMatchScreen';
import { PostMatchScreen } from './components/PostMatchScreen';
import {
  LandscapeLockOverlay,
  tryLockLandscape,
  useIsPortrait,
} from './components/LandscapeLockOverlay';
import { soundEngine } from './game/soundEngine';

const STORAGE_KEY = 'avengers_hockey_save_v1';

interface SavedState {
  unlockedIds: string[];
  lineup: LineupSlot[];
  coins: number;
  difficulty: Rarity;
}

function loadSavedState(): SavedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedState>;
      const validUnlocked = Array.isArray(parsed.unlockedIds)
        ? parsed.unlockedIds.filter((id) => Boolean(ANIMAL_BY_ID[id]))
        : INITIAL_UNLOCKED_IDS;
      const unlockedIds =
        validUnlocked.length >= 5 ? validUnlocked : INITIAL_UNLOCKED_IDS;
      const validLineup = Array.isArray(parsed.lineup)
        ? parsed.lineup.filter(
            (s) => s && ANIMAL_BY_ID[s.playerId] && unlockedIds.includes(s.playerId),
          )
        : DEFAULT_LINEUP;
      const lineup = validLineup.length > 0 ? validLineup : DEFAULT_LINEUP;
      const coins = typeof parsed.coins === 'number' && parsed.coins >= 0 ? parsed.coins : 400;
      const difficulty =
        parsed.difficulty && RARITY_ORDER.includes(parsed.difficulty)
          ? parsed.difficulty
          : 'comun';
      return { unlockedIds, lineup, coins, difficulty };
    }
  } catch {
    // Ignore storage parse error and return clean default
  }
  return {
    unlockedIds: INITIAL_UNLOCKED_IDS,
    lineup: DEFAULT_LINEUP,
    coins: 400,
    difficulty: 'comun',
  };
}

export default function App() {
  const initial = useMemo(() => loadSavedState(), []);
  const isPortrait = useIsPortrait();
  const [screen, setScreen] = useState<AppScreen>('MENU');
  const [unlockedIds, setUnlockedIds] = useState<string[]>(initial.unlockedIds);
  const [lineup, setLineup] = useState<LineupSlot[]>(initial.lineup);
  const [coins, setCoins] = useState<number>(initial.coins);
  const [difficulty, setDifficulty] = useState<Rarity>(initial.difficulty);
  const [muted, setMuted] = useState(false);
  const [lineupAlert, setLineupAlert] = useState<string | null>(null);

  // Active match teams & post-match summary
  const [activeAiTeam, setActiveAiTeam] = useState<AnimalPlayer[]>([]);
  const [matchSummary, setMatchSummary] = useState<MatchSummaryData | null>(null);
  const [matchKey, setMatchKey] = useState(0);

  // Persist to localStorage whenever progression changes
  useEffect(() => {
    try {
      const data: SavedState = { unlockedIds, lineup, coins, difficulty };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore quota errors
    }
  }, [unlockedIds, lineup, coins, difficulty]);

  const playerTeam = useMemo(
    () =>
      lineup
        .map((s) => ANIMAL_BY_ID[s.playerId])
        .filter((p): p is AnimalPlayer => Boolean(p)),
    [lineup],
  );

  const toggleMute = () => {
    const next = !muted;
    soundEngine.muted = next;
    setMuted(next);
    if (!next) soundEngine.playClick();
  };

  const handleUnlockPlayer = (player: AnimalPlayer) => {
    if (unlockedIds.includes(player.id)) return;
    if (coins < player.unlockCost) return;
    setCoins((c) => c - player.unlockCost);
    setUnlockedIds((prev) => [...prev, player.id]);
  };

  const handleOpenPack = (): AnimalPlayer | null => {
    if (coins < 200) return null;
    const locked = ANIMALS.filter((a) => !unlockedIds.includes(a.id));
    if (locked.length === 0) return null;

    const weights: Record<Rarity, number> = {
      comun: 26,
      poco_comun: 26,
      raro: 22,
      epico: 14,
      mitico: 8,
      legendario: 4,
    };
    const totalWeight = locked.reduce((acc, a) => acc + weights[a.rarity], 0);
    let r = Math.random() * totalWeight;
    let chosen = locked[0];
    for (const a of locked) {
      r -= weights[a.rarity];
      if (r <= 0) {
        chosen = a;
        break;
      }
    }
    setCoins((c) => c - 200);
    setUnlockedIds((prev) => [...prev, chosen.id]);
    return chosen;
  };

  const handleToggleLineup = (playerId: string) => {
    if (!unlockedIds.includes(playerId)) return;
    const exists = lineup.some((s) => s.playerId === playerId);
    if (exists) {
      setLineup((prev) => prev.filter((s) => s.playerId !== playerId));
    } else if (lineup.length < 5) {
      const fallbackPos = DEFAULT_LINEUP[lineup.length] ?? { x: 0.5, y: 0.5 };
      setLineup((prev) => [
        ...prev,
        { playerId, x: fallbackPos.x, y: fallbackPos.y },
      ]);
    }
  };

  const handleLaunchMatch = () => {
    soundEngine.playClick();
    tryLockLandscape();
    if (playerTeam.length !== 5) {
      setLineupAlert('Necesitas 5 jugadores en tu alineación antes de saltar al hielo.');
      return;
    }
    setLineupAlert(null);
    const aiSquad = pickAiTeamForDifficulty(difficulty);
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

  const showMenuChrome = screen === 'MENU' || screen === 'PLAYERS' || screen === 'LINEUP';
  const diffPreviewPlayers = useMemo(
    () => getPlayersByRarity(difficulty).slice(0, 5),
    [difficulty],
  );

  return (
    <div className="relative w-full h-full flex flex-col bg-[#081322] text-sky-50 overflow-hidden">
      {/* Mandatory Landscape Mode Enforcer */}
      <LandscapeLockOverlay isPortrait={isPortrait} />

      {/* Live 2D Pixel-Art Hockey Stadium Backdrop behind Menu, Collection & Lineup */}
      {showMenuChrome && <RetroArenaBackdrop />}

      {/* ==================== COMPACT TOP STATUS BAR ==================== */}
      {showMenuChrome && (
        <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-6 py-2 bg-[#071324]/92 border-b border-sky-400/25 shrink-0">
          <button
            onClick={() => {
              soundEngine.playClick();
              setScreen('MENU');
            }}
            className="font-pixel text-sm sm:text-base tracking-wider text-sky-100 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            AVENGERS HOCKEY
          </button>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold text-amber-300 tabular-nums whitespace-nowrap">
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{coins}</span>
            </div>
            <button
              onClick={toggleMute}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              className="p-1.5 text-sky-200 hover:text-white bg-[#10243E] border border-sky-400/25 rounded-sm cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </header>
      )}

      {/* ==================== MAIN SCREEN AREA ==================== */}
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {screen === 'MENU' && (
          <div className="relative z-10 h-full w-full overflow-y-auto px-4 py-3 sm:py-5 flex items-center justify-center">
            <div className="w-full max-w-5xl grid grid-cols-12 gap-4 items-stretch">
              {/* LEFT: Main Match Launcher & Active Lineup Preview */}
              <div className="col-span-7 flex flex-col justify-between bg-[#09182D]/90 border-2 border-sky-400/45 rounded-sm p-4 sm:p-6 shadow-2xl">
                <div>
                  <div className="text-[11px] font-mono text-sky-300 tracking-widest mb-1">
                    MARVEL ICE ARENA · 5V5 RETRO PIXEL ART
                  </div>
                  <h1 className="font-pixel text-xl sm:text-3xl text-white leading-tight [text-wrap:balance]">
                    AVENGERS HOCKEY
                  </h1>
                  <p className="text-xs text-sky-200/85 mt-1.5 max-w-lg leading-relaxed hidden sm:block">
                    Forma tu escuadrón entre {ANIMALS.length} Vengadores y Villanos de Marvel con sus trajes reales en pixel art, poderes únicos y táctica sobre hielo.
                  </p>
                </div>

                {/* Current 5-Player Squad Strip */}
                <div className="my-3 sm:my-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-pixel text-[10px] sm:text-[11px] text-sky-300">
                      TU ALINEACIÓN ({playerTeam.length}/5)
                    </span>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setScreen('LINEUP');
                      }}
                      className="text-xs text-sky-300 hover:text-white underline underline-offset-4 cursor-pointer"
                    >
                      Editar táctica
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                    {playerTeam.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setScreen('LINEUP');
                        }}
                        style={{ borderColor: `${RARITY_META[p.rarity].color}88` }}
                        className="flex flex-col items-center bg-[#0D213B]/95 border rounded-sm p-1 sm:p-1.5 hover:border-sky-300 transition-colors cursor-pointer"
                      >
                        <PixelAnimalCanvas player={p} size={52} animate />
                        <span className="font-pixel text-[8px] sm:text-[9px] text-white truncate w-full text-center mt-0.5">
                          {p.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {lineupAlert && (
                  <div className="mb-2 flex items-center gap-2 p-2 bg-amber-950/80 border border-amber-400/60 text-amber-200 text-xs rounded-sm">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{lineupAlert}</span>
                  </div>
                )}

                {/* Primary CTA: Start Match vs AI + Online Coming Soon */}
                <div className="flex items-center gap-2.5">
                  <button
                    onClick={handleLaunchMatch}
                    className="flex-1 flex items-center justify-center gap-2 py-3 px-4 font-pixel text-xs sm:text-sm bg-sky-400 hover:bg-sky-300 active:translate-y-0.5 text-slate-950 border-2 border-white shadow-lg transition-transform cursor-pointer whitespace-nowrap"
                  >
                    <Swords className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span>INICIAR PARTIDO</span>
                  </button>

                  <button
                    disabled
                    title="El modo multijugador online llegará en la próxima actualización"
                    className="flex items-center justify-center gap-1.5 py-3 px-3 font-pixel text-[10px] sm:text-xs bg-[#0E2038] text-sky-300/45 border border-sky-400/20 cursor-not-allowed whitespace-nowrap"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>ONLINE</span>
                  </button>
                </div>
              </div>

              {/* RIGHT OF PLAY BUTTON: AI Difficulty Selector by Real Game Rarity */}
              <div className="col-span-5 flex flex-col justify-between bg-[#09182D]/92 border-2 border-sky-400/35 rounded-sm p-4 shadow-2xl">
                <div>
                  <div className="font-pixel text-[11px] sm:text-xs text-sky-300 mb-1">
                    DIFICULTAD DE LA IA
                  </div>
                  <p className="text-[11px] text-sky-200/75 mb-2.5">
                    Vengadores y villanos que usará la IA:
                  </p>

                  <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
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
                            borderColor: active ? meta.color : 'rgba(56,189,248,0.18)',
                            backgroundColor: active ? meta.bgSoft : '#0D1F37',
                          }}
                          className="flex flex-col items-start px-2.5 py-2 rounded-sm border-2 text-left transition-transform active:scale-98 cursor-pointer"
                        >
                          <span
                            className="font-pixel text-[10px] sm:text-xs"
                            style={{ color: meta.color }}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[10px] font-mono text-sky-200/75 tabular-nums mt-0.5">
                            +{meta.rewardWin} mon.
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Live preview of real AI rivals from the chosen rarity */}
                <div className="mt-3 pt-2.5 border-t border-sky-400/20">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] mb-1.5">
                    <span className="text-sky-200/80">
                      Rivales ({RARITY_META[difficulty].label}):
                    </span>
                    <span className="font-mono text-sky-300/80 tabular-nums">
                      {getPlayersByRarity(difficulty).length} cartas
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 bg-[#071324] border border-sky-400/15 p-1.5 rounded-sm">
                    {diffPreviewPlayers.map((rival) => (
                      <div key={rival.id} className="flex flex-col items-center w-1/5">
                        <PixelAnimalCanvas player={rival} size={36} animate={false} facing={-1} />
                        <span className="text-[8px] text-sky-200/80 truncate w-full text-center">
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

        {screen === 'PLAYERS' && (
          <PlayersScreen
            unlockedIds={unlockedIds}
            lineup={lineup}
            coins={coins}
            onUnlockPlayer={handleUnlockPlayer}
            onOpenPack={handleOpenPack}
            onToggleLineup={handleToggleLineup}
          />
        )}

        {screen === 'LINEUP' && (
          <LineupScreen
            lineup={lineup}
            unlockedIds={unlockedIds}
            difficulty={difficulty}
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
            playerTeam={playerTeam}
            playerLineup={lineup}
            aiTeam={activeAiTeam}
            difficulty={difficulty}
            forcePaused={isPortrait}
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

      {/* ==================== BOTTOM MENU TAB BAR ==================== */}
      {showMenuChrome && (
        <nav
          aria-label="Menú principal"
          className="relative z-20 flex items-center justify-center bg-[#071324]/95 border-t-2 border-sky-400/35 shrink-0 px-3"
        >
          <div className="w-full max-w-2xl grid grid-cols-3 gap-2 py-1.5">
            {(
              [
                ['MENU', 'JUGAR', Play],
                ['PLAYERS', 'VENGADORES', LayoutGrid],
                ['LINEUP', 'ALINEACIÓN', Users],
              ] as const
            ).map(([tab, label, Icon]) => {
              const active = screen === tab;
              return (
                <button
                  key={tab}
                  onClick={() => {
                    soundEngine.playClick();
                    setScreen(tab);
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-sm border-2 font-pixel text-[11px] sm:text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 border-sky-200 shadow-md'
                      : 'bg-[#0E2038] text-sky-200/85 border-sky-400/20 hover:bg-[#152E4F] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
