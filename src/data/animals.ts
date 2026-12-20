import type {
  AbilityEffectType,
  Alignment,
  AnimationStyle,
  HeroCostume,
  LineupSlot,
  MarvelCharacter,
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
    rewardWin: 130,
    rewardLoss: 50,
    difficultyDesc: 'Escuadrón inicial con agentes Comunes',
  },
  poco_comun: {
    label: 'Poco Común',
    shortLabel: 'POCO COMÚN',
    color: '#34D399',
    bgSoft: 'rgba(52,211,153,0.14)',
    border: '#10B981',
    text: '#6EE7B7',
    aiSkill: 0.58,
    rewardWin: 195,
    rewardLoss: 75,
    difficultyDesc: 'Vigilantes y villanos Poco Comunes',
  },
  raro: {
    label: 'Raro',
    shortLabel: 'RARO',
    color: '#38BDF8',
    bgSoft: 'rgba(56,189,248,0.15)',
    border: '#0284C7',
    text: '#7DD3FC',
    aiSkill: 0.68,
    rewardWin: 280,
    rewardLoss: 100,
    difficultyDesc: 'Héroes icónicos y rivales Raros',
  },
  epico: {
    label: 'Épico',
    shortLabel: 'ÉPICO',
    color: '#A78BFA',
    bgSoft: 'rgba(167,139,250,0.15)',
    border: '#7C3AED',
    text: '#C4B5FD',
    aiSkill: 0.78,
    rewardWin: 400,
    rewardLoss: 140,
    difficultyDesc: 'Vengadores élite y amenazas Épicas',
  },
  mitico: {
    label: 'Mítico',
    shortLabel: 'MÍTICO',
    color: '#FB7185',
    bgSoft: 'rgba(251,113,133,0.16)',
    border: '#E11D48',
    text: '#FDA4AF',
    aiSkill: 0.88,
    rewardWin: 580,
    rewardLoss: 190,
    difficultyDesc: 'Dioses, hechiceros y seres Míticos',
  },
  legendario: {
    label: 'Legendario',
    shortLabel: 'LEGENDARIO',
    color: '#FBBF24',
    bgSoft: 'rgba(251,191,36,0.16)',
    border: '#D97706',
    text: '#FDE68A',
    aiSkill: 0.96,
    rewardWin: 850,
    rewardLoss: 260,
    difficultyDesc: 'Amenazas cósmicas y Leyendas Marvel',
  },
};

type RawHeroSpec = [
  id: string,
  number: number,
  name: string,
  alias: string,
  alignment: Alignment,
  rarity: Rarity,
  role: MarvelCharacter['role'],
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
  costume: HeroCostume,
];

const RAW_CHARACTERS: RawHeroSpec[] = [
  // ===================== COMÚN (12) =====================
  [
    'hawkeye', 12, 'Hawkeye', 'Clint Barton', 'heroe', 'comun', 'Delantero', 45, 58, 66,
    'Flecha Certera', 'Disparo milimétrico con potencia adicional hacia la escuadra.', 'power_shot', '#A78BFA',
    'stick_spin', '¡Nunca fallo un tiro!', 0,
    { headStyle: 'human_hero', chestEmblem: 'avengers_v', skinColor: '#F2C19E', hairColor: '#7C4A26', suitPrimary: '#3B0764', suitSecondary: '#1E1B4B', suitAccent: '#C084FC', pantsColor: '#0F172A', eyeColor: '#38BDF8', stickColor: '#7E22CE' },
  ],
  [
    'black-widow', 7, 'Black Widow', 'Natasha Romanoff', 'heroe', 'comun', 'Extremo', 47, 64, 57,
    'Aguijón Eléctrico', 'Acelera velozmente y esquiva cargas con agilidad letal.', 'ghost_dribble', '#F87171',
    'ice_moonwalk', '¡A la pista, agente!', 0,
    { headStyle: 'human_long_hair', chestEmblem: 'none', skinColor: '#F6C7A8', hairColor: '#B91C1C', suitPrimary: '#111827', suitSecondary: '#1F2937', suitAccent: '#EF4444', pantsColor: '#0B1120', eyeColor: '#10B981', stickColor: '#DC2626' },
  ],
  [
    'falcon', 21, 'Falcon', 'Sam Wilson', 'heroe', 'comun', 'Extremo', 50, 65, 53,
    'Alas Redwing', 'Despliega sus alas mecánicas para un sprint supersónico.', 'speed_boost', '#EF4444',
    'wing_flap', '¡A tu izquierda!', 0,
    { headStyle: 'falcon_goggles', chestEmblem: 'avengers_v', skinColor: '#7C4A2B', hairColor: '#111827', suitPrimary: '#DC2626', suitSecondary: '#F8FAFC', suitAccent: '#94A3B8', pantsColor: '#1E293B', eyeColor: '#EF4444', stickColor: '#CBD5E1', hasWings: true, wingColor: '#94A3B8' },
  ],
  [
    'winter-soldier', 19, 'Winter Soldier', 'Bucky Barnes', 'heroe', 'comun', 'Defensa', 62, 56, 54,
    'Golpe Biónico', 'Empujón de brazo metálico que desplaza rivales del área.', 'titan_push', '#94A3B8',
    'chest_beat', '¡Nadie pasa por aquí!', 0,
    { headStyle: 'bucky_mask', chestEmblem: 'none', skinColor: '#EAC0A2', hairColor: '#292524', suitPrimary: '#1E293B', suitSecondary: '#334155', suitAccent: '#EF4444', pantsColor: '#0F172A', eyeColor: '#60A5FA', stickColor: '#64748B', hasMetalArm: true },
  ],
  [
    'ant-man', 4, 'Ant-Man', 'Scott Lang', 'heroe', 'comun', 'Centro', 46, 62, 56,
    'Salto Cuántico', 'Se vuelve escurridizo cambiando de tamaño para regatear.', 'ghost_dribble', '#EF4444',
    'hop_cheer', '¡Pequeño pero matón!', 0,
    { headStyle: 'antman_helm', chestEmblem: 'avengers_v', skinColor: '#F2C19E', hairColor: '#78350F', suitPrimary: '#B91C1C', suitSecondary: '#111827', suitAccent: '#CBD5E1', pantsColor: '#1E293B', eyeColor: '#EF4444', stickColor: '#DC2626' },
  ],
  [
    'wasp', 8, 'Wasp', 'Hope van Dyne', 'heroe', 'comun', 'Extremo', 43, 66, 55,
    'Ráfaga Avispa', 'Vuela raso elevando el disco sobre las defensas.', 'high_lob', '#FBBF24',
    'wing_flap', '¡Zumbando al gol!', 0,
    { headStyle: 'antman_helm', chestEmblem: 'avengers_v', skinColor: '#F2C19E', hairColor: '#1F2937', suitPrimary: '#1E293B', suitSecondary: '#EAB308', suitAccent: '#38BDF8', pantsColor: '#0F172A', eyeColor: '#FACC15', stickColor: '#EAB308', hasWings: true, wingColor: '#FDE047' },
  ],
  [
    'star-lord', 17, 'Star-Lord', 'Peter Quill', 'heroe', 'comun', 'Centro', 49, 60, 60,
    'Bláster Elemental', 'Disparo elemental helado que ralentiza rivales cercanos.', 'freeze_wave', '#38BDF8',
    'ice_moonwalk', '¡Pon la música!', 0,
    { headStyle: 'starlord_helm', chestEmblem: 'none', skinColor: '#F2C19E', hairColor: '#92400E', suitPrimary: '#7F1D1D', suitSecondary: '#450A0A', suitAccent: '#CBD5E1', pantsColor: '#1E293B', eyeColor: '#EF4444', stickColor: '#991B1B' },
  ],
  [
    'rocket', 25, 'Rocket', 'Guardián #89P13', 'heroe', 'comun', 'Delantero', 42, 63, 64,
    'Cañón Hadron', 'Disparo explosivo sobredimensionado directo al arco.', 'power_shot', '#FB923C',
    'puck_juggle', '¡Boom! ¡Anota eso!', 0,
    { headStyle: 'rocket_head', chestEmblem: 'none', skinColor: '#78350F', hairColor: '#57534E', suitPrimary: '#EA580C', suitSecondary: '#1E3A8A', suitAccent: '#FACC15', pantsColor: '#1E293B', eyeColor: '#F59E0B', stickColor: '#EA580C' },
  ],
  [
    'crossbones', 44, 'Crossbones', 'Brock Rumlow', 'villano', 'comun', 'Defensa', 64, 48, 52,
    'Guantelete Hidráulico', 'Embestida brutal que aparta a los atacantes rivales.', 'titan_push', '#94A3B8',
    'chest_beat', '¡Prepárate al choque!', 0,
    { headStyle: 'skull_mask', chestEmblem: 'punisher_skull', skinColor: '#D6A88A', hairColor: '#111827', suitPrimary: '#18181B', suitSecondary: '#3F3F46', suitAccent: '#F8FAFC', pantsColor: '#09090B', eyeColor: '#EF4444', stickColor: '#52525B' },
  ],
  [
    'shocker', 31, 'Shocker', 'Herman Schultz', 'villano', 'comun', 'Centro', 56, 54, 58,
    'Onda Sísmica', 'Pulso vibratorio que empuja y desarma rivales.', 'whirlwind', '#FACC15',
    'roar_shake', '¡Siente la vibración!', 0,
    { headStyle: 'shocker_mask', chestEmblem: 'none', skinColor: '#EAB308', hairColor: '#78350F', suitPrimary: '#CA8A04', suitSecondary: '#78350F', suitAccent: '#FEF08A', pantsColor: '#713F12', eyeColor: '#FFFFFF', stickColor: '#D97706' },
  ],
  [
    'vulture', 29, 'Vulture', 'Adrian Toomes', 'villano', 'comun', 'Extremo', 53, 62, 53,
    'Picado Rapaz', 'Vuelo rasante con imán rápido para robar el disco.', 'puck_magnet', '#4ADE80',
    'wing_flap', '¡El cielo es mío!', 0,
    { headStyle: 'vulture_visor', chestEmblem: 'none', skinColor: '#CBD5E1', hairColor: '#94A3B8', suitPrimary: '#166534', suitSecondary: '#3F3F46', suitAccent: '#4ADE80', pantsColor: '#18181B', eyeColor: '#4ADE80', stickColor: '#22C55E', hasWings: true, wingColor: '#22C55E' },
  ],
  [
    'taskmaster', 50, 'Taskmaster', 'Tony Masters', 'villano', 'comun', 'Portero', 61, 56, 55,
    'Reflejo Fotográfico', 'Escudo táctico capaz de bloquear cualquier remate.', 'shield', '#FB923C',
    'stick_spin', '¡Ya copié tu jugada!', 0,
    { headStyle: 'skull_mask', chestEmblem: 'avengers_v', skinColor: '#F8FAFC', hairColor: '#F8FAFC', suitPrimary: '#1D4ED8', suitSecondary: '#F8FAFC', suitAccent: '#F97316', pantsColor: '#1E3A8A', eyeColor: '#F97316', stickColor: '#F97316', capeColor: '#F8FAFC', hasShieldBack: true },
  ],

  // ===================== POCO COMÚN (11) =====================
  [
    'war-machine', 2, 'War Machine', 'James Rhodes', 'heroe', 'poco_comun', 'Defensa', 69, 55, 65,
    'Batería Pesada', 'Disparo blindado de gran calibre con efecto demoledor.', 'power_shot', '#EF4444',
    'chest_beat', '¡Boom! ¿Buscabas esto?', 180,
    { headStyle: 'iron_man', chestEmblem: 'arc_reactor', skinColor: '#64748B', hairColor: '#1E293B', suitPrimary: '#334155', suitSecondary: '#94A3B8', suitAccent: '#EF4444', pantsColor: '#1E293B', eyeColor: '#EF4444', stickColor: '#64748B' },
  ],
  [
    'daredevil', 14, 'Daredevil', 'Matt Murdock', 'heroe', 'poco_comun', 'Centro', 57, 67, 62,
    'Sentido Radar', 'Atrae y anticipa el disco suelto al instante.', 'puck_magnet', '#EF4444',
    'backflip_hop', '¡Sin miedo en el hielo!', 180,
    { headStyle: 'daredevil_mask', chestEmblem: 'dd_logo', skinColor: '#F2C19E', hairColor: '#991B1B', suitPrimary: '#991B1B', suitSecondary: '#450A0A', suitAccent: '#EF4444', pantsColor: '#7F1D1D', eyeColor: '#EF4444', stickColor: '#B91C1C' },
  ],
  [
    'punisher', 33, 'Punisher', 'Frank Castle', 'heroe', 'poco_comun', 'Defensa', 68, 56, 66,
    'Barrido Táctico', 'Escudo implacable y despeje contundente en defensa.', 'shield', '#E2E8F0',
    'roar_shake', '¡Justicia en pista!', 180,
    { headStyle: 'human_hero', chestEmblem: 'punisher_skull', skinColor: '#EAC0A2', hairColor: '#0F172A', suitPrimary: '#0F172A', suitSecondary: '#1E293B', suitAccent: '#F8FAFC', pantsColor: '#09090B', eyeColor: '#94A3B8', stickColor: '#334155' },
  ],
  [
    'luke-cage', 55, 'Luke Cage', 'Power Man', 'heroe', 'poco_comun', 'Portero', 74, 52, 56,
    'Piel Irrompible', 'Escudo invulnerable frente a disparos y entradas.', 'shield', '#FACC15',
    'chest_beat', '¡Dulce Navidad!', 180,
    { headStyle: 'human_hero', chestEmblem: 'none', skinColor: '#6B3E26', hairColor: '#1F1612', suitPrimary: '#EAB308', suitSecondary: '#1E293B', suitAccent: '#CBD5E1', pantsColor: '#1E3A8A', eyeColor: '#1E293B', stickColor: '#CA8A04' },
  ],
  [
    'iron-fist', 15, 'Iron Fist', 'Danny Rand', 'heroe', 'poco_comun', 'Delantero', 60, 66, 64,
    'Puño de Chi', 'Concentra energía dorada en un remate fulminante.', 'power_shot', '#FDE047',
    'one_skate_balance', '¡El poder de K’un-Lun!', 200,
    { headStyle: 'iron_fist_mask', chestEmblem: 'iron_fist_dragon', skinColor: '#F2C19E', hairColor: '#FACC15', suitPrimary: '#15803D', suitSecondary: '#FACC15', suitAccent: '#FEF08A', pantsColor: '#14532D', eyeColor: '#FDE047', stickColor: '#FACC15', auraStyle: 'fire', auraColor: '#FDE047' },
  ],
  [
    'gamora', 18, 'Gamora', 'Guerrera Zen-Whoberi', 'heroe', 'poco_comun', 'Extremo', 61, 68, 63,
    'Filo Galáctico', 'Regate veloz e intocable por la banda.', 'ghost_dribble', '#34D399',
    'stick_spin', '¡La más letal!', 200,
    { headStyle: 'human_long_hair', chestEmblem: 'none', skinColor: '#22C55E', hairColor: '#86198F', suitPrimary: '#1E293B', suitSecondary: '#334155', suitAccent: '#C026D3', pantsColor: '#0F172A', eyeColor: '#FACC15', stickColor: '#A855F7' },
  ],
  [
    'drax', 52, 'Drax', 'El Destructor', 'heroe', 'poco_comun', 'Defensa', 73, 55, 58,
    'Impacto Destructor', 'Embestida que hace retroceder a toda la delantera rival.', 'titan_push', '#EF4444',
    'roar_shake', '¡Nada pasa sobre mí!', 200,
    { headStyle: 'human_hero', chestEmblem: 'drax_tattoos', skinColor: '#64748B', hairColor: '#64748B', suitPrimary: '#64748B', suitSecondary: '#DC2626', suitAccent: '#EF4444', pantsColor: '#1E293B', eyeColor: '#F8FAFC', stickColor: '#DC2626', bulky: true },
  ],
  [
    'groot', 40, 'Groot', 'Guardián Floral', 'heroe', 'poco_comun', 'Portero', 72, 51, 60,
    'Escudo de Raíces', 'Levanta una barrera viva frente a la portería.', 'shield', '#4ADE80',
    'hop_cheer', '¡Yo soy Groot!', 220,
    { headStyle: 'groot_head', chestEmblem: 'none', skinColor: '#78350F', hairColor: '#22C55E', suitPrimary: '#78350F', suitSecondary: '#57534E', suitAccent: '#4ADE80', pantsColor: '#451A03', eyeColor: '#0F172A', stickColor: '#92400E', bulky: true },
  ],
  [
    'rhino', 66, 'Rhino', 'Aleksei Sytsevich', 'villano', 'poco_comun', 'Defensa', 76, 54, 55,
    'Estampida Rino', 'Carga imparable que despeja la pista a su paso.', 'titan_push', '#94A3B8',
    'horn_charge', '¡Aplastaré el hielo!', 220,
    { headStyle: 'rhino_helm', chestEmblem: 'none', skinColor: '#94A3B8', hairColor: '#64748B', suitPrimary: '#64748B', suitSecondary: '#475569', suitAccent: '#E2E8F0', pantsColor: '#334155', eyeColor: '#F8FAFC', stickColor: '#475569', bulky: true },
  ],
  [
    'electro', 23, 'Electro', 'Max Dillon', 'villano', 'poco_comun', 'Extremo', 54, 70, 65,
    'Alto Voltaje', 'Sprint eléctrico con rayos que aceleran su patinaje.', 'speed_boost', '#FDE047',
    'frost_pulse', '¡Pura electricidad!', 220,
    { headStyle: 'electro_star', chestEmblem: 'none', skinColor: '#F2C19E', hairColor: '#FACC15', suitPrimary: '#15803D', suitSecondary: '#FACC15', suitAccent: '#38BDF8', pantsColor: '#14532D', eyeColor: '#38BDF8', stickColor: '#FACC15', auraStyle: 'lightning', auraColor: '#FDE047' },
  ],
  [
    'sandman', 48, 'Sandman', 'Flint Marko', 'villano', 'poco_comun', 'Portero', 71, 53, 61,
    'Tormenta de Arena', 'Torbellino que barre rivales y recupera el disco.', 'whirlwind', '#F59E0B',
    'chest_beat', '¡Muro de arena!', 220,
    { headStyle: 'human_hero', chestEmblem: 'sand_stripes', skinColor: '#E6BE8A', hairColor: '#92400E', suitPrimary: '#16A34A', suitSecondary: '#14532D', suitAccent: '#FDE68A', pantsColor: '#92400E', eyeColor: '#0F172A', stickColor: '#D97706', bulky: true },
  ],

  // ===================== RARO (11) =====================
  [
    'spider-man', 10, 'Spider-Man', 'Peter Parker', 'heroe', 'raro', 'Delantero', 64, 79, 75,
    'Red Arácnida', 'Atrae el disco con telaraña y acelera al arco.', 'puck_magnet', '#EF4444',
    'backflip_hop', '¡Tu amigo y vecino!', 320,
    { headStyle: 'spider_mask', chestEmblem: 'spider_logo', skinColor: '#DC2626', hairColor: '#DC2626', suitPrimary: '#DC2626', suitSecondary: '#1D4ED8', suitAccent: '#09111F', pantsColor: '#1E40AF', eyeColor: '#FFFFFF', stickColor: '#EF4444', auraStyle: 'web', auraColor: '#E2E8F0' },
  ],
  [
    'miles-morales', 13, 'Miles Morales', 'Spider-Man Brooklyn', 'heroe', 'raro', 'Extremo', 62, 81, 74,
    'Camuflaje Bioeléctrico', 'Se vuelve invisible a entradas con descarga bioeléctrica.', 'ghost_dribble', '#F43F5E',
    'shadow_dash', '¡Qué pasa, peligro!', 340,
    { headStyle: 'spider_mask', chestEmblem: 'spider_logo', skinColor: '#0F172A', hairColor: '#0F172A', suitPrimary: '#0F172A', suitSecondary: '#DC2626', suitAccent: '#EF4444', pantsColor: '#09090B', eyeColor: '#FFFFFF', stickColor: '#DC2626', auraStyle: 'lightning', auraColor: '#38BDF8' },
  ],
  [
    'captain-america', 1, 'Captain America', 'Steve Rogers', 'heroe', 'raro', 'Centro', 76, 72, 73,
    'Escudo Vibranium', 'Escudo irrompible que inspira y potencia al equipo.', 'team_aura', '#38BDF8',
    'chest_beat', '¡Vengadores, reuníos!', 340,
    { headStyle: 'cap_helm', chestEmblem: 'cap_star', skinColor: '#F2C19E', hairColor: '#D97706', suitPrimary: '#1D4ED8', suitSecondary: '#F8FAFC', suitAccent: '#DC2626', pantsColor: '#1E3A8A', eyeColor: '#38BDF8', stickColor: '#2563EB', hasShieldBack: true },
  ],
  [
    'black-panther', 9, 'Black Panther', 'T’Challa', 'heroe', 'raro', 'Extremo', 73, 82, 72,
    'Pulso Cinético', 'Libera energía vibranium púrpura desplazando rivales.', 'whirlwind', '#A855F7',
    'shadow_dash', '¡Wakanda por siempre!', 360,
    { headStyle: 'panther_mask', chestEmblem: 'panther_necklace', skinColor: '#111827', hairColor: '#111827', suitPrimary: '#0F172A', suitSecondary: '#1E293B', suitAccent: '#A855F7', pantsColor: '#09090B', eyeColor: '#C084FC', stickColor: '#9333EA', hasClaws: true },
  ],
  [
    'wolverine', 5, 'Wolverine', 'Logan', 'heroe', 'raro', 'Delantero', 78, 74, 71,
    'Furia Adamantium', 'Embestida feroz que arrolla a cualquier defensor.', 'titan_push', '#FACC15',
    'roar_shake', '¡Soy el mejor en esto!', 360,
    { headStyle: 'wolverine_mask', chestEmblem: 'x_belt', skinColor: '#F2C19E', hairColor: '#0F172A', suitPrimary: '#EAB308', suitSecondary: '#1D4ED8', suitAccent: '#0F172A', pantsColor: '#1E40AF', eyeColor: '#FFFFFF', stickColor: '#CBD5E1', hasClaws: true },
  ],
  [
    'cyclops', 6, 'Cyclops', 'Scott Summers', 'heroe', 'raro', 'Delantero', 64, 70, 82,
    'Rayo Óptico', 'Disparo láser rectilíneo con potencia máxima.', 'power_shot', '#EF4444',
    'stick_spin', '¡A mis órdenes, X-Men!', 340,
    { headStyle: 'cyclops_visor', chestEmblem: 'x_belt', skinColor: '#F2C19E', hairColor: '#78350F', suitPrimary: '#1D4ED8', suitSecondary: '#FACC15', suitAccent: '#EF4444', pantsColor: '#1E3A8A', eyeColor: '#EF4444', stickColor: '#DC2626' },
  ],
  [
    'storm', 20, 'Storm', 'Ororo Munroe', 'heroe', 'raro', 'Centro', 63, 76, 76,
    'Ventisca Ártica', 'Congela y ralentiza a todos los rivales alrededor.', 'freeze_wave', '#7DD3FC',
    'frost_pulse', '¡Que caiga la tormenta!', 360,
    { headStyle: 'human_long_hair', chestEmblem: 'none', skinColor: '#6B3E26', hairColor: '#F8FAFC', suitPrimary: '#111827', suitSecondary: '#FACC15', suitAccent: '#38BDF8', pantsColor: '#09090B', eyeColor: '#E0F2FE', stickColor: '#38BDF8', capeColor: '#1E293B', auraStyle: 'lightning', auraColor: '#7DD3FC' },
  ],
  [
    'green-goblin', 39, 'Green Goblin', 'Norman Osborn', 'villano', 'raro', 'Extremo', 68, 76, 74,
    'Bomba Calabaza', 'Globo explosivo que supera por alto al portero.', 'high_lob', '#FB923C',
    'hop_cheer', '¡Ja ja ja! ¡A jugar!', 360,
    { headStyle: 'goblin_hood', chestEmblem: 'none', skinColor: '#22C55E', hairColor: '#7E22CE', suitPrimary: '#7E22CE', suitSecondary: '#15803D', suitAccent: '#F97316', pantsColor: '#581C87', eyeColor: '#FACC15', stickColor: '#F97316' },
  ],
  [
    'doc-ock', 88, 'Doctor Octopus', 'Otto Octavius', 'villano', 'raro', 'Portero', 77, 65, 73,
    'Brazos Tentáculo', 'Atrapa el disco a distancia con sus brazos metálicos.', 'puck_magnet', '#4ADE80',
    'tail_whip', '¡El poder del sol!', 380,
    { headStyle: 'doc_ock_goggles', chestEmblem: 'none', skinColor: '#F2C19E', hairColor: '#451A03', suitPrimary: '#15803D', suitSecondary: '#EAB308', suitAccent: '#94A3B8', pantsColor: '#14532D', eyeColor: '#FACC15', stickColor: '#64748B', hasDocOckArms: true },
  ],
  [
    'mysterio', 61, 'Mysterio', 'Quentin Beck', 'villano', 'raro', 'Centro', 60, 73, 77,
    'Ilusión Esmeralda', 'Desaparece entre niebla confundiendo a los defensas.', 'ghost_dribble', '#34D399',
    'frost_pulse', '¡Todo es una ilusión!', 380,
    { headStyle: 'mysterio_dome', chestEmblem: 'doom_clasps', skinColor: '#E0F2FE', hairColor: '#BAE6FD', suitPrimary: '#15803D', suitSecondary: '#FACC15', suitAccent: '#A855F7', pantsColor: '#166534', eyeColor: '#38BDF8', stickColor: '#10B981', capeColor: '#6B21A8', auraStyle: 'magic', auraColor: '#34D399' },
  ],
  [
    'red-skull', 45, 'Red Skull', 'Johann Schmidt', 'villano', 'raro', 'Defensa', 72, 68, 72,
    'Pulso Teseracto', 'Onda azul cósmica que congela rivales en su zona.', 'freeze_wave', '#38BDF8',
    'roar_shake', '¡El cubo es mío!', 380,
    { headStyle: 'skull_red', chestEmblem: 'hydra_red', skinColor: '#DC2626', hairColor: '#991B1B', suitPrimary: '#18181B', suitSecondary: '#3F3F46', suitAccent: '#DC2626', pantsColor: '#09090B', eyeColor: '#FACC15', stickColor: '#DC2626' },
  ],

  // ===================== ÉPICO (10) =====================
  [
    'iron-man', 3, 'Iron Man', 'Tony Stark · Mk85', 'heroe', 'epico', 'Delantero', 79, 83, 86,
    'Unirrayo Arc', 'Cañonazo repulsor de máxima potencia y precisión.', 'power_shot', '#38BDF8',
    'crown_glow', '¡Yo soy Iron Man!', 560,
    { headStyle: 'iron_man', chestEmblem: 'arc_reactor', skinColor: '#FACC15', hairColor: '#B91C1C', suitPrimary: '#B91C1C', suitSecondary: '#FACC15', suitAccent: '#38BDF8', pantsColor: '#991B1B', eyeColor: '#7DD3FC', stickColor: '#38BDF8' },
  ],
  [
    'hulk', 99, 'Hulk', 'Bruce Banner', 'heroe', 'epico', 'Defensa', 94, 72, 76,
    '¡Hulk Aplasta!', 'Impacto sísmico colosal que manda volando a todos.', 'titan_push', '#22C55E',
    'chest_beat', '¡HULK APLASTA!', 580,
    { headStyle: 'hulk_head', chestEmblem: 'hulk_muscles', skinColor: '#22C55E', hairColor: '#0F172A', suitPrimary: '#22C55E', suitSecondary: '#16A34A', suitAccent: '#7E22CE', pantsColor: '#7E22CE', eyeColor: '#F8FAFC', stickColor: '#16A34A', bulky: true, auraStyle: 'gamma', auraColor: '#4ADE80' },
  ],
  [
    'vision', 16, 'Vision', 'Sintezoide Vengador', 'heroe', 'epico', 'Centro', 80, 80, 82,
    'Fase Intangible', 'Atraviesa rivales como fantasma sin perder el disco.', 'ghost_dribble', '#FACC15',
    'one_skate_balance', '¡Cálculo perfecto!', 560,
    { headStyle: 'vision_head', chestEmblem: 'avengers_v', skinColor: '#DC2626', hairColor: '#15803D', suitPrimary: '#15803D', suitSecondary: '#FACC15', suitAccent: '#38BDF8', pantsColor: '#14532D', eyeColor: '#FDE047', stickColor: '#FACC15', capeColor: '#EAB308' },
  ],
  [
    'deadpool', 69, 'Deadpool', 'Wade Wilson', 'heroe', 'epico', 'Delantero', 75, 84, 83,
    'Ruptura de 4ª Pared', 'Giro acrobático con katanas que roba el disco.', 'whirlwind', '#EF4444',
    'puck_juggle', '¡Chimichangas y gol!', 580,
    { headStyle: 'deadpool_mask', chestEmblem: 'x_belt', skinColor: '#DC2626', hairColor: '#0F172A', suitPrimary: '#DC2626', suitSecondary: '#111827', suitAccent: '#94A3B8', pantsColor: '#991B1B', eyeColor: '#FFFFFF', stickColor: '#EF4444', hasKatanas: true },
  ],
  [
    'moon-knight', 24, 'Moon Knight', 'Marc Spector', 'heroe', 'epico', 'Extremo', 78, 82, 79,
    'Dardos Lunares', 'Lanza un disparo elevado plateado imposible de cortar.', 'high_lob', '#E2E8F0',
    'shadow_dash', '¡Venganza de Khonshu!', 560,
    { headStyle: 'moon_hood', chestEmblem: 'moon_crescent', skinColor: '#F8FAFC', hairColor: '#F8FAFC', suitPrimary: '#F8FAFC', suitSecondary: '#CBD5E1', suitAccent: '#94A3B8', pantsColor: '#E2E8F0', eyeColor: '#38BDF8', stickColor: '#E2E8F0', capeColor: '#F1F5F9' },
  ],
  [
    'she-hulk', 34, 'She-Hulk', 'Jennifer Walters', 'heroe', 'epico', 'Defensa', 88, 76, 77,
    'Sentencia Gamma', 'Escudo gamma que bloquea tiros y empuja rivales.', 'shield', '#A855F7',
    'hop_cheer', '¡Caso cerrado!', 560,
    { headStyle: 'human_long_hair', chestEmblem: 'none', skinColor: '#22C55E', hairColor: '#064E3B', suitPrimary: '#7E22CE', suitSecondary: '#F8FAFC', suitAccent: '#4ADE80', pantsColor: '#6B21A8', eyeColor: '#4ADE80', stickColor: '#A855F7' },
  ],
  [
    'venom', 93, 'Venom', 'Eddie Brock', 'villano', 'epico', 'Defensa', 91, 78, 77,
    'Furia Simbionte', 'Lanza tentáculos simbiontes robando el disco con fuerza.', 'puck_magnet', '#E2E8F0',
    'roar_shake', '¡Nosotros somos Venom!', 600,
    { headStyle: 'venom_head', chestEmblem: 'spider_logo', skinColor: '#09090B', hairColor: '#09090B', suitPrimary: '#09090B', suitSecondary: '#18181B', suitAccent: '#FFFFFF', pantsColor: '#020617', eyeColor: '#FFFFFF', stickColor: '#334155', bulky: true },
  ],
  [
    'carnage', 94, 'Carnage', 'Cletus Kasady', 'villano', 'epico', 'Delantero', 82, 85, 81,
    'Caos Carmesí', 'Aceleración frenética con zarpazo veloz hacia el gol.', 'speed_boost', '#EF4444',
    'shadow_dash', '¡Habrá matanza!', 600,
    { headStyle: 'carnage_head', chestEmblem: 'none', skinColor: '#DC2626', hairColor: '#09090B', suitPrimary: '#B91C1C', suitSecondary: '#09090B', suitAccent: '#EF4444', pantsColor: '#7F1D1D', eyeColor: '#FFFFFF', stickColor: '#DC2626', hasClaws: true },
  ],
  [
    'loki', 27, 'Loki', 'Dios del Engaño', 'villano', 'epico', 'Centro', 74, 83, 84,
    'Cetro de Ilusión', 'Espejismo mágico que congela y engaña a los defensas.', 'freeze_wave', '#10B981',
    'stick_spin', '¡Glorioso propósito!', 620,
    { headStyle: 'loki_horns', chestEmblem: 'doom_clasps', skinColor: '#F2C19E', hairColor: '#0F172A', suitPrimary: '#065F46', suitSecondary: '#FACC15', suitAccent: '#10B981', pantsColor: '#0F172A', eyeColor: '#34D399', stickColor: '#FACC15', capeColor: '#15803D', auraStyle: 'magic', auraColor: '#34D399' },
  ],
  [
    'ultron', 90, 'Ultron', 'IA Suprema', 'villano', 'epico', 'Portero', 86, 77, 83,
    'Barrera de Vibranium', 'Escudo metálico y ráfaga láser que protege la red.', 'shield', '#EF4444',
    'crown_glow', '¡No hay hilos en mí!', 620,
    { headStyle: 'ultron_head', chestEmblem: 'arc_reactor', skinColor: '#94A3B8', hairColor: '#64748B', suitPrimary: '#475569', suitSecondary: '#CBD5E1', suitAccent: '#EF4444', pantsColor: '#334155', eyeColor: '#EF4444', stickColor: '#EF4444' },
  ],

  // ===================== MÍTICO (9) =====================
  [
    'thor', 77, 'Thor', 'Dios del Trueno', 'heroe', 'mitico', 'Delantero', 92, 84, 90,
    'Trueno de Mjolnir', 'Martillazo eléctrico que dispara un disco imparable.', 'power_shot', '#38BDF8',
    'crown_glow', '¡Por Asgard!', 920,
    { headStyle: 'thor_helm', chestEmblem: 'thor_discs', skinColor: '#F2C19E', hairColor: '#FACC15', suitPrimary: '#1E293B', suitSecondary: '#CBD5E1', suitAccent: '#38BDF8', pantsColor: '#0F172A', eyeColor: '#38BDF8', stickColor: '#94A3B8', capeColor: '#DC2626', auraStyle: 'lightning', auraColor: '#38BDF8' },
  ],
  [
    'doctor-strange', 32, 'Doctor Strange', 'Hechicero Supremo', 'heroe', 'mitico', 'Centro', 78, 86, 92,
    'Portal de Kamar-Taj', 'Atrae el disco por un portal místico y controla el juego.', 'puck_magnet', '#F59E0B',
    'frost_pulse', '¡Por los Vishanti!', 940,
    { headStyle: 'strange_hair', chestEmblem: 'strange_eye', skinColor: '#F2C19E', hairColor: '#1E293B', suitPrimary: '#1D4ED8', suitSecondary: '#1E3A8A', suitAccent: '#F59E0B', pantsColor: '#172554', eyeColor: '#38BDF8', stickColor: '#F59E0B', capeColor: '#B91C1C', capeCollar: true, auraStyle: 'magic', auraColor: '#F59E0B' },
  ],
  [
    'scarlet-witch', 28, 'Scarlet Witch', 'Wanda Maximoff', 'heroe', 'mitico', 'Delantero', 79, 87, 94,
    'Magia del Caos', 'Eleva y teledirige el disco envuelto en energía escarlata.', 'high_lob', '#F43F5E',
    'frost_pulse', '¡La realidad obedece!', 960,
    { headStyle: 'scarlet_tiara', chestEmblem: 'none', skinColor: '#F6C7A8', hairColor: '#7C2D12', suitPrimary: '#991B1B', suitSecondary: '#450A0A', suitAccent: '#FB7185', pantsColor: '#7F1D1D', eyeColor: '#FB7185', stickColor: '#F43F5E', capeColor: '#7F1D1D', auraStyle: 'chaos', auraColor: '#F43F5E' },
  ],
  [
    'captain-marvel', 11, 'Captain Marvel', 'Carol Danvers', 'heroe', 'mitico', 'Extremo', 88, 93, 89,
    'Estado Binario', 'Velocidad fotónica imparable atravesando la pista.', 'speed_boost', '#FACC15',
    'wing_flap', '¡Más alto, más rápido!', 960,
    { headStyle: 'human_long_hair', chestEmblem: 'marvel_star', skinColor: '#F2C19E', hairColor: '#FDE047', suitPrimary: '#1D4ED8', suitSecondary: '#DC2626', suitAccent: '#FACC15', pantsColor: '#1E3A8A', eyeColor: '#FDE047', stickColor: '#FACC15', auraStyle: 'fire', auraColor: '#FACC15' },
  ],
  [
    'ghost-rider', 68, 'Ghost Rider', 'Johnny Blaze', 'heroe', 'mitico', 'Extremo', 86, 91, 86,
    'Cadena Infernal', 'Vórtice de fuego que barre rivales y roba el disco.', 'whirlwind', '#F97316',
    'roar_shake', '¡Arde sobre el hielo!', 940,
    { headStyle: 'skull_flame', chestEmblem: 'none', skinColor: '#F8FAFC', hairColor: '#F97316', suitPrimary: '#18181B', suitSecondary: '#3F3F46', suitAccent: '#F97316', pantsColor: '#09090B', eyeColor: '#FACC15', stickColor: '#F97316', auraStyle: 'fire', auraColor: '#F97316' },
  ],
  [
    'silver-surfer', 74, 'Silver Surfer', 'Norrin Radd', 'heroe', 'mitico', 'Centro', 84, 95, 88,
    'Poder Cósmico', 'Deslizamiento a velocidad luz con energía cósmica.', 'speed_boost', '#E2E8F0',
    'slide_pose', '¡El cosmos me guía!', 980,
    { headStyle: 'silver_head', chestEmblem: 'none', skinColor: '#E2E8F0', hairColor: '#F8FAFC', suitPrimary: '#CBD5E1', suitSecondary: '#F8FAFC', suitAccent: '#38BDF8', pantsColor: '#94A3B8', eyeColor: '#FFFFFF', stickColor: '#E2E8F0', auraStyle: 'cosmic', auraColor: '#7DD3FC' },
  ],
  [
    'magneto', 64, 'Magneto', 'Erik Lehnsherr', 'villano', 'mitico', 'Portero', 85, 82, 91,
    'Campo Magnético', 'Escudo electromagnético que repele cualquier disparo.', 'shield', '#C084FC',
    'crown_glow', '¡Amo del magnetismo!', 960,
    { headStyle: 'magneto_helm', chestEmblem: 'none', skinColor: '#F2C19E', hairColor: '#F8FAFC', suitPrimary: '#991B1B', suitSecondary: '#7E22CE', suitAccent: '#E879F9', pantsColor: '#7F1D1D', eyeColor: '#E879F9', stickColor: '#A855F7', capeColor: '#6B21A8', auraStyle: 'cosmic', auraColor: '#C084FC' },
  ],
  [
    'hela', 75, 'Hela', 'Diosa de la Muerte', 'villano', 'mitico', 'Delantero', 89, 86, 90,
    'Lluvia de Necroespadas', 'Congela el área y remata con poder letal asgardiano.', 'freeze_wave', '#10B981',
    'horn_charge', '¡Arrodillaos ante mí!', 980,
    { headStyle: 'hela_crown', chestEmblem: 'none', skinColor: '#F1F5F9', hairColor: '#09090B', suitPrimary: '#064E3B', suitSecondary: '#09090B', suitAccent: '#34D399', pantsColor: '#022C22', eyeColor: '#34D399', stickColor: '#10B981', capeColor: '#065F46', auraStyle: 'magic', auraColor: '#34D399' },
  ],
  [
    'kang', 82, 'Kang', 'El Conquistador', 'villano', 'mitico', 'Centro', 84, 88, 90,
    'Paradoja Temporal', 'Detiene en el tiempo a todos los rivales cercanos.', 'freeze_wave', '#38BDF8',
    'crown_glow', '¡Controlo el tiempo!', 1000,
    { headStyle: 'kang_helm', chestEmblem: 'avengers_v', skinColor: '#38BDF8', hairColor: '#1D4ED8', suitPrimary: '#15803D', suitSecondary: '#6B21A8', suitAccent: '#38BDF8', pantsColor: '#581C87', eyeColor: '#E0F2FE', stickColor: '#38BDF8', auraStyle: 'cosmic', auraColor: '#38BDF8' },
  ],

  // ===================== LEGENDARIO (7) =====================
  [
    'doctor-doom', 100, 'Doctor Doom', 'Victor Von Doom', 'villano', 'legendario', 'Centro', 94, 90, 97,
    'Decreto de Latveria', 'Magia y tecnología suprema: congela rivales y domina la pista.', 'freeze_wave', '#22C55E',
    'crown_glow', '¡Nadie iguala a Doom!', 1500,
    { headStyle: 'doom_hood', chestEmblem: 'doom_clasps', skinColor: '#CBD5E1', hairColor: '#15803D', suitPrimary: '#15803D', suitSecondary: '#94A3B8', suitAccent: '#FACC15', pantsColor: '#475569', eyeColor: '#F8FAFC', stickColor: '#22C55E', capeColor: '#166534', auraStyle: 'magic', auraColor: '#4ADE80' },
  ],
  [
    'thanos', 98, 'Thanos', 'El Titán Loco', 'villano', 'legendario', 'Defensa', 99, 86, 95,
    'Poder del Infinito', 'Onda del Guantelete que empuja y domina toda la pista.', 'titan_push', '#FBBF24',
    'chest_beat', '¡Yo soy inevitable!', 1600,
    { headStyle: 'thanos_helm', chestEmblem: 'doom_clasps', skinColor: '#9333EA', hairColor: '#FACC15', suitPrimary: '#1E3A8A', suitSecondary: '#FACC15', suitAccent: '#F59E0B', pantsColor: '#172554', eyeColor: '#FDE047', stickColor: '#FBBF24', bulky: true, hasInfinityGauntlet: true, auraStyle: 'cosmic', auraColor: '#FBBF24' },
  ],
  [
    'iron-spider', 97, 'Iron Spider', 'Nanotraje Stark', 'heroe', 'legendario', 'Delantero', 89, 98, 95,
    'Modo Muerte Instantánea', 'Patas doradas + robo magnético y contraataque imparable.', 'puck_magnet', '#FBBF24',
    'backflip_hop', '¡Nanotraje activado!', 1500,
    { headStyle: 'spider_mask', chestEmblem: 'spider_logo', skinColor: '#DC2626', hairColor: '#DC2626', suitPrimary: '#B91C1C', suitSecondary: '#1E3A8A', suitAccent: '#FACC15', pantsColor: '#172554', eyeColor: '#7DD3FC', stickColor: '#FACC15', hasIronSpiderLegs: true },
  ],
  [
    'thor-stormbreaker', 96, 'Thor Stormbreaker', 'Rey del Trueno', 'heroe', 'legendario', 'Delantero', 97, 92, 98,
    'Tormenta Bifrost', 'Aura de trueno que potencia a todo el equipo al máximo.', 'team_aura', '#38BDF8',
    'crown_glow', '¡Traedme a Thanos!', 1600,
    { headStyle: 'thor_helm', chestEmblem: 'thor_discs', skinColor: '#F2C19E', hairColor: '#D97706', suitPrimary: '#0F172A', suitSecondary: '#38BDF8', suitAccent: '#7DD3FC', pantsColor: '#020617', eyeColor: '#7DD3FC', stickColor: '#38BDF8', capeColor: '#B91C1C', auraStyle: 'lightning', auraColor: '#38BDF8' },
  ],
  [
    'phoenix-force', 95, 'Phoenix Force', 'Jean Grey', 'heroe', 'legendario', 'Extremo', 90, 95, 99,
    'Llamarada Fénix', 'Disparo meteoro llameante que atraviesa cualquier muro.', 'power_shot', '#F97316',
    'wing_flap', '¡Soy fuego y vida!', 1550,
    { headStyle: 'human_long_hair', chestEmblem: 'phoenix_bird', skinColor: '#F6C7A8', hairColor: '#EA580C', suitPrimary: '#B91C1C', suitSecondary: '#FACC15', suitAccent: '#FDE047', pantsColor: '#991B1B', eyeColor: '#FDE047', stickColor: '#F97316', auraStyle: 'fire', auraColor: '#F97316' },
  ],
  [
    'galactus', 91, 'Galactus', 'Devorador de Mundos', 'villano', 'legendario', 'Portero', 99, 85, 94,
    'Barrera Cósmica', 'Escudo monumental devorador de disparos frente a su red.', 'shield', '#C084FC',
    'crown_glow', '¡El universo se inclina!', 1600,
    { headStyle: 'galactus_helm', chestEmblem: 'avengers_v', skinColor: '#E2E8F0', hairColor: '#7E22CE', suitPrimary: '#6B21A8', suitSecondary: '#1D4ED8', suitAccent: '#E879F9', pantsColor: '#4C1D95', eyeColor: '#F8FAFC', stickColor: '#A855F7', bulky: true, auraStyle: 'cosmic', auraColor: '#C084FC' },
  ],
  [
    'sentry', 92, 'Sentry', 'Un Millón de Soles', 'heroe', 'legendario', 'Centro', 96, 97, 94,
    'Resplandor Solar', 'Velocidad solar + aura dorada que impulsa al equipo.', 'team_aura', '#FDE047',
    'crown_glow', '¡Un millón de soles!', 1550,
    { headStyle: 'human_long_hair', chestEmblem: 'sentry_s', skinColor: '#F2C19E', hairColor: '#FDE047', suitPrimary: '#EAB308', suitSecondary: '#1D4ED8', suitAccent: '#FEF08A', pantsColor: '#CA8A04', eyeColor: '#FEF08A', stickColor: '#FDE047', capeColor: '#1D4ED8', auraStyle: 'fire', auraColor: '#FDE047' },
  ],
];

export const CHARACTERS: MarvelCharacter[] = RAW_CHARACTERS.map(
  (
    [
      id,
      number,
      name,
      alias,
      alignment,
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
      costume,
    ],
    idx,
  ) => ({
    id,
    number,
    name,
    alias,
    alignment,
    rarity,
    role,
    stats: { strength, speed, shooting },
    ability: {
      name: abilityName,
      description: abilityDesc,
      effectType,
      color: abilityColor,
      durationMs:
        rarity === 'legendario'
          ? 5600
          : rarity === 'mitico'
            ? 5100
            : rarity === 'epico'
              ? 4600
              : 4100,
      powerMult:
        rarity === 'legendario'
          ? 1.56
          : rarity === 'mitico'
            ? 1.46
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
      speed: 0.92 + (idx % 5) * 0.11,
      greeting,
    },
    unlockCost,
    costume,
  }),
);

// Keep backward-compatible alias exports
export const ANIMALS = CHARACTERS;

export const CHARACTER_BY_ID: Record<string, MarvelCharacter> = Object.fromEntries(
  CHARACTERS.map((c) => [c.id, c]),
);
export const ANIMAL_BY_ID = CHARACTER_BY_ID;

// Starter 12 unlocked Common Marvel heroes & villains + iconic Captain America & Spider-Man unlocked?
// Let's unlock the 12 Common characters + Captain America + Spider-Man + Iron Man right from the start (15 unlocked!)
// so the user immediately sees iconic Avengers on the rink and can unlock the remaining 45 heroes & villains!
export const INITIAL_UNLOCKED_IDS: string[] = [
  ...CHARACTERS.filter((c) => c.rarity === 'comun').map((c) => c.id),
  'captain-america',
  'spider-man',
  'iron-man',
];

export const DEFAULT_LINEUP: LineupSlot[] = [
  { playerId: 'taskmaster', x: 0.14, y: 0.5 }, // Portero con escudo
  { playerId: 'winter-soldier', x: 0.34, y: 0.28 }, // Defensa
  { playerId: 'captain-america', x: 0.52, y: 0.52 }, // Centro
  { playerId: 'spider-man', x: 0.72, y: 0.24 }, // Extremo
  { playerId: 'iron-man', x: 0.76, y: 0.74 }, // Delantero
];

export function getPlayersByRarity(rarity: Rarity): MarvelCharacter[] {
  return CHARACTERS.filter((c) => c.rarity === rarity);
}

/**
 * Picks 5 REAL Marvel characters from the roster matching the chosen rarity difficulty.
 */
export function pickAiTeamForDifficulty(difficulty: Rarity): MarvelCharacter[] {
  const pool = [...getPlayersByRarity(difficulty)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const picked = pool.slice(0, 5);
  picked.sort((a, b) => {
    const aGoalie = a.role === 'Portero' ? 2 : a.role === 'Defensa' ? 1 : 0;
    const bGoalie = b.role === 'Portero' ? 2 : b.role === 'Defensa' ? 1 : 0;
    if (bGoalie !== aGoalie) return bGoalie - aGoalie;
    return b.stats.strength - a.stats.strength;
  });
  return picked;
}
