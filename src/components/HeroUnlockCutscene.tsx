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

type EntranceStyle = 'sky_drop' | 'web_swing' | 'portal' | 'hover_glide' | 'skate_stride';

type AttackStyle =
  | 'lightning_storm'
  | 'repulsor_beam'
  | 'infinity_snap'
  | 'web_storm'
  | 'symbiote_lash'
  | 'shield_ricochet'
  | 'slash_fury'
  | 'mystic_mandala'
  | 'chaos_hex'
  | 'seismic_smash'
  | 'inferno_burst'
  | 'cosmic_vortex'
  | 'tactical_barrage'
  | 'pumpkin_barrage'
  | 'nature_surge'
  | 'gk_barrier';

function pickEntranceStyle(hero: AnimalPlayer): EntranceStyle {
  const id = hero.id;
  if (
    id === 'spider-man' ||
    id === 'miles-morales' ||
    id === 'iron-spider' ||
    id === 'venom' ||
    id === 'carnage'
  ) {
    return 'web_swing';
  }
  if (
    id === 'doctor-strange' ||
    id === 'wong' ||
    id === 'scarlet-witch' ||
    id === 'loki' ||
    id === 'hela' ||
    id === 'doctor-doom' ||
    id === 'kang' ||
    id === 'mysterio' ||
    id === 'the-watcher'
  ) {
    return 'portal';
  }
  if (
    id === 'silver-surfer' ||
    id === 'green-goblin' ||
    id === 'falcon' ||
    id === 'vulture' ||
    id === 'wasp' ||
    id === 'storm' ||
    id === 'magneto' ||
    id === 'vision' ||
    id === 'ultron'
  ) {
    return 'hover_glide';
  }
  if (
    id === 'thor' ||
    id === 'thor-stormbreaker' ||
    id === 'hulk' ||
    id === 'she-hulk' ||
    id === 'thanos' ||
    id === 'iron-man' ||
    id === 'war-machine' ||
    id === 'captain-marvel' ||
    id === 'phoenix-force' ||
    id === 'sentry' ||
    id === 'odin' ||
    id === 'heimdall' ||
    id === 'juggernaut' ||
    id === 'the-thing' ||
    id === 'abomination' ||
    id === 'galactus'
  ) {
    return 'sky_drop';
  }
  return 'skate_stride';
}

function pickAttackStyle(hero: AnimalPlayer): AttackStyle {
  const id = hero.id;
  if (id === 'thanos') return 'infinity_snap';
  if (
    id === 'thor' ||
    id === 'thor-stormbreaker' ||
    id === 'storm' ||
    id === 'electro' ||
    id === 'odin'
  ) {
    return 'lightning_storm';
  }
  if (
    id === 'iron-man' ||
    id === 'war-machine' ||
    id === 'ultron' ||
    id === 'vision' ||
    id === 'cyclops' ||
    id === 'captain-marvel' ||
    id === 'sentry' ||
    id === 'shocker'
  ) {
    return 'repulsor_beam';
  }
  if (id === 'spider-man' || id === 'miles-morales' || id === 'iron-spider') {
    return 'web_storm';
  }
  if (id === 'venom' || id === 'carnage') return 'symbiote_lash';
  if (id === 'captain-america' || id === 'taskmaster') return 'shield_ricochet';
  if (
    id === 'wolverine' ||
    id === 'black-panther' ||
    id === 'deadpool' ||
    id === 'hela' ||
    id === 'gamora' ||
    id === 'daredevil' ||
    id === 'moon-knight'
  ) {
    return 'slash_fury';
  }
  if (
    id === 'doctor-strange' ||
    id === 'wong' ||
    id === 'loki' ||
    id === 'doctor-doom' ||
    id === 'mysterio'
  ) {
    return 'mystic_mandala';
  }
  if (id === 'scarlet-witch') return 'chaos_hex';
  if (id === 'phoenix-force' || id === 'ghost-rider' || id === 'iron-fist') {
    return 'inferno_burst';
  }
  if (id === 'green-goblin') return 'pumpkin_barrage';
  if (id === 'groot' || id === 'sandman') return 'nature_surge';
  if (
    id === 'silver-surfer' ||
    id === 'galactus' ||
    id === 'kang' ||
    id === 'magneto' ||
    id === 'the-watcher' ||
    id === 'heimdall'
  ) {
    return 'cosmic_vortex';
  }
  if (
    id === 'invisible-woman' ||
    (hero.isGoalkeeper &&
      id !== 'the-thing' &&
      id !== 'juggernaut' &&
      id !== 'colossus' &&
      id !== 'abomination' &&
      id !== 'blob' &&
      id !== 'korg' &&
      id !== 'mbaku')
  ) {
    return 'gk_barrier';
  }
  if (
    id === 'hulk' ||
    id === 'she-hulk' ||
    id === 'abomination' ||
    id === 'the-thing' ||
    id === 'juggernaut' ||
    id === 'rhino' ||
    id === 'colossus' ||
    id === 'luke-cage' ||
    id === 'drax' ||
    id === 'blob' ||
    id === 'korg' ||
    id === 'mbaku' ||
    id === 'kingpin' ||
    id === 'winter-soldier'
  ) {
    return 'seismic_smash';
  }
  return 'tactical_barrage';
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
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
  // Outer glow bolt
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = width * 2.2;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  // Hot white core
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, width * 0.8);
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
  const r = radius * easeOutCubic(p);
  const alpha = 1 - p * p;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  // Crisp pixel blast squares radiating outward
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + p * 0.4;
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

/**
 * Full-screen 60fps 2D Pixel-Art Black-Screen Cinematic Hero Unlock Cutscene!
 * Timeline (~4.7s):
 * - 0.00s - 0.50s: Pitch-black cinema blackout + vertical rarity spotlight beam + floor reflection
 * - 0.50s - 1.75s: Hero-specific dramatic entrance (Bifrost sky-drop, web-swing, portal walkout, flight, or combat stride)
 * - 1.75s - 3.35s: Hero winds up & unleashes their EXCLUSIVE signature Marvel pixel-art attack across the screen!
 * - 3.35s - 4.75s: Comic speedline freeze-climax + heroic victory pose + title slam -> hands off to Grand Card Spotlight!
 */
export function HeroUnlockCutscene({ hero, onFinish }: HeroUnlockCutsceneProps) {
  const compact = useIsCompactMobile();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phaseLabel, setPhaseLabel] = useState<'blackout' | 'entrance' | 'attack' | 'climax'>(
    'blackout',
  );

  const entranceStyle = useMemo(() => pickEntranceStyle(hero), [hero]);
  const attackStyle = useMemo(() => pickAttackStyle(hero), [hero]);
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
      climax: false,
    };

    const TOTAL_DURATION = 4.85;

    const render = (now: number) => {
      const t = (now - startMs) / 1000;

      // Trigger synchronized audio & UI phase cues
      if (!cues.blackout) {
        cues.blackout = true;
        soundEngine.playPackHeartbeat(1);
      }
      if (t >= 0.45 && !cues.entrance) {
        cues.entrance = true;
        setPhaseLabel('entrance');
        soundEngine.playRarityStep(Math.min(rarityIdx, 4), false);
      }
      if (t >= 1.65 && !cues.charge) {
        cues.charge = true;
        setPhaseLabel('attack');
        soundEngine.playSilhouetteCharge();
      }
      if (t >= 2.15 && !cues.attack) {
        cues.attack = true;
        soundEngine.playAbility();
        if (attackStyle === 'seismic_smash' || attackStyle === 'lightning_storm' || attackStyle === 'infinity_snap') {
          soundEngine.playTackle();
        } else {
          soundEngine.playShot(1);
        }
      }
      if (t >= 3.45 && !cues.climax) {
        cues.climax = true;
        setPhaseLabel('climax');
        soundEngine.playEpicHeroReveal(rarityIdx);
      }

      // Compute camera shake during landing, attack impact, and climax burst
      let shakeX = 0;
      let shakeY = 0;
      const addShake = (amp: number) => {
        shakeX += Math.sin(t * 95) * amp;
        shakeY += Math.cos(t * 112) * amp * 0.7;
      };
      if (entranceStyle === 'sky_drop' && t >= 1.05 && t <= 1.45) {
        addShake((1 - (t - 1.05) / 0.4) * 14);
      }
      if (t >= 2.15 && t <= 3.1) {
        const atkIntensity =
          attackStyle === 'seismic_smash' ||
          attackStyle === 'infinity_snap' ||
          attackStyle === 'lightning_storm' ||
          attackStyle === 'repulsor_beam'
            ? 11
            : 6;
        addShake((1 - (t - 2.15) / 0.95) * atkIntensity);
      }
      if (t >= 3.45 && t <= 3.85) {
        addShake((1 - (t - 3.45) / 0.4) * 12);
      }

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1. PURE PITCH-BLACK CINEMATIC CANVAS
      ctx.fillStyle = '#02040A';
      ctx.fillRect(0, 0, W, H);

      ctx.translate(Math.round(shakeX), Math.round(shakeY));

      const floorY = 408;

      // 2. DRAMATIC STAGE LIGHTING & REFLECTIVE DARK ARENA FLOOR
      const beamAlpha = clamp01(t / 0.55) * (t > 3.45 ? 0.95 : 0.65);
      const centerSpotX = t < 1.85 ? W * 0.42 : t < 3.45 ? W * 0.34 : W * 0.5;

      // Conical overhead spotlight slicing through the pitch-black void
      const spotGrad = ctx.createLinearGradient(centerSpotX, 0, centerSpotX, floorY + 60);
      spotGrad.addColorStop(0, `${rarityMeta.color}55`);
      spotGrad.addColorStop(0.55, `${abilityColor}24`);
      spotGrad.addColorStop(1, 'rgba(2,4,10,0)');
      ctx.save();
      ctx.globalAlpha = beamAlpha;
      ctx.fillStyle = spotGrad;
      ctx.beginPath();
      ctx.moveTo(centerSpotX - 65, 0);
      ctx.lineTo(centerSpotX + 65, 0);
      ctx.lineTo(centerSpotX + 260, floorY + 55);
      ctx.lineTo(centerSpotX - 260, floorY + 55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Dark polished ice floor plane with subtle horizon glow
      if (t > 0.25) {
        const floorFade = clamp01((t - 0.25) / 0.4);
        ctx.save();
        ctx.globalAlpha = floorFade;
        const floorGrad = ctx.createLinearGradient(0, floorY - 30, 0, H);
        floorGrad.addColorStop(0, 'rgba(10, 18, 36, 0)');
        floorGrad.addColorStop(0.28, `${rarityMeta.color}28`);
        floorGrad.addColorStop(0.55, 'rgba(9, 17, 34, 0.92)');
        floorGrad.addColorStop(1, '#02040A');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(-20, floorY - 30, W + 40, H - floorY + 60);

        // Crisp pixel horizon line
        ctx.fillStyle = `${rarityMeta.color}66`;
        ctx.fillRect(0, floorY - 12, W, 2);

        // Glowing spotlight ellipse on the dark ice floor
        ctx.fillStyle = `${rarityMeta.color}33`;
        ctx.beginPath();
        ctx.ellipse(centerSpotX, floorY + 14, 175, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Drifting ambient pixel embers/snow in the darkness
      for (let i = 0; i < 28; i++) {
        const px = ((i * 97 + t * (28 + (i % 4) * 16)) % (W + 40)) - 20;
        const py = ((i * 53 - t * (20 + (i % 3) * 18)) % H + H) % H;
        const sz = i % 3 === 0 ? 4 : 2;
        ctx.fillStyle = i % 2 === 0 ? `${rarityMeta.color}88` : `${abilityColor}88`;
        ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
      }

      // 3. CLIMAX COMIC SPEEDLINES BURST BEHIND HERO (3.45s+)
      if (t >= 3.45) {
        const cp = clamp01((t - 3.45) / 0.4);
        ctx.save();
        ctx.translate(W * 0.5, H * 0.48);
        for (let i = 0; i < 36; i++) {
          const ang = (i / 36) * Math.PI * 2 + t * 0.35;
          const inner = 135 + (i % 3) * 30;
          const outer = 620;
          ctx.strokeStyle =
            i % 3 === 0 ? '#FFFFFFAA' : i % 2 === 0 ? `${rarityMeta.color}AA` : `${abilityColor}88`;
          ctx.lineWidth = i % 3 === 0 ? 4 : 2;
          ctx.globalAlpha = 0.72 * cp;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
          ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. COMPUTE HERO POSITION, SCALE, ACTION & SILHOUETTE-TO-COLOR REVEAL
      let heroX = W * 0.36;
      let heroY = floorY - 62;
      let heroAction: SpriteAction = 'idle';
      let heroFacing: 1 | -1 = 1;
      let heroScalePx = 11.5;
      let heroVisible = t >= 0.42;
      let heroAlpha = 1;
      let shadowReveal = 0; // 0 = dark silhouette, 1 = full vivid pixel art

      if (t < 1.75) {
        // ACT 1: ENTRANCE CHOREOGRAPHY
        const ep = clamp01((t - 0.42) / 1.25);
        shadowReveal = clamp01((ep - 0.25) / 0.45);

        if (entranceStyle === 'sky_drop') {
          const dropP = clamp01((t - 0.52) / 0.56);
          heroX = W * 0.38;
          heroY = -120 + easeOutCubic(dropP) * (floorY - 62 + 120);
          heroAction = dropP < 1 ? 'dive' : 'tackle';
          // Vertical Bifrost/meteor entry pillar!
          if (t >= 0.45 && t <= 1.38) {
            const pillarAlpha = t < 1.05 ? 0.9 : Math.max(0, 1 - (t - 1.05) / 0.33);
            ctx.save();
            ctx.globalAlpha = pillarAlpha;
            ctx.fillStyle = `${abilityColor}55`;
            ctx.fillRect(heroX - 54, 0, 108, floorY + 20);
            ctx.fillStyle = '#FFFFFFCC';
            ctx.fillRect(heroX - 16, 0, 32, floorY + 14);
            ctx.restore();
          }
          if (t >= 1.05 && t <= 1.65) {
            drawPixelExplosion(ctx, heroX, floorY + 6, (t - 1.05) / 0.6, rarityMeta.color, abilityColor, 145);
          }
        } else if (entranceStyle === 'web_swing') {
          const swingP = clamp01((t - 0.45) / 1.05);
          const arcAngle = -Math.PI * 0.85 + easeOutCubic(swingP) * (Math.PI * 0.58);
          const pivotX = W * 0.46;
          const pivotY = -40;
          const ropeLen = 380;
          heroX = swingP < 0.82 ? pivotX + Math.cos(arcAngle) * ropeLen : W * 0.38;
          heroY =
            swingP < 0.82
              ? pivotY + Math.sin(arcAngle) * ropeLen
              : Math.min(floorY - 62, pivotY + Math.sin(arcAngle) * ropeLen + (swingP - 0.82) * 320);
          heroAction = swingP < 0.85 ? 'dive' : 'tackle';
          if (swingP < 0.82) {
            ctx.save();
            ctx.strokeStyle = '#F8FAFC';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(pivotX + 80, 0);
            ctx.lineTo(heroX + 18, heroY - 38);
            ctx.stroke();
            ctx.restore();
          }
        } else if (entranceStyle === 'portal') {
          const portalP = clamp01((t - 0.42) / 1.15);
          const portalX = W * 0.25;
          const portalY = floorY - 76;
          const openR =
            portalP < 0.85
              ? easeOutCubic(portalP / 0.45) * 94
              : Math.max(0, (1 - (portalP - 0.85) / 0.15) * 94);
          // Spinning fiery/arcane portal ring behind hero!
          ctx.save();
          ctx.translate(portalX, portalY);
          ctx.fillStyle = `${abilityColor}30`;
          ctx.beginPath();
          ctx.ellipse(0, 0, openR * 0.68, openR, 0, 0, Math.PI * 2);
          ctx.fill();
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2 + t * 5.2;
            const px = Math.cos(a) * openR * 0.68;
            const py = Math.sin(a) * openR;
            ctx.fillStyle = i % 2 === 0 ? abilityColor : '#FEF08A';
            ctx.fillRect(Math.round(px - 4), Math.round(py - 4), 8, 8);
          }
          ctx.restore();

          const stepP = clamp01((t - 0.72) / 0.85);
          heroX = portalX + easeOutCubic(stepP) * 145;
          heroY = floorY - 62;
          heroAlpha = clamp01(stepP * 2.2);
          heroAction = stepP < 0.9 ? 'skate' : 'idle';
        } else if (entranceStyle === 'hover_glide') {
          const glideP = clamp01((t - 0.42) / 1.15);
          heroX = -90 + easeOutCubic(glideP) * (W * 0.38 + 90);
          heroY = floorY - 96 + Math.sin(t * 7) * 12;
          heroAction = 'skate';
          // Glowing flight contrail
          ctx.save();
          ctx.fillStyle = `${abilityColor}55`;
          ctx.fillRect(Math.max(0, heroX - 240), heroY + 24, 210, 12);
          ctx.fillStyle = '#FFFFFF88';
          ctx.fillRect(Math.max(0, heroX - 180), heroY + 28, 150, 4);
          ctx.restore();
        } else {
          // Powerful heroic skate/combat stride out of the shadows!
          const walkP = clamp01((t - 0.42) / 1.2);
          heroX = -85 + easeOutCubic(walkP) * (W * 0.38 + 85);
          heroY = floorY - 62;
          heroAction = walkP < 0.92 ? 'skate' : 'idle';
          // Ice spray sparks trailing skates!
          if (walkP < 0.92) {
            for (let i = 0; i < 8; i++) {
              const sx = heroX - 26 - ((i * 19 + t * 180) % 95);
              const sy = floorY + 12 - ((i * 11) % 24);
              ctx.fillStyle = i % 2 === 0 ? '#E0F2FE' : abilityColor;
              ctx.fillRect(Math.round(sx), Math.round(sy), 5, 5);
            }
          }
        }
      } else if (t < 3.45) {
        // ACT 2: WINDUP (1.75s-2.15s) -> SIGNATURE MARVEL ATTACK (2.15s-3.45s)!
        shadowReveal = 1;
        const chargeP = clamp01((t - 1.75) / 0.4);
        const atkP = clamp01((t - 2.15) / 1.25);

        if (attackStyle === 'seismic_smash') {
          // Leap into air during charge -> SMASH down at 2.15s!
          heroX = W * 0.38 + atkP * 60;
          if (t < 2.15) {
            heroY = floorY - 62 - Math.sin(chargeP * Math.PI * 0.65) * 140;
            heroAction = 'celebrate';
          } else {
            const drop = clamp01((t - 2.15) / 0.16);
            heroY = floorY - 62 - (1 - drop) * 125;
            heroAction = 'tackle';
          }
        } else if (attackStyle === 'gk_barrier') {
          heroX = W * 0.56;
          heroY = floorY - 62;
          heroFacing = -1;
          heroAction = t >= 2.15 ? 'dive' : 'idle';
        } else {
          heroX = W * 0.34 + (t >= 2.15 ? Math.min(28, atkP * 40) : 0);
          heroY =
            entranceStyle === 'hover_glide'
              ? floorY - 92 + Math.sin(t * 7) * 9
              : floorY - 62;
          heroAction = t < 2.15 ? 'tackle' : 'shoot';
        }

        // Power-up aura ring right before attack fires!
        if (t < 2.2) {
          const r = 135 * (1 - chargeP * 0.62);
          ctx.save();
          ctx.strokeStyle = abilityColor;
          ctx.lineWidth = 4;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(heroX, heroY - 12, Math.max(12, r), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // ACT 3: CLIMAX HEROIC VICTORY POSE CENTER STAGE (3.45s - 4.85s)
        shadowReveal = 1;
        const cp = easeOutCubic((t - 3.45) / 0.42);
        heroX = W * 0.36 + cp * (W * 0.5 - W * 0.36);
        heroY = floorY - 68;
        heroScalePx = 11.5 + cp * 3.0;
        heroAction = 'celebrate';
        heroFacing = 1;
      }

      // 5. DRAW BEHIND-HERO ATTACK EFFECTS (portals, Phoenix flames, cosmic vortex, mandalas)
      if (t >= 2.1 && t < 3.55) {
        const atkP = clamp01((t - 2.1) / 1.35);
        if (attackStyle === 'inferno_burst') {
          // Massive blazing pixel Phoenix wings / Hellfire / Dragon Chi pillar!
          const wingSpan = 90 + easeOutCubic(atkP) * 280;
          ctx.save();
          for (let side of [-1, 1]) {
            for (let f = 0; f < 9; f++) {
              const ang = -0.95 + f * 0.16;
              const len = wingSpan * (1 - Math.abs(f - 4) * 0.1);
              const ex = heroX + side * Math.cos(ang) * len;
              const ey = heroY - 35 + Math.sin(ang) * len * 0.72 - atkP * 40;
              ctx.strokeStyle = f % 2 === 0 ? '#F97316' : '#FACC15';
              ctx.lineWidth = 14 - f * 0.8;
              ctx.beginPath();
              ctx.moveTo(heroX, heroY - 20);
              ctx.lineTo(ex, ey);
              ctx.stroke();
              ctx.fillStyle = '#FEF08A';
              ctx.fillRect(Math.round(ex - 6), Math.round(ey - 6), 12, 12);
            }
          }
          ctx.restore();
        } else if (attackStyle === 'cosmic_vortex') {
          ctx.save();
          ctx.translate(heroX + 120, heroY - 25);
          for (let r = 0; r < 5; r++) {
            const rad = 36 + r * 38 + atkP * 90;
            ctx.strokeStyle = r % 2 === 0 ? abilityColor : rarityMeta.color;
            ctx.lineWidth = 5;
            ctx.globalAlpha = Math.max(0.15, 0.85 - r * 0.14);
            ctx.beginPath();
            ctx.ellipse(0, 0, rad, rad * 0.55, t * 2 + r, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        } else if (attackStyle === 'mystic_mandala') {
          ctx.save();
          ctx.translate(heroX + 115, heroY - 20);
          ctx.rotate(t * 2.6);
          const mr = 50 + easeOutCubic(atkP) * 125;
          ctx.strokeStyle = abilityColor;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, mr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#FEF08A';
          ctx.lineWidth = 3;
          ctx.strokeRect(-mr * 0.7, -mr * 0.7, mr * 1.4, mr * 1.4);
          ctx.rotate(Math.PI / 4);
          ctx.strokeRect(-mr * 0.7, -mr * 0.7, mr * 1.4, mr * 1.4);
          ctx.restore();
        }
      }

      // 6. DRAW THE ACTUAL 2D HD PIXEL-ART HERO SPRITE!
      if (heroVisible) {
        ctx.save();
        ctx.globalAlpha = heroAlpha;
        if (shadowReveal < 0.99) {
          ctx.filter = `brightness(${0.08 + shadowReveal * 0.92}) drop-shadow(0 0 14px ${rarityMeta.color})`;
        } else {
          ctx.filter = `drop-shadow(0 0 18px ${rarityMeta.color}AA)`;
        }
        drawAnimalHockeySprite(ctx, hero, heroX, heroY, heroScalePx, t, {
          action: heroAction,
          facing: heroFacing,
          abilityActive: t >= 1.75,
        });
        ctx.restore();
      }

      // 7. FOREGROUND EXCLUSIVE SIGNATURE ATTACK FX (2.15s - 3.55s)
      if (t >= 2.12 && t < 3.55) {
        const atkP = clamp01((t - 2.12) / 1.32);

        if (attackStyle === 'lightning_storm') {
          // Massive Thor / Storm / Electro / Odin sky-to-hero + forward chain lightning!
          drawJaggedBolt(ctx, heroX + 10, 0, heroX + 16, heroY - 40, 10, 26, Math.floor(t * 24), abilityColor, 6);
          const reachX = heroX + 60 + easeOutCubic(atkP) * (W - heroX - 40);
          drawJaggedBolt(ctx, heroX + 42, heroY - 26, reachX, heroY - 34, 14, 34, Math.floor(t * 30) + 7, '#38BDF8', 7);
          drawJaggedBolt(ctx, heroX + 42, heroY - 12, reachX - 25, heroY + 28, 12, 24, Math.floor(t * 30) + 19, '#FACC15', 4);
          drawPixelExplosion(ctx, reachX, heroY - 20, (atkP * 2) % 1, '#38BDF8', '#FACC15', 95);
        } else if (attackStyle === 'repulsor_beam') {
          // Massive Iron Man / Cyclops / Captain Marvel / Ultron / Vision laser cannon!
          const beamLen = easeOutCubic(Math.min(1, atkP * 2.2)) * (W - heroX + 40);
          const beamH = (32 + Math.sin(t * 50) * 8) * (1 - Math.max(0, atkP - 0.72) * 3);
          const by = heroY - 34;
          ctx.save();
          ctx.fillStyle = `${abilityColor}77`;
          ctx.fillRect(heroX + 34, by - beamH, beamLen, beamH * 2);
          ctx.fillStyle = abilityColor;
          ctx.fillRect(heroX + 34, by - beamH * 0.55, beamLen, beamH * 1.1);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(heroX + 34, by - beamH * 0.24, beamLen, beamH * 0.48);
          // Expanding energy rings sliding down the beam
          for (let r = 0; r < 5; r++) {
            const rx = heroX + 50 + ((r * 130 + t * 900) % Math.max(60, beamLen));
            ctx.strokeStyle = '#FFFFFFCC';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.ellipse(rx, by, 12, beamH * 1.15, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        } else if (attackStyle === 'infinity_snap') {
          // 6 Infinity Stones converge -> COSMIC SNAP shockwave!
          const stones = ['#A855F7', '#38BDF8', '#EF4444', '#F97316', '#FDE047', '#22C55E'];
          if (atkP < 0.42) {
            const sp = atkP / 0.42;
            stones.forEach((col, i) => {
              const ang = (i / 6) * Math.PI * 2 + sp * 4.5;
              const rad = (1 - sp) * 180 + 18;
              const sx = heroX + Math.cos(ang) * rad;
              const sy = heroY - 32 + Math.sin(ang) * rad;
              ctx.fillStyle = col;
              ctx.fillRect(Math.round(sx - 9), Math.round(sy - 9), 18, 18);
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(Math.round(sx - 3), Math.round(sy - 3), 6, 6);
            });
          } else {
            const snapP = (atkP - 0.42) / 0.58;
            stones.forEach((col, i) => {
              ctx.save();
              ctx.strokeStyle = col;
              ctx.lineWidth = 8;
              ctx.globalAlpha = Math.max(0, 1 - snapP);
              ctx.beginPath();
              ctx.arc(heroX, heroY - 30, 30 + snapP * (460 + i * 42), 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            });
          }
        } else if (attackStyle === 'web_storm') {
          // Spider-Man / Miles Morales / Iron Spider rapid criss-cross pixel webs!
          const webTargets: Array<[number, number]> = [
            [W - 40, 80],
            [W - 20, 220],
            [W - 30, 380],
            [W * 0.72, 60],
            [W * 0.78, 420],
            [W * 0.62, 240],
          ];
          webTargets.forEach(([tx, ty], i) => {
            const lp = clamp01((atkP - i * 0.08) * 2.8);
            if (lp <= 0) return;
            const ex = heroX + 36 + (tx - (heroX + 36)) * easeOutCubic(lp);
            const ey = heroY - 22 + (ty - (heroY - 22)) * easeOutCubic(lp);
            ctx.save();
            ctx.strokeStyle = hero.id === 'iron-spider' ? '#FACC15' : '#F8FAFC';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(heroX + 36, heroY - 22);
            ctx.lineTo(ex, ey);
            ctx.stroke();
            if (hero.id === 'miles-morales' && lp > 0.3) {
              drawJaggedBolt(ctx, heroX + 36, heroY - 22, ex, ey, 6, 12, i + Math.floor(t * 20), '#FACC15', 2);
            }
            ctx.restore();
          });
        } else if (attackStyle === 'symbiote_lash') {
          // Venom / Carnage wild jagged symbiote tendrils!
          const mainCol = hero.id === 'carnage' ? '#DC2626' : '#18181B';
          const edgeCol = hero.id === 'carnage' ? '#FCA5A5' : '#F8FAFC';
          for (let i = 0; i < 6; i++) {
            const reach = easeOutCubic(atkP) * (360 + (i % 3) * 90);
            const ty = heroY - 120 + i * 52 + Math.sin(t * 14 + i) * 22;
            drawJaggedBolt(ctx, heroX + 20, heroY - 20, heroX + reach, ty, 9, 24, i * 3 + Math.floor(t * 12), mainCol, 9);
            drawJaggedBolt(ctx, heroX + 20, heroY - 20, heroX + reach, ty, 9, 24, i * 3 + Math.floor(t * 12), edgeCol, 2);
          }
        } else if (attackStyle === 'shield_ricochet') {
          // Captain America / Taskmaster Vibranium Shield triple ricochet!
          const pts: Array<[number, number]> = [
            [heroX + 40, heroY - 20],
            [W - 110, 125],
            [W - 140, floorY - 30],
            [heroX + 40, heroY - 20],
          ];
          const segFloat = atkP * 3;
          const seg = Math.min(2, Math.floor(segFloat));
          const segP = segFloat - seg;
          const [x0, y0] = pts[seg];
          const [x1, y1] = pts[seg + 1];
          const sx = x0 + (x1 - x0) * segP;
          const sy = y0 + (y1 - y0) * segP;

          // Bright blue-white motion trail
          ctx.save();
          ctx.strokeStyle = '#38BDF8AA';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          // Crisp Vibranium Shield rings
          const isTask = hero.id === 'taskmaster';
          ctx.fillStyle = isTask ? '#F97316' : '#DC2626';
          ctx.beginPath();
          ctx.arc(sx, sy, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#F8FAFC';
          ctx.beginPath();
          ctx.arc(sx, sy, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isTask ? '#1D4ED8' : '#DC2626';
          ctx.beginPath();
          ctx.arc(sx, sy, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1D4ED8';
          ctx.beginPath();
          ctx.arc(sx, sy, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(Math.round(sx - 3), Math.round(sy - 3), 6, 6);
          ctx.restore();

          if (seg >= 1) drawPixelExplosion(ctx, pts[1][0], pts[1][1], clamp01((atkP - 0.33) * 2.5), '#38BDF8', '#FFFFFF', 75);
          if (seg >= 2) drawPixelExplosion(ctx, pts[2][0], pts[2][1], clamp01((atkP - 0.66) * 2.5), '#EF4444', '#FFFFFF', 75);
        } else if (attackStyle === 'slash_fury') {
          // Wolverine / Black Panther / Deadpool / Hela blistering razor slash cuts!
          const slashColor =
            hero.id === 'black-panther'
              ? '#C084FC'
              : hero.id === 'hela'
                ? '#34D399'
                : hero.id === 'deadpool'
                  ? '#EF4444'
                  : '#E2E8F0';
          const slashes: Array<[number, number, number, number]> = [
            [heroX + 80, 110, heroX + 430, 390],
            [heroX + 430, 100, heroX + 90, 380],
            [heroX + 60, 240, heroX + 470, 210],
          ];
          slashes.forEach(([x0, y0, x1, y1], i) => {
            const sp = clamp01((atkP - i * 0.22) * 3.2);
            if (sp <= 0) return;
            const alpha = Math.max(0, 1 - Math.max(0, atkP - i * 0.22 - 0.45) * 2.4);
            const ex = x0 + (x1 - x0) * easeOutCubic(sp);
            const ey = y0 + (y1 - y0) * easeOutCubic(sp);
            ctx.save();
            ctx.globalAlpha = alpha;
            for (const offset of [-14, 0, 14]) {
              ctx.strokeStyle = slashColor;
              ctx.lineWidth = 8;
              ctx.beginPath();
              ctx.moveTo(x0, y0 + offset);
              ctx.lineTo(ex, ey + offset);
              ctx.stroke();
              ctx.strokeStyle = '#FFFFFF';
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(x0, y0 + offset);
              ctx.lineTo(ex, ey + offset);
              ctx.stroke();
            }
            ctx.restore();
          });
        } else if (attackStyle === 'chaos_hex') {
          // Scarlet Witch swirling crimson chaos magic orbs + reality cracks!
          for (let i = 0; i < 6; i++) {
            const ang = (i / 6) * Math.PI * 2 + t * 3.8;
            const dist = 50 + easeOutCubic(atkP) * 240;
            const ox = heroX + 90 + Math.cos(ang) * dist;
            const oy = heroY - 25 + Math.sin(ang) * dist * 0.65;
            ctx.save();
            ctx.fillStyle = '#E11D48';
            ctx.beginPath();
            ctx.arc(ox, oy, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FDA4AF';
            ctx.beginPath();
            ctx.arc(ox, oy, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          drawPixelExplosion(ctx, heroX + 180, heroY - 20, atkP, '#F43F5E', '#FFFFFF', 210);
        } else if (attackStyle === 'seismic_smash') {
          // Hulk / Thing / Juggernaut / Colossus floor-shattering shockwave & flying boulders!
          drawPixelExplosion(ctx, heroX + 12, floorY + 8, atkP, abilityColor, rarityMeta.color, 260);
          for (let i = 0; i < 12; i++) {
            const dir = i % 2 === 0 ? 1 : -1;
            const rx = heroX + dir * (35 + i * 32) * easeOutCubic(atkP);
            const ry = floorY - Math.sin(atkP * Math.PI) * (95 + (i % 4) * 45);
            const sz = 12 + (i % 3) * 6;
            ctx.fillStyle = i % 3 === 0 ? abilityColor : '#64748B';
            ctx.fillRect(Math.round(rx - sz / 2), Math.round(ry - sz / 2), sz, sz);
            ctx.strokeStyle = '#070B14';
            ctx.lineWidth = 2;
            ctx.strokeRect(Math.round(rx - sz / 2), Math.round(ry - sz / 2), sz, sz);
          }
        } else if (attackStyle === 'pumpkin_barrage') {
          // Green Goblin 3 arcing Jack-o'-Lantern Pumpkin Bombs!
          for (let i = 0; i < 3; i++) {
            const bp = clamp01((atkP - i * 0.16) * 2.0);
            if (bp <= 0) continue;
            const tx = heroX + 200 + i * 130;
            const bx = heroX + 30 + (tx - (heroX + 30)) * bp;
            const by = heroY - 35 - Math.sin(bp * Math.PI) * 145 + bp * 55;
            if (bp < 0.85) {
              ctx.fillStyle = '#F97316';
              ctx.beginPath();
              ctx.arc(bx, by, 14, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = '#4ADE80';
              ctx.fillRect(Math.round(bx - 5), Math.round(by - 4), 4, 4);
              ctx.fillRect(Math.round(bx + 2), Math.round(by - 4), 4, 4);
            } else {
              drawPixelExplosion(ctx, tx, floorY - 10, (bp - 0.85) / 0.15, '#F97316', '#4ADE80', 110);
            }
          }
        } else if (attackStyle === 'nature_surge') {
          // Groot sprouting thorny vines OR Sandman whirling golden sandstorm!
          const isSand = hero.id === 'sandman';
          for (let i = 0; i < 8; i++) {
            const reach = easeOutCubic(atkP) * (150 + i * 55);
            const vx = heroX + 40 + reach;
            const vy = floorY - Math.sin(atkP * Math.PI * 0.8 + i) * (120 + (i % 3) * 45);
            ctx.fillStyle = isSand ? '#D9A76A' : i % 2 === 0 ? '#15803D' : '#854D0E';
            ctx.fillRect(Math.round(vx - 10), Math.round(vy - 10), 20, 20);
            if (!isSand) {
              ctx.fillStyle = '#4ADE80';
              ctx.fillRect(Math.round(vx - 4), Math.round(vy - 14), 8, 8);
            }
          }
        } else if (attackStyle === 'gk_barrier') {
          // Incoming supersonic red-hot hockey puck -> Goalkeeper raises glowing force wall & deflects it!
          const puckX = atkP < 0.45 ? 60 + (atkP / 0.45) * (heroX - 115) : heroX - 55 - ((atkP - 0.45) / 0.55) * 420;
          const puckY = floorY - 72 + (atkP >= 0.45 ? -((atkP - 0.45) * 180) : 0);
          // Glowing force-field barrier shield!
          ctx.save();
          ctx.strokeStyle = abilityColor;
          ctx.fillStyle = `${abilityColor}33`;
          ctx.lineWidth = 6;
          ctx.fillRect(heroX - 68, floorY - 180, 18, 185);
          ctx.strokeRect(heroX - 68, floorY - 180, 18, 185);
          // Blazing puck
          ctx.fillStyle = '#EF4444';
          ctx.fillRect(Math.round(puckX - 18), Math.round(puckY - 7), 36, 14);
          ctx.fillStyle = '#FEF08A';
          ctx.fillRect(Math.round(puckX - 10), Math.round(puckY - 4), 20, 8);
          ctx.restore();
          if (atkP >= 0.44) {
            drawPixelExplosion(ctx, heroX - 58, floorY - 72, clamp01((atkP - 0.44) * 2.2), abilityColor, '#FFFFFF', 135);
          }
        } else if (attackStyle === 'tactical_barrage' || attackStyle === 'mystic_mandala' || attackStyle === 'cosmic_vortex' || attackStyle === 'inferno_burst') {
          // High-speed glowing projectile volley streaking across the dark arena!
          for (let i = 0; i < 6; i++) {
            const pp = clamp01((atkP - i * 0.1) * 2.2);
            if (pp <= 0) continue;
            const px = heroX + 42 + easeOutCubic(pp) * (W - heroX + 40);
            const py = heroY - 75 + i * 26;
            ctx.fillStyle = abilityColor;
            ctx.fillRect(Math.round(px - 36), Math.round(py - 5), 42, 10);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(Math.round(px - 22), Math.round(py - 2), 26, 4);
            if (pp > 0.78) {
              drawPixelExplosion(ctx, Math.min(W - 40, px), py, (pp - 0.78) / 0.22, abilityColor, rarityMeta.color, 65);
            }
          }
        }
      }

      // 8. CLIMAX FLASH & TWIN SHOCKWAVES (3.45s)
      if (t >= 3.45 && t < 4.15) {
        const fp = (t - 3.45) / 0.7;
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
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [abilityColor, attackStyle, entranceStyle, hero, onFinish, rarityIdx, rarityMeta.color]);

  const alignmentBanner = hero.isGoalkeeper
    ? 'PORTERO EXCLUSIVO'
    : hero.alignment === 'heroe'
      ? 'HÉROE DE LOS VENGADORES'
      : 'VILLANO DE MARVEL';

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black overflow-hidden select-none">
      {/* Top & Bottom Cinema Widescreen Letterbox Bars */}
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

      {/* Full-Viewport 60fps Crisp Pixel-Art Cinematic Stage */}
      <div className="relative w-full h-full flex items-center justify-center bg-[#02040A]">
        <canvas
          ref={canvasRef}
          className="w-full h-full object-contain pixel-art"
        />

        {/* Dynamic Overlay Callouts synchronized to Cutscene Acts */}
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
          <div className="absolute top-12 sm:top-16 inset-x-0 flex justify-center pointer-events-none z-20 px-4">
            <div
              style={{
                borderColor: abilityColor,
                boxShadow: `0 0 28px ${abilityColor}88`,
              }}
              className="inline-flex items-center gap-2 bg-[#060A18]/90 border-2 px-4 py-1.5 rounded-sm animate-rarity-slam"
            >
              <Zap className="w-4 h-4 shrink-0" style={{ color: abilityColor }} />
              <span className="font-pixel text-[10px] sm:text-sm text-white tracking-wide">
                {hero.ability ? hero.ability.name.toUpperCase() : '¡PARADA DE ÉLITE!'}
              </span>
            </div>
          </div>
        )}

        {phaseLabel === 'climax' && (
          <div
            className={`absolute inset-x-0 flex flex-col items-center text-center pointer-events-none z-20 px-4 ${
              compact ? 'bottom-10' : 'bottom-14 sm:bottom-16'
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

      <div className="fixed bottom-0 inset-x-0 h-8 sm:h-12 bg-black z-30 border-t border-white/15 flex items-center justify-center px-4">
        <span className="font-mono text-[9px] sm:text-[11px] text-slate-400 tracking-widest">
          {phaseLabel === 'climax'
            ? '¡DESBLOQUEO COMPLETADO!'
            : phaseLabel === 'attack'
              ? '¡DESATANDO HABILIDAD EXCLUSIVA!'
              : 'TRANSMISIÓN EN DIRECTO · AVENGERS HOCKEY'}
        </span>
      </div>
    </div>
  );
}
