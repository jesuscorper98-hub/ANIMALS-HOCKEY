import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import { ANIMAL_BY_ID, DEFAULT_LINEUP, RARITY_META } from '../data/animals';
import type {
  AnimalPlayer,
  LineupReviewResult,
  LineupSlot,
  Rarity,
} from '../types/game';
import { drawAnimalHockeySprite } from '../game/pixelSpriteEngine';
import { soundEngine } from '../game/soundEngine';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { MAX_CHARACTER_LEVEL } from '../game/progression';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface LineupScreenProps {
  lineup: LineupSlot[];
  unlockedIds: string[];
  difficulty: Rarity;
  leveledById: Record<string, AnimalPlayer>;
  onChangeLineup: (next: LineupSlot[]) => void;
}

const STYLE_LABELS: Record<string, string> = {
  blitz_ofensivo: 'Blitz Ofensivo',
  muralla_glacial: 'Muralla Glacial',
  contraataque_veloz: 'Contraataque Veloz',
  presion_fisica: 'Presión Física',
  equilibrado_clasico: 'Equilibrado Clásico',
};

export function LineupScreen({
  lineup,
  unlockedIds,
  difficulty,
  leveledById,
  onChangeLineup,
}: LineupScreenProps) {
  const compact = useIsCompactMobile();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [lookingSlotIdx, setLookingSlotIdx] = useState<number | null>(null);
  const [activeSwapSlot, setActiveSwapSlot] = useState<number>(0);
  const [hoveredBenchId, setHoveredBenchId] = useState<string | null>(null);

  // Gemini Decision 2 Tactical Lineup Review state
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewResult, setReviewResult] = useState<LineupReviewResult | null>(null);

  const lookTimeoutRef = useRef<number | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const swapBurstRef = useRef<
    Array<{
      nx: number;
      ny: number;
      color: string;
      bornAt: number;
      particles: Array<{ angle: number; speed: number; size: number }>;
    }>
  >([]);

  const spawnRinkBurst = (nx: number, ny: number, color: string) => {
    const particles = Array.from({ length: 14 }, (_, i) => ({
      angle: (Math.PI * 2 * i) / 14 + (i % 2 === 0 ? 0.12 : -0.08),
      speed: 38 + (i % 4) * 14,
      size: i % 3 === 0 ? 4 : 3,
    }));
    swapBurstRef.current.push({
      nx,
      ny,
      color,
      bornAt: performance.now(),
      particles,
    });
    if (swapBurstRef.current.length > 6) {
      swapBurstRef.current.shift();
    }
  };

  const lineupPlayers = useMemo(
    () =>
      lineup
        .map((slot) => ({ slot, player: leveledById[slot.playerId] ?? ANIMAL_BY_ID[slot.playerId] }))
        .filter((x): x is { slot: LineupSlot; player: AnimalPlayer } => Boolean(x.player)),
    [lineup, leveledById],
  );

  const unlockedPlayers = useMemo(
    () =>
      unlockedIds
        .map((id) => leveledById[id] ?? ANIMAL_BY_ID[id])
        .filter(Boolean) as AnimalPlayer[],
    [unlockedIds, leveledById],
  );

  const lineupIds = useMemo(() => new Set(lineup.map((s) => s.playerId)), [lineup]);

  // Live 2D Pixel-Art Half Hockey Rink Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 560;
    const H = 360;
    canvas.width = W;
    canvas.height = H;

    let rafId = 0;

    const drawRink = (now: number) => {
      const t = now / 1000;
      ctx.imageSmoothingEnabled = false;

      // Dark arena frame
      ctx.fillStyle = '#071324';
      ctx.fillRect(0, 0, W, H);

      // Rink boards
      const rx = 18;
      const ry = 18;
      const rw = W - 36;
      const rh = H - 36;

      ctx.fillStyle = '#1E40AF';
      ctx.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
      ctx.fillStyle = '#E2F1FC';
      ctx.fillRect(rx, ry, rw, rh);

      // Ice surface (half rink: left = own goal, right = midfield center line)
      const ix = rx + 6;
      const iy = ry + 6;
      const iw = rw - 12;
      const ih = rh - 12;
      ctx.fillStyle = '#CFEBFF';
      ctx.fillRect(ix, iy, iw, ih);

      // Ice gloss bands
      ctx.fillStyle = '#DEF3FF';
      ctx.fillRect(ix + 34, iy, 60, ih);
      ctx.fillRect(ix + 210, iy, 80, ih);
      ctx.fillRect(ix + 390, iy, 54, ih);

      // Subtle tactical zone grid lines
      ctx.strokeStyle = 'rgba(14, 116, 144, 0.14)';
      ctx.lineWidth = 1;
      for (let gx = 1; gx <= 3; gx++) {
        const x = ix + Math.round((iw * gx) / 4);
        ctx.beginPath();
        ctx.moveTo(x, iy);
        ctx.lineTo(x, iy + ih);
        ctx.stroke();
      }

      // Own goal line (red)
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(ix + 44, iy, 3, ih);

      // Blue defensive line
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(ix + Math.round(iw * 0.62), iy, 6, ih);

      // Center red line on right edge
      ctx.fillStyle = '#EF4444';
      for (let y = iy; y < iy + ih; y += 10) {
        ctx.fillRect(ix + iw - 5, y, 5, 6);
      }

      // Half center circle on right edge
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ix + iw - 2, iy + ih / 2, 52, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.stroke();

      // Defensive faceoff circles
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      for (const cy of [iy + 84, iy + ih - 84]) {
        ctx.beginPath();
        ctx.arc(ix + 148, cy, 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(ix + 145, cy - 3, 6, 6);
      }

      // Goal crease & pixel net
      const midY = iy + ih / 2;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.arc(ix + 46, midY, 32, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Goal frame
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(ix + 14, midY - 34, 30, 68);
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(ix + 18, midY - 30, 24, 60);
      // Net mesh lines
      ctx.fillStyle = '#CBD5E1';
      for (let ny = midY - 26; ny < midY + 28; ny += 8) {
        ctx.fillRect(ix + 18, ny, 24, 1);
      }
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(ix + 42, midY - 34, 4, 68);

      // Zone labels (subtle on ice)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.font = 'bold 10px "Silkscreen", monospace';
      ctx.fillText('TU PORTERÍA', ix + 56, iy + 18);
      ctx.fillText('MEDIO CAMPO →', ix + iw - 124, iy + 18);

      // Animated flowing tactical formation links between your 5 Avengers
      if (lineupPlayers.length >= 2) {
        const pts = lineupPlayers.map(({ slot }) => ({
          x: ix + slot.x * iw,
          y: iy + slot.y * ih + 18,
        }));
        const linkPairs: Array<[number, number]> = [
          [0, 1],
          [0, 2],
          [1, 2],
          [1, 3],
          [2, 4],
          [3, 4],
        ];
        ctx.save();
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.34)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 7]);
        ctx.lineDashOffset = -t * 32;
        for (const [a, b] of linkPairs) {
          if (!pts[a] || !pts[b]) continue;
          ctx.beginPath();
          ctx.moveTo(pts[a].x, pts[a].y);
          ctx.lineTo(pts[b].x, pts[b].y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Draw all 5 players sorted by Y for crisp overlap depth
      const sorted = lineupPlayers
        .map((item, idx) => ({ ...item, idx }))
        .sort((a, b) => a.slot.y - b.slot.y);

      for (const { slot, player, idx } of sorted) {
        const px = ix + slot.x * iw;
        const py = iy + slot.y * ih;
        const isSelected = idx === activeSwapSlot;
        const isLooking = idx === lookingSlotIdx;
        const isDragging = idx === draggingIdx;
        const heroAura =
          player.costume.auraColor ||
          player.ability?.color ||
          player.costume.suitAccent ||
          '#38BDF8';
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + idx * 1.1);

        // Pulsing tactical aura halo & rotating reticle on ice for selected/active Avenger
        ctx.save();
        if (isSelected || isDragging || isLooking) {
          ctx.globalAlpha = 0.24 + pulse * 0.16;
          ctx.fillStyle = isDragging ? '#FBBF24' : heroAura;
          ctx.beginPath();
          ctx.ellipse(px, py + 20, 28 + pulse * 4, 11 + pulse * 2, 0, 0, Math.PI * 2);
          ctx.fill();

          // Rotating tactical reticle arcs around active Avenger
          ctx.globalAlpha = 0.85;
          ctx.strokeStyle = isDragging ? '#FDE047' : idx === 0 ? '#F59E0B' : heroAura;
          ctx.lineWidth = 2.5;
          const rot = t * 2.4;
          for (let seg = 0; seg < 2; seg++) {
            const start = rot + seg * Math.PI;
            ctx.beginPath();
            ctx.ellipse(px, py + 20, 26, 10.5, 0, start, start + Math.PI * 0.6);
            ctx.stroke();
          }
        }

        // Base selection ring on ice
        ctx.globalAlpha = 1;
        ctx.strokeStyle = isDragging
          ? '#FBBF24'
          : idx === 0
            ? '#F59E0B'
            : isSelected
              ? '#0284C7'
              : 'rgba(14, 116, 144, 0.42)';
        ctx.lineWidth = isSelected || isDragging || idx === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.ellipse(px, py + 20, 22, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Draw animated ultra-HD 96x96 Marvel pixel sprite with live showcase & power aura!
        drawAnimalHockeySprite(
          ctx,
          player,
          px,
          py - 6,
          isDragging ? 2.38 : isSelected ? 2.24 : 2.08,
          t,
          {
            action: isDragging
              ? 'skate'
              : isLooking
                ? 'celebrate'
                : isSelected
                  ? 'showcase'
                  : 'idle',
            facing: 1,
            abilityActive: isSelected || isLooking || isDragging,
          },
        );

        // Name plate underneath
        const tag = idx === 0 ? `POR · ${player.name}` : player.name;
        ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(tag).width + 10;
        ctx.fillStyle = idx === 0 ? '#B45309' : isSelected ? '#0284C7' : 'rgba(8, 19, 34, 0.85)';
        ctx.fillRect(Math.round(px - tw / 2), Math.round(py + 24), Math.round(tw), 16);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText(tag, Math.round(px), Math.round(py + 35));
        ctx.textAlign = 'left';

        // Speech bubble when tapped or swapped in!
        if (isLooking) {
          const msg = player.animation.greeting;
          ctx.font = 'bold 10px "Silkscreen", monospace';
          const mw = ctx.measureText(msg).width + 14;
          const floatOffset = Math.round(Math.sin(t * 7.5) * 2);
          const bx = Math.max(ix + 6, Math.min(ix + iw - mw - 6, Math.round(px - mw / 2)));
          const by = Math.max(iy + 6, Math.round(py - 58 + floatOffset));
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(bx, by, mw, 20);
          ctx.strokeStyle = '#09111E';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx, by, mw, 20);
          ctx.fillStyle = '#09111E';
          ctx.textAlign = 'center';
          ctx.fillText(msg, bx + mw / 2, by + 13);
          ctx.textAlign = 'left';
        }
      }

      // Draw & decay swap/tap shockwave + ice sparkle bursts
      if (swapBurstRef.current.length > 0) {
        const activeBursts = [];
        for (const burst of swapBurstRef.current) {
          const age = (now - burst.bornAt) / 620;
          if (age >= 1) continue;
          activeBursts.push(burst);
          const bx = ix + burst.nx * iw;
          const by = iy + burst.ny * ih + 16;
          const ease = 1 - Math.pow(1 - age, 3);
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - age);
          ctx.strokeStyle = burst.color;
          ctx.lineWidth = 3 * (1 - age * 0.6);
          ctx.beginPath();
          ctx.ellipse(bx, by, 14 + ease * 42, 6 + ease * 18, 0, 0, Math.PI * 2);
          ctx.stroke();

          for (const p of burst.particles) {
            const dist = ease * p.speed;
            const sx = Math.round(bx + Math.cos(p.angle) * dist);
            const sy = Math.round(by + Math.sin(p.angle) * dist * 0.62 - ease * 16);
            ctx.fillStyle = p.size === 4 ? '#FFFFFF' : burst.color;
            ctx.fillRect(sx, sy, p.size, p.size);
          }
          ctx.restore();
        }
        swapBurstRef.current = activeBursts;
      }

      rafId = requestAnimationFrame(drawRink);
    };

    rafId = requestAnimationFrame(drawRink);
    return () => cancelAnimationFrame(rafId);
  }, [lineupPlayers, activeSwapSlot, lookingSlotIdx, draggingIdx]);

  // Convert pointer coordinates to normalized half-rink coordinates
  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { nx: 0.5, ny: 0.5 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (clientX - rect.left) * scaleX;
    const cy = (clientY - rect.top) * scaleY;
    const ix = 24;
    const iy = 24;
    const iw = canvas.width - 48;
    const ih = canvas.height - 48;
    return {
      nx: Math.max(0.08, Math.min(0.92, (cx - ix) / iw)),
      ny: Math.max(0.12, Math.min(0.88, (cy - iy) / ih)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { nx, ny } = getNormalizedCoords(e.clientX, e.clientY);
    let bestIdx = -1;
    let bestDist = 0.13;
    lineup.forEach((slot, idx) => {
      const d = Math.hypot(slot.x - nx, slot.y - ny);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });

    if (bestIdx !== -1) {
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
      setDraggingIdx(bestIdx);
      setActiveSwapSlot(bestIdx);
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      const pickedSlot = lineup[bestIdx];
      const pickedPlayer = lineupPlayers[bestIdx]?.player;
      if (pickedSlot && pickedPlayer) {
        spawnRinkBurst(
          pickedSlot.x,
          pickedSlot.y,
          pickedPlayer.costume.auraColor || pickedPlayer.ability?.color || '#38BDF8',
        );
      }
      // Immediately trigger celebration & greeting sound!
      soundEngine.playGreet();
      setLookingSlotIdx(bestIdx);
      if (lookTimeoutRef.current) window.clearTimeout(lookTimeoutRef.current);
      lookTimeoutRef.current = window.setTimeout(() => setLookingSlotIdx(null), 1900);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingIdx === null) return;
    const { nx, ny } = getNormalizedCoords(e.clientX, e.clientY);
    // Slot 0 (Goalkeeper) stays inside the goal crease; Field players stay outside the goal crease!
    const clampedX =
      draggingIdx === 0
        ? Math.max(0.08, Math.min(0.18, nx))
        : Math.max(0.22, Math.min(0.92, nx));
    const clampedY =
      draggingIdx === 0
        ? Math.max(0.32, Math.min(0.68, ny))
        : Math.max(0.12, Math.min(0.88, ny));
    const updated = lineup.map((slot, i) =>
      i === draggingIdx ? { ...slot, x: clampedX, y: clampedY } : slot,
    );
    onChangeLineup(updated);
  };

  const handlePointerUp = () => {
    setDraggingIdx(null);
    pointerDownPosRef.current = null;
  };

  const handleSwapPlayer = (newPlayerId: string) => {
    const candidate = ANIMAL_BY_ID[newPlayerId];
    if (!candidate) return;
    // Strict rule: ONLY goalkeepers in slot 0, ONLY outfield players in slots 1-4!
    if (activeSwapSlot === 0 && !candidate.isGoalkeeper) return;
    if (activeSwapSlot > 0 && candidate.isGoalkeeper) return;
    soundEngine.playAbility();
    if (lineupIds.has(newPlayerId)) return;
    const targetSlot = lineup[activeSwapSlot];
    const next = lineup.map((slot, idx) =>
      idx === activeSwapSlot ? { ...slot, playerId: newPlayerId } : slot,
    );
    onChangeLineup(next);
    if (targetSlot) {
      spawnRinkBurst(
        targetSlot.x,
        targetSlot.y,
        candidate.costume.auraColor || candidate.ability?.color || RARITY_META[candidate.rarity].color,
      );
    }
    setLookingSlotIdx(activeSwapSlot);
    if (lookTimeoutRef.current) window.clearTimeout(lookTimeoutRef.current);
    lookTimeoutRef.current = window.setTimeout(() => setLookingSlotIdx(null), 1800);
  };

  const handleResetFormation = () => {
    soundEngine.playClick();
    const next = lineup.map((slot, idx) => ({
      ...slot,
      x: DEFAULT_LINEUP[idx]?.x ?? 0.5,
      y: DEFAULT_LINEUP[idx]?.y ?? 0.5,
    }));
    onChangeLineup(next);
    next.forEach((slot) => spawnRinkBurst(slot.x, slot.y, '#38BDF8'));
  };

  const handleAnalyzeTactics = async () => {
    soundEngine.playClick();
    setReviewLoading(true);
    setReviewError(null);
    try {
      const payload = {
        difficulty,
        players: lineupPlayers.map(({ slot, player }) => ({
          name: player.name,
          alias: player.alias,
          alignment: player.alignment,
          rarity: player.rarity,
          strength: player.stats.strength,
          speed: player.stats.speed,
          shooting: player.stats.shooting,
          abilityName: player.ability?.name ?? 'Portero especialista (sin habilidad)',
          x: Number(slot.x.toFixed(2)),
          y: Number(slot.y.toFixed(2)),
        })),
      };
      const res = await fetch('/api/decisions/lineup-review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo analizar la estrategia.');
      }
      setReviewResult(data as LineupReviewResult);
      soundEngine.playAbility();
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : 'Error al conectar con el analista táctico.',
      );
    } finally {
      setReviewLoading(false);
    }
  };

  const selectedSlotPlayer = lineupPlayers[activeSwapSlot]?.player;

  return (
    <div
      className={`relative z-10 flex flex-col h-full w-full max-w-6xl mx-auto overflow-hidden ${
        compact ? 'px-1 pt-1.5 pb-1.5' : 'px-4 pt-3 pb-4'
      }`}
    >
      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-sky-400/25 shrink-0 ${
          compact ? 'pb-1.5 pr-20' : 'pb-2.5 pr-24'
        }`}
      >
        <div>
          <h1
            className={`font-pixel text-white ${
              compact ? 'text-xs' : 'text-base sm:text-xl'
            }`}
          >
            ALINEACIÓN TÁCTICA (1 POR + 4 CAMPO)
          </h1>
          {!compact && (
            <p className="text-xs text-sky-200/80">
              Solo porteros pueden ocupar la portería · Arrastra para ajustar tu estrategia
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleResetFormation}
            className={`group flex items-center gap-1 font-semibold bg-[#171C36] hover:bg-[#222B52] text-sky-100 border border-sky-400/35 rounded-sm cursor-pointer whitespace-nowrap shrink-0 transition-transform active:scale-95 ${
              compact ? 'px-2 py-1 text-[10px]' : 'px-3 py-2 text-xs'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-rotate-180" />
            <span>Resetear</span>
          </button>
          <button
            onClick={handleAnalyzeTactics}
            disabled={reviewLoading || lineupPlayers.length !== 5}
            className={`relative overflow-hidden flex items-center gap-1 font-pixel bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 border-2 border-white cursor-pointer whitespace-nowrap shrink-0 transition-transform active:translate-y-0.5 ${
              compact ? 'px-2 py-1 text-[9px]' : 'px-3.5 py-2 text-xs'
            }`}
          >
            {!reviewLoading && lineupPlayers.length === 5 && (
              <span
                aria-hidden="true"
                className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/55 to-transparent"
              />
            )}
            <Sparkles className="relative z-10 w-3.5 h-3.5" />
            <span className="relative z-10">{reviewLoading ? 'EVALUANDO...' : 'ANALIZAR TÁCTICA'}</span>
          </button>
        </div>
      </div>

      {/* Main split layout: Half-rink canvas left, Bench & Gemini Decision 2 review right */}
      <div className={`flex-1 grid grid-cols-12 overflow-hidden ${compact ? 'gap-2 pt-1.5' : 'gap-3 sm:gap-4 pt-2.5'}`}>
        {/* Half-Rink Interactive Board */}
        <div className="col-span-7 flex flex-col gap-2 min-h-0 overflow-y-auto">
          <div className="relative w-full aspect-[14/9] max-h-[68vh] bg-[#071324] border-2 border-sky-400/45 rounded-sm overflow-hidden shadow-[0_0_24px_rgba(56,189,248,0.18)] shrink-0">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="pixel-art w-full h-full touch-none cursor-grab active:cursor-grabbing"
            />
          </div>

          {/* Gemini Decision 2 Tactical Analysis Panel */}
          {reviewError && (
            <div className="animate-modal-pop flex items-center gap-2 p-3 bg-rose-950/70 border border-rose-400/50 text-rose-200 text-xs rounded-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{reviewError}</span>
            </div>
          )}

          {reviewResult && (
            <div className="animate-modal-pop bg-[#0F233C]/95 border border-sky-400/35 p-3.5 rounded-sm space-y-2 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-pixel text-sky-300">
                  INFORME TÁCTICO · {STYLE_LABELS[reviewResult.tacticalStyle] ?? reviewResult.tacticalStyle}
                </span>
                <span className="font-mono text-sky-200/80 tabular-nums">
                  Certeza {Math.round(reviewResult.styleConfidence * 100)}% · Sinergia{' '}
                  {reviewResult.synergyScore.toFixed(1)}/{reviewResult.synergyMax}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2 bg-[#091627] px-2.5 py-2 rounded-sm">
                  {reviewResult.goalProtected ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="text-sky-100">
                    Portería protegida:{' '}
                    <strong className="tabular-nums">
                      {reviewResult.goalProtected ? 'Sí' : 'Expuesta'} ({Math.round(reviewResult.goalProtectedProb * 100)}%)
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2 bg-[#091627] px-2.5 py-2 rounded-sm">
                  {reviewResult.readyForDifficulty ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  )}
                  <span className="text-sky-100">
                    Listo vs IA {RARITY_META[difficulty].label}:{' '}
                    <strong className="tabular-nums">
                      {reviewResult.readyForDifficulty ? 'Sí' : 'Desafío alto'} ({Math.round(reviewResult.readyForDifficultyProb * 100)}%)
                    </strong>
                  </span>
                </div>
              </div>

              <div className="text-xs text-sky-200/90">
                {reviewResult.synergyLegend[Math.round(reviewResult.synergyScore)] ?? ''}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Active 5 slots & Bench swap */}
        <div className="col-span-5 flex flex-col bg-[#0D1E34]/95 border border-sky-400/25 rounded-sm p-3 min-h-0 overflow-hidden">
          <div className="text-xs font-pixel text-sky-300 mb-2">
            TITULARES (ELIGE PORTERO O CAMPO PARA CAMBIAR)
          </div>
          <div className="grid grid-cols-5 gap-1.5 mb-2.5 shrink-0">
            {lineupPlayers.map(({ slot, player }, idx) => {
              const isSlotActive = activeSwapSlot === idx;
              return (
                <button
                  key={player.id}
                  onClick={() => {
                    soundEngine.playGreet();
                    setActiveSwapSlot(idx);
                    setLookingSlotIdx(idx);
                    spawnRinkBurst(
                      slot.x,
                      slot.y,
                      player.costume.auraColor || player.ability?.color || '#38BDF8',
                    );
                    if (lookTimeoutRef.current) window.clearTimeout(lookTimeoutRef.current);
                    lookTimeoutRef.current = window.setTimeout(() => setLookingSlotIdx(null), 1600);
                  }}
                  className={`relative flex flex-col items-center p-1.5 rounded-sm border transition-all duration-150 cursor-pointer ${
                    isSlotActive
                      ? idx === 0
                        ? 'bg-amber-500/25 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.45)] -translate-y-0.5 scale-[1.03]'
                        : 'bg-sky-500/25 border-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.45)] -translate-y-0.5 scale-[1.03]'
                      : idx === 0
                        ? 'bg-[#171B24] border-amber-400/40 hover:border-amber-300 hover:-translate-y-0.5'
                        : 'bg-[#091526] border-sky-400/15 hover:border-sky-400/50 hover:-translate-y-0.5'
                  }`}
                >
                  <span
                    className={`font-mono text-[8px] font-bold leading-none mb-0.5 ${
                      idx === 0 ? 'text-amber-300' : isSlotActive ? 'text-sky-200' : 'text-sky-300/60'
                    }`}
                  >
                    {idx === 0 ? 'POR' : `J${idx}`}
                  </span>
                  <PixelAnimalCanvas
                    player={player}
                    size={42}
                    animate={isSlotActive}
                    action={isSlotActive ? (lookingSlotIdx === idx ? 'celebrate' : 'showcase') : 'idle'}
                    abilityActive={isSlotActive}
                  />
                  <span className="text-[9px] text-white truncate w-full text-center mt-0.5">
                    {player.name}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedSlotPlayer && (
            <div className="text-xs text-sky-200/85 pb-2 mb-2 border-b border-sky-400/15 shrink-0">
              Cambiando{' '}
              <strong className={activeSwapSlot === 0 ? 'text-amber-300' : 'text-white'}>
                {selectedSlotPlayer.name}
              </strong>{' '}
              ({selectedSlotPlayer.role}) ·{' '}
              {selectedSlotPlayer.isGoalkeeper && selectedSlotPlayer.gkStats ? (
                <>
                  VEL <span className="font-mono text-sky-300">{selectedSlotPlayer.gkStats.speed}</span>{' '}
                  · PAR <span className="font-mono text-amber-300">{selectedSlotPlayer.gkStats.diving}</span>{' '}
                  · REF <span className="font-mono text-emerald-300">{selectedSlotPlayer.gkStats.reflexes}</span>
                </>
              ) : (
                <>
                  FUE <span className="font-mono text-amber-300">{selectedSlotPlayer.stats.strength}</span>{' '}
                  · VEL <span className="font-mono text-sky-300">{selectedSlotPlayer.stats.speed}</span>{' '}
                  · TIR <span className="font-mono text-rose-300">{selectedSlotPlayer.stats.shooting}</span>
                </>
              )}
            </div>
          )}

          <div className="text-xs font-semibold text-sky-200/75 mb-1.5 shrink-0">
            {activeSwapSlot === 0
              ? `Porteros desbloqueados (${unlockedPlayers.filter((p) => p.isGoalkeeper).length})`
              : `Jugadores de campo desbloqueados (${unlockedPlayers.filter((p) => !p.isGoalkeeper).length})`}
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {unlockedPlayers
              .filter((p) => (activeSwapSlot === 0 ? p.isGoalkeeper : !p.isGoalkeeper))
              .map((p) => {
                const inTeam = lineupIds.has(p.id);
                const meta = RARITY_META[p.rarity];
                const isHoveredBench = hoveredBenchId === p.id && !inTeam;
                return (
                  <button
                    key={p.id}
                    disabled={inTeam}
                    onMouseEnter={() => setHoveredBenchId(p.id)}
                    onMouseLeave={() => setHoveredBenchId((prev) => (prev === p.id ? null : prev))}
                    onClick={() => handleSwapPlayer(p.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm border text-left transition-all duration-150 ${
                      inTeam
                        ? 'bg-[#081220]/70 border-sky-400/10 opacity-55 cursor-default'
                        : 'bg-[#10243E] border-sky-400/20 hover:border-sky-300 hover:bg-[#173257] hover:translate-x-0.5 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <PixelAnimalCanvas
                        player={p}
                        size={compact ? 28 : 36}
                        animate={isHoveredBench}
                        action={isHoveredBench ? 'showcase' : 'idle'}
                        abilityActive={isHoveredBench}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {p.name}{' '}
                          <span
                            className={`font-mono text-[10px] ${
                              p.isGoalkeeper
                                ? 'text-amber-300'
                                : p.level >= MAX_CHARACTER_LEVEL
                                  ? 'text-yellow-300'
                                  : 'text-emerald-300'
                            }`}
                          >
                            {p.isGoalkeeper
                              ? 'FIJO'
                              : p.level >= MAX_CHARACTER_LEVEL
                                ? 'MAX'
                                : `NV${p.level}`}
                          </span>
                        </div>
                        <div className="text-[10px] truncate" style={{ color: meta.text }}>
                          {meta.label} · {p.role}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums shrink-0">
                      {p.isGoalkeeper && p.gkStats ? (
                        <>
                          <span className="text-sky-300">{p.gkStats.speed}</span>
                          <span className="text-amber-300">{p.gkStats.diving}</span>
                          <span className="text-emerald-300">{p.gkStats.reflexes}</span>
                        </>
                      ) : (
                        <>
                          <span className="text-amber-300">{p.stats.strength}</span>
                          <span className="text-sky-300">{p.stats.speed}</span>
                          <span className="text-rose-300">{p.stats.shooting}</span>
                        </>
                      )}
                      <span className="text-[10px] font-sans font-bold text-sky-300 ml-1">
                        {inTeam ? 'TITULAR' : 'ELEGIR'}
                      </span>
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
