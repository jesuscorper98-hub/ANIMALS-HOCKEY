import { useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Sparkles, Zap } from 'lucide-react';
import { RARITY_META, RARITY_ORDER } from '../data/animals';
import { drawAnimalHockeySprite, type SpriteAction } from '../game/pixelSpriteEngine';
import { soundEngine } from '../game/soundEngine';
import type { AnimalPlayer } from '../types/game';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface HeroUnlockCutsceneProps {
  hero: AnimalPlayer;
  onFinish: () => void;
}

type PowerChoreography =
  | 'quantum_shrink'
  | 'claw_dash'
  | 'web_acrobat'
  | 'symbiote_lunge'
  | 'shield_ricochet'
  | 'flight_strafe'
  | 'thunder_dive'
  | 'tactical_roll'
  | 'titan_rampage'
  | 'portal_sorcery'
  | 'chaos_hex'
  | 'magnetic_orbit'
  | 'phoenix_soar'
  | 'hellfire_chain'
  | 'chi_dragon_kick'
  | 'cosmic_surf'
  | 'goblin_glider'
  | 'optic_recoil'
  | 'nature_storm'
  | 'ultron_drones'
  | 'acrobat_blades'
  | 'infinity_snap'
  | 'force_guardian';

function pickChoreography(hero: AnimalPlayer): PowerChoreography {
  const id = hero.id;
  if (id === 'ant-man' || id === 'wasp') return 'quantum_shrink';
  if (id === 'black-panther' || id === 'wolverine' || id === 'carnage') return 'claw_dash';
  if (id === 'spider-man' || id === 'miles-morales' || id === 'iron-spider') return 'web_acrobat';
  if (id === 'venom' || id === 'doc-ock') return 'symbiote_lunge';
  if (id === 'captain-america' || id === 'taskmaster' || id === 'winter-soldier') return 'shield_ricochet';
  if (
    id === 'iron-man' ||
    id === 'war-machine' ||
    id === 'falcon' ||
    id === 'vulture' ||
    id === 'captain-marvel' ||
    id === 'sentry' ||
    id === 'vision'
  ) {
    return 'flight_strafe';
  }
  if (
    id === 'thor' ||
    id === 'thor-stormbreaker' ||
    id === 'storm' ||
    id === 'electro' ||
    id === 'odin'
  ) {
    return 'thunder_dive';
  }
  if (
    id === 'hawkeye' ||
    id === 'black-widow' ||
    id === 'star-lord' ||
    id === 'rocket' ||
    id === 'punisher'
  ) {
    return 'tactical_roll';
  }
  if (
    id === 'deadpool' ||
    id === 'gamora' ||
    id === 'daredevil' ||
    id === 'moon-knight'
  ) {
    return 'acrobat_blades';
  }
  if (id === 'thanos') return 'infinity_snap';
  if (id === 'scarlet-witch') return 'chaos_hex';
  if (id === 'magneto') return 'magnetic_orbit';
  if (id === 'phoenix-force') return 'phoenix_soar';
  if (id === 'ghost-rider') return 'hellfire_chain';
  if (id === 'iron-fist') return 'chi_dragon_kick';
  if (id === 'silver-surfer') return 'cosmic_surf';
  if (id === 'green-goblin') return 'goblin_glider';
  if (id === 'cyclops') return 'optic_recoil';
  if (id === 'groot' || id === 'sandman') return 'nature_storm';
  if (id === 'ultron') return 'ultron_drones';
  if (
    id === 'doctor-strange' ||
    id === 'wong' ||
    id === 'loki' ||
    id === 'doctor-doom' ||
    id === 'mysterio' ||
    id === 'hela' ||
    id === 'kang' ||
    id === 'red-skull'
  ) {
    return 'portal_sorcery';
  }
  if (
    id === 'invisible-woman' ||
    id === 'heimdall' ||
    id === 'the-watcher' ||
    id === 'galactus'
  ) {
    return 'force_guardian';
  }
  return 'titan_rampage';
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface GhostPose {
  x: number;
  y: number;
  scale: number;
  facing: 1 | -1;
  action: SpriteAction;
  alpha: number;
  tint?: string;
}

function drawJaggedBolt(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  segments: number,
  jitter: number,
  seed: number,
  outerColor: string,
  width: number,
) {
  const pts: Array<[number, number]> = [[x0, y0]];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const bx = x0 + (x1 - x0) * t;
    const by = y0 + (y1 - y0) * t;
    const n = Math.sin(seed * 17.3 + i * 9.7) * jitter;
    const nx = Math.cos(seed * 11.1 + i * 5.3) * (jitter * 0.45);
    pts.push([bx + nx, by + n]);
  }
  pts.push([x1, y1]);

  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = width * 2.2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, width * 0.75);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.restore();
}

function drawPixelExplosion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  primary: string,
  secondary: string,
  radius: number,
) {
  const p = clamp01(progress);
  if (p <= 0 || p >= 1) return;
  const r = radius * easeOutCubic(p);
  const alpha = 1 - p * p;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + p * 0.45;
    const dist = r * (0.45 + (i % 3) * 0.28);
    const sz = Math.max(3, Math.round((1 - p) * 14));
    const px = Math.round(cx + Math.cos(a) * dist - sz / 2);
    const py = Math.round(cy + Math.sin(a) * dist - sz / 2);
    ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? primary : secondary;
    ctx.fillRect(px, py, sz, sz);
  }
  ctx.strokeStyle = primary;
  ctx.lineWidth = Math.max(2, (1 - p) * 8);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(4, r), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPortalRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  t: number,
  colorA: string,
  colorB: string,
) {
  if (rx <= 2 || ry <= 2) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = `${colorA}38`;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colorA;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + t * 6.5;
    const px = Math.cos(a) * rx;
    const py = Math.sin(a) * ry;
    const tail = 12;
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(Math.round(px - 4), Math.round(py - 4), 8, 8);
    ctx.fillStyle = '#FFFFFFAA';
    ctx.fillRect(
      Math.round(px - Math.sin(a) * tail - 2),
      Math.round(py + Math.cos(a) * tail - 2),
      4,
      4,
    );
  }
  ctx.restore();
}

function drawGroundCracks(
  ctx: CanvasRenderingContext2D,
  cx: number,
  floorY: number,
  progress: number,
  color: string,
) {
  const p = clamp01(progress);
  if (p <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0.2, 1 - p * 0.45);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  const rays = [-190, -120, -55, 50, 125, 200];
  rays.forEach((dx, i) => {
    const len = dx * easeOutCubic(p);
    const dy = (i % 2 === 0 ? 18 : 28) * easeOutCubic(p);
    ctx.beginPath();
    ctx.moveTo(cx, floorY + 8);
    ctx.lineTo(cx + len * 0.5, floorY + 8 + dy * 0.45 + (i % 2 === 0 ? -5 : 6));
    ctx.lineTo(cx + len, floorY + 8 + dy);
    ctx.stroke();
  });
  ctx.restore();
}

/**
 * Full-screen 60fps 2D Pixel-Art Black-Screen Cinematic Hero Unlock Cutscene!
 * Every Marvel hero performs dynamic, full-stage movement & their real signature power:
 * e.g. Ant-Man shrinks tiny & zips across the arena before growing giant;
 * Black Panther executes 3 high-speed Vibranium claw dashes with purple afterimages & kinetic blast;
 * Spider-Man web-swings & zips; Iron Man banks & fires Unibeam; Thor dives from storm clouds, etc.
 */
export function HeroUnlockCutscene({ hero, onFinish }: HeroUnlockCutsceneProps) {
  const compact = useIsCompactMobile();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phaseLabel, setPhaseLabel] = useState<'blackout' | 'entrance' | 'attack' | 'climax'>(
    'blackout',
  );

  const choreo = useMemo(() => pickChoreography(hero), [hero]);
  const rarityMeta = RARITY_META[hero.rarity];
  const rarityIdx = Math.max(0, RARITY_ORDER.indexOf(hero.rarity));
  const abilityColor = hero.ability?.color || hero.costume.auraColor || rarityMeta.color;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 960;
    const H = 540;
    canvas.width = W;
    canvas.height = H;

    const startMs = performance.now();
    let rafId = 0;
    let finished = false;

    const cues = {
      blackout: false,
      entrance: false,
      charge: false,
      attack: false,
      midHit: false,
      climax: false,
    };

    const TOTAL_DURATION = 5.05;

    const render = (now: number) => {
      const t = (now - startMs) / 1000;

      if (!cues.blackout) {
        cues.blackout = true;
        soundEngine.playPackHeartbeat(1);
      }
      if (t >= 0.4 && !cues.entrance) {
        cues.entrance = true;
        setPhaseLabel('entrance');
        soundEngine.playRarityStep(Math.min(rarityIdx, 4), false);
      }
      if (t >= 1.45 && !cues.charge) {
        cues.charge = true;
        setPhaseLabel('attack');
        soundEngine.playSilhouetteCharge();
      }
      if (t >= 1.95 && !cues.attack) {
        cues.attack = true;
        soundEngine.playAbility();
        if (
          choreo === 'titan_rampage' ||
          choreo === 'thunder_dive' ||
          choreo === 'infinity_snap' ||
          choreo === 'quantum_shrink'
        ) {
          soundEngine.playTackle();
        } else {
          soundEngine.playShot(1);
        }
      }
      if (t >= 2.7 && !cues.midHit) {
        cues.midHit = true;
        if (
          choreo === 'claw_dash' ||
          choreo === 'quantum_shrink' ||
          choreo === 'shield_ricochet' ||
          choreo === 'acrobat_blades' ||
          choreo === 'tactical_roll' ||
          choreo === 'goblin_glider'
        ) {
          soundEngine.playShot(0.9);
        }
      }
      if (t >= 3.65 && !cues.climax) {
        cues.climax = true;
        setPhaseLabel('climax');
        soundEngine.playEpicHeroReveal(rarityIdx);
      }

      // Dynamic camera shake synchronized to impacts & high-speed dashes
      let shakeX = 0;
      let shakeY = 0;
      const addShake = (amp: number) => {
        shakeX += Math.sin(t * 98) * amp;
        shakeY += Math.cos(t * 116) * amp * 0.72;
      };
      if (t >= 1.95 && t <= 3.35) {
        const heavy =
          choreo === 'titan_rampage' ||
          choreo === 'thunder_dive' ||
          choreo === 'infinity_snap' ||
          choreo === 'claw_dash' ||
          choreo === 'quantum_shrink' ||
          choreo === 'optic_recoil';
        addShake((1 - (t - 1.95) / 1.4) * (heavy ? 11 : 6));
      }
      if (t >= 3.65 && t <= 4.05) {
        addShake((1 - (t - 3.65) / 0.4) * 12);
      }

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1. PURE PITCH-BLACK CINEMATIC BACKDROP
      ctx.fillStyle = '#02040A';
      ctx.fillRect(0, 0, W, H);
      ctx.translate(Math.round(shakeX), Math.round(shakeY));

      const floorY = 412;

      // 2. DRAMATIC ARENA FLOOR & DYNAMIC TRACKING SPOTLIGHT
      let heroX = W * 0.35;
      let heroY = floorY - 62;
      let heroScalePx = 11.5;
      let heroFacing: 1 | -1 = 1;
      let heroAction: SpriteAction = 'idle';
      let heroAlpha = 1;
      let heroVisible = t >= 0.38;
      let shadowReveal = t < 1.35 ? clamp01((t - 0.55) / 0.55) : 1;
      let heroRotation = 0;
      const ghosts: GhostPose[] = [];

      // Compute full-stage dynamic hero motion per choreography!
      const act1P = clamp01((t - 0.38) / 1.07); // 0.38..1.45s Entrance
      const act2P = clamp01((t - 1.45) / 2.2); // 1.45..3.65s Signature Power Choreography!
      const act3P = clamp01((t - 3.65) / 0.45); // 3.65..5.05s Heroic Climax Center Pose

      if (t < 1.45) {
        // ACT 1: DYNAMIC CHARACTER-APPROPRIATE ENTRANCE
        if (choreo === 'web_acrobat') {
          const swingAng = -Math.PI * 0.85 + easeOutCubic(act1P) * (Math.PI * 0.65);
          heroX = W * 0.46 + Math.cos(swingAng) * 360;
          heroY = -30 + Math.sin(swingAng) * 360;
          heroAction = act1P < 0.82 ? 'dive' : 'tackle';
        } else if (choreo === 'portal_sorcery' || choreo === 'infinity_snap') {
          const stepP = clamp01((act1P - 0.25) / 0.75);
          heroX = lerp(W * 0.18, W * 0.34, easeOutCubic(stepP));
          heroY = floorY - 62;
          heroAlpha = clamp01(stepP * 2.2);
          heroAction = stepP < 0.85 ? 'skate' : 'idle';
        } else if (
          choreo === 'flight_strafe' ||
          choreo === 'cosmic_surf' ||
          choreo === 'goblin_glider' ||
          choreo === 'phoenix_soar' ||
          choreo === 'magnetic_orbit' ||
          choreo === 'ultron_drones'
        ) {
          heroX = lerp(-90, W * 0.26, easeOutCubic(act1P));
          heroY = floorY - 125 + Math.sin(t * 7) * 14;
          heroAction = 'dive';
        } else if (choreo === 'thunder_dive' || choreo === 'titan_rampage') {
          const dropP = clamp01((act1P - 0.12) / 0.62);
          heroX = W * 0.28;
          heroY = lerp(-130, floorY - 62, easeOutCubic(dropP));
          heroAction = dropP < 1 ? 'dive' : 'tackle';
        } else {
          // Sprint / skating stride out of the shadows with momentum
          heroX = lerp(-80, W * 0.24, easeOutCubic(act1P));
          heroY = floorY - 62;
          heroAction = act1P < 0.9 ? 'skate' : 'tackle';
        }
      } else if (t < 3.65) {
        // ACT 2: REAL SIGNATURE POWER + HEAVY MOVEMENT ACROSS THE SCREEN!
        if (choreo === 'quantum_shrink') {
          // Ant-Man / Wasp: shrink tiny -> hyper-speed zig-zag dash across arena -> GIANT stomp/burst!
          const isAnt = hero.id === 'ant-man';
          if (act2P < 0.18) {
            // Shrinking phase with Pym particle implosion
            const sp = act2P / 0.18;
            heroX = W * 0.24;
            heroY = floorY - 62 + sp * 36;
            heroScalePx = lerp(11.5, 2.7, easeInOutQuad(sp));
            heroAction = 'tackle';
          } else if (act2P < 0.68) {
            // TINY HYPER-SPEED ZIG-ZAG MOVEMENT across the entire screen!
            const zp = (act2P - 0.18) / 0.5;
            const seg = zp * 4;
            const pts: Array<[number, number]> = isAnt
              ? [
                  [W * 0.24, floorY - 22],
                  [W * 0.78, floorY - 130],
                  [W * 0.34, floorY - 210],
                  [W * 0.82, floorY - 40],
                  [W * 0.5, floorY - 26],
                ]
              : [
                  [W * 0.24, floorY - 60],
                  [W * 0.78, 120],
                  [W * 0.32, 165],
                  [W * 0.84, 240],
                  [W * 0.5, floorY - 115],
                ];
            const idx = Math.min(3, Math.floor(seg));
            const frac = seg - idx;
            heroX = lerp(pts[idx][0], pts[idx + 1][0], easeInOutQuad(frac));
            heroY = lerp(pts[idx][1], pts[idx + 1][1], easeInOutQuad(frac));
            heroFacing = pts[idx + 1][0] >= pts[idx][0] ? 1 : -1;
            heroScalePx = 2.8;
            heroAction = 'dive';
            // Tiny glowing speed afterimages!
            for (let g = 1; g <= 5; g++) {
              const gSeg = Math.max(0, seg - g * 0.12);
              const gi = Math.min(3, Math.floor(gSeg));
              const gf = gSeg - gi;
              ghosts.push({
                x: lerp(pts[gi][0], pts[gi + 1][0], gf),
                y: lerp(pts[gi][1], pts[gi + 1][1], gf),
                scale: 2.8,
                facing: heroFacing,
                action: 'dive',
                alpha: 0.55 - g * 0.09,
                tint: abilityColor,
              });
            }
          } else {
            // GIANT-MAN GROWTH SLAM (or Wasp hyper-dive sting)!
            const gp = (act2P - 0.68) / 0.32;
            heroX = W * 0.5;
            heroFacing = 1;
            if (isAnt) {
              const growPeak = gp < 0.45 ? easeOutCubic(gp / 0.45) : 1 - (gp - 0.45) / 0.55 * 0.35;
              heroScalePx = lerp(2.8, 19.5, growPeak);
              heroY = floorY - 30 - growPeak * 92;
              heroAction = gp < 0.55 ? 'tackle' : 'celebrate';
            } else {
              heroScalePx = lerp(2.8, 12.0, easeOutCubic(Math.min(1, gp * 2.2)));
              heroY = floorY - 115 + easeOutCubic(gp) * 45;
              heroAction = 'shoot';
            }
          }
        } else if (choreo === 'claw_dash') {
          // Black Panther / Wolverine / Carnage: 3 explosive full-screen claw dashes + kinetic burst!
          const dashPts: Array<[number, number]> = [
            [W * 0.16, floorY - 62],
            [W * 0.84, floorY - 125],
            [W * 0.2, floorY - 185],
            [W * 0.78, floorY - 62],
            [W * 0.5, floorY - 62],
          ];
          if (act2P < 0.78) {
            const dp = (act2P / 0.78) * 3.8;
            const idx = Math.min(3, Math.floor(dp));
            const frac = clamp01(dp - idx);
            heroX = lerp(dashPts[idx][0], dashPts[idx + 1][0], easeOutCubic(frac));
            heroY = lerp(dashPts[idx][1], dashPts[idx + 1][1], easeOutCubic(frac));
            heroFacing = dashPts[idx + 1][0] >= dashPts[idx][0] ? 1 : -1;
            heroAction = 'tackle';
            for (let g = 1; g <= 5; g++) {
              const gDp = Math.max(0, dp - g * 0.11);
              const gi = Math.min(3, Math.floor(gDp));
              const gf = clamp01(gDp - gi);
              ghosts.push({
                x: lerp(dashPts[gi][0], dashPts[gi + 1][0], easeOutCubic(gf)),
                y: lerp(dashPts[gi][1], dashPts[gi + 1][1], easeOutCubic(gf)),
                scale: 11.5,
                facing: heroFacing,
                action: 'tackle',
                alpha: 0.5 - g * 0.08,
                tint: hero.id === 'black-panther' ? '#C084FC' : hero.id === 'carnage' ? '#EF4444' : '#FACC15',
              });
            }
          } else {
            // Kinetic Vibranium / Berserker landing slam!
            heroX = W * 0.5;
            heroY = floorY - 62;
            heroFacing = 1;
            heroAction = 'celebrate';
          }
        } else if (choreo === 'web_acrobat') {
          // Spider-Man / Miles Morales / Iron Spider: Web-zip right -> backflip aerial -> web-pull slam!
          if (act2P < 0.45) {
            const p = act2P / 0.45;
            heroX = lerp(W * 0.22, W * 0.78, easeInOutQuad(p));
            heroY = floorY - 62 - Math.sin(p * Math.PI) * 210;
            heroFacing = 1;
            heroAction = 'dive';
            if (hero.id === 'miles-morales' && p > 0.2 && p < 0.78) {
              heroAlpha = 0.28 + Math.sin(t * 28) * 0.12; // Camouflage stealth!
            }
          } else if (act2P < 0.8) {
            const p = (act2P - 0.45) / 0.35;
            heroX = lerp(W * 0.78, W * 0.34, easeOutCubic(p));
            heroY = floorY - 62 - Math.sin(p * Math.PI) * 160;
            heroFacing = -1;
            heroAction = 'shoot';
          } else {
            heroX = W * 0.42;
            heroY = floorY - 62;
            heroFacing = 1;
            heroAction = 'shoot';
          }
          for (let g = 1; g <= 3; g++) {
            ghosts.push({
              x: heroX - heroFacing * g * 24,
              y: heroY + g * 6,
              scale: 11.5,
              facing: heroFacing,
              action: heroAction,
              alpha: 0.32 - g * 0.08,
            });
          }
        } else if (choreo === 'symbiote_lunge') {
          // Venom / Doc Ock: Stalk -> violent mid-air tentacle pounce across arena!
          if (act2P < 0.55) {
            const p = act2P / 0.55;
            heroX = lerp(W * 0.2, W * 0.68, easeInOutQuad(p));
            heroY = floorY - 62 - Math.sin(p * Math.PI) * 115;
            heroFacing = 1;
            heroAction = 'tackle';
          } else {
            const p = (act2P - 0.55) / 0.45;
            heroX = lerp(W * 0.68, W * 0.46, easeOutCubic(p));
            heroY = floorY - 62;
            heroFacing = 1;
            heroAction = 'celebrate';
          }
        } else if (choreo === 'shield_ricochet') {
          // Cap / Taskmaster / Winter Soldier: Full-speed sprint -> throw shield -> leap across to catch!
          if (act2P < 0.38) {
            const p = act2P / 0.38;
            heroX = lerp(W * 0.18, W * 0.46, easeOutCubic(p));
            heroY = floorY - 62;
            heroAction = 'skate';
          } else if (act2P < 0.78) {
            const p = (act2P - 0.38) / 0.4;
            heroX = lerp(W * 0.46, W * 0.62, easeInOutQuad(p));
            heroY = floorY - 62 - Math.sin(p * Math.PI) * 110;
            heroAction = 'shoot';
          } else {
            const p = (act2P - 0.78) / 0.22;
            heroX = lerp(W * 0.62, W * 0.48, easeOutCubic(p));
            heroY = floorY - 62;
            heroAction = 'tackle';
          }
        } else if (choreo === 'flight_strafe') {
          // Iron Man / War Machine / Falcon / Vulture / Captain Marvel / Sentry / Vision:
          // High-speed banking aerial loop across the whole stage -> hover blast!
          if (act2P < 0.5) {
            const p = act2P / 0.5;
            heroX = lerp(W * 0.2, W * 0.82, easeInOutQuad(p));
            heroY = 175 + Math.sin(p * Math.PI * 2) * 85;
            heroFacing = 1;
            heroAction = 'dive';
            if (hero.id === 'vision') heroAlpha = 0.35 + Math.abs(Math.sin(t * 14)) * 0.5;
            for (let g = 1; g <= 4; g++) {
              ghosts.push({
                x: heroX - g * 34,
                y: heroY - Math.cos(p * Math.PI * 2) * g * 6,
                scale: 11.2,
                facing: 1,
                action: 'dive',
                alpha: 0.45 - g * 0.09,
                tint: abilityColor,
              });
            }
          } else {
            const p = (act2P - 0.5) / 0.5;
            heroX = lerp(W * 0.82, W * 0.34, easeOutCubic(Math.min(1, p * 1.45)));
            heroY = floorY - 125 + Math.sin(t * 9) * 10;
            heroFacing = p < 0.38 ? -1 : 1;
            heroAction = 'shoot';
          }
        } else if (choreo === 'thunder_dive') {
          // Thor / Storm / Electro / Odin: Ascend into storm sky -> meteor lightning dive slam!
          if (act2P < 0.42) {
            const p = act2P / 0.42;
            heroX = lerp(W * 0.28, W * 0.52, easeOutCubic(p));
            heroY = lerp(floorY - 62, 115, easeOutCubic(p));
            heroAction = 'celebrate';
          } else if (act2P < 0.62) {
            const p = (act2P - 0.42) / 0.2;
            heroX = W * 0.52;
            heroY = lerp(115, floorY - 62, p * p);
            heroAction = 'dive';
            for (let g = 1; g <= 4; g++) {
              ghosts.push({
                x: heroX,
                y: heroY - g * 32,
                scale: 11.5,
                facing: 1,
                action: 'dive',
                alpha: 0.5 - g * 0.1,
                tint: '#38BDF8',
              });
            }
          } else {
            heroX = W * 0.52;
            heroY = floorY - 62;
            heroAction = 'tackle';
          }
        } else if (choreo === 'tactical_roll') {
          // Hawkeye / Black Widow / Star-Lord / Rocket / Punisher:
          // Dash forward -> acrobatic dive-slide / recoil backflip while unleashing weapons!
          if (act2P < 0.48) {
            const p = act2P / 0.48;
            heroX = lerp(W * 0.2, W * 0.62, easeOutCubic(p));
            heroY = floorY - 62 - Math.sin(p * Math.PI) * 90;
            heroFacing = 1;
            heroAction = 'dive';
          } else {
            const p = (act2P - 0.48) / 0.52;
            // Dramatic recoil / slide backward while firing!
            heroX = lerp(W * 0.62, W * 0.28, easeOutCubic(p));
            heroY = floorY - 62;
            heroFacing = 1;
            heroAction = 'shoot';
          }
        } else if (choreo === 'acrobat_blades') {
          // Deadpool / Gamora / Daredevil / Moon Knight:
          // Teleport / acrobatic multi-strike dance across 3 screen positions!
          const spots: Array<[number, number, 1 | -1]> = [
            [W * 0.24, floorY - 62, 1],
            [W * 0.74, 175, -1],
            [W * 0.3, 185, 1],
            [W * 0.54, floorY - 62, 1],
          ];
          const idx = Math.min(3, Math.floor(act2P * 4));
          const frac = clamp01(act2P * 4 - idx);
          if (hero.id === 'deadpool') {
            // Instant comedic teleport blinks!
            heroX = spots[idx][0];
            heroY = spots[idx][1] - Math.sin(frac * Math.PI) * 28;
            heroFacing = spots[idx][2];
            heroAction = 'shoot';
          } else {
            const prev = spots[Math.max(0, idx - 1)];
            heroX = lerp(prev[0], spots[idx][0], easeOutCubic(frac));
            heroY = lerp(prev[1], spots[idx][1], easeOutCubic(frac)) - Math.sin(frac * Math.PI) * 65;
            heroFacing = spots[idx][2];
            heroAction = 'dive';
            ghosts.push({
              x: lerp(prev[0], spots[idx][0], Math.max(0, frac - 0.16)),
              y: lerp(prev[1], spots[idx][1], Math.max(0, frac - 0.16)),
              scale: 11.5,
              facing: heroFacing,
              action: 'dive',
              alpha: 0.4,
              tint: abilityColor,
            });
          }
        } else if (choreo === 'titan_rampage') {
          // Hulk / Juggernaut / Rhino / Thing / Colossus / Shocker / etc.:
          // Heavy sprint charge -> colossal leap across the arena -> earth-shattering SMASH!
          if (act2P < 0.35) {
            const p = act2P / 0.35;
            heroX = lerp(W * 0.2, W * 0.4, easeInOutQuad(p));
            heroY = floorY - 62;
            heroAction = 'skate';
          } else if (act2P < 0.64) {
            const p = (act2P - 0.35) / 0.29;
            heroX = lerp(W * 0.4, W * 0.64, p);
            heroY = floorY - 62 - Math.sin(p * Math.PI) * 195;
            heroAction = 'celebrate';
          } else {
            heroX = W * 0.64;
            heroY = floorY - 62;
            heroAction = 'tackle';
          }
        } else if (choreo === 'portal_sorcery') {
          // Doctor Strange / Wong / Loki / Doom / Mysterio / Hela / Kang / Red Skull:
          // Glides forward, steps through / summons mystic constructs across screen!
          if (hero.id === 'mysterio' && act2P > 0.25 && act2P < 0.6) {
            heroAlpha = 0.22;
            heroX = lerp(W * 0.32, W * 0.68, (act2P - 0.25) / 0.35);
            heroY = floorY - 82;
          } else {
            heroX = lerp(W * 0.32, W * 0.44, easeOutCubic(act2P));
            heroY = floorY - 62 - Math.sin(act2P * Math.PI) * 32;
          }
          heroAction = act2P < 0.3 ? 'tackle' : 'shoot';
        } else if (choreo === 'chaos_hex' || choreo === 'magnetic_orbit' || choreo === 'phoenix_soar') {
          // Scarlet Witch / Magneto / Phoenix Force: dramatic rising levitation + sweeping flight!
          heroX = W * 0.44 + Math.sin(act2P * Math.PI * 2) * 95;
          heroY = floorY - 72 - Math.sin(act2P * Math.PI) * 135;
          heroAction = 'celebrate';
          if (choreo === 'phoenix_soar') {
            for (let g = 1; g <= 3; g++) {
              ghosts.push({
                x: heroX - g * 20,
                y: heroY + g * 12,
                scale: 11.5,
                facing: 1,
                action: 'celebrate',
                alpha: 0.42 - g * 0.1,
                tint: '#F97316',
              });
            }
          }
        } else if (choreo === 'hellfire_chain') {
          // Ghost Rider: Blazing sprint across left->right->center leaving fire trails & whirling chain!
          if (act2P < 0.55) {
            const p = act2P / 0.55;
            heroX = lerp(W * 0.18, W * 0.78, easeInOutQuad(p));
            heroY = floorY - 62;
            heroFacing = 1;
            heroAction = 'skate';
          } else {
            const p = (act2P - 0.55) / 0.45;
            heroX = lerp(W * 0.78, W * 0.45, easeOutCubic(p));
            heroY = floorY - 62;
            heroFacing = -1;
            heroAction = 'shoot';
          }
        } else if (choreo === 'chi_dragon_kick') {
          // Iron Fist: Martial arts sprint + soaring golden dragon-chi flying kick across the rink!
          const p = clamp01(act2P * 1.25);
          heroX = lerp(W * 0.2, W * 0.72, easeOutCubic(p));
          heroY = floorY - 62 - Math.sin(p * Math.PI) * 140;
          heroAction = p < 0.85 ? 'dive' : 'tackle';
          for (let g = 1; g <= 4; g++) {
            ghosts.push({
              x: heroX - g * 28,
              y: heroY + g * 6,
              scale: 11.5,
              facing: 1,
              action: 'dive',
              alpha: 0.48 - g * 0.1,
              tint: '#FDE047',
            });
          }
        } else if (choreo === 'cosmic_surf') {
          // Silver Surfer: Full sinusoidal cosmic board carving across entire screen!
          heroX = lerp(W * 0.12, W * 0.86, easeInOutQuad(act2P));
          heroY = 250 + Math.sin(act2P * Math.PI * 2.5) * 105;
          heroFacing = 1;
          heroAction = 'skate';
          for (let g = 1; g <= 5; g++) {
            const gp = Math.max(0, act2P - g * 0.045);
            ghosts.push({
              x: lerp(W * 0.12, W * 0.86, easeInOutQuad(gp)),
              y: 250 + Math.sin(gp * Math.PI * 2.5) * 105,
              scale: 11.5,
              facing: 1,
              action: 'skate',
              alpha: 0.46 - g * 0.08,
              tint: '#7DD3FC',
            });
          }
        } else if (choreo === 'goblin_glider') {
          // Green Goblin: Swooping figure-8 glider pass dropping pumpkin bombs!
          heroX = W * 0.5 + Math.cos(act2P * Math.PI * 2 + Math.PI) * 290;
          heroY = 195 + Math.sin(act2P * Math.PI * 4) * 65;
          heroFacing = Math.sin(act2P * Math.PI * 2) >= 0 ? 1 : -1;
          heroAction = 'shoot';
        } else if (choreo === 'optic_recoil') {
          // Cyclops: Steps forward, braces, then slides backward from massive crimson Optic Beam recoil!
          if (act2P < 0.25) {
            heroX = lerp(W * 0.24, W * 0.36, act2P / 0.25);
            heroAction = 'skate';
          } else {
            const bp = (act2P - 0.25) / 0.75;
            heroX = lerp(W * 0.36, W * 0.22, easeOutCubic(bp));
            heroAction = 'shoot';
          }
          heroY = floorY - 62;
        } else if (choreo === 'nature_storm') {
          // Groot / Sandman: Advances into center while erupting roots / transforming into sand vortex!
          heroX = lerp(W * 0.26, W * 0.5, easeOutCubic(act2P));
          heroY = floorY - 62 - (hero.id === 'sandman' ? Math.sin(act2P * Math.PI) * 40 : 0);
          heroAction = act2P < 0.4 ? 'skate' : 'tackle';
        } else if (choreo === 'ultron_drones') {
          // Ultron: Glides menacingly right-to-left-to-center flanked by drone squad!
          heroX = W * 0.5 + Math.sin(act2P * Math.PI * 1.5) * 140;
          heroY = floorY - 110 + Math.sin(t * 6) * 12;
          heroAction = 'shoot';
        } else if (choreo === 'infinity_snap') {
          // Thanos: Heavy menacing march to center -> raises Gauntlet -> SNAPS!
          heroX = lerp(W * 0.34, W * 0.5, easeOutCubic(Math.min(1, act2P * 1.8)));
          heroY = floorY - 62;
          heroAction = act2P < 0.45 ? 'skate' : 'celebrate';
        } else {
          // Force Guardian (Invisible Woman / Heimdall / The Watcher / Galactus)
          heroX = lerp(W * 0.3, W * 0.54, easeOutCubic(act2P));
          heroY = floorY - 62 - (hero.id === 'the-watcher' ? 35 : 0);
          if (hero.id === 'invisible-woman' && act2P < 0.42) {
            heroAlpha = 0.24 + Math.sin(t * 18) * 0.12;
          }
          if (hero.id === 'galactus') {
            heroScalePx = lerp(11.5, 16.5, Math.sin(act2P * Math.PI));
            heroY = floorY - 62 - Math.sin(act2P * Math.PI) * 45;
          }
          heroFacing = hero.isGoalkeeper ? -1 : 1;
          heroAction = act2P < 0.35 ? 'skate' : 'dive';
        }
      } else {
        // ACT 3: CLIMAX HEROIC CENTER VICTORY POSE (3.65s - 5.05s)
        heroX = lerp(heroX, W * 0.5, easeOutCubic(act3P));
        heroY = floorY - 68;
        heroScalePx = lerp(11.5, 14.5, easeOutCubic(act3P));
        heroAction = 'celebrate';
        heroFacing = 1;
        heroAlpha = 1;
      }

      // Spotlight tracks the moving hero!
      const beamAlpha = clamp01(t / 0.5) * (t > 3.65 ? 0.95 : 0.62);
      const spotX = clamp01(heroX / W) * W;
      const spotGrad = ctx.createLinearGradient(spotX, 0, spotX, floorY + 60);
      spotGrad.addColorStop(0, `${rarityMeta.color}55`);
      spotGrad.addColorStop(0.55, `${abilityColor}24`);
      spotGrad.addColorStop(1, 'rgba(2,4,10,0)');
      ctx.save();
      ctx.globalAlpha = beamAlpha;
      ctx.fillStyle = spotGrad;
      ctx.beginPath();
      ctx.moveTo(spotX - 68, 0);
      ctx.lineTo(spotX + 68, 0);
      ctx.lineTo(spotX + 250, floorY + 55);
      ctx.lineTo(spotX - 250, floorY + 55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Dark reflective ice arena floor
      if (t > 0.22) {
        const floorFade = clamp01((t - 0.22) / 0.35);
        ctx.save();
        ctx.globalAlpha = floorFade;
        const floorGrad = ctx.createLinearGradient(0, floorY - 30, 0, H);
        floorGrad.addColorStop(0, 'rgba(10, 18, 36, 0)');
        floorGrad.addColorStop(0.28, `${rarityMeta.color}28`);
        floorGrad.addColorStop(0.55, 'rgba(9, 17, 34, 0.92)');
        floorGrad.addColorStop(1, '#02040A');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(-20, floorY - 30, W + 40, H - floorY + 60);

        ctx.fillStyle = `${rarityMeta.color}66`;
        ctx.fillRect(0, floorY - 12, W, 2);

        // Ground shadow under moving hero
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.ellipse(heroX, floorY + 14, Math.max(16, heroScalePx * 5.2), 11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Drifting cosmic pixel embers
      for (let i = 0; i < 26; i++) {
        const px = ((i * 97 + t * (28 + (i % 4) * 16)) % (W + 40)) - 20;
        const py = ((i * 53 - t * (20 + (i % 3) * 18)) % H + H) % H;
        const sz = i % 3 === 0 ? 4 : 2;
        ctx.fillStyle = i % 2 === 0 ? `${rarityMeta.color}88` : `${abilityColor}88`;
        ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
      }

      // 3. CLIMAX COMIC SPEEDLINES (3.65s+)
      if (t >= 3.65) {
        const cp = clamp01((t - 3.65) / 0.38);
        ctx.save();
        ctx.translate(W * 0.5, H * 0.48);
        for (let i = 0; i < 36; i++) {
          const ang = (i / 36) * Math.PI * 2 + t * 0.35;
          const inner = 135 + (i % 3) * 30;
          ctx.strokeStyle =
            i % 3 === 0 ? '#FFFFFFAA' : i % 2 === 0 ? `${rarityMeta.color}AA` : `${abilityColor}88`;
          ctx.lineWidth = i % 3 === 0 ? 4 : 2;
          ctx.globalAlpha = 0.72 * cp;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
          ctx.lineTo(Math.cos(ang) * 620, Math.sin(ang) * 620);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. BEHIND-HERO REAL-POWER ENVIRONMENT FX
      // Entrance Portals & Web-line
      if (t < 1.5 && (choreo === 'portal_sorcery' || choreo === 'infinity_snap')) {
        const openR = act1P < 0.82 ? easeOutCubic(act1P / 0.4) * 95 : Math.max(0, (1 - (act1P - 0.82) / 0.18) * 95);
        drawPortalRing(
          ctx,
          W * 0.18,
          floorY - 76,
          openR * 0.65,
          openR,
          t,
          choreo === 'infinity_snap' ? '#38BDF8' : abilityColor,
          '#FEF08A',
        );
      }
      if (t < 1.35 && choreo === 'web_acrobat') {
        ctx.save();
        ctx.strokeStyle = hero.id === 'iron-spider' ? '#FACC15' : '#F8FAFC';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(W * 0.54, 0);
        ctx.lineTo(heroX + 16, heroY - 36);
        ctx.stroke();
        ctx.restore();
      }

      if (t >= 1.45 && t < 3.72) {
        if (choreo === 'phoenix_soar') {
          // Huge flapping flaming Phoenix wings behind Jean Grey!
          const flap = Math.sin(t * 14) * 28;
          const wingSpan = 120 + easeOutCubic(act2P) * 250;
          ctx.save();
          for (const side of [-1, 1]) {
            for (let f = 0; f < 9; f++) {
              const ang = -1.0 + f * 0.17;
              const len = wingSpan * (1 - Math.abs(f - 4) * 0.1);
              const ex = heroX + side * Math.cos(ang) * len;
              const ey = heroY - 25 + Math.sin(ang) * len * 0.72 + flap * (f / 8);
              ctx.strokeStyle = f % 2 === 0 ? '#F97316' : '#FACC15';
              ctx.lineWidth = 14 - f * 0.8;
              ctx.beginPath();
              ctx.moveTo(heroX, heroY - 20);
              ctx.lineTo(ex, ey);
              ctx.stroke();
              ctx.fillStyle = '#FEF08A';
              ctx.fillRect(Math.round(ex - 5), Math.round(ey - 5), 10, 10);
            }
          }
          ctx.restore();
        } else if (choreo === 'thunder_dive') {
          // Storm clouds gathering overhead!
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          for (let c = 0; c < 7; c++) {
            ctx.beginPath();
            ctx.arc(100 + c * 130, 38 + (c % 2) * 16, 75, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
          if (act2P >= 0.6) {
            drawGroundCracks(ctx, heroX, floorY, (act2P - 0.6) / 0.4, '#38BDF8');
          }
        } else if (choreo === 'titan_rampage' && act2P >= 0.62) {
          drawGroundCracks(ctx, heroX, floorY, (act2P - 0.62) / 0.38, abilityColor);
        } else if (choreo === 'hellfire_chain') {
          // Blazing wall of hellfire tracks left behind Ghost Rider's skates!
          const trailStart = Math.min(heroX, W * 0.18);
          const trailEnd = Math.max(heroX, W * 0.78);
          for (let fx = trailStart; fx < trailEnd; fx += 24) {
            const fh = 18 + Math.abs(Math.sin(t * 16 + fx * 0.08)) * 34;
            ctx.fillStyle = '#EA580C';
            ctx.fillRect(Math.round(fx), Math.round(floorY + 6 - fh), 16, Math.round(fh));
            ctx.fillStyle = '#FDE047';
            ctx.fillRect(Math.round(fx + 4), Math.round(floorY + 6 - fh * 0.55), 8, Math.round(fh * 0.55));
          }
        } else if (choreo === 'cosmic_surf') {
          // Gleaming Silver Surfboard right beneath Silver Surfer's feet + starry cosmic trail!
          ctx.save();
          const trailGrad = ctx.createLinearGradient(heroX - 280, heroY, heroX, heroY);
          trailGrad.addColorStop(0, 'rgba(56,189,248,0)');
          trailGrad.addColorStop(1, 'rgba(224,242,254,0.8)');
          ctx.fillStyle = trailGrad;
          ctx.fillRect(Math.max(0, heroX - 280), heroY + 34, 270, 14);
          // Surfboard hull
          ctx.fillStyle = '#E2E8F0';
          ctx.beginPath();
          ctx.ellipse(heroX + 4, heroY + 42, 62, 11, -0.06, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        } else if (choreo === 'goblin_glider') {
          // Bat-shaped Goblin Glider + purple smoke exhaust!
          ctx.save();
          for (let s = 1; s <= 7; s++) {
            ctx.fillStyle = s % 2 === 0 ? 'rgba(168,85,247,0.45)' : 'rgba(249,115,22,0.4)';
            ctx.fillRect(Math.round(heroX - heroFacing * s * 22), Math.round(heroY + 40 + Math.sin(t * 10 + s) * 8), 16, 12);
          }
          ctx.fillStyle = '#475569';
          ctx.fillRect(Math.round(heroX - 46), Math.round(heroY + 36), 92, 12);
          ctx.fillStyle = '#F97316';
          ctx.fillRect(Math.round(heroX - 54), Math.round(heroY + 32), 16, 16);
          ctx.fillRect(Math.round(heroX + 38), Math.round(heroY + 32), 16, 16);
          ctx.restore();
        } else if (choreo === 'acrobat_blades' && hero.id === 'moon-knight') {
          // Giant glowing silver crescent moon behind Moon Knight!
          ctx.save();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(W * 0.5, 145, 76, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#02040A';
          ctx.beginPath();
          ctx.arc(W * 0.5 + 28, 134, 68, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (choreo === 'portal_sorcery' && hero.id === 'loki') {
          // Two emerald illusion clones flanking Loki!
          for (const offset of [-135, 135]) {
            ctx.save();
            ctx.globalAlpha = 0.42 + Math.sin(t * 16) * 0.12;
            ctx.filter = 'hue-rotate(25deg) brightness(1.1) drop-shadow(0 0 12px #10B981)';
            drawAnimalHockeySprite(ctx, hero, heroX + offset, heroY, 10.5, t + 0.3, {
              action: 'shoot',
              facing: offset < 0 ? 1 : -1,
              abilityActive: true,
            });
            ctx.restore();
          }
        } else if (choreo === 'web_acrobat' && hero.id === 'iron-spider') {
          // 4 Golden Iron-Spider articulated mechanical spider legs!
          ctx.save();
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = 7;
          for (let leg = 0; leg < 4; leg++) {
            const side = leg < 2 ? -1 : 1;
            const row = leg % 2;
            const kneeX = heroX + side * (78 + row * 22);
            const kneeY = heroY - 68 - row * 26 + Math.sin(t * 12 + leg) * 14;
            const tipX = heroX + side * (135 + row * 25);
            const tipY = heroY + 12 - row * 38;
            ctx.beginPath();
            ctx.moveTo(heroX, heroY - 22);
            ctx.lineTo(kneeX, kneeY);
            ctx.lineTo(tipX, tipY);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 5. DRAW SPEED AFTERIMAGE GHOSTS (for Black Panther dashes, Ant-Man zip, Silver Surfer, etc.)
      for (const g of ghosts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.06, g.alpha);
        if (g.tint) {
          ctx.filter = `drop-shadow(0 0 12px ${g.tint}) saturate(1.8)`;
        }
        drawAnimalHockeySprite(ctx, hero, g.x, g.y, g.scale, t, {
          action: g.action,
          facing: g.facing,
          abilityActive: true,
        });
        ctx.restore();
      }

      // 6. DRAW THE ACTUAL 2D HD PIXEL-ART HERO SPRITE!
      if (heroVisible) {
        ctx.save();
        ctx.globalAlpha = heroAlpha;
        if (heroRotation !== 0) {
          ctx.translate(heroX, heroY);
          ctx.rotate(heroRotation);
          ctx.translate(-heroX, -heroY);
        }
        if (shadowReveal < 0.99) {
          ctx.filter = `brightness(${0.1 + shadowReveal * 0.9}) drop-shadow(0 0 14px ${rarityMeta.color})`;
        } else {
          ctx.filter = `drop-shadow(0 0 18px ${rarityMeta.color}AA)`;
        }
        drawAnimalHockeySprite(ctx, hero, heroX, heroY, heroScalePx, t, {
          action: heroAction,
          facing: heroFacing,
          abilityActive: t >= 1.45,
        });
        ctx.restore();
      }

      // 7. FOREGROUND REAL-POWER SIGNATURE FX (1.45s - 3.72s)
      if (t >= 1.45 && t < 3.72) {
        if (choreo === 'quantum_shrink') {
          // Concentric red/blue Pym Particle size-shift rings + Giant stomp shockwave!
          const ringCol = hero.id === 'ant-man' ? '#EF4444' : '#FACC15';
          const ringAlt = hero.id === 'ant-man' ? '#38BDF8' : '#38BDF8';
          if (act2P < 0.22 || (act2P > 0.66 && act2P < 0.82)) {
            for (let r = 0; r < 4; r++) {
              const rad = 20 + ((t * 280 + r * 38) % 130);
              ctx.save();
              ctx.strokeStyle = r % 2 === 0 ? ringCol : ringAlt;
              ctx.lineWidth = 4;
              ctx.globalAlpha = Math.max(0.15, 1 - rad / 140);
              ctx.beginPath();
              ctx.arc(heroX, heroY - 12, rad, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }
          if (act2P >= 0.72) {
            drawGroundCracks(ctx, W * 0.5, floorY, (act2P - 0.72) / 0.28, ringCol);
            drawPixelExplosion(ctx, W * 0.5, floorY + 4, (act2P - 0.72) / 0.28, ringCol, ringAlt, 240);
          }
        } else if (choreo === 'claw_dash') {
          // Glowing curved triple-claw slashes along EVERY dash trajectory + Black Panther purple kinetic dome!
          const slashCol =
            hero.id === 'black-panther' ? '#C084FC' : hero.id === 'carnage' ? '#EF4444' : '#E2E8F0';
          const slashPaths: Array<[number, number, number, number]> = [
            [W * 0.18, floorY - 75, W * 0.82, floorY - 140],
            [W * 0.82, floorY - 135, W * 0.22, floorY - 195],
            [W * 0.22, floorY - 185, W * 0.78, floorY - 70],
          ];
          slashPaths.forEach(([x0, y0, x1, y1], i) => {
            const sp = clamp01((act2P - i * 0.22) * 3.4);
            if (sp <= 0) return;
            const alpha = Math.max(0, 1 - Math.max(0, act2P - i * 0.22 - 0.35) * 2.2);
            const ex = lerp(x0, x1, easeOutCubic(sp));
            const ey = lerp(y0, y1, easeOutCubic(sp));
            ctx.save();
            ctx.globalAlpha = alpha;
            for (const off of [-14, 0, 14]) {
              ctx.strokeStyle = slashCol;
              ctx.lineWidth = 7;
              ctx.beginPath();
              ctx.moveTo(x0, y0 + off);
              ctx.lineTo(ex, ey + off);
              ctx.stroke();
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(x0, y0 + off);
              ctx.lineTo(ex, ey + off);
              ctx.stroke();
            }
            ctx.restore();
          });
          if (act2P >= 0.75) {
            // Vibranium Kinetic Pulse Dome / Berserker shockwave!
            drawPixelExplosion(
              ctx,
              W * 0.5,
              floorY - 40,
              (act2P - 0.75) / 0.25,
              slashCol,
              '#FFFFFF',
              290,
            );
          }
        } else if (choreo === 'web_acrobat') {
          // Real web-zip line + crisscrossing spider-web snare net (+ Miles yellow electric arcs!)
          const webCol = hero.id === 'iron-spider' ? '#FACC15' : '#F8FAFC';
          const anchors: Array<[number, number]> = [
            [W * 0.86, 85],
            [W * 0.14, 95],
            [W * 0.88, 340],
            [W * 0.65, 220],
            [W * 0.78, 405],
          ];
          anchors.forEach(([ax, ay], i) => {
            const wp = clamp01((act2P - i * 0.12) * 2.6);
            if (wp <= 0) return;
            const ex = lerp(heroX + heroFacing * 24, ax, easeOutCubic(wp));
            const ey = lerp(heroY - 18, ay, easeOutCubic(wp));
            ctx.save();
            ctx.strokeStyle = webCol;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(heroX + heroFacing * 24, heroY - 18);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            if (hero.id === 'miles-morales' && wp > 0.25) {
              drawJaggedBolt(ctx, heroX, heroY - 18, ex, ey, 7, 14, i + Math.floor(t * 24), '#38BDF8', 3);
            }
            ctx.restore();
          });
        } else if (choreo === 'symbiote_lunge') {
          // 6 writhing articulated Symbiote tendrils / metallic Doc Ock claws slamming & reaching!
          const isOck = hero.id === 'doc-ock';
          const outer = isOck ? '#94A3B8' : '#18181B';
          const inner = isOck ? '#4ADE80' : '#F8FAFC';
          for (let i = 0; i < 6; i++) {
            const reach = easeOutCubic(act2P) * (240 + (i % 3) * 75);
            const ang = -0.95 + i * 0.36 + Math.sin(t * 10 + i) * 0.18;
            const tx = heroX + Math.cos(ang) * reach;
            const ty = heroY - 22 + Math.sin(ang) * reach * 0.85;
            drawJaggedBolt(ctx, heroX, heroY - 22, tx, ty, 8, isOck ? 14 : 24, i * 3 + Math.floor(t * 12), outer, 9);
            drawJaggedBolt(ctx, heroX, heroY - 22, tx, ty, 8, isOck ? 14 : 24, i * 3 + Math.floor(t * 12), inner, 2.5);
            if (isOck) {
              ctx.fillStyle = '#EF4444';
              ctx.fillRect(Math.round(tx - 6), Math.round(ty - 6), 12, 12);
            }
          }
        } else if (choreo === 'shield_ricochet') {
          if (hero.id === 'winter-soldier') {
            // Bionic metal arm silver shockwave + red star pulse!
            if (act2P >= 0.45) {
              drawGroundCracks(ctx, heroX + 45, floorY, (act2P - 0.45) / 0.55, '#94A3B8');
              drawPixelExplosion(ctx, heroX + 45, floorY - 12, (act2P - 0.45) / 0.55, '#E2E8F0', '#EF4444', 210);
            }
          } else {
            // Triple wall-ricochet Vibranium Shield returning right into Cap's hands!
            const pts: Array<[number, number]> = [
              [heroX + 36, heroY - 22],
              [W - 95, 115],
              [W - 120, floorY - 35],
              [W * 0.52, floorY - 75],
            ];
            const segF = clamp01((act2P - 0.2) / 0.68) * 3;
            const seg = Math.min(2, Math.floor(segF));
            const sp = segF - seg;
            if (act2P >= 0.2) {
              const sx = lerp(pts[seg][0], pts[seg + 1][0], sp);
              const sy = lerp(pts[seg][1], pts[seg + 1][1], sp);
              ctx.save();
              ctx.strokeStyle = '#38BDF8AA';
              ctx.lineWidth = 10;
              ctx.beginPath();
              ctx.moveTo(pts[seg][0], pts[seg][1]);
              ctx.lineTo(sx, sy);
              ctx.stroke();
              const isTask = hero.id === 'taskmaster';
              ctx.fillStyle = isTask ? '#F97316' : '#DC2626';
              ctx.beginPath();
              ctx.arc(sx, sy, 28, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#F8FAFC';
              ctx.beginPath();
              ctx.arc(sx, sy, 20, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = isTask ? '#1D4ED8' : '#DC2626';
              ctx.beginPath();
              ctx.arc(sx, sy, 13, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#1D4ED8';
              ctx.beginPath();
              ctx.arc(sx, sy, 8, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(Math.round(sx - 3), Math.round(sy - 3), 6, 6);
              ctx.restore();
              if (seg >= 1) drawPixelExplosion(ctx, pts[1][0], pts[1][1], clamp01((segF - 1) * 2), '#38BDF8', '#FFFFFF', 75);
              if (seg >= 2) drawPixelExplosion(ctx, pts[2][0], pts[2][1], clamp01((segF - 2) * 2), '#EF4444', '#FFFFFF', 75);
            }
          }
        } else if (choreo === 'flight_strafe') {
          // Thruster fire behind boots + signature weapon (Unibeam / War Machine missiles / Binary Supernova / Vision Mind Beam / Wings)!
          ctx.save();
          ctx.fillStyle = '#F97316';
          ctx.fillRect(Math.round(heroX - heroFacing * 28), Math.round(heroY + 28), 26, 10);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(Math.round(heroX - heroFacing * 22), Math.round(heroY + 30), 16, 6);
          ctx.restore();
          if (act2P >= 0.55) {
            const fp = (act2P - 0.55) / 0.45;
            if (hero.id === 'war-machine') {
              // Salvo of arcing micro-missiles exploding across the floor!
              for (let m = 0; m < 5; m++) {
                const mp = clamp01((fp - m * 0.1) * 1.9);
                if (mp <= 0) continue;
                const tx = W * 0.52 + m * 85;
                const mx = lerp(heroX + 26, tx, mp);
                const my = lerp(heroY - 30, floorY, mp) - Math.sin(mp * Math.PI) * 95;
                if (mp < 0.85) {
                  ctx.fillStyle = '#E2E8F0';
                  ctx.fillRect(Math.round(mx - 8), Math.round(my - 3), 16, 6);
                  ctx.fillStyle = '#F97316';
                  ctx.fillRect(Math.round(mx - 14), Math.round(my - 2), 6, 4);
                } else {
                  drawPixelExplosion(ctx, tx, floorY - 8, (mp - 0.85) / 0.15, '#EF4444', '#FACC15', 95);
                }
              }
            } else if (hero.id === 'captain-marvel' || hero.id === 'sentry') {
              drawPixelExplosion(ctx, heroX, heroY - 12, fp, '#FDE047', '#F97316', 310);
            } else if (hero.id === 'falcon' || hero.id === 'vulture') {
              // Swooping Redwing drone / razor wing feathers!
              for (let f = 0; f < 6; f++) {
                const fpp = clamp01((fp - f * 0.08) * 2.2);
                const fx = lerp(heroX + 24, W - 40, easeOutCubic(fpp));
                const fy = heroY - 40 + f * 22;
                ctx.fillStyle = hero.id === 'falcon' ? '#EF4444' : '#4ADE80';
                ctx.fillRect(Math.round(fx - 26), Math.round(fy - 4), 32, 8);
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(Math.round(fx - 12), Math.round(fy - 2), 16, 4);
              }
            } else {
              // Iron Man Unibeam / Vision Mind Stone beam!
              const beamLen = easeOutCubic(Math.min(1, fp * 2.1)) * (W - heroX + 40);
              const beamH = 26 + Math.sin(t * 50) * 6;
              const by = hero.id === 'vision' ? heroY - 52 : heroY - 26;
              ctx.save();
              ctx.fillStyle = `${abilityColor}77`;
              ctx.fillRect(heroX + 28, by - beamH, beamLen, beamH * 2);
              ctx.fillStyle = abilityColor;
              ctx.fillRect(heroX + 28, by - beamH * 0.55, beamLen, beamH * 1.1);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(heroX + 28, by - beamH * 0.22, beamLen, beamH * 0.44);
              ctx.restore();
            }
          }
        } else if (choreo === 'thunder_dive') {
          if (act2P >= 0.42) {
            drawJaggedBolt(ctx, heroX, 0, heroX, heroY - 20, 10, 26, Math.floor(t * 26), abilityColor, 7);
          }
          if (act2P >= 0.6) {
            const lp = (act2P - 0.6) / 0.4;
            drawJaggedBolt(ctx, heroX - 180, 0, heroX - 150, floorY, 10, 22, Math.floor(t * 28) + 4, '#38BDF8', 5);
            drawJaggedBolt(ctx, heroX + 180, 0, heroX + 150, floorY, 10, 22, Math.floor(t * 28) + 9, '#FACC15', 5);
            drawPixelExplosion(ctx, heroX, floorY + 2, lp, '#38BDF8', '#FDE047', 260);
          }
        } else if (choreo === 'tactical_roll') {
          if (act2P >= 0.45) {
            const wp = (act2P - 0.45) / 0.55;
            if (hero.id === 'hawkeye') {
              // 3 Purple Trick Arrows splitting into a sonic blast!
              for (let a = 0; a < 3; a++) {
                const ap = clamp01((wp - a * 0.12) * 2.1);
                const ax = lerp(heroX + 35, W - 70, easeOutCubic(ap));
                const ay = heroY - 52 + a * 28;
                ctx.fillStyle = '#C084FC';
                ctx.fillRect(Math.round(ax - 44), Math.round(ay - 3), 48, 6);
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(Math.round(ax), Math.round(ay - 5), 10, 10);
                if (ap > 0.78) drawPixelExplosion(ctx, W - 80, ay, (ap - 0.78) / 0.22, '#A855F7', '#FDE047', 90);
              }
            } else if (hero.id === 'black-widow') {
              // Dual Widow's Bite electric wrist stingers!
              drawJaggedBolt(ctx, heroX + 28, heroY - 30, W - 50, heroY - 65, 11, 20, Math.floor(t * 28), '#38BDF8', 5);
              drawJaggedBolt(ctx, heroX + 28, heroY - 12, W - 50, heroY + 25, 11, 20, Math.floor(t * 28) + 5, '#EF4444', 5);
            } else if (hero.id === 'star-lord') {
              // Elemental Blaster: Fire beam + Ice shard volley!
              drawJaggedBolt(ctx, heroX + 28, heroY - 34, W - 60, heroY - 60, 10, 16, Math.floor(t * 20), '#38BDF8', 6);
              drawJaggedBolt(ctx, heroX + 28, heroY - 14, W - 60, heroY + 20, 10, 16, Math.floor(t * 20) + 9, '#F97316', 6);
            } else if (hero.id === 'rocket') {
              // Giant comical Hadron Cannon energy blast!
              const bx = lerp(heroX + 42, W - 60, easeOutCubic(wp));
              ctx.fillStyle = '#F97316';
              ctx.beginPath();
              ctx.arc(bx, heroY - 22, 34, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#FEF08A';
              ctx.beginPath();
              ctx.arc(bx, heroY - 22, 18, 0, Math.PI * 2);
              ctx.fill();
              if (wp > 0.7) drawPixelExplosion(ctx, W - 75, heroY - 22, (wp - 0.7) / 0.3, '#FB923C', '#38BDF8', 210);
            } else {
              // Punisher tactical tracers + flying brass shells!
              for (let b = 0; b < 7; b++) {
                const bp = clamp01((wp - b * 0.08) * 2.6);
                const bx = lerp(heroX + 34, W - 40, bp);
                const by = heroY - 46 + (b % 3) * 18;
                ctx.fillStyle = '#FDE047';
                ctx.fillRect(Math.round(bx - 28), Math.round(by - 2), 32, 4);
              }
            }
          }
        } else if (choreo === 'acrobat_blades') {
          if (hero.id === 'daredevil') {
            // Red Radar Sense Sonar Rings pulsing across the dark screen!
            for (let r = 0; r < 4; r++) {
              const rad = ((t * 360 + r * 95) % 420) + 20;
              ctx.save();
              ctx.strokeStyle = '#EF4444';
              ctx.lineWidth = 3;
              ctx.globalAlpha = Math.max(0.1, 1 - rad / 440);
              ctx.beginPath();
              ctx.arc(heroX, heroY - 22, rad, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          } else if (hero.id === 'moon-knight') {
            // Raining silver crescent darts!
            for (let d = 0; d < 6; d++) {
              const dp = clamp01((act2P - d * 0.1) * 2.1);
              const dx = W * 0.25 + d * 105;
              const dy = lerp(90, floorY, easeOutCubic(dp));
              ctx.strokeStyle = '#F8FAFC';
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.arc(dx, dy, 16, -0.8, 1.8);
              ctx.stroke();
            }
          } else {
            // Deadpool / Gamora rapid crossing katana / sword arcs!
            const col = hero.id === 'gamora' ? '#34D399' : '#EF4444';
            drawPixelExplosion(ctx, heroX, heroY - 12, (act2P * 3) % 1, col, '#FFFFFF', 120);
          }
        } else if (choreo === 'titan_rampage') {
          if (hero.id === 'shocker') {
            // Concentric yellow vibro-shockwave rings!
            for (let r = 0; r < 4; r++) {
              const rad = 28 + ((t * 340 + r * 65) % 240);
              ctx.strokeStyle = '#FACC15';
              ctx.lineWidth = 6;
              ctx.beginPath();
              ctx.arc(heroX + 45, heroY - 14, rad, -0.7, 0.7);
              ctx.stroke();
            }
          }
          if (act2P >= 0.62) {
            const sp = (act2P - 0.62) / 0.38;
            drawPixelExplosion(ctx, heroX, floorY + 6, sp, abilityColor, rarityMeta.color, 275);
            for (let i = 0; i < 12; i++) {
              const dir = i % 2 === 0 ? 1 : -1;
              const rx = heroX + dir * (35 + i * 30) * easeOutCubic(sp);
              const ry = floorY - Math.sin(sp * Math.PI) * (95 + (i % 4) * 45);
              const sz = 12 + (i % 3) * 6;
              ctx.fillStyle = i % 3 === 0 ? abilityColor : '#64748B';
              ctx.fillRect(Math.round(rx - sz / 2), Math.round(ry - sz / 2), sz, sz);
            }
          }
        } else if (choreo === 'portal_sorcery') {
          if (hero.id === 'hela') {
            // Rain of emerald Necroswords impaling the dark ice!
            for (let s = 0; s < 6; s++) {
              const sp = clamp01((act2P - s * 0.1) * 2.4);
              const sx = W * 0.45 + s * 78;
              const sy = lerp(-40, floorY - 8, easeOutCubic(sp));
              ctx.strokeStyle = '#10B981';
              ctx.lineWidth = 6;
              ctx.beginPath();
              ctx.moveTo(sx + 26, sy - 68);
              ctx.lineTo(sx, sy);
              ctx.stroke();
            }
          } else if (hero.id === 'kang') {
            // Blue Chronosphere clockwork ring freezing time!
            ctx.save();
            ctx.translate(W * 0.56, floorY - 120);
            ctx.rotate(t * 1.4);
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(0, 0, 125 * easeOutCubic(act2P), 0, Math.PI * 2);
            ctx.stroke();
            for (let k = 0; k < 12; k++) {
              const a = (k / 12) * Math.PI * 2;
              ctx.fillStyle = '#E0F2FE';
              ctx.fillRect(Math.round(Math.cos(a) * 112 - 4), Math.round(Math.sin(a) * 112 - 4), 8, 8);
            }
            ctx.restore();
          } else {
            // Twin Kamar-Taj portals / Arcane whip shooting from Portal 1 to Portal 2!
            const p1x = heroX + 95;
            const p2x = W * 0.78;
            const r = 68 * easeOutCubic(act2P);
            drawPortalRing(ctx, p1x, heroY - 22, r * 0.55, r, t, abilityColor, '#FEF08A');
            drawPortalRing(ctx, p2x, heroY - 34, r * 0.55, r, -t, abilityColor, '#FFFFFF');
            drawJaggedBolt(ctx, heroX + 26, heroY - 22, p1x, heroY - 22, 6, 12, Math.floor(t * 20), abilityColor, 5);
            drawJaggedBolt(ctx, p2x, heroY - 34, W - 25, heroY - 34, 6, 14, Math.floor(t * 20) + 7, abilityColor, 6);
          }
        } else if (choreo === 'chaos_hex') {
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + t * 4.2;
            const dist = 65 + easeOutCubic(act2P) * 195;
            const ox = heroX + Math.cos(ang) * dist;
            const oy = heroY - 15 + Math.sin(ang) * dist * 0.65;
            ctx.fillStyle = '#E11D48';
            ctx.beginPath();
            ctx.arc(ox, oy, 20, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FDA4AF';
            ctx.beginPath();
            ctx.arc(ox, oy, 9, 0, Math.PI * 2);
            ctx.fill();
          }
          drawPixelExplosion(ctx, heroX, heroY - 15, (act2P * 1.4) % 1, '#F43F5E', '#FFFFFF', 220);
        } else if (choreo === 'magnetic_orbit') {
          // Orbiting steel girders & metal shards launching outward!
          for (let m = 0; m < 8; m++) {
            const ang = (m / 8) * Math.PI * 2 + t * 5.2;
            const dist = 70 + easeOutCubic(act2P) * 190;
            const mx = heroX + Math.cos(ang) * dist;
            const my = heroY - 20 + Math.sin(ang) * dist * 0.55;
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ang);
            ctx.fillStyle = '#94A3B8';
            ctx.fillRect(-18, -5, 36, 10);
            ctx.strokeStyle = '#C084FC';
            ctx.lineWidth = 2;
            ctx.strokeRect(-18, -5, 36, 10);
            ctx.restore();
          }
        } else if (choreo === 'hellfire_chain') {
          // Giant flaming spinning lasso chain!
          const chainR = 90 + easeOutCubic(act2P) * 135;
          for (let c = 0; c < 18; c++) {
            const a = (c / 18) * Math.PI * 2 + t * 7.5;
            const cx = heroX + Math.cos(a) * chainR;
            const cy = heroY - 20 + Math.sin(a) * chainR * 0.45;
            ctx.fillStyle = c % 2 === 0 ? '#F97316' : '#FDE047';
            ctx.fillRect(Math.round(cx - 7), Math.round(cy - 7), 14, 14);
          }
        } else if (choreo === 'chi_dragon_kick') {
          drawPixelExplosion(ctx, heroX + 26, heroY - 12, (act2P * 2.2) % 1, '#FDE047', '#22C55E', 145);
        } else if (choreo === 'goblin_glider') {
          for (let i = 0; i < 3; i++) {
            const bp = clamp01((act2P - i * 0.24) * 2.2);
            if (bp <= 0) continue;
            const bx = W * 0.24 + i * 240;
            const by = lerp(heroY + 25, floorY - 8, easeInOutQuad(bp));
            if (bp < 0.82) {
              ctx.fillStyle = '#F97316';
              ctx.beginPath();
              ctx.arc(bx, by, 14, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#4ADE80';
              ctx.fillRect(Math.round(bx - 5), Math.round(by - 4), 4, 4);
              ctx.fillRect(Math.round(bx + 2), Math.round(by - 4), 4, 4);
            } else {
              drawPixelExplosion(ctx, bx, floorY - 8, (bp - 0.82) / 0.18, '#F97316', '#4ADE80', 125);
            }
          }
        } else if (choreo === 'optic_recoil' && act2P >= 0.25) {
          const bp = (act2P - 0.25) / 0.75;
          const beamLen = easeOutCubic(Math.min(1, bp * 2.5)) * (W - heroX + 40);
          const beamH = 34 + Math.sin(t * 55) * 7;
          ctx.fillStyle = 'rgba(239,68,68,0.55)';
          ctx.fillRect(heroX + 24, heroY - 46 - beamH, beamLen, beamH * 2);
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(heroX + 24, heroY - 46 - beamH * 0.55, beamLen, beamH * 1.1);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(heroX + 24, heroY - 46 - beamH * 0.22, beamLen, beamH * 0.44);
          drawGroundCracks(ctx, W * 0.72, floorY, bp, '#EF4444');
        } else if (choreo === 'nature_storm') {
          const isSand = hero.id === 'sandman';
          for (let i = 0; i < 10; i++) {
            const reach = easeOutCubic(act2P) * (120 + i * 52);
            const vx = heroX - 180 + reach;
            const vy = floorY - Math.sin(act2P * Math.PI * 0.9 + i) * (120 + (i % 3) * 45);
            ctx.fillStyle = isSand ? '#D9A76A' : i % 2 === 0 ? '#15803D' : '#854D0E';
            ctx.fillRect(Math.round(vx - 11), Math.round(vy - 11), 22, 22);
          }
        } else if (choreo === 'ultron_drones') {
          for (const dy of [-85, 65]) {
            const dx = heroX - 110;
            const dpy = heroY + dy;
            ctx.fillStyle = '#94A3B8';
            ctx.fillRect(Math.round(dx - 16), Math.round(dpy - 12), 32, 24);
            ctx.fillStyle = '#EF4444';
            ctx.fillRect(Math.round(dx + 6), Math.round(dpy - 4), 10, 6);
            drawJaggedBolt(ctx, dx + 16, dpy, W - 30, dpy, 8, 8, Math.floor(t * 24) + dy, '#EF4444', 4);
          }
        } else if (choreo === 'infinity_snap') {
          const stones = ['#A855F7', '#38BDF8', '#EF4444', '#F97316', '#FDE047', '#22C55E'];
          if (act2P < 0.52) {
            const sp = act2P / 0.52;
            stones.forEach((col, i) => {
              const ang = (i / 6) * Math.PI * 2 + sp * 5.2;
              const rad = (1 - sp) * 195 + 16;
              const sx = heroX + Math.cos(ang) * rad;
              const sy = heroY - 36 + Math.sin(ang) * rad;
              ctx.fillStyle = col;
              ctx.fillRect(Math.round(sx - 10), Math.round(sy - 10), 20, 20);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(Math.round(sx - 4), Math.round(sy - 4), 8, 8);
            });
          } else {
            const snapP = (act2P - 0.52) / 0.48;
            stones.forEach((col, i) => {
              ctx.save();
              ctx.strokeStyle = col;
              ctx.lineWidth = 8;
              ctx.globalAlpha = Math.max(0, 1 - snapP);
              ctx.beginPath();
              ctx.arc(heroX, heroY - 34, 28 + snapP * (480 + i * 44), 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            });
          }
        } else if (choreo === 'force_guardian') {
          if (hero.id === 'galactus') {
            for (let p = 0; p < 5; p++) {
              const a = (p / 5) * Math.PI * 2 + t * 2.6;
              const dist = 165 * (1 - act2P * 0.45);
              ctx.fillStyle = p % 2 === 0 ? '#38BDF8' : '#C084FC';
              ctx.beginPath();
              ctx.arc(heroX + Math.cos(a) * dist, heroY - 40 + Math.sin(a) * dist * 0.45, 14, 0, Math.PI * 2);
              ctx.fill();
            }
          } else {
            // Shimmering force barrier deflecting an incoming supersonic red-hot puck!
            const puckX =
              act2P < 0.48
                ? lerp(60, heroX - 66, act2P / 0.48)
                : lerp(heroX - 66, -40, (act2P - 0.48) / 0.52);
            const puckY = floorY - 78 + (act2P >= 0.48 ? -(act2P - 0.48) * 190 : 0);
            ctx.save();
            ctx.strokeStyle = abilityColor;
            ctx.fillStyle = `${abilityColor}33`;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.arc(heroX - 45, floorY - 75, 95, Math.PI * 0.55, Math.PI * 1.45);
            ctx.stroke();
            ctx.fillStyle = '#EF4444';
            ctx.fillRect(Math.round(puckX - 18), Math.round(puckY - 7), 36, 14);
            ctx.fillStyle = '#FEF08A';
            ctx.fillRect(Math.round(puckX - 10), Math.round(puckY - 4), 20, 8);
            ctx.restore();
            if (act2P >= 0.47) {
              drawPixelExplosion(ctx, heroX - 66, floorY - 78, clamp01((act2P - 0.47) * 2.3), abilityColor, '#FFFFFF', 140);
            }
          }
        }
      }

      // 8. CLIMAX FLASH & TWIN SHOCKWAVES (3.65s)
      if (t >= 3.65 && t < 4.35) {
        const fp = (t - 3.65) / 0.7;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.85 * (1 - fp));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-20, -20, W + 40, H + 40);
        ctx.restore();
        drawPixelExplosion(ctx, W * 0.5, floorY - 68, fp, rarityMeta.color, abilityColor, 340);
      }

      ctx.restore();

      if (t >= TOTAL_DURATION && !finished) {
        finished = true;
        onFinish();
        return;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [abilityColor, choreo, hero, onFinish, rarityIdx, rarityMeta.color]);

  const alignmentBanner = hero.isGoalkeeper
    ? 'PORTERO EXCLUSIVO'
    : hero.alignment === 'heroe'
      ? 'HÉROE DE LOS VENGADORES'
      : 'VILLANO DE MARVEL';

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black overflow-hidden select-none">
      {/* Top Cinema Widescreen Bar */}
      <div className="fixed top-0 inset-x-0 h-8 sm:h-12 bg-black z-30 border-b border-white/15 flex items-center justify-between px-3 sm:px-6">
        <div className="flex items-center gap-2 font-mono text-[10px] sm:text-xs tracking-widest">
          <Sparkles className="w-3.5 h-3.5" style={{ color: rarityMeta.text }} />
          <span style={{ color: rarityMeta.text }} className="font-bold">
            {alignmentBanner} · {rarityMeta.shortLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onFinish}
          className="flex items-center gap-1.5 px-3 py-1 font-mono text-[10px] sm:text-xs text-slate-200 bg-slate-900/90 hover:bg-slate-800 border border-white/25 rounded-sm cursor-pointer"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>Saltar</span>
        </button>
      </div>

      {/* Full-Viewport 60fps Pixel-Art Cinematic Stage */}
      <div className="relative w-full h-full flex items-center justify-center bg-[#02040A]">
        <canvas ref={canvasRef} className="w-full h-full object-contain pixel-art" />

        {phaseLabel === 'blackout' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div
              style={{ color: rarityMeta.text, textShadow: `0 0 22px ${rarityMeta.color}` }}
              className="font-pixel text-sm sm:text-xl tracking-widest animate-pulse"
            >
              ¡NUEVO VENGADOR DETECTADO!
            </div>
          </div>
        )}

        {phaseLabel === 'attack' && (
          <div className="absolute top-11 sm:top-16 inset-x-0 flex justify-center pointer-events-none z-20 px-4">
            <div
              style={{
                borderColor: abilityColor,
                boxShadow: `0 0 24px ${abilityColor}88`,
              }}
              className="inline-flex items-center gap-2 bg-[#060A18]/90 border-2 px-3 sm:px-4 py-1 sm:py-1.5 rounded-sm animate-rarity-slam"
            >
              <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: abilityColor }} />
              <span className="font-pixel text-[9px] sm:text-sm text-white tracking-wide">
                {hero.ability ? hero.ability.name.toUpperCase() : '¡PODER DE PORTERO!'}
              </span>
            </div>
          </div>
        )}

        {phaseLabel === 'climax' && (
          <div
            className={`absolute inset-x-0 flex flex-col items-center text-center pointer-events-none z-20 px-4 ${
              compact ? 'bottom-9' : 'bottom-14 sm:bottom-16'
            }`}
          >
            <div
              style={{
                color: rarityMeta.text,
                textShadow: `0 0 18px ${rarityMeta.color}`,
              }}
              className="font-mono text-[10px] sm:text-xs font-bold tracking-[0.28em] uppercase"
            >
              {rarityMeta.shortLabel} · {hero.isGoalkeeper ? 'PORTERO' : hero.role.toUpperCase()}
            </div>
            <h2
              style={{
                textShadow: `0 4px 0 #050814, 0 0 32px ${rarityMeta.color}`,
              }}
              className={`font-pixel text-white animate-rarity-slam ${
                compact ? 'text-xl' : 'text-3xl sm:text-5xl'
              }`}
            >
              {hero.name.toUpperCase()}
            </h2>
            {hero.animation.greeting && (
              <div
                style={{ borderColor: `${rarityMeta.color}99` }}
                className="mt-1.5 bg-[#050914]/90 border px-3 py-1 rounded-sm font-sans italic text-xs sm:text-sm text-slate-100"
              >
                &ldquo;{hero.animation.greeting}&rdquo;
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Cinema Bar */}
      <div className="fixed bottom-0 inset-x-0 h-8 sm:h-12 bg-black z-30 border-t border-white/15 flex items-center justify-center px-4">
        <span className="font-mono text-[9px] sm:text-[11px] text-slate-400 tracking-widest">
          {phaseLabel === 'climax'
            ? '¡DESBLOQUEO COMPLETADO!'
            : phaseLabel === 'attack'
              ? '¡DESATANDO PODER EXCLUSIVO!'
              : 'TRANSMISIÓN EN DIRECTO · AVENGERS HOCKEY'}
        </span>
      </div>
    </div>
  );
}
