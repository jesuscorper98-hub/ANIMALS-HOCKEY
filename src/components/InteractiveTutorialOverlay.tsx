import { Check, ChevronRight, FastForward, Sparkles, Target } from 'lucide-react';
import { ANIMAL_BY_ID } from '../data/animals';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

export type TutorialActionType =
  | 'move'
  | 'pickup'
  | 'sprint'
  | 'pass'
  | 'pass_or_shoot'
  | 'lob'
  | 'tackle'
  | 'switch'
  | 'ability'
  | 'card'
  | 'goal';

export interface TutorialStepDef {
  id: string;
  speaker: 'thor' | 'doom';
  title: string;
  touchText: string;
  pcText: string;
  missionLabel?: string;
  requiredAction?: TutorialActionType;
}

export const TUTORIAL_STEPS: TutorialStepDef[] = [
  {
    id: 'welcome',
    speaker: 'thor',
    title: '¡Saludos, nuevo Vengador!',
    touchText:
      '¡Por Asgard! Bienvenido a Avengers Hockey. Vamos paso a paso: al principio estás TÚ SOLO en la pista para practicar tranquilo. ¡Los compañeros y rivales irán apareciendo cuando los necesites!',
    pcText:
      '¡Por Asgard! Bienvenido a Avengers Hockey. Vamos paso a paso: al principio estás TÚ SOLO en la pista para practicar tranquilo. ¡Los compañeros y rivales irán apareciendo cuando los necesites!',
  },
  {
    id: 'move',
    speaker: 'doom',
    title: 'Paso 1: Patinar por el hielo',
    touchText:
      '¡Doom te enseñará a dominar esta pista! Desliza tu dedo por el lado IZQUIERDO de la pantalla para mover a tu Vengador con el joystick virtual.',
    pcText:
      '¡Doom te enseñará a dominar esta pista! Usa las teclas W A S D o las Flechas para patinar libremente por el hielo.',
    missionLabel: 'Patina por el hielo con tu Vengador',
    requiredAction: 'move',
  },
  {
    id: 'pickup',
    speaker: 'thor',
    title: 'Paso 2: Coger el disco',
    touchText:
      '¡Bien patinado! Ahora acércate al disco que brilla en el hielo para recogerlo automáticamente con tu stick.',
    pcText:
      '¡Bien patinado! Ahora patina hacia el disco que brilla en el hielo para recogerlo automáticamente con tu stick.',
    missionLabel: 'Acércate al disco y cógelo',
    requiredAction: 'pickup',
  },
  {
    id: 'sprint',
    speaker: 'doom',
    title: 'Paso 3: Velocidad (SPRINT)',
    touchText:
      '¡Excelente! Mantén pulsado el botón SPRINT mientras te mueves para patinar mucho más rápido. Vigila tu barra de energía verde: cuando sueltas, se recarga sola.',
    pcText:
      '¡Excelente! Mantén pulsada la tecla SHIFT (o el botón SPRINT) mientras te mueves para acelerar al máximo. Vigila tu barra verde de energía: se recarga al soltar.',
    missionLabel: 'Pulsa SPRINT mientras patinas',
    requiredAction: 'sprint',
  },
  {
    id: 'pass',
    speaker: 'thor',
    title: 'Paso 4: ¡Aparece un compañero!',
    touchText:
      '¡Mira el hielo! Ha aparecido un compañero. Con el disco en tu stick, arrastra en el lado DERECHO apuntando hacia él y haz un toque corto para PASÁRSELO. (Mantener cargado hace un tiro potente).',
    pcText:
      '¡Mira el hielo! Ha aparecido un compañero. Con el disco en tu stick, apunta hacia él y haz un CLIC IZQUIERDO corto (o tecla J) para PASÁRSELO. (Mantener cargado hace un tiro potente).',
    missionLabel: 'Pasa el disco a tu compañero',
    requiredAction: 'pass',
  },
  {
    id: 'lob',
    speaker: 'doom',
    title: 'Paso 5: Elevar el disco',
    touchText:
      '¡Buen pase! Si alguien te bloquea el hielo, pulsa el botón ELEVAR antes de tirar para lanzar el disco por los aires por encima de defensas y porteros.',
    pcText:
      '¡Buen pase! Si alguien te bloquea el hielo, pulsa la tecla K (o el botón ELEVAR) antes de tirar para lanzar el disco por los aires por encima de defensas y porteros.',
    missionLabel: 'Pulsa el botón ELEVAR',
    requiredAction: 'lob',
  },
  {
    id: 'switch_gk',
    speaker: 'thor',
    title: 'Paso 6: Portero y CAMBIAR',
    touchText:
      '¡Tu PORTERO ya está en tu portería! Recuerda: los porteros NUNCA pueden salir de su área y sus stats son fijas por rareza. Ahora pulsa CAMBIAR para pasar el control a tu compañero.',
    pcText:
      '¡Tu PORTERO ya está en tu portería! Recuerda: los porteros NUNCA salen de su área y sus stats son fijas por rareza. Pulsa TAB o C (o CAMBIAR) para cambiar de Vengador.',
    missionLabel: 'Cambia de Vengador con CAMBIAR',
    requiredAction: 'switch',
  },
  {
    id: 'tackle',
    speaker: 'doom',
    title: 'Paso 7: ¡Aparece un rival! (RACHA)',
    touchText:
      '¡Ha entrado un rival con el disco! Pulsa RACHA para lanzarte en una entrada deslizante y robárselo. ¡Ojo! Golpear por detrás o contra la valla hará que el Árbitro pite FALTA.',
    pcText:
      '¡Ha entrado un rival con el disco! Pulsa ESPACIO (o RACHA) para hacer una entrada deslizante y robárselo. ¡Cuidado! Golpear por detrás o contra la valla provoca FALTA del Árbitro.',
    missionLabel: 'Haz una entrada con RACHA',
    requiredAction: 'tackle',
  },
  {
    id: 'set_pieces',
    speaker: 'thor',
    title: 'Paso 8: Balones Parados y Penaltis',
    touchText:
      'En partidos reales, si el disco sale (saque de banda, córner, puerta o falta) queda parado y DEBES pasar a un compañero sin moverte. En penaltis, apunta a una esquina o desliza para parar.',
    pcText:
      'En partidos reales, si el disco sale (saque de banda, córner, puerta o falta) queda parado y DEBES pasar a un compañero sin moverte. En penaltis, apunta a una esquina o usa ↑/↓ para parar.',
  },
  {
    id: 'ability',
    speaker: 'doom',
    title: 'Paso 9: ¡Desata tu Superpoder!',
    touchText:
      'Al pasar, tirar y robar llenas tu barra de PODER al 100%. ¡Te la he recargado ahora mismo! Pulsa el botón de Habilidad para activar el poder único de tu Vengador.',
    pcText:
      'Al pasar, tirar y robar llenas tu barra de PODER al 100%. ¡Te la he recargado ahora mismo! Pulsa Q o E (o el botón de Habilidad) para activar tu superpoder.',
    missionLabel: 'Activa tu Superpoder al 100%',
    requiredAction: 'ability',
  },
  {
    id: 'cards_double',
    speaker: 'thor',
    title: 'Paso 10: Cartas y Goles x2',
    touchText:
      'Antes de cada partido contra la IA eliges 1 de 3 CARTAS secretas. ¡Pulsa el botón CARTA arriba a la izquierda para probarla! Y recuerda: en los últimos 30 segundos activo GOLES x2.',
    pcText:
      'Antes de cada partido contra la IA eliges 1 de 3 CARTAS secretas. ¡Pulsa R (o el botón CARTA arriba a la izquierda) para probarla! Y en los últimos 30 segundos activo GOLES x2.',
    missionLabel: 'Activa tu CARTA modificadora',
    requiredAction: 'card',
  },
  {
    id: 'score_goal',
    speaker: 'doom',
    title: 'Paso 11: ¡Portero rival y a por el GOL!',
    touchText:
      '¡Ahora ha aparecido el portero rival! Lleva el disco hacia la portería derecha, mantén arrastrado el lado DERECHO para cargar un tiro potente y mete tu primer gol.',
    pcText:
      '¡Ahora ha aparecido el portero rival! Lleva el disco hacia la portería derecha, mantén CLIC IZQUIERDO para cargar un tiro potente y mete tu primer gol.',
    missionLabel: 'Marca 1 gol en la portería derecha',
    requiredAction: 'goal',
  },
  {
    id: 'progression_final',
    speaker: 'thor',
    title: '¡Listo para partidos 5v5!',
    touchText:
      '¡Digno del Mjölnir! Los partidos son 5v5 al mejor de 3 goles o 2 tiempos (3:00). En el Menú abre Sobres, sube héroes a Nivel 10 MAX, avanza en Trofeos y juega ONLINE 1v1 (sin pausa) para subir rangos cada 50 copas. En Ajustes puedes mover tus botones.',
    pcText:
      '¡Digno del Mjölnir! Los partidos son 5v5 al mejor de 3 goles o 2 tiempos (3:00). En el Menú abre Sobres, sube héroes a Nivel 10 MAX, avanza en Trofeos y juega ONLINE 1v1 (sin pausa) para subir rangos cada 50 copas. En Ajustes puedes editar controles.',
  },
];

interface InteractiveTutorialOverlayProps {
  stepIndex: number;
  stepCompleted: boolean;
  isTouchMode: boolean;
  onNext: () => void;
  onSkip: () => void;
}

export function InteractiveTutorialOverlay({
  stepIndex,
  stepCompleted,
  isTouchMode,
  onNext,
  onSkip,
}: InteractiveTutorialOverlayProps) {
  const compact = useIsCompactMobile();
  const step = TUTORIAL_STEPS[stepIndex] ?? TUTORIAL_STEPS[0];
  const isLast = stepIndex >= TUTORIAL_STEPS.length - 1;
  const isThor = step.speaker === 'thor';

  const thorChar = ANIMAL_BY_ID['thor'];
  const doomChar = ANIMAL_BY_ID['doctor-doom'];
  const speakerChar = isThor ? thorChar : doomChar;

  const text = isTouchMode ? step.touchText : step.pcText;
  const hasMission = Boolean(step.requiredAction);

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-40 flex justify-center px-2 ${
        compact ? 'top-9' : 'top-13 sm:top-15'
      }`}
    >
      <div
        className={`pointer-events-auto relative w-full flex items-end gap-2 sm:gap-3 ${
          compact ? 'max-w-[540px]' : 'max-w-2xl'
        } ${isThor ? 'flex-row' : 'flex-row-reverse'}`}
      >
        {/* Speaking Character Portrait Frame (Thor on Left / Doctor Doom on Right) */}
        {speakerChar && (
          <div
            className={`relative shrink-0 flex flex-col items-center rounded-sm border-2 shadow-2xl ${
              isThor
                ? 'bg-gradient-to-b from-sky-900 via-[#0E2247] to-[#08132B] border-sky-300 shadow-[0_0_18px_rgba(56,189,248,0.45)]'
                : 'bg-gradient-to-b from-emerald-900 via-[#0C2B1E] to-[#071912] border-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.45)]'
            } ${compact ? 'p-1 w-14' : 'p-1.5 w-20 sm:w-24'}`}
          >
            <PixelAnimalCanvas
              player={speakerChar}
              size={compact ? 42 : 66}
              animate
              action={stepCompleted ? 'celebrate' : 'idle'}
              facing={isThor ? 1 : -1}
            />
            <span
              className={`font-pixel text-center leading-none mt-0.5 truncate w-full ${
                isThor ? 'text-sky-200' : 'text-emerald-300'
              } ${compact ? 'text-[6.5px]' : 'text-[8px] sm:text-[9px]'}`}
            >
              {isThor ? 'THOR' : 'DR. DOOM'}
            </span>
          </div>
        )}

        {/* Comic-Book Speech Bubble ("Bocadillo") */}
        <div
          className={`relative flex-1 min-w-0 rounded-md border-2 shadow-2xl ${
            isThor
              ? 'bg-[#F8FAFC] border-sky-500 text-slate-900'
              : 'bg-[#F3FBF6] border-emerald-600 text-slate-900'
          } ${compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2.5 sm:px-4 sm:py-3'}`}
        >
          {/* Triangular Comic Speech Tail pointing cleanly toward Thor (left) or Doctor Doom (right) */}
          <div
            aria-hidden="true"
            className={`absolute bottom-3 w-3 h-3 rotate-45 border-2 ${
              isThor
                ? '-left-[7px] bg-[#F8FAFC] border-sky-500 border-r-0 border-t-0'
                : '-right-[7px] bg-[#F3FBF6] border-emerald-600 border-l-0 border-b-0'
            }`}
          />

          {/* Top Row: Speaker Name + Step Counter + Skip Button */}
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`font-pixel truncate ${
                  isThor ? 'text-sky-700' : 'text-emerald-800'
                } ${compact ? 'text-[8px]' : 'text-[10px] sm:text-[11px]'}`}
              >
                {step.title}
              </span>
              <span className="font-mono text-[9px] text-slate-500 tabular-nums shrink-0">
                {stepIndex + 1}/{TUTORIAL_STEPS.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSkip();
              }}
              className={`flex items-center gap-1 font-pixel rounded-sm border border-slate-400 bg-slate-200 hover:bg-rose-600 hover:text-white hover:border-rose-700 text-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                compact ? 'px-1.5 py-0.5 text-[7px]' : 'px-2 py-1 text-[8px]'
              }`}
            >
              <FastForward className="w-2.5 h-2.5" />
              <span>SALTAR</span>
            </button>
          </div>

          {/* Speech Bubble Body Text */}
          <p
            className={`leading-snug text-slate-800 font-medium ${
              compact ? 'text-[10px]' : 'text-xs sm:text-[13px]'
            }`}
          >
            {text}
          </p>

          {/* Bottom Row: Live Interactive Mission Indicator + Next / Finish CTA */}
          <div className="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t border-slate-300/80">
            <div className="min-w-0 flex-1">
              {hasMission ? (
                <div
                  className={`inline-flex items-center gap-1 font-mono font-bold truncate max-w-full ${
                    stepCompleted ? 'text-emerald-700' : 'text-amber-700'
                  } ${compact ? 'text-[9px]' : 'text-[11px]'}`}
                >
                  {stepCompleted ? (
                    <Check className="w-3.5 h-3.5 shrink-0 text-emerald-600 stroke-[3]" />
                  ) : (
                    <Target className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                  )}
                  <span className="truncate">
                    {stepCompleted
                      ? `¡Hecho! ${step.missionLabel}`
                      : `Prueba ahora: ${step.missionLabel}`}
                  </span>
                </div>
              ) : (
                <div
                  className={`font-mono text-slate-500 truncate ${
                    compact ? 'text-[8px]' : 'text-[10px]'
                  }`}
                >
                  Puedes seguir patinando libremente mientras lees
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNext();
              }}
              className={`flex items-center gap-1 font-pixel rounded-sm border-2 transition-transform active:scale-95 cursor-pointer whitespace-nowrap shrink-0 ${
                isLast
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border-emerald-800 shadow-md'
                  : stepCompleted || !hasMission
                    ? isThor
                      ? 'bg-sky-500 hover:bg-sky-400 text-white border-sky-800 shadow-sm'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-900 shadow-sm'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-950'
              } ${compact ? 'px-2 py-1 text-[8px]' : 'px-3 py-1.5 text-[9px] sm:text-[10px]'}`}
            >
              {isLast ? (
                <>
                  <Sparkles className="w-3 h-3" />
                  <span>¡A JUGAR!</span>
                </>
              ) : (
                <>
                  <span>{stepCompleted || !hasMission ? 'SIGUIENTE' : 'CONTINUAR'}</span>
                  <ChevronRight className="w-3 h-3" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
