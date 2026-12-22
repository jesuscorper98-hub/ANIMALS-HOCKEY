import {
  Crosshair,
  Flame,
  Shield,
  Zap,
  Snowflake,
  Timer,
  Sparkles,
  Swords,
  Ban,
  Gauge,
  Activity,
  Crown,
} from 'lucide-react';
import type { ModifierCardDef, ModifierCardId } from '../data/modifierCards';

interface ModifierCardViewProps {
  card: ModifierCardDef;
  faceDown?: boolean;
  compact?: boolean;
  dramatic?: boolean;
  selectable?: boolean;
  onClick?: () => void;
}

function CardEmblem({ id, color, size }: { id: ModifierCardId; color: string; size: number }) {
  const props = { size, color, strokeWidth: 2.2 };
  switch (id) {
    case 'penalti':
    case 'penalti_campo':
      return <Crosshair {...props} />;
    case 'expulsion_rival':
      return <Ban {...props} />;
    case 'recarga_rapida':
    case 'tiro_habilidad_ya':
      return <Zap {...props} />;
    case 'sprint_infinito':
    case 'velocidad_luz':
      return <Gauge {...props} />;
    case 'muro_vibranium':
    case 'escudo_total':
    case 'modo_gigante':
      return <Shield {...props} />;
    case 'hielo_cero':
      return <Snowflake {...props} />;
    case 'canon_gamma':
    case 'disco_fantasma':
      return <Flame {...props} />;
    case 'terremoto_hielo':
    case 'presion_total':
      return <Activity {...props} />;
    case 'reloj_congelado':
      return <Timer {...props} />;
    case 'gol_doble_carta':
      return <Crown {...props} />;
    case 'robo_habilidad':
    case 'portero_aturdido':
    case 'telarana_trampa':
      return <Sparkles {...props} />;
    default:
      return <Swords {...props} />;
  }
}

/** Mini pixel-art Avengers Hockey Red-Blue-White shield crest logo */
function MiniAvengersHockeyLogo({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="pixel-art shrink-0 drop-shadow"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="11" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.6" fill="#FFFFFF" />
      <circle cx="12" cy="12" r="5.2" fill="#1D4ED8" />
      {/* Crossed pixel hockey sticks */}
      <path d="M5 17 L16 6 L18 8 L7 19 Z" fill="#FACC15" opacity="0.95" />
      <path d="M19 17 L8 6 L6 8 L17 19 Z" fill="#E2E8F0" opacity="0.95" />
      {/* Pixel "A" center */}
      <path d="M12 7 L15 16 H13 L12.4 14 H11.6 L11 16 H9 L12 7 Z" fill="#FFFFFF" />
    </svg>
  );
}

export function ModifierCardView({
  card,
  faceDown = false,
  compact = false,
  dramatic = false,
  selectable = false,
  onClick,
}: ModifierCardViewProps) {
  if (faceDown) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center rounded-sm border-2 border-white bg-gradient-to-br from-[#B91C1C] via-[#1E3A8A] to-[#0F172A] shadow-xl overflow-hidden select-none ${
          compact ? 'p-2.5 min-h-[150px]' : 'p-4 min-h-[220px]'
        }`}
      >
        <div className="absolute inset-1 border border-white/35 rounded-xs pointer-events-none" />
        <MiniAvengersHockeyLogo size={compact ? 40 : 54} />
        <div className="font-pixel text-[9px] sm:text-[10px] text-white tracking-wider mt-2 text-center">
          AVENGERS HOCKEY
        </div>
        <div className="font-mono text-[8px] text-amber-300 mt-0.5 tracking-widest">
          CARTA SECRETA
        </div>
      </div>
    );
  }

  const Wrapper = selectable ? 'button' : 'div';

  return (
    <Wrapper
      type={selectable ? 'button' : undefined}
      onClick={onClick}
      style={{
        borderColor: card.accentColor,
        boxShadow: dramatic
          ? `0 0 32px ${card.accentColor}99, inset 0 0 22px ${card.accentColor}40`
          : `0 8px 22px rgba(0,0,0,0.55)`,
      }}
      className={`relative flex flex-col justify-between text-left rounded-sm border-2 bg-gradient-to-b from-[#171B36] via-[#0F162D] to-[#090F22] overflow-hidden select-none transition-transform ${
        selectable
          ? 'hover:scale-[1.04] hover:-translate-y-1 hover:border-white active:scale-98 cursor-pointer'
          : ''
      } ${dramatic ? 'animate-card-flip-in' : ''} ${
        compact ? 'p-2 min-h-[155px]' : 'p-3 sm:p-3.5 min-h-[225px]'
      }`}
    >
      {/* Top Avengers Hockey Red-White-Blue Header Strip */}
      <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-red-600 via-white to-blue-600" />

      {/* Foil shimmer overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/8 to-transparent" />

      {/* Header Row: Logo + Brand + Code */}
      <div className="relative z-10 flex items-center justify-between gap-1 pt-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <MiniAvengersHockeyLogo size={compact ? 18 : 22} />
          <div className="min-w-0 leading-none">
            <div
              className={`font-pixel text-white truncate ${
                compact ? 'text-[6px]' : 'text-[7px] sm:text-[8px]'
              }`}
            >
              AVENGERS <span className="text-rose-400">HOCKEY</span>
            </div>
            <div className="font-mono text-[7px] text-sky-300/90 mt-0.5">
              {card.code} · {card.category}
            </div>
          </div>
        </div>

        <span
          style={{
            backgroundColor: `${card.accentColor}2A`,
            borderColor: card.accentColor,
            color: card.secondaryColor,
          }}
          className="px-1.5 py-0.5 border rounded-xs font-mono font-bold text-[8px] shrink-0"
        >
          {card.durationSec > 0 ? `${card.durationSec}s` : 'YA'}
        </span>
      </div>

      {/* Center Emblem Medallion */}
      <div className="relative z-10 flex flex-col items-center justify-center my-2">
        <div
          style={{
            borderColor: card.accentColor,
            background: `radial-gradient(circle, ${card.accentColor}38 0%, rgba(10,16,36,0.92) 72%)`,
          }}
          className={`flex items-center justify-center rounded-full border-2 shadow-inner ${
            compact ? 'w-11 h-11' : 'w-14 h-14 sm:w-16 sm:h-16'
          }`}
        >
          <CardEmblem
            id={card.id}
            color={card.secondaryColor}
            size={compact ? 22 : 30}
          />
        </div>
      </div>

      {/* Card Title & Effect Description */}
      <div className="relative z-10 space-y-1">
        <div
          style={{ color: card.secondaryColor }}
          className={`font-pixel text-center leading-snug ${
            compact ? 'text-[8px]' : 'text-[10px] sm:text-xs'
          }`}
        >
          {card.name}
        </div>
        <p
          className={`text-slate-200/90 text-center leading-snug ${
            compact ? 'text-[8px]' : 'text-[10px] sm:text-[11px]'
          }`}
        >
          {card.description}
        </p>
      </div>

      {/* Bottom Red-White-Blue Trim */}
      <div className="absolute bottom-0 inset-x-0 h-1 bg-gradient-to-r from-blue-600 via-white to-red-600" />
    </Wrapper>
  );
}
