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

const GAME_LOGO_SRC =
  '/assets/aistudio/7950A517-ECA3-425F-A272-8E16FB0A730C_7412b41e.jpeg';

function CardEmblem({ id, color, size }: { id: ModifierCardId; color: string; size: number }) {
  const props = { size, color, strokeWidth: 2.3 };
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

/** Official pixel-art Avengers Hockey Logo badge */
function MiniAvengersHockeyLogo({ size = 34 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="shrink-0 rounded-sm border-2 border-white bg-[#09111F] overflow-hidden shadow-[0_0_12px_rgba(56,189,248,0.55)]"
    >
      <img
        src={GAME_LOGO_SRC}
        alt="Avengers Hockey"
        draggable={false}
        className="w-full h-full object-cover"
      />
    </div>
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
          compact ? 'p-3 min-h-[168px]' : 'p-5 min-h-[245px]'
        }`}
      >
        <div className="absolute inset-1 border border-white/35 rounded-xs pointer-events-none" />
        <MiniAvengersHockeyLogo size={compact ? 54 : 74} />
        <div className="font-pixel text-[10px] sm:text-xs text-white tracking-wider mt-2.5 text-center">
          AVENGERS HOCKEY
        </div>
        <div className="font-mono text-[9px] text-amber-300 mt-0.5 tracking-widest">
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
          ? `0 0 38px ${card.accentColor}BB, inset 0 0 26px ${card.accentColor}45`
          : `0 10px 26px rgba(0,0,0,0.6), inset 0 0 18px ${card.accentColor}22`,
      }}
      className={`relative flex flex-col justify-between text-left rounded-sm border-2 bg-gradient-to-b from-[#1A2044] via-[#101835] to-[#080E22] overflow-hidden select-none transition-transform ${
        selectable
          ? 'w-full hover:scale-[1.03] hover:-translate-y-1 hover:border-white active:scale-98 cursor-pointer'
          : 'w-full max-w-[270px]'
      } ${dramatic ? 'animate-card-flip-in' : ''} ${
        compact ? 'p-2.5 min-h-[176px]' : 'p-3.5 sm:p-4 min-h-[255px]'
      }`}
    >
      {/* Top Avengers Hockey Red-White-Blue Header Strip */}
      <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-red-600 via-white to-blue-600" />

      {/* Foil shimmer overlay */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent" />

      {/* Header Row: BIG Official Logo + Brand + Duration Pill */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <MiniAvengersHockeyLogo size={compact ? 28 : 38} />
          <div className="min-w-0 leading-tight">
            <div
              className={`font-pixel text-white truncate ${
                compact ? 'text-[7px]' : 'text-[9px] sm:text-[10px]'
              }`}
            >
              AVENGERS <span className="text-rose-400">HOCKEY</span>
            </div>
            <div
              className={`font-mono font-bold text-sky-300 mt-0.5 ${
                compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'
              }`}
            >
              {card.code} · {card.category}
            </div>
          </div>
        </div>

        <span
          style={{
            backgroundColor: `${card.accentColor}38`,
            borderColor: card.accentColor,
            color: card.secondaryColor,
          }}
          className={`border-2 rounded-xs font-pixel shrink-0 ${
            compact ? 'px-1.5 py-0.5 text-[8px]' : 'px-2 py-1 text-[9px] sm:text-[10px]'
          }`}
        >
          {card.durationSec > 0 ? `${card.durationSec}s` : 'YA'}
        </span>
      </div>

      {/* Center Emblem Medallion + Quick-Read Tag */}
      <div className="relative z-10 flex items-center justify-center gap-2.5 my-2">
        <div
          style={{
            borderColor: card.accentColor,
            background: `radial-gradient(circle, ${card.accentColor}48 0%, rgba(10,16,36,0.94) 74%)`,
            boxShadow: `0 0 18px ${card.accentColor}55`,
          }}
          className={`flex items-center justify-center rounded-full border-2 shrink-0 ${
            compact ? 'w-12 h-12' : 'w-16 h-16 sm:w-[70px] sm:h-[70px]'
          }`}
        >
          <CardEmblem
            id={card.id}
            color={card.secondaryColor}
            size={compact ? 24 : 34}
          />
        </div>
      </div>

      {/* Card Title & BIG High-Contrast Fast-Scan Description */}
      <div className="relative z-10 space-y-1.5">
        <div
          style={{ color: card.secondaryColor }}
          className={`font-pixel text-center leading-snug drop-shadow ${
            compact ? 'text-[10px]' : 'text-xs sm:text-sm'
          }`}
        >
          {card.name}
        </div>
        <div className="bg-[#070D1E]/85 border border-white/15 rounded-xs px-2 py-1.5">
          <p
            className={`text-white font-semibold text-center leading-snug ${
              compact ? 'text-[10px]' : 'text-xs sm:text-[13px]'
            }`}
          >
            {card.description}
          </p>
        </div>
      </div>

      {/* Bottom Red-White-Blue Trim */}
      <div className="absolute bottom-0 inset-x-0 h-1.5 bg-gradient-to-r from-blue-600 via-white to-red-600" />
    </Wrapper>
  );
}
