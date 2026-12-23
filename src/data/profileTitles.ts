import { getHeroExclusiveTitleDef } from '../game/trophies';

export interface PlayerTitleDef {
  id: string;
  label: string;
  color: string;
  category: 'Ataque' | 'Portería' | 'Estrategia' | 'Leyenda' | 'Multiverso';
}

export const PLAYER_TITLES: PlayerTitleDef[] = [
  // Ataque
  { id: 'francotirador_hielo', label: 'Francotirador del Hielo', color: '#FB7185', category: 'Ataque' },
  { id: 'martillo_imparable', label: 'Martillo Imparable', color: '#38BDF8', category: 'Ataque' },
  { id: 'rey_del_hat_trick', label: 'Rey del Hat-Trick', color: '#FACC15', category: 'Ataque' },
  { id: 'remate_cuantico', label: 'Remate Cuántico', color: '#A78BFA', category: 'Ataque' },
  { id: 'furia_gamma', label: 'Furia Gamma', color: '#4ADE80', category: 'Ataque' },
  { id: 'cazador_escuadras', label: 'Cazador de Escuadras', color: '#F97316', category: 'Ataque' },
  // Portería
  { id: 'muro_de_vibranium', label: 'Muro de Vibranium', color: '#C084FC', category: 'Portería' },
  { id: 'guante_infinito', label: 'Guante del Infinito', color: '#FBBF24', category: 'Portería' },
  { id: 'guardian_de_asgard', label: 'Guardián de Asgard', color: '#60A5FA', category: 'Portería' },
  { id: 'reflejos_aracnidos', label: 'Reflejos Arácnidos', color: '#F43F5E', category: 'Portería' },
  { id: 'porteria_a_cero', label: 'Portería a Cero', color: '#34D399', category: 'Portería' },
  // Estrategia
  { id: 'mente_de_stark', label: 'Mente de Stark', color: '#38BDF8', category: 'Estrategia' },
  { id: 'capitan_tactico', label: 'Capitán Táctico', color: '#60A5FA', category: 'Estrategia' },
  { id: 'maestro_del_centro', label: 'Maestro del Centro Atrás', color: '#2DD4BF', category: 'Estrategia' },
  { id: 'agente_shield', label: 'Agente de S.H.I.E.L.D.', color: '#94A3B8', category: 'Estrategia' },
  { id: 'arquitecto_del_hielo', label: 'Arquitecto del Hielo', color: '#7DD3FC', category: 'Estrategia' },
  { id: 'dueno_del_disco', label: 'Dueño del Disco', color: '#FDE047', category: 'Estrategia' },
  // Leyenda
  { id: 'vengador_supremo', label: 'Vengador Supremo', color: '#FACC15', category: 'Leyenda' },
  { id: 'leyenda_del_rink', label: 'Leyenda del Rink', color: '#FB923C', category: 'Leyenda' },
  { id: 'nivel_max_hunter', label: 'Cazador Nivel MAX', color: '#34D399', category: 'Leyenda' },
  { id: 'coleccionista_sobres', label: 'Coleccionista de Sobres', color: '#F472B6', category: 'Leyenda' },
  { id: 'invencible_5v5', label: 'Invencible 5v5', color: '#F87171', category: 'Leyenda' },
  // Multiverso
  { id: 'viajero_multiverso', label: 'Viajero del Multiverso', color: '#A855F7', category: 'Multiverso' },
  { id: 'heraldo_cosmico', label: 'Heraldo Cósmico', color: '#818CF8', category: 'Multiverso' },
  { id: 'villano_favorito', label: 'Villano Favorito', color: '#EF4444', category: 'Multiverso' },
  { id: 'corazon_wakanda', label: 'Corazón de Wakanda', color: '#C084FC', category: 'Multiverso' },
  { id: 'titan_del_hielo', label: 'Titán del Hielo', color: '#F59E0B', category: 'Multiverso' },
  { id: 'caos_escarlata', label: 'Caos Escarlata', color: '#E11D48', category: 'Multiverso' },
];

export const PLAYER_TITLE_BY_ID: Record<string, PlayerTitleDef> = Object.fromEntries(
  PLAYER_TITLES.map((t) => [t.id, t]),
);

/** Resolves either a standard identity title or an exclusive Avenger Trophy Road title (`ht_<charId>_<1|2>`) */
export function resolvePlayerTitle(titleId: string): {
  id: string;
  label: string;
  color: string;
  isHeroExclusive?: boolean;
} | null {
  const base = PLAYER_TITLE_BY_ID[titleId];
  if (base) return base;
  const heroTitle = getHeroExclusiveTitleDef(titleId);
  if (heroTitle) {
    return {
      id: heroTitle.id,
      label: heroTitle.label,
      color: heroTitle.color,
      isHeroExclusive: true,
    };
  }
  return null;
}

export function isValidTitleId(titleId: string): boolean {
  return Boolean(resolvePlayerTitle(titleId));
}

export const USERNAME_REGEX = /^[a-z0-9._-]+$/;

export function validateUsernameFormat(raw: string): { valid: boolean; error: string | null } {
  if (!raw) {
    return { valid: false, error: 'Escribe un nombre de usuario.' };
  }
  if (raw !== raw.toLowerCase()) {
    return { valid: false, error: 'Solo se permiten letras minúsculas (sin mayúsculas).' };
  }
  if (raw.length < 3) {
    return { valid: false, error: 'Mínimo 3 caracteres.' };
  }
  if (raw.length > 20) {
    return { valid: false, error: 'Máximo 20 caracteres.' };
  }
  if (!USERNAME_REGEX.test(raw)) {
    return {
      valid: false,
      error: 'Solo letras minúsculas, números y los signos _ - .',
    };
  }
  if (raw.startsWith('.') || raw.endsWith('.') || raw.includes('..')) {
    return { valid: false, error: 'No puede empezar, terminar ni repetir dos puntos seguidos.' };
  }
  return { valid: true, error: null };
}

const MOTIVATIONAL_GOOGLE_MESSAGES = [
  '¡Asegura a tus Vengadores en la nube de Stark y juega con tu mismo equipo en móvil, tablet u ordenador!',
  '¡Tu leyenda merece quedar grabada en el multiverso! Inicia sesión con Google para no perder jamás tus sobres ni monedas.',
  '¡Consigue tu ID único #XXXXXX y presume de tus 3 títulos oficiales sincronizando tu cuenta con Google!',
  '¡Cada gol y cada Vengador desbloqueado cuenta! Vincula tu cuenta Google y lleva tu escuadrón a cualquier dispositivo.',
  '¡Que ningún reinicio borre tu progreso! Con Google tendrás respaldo automático en Firestore al instante.',
  '¡Sube a Nivel 10 MAX sin miedo a perder nada! Inicia sesión con Google y desbloquea tu perfil personalizable.',
  '¡Un verdadero capitán protege a su equipo! Conecta Google para conservar tus cartas y controles personalizados.',
  '¡Hazte oficial en Avengers Hockey! Crea tu nombre único irrepetible, elige tu foto y guarda tu carrera en la nube.',
];

export function getMotivationalGoogleMessage(seedKey: string): string {
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  return MOTIVATIONAL_GOOGLE_MESSAGES[hash % MOTIVATIONAL_GOOGLE_MESSAGES.length];
}

/** Compresses any uploaded photo into a crisp 128x128 JPEG data URL (~8-15KB) safe for Firestore */
export function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no válido.'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        if (dataUrl.length > 42000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.55);
        }
        if (dataUrl.length > 44000) {
          reject(new Error('La imagen sigue siendo demasiado pesada. Prueba otra foto.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
