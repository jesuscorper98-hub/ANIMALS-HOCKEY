import type { ControlButtonId, ControlsLayout } from '../types/game';

export const CONTROLS_LAYOUT_STORAGE_KEY = 'avengers_hockey_controls_layout_v1';

export const CONTROL_BUTTON_LABELS: Record<ControlButtonId, string> = {
  elevar: 'ELEVAR',
  racha: 'RACHA',
  sprint: 'SPRINT',
  cambiar: 'CAMBIAR',
  habilidad: 'HABILIDAD',
};

export const CONTROL_BUTTON_ORDER: ControlButtonId[] = [
  'elevar',
  'racha',
  'sprint',
  'cambiar',
  'habilidad',
];

export function getDefaultControlsLayout(compact = false): ControlsLayout {
  if (compact) {
    return {
      buttons: {
        elevar: { xPct: 71, yPct: 74, scale: 0.92 },
        racha: { xPct: 81.5, yPct: 73, scale: 0.95 },
        sprint: { xPct: 92.5, yPct: 73, scale: 0.95 },
        cambiar: { xPct: 73.5, yPct: 90, scale: 0.92 },
        habilidad: { xPct: 88.5, yPct: 90, scale: 0.95 },
      },
      joystickScale: 0.92,
    };
  }
  return {
    buttons: {
      elevar: { xPct: 75, yPct: 75, scale: 1 },
      racha: { xPct: 84, yPct: 74.5, scale: 1 },
      sprint: { xPct: 93, yPct: 74.5, scale: 1 },
      cambiar: { xPct: 77, yPct: 90, scale: 1 },
      habilidad: { xPct: 89.5, yPct: 90, scale: 1 },
    },
    joystickScale: 1,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function sanitizeControlsLayout(
  raw: Partial<ControlsLayout> | null | undefined,
  compact = false,
): ControlsLayout {
  const fallback = getDefaultControlsLayout(compact);
  if (!raw || typeof raw !== 'object') return fallback;

  const buttons = { ...fallback.buttons };
  if (raw.buttons && typeof raw.buttons === 'object') {
    for (const id of CONTROL_BUTTON_ORDER) {
      const slot = raw.buttons[id];
      if (
        slot &&
        typeof slot.xPct === 'number' &&
        typeof slot.yPct === 'number' &&
        typeof slot.scale === 'number'
      ) {
        buttons[id] = {
          xPct: clamp(slot.xPct, 5, 95),
          yPct: clamp(slot.yPct, 14, 94),
          scale: clamp(slot.scale, 0.65, 1.65),
        };
      }
    }
  }

  const joystickScale =
    typeof raw.joystickScale === 'number'
      ? clamp(raw.joystickScale, 0.7, 1.5)
      : fallback.joystickScale;

  return { buttons, joystickScale };
}

export function loadControlsLayout(compact = false): ControlsLayout {
  try {
    const str = localStorage.getItem(CONTROLS_LAYOUT_STORAGE_KEY);
    if (str) {
      return sanitizeControlsLayout(JSON.parse(str) as Partial<ControlsLayout>, compact);
    }
  } catch {
    // Ignore storage parse errors
  }
  return getDefaultControlsLayout(compact);
}

export function saveControlsLayout(layout: ControlsLayout): void {
  try {
    localStorage.setItem(CONTROLS_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota errors
  }
}
