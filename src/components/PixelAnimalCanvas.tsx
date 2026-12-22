import { useEffect, useRef } from 'react';
import type { AnimalPlayer } from '../types/game';
import {
  drawAnimalHockeySprite,
  type SpriteAction,
} from '../game/pixelSpriteEngine';

interface PixelAnimalCanvasProps {
  player: AnimalPlayer;
  size?: number;
  action?: SpriteAction;
  facing?: 1 | -1;
  animate?: boolean;
  locked?: boolean;
  abilityActive?: boolean;
  className?: string;
}

export function PixelAnimalCanvas({
  player,
  size = 96,
  action = 'idle',
  facing = 1,
  animate = true,
  locked = false,
  abilityActive = false,
  className = '',
}: PixelAnimalCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    // Ultra-crisp 4K-grade 1024x1024 internal buffer (each logical pixel = exact 10x10 razor-sharp square!)
    const internalSize = 1024;
    canvas.width = internalSize;
    canvas.height = internalSize;
    const pixelSize = 25.6;

    const renderFrame = (now: number) => {
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, internalSize, internalSize);
      ctx.imageSmoothingEnabled = false;

      if (locked) {
        ctx.save();
        ctx.filter = 'brightness(0.42) saturate(0.25)';
      }

      drawAnimalHockeySprite(
        ctx,
        player,
        internalSize * 0.5,
        internalSize * 0.62,
        pixelSize,
        animate ? elapsed : 0.4,
        {
          action,
          facing,
          abilityActive,
        },
      );

      if (locked) {
        ctx.restore();
      }

      if (animate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [player, action, facing, animate, locked, abilityActive]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`pixel-art select-none ${className}`}
    />
  );
}
