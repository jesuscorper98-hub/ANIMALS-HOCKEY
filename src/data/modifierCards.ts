export type ModifierCardId =
  | 'penalti'
  | 'penalti_campo'
  | 'expulsion_rival'
  | 'recarga_rapida'
  | 'sprint_infinito'
  | 'muro_vibranium'
  | 'hielo_cero'
  | 'canon_gamma'
  | 'robo_habilidad'
  | 'modo_gigante'
  | 'terremoto_hielo'
  | 'gol_doble_carta'
  | 'portero_aturdido'
  | 'disco_fantasma'
  | 'velocidad_luz'
  | 'escudo_total'
  | 'telarana_trampa'
  | 'tiro_habilidad_ya'
  | 'reloj_congelado'
  | 'presion_total';

export type ModifierCategory = 'ATAQUE' | 'DEFENSA' | 'CAOS' | 'TÁCTICA' | 'ESPECIAL';

export interface ModifierCardDef {
  id: ModifierCardId;
  code: string;
  name: string;
  category: ModifierCategory;
  description: string;
  shortEffect: string;
  accentColor: string;
  secondaryColor: string;
  durationSec: number; // 0 = instant / set-piece
}

export const MODIFIER_CARDS: ModifierCardDef[] = [
  {
    id: 'penalti',
    code: 'AH-01',
    name: 'PENALTI CLÁSICO',
    category: 'ATAQUE',
    description: '¡Lanzamiento directo de penalti 1 contra 1 frente al portero rival!',
    shortEffect: 'Penalti directo 1v1',
    accentColor: '#EF4444',
    secondaryColor: '#FACC15',
    durationSec: 0,
  },
  {
    id: 'penalti_campo',
    code: 'AH-02',
    name: 'PENALTI EN CARRERA',
    category: 'ATAQUE',
    description: 'Sales desde el centro del campo en un mano a mano de 7s contra el portero.',
    shortEffect: 'Shootout desde el centro (7s)',
    accentColor: '#F97316',
    secondaryColor: '#FDE047',
    durationSec: 7,
  },
  {
    id: 'expulsion_rival',
    code: 'AH-03',
    name: 'EXPULSIÓN TÁCTICA',
    category: 'CAOS',
    description: 'Expulsa a un Vengador de campo rival al banquillo de castigo durante 15s.',
    shortEffect: 'Rival expulsado 15s',
    accentColor: '#E11D48',
    secondaryColor: '#FDA4AF',
    durationSec: 15,
  },
  {
    id: 'recarga_rapida',
    code: 'AH-04',
    name: 'SOBRECARGA ARC',
    category: 'TÁCTICA',
    description: 'Recarga de habilidades x3 más rápida (+40% al instante) durante 20s.',
    shortEffect: 'Habilidades x3 (20s)',
    accentColor: '#38BDF8',
    secondaryColor: '#A5F3FC',
    durationSec: 20,
  },
  {
    id: 'sprint_infinito',
    code: 'AH-05',
    name: 'SPRINT INFINITO',
    category: 'TÁCTICA',
    description: 'Estamina y turbo ilimitados para todo tu equipo durante 18 segundos.',
    shortEffect: 'Turbo infinito (18s)',
    accentColor: '#FACC15',
    secondaryColor: '#FEF08A',
    durationSec: 18,
  },
  {
    id: 'muro_vibranium',
    code: 'AH-06',
    name: 'MURO DE VIBRANIUM',
    category: 'DEFENSA',
    description: 'Tu portero recibe +35 Parada y +35 Reflejos durante 16 segundos.',
    shortEffect: 'Portero blindado (16s)',
    accentColor: '#A855F7',
    secondaryColor: '#E9D5FF',
    durationSec: 16,
  },
  {
    id: 'hielo_cero',
    code: 'AH-07',
    name: 'CERO ABSOLUTO',
    category: 'CAOS',
    description: 'Congela a todos los rivales de campo ralentizándolos al máximo durante 6s.',
    shortEffect: 'Rivales congelados (6s)',
    accentColor: '#06B6D4',
    secondaryColor: '#CFFAFE',
    durationSec: 6,
  },
  {
    id: 'canon_gamma',
    code: 'AH-08',
    name: 'CAÑÓN GAMMA',
    category: 'ATAQUE',
    description: 'Todos los tiros de tu equipo salen un +45% más potentes durante 15s.',
    shortEffect: 'Tiros +45% potencia (15s)',
    accentColor: '#22C55E',
    secondaryColor: '#BBF7D0',
    durationSec: 15,
  },
  {
    id: 'robo_habilidad',
    code: 'AH-09',
    name: 'DRENAJE MÍSTICO',
    category: 'ESPECIAL',
    description: 'Vacía a 0% las habilidades de todos los rivales y suma +60% a tu equipo.',
    shortEffect: 'Roba energía rival',
    accentColor: '#EC4899',
    secondaryColor: '#FBCFE8',
    durationSec: 0,
  },
  {
    id: 'modo_gigante',
    code: 'AH-10',
    name: 'PARTÍCULAS PYM',
    category: 'DEFENSA',
    description: 'Tus Vengadores ganan fuerza imparable y escudo anti-derribo durante 15s.',
    shortEffect: 'Fuerza titánica (15s)',
    accentColor: '#DC2626',
    secondaryColor: '#FCA5A5',
    durationSec: 15,
  },
  {
    id: 'terremoto_hielo',
    code: 'AH-11',
    name: 'SEÍSMO EN EL HIELO',
    category: 'CAOS',
    description: 'Sacude toda la pista, aturde 2.2s a los rivales y suelta su disco al instante.',
    shortEffect: 'Aturde rivales y suelta disco',
    accentColor: '#D97706',
    secondaryColor: '#FDE68A',
    durationSec: 0,
  },
  {
    id: 'gol_doble_carta',
    code: 'AH-12',
    name: 'CHASQUIDO x2',
    category: 'ESPECIAL',
    description: '¡Cualquier gol que marques en los próximos 18 segundos vale DOBLE!',
    shortEffect: 'Tus goles valen x2 (18s)',
    accentColor: '#F59E0B',
    secondaryColor: '#FEF3C7',
    durationSec: 18,
  },
  {
    id: 'portero_aturdido',
    code: 'AH-13',
    name: 'ILUSIÓN DE MYSTERIO',
    category: 'ATAQUE',
    description: 'Confunde al portero rival reduciendo sus reflejos y parada durante 12s.',
    shortEffect: 'Portero rival confundido (12s)',
    accentColor: '#10B981',
    secondaryColor: '#A7F3D0',
    durationSec: 12,
  },
  {
    id: 'disco_fantasma',
    code: 'AH-14',
    name: 'DISCO CUÁNTICO',
    category: 'ATAQUE',
    description: 'Tus tiros y pases viajan +30% más rápido con estela cuántica durante 15s.',
    shortEffect: 'Disco +30% veloz (15s)',
    accentColor: '#6366F1',
    secondaryColor: '#C7D2FE',
    durationSec: 15,
  },
  {
    id: 'velocidad_luz',
    code: 'AH-15',
    name: 'HIPERVELOCIDAD',
    category: 'TÁCTICA',
    description: 'Todo tu equipo patina un +32% más rápido por toda la pista durante 14s.',
    shortEffect: 'Velocidad +32% (14s)',
    accentColor: '#0EA5E9',
    secondaryColor: '#BAE6FD',
    durationSec: 14,
  },
  {
    id: 'escudo_total',
    code: 'AH-16',
    name: 'ESCUDO VENGADOR',
    category: 'DEFENSA',
    description: 'Escudo protector eléctrico en todos tus Vengadores de campo durante 14s.',
    shortEffect: 'Escudo total equipo (14s)',
    accentColor: '#2563EB',
    secondaryColor: '#BFDBFE',
    durationSec: 14,
  },
  {
    id: 'telarana_trampa',
    code: 'AH-17',
    name: 'RED ARÁCNIDA',
    category: 'CAOS',
    description: 'Inmoviliza con telaraña a los 2 rivales más cercanos al disco durante 5s.',
    shortEffect: 'Atrapa 2 rivales (5s)',
    accentColor: '#F43F5E',
    secondaryColor: '#FECDD3',
    durationSec: 5,
  },
  {
    id: 'tiro_habilidad_ya',
    code: 'AH-18',
    name: '¡VENGADORES REUNIDOS!',
    category: 'ESPECIAL',
    description: 'Carga al 100% instantáneo la habilidad especial de todo tu equipo.',
    shortEffect: '100% habilidad a todo tu equipo',
    accentColor: '#3B82F6',
    secondaryColor: '#FDE047',
    durationSec: 0,
  },
  {
    id: 'reloj_congelado',
    code: 'AH-19',
    name: 'GEMA DEL TIEMPO',
    category: 'ESPECIAL',
    description: 'Congela el cronómetro del partido durante 15 segundos extra de juego.',
    shortEffect: 'Reloj congelado (15s)',
    accentColor: '#16A34A',
    secondaryColor: '#86EFAC',
    durationSec: 15,
  },
  {
    id: 'presion_total',
    code: 'AH-20',
    name: 'PRESIÓN TOTAL',
    category: 'DEFENSA',
    description: 'Placajes sin enfriamiento y +20% de velocidad de presión durante 14s.',
    shortEffect: 'Placaje rápido + presión (14s)',
    accentColor: '#EA580C',
    secondaryColor: '#FED7AA',
    durationSec: 14,
  },
];

export const MODIFIER_CARD_BY_ID: Record<ModifierCardId, ModifierCardDef> = Object.fromEntries(
  MODIFIER_CARDS.map((c) => [c.id, c]),
) as Record<ModifierCardId, ModifierCardDef>;

/** Deals 3 distinct random modifier cards from the 20-card pool */
export function dealModifierDraft(count = 3, excludeIds: ModifierCardId[] = []): ModifierCardDef[] {
  const excludeSet = new Set(excludeIds);
  const pool = MODIFIER_CARDS.filter((c) => !excludeSet.has(c.id));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

/** Picks 1 card for the AI from its own 3-card draft */
export function pickAiModifierFromDraft(options: ModifierCardDef[]): ModifierCardDef {
  return options[Math.floor(Math.random() * options.length)] ?? MODIFIER_CARDS[0];
}
