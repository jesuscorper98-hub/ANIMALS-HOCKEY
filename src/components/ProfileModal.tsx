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
} from 'lucide-react';
import { ANIMALS, RARITY_ORDER } from '../data/animals';
import {
  PLAYER_TITLES,
  compressAvatarImage,
  validateUsernameFormat,
} from '../data/profileTitles';
import { checkUsernameAvailability } from '../game/userAccountService';
import type { PlayerProfile } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface ProfileModalProps {
  mode: 'onboarding' | 'edit';
  uid: string;
  email: string;
  initialProfile?: PlayerProfile | null;
  unlockedIds: string[];
  onSubmit: (data: {
    username: string;
    avatarType: 'sprite' | 'custom';
    avatarValue: string;
    titles: string[];
  }) => Promise<void>;
  onClose?: () => void;
}

export function ProfileModal({
  mode,
  uid,
  email,
  initialProfile,
  unlockedIds,
  onSubmit,
  onClose,
}: ProfileModalProps) {
  const compact = useIsCompactMobile();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultSuggestedName = useMemo(() => {
    if (initialProfile?.username) return initialProfile.username;
    const prefix = email.split('@')[0] ?? 'vengador';
    const cleaned = prefix
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '_')
      .replace(/\.{2,}/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 16);
    return cleaned.length >= 3 ? cleaned : `vengador_${Math.floor(10 + Math.random() * 89)}`;
  }, [initialProfile?.username, email]);

  const unlockedSet = useMemo(() => new Set(unlockedIds), [unlockedIds]);

  const fallbackUnlockedSprite = useMemo(
    () =>
      unlockedIds.includes('spider-man')
        ? 'spider-man'
        : unlockedIds.find((id) => ANIMALS.some((a) => a.id === id)) ?? 'spider-man',
    [unlockedIds],
  );

  const [username, setUsername] = useState(defaultSuggestedName);
  const [avatarType, setAvatarType] = useState<'sprite' | 'custom'>(
    initialProfile?.avatarType ?? 'sprite',
  );
  const [avatarValue, setAvatarValue] = useState<string>(() => {
    if (initialProfile?.avatarType === 'custom' && initialProfile.avatarValue) {
      return initialProfile.avatarValue;
    }
    if (initialProfile?.avatarValue && unlockedIds.includes(initialProfile.avatarValue)) {
      return initialProfile.avatarValue;
    }
    return fallbackUnlockedSprite;
  });
  const [titles, setTitles] = useState<string[]>(initialProfile?.titles ?? []);

  const [checkingName, setCheckingName] = useState(false);
  const [nameAvailable, setNameAvailable] = useState<boolean | null>(null);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedTag, setCopiedTag] = useState(false);
  const [titleCategory, setTitleCategory] = useState<string>('Todos');

  // Split Avengers into UNLOCKED (selectable as profile picture) and LOCKED (unlock in packs first!)
  const { unlockedSprites, lockedSprites } = useMemo(() => {
    const sortByRarityAndName = (a: (typeof ANIMALS)[number], b: (typeof ANIMALS)[number]) => {
      const ra = RARITY_ORDER.indexOf(a.rarity);
      const rb = RARITY_ORDER.indexOf(b.rarity);
      if (ra !== rb) return rb - ra; // Rarest unlocked on top!
      return a.name.localeCompare(b.name, 'es');
    };
    const unlocked = ANIMALS.filter((a) => unlockedSet.has(a.id)).sort(sortByRarityAndName);
    const locked = ANIMALS.filter((a) => !unlockedSet.has(a.id)).sort(sortByRarityAndName);
    return { unlockedSprites: unlocked, lockedSprites: locked };
  }, [unlockedSet]);

  // Real-time debounced Firestore uniqueness check for lowercase username!
  useEffect(() => {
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
    setNameFeedback('Comprobando disponibilidad en Firestore...');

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
        setNameFeedback('No se pudo verificar ahora. Intenta guardar para comprobar.');
      }
    }, 420);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [username, uid, mode, initialProfile]);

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

  const handleCopyTag = () => {
    if (!initialProfile?.playerTag) return;
    soundEngine.playClick();
    navigator.clipboard?.writeText(initialProfile.playerTag).catch(() => {});
    setCopiedTag(true);
    window.setTimeout(() => setCopiedTag(false), 1600);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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
      const safeAvatarValue =
        avatarType === 'sprite' && !unlockedSet.has(avatarValue)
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

  const categories = ['Todos', 'Ataque', 'Portería', 'Estrategia', 'Leyenda', 'Multiverso'];
  const visibleTitles =
    titleCategory === 'Todos'
      ? PLAYER_TITLES
      : PLAYER_TITLES.filter((t) => t.category === titleCategory);

  const canSubmit =
    !submitting && !checkingName && nameAvailable !== false && validateUsernameFormat(username).valid;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#050915]/90 backdrop-blur-sm"
      onClick={() => {
        if (mode === 'edit' && onClose) onClose();
      }}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl max-h-[95vh] flex flex-col bg-gradient-to-br from-[#161334] via-[#101834] to-[#0B1429] border-2 border-sky-400/80 rounded-sm shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-5 py-2.5 border-b border-sky-400/25 bg-[#0C1226]/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <PlayerAvatarBadge
              avatarType={avatarType}
              avatarValue={avatarValue}
              size={compact ? 34 : 44}
            />
            <div className="min-w-0">
              <div className="font-mono text-[9px] sm:text-[10px] text-amber-300 tracking-widest">
                {mode === 'onboarding'
                  ? 'PRIMERA VEZ CON GOOGLE · CREA TU IDENTIDAD'
                  : 'PERSONALIZAR PERFIL DE VENGADOR'}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className={`font-pixel text-white truncate ${compact ? 'text-xs' : 'text-base'}`}>
                  {mode === 'onboarding' ? 'CONFIGURA TU PERFIL' : `@${username}`}
                </h2>
                {initialProfile?.playerTag ? (
                  <button
                    type="button"
                    onClick={handleCopyTag}
                    title="Copiar ID único"
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-400/20 border border-amber-400/60 text-amber-300 font-mono font-bold text-[10px] rounded-sm cursor-pointer hover:bg-amber-400/30"
                  >
                    <span>{initialProfile.playerTag}</span>
                    {copiedTag ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-sky-500/20 border border-sky-400/50 text-sky-200 font-mono text-[10px] rounded-sm">
                    ID #XXXXXX automático
                  </span>
                )}
              </div>
            </div>
          </div>

          {mode === 'edit' && onClose && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              aria-label="Cerrar perfil"
              className="p-1.5 bg-[#1C2446] hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-500/40 rounded-sm cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body (2 columns for horizontal layout) */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-12 gap-3 sm:gap-4">
          {/* LEFT COLUMN: Username + Avatar Selector */}
          <div className="col-span-12 md:col-span-6 space-y-3">
            {/* 1. UNIQUE LOWERCASE USERNAME */}
            <div className="bg-[#0B1022] border border-sky-400/30 rounded-sm p-2.5 sm:p-3">
              <label
                htmlFor="profile-username-input"
                className="flex items-center justify-between font-pixel text-[10px] text-amber-300 mb-1"
              >
                <span>NOMBRE DE USUARIO ÚNICO</span>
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
              <div className="mt-1 flex items-center justify-between gap-2 text-[10px]">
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

            {/* 2. AVATAR SELECTOR (Avenger Sprite OR Custom Photo) */}
            <div className="bg-[#0B1022] border border-sky-400/30 rounded-sm p-2.5 sm:p-3">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-pixel text-[10px] text-amber-300">
                  FOTO DE PERFIL
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setAvatarType('sprite');
                      if (!unlockedSet.has(avatarValue)) {
                        setAvatarValue(fallbackUnlockedSprite);
                      }
                    }}
                    className={`px-2 py-1 font-pixel text-[8px] rounded-sm border cursor-pointer ${
                      avatarType === 'sprite'
                        ? 'bg-sky-400 text-slate-950 border-white'
                        : 'bg-[#161E3B] text-slate-300 border-slate-600/50'
                    }`}
                  >
                    TUS VENGADORES ({unlockedSprites.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      fileInputRef.current?.click();
                    }}
                    className={`flex items-center gap-1 px-2 py-1 font-pixel text-[8px] rounded-sm border cursor-pointer ${
                      avatarType === 'custom'
                        ? 'bg-amber-400 text-slate-950 border-white'
                        : 'bg-[#161E3B] text-slate-300 border-slate-600/50 hover:text-white'
                    }`}
                  >
                    <Upload className="w-3 h-3" />
                    <span>FOTO PROPIA</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              </div>

              {uploadError && (
                <div className="text-[10px] text-rose-300 mb-1.5">{uploadError}</div>
              )}

              {avatarType === 'custom' ? (
                <div className="flex items-center gap-3 p-2 bg-[#131A34] border border-amber-400/40 rounded-sm">
                  <PlayerAvatarBadge
                    avatarType="custom"
                    avatarValue={avatarValue}
                    size={58}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-white">
                      Foto personalizada lista
                    </div>
                    <p className="text-[10px] text-slate-300/80 mt-0.5">
                      Optimizada automáticamente para sincronizarse en Firestore.
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-1.5 px-2.5 py-1 text-[10px] font-pixel bg-sky-500 text-slate-950 rounded-sm cursor-pointer"
                    >
                      CAMBIAR FOTO
                    </button>
                  </div>
                </div>
              ) : (
                <div className="max-h-40 sm:max-h-48 overflow-y-auto pr-1 space-y-2">
                  <div>
                    <div className="font-mono text-[9px] text-emerald-300 mb-1">
                      DESBLOQUEADOS ({unlockedSprites.length}/{ANIMALS.length}) · Toca para equipar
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
                            <PixelAnimalCanvas player={char} size={36} animate={selected} />
                            <span className="text-[7px] text-slate-100 truncate w-full text-center mt-0.5">
                              {char.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {lockedSprites.length > 0 && (
                    <div className="pt-1.5 border-t border-slate-700/60">
                      <div className="flex items-center gap-1 font-mono text-[9px] text-slate-400 mb-1">
                        <Lock className="w-2.5 h-2.5" />
                        <span>BLOQUEADOS ({lockedSprites.length}) · Desbloquéalos en sobres</span>
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
                        {lockedSprites.map((char) => (
                          <div
                            key={char.id}
                            title={`Desbloquea a ${char.name} para usar su foto de perfil`}
                            className="relative flex flex-col items-center p-1 rounded-sm border border-slate-800 bg-[#0B0F1F]/80 opacity-45 grayscale cursor-not-allowed select-none"
                          >
                            <PixelAnimalCanvas player={char} size={34} animate={false} />
                            <Lock className="w-3 h-3 text-slate-300 absolute top-1 right-1 drop-shadow" />
                            <span className="text-[7px] text-slate-400 truncate w-full text-center mt-0.5">
                              {char.name}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: 3 IDENTITY TITLES SELECTOR */}
          <div className="col-span-12 md:col-span-6 flex flex-col bg-[#0B1022] border border-sky-400/30 rounded-sm p-2.5 sm:p-3">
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
            <div className="flex flex-wrap gap-1 mb-2 min-h-[24px]">
              {titles.length === 0 ? (
                <span className="text-[10px] text-slate-400 italic">
                  Selecciona hasta 3 títulos que te identifiquen en el rink...
                </span>
              ) : (
                titles.map((tid) => {
                  const def = PLAYER_TITLES.find((t) => t.id === tid);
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
            <div className="flex items-center gap-1 overflow-x-auto pb-1.5 mb-1.5 border-b border-slate-700/50">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTitleCategory(cat);
                  }}
                  className={`px-2 py-0.5 text-[10px] font-semibold rounded-sm whitespace-nowrap shrink-0 cursor-pointer ${
                    titleCategory === cat
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-[#151D38] text-slate-300 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Titles grid */}
            <div className="flex-1 grid grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1 content-start">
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
                      borderColor: picked ? t.color : 'rgba(148,163,184,0.22)',
                    }}
                    className={`flex items-center justify-between gap-1 px-2 py-1.5 rounded-sm border text-left transition-colors ${
                      picked
                        ? 'bg-[#1C2850] text-white'
                        : disabled
                          ? 'bg-[#0F1429] text-slate-500 cursor-not-allowed opacity-60'
                          : 'bg-[#121933] text-slate-200 hover:bg-[#1B2549] cursor-pointer'
                    }`}
                  >
                    <span className="text-[10px] font-semibold truncate" style={{ color: picked ? t.color : undefined }}>
                      {t.label}
                    </span>
                    {picked && <Check className="w-3 h-3 shrink-0 text-emerald-300" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-3 sm:px-5 py-2.5 border-t border-sky-400/25 bg-[#0A1022]/95 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-[11px] min-w-0">
            {submitError ? (
              <span className="flex items-center gap-1.5 text-rose-300 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </span>
            ) : (
              <span className="text-slate-300/80 text-[10px] sm:text-xs">
                {mode === 'onboarding'
                  ? 'Al crear tu cuenta recibirás tu ID único #XXXXXX y tu Sobre Inicial de 6 Vengadores.'
                  : 'Todos los cambios se sincronizan al instante con Firestore.'}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex items-center gap-2 px-5 py-2.5 font-pixel text-[10px] sm:text-xs bg-gradient-to-r from-emerald-400 to-sky-400 hover:brightness-110 text-slate-950 border-2 border-white shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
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
        </div>
      </form>
    </div>
  );
}
