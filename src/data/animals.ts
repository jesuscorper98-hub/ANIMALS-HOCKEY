import type {
  AbilityEffectType,
  AnimalAnatomy,
  AnimalPlayer,
  AnimationStyle,
  LineupSlot,
  Rarity,
} from '../types/game';

export const RARITY_ORDER: Rarity[] = [
  'comun',
  'poco_comun',
  'raro',
  'epico',
  'mitico',
  'legendario',
];

export const RARITY_META: Record<
  Rarity,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgSoft: string;
    border: string;
    text: string;
    aiSkill: number;
    rewardWin: number;
    rewardLoss: number;
    difficultyDesc: string;
  }
> = {
  comun: {
    label: 'Común',
    shortLabel: 'COMÚN',
    color: '#94A3B8',
    bgSoft: 'rgba(148,163,184,0.14)',
    border: '#64748B',
    text: '#CBD5E1',
    aiSkill: 0.48,
    rewardWin: 120,
    rewardLoss: 45,
    difficultyDesc: 'Rival amateur con cartas Comunes',
  },
  poco_comun: {
    label: 'Poco Común',
    shortLabel: 'POCO COMÚN',
    color: '#34D399',
    bgSoft: 'rgba(52,211,153,0.14)',
    border: '#10B981',
    text: '#6EE7B7',
    aiSkill: 0.58,
    rewardWin: 180,
    rewardLoss: 65,
    difficultyDesc: 'Ritmo ágil con cartas Poco Comunes',
  },
  raro: {
    label: 'Raro',
    shortLabel: 'RARO',
    color: '#38BDF8',
    bgSoft: 'rgba(56,189,248,0.15)',
    border: '#0284C7',
    text: '#7DD3FC',
    aiSkill: 0.68,
    rewardWin: 260,
    rewardLoss: 90,
    difficultyDesc: 'Equipo competitivo de cartas Raras',
  },
  epico: {
    label: 'Épico',
    shortLabel: 'ÉPICO',
    color: '#A78BFA',
    bgSoft: 'rgba(167,139,250,0.15)',
    border: '#7C3AED',
    text: '#C4B5FD',
    aiSkill: 0.78,
    rewardWin: 380,
    rewardLoss: 125,
    difficultyDesc: 'Presión alta con estrellas Épicas',
  },
  mitico: {
    label: 'Mítico',
    shortLabel: 'MÍTICO',
    color: '#FB7185',
    bgSoft: 'rgba(251,113,133,0.16)',
    border: '#E11D48',
    text: '#FDA4AF',
    aiSkill: 0.88,
    rewardWin: 540,
    rewardLoss: 170,
    difficultyDesc: 'Élite implacable con bestias Míticas',
  },
  legendario: {
    label: 'Legendario',
    shortLabel: 'LEGENDARIO',
    color: '#FBBF24',
    bgSoft: 'rgba(251,191,36,0.16)',
    border: '#D97706',
    text: '#FDE68A',
    aiSkill: 0.96,
    rewardWin: 800,
    rewardLoss: 240,
    difficultyDesc: 'Desafío supremo contra los 5 Legendarios',
  },
};

type RawAnimalSpec = [
  id: string,
  number: number,
  name: string,
  species: string,
  rarity: Rarity,
  role: AnimalPlayer['role'],
  strength: number,
  speed: number,
  shooting: number,
  abilityName: string,
  abilityDesc: string,
  effectType: AbilityEffectType,
  abilityColor: string,
  animStyle: AnimationStyle,
  greeting: string,
  unlockCost: number,
  anatomy: AnimalAnatomy,
];

const RAW_ANIMALS: RawAnimalSpec[] = [
  // ===================== COMÚN (12) =====================
  [
    'pato-cuak', 4, 'Cuak Patín', 'Pato Ártico', 'comun', 'Extremo', 44, 58, 52,
    'Aleteo Veloz', 'Impulsa su velocidad de patinaje con un batir de alas helado.', 'speed_boost', '#38BDF8',
    'wing_flap', '¡Cuak! ¡Al ataque!', 0,
    { earType: 'none', hornType: 'none', snoutType: 'duck_bill', tailType: 'feathers', hasWings: true, pattern: 'belly', helmetStyle: 'classic', helmetColor: '#0284C7', visorColor: '#BAE6FD', jerseyPrimary: '#0369A1', jerseySecondary: '#E0F2FE', furPrimary: '#F8FAFC', furSecondary: '#CBD5E1', furAccent: '#F59E0B', eyeColor: '#0F172A', stickColor: '#B45309' },
  ],
  [
    'conejo-copo', 7, 'Copo Veloz', 'Conejo Polar', 'comun', 'Delantero', 40, 63, 50,
    'Salto de Nieve', 'Salta ágilmente evadiendo empujones y acelerando al instante.', 'ghost_dribble', '#7DD3FC',
    'hop_cheer', '¡No me atrapas!', 0,
    { earType: 'long_rabbit', hornType: 'none', snoutType: 'muzzle', tailType: 'short', pattern: 'belly', helmetStyle: 'visor', helmetColor: '#38BDF8', visorColor: '#E0F2FE', jerseyPrimary: '#1D4ED8', jerseySecondary: '#93C5FD', furPrimary: '#F1F5F9', furSecondary: '#E2E8F0', furAccent: '#FDA4AF', eyeColor: '#1E293B', stickColor: '#D97706' },
  ],
  [
    'castor-roble', 22, 'Tronco Dique', 'Castor Canadiense', 'comun', 'Portero', 60, 42, 46,
    'Presa de Hielo', 'Levanta un escudo compacto que bloquea disparos y choques.', 'shield', '#60A5FA',
    'tail_whip', '¡Aquí no entra nada!', 0,
    { earType: 'round', hornType: 'none', snoutType: 'muzzle', tailType: 'beaver', pattern: 'belly', helmetStyle: 'cage', helmetColor: '#1E3A8A', visorColor: '#CBD5E1', jerseyPrimary: '#0F766E', jerseySecondary: '#CCFBF1', furPrimary: '#92400E', furSecondary: '#B45309', furAccent: '#FDE68A', eyeColor: '#0F172A', stickColor: '#78350F' },
  ],
  [
    'husky-bruma', 9, 'Bruma Norte', 'Perro Husky', 'comun', 'Centro', 52, 57, 51,
    'Aullido de Trineo', 'Aumenta la moral y velocidad de todo el equipo brevemente.', 'team_aura', '#38BDF8',
    'roar_shake', '¡Listo para correr!', 0,
    { earType: 'pointed', hornType: 'none', snoutType: 'muzzle', tailType: 'bushy', pattern: 'mask', helmetStyle: 'classic', helmetColor: '#0EA5E9', visorColor: '#E0F2FE', jerseyPrimary: '#1E40AF', jerseySecondary: '#DBEAFE', furPrimary: '#64748B', furSecondary: '#F8FAFC', furAccent: '#0EA5E9', eyeColor: '#38BDF8', stickColor: '#92400E' },
  ],
  [
    'zorro-chispa', 11, 'Chispa Roja', 'Zorro Rojo', 'comun', 'Delantero', 43, 60, 56,
    'Finta Astuta', 'Se vuelve resbaladizo con un regate fantasma imparable.', 'ghost_dribble', '#FB923C',
    'ice_moonwalk', '¡Mira el disco!', 0,
    { earType: 'pointed', hornType: 'none', snoutType: 'muzzle', tailType: 'bushy', pattern: 'belly', helmetStyle: 'pro_aero', helmetColor: '#EA580C', visorColor: '#FED7AA', jerseyPrimary: '#0C4A6E', jerseySecondary: '#38BDF8', furPrimary: '#EA580C', furSecondary: '#FFF7ED', furAccent: '#1E293B', eyeColor: '#FACC15', stickColor: '#7C2D12' },
  ],
  [
    'mapache-bandido', 15, 'Roco Antifaz', 'Mapache', 'comun', 'Extremo', 48, 56, 51,
    'Robo Sigiloso', 'Atrae el disco cercano hacia su stick con un imán rápido.', 'puck_magnet', '#94A3B8',
    'puck_juggle', '¡Ese disco es mío!', 0,
    { earType: 'round', hornType: 'none', snoutType: 'muzzle', tailType: 'bushy', pattern: 'mask', helmetStyle: 'classic', helmetColor: '#334155', visorColor: '#94A3B8', jerseyPrimary: '#334155', jerseySecondary: '#38BDF8', furPrimary: '#94A3B8', furSecondary: '#E2E8F0', furAccent: '#0F172A', eyeColor: '#F8FAFC', stickColor: '#64748B' },
  ],
  [
    'ardilla-nuez', 18, 'Piñón Turbo', 'Ardilla Boreal', 'comun', 'Extremo', 39, 64, 49,
    'Bellota Eléctrica', 'Aceleración explosiva durante 3.5 segundos sobre la pista.', 'speed_boost', '#FBBF24',
    'tail_bounce', '¡A toda máquina!', 0,
    { earType: 'tufted', hornType: 'none', snoutType: 'muzzle', tailType: 'bushy', pattern: 'belly', helmetStyle: 'visor', helmetColor: '#0284C7', visorColor: '#FDE68A', jerseyPrimary: '#1D4ED8', jerseySecondary: '#FDE047', furPrimary: '#B45309', furSecondary: '#FDE68A', furAccent: '#78350F', eyeColor: '#0F172A', stickColor: '#A16207' },
  ],
  [
    'gato-escarcha', 14, 'Mishi Hielo', 'Gato Siamés', 'comun', 'Centro', 42, 59, 55,
    'Zarpa Precisa', 'Lanza un disparo elevado con arco limpio sobre defensas.', 'high_lob', '#67E8F9',
    'one_skate_balance', '¡Pura elegancia!', 0,
    { earType: 'cat', hornType: 'none', snoutType: 'muzzle', tailType: 'cat', pattern: 'mask', helmetStyle: 'visor', helmetColor: '#0891B2', visorColor: '#CFFAFE', jerseyPrimary: '#155E75', jerseySecondary: '#A5F3FC', furPrimary: '#F1F5F9', furSecondary: '#64748B', furAccent: '#334155', eyeColor: '#38BDF8', stickColor: '#0EA5E9' },
  ],
  [
    'cabra-pico', 26, 'Cumbre Cabra', 'Cabra Montesa', 'comun', 'Defensa', 58, 49, 45,
    'Testarazo Alpino', 'Empujón frontal con cuernos que despeja a los atacantes.', 'titan_push', '#93C5FD',
    'horn_charge', '¡Paso libre!', 0,
    { earType: 'pointed', hornType: 'ram', snoutType: 'muzzle', tailType: 'short', pattern: 'belly', helmetStyle: 'classic', helmetColor: '#475569', visorColor: '#E2E8F0', jerseyPrimary: '#1E293B', jerseySecondary: '#7DD3FC', furPrimary: '#E2E8F0', furSecondary: '#CBD5E1', furAccent: '#64748B', eyeColor: '#F59E0B', stickColor: '#94A3B8' },
  ],
  [
    'oveja-lana', 30, 'Nube Glacial', 'Oveja Nevada', 'comun', 'Defensa', 55, 45, 48,
    'Colchón Polar', 'Rebota cargas enemigas con su escudo mullido de nieve.', 'shield', '#E0F2FE',
    'hop_cheer', '¡Beee-ien jugado!', 0,
    { earType: 'floppy', hornType: 'none', snoutType: 'muzzle', tailType: 'short', pattern: 'none', helmetStyle: 'cage', helmetColor: '#0369A1', visorColor: '#E0F2FE', jerseyPrimary: '#0284C7', jerseySecondary: '#FFFFFF', furPrimary: '#FFFFFF', furSecondary: '#E2E8F0', furAccent: '#334155', eyeColor: '#0F172A', stickColor: '#B45309' },
  ],
  [
    'pollo-crestado', 12, 'Pío Slap', 'Gallo Invernal', 'comun', 'Delantero', 41, 57, 57,
    'Picotazo Seco', 'Disparo seco y rápido que sorprende al portero rival.', 'power_shot', '#F87171',
    'wing_flap', '¡Quiquiriquí gol!', 120,
    { earType: 'none', hornType: 'crest', snoutType: 'beak_short', tailType: 'feathers', hasWings: true, pattern: 'belly', helmetStyle: 'classic', helmetColor: '#DC2626', visorColor: '#FECACA', jerseyPrimary: '#1E3A8A', jerseySecondary: '#F87171', furPrimary: '#F8FAFC', furSecondary: '#E2E8F0', furAccent: '#EF4444', eyeColor: '#0F172A', stickColor: '#D97706' },
  ],
  [
    'cerdo-hielo', 33, 'Oink Tanque', 'Cerdito Ártico', 'comun', 'Defensa', 59, 44, 49,
    'Carga Rodante', 'Embestida pesada que empuja rivales lejos del área.', 'titan_push', '#F472B6',
    'chest_beat', '¡Nadie me mueve!', 120,
    { earType: 'floppy', hornType: 'none', snoutType: 'snout_pig', tailType: 'short', pattern: 'none', helmetStyle: 'classic', helmetColor: '#0284C7', visorColor: '#BAE6FD', jerseyPrimary: '#0F172A', jerseySecondary: '#F472B6', furPrimary: '#FBCFE8', furSecondary: '#F9A8D4', furAccent: '#EC4899', eyeColor: '#0F172A', stickColor: '#92400E' },
  ],

  // ===================== POCO COMÚN (10) =====================
  [
    'pinguino-desliz', 10, 'Pingu Slide', 'Pingüino Emperador', 'poco_comun', 'Centro', 54, 65, 59,
    'Deslizamiento Ventral', 'Se desliza a máxima velocidad dejando estela helada.', 'speed_boost', '#38BDF8',
    'slide_pose', '¡Al agua hielo!', 180,
    { earType: 'none', hornType: 'none', snoutType: 'beak_short', tailType: 'short', hasWings: true, pattern: 'belly', helmetStyle: 'visor', helmetColor: '#0284C7', visorColor: '#7DD3FC', jerseyPrimary: '#0F172A', jerseySecondary: '#38BDF8', furPrimary: '#0F172A', furSecondary: '#F8FAFC', furAccent: '#F59E0B', eyeColor: '#38BDF8', stickColor: '#0EA5E9' },
  ],
  [
    'foca-rebote', 1, 'Foki Muralla', 'Foca Ártica', 'poco_comun', 'Portero', 66, 52, 54,
    'Aplauso Sónico', 'Onda frontal que detiene el avance y protege su portería.', 'shield', '#67E8F9',
    'chest_beat', '¡Portería cerrada!', 180,
    { earType: 'none', hornType: 'none', snoutType: 'muzzle', tailType: 'fin', pattern: 'spots', helmetStyle: 'cage', helmetColor: '#0E7490', visorColor: '#A5F3FC', jerseyPrimary: '#0891B2', jerseySecondary: '#ECFEFF', furPrimary: '#CBD5E1', furSecondary: '#F1F5F9', furAccent: '#475569', eyeColor: '#0F172A', stickColor: '#0284C7' },
  ],
  [
    'nutria-remolino', 16, 'Lutri Giro', 'Nutria de Río', 'poco_comun', 'Extremo', 53, 66, 60,
    'Torbellino Fluvial', 'Gira velozmente barriendo el disco a su alrededor.', 'whirlwind', '#2DD4BF',
    'stick_spin', '¡A girar!', 180,
    { earType: 'round', hornType: 'none', snoutType: 'muzzle', tailType: 'reptile', pattern: 'belly', helmetStyle: 'pro_aero', helmetColor: '#0F766E', visorColor: '#99F6E4', jerseyPrimary: '#115E59', jerseySecondary: '#5EEAD4', furPrimary: '#78350F', furSecondary: '#D6D3D1', furAccent: '#451A03', eyeColor: '#0F172A', stickColor: '#0D9488' },
  ],
  [
    'lobo-gris', 19, 'Colmillo Gris', 'Lobo Gris', 'poco_comun', 'Delantero', 60, 63, 62,
    'Mordida de Hielo', 'Tiro raso potente que atraviesa el área con fuerza.', 'power_shot', '#93C5FD',
    'roar_shake', '¡La manada manda!', 200,
    { earType: 'pointed', hornType: 'none', snoutType: 'fangs', tailType: 'bushy', pattern: 'mask', helmetStyle: 'visor', helmetColor: '#334155', visorColor: '#BAE6FD', jerseyPrimary: '#1E293B', jerseySecondary: '#60A5FA', furPrimary: '#94A3B8', furSecondary: '#E2E8F0', furAccent: '#334155', eyeColor: '#FACC15', stickColor: '#64748B' },
  ],
  [
    'ciervo-boreal', 21, 'Asta Boreal', 'Ciervo Caribú', 'poco_comun', 'Centro', 58, 67, 57,
    'Galope de Tundra', 'Impulso sostenido que supera líneas defensivas.', 'speed_boost', '#34D399',
    'horn_charge', '¡Veloz como el viento!', 200,
    { earType: 'pointed', hornType: 'antlers', snoutType: 'muzzle', tailType: 'short', pattern: 'belly', helmetStyle: 'classic', helmetColor: '#047857', visorColor: '#A7F3D0', jerseyPrimary: '#065F46', jerseySecondary: '#6EE7B7', furPrimary: '#A16207', furSecondary: '#FEF3C7', furAccent: '#78350F', eyeColor: '#0F172A', stickColor: '#92400E' },
  ],
  [
    'buho-nival', 27, 'Ulises Nival', 'Búho Nival', 'poco_comun', 'Centro', 50, 61, 68,
    'Vuelo Silencioso', 'Lanza un globo tele-dirigido que cae directo a la escuadra.', 'high_lob', '#E0F2FE',
    'wing_flap', '¡Lo vi venir!', 200,
    { earType: 'tufted', hornType: 'none', snoutType: 'beak_hook', tailType: 'feathers', hasWings: true, pattern: 'spots', helmetStyle: 'visor', helmetColor: '#1E3A8A', visorColor: '#E0F2FE', jerseyPrimary: '#172554', jerseySecondary: '#BAE6FD', furPrimary: '#F8FAFC', furSecondary: '#CBD5E1', furAccent: '#FACC15', eyeColor: '#FACC15', stickColor: '#38BDF8' },
  ],
  [
    'tejon-garra', 44, 'Tejo Férreo', 'Tejón Invernal', 'poco_comun', 'Defensa', 68, 54, 53,
    'Barrido de Garra', 'Empuje sólido que desplaza a cualquier delantero.', 'titan_push', '#A3E635',
    'chest_beat', '¡No pasarás!', 200,
    { earType: 'round', hornType: 'none', snoutType: 'fangs', tailType: 'short', pattern: 'mask', helmetStyle: 'cage', helmetColor: '#1E293B', visorColor: '#CBD5E1', jerseyPrimary: '#0F172A', jerseySecondary: '#A3E635', furPrimary: '#334155', furSecondary: '#F8FAFC', furAccent: '#0F172A', eyeColor: '#F8FAFC', stickColor: '#475569' },
  ],
  [
    'coyote-viento', 23, 'Aullón Rayo', 'Coyote de Pradera', 'poco_comun', 'Extremo', 53, 68, 60,
    'Caza del Disco', 'Atrae el disco suelto y acelera en la contra.', 'puck_magnet', '#FBBF24',
    'ice_moonwalk', '¡A la contra!', 220,
    { earType: 'pointed', hornType: 'none', snoutType: 'muzzle', tailType: 'bushy', pattern: 'belly', helmetStyle: 'pro_aero', helmetColor: '#0369A1', visorColor: '#FDE68A', jerseyPrimary: '#0C4A6E', jerseySecondary: '#FBBF24', furPrimary: '#CA8A04', furSecondary: '#FEF3C7', furAccent: '#713F12', eyeColor: '#FACC15', stickColor: '#A16207' },
  ],
  [
    'lince-hielo', 17, 'Zarpazo Lince', 'Lince Boreal', 'poco_comun', 'Delantero', 55, 65, 65,
    'Espejismo Felino', 'Regate veloz que vuelve intocable al lince por instantes.', 'ghost_dribble', '#34D399',
    'backflip_hop', '¡Me ves, ya no me ves!', 220,
    { earType: 'tufted', hornType: 'none', snoutType: 'fangs', tailType: 'short', pattern: 'spots', helmetStyle: 'visor', helmetColor: '#059669', visorColor: '#A7F3D0', jerseyPrimary: '#064E3B', jerseySecondary: '#34D399', furPrimary: '#D6D3D1', furSecondary: '#F5F5F4', furAccent: '#57534E', eyeColor: '#34D399', stickColor: '#10B981' },
  ],
  [
    'canguro-salto', 29, 'Boing Patada', 'Canguro Alpino', 'poco_comun', 'Delantero', 63, 62, 58,
    'Patada Glacial', 'Disparo potente acompañado de un salto imponente.', 'power_shot', '#FB923C',
    'hop_cheer', '¡Salto y gol!', 220,
    { earType: 'long_rabbit', hornType: 'none', snoutType: 'muzzle', tailType: 'reptile', pattern: 'belly', helmetStyle: 'classic', helmetColor: '#B45309', visorColor: '#FDE68A', jerseyPrimary: '#1E3A8A', jerseySecondary: '#FBBF24', furPrimary: '#C2410C', furSecondary: '#FED7AA', furAccent: '#7C2D12', eyeColor: '#0F172A', stickColor: '#B45309' },
  ],

  // ===================== RARO (9) =====================
  [
    'oso-pardo', 55, 'Bruno Grizzly', 'Oso Pardo', 'raro', 'Defensa', 78, 56, 65,
    'Abrazo de Oso', 'Onda de empuje masivo que despeja a rivales alrededor.', 'titan_push', '#F59E0B',
    'chest_beat', '¡Fuerza bruta!', 320,
    { earType: 'round', hornType: 'none', snoutType: 'fangs', tailType: 'short', pattern: 'belly', helmetStyle: 'cage', helmetColor: '#1E3A8A', visorColor: '#BAE6FD', jerseyPrimary: '#1E3A8A', jerseySecondary: '#F59E0B', furPrimary: '#78350F', furSecondary: '#B45309', furAccent: '#451A03', eyeColor: '#FACC15', stickColor: '#92400E' },
  ],
  [
    'aguila-real', 8, 'Cielo Dorado', 'Águila Real', 'raro', 'Extremo', 61, 76, 72,
    'Picado Aéreo', 'Tiro elevado ultrarrápido que cae imparable en la red.', 'high_lob', '#38BDF8',
    'wing_flap', '¡Desde las alturas!', 320,
    { earType: 'none', hornType: 'crest', snoutType: 'beak_hook', tailType: 'feathers', hasWings: true, pattern: 'none', helmetStyle: 'pro_aero', helmetColor: '#0284C7', visorColor: '#FDE047', jerseyPrimary: '#0C4A6E', jerseySecondary: '#FACC15', furPrimary: '#78350F', furSecondary: '#F8FAFC', furAccent: '#FACC15', eyeColor: '#FACC15', stickColor: '#0EA5E9' },
  ],
  [
    'toro-bravo', 66, 'Toro Ventisca', 'Toro Bravo', 'raro', 'Defensa', 79, 63, 62,
    'Estampida Helada', 'Embiste con escudo frontal arrollando todo a su paso.', 'titan_push', '#EF4444',
    'horn_charge', '¡Abran paso!', 340,
    { earType: 'pointed', hornType: 'bull', snoutType: 'muzzle', tailType: 'cat', pattern: 'none', helmetStyle: 'viking', helmetColor: '#991B1B', visorColor: '#FCA5A5', jerseyPrimary: '#7F1D1D', jerseySecondary: '#E2E8F0', furPrimary: '#1E293B', furSecondary: '#475569', furAccent: '#F8FAFC', eyeColor: '#EF4444', stickColor: '#DC2626' },
  ],
  [
    'jabali-colmillo', 42, 'Colmillo Duro', 'Jabalí Salvaje', 'raro', 'Defensa', 76, 62, 63,
    'Tajo de Colmillo', 'Desvía rivales y recupera el disco en seco.', 'whirlwind', '#FB923C',
    'horn_charge', '¡Choque frontal!', 340,
    { earType: 'pointed', hornType: 'none', snoutType: 'tusks', tailType: 'short', pattern: 'stripes', helmetStyle: 'viking', helmetColor: '#334155', visorColor: '#CBD5E1', jerseyPrimary: '#1E293B', jerseySecondary: '#FB923C', furPrimary: '#57534E', furSecondary: '#A8A29E', furAccent: '#F8FAFC', eyeColor: '#F59E0B', stickColor: '#78350F' },
  ],
  [
    'pantera-sombra', 13, 'Sombra Azul', 'Pantera Negra', 'raro', 'Delantero', 63, 78, 72,
    'Paso Fantasma', 'Velocidad oscura e inmunidad breve a entradas enemigas.', 'ghost_dribble', '#6366F1',
    'shadow_dash', '¡Invisible en el hielo!', 360,
    { earType: 'cat', hornType: 'none', snoutType: 'fangs', tailType: 'cat', pattern: 'none', helmetStyle: 'pro_aero', helmetColor: '#1E1B4B', visorColor: '#818CF8', jerseyPrimary: '#0F172A', jerseySecondary: '#818CF8', furPrimary: '#0F172A', furSecondary: '#334155', furAccent: '#38BDF8', eyeColor: '#38BDF8', stickColor: '#6366F1' },
  ],
  [
    'cocodrilo-glaciar', 50, 'Croco Escama', 'Cocodrilo Glacial', 'raro', 'Portero', 77, 57, 67,
    'Mandíbula de Acero', 'Escudo blindado que atrapa discos con magnetismo.', 'shield', '#10B981',
    'tail_whip', '¡Trampa cerrada!', 360,
    { earType: 'none', hornType: 'crest', snoutType: 'reptile', tailType: 'reptile', pattern: 'stripes', helmetStyle: 'cage', helmetColor: '#065F46', visorColor: '#6EE7B7', jerseyPrimary: '#064E3B', jerseySecondary: '#34D399', furPrimary: '#15803D', furSecondary: '#86EFAC', furAccent: '#FACC15', eyeColor: '#FACC15', stickColor: '#059669' },
  ],
  [
    'carnero-glaciar', 38, 'Ariete Nieve', 'Carnero Alpino', 'raro', 'Centro', 75, 66, 64,
    'Choque Sísmico', 'Congela brevemente a los rivales cercanos tras impactar.', 'freeze_wave', '#38BDF8',
    'horn_charge', '¡Tiembla la pista!', 360,
    { earType: 'pointed', hornType: 'ram', snoutType: 'muzzle', tailType: 'short', pattern: 'belly', helmetStyle: 'viking', helmetColor: '#0369A1', visorColor: '#BAE6FD', jerseyPrimary: '#075985', jerseySecondary: '#E0F2FE', furPrimary: '#CBD5E1', furSecondary: '#F8FAFC', furAccent: '#94A3B8', eyeColor: '#38BDF8', stickColor: '#0284C7' },
  ],
  [
    'halcon-rayo', 5, 'Halcón Turbo', 'Halcón Peregrino', 'raro', 'Extremo', 58, 80, 71,
    'Ráfaga Supersónica', 'Sprint extremo con control perfecto del disco.', 'speed_boost', '#0EA5E9',
    'wing_flap', '¡Velocidad terminal!', 380,
    { earType: 'none', hornType: 'none', snoutType: 'beak_hook', tailType: 'feathers', hasWings: true, pattern: 'mask', helmetStyle: 'pro_aero', helmetColor: '#0284C7', visorColor: '#38BDF8', jerseyPrimary: '#0F172A', jerseySecondary: '#38BDF8', furPrimary: '#475569', furSecondary: '#F1F5F9', furAccent: '#F59E0B', eyeColor: '#38BDF8', stickColor: '#38BDF8' },
  ],
  [
    'morsa-bloque', 77, 'Morsa Muro', 'Morsa Ártica', 'raro', 'Portero', 81, 52, 64,
    'Muro de Colmillos', 'Escudo monumental de hielo que rebota disparos.', 'shield', '#67E8F9',
    'chest_beat', '¡Ni un hueco!', 380,
    { earType: 'none', hornType: 'none', snoutType: 'tusks', tailType: 'fin', pattern: 'belly', helmetStyle: 'cage', helmetColor: '#0E7490', visorColor: '#CFFAFE', jerseyPrimary: '#164E63', jerseySecondary: '#67E8F9', furPrimary: '#78716C', furSecondary: '#D6D3D1', furAccent: '#F8FAFC', eyeColor: '#0F172A', stickColor: '#0891B2' },
  ],

  // ===================== ÉPICO (8) =====================
  [
    'tigre-siberiano', 91, 'Kahn Siberiano', 'Tigre Siberiano', 'epico', 'Delantero', 76, 81, 82,
    'Cañón Rayado', 'Disparo explosivo con estela azul que dobla las redes.', 'power_shot', '#A78BFA',
    'roar_shake', '¡Ruge la nieve!', 550,
    { earType: 'round', hornType: 'none', snoutType: 'fangs', tailType: 'cat', pattern: 'stripes', helmetStyle: 'pro_aero', helmetColor: '#4C1D95', visorColor: '#DDD6FE', jerseyPrimary: '#2E1065', jerseySecondary: '#A78BFA', furPrimary: '#F8FAFC', furSecondary: '#E2E8F0', furAccent: '#0F172A', eyeColor: '#38BDF8', stickColor: '#7C3AED' },
  ],
  [
    'oso-polar-ice', 88, 'Boreas Polar', 'Oso Polar', 'epico', 'Defensa', 86, 70, 76,
    'Onda Congelante', 'Libera un anillo helado que ralentiza a todos los rivales cercanos.', 'freeze_wave', '#38BDF8',
    'frost_pulse', '¡Congelados!', 550,
    { earType: 'round', hornType: 'none', snoutType: 'fangs', tailType: 'short', pattern: 'none', helmetStyle: 'viking', helmetColor: '#0284C7', visorColor: '#E0F2FE', jerseyPrimary: '#0369A1', jerseySecondary: '#FFFFFF', furPrimary: '#F8FAFC', furSecondary: '#BAE6FD', furAccent: '#0EA5E9', eyeColor: '#0EA5E9', stickColor: '#38BDF8' },
  ],
  [
    'rinoceronte-acero', 95, 'Rino Blindado', 'Rinoceronte', 'epico', 'Defensa', 89, 69, 72,
    'Embestida Titánica', 'Carga imparable con escudo que manda volando rivales.', 'titan_push', '#C084FC',
    'horn_charge', '¡Demolición total!', 580,
    { earType: 'pointed', hornType: 'rhino', snoutType: 'muzzle', tailType: 'short', pattern: 'none', helmetStyle: 'cage', helmetColor: '#334155', visorColor: '#C4B5FD', jerseyPrimary: '#1E293B', jerseySecondary: '#A78BFA', furPrimary: '#64748B', furSecondary: '#94A3B8', furAccent: '#E2E8F0', eyeColor: '#A78BFA', stickColor: '#6D28D9' },
  ],
  [
    'gorila-plateado', 80, 'Kong Escarcha', 'Gorila Plateado', 'epico', 'Centro', 87, 72, 76,
    'Golpe de Pecho', 'Impulsa a todos sus compañeros con aura de fuerza y tiro.', 'team_aura', '#A78BFA',
    'chest_beat', '¡Pista mía!', 580,
    { earType: 'round', hornType: 'none', snoutType: 'fangs', tailType: 'none', pattern: 'belly', helmetStyle: 'viking', helmetColor: '#312E81', visorColor: '#C7D2FE', jerseyPrimary: '#1E1B4B', jerseySecondary: '#A5B4FC', furPrimary: '#334155', furSecondary: '#CBD5E1', furAccent: '#0F172A', eyeColor: '#F59E0B', stickColor: '#4F46E5' },
  ],
  [
    'tiburon-blanco', 62, 'Aleta Cortante', 'Tiburón Blanco', 'epico', 'Delantero', 78, 80, 81,
    'Frenesí Glacial', 'Acelera y dispara un cañonazo con efecto cortante.', 'power_shot', '#38BDF8',
    'slide_pose', '¡Tiburón en pista!', 600,
    { earType: 'fin', hornType: 'crest', snoutType: 'shark', tailType: 'fin', pattern: 'belly', helmetStyle: 'pro_aero', helmetColor: '#0369A1', visorColor: '#7DD3FC', jerseyPrimary: '#0C4A6E', jerseySecondary: '#E0F2FE', furPrimary: '#64748B', furSecondary: '#F8FAFC', furAccent: '#0284C7', eyeColor: '#0F172A', stickColor: '#0EA5E9' },
  ],
  [
    'bisonte-artico', 72, 'Trueno Bisonte', 'Bisonte Ártico', 'epico', 'Portero', 88, 67, 74,
    'Barrera Ártica', 'Escudo irrompible de larga duración frente a su arco.', 'shield', '#818CF8',
    'horn_charge', '¡Muro viviente!', 600,
    { earType: 'pointed', hornType: 'bull', snoutType: 'muzzle', tailType: 'short', hasMane: true, pattern: 'none', helmetStyle: 'cage', helmetColor: '#3730A3', visorColor: '#C7D2FE', jerseyPrimary: '#1E1B4B', jerseySecondary: '#818CF8', furPrimary: '#451A03', furSecondary: '#78350F', furAccent: '#E2E8F0', eyeColor: '#38BDF8', stickColor: '#4338CA' },
  ],
  [
    'guepardo-destello', 3, 'Flash Manchas', 'Guepardo', 'epico', 'Extremo', 66, 89, 79,
    'Velocidad Luz', 'Sprint supersónico con giro instantáneo sobre hielo.', 'speed_boost', '#FACC15',
    'shadow_dash', '¡Parpadeaste y gol!', 620,
    { earType: 'round', hornType: 'none', snoutType: 'muzzle', tailType: 'cat', pattern: 'spots', helmetStyle: 'pro_aero', helmetColor: '#1E3A8A', visorColor: '#FEF08A', jerseyPrimary: '#172554', jerseySecondary: '#FACC15', furPrimary: '#EAB308', furSecondary: '#FEF9C3', furAccent: '#1E293B', eyeColor: '#0F172A', stickColor: '#F59E0B' },
  ],
  [
    'orca-marina', 84, 'Orca Tsunami', 'Orca', 'epico', 'Centro', 82, 77, 78,
    'Remolino Abisal', 'Crea un vórtice que atrae el disco y desplaza rivales.', 'whirlwind', '#38BDF8',
    'puck_juggle', '¡Ola polar!', 620,
    { earType: 'fin', hornType: 'none', snoutType: 'shark', tailType: 'fin', pattern: 'mask', helmetStyle: 'visor', helmetColor: '#0F172A', visorColor: '#38BDF8', jerseyPrimary: '#020617', jerseySecondary: '#38BDF8', furPrimary: '#0F172A', furSecondary: '#F8FAFC', furAccent: '#38BDF8', eyeColor: '#38BDF8', stickColor: '#0284C7' },
  ],

  // ===================== MÍTICO (6) =====================
  [
    'mamut-lanudo', 98, 'Tundra Mamut', 'Mamut Lanudo', 'mitico', 'Defensa', 94, 74, 83,
    'Avalancha Ancestral', 'Embestida colosal que congela y empuja toda una zona.', 'titan_push', '#FB7185',
    'horn_charge', '¡Era de Hielo!', 900,
    { earType: 'floppy', hornType: 'none', snoutType: 'trunk', tailType: 'short', hasMane: true, pattern: 'none', helmetStyle: 'viking', helmetColor: '#881337', visorColor: '#FECDD3', jerseyPrimary: '#4C0519', jerseySecondary: '#FB7185', furPrimary: '#7C2D12', furSecondary: '#B45309', furAccent: '#FEF3C7', eyeColor: '#38BDF8', stickColor: '#F43F5E' },
  ],
  [
    'leon-dorado', 90, 'Rex Melena', 'León Polar', 'mitico', 'Delantero', 86, 84, 90,
    'Rugido Real', 'Potencia a todo el equipo y dispara con fuerza brutal.', 'team_aura', '#F59E0B',
    'roar_shake', '¡El rey del hielo!', 920,
    { earType: 'round', hornType: 'crown', snoutType: 'fangs', tailType: 'cat', hasMane: true, pattern: 'none', helmetStyle: 'royal', helmetColor: '#B45309', visorColor: '#FDE68A', jerseyPrimary: '#7F1D1D', jerseySecondary: '#FBBF24', furPrimary: '#F59E0B', furSecondary: '#FEF3C7', furAccent: '#B45309', eyeColor: '#38BDF8', stickColor: '#F59E0B' },
  ],
  [
    'narval-real', 79, 'Lanza Narval', 'Narval Ártico', 'mitico', 'Centro', 81, 87, 88,
    'Lanza Magnética', 'Imán de largo alcance que roba el disco y perfora defensas.', 'puck_magnet', '#38BDF8',
    'stick_spin', '¡Directo al blanco!', 940,
    { earType: 'fin', hornType: 'narwhal', snoutType: 'muzzle', tailType: 'fin', pattern: 'spots', helmetStyle: 'royal', helmetColor: '#0369A1', visorColor: '#BAE6FD', jerseyPrimary: '#082F49', jerseySecondary: '#38BDF8', furPrimary: '#7DD3FC', furSecondary: '#F0F9FF', furAccent: '#FDE047', eyeColor: '#0F172A', stickColor: '#38BDF8' },
  ],
  [
    'fenix-helado', 96, 'Cryo Fénix', 'Fénix Helado', 'mitico', 'Extremo', 78, 92, 91,
    'Cometa de Escarcha', 'Lanza un disparo elevado incendiario de hielo imparable.', 'high_lob', '#FB7185',
    'wing_flap', '¡Renazco en el gol!', 960,
    { earType: 'none', hornType: 'crest', snoutType: 'beak_hook', tailType: 'feathers', hasWings: true, pattern: 'none', helmetStyle: 'royal', helmetColor: '#BE123C', visorColor: '#7DD3FC', jerseyPrimary: '#881337', jerseySecondary: '#38BDF8', furPrimary: '#38BDF8', furSecondary: '#E0F2FE', furAccent: '#FB7185', eyeColor: '#FEF08A', stickColor: '#FB7185' },
  ],
  [
    'lobo-fenrir', 97, 'Fenrir Alfa', 'Lobo Fenrir', 'mitico', 'Delantero', 88, 89, 86,
    'Cacería Espectral', 'Desaparece en una estela helada cruzando rivales sin freno.', 'ghost_dribble', '#F43F5E',
    'shadow_dash', '¡Noche eterna!', 980,
    { earType: 'pointed', hornType: 'none', snoutType: 'fangs', tailType: 'bushy', hasMane: true, pattern: 'scar', helmetStyle: 'viking', helmetColor: '#4C0519', visorColor: '#FDA4AF', jerseyPrimary: '#1E1B4B', jerseySecondary: '#F43F5E', furPrimary: '#E2E8F0', furSecondary: '#94A3B8', furAccent: '#F43F5E', eyeColor: '#F43F5E', stickColor: '#E11D48' },
  ],
  [
    'grifo-glacial', 86, 'Grifo Tormenta', 'Grifo Glacial', 'mitico', 'Centro', 84, 88, 87,
    'Ciclón Polar', 'Vórtice de plumas y hielo que descoloca a todo rival cercano.', 'whirlwind', '#38BDF8',
    'backflip_hop', '¡Tormenta en pista!', 1000,
    { earType: 'pointed', hornType: 'crest', snoutType: 'beak_hook', tailType: 'cat', hasWings: true, pattern: 'none', helmetStyle: 'royal', helmetColor: '#1D4ED8', visorColor: '#93C5FD', jerseyPrimary: '#0F172A', jerseySecondary: '#FB7185', furPrimary: '#E0F2FE', furSecondary: '#F59E0B', furAccent: '#38BDF8', eyeColor: '#F59E0B', stickColor: '#38BDF8' },
  ],

  // ===================== LEGENDARIO (5) =====================
  [
    'dragon-hielo', 99, 'Frost Wyrm', 'Dragón de Hielo', 'legendario', 'Delantero', 93, 94, 98,
    'Aliento Meteoro', 'Tiro meteoro ultrasónico que congela el aire a su paso.', 'power_shot', '#FBBF24',
    'crown_glow', '¡Arde el hielo!', 1500,
    { earType: 'pointed', hornType: 'dragon', snoutType: 'reptile', tailType: 'dragon', hasWings: true, pattern: 'stripes', helmetStyle: 'royal', helmetColor: '#0284C7', visorColor: '#FDE047', jerseyPrimary: '#0C4A6E', jerseySecondary: '#FBBF24', furPrimary: '#38BDF8', furSecondary: '#E0F2FE', furAccent: '#FBBF24', eyeColor: '#FDE047', stickColor: '#FBBF24' },
  ],
  [
    'yeti-supremo', 100, 'Yeti Glaciar', 'Yeti Supremo', 'legendario', 'Defensa', 99, 86, 91,
    'Cataclismo Ártico', 'Onda glaciar masiva que congela rivales y blinda su zona.', 'freeze_wave', '#38BDF8',
    'frost_pulse', '¡Rey de la cumbre!', 1500,
    { earType: 'pointed', hornType: 'bull', snoutType: 'fangs', tailType: 'none', hasMane: true, pattern: 'none', helmetStyle: 'viking', helmetColor: '#D97706', visorColor: '#BAE6FD', jerseyPrimary: '#1E293B', jerseySecondary: '#38BDF8', furPrimary: '#F8FAFC', furSecondary: '#BAE6FD', furAccent: '#0284C7', eyeColor: '#38BDF8', stickColor: '#38BDF8' },
  ],
  [
    'kraken-artico', 89, 'Kraken Abismo', 'Kraken Ártico', 'legendario', 'Portero', 96, 88, 92,
    'Fortaleza Abisal', 'Escudo supremo + atracción de disco alrededor del área.', 'shield', '#FBBF24',
    'tail_whip', '¡Nadie anota aquí!', 1500,
    { earType: 'fin', hornType: 'crown', snoutType: 'beak_short', tailType: 'tentacles', pattern: 'spots', helmetStyle: 'royal', helmetColor: '#0F766E', visorColor: '#FDE68A', jerseyPrimary: '#042F2E', jerseySecondary: '#FBBF24', furPrimary: '#0D9488', furSecondary: '#5EEAD4', furAccent: '#FBBF24', eyeColor: '#FDE047', stickColor: '#F59E0B' },
  ],
  [
    'aguila-relampago', 1, 'Zeus Alado', 'Águila Relámpago', 'legendario', 'Extremo', 87, 99, 95,
    'Destello Boreal', 'Velocidad casi instantánea dejando rayos eléctricos en la pista.', 'speed_boost', '#FDE047',
    'wing_flap', '¡Más rápido que el rayo!', 1500,
    { earType: 'none', hornType: 'crown', snoutType: 'beak_hook', tailType: 'feathers', hasWings: true, pattern: 'none', helmetStyle: 'pro_aero', helmetColor: '#CA8A04', visorColor: '#FEF08A', jerseyPrimary: '#1E1B4B', jerseySecondary: '#FDE047', furPrimary: '#F8FAFC', furSecondary: '#BAE6FD', furAccent: '#FACC15', eyeColor: '#FDE047', stickColor: '#FACC15' },
  ],
  [
    'rey-oso-emperador', 70, 'Emperador Polar', 'Oso Emperador', 'legendario', 'Centro', 96, 91, 96,
    'Corona de Campeón', 'Aura legendaria que potencia disparo, velocidad y fuerza de todo el equipo.', 'team_aura', '#FBBF24',
    'crown_glow', '¡Por la corona!', 1500,
    { earType: 'round', hornType: 'crown', snoutType: 'fangs', tailType: 'short', hasMane: true, pattern: 'scar', helmetStyle: 'royal', helmetColor: '#B45309', visorColor: '#FEF08A', jerseyPrimary: '#0F172A', jerseySecondary: '#FBBF24', furPrimary: '#F8FAFC', furSecondary: '#E0F2FE', furAccent: '#F59E0B', eyeColor: '#FBBF24', stickColor: '#FBBF24' },
  ],
];

export const ANIMALS: AnimalPlayer[] = RAW_ANIMALS.map(
  ([
    id,
    number,
    name,
    species,
    rarity,
    role,
    strength,
    speed,
    shooting,
    abilityName,
    abilityDesc,
    effectType,
    abilityColor,
    animStyle,
    greeting,
    unlockCost,
    anatomy,
  ], idx) => ({
    id,
    number,
    name,
    species,
    rarity,
    role,
    stats: { strength, speed, shooting },
    ability: {
      name: abilityName,
      description: abilityDesc,
      effectType,
      color: abilityColor,
      durationMs: rarity === 'legendario' ? 5500 : rarity === 'mitico' ? 5000 : rarity === 'epico' ? 4500 : 4000,
      powerMult:
        rarity === 'legendario'
          ? 1.55
          : rarity === 'mitico'
            ? 1.45
            : rarity === 'epico'
              ? 1.38
              : rarity === 'raro'
                ? 1.3
                : rarity === 'poco_comun'
                  ? 1.24
                  : 1.18,
    },
    animation: {
      style: animStyle,
      speed: 0.9 + (idx % 5) * 0.12,
      greeting,
    },
    unlockCost,
    anatomy,
  }),
);

export const ANIMAL_BY_ID: Record<string, AnimalPlayer> = Object.fromEntries(
  ANIMALS.map((a) => [a.id, a]),
);

// Starter 10 unlocked players (the first 10 common animals, free)
export const INITIAL_UNLOCKED_IDS: string[] = ANIMALS.slice(0, 10).map((a) => a.id);

export const DEFAULT_LINEUP: LineupSlot[] = [
  { playerId: 'castor-roble', x: 0.14, y: 0.5 }, // Portero
  { playerId: 'cabra-pico', x: 0.34, y: 0.28 }, // Defensa superior
  { playerId: 'husky-bruma', x: 0.54, y: 0.52 }, // Centro
  { playerId: 'pato-cuak', x: 0.72, y: 0.24 }, // Extremo superior
  { playerId: 'conejo-copo', x: 0.76, y: 0.74 }, // Delantero inferior
];

export function getPlayersByRarity(rarity: Rarity): AnimalPlayer[] {
  return ANIMALS.filter((a) => a.rarity === rarity);
}

/**
 * Picks 5 REAL players from the collection matching the exact selected rarity difficulty.
 * Guarantees balanced formation positions without ever inventing fake characters.
 */
export function pickAiTeamForDifficulty(difficulty: Rarity): AnimalPlayer[] {
  const pool = [...getPlayersByRarity(difficulty)];
  // Shuffle deterministically-ish with Math.random so each match feels fresh
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, 5);
  // Sort so a goalie/highest-strength defender anchors the back
  picked.sort((a, b) => {
    const aGoalie = a.role === 'Portero' ? 2 : a.role === 'Defensa' ? 1 : 0;
    const bGoalie = b.role === 'Portero' ? 2 : b.role === 'Defensa' ? 1 : 0;
    if (bGoalie !== aGoalie) return bGoalie - aGoalie;
    return b.stats.strength - a.stats.strength;
  });
  return picked;
}
