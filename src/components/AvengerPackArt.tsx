import type { CSSProperties } from 'react';

interface AvengerPackArtProps {
  variant?: 'standard' | 'starter';
  size?: 'sm' | 'md' | 'lg';
  phase?: 'idle' | 'entering' | 'shaking' | 'ripping' | 'burst';
  className?: string;
}

/**
 * Red, Blue & White Retro 2D Collectible Booster Pack ("Sobre de Cromos")
 * with a bold pixel-art Avengers Hockey Crest logo in the center.
 */
export function AvengerPackArt({
  variant = 'standard',
  size = 'md',
  phase = 'idle',
  className = '',
}: AvengerPackArtProps) {
  const dims =
    size === 'sm'
      ? { w: 108, h: 150, crest: 52, title: 'text-[7px]', sub: 'text-[6px]' }
      : size === 'lg'
        ? { w: 184, h: 256, crest: 90, title: 'text-[11px]', sub: 'text-[8px]' }
        : { w: 144, h: 200, crest: 70, title: 'text-[9px]', sub: 'text-[7px]' };

  const wrapperAnim =
    phase === 'entering'
      ? 'animate-pack-drop'
      : phase === 'shaking'
        ? 'animate-pack-shake'
        : phase === 'idle'
          ? 'animate-pack-float'
          : '';

  const isStarter = variant === 'starter';
  const crimpBg: CSSProperties = {
    backgroundImage:
      'repeating-linear-gradient(90deg, rgba(255,255,255,0.42) 0px, rgba(255,255,255,0.42) 3px, rgba(15,23,42,0.35) 3px, rgba(15,23,42,0.35) 6px)',
  };

  return (
    <div
      style={{ width: dims.w, height: dims.h }}
      className={`relative select-none ${wrapperAnim} ${className}`}
    >
      {/* Ambient red/blue energy aura behind pack */}
      <div
        className={`absolute -inset-2 rounded-sm blur-md pointer-events-none transition-opacity duration-300 ${
          phase === 'shaking' || phase === 'ripping'
            ? 'opacity-100 bg-gradient-to-tr from-red-500 via-white to-blue-500'
            : 'opacity-55 bg-gradient-to-tr from-red-600/70 via-blue-600/60 to-white/40'
        }`}
      />

      {/* TOP SERRATED FOIL SEAL (rips off during 'ripping' phase!) */}
      <div
        style={crimpBg}
        className={`relative z-20 h-[14%] w-full bg-gradient-to-r from-[#DC2626] via-[#F8FAFC] to-[#1D4ED8] border-x-2 border-t-2 border-white flex items-center justify-center overflow-hidden ${
          phase === 'ripping' ? 'animate-pack-rip-top' : ''
        }`}
      >
        {/* Serrated pixel teeth top edge */}
        <div
          className="absolute top-0 inset-x-0 h-1.5"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #090D1E 0px, #090D1E 4px, transparent 4px, transparent 8px)',
          }}
        />
        <span className="font-pixel text-[6px] tracking-widest text-slate-950 bg-white/90 px-1.5 py-0.5 rounded-[1px] shadow-xs">
          {isStarter ? 'EDICIÓN INICIAL' : 'EDICIÓN PRO 5V5'}
        </span>
      </div>

      {/* MAIN COLLECTIBLE FOIL BODY (Red / Blue / White comic stripes + Center Emblem) */}
      <div className="relative z-10 h-[74%] w-full border-2 border-white overflow-hidden shadow-2xl bg-[#10255E]">
        {/* Vibrant Red-White-Blue Diagonal Comic Panels */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(132deg, #DC2626 0%, #DC2626 36%, #F8FAFC 36%, #F8FAFC 45%, #1D4ED8 45%, #1E3A8A 82%, #F8FAFC 82%, #F8FAFC 88%, #B91C1C 88%, #991B1B 100%)',
          }}
        />

        {/* Subtle pixel halftone grid texture */}
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(#09111F 1.2px, transparent 1.2px)',
            backgroundSize: '6px 6px',
          }}
        />

        {/* Glossy animated foil shimmer */}
        <div className="absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/45 to-transparent animate-foil-shimmer pointer-events-none" />

        {/* Center Crest Emblem (Pixel-Art Shield + Avengers A + Crossed Hockey Sticks) */}
        <div className="relative z-10 h-full w-full flex flex-col items-center justify-between py-2 px-1.5">
          <div className="w-full text-center">
            <span
              className={`inline-block font-pixel ${dims.sub} text-white bg-[#09111F]/90 border border-white/80 px-1.5 py-0.5 tracking-wider shadow-md`}
            >
              {isStarter ? '6 VENGADORES' : 'SOBRE CROMOS'}
            </span>
          </div>

          {/* Iconic Center Shield Logo SVG */}
          <div className="relative flex items-center justify-center">
            <svg
              width={dims.crest}
              height={dims.crest}
              viewBox="0 0 64 64"
              className="drop-shadow-[0_3px_0_rgba(6,9,18,0.95)]"
              style={{ shapeRendering: 'crispEdges' }}
            >
              {/* Crossed Hockey Sticks behind shield */}
              <polygon points="6,10 12,6 54,48 58,44 62,48 54,56 46,48 48,46" fill="#0F172A" />
              <polygon points="8,10 11,8 52,49 54,47 58,48 54,53 49,48" fill="#E2E8F0" />
              <polygon points="58,10 52,6 10,48 6,44 2,48 10,56 18,48 16,46" fill="#0F172A" />
              <polygon points="56,10 53,8 12,49 10,47 6,48 10,53 15,48" fill="#E2E8F0" />

              {/* Outer White Ring + Red/Blue Captain-Avenger Shield */}
              <circle cx="32" cy="32" r="23" fill="#09111F" />
              <circle cx="32" cy="32" r="21" fill="#F8FAFC" />
              <circle cx="32" cy="32" r="18" fill="#DC2626" />
              <circle cx="32" cy="32" r="14" fill="#F8FAFC" />
              <circle cx="32" cy="32" r="11" fill="#1D4ED8" />

              {/* Bold Stylized Avengers "A" with Arrow Crossbar */}
              <polygon
                points="32,14 21,46 27,46 30,37 36,37 38,46 44,46 36,14"
                fill="#09111F"
              />
              <polygon
                points="32,16 23,44 27,44 29.5,36 36.5,36 38.5,44 42.5,44 35,16"
                fill="#FFFFFF"
              />
              {/* Inner A hole */}
              <polygon points="32.5,24 30.5,32 35,32" fill="#1D4ED8" />
              {/* Red-Gold Hockey Arrow Crossbar */}
              <polygon points="27,33 39,33 43,35.5 39,38 27,38" fill="#DC2626" />
              <polygon points="28,34 38,34 40.5,35.5 38,37 28,37" fill="#FACC15" />

              {/* Top specular pixel sparkles */}
              <rect x="20" y="16" width="3" height="3" fill="#FFFFFF" />
              <rect x="42" y="18" width="2" height="2" fill="#BAE6FD" />
            </svg>
          </div>

          <div className="w-full text-center bg-[#09111F]/92 border-y border-white/80 py-0.5 px-1">
            <div className={`font-pixel text-white leading-tight ${dims.title}`}>
              AVENGERS
            </div>
            <div className={`font-pixel text-red-400 leading-tight ${dims.sub}`}>
              HOCKEY
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM SERRATED FOIL SEAL */}
      <div
        style={crimpBg}
        className="relative z-10 h-[12%] w-full bg-gradient-to-r from-[#1D4ED8] via-[#F8FAFC] to-[#DC2626] border-x-2 border-b-2 border-white overflow-hidden"
      >
        <div
          className="absolute bottom-0 inset-x-0 h-1.5"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, #090D1E 0px, #090D1E 4px, transparent 4px, transparent 8px)',
          }}
        />
      </div>
    </div>
  );
}
