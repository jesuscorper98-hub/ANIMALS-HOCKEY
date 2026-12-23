import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Globe, ShieldAlert, Swords, X } from 'lucide-react';
import { ANIMAL_BY_ID } from '../data/animals';
import { drawAnimalHockeySprite, type SpriteAction } from '../game/pixelSpriteEngine';
import {
  startOnlineMatchmaking,
  type MatchmakingController,
} from '../game/onlineMatchService';
import { soundEngine } from '../game/soundEngine';
import type { OnlineMatchSession, OnlinePlayerPublicProfile } from '../types/game';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface OnlineMatchmakingScreenProps {
  localProfile: OnlinePlayerPublicProfile;
  onMatchFound: (session: OnlineMatchSession) => void;
  onCancel: () => void;
}

const MATCHMAKING_TIPS: string[] = [
  'En cualquier balón parado (puerta, córner, banda o falta) el disco se detiene en el punto y debes pasar sin moverte para sacar.',
  'Los partidos Online son contra personas reales: no se pueden pausar ni detener hasta que acabe el encuentro.',
  'Los porteros nunca pueden salir de su área azul; aprovecha sus pases rápidos para montar contraataques.',
  'Sube a tus Vengadores hasta Nivel 10 MAX en la pestaña Héroes usando Monedas y Martillos de Thor.',
  'Mantén pulsado ELEVAR antes de soltar el joystick derecho para lanzar vaselinas por encima de la defensa.',
  'El centro atrás ("pase de la muerte") desde la banda hacia el punto de penalti aumenta mucho la precisión del tiro.',
  'Cambiar de jugador en defensa con Q o el botón CAMBIAR te permite cerrar huecos y presionar al portador del disco.',
  'Cuidado con las entradas por detrás: el árbitro puede pitar falta, penalti o enviarte al banco de castigo.',
  'Guarda la habilidad especial de tus Vengadores para el momento clave frente a la portería rival.',
  'Los invitados pueden jugar Online con su ID automático; inicia sesión con Google si quieres personalizar tu nombre y foto.',
  'Cada Vengador tiene un estilo distinto: combina tanques con fuerza alta y extremos veloces en tu táctica.',
  'El primer jugador en llegar a 3 goles o liderar el marcador al terminar los 3 minutos gana el partido Online.',
];

interface DuelSceneDef {
  leftId: string;
  rightId: string;
  leftColor: string;
  rightColor: string;
  kind: 'thor_thanos' | 'iron_cap' | 'spidey_venom' | 'strange_scarlet';
  label: string;
}

const DUEL_SCENES: DuelSceneDef[] = [
  {
    leftId: 'thor',
    rightId: 'thanos',
    leftColor: '#38BDF8',
    rightColor: '#C084FC',
    kind: 'thor_thanos',
    label: 'THOR vs THANOS',
  },
  {
    leftId: 'iron-man',
    rightId: 'captain-america',
    leftColor: '#38BDF8',
    rightColor: '#EF4444',
    kind: 'iron_cap',
    label: 'IRON MAN vs CAPITÁN AMÉRICA',
  },
  {
    leftId: 'spider-man',
    rightId: 'venom',
    leftColor: '#F43F5E',
    rightColor: '#A855F7',
    kind: 'spidey_venom',
    label: 'SPIDER-MAN vs VENOM',
  },
  {
    leftId: 'doctor-strange',
    rightId: 'scarlet-witch',
    leftColor: '#F59E0B',
    rightColor: '#EF4444',
    kind: 'strange_scarlet',
    label: 'DR. STRANGE vs SCARLET WITCH',
  },
];

function formatElapsed(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function drawJaggedBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  seed: number,
) {
  const segs = 9;
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const jitter = Math.sin(seed * 13.7 + i * 4.3) * 20;
    ctx.lineTo(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t + jitter);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function OnlineMatchmakingScreen({
  localProfile,
  onMatchFound,
  onCancel,
}: OnlineMatchmakingScreenProps) {
  const compact = useIsCompactMobile();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<MatchmakingController | null>(null);
  const foundTimerRef = useRef<number | null>(null);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [tipIndex, setTipIndex] = useState(() => Math.floor(Math.random() * MATCHMAKING_TIPS.length));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [matchedSession, setMatchedSession] = useState<OnlineMatchSession | null>(null);
  const [launchCountdown, setLaunchCountdown] = useState(3);
  const [retryToken, setRetryToken] = useState(0);

  const onMatchFoundRef = useRef(onMatchFound);
  useEffect(() => {
    onMatchFoundRef.current = onMatchFound;
  }, [onMatchFound]);

  const localProfileRef = useRef(localProfile);
  useEffect(() => {
    localProfileRef.current = localProfile;
  }, [localProfile]);

  // 1. Live elapsed wait counter (ticks every 1 second while searching)
  useEffect(() => {
    if (matchedSession) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [matchedSession]);

  // 2. Rotating gameplay tips every 10 seconds exact
  useEffect(() => {
    const id = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % MATCHMAKING_TIPS.length);
    }, 10_000);
    return () => window.clearInterval(id);
  }, []);

  // 3. Real-time Firebase zero-bot matchmaking queue (keyed strictly by playerId + retryToken)
  useEffect(() => {
    setErrorMsg(null);
    let active = true;

    const ctrl = startOnlineMatchmaking({
      localProfile: localProfileRef.current,
      onMatched: (session) => {
        if (!active) return;
        soundEngine.playGoalHorn();
        setMatchedSession(session);
        setLaunchCountdown(3);
      },
      onError: (msg) => {
        if (!active) return;
        setErrorMsg(msg);
      },
    });
    controllerRef.current = ctrl;

    const handleBeforeUnload = () => {
      void ctrl.cancel();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      active = false;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      void ctrl.cancel();
      controllerRef.current = null;
    };
  }, [localProfile.playerId, retryToken]);

  // 4. Brief dramatic 2.4s VS reveal before entering live online match
  useEffect(() => {
    if (!matchedSession) return;
    let remaining = 2;
    setLaunchCountdown(3);
    const stepTimer = window.setInterval(() => {
      if (remaining > 0) {
        soundEngine.playClick();
        setLaunchCountdown(remaining);
        remaining -= 1;
      }
    }, 800);

    foundTimerRef.current = window.setTimeout(() => {
      onMatchFoundRef.current(matchedSession);
    }, 2400);

    return () => {
      window.clearInterval(stepTimer);
      if (foundTimerRef.current !== null) {
        window.clearTimeout(foundTimerRef.current);
        foundTimerRef.current = null;
      }
    };
  }, [matchedSession]);

  // 5. Full-screen 60fps 2D Pixel-Art Avengers Live Battle Canvas!
  const duelFighters = useMemo(
    () =>
      DUEL_SCENES.map((scene) => ({
        ...scene,
        leftPlayer: ANIMAL_BY_ID[scene.leftId] ?? ANIMAL_BY_ID['spider-man'],
        rightPlayer: ANIMAL_BY_ID[scene.rightId] ?? ANIMAL_BY_ID['thanos'],
      })),
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 960;
    const H = 540;
    canvas.width = W;
    canvas.height = H;

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      const elapsed = (nowMs - startMs) / 1000;
      const duelDuration = 7.5;
      const duelIdx = Math.floor(elapsed / duelDuration) % duelFighters.length;
      const dtLocal = elapsed % duelDuration;
      const duel = duelFighters[duelIdx];

      ctx.imageSmoothingEnabled = false;

      // Dark Marvel Arena Night Sky
      const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#040713');
      bgGrad.addColorStop(0.58, '#0B132B');
      bgGrad.addColorStop(1, '#060A18');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle arena stadium spotlights
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = duel.leftColor;
      ctx.beginPath();
      ctx.moveTo(140, 0);
      ctx.lineTo(360, H);
      ctx.lineTo(40, H);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = duel.rightColor;
      ctx.beginPath();
      ctx.moveTo(W - 140, 0);
      ctx.lineTo(W - 40, H);
      ctx.lineTo(W - 360, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Pixel stars / cosmic embers drifting upward
      for (let i = 0; i < 38; i++) {
        const sx = (i * 97 + Math.floor(elapsed * (16 + (i % 4) * 8))) % W;
        const sy = (H - ((i * 61 + Math.floor(elapsed * (24 + (i % 5) * 9))) % H)) % H;
        ctx.fillStyle = i % 3 === 0 ? duel.leftColor : i % 3 === 1 ? duel.rightColor : '#FDE047';
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(elapsed * 4 + i);
        ctx.fillRect(sx, sy, i % 2 === 0 ? 4 : 3, i % 2 === 0 ? 4 : 3);
      }
      ctx.globalAlpha = 1;

      // Dark reflective ice arena floor
      const floorY = 396;
      ctx.fillStyle = '#0D1B38';
      ctx.fillRect(0, floorY, W, H - floorY);
      ctx.fillStyle = '#1E3A8A';
      ctx.fillRect(0, floorY, W, 4);
      // Center clash line on ice
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(W / 2 - 4, floorY + 4, 8, H - floorY);

      // Clash rhythm cycle (every 1.85s: windup -> clash explosion -> recoil -> counter-attack!)
      const cycle = (dtLocal % 1.85) / 1.85;
      const clashImpact = cycle > 0.42 && cycle < 0.72;
      const dashFactor =
        cycle < 0.42
          ? cycle / 0.42
          : cycle < 0.72
            ? 1
            : Math.max(0, 1 - (cycle - 0.72) / 0.28);

      const shakeX = clashImpact ? Math.round(Math.sin(elapsed * 70) * 6) : 0;
      const shakeY = clashImpact ? Math.round(Math.cos(elapsed * 65) * 4) : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // Dynamic combatant positions
      const baseLeftX = 215 + dashFactor * 125;
      const baseRightX = W - 215 - dashFactor * 125;
      const leftHover =
        duel.kind === 'iron_cap' || duel.kind === 'strange_scarlet'
          ? Math.sin(elapsed * 5.2) * 16 - 18
          : clashImpact
            ? -14
            : 0;
      const rightHover =
        duel.kind === 'strange_scarlet'
          ? Math.cos(elapsed * 5.0) * 16 - 18
          : clashImpact
            ? -12
            : 0;

      const leftY = floorY - 26 + leftHover;
      const rightY = floorY - 26 + rightHover;

      // Ground shadows under combatants
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(Math.round(baseLeftX - 42), floorY + 6, 84, 14);
      ctx.fillRect(Math.round(baseRightX - 42), floorY + 6, 84, 14);

      // Draw Left & Right Combatants using our 2x HD pixel sprite engine
      const leftAction: SpriteAction = clashImpact ? 'shoot' : dashFactor > 0.35 ? 'skate' : 'idle';
      const rightAction: SpriteAction = clashImpact ? 'tackle' : dashFactor > 0.35 ? 'skate' : 'idle';

      drawAnimalHockeySprite(ctx, duel.leftPlayer, baseLeftX, leftY, 16, elapsed * 1.4, {
        facing: 1,
        action: leftAction,
        abilityActive: clashImpact,
      });

      drawAnimalHockeySprite(ctx, duel.rightPlayer, baseRightX, rightY, 16, elapsed * 1.4 + 0.4, {
        facing: -1,
        action: rightAction,
        abilityActive: clashImpact,
      });

      // Signature Weapon Clashes & Pixel Special Effects between the two Avengers!
      const midX = (baseLeftX + baseRightX) / 2;
      const midY = floorY - 58;

      if (duel.kind === 'thor_thanos') {
        // Thor sky lightning & Mjolnir bolt vs Thanos 6-Infinity-Stone cosmic beam
        if (cycle > 0.18) {
          drawJaggedBolt(ctx, baseLeftX + 26, leftY - 24, midX, midY, '#38BDF8', elapsed * 3);
          if (clashImpact) {
            drawJaggedBolt(ctx, midX, 0, midX, floorY, '#7DD3FC', elapsed * 5);
          }
          // Thanos purple/gold gauntlet beam
          const stoneColors = ['#A855F7', '#F59E0B', '#EF4444', '#3B82F6', '#22C55E', '#F97316'];
          ctx.fillStyle = '#A855F7';
          ctx.fillRect(Math.round(midX), Math.round(midY - 12), Math.round(baseRightX - midX - 24), 24);
          ctx.fillStyle = '#F5D0FE';
          ctx.fillRect(Math.round(midX), Math.round(midY - 5), Math.round(baseRightX - midX - 24), 10);
          for (let s = 0; s < 6; s++) {
            const ang = elapsed * 5 + (s / 6) * Math.PI * 2;
            ctx.fillStyle = stoneColors[s];
            ctx.fillRect(
              Math.round(baseRightX - 30 + Math.cos(ang) * 26),
              Math.round(rightY - 24 + Math.sin(ang) * 26),
              8,
              8,
            );
          }
        }
      } else if (duel.kind === 'iron_cap') {
        // Iron Man cyan Unibeam laser deflected by Captain America's spinning Vibranium Shield!
        if (cycle > 0.18) {
          ctx.fillStyle = '#0284C7';
          ctx.fillRect(Math.round(baseLeftX + 24), Math.round(leftY - 34), Math.round(midX - baseLeftX - 24), 22);
          ctx.fillStyle = '#E0F2FE';
          ctx.fillRect(Math.round(baseLeftX + 24), Math.round(leftY - 27), Math.round(midX - baseLeftX - 24), 8);

          // Spinning Vibranium Shield at clash point
          const shieldX = Math.round(midX + 12);
          const shieldY = Math.round(leftY - 24);
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(shieldX - 22, shieldY - 22, 44, 44);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(shieldX - 15, shieldY - 15, 30, 30);
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(shieldX - 9, shieldY - 9, 18, 18);
          ctx.fillStyle = '#1D4ED8';
          ctx.fillRect(shieldX - 5, shieldY - 5, 10, 10);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(shieldX - 2, shieldY - 2, 4, 4);
        }
      } else if (duel.kind === 'spidey_venom') {
        // Criss-cross pixel web streams vs jagged purple/black symbiote tendrils
        if (cycle > 0.16) {
          ctx.strokeStyle = '#F8FAFC';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(baseLeftX + 24, leftY - 28);
          ctx.lineTo(midX + 16, midY - 12);
          ctx.moveTo(baseLeftX + 24, leftY - 14);
          ctx.lineTo(midX + 16, midY + 14);
          ctx.stroke();

          for (let t = 0; t < 3; t++) {
            drawJaggedBolt(
              ctx,
              baseRightX - 24,
              rightY - 34 + t * 18,
              midX - 10,
              midY - 18 + t * 18,
              t % 2 === 0 ? '#7E22CE' : '#1E1B4B',
              elapsed * 4 + t,
            );
          }
        }
      } else {
        // Doctor Strange spinning Eldritch Mandala vs Scarlet Witch Chaos Hex bolts!
        if (cycle > 0.15) {
          const mandalaX = Math.round(baseLeftX + 68);
          const mandalaY = Math.round(leftY - 24);
          ctx.save();
          ctx.translate(mandalaX, mandalaY);
          ctx.rotate(elapsed * 4.5);
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 4;
          ctx.strokeRect(-28, -28, 56, 56);
          ctx.rotate(Math.PI / 4);
          ctx.strokeStyle = '#FDE047';
          ctx.strokeRect(-24, -24, 48, 48);
          ctx.restore();

          drawJaggedBolt(ctx, mandalaX + 24, mandalaY, midX, midY, '#F59E0B', elapsed * 4);
          drawJaggedBolt(ctx, baseRightX - 24, rightY - 26, midX, midY, '#EF4444', elapsed * 4.5 + 2);
        }
      }

      // Big Mid-Air Pixel Impact Clash Explosion & Flying Sparks
      if (clashImpact) {
        const pulse = (cycle - 0.42) / 0.3;
        const r = Math.round(22 + pulse * 64);
        ctx.save();
        ctx.globalAlpha = Math.max(0.15, 1 - pulse * 0.85);
        ctx.strokeStyle = duel.leftColor;
        ctx.lineWidth = 5;
        ctx.strokeRect(Math.round(midX - r), Math.round(midY - r), r * 2, r * 2);
        ctx.strokeStyle = duel.rightColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(
          Math.round(midX - r * 0.68),
          Math.round(midY - r * 0.68),
          Math.round(r * 1.36),
          Math.round(r * 1.36),
        );
        ctx.fillStyle = '#FFFFFF';
        const core = Math.round(22 * (1 - pulse * 0.55));
        ctx.fillRect(Math.round(midX - core), Math.round(midY - core), core * 2, core * 2);

        for (let k = 0; k < 14; k++) {
          const ang = (k / 14) * Math.PI * 2 + elapsed * 3;
          const dist = 18 + pulse * (78 + (k % 3) * 28);
          const sx = Math.round(midX + Math.cos(ang) * dist);
          const sy = Math.round(midY + Math.sin(ang) * dist);
          ctx.fillStyle = k % 3 === 0 ? '#FFFFFF' : k % 2 === 0 ? duel.leftColor : duel.rightColor;
          ctx.fillRect(sx - 4, sy - 4, 8, 8);
        }
        ctx.restore();
      }

      ctx.restore();

      // Subtle duel caption in top-left of canvas
      ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`COMBATE EN DIRECTO · ${duel.label}`, 20, 26);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [duelFighters]);

  const handleCancelClick = async () => {
    soundEngine.playClick();
    if (controllerRef.current) {
      await controllerRef.current.cancel();
    }
    onCancel();
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#040814] text-white overflow-hidden select-none">
      {/* Live 60fps 2D Pixel-Art Avengers Battle Canvas Background */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <canvas
          ref={canvasRef}
          className="w-full h-full object-cover opacity-85 pixel-art"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#040814]/80 via-[#040814]/35 to-[#040814]/92" />
      </div>

      {/* Top Bar: Online Badge + Cancel Button */}
      <div className="relative z-10 flex items-center justify-between px-3 sm:px-6 pt-2.5 sm:pt-4 shrink-0">
        <div className="flex items-center gap-2 bg-[#0B1226]/90 border border-sky-400/50 px-3 py-1.5 rounded-sm">
          <Globe className="w-4 h-4 text-emerald-400 animate-pulse" />
          <span className="font-pixel text-[9px] sm:text-xs text-sky-200">
            MODO ONLINE · 1V1 REAL
          </span>
        </div>

        {!matchedSession && (
          <button
            type="button"
            onClick={handleCancelClick}
            className="flex items-center gap-1.5 px-3 sm:px-4 py-1.5 bg-rose-600/90 hover:bg-rose-500 text-white font-pixel text-[9px] sm:text-xs border-2 border-white/80 rounded-sm shadow-lg cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>CANCELAR</span>
          </button>
        )}
      </div>

      {/* Center Matchmaking Card */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 sm:px-6 text-center">
        {/* Player VS Opponent Matchup Strip */}
        <div
          className={`flex items-center justify-center gap-3 sm:gap-6 mb-3 sm:mb-4 ${
            compact ? 'scale-90' : ''
          }`}
        >
          {/* Local Player */}
          <div className="flex items-center gap-2 bg-[#0B1329]/92 border-2 border-sky-400 px-3 py-2 rounded-sm shadow-xl min-w-[150px] sm:min-w-[195px]">
            <PlayerAvatarBadge
              avatarType={localProfile.avatarType}
              avatarValue={localProfile.avatarValue}
              size={compact ? 32 : 42}
            />
            <div className="text-left min-w-0">
              <div className="font-mono text-[9px] text-sky-300 font-bold">TÚ</div>
              <div className="font-mono font-bold text-xs sm:text-sm text-white truncate">
                @{localProfile.username}
              </div>
              <div className="font-mono text-[10px] text-amber-300 font-bold">
                {localProfile.playerTag}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center">
            <Swords className="w-6 h-6 sm:w-8 sm:h-8 text-amber-400 drop-shadow-[0_0_12px_rgba(251,191,36,0.75)]" />
            <span className="font-pixel text-[9px] text-amber-300 mt-0.5">VS</span>
          </div>

          {/* Real Opponent Slot */}
          <div
            className={`flex items-center gap-2 bg-[#0B1329]/92 border-2 px-3 py-2 rounded-sm shadow-xl min-w-[150px] sm:min-w-[195px] transition-colors ${
              matchedSession ? 'border-emerald-400' : 'border-rose-500/70'
            }`}
          >
            {matchedSession ? (
              <>
                <PlayerAvatarBadge
                  avatarType={matchedSession.opponent.avatarType}
                  avatarValue={matchedSession.opponent.avatarValue}
                  size={compact ? 32 : 42}
                />
                <div className="text-left min-w-0">
                  <div className="font-mono text-[9px] text-emerald-300 font-bold">
                    RIVAL REAL
                  </div>
                  <div className="font-mono font-bold text-xs sm:text-sm text-white truncate">
                    @{matchedSession.opponent.username}
                  </div>
                  <div className="font-mono text-[10px] text-amber-300 font-bold">
                    {matchedSession.opponent.playerTag}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-sm bg-rose-500/20 border border-rose-400/60 flex items-center justify-center font-pixel text-base text-rose-300 animate-pulse shrink-0">
                  ?
                </div>
                <div className="text-left min-w-0">
                  <div className="font-mono text-[9px] text-rose-300 font-bold">RIVAL</div>
                  <div className="font-mono font-bold text-xs sm:text-sm text-slate-300">
                    Esperando jugador...
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">#??????</div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Main Headline in the Middle */}
        <div className="bg-[#070D1F]/88 border-2 border-white/20 px-5 sm:px-8 py-3 sm:py-4 rounded-sm shadow-2xl max-w-lg w-full">
          {matchedSession ? (
            <>
              <div className="font-pixel text-emerald-300 text-sm sm:text-xl tracking-wider animate-pulse">
                ¡RIVAL ENCONTRADO!
              </div>
              <div className="font-mono text-xs sm:text-sm text-slate-200 mt-1.5">
                Iniciando partido real contra{' '}
                <span className="text-amber-300 font-bold">
                  @{matchedSession.opponent.username} ({matchedSession.opponent.playerTag})
                </span>{' '}
                en <span className="font-pixel text-white">{launchCountdown}</span>...
              </div>
            </>
          ) : (
            <>
              <h2
                className={`font-pixel text-white tracking-wider drop-shadow-[0_0_16px_rgba(56,189,248,0.7)] ${
                  compact ? 'text-sm' : 'text-lg sm:text-2xl'
                }`}
              >
                BUSCANDO RIVALES
              </h2>

              {/* Live Waiting Elapsed Timer */}
              <div className="mt-2 inline-flex items-center gap-2 bg-[#111B38] border border-sky-400/50 px-3.5 py-1 rounded-sm">
                <Clock className="w-4 h-4 text-sky-300" />
                <span className="font-mono text-[10px] sm:text-xs text-slate-300">
                  TIEMPO ESPERANDO:
                </span>
                <span className="font-mono font-bold text-sm sm:text-base text-amber-300 tabular-nums">
                  {formatElapsed(elapsedSec)}
                </span>
              </div>

              <div className="mt-2 font-mono text-[10px] sm:text-xs text-slate-300/90">
                Solo jugadores reales (sin bots) · Partidos en vivo sin pausa
              </div>

              {errorMsg && (
                <div className="mt-2.5 flex items-center justify-center gap-2 bg-rose-950/90 border border-rose-400/70 px-3 py-1.5 rounded-sm text-rose-200 text-xs">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                  <button
                    type="button"
                    onClick={() => setRetryToken((t) => t + 1)}
                    className="ml-1 px-2 py-0.5 bg-amber-400 text-slate-950 font-pixel text-[8px] rounded-sm cursor-pointer"
                  >
                    REINTENTAR
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Bottom Small Tips Strip — Rotates Automatically Every 10 Seconds */}
      <div className="relative z-10 px-3 sm:px-6 pb-2.5 sm:pb-4 shrink-0">
        <div className="max-w-3xl mx-auto bg-[#070C1B]/92 border border-amber-400/40 rounded-sm px-3.5 py-2 shadow-xl">
          <div className="flex items-center gap-2">
            <span className="font-pixel text-[8px] sm:text-[9px] text-amber-300 shrink-0 tracking-wider">
              CONSEJO:
            </span>
            <p
              key={tipIndex}
              className="text-[11px] sm:text-xs text-slate-200 leading-snug text-left flex-1"
            >
              {MATCHMAKING_TIPS[tipIndex]}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
