export const INK = '#090D1A';

export interface ShadeRamp {
  dark: string;
  base: string;
  light: string;
  spec: string;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (Number.isNaN(n)) return [120, 130, 150];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex(r: number, g: number, b: number): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function shadeColor(hex: string, delta: number, coolShift = 0): string {
  const [r, g, b] = parseHex(hex);
  const nr = r + delta - coolShift * 0.4;
  const ng = g + delta;
  const nb = b + delta + coolShift;
  return toHex(nr, ng, nb);
}

const rampCache = new Map<string, ShadeRamp>();

export function makeRamp(hex: string): ShadeRamp {
  const cached = rampCache.get(hex);
  if (cached) return cached;
  const ramp: ShadeRamp = {
    dark: shadeColor(hex, -44, 16),
    base: hex,
    light: shadeColor(hex, 34, -8),
    spec: shadeColor(hex, 78, -14),
  };
  rampCache.set(hex, ramp);
  return ramp;
}

export interface CelOptions {
  stroke?: boolean;
  lineWidth?: number;
  inkColor?: string;
  /** Offset of shadow crescent relative to shape center */
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  /** Highlight blob position */
  lightX?: number;
  lightY?: number;
  lightRx?: number;
  lightRy?: number;
  metallic?: boolean;
  rimIce?: boolean;
}

/**
 * Draws a crisp comic-arcade cel-shaded vector shape:
 * 1. Base fill
 * 2. Clipped smooth directional shadow + warm specular highlight (+ optional metallic band / ice rim)
 * 3. Bold uniform dark comic-ink outline
 */
export function celShape(
  ctx: CanvasRenderingContext2D,
  buildPath: () => void,
  ramp: ShadeRamp,
  opts: CelOptions = {},
): void {
  const {
    stroke = true,
    lineWidth = 1.9,
    inkColor = INK,
    metallic = false,
    rimIce = false,
    lightX,
    lightY,
    lightRx,
    lightRy,
  } = opts;

  ctx.save();
  buildPath();
  ctx.fillStyle = ramp.base;
  ctx.fill();

  // Clip interior shading strictly inside the silhouette
  ctx.save();
  ctx.clip();

  // Soft curved right-bottom cel shadow using a wide offset inner stroke
  ctx.save();
  ctx.translate(-3.4, -2.6);
  buildPath();
  ctx.lineWidth = 7.5;
  ctx.strokeStyle = ramp.dark;
  ctx.globalAlpha = metallic ? 0.62 : 0.45;
  ctx.stroke();
  ctx.restore();

  // Secondary top-left warm light rim inside edge
  ctx.save();
  ctx.translate(2.2, 2.2);
  buildPath();
  ctx.lineWidth = 4.2;
  ctx.strokeStyle = ramp.light;
  ctx.globalAlpha = metallic ? 0.72 : 0.52;
  ctx.stroke();
  ctx.restore();

  if (metallic) {
    // Crisp angled comic chrome sheen band
    ctx.save();
    ctx.fillStyle = ramp.spec;
    ctx.globalAlpha = 0.34;
    ctx.beginPath();
    ctx.moveTo(-26, -34);
    ctx.lineTo(-14, -34);
    ctx.lineTo(14, 34);
    ctx.lineTo(2, 34);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (
    lightX !== undefined &&
    lightY !== undefined &&
    lightRx !== undefined &&
    lightRy !== undefined
  ) {
    ctx.save();
    ctx.fillStyle = metallic ? ramp.spec : ramp.light;
    ctx.globalAlpha = metallic ? 0.7 : 0.55;
    ctx.beginPath();
    ctx.ellipse(lightX, lightY, lightRx, lightRy, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (rimIce) {
    ctx.save();
    ctx.translate(-1.5, 1.5);
    buildPath();
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = '#BAE6FD';
    ctx.globalAlpha = 0.25;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore(); // end clip

  if (stroke) {
    buildPath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = inkColor;
    ctx.stroke();
  }
  ctx.restore();
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

/**
 * Draws a capsule (rounded pill limb) from (x1,y1) to (x2,y2) with cel shading and ink outline.
 */
export function celCapsule(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  radius: number,
  ramp: ShadeRamp,
  lineWidth = 1.9,
  metallic = false,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(angle);
  celShape(
    ctx,
    () => {
      roundRectPath(ctx, -radius, -radius, len + radius * 2, radius * 2, radius);
    },
    ramp,
    {
      lineWidth,
      metallic,
      lightX: len * 0.35,
      lightY: -radius * 0.35,
      lightRx: Math.max(1.5, len * 0.35),
      lightRy: Math.max(1.0, radius * 0.32),
    },
  );
  ctx.restore();
}

/**
 * Draws a single continuous, 100% symmetrical sculpted heroic head path centered at (0, cy).
 * Eliminates the bumpy "peanut" double-oval deformation completely.
 */
export function headContourPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  jawStyle: 'heroic' | 'sleek' | 'square' | 'wide' | 'skull' = 'heroic',
): void {
  const topY = cy - ry;
  const botY = cy + ry;
  const jawW =
    jawStyle === 'square'
      ? rx * 0.96
      : jawStyle === 'wide'
        ? rx * 1.04
        : jawStyle === 'sleek'
          ? rx * 0.78
          : jawStyle === 'skull'
            ? rx * 0.72
            : rx * 0.88;
  const chinW =
    jawStyle === 'square'
      ? rx * 0.56
      : jawStyle === 'wide'
        ? rx * 0.64
        : jawStyle === 'sleek'
          ? rx * 0.32
          : jawStyle === 'skull'
            ? rx * 0.44
            : rx * 0.44;
  const cheekY = cy + ry * 0.14;
  const jawY = cy + ry * 0.68;

  ctx.beginPath();
  // Top crown
  ctx.moveTo(cx, topY);
  // Right cranium -> temple -> cheek
  ctx.bezierCurveTo(
    cx + rx * 0.74,
    topY,
    cx + rx * 1.04,
    cy - ry * 0.44,
    cx + rx,
    cheekY,
  );
  // Right cheek -> jaw -> chin
  ctx.bezierCurveTo(
    cx + rx * 0.98,
    jawY,
    cx + jawW,
    botY - ry * 0.14,
    cx + chinW,
    botY - ry * 0.04,
  );
  // Smooth chin curve across center
  ctx.quadraticCurveTo(cx, botY + ry * 0.05, cx - chinW, botY - ry * 0.04);
  // Left chin -> jaw -> cheek (exact mirror!)
  ctx.bezierCurveTo(
    cx - jawW,
    botY - ry * 0.14,
    cx - rx * 0.98,
    jawY,
    cx - rx,
    cheekY,
  );
  // Left cheek -> temple -> top crown (exact mirror!)
  ctx.bezierCurveTo(
    cx - rx * 1.04,
    cy - ry * 0.44,
    cx - rx * 0.74,
    topY,
    cx,
    topY,
  );
  ctx.closePath();
}

export interface EyeStyleOptions {
  cy?: number;
  spacing?: number;
  rx?: number;
  ry?: number;
  irisColor: string;
  glow?: boolean;
  fierce?: boolean;
  brows?: boolean;
  browColor?: string;
  eyelashes?: boolean;
  scleraColor?: string;
}

/**
 * Draws crisp, symmetrical comic-book heroic eyes with twin catchlights & expressive brows.
 */
export function drawHeroEyes(
  ctx: CanvasRenderingContext2D,
  opts: EyeStyleOptions,
): void {
  const {
    cy = -22.5,
    spacing = 4.6,
    rx = 2.6,
    ry = 2.5,
    irisColor,
    glow = false,
    fierce = false,
    brows = true,
    browColor = '#1E1B24',
    eyelashes = false,
    scleraColor = '#FFFFFF',
  } = opts;

  for (const side of [-1, 1] as const) {
    const ex = side * spacing;
    ctx.save();
    if (glow) {
      ctx.shadowColor = irisColor;
      ctx.shadowBlur = 7;
    }

    // Eye socket / white sclera
    ctx.beginPath();
    if (fierce) {
      ctx.moveTo(ex - side * rx * 1.05, cy - ry * 0.4);
      ctx.quadraticCurveTo(ex, cy - ry * 0.95, ex + side * rx * 1.05, cy - ry * 0.72);
      ctx.quadraticCurveTo(ex + side * rx * 0.95, cy + ry * 0.85, ex, cy + ry * 0.9);
      ctx.quadraticCurveTo(ex - side * rx * 0.95, cy + ry * 0.75, ex - side * rx * 1.05, cy - ry * 0.4);
    } else {
      ctx.ellipse(ex, cy, rx, ry, 0, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fillStyle = glow ? irisColor : scleraColor;
    ctx.fill();
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = INK;
    ctx.stroke();

    if (!glow) {
      // Rich colored iris
      ctx.beginPath();
      ctx.arc(ex + 0.25, cy + 0.1, Math.min(rx, ry) * 0.68, 0, Math.PI * 2);
      ctx.fillStyle = irisColor;
      ctx.fill();

      // Dark pupil
      ctx.beginPath();
      ctx.arc(ex + 0.3, cy + 0.15, Math.min(rx, ry) * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();

      // Crisp specular catchlight
      ctx.beginPath();
      ctx.arc(ex - rx * 0.24, cy - ry * 0.32, Math.max(0.65, rx * 0.24), 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    } else {
      // Glowing bright core inside eye
      ctx.beginPath();
      ctx.ellipse(ex, cy, rx * 0.52, ry * 0.46, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.82;
      ctx.fill();
    }

    if (eyelashes) {
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.moveTo(ex + side * rx * 0.75, cy - ry * 0.55);
      ctx.lineTo(ex + side * (rx + 1.35), cy - ry * 0.95);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    if (brows) {
      ctx.shadowBlur = 0;
      ctx.beginPath();
      const innerY = cy - ry - (fierce ? 0.55 : 1.35);
      const outerY = cy - ry - (fierce ? 2.15 : 1.65);
      ctx.moveTo(ex - side * (rx * 0.95), innerY);
      ctx.quadraticCurveTo(ex, Math.min(innerY, outerY) - 0.6, ex + side * (rx * 1.1), outerY);
      ctx.lineWidth = fierce ? 2.1 : 1.7;
      ctx.strokeStyle = browColor;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();
  }
}

/**
 * Draws crisp sculpted comic-book mouth (confident grin, smirk, determined line, or roaring fangs).
 */
export function drawHeroMouth(
  ctx: CanvasRenderingContext2D,
  style: 'grin' | 'smirk' | 'stern' | 'roar' | 'lip',
  cy = -15.4,
  accentColor = '#B91C1C',
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (style === 'grin') {
    ctx.beginPath();
    ctx.moveTo(-3.4, cy - 0.3);
    ctx.quadraticCurveTo(0, cy + 2.3, 3.6, cy - 0.5);
    ctx.quadraticCurveTo(0, cy + 0.35, -3.4, cy - 0.3);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else if (style === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(-2.6, cy + 0.3);
    ctx.quadraticCurveTo(0.8, cy + 0.9, 3.5, cy - 0.9);
    ctx.lineWidth = 1.45;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else if (style === 'stern') {
    ctx.beginPath();
    ctx.moveTo(-2.8, cy + 0.3);
    ctx.quadraticCurveTo(0, cy - 0.35, 2.8, cy + 0.3);
    ctx.lineWidth = 1.45;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else if (style === 'lip') {
    ctx.beginPath();
    ctx.moveTo(-2.6, cy);
    ctx.quadraticCurveTo(0, cy + 1.35, 2.7, cy - 0.1);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = accentColor;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2.2, cy - 0.25);
    ctx.quadraticCurveTo(0, cy + 0.3, 2.3, cy - 0.3);
    ctx.lineWidth = 0.85;
    ctx.strokeStyle = INK;
    ctx.stroke();
  } else if (style === 'roar') {
    ctx.beginPath();
    ctx.moveTo(-4.8, cy - 0.8);
    ctx.quadraticCurveTo(0, cy - 1.8, 4.8, cy - 0.8);
    ctx.quadraticCurveTo(5.2, cy + 3.0, 0, cy + 3.4);
    ctx.quadraticCurveTo(-5.2, cy + 3.0, -4.8, cy - 0.8);
    ctx.closePath();
    ctx.fillStyle = '#450A0A';
    ctx.fill();
    ctx.lineWidth = 1.35;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // Upper + lower teeth bar
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-3.6, cy - 0.85, 7.2, 1.3);
    ctx.fillRect(-3.0, cy + 1.75, 6.0, 1.05);
  }
  ctx.restore();
}

/**
 * Draws a glowing energy lens / visor slit symmetrically on both sides.
 */
export function drawGlowingLenses(
  ctx: CanvasRenderingContext2D,
  opts: {
    cy: number;
    spacing: number;
    w: number;
    h: number;
    color: string;
    rimColor?: string;
    tilt?: number;
    teardrop?: boolean;
  },
): void {
  const { cy, spacing, w, h, color, rimColor = INK, tilt = 0.22, teardrop = false } = opts;
  for (const side of [-1, 1] as const) {
    const cx = side * spacing;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side, 1);

    ctx.beginPath();
    if (teardrop) {
      // Classic sweeping Spider-Man / Deadpool lens
      ctx.moveTo(-w * 0.85, h * 0.35);
      ctx.bezierCurveTo(-w * 0.55, -h * 0.65, w * 0.45, -h * 1.15, w * 1.05, -h * 0.85);
      ctx.bezierCurveTo(w * 0.98, h * 0.55, w * 0.25, h * 1.05, -w * 0.85, h * 0.35);
    } else {
      ctx.rotate(-tilt);
      ctx.moveTo(-w * 0.9, 0);
      ctx.lineTo(w * 0.85, -h * 0.72);
      ctx.lineTo(w * 0.95, h * 0.45);
      ctx.lineTo(-w * 0.75, h * 0.68);
    }
    ctx.closePath();

    // Bold comic rim frame
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = color === '#FFFFFF' ? 2 : 6;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = teardrop ? 2.2 : 1.5;
    ctx.strokeStyle = rimColor;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Glossy inner sheen
    ctx.beginPath();
    ctx.ellipse(w * 0.1, -h * 0.15, w * 0.34, h * 0.22, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.62;
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Helper to draw symmetrical comic-book ears on bare-head characters.
 */
export function drawEars(
  ctx: CanvasRenderingContext2D,
  rx: number,
  cy: number,
  skinRamp: ShadeRamp,
  pointed = false,
): void {
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(side * (rx - 0.6), cy);
    ctx.scale(side, 1);
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        if (pointed) {
          ctx.moveTo(0, -2.0);
          ctx.quadraticCurveTo(3.8, -3.5, 5.4, -4.4);
          ctx.quadraticCurveTo(4.0, 0.8, 0, 2.5);
        } else {
          ctx.ellipse(1.1, 0.3, 2.0, 2.7, 0.15, 0, Math.PI * 2);
        }
        ctx.closePath();
      },
      skinRamp,
      { lineWidth: 1.6 },
    );
    ctx.restore();
  }
}
