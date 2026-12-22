import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { soundEngine } from '../game/soundEngine';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <div className="bg-[#0B1228] border border-sky-400/40 rounded-sm p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/apple-touch-icon.png"
            alt="Icono Avengers Hockey"
            draggable={false}
            className="w-10 h-10 rounded-lg border-2 border-sky-300 shadow-md object-cover shrink-0"
          />
          <div className="min-w-0">
            <div className="font-pixel text-[10px] text-sky-300 truncate">
              INSTALAR COMO APP (CON LOGO)
            </div>
            <div className="text-[11px] text-slate-300/85 leading-snug mt-0.5">
              Añádelo a la pantalla de inicio de tu iPhone, Android o PC con el logo oficial.
            </div>
          </div>
        </div>

        {isInstallable ? (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              void install();
            }}
            className="flex items-center gap-1.5 px-3 py-2 font-pixel text-[9px] bg-sky-400 hover:bg-sky-300 text-slate-950 border-2 border-white rounded-sm cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>INSTALAR</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowGuide(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 font-pixel text-[9px] bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 border border-sky-400/65 rounded-sm cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{isIOS ? 'IPHONE' : 'CÓMO PONER'}</span>
          </button>
        )}
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-gradient-to-b from-[#161D3A] to-[#0C1226] border-2 border-sky-400 rounded-sm p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-sky-400/25 pb-2">
              <div className="flex items-center gap-2">
                <img
                  src="/apple-touch-icon.png"
                  alt="Avengers Hockey"
                  className="w-8 h-8 rounded-md border border-sky-300"
                />
                <h3 className="font-pixel text-xs text-white">AÑADIR A INICIO</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-300 hover:text-white bg-[#1E274D] rounded-sm cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="text-xs text-slate-200 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Abre el juego en <strong className="text-white">Safari</strong> en tu iPhone o iPad.
                </li>
                <li>
                  Pulsa el botón <strong className="text-sky-300">Compartir</strong> (cuadrado con flecha hacia arriba).
                </li>
                <li>
                  Toca <strong className="text-amber-300">Añadir a pantalla de inicio</strong> y aparecerá con tu logo oficial de Avengers Hockey.
                </li>
              </ol>
            ) : (
              <ol className="text-xs text-slate-200 space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Abre el menú de tu navegador (<strong className="text-white">⋮</strong> en Chrome/Android o <strong className="text-white">Compartir</strong> en Safari iOS).
                </li>
                <li>
                  Elige <strong className="text-amber-300">Instalar aplicación</strong> o <strong className="text-amber-300">Añadir a pantalla de inicio</strong>.
                </li>
                <li>
                  El icono oficial de <strong className="text-sky-300">Avengers Hockey</strong> aparecerá en tu pantalla y en las pestañas del navegador.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 font-pixel text-[10px] bg-sky-400 hover:bg-sky-300 text-slate-950 border-2 border-white rounded-sm cursor-pointer"
            >
              ENTENDIDO
            </button>
          </div>
        </div>
      )}
    </>
  );
}
