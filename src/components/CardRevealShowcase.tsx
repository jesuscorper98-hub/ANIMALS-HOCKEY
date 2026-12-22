import { ANIMAL_BY_ID } from '../data/animals';
import type { ModifierCardDef, ModifierCardId } from '../data/modifierCards';
import { ModifierCardView } from './ModifierCardView';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface CardRevealShowcaseProps {
  card: ModifierCardDef;
  team: 'player' | 'ai';
  onContinue: () => void;
}

type BeamTheme = 'lightning' | 'repulsor' | 'gamma' | 'shield' | 'web' | 'time' | 'frost' | 'cosmic';

interface HeroShowcaseTheme {
  heroId: string;
  callout: string;
  beamTheme: BeamTheme;
  beamColor1: string;
  beamColor2: string;
}

const CARD_HERO_THEME: Record<ModifierCardId, HeroShowcaseTheme> = {
  penalti: {
    heroId: 'iron-man',
    callout: '¡OBJETIVO FIJADO · PENALTI!',
    beamTheme: 'repulsor',
    beamColor1: '#38BDF8',
    beamColor2: '#FACC15',
  },
  penalti_campo: {
    heroId: 'thor',
    callout: '¡CARGA DEL TRUENO!',
    beamTheme: 'lightning',
    beamColor1: '#38BDF8',
    beamColor2: '#FACC15',
  },
  expulsion_rival: {
    heroId: 'scarlet-witch',
    callout: '¡FUERA DEL HIELO!',
    beamTheme: 'cosmic',
    beamColor1: '#F43F5E',
    beamColor2: '#FDA4AF',
  },
  recarga_rapida: {
    heroId: 'iron-man',
    callout: '¡REACTOR ARC AL 400%!',
    beamTheme: 'repulsor',
    beamColor1: '#38BDF8',
    beamColor2: '#FFFFFF',
  },
  sprint_infinito: {
    heroId: 'captain-marvel',
    callout: '¡TURBO SIN LÍMITES!',
    beamTheme: 'repulsor',
    beamColor1: '#FACC15',
    beamColor2: '#EF4444',
  },
  muro_vibranium: {
    heroId: 'black-panther',
    callout: '¡WAKANDA PROTEGE EL ARCO!',
    beamTheme: 'shield',
    beamColor1: '#A855F7',
    beamColor2: '#E9D5FF',
  },
  hielo_cero: {
    heroId: 'storm',
    callout: '¡TORMENTA BAJO CERO!',
    beamTheme: 'frost',
    beamColor1: '#06B6D4',
    beamColor2: '#ECFEFF',
  },
  canon_gamma: {
    heroId: 'hulk',
    callout: '¡HULK APLASTA EL DISCO!',
    beamTheme: 'gamma',
    beamColor1: '#22C55E',
    beamColor2: '#BBF7D0',
  },
  robo_habilidad: {
    heroId: 'loki',
    callout: '¡TU PODER AHORA ES MÍO!',
    beamTheme: 'cosmic',
    beamColor1: '#EC4899',
    beamColor2: '#4ADE80',
  },
  modo_gigante: {
    heroId: 'ant-man',
    callout: '¡MODO GIGANTE ACTIVADO!',
    beamTheme: 'gamma',
    beamColor1: '#EF4444',
    beamColor2: '#FACC15',
  },
  terremoto_hielo: {
    heroId: 'thor-stormbreaker',
    callout: '¡GOLPE DE STORMBREAKER!',
    beamTheme: 'lightning',
    beamColor1: '#F59E0B',
    beamColor2: '#38BDF8',
  },
  gol_doble_carta: {
    heroId: 'thanos',
    callout: '¡CHASQUIDO · GOLES x2!',
    beamTheme: 'cosmic',
    beamColor1: '#FACC15',
    beamColor2: '#A855F7',
  },
  portero_aturdido: {
    heroId: 'mysterio',
    callout: '¡ILUSIÓN EN LA PORTERÍA!',
    beamTheme: 'cosmic',
    beamColor1: '#10B981',
    beamColor2: '#A7F3D0',
  },
  disco_fantasma: {
    heroId: 'iron-man',
    callout: '¡DISCO CUÁNTICO SUPERSÓNICO!',
    beamTheme: 'repulsor',
    beamColor1: '#6366F1',
    beamColor2: '#38BDF8',
  },
  velocidad_luz: {
    heroId: 'silver-surfer',
    callout: '¡VELOCIDAD CÓSMICA!',
    beamTheme: 'lightning',
    beamColor1: '#38BDF8',
    beamColor2: '#FFFFFF',
  },
  escudo_total: {
    heroId: 'captain-america',
    callout: '¡ESCUDO VENGADOR ARRIBA!',
    beamTheme: 'shield',
    beamColor1: '#2563EB',
    beamColor2: '#EF4444',
  },
  telarana_trampa: {
    heroId: 'spider-man',
    callout: '¡ATRAPADOS EN LA RED!',
    beamTheme: 'web',
    beamColor1: '#F8FAFC',
    beamColor2: '#F43F5E',
  },
  tiro_habilidad_ya: {
    heroId: 'thor',
    callout: '¡VENGADORES, REUNÍOS! ⚡',
    beamTheme: 'lightning',
    beamColor1: '#38BDF8',
    beamColor2: '#FACC15',
  },
  reloj_congelado: {
    heroId: 'doctor-strange',
    callout: '¡EL TIEMPO SE DETIENE!',
    beamTheme: 'time',
    beamColor1: '#22C55E',
    beamColor2: '#FACC15',
  },
  presion_total: {
    heroId: 'wolverine',
    callout: '¡PRESIÓN SIN PIEDAD!',
    beamTheme: 'gamma',
    beamColor1: '#EA580C',
    beamColor2: '#FACC15',
  },
};

function HeroPowerBeamSvg({
  theme,
  color1,
  color2,
}: {
  theme: BeamTheme;
  color1: string;
  color2: string;
}) {
  if (theme === 'lightning') {
    return (
      <svg
        viewBox="0 0 260 110"
        className="w-full h-24 sm:h-28 overflow-visible animate-thor-spark"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cardBoltGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="45%" stopColor={color1} />
            <stop offset="100%" stopColor={color2} />
          </linearGradient>
        </defs>
        <polyline
          points="0,56 38,24 72,62 118,16 156,64 202,26 260,55"
          fill="none"
          stroke={color1}
          strokeWidth="16"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.45"
        />
        <polyline
          points="0,56 38,24 72,62 118,16 156,64 202,26 260,55"
          fill="none"
          stroke="url(#cardBoltGrad)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <polyline
          points="14,72 64,46 104,84 166,42 222,74 260,55"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (theme === 'web') {
    return (
      <svg
        viewBox="0 0 260 110"
        className="w-full h-24 sm:h-28 overflow-visible animate-beam-shoot"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line x1="0" y1="55" x2="260" y2="20" stroke="#F8FAFC" strokeWidth="3.5" />
        <line x1="0" y1="55" x2="260" y2="55" stroke="#FFFFFF" strokeWidth="5" />
        <line x1="0" y1="55" x2="260" y2="90" stroke="#F8FAFC" strokeWidth="3.5" />
        <path d="M70,45 Q84,55 70,65" fill="none" stroke={color2} strokeWidth="2.5" />
        <path d="M135,34 Q154,55 135,76" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
        <path d="M198,24 Q220,55 198,86" fill="none" stroke={color2} strokeWidth="2.5" />
      </svg>
    );
  }

  if (theme === 'time' || theme === 'shield') {
    return (
      <svg
        viewBox="0 0 260 110"
        className="w-full h-24 sm:h-28 overflow-visible animate-beam-shoot"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <ellipse
          cx="125"
          cy="55"
          rx="115"
          ry="28"
          fill="none"
          stroke={color1}
          strokeWidth="6"
          strokeDasharray="14 8"
        />
        <ellipse
          cx="125"
          cy="55"
          rx="85"
          ry="16"
          fill="none"
          stroke={color2}
          strokeWidth="3.5"
        />
        <line x1="0" y1="55" x2="260" y2="55" stroke="#FFFFFF" strokeWidth="5" opacity="0.9" />
      </svg>
    );
  }

  // Repulsor / Gamma / Frost / Cosmic blazing energy beam
  return (
    <svg
      viewBox="0 0 260 110"
      className="w-full h-24 sm:h-28 overflow-visible animate-beam-shoot"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cardBeamGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="35%" stopColor={color1} />
          <stop offset="100%" stopColor={color2} />
        </linearGradient>
      </defs>
      <polygon
        points="0,42 260,18 260,92 0,68"
        fill={color1}
        opacity="0.34"
      />
      <polygon
        points="0,48 260,34 260,76 0,62"
        fill="url(#cardBeamGrad)"
        opacity="0.92"
      />
      <line x1="0" y1="55" x2="260" y2="55" stroke="#FFFFFF" strokeWidth="6" />
    </svg>
  );
}

/**
 * Epic full-screen comic-book card reveal overlay featuring an animated Marvel Avenger
 * (Thor with Mjölnir lightning, Iron Man repulsor beam, Hulk gamma smash, Spider-Man web, etc.)
 * blasting energy straight into the revealed Modifier Card!
 */
export function CardRevealShowcase({
  card,
  team,
  onContinue,
}: CardRevealShowcaseProps) {
  const compact = useIsCompactMobile();
  const theme = CARD_HERO_THEME[card.id];
  const hero = ANIMAL_BY_ID[theme.heroId] ?? ANIMAL_BY_ID['thor'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#030714]/92 backdrop-blur-sm overflow-hidden">
      {/* Spinning radial comic speed-rays behind the showcase */}
      <div
        style={{
          background: `conic-gradient(from 0deg, transparent 0deg, ${theme.beamColor1}38 18deg, transparent 36deg, ${theme.beamColor2}28 75deg, transparent 108deg, ${theme.beamColor1}38 150deg, transparent 195deg, ${theme.beamColor2}28 245deg, transparent 295deg, ${theme.beamColor1}38 335deg, transparent 360deg)`,
        }}
        className="pointer-events-none absolute w-[150vmax] h-[150vmax] animate-spin-rays opacity-85"
      />

      {/* Quick flash impact burst */}
      <div
        style={{ backgroundColor: theme.beamColor1 }}
        className="pointer-events-none absolute inset-0 animate-comic-flash"
      />

      <div className="relative z-10 w-full max-w-2xl flex flex-col items-center">
        {/* Top Who-Activated Ribbon + Hero Callout */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-2.5">
          <div
            className={`px-3.5 py-1 border-2 rounded-xs font-pixel text-[9px] sm:text-xs tracking-wider shadow-xl ${
              team === 'player'
                ? 'bg-emerald-400 border-white text-slate-950'
                : 'bg-rose-600 border-amber-300 text-white'
            }`}
          >
            {team === 'player'
              ? '¡ACTIVAS TU CARTA MODIFICADORA!'
              : '¡LA IA REVELA SU CARTA SECRETA!'}
          </div>
          <div
            style={{ borderColor: theme.beamColor1, color: theme.beamColor2 }}
            className="px-3 py-1 bg-[#0B1228]/95 border-2 rounded-xs font-pixel text-[9px] sm:text-xs shadow-lg"
          >
            {theme.callout}
          </div>
        </div>

        {/* Center Stage: Animated Hero Sprite -> Shooting Energy Beam -> Glowing Modifier Card */}
        <div className="relative w-full flex items-center justify-center gap-0 sm:gap-2">
          {/* Left: Superhero Pixel Sprite firing power! */}
          {hero && (
            <div className="relative z-20 flex flex-col items-center shrink-0 animate-hero-slide-in">
              <div
                style={{
                  borderColor: theme.beamColor1,
                  boxShadow: `0 0 34px ${theme.beamColor1}AA, inset 0 0 22px ${theme.beamColor2}44`,
                }}
                className="relative rounded-sm border-2 bg-gradient-to-b from-[#172145] to-[#080E20] p-2 sm:p-3"
              >
                <PixelAnimalCanvas
                  player={hero}
                  size={compact ? 74 : 112}
                  animate
                  action="celebrate"
                  facing={1}
                />
              </div>
              <div
                style={{ backgroundColor: theme.beamColor1 }}
                className="-mt-2 px-2.5 py-0.5 rounded-xs border border-white font-pixel text-[8px] sm:text-[9px] text-slate-950 shadow-md"
              >
                {hero.name.toUpperCase()}
              </div>
            </div>
          )}

          {/* Middle: Crackling Lightning / Repulsor / Gamma / Web SVG Beam bridging Hero -> Card */}
          <div className="relative z-10 -mx-3 sm:-mx-4 w-20 sm:w-40 shrink-0 pointer-events-none">
            <HeroPowerBeamSvg
              theme={theme.beamTheme}
              color1={theme.beamColor1}
              color2={theme.beamColor2}
            />
          </div>

          {/* Right: Dramatic Flip-In Avengers Hockey Modifier Card */}
          <div className={`relative z-20 shrink-0 ${compact ? 'w-[195px]' : 'w-[260px]'}`}>
            <ModifierCardView card={card} dramatic compact={compact} />
          </div>
        </div>

        {/* Resume Action Button */}
        <button
          type="button"
          onClick={onContinue}
          className="mt-3.5 px-6 py-2.5 font-pixel text-[10px] sm:text-xs bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-110 text-slate-950 border-2 border-white rounded-sm shadow-[0_0_24px_rgba(250,204,21,0.6)] cursor-pointer active:translate-y-0.5"
        >
          ¡ACTIVAR Y SEGUIR!
        </button>
      </div>
    </div>
  );
}
