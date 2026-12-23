import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  X,
  Upload,
  Sparkles,
  Loader2,
  AlertTriangle,
  Copy,
  UserCheck,
  Tag,
  Lock,
  Trophy,
  Crown,
  User as UserIcon,
  Award,
} from 'lucide-react';
import { ANIMALS, ANIMAL_BY_ID, RARITY_ORDER } from '../data/animals';
import {
  PLAYER_TITLES,
  compressAvatarImage,
  resolvePlayerTitle,
  validateUsernameFormat,
} from '../data/profileTitles';
import {
  getHeroExclusiveTitleDef,
  getHeroRank,
  getTopAvengerByTrophies,
  parseHeroRankAvatar,
} from '../game/trophies';
import { checkUsernameAvailability } from '../game/userAccountService';
import type { PlayerProfile } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';
import { AvengerRankCrest } from './AvengerRankCrest';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface ProfileModalProps {
  mode: 'onboarding' | 'edit' | 'guest_view';
  uid: string;
  email: string;
  initialProfile?: PlayerProfile | null;
  guestIdentity?: {
    username: string;
    playerTag: string;
    avatarType: 'sprite';
    avatarValue: string;
  };
  unlockedIds: string[];
  globalTrophies: number;
  highestGlobalTrophies: number;
  heroTrophies: Record<string, number>;
  unlockedHeroTitles: string[];
  unlockedHeroAvatars: string[];
  onSubmit?: (data: {
    username: string;
    avatarType: 'sprite' | 'custom';
    avatarValue: string;
    titles: string[];
  }) => Promise<void>;
  onSignInGoogle?: () => void;
  onClose?: () => void;
}

export function ProfileModal({
  mode,
  uid,
  email,
  initialProfile,
  guestIdentity,
  unlockedIds,
  globalTrophies,
  highestGlobalTrophies,
  heroTrophies,
  unlockedHeroTitles,
  unlockedHeroAvatars,
  onSubmit,
  onSignInGoogle,
  onClose,
}: ProfileModalProps) {
  const compact = useIsCompactMobile();
  const isGuestView = mode === 'guest_view';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultSuggestedName = useMemo(() => {
    if (isGuestView && guestIdentity) return guestIdentity.username;
    if (initialProfile?.username) return initialProfile.username;
    const prefix = email.split('@')[0] ?? 'vengador';
    const cleaned = prefix
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')
      .replace(/\.{2,}/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 16);
    return cleaned.length >= 3 ? cleaned : `vengador_${Math.floor(10 + Math.random() * 89)}`;
  }, [isGuestView, guestIdentity, initialProfile?.username, email]);

  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);
  const unlockedRankAvatarSet = useMemo(
    () => new Set(unlockedHeroAvatars),
    [unlockedHeroAvatars],
  );

  const fallbackUnlockedSprite = useMemo(
    () =>
      unlockedIds.includes('spider-man')
        ? 'spider-man'
        : unlockedIds.find((id) => ANIMALS.some((a) => a.id === id)) ?? 'spider-man',
    [unlockedIds],
  );

  const [username, setUsername] = useState(defaultSuggestedName);
  const [avatarType, setAvatarType] = useState<'sprite' | 'custom'>(
    isGuestView
      ? 'sprite'
      : initialProfile?.avatarType ?? 'sprite',
  );
  const [avatarValue, setAvatarValue] = useState<string>(() => {
    if (isGuestView && guestIdentity) return guestIdentity.avatarValue;
    if (initialProfile?.avatarType === 'custom' && initialProfile.avatarValue) {
      return initialProfile.avatarValue;
    }
    if (initialProfile?.avatarValue) {
      if (
        unlockedIds.includes(initialProfile.avatarValue) ||
        unlockedHeroAvatars.includes(initialProfile.avatarValue)
      ) {
        return initialProfile.avatarValue;
      }
    }
    return fallbackUnlockedSprite;
  });
  const [titles, setTitles] = useState<string[]>(initialProfile?.titles ?? []);
  const [activeTab, setActiveTab] = useState<'identidad' | 'titulos'>('identidad');

  const [checkingName, setCheckingName] = useState(false);
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedTag, setCopiedTag] = useState(false);
  const [titleCategory, setTitleCategory] = useState<string>('Todos');

  // Top Avenger by Trophies & Rank for the Profile Showcase!
  const topAvenger = useMemo(
    () => getTopAvengerByTrophies(unlockedIds, heroTrophies),
    [unlockedIds, heroTrophies],
  );

  // Top 5 Avengers for Guest Showcase / quick ranking preview
  const top5Avengers = useMemo(() => {
    return unlockedIds
      .map((id) => {
        const char = ANIMAL_BY_ID[id];
        if (!char) return null;
        const t = Math.max(0, Math.floor(heroTrophies[id] ?? 0));
        return { char, trophies: t, rank: getHeroRank(t) };
      })
      .filter((x): x is { char: (typeof ANIMALS)[number]; trophies: number; rank: number } =>
        Boolean(x),
      )
      .sort((a, b) => b.trophies - a.trophies || a.char.name.localeCompare(b.char.name, 'es'))
      .slice(0, 5);
  }, [unlockedIds, heroTrophies]);

  // Split Avengers into UNLOCKED & LOCKED for avatar selection
  const { unlockedSprites, lockedSprites } = useMemo(() => {
    const sortByRarityAndName = (a: (typeof ANIMALS)[number], b: (typeof ANIMALS)[number]) => {
      const ra = RARITY_ORDER.indexOf(a.rarity);
      const rb = RARITY_ORDER.indexOf(b.rarity);
      if (ra !== rb) return rb - ra;
      return a.name.localeCompare(b.name, 'es');
    };
    const unlocked = ANIMALS.filter((a) => unlockedSet.has(a.id)).sort(sortByRarityAndName);
    const locked = ANIMALS.filter((a) => !unlockedSet.has(a.id)).sort(sortByRarityAndName);
    return { unlockedSprites: unlocked, lockedSprites: locked };
  }, [unlockedSet]);

  // Valid exclusive rank avatars unlocked via Hero Trophy Road (Rango 10 / 500 copas)
  const validRankAvatars = useMemo(() => {
    return unlockedHeroAvatars
      .map((val) => {
        const charId = parseHeroRankAvatar(val);
        if (!charId || !ANIMAL_BY_ID[charId]) return null;
        return { value: val, char: ANIMAL_BY_ID[charId] };
      })
      .filter((x): x is { value: string; char: (typeof ANIMALS)[number] } => Boolean(x));
  }, [unlockedHeroAvatars]);

  // Exclusive hero titles unlocked via Hero Trophy Road (R5 & R15)
  const exclusiveHeroTitleDefs = useMemo(() => {
    return unlockedHeroTitles
      .map((tid) => getHeroExclusiveTitleDef(tid))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
  }, [unlockedHeroTitles]);

  // Real-time debounced Firestore uniqueness check for lowercase username (Google accounts only)
  useEffect(() => {
    if (isGuestView) return;
    const format = validateUsernameFormat(username);
    if (!format.valid) {
      setCheckingName(false);
      setNameAvailable(false);
      setNameFeedback(format.error);
      return;
    }

    if (mode === 'edit' && initialProfile && username === initialProfile.username) {
      setCheckingName(false);
      setNameAvailable(true);
      setNameFeedback('Tu nombre actual');
      return;
    }

    let cancelled = false;
    setCheckingName(true);
    setNameAvailable(null);
    setNameFeedback('Comprobando disponibilidad...');

    const timer = window.setTimeout(async () => {
      try {
        const res = await checkUsernameAvailability(username, uid);
        if (cancelled) return;
        setCheckingName(false);
        setNameAvailable(res.available);
        setNameFeedback(
          res.available
            ? '¡Nombre disponible!'
            : res.error ?? 'Ese nombre ya está en uso.',
        );
      } catch {
        if (cancelled) return;
        setCheckingName(false);
        setNameAvailable(null);
        setNameFeedback('No se pudo verificar ahora. Intenta guardar.');
      }
    }, 420);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isGuestView, username, uid, mode, initialProfile]);

  const handleToggleTitle = (titleId: string) => {
    soundEngine.playClick();
    setTitles((prev) => {
      if (prev.includes(titleId)) {
        return prev.filter((id) => id !== titleId);
      }
      if (prev.length >= 3) return prev;
      return [...prev, titleId];
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressAvatarImage(file);
      setAvatarType('custom');
      setAvatarValue(compressed);
      soundEngine.playAbility();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Error al cargar la foto.');
    } finally {
      e.target.value = '';
    }
  };

  const displayTag = isGuestView
    ? guestIdentity?.playerTag
    : initialProfile?.playerTag;

  const handleCopyTag = () => {
    if (!displayTag) return;
    soundEngine.playClick();
    navigator.clipboard?.writeText(displayTag).catch(() => {});
    setCopiedTag(true);
    window.setTimeout(() => setCopiedTag(false), 1600);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isGuestView || !onSubmit || submitting) return;
    const format = validateUsernameFormat(username);
    if (!format.valid) {
      setSubmitError(format.error ?? 'Revisa tu nombre de usuario.');
      return;
    }
    if (nameAvailable === false) {
      setSubmitError(nameFeedback ?? 'Ese nombre de usuario ya está en uso.');
      return;
    }

    setSubmitError(null);
    setSubmitting(true);
    try {
      const isAllowedSprite =
        unlockedSet.has(avatarValue) || unlockedRankAvatarSet.has(avatarValue);
      const safeAvatarValue =
        avatarType === 'sprite' && !isAllowedSprite
          ? fallbackUnlockedSprite
          : avatarValue;
      await onSubmit({
        username,
        avatarType,
        avatarValue: safeAvatarValue,
        titles,
      });
      soundEngine.playAbility();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'No se pudo guardar el perfil.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const categories = [
    'Todos',
    ...(exclusiveHeroTitleDefs.length > 0 ? ['Vengadores'] : []),
    'Ataque',
    'Portería',
    'Estrategia',
    'Leyenda',
    'Multiverso',
  ];

  const visibleTitles = useMemo(() => {
    const heroItems = exclusiveHeroTitleDefs.map((d) => ({
      id: d.id,
      label: d.label,
      color: d.color,
      sub: ANIMAL_BY_ID[d.charId]?.name,
      exclusive: true,
    }));
    const stdItems = PLAYER_TITLES.map((t) => ({
      id: t.id,
      label: t.label,
      color: t.color,
      sub: t.category,
      exclusive: false,
      category: t.category,
    }));

    if (titleCategory === 'Vengadores') return heroItems;
    if (titleCategory === 'Todos') return [...heroItems, ...stdItems];
    return stdItems.filter((t) => t.category === titleCategory);
  }, [exclusiveHeroTitleDefs, titleCategory]);

  const canSubmit =
    !isGuestView &&
    !submitting &&
    !checkingName &&
    nameAvailable !== false &&
    validateUsernameFormat(username).valid;

  const safeGlobal = Math.max(0, Math.floor(globalTrophies || 0));
  const safePeak = Math.max(safeGlobal, Math.floor(highestGlobalTrophies || 0));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#040714]/90 backdrop-blur-sm"
      onClick={() => {
        if (mode !== 'onboarding' && onClose) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl max-h-[94vh] flex flex-col bg-gradient-to-br from-[#171436] via-[#101936] to-[#091226] border-2 border-amber-400/80 rounded-sm shadow-2xl overflow-hidden"
      >
        {/* ==================== TOP HEROIC PROFILE & TROPHY SHOWCASE ==================== */}
        <div
          className={`relative bg-gradient-to-r from-[#1D163D] via-[#121D3F] to-[#1A1A36] border-b border-amber-400/35 shrink-0 ${
            compact ? 'p-2.5' : 'p-4'
          }`}
        >
          {mode !== 'onboarding' && onClose && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              aria-label="Cerrar perfil"
              className="absolute top-2.5 right-2.5 z-10 p-1.5 bg-[#1B2447] hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-500/40 rounded-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="grid grid-cols-12 gap-2.5 sm:gap-3 items-center pr-8">
            {/* LEFT: Player Identity (Avatar + Name + Tag + Equipped Titles) */}
            <div className="col-span-12 sm:col-span-6 flex items-center gap-2.5 sm:gap-3 min-w-0">
              <PlayerAvatarBadge
                avatarType={avatarType}
                avatarValue={avatarValue}
                size={compact ? 48 : 62}
              />
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[8px] sm:text-[9px] text-amber-300 tracking-widest">
                  {mode === 'onboarding'
                    ? 'CREA TU PERFIL DE VENGADOR'
                    : isGuestView
                      ? 'PERFIL DE INVITADO'
                      : 'PERFIL DE VENGADOR'}
                </div>
                <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                  <h2
                    className={`font-pixel text-white truncate ${
                      compact ? 'text-xs' : 'text-sm sm:text-base'
                    }`}
                  >
                    @{username || 'vengador'}
                  </h2>
                  {displayTag ? (
                    <button
                      type="button"
                      onClick={handleCopyTag}
                      title="Copiar ID de jugador"
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/60 text-amber-300 font-mono font-bold text-[9px] rounded-sm cursor-pointer hover:bg-amber-400/30"
                    >
                      <span>{displayTag}</span>
                      {copiedTag ? (
                        <Check className="w-2.5 h-2.5 text-emerald-300" />
                      ) : (
                        <Copy className="w-2.5 h-2.5" />
                      )}
                    </button>
                  ) : (
                    <span className="px-1.5 py-0.5 bg-sky-500/20 border border-sky-400/50 text-sky-200 font-mono text-[9px] rounded-sm">
                      ID automático
                    </span>
                  )}
                </div>

                {/* Equipped titles strip */}
                {!isGuestView && titles.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {titles.map((tid) => {
                      const def = resolvePlayerTitle(tid);
                      if (!def) return null;
                      return (
                        <span
                          key={tid}
                          style={{ borderColor: `${def.color}99`, color: def.color }}
                          className="px-1.5 py-0.5 bg-[#0C1229] border rounded-sm font-mono text-[8px] font-bold"
                        >
                          {def.label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT: Trophy Stat Cards (COPAS TOTALES + MEJOR VENGADOR CON SPRITE Y RANGO) */}
            <div className="col-span-12 sm:col-span-6 grid grid-cols-2 gap-2">
              {/* Card 1: Total Global Trophies */}
              <div className="flex flex-col justify-between bg-[#0B1024]/95 border border-amber-400/65 rounded-sm p-2">
                <div className="flex items-center gap-1 font-pixel text-[7px] sm:text-[8px] text-amber-300">
                  <Trophy className="w-3 h-3 shrink-0" />
                  <span>COPAS TOTALES</span>
                </div>
                <div
                  className={`font-mono font-bold text-white tabular-nums mt-1 ${
                    compact ? 'text-base' : 'text-xl'
                  }`}
                >
                  {safeGlobal.toLocaleString('es-ES')}
                </div>
                <div className="font-mono text-[8px] sm:text-[9px] text-slate-300/85 tabular-nums">
                  Récord: {safePeak.toLocaleString('es-ES')} · {unlockedIds.length}/{ANIMALS.length} héroes
                </div>
              </div>

              {/* Card 2: Highest-Ranked Avenger Sprite + Rank Crest + Max Trophies */}
              <div className="flex items-center gap-2 bg-gradient-to-br from-[#191538] to-[#0B1124] border border-sky-400/65 rounded-sm p-2">
                <div className="shrink-0 flex flex-col items-center">
                  <PixelAnimalCanvas
                    player={topAvenger.character}
                    size={compact ? 40 : 50}
                    animate
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 font-pixel text-[7px] text-sky-300">
                    <Crown className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                    <span className="truncate">MAYOR RANGO</span>
                  </div>
                  <div className="font-pixel text-[9px] sm:text-[10px] text-white truncate mt-0.5">
                    {topAvenger.character.name}
                  </div>
                  <div className="mt-1">
                    <AvengerRankCrest
                      trophies={topAvenger.trophies}
                      size="xs"
                      showTrophies
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ==================== BODY: GUEST SHOWCASE OR TABBED GOOGLE EDITOR ==================== */}
        {isGuestView ? (
          <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3">
            {/* Top 5 Avengers by Trophies */}
            <div className="bg-[#0B1024]/90 border border-sky-400/30 rounded-sm p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 font-pixel text-[10px] text-amber-300">
                  <Award className="w-3.5 h-3.5" />
                  <span>TUS MEJORES VENGADORES EN TROFEOS</span>
                </span>
                <span className="font-mono text-[9px] text-slate-400">
                  Máx: {topAvenger.trophies} copas (Rango {topAvenger.rank})
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {top5Avengers.map(({ char, trophies }) => (
                  <div
                    key={char.id}
                    className="flex flex-col items-center bg-[#131A36] border border-slate-600/40 rounded-sm p-1.5"
                  >
                    <AvengerRankCrest trophies={trophies} size="xs" />
                    <div className="my-1">
                      <PixelAnimalCanvas player={char} size={compact ? 38 : 48} animate={false} />
                    </div>
                    <span className="font-pixel text-[8px] text-white truncate w-full text-center">
                      {char.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-r from-amber-500/15 via-sky-500/10 to-indigo-500/15 border border-amber-400/50 rounded-sm p-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="text-[11px] text-slate-200 leading-snug max-w-md">
                En modo <strong className="text-amber-300">Invitado</strong> tu nombre y foto son automáticos. Inicia sesión con Google para personalizar tu nombre, foto exclusiva de rango, títulos y sincronizar tus trofeos en la nube.
              </div>
              {onSignInGoogle && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSignInGoogle();
                  }}
                  className="px-4 py-2 font-pixel text-[9px] sm:text-[10px] bg-white hover:bg-sky-50 text-slate-950 border-2 border-sky-300 rounded-sm cursor-pointer shrink-0"
                >
                  CONECTAR CON GOOGLE
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Clean Navigation Tabs so the modal stays airy, balanced & easy to use */}
            <div className="flex items-center gap-1.5 px-3 sm:px-4 pt-2.5 pb-1.5 bg-[#0C1228]/90 border-b border-sky-400/20 shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('identidad');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 font-pixel text-[9px] sm:text-[10px] rounded-sm border-2 transition-colors cursor-pointer ${
                  activeTab === 'identidad'
                    ? 'bg-sky-400 text-slate-950 border-white'
                    : 'bg-[#151D3A] text-slate-300 border-slate-600/40 hover:text-white'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>IDENTIDAD Y FOTO</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab('titulos');
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 font-pixel text-[9px] sm:text-[10px] rounded-sm border-2 transition-colors cursor-pointer ${
                  activeTab === 'titulos'
                    ? 'bg-amber-400 text-slate-950 border-white'
                    : 'bg-[#151D3A] text-slate-300 border-slate-600/40 hover:text-white'
                }`}
              >
                <Tag className="w-3.5 h-3.5" />
                <span>TÍTULOS ({titles.length}/3)</span>
                {exclusiveHeroTitleDefs.length > 0 && (
                  <span className="px-1.5 py-0.5 bg-purple-500/80 text-white font-mono text-[8px] rounded-sm">
                    +{exclusiveHeroTitleDefs.length} excl.
                  </span>
                )}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              {activeTab === 'identidad' ? (
                <div className="grid grid-cols-12 gap-3">
                  {/* Username Input */}
                  <div className="col-span-12 md:col-span-5 bg-[#0B1022] border border-sky-400/30 rounded-sm p-3 flex flex-col justify-between gap-2">
                    <div>
                      <label
                        htmlFor="profile-username-input"
                        className="flex items-center justify-between font-pixel text-[10px] text-amber-300 mb-1.5"
                      >
                        <span>NOMBRE DE USUARIO</span>
                        <span className="font-mono text-[9px] text-slate-400">
                          {username.length}/20
                        </span>
                      </label>
                      <div className="relative">
                        <input
                          id="profile-username-input"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                          placeholder="ej: peter_parker.99"
                          maxLength={20}
                          autoComplete="off"
                          spellCheck={false}
                          className="w-full px-3 py-2 bg-[#141C38] border-2 border-sky-400/45 focus:border-amber-300 focus:outline-none text-white font-mono text-sm rounded-sm"
                        />
                        {checkingName && (
                          <Loader2 className="w-4 h-4 text-sky-300 animate-spin absolute right-2.5 top-2.5" />
                        )}
                      </div>
                      <div className="mt-1.5 text-[10px]">
                        <span
                          className={
                            nameAvailable === true
                              ? 'text-emerald-300 font-semibold'
                              : nameAvailable === false
                                ? 'text-rose-400 font-semibold'
                                : 'text-slate-300/80'
                          }
                        >
                          {nameFeedback ?? 'Solo minúsculas, números y los signos _ - .'}
                        </span>
                      </div>
                    </div>

                    {/* Custom Photo Upload Quick Card */}
                    <div className="pt-2 border-t border-slate-700/50">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-pixel text-[9px] text-sky-300">FOTO PROPIA</span>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            fileInputRef.current?.click();
                          }}
                          className={`flex items-center gap-1 px-2.5 py-1 font-pixel text-[8px] rounded-sm border cursor-pointer ${
                            avatarType === 'custom'
                              ? 'bg-amber-400 text-slate-950 border-white'
                              : 'bg-[#161E3B] text-slate-200 border-sky-400/45 hover:bg-sky-500/20'
                          }`}
                        >
                          <Upload className="w-3 h-3" />
                          <span>{avatarType === 'custom' ? 'CAMBIAR' : 'SUBIR FOTO'}</span>
                        </button>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </div>
                      {uploadError && (
                        <div className="text-[10px] text-rose-300">{uploadError}</div>
                      )}
                      {avatarType === 'custom' && (
                        <div className="flex items-center gap-2 p-1.5 bg-[#131A34] border border-amber-400/45 rounded-sm">
                          <PlayerAvatarBadge
                            avatarType="custom"
                            avatarValue={avatarValue}
                            size={38}
                          />
                          <span className="text-[10px] text-emerald-300 font-semibold">
                            Foto personalizada equipada
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Avatar Picker: Exclusive Rank Avatars + Unlocked Avengers + Locked */}
                  <div className="col-span-12 md:col-span-7 bg-[#0B1022] border border-sky-400/30 rounded-sm p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-pixel text-[10px] text-amber-300">
                        FOTO DE PERFIL · VENGADORES
                      </span>
                      <span className="font-mono text-[9px] text-slate-400">
                        {unlockedSprites.length}/{ANIMALS.length} desbloqueados
                      </span>
                    </div>

                    <div className="max-h-52 overflow-y-auto pr-1 space-y-2.5">
                      {/* EXCLUSIVE RANK AVATARS (Unlocked at 500 Trophies / Rank 10) */}
                      <div>
                        <div className="flex items-center gap-1 font-mono text-[9px] text-amber-300 mb-1">
                          <Crown className="w-3 h-3" />
                          <span>
                            FOTOS EXCLUSIVAS DE RANGO ({validRankAvatars.length}) · Se desbloquean en Rango 10 (500 copas)
                          </span>
                        </div>
                        {validRankAvatars.length === 0 ? (
                          <div className="px-2.5 py-2 bg-[#111730] border border-dashed border-amber-400/35 rounded-sm text-[10px] text-slate-300/80">
                            Sube cualquier Vengador a <strong className="text-amber-300">Rango 10 (500 trofeos)</strong> en partidas Online para desbloquear su marco dorado exclusivo de perfil.
                          </div>
                        ) : (
                          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                            {validRankAvatars.map(({ value, char }) => {
                              const selected = avatarType === 'sprite' && avatarValue === value;
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playClick();
                                    setAvatarType('sprite');
                                    setAvatarValue(value);
                                  }}
                                  title={`Foto Exclusiva de Rango · ${char.name}`}
                                  className={`flex flex-col items-center p-1 rounded-sm border-2 transition-transform cursor-pointer ${
                                    selected
                                      ? 'bg-amber-400/25 border-white scale-105'
                                      : 'bg-[#1A1636] border-amber-400/70 hover:border-amber-200'
                                  }`}
                                >
                                  <PlayerAvatarBadge
                                    avatarType="sprite"
                                    avatarValue={value}
                                    size={34}
                                  />
                                  <span className="text-[7px] text-amber-200 font-bold truncate w-full text-center mt-0.5">
                                    {char.name}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* STANDARD UNLOCKED AVENGERS */}
                      <div>
                        <div className="font-mono text-[9px] text-emerald-300 mb-1">
                          TUS VENGADORES ({unlockedSprites.length})
                        </div>
                        <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                          {unlockedSprites.map((char) => {
                            const selected = avatarType === 'sprite' && avatarValue === char.id;
                            return (
                              <button
                                key={char.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  setAvatarType('sprite');
                                  setAvatarValue(char.id);
                                }}
                                title={char.name}
                                className={`flex flex-col items-center p-1 rounded-sm border-2 transition-transform cursor-pointer ${
                                  selected
                                    ? 'bg-sky-500/30 border-amber-300 scale-105'
                                    : 'bg-[#131A34] border-emerald-400/35 hover:border-sky-400/80'
                                }`}
                              >
                                <PixelAnimalCanvas player={char} size={34} animate={selected} />
                                <span className="text-[7px] text-slate-100 truncate w-full text-center mt-0.5">
                                  {char.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* LOCKED AVENGERS */}
                      {lockedSprites.length > 0 && (
                        <div className="pt-1.5 border-t border-slate-700/60">
                          <div className="flex items-center gap-1 font-mono text-[9px] text-slate-400 mb-1">
                            <Lock className="w-2.5 h-2.5" />
                            <span>BLOQUEADOS ({lockedSprites.length})</span>
                          </div>
                          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                            {lockedSprites.map((char) => (
                              <div
                                key={char.id}
                                title={`Desbloquea a ${char.name} para usar su foto`}
                                className="relative flex flex-col items-center p-1 rounded-sm border border-slate-800 bg-[#0B0F1F]/80 opacity-45 grayscale cursor-not-allowed select-none"
                              >
                                <PixelAnimalCanvas player={char} size={32} animate={false} />
                                <Lock className="w-2.5 h-2.5 text-slate-300 absolute top-1 right-1" />
                                <span className="text-[7px] text-slate-400 truncate w-full text-center mt-0.5">
                                  {char.name}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                /* TAB 2: TITLES SELECTOR (Standard + Exclusive Avenger Trophy Titles) */
                <div className="bg-[#0B1022] border border-sky-400/30 rounded-sm p-3 flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="flex items-center gap-1.5 font-pixel text-[10px] text-amber-300">
                      <Tag className="w-3.5 h-3.5" />
                      <span>ELIGE HASTA 3 TÍTULOS ({titles.length}/3)</span>
                    </span>
                    {titles.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setTitles([]);
                        }}
                        className="text-[10px] text-slate-400 hover:text-rose-300 underline cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>

                  {/* Selected titles preview */}
                  <div className="flex flex-wrap gap-1 mb-2 min-h-[26px]">
                    {titles.length === 0 ? (
                      <span className="text-[10px] text-slate-400 italic">
                        Selecciona hasta 3 títulos (gana títulos exclusivos de Vengador en Rango 5 y Rango 15)...
                      </span>
                    ) : (
                      titles.map((tid) => {
                        const def = resolvePlayerTitle(tid);
                        if (!def) return null;
                        return (
                          <button
                            key={tid}
                            type="button"
                            onClick={() => handleToggleTitle(tid)}
                            style={{ borderColor: def.color, color: def.color }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-[#141D3C] border rounded-sm cursor-pointer"
                          >
                            <span>{def.label}</span>
                            <X className="w-2.5 h-2.5" />
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Category filter tabs */}
                  <div className="flex items-center gap-1 overflow-x-auto pb-1.5 mb-2 border-b border-slate-700/50">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setTitleCategory(cat);
                        }}
                        className={`px-2.5 py-1 text-[10px] font-semibold rounded-sm whitespace-nowrap shrink-0 cursor-pointer ${
                          titleCategory === cat
                            ? cat === 'Vengadores'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-sky-400 text-slate-950'
                            : 'bg-[#151D38] text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Titles grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-52 overflow-y-auto pr-1 content-start">
                    {visibleTitles.map((t) => {
                      const picked = titles.includes(t.id);
                      const disabled = !picked && titles.length >= 3;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleToggleTitle(t.id)}
                          style={{
                            borderColor: picked
                              ? t.color
                              : t.exclusive
                                ? `${t.color}66`
                                : 'rgba(148,163,184,0.22)',
                          }}
                          className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-sm border text-left transition-colors ${
                            picked
                              ? 'bg-[#1C2850] text-white'
                              : disabled
                                ? 'bg-[#0F1429] text-slate-500 cursor-not-allowed opacity-60'
                                : t.exclusive
                                  ? 'bg-[#1D163A] text-amber-100 hover:bg-[#291F52] cursor-pointer'
                                  : 'bg-[#121933] text-slate-200 hover:bg-[#1B2549] cursor-pointer'
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className="text-[10px] font-semibold truncate"
                              style={{ color: picked || t.exclusive ? t.color : undefined }}
                            >
                              {t.label}
                            </div>
                            {t.exclusive && t.sub && (
                              <div className="font-mono text-[8px] text-amber-300/80 truncate">
                                Exclusivo · {t.sub}
                              </div>
                            )}
                          </div>
                          {picked && <Check className="w-3 h-3 shrink-0 text-emerald-300" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ==================== FOOTER ==================== */}
        <div className="px-3 sm:px-4 py-2.5 border-t border-sky-400/25 bg-[#0A1022]/95 flex flex-wrap items-center justify-between gap-2 shrink-0">
          {isGuestView ? (
            <>
              <span className="text-[10px] sm:text-xs text-slate-300/80">
                Tus trofeos de invitado se guardan en este dispositivo.
              </span>
              {onClose && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onClose();
                  }}
                  className="px-5 py-2 font-pixel text-[10px] bg-sky-400 hover:bg-sky-300 text-slate-950 border-2 border-white rounded-sm cursor-pointer"
                >
                  CERRAR
                </button>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-[11px] min-w-0">
                {submitError ? (
                  <span className="flex items-center gap-1.5 text-rose-300 font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{submitError}</span>
                  </span>
                ) : (
                  <span className="text-slate-300/80 text-[10px] sm:text-xs">
                    {mode === 'onboarding'
                      ? 'Al crear tu cuenta recibirás tu ID único #XXXXXX y tu Sobre Inicial.'
                      : 'Tus cambios se sincronizan al instante con tu cuenta.'}
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={!canSubmit}
                className="flex items-center gap-2 px-5 py-2 font-pixel text-[10px] sm:text-xs bg-gradient-to-r from-emerald-400 to-sky-400 hover:brightness-110 text-slate-950 border-2 border-white shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : mode === 'onboarding' ? (
                  <Sparkles className="w-4 h-4" />
                ) : (
                  <UserCheck className="w-4 h-4" />
                )}
                <span>
                  {submitting
                    ? 'GUARDANDO...'
                    : mode === 'onboarding'
                      ? 'CREAR CUENTA Y ABRIR SOBRE'
                      : 'GUARDAR PERFIL'}
                </span>
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
