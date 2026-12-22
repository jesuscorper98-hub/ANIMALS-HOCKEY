import type { ChestEmblem, HeadStyle, MarvelCharacter } from '../types/game';

export type SpriteAction =
  | 'idle'
  | 'skate'
  | 'shoot'
  | 'tackle'
  | 'celebrate'
  | 'look_at_user'
  | 'dive';

export interface SpriteRenderOptions {
  action?: SpriteAction;
  facing?: 1 | -1;
  abilityActive?: boolean;
  hasShield?: boolean;
  paralyzeShield?: boolean;
  frozen?: boolean;
  shocked?: boolean;
  webbed?: boolean;
  penalized?: boolean;
}

const INK = '#060912';

// 8-Tone Hue-Shifted Arcade Color Ramp (Capcom / SNK Neo-Geo grade pixel shading!)
interface ToneRamp {
  ink: string;
  outline: string; // Sel-out colored dark outline for interior seams
  deep: string;
  dark: string;
  base: string;
  midLight: string;
  light: string;
  spec: string;
}

const rampCache = new Map<string, ToneRamp>();

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbHex(r: number, g: number, b: number): string {
  return (
    '#' +
    ((1 << 24) + (clampByte(r) << 16) + (clampByte(g) << 8) + clampByte(b))
      .toString(16)
      .slice(1)
  );
}

function getRamp(hex: string): ToneRamp {
  const cached = rampCache.get(hex);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;

  // Hue-shifted palette: shadows shift cooler/indigo, highlights shift warmer/crisp!
  const ramp: ToneRamp = {
    ink: INK,
    outline: rgbHex(r * 0.24 - 6, g * 0.24 - 4, b * 0.36 + 10),
    deep: rgbHex(r * 0.44 - 8, g * 0.45 - 4, b * 0.58 + 12),
    dark: rgbHex(r * 0.68 - 4, g * 0.70 - 2, b * 0.80 + 8),
    base: hex,
    midLight: rgbHex(r + (255 - r) * 0.18 + 3, g + (255 - g) * 0.18 + 2, b + (255 - b) * 0.12),
    light: rgbHex(r + (255 - r) * 0.38 + 5, g + (255 - g) * 0.36 + 4, b + (255 - b) * 0.26),
    spec: rgbHex(r + (255 - r) * 0.72, g + (255 - g) * 0.70, b + (255 - b) * 0.62),
  };
  rampCache.set(hex, ramp);
  return ramp;
}

type PxFn = (x: number, y: number, w: number, h: number, color: string) => void;
type DitherFn = (
  x: number,
  y: number,
  w: number,
  h: number,
  colorA: string,
  colorB: string,
  step?: number,
) => void;

/**
 * 96×96 Ultra-HD Capcom/SNK Arcade Pixel-Art Renderer for all 72 Marvel Heroes, Villains & Goalkeepers.
 * Features heroic comic-book V-taper anatomy, 3/4 athletic hockey stance, 8-tone hue-shifted shading,
 * selective outlines, ordered pixel dithering, character-specific signature props/VFX, and crisp hockey/goalie gear.
 */
export function drawAnimalHockeySprite(
  ctx: CanvasRenderingContext2D,
  player: MarvelCharacter,
  cx: number,
  cy: number,
  pixelSize: number,
  timeSec: number,
  options: SpriteRenderOptions = {},
): void {
  const {
    action = 'idle',
    facing = 1,
    abilityActive = false,
    hasShield = false,
    paralyzeShield = false,
    frozen = false,
    shocked = false,
    webbed = false,
    penalized = false,
  } = options;

  const c = player.costume;
  const id = player.id;
  const isGk = Boolean(player.isGoalkeeper);
  const t = timeSec * player.animation.speed;
  const phase = (player.number * 0.67) % (Math.PI * 2);
  const bulky = Boolean(c.bulky);
  const isSlim =
    !bulky &&
    (id === 'black-widow' ||
      id === 'wasp' ||
      id === 'scarlet-witch' ||
      id === 'gamora' ||
      id === 'storm' ||
      id === 'phoenix-force' ||
      id === 'captain-marvel' ||
      id === 'invisible-woman' ||
      id === 'hela' ||
      id === 'she-hulk');

  // 96-unit ultra-fine logical pixel grid: ~1.55x finer detail than 64x64 while keeping crisp arcade readability!
  const u = pixelSize * 0.39;

  const pSuit = getRamp(c.suitPrimary);
  const sSuit = getRamp(c.suitSecondary);
  const aSuit = getRamp(c.suitAccent);
  const pPants = getRamp(c.pantsColor);
  const pSkin = getRamp(c.skinColor);
  const pHair = getRamp(c.hairColor);
  const pStick = getRamp(c.stickColor);

  // ==================== ANIMATION KINEMATICS ====================
  let bobY = Math.round(Math.sin(t * 3.5 + phase) * 1.5);
  let leanX = 0;
  let stickLift = 0;
  let legSwing = 0;
  let headTilt = 0;
  let armRaise = 0;
  let bodyScaleX = 1;
  let bodyScaleY = 1;
  let bodyRot = 0;

  if (action === 'idle') {
    const st = player.animation.style;
    if (st === 'hop_cheer' || st === 'backflip_hop') {
      bobY = -Math.abs(Math.round(Math.sin(t * 4.5 + phase) * 4));
      armRaise = Math.sin(t * 4.5 + phase) > 0.35 ? 3 : 0;
    } else if (st === 'stick_spin') {
      stickLift = Math.round(Math.sin(t * 6 + phase) * 5);
    } else if (st === 'chest_beat' || st === 'roar_shake') {
      armRaise = Math.sin(t * 6.5 + phase) > 0 ? 4 : 0;
      headTilt = Math.round(Math.sin(t * 9 + phase) * 1.2);
    } else if (st === 'wing_flap' || st === 'tail_whip') {
      bobY = Math.round(Math.sin(t * 5 + phase) * 3);
    } else if (st === 'ice_moonwalk' || st === 'shadow_dash') {
      leanX = Math.round(Math.sin(t * 4.2 + phase) * 2.5);
      legSwing = Math.round(Math.sin(t * 5 + phase) * 3);
    } else if (st === 'one_skate_balance') {
      legSwing = 3;
      bobY = Math.round(Math.sin(t * 3 + phase) * 2);
    } else if (st === 'crown_glow' || st === 'frost_pulse') {
      bobY = -2 + Math.round(Math.sin(t * 3.2 + phase) * 2.2);
    }
  } else if (action === 'skate') {
    const stride = Math.sin(t * 15 + phase);
    legSwing = Math.round(stride * 7.5);
    bobY = -Math.abs(Math.round(stride * 2.6));
    leanX = 4;
    armRaise = Math.round(stride * 2.2);
    bodyRot = 0.08 + stride * 0.045;
  } else if (action === 'shoot') {
    stickLift = -11;
    leanX = 6;
    bobY = 1;
    armRaise = 5;
    bodyRot = 0.16;
    bodyScaleX = 1.05;
  } else if (action === 'tackle') {
    leanX = 11;
    bobY = 9;
    legSwing = 9;
    armRaise = 4;
    bodyRot = 0.42;
    bodyScaleX = 1.1;
    bodyScaleY = 0.92;
  } else if (action === 'dive') {
    leanX = 12;
    bobY = 8;
    armRaise = 9;
    legSwing = 9;
    bodyRot = 0.52;
    bodyScaleX = 1.12;
    bodyScaleY = 0.9;
  } else if (action === 'celebrate') {
    bobY = -Math.abs(Math.round(Math.sin(t * 9 + phase) * 7.5));
    armRaise = 8;
    stickLift = -10;
    bodyRot = Math.sin(t * 9 + phase) * 0.07;
  } else if (action === 'look_at_user') {
    bobY = -Math.abs(Math.round(Math.sin(t * 6.5) * 3.2));
    armRaise = 5;
    bodyScaleX = 1.04;
    bodyScaleY = 1.04;
  }

  if (shocked) {
    leanX += Math.round(Math.sin(timeSec * 55) * 2.5);
    bobY += Math.round(Math.cos(timeSec * 48) * 1.5);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(cx), Math.round(cy));
  if (penalized) ctx.globalAlpha = 0.62;

  const flip = action === 'look_at_user' ? 1 : facing;
  ctx.scale(flip * bodyScaleX, bodyScaleY);
  if (bodyRot !== 0) ctx.rotate(bodyRot);

  // Crisp integer-snapped pixel primitive on the 96×96 grid (origin = hero center torso)
  const px: PxFn = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round((x + leanX) * u),
      Math.round((y + bobY) * u),
      Math.max(1, Math.round(w * u)),
      Math.max(1, Math.round(h * u)),
    );
  };

  // Sculpted chamfered/beveled pixel block (eliminates boxy corners!)
  const rpx: PxFn = (x, y, w, h, color) => {
    if (w <= 3 || h <= 3) {
      px(x, y, w, h, color);
      return;
    }
    px(x + 1, y, w - 2, h, color);
    px(x, y + 1, w, h - 2, color);
  };

  // Double-beveled organic rounded block for helmets, pauldrons & armor
  const opx: PxFn = (x, y, w, h, color) => {
    if (w <= 6 || h <= 6) {
      rpx(x, y, w, h, color);
      return;
    }
    px(x + 2, y, w - 4, h, color);
    px(x + 1, y + 1, w - 2, h - 2, color);
    px(x, y + 2, w, h - 4, color);
  };

  // True stepped pixel-art ellipse/oval (eliminates boxy/square heads, domes & pauldrons!)
  const ovalPx: PxFn = (x, y, w, h, color) => {
    if (w <= 5 || h <= 5) {
      rpx(x, y, w, h, color);
      return;
    }
    const rx = w / 2;
    const ry = h / 2;
    const cx0 = x + rx;
    const cy0 = y + ry;
    const rows = Math.max(4, Math.ceil(h));
    for (let i = 0; i < rows; i++) {
      const ny = ((i + 0.5) / rows) * 2 - 1;
      const span = Math.sqrt(Math.max(0, 1 - ny * ny));
      const rowW = Math.max(2, Math.round(w * span));
      const rowX = Math.round((cx0 - rowW / 2) * 2) / 2;
      px(rowX, y + (i * h) / rows, rowW, Math.max(1, h / rows + 0.25), color);
    }
    void cy0;
  };

  // Ordered checker pixel dithering (for Captain America scale-mail, chrome sheen, rock facets)
  const ditherPx: DitherFn = (x, y, w, h, colorA, colorB, step = 2) => {
    px(x, y, w, h, colorA);
    ctx.fillStyle = colorB;
    for (let dy = 0; dy < h; dy += step) {
      for (let dx = ((dy / step) % 2) * step; dx < w; dx += step * 2) {
        const pw = Math.min(step, w - dx);
        const ph = Math.min(step, h - dy);
        ctx.fillRect(
          Math.round((x + dx + leanX) * u),
          Math.round((y + dy + bobY) * u),
          Math.max(1, Math.round(pw * u)),
          Math.max(1, Math.round(ph * u)),
        );
      }
    }
  };

  // Diagonal pixel segment helper (for sticks, swords, lightning bolts, claws, web lines)
  const linePx = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thickness: number,
    color: string,
    outlineColor?: string,
  ) => {
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    if (outlineColor) {
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        px(
          x0 + (x1 - x0) * f - thickness / 2 - 1,
          y0 + (y1 - y0) * f - thickness / 2 - 1,
          thickness + 2,
          thickness + 2,
          outlineColor,
        );
      }
    }
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      px(
        x0 + (x1 - x0) * f - thickness / 2,
        y0 + (y1 - y0) * f - thickness / 2,
        thickness,
        thickness,
        color,
      );
    }
  };

  // ==================== 1. ICE SHADOW, SKATE SPRAY & HERO ENERGY AURA ====================
  ctx.save();
  ctx.fillStyle = 'rgba(6, 15, 32, 0.42)';
  ctx.beginPath();
  ctx.ellipse(
    Math.round(leanX * u),
    Math.round(33 * u),
    Math.round((bulky || isGk ? 21 : 17) * u),
    Math.round(5.5 * u),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  // Subtle inner shadow core
  ctx.fillStyle = 'rgba(2, 6, 23, 0.32)';
  ctx.beginPath();
  ctx.ellipse(
    Math.round(leanX * u),
    Math.round(33 * u),
    Math.round((bulky || isGk ? 14 : 11) * u),
    Math.round(3 * u),
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();

  // Silver Surfer floating metallic cosmic surfboard beneath his skates!
  if (id === 'silver-surfer') {
    const hover = Math.round(Math.sin(t * 5) * 1.5);
    ovalPx(-24, 29 + hover, 48, 7, INK);
    ovalPx(-22, 30 + hover, 44, 5, '#CBD5E1');
    px(-16, 30.5 + hover, 28, 2, '#FFFFFF');
    px(-10, 33 + hover, 22, 1.2, '#38BDF8');
  }

  // Green Goblin hovering bat-winged Goblin Glider beneath his boots!
  if (id === 'green-goblin') {
    const hover = Math.round(Math.sin(t * 6) * 1.5);
    px(-22, 29 + hover, 44, 5, INK);
    px(-21, 30 + hover, 42, 3, '#475569');
    px(-19, 30 + hover, 10, 1.5, '#94A3B8');
    px(9, 30 + hover, 10, 1.5, '#94A3B8');
    px(-5, 28 + hover, 10, 6, '#334155');
    // Glowing orange thruster jets under glider
    px(-14, 33 + hover, 5, 2, '#F97316');
    px(9, 33 + hover, 5, 2, '#F97316');
    px(-13, 33.5 + hover, 3, 1, '#FEF08A');
    px(10, 33.5 + hover, 3, 1, '#FEF08A');
  }

  // Animated ice-shaving sparks & speed streaks when skating, sliding (tackle) or diving!
  if (action === 'skate' || action === 'tackle' || action === 'dive') {
    const sparkCount = action === 'tackle' || action === 'dive' ? 7 : 5;
    for (let i = 0; i < sparkCount; i++) {
      const sp = (t * 11 + i * 1.45) % 1;
      px(
        -15 - sp * 16,
        30 - sp * 10 + (i % 3) * 2,
        action === 'tackle' ? 3 : 2,
        2,
        i % 2 === 0 ? '#FFFFFF' : '#7DD3FC',
      );
    }
    if (action === 'tackle' || action === 'dive') {
      // Comic speed-streak motion lines behind lunging skater/keeper!
      px(-38, -8, 16, 2, 'rgba(255,255,255,0.85)');
      px(-42, 4, 20, 2.5, action === 'dive' ? '#FBBF24' : '#38BDF8');
      px(-34, 16, 14, 2, 'rgba(186,230,253,0.8)');
    }
  }

  // Dynamic Hero Aura (Fire, Lightning, Cosmic, Magic, Chaos, Gamma, Web)
  const auraColor = abilityActive
    ? (player.ability?.color ?? c.auraColor ?? '#38BDF8')
    : c.auraColor;
  if (abilityActive || (c.auraStyle && c.auraStyle !== 'none')) {
    const pulse = 0.22 + Math.sin(t * 7 + phase) * 0.1;
    ctx.save();
    ctx.globalAlpha = abilityActive ? 0.48 : pulse;
    ctx.fillStyle = auraColor ?? '#38BDF8';
    const rAura = (bulky ? 32 : 27) * u;
    ctx.beginPath();
    ctx.arc(Math.round(leanX * u), Math.round((-2 + bobY) * u), rAura, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = abilityActive ? 0.96 : 0.78;
    if (c.auraStyle === 'lightning' || id === 'thor' || id === 'thor-stormbreaker') {
      // Crackling pixelated lightning arcs!
      const boltShift = Math.floor(t * 14) % 4;
      const bCol = auraColor ?? '#7DD3FC';
      linePx(-20 + boltShift, -16, -13, -8, 1.5, '#FFFFFF');
      linePx(-13, -8, -19, 2, 1.5, bCol);
      linePx(18 - boltShift, -14, 13, -4, 1.5, '#FFFFFF');
      linePx(13, -4, 20, 6, 1.5, bCol);
    } else if (c.auraStyle === 'fire' || id === 'phoenix-force') {
      // Rising pixel flame embers
      for (let i = 0; i < 8; i++) {
        const fPhase = (t * 2.4 + i * 0.37) % 1;
        const fx = Math.sin(i * 2.1 + t * 3) * 21;
        const fy = 18 - fPhase * 44;
        px(fx, fy, 2.5, 2.5, fPhase < 0.4 ? '#FEF08A' : fPhase < 0.75 ? '#F97316' : '#EF4444');
      }
    } else {
      // Orbiting pixel energy motes
      for (let i = 0; i < 7; i++) {
        const ang = t * 2.6 + (i * Math.PI * 2) / 7 + phase;
        const sx = Math.cos(ang) * (bulky ? 25 : 22);
        const sy = -3 + Math.sin(ang * 1.35) * 23;
        px(sx, sy, 2, 2, i % 2 === 0 ? '#FFFFFF' : (auraColor ?? '#7DD3FC'));
      }
    }
    ctx.restore();
  }

  // ==================== 2. BACK GEAR: CAPES, WINGS, PHOENIX FLAMES, QUIVER, KATANAS, DOC OCK, IRON SPIDER, SHIELD ====================
  // Phoenix Force Massive Animated Blazing Wings!
  if (id === 'phoenix-force') {
    const fl = Math.round(Math.sin(t * 8) * 3);
    const drawPhoenixWing = (dir: number) => {
      for (let tier = 0; tier < 3; tier++) {
        const wy = -18 + tier * 7 + fl;
        const len = 24 - tier * 4;
        px(dir > 0 ? 8 : -8 - len, wy - 1, len, 6, '#DC2626');
        px(dir > 0 ? 8 : -6 - len, wy, len - 3, 4, '#F97316');
        px(dir > 0 ? 9 : -3 - len, wy + 1, len - 8, 2, '#FEF08A');
      }
    };
    drawPhoenixWing(-1);
    drawPhoenixWing(1);
  }

  // Flowing Multi-Layer Animated Hero Cape (Thor, Doom, Strange, Magneto, Vision, Loki, Moon Knight, Sentry, Watcher, etc.)
  if (c.capeColor) {
    const cape = getRamp(c.capeColor);
    const w1 = Math.round(Math.sin(t * 5.0 + phase) * 2.5);
    const w2 = Math.round(Math.sin(t * 5.0 + phase - 0.9) * 4);
    const cw = bulky ? 17 : 14;

    // Cape outline & 3-tier billowing cloth physics
    px(-cw - 5, -10, cw * 2 + 7, 16, cape.ink);
    px(-cw - 6 + w1, 4, cw * 2 + 8, 14, cape.ink);
    px(-cw - 7 + w2, 16, cw * 2 + 8, 12, cape.ink);

    // Deep interior shadow fold
    px(-cw - 4, -9, cw * 2 + 5, 15, cape.deep);
    px(-cw - 5 + w1, 4, cw * 2 + 6, 13, cape.deep);
    px(-cw - 6 + w2, 16, cw * 2 + 6, 11, cape.deep);

    // Mid billowing cloth pleats
    px(-cw - 2, -8, cw * 2, 14, cape.dark);
    px(-cw - 3 + w1, 4, cw * 2 + 1, 12, cape.dark);
    px(-cw - 4 + w2, 15, cw * 2, 10, cape.dark);

    // Sunlit main cape folds + bright rim highlight
    px(-cw, -8, cw + 5, 14, cape.base);
    px(-cw - 1 + w1, 4, cw + 4, 12, cape.base);
    px(-cw - 2 + w2, 15, cw + 2, 8, cape.base);
    // Vertical drapery creases
    px(-cw + 2 + w1, -6, 3, 24, cape.light);
    px(-cw + 8 + w1, -4, 2, 22, cape.deep);
    px(cw - 6 + w1, -4, 3, 22, cape.midLight);

    // Doctor Doom golden hem trim / Watcher starfield hem!
    if (id === 'doctor-doom' || id === 'loki' || id === 'doctor-strange' || id === 'the-watcher') {
      px(-cw - 4 + w2, 24, cw * 2 + 2, 2, aSuit.base);
    }

    if (c.capeCollar) {
      // Iconic Doctor Strange / Watcher high mystic upturned collar with golden filigree!
      opx(-17, -27, 34, 17, cape.ink);
      opx(-16, -26, 32, 15, cape.base);
      px(-14, -26, 28, 3, cape.light);
      px(-15, -24, 3, 11, aSuit.base);
      px(12, -24, 3, 11, aSuit.base);
      px(-14, -25, 2, 2, aSuit.spec);
      px(12, -25, 2, 2, aSuit.spec);
    }
  }

  // Articulated Mechanical / Insect / Tech Wings (Falcon, Vulture, Wasp)
  if (c.hasWings) {
    const wCol = getRamp(c.wingColor ?? c.suitAccent);
    const flap = Math.round(Math.sin(t * 7.5 + phase) * 4);
    const drawWing = (dir: number) => {
      for (let f = 0; f < 4; f++) {
        const span = 22 - f * 3;
        const wy = -20 + f * 5 + flap;
        const wx = dir > 0 ? 11 : -11 - span;
        px(wx - 1, wy - 1, span + 2, 5, INK);
        px(wx, wy, span, 3, f === 0 ? wCol.light : f === 1 ? wCol.base : wCol.dark);
        px(wx + (dir > 0 ? 1 : 2), wy, Math.max(3, span - 5), 1, wCol.spec);
      }
    };
    drawWing(-1);
    drawWing(1);
  }

  // Hawkeye Archer Quiver with Feathered Arrows strapped on back!
  if (id === 'hawkeye') {
    linePx(-15, -24, -4, -6, 4, '#581C87', INK);
    px(-18, -28, 3, 4, '#C084FC');
    px(-14, -29, 3, 4, '#E2E8F0');
    px(-11, -26, 3, 4, '#A855F7');
  }

  // Rocket Raccoon Iconic Fluffy Striped Animated Tail!
  if (id === 'rocket') {
    const wag = Math.round(Math.sin(t * 7 + phase) * 3);
    const tailSegs = [
      { x: -12, y: 12, r: 5, col: '#78350F' },
      { x: -17, y: 10 + wag * 0.3, r: 5.5, col: '#1E293B' },
      { x: -22, y: 7 + wag * 0.6, r: 6, col: '#92400E' },
      { x: -26, y: 3 + wag, r: 6, col: '#1E293B' },
      { x: -29, y: -2 + wag, r: 5, col: '#B45309' },
    ];
    for (const seg of tailSegs) {
      ovalPx(seg.x - seg.r - 1, seg.y - seg.r - 1, seg.r * 2 + 2, seg.r * 2 + 2, INK);
    }
    for (const seg of tailSegs) {
      ovalPx(seg.x - seg.r, seg.y - seg.r, seg.r * 2, seg.r * 2, seg.col);
      px(seg.x - seg.r + 2, seg.y - seg.r + 1, 2, 1.5, '#D6B89C');
    }
  }

  // Iron Fist Fluttering Yellow Headband Ribbons!
  if (id === 'iron-fist') {
    const fl = Math.round(Math.sin(t * 8) * 2.5);
    linePx(-10, -24, -22, -20 + fl, 2.8, '#FACC15', INK);
    linePx(-10, -21, -24, -14 - fl, 2.5, '#EAB308', INK);
  }

  // War Machine Shoulder-Mounted Rotary Mini-Cannon!
  if (id === 'war-machine') {
    px(-19, -22, 11, 7, INK);
    px(-18, -21, 9, 5, '#64748B');
    px(-17, -21, 7, 2, '#CBD5E1');
    px(-22, -20, 4, 3, '#334155');
    px(-12, -23, 3, 2, '#EF4444'); // Red laser sight
  }

  // Deadpool Dual Crossed Katanas on back
  if (c.hasKatanas) {
    linePx(-20, -28, -5, -10, 3, '#E2E8F0', INK);
    linePx(-21, -29, -15, -22, 3.5, '#DC2626', INK);
    linePx(20, -28, 5, -10, 3, '#E2E8F0', INK);
    linePx(21, -29, 15, -22, 3.5, '#DC2626', INK);
  }

  // Venom & Carnage Animated Symbiote Tendrils curling behind shoulders!
  if (id === 'venom' || id === 'carnage') {
    const sw = Math.round(Math.sin(t * 7 + phase) * 3);
    const tCol = id === 'venom' ? '#18181B' : '#DC2626';
    const tHi = id === 'venom' ? '#475569' : '#F87171';
    linePx(-14, -10, -26, -24 + sw, 3, tCol, INK);
    linePx(-26, -24 + sw, -21, -30 + sw, 2, tHi);
    linePx(14, -10, 26, -22 - sw, 3, tCol, INK);
    linePx(26, -22 - sw, 22, -29 - sw, 2, tHi);
  }

  // Doctor Octopus 4 Articulated Segmented Titanium Tentacles
  if (c.hasDocOckArms) {
    const sw = Math.round(Math.sin(t * 5.2 + phase) * 3.5);
    const drawTentacle = (sx: number, sy: number, ex: number, ey: number) => {
      for (let i = 0; i <= 8; i++) {
        const f = i / 8;
        const ax = sx + (ex - sx) * f;
        const ay = sy + (ey - sy) * f - Math.sin(f * Math.PI) * 6;
        opx(ax - 2.5, ay - 2.5, 5, 5, INK);
        px(ax - 1.5, ay - 1.5, 3, 3, i % 2 === 0 ? '#94A3B8' : '#E2E8F0');
        px(ax - 1.5, ay - 1.5, 1.5, 1, '#FFFFFF');
      }
      // Articulated 3-prong claw pincer
      px(ex - 4, ey - 4, 8, 8, INK);
      px(ex - 3, ey - 3, 6, 6, '#64748B');
      px(ex - 1.5, ey - 1.5, 3, 3, '#EF4444');
    };
    drawTentacle(-9, -4, -29, -22 + sw);
    drawTentacle(9, -4, 29, -22 - sw);
    drawTentacle(-9, 6, -31, 8 - sw);
    drawTentacle(9, 6, 31, 8 + sw);
  }

  // Iron Spider 4 Articulated Golden Stark Waldoes
  if (c.hasIronSpiderLegs) {
    const sw = Math.round(Math.sin(t * 6.5 + phase) * 3);
    const drawWaldo = (side: number, yOff: number) => {
      const mX = side * 22;
      const mY = -22 + yOff + sw * side;
      const tX = side * 32;
      const tY = -4 + yOff - sw * side;
      linePx(side * 8, -4 + yOff, mX, mY, 3, '#EAB308', INK);
      linePx(side * 8, -5 + yOff, mX, mY - 1, 1.2, '#FEF08A');
      linePx(mX, mY, tX, tY, 2.5, '#FACC15', INK);
      px(tX - 1.5, tY - 1.5, 3, 3, '#FEF08A');
    };
    drawWaldo(-1, -3);
    drawWaldo(1, -3);
    drawWaldo(-1, 8);
    drawWaldo(1, 8);
  }

  // Captain America / Taskmaster Gleaming Concentric Vibranium Shield on back!
  if (c.hasShieldBack) {
    const sx = -24;
    const sy = -11;
    opx(sx, sy, 20, 20, INK);
    opx(sx + 1, sy + 1, 18, 18, '#DC2626');
    opx(sx + 3, sy + 3, 14, 14, '#F8FAFC');
    opx(sx + 5, sy + 5, 10, 10, '#DC2626');
    opx(sx + 7, sy + 7, 6, 6, '#1D4ED8');
    // Crisp white center star
    px(sx + 9, sy + 8, 2, 4, '#FFFFFF');
    px(sx + 8, sy + 9, 4, 2, '#FFFFFF');
    // Curved metallic specular sheen
    px(sx + 4, sy + 3, 4, 2, '#FFFFFF');
    px(sx + 3, sy + 5, 2, 3, '#FCA5A5');
  }

  // ==================== 3. ATHLETIC LEGS, KNEE PADS, BOOTS, GOALIE PADS & ICE SKATES ====================
  const legSpread = bulky ? 6 : isSlim ? 4 : 5;
  const leftLegY = 14 + Math.max(0, legSwing * 0.55);
  const rightLegY = 14 + Math.max(0, -legSwing * 0.55);

  if (isGk) {
    // ULTRA-HD CURVED HOCKEY GOALKEEPER LEG PADS (Guardas profesionales con correas y rodilleras!)
    const padRamp = getRamp(c.suitSecondary);
    const drawGoaliePad = (lx: number, ly: number, isFront: boolean) => {
      // Skate chassis & steel blade with arena ice reflection
      px(lx - 1, ly + 15, 14, 3, INK);
      px(lx, ly + 15, 12, 2, '#94A3B8');
      px(lx + 1, ly + 16, 9, 1, '#FFFFFF');
      px(lx + 3, ly + 17, 6, 1, '#BAE6FD');
      // Sculpted tall curved goalie pad
      opx(lx - 1, ly - 3, 14, 18, INK);
      rpx(lx, ly - 2, 12, 16, padRamp.base);
      // 3D cylindrical vertical lighting & outer knee bolster
      px(lx, ly - 1, 3, 14, padRamp.light);
      px(lx + 1, ly, 2, 6, padRamp.spec);
      px(lx + 9, ly - 1, 3, 14, padRamp.dark);
      px(lx + 11, ly, 1, 13, padRamp.deep);
      px(lx + 1, ly + 12, 10, 1, '#E0F2FE'); // upward ice rim glow
      // Horizontal knee rolls, hero trim bands & leather straps
      px(lx, ly + 2, 12, 2, pSuit.base);
      px(lx + 1, ly + 2, 5, 1, pSuit.light);
      px(lx, ly + 6, 12, 2, aSuit.base);
      px(lx + 1, ly + 6, 5, 1, aSuit.spec);
      px(lx, ly + 10, 12, 2, pSuit.dark);
      // Center seam stitching & pro lace rivets
      if (isFront) {
        px(lx + 5, ly - 1, 1, 14, padRamp.outline);
        px(lx + 4, ly + 4, 1, 1, '#F8FAFC');
        px(lx + 4, ly + 8, 1, 1, '#F8FAFC');
      }
    };
    drawGoaliePad(-legSpread - 9, leftLegY - 1, false);
    drawGoaliePad(legSpread - 2, rightLegY - 1, true);
  } else {
    // Heroic Athletic 3/4 Stance Legs + Sculpted Boots + Hockey Skates!
    const drawHeroLeg = (lx: number, ly: number, forwardShift: number) => {
      const lw = bulky ? 9 : isSlim ? 6 : 7;
      const fx = lx + forwardShift;
      // Muscular upper thigh (pants)
      rpx(fx - 1, ly - 3, lw + 2, 9, INK);
      px(fx, ly - 2, lw, 7, pPants.base);
      px(fx, ly - 2, 2, 6, pPants.light);
      px(fx + lw - 2, ly - 2, 2, 7, pPants.dark);

      // Hulk torn purple shorts jagged hem!
      if (id === 'hulk') {
        px(fx, ly + 4, 2, 2, '#7E22CE');
        px(fx + 3, ly + 4, 2, 3, '#581C87');
        px(fx + 6, ly + 4, 2, 2, '#7E22CE');
      }

      // Sculpted knee guard / armored knee cap
      px(fx - 1, ly + 4, lw + 2, 3, INK);
      px(fx, ly + 5, lw, 2, aSuit.base);
      px(fx, ly + 5, 3, 1, aSuit.spec);
      px(fx + lw - 2, ly + 5, 2, 2, aSuit.dark);

      // Heroic Boot (with cuff fold, 3D shine & ice rim reflection)
      rpx(fx - 1, ly + 7, lw + 3, 8, INK);
      px(fx, ly + 8, lw + 1, 6, sSuit.base);
      px(fx, ly + 8, 2, 5, sSuit.light);
      px(fx + 1, ly + 8, 2, 2, sSuit.spec);
      px(fx + lw - 1, ly + 8, 2, 6, sSuit.dark);
      px(fx + 1, ly + 13, lw - 1, 1, '#BAE6FD'); // upward ice specular rim

      // Hockey Skate Holder & Gleaming Carbon-Steel Blade
      px(fx - 1, ly + 14, lw + 5, 3, INK);
      px(fx, ly + 14, lw + 2, 1, '#F8FAFC'); // White Tuuk blade holder
      px(fx, ly + 15, lw + 3, 1, '#CBD5E1'); // Steel edge
      px(fx + 2, ly + 15, 3, 1, '#FFFFFF'); // Ice glint

      // Iron Man / War Machine flickering plasma boot jet thrusters!
      if (id === 'iron-man' || id === 'war-machine') {
        const jetLen = 2 + (Math.floor(t * 14) % 2);
        px(fx + 1, ly + 16, 4, jetLen, id === 'iron-man' ? '#38BDF8' : '#F97316');
        px(fx + 2, ly + 16, 2, Math.max(1, jetLen - 1), '#FFFFFF');
      }
    };
    drawHeroLeg(-legSpread - (bulky ? 5 : 4), leftLegY, -Math.round(legSwing * 0.25));
    drawHeroLeg(legSpread - 1, rightLegY, Math.round(legSwing * 0.35));
  }

  // ==================== 4. SCULPTED COMIC-BOOK HERO TORSO (V-TAPER, MUSCULATURE & ARMOR PLATES) ====================
  const chestW = bulky ? 28 : isGk ? 25 : isSlim ? 18 : 22;
  const waistW = bulky ? 23 : isGk ? 22 : isSlim ? 13 : 16;
  const ty = -11;
  const th = bulky ? 27 : 25;

  // Tapered V-shape outer ink silhouette (wide broad upper chest tapering to athletic waist!)
  opx(-Math.floor(chestW / 2) - 1, ty - 1, chestW + 2, 16, INK);
  rpx(-Math.floor(waistW / 2) - 1, ty + 11, waistW + 2, th - 10, INK);

  // Upper Chest Base Fill
  const cxLeft = -Math.floor(chestW / 2);
  opx(cxLeft, ty, chestW, 14, pSuit.base);
  // Lower Tapered Waist Fill
  const wxLeft = -Math.floor(waistW / 2);
  px(wxLeft, ty + 12, waistW, th - 12, pSuit.base);

  // Material-Specific Texture Shading on Chest!
  if (id === 'captain-america') {
    // Iconic dithered blue scale-mail armor on upper chest!
    ditherPx(cxLeft + 2, ty + 1, chestW - 4, 10, pSuit.base, pSuit.midLight, 2);
  } else if (id === 'colossus' || id === 'silver-surfer' || id === 'ultron') {
    // Gleaming metallic chrome specular banding!
    px(cxLeft + 1, ty + 1, 5, 12, pSuit.light);
    px(cxLeft + 2, ty + 1, 3, 10, pSuit.spec);
    px(cxLeft + 6, ty + 2, 2, 10, pSuit.midLight);
  } else if (id === 'the-thing' || id === 'korg') {
    // Craggy faceted stone plates with dark fissures!
    ditherPx(cxLeft + 2, ty + 1, chestW - 4, 18, pSuit.base, pSuit.dark, 3);
    px(cxLeft + 5, ty + 4, 1, 8, pSuit.outline);
    px(cxLeft + 12, ty + 2, 1, 10, pSuit.outline);
    px(cxLeft + 2, ty + 8, chestW - 5, 1, pSuit.outline);
  } else if (id === 'iron-man' || id === 'war-machine') {
    // Segmented MK-85 Titanium-Gold Armor Plates!
    px(cxLeft + 1, ty + 1, chestW - 2, 4, sSuit.base);
    px(cxLeft + 2, ty + 1, chestW - 6, 2, sSuit.light);
    px(wxLeft + 1, ty + 13, waistW - 2, 6, sSuit.dark);
    px(wxLeft + 2, ty + 14, waistW - 4, 3, sSuit.base);
    px(wxLeft + 3, ty + 14, 3, 2, sSuit.spec);
  }

  // 3D Cylindrical Comic-Book Lighting (Warm Key Light on Left/Top, Cool Rim Shadow on Right!)
  px(cxLeft + 1, ty + 1, 4, 11, pSuit.light);
  px(cxLeft + 2, ty + 1, 2, 5, pSuit.spec);
  px(cxLeft + chestW - 5, ty + 1, 4, 12, pSuit.dark);
  px(cxLeft + chestW - 2, ty + 2, 2, 11, pSuit.deep);
  // Waist 3D shading
  px(wxLeft + 1, ty + 12, 3, th - 13, pSuit.midLight);
  px(wxLeft + waistW - 3, ty + 12, 3, th - 13, pSuit.dark);

  // Sculpted Pectoral & Abdominal Anatomy Lines (Sel-out!)
  px(cxLeft + 3, ty + 9, Math.floor(chestW / 2) - 4, 1, pSuit.outline);
  px(2, ty + 9, Math.floor(chestW / 2) - 4, 1, pSuit.outline);
  px(-1, ty + 3, 2, 14, pSuit.dark); // Sternum/abs center line
  px(wxLeft + 3, ty + 14, waistW - 6, 1, pSuit.dark);
  px(wxLeft + 4, ty + 17, waistW - 8, 1, pSuit.dark);

  // Wolverine iconic black X-Men tiger-stripe ribs!
  if (id === 'wolverine') {
    for (const ry of [12, 15, 18]) {
      px(wxLeft, ty + ry, 4, 1.5, INK);
      px(wxLeft + waistW - 4, ty + ry, 4, 1.5, INK);
    }
  }

  // Spider-Man / Miles / Iron Spider Suit Paneling & Torso Webbing!
  if (c.headStyle === 'spider_mask') {
    // Blue/Secondary side torso panels
    px(wxLeft, ty + 11, 3, 12, sSuit.base);
    px(wxLeft + waistW - 3, ty + 11, 3, 12, sSuit.base);
    // Crisp radial web lines across upper chest
    px(cxLeft + 4, ty + 1, 1, 11, 'rgba(6,9,18,0.45)');
    px(cxLeft + chestW - 5, ty + 1, 1, 11, 'rgba(6,9,18,0.45)');
    px(cxLeft + 2, ty + 5, chestW - 4, 1, 'rgba(6,9,18,0.38)');
    px(cxLeft + 2, ty + 9, chestW - 4, 1, 'rgba(6,9,18,0.38)');
  }

  // Black Panther Vibranium Kinetic Energy Circuit Lines!
  if (id === 'black-panther') {
    const glow = Math.sin(t * 6) > 0 ? '#D8B4FE' : '#A855F7';
    px(cxLeft + 3, ty + 5, 3, 1, glow);
    px(cxLeft + chestW - 6, ty + 5, 3, 1, glow);
    px(wxLeft + 2, ty + 13, 2, 5, '#9333EA');
    px(wxLeft + waistW - 4, ty + 13, 2, 5, '#9333EA');
  }

  // Ghost Rider Studded Leather Jacket Lapels & Glowing Hellfire Chain!
  if (id === 'ghost-rider') {
    linePx(cxLeft + 2, ty + 1, -2, ty + 15, 2.5, '#475569', INK);
    linePx(cxLeft + chestW - 3, ty + 1, 2, ty + 15, 2.5, '#475569', INK);
    // Blazing orange chain across chest!
    for (let i = 0; i < 8; i++) {
      px(cxLeft + 3 + i * 2.2, ty + 3 + i * 1.9, 2.5, 2, i % 2 === 0 ? '#FACC15' : '#EA580C');
    }
  }

  // Captain America Tactical Diagonal Leather Chest Harness!
  if (id === 'captain-america') {
    linePx(cxLeft + 2, ty + 1, wxLeft + waistW - 3, ty + 18, 2, '#78350F', INK);
    px(cxLeft + 5, ty + 4, 2, 2, '#F8FAFC'); // Silver harness clasp
  }

  // Sculpted Heroic Neck / Trapezius Collar (clean anatomical junction between head & chest!)
  const collarW = bulky ? 14 : isSlim ? 9 : 11;
  px(-Math.floor(collarW / 2) - 1, ty - 4, collarW + 2, 5, INK);
  px(-Math.floor(collarW / 2), ty - 3, collarW, 4, sSuit.dark);
  px(-Math.floor(collarW / 2) + 1, ty - 3, Math.max(3, collarW - 4), 2, sSuit.light);
  if (id === 'doctor-doom' || id === 'thor' || id === 'thor-stormbreaker' || id === 'magneto') {
    // Iconic cape shoulder clasps (gold/silver)
    const claspCol = id === 'doctor-doom' ? '#EAB308' : '#E2E8F0';
    px(cxLeft + 2, ty - 1, 3, 3, INK);
    px(cxLeft + 2.5, ty - 0.5, 2, 2, claspCol);
    px(cxLeft + chestW - 5, ty - 1, 3, 3, INK);
    px(cxLeft + chestW - 4.5, ty - 0.5, 2, 2, claspCol);
  }
  if (id === 'war-machine') {
    // Shoulder-mounted mini-cannon silhouette!
    opx(cxLeft - 3, ty - 9, 8, 6, INK);
    px(cxLeft - 2, ty - 8, 6, 4, '#94A3B8');
    px(cxLeft - 2, ty - 8, 4, 1, '#F8FAFC');
    px(cxLeft + 4, ty - 7, 3, 2, '#EF4444'); // Laser targeting lens
  }

  // Broad Sculpted 3D Beveled Shoulder Deltoids / Armor Pauldrons with Ice-Arena Rim Light
  const pw = bulky ? 11 : isSlim ? 6 : 8;
  const drawPauldron = (pxX: number, isLit: boolean) => {
    ovalPx(pxX - 1, ty - 3, pw + 2, 12, INK);
    ovalPx(pxX, ty - 2, pw, 10, sSuit.base);
    // Beveled top specular ridge + inner shadow crease
    px(pxX + 1.5, ty - 1.5, Math.max(2, pw - 3), 2.8, isLit ? sSuit.spec : sSuit.light);
    if (isLit) {
      px(pxX + 1, ty - 2, Math.max(2, pw - 5), 1, '#FFFFFF');
    } else {
      // Crisp cool-blue arena ice rim-light on shadow-side shoulder
      px(pxX + pw - 1, ty, 1, 6, '#7DD3FC');
    }
    px(pxX + 1, ty + 6, pw - 2, 2, sSuit.dark);
    px(pxX + 1, ty + 7, pw - 2, 1, sSuit.deep);
    // Heroic pauldron armor trim & rivets
    if (id === 'thanos') {
      // Spiked Golden Titan Pauldrons!
      px(pxX, ty - 4, 3, 2, '#FACC15');
      px(pxX + pw - 3, ty - 4, 3, 2, '#EAB308');
      px(pxX, ty + 3, pw, 2, '#FEF08A');
      px(pxX + 1, ty + 3, pw - 3, 1, '#FFFFFF');
    } else if (id === 'thor' || id === 'thor-stormbreaker') {
      // Asgardian silver armor discs
      px(pxX + 2, ty + 2, 3, 3, '#E2E8F0');
      px(pxX + 2, ty + 2, 2, 1, '#FFFFFF');
      px(pxX + 1, ty + 5, pw - 2, 1, '#38BDF8');
    } else if (bulky || isGk || id === 'iron-man' || id === 'war-machine' || id === 'doctor-doom' || id === 'colossus') {
      px(pxX, ty + 3, pw, 2, aSuit.base);
      px(pxX + 1, ty + 3, Math.max(2, pw - 4), 1, aSuit.spec);
    }
  };
  drawPauldron(cxLeft - 4, true);
  drawPauldron(cxLeft + chestW - pw + 4, false);

  // Goalkeeper Reinforced Pro Chest Protector Pads & Clavicle Bib Collar
  if (isGk) {
    rpx(-7, ty - 3, 14, 5, INK);
    px(-6, ty - 2, 12, 3, aSuit.base);
    px(-5, ty - 2, 5, 1, aSuit.spec);
    px(cxLeft + 2, ty + 2, chestW - 4, 3, aSuit.base);
    px(cxLeft + 3, ty + 2, 6, 1, aSuit.spec);
    px(wxLeft + 1, ty + 12, waistW - 2, 2, sSuit.light);
    px(wxLeft + 2, ty + 15, waistW - 4, 1, aSuit.base);
  }

  // Sculpted Utility Belt / Hero Waist Sash + Buckle (with iconic per-character belts!)
  const beltY = ty + th - 5;
  px(wxLeft - 1, beltY, waistW + 2, 5, INK);
  px(wxLeft, beltY + 1, waistW, 3, sSuit.dark);
  px(wxLeft + 1, beltY + 1, waistW - 2, 1, sSuit.base);
  // Center Metallic Buckle
  rpx(-3, beltY, 6, 5, INK);
  px(-2, beltY + 1, 4, 3, aSuit.base);
  px(-2, beltY + 1, 2, 1, aSuit.spec);
  if (id === 'deadpool' || id === 'captain-america' || id === 'punisher' || id === 'winter-soldier') {
    px(wxLeft + 1, beltY + 1, 3, 3, '#78350F');
    px(wxLeft + waistW - 4, beltY + 1, 3, 3, '#78350F');
  }
  if (id === 'black-widow') {
    // Iconic glowing Red Widow Hourglass belt buckle!
    px(-3, beltY - 0.5, 6, 5.5, INK);
    px(-2.5, beltY + 0.2, 5, 1.8, '#EF4444');
    px(-1, beltY + 2, 2, 1, '#FCA5A5');
    px(-2.5, beltY + 3, 5, 1.8, '#DC2626');
  }
  if (id === 'luke-cage') {
    // Heavy gleaming silver Power Man chain belt!
    for (let cx = wxLeft; cx <= wxLeft + waistW - 2; cx += 3) {
      px(cx, beltY + 1, 2.5, 2.5, '#E2E8F0');
      px(cx + 0.5, beltY + 1.5, 1, 1, '#475569');
    }
    px(wxLeft + waistW - 3, beltY + 3, 2.5, 6, '#CBD5E1');
    px(wxLeft + waistW - 2.5, beltY + 4, 1, 4, '#FFFFFF');
  }
  if (id === 'thanos') {
    // Iconic Thanos golden armored ribbed battle-tunic stripes!
    px(cxLeft + 2, ty + 1, chestW - 4, 3, '#EAB308');
    px(cxLeft + 3, ty + 1, chestW - 8, 1.5, '#FEF08A');
    px(wxLeft + 1, ty + 10, waistW - 2, 2.5, '#EAB308');
    px(wxLeft + 2, ty + 10, waistW - 6, 1, '#FEF08A');
    px(-2.5, ty + 3, 5, 12, '#CA8A04');
    px(-1.5, ty + 4, 3, 10, '#FACC15');
  }
  if (id === 'captain-marvel') {
    // Flowing crimson Kree waist sash!
    px(wxLeft - 2, beltY + 1, waistW + 4, 3, '#DC2626');
    px(wxLeft + waistW - 1, beltY + 3, 4, 8, '#DC2626');
    px(wxLeft + waistW, beltY + 4, 2, 6, '#F87171');
  }

  // Ultra-HD Marvel Chest Emblem!
  drawChestEmblemHD96(px, opx, c.chestEmblem, ty + 3, aSuit, sSuit, pSuit, id, t);

  // ==================== 5. ARTICULATED ARMS, GAUNTLETS, SIGNATURE HERO PROPS & HOCKEY STICK ====================
  const backArmX = cxLeft - 6;
  const frontArmX = cxLeft + chestW - 1;
  const armY = ty + 5 - armRaise;

  // Back Arm (Left side)
  if (c.hasMetalArm) {
    // Winter Soldier Gleaming Segmented Vibranium Bionic Arm + Crimson Star!
    rpx(backArmX - 1, armY - 1, 9, 17, INK);
    px(backArmX, armY, 7, 15, '#CBD5E1');
    px(backArmX, armY, 3, 14, '#F8FAFC');
    px(backArmX + 5, armY, 2, 15, '#64748B');
    px(backArmX + 2, armY + 3, 3, 3, '#DC2626'); // Red Star
    px(backArmX, armY + 7, 7, 1, '#475569');
    px(backArmX, armY + 11, 7, 1, '#475569');
    px(backArmX, armY + 13, 7, 2, '#1E293B'); // Tactical black glove
  } else if (isGk) {
    // Goalkeeper Oversized Stitched Catcher Glove (Guante Atrapador Pro!)
    rpx(backArmX - 1, armY, 7, 12, INK);
    px(backArmX, armY + 1, 5, 10, pSuit.base);
    px(backArmX, armY + 1, 2, 9, pSuit.light);
    // Giant Catcher Mitt with pro specular rim
    opx(backArmX - 7, armY + 7, 14, 13, INK);
    opx(backArmX - 6, armY + 8, 12, 11, sSuit.base);
    px(backArmX - 5, armY + 8, 3, 9, sSuit.light);
    px(backArmX - 5, armY + 8, 2, 4, sSuit.spec);
    // Catcher pocket lacing & web
    rpx(backArmX - 4, armY + 10, 7, 7, aSuit.dark);
    ditherPx(backArmX - 3, armY + 11, 5, 5, aSuit.base, aSuit.spec, 2);
    px(backArmX - 4, armY + 9, 6, 1, '#FFFFFF');
  } else {
    // Articulated Muscular Upper Arm + Bent Forearm + Gauntlet
    const aw = bulky ? 8 : isSlim ? 5 : 6;
    rpx(backArmX - 1, armY - 1, aw + 2, 16, INK);
    px(backArmX, armY, aw, 14, pSuit.base);
    px(backArmX, armY, 2, 13, pSuit.light);
    px(backArmX + aw - 2, armY, 2, 14, pSuit.dark);
    // Sculpted Gauntlet / Glove
    px(backArmX - 1, armY + 9, aw + 2, 6, INK);
    px(backArmX, armY + 10, aw, 4, sSuit.base);
    px(backArmX, armY + 10, 2, 3, sSuit.spec);
    if (id === 'black-widow') {
      // Glowing cyan Widow's Bite wrist stunner!
      px(backArmX, armY + 9, aw, 2, '#38BDF8');
    }
  }

  // Front Arm (Right side — Infinity Gauntlet / Blocker / Repulsor / Stick Hand)
  if (c.hasInfinityGauntlet) {
    // Thanos Colossal Gleaming Golden Infinity Gauntlet + 6 Twinkling Infinity Stones + Shimmer Aura!
    const pulse = Math.sin(t * 7) * 0.25 + 0.55;
    ctx.save();
    ctx.globalAlpha = pulse * 0.45;
    opx(frontArmX - 3, armY + 4, 15, 14, '#FACC15');
    ctx.restore();
    opx(frontArmX - 1, armY - 1, 11, 19, INK);
    rpx(frontArmX, armY, 9, 17, '#EAB308');
    px(frontArmX, armY, 3, 15, '#FEF08A');
    px(frontArmX + 7, armY, 2, 17, '#A16207');
    px(frontArmX + 1, armY + 4, 7, 1, '#CA8A04');
    // 6 Glowing Gems (Mind, Power, Space, Reality, Soul, Time)
    const twinkle = Math.sin(t * 10) > 0;
    px(frontArmX + 2, armY + 6, 3, 3, twinkle ? '#FFFFFF' : '#FEF08A'); // Mind
    px(frontArmX, armY + 11, 2, 2, '#A855F7'); // Power
    px(frontArmX + 2, armY + 11, 2, 2, '#3B82F6'); // Space
    px(frontArmX + 4, armY + 11, 2, 2, '#EF4444'); // Reality
    px(frontArmX + 6, armY + 11, 2, 2, '#F97316'); // Soul
    px(frontArmX + 7, armY + 7, 2, 2, '#22C55E'); // Time
  } else if (isGk) {
    // Goalkeeper Beveled Pro Blocker Pad on Stick Hand with crisp rim gleam
    rpx(frontArmX - 1, armY, 8, 14, INK);
    px(frontArmX, armY + 1, 6, 12, pSuit.base);
    opx(frontArmX - 1, armY + 7, 11, 13, INK);
    rpx(frontArmX, armY + 8, 9, 11, sSuit.base);
    px(frontArmX, armY + 8, 3, 10, sSuit.spec);
    px(frontArmX + 1, armY + 8, 7, 1, '#FFFFFF');
    px(frontArmX + 2, armY + 11, 5, 4, aSuit.base);
    px(frontArmX + 3, armY + 12, 3, 2, aSuit.spec);
  } else {
    const aw = bulky ? 8 : isSlim ? 5 : 6;
    rpx(frontArmX - 1, armY - 1, aw + 2, 16, INK);
    px(frontArmX, armY, aw, 14, pSuit.base);
    px(frontArmX, armY, 2, 13, pSuit.light);
    px(frontArmX + aw - 2, armY, 2, 14, pSuit.dark);
    // Gauntlet
    px(frontArmX - 1, armY + 9, aw + 2, 6, INK);
    px(frontArmX, armY + 10, aw, 4, sSuit.base);
    px(frontArmX, armY + 10, 2, 3, sSuit.spec);
    if (id === 'iron-man') {
      // Glowing cyan repulsor palm!
      px(frontArmX + 1, armY + 11, 3, 2, '#7DD3FC');
      px(frontArmX + 2, armY + 11, 1, 1, '#FFFFFF');
    }
  }

  // Signature Off-Hand Magic / Heroic VFX Props!
  if (id === 'doctor-strange' || id === 'wong') {
    // Spinning Pixelated Orange Eldritch Mandala Rune Shield!
    const mx = backArmX - 4;
    const my = armY + 10;
    const rot = Math.floor(t * 6) % 2;
    ctx.save();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = Math.max(1.5, u * 1.4);
    ctx.beginPath();
    ctx.arc(Math.round((mx + leanX) * u), Math.round((my + bobY) * u), Math.round(7.5 * u), 0, Math.PI * 2);
    ctx.stroke();
    px(mx - 4 + rot, my - 4, 8 - rot * 2, 1, '#FEF08A');
    px(mx - 4 + rot, my + 3, 8 - rot * 2, 1, '#FEF08A');
    px(mx - 1, my - 1, 2, 2, '#FFFFFF');
    ctx.restore();
  } else if (id === 'scarlet-witch') {
    // Floating Scarlet Chaos Hex Orbs!
    const orbY = armY + 9 + Math.round(Math.sin(t * 8) * 2);
    opx(backArmX - 6, orbY, 7, 7, '#E11D48');
    px(backArmX - 4, orbY + 2, 3, 3, '#FDA4AF');
    px(backArmX - 3, orbY + 2, 1, 1, '#FFFFFF');
  } else if (id === 'green-goblin') {
    // Glowing Smoking Orange Pumpkin Bomb!
    const py = armY + 8 + Math.round(Math.sin(t * 7) * 1.5);
    opx(backArmX - 6, py, 7, 7, INK);
    opx(backArmX - 5, py + 1, 5, 5, '#EA580C');
    px(backArmX - 4, py + 2, 1, 1, '#FEF08A');
    px(backArmX - 2, py + 2, 1, 1, '#FEF08A');
    px(backArmX - 4, py + 4, 3, 1, '#FACC15');
  } else if (id === 'invisible-woman') {
    // Translucent Cyan Force-Field Shimmer Arc in front of glove!
    px(backArmX - 9, armY + 4, 2, 14, '#7DD3FC');
    px(backArmX - 10, armY + 6, 1, 10, '#FFFFFF');
  } else if (id === 'magneto') {
    // Levitating Metallic Shards orbiting hand!
    const sy = armY + 6 + Math.round(Math.sin(t * 8) * 3);
    px(backArmX - 7, sy, 3, 2, '#E2E8F0');
    px(backArmX - 9, sy + 5, 3, 2, '#C084FC');
  } else if (id === 'doctor-doom') {
    // Crackling Latverian Emerald Arcane Sparks orbiting Doctor Doom's gauntlet!
    const dy = armY + 8 + Math.round(Math.sin(t * 9) * 2);
    ovalPx(backArmX - 7, dy, 7, 7, '#15803D');
    ovalPx(backArmX - 5.5, dy + 1.5, 4, 4, '#4ADE80');
    px(backArmX - 4, dy + 2.5, 1.5, 1.5, '#FFFFFF');
    if (Math.sin(t * 14) > 0) {
      px(backArmX - 9, dy - 2, 2, 2, '#86EFAC');
    }
  } else if (id === 'iron-fist') {
    // Blazing Golden Dragon Chi Fist Aura!
    const chiPulse = Math.sin(t * 11) > 0 ? '#FFFFFF' : '#FEF08A';
    ovalPx(backArmX - 5, armY + 7, 11, 11, 'rgba(250,204,21,0.55)');
    ovalPx(backArmX - 3, armY + 9, 7, 7, '#FACC15');
    px(backArmX - 1.5, armY + 10.5, 4, 4, chiPulse);
  } else if (id === 'sandman') {
    // Giant Morphing Spiked Granular Sand-Mace Fist!
    ovalPx(backArmX - 8, armY + 7, 14, 13, INK);
    ovalPx(backArmX - 7, armY + 8, 12, 11, '#D97706');
    ditherPx(backArmX - 5, armY + 9, 8, 8, '#F59E0B', '#B45309', 2);
    px(backArmX - 10, armY + 11, 3, 3, '#FDE68A');
    px(backArmX - 3, armY + 6, 3, 3, '#FDE68A');
  } else if (id === 'captain-marvel') {
    // Blazing Binary Photon Fist Glow!
    ovalPx(backArmX - 5, armY + 8, 10, 10, 'rgba(250,204,21,0.52)');
    ovalPx(backArmX - 3, armY + 10, 6, 6, '#FEF08A');
    px(backArmX - 1, armY + 11.5, 2.5, 2.5, '#FFFFFF');
  } else if (id === 'gamora') {
    // Godslayer Cosmic Energy Blade gripped in off-hand!
    linePx(backArmX - 1, armY + 12, backArmX - 12, armY - 4, 2.4, '#E2E8F0', INK);
    linePx(backArmX - 2, armY + 10, backArmX - 11, armY - 3, 1, '#F0ABFC');
  }

  // Wolverine / Black Panther / Carnage Gleaming Triple Claws!
  if (c.hasClaws) {
    const clawCol = id === 'carnage' ? '#EF4444' : '#F8FAFC';
    const clawHi = id === 'carnage' ? '#FCA5A5' : '#BAE6FD';
    for (const cyOff of [10, 12, 14]) {
      px(backArmX - 7, armY + cyOff, 7, 1.4, INK);
      px(backArmX - 6, armY + cyOff, 6, 1, cyOff === 12 ? clawHi : clawCol);
      px(frontArmX + 6, armY + cyOff, 7, 1.4, INK);
      px(frontArmX + 6, armY + cyOff, 6, 1, cyOff === 12 ? clawHi : clawCol);
    }
  }

  // ==================== 6. ULTRA-HD HEROIC HOCKEY STICK / GOALIE PADDLE STICK ====================
  const stickX = frontArmX + 3;
  const stickTopY = armY + 6 + stickLift;
  if (isGk) {
    // Wide Pro Goalie Paddle Stick
    linePx(stickX, stickTopY, stickX + 8, stickTopY + 15, 3, pStick.base, INK);
    linePx(stickX + 0.5, stickTopY, stickX + 8.5, stickTopY + 15, 1, pStick.light);
    // Wide beveled paddle
    rpx(stickX + 5, stickTopY + 12, 7, 13, INK);
    px(stickX + 6, stickTopY + 13, 5, 11, pStick.base);
    px(stickX + 6, stickTopY + 13, 2, 10, pStick.spec);
    px(stickX + 6, stickTopY + 17, 5, 3, aSuit.base);
    // Curved taped goalie blade
    rpx(stickX + 6, stickTopY + 23, 17, 5, INK);
    px(stickX + 7, stickTopY + 24, 15, 3, '#F8FAFC');
    px(stickX + 11, stickTopY + 24, 2, 3, aSuit.base);
    px(stickX + 15, stickTopY + 24, 2, 3, aSuit.base);
  } else {
    // Sleek Hero Carbon-Alloy Hockey Stick (with Thor Mjolnir/Stormbreaker head & energy!)
    linePx(stickX, stickTopY, stickX + 11, stickTopY + 22, 3, pStick.base, INK);
    linePx(stickX, stickTopY, stickX + 10.5, stickTopY + 21, 1, pStick.spec);
    if (id === 'thor') {
      // Sculpted Uru Mjolnir Hammer Head forged onto Thor's stick blade!
      rpx(stickX + 8, stickTopY + 18, 13, 8, INK);
      px(stickX + 9, stickTopY + 19, 11, 6, '#94A3B8');
      px(stickX + 9, stickTopY + 19, 11, 2, '#E2E8F0');
      px(stickX + 10, stickTopY + 19, 5, 1, '#FFFFFF');
      px(stickX + 9, stickTopY + 23, 11, 2, '#475569');
      px(stickX + 11, stickTopY + 20, 7, 1, '#38BDF8');
      if (Math.sin(t * 16) > 0) {
        px(stickX + 10, stickTopY + 17, 3, 1, '#7DD3FC');
        px(stickX + 18, stickTopY + 17, 2, 1, '#FFFFFF');
      }
    } else if (id === 'thor-stormbreaker') {
      // Stormbreaker Gleaming Uru Axe-Hammer Blade + Crackling Bifrost Lightning!
      rpx(stickX + 7, stickTopY + 17, 15, 9, INK);
      px(stickX + 8, stickTopY + 18, 6, 7, '#64748B'); // Hammer back
      px(stickX + 14, stickTopY + 18, 7, 7, '#CBD5E1'); // Broad axe blade
      px(stickX + 19, stickTopY + 18, 2, 7, '#FFFFFF'); // Gleaming edge
      px(stickX + 11, stickTopY + 19, 8, 1, '#38BDF8');
      if (Math.sin(t * 18) > -0.2) {
        px(stickX + 13, stickTopY + 16, 4, 1, '#7DD3FC');
        px(stickX + 19, stickTopY + 16, 3, 1, '#FFFFFF');
      }
    } else {
      // Taped Curved Blade
      rpx(stickX + 9, stickTopY + 21, 15, 4.5, INK);
      px(stickX + 10, stickTopY + 22, 13, 2.5, '#F8FAFC');
      px(stickX + 13, stickTopY + 22, 2, 2.5, aSuit.base);
      px(stickX + 17, stickTopY + 22, 2, 2.5, aSuit.base);
    }
  }

  // ==================== 7. ULTRA-HD 96x96 MARVEL HEAD, HELMET, MASK, HAIR & EXPRESSION ====================
  drawMarvelHeadHD96(
    px,
    rpx,
    ovalPx,
    ditherPx,
    linePx,
    c.headStyle,
    -33 + headTilt,
    pSkin,
    pHair,
    pSuit,
    sSuit,
    aSuit,
    c.eyeColor,
    id,
    bulky,
    isSlim,
    t,
  );

  // ==================== 8. ACTION SWOOSH, SHIELD, PARALYZE BARRIER, SHOCKED, WEBBED & FROZEN VFX ====================
  if (action === 'shoot') {
    // Dynamic curved slap-shot energy swoosh arc in front of hockey blade!
    ctx.save();
    ctx.strokeStyle = abilityActive ? (player.ability?.color ?? '#FBBF24') : '#FFFFFF';
    ctx.lineWidth = Math.max(2, u * 2.4);
    ctx.beginPath();
    ctx.arc(
      Math.round((leanX + 16) * u),
      Math.round((14 + bobY) * u),
      Math.round(18 * u),
      -0.95,
      0.85,
    );
    ctx.stroke();
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = Math.max(1.5, u * 1.3);
    ctx.beginPath();
    ctx.arc(
      Math.round((leanX + 19) * u),
      Math.round((14 + bobY) * u),
      Math.round(22 * u),
      -0.75,
      0.65,
    );
    ctx.stroke();
    ctx.restore();
  }

  if (hasShield || paralyzeShield) {
    ctx.save();
    const shieldCol = paralyzeShield ? '#FACC15' : '#38BDF8';
    ctx.strokeStyle = shieldCol;
    ctx.lineWidth = Math.max(2, u * (paralyzeShield ? 2.6 : 2));
    ctx.beginPath();
    ctx.arc(
      Math.round(leanX * u),
      Math.round((-2 + bobY) * u),
      Math.round((paralyzeShield ? 39 : 35) * u),
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.fillStyle = paralyzeShield
      ? 'rgba(250, 204, 21, 0.16)'
      : 'rgba(56, 189, 248, 0.16)';
    ctx.fill();
    if (paralyzeShield) {
      // Crackling electric paralysis arcs orbiting the Legendary Shield!
      const jitter = Math.floor(timeSec * 22) % 3;
      linePx(-34, -14 + jitter, -22, -26, 2, '#FFFFFF');
      linePx(-22, -26, -8, -35 + jitter, 2, '#4ADE80');
      linePx(26, -24 - jitter, 36, -6, 2, '#FFFFFF');
      linePx(36, -6, 28, 16 + jitter, 2, '#FACC15');
      linePx(-28, 18, -10, 32 - jitter, 2, '#38BDF8');
    }
    ctx.restore();
  }

  if (shocked) {
    // Crackling yellow-cyan electric bolts jolting a paralyzed rival!
    const j = Math.floor(timeSec * 26) % 4;
    linePx(-18 + j, -28, -4, -12, 2, '#FEF08A');
    linePx(-4, -12, -16, 6 - j, 2, '#38BDF8');
    linePx(16 - j, -22, 4, -2, 2, '#FFFFFF');
    linePx(4, -2, 18, 18 + j, 2, '#FACC15');
    px(-10 + j, -16, 4, 4, '#FFFFFF');
    px(8 - j, 8, 4, 4, '#7DD3FC');
  }

  if (webbed) {
    // Crisp white comic-book Spider-Man webs wrapping the ensnared rival!
    linePx(-18, -16, 18, 12, 1.8, '#F8FAFC');
    linePx(18, -16, -18, 12, 1.8, '#F8FAFC');
    linePx(-20, 0, 20, 0, 1.6, '#E2E8F0');
    linePx(-16, 14, 16, -2, 1.6, '#FFFFFF');
  }

  if (frozen) {
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = Math.max(1.5, u * 1.4);
    ctx.fillRect(Math.round(-21 * u), Math.round(-34 * u), Math.round(42 * u), Math.round(67 * u));
    ctx.strokeRect(Math.round(-21 * u), Math.round(-34 * u), Math.round(42 * u), Math.round(67 * u));
    ctx.restore();
  }

  ctx.restore();
}

function drawChestEmblemHD96(
  px: PxFn,
  opx: PxFn,
  emblem: ChestEmblem,
  y: number,
  accent: ToneRamp,
  sec: ToneRamp,
  pri: ToneRamp,
  id: string,
  t: number,
) {
  switch (emblem) {
    case 'arc_reactor': {
      const pulse = Math.sin(t * 7) > 0;
      const coreCol = id === 'war-machine' || id === 'ultron' ? '#EF4444' : '#38BDF8';
      const innerCol = id === 'war-machine' || id === 'ultron' ? '#FCA5A5' : '#BAE6FD';
      const rimGlow = id === 'war-machine' || id === 'ultron' ? 'rgba(239,68,68,0.38)' : 'rgba(56,189,248,0.42)';
      // Subtle outer energy bloom around Arc Reactor
      opx(-6, y - 1, 12, 11, rimGlow);
      opx(-5, y, 10, 9, INK);
      opx(-4, y + 1, 8, 7, coreCol);
      // Segmented MK-85 turbine housing ticks
      px(-4, y + 4, 1.5, 1, INK);
      px(2.5, y + 4, 1.5, 1, INK);
      px(-0.5, y + 1, 1, 1.5, INK);
      px(-0.5, y + 6.5, 1, 1.5, INK);
      px(-3, y + 2, 6, 5, innerCol);
      px(-2, y + 3, 4, 3, pulse ? '#FFFFFF' : innerCol);
      px(-1, y + 3.5, 2, 2, '#FFFFFF');
      break;
    }
    case 'spider_logo': {
      const spCol =
        id === 'venom'
          ? '#FFFFFF'
          : id === 'miles-morales'
            ? '#EF4444'
            : id === 'iron-spider'
              ? '#FACC15'
              : INK;
      const spHi =
        id === 'venom'
          ? '#E0F2FE'
          : id === 'miles-morales'
            ? '#FCA5A5'
            : id === 'iron-spider'
              ? '#FEF08A'
              : '#334155';
      // Crisp 8-legged sculpted comic Spider emblem!
      px(-1.5, y + 0.5, 3, 2, spCol); // Head
      px(-2.5, y + 2.5, 5, 5, spCol); // Abdomen
      px(-1, y + 3, 2, 2, spHi); // Specular highlight
      // Upper 4 angled legs
      px(-6, y - 0.5, 4, 1.4, spCol);
      px(2, y - 0.5, 4, 1.4, spCol);
      px(-8, y + 1.8, 5.5, 1.4, spCol);
      px(2.5, y + 1.8, 5.5, 1.4, spCol);
      // Lower 4 angled legs
      px(-8, y + 4.8, 5.5, 1.4, spCol);
      px(2.5, y + 4.8, 5.5, 1.4, spCol);
      px(-6, y + 7, 4, 1.4, spCol);
      px(2, y + 7, 4, 1.4, spCol);
      break;
    }
    case 'cap_star': {
      // Classic red & white vertical stomach stripes with crisp shadow edge
      for (let i = -3; i <= 3; i++) {
        px(i * 2 - 1, y + 8, 2, 7, Math.abs(i) % 2 === 0 ? '#F8FAFC' : '#DC2626');
        px(i * 2, y + 8, 1, 7, Math.abs(i) % 2 === 0 ? '#CBD5E1' : '#991B1B');
      }
      // Crisp beveled 5-point metallic White Star
      px(-1, y - 1, 2, 8, '#CBD5E1');
      px(-5, y + 2, 10, 2.2, '#CBD5E1');
      px(-1, y - 1, 1.5, 7, '#FFFFFF');
      px(-5, y + 2, 9, 1.5, '#FFFFFF');
      px(-3, y + 1, 6, 4, '#F8FAFC');
      px(-4, y + 5, 3, 2, '#FFFFFF');
      px(1, y + 5, 3, 2, '#E2E8F0');
      px(-1, y + 2.5, 2, 2, '#FFFFFF');
      break;
    }
    case 'punisher_skull': {
      opx(-6, y, 12, 8, '#F8FAFC');
      px(-5, y, 10, 2, '#FFFFFF');
      px(-4, y + 2, 3, 3, INK);
      px(1, y + 2, 3, 3, INK);
      px(-1, y + 5, 2, 2, INK);
      for (let sx = -5; sx <= 4; sx += 3) {
        px(sx, y + 7, 2, 6, '#F8FAFC');
        px(sx + 1, y + 7, 1, 6, '#CBD5E1');
      }
      break;
    }
    case 'thor_discs': {
      for (const dy of [0, 5, 10]) {
        opx(-7.5, y + dy, 4.5, 4.5, INK);
        px(-6.5, y + dy + 1, 2.5, 2.5, '#CBD5E1');
        px(-6.5, y + dy + 1, 1.5, 1.5, '#FFFFFF');
        opx(3, y + dy, 4.5, 4.5, INK);
        px(4, y + dy + 1, 2.5, 2.5, '#CBD5E1');
        px(4, y + dy + 1, 1.5, 1.5, '#FFFFFF');
      }
      // Subtle electric blue Asgardian sternum trim
      px(-1, y + 1, 2, 11, '#38BDF8');
      break;
    }
    case 'strange_eye': {
      opx(-4.5, y, 9, 7.5, '#78350F');
      opx(-3.5, y + 1, 7, 5.5, '#FACC15');
      px(-2.5, y + 1, 4, 1.5, '#FEF08A');
      px(-2, y + 2.2, 4, 3, '#16A34A');
      px(-1, y + 3, 2, 1.5, '#86EFAC');
      px(-0.5, y + 3, 1, 1, '#FFFFFF');
      break;
    }
    case 'panther_necklace': {
      const kGlow = Math.sin(t * 7) > 0 ? '#E9D5FF' : '#C084FC';
      for (let i = -7; i <= 7; i += 2.5) {
        px(i, y + Math.abs(i) * 0.45, 2, 3.8, '#CBD5E1');
        px(i, y + Math.abs(i) * 0.45, 1, 2, '#FFFFFF');
      }
      px(-5.5, y + 6, 11, 1.5, '#9333EA');
      px(-3.5, y + 6, 7, 1, kGlow);
      break;
    }
    case 'moon_crescent': {
      opx(-4, y + 1, 8, 8, '#E2E8F0');
      opx(-1, y + 1, 6, 6, pri.base);
      px(-3, y + 2, 2, 4, '#FFFFFF');
      break;
    }
    case 'phoenix_bird': {
      px(-8, y + 1, 16, 2.5, '#FACC15');
      px(-6, y + 3, 12, 2.5, '#FEF08A');
      px(-3, y + 5, 6, 3, '#FACC15');
      px(-1.5, y - 1, 3, 10, '#FEF08A');
      break;
    }
    case 'sentry_s': {
      opx(-5, y, 10, 9, '#1D4ED8');
      px(-3, y + 1, 6, 2, '#FACC15');
      px(-3, y + 3.5, 6, 2, '#FEF08A');
      px(-3, y + 6, 6, 2, '#FACC15');
      break;
    }
    case 'hulk_muscles': {
      // Sculpted colossal gamma pecs & 6-pack abs!
      px(-10, y + 1, 8, 6, pri.light);
      px(-9, y + 1, 4, 2, pri.spec);
      px(2, y + 1, 8, 6, pri.light);
      px(3, y + 1, 4, 2, pri.spec);
      px(-9, y + 7, 7, 1.5, pri.outline);
      px(2, y + 7, 7, 1.5, pri.outline);
      for (const ay of [9, 13]) {
        px(-5, y + ay, 4, 3, pri.midLight);
        px(1, y + ay, 4, 3, pri.midLight);
      }
      break;
    }
    case 'doom_clasps': {
      opx(-9, y, 5, 5, INK);
      px(-8, y + 1, 3, 3, '#EAB308');
      px(-8, y + 1, 1.5, 1.5, '#FEF08A');
      opx(4, y, 5, 5, INK);
      px(5, y + 1, 3, 3, '#EAB308');
      px(5, y + 1, 1.5, 1.5, '#FEF08A');
      // Golden chain link across chest
      for (let cx = -4; cx <= 3; cx += 2) {
        px(cx, y + 2 + (Math.abs(cx) < 2 ? 1 : 0), 2, 1.5, '#FACC15');
      }
      break;
    }
    case 'iron_fist_dragon': {
      px(-5, y, 10, 9, INK);
      px(-3, y + 1, 6, 2, '#FACC15');
      px(-4, y + 3, 8, 2, '#FEF08A');
      px(-2, y + 5, 4, 4, '#FACC15');
      break;
    }
    case 'dd_logo': {
      px(-5, y + 1, 4, 6, '#DC2626');
      px(1, y + 1, 4, 6, '#DC2626');
      px(-4, y + 2, 2, 4, pri.dark);
      px(2, y + 2, 2, 4, pri.dark);
      break;
    }
    case 'marvel_star': {
      px(-8, y + 3, 16, 2.5, '#FACC15');
      px(-1.5, y - 1, 3, 10, '#FEF08A');
      px(-4, y + 1, 8, 6, '#FACC15');
      px(-2, y + 2.5, 4, 3, '#FFFFFF');
      break;
    }
    case 'x_belt': {
      // X-Men diagonal harness + crimson/gold X-Buckle!
      px(-6, y + 1, 12, 6, sec.base);
      px(-4, y + 1, 8, 2, sec.light);
      opx(-3, y + 9, 6, 6, '#DC2626');
      px(-2, y + 10, 4, 4, '#FACC15');
      px(-1, y + 11, 2, 2, INK);
      break;
    }
    case 'hydra_red': {
      opx(-5, y + 1, 10, 6, '#DC2626');
      px(-6, y + 7, 2.5, 3, '#EF4444');
      px(-1.5, y + 7, 3, 3, '#EF4444');
      px(3.5, y + 7, 2.5, 3, '#EF4444');
      break;
    }
    case 'avengers_v': {
      px(-8, y, 3, 6, sec.base);
      px(5, y, 3, 6, sec.base);
      px(-5, y + 4, 3, 5, accent.base);
      px(2, y + 4, 3, 5, accent.base);
      px(-2, y + 7, 4, 3, accent.spec);
      break;
    }
    case 'drax_tattoos': {
      px(-10, y + 1, 6, 3, '#DC2626');
      px(4, y + 1, 6, 3, '#DC2626');
      px(-7, y + 6, 14, 2, '#DC2626');
      px(-4, y + 10, 8, 2, '#B91C1C');
      break;
    }
    case 'sand_stripes': {
      for (const sy of [1, 5, 9]) {
        px(-10, y + sy, 20, 2.5, '#14532D');
      }
      break;
    }
    case 'f4_emblem': {
      opx(-5, y, 10, 9, INK);
      opx(-4, y + 1, 8, 7, '#F8FAFC');
      px(-1, y + 2, 2.5, 5, '#2563EB');
      px(-3, y + 4.5, 5, 1.5, '#2563EB');
      px(-3, y + 2.5, 1.5, 2.5, '#2563EB');
      break;
    }
    case 'asgard_crest': {
      px(-7, y, 14, 3, '#FEF08A');
      px(-4, y + 3, 8, 6, '#FACC15');
      px(-2, y + 4, 4, 3, '#38BDF8');
      px(-1, y + 4, 2, 1.5, '#FFFFFF');
      break;
    }
    case 'steel_bands': {
      for (const sy of [1, 5, 9, 13]) {
        px(-10, y + sy, 20, 1.5, sy === 5 ? '#FFFFFF' : '#94A3B8');
      }
      break;
    }
    case 'mystic_sash': {
      for (let i = 0; i < 10; i++) {
        px(-9 + i * 1.8, y + i * 1.3, 3.5, 2.5, i % 2 === 0 ? '#F59E0B' : '#FEF08A');
      }
      break;
    }
    case 'jabari_fur': {
      opx(-12, y - 2, 24, 6, INK);
      opx(-11, y - 1, 22, 4, '#E2E8F0');
      px(-9, y - 1, 18, 2, '#FFFFFF');
      px(-5, y + 3, 10, 3, '#CBD5E1');
      break;
    }
    default:
      break;
  }
}

function drawMarvelHeadHD96(
  px: PxFn,
  rpx: PxFn,
  ovalPx: PxFn,
  ditherPx: DitherFn,
  linePx: (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    thickness: number,
    color: string,
    outlineColor?: string,
  ) => void,
  style: HeadStyle,
  topY: number,
  skin: ToneRamp,
  hair: ToneRamp,
  pri: ToneRamp,
  sec: ToneRamp,
  acc: ToneRamp,
  eyeColor: string,
  id: string,
  bulky: boolean,
  isSlim: boolean,
  t: number,
) {
  // Sculpted organic comic-book oval head (ZERO boxy/square corners!)
  const hw = bulky ? 23 : isSlim ? 20 : 21;
  const hh = 22;
  const hx = -Math.floor(hw / 2);
  const hy = topY;

  // Rounded Cranium + Sculpted Cheekbones + Tapered Jawline Silhouette
  const baseHead = (
    ramp: ToneRamp,
    rimColor?: string,
    opts: { showEars?: boolean; squareJaw?: boolean } = {},
  ) => {
    const showEars = opts.showEars ?? true;
    const jawNarrow = opts.squareJaw ? 2 : isSlim ? 5 : 4;

    if (showEars) {
      ovalPx(hx - 2.2, hy + 8.5, 3.2, 5.2, INK);
      ovalPx(hx + hw - 1, hy + 8.5, 3.2, 5.2, INK);
      px(hx - 1.2, hy + 9.5, 1.6, 3.2, ramp.base);
      px(hx + hw - 0.4, hy + 9.5, 1.6, 3.2, ramp.dark);
    }

    // Outer ink contour: smooth rounded cranium dome + tapered athletic chin
    ovalPx(hx - 1.2, hy - 1.2, hw + 2.4, hh - 3, INK);
    ovalPx(hx + jawNarrow / 2 - 1, hy + 7, hw - jawNarrow + 2, hh - 6.5, INK);

    // Main cranium & jaw fill
    ovalPx(hx, hy, hw, hh - 4.5, ramp.base);
    ovalPx(hx + jawNarrow / 2, hy + 7.5, hw - jawNarrow, hh - 7.8, ramp.base);

    // Sculpted 3D cranial key light (top-left warm highlight)
    ovalPx(hx + 2.5, hy + 0.8, hw - 7, 4.5, ramp.light);
    px(hx + 4, hy + 1.2, 5.5, 2, ramp.spec);
    px(hx + 1, hy + 5, 2.5, hh - 11, ramp.light);
    // Cheekbone warm bounce light
    px(hx + 3, hy + 11.5, 3, 2, ramp.midLight);

    // Cool right-side volumetric shadow & jawline taper
    px(hx + hw - 3.6, hy + 4.5, 3, hh - 10, ramp.dark);
    px(hx + hw - 2, hy + 6, 1.6, hh - 12, ramp.deep);
    if (rimColor) {
      px(hx + hw - 1.2, hy + 5, 1, hh - 11, rimColor);
    }
    px(hx + 5, hy + hh - 3.6, hw - 10, 2, ramp.dark);
    px(hx + 6.5, hy + hh - 2.2, hw - 13, 1.1, ramp.deep);
  };

  // Expressive Comic-Book Eyes with Angled Brow Ridge, Iris & White Specular
  const eyes = (color: string, yOff = 9, w = 4.4, h = 2.8) => {
    px(-7.4, hy + yOff - 1.4, w + 1.2, 1.2, INK);
    px(2.2, hy + yOff - 1.4, w + 1.2, 1.2, INK);
    px(-7, hy + yOff, w, h, INK);
    px(2.6, hy + yOff, w, h, INK);
    px(-6.1, hy + yOff + 0.4, w - 1.8, h - 0.8, color);
    px(3.5, hy + yOff + 0.4, w - 1.8, h - 0.8, color);
    px(-6, hy + yOff + 0.3, 1.2, 1.1, '#FFFFFF');
    px(3.6, hy + yOff + 0.3, 1.2, 1.1, '#FFFFFF');
  };

  // Sculpted Heroic Nose Bridge, Determined Mouth & Chin Highlight
  const humanNoseMouth = (ramp: ToneRamp, lipColor?: string) => {
    px(-0.8, hy + 10.5, 1, 3, ramp.light);
    px(0.2, hy + 11.6, 1.4, 2.2, ramp.dark);
    px(-3.2, hy + 16, 6.4, 1.4, lipColor ?? ramp.outline);
    px(-1.8, hy + 16.8, 3.6, 0.9, ramp.dark);
    px(-1.5, hy + 18.2, 3, 1, ramp.light);
  };

  // Sweeping Curved Flowing Hair helper for iconic long-haired Marvel heroes
  const flowingHair = (
    hRamp: ToneRamp,
    opts: { tipColor?: string; sway?: number; crownRise?: number; bangs?: boolean } = {},
  ) => {
    const sw = opts.sway ?? Math.round(Math.sin(t * 4.5) * 1.6);
    const rise = opts.crownRise ?? 3.5;
    // Rounded voluminous hair crown with ink silhouette
    ovalPx(hx - 3, hy - rise - 1, hw + 6, 11, INK);
    ovalPx(hx - 2, hy - rise, hw + 4, 9.5, hRamp.base);
    ovalPx(hx, hy - rise + 0.5, hw - 3, 3.8, hRamp.light);
    px(hx + 3, hy - rise + 1, 6, 1.5, hRamp.spec);
    // Cascading curved side locks (tapered, NOT boxy columns!)
    for (let i = 0; i < 6; i++) {
      const ly = hy + 5 + i * 2.8;
      const drift = Math.round((i / 5) * sw);
      const wLock = Math.max(2.5, 5.2 - i * 0.42);
      const col = opts.tipColor && i >= 4 ? opts.tipColor : i === 1 ? hRamp.light : hRamp.base;
      px(hx - 4.5 - i * 0.3 + drift, ly, wLock + 1.4, 3.5, INK);
      px(hx - 3.8 - i * 0.3 + drift, ly + 0.4, wLock, 2.8, col);
      px(hx + hw - 1 + i * 0.3 - drift, ly, wLock + 1.4, 3.5, INK);
      px(hx + hw - 0.6 + i * 0.3 - drift, ly + 0.4, wLock, 2.8, i >= 4 && opts.tipColor ? opts.tipColor : hRamp.dark);
    }
    if (opts.bangs !== false) {
      // Swept asymmetric side-part bangs framing forehead
      px(hx + 1, hy + 2.5, 6, 3.2, hRamp.base);
      px(hx + 2, hy + 3, 3.5, 1.5, hRamp.light);
      px(hx + hw - 6.5, hy + 2.5, 5.5, 2.8, hRamp.dark);
    }
  };

  switch (style) {
    case 'iron_man': {
      const isWM = id === 'war-machine';
      baseHead(pri, '#7DD3FC', { showEars: false });
      const plate = getRamp(isWM ? '#94A3B8' : '#EAB308');
      const eyeGlow = isWM ? 'rgba(239,68,68,0.52)' : 'rgba(56,189,248,0.52)';
      // Sleek sculpted metallic MK-85 dome highlight
      ovalPx(hx + 3, hy + 0.5, hw - 6, 4.5, pri.light);
      px(-3, hy + 0.8, 6, 1.6, '#FFFFFF');
      // Tapered angular golden/gunmetal faceplate (narrower jawline, beveled cheekbones!)
      ovalPx(-8, hy + 3, 16, 11.5, plate.base);
      rpx(-6.5, hy + 11, 13, 7.5, plate.base);
      px(-6.5, hy + 3.2, 12, 2.8, plate.spec);
      px(-5, hy + 3.2, 5.5, 1.4, '#FFFFFF');
      px(-6.5, hy + 15.5, 13, 3, plate.dark);
      // Iconic crimson/charcoal forehead V-notch
      px(-4, hy + 1, 8, 3.2, pri.base);
      px(-3, hy + 3.8, 6, 2, pri.base);
      px(-3, hy + 5.5, 6, 1, INK);
      // Glowing slanted Arc Reactor eyes
      px(-8.4, hy + 7.4, 6.8, 3.8, eyeGlow);
      px(1.6, hy + 7.4, 6.8, 3.8, eyeGlow);
      px(-8, hy + 8, 5.8, 2.6, INK);
      px(2.2, hy + 8, 5.8, 2.6, INK);
      px(-7.2, hy + 8.4, 4.5, 1.7, eyeColor);
      px(2.7, hy + 8.4, 4.5, 1.7, eyeColor);
      px(-6.2, hy + 8.5, 2.2, 0.9, '#FFFFFF');
      px(3.6, hy + 8.5, 2.2, 0.9, '#FFFFFF');
      // Sculpted jaw vent seam & metallic cheek ear-caps
      px(-5, hy + 15.2, 10, 1.4, INK);
      px(-3.5, hy + 16.8, 7, 1, plate.light);
      px(-7.6, hy + 11.5, 1.8, 5, plate.outline);
      px(5.8, hy + 11.5, 1.8, 5, plate.outline);
      rpx(hx - 1.2, hy + 8, 2.4, 5.5, plate.base);
      rpx(hx + hw - 1.2, hy + 8, 2.4, 5.5, plate.dark);
      break;
    }

    case 'spider_mask': {
      // Smooth rounded egg-oval Spider mask (NO ears, NO square edges!)
      baseHead(pri, '#7DD3FC', { showEars: false });
      // Delicate comic-book radial web lines converging on the nose bridge
      px(-0.4, hy + 0.6, 0.9, hh - 2, 'rgba(6,9,18,0.44)');
      linePx(0, hy + 10, -7, hy + 2, 0.9, 'rgba(6,9,18,0.34)');
      linePx(0, hy + 10, 7, hy + 2, 0.9, 'rgba(6,9,18,0.34)');
      linePx(0, hy + 10, -8, hy + 17, 0.9, 'rgba(6,9,18,0.34)');
      linePx(0, hy + 10, 8, hy + 17, 0.9, 'rgba(6,9,18,0.34)');
      px(hx + 2.5, hy + 4.8, hw - 5, 0.9, 'rgba(6,9,18,0.38)');
      px(hx + 2, hy + 15.2, hw - 4, 0.9, 'rgba(6,9,18,0.36)');

      // Iconic Huge Curved Expressive Spider-Man Teardrop Lenses!
      const lensRim = id === 'iron-spider' ? '#FACC15' : id === 'miles-morales' ? '#DC2626' : INK;
      const lensFill = id === 'iron-spider' ? '#BAE6FD' : '#FFFFFF';
      const lensShade = id === 'iron-spider' ? '#38BDF8' : '#CBD5E1';
      // Left swept teardrop lens
      ovalPx(-9.8, hy + 5.2, 8, 7.6, lensRim);
      px(-10.2, hy + 4.2, 4.2, 3.8, lensRim);
      ovalPx(-8.6, hy + 6.3, 5.6, 5.4, lensFill);
      px(-9.1, hy + 5.3, 2.5, 2.4, lensFill);
      px(-8, hy + 10.4, 4.2, 1.3, lensShade);
      px(-7.4, hy + 6.6, 2.2, 1.8, '#E0F2FE');
      // Right swept teardrop lens (expressive heroic squint!)
      ovalPx(1.8, hy + 5.5, 8, 7.2, lensRim);
      px(6, hy + 4.2, 4.2, 3.8, lensRim);
      ovalPx(3, hy + 6.6, 5.6, 5, lensFill);
      px(6.6, hy + 5.3, 2.5, 2.4, lensFill);
      px(3.6, hy + 10.4, 4.2, 1.3, lensShade);
      px(4.2, hy + 6.8, 2.2, 1.6, '#E0F2FE');
      break;
    }

    case 'cap_helm': {
      baseHead(skin, undefined, { showEars: true, squareJaw: true });
      // Rounded blue tactical Avengers cowl + side cheek-guards + brown leather strap
      ovalPx(hx - 0.5, hy - 0.6, hw + 1, 13, pri.base);
      ovalPx(hx + 2.5, hy, hw - 6, 4, pri.light);
      px(hx + 4, hy + 0.5, 5, 1.6, '#FFFFFF');
      px(hx, hy + 9, 3.4, 9.5, pri.dark);
      px(hx + hw - 3.4, hy + 9, 3.4, 9.5, pri.dark);
      // Exposed heroic lower face
      ovalPx(-6.8, hy + 11.2, 13.6, 9.2, skin.base);
      px(-4.5, hy + 18.8, 9, 1.6, '#78350F'); // Chin strap
      px(hx + 2.4, hy + 15.5, 1.8, 4.2, '#78350F');
      px(hx + hw - 4.2, hy + 15.5, 1.8, 4.2, '#78350F');
      // Sculpted sweeping curved White Helmet Wings!
      linePx(hx, hy + 6, hx - 5.5, hy + 1.5, 2.8, '#FFFFFF', INK);
      linePx(hx, hy + 7.5, hx - 4.2, hy + 5, 2.2, '#E2E8F0', INK);
      linePx(hx + hw, hy + 6, hx + hw + 5.5, hy + 1.5, 2.8, '#FFFFFF', INK);
      linePx(hx + hw, hy + 7.5, hx + hw + 4.2, hy + 5, 2.2, '#E2E8F0', INK);
      // Crisp Bold White "A" on Forehead
      px(-2.4, hy + 1.8, 4.8, 5.8, '#FFFFFF');
      px(-1, hy + 3.6, 2, 1.6, pri.base);
      px(-1, hy + 6.4, 2, 1.3, pri.base);
      eyes('#2563EB', 9.2, 4, 2.4);
      humanNoseMouth(skin);
      break;
    }

    case 'panther_mask': {
      baseHead(pri, '#C084FC', { showEars: false });
      const vPulse = Math.sin(t * 7) > 0 ? '#E9D5FF' : '#C084FC';
      // Sleek Triangular Sculpted Vibranium Cat Ears (stepped triangle, NOT boxes!)
      for (let step = 0; step < 5; step++) {
        const ew = 5.4 - step * 0.9;
        px(-9.8 + step * 0.3, hy - 1 - step * 1.2, ew, 1.8, INK);
        px(-9 + step * 0.35, hy - 1 - step * 1.2, Math.max(1.4, ew - 1.8), 1.4, step >= 3 ? '#CBD5E1' : pri.light);
        px(4.4 + step * 0.6, hy - 1 - step * 1.2, ew, 1.8, INK);
        px(5.2 + step * 0.55, hy - 1 - step * 1.2, Math.max(1.4, ew - 1.8), 1.4, step >= 3 ? '#CBD5E1' : pri.light);
      }
      // Wakandan silver & glowing violet tribal helmet etchings
      px(-4.5, hy + 3.2, 9, 1.4, '#E2E8F0');
      linePx(-7.5, hy + 5.5, -2.5, hy + 4, 1.2, '#94A3B8');
      linePx(7.5, hy + 5.5, 2.5, hy + 4, 1.2, '#94A3B8');
      px(-0.9, hy + 4.5, 1.8, 6, '#64748B');
      px(-7.8, hy + 13.5, 3, 1.2, vPulse);
      px(4.8, hy + 13.5, 3, 1.2, vPulse);
      // Fierce Narrow Luminous White/Violet Lenses
      px(-8.4, hy + 8.5, 6.4, 2.8, INK);
      px(2, hy + 8.5, 6.4, 2.8, INK);
      px(-7.8, hy + 9, 5.4, 1.9, '#FFFFFF');
      px(2.4, hy + 9, 5.4, 1.9, '#FFFFFF');
      px(-6.2, hy + 9.4, 2.8, 1, vPulse);
      px(3.4, hy + 9.4, 2.8, 1, vPulse);
      px(-4, hy + 16.5, 8, 1.4, '#A855F7');
      px(-2, hy + 16.5, 4, 0.9, vPulse);
      break;
    }

    case 'wolverine_mask': {
      baseHead(skin, undefined, { showEars: false, squareJaw: true });
      // Rounded Yellow Cowl
      ovalPx(hx, hy - 0.5, hw, 13, pri.base);
      ovalPx(hx + 3, hy, hw - 6, 3.5, pri.spec);
      // Dramatic Sweeping CURVED Black Mask Fins (flaring diagonally up & outward!)
      linePx(-6, hy + 8, -16.5, hy - 6, 4.8, INK);
      linePx(-7.5, hy + 10, -15, hy - 3, 3.5, '#1E293B');
      linePx(-8, hy + 6, -15.5, hy - 5, 1.4, '#38BDF8');
      linePx(6, hy + 8, 16.5, hy - 6, 4.8, INK);
      linePx(7.5, hy + 10, 15, hy - 3, 3.5, '#1E293B');
      linePx(8, hy + 6, 15.5, hy - 5, 1.4, '#38BDF8');
      // Pure White Feral Lenses inside black fins
      px(-8.2, hy + 7.8, 5.4, 2.4, '#FFFFFF');
      px(2.8, hy + 7.8, 5.4, 2.4, '#FFFFFF');
      // Rugged exposed bearded lower jaw + snarling teeth!
      ovalPx(-7, hy + 11.8, 14, 9, skin.base);
      px(-6, hy + 13.5, 12, 6, skin.dark);
      px(-5.4, hy + 15, 10.8, 3.2, INK);
      px(-4.4, hy + 15.5, 8.8, 2.2, '#FFFFFF');
      px(-4.4, hy + 16.5, 8.8, 0.8, '#CBD5E1');
      break;
    }

    case 'doom_hood': {
      // Sculpted Pointed Latverian Emerald Hood (arching gracefully to a peak, NOT a square box!)
      ovalPx(hx - 3.5, hy - 4, hw + 7, hh + 5.5, INK);
      // Pointed peak of the hood
      px(-5, hy - 6.5, 10, 4, INK);
      px(-3, hy - 8, 6, 3, INK);
      ovalPx(hx - 2.5, hy - 3, hw + 5, hh + 3.5, pri.base);
      px(-4, hy - 5.5, 8, 4, pri.base);
      px(-2, hy - 6.8, 4, 2.5, pri.light);
      ovalPx(hx, hy - 2.5, hw - 4, 4, pri.light);
      // Draping hood fold highlights
      px(hx - 2, hy + 3, 2, hh - 4, pri.light);
      px(hx + hw + 0.5, hy + 3, 2, hh - 4, pri.dark);
      // Deep Pitch-Black Shadow Recess inside hood
      ovalPx(hx + 2, hy + 1.8, hw - 4, hh - 2.5, INK);
      // Sculpted Riveted Titanium-Steel Iron Mask (tapered jaw, metallic nose crest!)
      ovalPx(hx + 3.2, hy + 3, hw - 6.4, hh - 5.2, '#94A3B8');
      px(hx + 4, hy + 3.8, 4, hh - 7.5, '#E2E8F0');
      px(hx + 4.5, hy + 4.5, 1.8, 5, '#FFFFFF');
      px(-0.8, hy + 5.8, 1.6, 7.2, '#F8FAFC'); // Sharp steel nose ridge
      px(hx + hw - 6.8, hy + 4, 3.2, hh - 7.5, '#475569');
      // Iconic Iron Mask Cheek Rivets
      px(-6.2, hy + 11.8, 1.3, 1.3, '#F8FAFC');
      px(5, hy + 11.8, 1.3, 1.3, '#F8FAFC');
      // Menacing Deep-Set Glowing Eyes with Emerald Arcane Glow
      px(-6.4, hy + 7.4, 5, 3.2, 'rgba(74,222,128,0.42)');
      px(1.4, hy + 7.4, 5, 3.2, 'rgba(74,222,128,0.42)');
      px(-6, hy + 8, 4.4, 2.4, INK);
      px(1.6, hy + 8, 4.4, 2.4, INK);
      px(-5, hy + 8.5, 2.6, 1.4, '#4ADE80');
      px(2.4, hy + 8.5, 2.6, 1.4, '#4ADE80');
      px(-4.4, hy + 8.5, 1.1, 0.9, '#FFFFFF');
      px(2.9, hy + 8.5, 1.1, 0.9, '#FFFFFF');
      // Armored Vertical Steel Mouth Grille
      rpx(-4.8, hy + 14.2, 9.6, 4.2, INK);
      for (let gx = -3.8; gx <= 3.6; gx += 1.9) {
        px(gx, hy + 14.8, 1, 3, '#CBD5E1');
      }
      break;
    }

    case 'thor_helm': {
      const isStormbreaker = id === 'thor-stormbreaker';
      baseHead(skin, '#7DD3FC', { squareJaw: true });
      if (isStormbreaker) {
        // Infinity War / Endgame King Thor: windswept battle hair, thick Asgardian beard & BLAZING LIGHTNING EYES!
        ovalPx(hx - 2, hy - 3.5, hw + 4, 9.5, INK);
        ovalPx(hx - 1.2, hy - 2.6, hw + 2.4, 8, hair.base);
        px(-6, hy - 4.5, 5, 3, hair.light);
        px(0, hy - 5, 6, 3.2, hair.base);
        px(hx - 1.5, hy + 4, 3.2, 11, hair.base);
        px(hx + hw - 1.7, hy + 4, 3.2, 11, hair.base);
        // Sculpted full warrior beard
        ovalPx(-7.5, hy + 13.5, 15, 8.2, hair.dark);
        ovalPx(-5.8, hy + 14.5, 11.6, 6.2, hair.base);
        px(-3, hy + 15.5, 6, 1.8, hair.light);
        // Blazing Electric Cyan Lightning Eyes + live forehead sparks!
        px(-8, hy + 7.6, 6.2, 3.8, 'rgba(56,189,248,0.65)');
        px(1.8, hy + 7.6, 6.2, 3.8, 'rgba(56,189,248,0.65)');
        px(-7, hy + 8.5, 4.4, 2.2, '#38BDF8');
        px(2.6, hy + 8.5, 4.4, 2.2, '#38BDF8');
        px(-6, hy + 8.8, 2.4, 1.4, '#FFFFFF');
        px(3.6, hy + 8.8, 2.4, 1.4, '#FFFFFF');
        if (Math.sin(t * 14) > 0) {
          linePx(-6, hy + 8, -11, hy + 4, 1.1, '#E0F2FE');
          linePx(6, hy + 8, 11, hy + 5, 1.1, '#7DD3FC');
        }
      } else {
        // Classic Mythic Thor: flowing golden locks, gleaming winged silver Asgardian helmet & beard!
        flowingHair(hair, { crownRise: 1, bangs: false });
        // Sculpted Golden Beard
        ovalPx(-6.8, hy + 14.2, 13.6, 7.2, hair.dark);
        ovalPx(-5, hy + 15, 10, 5, hair.base);
        px(-2.5, hy + 16, 5, 1.5, hair.light);
        // Rounded Silver Asgardian Dome Helmet + Gold Band + Nose Guard
        ovalPx(hx - 0.8, hy - 3, hw + 1.6, 10.5, INK);
        ovalPx(hx, hy - 2.2, hw, 9, '#CBD5E1');
        ovalPx(hx + 2.5, hy - 2, hw - 6, 3.4, '#FFFFFF');
        px(hx + 0.5, hy + 4.4, hw - 1, 1.8, '#EAB308');
        px(-1.4, hy + 4.6, 2.8, 5.2, '#94A3B8');
        px(-0.8, hy + 4.8, 1, 4.2, '#FFFFFF');
        // Sweeping Multi-Feather Curved Silver Wings (diagonal feathered plumes!)
        linePx(hx, hy + 2.5, hx - 7.5, hy - 7.5, 3.6, '#E2E8F0', INK);
        linePx(hx - 1, hy + 4.5, hx - 6.5, hy - 2, 2.8, '#FFFFFF', INK);
        px(hx - 2.5, hy + 2, 3, 2.5, '#FACC15');
        linePx(hx + hw, hy + 2.5, hx + hw + 7.5, hy - 7.5, 3.6, '#E2E8F0', INK);
        linePx(hx + hw + 1, hy + 4.5, hx + hw + 6.5, hy - 2, 2.8, '#FFFFFF', INK);
        px(hx + hw - 0.5, hy + 2, 3, 2.5, '#FACC15');
        eyes(eyeColor, 9, 4.4, 2.5);
      }
      break;
    }

    case 'loki_horns': {
      baseHead(skin);
      // Sweeping Raven Hair framing Loki's face
      flowingHair(hair, { crownRise: 1.5, bangs: false });
      // Ornate Curved Golden Crown Band + Emerald Gem
      ovalPx(hx, hy - 0.8, hw, 6.2, INK);
      ovalPx(hx + 0.6, hy, hw - 1.2, 4.8, '#EAB308');
      px(hx + 2.5, hy + 0.5, hw - 6, 1.8, '#FEF08A');
      px(-1.5, hy + 1.2, 3, 3, '#10B981');
      // Towering Truly CURVED Swept Golden Asgardian Horns!
      linePx(-7.5, hy + 1, -11.5, hy - 6.5, 3.4, '#EAB308', INK);
      linePx(-11.5, hy - 6.5, -8.5, hy - 15.5, 2.8, '#FACC15', INK);
      linePx(-10.8, hy - 6.5, -8.3, hy - 14.5, 1.1, '#FEF08A');
      linePx(7.5, hy + 1, 11.5, hy - 6.5, 3.4, '#EAB308', INK);
      linePx(11.5, hy - 6.5, 8.5, hy - 15.5, 2.8, '#FACC15', INK);
      linePx(10.8, hy - 6.5, 8.3, hy - 14.5, 1.1, '#FEF08A');
      eyes(eyeColor, 9.2, 4.2, 2.5);
      humanNoseMouth(skin);
      break;
    }

    case 'thanos_helm': {
      // Unmistakable Massive Purple Mad Titan Head + Ornate Curved Golden War Helmet + Iconic Ribbed Chin!
      baseHead(skin, '#C084FC', { showEars: false, squareJaw: true });
      // Heavy sculpted purple brow & cheek folds
      px(-8, hy + 6.5, 16, 2.2, skin.dark);
      // Ornate Curved Golden Titan War Helmet
      ovalPx(hx - 1.5, hy - 3.6, hw + 3, 10.5, INK);
      ovalPx(hx - 0.5, hy - 2.6, hw + 1, 8.6, '#EAB308');
      ovalPx(hx + 2.5, hy - 2.2, hw - 6, 3.2, '#FEF08A');
      px(hx + 4, hy - 2, 5, 1.4, '#FFFFFF');
      // Central Golden Crest & Nose Bridge Guard
      px(-2.6, hy - 5.5, 5.2, 4.5, INK);
      px(-1.8, hy - 4.6, 3.6, 3.6, '#FACC15');
      px(-1.8, hy + 4, 3.6, 6.2, '#CA8A04');
      px(-0.8, hy + 4.4, 1.4, 4.8, '#FEF08A');
      // Sculpted Cheek Armor Flanges framing his purple face
      px(hx - 0.5, hy + 5.5, 3.6, 8.5, '#CA8A04');
      px(hx + hw - 3.1, hy + 5.5, 3.6, 8.5, '#CA8A04');
      px(hx + 0.3, hy + 6.5, 1.4, 6, '#FEF08A');
      eyes('#FDE047', 9, 4.8, 2.6);
      // Fierce Gritted Mouth + Iconic Thanos Vertical Ribbed Titan Chin!
      px(-5.5, hy + 13.8, 11, 1.4, INK);
      ovalPx(-7.8, hy + 15, 15.6, 6.8, skin.dark);
      for (let gx = -5; gx <= 5; gx += 2) {
        px(gx, hy + 15.6, 1, 5.4, INK);
      }
      break;
    }

    case 'venom_head':
    case 'carnage_head': {
      baseHead(pri, style === 'venom_head' ? '#38BDF8' : '#FCA5A5', { showEars: false });
      // Wet glossy symbiote forehead reflection
      ovalPx(-6.5, hy + 1.2, 6, 2.2, style === 'venom_head' ? '#38BDF8' : '#F87171');
      // Monstrous Sweeping Curved Jagged White Symbiote Eyes!
      linePx(-3, hy + 9.2, -10.5, hy + 2.5, 3.4, '#FFFFFF');
      ovalPx(-9.2, hy + 4.2, 6.8, 5.4, '#FFFFFF');
      linePx(3, hy + 9.2, 10.5, hy + 2.5, 3.4, '#FFFFFF');
      ovalPx(2.4, hy + 4.2, 6.8, 5.4, '#FFFFFF');
      // Massive Gaping Fang-Lined Maw + Animated Whipping Tongue!
      ovalPx(-8.6, hy + 10.8, 17.2, 8.6, INK);
      for (let tx = -6.8; tx <= 5.6; tx += 2.3) {
        px(tx, hy + 11.2, 1.4, 3.1, '#FFFFFF');
        px(tx + 0.9, hy + 16.4, 1.4, 2.6, '#FFFFFF');
      }
      if (style === 'venom_head') {
        const flick = Math.round(Math.sin(t * 9) * 1.8);
        linePx(0, hy + 14.5, flick * 1.4, hy + 24, 3.4, '#EC4899', INK);
        linePx(0, hy + 15, flick * 1.3, hy + 22.5, 1.3, '#FBCFE8');
      }
      break;
    }

    case 'hulk_head': {
      baseHead(skin, undefined, { squareJaw: true });
      // Wild Shaggy Jagged Black Hair Bangs
      ovalPx(hx - 2, hy - 3.6, hw + 4, 8, INK);
      ovalPx(hx - 1.2, hy - 2.8, hw + 2.4, 6.4, hair.base);
      px(hx + 2, hy - 2.2, 6, 2, hair.light);
      px(-8.5, hy + 2.8, 3.8, 3.4, hair.base);
      px(-2.5, hy + 2.5, 4.5, 2.6, hair.base);
      px(4.2, hy + 2.8, 3.8, 3.4, hair.base);
      // Heavy Jutting Gamma Brow Ridge + Roaring Bared Teeth!
      rpx(-9.5, hy + 5.8, 19, 3, skin.dark);
      px(-8, hy + 5.8, 16, 1.2, skin.light);
      eyes(eyeColor, 9, 4.5, 2.5);
      rpx(-7.2, hy + 14.2, 14.4, 4.8, INK);
      px(-6.2, hy + 15, 12.4, 3, '#FFFFFF');
      px(-6.2, hy + 16.4, 12.4, 0.9, '#CBD5E1');
      break;
    }

    case 'deadpool_mask': {
      baseHead(pri, '#7DD3FC', { showEars: false });
      px(-0.4, hy + 1.5, 0.9, hh - 4.5, 'rgba(6,9,18,0.28)');
      // Sculpted Curved Black Teardrop Eye Patches + Expressive Asymmetrical White Lenses!
      ovalPx(-9.2, hy + 5.2, 7.2, 8.8, INK);
      ovalPx(2, hy + 5.2, 7.2, 8.8, INK);
      ovalPx(-8, hy + 7.6, 4.8, 3.2, '#FFFFFF'); // Wide eye
      px(-7.2, hy + 8.1, 1.8, 1.2, '#E0F2FE');
      px(3, hy + 8.8, 5, 2, '#FFFFFF'); // Cocky squinting eye
      // Iconic top hood cloth peak
      linePx(1, hy - 0.5, 5.5, hy - 3.2, 2.5, pri.dark, INK);
      break;
    }

    case 'magneto_helm': {
      baseHead(skin);
      // Smooth Rounded Crimson Dome Helmet + Arched Cheek-Guards!
      ovalPx(hx - 2, hy - 3.2, hw + 4, 11.5, INK);
      ovalPx(hx - 1.2, hy - 2.4, hw + 2.4, 9.8, pri.base);
      ovalPx(hx + 1.5, hy - 2, hw - 5, 3.4, pri.light);
      // Curved side face-framing flanges
      px(hx - 1, hy + 7, 4.6, 12.5, pri.dark);
      px(hx + hw - 3.6, hy + 7, 4.6, 12.5, pri.dark);
      px(hx + 0.5, hy + 8, 1.5, 10, pri.light);
      // Iconic violet brow crest V
      px(-3.2, hy + 3.5, 6.4, 4.5, sec.base);
      px(-1.6, hy + 7, 3.2, 2.4, sec.base);
      eyes(eyeColor, 9.2, 4.2, 2.5);
      humanNoseMouth(skin);
      break;
    }

    case 'galactus_helm': {
      baseHead(skin, '#E879F9', { showEars: false, squareJaw: true });
      // Monumental Sculpted Cosmic Helmet + Twin Curved Vertical Tuning-Fork Towers!
      ovalPx(hx - 1.5, hy - 4, hw + 3, 10.5, INK);
      ovalPx(hx - 0.6, hy - 3.2, hw + 1.2, 9, pri.base);
      // Sweeping iconic Galactus tuning-fork side horns!
      linePx(hx - 1, hy + 4, hx - 7, hy - 2, 4, pri.base, INK);
      px(hx - 9.2, hy - 15, 5.5, 15, INK);
      px(hx - 8.2, hy - 14, 3.5, 13, pri.light);
      px(hx - 7.5, hy - 13, 1.5, 10, pri.spec);
      linePx(hx + hw + 1, hy + 4, hx + hw + 7, hy - 2, 4, pri.base, INK);
      px(hx + hw + 3.7, hy - 15, 5.5, 15, INK);
      px(hx + hw + 4.7, hy - 14, 3.5, 13, pri.light);
      // Center Cosmic Crest & Chin-Guard
      px(-2.6, hy - 10, 5.2, 7.5, acc.base);
      px(-1.4, hy - 9, 2.8, 5, '#FFFFFF');
      px(hx + 0.5, hy + 12, 3.5, 7, pri.dark);
      px(hx + hw - 4, hy + 12, 3.5, 7, pri.dark);
      eyes(eyeColor, 9, 4.6, 2.6);
      px(-4, hy + 15.8, 8, 1.4, INK);
      break;
    }

    case 'strange_hair': {
      baseHead(skin);
      // Sculpted Swept-Back Raven Hair with Iconic Widow's Peak & Gleaming SILVER-WHITE TEMPLES!
      ovalPx(hx - 1.5, hy - 3.5, hw + 3, 9, INK);
      ovalPx(hx - 0.8, hy - 2.8, hw + 1.6, 7.5, hair.base);
      px(hx + 2, hy - 2.2, hw - 6, 2.2, hair.light);
      px(-2, hy + 3, 4, 2.2, hair.base); // Widow's peak
      // Unmistakable Bright Silver-White Sorcerer Temples!
      px(hx - 1.8, hy + 2.8, 4.2, 8.2, '#F1F5F9');
      px(hx - 1, hy + 3.5, 2, 6, '#FFFFFF');
      px(hx + hw - 2.4, hy + 2.8, 4.2, 8.2, '#E2E8F0');
      eyes('#1D4ED8', 9.2, 4.2, 2.5);
      // Iconic Sharp Van Dyke Mustache & Pointed Sorcerer Goatee!
      px(-4.5, hy + 14.8, 9, 1.8, hair.base);
      px(-3.2, hy + 17.2, 6.4, 2.5, hair.base);
      px(-1.8, hy + 19.4, 3.6, 2, hair.base);
      px(-2.2, hy + 16.4, 4.4, 1, skin.base);
      break;
    }

    case 'scarlet_tiara': {
      baseHead(skin);
      flowingHair(hair, { crownRise: 2.5, bangs: false });
      // Iconic Sculpted Crimson Scarlet Witch W-Tiara!
      px(-8.5, hy + 2.4, 17, 3.5, INK);
      px(-7.8, hy + 2.8, 15.6, 2.6, '#DC2626');
      linePx(-6.5, hy + 3, -4.5, hy - 4.5, 2.6, '#EF4444', INK);
      linePx(6.5, hy + 3, 4.5, hy - 4.5, 2.6, '#EF4444', INK);
      px(-2, hy + 3.5, 4, 4.2, '#DC2626');
      px(-1, hy + 4.5, 2, 2, '#FCA5A5');
      eyes(eyeColor, 9.2, 4.2, 2.5);
      humanNoseMouth(skin, '#BE123C');
      break;
    }

    case 'mysterio_dome': {
      // Smooth Circular Glass Fishbowl Dome (true pixel circle!) with Live Swirling Emerald Smoke!
      ovalPx(hx - 2.5, hy - 3.5, hw + 5, hh + 4, INK);
      ovalPx(hx - 1.5, hy - 2.5, hw + 3, hh + 2, '#BAE6FD');
      ovalPx(hx + 1, hy, hw - 2, hh - 3, '#E0F2FE');
      const sw = Math.round(Math.sin(t * 4) * 3);
      ovalPx(-7 + sw, hy + 5.5, 10, 3.6, '#34D399');
      ovalPx(-3 - sw, hy + 10.5, 11, 3.6, '#38BDF8');
      ovalPx(-5 + sw, hy + 14.5, 8, 2.8, '#A7F3D0');
      // Curved Glass Specular Reflection Arc!
      px(hx + 2.2, hy + 1.2, 3.5, 4.5, '#FFFFFF');
      px(hx + 1.5, hy + 6.5, 2, 3, '#FFFFFF');
      break;
    }

    case 'skull_flame': {
      // Multi-Frame Blazing Hellfire Flames + Tapered Anatomical Ivory Skull!
      const f1 = Math.round(Math.sin(t * 14) * 2);
      const f2 = Math.round(Math.cos(t * 12) * 2);
      ovalPx(-13, hy - 11 + f1, 26, 16, '#EA580C');
      ovalPx(-10, hy - 15 - f2, 20, 13, '#FACC15');
      ovalPx(-6, hy - 19 + f1, 12, 9, '#FEF08A');
      px(-2.2, hy - 22 - f2, 4.4, 5.5, '#FFFFFF');
      // Tapered Ivory Skull (rounded dome + narrower skeletal jaw!)
      ovalPx(hx + 1.5, hy + 0.5, hw - 3, 14, INK);
      rpx(-6, hy + 12, 12, 8, INK);
      ovalPx(hx + 2.5, hy + 1.5, hw - 5, 12.2, '#F8FAFC');
      rpx(-5, hy + 12.5, 10, 6.8, '#E2E8F0');
      px(hx + 4.5, hy + 2.2, hw - 9, 3, '#FFFFFF');
      // Deep Blazing Eye Sockets & Nasal Cavity
      ovalPx(-7, hy + 6.8, 5.2, 4.8, INK);
      ovalPx(1.8, hy + 6.8, 5.2, 4.8, INK);
      px(-5.6, hy + 8.2, 2.6, 2.4, '#F97316');
      px(3.2, hy + 8.2, 2.6, 2.4, '#F97316');
      px(-5, hy + 8.7, 1.2, 1.2, '#FEF08A');
      px(3.8, hy + 8.7, 1.2, 1.2, '#FEF08A');
      px(-1, hy + 12, 2, 2.2, INK);
      // Bared Skeletal Teeth
      px(-4.5, hy + 15.2, 9, 3.6, INK);
      for (let tx = -3.8; tx <= 3.2; tx += 1.9) {
        px(tx, hy + 15.5, 1.1, 2.8, '#F8FAFC');
      }
      break;
    }

    case 'ultron_head': {
      baseHead(pri, '#FCA5A5', { showEars: false });
      // Metallic silver brow plates & iconic glowing crimson jack-o-lantern eyes + snarling mouth!
      ovalPx(hx + 2.5, hy + 1, hw - 5, 4.5, '#E2E8F0');
      px(-8.5, hy + 7, 6.8, 3.4, INK);
      px(1.7, hy + 7, 6.8, 3.4, INK);
      px(-7.6, hy + 7.7, 5, 2, '#EF4444');
      px(2.6, hy + 7.7, 5, 2, '#EF4444');
      px(-6.5, hy + 8, 2, 1, '#FEF08A');
      px(3.5, hy + 8, 2, 1, '#FEF08A');
      // Sculpted angular mouth energy vent
      rpx(-6.2, hy + 13, 12.4, 5.2, INK);
      px(-5.2, hy + 14.5, 10.4, 2.2, '#EF4444');
      px(-3, hy + 14.8, 6, 1.1, '#FCA5A5');
      // Curved silver ear-fin antennae
      linePx(hx, hy + 10, hx - 4, hy + 3, 2.6, '#CBD5E1', INK);
      linePx(hx + hw, hy + 10, hx + hw + 4, hy + 3, 2.6, '#CBD5E1', INK);
      break;
    }

    case 'cyclops_visor': {
      baseHead(skin);
      ovalPx(hx, hy - 0.5, hw, 12.5, pri.base);
      // Swept brown hair peeking out top of blue X-Men cowl!
      ovalPx(-7.5, hy - 4.5, 15, 6.2, hair.base);
      px(-5.5, hy - 4, 8, 2.2, hair.light);
      // Iconic Wide Golden Ruby-Quartz Visor with Glowing Crimson Beam Slit!
      rpx(-10.2, hy + 6.2, 20.4, 5.8, INK);
      rpx(-9.2, hy + 7, 18.4, 4.2, '#EAB308');
      px(-8.2, hy + 8, 16.4, 2.2, '#EF4444');
      px(-5.5, hy + 8.3, 7, 1, '#FCA5A5');
      humanNoseMouth(skin);
      break;
    }

    case 'hela_crown': {
      baseHead(skin, '#34D399', { showEars: false });
      // Towering Sweeping 6-Antler Curved Obsidian Asgardian Necro-Crown!
      ovalPx(hx - 1.5, hy - 2.5, hw + 3, 8.5, INK);
      linePx(-7, hy + 1, -18, hy - 11, 3, INK);
      linePx(-5, hy - 1, -13, hy - 18, 2.8, INK);
      linePx(-2, hy - 2, -5.5, hy - 16, 2.6, INK);
      linePx(2, hy - 2, 5.5, hy - 16, 2.6, INK);
      linePx(5, hy - 1, 13, hy - 18, 2.8, INK);
      linePx(7, hy + 1, 18, hy - 11, 3, INK);
      // Emerald magic highlights tracing antlers
      linePx(-5.5, hy - 2, -12, hy - 16, 1, '#10B981');
      linePx(5.5, hy - 2, 12, hy - 16, 1, '#10B981');
      eyes('#34D399', 9.2, 4.5, 2.5);
      humanNoseMouth(skin, '#991B1B');
      break;
    }

    case 'antman_helm': {
      const isWasp = id === 'wasp';
      baseHead(sec, '#7DD3FC', { showEars: false });
      if (isWasp) {
        // Wasp dark bob peeking below helmet
        px(hx - 2, hy + 11, 3, 9, '#111827');
        px(hx + hw - 1, hy + 11, 3, 9, '#111827');
      }
      // Sculpted Bug-Eye Goggle Frame + Glowing Crimson/Golden Lenses
      rpx(-9.2, hy + 6.2, 18.4, 6, INK);
      ovalPx(-8.2, hy + 6.8, 6.4, 4.6, eyeColor);
      ovalPx(1.8, hy + 6.8, 6.4, 4.6, eyeColor);
      px(-7, hy + 7.4, 2.2, 1.8, '#FFFFFF');
      px(3, hy + 7.4, 2.2, 1.8, '#FFFFFF');
      // Silver respirator mouth grill + curved cyber antennae!
      rpx(-5.8, hy + 13.8, 11.6, 5.2, '#475569');
      px(-4.2, hy + 15.2, 8.4, 2.2, '#CBD5E1');
      linePx(-5.5, hy - 0.5, -9, hy - 7, 2, '#CBD5E1', INK);
      linePx(5.5, hy - 0.5, 9, hy - 7, 2, '#CBD5E1', INK);
      break;
    }

    case 'starlord_helm': {
      baseHead(sec, '#FCA5A5', { showEars: false });
      // Swept chestnut brown hair tufting out the top of Star-Lord's Ravager mask!
      ovalPx(-8.5, hy - 5.2, 17, 7, INK);
      ovalPx(-7.8, hy - 4.4, 15.6, 5.6, hair.base);
      px(-5.5, hy - 4, 8, 2.2, hair.light);
      // Iconic Glowing Circular Crimson Tactical Lenses + Silver Segmented Respirator!
      ovalPx(-8.4, hy + 5.8, 6.4, 5.6, INK);
      ovalPx(2, hy + 5.8, 6.4, 5.6, INK);
      ovalPx(-7.6, hy + 6.5, 4.8, 4.2, '#EF4444');
      ovalPx(2.8, hy + 6.5, 4.8, 4.2, '#EF4444');
      px(-6.4, hy + 7.2, 2, 1.6, '#FCA5A5');
      px(4, hy + 7.2, 2, 1.6, '#FCA5A5');
      rpx(-6.2, hy + 13.2, 12.4, 6, '#334155');
      px(-4.5, hy + 14.8, 9, 1.6, '#CBD5E1');
      px(-3.5, hy + 17, 7, 1.2, '#94A3B8');
      break;
    }

    case 'moon_hood': {
      // Sculpted Pointed Pure-White Moon Knight Hood + Deep Pitch-Black Shadow Face + Glowing Crescent Eyes!
      ovalPx(hx - 3.2, hy - 4, hw + 6.4, hh + 5, INK);
      px(-4, hy - 6.5, 8, 4, INK);
      ovalPx(hx - 2.2, hy - 3, hw + 4.4, hh + 3.2, '#F8FAFC');
      px(-3, hy - 5.5, 6, 3.5, '#FFFFFF');
      ovalPx(hx + 2.8, hy + 2.5, hw - 5.6, hh - 3.5, '#060912');
      // Piercing pure-white glowing lunar eyes
      px(-6.2, hy + 9, 4.6, 2.4, '#FFFFFF');
      px(1.6, hy + 9, 4.6, 2.4, '#FFFFFF');
      px(-5, hy + 9.4, 2, 1.4, '#7DD3FC');
      px(2.6, hy + 9.4, 2, 1.4, '#7DD3FC');
      break;
    }

    case 'groot_head': {
      baseHead(skin, undefined, { showEars: false });
      // Sculpted Jagged Tree-Bark Crown Branches + Sprouting Bright Green Leaves!
      px(-9.5, hy - 6.5, 4.2, 7.5, INK);
      px(-8.8, hy - 5.8, 2.8, 6.5, skin.dark);
      px(-3, hy - 9, 6, 9.5, INK);
      px(-2.2, hy - 8.2, 4.4, 8.2, skin.base);
      px(5.3, hy - 6.5, 4.2, 7.5, INK);
      px(6, hy - 5.8, 2.8, 6.5, skin.dark);
      // Vibrant Sprouting Leaves
      ovalPx(-8, hy - 6.5, 4.5, 3.5, '#4ADE80');
      ovalPx(4.5, hy - 5.5, 4.2, 3, '#22C55E');
      px(-1.5, hy - 9.2, 3, 2.2, '#86EFAC');
      // Vertical bark grain grooves
      px(-5.5, hy + 2, 1.1, 14, skin.outline);
      px(4.5, hy + 2.5, 1.1, 13.5, skin.outline);
      // Warm expressive dark Groot eyes with white glint + gentle smile
      ovalPx(-7.2, hy + 8.6, 4.4, 4.4, INK);
      ovalPx(2.8, hy + 8.6, 4.4, 4.4, INK);
      px(-6.2, hy + 9.6, 1.6, 1.6, '#FFFFFF');
      px(3.8, hy + 9.6, 1.6, 1.6, '#FFFFFF');
      px(-3.2, hy + 15.8, 6.4, 1.5, skin.outline);
      break;
    }

    case 'rocket_head': {
      // Sculpted Furry Raccoon Head (wider furry cheeks, pointed triangular ears, white muzzle!)
      baseHead(skin, undefined, { showEars: false });
      // Pointed Triangular Fluffy Raccoon Ears!
      for (let step = 0; step < 5; step++) {
        const ew = 6.2 - step * 1.1;
        px(-10.8 + step * 0.4, hy - 0.5 - step * 1.3, ew, 1.8, INK);
        px(-10 + step * 0.45, hy - 0.5 - step * 1.3, Math.max(1.6, ew - 1.8), 1.4, step >= 2 ? '#F8FAFC' : skin.dark);
        px(4.6 + step * 0.7, hy - 0.5 - step * 1.3, ew, 1.8, INK);
        px(5.4 + step * 0.65, hy - 0.5 - step * 1.3, Math.max(1.6, ew - 1.8), 1.4, step >= 2 ? '#F8FAFC' : skin.dark);
      }
      // Fluffy cheek fur tufts extending horizontally!
      px(hx - 3, hy + 11, 4, 3.2, '#E2E8F0');
      px(hx + hw - 1, hy + 11, 4, 3.2, '#E2E8F0');
      // Unmistakable Dark Raccoon Bandit Eye Mask!
      ovalPx(-9.5, hy + 5.8, 8.2, 6.2, '#1E293B');
      ovalPx(1.3, hy + 5.8, 8.2, 6.2, '#1E293B');
      px(-1.5, hy + 1.5, 3, 5.5, '#F8FAFC'); // White forehead stripe
      eyes('#F59E0B', 8, 4.2, 3);
      // Rounded White Raccoon Snout + Cute Black Nose + Grin!
      ovalPx(-4.8, hy + 12.6, 9.6, 5.6, '#F8FAFC');
      ovalPx(-2.2, hy + 12.5, 4.4, 2.4, INK);
      px(-3.2, hy + 16.4, 6.4, 1.2, INK);
      break;
    }

    case 'rhino_helm': {
      baseHead(pri, undefined, { showEars: false, squareJaw: true });
      // Colossal Curved Ivory Rhino Horn rising from forehead!
      linePx(0, hy + 3, 2, hy - 11.5, 3.8, '#F8FAFC', INK);
      linePx(-0.5, hy + 1, 1.4, hy - 10, 1.4, '#FFFFFF');
      // Recessed Human Face Cutout inside gray Rhino Suit!
      ovalPx(-6.4, hy + 7.5, 12.8, 9.5, skin.base);
      eyes('#1E293B', 9.2, 4, 2.4);
      px(-4, hy + 15.2, 8, 1.5, INK);
      break;
    }

    case 'electro_star': {
      baseHead(skin, '#FEF08A');
      // Iconic 5-Pointed Jagged Yellow Lightning-Star Mask!
      linePx(-6, hy + 6, -13, hy - 5, 3.4, '#FACC15', INK);
      linePx(6, hy + 6, 13, hy - 5, 3.4, '#FACC15', INK);
      linePx(0, hy + 3, 0, hy - 10, 3.6, '#FEF08A', INK);
      linePx(-6, hy + 11, -12, hy + 14, 2.8, '#FACC15', INK);
      linePx(6, hy + 11, 12, hy + 14, 2.8, '#FACC15', INK);
      px(-8.5, hy + 6, 17, 5, '#FACC15');
      eyes('#38BDF8', 8.2, 4.5, 2.6);
      humanNoseMouth(skin);
      break;
    }

    case 'goblin_hood': {
      // Sculpted Emerald Goblin Face + Pointed Swept Purple Hood + Long Green Elf Ears + Maniacal Grin!
      baseHead(skin, '#FACC15', { showEars: false });
      ovalPx(hx - 2, hy - 4.5, hw + 4, 9.5, INK);
      ovalPx(hx - 1.2, hy - 3.6, hw + 2.4, 8, pri.base);
      // Long draped purple hood tail sweeping back!
      linePx(hx + 2, hy - 2, hx - 9.5, hy + 4.5, 4.4, pri.base, INK);
      linePx(hx, hy - 2, hx - 8, hy + 3, 1.5, pri.light);
      // Razor-sharp pointed emerald goblin ears!
      linePx(hx, hy + 9, hx - 5.5, hy + 6, 2.5, skin.base, INK);
      linePx(hx + hw, hy + 9, hx + hw + 5.5, hy + 6, 2.5, skin.base, INK);
      eyes('#FACC15', 8.5, 4.6, 2.8);
      // Maniacal Wide Yellow-Toothed Grin
      ovalPx(-6.8, hy + 14.5, 13.6, 4.2, INK);
      px(-5.5, hy + 15.6, 11, 2, '#FEF08A');
      break;
    }

    case 'skull_red':
    case 'skull_mask': {
      const isTaskmaster = id === 'taskmaster';
      const isCrossbones = id === 'crossbones';
      if (isTaskmaster) {
        // Taskmaster Flowing White Assassin Hood framing his Haunting Ivory Skull!
        ovalPx(hx - 3.2, hy - 4, hw + 6.4, hh + 5, INK);
        ovalPx(hx - 2.2, hy - 3, hw + 4.4, hh + 3.2, '#F8FAFC');
        ovalPx(hx + 2, hy + 1.8, hw - 4, hh - 2.5, INK);
        ovalPx(hx + 3, hy + 2.8, hw - 6, hh - 4.5, '#F8FAFC');
      } else if (isCrossbones) {
        // Crossbones Matte-Black Ballistic Helmet + Stark White Painted Skull Mask!
        baseHead(pri, '#94A3B8', { showEars: false, squareJaw: true });
        ovalPx(-7.5, hy + 4.5, 15, 13.5, '#F8FAFC');
      } else {
        // Red Skull: Tapered Crimson Anatomical Skull Cranium!
        baseHead(skin, '#FCA5A5', { showEars: false });
        ovalPx(-6.2, hy + 1.8, 12.4, 4, skin.light);
      }
      // Deep Dark Eye Sockets + Glowing Pupils + Nasal Cavity + Skeletal Teeth!
      ovalPx(-7.4, hy + 7, 5.2, 4.4, INK);
      ovalPx(2.2, hy + 7, 5.2, 4.4, INK);
      px(-5.6, hy + 8.4, 2.2, 2, eyeColor);
      px(3.4, hy + 8.4, 2.2, 2, eyeColor);
      px(-1, hy + 12, 2, 2.2, INK);
      px(-5, hy + 15.2, 10, 3.8, INK);
      for (let tx = -4; tx <= 3.4; tx += 2) {
        px(tx, hy + 15.6, 1.1, 3, isCrossbones || isTaskmaster ? '#F8FAFC' : skin.light);
      }
      break;
    }

    // ==================== 12 ULTRA-HD MARVEL GOALKEEPER PORTRAITS ====================
    case 'mbaku_mask': {
      baseHead(skin, undefined, { squareJaw: true });
      // Thick Jabari White Gorilla-Fur Collar framing neck & shoulders!
      ovalPx(hx - 3.5, hy + 15.5, hw + 7, 7, INK);
      ovalPx(hx - 2.5, hy + 16.2, hw + 5, 5.4, '#E2E8F0');
      px(hx, hy + 16.5, hw, 2, '#FFFFFF');
      // High-top textured Jabari hair + Iconic White Tribal Brow & Cheek Stripes + Full Beard!
      ovalPx(hx, hy - 2.5, hw, 7, hair.base);
      px(-7.2, hy + 5.8, 14.4, 1.8, '#FFFFFF');
      px(-7.5, hy + 12.2, 3.5, 1.4, '#FFFFFF');
      px(4, hy + 12.2, 3.5, 1.4, '#FFFFFF');
      eyes('#1E1B18', 9, 4.2, 2.5);
      ovalPx(-6, hy + 14, 12, 6.5, hair.base);
      break;
    }

    case 'korg_rock': {
      baseHead(skin, '#E2E8F0', { showEars: false, squareJaw: true });
      ditherPx(hx + 2, hy + 1.5, hw - 4, hh - 4.5, skin.base, skin.dark, 3);
      // Craggy Kronan stone facet chunks + warm glowing yellow eyes!
      px(-8, hy + 2, 7, 5, skin.light);
      px(1, hy + 2.5, 7, 5, skin.dark);
      px(-7, hy + 11.5, 6, 5, skin.dark);
      px(1, hy + 11.5, 7, 5, skin.light);
      eyes('#FDE047', 8.5, 4.2, 2.8);
      px(-5, hy + 15.5, 10, 1.8, INK);
      break;
    }

    case 'wong_head': {
      baseHead(skin);
      // Gleaming shaved cranium highlight + neat mystic goatee!
      ovalPx(-5.5, hy + 1.8, 8, 3, skin.spec);
      eyes('#1E293B', 9.2, 4, 2.5);
      px(-3.6, hy + 15.2, 7.2, 1.6, hair.base);
      ovalPx(-3.5, hy + 16.8, 7, 3.5, hair.base);
      break;
    }

    case 'blob_head': {
      ovalPx(hx - 3.5, hy - 0.5, hw + 7, hh + 3, INK);
      ovalPx(hx - 2.5, hy + 0.5, hw + 5, hh + 1, skin.base);
      ovalPx(hx - 2, hy - 0.5, hw + 4, 7, hair.base);
      eyes('#1E293B', 9.2, 4, 2.4);
      px(-6, hy + 15.5, 12, 2.5, skin.dark);
      break;
    }

    case 'colossus_steel': {
      baseHead(skin, '#E0F2FE', { squareJaw: true });
      // Iconic Flat-Top Jet-Black Hair + Gleaming Horizontal Organic Steel Bands!
      rpx(hx, hy - 4.5, hw, 6.5, INK);
      px(hx + 1, hy - 3.8, hw - 2, 5, '#0F172A');
      px(hx + 2.5, hy - 3, hw - 7, 1.8, '#475569');
      px(hx + 3, hy + 1.5, 5.5, 3, '#FFFFFF');
      for (const ry of [5.5, 10.8, 15.8]) {
        px(hx + 2.2, hy + ry, hw - 4.4, 1.3, ry === 5.5 ? '#FFFFFF' : '#64748B');
      }
      eyes('#FFFFFF', 8.4, 4.5, 2.5);
      break;
    }

    case 'thing_rock': {
      baseHead(skin, '#FDBA74', { showEars: false, squareJaw: true });
      // Heavy Craggy Orange Boulder Brow + Faceted Rock Fissures + Iconic Bright Blue Eyes!
      rpx(hx - 2, hy + 5, hw + 4, 4, skin.dark);
      px(-8.5, hy + 1.5, 7.5, 3.8, skin.light);
      px(-7.5, hy + 1.5, 4, 1.4, skin.spec);
      px(1, hy + 1.5, 7.5, 3.8, skin.light);
      px(-0.8, hy + 1.2, 1.6, 15.5, skin.outline);
      px(-7, hy + 11.5, 5, 1.1, skin.outline);
      px(2, hy + 12.2, 6, 1.1, skin.outline);
      eyes('#38BDF8', 9.2, 4.6, 2.8);
      rpx(-6.5, hy + 15.2, 13, 3.2, INK);
      px(-5.5, hy + 15.8, 11, 1.5, '#FEF3C7');
      break;
    }

    case 'invisible_woman': {
      baseHead(skin, '#7DD3FC');
      flowingHair(hair, { crownRise: 3 });
      eyes('#38BDF8', 9.2, 4, 2.5);
      humanNoseMouth(skin);
      // Translucent Cyan Psionic Force-Field Halo arcs!
      px(hx - 6.2, hy + 4, 1.4, 13, '#7DD3FC');
      px(hx - 7.2, hy + 6.5, 1, 8, '#FFFFFF');
      px(hx + hw + 4.8, hy + 4, 1.4, 13, '#7DD3FC');
      px(hx + hw + 6, hy + 6.5, 1, 8, '#FFFFFF');
      break;
    }

    case 'juggernaut_dome': {
      // Colossal Glossy Curved Crimson Cyttorak Dome Helmet!
      ovalPx(hx - 5.2, hy - 6, hw + 10.4, hh + 8, INK);
      ovalPx(hx - 4.2, hy - 5, hw + 8.4, hh + 6, pri.base);
      ovalPx(hx - 2, hy - 4.4, hw, 4.8, pri.light);
      ovalPx(hx - 1, hy - 3.4, 8, 4.2, pri.spec);
      px(hx + 0.5, hy - 2.8, 4.5, 1.8, '#FFFFFF');
      px(hx + hw + 2.8, hy + 2, 1.2, 13, '#7DD3FC');
      // Deep Recessed Face Slot + Fierce Glowing Eyes
      rpx(-8.2, hy + 6.8, 16.4, 8.2, INK);
      px(-6.5, hy + 8.6, 13, 5, skin.dark);
      eyes('#FEF08A', 9.2, 4.2, 2.5);
      // Heavy Steel Dome Bolts
      ovalPx(-9.5, hy + 15.8, 3.4, 3.4, acc.base);
      px(-9, hy + 16.2, 1.2, 1.2, '#FFFFFF');
      ovalPx(6.2, hy + 15.8, 3.4, 3.4, acc.base);
      px(6.8, hy + 16.2, 1.2, 1.2, '#FFFFFF');
      break;
    }

    case 'heimdall_helm': {
      baseHead(skin, '#FEF08A', { squareJaw: true });
      ovalPx(hx - 2, hy - 3.6, hw + 4, 10.5, INK);
      ovalPx(hx - 1.2, hy - 2.8, hw + 2.4, 9, '#D97706');
      ovalPx(hx + 1.5, hy - 2.4, hw - 4, 3, '#FEF08A');
      // Curved Swept Golden Bifrost Horns!
      linePx(hx, hy + 1, hx - 7, hy - 10, 3.4, '#FACC15', INK);
      linePx(hx - 1, hy, hx - 6.5, hy - 9, 1.2, '#FEF08A');
      linePx(hx + hw, hy + 1, hx + hw + 7, hy - 10, 3.4, '#FACC15', INK);
      linePx(hx + hw + 1, hy, hx + hw + 6.5, hy - 9, 1.2, '#FEF08A');
      px(-1.4, hy + 3.2, 2.8, 7.6, '#CA8A04');
      eyes('#FB923C', 9.2, 4.8, 2.6);
      ovalPx(-5.5, hy + 15, 11, 5.5, hair.base);
      break;
    }

    case 'abomination_head': {
      baseHead(skin, '#BEF264', { showEars: false, squareJaw: true });
      // Reptilian Finned Gill-Ears + Bony Spine Brow Ridge
      linePx(hx, hy + 7, hx - 5.5, hy + 4.5, 3.2, skin.dark, INK);
      linePx(hx, hy + 11, hx - 5, hy + 10.5, 2.6, skin.dark, INK);
      linePx(hx + hw, hy + 7, hx + hw + 5.5, hy + 4.5, 3.2, skin.dark, INK);
      linePx(hx + hw, hy + 11, hx + hw + 5, hy + 10.5, 2.6, skin.dark, INK);
      px(-8, hy + 2.5, 16, 2.8, skin.dark);
      ovalPx(-4.5, hy - 2.8, 9, 4, acc.base);
      eyes('#FEF08A', 8.4, 4.6, 2.6);
      rpx(-6.5, hy + 15, 13, 4, INK);
      px(-5.5, hy + 15.6, 11, 2.4, '#FEF9C3');
      break;
    }

    case 'odin_helm': {
      baseHead(skin, '#FEF08A', { squareJaw: true });
      // Majestic Golden Allfather Winged Crown
      ovalPx(hx - 2, hy - 4.2, hw + 4, 10, INK);
      ovalPx(hx - 1.2, hy - 3.4, hw + 2.4, 8.6, '#EAB308');
      px(hx + 1.5, hy - 3, hw - 4, 2.5, '#FEF08A');
      linePx(hx, hy + 0.5, hx - 7.5, hy - 9, 3.4, '#FEF08A', INK);
      linePx(hx + hw, hy + 0.5, hx + hw + 7.5, hy - 9, 3.4, '#FEF08A', INK);
      // One glowing Allfather blue eye + iconic golden-strapped black eyepatch!
      px(-7.4, hy + 8, 5, 3, '#38BDF8');
      px(-6, hy + 8.6, 2.2, 1.5, '#FFFFFF');
      ovalPx(1.8, hy + 7.4, 6.2, 4.8, INK);
      linePx(2, hy + 7.5, hx + hw, hy + 4, 1.4, '#FACC15');
      // Majestic Sculpted Flowing White Beard!
      ovalPx(-8.5, hy + 14, 17, 10, '#F8FAFC');
      px(-7, hy + 14.5, 14, 2.5, '#FFFFFF');
      ovalPx(-6, hy + 18.5, 12, 5.5, '#CBD5E1');
      break;
    }

    case 'watcher_head': {
      const starPulse = Math.sin(t * 6) > 0 ? '#E0F2FE' : '#7DD3FC';
      // Colossal Luminous Domed Cosmic Cranium + Pure Starlight Eyes!
      ovalPx(hx - 3.8, hy - 7, hw + 7.6, hh + 8.2, INK);
      ovalPx(hx - 2.8, hy - 6, hw + 5.6, hh + 6.2, skin.base);
      ovalPx(hx, hy - 5.2, hw - 3, 5, skin.spec);
      px(hx + 3, hy - 4.6, 6, 2, '#FFFFFF');
      ovalPx(-8.2, hy + 7.6, 6.4, 4.4, '#FFFFFF');
      ovalPx(1.8, hy + 7.6, 6.4, 4.4, '#FFFFFF');
      px(-6.4, hy + 8.8, 3.2, 2.2, starPulse);
      px(3.2, hy + 8.8, 3.2, 2.2, starPulse);
      break;
    }

    default: {
      if (style === 'silver_head') {
        // Silver Surfer: Mirror-Chrome Rounded Cranium + Liquid-Metal Sky Reflections + Pure White Eyes!
        baseHead(skin, '#FFFFFF', { showEars: false });
        ovalPx(-6.5, hy + 1.5, 8, 4, '#FFFFFF');
        px(-3.5, hy + 2.5, 3, 2, '#7DD3FC');
        px(hx + hw - 5, hy + 4, 2.2, 11, '#64748B');
        ovalPx(-7.5, hy + 8.2, 5.2, 3, '#FFFFFF');
        ovalPx(2.3, hy + 8.2, 5.2, 3, '#FFFFFF');
        px(-2.5, hy + 15.8, 5, 1.2, '#64748B');
      } else if (style === 'daredevil_mask') {
        // Daredevil: Sleek Rounded Crimson Devil Cowl + Curved Devil Horns + Exposed Stubbled Jaw!
        baseHead(skin);
        ovalPx(hx - 0.5, hy - 0.8, hw + 1, 13.5, pri.base);
        ovalPx(hx + 2.5, hy, hw - 6, 3.5, pri.light);
        // Sculpted Curved Red Devil Horns
        linePx(-6, hy + 0.5, -8.5, hy - 5.5, 2.4, '#EF4444', INK);
        linePx(6, hy + 0.5, 8.5, hy - 5.5, 2.4, '#EF4444', INK);
        // Exposed heroic lower jaw
        ovalPx(-6.8, hy + 11.8, 13.6, 8.8, skin.base);
        px(-7.4, hy + 8.2, 5.4, 2.6, INK);
        px(2, hy + 8.2, 5.4, 2.6, INK);
        px(-6.8, hy + 8.6, 4.2, 1.8, '#EF4444');
        px(2.6, hy + 8.6, 4.2, 1.8, '#EF4444');
        humanNoseMouth(skin);
      } else if (style === 'iron_fist_mask') {
        // Iron Fist: Iconic Yellow Martial-Arts Headband Mask with White Eye Slits & Exposed Jaw!
        baseHead(skin);
        ovalPx(hx - 0.5, hy - 0.6, hw + 1, 13, '#FACC15');
        ovalPx(hx + 2, hy, hw - 5, 3.4, '#FEF08A');
        px(-8.4, hy + 8, 6.2, 2.8, INK);
        px(2.2, hy + 8, 6.2, 2.8, INK);
        px(-7.6, hy + 8.5, 4.8, 1.9, '#FFFFFF');
        px(2.8, hy + 8.5, 4.8, 1.9, '#FFFFFF');
        ovalPx(-6.5, hy + 12.2, 13, 8.4, skin.base);
        humanNoseMouth(skin);
      } else if (style === 'vision_head') {
        // Vision: Rounded Crimson Synthezoid Cranium + Green Geometric Cheek Lines + Glowing Mind Stone!
        baseHead(skin, '#FEF08A', { showEars: false });
        // Green synthezoid ear-caps & geometric temple stripes
        px(hx - 0.8, hy + 7.5, 2.6, 6.5, '#15803D');
        px(hx + hw - 1.8, hy + 7.5, 2.6, 6.5, '#15803D');
        linePx(-6, hy + 13, -3.5, hy + 18, 1.2, '#15803D');
        linePx(6, hy + 13, 3.5, hy + 18, 1.2, '#15803D');
        // Glowing Yellow Mind Stone Diamond on Forehead!
        ovalPx(-2.6, hy + 2, 5.2, 5.2, '#F59E0B');
        px(-1.6, hy + 3, 3.2, 3.2, '#FEF08A');
        px(-0.8, hy + 3.6, 1.6, 1.6, '#FFFFFF');
        eyes(eyeColor, 9.2, 4.4, 2.5);
        humanNoseMouth(skin);
      } else if (style === 'kang_helm') {
        // Kang the Conqueror: Sculpted Rounded Purple Helmet + Glowing Blue Face Shield with Vertical Lines!
        baseHead(pri, '#7DD3FC', { showEars: false });
        ovalPx(hx + 2, hy + 0.5, hw - 4, 4, pri.light);
        ovalPx(-7.6, hy + 4.4, 15.2, 14.2, '#38BDF8');
        ovalPx(-6.6, hy + 5.2, 13.2, 12.5, '#0284C7');
        // Iconic Kang vertical facial visor lines!
        px(-4.2, hy + 5.6, 1.1, 11.8, '#0C4A6E');
        px(3.1, hy + 5.6, 1.1, 11.8, '#0C4A6E');
        px(-6.8, hy + 8.6, 4.8, 2.4, '#FFFFFF');
        px(2, hy + 8.6, 4.8, 2.4, '#FFFFFF');
        px(-3.2, hy + 15.6, 6.4, 1.2, '#0C4A6E');
      } else if (style === 'falcon_goggles') {
        // Falcon (Sam Wilson): Crisp Dark Fade Haircut + Iconic Crimson Wrap-Around Flight Goggles + Goatee!
        baseHead(skin);
        ovalPx(hx + 0.5, hy - 2.2, hw - 1, 7.2, hair.base);
        // Iconic Crimson Tactical Flight Goggles with metallic silver bridge!
        rpx(-9.5, hy + 6.6, 19, 5.8, INK);
        ovalPx(-8.6, hy + 7.3, 7, 4.4, '#EF4444');
        ovalPx(1.6, hy + 7.3, 7, 4.4, '#EF4444');
        px(-1.6, hy + 8.4, 3.2, 2, '#CBD5E1');
        px(-7.2, hy + 8, 2.4, 1.4, '#FCA5A5');
        px(3, hy + 8, 2.4, 1.4, '#FCA5A5');
        // Neat goatee
        px(-3.6, hy + 15.2, 7.2, 1.5, hair.base);
        px(-2.4, hy + 17.5, 4.8, 2.2, hair.base);
      } else if (style === 'vulture_visor') {
        // Vulture (Adrian Toomes): Menacing Sculpted Metallic Flight Helmet + Glowing Bright Green Eyes + Shearling Collar!
        baseHead(sec, '#4ADE80', { showEars: false });
        // Fluffy cream aviator jacket fur collar beneath helmet!
        ovalPx(hx - 3, hy + 16.5, hw + 6, 5.5, '#E2E8F0');
        px(hx - 1, hy + 17, hw + 2, 2, '#FFFFFF');
        // Glowing menacing emerald flight-goggle lenses + beak-shaped respirator!
        ovalPx(-8.6, hy + 6.5, 7, 5.4, INK);
        ovalPx(1.6, hy + 6.5, 7, 5.4, INK);
        ovalPx(-7.6, hy + 7.4, 5, 3.6, '#4ADE80');
        ovalPx(2.6, hy + 7.4, 5, 3.6, '#4ADE80');
        px(-6.6, hy + 8, 2, 1.4, '#FFFFFF');
        px(3.6, hy + 8, 2, 1.4, '#FFFFFF');
        // Tapered metallic beak respirator
        rpx(-4.2, hy + 12.5, 8.4, 5.8, '#334155');
        px(-2.2, hy + 13.5, 4.4, 3, '#64748B');
      } else if (style === 'doc_ock_goggles') {
        // Doctor Octopus: Iconic Brown Bowl-Cut Hair + Round Yellow-Tinted Metallic Goggles!
        baseHead(skin);
        ovalPx(hx - 2.5, hy - 3.2, hw + 5, 10.5, INK);
        ovalPx(hx - 1.6, hy - 2.4, hw + 3.2, 8.8, hair.base);
        px(hx + 1, hy - 1.6, hw - 4, 2.4, hair.light);
        // Classic flat bowl-cut bangs line across forehead
        px(hx - 1, hy + 4.5, hw + 2, 2.4, hair.base);
        // Iconic Round Metallic Scientist Goggles with Yellow-Gold Lenses!
        ovalPx(-8.8, hy + 6.8, 7.6, 6.6, INK);
        ovalPx(1.2, hy + 6.8, 7.6, 6.6, INK);
        ovalPx(-7.6, hy + 7.8, 5.2, 4.6, '#FACC15');
        ovalPx(2.4, hy + 7.8, 5.2, 4.6, '#FACC15');
        px(-6.5, hy + 8.4, 2, 1.8, '#FFFFFF');
        px(3.5, hy + 8.4, 2, 1.8, '#FFFFFF');
        px(-1.2, hy + 9.2, 2.4, 1.6, '#94A3B8');
        humanNoseMouth(skin);
      } else if (style === 'bucky_mask') {
        // Winter Soldier: Swept Dark Hair + Tactical Black Domino Mask + Dark Half-Face Respirator!
        baseHead(skin);
        flowingHair(hair, { crownRise: 2.5 });
        // Black domino eye-mask
        rpx(-9, hy + 7.2, 18, 4.6, '#0F172A');
        eyes('#60A5FA', 8.5, 4, 2.4);
        // Tactical metallic lower-face respirator
        ovalPx(-6.8, hy + 13.5, 13.6, 6.5, '#1E293B');
        px(-4.5, hy + 15.2, 9, 2.2, '#475569');
        px(-3, hy + 15.8, 6, 1, '#94A3B8');
      } else if (style === 'shocker_mask') {
        baseHead(pri, '#FEF08A', { showEars: false });
        // Iconic Quilted Diamond Yellow Cushion Pattern!
        linePx(hx + 2, hy + 2, hx + hw - 2, hy + hh - 3, 1.2, INK);
        linePx(hx + hw - 2, hy + 2, hx + 2, hy + hh - 3, 1.2, INK);
        px(hx + 2, hy + 7.5, hw - 4, 1.2, INK);
        px(hx + 3, hy + 14.5, hw - 6, 1.2, INK);
        eyes('#FFFFFF', 8.5, 4.6, 2.6);
      } else if (style === 'human_long_hair') {
        // Distinct Character-Specific Portraits for ALL Long-Haired Marvel Icons!
        if (id === 'black-widow') {
          baseHead(skin);
          flowingHair(hair, { crownRise: 3.2 });
          eyes('#10B981', 9.2, 4.2, 2.5);
          humanNoseMouth(skin, '#DC2626');
        } else if (id === 'gamora') {
          baseHead(skin);
          // Dark sleek hair with signature vibrant MAGENTA-CRIMSON sweeping tips!
          flowingHair(getRamp('#1E1B4B'), { crownRise: 3, tipColor: '#D946EF' });
          // Iconic metallic silver curved eye-cheek cyber-markings!
          px(-8.5, hy + 11.8, 3.2, 1.2, '#E2E8F0');
          px(5.3, hy + 11.8, 3.2, 1.2, '#E2E8F0');
          eyes('#FACC15', 9.2, 4.2, 2.5);
          humanNoseMouth(skin, '#86198F');
        } else if (id === 'storm') {
          baseHead(skin, '#7DD3FC');
          // Billowing Pure-White Lightning-Charged Mane + Golden Forehead Tiara + PURE WHITE THUNDER EYES!
          flowingHair(hair, { crownRise: 4.5, sway: Math.round(Math.sin(t * 7) * 2.5) });
          px(-6, hy + 3.2, 12, 1.8, '#FACC15');
          px(-1.6, hy + 1.8, 3.2, 3.6, '#FEF08A');
          px(-7.4, hy + 8.6, 4.8, 2.5, '#FFFFFF');
          px(2.6, hy + 8.6, 4.8, 2.5, '#FFFFFF');
          px(-6.2, hy + 9, 2.4, 1.4, '#7DD3FC');
          px(3.8, hy + 9, 2.4, 1.4, '#7DD3FC');
          humanNoseMouth(skin);
        } else if (id === 'captain-marvel') {
          baseHead(skin, '#FEF08A');
          // Radiant Golden Swept Cosmic Hair with Binary Photon Glow!
          flowingHair(hair, { crownRise: 4, sway: Math.round(Math.sin(t * 7) * 2) });
          px(-6, hy - 5.5, 12, 2.5, '#FEF08A');
          eyes('#FEF08A', 9.2, 4.2, 2.5);
          humanNoseMouth(skin, '#DC2626');
        } else if (id === 'phoenix-force') {
          baseHead(skin, '#FDE047');
          // Floating Blazing Cosmic Flame Hair rising upwards!
          const fl = Math.round(Math.sin(t * 10) * 2);
          ovalPx(hx - 4, hy - 8 + fl, hw + 8, 12, '#F97316');
          ovalPx(hx - 2, hy - 10 - fl, hw + 4, 8, '#FACC15');
          flowingHair(hair, { crownRise: 4.5, tipColor: '#FEF08A', sway: fl });
          // Glowing pure golden Phoenix eyes!
          px(-7.5, hy + 8.5, 5, 2.6, '#FEF08A');
          px(2.5, hy + 8.5, 5, 2.6, '#FEF08A');
          px(-6, hy + 9, 2, 1.4, '#FFFFFF');
          px(4, hy + 9, 2, 1.4, '#FFFFFF');
          humanNoseMouth(skin, '#DC2626');
        } else if (id === 'sentry') {
          baseHead(skin, '#FEF08A', { squareJaw: true });
          // Flowing Golden-Blonde Lion Mane + Radiant Golden Eyes!
          flowingHair(hair, { crownRise: 3.8, sway: Math.round(Math.sin(t * 6) * 2) });
          eyes('#FEF08A', 9.2, 4.4, 2.6);
          humanNoseMouth(skin);
        } else {
          // She-Hulk & other long-haired heroes
          baseHead(skin, '#86EFAC');
          flowingHair(hair, { crownRise: 3.5 });
          eyes(eyeColor, 9.2, 4.2, 2.5);
          humanNoseMouth(skin, '#15803D');
        }
      } else {
        // Distinct Character-Specific Portraits for ALL Unmasked Heroes (Hawkeye, Punisher, Luke Cage, Drax, Sandman)!
        if (id === 'hawkeye') {
          baseHead(skin);
          // Swept spiky brown archer hair + iconic purple tactical archery visor!
          ovalPx(hx - 1.5, hy - 3.6, hw + 3, 8.5, INK);
          ovalPx(hx - 0.8, hy - 2.8, hw + 1.6, 7, hair.base);
          px(-5, hy - 4.8, 4.5, 3, hair.light);
          px(1, hy - 4.4, 4.5, 2.6, hair.base);
          // Sleek Purple Archery Tactical Sunglasses/Visor!
          rpx(-9, hy + 7.4, 18, 4.6, INK);
          px(-8.2, hy + 8, 6.4, 3.2, '#A855F7');
          px(1.8, hy + 8, 6.4, 3.2, '#A855F7');
          px(-7, hy + 8.4, 2.5, 1.2, '#E9D5FF');
          px(3, hy + 8.4, 2.5, 1.2, '#E9D5FF');
          humanNoseMouth(skin);
        } else if (id === 'punisher') {
          baseHead(skin, undefined, { squareJaw: true });
          // Slicked-back jet-black widow's peak hair + gritty scowl & stubble!
          ovalPx(hx - 1, hy - 3.2, hw + 2, 8, INK);
          ovalPx(hx, hy - 2.4, hw, 6.6, '#0F172A');
          px(-2.2, hy + 3, 4.4, 2.4, '#0F172A'); // Sharp widow's peak
          px(hx + 2, hy - 1.8, 6, 1.8, '#334155');
          eyes('#94A3B8', 9, 4.2, 2.4);
          px(-5.5, hy + 14.5, 11, 5, skin.dark); // Gritty 5-o'clock stubble
          humanNoseMouth(skin);
        } else if (id === 'luke-cage') {
          // Smooth Gleaming Bald Cranium + Confident Beard & Goatee!
          baseHead(skin, undefined, { squareJaw: true });
          ovalPx(-5.5, hy + 1.6, 8, 3.2, skin.spec);
          eyes('#1E293B', 9, 4.2, 2.5);
          // Neat Power Man beard & mustache
          px(-4.2, hy + 14.8, 8.4, 1.6, '#1C1917');
          ovalPx(-5.5, hy + 16.5, 11, 4.2, '#1C1917');
          px(-2.2, hy + 16.2, 4.4, 1.2, skin.base);
        } else if (id === 'drax') {
          // Smooth Slate-Grey Bald Destroyer Head + Iconic BRIGHT CRIMSON SCALP & CHEEK TATTOOS!
          baseHead(skin, undefined, { squareJaw: true });
          // Bold Crimson Raised Tribal Tattoo Arcs on forehead & cheeks!
          linePx(-7.5, hy + 3.5, -2.5, hy + 6, 1.8, '#DC2626');
          linePx(7.5, hy + 3.5, 2.5, hy + 6, 1.8, '#DC2626');
          px(-3, hy + 1.5, 6, 2, '#DC2626');
          px(-7.8, hy + 12.6, 4.2, 2, '#DC2626');
          px(3.6, hy + 12.6, 4.2, 2, '#DC2626');
          eyes('#F8FAFC', 9, 4.4, 2.5);
          px(-4.5, hy + 15.8, 9, 1.6, INK);
        } else if (id === 'sandman') {
          // Iconic Flat-Top Wavy Brown Hair + Granular Sand Cheek Flecks!
          baseHead(skin, undefined, { squareJaw: true });
          rpx(hx - 1.5, hy - 4.2, hw + 3, 7.6, INK);
          rpx(hx - 0.5, hy - 3.4, hw + 1, 6, hair.base);
          px(hx + 2, hy - 2.8, hw - 6, 2, hair.light);
          px(-7, hy + 12, 2, 2, '#D97706');
          px(5, hy + 13, 2, 2, '#B45309');
          eyes('#0F172A', 9.2, 4.2, 2.5);
          humanNoseMouth(skin);
        } else {
          baseHead(skin);
          ovalPx(hx - 1.5, hy - 3.2, hw + 3, 8.5, hair.base);
          px(hx + 1.5, hy - 2.2, hw - 5, 2.5, hair.light);
          eyes(eyeColor, 9.2, 4.2, 2.5);
          humanNoseMouth(skin);
        }
      }
      break;
    }
  }
}
