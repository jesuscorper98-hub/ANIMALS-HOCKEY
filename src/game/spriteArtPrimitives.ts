export const INK = '#070B14';

export interface ShadeRamp {
  deep: string;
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
  return toHex(r + delta - coolShift * 0.42, g + delta - coolShift * 0.08, b + delta + coolShift);
}

const rampCache = new Map<string, ShadeRamp>();

export function makeRamp(hex: string): ShadeRamp {
  const cached = rampCache.get(hex);
  if (cached) return cached;
  const ramp: ShadeRamp = {
    deep: shadeColor(hex, -76, 26),
    dark: shadeColor(hex, -42, 16),
    base: hex,
    light: shadeColor(hex, 38, -10),
    spec: shadeColor(hex, 86, -16),
  };
  rampCache.set(hex, ramp);
  return ramp;
}

/**
 * Draws a razor-sharp pixel-grid rectangle snapped strictly to integer pixel units.
 * Zero anti-aliasing blur, 100% crisp square pixel art.
 */
export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);
  if (iw <= 0 || ih <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, iw, ih);
}

/**
 * Draws an identical mirrored pair of pixel blocks on left (-x - w) and right (+x).
 * Guarantees 100% mathematical pixel-for-pixel symmetry!
 */
export function symPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);
  if (iw <= 0 || ih <= 0) return;
  ctx.fillStyle = color;
  ctx.fillRect(ix, iy, iw, ih);
  ctx.fillRect(-ix - iw, iy, iw, ih);
}

/**
 * Draws a crisp 1px-grid Bresenham pixel line (no anti-aliasing).
 */
export function pixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
): void {
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const t = Math.max(1, Math.round(thickness));
  const half = Math.floor(t / 2);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  ctx.fillStyle = color;
  while (true) {
    ctx.fillRect(ix0 - half, iy0 - half, t, t);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

/**
 * High-Res 2D Pixel-Art Scanline Polygon Rasterizer!
 * Converts ANY silhouette polygon into 100% crisp, un-blurred integer-grid square pixels
 * with automatic 1px pixel ink border and rich 4-tone Capcom/SNK cel-shading!
 */
export function fillPixelPoly(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number]>,
  ramp: ShadeRamp,
  opts: {
    outline?: boolean;
    inkColor?: string;
    metallic?: boolean;
    shade?: boolean;
    mirror?: boolean;
  } = {},
): void {
  const {
    outline = true,
    inkColor = INK,
    metallic = false,
    shade = true,
    mirror = false,
  } = opts;
  if (points.length < 3) return;

  const passes = mirror
    ? [points, points.map(([x, y]) => [-x, y] as const)]
    : [points];

  for (const poly of passes) {
    let minY = Infinity;
    let maxY = -Infinity;
    let minX = Infinity;
    let maxX = -Infinity;
    for (const [x, y] of poly) {
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    const yStart = Math.floor(minY);
    const yEnd = Math.ceil(maxY);
    const height = Math.max(1, yEnd - yStart);

    // Precompute integer horizontal scanline spans [left, right] per row
    const spans = new Map<number, Array<[number, number]>>();
    const n = poly.length;

    for (let y = yStart; y <= yEnd; y++) {
      const scanY = y + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < n; i++) {
        const [x0, y0] = poly[i];
        const [x1, y1] = poly[(i + 1) % n];
        if ((y0 <= scanY && y1 > scanY) || (y1 <= scanY && y0 > scanY)) {
          const t = (scanY - y0) / (y1 - y0);
          xs.push(x0 + t * (x1 - x0));
        }
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      const rowSpans: Array<[number, number]> = [];
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const lx = Math.floor(xs[i]);
        const rx = Math.ceil(xs[i + 1]);
        if (rx > lx) rowSpans.push([lx, rx]);
      }
      if (rowSpans.length > 0) spans.set(y, rowSpans);
    }

    // Pass 1: Crisp 1px outer pixel ink border (4-neighbor expansion)
    if (outline) {
      ctx.fillStyle = inkColor;
      for (const [y, rowSpans] of spans) {
        for (const [lx, rx] of rowSpans) {
          ctx.fillRect(lx - 1, y, rx - lx + 2, 1);
          ctx.fillRect(lx, y - 1, rx - lx, 1);
          ctx.fillRect(lx, y + 1, rx - lx, 1);
        }
      }
    }

    // Pass 2: Base fill + directional 4-tone cel shading
    for (const [y, rowSpans] of spans) {
      const fy = (y - yStart) / height;
      for (const [lx, rx] of rowSpans) {
        const w = rx - lx;
        ctx.fillStyle = ramp.base;
        ctx.fillRect(lx, y, w, 1);

        if (!shade || w < 3) continue;

        // Top-left sunlit rim highlight
        if (fy < 0.2) {
          ctx.fillStyle = metallic ? ramp.spec : ramp.light;
          ctx.fillRect(lx, y, Math.max(1, Math.round(w * 0.68)), 1);
        } else if (fy < 0.78) {
          ctx.fillStyle = ramp.light;
          ctx.fillRect(lx, y, Math.min(2, Math.max(1, Math.floor(w * 0.2))), 1);
        }

        // Bottom-right deep shadow crescent
        if (fy > 0.8) {
          ctx.fillStyle = ramp.dark;
          ctx.fillRect(lx + Math.floor(w * 0.25), y, Math.max(1, Math.ceil(w * 0.75)), 1);
        } else if (fy > 0.14) {
          const shW = Math.min(3, Math.max(1, Math.floor(w * 0.22)));
          ctx.fillStyle = ramp.dark;
          ctx.fillRect(rx - shW, y, shW, 1);
        }

        // Crisp metallic chrome diagonal highlight band
        if (metallic && fy > 0.12 && fy < 0.42 && w >= 6) {
          const bandX = lx + Math.floor(w * (0.18 + (fy - 0.12) * 0.4));
          const bandW = Math.max(2, Math.floor(w * 0.16));
          ctx.fillStyle = ramp.spec;
          ctx.fillRect(bandX, y, Math.min(bandW, rx - bandX - 1), 1);
        }
      }
    }
  }
}

/**
 * Draws a crisp 1px dark-outlined HD pixel-art chamfered box
 * with 4-tone Capcom/SNK shading.
 */
export function shadedPixelBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ramp: ShadeRamp,
  opts: {
    chamfer?: boolean;
    outline?: boolean;
    metallic?: boolean;
    inkColor?: string;
  } = {},
): void {
  const { chamfer = true, outline = true, metallic = false, inkColor = INK } = opts;
  const ix = Math.round(x);
  const iy = Math.round(y);
  const iw = Math.round(w);
  const ih = Math.round(h);
  if (iw < 2 || ih < 2) {
    px(ctx, ix, iy, Math.max(1, iw), Math.max(1, ih), ramp.base);
    return;
  }

  const c = chamfer && iw >= 6 && ih >= 6 ? 2 : chamfer && iw >= 4 && ih >= 4 ? 1 : 0;

  if (outline) {
    ctx.fillStyle = inkColor;
    if (c === 2) {
      ctx.fillRect(ix + 2, iy - 1, iw - 4, ih + 2);
      ctx.fillRect(ix + 1, iy, iw - 2, ih);
      ctx.fillRect(ix, iy + 1, iw, ih - 2);
      ctx.fillRect(ix - 1, iy + 2, iw + 2, ih - 4);
    } else if (c === 1) {
      ctx.fillRect(ix + 1, iy - 1, iw - 2, ih + 2);
      ctx.fillRect(ix - 1, iy + 1, iw + 2, ih - 2);
      ctx.fillRect(ix, iy, iw, ih);
    } else {
      ctx.fillRect(ix - 1, iy - 1, iw + 2, ih + 2);
    }
  }

  ctx.fillStyle = ramp.base;
  if (c === 2) {
    ctx.fillRect(ix + 2, iy, iw - 4, ih);
    ctx.fillRect(ix + 1, iy + 1, iw - 2, ih - 2);
    ctx.fillRect(ix, iy + 2, iw, ih - 4);
  } else if (c === 1) {
    ctx.fillRect(ix + 1, iy, iw - 2, ih);
    ctx.fillRect(ix, iy + 1, iw, ih - 2);
  } else {
    ctx.fillRect(ix, iy, iw, ih);
  }

  if (iw >= 5 && ih >= 4) {
    ctx.fillStyle = ramp.light;
    ctx.fillRect(ix + c, iy, Math.max(1, iw - c * 2 - 1), 1);
    ctx.fillRect(ix, iy + c, 1, Math.max(1, ih - c * 2 - 1));
    if (iw >= 10 && ih >= 8) {
      ctx.fillRect(ix + 1, iy + c, 1, Math.max(1, ih - c * 2 - 3));
    }
  }

  if (iw >= 5 && ih >= 5) {
    ctx.fillStyle = ramp.dark;
    ctx.fillRect(ix + c + 1, iy + ih - 1, Math.max(1, iw - c * 2 - 1), 1);
    ctx.fillRect(ix + iw - 1, iy + c + 1, 1, Math.max(1, ih - c * 2 - 1));
    if (iw >= 10 && ih >= 8) {
      ctx.fillRect(ix + iw - 2, iy + c + 2, 1, Math.max(1, ih - c * 2 - 3));
      ctx.fillRect(ix + c + 2, iy + ih - 2, Math.max(1, iw - c * 2 - 3), 1);
    }
  }

  if (metallic && iw >= 7 && ih >= 6) {
    ctx.fillStyle = ramp.spec;
    ctx.fillRect(ix + c + 2, iy + 1, Math.max(2, Math.floor(iw * 0.34)), 1);
    ctx.fillRect(ix + c + 1, iy + 2, Math.max(2, Math.floor(iw * 0.24)), 1);
    if (ih >= 10) {
      ctx.fillStyle = ramp.light;
      ctx.fillRect(ix + c + 2, iy + 4, Math.max(2, Math.floor(iw * 0.2)), 1);
    }
  } else if (iw >= 8 && ih >= 6) {
    ctx.fillStyle = ramp.spec;
    ctx.fillRect(ix + c + 1, iy + 1, Math.max(2, Math.floor(iw * 0.18)), 1);
  }
}

/**
 * Draws a 100% symmetrical crisp horizontal-scanline pixel ellipse/circle
 * with 1px pixel ink border and directional 4-tone pixel shading.
 */
export function pixelOval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  ramp: ShadeRamp,
  opts: { outline?: boolean; metallic?: boolean; inkColor?: string } = {},
): void {
  const { outline = true, metallic = false, inkColor = INK } = opts;
  const icx = Math.round(cx);
  const icy = Math.round(cy);
  const irx = Math.max(1, Math.round(rx));
  const iry = Math.max(1, Math.round(ry));

  if (outline) {
    ctx.fillStyle = inkColor;
    for (let dy = -iry - 1; dy <= iry + 1; dy++) {
      const ny = dy / (iry + 1.15);
      if (Math.abs(ny) > 1) continue;
      const hw = Math.round((irx + 1.15) * Math.sqrt(1 - ny * ny));
      if (hw > 0) ctx.fillRect(icx - hw, icy + dy, hw * 2, 1);
    }
  }

  for (let dy = -iry; dy <= iry; dy++) {
    const ny = dy / (iry + 0.35);
    if (Math.abs(ny) > 1) continue;
    const hw = Math.round((irx + 0.35) * Math.sqrt(1 - ny * ny));
    if (hw <= 0) continue;
    const y = icy + dy;
    ctx.fillStyle = ramp.base;
    ctx.fillRect(icx - hw, y, hw * 2, 1);

    if (dy <= -Math.floor(iry * 0.3)) {
      ctx.fillStyle = ramp.light;
      ctx.fillRect(icx - hw + 1, y, Math.max(1, Math.floor(hw * 1.15)), 1);
    } else if (dy < iry - 3) {
      ctx.fillStyle = ramp.light;
      ctx.fillRect(icx - hw, y, Math.min(3, hw), 1);
    }

    if (dy >= Math.floor(iry * 0.48)) {
      ctx.fillStyle = ramp.dark;
      ctx.fillRect(icx - Math.floor(hw * 0.55), y, Math.floor(hw * 1.55), 1);
    } else if (dy > -iry + 3) {
      ctx.fillStyle = ramp.dark;
      ctx.fillRect(icx + hw - Math.min(3, hw), y, Math.min(3, hw), 1);
    }
  }

  if (irx >= 5 && iry >= 5) {
    ctx.fillStyle = ramp.spec;
    ctx.fillRect(
      icx - Math.floor(irx * 0.56),
      icy - Math.floor(iry * 0.62),
      Math.max(2, Math.floor(irx * 0.4)),
      2,
    );
    if (metallic) {
      ctx.fillRect(
        icx - Math.floor(irx * 0.68),
        icy - Math.floor(iry * 0.38),
        Math.max(2, Math.floor(irx * 0.28)),
        2,
      );
    }
  }
}

/**
 * Draws a 100% symmetrical, finely sculpted 32-bit HD pixel-art Marvel head silhouette.
 * Built for the doubled high-res pixel grid (~40–48px wide heads) with realistic cheek & chin contours,
 * crisp 1px dark outline, cheek/chin shading, and metallic or organic highlights.
 */
export function drawPixelHeadBase(
  ctx: CanvasRenderingContext2D,
  cy: number,
  hw: number,
  hh: number,
  ramp: ShadeRamp,
  style: 'heroic' | 'sleek' | 'square' | 'wide' | 'skull' = 'heroic',
  metallic = false,
): void {
  const icy = Math.round(cy);
  const ihw = Math.round(hw);
  const ihh = Math.round(hh);

  const rowWidth = (dy: number): number => {
    const t = (dy + ihh) / (ihh * 2); // 0 = crown, 1 = chin
    if (t < 0 || t > 1) return 0;
    if (t < 0.28) {
      // Smooth rounded pixel cranium dome
      const u = (0.28 - t) / 0.28;
      return Math.max(3, Math.round(ihw * Math.sqrt(Math.max(0.06, 1 - u * u * 0.84))));
    }
    if (t < 0.58) {
      // Subtle cheekbone curve
      const mid = (t - 0.28) / 0.3;
      const cheek = style === 'wide' ? 1.03 : style === 'skull' ? 1.02 : 1;
      return Math.round(ihw * (1 + Math.sin(mid * Math.PI) * (cheek - 1)));
    }
    const j = (t - 0.58) / 0.42; // 0..1 lower jaw to chin
    if (style === 'skull') {
      // Sunken skull cheeks + narrow angular jaw
      const pinch = j < 0.4 ? 1 - j * 0.42 : 0.83 - (j - 0.4) * 0.72;
      return Math.max(5, Math.round(ihw * pinch));
    }
    const taper =
      style === 'square'
        ? 0.34
        : style === 'wide'
          ? 0.26
          : style === 'sleek'
            ? 0.62
            : 0.48;
    return Math.max(5, Math.round(ihw * (1 - Math.pow(j, 1.75) * taper)));
  };

  // Pass 1: Crisp 1px outer pixel ink border
  ctx.fillStyle = INK;
  for (let dy = -ihh - 1; dy <= ihh + 1; dy++) {
    const wCurr = rowWidth(dy);
    const wPrev = rowWidth(dy - 1);
    const wNext = rowWidth(dy + 1);
    const maxW = Math.max(wCurr, wPrev, wNext);
    if (maxW > 0) {
      const expand = wCurr > 0 ? maxW + 1 : maxW;
      ctx.fillRect(-expand, icy + dy, expand * 2, 1);
    }
  }

  // Pass 2: Rich 4-tone cel shading inside sculpted head
  for (let dy = -ihh; dy <= ihh; dy++) {
    const w = rowWidth(dy);
    if (w <= 0) continue;
    const y = icy + dy;
    ctx.fillStyle = ramp.base;
    ctx.fillRect(-w, y, w * 2, 1);

    // Top-left directional sunlit highlight
    if (dy <= -ihh + 4) {
      ctx.fillStyle = ramp.light;
      ctx.fillRect(-w + 1, y, Math.max(3, Math.round(w * 1.15)), 1);
    } else if (dy < ihh - 5) {
      ctx.fillStyle = ramp.light;
      ctx.fillRect(-w, y, Math.min(3, w), 1);
    }

    // Bottom-right comic cel shadow
    if (dy >= ihh - 4) {
      ctx.fillStyle = ramp.dark;
      ctx.fillRect(-Math.floor(w * 0.52), y, Math.floor(w * 1.52), 1);
    } else if (dy > -ihh + 4) {
      ctx.fillStyle = ramp.dark;
      ctx.fillRect(w - 3, y, 3, 1);
      if (dy > 0 && w >= 12) {
        ctx.fillStyle = ramp.deep;
        ctx.fillRect(w - 1, y, 1, 1);
      }
    }
  }

  // Forehead specular glint (extra crisp dual-gleam on metallic helmets!)
  ctx.fillStyle = ramp.spec;
  ctx.fillRect(-Math.floor(ihw * 0.56), icy - ihh + 3, metallic ? 8 : 5, 2);
  if (metallic) {
    ctx.fillRect(-Math.floor(ihw * 0.68), icy - ihh + 6, 5, 2);
    ctx.fillStyle = ramp.light;
    ctx.fillRect(-Math.floor(ihw * 0.44), icy - ihh + 9, 4, 1);
  }
}

/**
 * Draws a crisp stepped high-res 2D pixel-art curved horn, wing, fin, tentacle, or limb.
 */
export function drawPixelSteppedCurve(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number, number]>, // [x, y, thickness]
  ramp: ShadeRamp,
  opts: { mirror?: boolean; metallic?: boolean; outline?: boolean } = {},
): void {
  const { mirror = true, metallic = false, outline = true } = opts;
  const sides = mirror ? ([-1, 1] as const) : ([1] as const);

  const sampled: Array<{ x: number; y: number; r: number }> = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0, t0] = points[i];
    const [x1, y1, t1] = points[i + 1];
    const steps = Math.max(2, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      sampled.push({
        x: Math.round(x0 + (x1 - x0) * f),
        y: Math.round(y0 + (y1 - y0) * f),
        r: Math.max(1, Math.round(t0 + (t1 - t0) * f)),
      });
    }
  }

  for (const side of sides) {
    if (outline) {
      ctx.fillStyle = INK;
      for (const pt of sampled) {
        const rx = side === 1 ? pt.x : -pt.x - pt.r;
        ctx.fillRect(rx - 1, pt.y - 1, pt.r + 2, pt.r + 2);
      }
    }
    ctx.fillStyle = ramp.base;
    for (const pt of sampled) {
      const rx = side === 1 ? pt.x : -pt.x - pt.r;
      ctx.fillRect(rx, pt.y, pt.r, pt.r);
    }
    for (const pt of sampled) {
      const rx = side === 1 ? pt.x : -pt.x - pt.r;
      if (pt.r >= 3) {
        ctx.fillStyle = metallic ? ramp.spec : ramp.light;
        ctx.fillRect(rx, pt.y, Math.max(1, pt.r - 2), 1);
        ctx.fillStyle = ramp.dark;
        ctx.fillRect(rx + 2, pt.y + pt.r - 1, Math.max(1, pt.r - 2), 1);
      } else if (pt.r === 2) {
        ctx.fillStyle = metallic ? ramp.spec : ramp.light;
        ctx.fillRect(rx, pt.y, 1, 1);
      }
    }
  }
}

/**
 * Draws crisp high-res symmetrical Marvel pixel-art eyes (with detailed sclera, shaded iris,
 * dark pupil, double white catchlight, expressive upper lash/eyelid, and sculpted brow!).
 */
export function drawPixelEyes(
  ctx: CanvasRenderingContext2D,
  opts: {
    cy: number;
    spacing?: number;
    w?: number;
    h?: number;
    irisColor: string;
    glow?: boolean;
    fierce?: boolean;
    brows?: boolean;
    browColor?: string;
    eyelashes?: boolean;
  },
): void {
  const {
    cy,
    spacing = 5,
    w = 8,
    h = 5,
    irisColor,
    glow = false,
    fierce = false,
    brows = true,
    browColor = INK,
    eyelashes = false,
  } = opts;
  const icy = Math.round(cy);

  for (const side of [-1, 1] as const) {
    const ex = side === 1 ? spacing : -spacing - w;
    // Crisp dark upper eyelid arch
    px(ctx, ex, icy - 1, w, 1, INK);
    px(ctx, ex + 1, icy - 2, Math.max(2, w - 2), 1, INK);
    if (eyelashes) {
      px(ctx, side === 1 ? ex + w : ex - 2, icy - 2, 2, 1, INK);
      px(ctx, side === 1 ? ex + w + 1 : ex - 2, icy - 3, 1, 1, INK);
    }

    if (glow) {
      // Glowing comic energy eye with white-hot core + outer glow rim
      px(ctx, ex - 1, icy, w + 2, h, INK);
      px(ctx, ex, icy, w, h, irisColor);
      px(ctx, ex + 1, icy + 1, Math.max(2, w - 2), Math.max(1, h - 2), '#FFFFFF');
      px(ctx, ex, icy + h, w, 1, INK);
    } else {
      // Detailed Capcom/SNK anime-comic pixel eye!
      px(ctx, ex, icy, w, h, '#FFFFFF');
      px(ctx, ex, icy, w, 1, '#CBD5E1'); // subtle top sclera shadow
      const irisW = Math.max(3, Math.floor(w * 0.55));
      const irisX = side === 1 ? ex + Math.floor((w - irisW) * 0.4) : ex + Math.ceil((w - irisW) * 0.6);
      px(ctx, irisX, icy, irisW, h, irisColor);
      px(ctx, irisX, icy + h - 1, irisW, 1, shadeColor(irisColor, 42)); // lower iris glow
      // Deep pupil
      const pupW = Math.max(2, irisW - 2);
      px(ctx, irisX + 1, icy + 1, pupW, Math.max(1, h - 2), INK);
      // Crisp 2x2 primary + 1x1 secondary catchlights!
      px(ctx, irisX, icy, 2, 2, '#FFFFFF');
      if (h >= 4) {
        px(ctx, irisX + irisW - 1, icy + h - 2, 1, 1, '#FFFFFF');
      }
      // Subtle lower lash line
      px(ctx, ex + 1, icy + h, Math.max(2, w - 2), 1, shadeColor(irisColor, -70));
    }

    if (brows) {
      if (fierce) {
        // Intense angled comic-book heroic brow
        const innerX = side === 1 ? ex - 1 : ex + w - 3;
        const outerX = side === 1 ? ex + 3 : ex - 1;
        px(ctx, innerX, icy - 3, 4, 2, browColor);
        px(ctx, outerX, icy - 5, Math.max(4, w - 2), 2, browColor);
      } else {
        px(ctx, ex, icy - 4, w, 2, browColor);
      }
    }
  }
}

/**
 * Draws crisp high-res symmetrical Marvel mask lenses (Spider-Man big sweeping lenses,
 * Deadpool, Iron Man angled trapezoid optics, Black Panther feline optics, Wolverine, Daredevil, Ant-Man).
 */
export function drawPixelLenses(
  ctx: CanvasRenderingContext2D,
  opts: {
    cy: number;
    spacing: number;
    w: number;
    h: number;
    color: string;
    rimColor?: string;
    teardrop?: boolean;
    slanted?: boolean;
  },
): void {
  const { cy, spacing, w, h, color, rimColor = INK, teardrop = false, slanted = true } = opts;
  const icy = Math.round(cy);

  if (teardrop) {
    // Iconic bold comic-book Spider-Man / Iron Spider / Miles teardrop lens polygon!
    const lensPts: Array<[number, number]> = [
      [spacing, icy + Math.round(h * 0.35)],
      [spacing + Math.round(w * 0.22), icy - Math.round(h * 0.2)],
      [spacing + Math.round(w * 0.78), icy - Math.round(h * 0.65)],
      [spacing + w + 1, icy - Math.round(h * 0.55)],
      [spacing + w, icy + Math.round(h * 0.25)],
      [spacing + Math.round(w * 0.45), icy + Math.round(h * 0.58)],
    ];
    // Thick dramatic comic black/gold rim
    const rimPts: Array<[number, number]> = [
      [spacing - 2, icy + Math.round(h * 0.42)],
      [spacing + Math.round(w * 0.16), icy - Math.round(h * 0.38)],
      [spacing + Math.round(w * 0.8), icy - Math.round(h * 0.88)],
      [spacing + w + 3, icy - Math.round(h * 0.7)],
      [spacing + w + 2, icy + Math.round(h * 0.36)],
      [spacing + Math.round(w * 0.45), icy + Math.round(h * 0.78)],
    ];
    fillPixelPoly(ctx, rimPts, makeRamp(rimColor), { outline: false, shade: false, mirror: true });
    fillPixelPoly(ctx, lensPts, makeRamp(color), { outline: false, shade: false, mirror: true });
    // Crisp white upper-lens reflection strip
    symPx(ctx, spacing + Math.round(w * 0.38), icy - Math.round(h * 0.28), Math.max(2, Math.round(w * 0.42)), 2, '#FFFFFF');
    return;
  }

  if (slanted) {
    const rimPts: Array<[number, number]> = [
      [spacing - 1, icy + 2],
      [spacing + 1, icy - 1],
      [spacing + w + 1, icy - 3],
      [spacing + w + 1, icy + h - 1],
      [spacing + 2, icy + h + 1],
    ];
    const innerPts: Array<[number, number]> = [
      [spacing + 1, icy + 1],
      [spacing + 2, icy],
      [spacing + w, icy - 2],
      [spacing + w, icy + h - 2],
      [spacing + 2, icy + h],
    ];
    fillPixelPoly(ctx, rimPts, makeRamp(rimColor), { outline: false, shade: false, mirror: true });
    fillPixelPoly(ctx, innerPts, makeRamp(color), { outline: false, shade: false, mirror: true });
    symPx(ctx, spacing + 3, icy, Math.max(2, w - 5), 1, '#FFFFFF');
    return;
  }

  for (const side of [-1, 1] as const) {
    const x0 = side === 1 ? spacing : -spacing - w;
    px(ctx, x0 - 1, icy - 1, w + 2, h + 2, rimColor);
    px(ctx, x0, icy, w, h, color);
    px(ctx, x0 + 2, icy + 1, Math.max(2, w - 4), 1, '#FFFFFF');
  }
}

/**
 * Draws crisp high-res 2D pixel-art mouths & nose bridge (nose shadow gives huge face readability!).
 */
export function drawPixelMouth(
  ctx: CanvasRenderingContext2D,
  style: 'grin' | 'smirk' | 'stern' | 'roar' | 'lip',
  cy: number,
  accentColor = '#DC2626',
): void {
  const icy = Math.round(cy);
  // Subtle crisp 2px nose bridge/tip shadow right above mouth for clear comic-book facial proportions
  px(ctx, -1, icy - 5, 2, 1, 'rgba(7, 11, 20, 0.28)');

  if (style === 'grin') {
    px(ctx, -6, icy, 12, 1, INK);
    px(ctx, -5, icy + 1, 10, 2, '#FFFFFF');
    px(ctx, -5, icy + 3, 10, 1, INK);
    px(ctx, -6, icy - 1, 1, 1, INK);
    px(ctx, 5, icy - 1, 1, 1, INK);
  } else if (style === 'smirk') {
    px(ctx, -5, icy + 1, 8, 1, INK);
    px(ctx, 2, icy, 4, 1, INK);
    px(ctx, 5, icy - 1, 2, 1, INK);
    px(ctx, -2, icy + 3, 4, 1, 'rgba(7, 11, 20, 0.25)');
  } else if (style === 'stern') {
    px(ctx, -6, icy + 1, 12, 1, INK);
    px(ctx, -6, icy + 2, 1, 1, INK);
    px(ctx, 5, icy + 2, 1, 1, INK);
    px(ctx, -2, icy + 3, 4, 1, 'rgba(7, 11, 20, 0.24)');
  } else if (style === 'lip') {
    px(ctx, -4, icy, 8, 1, accentColor);
    px(ctx, -5, icy + 1, 10, 1, accentColor);
    px(ctx, -3, icy + 2, 6, 1, shadeColor(accentColor, -28));
    px(ctx, -1, icy + 1, 3, 1, shadeColor(accentColor, 48));
  } else if (style === 'roar') {
    px(ctx, -9, icy - 1, 18, 9, INK);
    px(ctx, -8, icy, 16, 7, '#450A0A');
    // Upper & lower clenched white comic teeth with crisp tooth separators
    px(ctx, -8, icy, 16, 2, '#F8FAFC');
    px(ctx, -7, icy + 5, 14, 2, '#F8FAFC');
    for (const tx of [-4, 0, 4]) {
      px(ctx, tx, icy, 1, 2, '#CBD5E1');
      px(ctx, tx, icy + 5, 1, 2, '#CBD5E1');
    }
  }
}

/**
 * Draws crisp high-res symmetrical 2D pixel ears on bare-headed characters.
 */
export function drawPixelEars(
  ctx: CanvasRenderingContext2D,
  hw: number,
  cy: number,
  skinRamp: ShadeRamp,
  pointed = false,
): void {
  const icy = Math.round(cy);
  if (pointed) {
    fillPixelPoly(
      ctx,
      [
        [hw - 1, icy - 3],
        [hw + 8, icy - 7],
        [hw + 5, icy + 2],
        [hw - 1, icy + 4],
      ],
      skinRamp,
      { mirror: true },
    );
  } else {
    symPx(ctx, hw, icy - 3, 4, 8, INK);
    symPx(ctx, hw, icy - 2, 3, 6, skinRamp.base);
    symPx(ctx, hw + 1, icy - 1, 1, 4, skinRamp.dark);
  }
}
