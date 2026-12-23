// High-performance FIFA / EA FC Broadcast Stadium, Ice-Arena, Tactical Radar & On-Pitch Graphics Renderer
// Offscreen-cached static stadium layer + zero-GC per-frame broadcast overlays for locked 60fps on mobile & desktop.

export interface StadiumDimensions {
  WORLD_W: number;
  WORLD_H: number;
  ICE_LEFT: number;
  ICE_RIGHT: number;
  ICE_TOP: number;
  ICE_BOTTOM: number;
  FIELD_LEFT: number;
  FIELD_RIGHT: number;
  FIELD_TOP: number;
  FIELD_BOTTOM: number;
  GOAL_LINE_LEFT: number;
  GOAL_LINE_RIGHT: number;
  GOAL_DEPTH: number;
  GOAL_HALF_H: number;
  GK_BOX_W: number;
  GK_BOX_HALF_H: number;
}

export interface SkateMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  createdAt: number;
  alpha: number;
  width: number;
}

export interface GoalNetRipple {
  side: 'left' | 'right';
  impactY: number;
  startedAt: number;
}

export interface RadarSkaterDot {
  x: number;
  y: number;
  team: 'player' | 'ai';
  isGoalkeeper: boolean;
  isControlled: boolean;
  penalized: boolean;
}

// Deterministic pseudo-random helper so stadium seats & ice grain look organic and identical every frame
function hash2d(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const CROWD_JERSEY_PALETTE = [
  '#1D4ED8',
  '#2563EB',
  '#38BDF8',
  '#DC2626',
  '#E11D48',
  '#F59E0B',
  '#E2E8F0',
  '#94A3B8',
  '#0F766E',
  '#7C3AED',
  '#F8FAFC',
  '#334155',
];

const LED_SPONSOR_TEXTS = [
  'AVENGERS CHAMPIONS ARENA',
  'STARK INDUSTRIES',
  'WAKANDA AIRWAYS',
  'ASGARD CUP',
  'S.H.I.E.L.D. BROADCAST',
  'PYM TECH SPORTS',
];

/**
 * Builds the static photorealistic FIFA-style broadcast arena offscreen ONCE.
 * Includes tiered stadium stands, crowd silhouettes, LED ad boards, realistic layered ice surface
 * with Zamboni sheen & subtle skate grain, crisp broadcast markings, penalty arcs, creases,
 * center crest watermark, corner flags with ground shadows, and stadium floodlight ambience.
 */
export function buildFifaStadiumCache(d: StadiumDimensions): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = d.WORLD_W;
  off.height = d.WORLD_H;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  ctx.imageSmoothingEnabled = true;
  const cx = d.WORLD_W / 2;
  const cy = d.WORLD_H / 2;
  const fieldW = d.FIELD_RIGHT - d.FIELD_LEFT;
  const fieldH = d.FIELD_BOTTOM - d.FIELD_TOP;

  // 1. Deep stadium architectural bowl background
  const bowlGrad = ctx.createRadialGradient(cx, cy, 240, cx, cy, d.WORLD_W * 0.68);
  bowlGrad.addColorStop(0, '#0F1C2E');
  bowlGrad.addColorStop(0.65, '#091220');
  bowlGrad.addColorStop(1, '#040811');
  ctx.fillStyle = bowlGrad;
  ctx.fillRect(0, 0, d.WORLD_W, d.WORLD_H);

  // 2. Multi-tiered Stadium Bleachers + Realistic Seated Spectators (Top, Bottom, Left, Right)
  const drawHorizontalStands = (yStart: number, yEnd: number, isTop: boolean) => {
    const h = yEnd - yStart;
    const rows = 4;
    const rowH = h / rows;

    // Concrete deck base
    ctx.fillStyle = '#0D1726';
    ctx.fillRect(0, yStart, d.WORLD_W, h);

    for (let r = 0; r < rows; r++) {
      const ry = isTop ? yStart + r * rowH : yEnd - (r + 1) * rowH;
      const depthShade = 0.35 + (r / rows) * 0.45;
      ctx.fillStyle = `rgba(30, 46, 70, ${depthShade.toFixed(2)})`;
      ctx.fillRect(0, ry, d.WORLD_W, rowH - 1.5);

      // Step divider shadow
      ctx.fillStyle = 'rgba(2, 6, 15, 0.72)';
      ctx.fillRect(0, ry + rowH - 1.5, d.WORLD_W, 1.5);

      // Spectators & seats along row (leave concrete stair aisles every 220px)
      for (let sx = 24; sx < d.WORLD_W - 24; sx += 15) {
        if (sx % 220 < 18) continue; // concrete aisle stairs
        const hVal = hash2d(sx, r * 17 + (isTop ? 1 : 9));
        // Seat shell
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(sx, ry + 2, 10, rowH - 4);
        // Spectator seated (~84% stadium fill!)
        if (hVal < 0.84) {
          const jersey = CROWD_JERSEY_PALETTE[Math.floor(hash2d(sx * 3, r + 5) * CROWD_JERSEY_PALETTE.length)];
          ctx.fillStyle = jersey;
          ctx.globalAlpha = 0.48 + (r / rows) * 0.35;
          ctx.beginPath();
          ctx.roundRect(sx + 1, ry + 3, 8, Math.max(4, rowH - 5), 2);
          ctx.fill();
          // Subtle head silhouette
          ctx.fillStyle = hVal < 0.35 ? '#CBD5E1' : hVal < 0.62 ? '#D6B89C' : '#8D6E63';
          ctx.beginPath();
          ctx.arc(sx + 5, ry + 3.5, 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }

    // Concrete stairways with subtle yellow safety strips
    for (let ax = 220; ax < d.WORLD_W - 100; ax += 220) {
      ctx.fillStyle = '#162235';
      ctx.fillRect(ax, yStart, 16, h);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      for (let sy = yStart + 3; sy < yEnd - 2; sy += 6) {
        ctx.fillRect(ax + 2, sy, 12, 1.5);
      }
    }
  };

  drawHorizontalStands(0, d.ICE_TOP - 18, true);
  drawHorizontalStands(d.ICE_BOTTOM + 18, d.WORLD_H, false);

  // Side stands behind both goals
  const drawSideStands = (xStart: number, xEnd: number) => {
    const w = xEnd - xStart;
    ctx.fillStyle = '#0D1726';
    ctx.fillRect(xStart, d.ICE_TOP - 16, w, d.ICE_BOTTOM - d.ICE_TOP + 32);
    for (let col = 0; col < 3; col++) {
      const colX = xStart + col * (w / 3);
      ctx.fillStyle = `rgba(30, 46, 70, ${(0.35 + col * 0.16).toFixed(2)})`;
      ctx.fillRect(colX, d.ICE_TOP - 14, w / 3 - 2, d.ICE_BOTTOM - d.ICE_TOP + 28);
      for (let sy = d.ICE_TOP; sy < d.ICE_BOTTOM; sy += 15) {
        if (hash2d(colX, sy) < 0.8) {
          const jersey = CROWD_JERSEY_PALETTE[Math.floor(hash2d(sy, col + 11) * CROWD_JERSEY_PALETTE.length)];
          ctx.fillStyle = jersey;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.arc(colX + w / 6, sy + 5, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  };
  drawSideStands(0, d.ICE_LEFT - 18);
  drawSideStands(d.ICE_RIGHT + 18, d.WORLD_W);

  // 3. Digital LED Perimeter Advertising Boards (Top & Bottom) + Metallic Rink Dasher Frame
  // Outer protective structural wall
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(
    d.ICE_LEFT - 18,
    d.ICE_TOP - 18,
    d.ICE_RIGHT - d.ICE_LEFT + 36,
    d.ICE_BOTTOM - d.ICE_TOP + 36,
    14,
  );
  ctx.fill();

  // Digital LED perimeter strip along top & bottom dasher boards
  const drawLedBoard = (yPos: number) => {
    const boardW = d.ICE_RIGHT - d.ICE_LEFT;
    const segCount = 6;
    const segW = boardW / segCount;
    for (let i = 0; i < segCount; i++) {
      const bx = d.ICE_LEFT + i * segW;
      const isBlue = i % 2 === 0;
      const grad = ctx.createLinearGradient(bx, yPos, bx + segW, yPos);
      if (isBlue) {
        grad.addColorStop(0, '#0B3B8C');
        grad.addColorStop(0.5, '#1D4ED8');
        grad.addColorStop(1, '#0F2E6E');
      } else {
        grad.addColorStop(0, '#111827');
        grad.addColorStop(0.5, '#1E293B');
        grad.addColorStop(1, '#0F172A');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(bx + 1, yPos, segW - 2, 12);

      // Subtle LED accent strip
      ctx.fillStyle = isBlue ? '#38BDF8' : '#F59E0B';
      ctx.fillRect(bx + 2, yPos, segW - 4, 1.5);

      ctx.fillStyle = isBlue ? '#E0F2FE' : '#FDE68A';
      ctx.font = '700 8px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(LED_SPONSOR_TEXTS[i % LED_SPONSOR_TEXTS.length], bx + segW / 2, yPos + 6.5);
    }
  };
  drawLedBoard(d.ICE_TOP - 16);
  drawLedBoard(d.ICE_BOTTOM + 4);

  // Inner crisp dasher board trim (white plexiglass rim with subtle shadow)
  ctx.fillStyle = '#E2EEF8';
  ctx.beginPath();
  ctx.roundRect(
    d.ICE_LEFT - 5,
    d.ICE_TOP - 5,
    d.ICE_RIGHT - d.ICE_LEFT + 10,
    d.ICE_BOTTOM - d.ICE_TOP + 10,
    10,
  );
  ctx.fill();

  // 4. Photorealistic Broadcast Ice Surface (Clipped to inner rink)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(d.ICE_LEFT, d.ICE_TOP, d.ICE_RIGHT - d.ICE_LEFT, d.ICE_BOTTOM - d.ICE_TOP, 8);
  ctx.clip();

  // Base cool architectural stadium ice gradient (slightly brighter at center under arena rigging)
  const iceGrad = ctx.createRadialGradient(cx, cy, 80, cx, cy, fieldW * 0.65);
  iceGrad.addColorStop(0, '#EBF7FF');
  iceGrad.addColorStop(0.55, '#D7EEFD');
  iceGrad.addColorStop(1, '#BCE0F7');
  ctx.fillStyle = iceGrad;
  ctx.fillRect(d.ICE_LEFT, d.ICE_TOP, d.ICE_RIGHT - d.ICE_LEFT, d.ICE_BOTTOM - d.ICE_TOP);

  // Alternating FIFA/NHL Broadcast Ice-Resurfacer (Zamboni) vertical bands
  const bandW = fieldW / 12;
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(d.FIELD_LEFT + i * bandW, d.ICE_TOP, bandW, d.ICE_BOTTOM - d.ICE_TOP);
    } else {
      ctx.fillStyle = 'rgba(14, 116, 144, 0.045)';
      ctx.fillRect(d.FIELD_LEFT + i * bandW, d.ICE_TOP, bandW, d.ICE_BOTTOM - d.ICE_TOP);
    }
  }

  // Subtle organic micro-ice scratches & crystalline sheen (baked into cache — 0 runtime cost!)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 140; i++) {
    const sx = d.ICE_LEFT + hash2d(i, 1.3) * (d.ICE_RIGHT - d.ICE_LEFT);
    const sy = d.ICE_TOP + hash2d(i, 4.7) * (d.ICE_BOTTOM - d.ICE_TOP);
    const ang = (hash2d(i, 9.1) - 0.5) * 1.4;
    const len = 16 + hash2d(i, 2.8) * 44;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();
  }

  // Outer run-off apron (slightly darker ice margin outside touchlines & endlines)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.11)';
  ctx.fillRect(d.ICE_LEFT, d.ICE_TOP, d.ICE_RIGHT - d.ICE_LEFT, d.FIELD_TOP - d.ICE_TOP);
  ctx.fillRect(d.ICE_LEFT, d.FIELD_BOTTOM, d.ICE_RIGHT - d.ICE_LEFT, d.ICE_BOTTOM - d.FIELD_BOTTOM);
  ctx.fillRect(d.ICE_LEFT, d.FIELD_TOP, d.FIELD_LEFT - d.ICE_LEFT, d.FIELD_BOTTOM - d.FIELD_TOP);
  ctx.fillRect(d.FIELD_RIGHT, d.FIELD_TOP, d.ICE_RIGHT - d.FIELD_RIGHT, d.FIELD_BOTTOM - d.FIELD_TOP);

  // Subtle drop shadow cast by dasher boards onto ice edges
  const topBoardShadow = ctx.createLinearGradient(0, d.ICE_TOP, 0, d.ICE_TOP + 24);
  topBoardShadow.addColorStop(0, 'rgba(15, 23, 42, 0.28)');
  topBoardShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = topBoardShadow;
  ctx.fillRect(d.ICE_LEFT, d.ICE_TOP, d.ICE_RIGHT - d.ICE_LEFT, 24);

  const botBoardShadow = ctx.createLinearGradient(0, d.ICE_BOTTOM - 18, 0, d.ICE_BOTTOM);
  botBoardShadow.addColorStop(0, 'rgba(15, 23, 42, 0)');
  botBoardShadow.addColorStop(1, 'rgba(15, 23, 42, 0.2)');
  ctx.fillStyle = botBoardShadow;
  ctx.fillRect(d.ICE_LEFT, d.ICE_BOTTOM - 18, d.ICE_RIGHT - d.ICE_LEFT, 18);

  // 5. Under-Ice Painted Markings (Slightly translucent like real ice painted under a clear coat!)
  ctx.save();

  // Center ice Avengers Champions geometric emblem watermark (under ice coat)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 0.13;
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1D4ED8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.stroke();
  // Clean geometric "A" shield mark in center circle
  ctx.fillStyle = '#1E3A8A';
  ctx.font = '800 94px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('A', 0, 4);
  ctx.restore();

  // Blue Zone Lines (tactical hockey thirds painted cleanly under clear ice)
  const blue1 = d.FIELD_LEFT + fieldW * 0.34;
  const blue2 = d.FIELD_LEFT + fieldW * 0.66;
  ctx.fillStyle = 'rgba(37, 99, 235, 0.42)';
  ctx.fillRect(blue1 - 3, d.FIELD_TOP, 7, fieldH);
  ctx.fillRect(blue2 - 3, d.FIELD_TOP, 7, fieldH);

  // Center Line (sleek FIFA/Broadcast crisp red-white hairline)
  ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
  ctx.fillRect(cx - 3, d.FIELD_TOP, 6, fieldH);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  for (let ry = d.FIELD_TOP + 6; ry < d.FIELD_BOTTOM - 6; ry += 22) {
    ctx.fillRect(cx - 1.5, ry, 3, 10);
  }

  // Center Circle + Kickoff Spot
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // 4 Offensive/Defensive Faceoff Circles (subtle broadcast red under ice)
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.38)';
  ctx.lineWidth = 2.5;
  const fSpots = [
    [d.GOAL_LINE_LEFT + 240, d.FIELD_TOP + 185],
    [d.GOAL_LINE_LEFT + 240, d.FIELD_BOTTOM - 185],
    [d.GOAL_LINE_RIGHT - 240, d.FIELD_TOP + 185],
    [d.GOAL_LINE_RIGHT - 240, d.FIELD_BOTTOM - 185],
  ];
  for (const [fx, fy] of fSpots) {
    ctx.beginPath();
    ctx.arc(fx, fy, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220, 38, 38, 0.52)';
    ctx.beginPath();
    ctx.arc(fx, fy, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // FIFA-style Penalty Areas ("el área") + Penalty Arc ("la media luna") + Penalty Spots
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 4;
  ctx.strokeRect(d.FIELD_LEFT, cy - d.GK_BOX_HALF_H, d.GK_BOX_W, d.GK_BOX_HALF_H * 2);
  ctx.strokeRect(
    d.FIELD_RIGHT - d.GK_BOX_W,
    cy - d.GK_BOX_HALF_H,
    d.GK_BOX_W,
    d.GK_BOX_HALF_H * 2,
  );

  // Subtle tinted inner box highlights
  ctx.fillStyle = 'rgba(30, 64, 175, 0.045)';
  ctx.fillRect(d.FIELD_LEFT, cy - d.GK_BOX_HALF_H, d.GK_BOX_W, d.GK_BOX_HALF_H * 2);
  ctx.fillRect(
    d.FIELD_RIGHT - d.GK_BOX_W,
    cy - d.GK_BOX_HALF_H,
    d.GK_BOX_W,
    d.GK_BOX_HALF_H * 2,
  );

  // Penalty Arcs ("D")
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(d.FIELD_LEFT + 150, cy, 94, -0.74, 0.74);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(d.FIELD_RIGHT - 150, cy, 94, Math.PI - 0.74, Math.PI + 0.74);
  ctx.stroke();

  // Penalty spots
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(d.FIELD_LEFT + 150, cy, 5.5, 0, Math.PI * 2);
  ctx.arc(d.FIELD_RIGHT - 150, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Goal Creases (broadcast translucent ice-blue D-crease)
  const leftCreaseGrad = ctx.createRadialGradient(d.GOAL_LINE_LEFT, cy, 8, d.GOAL_LINE_LEFT, cy, 78);
  leftCreaseGrad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  leftCreaseGrad.addColorStop(1, 'rgba(14, 165, 233, 0.16)');
  ctx.fillStyle = leftCreaseGrad;
  ctx.beginPath();
  ctx.arc(d.GOAL_LINE_LEFT, cy, 78, -Math.PI / 2, Math.PI / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  const rightCreaseGrad = ctx.createRadialGradient(d.GOAL_LINE_RIGHT, cy, 8, d.GOAL_LINE_RIGHT, cy, 78);
  rightCreaseGrad.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
  rightCreaseGrad.addColorStop(1, 'rgba(14, 165, 233, 0.16)');
  ctx.fillStyle = rightCreaseGrad;
  ctx.beginPath();
  ctx.arc(d.GOAL_LINE_RIGHT, cy, 78, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Crisp White Broadcast Perimeter Touchlines & Endlines
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 5;
  ctx.strokeRect(d.FIELD_LEFT, d.FIELD_TOP, fieldW, fieldH);

  // Goal lines (subtle red broadcast line directly on the goal mouth)
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(d.GOAL_LINE_LEFT - 2, cy - d.GOAL_HALF_H, 4, d.GOAL_HALF_H * 2);
  ctx.fillRect(d.GOAL_LINE_RIGHT - 2, cy - d.GOAL_HALF_H, 4, d.GOAL_HALF_H * 2);

  // 4 Corner Quarter-Circle Arcs + Realistic Corner Flags with Ground Shadows
  const cornerR = 34;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(d.FIELD_LEFT, d.FIELD_TOP, cornerR, 0, Math.PI / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(d.FIELD_RIGHT, d.FIELD_TOP, cornerR, Math.PI / 2, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(d.FIELD_LEFT, d.FIELD_BOTTOM, cornerR, -Math.PI / 2, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(d.FIELD_RIGHT, d.FIELD_BOTTOM, cornerR, Math.PI, (Math.PI * 3) / 2);
  ctx.stroke();

  const corners: Array<[number, number, number]> = [
    [d.FIELD_LEFT, d.FIELD_TOP, 1],
    [d.FIELD_RIGHT, d.FIELD_TOP, -1],
    [d.FIELD_LEFT, d.FIELD_BOTTOM, 1],
    [d.FIELD_RIGHT, d.FIELD_BOTTOM, -1],
  ];
  for (const [fx, fy, dir] of corners) {
    // Soft diagonal flag shadow on ice
    ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + dir * 16, fy + 6);
    ctx.lineTo(fx + dir * 14, fy + 10);
    ctx.closePath();
    ctx.fill();
    // Pole
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(fx - 1.5, fy - 18, 3, 20);
    // Pennant
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(fx + 1.5, fy - 18);
    ctx.lineTo(fx + 1.5 + dir * 13, fy - 14);
    ctx.lineTo(fx + 1.5, fy - 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 6. Realistic Stadium Floodlight Specular Reflections on Ice
  const spotCoords = [
    [d.FIELD_LEFT + fieldW * 0.22, d.FIELD_TOP + fieldH * 0.26],
    [d.FIELD_RIGHT - fieldW * 0.22, d.FIELD_TOP + fieldH * 0.26],
    [d.FIELD_LEFT + fieldW * 0.22, d.FIELD_BOTTOM - fieldH * 0.26],
    [d.FIELD_RIGHT - fieldW * 0.22, d.FIELD_BOTTOM - fieldH * 0.26],
  ];
  for (const [lx, ly] of spotCoords) {
    const sheen = ctx.createRadialGradient(lx, ly, 12, lx, ly, 230);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
    sheen.addColorStop(0.5, 'rgba(224, 242, 254, 0.08)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.arc(lx, ly, 230, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // end ice clip

  // 7. 4 Corner Stadium Floodlight Towers (subtle glowing optical flares at corners)
  const towerSpots = [
    [22, 18],
    [d.WORLD_W - 22, 18],
    [22, d.WORLD_H - 18],
    [d.WORLD_W - 22, d.WORLD_H - 18],
  ];
  for (const [tx, ty] of towerSpots) {
    const glow = ctx.createRadialGradient(tx, ty, 3, tx, ty, 110);
    glow.addColorStop(0, 'rgba(255, 251, 235, 0.72)');
    glow.addColorStop(0.25, 'rgba(186, 230, 253, 0.24)');
    glow.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, ty, 110, 0, Math.PI * 2);
    ctx.fill();
  }

  return off;
}

/**
 * Draws realistic 3D-perspective FIFA/NHL Goal Cages with animated net billowing when a goal is scored!
 */
export function drawRealisticGoalNets(
  ctx: CanvasRenderingContext2D,
  d: StadiumDimensions,
  now: number,
  ripple: GoalNetRipple | null,
): void {
  const cy = d.WORLD_H / 2;

  const drawOneNet = (isLeft: boolean) => {
    const gx = isLeft ? d.GOAL_LINE_LEFT - d.GOAL_DEPTH : d.GOAL_LINE_RIGHT;
    const gy = cy - d.GOAL_HALF_H;
    const gh = d.GOAL_HALF_H * 2;
    const gw = d.GOAL_DEPTH;

    // Compute live elastic net billow if this goal was just scored on!
    let rippleAmp = 0;
    let rippleY = cy;
    if (ripple && ((isLeft && ripple.side === 'left') || (!isLeft && ripple.side === 'right'))) {
      const elapsed = (now - ripple.startedAt) / 1000;
      if (elapsed >= 0 && elapsed < 1.8) {
        rippleAmp = Math.sin(elapsed * 18) * Math.exp(-elapsed * 2.4) * 14;
        rippleY = ripple.impactY;
      }
    }

    ctx.save();

    // Soft interior turf/ice shadow inside goal cage
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.beginPath();
    ctx.roundRect(gx, gy, gw, gh, isLeft ? [12, 0, 0, 12] : [0, 12, 12, 0]);
    ctx.fill();

    // Semi-transparent white net backdrop with depth gradient
    const netGrad = ctx.createLinearGradient(
      isLeft ? gx : gx + gw,
      cy,
      isLeft ? gx + gw : gx,
      cy,
    );
    netGrad.addColorStop(0, 'rgba(226, 232, 240, 0.78)');
    netGrad.addColorStop(1, 'rgba(248, 250, 252, 0.38)');
    ctx.fillStyle = netGrad;
    ctx.beginPath();
    const backX = isLeft ? gx : gx + gw;
    const frontX = isLeft ? d.GOAL_LINE_LEFT : d.GOAL_LINE_RIGHT;
    const backShift = isLeft ? -rippleAmp : rippleAmp;
    ctx.moveTo(frontX, gy);
    ctx.lineTo(backX, gy + 6);
    ctx.quadraticCurveTo(backX + backShift * 1.4, rippleY, backX, gy + gh - 6);
    ctx.lineTo(frontX, gy + gh);
    ctx.closePath();
    ctx.fill();

    // Realistic diamond/square net mesh lines (warped smoothly by goal impact!)
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.lineWidth = 1.25;
    // Horizontal mesh cords
    for (let my = gy + 10; my < gy + gh - 6; my += 11) {
      const distFactor = Math.max(0, 1 - Math.abs(my - rippleY) / (d.GOAL_HALF_H * 1.25));
      const bx = backX + backShift * distFactor;
      ctx.beginPath();
      ctx.moveTo(frontX, my);
      ctx.lineTo(bx, my);
      ctx.stroke();
    }
    // Vertical mesh cords
    const steps = 4;
    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const mxBase = frontX + (backX - frontX) * t;
      ctx.beginPath();
      ctx.moveTo(mxBase, gy + t * 5);
      ctx.quadraticCurveTo(
        mxBase + backShift * t * 1.3,
        rippleY,
        mxBase,
        gy + gh - t * 5,
      );
      ctx.stroke();
    }

    // Metallic red/chrome goal frame stanchions & posts
    ctx.strokeStyle = '#991B1B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(frontX, gy);
    ctx.lineTo(backX + (isLeft ? 3 : -3), gy + 6);
    ctx.lineTo(backX + (isLeft ? 3 : -3), gy + gh - 6);
    ctx.lineTo(frontX, gy + gh);
    ctx.stroke();

    // Bright broadcast specular highlight along steel frame
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Goal post caps (top & bottom cylindrical posts)
    const postX = isLeft ? d.GOAL_LINE_LEFT : d.GOAL_LINE_RIGHT;
    for (const py of [gy, gy + gh]) {
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(postX, py, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(postX, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FECACA';
      ctx.beginPath();
      ctx.arc(postX - 1.5, py - 1.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Goal celebration red lamp glow behind the net when scored!
    if (ripple && ((isLeft && ripple.side === 'left') || (!isLeft && ripple.side === 'right'))) {
      const elapsed = (now - ripple.startedAt) / 1000;
      if (elapsed >= 0 && elapsed < 2.2) {
        const strobe = 0.5 + 0.5 * Math.sin(elapsed * 22);
        const lampX = isLeft ? gx - 12 : gx + gw + 12;
        const lampGlow = ctx.createRadialGradient(lampX, cy, 4, lampX, cy, 85);
        lampGlow.addColorStop(0, `rgba(239, 68, 68, ${(0.85 * strobe).toFixed(2)})`);
        lampGlow.addColorStop(0.5, `rgba(251, 191, 36, ${(0.35 * strobe).toFixed(2)})`);
        lampGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = lampGlow;
        ctx.beginPath();
        ctx.arc(lampX, cy, 85, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  };

  drawOneNet(true);
  drawOneNet(false);
}

/**
 * Draws subtle camera flashes in the stadium stands during goals & big shots for authentic TV atmosphere.
 */
export function drawStadiumCameraFlashes(
  ctx: CanvasRenderingContext2D,
  d: StadiumDimensions,
  now: number,
  excited: boolean,
): void {
  const count = excited ? 14 : 3;
  const bucket = Math.floor(now / (excited ? 90 : 320));
  ctx.save();
  for (let i = 0; i < count; i++) {
    const r1 = hash2d(bucket + i * 13, 7.1);
    const r2 = hash2d(bucket + i * 29, 3.4);
    const onTop = r2 < 0.5;
    const fx = 50 + r1 * (d.WORLD_W - 100);
    const fy = onTop
      ? 10 + hash2d(i, bucket) * (d.ICE_TOP - 32)
      : d.ICE_BOTTOM + 24 + hash2d(bucket, i) * (d.WORLD_H - d.ICE_BOTTOM - 36);
    const radius = excited ? 16 : 10;
    const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, radius);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    g.addColorStop(0.4, 'rgba(186, 230, 253, 0.35)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fx, fy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws persistent fading skate-blade ice grooves (ring buffer).
 */
export function drawSkateMarks(
  ctx: CanvasRenderingContext2D,
  marks: SkateMark[],
  now: number,
): void {
  if (marks.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i];
    const age = (now - m.createdAt) / 1000;
    if (age >= 5.5) continue;
    const fade = (1 - age / 5.5) * m.alpha;
    ctx.strokeStyle = `rgba(255, 255, 255, ${fade.toFixed(3)})`;
    ctx.lineWidth = m.width;
    ctx.beginPath();
    ctx.moveTo(m.x1, m.y1);
    ctx.lineTo(m.x2, m.y2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the sleek FIFA / EA FC Broadcast Tactical Radar at bottom-center of the viewport.
 */
export function drawFifaTacticalRadar(
  ctx: CanvasRenderingContext2D,
  targetW: number,
  targetH: number,
  dpr: number,
  compact: boolean,
  d: StadiumDimensions,
  skaters: RadarSkaterDot[],
  puck: { x: number; y: number; z: number },
  localTeam: 'player' | 'ai',
  now: number,
): void {
  const radarW = (compact ? 142 : 210) * dpr;
  const radarH = (compact ? 72 : 106) * dpr;
  const rx = (targetW - radarW) / 2;
  const ry = targetH - radarH - (compact ? 7 : 14) * dpr;

  const fieldW = d.FIELD_RIGHT - d.FIELD_LEFT;
  const fieldH = d.FIELD_BOTTOM - d.FIELD_TOP;
  const mapX = (wx: number) =>
    rx + 5 * dpr + Math.max(0, Math.min(1, (wx - d.FIELD_LEFT) / fieldW)) * (radarW - 10 * dpr);
  const mapY = (wy: number) =>
    ry + 5 * dpr + Math.max(0, Math.min(1, (wy - d.FIELD_TOP) / fieldH)) * (radarH - 10 * dpr);

  ctx.save();
  ctx.imageSmoothingEnabled = true;

  // Translucent EA FC dark slate broadcast radar housing
  ctx.fillStyle = 'rgba(7, 15, 29, 0.78)';
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.42)';
  ctx.lineWidth = 1.25 * dpr;
  ctx.beginPath();
  ctx.roundRect(rx, ry, radarW, radarH, 6 * dpr);
  ctx.fill();
  ctx.stroke();

  // Inner pitch lines
  const px = rx + 5 * dpr;
  const py = ry + 5 * dpr;
  const pw = radarW - 10 * dpr;
  const ph = radarH - 10 * dpr;

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.34)';
  ctx.lineWidth = 1 * dpr;
  ctx.strokeRect(px, py, pw, ph);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(px + pw / 2, py);
  ctx.lineTo(px + pw / 2, py + ph);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + pw / 2, py + ph / 2, ph * 0.17, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty boxes
  const boxW = (d.GK_BOX_W / fieldW) * pw;
  const boxH = ((d.GK_BOX_HALF_H * 2) / fieldH) * ph;
  ctx.strokeRect(px, py + (ph - boxH) / 2, boxW, boxH);
  ctx.strokeRect(px + pw - boxW, py + (ph - boxH) / 2, boxW, boxH);

  // Skater dots
  const dotR = (compact ? 2.8 : 3.6) * dpr;
  for (let i = 0; i < skaters.length; i++) {
    const sk = skaters[i];
    if (sk.penalized) continue;
    const dx = mapX(sk.x);
    const dy = mapY(sk.y);
    const isMine = sk.team === localTeam;

    if (sk.isControlled) {
      // Gold halo around active controlled player
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.6 * dpr;
      ctx.beginPath();
      ctx.arc(dx, dy, dotR + 2 * dpr, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = isMine ? (sk.isGoalkeeper ? '#34D399' : '#38BDF8') : sk.isGoalkeeper ? '#FB923C' : '#F43F5E';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 1 * dpr;
    ctx.beginPath();
    if (sk.isGoalkeeper) {
      ctx.rect(dx - dotR, dy - dotR, dotR * 2, dotR * 2);
    } else {
      ctx.arc(dx, dy, dotR, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
  }

  // Live pulsing ball/puck dot on radar
  const bx = mapX(puck.x);
  const by = mapY(puck.y);
  const pulse = 1 + Math.sin(now / 120) * 0.2;
  ctx.fillStyle = '#FACC15';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 1.2 * dpr;
  ctx.beginPath();
  ctx.arc(bx, by, (compact ? 2.6 : 3.2) * dpr * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}
