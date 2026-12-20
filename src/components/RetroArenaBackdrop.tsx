import { useEffect, useRef } from 'react';
import { ANIMALS, ANIMAL_BY_ID } from '../data/animals';
import { drawAnimalHockeySprite } from '../game/pixelSpriteEngine';

interface Spectator {
  x: number;
  y: number;
  color: string;
  hatColor: string;
  phase: number;
  row: number;
}

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
}

export function RetroArenaBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 640;
    const H = 360;
    canvas.width = W;
    canvas.height = H;

    // Generate retro pixel-art crowd in upper and lower bleachers
    const palette = ['#38BDF8', '#F8FAFC', '#FBBF24', '#FB7185', '#34D399', '#A78BFA', '#F97316'];
    const spectators: Spectator[] = [];
    for (let row = 0; row < 4; row++) {
      const y = 16 + row * 14;
      for (let x = 14; x < W - 14; x += 18) {
        spectators.push({
          x: x + (row % 2) * 8,
          y,
          color: palette[(x + row * 3) % palette.length],
          hatColor: palette[(x * 2 + row) % palette.length],
          phase: (x * 0.13 + row * 1.1) % (Math.PI * 2),
          row,
        });
      }
    }
    for (let row = 0; row < 2; row++) {
      const y = H - 30 + row * 14;
      for (let x = 16; x < W - 16; x += 20) {
        spectators.push({
          x: x + (row % 2) * 9,
          y,
          color: palette[(x + row * 5) % palette.length],
          hatColor: palette[(x + row * 2) % palette.length],
          phase: (x * 0.17 + row) % (Math.PI * 2),
          row,
        });
      }
    }

    const snowflakes: Snowflake[] = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 47) % W,
      y: (i * 29) % H,
      r: i % 3 === 0 ? 2 : 1,
      vy: 14 + (i % 5) * 6,
      vx: -6 + (i % 4) * 3,
    }));

    const demoSkaters = [
      { player: ANIMAL_BY_ID['iron-man'] ?? ANIMALS[0], x: 160, y: 155, vx: 42, vy: 14 },
      { player: ANIMAL_BY_ID['doctor-doom'] ?? ANIMALS[1], x: 460, y: 210, vx: -38, vy: -12 },
      { player: ANIMAL_BY_ID['spider-man'] ?? ANIMALS[2], x: 280, y: 245, vx: 34, vy: -16 },
      { player: ANIMAL_BY_ID['thor'] ?? ANIMALS[3], x: 370, y: 135, vx: -40, vy: 18 },
    ];

    let rafId = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      ctx.imageSmoothingEnabled = false;

      // 1. Stadium dark icy background
      ctx.fillStyle = '#071324';
      ctx.fillRect(0, 0, W, H);

      // 2. Upper bleachers tiers
      for (let row = 0; row < 4; row++) {
        ctx.fillStyle = row % 2 === 0 ? '#0E2038' : '#132A48';
        ctx.fillRect(0, 8 + row * 14, W, 14);
        ctx.fillStyle = '#1D3E66';
        ctx.fillRect(0, 21 + row * 14, W, 1);
      }

      // 3. Lower bleachers tiers
      for (let row = 0; row < 2; row++) {
        ctx.fillStyle = row % 2 === 0 ? '#0E2038' : '#132A48';
        ctx.fillRect(0, H - 38 + row * 16, W, 16);
      }

      // Draw cheering pixel crowd
      for (const s of spectators) {
        const cheer = Math.sin(t * 4.5 + s.phase) > 0.65 ? -2 : 0;
        // Body
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(s.x), Math.round(s.y + 4 + cheer), 8, 6);
        // Head
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(Math.round(s.x + 1), Math.round(s.y + cheer), 6, 4);
        // Cap/beanie
        ctx.fillStyle = s.hatColor;
        ctx.fillRect(Math.round(s.x + 1), Math.round(s.y - 1 + cheer), 6, 2);
      }

      // 4. Rink outer wall & dasher boards
      const rx = 28;
      const ry = 70;
      const rw = W - 56;
      const rh = H - 116;

      // Boards shadow
      ctx.fillStyle = '#091526';
      ctx.fillRect(rx - 4, ry - 4, rw + 8, rh + 8);
      // Blue top board rail
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(rx - 3, ry - 3, rw + 6, rh + 6);
      // White dasher wall
      ctx.fillStyle = '#E2F1FC';
      ctx.fillRect(rx, ry, rw, rh);

      // 5. Crisp icy pixel rink surface
      const ix = rx + 4;
      const iy = ry + 6;
      const iw = rw - 8;
      const ih = rh - 10;
      ctx.fillStyle = '#CDEAFF';
      ctx.fillRect(ix, iy, iw, ih);

      // Subtle ice reflection bands
      ctx.fillStyle = '#DCF2FF';
      ctx.fillRect(ix + 16, iy, 54, ih);
      ctx.fillRect(ix + 210, iy, 76, ih);
      ctx.fillRect(ix + 410, iy, 58, ih);

      // Goal lines (red)
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(ix + 38, iy, 2, ih);
      ctx.fillRect(ix + iw - 40, iy, 2, ih);

      // Blue offensive zone lines
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(ix + Math.floor(iw * 0.34), iy, 4, ih);
      ctx.fillRect(ix + Math.floor(iw * 0.66), iy, 4, ih);

      // Center red line (dashed pixel look)
      const cx = ix + Math.floor(iw / 2);
      const cy = iy + Math.floor(ih / 2);
      ctx.fillStyle = '#EF4444';
      for (let y = iy; y < iy + ih; y += 8) {
        ctx.fillRect(cx - 2, y, 4, 5);
      }

      // Center faceoff circle
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.stroke();

      // Center ice emblem dot
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();

      // 4 Faceoff circles
      const spots = [
        [ix + 106, iy + 52],
        [ix + 106, iy + ih - 52],
        [ix + iw - 106, iy + 52],
        [ix + iw - 106, iy + ih - 52],
      ];
      ctx.strokeStyle = '#DC2626';
      for (const [sx, sy] of spots) {
        ctx.beginPath();
        ctx.arc(sx, sy, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }

      // Left & right goal creases + pixel nets
      ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.beginPath();
      ctx.arc(ix + 40, cy, 22, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix + iw - 40, cy, 22, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.fill();

      // Pixel goals
      ctx.fillStyle = '#991B1B';
      ctx.fillRect(ix + 20, cy - 22, 18, 44);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(ix + 22, cy - 20, 14, 40);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(ix + 37, cy - 22, 3, 44);

      ctx.fillStyle = '#991B1B';
      ctx.fillRect(ix + iw - 38, cy - 22, 18, 44);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(ix + iw - 36, cy - 20, 14, 40);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(ix + iw - 40, cy - 22, 3, 44);

      // 6. Exhibition Avengers & Villains skaters gliding on the background ice
      for (const sk of demoSkaters) {
        sk.x += sk.vx * dt;
        sk.y += sk.vy * dt;
        if (sk.x < ix + 64 || sk.x > ix + iw - 64) sk.vx *= -1;
        if (sk.y < iy + 28 || sk.y > iy + ih - 28) sk.vy *= -1;
        drawAnimalHockeySprite(ctx, sk.player, sk.x, sk.y, 1.35, t, {
          action: 'skate',
          facing: sk.vx >= 0 ? 1 : -1,
        });
      }

      // 7. Arena spotlight glow + snowflakes
      for (const f of snowflakes) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.y > H) {
          f.y = -4;
          f.x = (f.x + 113) % W;
        }
        if (f.x < 0) f.x = W;
        ctx.fillStyle = 'rgba(240, 249, 255, 0.72)';
        ctx.fillRect(Math.round(f.x), Math.round(f.y), f.r, f.r);
      }

      // Soft dark vignette for menu contrast
      const grad = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * 0.65);
      grad.addColorStop(0, 'rgba(8, 19, 34, 0.25)');
      grad.addColorStop(1, 'rgba(6, 14, 28, 0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pixel-art fixed inset-0 w-full h-full object-cover pointer-events-none select-none z-0"
    />
  );
}
