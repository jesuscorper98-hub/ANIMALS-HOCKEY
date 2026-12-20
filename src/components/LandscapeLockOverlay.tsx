import { useEffect, useState } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';

export function useIsPortrait(): boolean {
  const [isPortrait, setIsPortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerHeight > window.innerWidth;
  });

  useEffect(() => {
    const check = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  return isPortrait;
}

export async function tryLockLandscape() {
  try {
    const docEl = document.documentElement;
    if (!document.fullscreenElement && docEl.requestFullscreen) {
      await docEl.requestFullscreen();
    }
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (mode: string) => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
    }
  } catch {
    // Browsers that don't support orientation lock still enforce landscape via this overlay
  }
}

interface LandscapeLockOverlayProps {
  isPortrait: boolean;
}

export function LandscapeLockOverlay({ isPortrait }: LandscapeLockOverlayProps) {
  if (!isPortrait) return null;

  return (
    <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 bg-[#061120] text-center select-none">
      <div className="w-full max-w-sm bg-[#0D1E34] border-2 border-sky-400 rounded-sm p-6 shadow-2xl flex flex-col items-center gap-4">
        <div className="relative flex items-center justify-center w-20 h-20 bg-[#081526] border border-sky-400/35 rounded-sm">
          <Smartphone className="w-10 h-10 text-sky-300 rotate-90 transition-transform duration-500" />
          <RotateCw className="w-5 h-5 text-amber-300 absolute -top-2 -right-2 animate-spin" style={{ animationDuration: '4s' }} />
        </div>

        <div>
          <div className="font-mono text-[11px] text-sky-300 tracking-widest mb-1">
            MODO HORIZONTAL OBLIGATORIO
          </div>
          <h2 className="font-pixel text-lg text-white leading-snug">
            GIRA TU PANTALLA
          </h2>
          <p className="text-xs text-sky-200/80 mt-2 leading-relaxed">
            AVENGERS HOCKEY se juega en formato horizontal para ver la pista completa y los controles sin recortes.
          </p>
        </div>

        <button
          onClick={tryLockLandscape}
          className="w-full py-2.5 px-4 font-pixel text-xs bg-sky-500 hover:bg-sky-400 text-slate-950 border-2 border-sky-200 cursor-pointer"
        >
          BLOQUEAR EN HORIZONTAL
        </button>
      </div>
    </div>
  );
}
