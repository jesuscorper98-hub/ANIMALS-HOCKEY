import { ANIMAL_BY_ID } from '../data/animals';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface ThorDoubleGoalsOverlayProps {
  visible: boolean;
}

/**
 * Non-blocking animated announcement for the final 30 seconds of the 2nd half:
 * Thor swings Mjölnir and shoots a crackling electric lightning bolt carrying "GOLES x2"!
 * Uses pointer-events-none and compact top positioning so the live match NEVER stops.
 */
export function ThorDoubleGoalsOverlay({ visible }: ThorDoubleGoalsOverlayProps) {
  const compact = useIsCompactMobile();
  const thorChar = ANIMAL_BY_ID['thor'];

  if (!visible || !thorChar) return null;

  if (compact) {
    return (
      <div className="pointer-events-none fixed top-11 inset-x-0 z-30 flex justify-center px-2">
        <div className="inline-flex items-center gap-1.5 bg-[#08132B]/92 border border-amber-400 rounded-sm px-2.5 py-0.5 shadow-[0_0_16px_rgba(56,189,248,0.8)] animate-thor-banner">
          <PixelAnimalCanvas
            player={thorChar}
            size={24}
            animate
            action="celebrate"
            facing={1}
          />
          <span className="font-pixel text-[9px] text-amber-300 tracking-wider">
            ⚡ GOLES x2 · 30s ⚡
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed top-14 sm:top-16 inset-x-0 z-30 flex justify-center px-3">
      <div className="relative flex items-center gap-0 max-w-2xl w-full justify-center animate-thor-banner">
        {/* Thor Pixel Sprite swinging Mjölnir on the left */}
        <div className="relative z-20 shrink-0 flex items-center justify-center -mr-3 sm:-mr-4">
          <div className="absolute inset-0 rounded-full bg-sky-400/35 blur-md animate-pulse" />
          <div className="relative bg-[#0B142C]/90 border-2 border-sky-300 rounded-sm p-1 shadow-[0_0_24px_rgba(56,189,248,0.85)]">
            <PixelAnimalCanvas
              player={thorChar}
              size={64}
              animate
              action="celebrate"
              facing={1}
            />
          </div>
        </div>

        {/* Crackling Mjölnir Lightning Bolt Banner with "GOLES x2" inside the beam */}
        <div className="relative flex-1 max-w-md overflow-visible">
          {/* Jagged SVG Electric Lightning Bolt Stream */}
          <svg
            viewBox="0 0 420 88"
            className="w-full h-16 sm:h-20 drop-shadow-[0_0_14px_rgba(56,189,248,0.95)]"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="thorBeamGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="18%" stopColor="#38BDF8" />
                <stop offset="55%" stopColor="#0284C7" />
                <stop offset="88%" stopColor="#FACC15" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon
              points="0,34 45,10 110,20 185,6 270,18 355,8 420,44 350,78 265,68 185,82 105,68 42,76 0,54"
              fill="url(#thorBeamGrad)"
              opacity="0.92"
            />
            <polygon
              points="18,38 56,18 118,26 190,15 270,24 348,18 396,44 344,70 266,62 190,73 115,62 55,68 18,50"
              fill="#08132B"
              opacity="0.9"
            />
            <polyline
              points="4,40 42,14 78,30 132,10 176,26 235,8 288,26 346,12 414,42"
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="3.5"
              className="animate-thor-spark"
            />
            <polyline
              points="6,48 52,74 96,56 150,78 205,58 262,76 322,60 404,46"
              fill="none"
              stroke="#FDE047"
              strokeWidth="2.8"
              className="animate-thor-spark"
            />
          </svg>

          {/* GOLES x2 Text INSIDE the lightning bolt */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="font-pixel text-amber-300 tracking-wider drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] text-lg sm:text-2xl">
              ⚡ GOLES x2 ⚡
            </div>
            <div className="font-mono font-bold text-sky-200 tracking-widest uppercase drop-shadow text-[9px] sm:text-[10px]">
              ¡ÚLTIMOS 30 SEGUNDOS · PODER DE THOR!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
