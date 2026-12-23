import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldAlert,
  Search,
  RefreshCw,
  Coins,
  Save,
  Check,
  X,
  Unlock,
  Lock,
  Sparkles,
  Users,
  Loader2,
  RotateCcw,
  Crown,
  Gift,
  Tag,
} from 'lucide-react';
import {
  ANIMALS,
  ANIMAL_BY_ID,
  RARITY_META,
  RARITY_ORDER,
  STARTER_PACK_IDS,
} from '../data/animals';
import { PLAYER_TITLES } from '../data/profileTitles';
import { MAX_CHARACTER_LEVEL } from '../game/progression';
import {
  adminListAllUsers,
  adminUpdateUserAccount,
  sanitizeLineupSlots,
  type LoadedCloudAccount,
} from '../game/userAccountService';
import type { PersistedGameState, PlayerProfile, Rarity } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';
import { MjolnirIcon } from './MjolnirIcon';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface AdminPanelModalProps {
  currentAdminUid: string;
  onClose: () => void;
  onSavedAccount?: (updated: LoadedCloudAccount) => void;
}

type AdminTab = 'resumen' | 'vengadores' | 'perfil';

export function AdminPanelModal({
  currentAdminUid,
  onClose,
  onSavedAccount,
}: AdminPanelModalProps) {
  const compact = useIsCompactMobile();
  const [accounts, setAccounts] = useState<LoadedCloudAccount[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);

  const [draftProfile, setDraftProfile] = useState<PlayerProfile | null>(null);
  const [draftState, setDraftState] = useState<PersistedGameState | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('resumen');
  const [charSearch, setCharSearch] = useState('');
  const [charRarityFilter, setCharRarityFilter] = useState<Rarity | 'todas'>('todas');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const list = await adminListAllUsers(compact);
      setAccounts(list);
      setSelectedUid((prev) => {
        if (prev && list.some((a) => a.profile.uid === prev)) return prev;
        const self = list.find((a) => a.profile.uid === currentAdminUid);
        return self?.profile.uid ?? list[0]?.profile.uid ?? null;
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      let friendly = 'No se pudieron cargar los usuarios de Firestore.';
      if (rawMsg.includes('permission-denied') || rawMsg.includes('Missing or insufficient permissions')) {
        friendly =
          'Permiso denegado en Firestore al listar usuarios. Verifica que has iniciado sesión con tu cuenta de administrador y que las reglas de Firestore están actualizadas.';
      } else if (rawMsg.includes('offline') || rawMsg.includes('unavailable')) {
        friendly = 'Sin conexión con Firestore. Comprueba tu red e inténtalo de nuevo.';
      } else if (rawMsg && !rawMsg.startsWith('{')) {
        friendly = rawMsg;
      }
      setListError(friendly);
    } finally {
      setLoadingList(false);
    }
  }, [compact, currentAdminUid]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  // Load selected user into editable draft whenever selection changes
  useEffect(() => {
    const found = accounts.find((a) => a.profile.uid === selectedUid);
    if (!found) {
      setDraftProfile(null);
      setDraftState(null);
      return;
    }
    setDraftProfile({ ...found.profile, titles: [...found.profile.titles] });
    setDraftState({
      ...found.state,
      unlockedIds: [...found.state.unlockedIds],
      lineup: found.state.lineup.map((s) => ({ ...s })),
      characterLevels: { ...found.state.characterLevels },
      avengerPoints: { ...found.state.avengerPoints },
      purchasedDailyOffers: { ...found.state.purchasedDailyOffers },
      heroTrophies: { ...found.state.heroTrophies },
      claimedGlobalRewards: [...found.state.claimedGlobalRewards],
      claimedHeroRewards: Object.fromEntries(
        Object.entries(found.state.claimedHeroRewards).map(([k, v]) => [k, [...v]]),
      ),
      unlockedHeroTitles: [...found.state.unlockedHeroTitles],
      unlockedHeroAvatars: [...found.state.unlockedHeroAvatars],
    });
    setFeedback(null);
  }, [selectedUid, accounts]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter(
      (a) =>
        a.profile.username.toLowerCase().includes(q) ||
        a.profile.playerTag.toLowerCase().includes(q) ||
        a.profile.email.toLowerCase().includes(q) ||
        a.profile.uid.toLowerCase().includes(q),
    );
  }, [accounts, userSearch]);

  const filteredCharacters = useMemo(() => {
    const q = charSearch.trim().toLowerCase();
    return ANIMALS.filter((c) => {
      if (charRarityFilter !== 'todas' && c.rarity !== charRarityFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q)
      );
    }).sort((a, b) => {
      const ra = RARITY_ORDER.indexOf(a.rarity);
      const rb = RARITY_ORDER.indexOf(b.rarity);
      if (ra !== rb) return rb - ra;
      return a.name.localeCompare(b.name, 'es');
    });
  }, [charSearch, charRarityFilter]);

  const unlockedSet = useMemo(
    () => new Set(draftState?.unlockedIds ?? []),
    [draftState?.unlockedIds],
  );

  // ==================== DRAFT MUTATION HELPERS ====================
  const setCoinsExact = (value: number) => {
    setDraftState((prev) =>
      prev ? { ...prev, coins: Math.max(0, Math.min(100_000_000, Math.floor(value || 0))) } : prev,
    );
  };

  const addCoinsDelta = (delta: number) => {
    soundEngine.playClick();
    setDraftState((prev) =>
      prev
        ? { ...prev, coins: Math.max(0, Math.min(100_000_000, prev.coins + delta)) }
        : prev,
    );
  };

  const toggleCharacterUnlocked = (charId: string) => {
    if (!draftState) return;
    soundEngine.playClick();
    const isUnlocked = draftState.unlockedIds.includes(charId);
    if (isUnlocked) {
      const next = draftState.unlockedIds.filter((id) => id !== charId);
      const hasGk = next.some((id) => ANIMAL_BY_ID[id]?.isGoalkeeper);
      const fieldCount = next.filter((id) => !ANIMAL_BY_ID[id]?.isGoalkeeper).length;
      if (!hasGk || fieldCount < 4) {
        setFeedback({
          kind: 'err',
          text: 'Cada cuenta necesita al menos 1 Portero y 4 Vengadores de campo desbloqueados.',
        });
        return;
      }
      setDraftState({
        ...draftState,
        unlockedIds: next,
        lineup: sanitizeLineupSlots(draftState.lineup, next),
      });
    } else {
      const next = [...draftState.unlockedIds, charId];
      setDraftState({ ...draftState, unlockedIds: next });
    }
    setFeedback(null);
  };

  const setCharacterLevel = (charId: string, lvl: number) => {
    const clamped = Math.max(1, Math.min(MAX_CHARACTER_LEVEL, Math.floor(lvl || 1)));
    setDraftState((prev) =>
      prev
        ? {
            ...prev,
            characterLevels: { ...prev.characterLevels, [charId]: clamped },
          }
        : prev,
    );
  };

  const setCharacterPoints = (charId: string, pts: number) => {
    const clamped = Math.max(0, Math.min(1_000_000, Math.floor(pts || 0)));
    setDraftState((prev) =>
      prev
        ? {
            ...prev,
            avengerPoints: { ...prev.avengerPoints, [charId]: clamped },
          }
        : prev,
    );
  };

  const handleUnlockAllAvengers = () => {
    soundEngine.playAbility();
    const allIds = ANIMALS.map((a) => a.id);
    setDraftState((prev) => (prev ? { ...prev, unlockedIds: allIds } : prev));
    setFeedback({ kind: 'ok', text: `Todos los ${allIds.length} Vengadores marcados para desbloquear.` });
  };

  const handleResetToStarter6 = () => {
    soundEngine.playClick();
    const starter = [...STARTER_PACK_IDS];
    setDraftState((prev) =>
      prev
        ? {
            ...prev,
            unlockedIds: starter,
            lineup: sanitizeLineupSlots(prev.lineup, starter),
          }
        : prev,
    );
    setFeedback({ kind: 'ok', text: 'Colección ajustada a los 6 Vengadores iniciales.' });
  };

  const handleMaxAllLevels = () => {
    soundEngine.playAbility();
    const maxed: Record<string, number> = {};
    for (const a of ANIMALS) {
      maxed[a.id] = MAX_CHARACTER_LEVEL;
    }
    setDraftState((prev) => (prev ? { ...prev, characterLevels: maxed } : prev));
    setFeedback({ kind: 'ok', text: 'Todos los Vengadores puestos a Nivel 10 MAX.' });
  };

  const handleResetAllLevels = () => {
    soundEngine.playClick();
    setDraftState((prev) => (prev ? { ...prev, characterLevels: {} } : prev));
    setFeedback({ kind: 'ok', text: 'Niveles restablecidos a Nivel 1.' });
  };

  const handleGivePointsAll = (amount: number) => {
    soundEngine.playAbility();
    setDraftState((prev) => {
      if (!prev) return prev;
      const nextPts = { ...prev.avengerPoints };
      for (const a of ANIMALS) {
        nextPts[a.id] = Math.min(1_000_000, (nextPts[a.id] ?? 0) + amount);
      }
      return { ...prev, avengerPoints: nextPts };
    });
    setFeedback({ kind: 'ok', text: `+${amount} puntos de Vengador añadidos a todos.` });
  };

  const handleToggleTitle = (titleId: string) => {
    soundEngine.playClick();
    setDraftProfile((prev) => {
      if (!prev) return prev;
      if (prev.titles.includes(titleId)) {
        return { ...prev, titles: prev.titles.filter((id) => id !== titleId) };
      }
      if (prev.titles.length >= 3) return prev;
      return { ...prev, titles: [...prev.titles, titleId] };
    });
  };

  const handleSaveToFirestore = async () => {
    if (!draftProfile || !draftState || saving) return;
    soundEngine.playClick();
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await adminUpdateUserAccount({
        targetUid: draftProfile.uid,
        nextProfile: draftProfile,
        nextState: draftState,
        compact,
      });
      setAccounts((prev) =>
        prev.map((a) => (a.profile.uid === updated.profile.uid ? updated : a)),
      );
      onSavedAccount?.(updated);
      soundEngine.playGoalHorn();
      setFeedback({
        kind: 'ok',
        text: `¡Guardado en Firestore! @${updated.profile.username} recibirá los cambios al instante.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Error al guardar cambios en Firestore.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#050814]/92 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl h-[93vh] flex flex-col bg-gradient-to-br from-[#161233] via-[#0F1730] to-[#0A1124] border-2 border-amber-400 rounded-sm shadow-2xl overflow-hidden"
      >
        {/* TOP HEADER */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-amber-400/35 bg-[#0B1022] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Crown className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="font-mono text-[9px] sm:text-[10px] text-amber-300 tracking-widest">
                FIREBASE FIRESTORE · CONTROL TOTAL DE JUGADORES
              </div>
              <h2 className={`font-pixel text-white truncate ${compact ? 'text-xs' : 'text-sm sm:text-base'}`}>
                PANEL DE ADMINISTRADOR
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                void fetchUsers();
              }}
              disabled={loadingList}
              className="flex items-center gap-1 px-2.5 py-1.5 font-pixel text-[9px] bg-[#172145] hover:bg-[#223163] text-sky-200 border border-sky-400/40 rounded-sm cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">ACTUALIZAR</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              aria-label="Cerrar panel admin"
              className="p-1.5 bg-[#1B2344] hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-500/40 rounded-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MAIN 2-PANE BODY */}
        <div className="flex-1 min-h-0 grid grid-cols-12 overflow-hidden">
          {/* LEFT SIDEBAR: REGISTERED USERS LIST */}
          <aside className="col-span-4 md:col-span-3 border-r border-sky-400/25 bg-[#0A0F20]/90 flex flex-col min-h-0">
            <div className="p-2 border-b border-sky-400/20 space-y-1.5 shrink-0">
              <div className="flex items-center justify-between text-[10px] font-mono text-amber-300">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>USUARIOS ({accounts.length})</span>
                </span>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Buscar @nombre, #ID o email..."
                  className="w-full pl-7 pr-2 py-1.5 bg-[#131B36] border border-sky-400/35 focus:border-amber-400 focus:outline-none text-[11px] text-white rounded-sm"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
              {loadingList ? (
                <div className="flex items-center justify-center gap-2 py-8 text-xs text-sky-300">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Cargando jugadores...</span>
                </div>
              ) : listError ? (
                <div className="p-2.5 text-[11px] text-rose-300 bg-rose-950/60 border border-rose-500/40 rounded-sm">
                  {listError}
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="p-3 text-center text-[11px] text-slate-400">
                  No se encontraron jugadores registrados.
                </div>
              ) : (
                filteredUsers.map((acc) => {
                  const active = acc.profile.uid === selectedUid;
                  const isSelf = acc.profile.uid === currentAdminUid;
                  return (
                    <button
                      key={acc.profile.uid}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setSelectedUid(acc.profile.uid);
                      }}
                      className={`w-full flex items-center gap-2 p-2 rounded-sm border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-sky-500/20 border-amber-400 text-white'
                          : 'bg-[#111831]/80 border-slate-700/50 hover:border-sky-400/50 text-slate-200'
                      }`}
                    >
                      <PlayerAvatarBadge
                        avatarType={acc.profile.avatarType}
                        avatarValue={acc.profile.avatarValue}
                        size={30}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <span className="font-mono font-bold text-[11px] text-white truncate">
                            @{acc.profile.username}
                          </span>
                          {isSelf && (
                            <span className="px-1 py-0.2 bg-amber-400 text-slate-950 font-pixel text-[6px] rounded-xs shrink-0">
                              TÚ
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[9px] font-mono text-slate-300/80 mt-0.5">
                          <span className="text-amber-300">{acc.profile.playerTag}</span>
                          <span className="tabular-nums text-emerald-300">
                            {acc.state.coins.toLocaleString('es-ES')} m.
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* RIGHT EDITOR PANEL */}
          <section className="col-span-8 md:col-span-9 flex flex-col min-h-0 overflow-hidden">
            {!draftProfile || !draftState ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-slate-300">
                <ShieldAlert className="w-10 h-10 text-amber-400/70 mb-2" />
                <p className="text-xs sm:text-sm">
                  Selecciona un jugador de la izquierda para editar sus monedas, Vengadores, niveles, puntos o perfil.
                </p>
              </div>
            ) : (
              <>
                {/* Selected Player Bar + Sub-tabs */}
                <div className="px-3 sm:px-4 py-2 border-b border-sky-400/25 bg-[#0D142B] flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatarBadge
                      avatarType={draftProfile.avatarType}
                      avatarValue={draftProfile.avatarValue}
                      size={36}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-pixel text-xs text-white truncate">
                          @{draftProfile.username}
                        </span>
                        <span className="px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/60 text-amber-300 font-mono text-[10px] font-bold rounded-sm">
                          {draftProfile.playerTag}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate">
                        {draftProfile.email} · {draftState.unlockedIds.length}/{ANIMALS.length} Vengadores
                      </div>
                    </div>
                  </div>

                  {/* Sub-tabs */}
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['resumen', 'MONEDAS Y ACCIONES'],
                        ['vengadores', `VENGADORES (${draftState.unlockedIds.length}/${ANIMALS.length})`],
                        ['perfil', 'PERFIL Y TÍTULOS'],
                      ] as const
                    ).map(([tabId, label]) => (
                      <button
                        key={tabId}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setActiveTab(tabId);
                        }}
                        className={`px-2.5 py-1.5 font-pixel text-[8px] sm:text-[9px] rounded-sm border cursor-pointer ${
                          activeTab === tabId
                            ? 'bg-amber-400 text-slate-950 border-white'
                            : 'bg-[#151E3F] text-slate-300 border-slate-600/50 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
                  {/* TAB 1: COINS & GLOBAL QUICK ACTIONS */}
                  {activeTab === 'resumen' && (
                    <>
                      {/* Coins Control */}
                      <div className="bg-[#0B1126] border-2 border-amber-400/55 rounded-sm p-3 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 font-pixel text-[10px] sm:text-xs text-amber-300">
                            <Coins className="w-4 h-4" />
                            <span>MONEDAS DEL JUGADOR</span>
                          </span>
                          <span className="font-mono text-xs text-amber-200 tabular-nums">
                            Actual: {draftState.coins.toLocaleString('es-ES')}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={100000000}
                            value={draftState.coins}
                            onChange={(e) => setCoinsExact(Number(e.target.value))}
                            className="w-44 px-3 py-2 bg-[#141D3C] border-2 border-amber-400/60 focus:border-white focus:outline-none font-mono font-bold text-sm text-amber-300 rounded-sm tabular-nums"
                          />
                          {[1000, 5000, 50000, 500000].map((amt) => (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => addCoinsDelta(amt)}
                              className="px-2.5 py-2 font-mono font-bold text-xs bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 border border-emerald-400/60 rounded-sm cursor-pointer tabular-nums"
                            >
                              +{amt.toLocaleString('es-ES')}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setCoinsExact(0);
                            }}
                            className="px-2.5 py-2 font-mono font-bold text-xs bg-rose-950/70 hover:bg-rose-800 text-rose-200 border border-rose-400/50 rounded-sm cursor-pointer"
                          >
                            0
                          </button>
                        </div>
                      </div>

                      {/* Global Collection & Progression Shortcuts */}
                      <div className="bg-[#0B1126] border border-sky-400/35 rounded-sm p-3 space-y-2.5">
                        <div className="font-pixel text-[10px] text-sky-300">
                          ACCIONES RÁPIDAS GLOBALES (TODO EL JUEGO)
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={handleUnlockAllAvengers}
                            className="flex items-center justify-center gap-1.5 p-2.5 font-pixel text-[8px] sm:text-[9px] bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border border-emerald-400/60 rounded-sm cursor-pointer text-center"
                          >
                            <Unlock className="w-3.5 h-3.5 shrink-0" />
                            <span>DESBLOQUEAR LOS {ANIMALS.length}</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleMaxAllLevels}
                            className="flex items-center justify-center gap-1.5 p-2.5 font-pixel text-[8px] sm:text-[9px] bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/60 rounded-sm cursor-pointer text-center"
                          >
                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                            <span>TODOS NIVEL 10 MAX</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleGivePointsAll(500)}
                            className="flex items-center justify-center gap-1.5 p-2.5 font-pixel text-[8px] sm:text-[9px] bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 border border-sky-400/60 rounded-sm cursor-pointer text-center"
                          >
                            <MjolnirIcon size={14} />
                            <span>+500 PTS A TODOS</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setDraftState((prev) =>
                                prev ? { ...prev, starterPackOpened: false } : prev,
                              );
                              setFeedback({
                                kind: 'ok',
                                text: 'Sobre Inicial reactivado: al guardar le volverá a salir para abrirlo.',
                              });
                            }}
                            className="flex items-center justify-center gap-1.5 p-2.5 font-pixel text-[8px] sm:text-[9px] bg-indigo-500/20 hover:bg-indigo-500/35 text-indigo-200 border border-indigo-400/60 rounded-sm cursor-pointer text-center"
                          >
                            <Gift className="w-3.5 h-3.5 shrink-0" />
                            <span>REACTIVAR SOBRE INICIAL</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setDraftState((prev) =>
                                prev
                                  ? { ...prev, dailyFreeClaimDate: null, purchasedDailyOffers: {} }
                                  : prev,
                              );
                              setFeedback({
                                kind: 'ok',
                                text: 'Regalo diario y ofertas de la tienda reiniciadas para hoy.',
                              });
                            }}
                            className="flex items-center justify-center gap-1.5 p-2.5 font-pixel text-[8px] sm:text-[9px] bg-purple-500/20 hover:bg-purple-500/35 text-purple-200 border border-purple-400/60 rounded-sm cursor-pointer text-center"
                          >
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                            <span>REINICIAR TIENDA DIARIA</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleResetToStarter6}
                            className="flex items-center justify-center gap-1.5 p-2.5 font-pixel text-[8px] sm:text-[9px] bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-500/50 rounded-sm cursor-pointer text-center"
                          >
                            <Lock className="w-3.5 h-3.5 shrink-0" />
                            <span>DEJAR SOLO 6 INICIALES</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-700/50">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-slate-300">
                              Dificultad activa:
                            </span>
                            <select
                              value={draftState.difficulty}
                              onChange={(e) =>
                                setDraftState((prev) =>
                                  prev ? { ...prev, difficulty: e.target.value as Rarity } : prev,
                                )
                              }
                              className="px-2 py-1 bg-[#141D3C] border border-sky-400/40 text-xs text-white rounded-sm"
                            >
                              {RARITY_ORDER.map((r) => (
                                <option key={r} value={r}>
                                  {RARITY_META[r].label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <button
                            type="button"
                            onClick={handleResetAllLevels}
                            className="px-2.5 py-1 font-mono text-[10px] bg-[#161F3D] hover:bg-rose-950 text-slate-300 hover:text-rose-200 border border-slate-600/50 rounded-sm cursor-pointer"
                          >
                            Resetear todos los niveles a 1
                          </button>
                        </div>
                      </div>
                    </>
                  )}

                  {/* TAB 2: INDIVIDUAL AVENGERS EDITOR (UNLOCK, LEVEL 1..10, POINTS) */}
                  {activeTab === 'vengadores' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[160px]">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                          <input
                            type="text"
                            value={charSearch}
                            onChange={(e) => setCharSearch(e.target.value)}
                            placeholder="Buscar Vengador (ej: Doctor Doom, Thanos...)"
                            className="w-full pl-8 pr-3 py-1.5 bg-[#0D142C] border border-sky-400/40 focus:border-amber-400 focus:outline-none text-xs text-white rounded-sm"
                          />
                        </div>
                        <div className="flex items-center gap-1 overflow-x-auto">
                          {(['todas', ...RARITY_ORDER] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setCharRarityFilter(r)}
                              className={`px-2 py-1 font-pixel text-[7px] sm:text-[8px] rounded-sm border whitespace-nowrap cursor-pointer ${
                                charRarityFilter === r
                                  ? 'bg-sky-400 text-slate-950 border-white'
                                  : 'bg-[#131C3A] text-slate-300 border-slate-700'
                              }`}
                            >
                              {r === 'todas' ? 'TODOS' : RARITY_META[r].shortLabel}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {filteredCharacters.map((char) => {
                          const unlocked = unlockedSet.has(char.id);
                          const lvl = draftState.characterLevels[char.id] ?? 1;
                          const pts = draftState.avengerPoints[char.id] ?? 0;
                          const meta = RARITY_META[char.rarity];
                          return (
                            <div
                              key={char.id}
                              style={{
                                borderColor: unlocked ? `${meta.color}AA` : 'rgba(100,116,139,0.3)',
                              }}
                              className={`flex items-center gap-2.5 p-2 rounded-sm border ${
                                unlocked ? 'bg-[#101833]' : 'bg-[#0A0F20]/85 opacity-80'
                              }`}
                            >
                              <PixelAnimalCanvas player={char} size={42} animate={false} />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-1">
                                  <div className="min-w-0">
                                    <div className="font-pixel text-[9px] text-white truncate">
                                      {char.name}
                                    </div>
                                    <div
                                      className="font-mono text-[8px] font-bold"
                                      style={{ color: meta.color }}
                                    >
                                      {meta.shortLabel} · {char.isGoalkeeper ? 'PORTERO' : char.role}
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => toggleCharacterUnlocked(char.id)}
                                    className={`flex items-center gap-1 px-2 py-1 font-pixel text-[7px] rounded-sm border cursor-pointer shrink-0 ${
                                      unlocked
                                        ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/70'
                                        : 'bg-slate-800 text-slate-300 border-slate-600 hover:border-amber-400'
                                    }`}
                                  >
                                    {unlocked ? (
                                      <>
                                        <Unlock className="w-2.5 h-2.5" />
                                        <span>SÍ</span>
                                      </>
                                    ) : (
                                      <>
                                        <Lock className="w-2.5 h-2.5" />
                                        <span>NO</span>
                                      </>
                                    )}
                                  </button>
                                </div>

                                {/* Level & Avenger Points Controls (Outfield only — GKs have fixed rarity stats!) */}
                                {char.isGoalkeeper && char.gkStats ? (
                                  <div className="flex items-center justify-between gap-1 text-[9px] font-mono bg-[#0A1022] border border-amber-400/30 rounded-xs px-2 py-1">
                                    <span className="text-amber-300 font-bold">STATS FIJAS</span>
                                    <span className="text-slate-200 tabular-nums">
                                      VEL {char.gkStats.speed} · PAR {char.gkStats.diving} · REF {char.gkStats.reflexes}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-between gap-1.5 text-[10px]">
                                    <div className="flex items-center gap-1">
                                      <span className="font-mono text-[9px] text-slate-400">Niv:</span>
                                      <button
                                        type="button"
                                        onClick={() => setCharacterLevel(char.id, lvl - 1)}
                                        className="w-5 h-5 bg-[#192448] hover:bg-sky-500/40 text-white rounded-xs font-bold cursor-pointer"
                                      >
                                        -
                                      </button>
                                      <span className="font-mono font-bold text-amber-300 w-7 text-center tabular-nums">
                                        {lvl >= MAX_CHARACTER_LEVEL ? 'MAX' : lvl}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => setCharacterLevel(char.id, lvl + 1)}
                                        className="w-5 h-5 bg-[#192448] hover:bg-sky-500/40 text-white rounded-xs font-bold cursor-pointer"
                                      >
                                        +
                                      </button>
                                    </div>

                                    <div className="flex items-center gap-1">
                                      <MjolnirIcon size={12} />
                                      <input
                                        type="number"
                                        min={0}
                                        max={1000000}
                                        value={pts}
                                        onChange={(e) =>
                                          setCharacterPoints(char.id, Number(e.target.value))
                                        }
                                        className="w-16 px-1.5 py-0.5 bg-[#0A1022] border border-sky-400/35 text-[10px] font-mono text-sky-200 rounded-xs tabular-nums"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setCharacterPoints(char.id, pts + 100)}
                                        className="px-1.5 py-0.5 bg-sky-500/20 hover:bg-sky-500/35 text-sky-300 border border-sky-400/40 rounded-xs font-mono text-[9px] cursor-pointer"
                                      >
                                        +100
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: PROFILE AVATAR (FROM UNLOCKED) & TITLES */}
                  {activeTab === 'perfil' && (
                    <div className="space-y-3">
                      <div className="bg-[#0B1126] border border-sky-400/35 rounded-sm p-3">
                        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-amber-300 mb-2">
                          <Tag className="w-3.5 h-3.5" />
                          <span>TÍTULOS DEL JUGADOR ({draftProfile.titles.length}/3)</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
                          {PLAYER_TITLES.map((t) => {
                            const picked = draftProfile.titles.includes(t.id);
                            const disabled = !picked && draftProfile.titles.length >= 3;
                            return (
                              <button
                                key={t.id}
                                type="button"
                                disabled={disabled}
                                onClick={() => handleToggleTitle(t.id)}
                                style={{
                                  borderColor: picked ? t.color : 'rgba(148,163,184,0.25)',
                                }}
                                className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-sm border text-left ${
                                  picked
                                    ? 'bg-[#1C2850] text-white'
                                    : disabled
                                      ? 'bg-[#0F1429] text-slate-500 opacity-55 cursor-not-allowed'
                                      : 'bg-[#121933] text-slate-200 hover:bg-[#1B2549] cursor-pointer'
                                }`}
                              >
                                <span
                                  className="text-[10px] font-semibold truncate"
                                  style={{ color: picked ? t.color : undefined }}
                                >
                                  {t.label}
                                </span>
                                {picked && <Check className="w-3 h-3 text-emerald-300 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="bg-[#0B1126] border border-sky-400/35 rounded-sm p-3">
                        <div className="font-pixel text-[10px] text-amber-300 mb-2">
                          FOTO DE PERFIL (SOLO VENGADORES DESBLOQUEADOS DEL JUGADOR)
                        </div>
                        <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-40 overflow-y-auto pr-1">
                          {ANIMALS.filter((a) => unlockedSet.has(a.id)).map((char) => {
                            const selected =
                              draftProfile.avatarType === 'sprite' &&
                              draftProfile.avatarValue === char.id;
                            return (
                              <button
                                key={char.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  setDraftProfile((prev) =>
                                    prev
                                      ? { ...prev, avatarType: 'sprite', avatarValue: char.id }
                                      : prev,
                                  );
                                }}
                                className={`flex flex-col items-center p-1 rounded-sm border-2 cursor-pointer ${
                                  selected
                                    ? 'bg-sky-500/30 border-amber-300'
                                    : 'bg-[#131A34] border-slate-700/60 hover:border-sky-400/70'
                                }`}
                              >
                                <PixelAnimalCanvas player={char} size={32} animate={false} />
                                <span className="text-[7px] text-slate-200 truncate w-full text-center mt-0.5">
                                  {char.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* BOTTOM SAVE BAR */}
                <div className="px-3 sm:px-4 py-2.5 border-t border-amber-400/35 bg-[#0A1022] flex flex-wrap items-center justify-between gap-2 shrink-0">
                  <div className="text-[11px] min-w-0">
                    {feedback ? (
                      <span
                        className={
                          feedback.kind === 'ok'
                            ? 'text-emerald-300 font-semibold'
                            : 'text-rose-300 font-semibold'
                        }
                      >
                        {feedback.text}
                      </span>
                    ) : (
                      <span className="text-slate-300/80 text-[10px] sm:text-xs">
                        Los cambios se guardan directamente en Firebase Firestore y se aplican al jugador en vivo.
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveToFirestore}
                    className="flex items-center gap-2 px-5 py-2.5 font-pixel text-[10px] sm:text-xs bg-gradient-to-r from-amber-400 to-emerald-400 hover:brightness-110 text-slate-950 border-2 border-white shadow-lg cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>{saving ? 'GUARDANDO...' : 'GUARDAR EN FIRESTORE'}</span>
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
