import { useState } from 'react';
import { Cloud, User, AlertTriangle, Sparkles, Loader2 } from 'lucide-react';
import { AvengerPackArt } from './AvengerPackArt';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface LoginScreenProps {
  hasExistingGuestProgress: boolean;
  isSigningIn: boolean;
  authError: string | null;
  onLoginWithGoogle: () => Promise<void>;
  onContinueAsGuest: () => void;
}

export function LoginScreen({
  hasExistingGuestProgress,
  isSigningIn,
  authError,
  onLoginWithGoogle,
  onContinueAsGuest,
}: LoginScreenProps) {
  const compact = useIsCompactMobile();
  const [localLoading, setLocalLoading] = useState(false);

  const busy = isSigningIn || localLoading;

  const handleGoogle = async () => {
    if (busy) return;
    soundEngine.playClick();
    setLocalLoading(true);
    try {
      await onLoginWithGoogle();
    } finally {
      setLocalLoading(false);
    }
  };

  return (
    <div className="relative z-20 w-full h-full flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div
        className={`w-full max-w-4xl grid grid-cols-12 items-center bg-gradient-to-br from-[#171130]/96 via-[#101834]/96 to-[#0A1E36]/96 border-2 border-sky-400/70 rounded-sm shadow-2xl ${
          compact ? 'gap-3 p-3' : 'gap-6 p-6 sm:p-8'
        }`}
      >
        {/* LEFT: Game Branding + New Red-Blue-White Starter Pack Preview */}
        <div className="col-span-5 flex flex-col items-center justify-center text-center border-r border-sky-400/20 pr-3 sm:pr-5">
          <AvengerPackArt variant="starter" size={compact ? 'sm' : 'md'} phase="idle" />
          <div
            className={`mt-2.5 font-mono text-amber-300 tracking-widest ${
              compact ? 'text-[8px]' : 'text-[10px]'
            }`}
          >
            6 VENGADORES GRATIS AL EMPEZAR
          </div>
          {!compact && (
            <p className="text-[11px] text-slate-300/85 mt-1 leading-snug">
              M&apos;Baku, Ant-Man, Black Widow, Crossbones, Rocket y Spider-Man te esperan en tu sobre inicial.
            </p>
          )}
        </div>

        {/* RIGHT: Login Actions (Google + Firestore Sync OR Guest) */}
        <div className="col-span-7 flex flex-col justify-center space-y-3 sm:space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[10px] text-sky-300 tracking-widest mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>MARVEL ICE ARENA · 5V5 RETRO PIXEL ART</span>
            </div>
            <div className="flex items-center gap-2.5 sm:gap-3">
              <img
                src="/assets/aistudio/7950A517-ECA3-425F-A272-8E16FB0A730C_7412b41e.jpeg"
                alt="Logo Avengers Hockey"
                draggable={false}
                className={`rounded-sm border-2 border-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.45)] object-cover shrink-0 ${
                  compact ? 'w-10 h-10' : 'w-12 h-12 sm:w-14 sm:h-14'
                }`}
              />
              <h1
                className={`font-pixel text-white leading-tight ${
                  compact ? 'text-lg' : 'text-2xl sm:text-3xl'
                }`}
              >
                AVENGERS <span className="text-rose-400">HOCKEY</span>
              </h1>
            </div>
            <p className={`text-slate-200/85 mt-1.5 ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'}`}>
              Elige cómo entrar al hielo. Con Google tu progreso, tu perfil y tu ID único se sincronizan en cualquier dispositivo.
            </p>
          </div>

          {authError && (
            <div className="flex items-start gap-2 p-2.5 bg-rose-950/85 border border-rose-400/70 text-rose-100 text-[11px] rounded-sm">
              <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          {/* Primary Button: Sign in with Google (Firebase Auth + Firestore) */}
          <button
            type="button"
            onClick={handleGoogle}
            disabled={busy}
            className={`w-full flex items-center justify-center gap-3 font-pixel bg-white hover:bg-sky-50 active:translate-y-0.5 text-slate-950 border-2 border-sky-300 shadow-xl transition-transform cursor-pointer disabled:opacity-65 disabled:cursor-wait ${
              compact ? 'py-2.5 px-3 text-[10px]' : 'py-3.5 px-5 text-xs sm:text-sm'
            }`}
          >
            {busy ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            ) : (
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
            )}
            <span>
              {busy ? 'CONECTANDO CON GOOGLE...' : 'INICIAR SESIÓN CON GOOGLE'}
            </span>
          </button>

          <div className="flex items-center gap-2 text-[10px] text-emerald-300 font-mono">
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span>Cuenta única #XXXXXX · Progreso guardado en todos tus dispositivos</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="h-[1px] flex-1 bg-slate-600/50" />
            <span className="font-mono text-[10px] text-slate-400">O TAMBIÉN</span>
            <div className="h-[1px] flex-1 bg-slate-600/50" />
          </div>

          {/* Secondary Button: Guest Mode */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onContinueAsGuest();
            }}
            disabled={busy}
            className={`w-full flex flex-col items-center justify-center bg-[#151D3A] hover:bg-[#1E2A52] active:translate-y-0.5 text-slate-100 border-2 border-slate-500/60 hover:border-amber-300/70 rounded-sm transition-colors cursor-pointer ${
              compact ? 'py-2 px-3' : 'py-2.5 px-4'
            }`}
          >
            <span className={`flex items-center gap-2 font-pixel ${compact ? 'text-[10px]' : 'text-xs'}`}>
              <User className="w-4 h-4 text-amber-300" />
              <span>
                {hasExistingGuestProgress
                  ? 'CONTINUAR COMO INVITADO'
                  : 'JUGAR COMO INVITADO'}
              </span>
            </span>
            <span className="text-[10px] text-slate-300/80 mt-0.5">
              {hasExistingGuestProgress
                ? 'Se ha detectado progreso guardado en este dispositivo'
                : 'Se guarda solo en este dispositivo · Puedes vincular Google luego'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
