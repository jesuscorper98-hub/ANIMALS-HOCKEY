import type { AnimalPlayer } from '../types/game';
import {
  INK,
  drawPixelSteppedCurve,
  fillPixelPoly,
  makeRamp,
  pixelLine,
  pixelOval,
  px,
  shadeColor,
  shadedPixelBox,
  symPx,
} from './spriteArtPrimitives';

/**
 * High-Res 32-bit 2D Pixel-Art back gear (2x HD grid):
 * Flowing capes with gold/rune trims, Doctor Strange / Watcher mystical collars,
 * Phoenix blazing fire wings, Falcon Redwing mechanical feathers, Vulture turbine wings,
 * Wasp golden insect wings, Doc Ock 4 articulated tentacles, Iron Spider 4 golden waldoes,
 * Vibranium Shield, Deadpool crossed katanas, Hawkeye quiver, War Machine rotary gatling cannon,
 * Rocket fluffy ringed tail, and Venom/Carnage symbiote tendrils.
 */
export function drawBackGear(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  timeSec: number,
  bob: number,
  bulky: boolean,
): void {
  const c = player.costume;
  const id = player.id;
  const ibob = Math.round(bob);
  const sway = Math.round(Math.sin(timeSec * 3.2 + player.number * 0.6) * 4);

  // 1. Billowing sculpted 32-bit pixel-art Cape with pleats, specular folds & rune trim!
  if (c.capeColor) {
    const capeRamp = makeRamp(c.capeColor);
    const hw = bulky ? 31 : 27;
    const capePts: Array<[number, number]> = [
      [-hw + 6, -20 + ibob],
      [hw - 6, -20 + ibob],
      [hw + 8 + sway, 46 + ibob],
      [Math.round(hw * 0.45) + sway, 50 + ibob],
      [sway, 46 + ibob],
      [-Math.round(hw * 0.45) + sway, 50 + ibob],
      [-hw - 8 + sway, 46 + ibob],
    ];
    fillPixelPoly(ctx, capePts, capeRamp, { outline: true, shade: true });

    // Rich vertical comic-book cape pleats & highlights
    for (let dy = -12; dy <= 44; dy += 1) {
      const t = (dy + 12) / 56;
      const sx = Math.round(sway * t * t);
      const spread = 1 + t * 0.35;
      const y = dy + ibob;
      px(ctx, Math.round(-12 * spread) + sx, y, 2, 1, capeRamp.dark);
      px(ctx, Math.round(-10 * spread) + sx, y, 1, 1, capeRamp.light);
      px(ctx, Math.round(10 * spread) + sx, y, 2, 1, capeRamp.dark);
      px(ctx, Math.round(12 * spread) + sx, y, 1, 1, capeRamp.deep);
    }

    // Ornate golden rune hem for Doctor Strange, Odin, Heimdall, Loki, Thor, The Watcher!
    if (
      id === 'doctor-strange' ||
      id === 'the-watcher' ||
      id === 'odin' ||
      id === 'loki' ||
      id === 'heimdall'
    ) {
      const trim = id === 'loki' ? '#FACC15' : '#F59E0B';
      px(ctx, -hw - 4 + sway, 44 + ibob, (hw + 4) * 2, 2, trim);
    }

    // Iconic towering high upturned mystical collar (Doctor Strange & The Watcher!)
    if (c.capeCollar) {
      const trim = id === 'the-watcher' ? '#FACC15' : '#F59E0B';
      const collarPts: Array<[number, number]> = [
        [10, -20 + ibob],
        [24, -24 + ibob],
        [34, -46 + ibob],
        [24, -48 + ibob],
        [15, -34 + ibob],
      ];
      fillPixelPoly(ctx, collarPts, capeRamp, { outline: true, mirror: true });
      // Crisp gold trim along inner/outer collar edge
      pixelLine(ctx, 23, -47 + ibob, 33, -45 + ibob, trim, 2);
      pixelLine(ctx, -23, -47 + ibob, -33, -45 + ibob, trim, 2);
      pixelLine(ctx, 33, -45 + ibob, 23, -24 + ibob, trim, 2);
      pixelLine(ctx, -33, -45 + ibob, -23, -24 + ibob, trim, 2);
    }
  }

  // 2. Phoenix Force — HUGE blazing multi-layered fiery Phoenix wings!
  if (id === 'phoenix-force') {
    const flap = Math.round(Math.sin(timeSec * 5.0) * 4);
    const outerFire = makeRamp('#EA580C');
    const midFire = makeRamp('#F97316');
    const coreFire = makeRamp('#FDE047');

    // Primary towering upper flame pinion
    fillPixelPoly(
      ctx,
      [
        [12, -4 + ibob],
        [26, -24 + ibob + flap],
        [48, -42 + ibob + flap],
        [66, -48 + ibob + flap],
        [56, -26 + ibob + flap],
        [38, -10 + ibob + flap],
        [16, 4 + ibob],
      ],
      outerFire,
      { mirror: true },
    );
    // Mid-feathers fanning dramatically
    fillPixelPoly(
      ctx,
      [
        [14, 0 + ibob],
        [38, -14 + ibob + flap],
        [60, -20 + ibob + flap],
        [48, -2 + ibob + flap],
        [24, 10 + ibob],
      ],
      midFire,
      { mirror: true },
    );
    // Lower flame plume
    fillPixelPoly(
      ctx,
      [
        [14, 6 + ibob],
        [34, 4 + ibob + flap],
        [48, 12 + ibob + flap],
        [30, 18 + ibob + flap],
        [14, 14 + ibob],
      ],
      outerFire,
      { mirror: true },
    );
    // Blazing bright yellow-white inner Phoenix fire veins
    fillPixelPoly(
      ctx,
      [
        [16, -4 + ibob],
        [34, -22 + ibob + flap],
        [54, -36 + ibob + flap],
        [40, -14 + ibob + flap],
        [20, 2 + ibob],
      ],
      coreFire,
      { outline: false, mirror: true },
    );
    symPx(ctx, 26, -22 + ibob + flap, 10, 3, '#FFFFFF');
  }

  // 3. Mechanical / Insect HD Pixel Wings (Falcon, Vulture, Wasp)
  if (c.hasWings) {
    const flap = Math.round(
      Math.sin(timeSec * (id === 'wasp' ? 16 : 4.5)) * (id === 'wasp' ? 5 : 4),
    );
    const wingRamp = makeRamp(c.wingColor || '#94A3B8');

    if (id === 'wasp') {
      // Shimmering translucent-styled golden insect wings with dark venation!
      fillPixelPoly(
        ctx,
        [
          [12, -8 + ibob],
          [32, -30 + ibob + flap],
          [54, -34 + ibob + flap],
          [60, -22 + ibob + flap],
          [42, -8 + ibob + flap],
          [16, 0 + ibob],
        ],
        wingRamp,
        { mirror: true, metallic: true },
      );
      fillPixelPoly(
        ctx,
        [
          [12, 2 + ibob],
          [34, 4 + ibob - flap],
          [46, 14 + ibob - flap],
          [32, 20 + ibob - flap],
          [14, 10 + ibob],
        ],
        wingRamp,
        { mirror: true },
      );
      // Crisp insect wing veins
      pixelLine(ctx, 16, -8 + ibob, 52, -28 + ibob + flap, '#FFFFFF', 2);
      pixelLine(ctx, -16, -8 + ibob, -52, -28 + ibob + flap, '#FFFFFF', 2);
      pixelLine(ctx, 18, -4 + ibob, 46, -16 + ibob + flap, '#A16207', 1);
      pixelLine(ctx, -18, -4 + ibob, -46, -16 + ibob + flap, '#A16207', 1);
    } else {
      // Falcon EXO-7 Redwing swept crimson-silver feather blades / Vulture emerald steel turbine wings!
      const accentCol = id === 'falcon' ? '#DC2626' : '#4ADE80';
      const darkBlade = makeRamp(id === 'falcon' ? '#475569' : '#14532D');
      // 3 distinct overlapping mechanical wing pinions!
      fillPixelPoly(
        ctx,
        [
          [12, -10 + ibob],
          [34, -30 + ibob + flap],
          [68, -44 + ibob + flap],
          [60, -28 + ibob + flap],
          [34, -14 + ibob + flap],
          [16, -2 + ibob],
        ],
        wingRamp,
        { mirror: true, metallic: true },
      );
      fillPixelPoly(
        ctx,
        [
          [14, -2 + ibob],
          [38, -14 + ibob + flap],
          [60, -20 + ibob + flap],
          [50, -6 + ibob + flap],
          [28, 4 + ibob + flap],
        ],
        darkBlade,
        { mirror: true, metallic: true },
      );
      fillPixelPoly(
        ctx,
        [
          [14, 6 + ibob],
          [34, 4 + ibob + flap],
          [48, 6 + ibob + flap],
          [36, 16 + ibob + flap],
          [16, 12 + ibob],
        ],
        wingRamp,
        { mirror: true, metallic: true },
      );
      // Glowing crimson / emerald leading edge energy strips!
      pixelLine(ctx, 20, -18 + ibob + flap, 62, -40 + ibob + flap, accentCol, 3);
      pixelLine(ctx, -20, -18 + ibob + flap, -62, -40 + ibob + flap, accentCol, 3);
      if (id === 'vulture') {
        // Spinning green wing turbine hubs!
        pixelOval(ctx, 30, -18 + ibob + flap, 5, 5, makeRamp('#22C55E'));
        pixelOval(ctx, -30, -18 + ibob + flap, 5, 5, makeRamp('#22C55E'));
      }
    }
  }

  // 4. Doctor Octopus — 4 massive segmented titanium tentacles with glowing amber pincer claws!
  if (c.hasDocOckArms) {
    const steelRamp = makeRamp('#94A3B8');
    const w1 = Math.round(Math.sin(timeSec * 3.5) * 4);
    const w2 = Math.round(Math.cos(timeSec * 3.5) * 4);

    // Upper pair arching high over shoulders
    drawPixelSteppedCurve(
      ctx,
      [
        [14, -12 + ibob, 8],
        [34, -36 + ibob + w1, 8],
        [56, -42 + ibob + w1, 7],
        [64, -30 + ibob + w1, 6],
      ],
      steelRamp,
      { mirror: true, metallic: true },
    );
    // Lower pair fanning out dynamically
    drawPixelSteppedCurve(
      ctx,
      [
        [14, 4 + ibob, 8],
        [38, -2 + ibob + w2, 8],
        [56, 14 + ibob + w2, 7],
        [62, 24 + ibob + w2, 6],
      ],
      steelRamp,
      { mirror: true, metallic: true },
    );
    // Segmented metallic ring joints along tentacles
    for (const [jx, jy] of [
      [26, -24 + ibob + w1],
      [44, -38 + ibob + w1],
      [30, 0 + ibob + w2],
      [48, 8 + ibob + w2],
    ]) {
      symPx(ctx, jx, jy, 2, 7, '#334155');
    }
    // Mechanical 3-prong claw pincers + glowing amber sensor eye!
    for (const [cx, cy] of [
      [64, -30 + ibob + w1],
      [62, 24 + ibob + w2],
    ]) {
      fillPixelPoly(
        ctx,
        [
          [cx, cy - 2],
          [cx + 12, cy - 9],
          [cx + 14, cy - 5],
          [cx + 4, cy + 1],
        ],
        makeRamp('#CBD5E1'),
        { mirror: true, metallic: true },
      );
      fillPixelPoly(
        ctx,
        [
          [cx, cy + 5],
          [cx + 12, cy + 12],
          [cx + 14, cy + 8],
          [cx + 4, cy + 3],
        ],
        makeRamp('#CBD5E1'),
        { mirror: true, metallic: true },
      );
      symPx(ctx, cx + 1, cy + 1, 4, 4, '#FACC15');
      symPx(ctx, cx + 2, cy + 2, 2, 2, '#FFFFFF');
    }
  }

  // 5. Iron Spider — 4 sleek articulated golden nanotech waldo legs!
  if (c.hasIronSpiderLegs) {
    const goldRamp = makeRamp('#FACC15');
    const w = Math.round(Math.sin(timeSec * 3.8) * 4);
    drawPixelSteppedCurve(
      ctx,
      [
        [12, -14 + ibob, 6],
        [34, -56 + ibob + w, 6],
        [60, -24 + ibob + w, 4],
        [64, -12 + ibob + w, 2],
      ],
      goldRamp,
      { mirror: true, metallic: true },
    );
    drawPixelSteppedCurve(
      ctx,
      [
        [12, -2 + ibob, 6],
        [42, -26 + ibob - w, 6],
        [62, 14 + ibob - w, 4],
        [64, 24 + ibob - w, 2],
      ],
      goldRamp,
      { mirror: true, metallic: true },
    );
    // Crimson-gold metallic nanotech knee joints
    shadedPixelBox(ctx, 31, -58 + ibob + w, 8, 8, makeRamp('#B91C1C'), { metallic: true });
    shadedPixelBox(ctx, -39, -58 + ibob + w, 8, 8, makeRamp('#B91C1C'), { metallic: true });
    shadedPixelBox(ctx, 39, -28 + ibob - w, 8, 8, makeRamp('#B91C1C'), { metallic: true });
    shadedPixelBox(ctx, -47, -28 + ibob - w, 8, 8, makeRamp('#B91C1C'), { metallic: true });
  }

  // 6. Captain America / Taskmaster — BIG gleaming concentric Vibranium Shield!
  if (c.hasShieldBack) {
    const isTask = id === 'taskmaster';
    const sx = -24;
    const sy = -2 + ibob;
    pixelOval(ctx, sx, sy, 22, 22, makeRamp(isTask ? '#F97316' : '#DC2626'), { metallic: true });
    pixelOval(ctx, sx, sy, 17, 17, makeRamp('#F8FAFC'), { outline: false, metallic: true });
    pixelOval(ctx, sx, sy, 12, 12, makeRamp(isTask ? '#1D4ED8' : '#DC2626'), { outline: false });
    pixelOval(ctx, sx, sy, 8, 8, makeRamp(isTask ? '#F8FAFC' : '#1D4ED8'), { outline: false });
    // Sharp 5-point pixel star in center!
    const starCol = isTask ? '#1D4ED8' : '#FFFFFF';
    fillPixelPoly(
      ctx,
      [
        [sx, sy - 7],
        [sx + 2, sy - 2],
        [sx + 7, sy - 2],
        [sx + 3, sy + 1],
        [sx + 4, sy + 6],
        [sx, sy + 3],
        [sx - 4, sy + 6],
        [sx - 3, sy + 1],
        [sx - 7, sy - 2],
        [sx - 2, sy - 2],
      ],
      makeRamp(starCol),
      { outline: false, shade: false },
    );
  }

  // 7. Deadpool's iconic crossed pixel katanas strapped behind shoulders!
  if (c.hasKatanas) {
    drawPixelSteppedCurve(
      ctx,
      [
        [10, -14 + ibob, 5],
        [32, -46 + ibob, 5],
      ],
      makeRamp('#CBD5E1'),
      { mirror: true, metallic: true },
    );
    // Golden tsuba handguard + diamond-wrapped crimson-black tsuka hilts!
    symPx(ctx, 25, -40 + ibob, 9, 4, INK);
    symPx(ctx, 26, -39 + ibob, 7, 2, '#FACC15');
    symPx(ctx, 29, -52 + ibob, 7, 11, INK);
    symPx(ctx, 30, -51 + ibob, 5, 9, '#1E293B');
    symPx(ctx, 31, -50 + ibob, 3, 2, '#DC2626');
    symPx(ctx, 31, -46 + ibob, 3, 2, '#DC2626');
  }

  // 8. Hawkeye's tactical purple quiver packed with fletched trick arrows!
  if (id === 'hawkeye') {
    shadedPixelBox(ctx, -28, -28 + ibob, 12, 30, makeRamp('#4C1D95'));
    px(ctx, -27, -22 + ibob, 10, 2, '#A855F7');
    px(ctx, -27, -10 + ibob, 10, 2, '#A855F7');
    for (const ax of [-27, -23, -19]) {
      px(ctx, ax, -42 + ibob, 2, 14, '#E2E8F0');
      fillPixelPoly(
        ctx,
        [
          [ax - 2, -44 + ibob],
          [ax + 1, -48 + ibob],
          [ax + 4, -44 + ibob],
          [ax + 1, -38 + ibob],
        ],
        makeRamp('#C084FC'),
      );
    }
  }

  // 9. War Machine's signature shoulder-mounted rotary gatling cannon!
  if (id === 'war-machine') {
    // Support arm & receiver housing
    shadedPixelBox(ctx, -22, -24 + ibob, 7, 12, makeRamp('#475569'), { metallic: true });
    shadedPixelBox(ctx, -36, -38 + ibob, 22, 13, makeRamp('#334155'), { metallic: true });
    // Triple rotating steel minigun barrels!
    shadedPixelBox(ctx, -14, -37 + ibob, 17, 3, makeRamp('#CBD5E1'), { metallic: true, chamfer: false });
    shadedPixelBox(ctx, -14, -33 + ibob, 17, 3, makeRamp('#94A3B8'), { metallic: true, chamfer: false });
    shadedPixelBox(ctx, -14, -29 + ibob, 17, 3, makeRamp('#CBD5E1'), { metallic: true, chamfer: false });
    px(ctx, -3, -38 + ibob, 3, 13, '#1E293B'); // barrel clamp ring
    px(ctx, -30, -40 + ibob, 5, 2, '#EF4444'); // glowing red targeting sensor!
  }

  // 10. Rocket Raccoon's big fluffy curved brown-and-black ringed raccoon tail!
  if (id === 'rocket') {
    const wag = Math.round(Math.sin(timeSec * 5.2) * 4);
    drawPixelSteppedCurve(
      ctx,
      [
        [-12, 18 + ibob, 10],
        [-30, 16 + ibob, 12],
        [-45, 4 + ibob + wag, 12],
        [-44, -10 + ibob + wag, 10],
        [-38, -16 + ibob + wag, 7],
      ],
      makeRamp('#854D0E'),
      { mirror: false },
    );
    // Bold charcoal raccoon tail rings!
    px(ctx, -28, 15 + ibob, 5, 11, '#1C1917');
    px(ctx, -40, 6 + ibob + wag, 9, 5, '#1C1917');
    px(ctx, -44, -4 + ibob + wag, 9, 5, '#1C1917');
    px(ctx, -40, -14 + ibob + wag, 6, 4, '#1C1917');
  }

  // 11. Venom & Carnage writhing symbiote tendrils!
  if (id === 'venom' || id === 'carnage') {
    const isVenom = id === 'venom';
    const w = Math.round(Math.sin(timeSec * 4.5) * 4);
    const tendrilRamp = makeRamp(isVenom ? '#18181B' : '#B91C1C');
    drawPixelSteppedCurve(
      ctx,
      [
        [20, -6 + ibob, 7],
        [40, -24 + ibob + w, 6],
        [56, -40 + ibob - w, 4],
        [62, -28 + ibob + w, 2],
      ],
      tendrilRamp,
      { mirror: true },
    );
    drawPixelSteppedCurve(
      ctx,
      [
        [20, 6 + ibob, 5],
        [38, 10 + ibob - w, 4],
        [52, 2 + ibob + w, 2],
      ],
      tendrilRamp,
      { mirror: true },
    );
  }
}

/**
 * High-Res 32-bit Pixel-Art under-skate hover vehicles (Silver Surfer Cosmic Board, Green Goblin Bat-Glider).
 */
export function drawUnderSkateVehicle(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  timeSec: number,
  bob: number,
): void {
  const id = player.id;
  const hover = Math.round(Math.sin(timeSec * 4.5) * 2);
  const gy = 54 + Math.round(bob * 0.3) + hover;

  if (id === 'silver-surfer') {
    fillPixelPoly(
      ctx,
      [
        [-46, gy],
        [-28, gy - 7],
        [28, gy - 7],
        [48, gy],
        [28, gy + 7],
        [-28, gy + 7],
      ],
      makeRamp('#E2E8F0'),
      { metallic: true },
    );
    px(ctx, -26, gy - 4, 34, 2, '#FFFFFF');
    px(ctx, -32, gy + 2, 52, 2, '#38BDF8');
  } else if (id === 'green-goblin') {
    // Blazing twin jet-thruster flames!
    const flicker = Math.sin(timeSec * 20) > 0 ? 3 : 0;
    symPx(ctx, 8, gy + 5, 7, 5 + flicker, '#F97316');
    symPx(ctx, 10, gy + 6, 3, 4 + flicker, '#FEF08A');
    // Bat-winged purple-and-steel Goblin Glider!
    fillPixelPoly(
      ctx,
      [
        [-44, gy - 9],
        [-26, gy - 4],
        [0, gy - 6],
        [26, gy - 4],
        [44, gy - 9],
        [48, gy + 2],
        [32, gy + 6],
        [0, gy + 4],
        [-32, gy + 6],
        [-48, gy + 2],
      ],
      makeRamp('#64748B'),
      { metallic: true },
    );
    shadedPixelBox(ctx, -10, gy - 5, 20, 8, makeRamp('#7E22CE'));
    symPx(ctx, 36, gy - 6, 6, 3, '#E2E8F0');
  }
}

/**
 * Character-specific full torso armor, suit panels, straps & emblems (2x HD grid!)
 * Makes EVERY Avenger unmistakable even from their body silhouette and costume alone!
 */
export function drawChestEmblem(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cy: number,
  torsoW: number,
): void {
  const emblem = player.costume.chestEmblem;
  const id = player.id;
  const c = player.costume;
  const icy = Math.round(cy);

  // ==================== CHARACTER-BESPOKE FULL TORSO SUITS ====================

  if (id === 'iron-man' || id === 'war-machine') {
    const isWM = id === 'war-machine';
    const plateRamp = makeRamp(isWM ? '#94A3B8' : '#FACC15');
    const darkLine = isWM ? '#1E293B' : '#7F1D1D';
    // Sculpted Mk85 armored pectoral & rib plates!
    symPx(ctx, 4, icy - 13, torsoW - 6, 9, darkLine);
    symPx(ctx, 5, icy - 12, torsoW - 8, 7, isWM ? '#475569' : '#DC2626');
    // Gold/silver shoulder yoke & abdominal rib segments
    symPx(ctx, torsoW - 7, icy - 16, 6, 12, plateRamp.base);
    symPx(ctx, torsoW - 7, icy - 16, 2, 10, plateRamp.spec);
    px(ctx, -torsoW + 5, icy + 4, (torsoW - 5) * 2, 3, plateRamp.base);
    px(ctx, -torsoW + 7, icy + 9, (torsoW - 7) * 2, 3, plateRamp.dark);
    // Glowing Arc Reactor in center!
    const glow = isWM ? '#EF4444' : '#38BDF8';
    pixelOval(ctx, 0, icy - 4, 7, 7, makeRamp('#1E293B'), { metallic: true });
    pixelOval(ctx, 0, icy - 4, 5, 5, makeRamp(glow), { outline: false });
    px(ctx, -2, icy - 6, 4, 4, '#FFFFFF');
    return;
  }

  if (id === 'spider-man' || id === 'miles-morales' || id === 'iron-spider') {
    const isMiles = id === 'miles-morales';
    const isIron = id === 'iron-spider';
    if (id === 'spider-man') {
      // Classic royal-blue side panels + red webbed central V-plastron!
      symPx(ctx, torsoW - 8, icy - 6, 8, 22, '#1D4ED8');
      symPx(ctx, torsoW - 8, icy - 6, 1, 22, INK);
      // Crisp subtle web grid across red chest
      px(ctx, -torsoW + 8, icy - 10, (torsoW - 8) * 2, 1, 'rgba(7,11,20,0.45)');
      px(ctx, -torsoW + 8, icy - 3, (torsoW - 8) * 2, 1, 'rgba(7,11,20,0.45)');
      px(ctx, -torsoW + 8, icy + 4, (torsoW - 8) * 2, 1, 'rgba(7,11,20,0.45)');
      px(ctx, 0, icy - 16, 1, 30, 'rgba(7,11,20,0.45)');
    } else if (isMiles) {
      // Iconic Miles Morales crimson upper-shoulder V-yoke!
      fillPixelPoly(
        ctx,
        [
          [-torsoW + 1, icy - 17],
          [torsoW - 1, icy - 17],
          [torsoW - 1, icy - 8],
          [0, icy + 2],
          [-torsoW + 1, icy - 8],
        ],
        makeRamp('#DC2626'),
        { outline: false },
      );
      pixelLine(ctx, -torsoW + 1, icy - 8, 0, icy + 2, INK, 1);
      pixelLine(ctx, torsoW - 1, icy - 8, 0, icy + 2, INK, 1);
    } else if (isIron) {
      // Metallic dark navy rib flanks + HUGE golden wrapping nanotech spider!
      symPx(ctx, torsoW - 7, icy - 4, 7, 19, '#1E3A8A');
      px(ctx, -torsoW + 2, icy - 14, (torsoW - 2) * 2, 2, '#FACC15');
    }

    // Crisp iconic spider emblem!
    const col = isIron ? '#FACC15' : isMiles ? '#EF4444' : '#070B14';
    const big = isIron;
    px(ctx, -2, icy - 7, 4, 4, col);
    px(ctx, -3, icy - 3, 6, 7, col);
    // 8 articulated crisp pixel spider legs!
    const reach = big ? 13 : 9;
    pixelLine(ctx, 3, icy - 5, reach, icy - 12, col, big ? 2 : 1);
    pixelLine(ctx, -3, icy - 5, -reach, icy - 12, col, big ? 2 : 1);
    pixelLine(ctx, 3, icy - 3, reach + 2, icy - 5, col, big ? 2 : 1);
    pixelLine(ctx, -3, icy - 3, -(reach + 2), icy - 5, col, big ? 2 : 1);
    pixelLine(ctx, 3, icy, reach + 1, icy + 4, col, big ? 2 : 1);
    pixelLine(ctx, -3, icy, -(reach + 1), icy + 4, col, big ? 2 : 1);
    pixelLine(ctx, 2, icy + 3, reach - 2, icy + 10, col, big ? 2 : 1);
    pixelLine(ctx, -2, icy + 3, -(reach - 2), icy + 10, col, big ? 2 : 1);
    return;
  }

  if (id === 'captain-america') {
    // Classic red & white vertical abdominal stripes!
    for (let i = -3; i <= 2; i++) {
      px(ctx, i * 5 + 1, icy + 3, 5, 11, Math.abs(i) % 2 === 0 ? '#DC2626' : '#F8FAFC');
    }
    px(ctx, -16, icy + 3, 32, 1, INK);
    // Tactical brown leather chest harness straps!
    symPx(ctx, 11, icy - 16, 3, 19, '#78350F');
    // Bold crisp 5-point white pixel Star!
    fillPixelPoly(
      ctx,
      [
        [0, icy - 14],
        [3, icy - 7],
        [10, icy - 7],
        [4, icy - 3],
        [6, icy + 3],
        [0, icy - 1],
        [-6, icy + 3],
        [-4, icy - 3],
        [-10, icy - 7],
        [-3, icy - 7],
      ],
      makeRamp('#FFFFFF'),
      { outline: true, shade: false },
    );
    return;
  }

  if (id === 'deadpool') {
    // Iconic crimson-and-black Deadpool chest panels + tactical X-straps + Deadpool belt buckle!
    symPx(ctx, torsoW - 8, icy - 15, 8, 29, '#111827');
    pixelLine(ctx, -torsoW + 3, icy - 15, torsoW - 3, icy + 12, '#334155', 3);
    pixelLine(ctx, torsoW - 3, icy - 15, -torsoW + 3, icy + 12, '#334155', 3);
    // Tactical brown leather belt pouches + red/black Deadpool emblem buckle!
    symPx(ctx, 8, icy + 12, 6, 6, '#78350F');
    pixelOval(ctx, 0, icy + 15, 5, 5, makeRamp('#DC2626'));
    px(ctx, -3, icy + 13, 2, 4, '#0F172A');
    px(ctx, 1, icy + 13, 2, 4, '#0F172A');
    px(ctx, -3, icy + 14, 1, 2, '#FFFFFF');
    px(ctx, 2, icy + 14, 1, 2, '#FFFFFF');
    return;
  }

  if (id === 'wolverine') {
    // Iconic jet-black curved tiger stripes along yellow torso sides + red-X belt buckle!
    for (const dy of [-10, -2, 6]) {
      fillPixelPoly(
        ctx,
        [
          [torsoW - 1, icy + dy - 2],
          [torsoW - 12, icy + dy + 1],
          [torsoW - 1, icy + dy + 4],
        ],
        makeRamp('#0F172A'),
        { outline: false, shade: false, mirror: true },
      );
    }
    // Red-and-black X-Men belt buckle!
    pixelOval(ctx, 0, icy + 15, 6, 6, makeRamp('#DC2626'));
    pixelLine(ctx, -3, icy + 12, 3, icy + 18, '#FACC15', 2);
    pixelLine(ctx, 3, icy + 12, -3, icy + 18, '#FACC15', 2);
    return;
  }

  if (id === 'thanos') {
    // Monumental sculpted golden Titan warlord breastplate + shoulder yoke + armored skirt tassets!
    fillPixelPoly(
      ctx,
      [
        [-torsoW + 2, icy - 16],
        [torsoW - 2, icy - 16],
        [torsoW - 4, icy + 3],
        [0, icy + 10],
        [-torsoW + 4, icy + 3],
      ],
      makeRamp('#FACC15'),
      { metallic: true },
    );
    // Ornate chest engraving & center ridge
    px(ctx, -2, icy - 15, 4, 22, '#B45309');
    symPx(ctx, 6, icy - 10, 10, 2, '#B45309');
    symPx(ctx, 5, icy - 2, 9, 2, '#B45309');
    // Armored golden waist tasset apron hanging between legs
    shadedPixelBox(ctx, -8, icy + 15, 16, 12, makeRamp('#FACC15'), { metallic: true });
    px(ctx, -4, icy + 17, 8, 8, '#1E3A8A');
    return;
  }

  if (id === 'doctor-doom') {
    // Emerald armored tunic + twin gleaming gold cloak medallions & chain + silver steel chest trim!
    px(ctx, -12, icy - 11, 24, 2, '#FACC15');
    pixelOval(ctx, -13, icy - 10, 5, 5, makeRamp('#FACC15'), { metallic: true });
    pixelOval(ctx, 13, icy - 10, 5, 5, makeRamp('#FACC15'), { metallic: true });
    px(ctx, -14, icy - 11, 2, 2, '#FFFFFF');
    px(ctx, 12, icy - 11, 2, 2, '#FFFFFF');
    // Draped emerald royal tunic skirt below belt
    shadedPixelBox(ctx, -10, icy + 15, 20, 11, makeRamp('#15803D'));
    px(ctx, -2, icy + 15, 4, 11, '#14532D');
    return;
  }

  if (id === 'ghost-rider') {
    // Black leather biker jacket with open lapels, studded shoulders & diagonal metallic silver chain!
    fillPixelPoly(
      ctx,
      [
        [-10, icy - 16],
        [0, icy - 6],
        [-12, icy + 2],
      ],
      makeRamp('#27272A'),
      { mirror: true },
    );
    px(ctx, -2, icy - 6, 4, 20, '#18181B');
    // Diagonal gleaming metallic chain across chest!
    for (let i = 0; i < 8; i++) {
      const cx = -15 + i * 4;
      const cy2 = icy - 13 + i * 3;
      px(ctx, cx, cy2, 4, 3, '#CBD5E1');
      px(ctx, cx + 1, cy2 + 1, 2, 1, '#0F172A');
    }
    return;
  }

  if (id === 'black-widow') {
    // Sleek tactical spy catsuit with center zipper, silver shoulder seams & iconic CRIMSON HOURGLASS belt!
    px(ctx, -1, icy - 16, 2, 28, '#374151');
    symPx(ctx, 6, icy - 14, 2, 14, '#1F2937');
    // Iconic crimson Black Widow hourglass emblem!
    fillPixelPoly(
      ctx,
      [
        [-6, icy + 10],
        [6, icy + 10],
        [2, icy + 15],
        [6, icy + 20],
        [-6, icy + 20],
        [-2, icy + 15],
      ],
      makeRamp('#EF4444'),
      { outline: true, shade: false },
    );
    return;
  }

  if (id === 'star-lord') {
    // Iconic burgundy leather Ravager jacket with open front dark tee & gleaming silver jacket clasps!
    px(ctx, -6, icy - 16, 12, 29, '#1E293B');
    symPx(ctx, 6, icy - 16, 2, 29, INK);
    // Silver Ravager jacket snap-buckles
    for (const dy of [-11, -4, 3]) {
      symPx(ctx, 8, icy + dy, 4, 2, '#CBD5E1');
    }
    return;
  }

  if (id === 'luke-cage') {
    // Classic bright yellow t-shirt creases + gleaming silver chain belt!
    px(ctx, -6, icy - 6, 12, 1, '#CA8A04');
    for (let x = -torsoW + 3; x <= torsoW - 6; x += 5) {
      shadedPixelBox(ctx, x, icy + 12, 4, 5, makeRamp('#E2E8F0'), { metallic: true, chamfer: false });
    }
    return;
  }

  if (id === 'shocker') {
    // Bold diamond-quilted brown-and-yellow shock absorber suit!
    for (let dy = -14; dy <= 10; dy += 7) {
      for (let dx = -16; dx <= 16; dx += 8) {
        const ox = dy % 14 === 0 ? 0 : 4;
        pixelLine(ctx, dx + ox, icy + dy, dx + ox + 4, icy + dy + 4, '#78350F', 1);
        pixelLine(ctx, dx + ox + 4, icy + dy, dx + ox, icy + dy + 4, '#78350F', 1);
      }
    }
    return;
  }

  if (id === 'crossbones') {
    // Tactical black vest with unmistakable HUGE white crossed-bones X-straps!
    pixelLine(ctx, -torsoW + 4, icy - 14, torsoW - 4, icy + 10, '#F8FAFC', 4);
    pixelLine(ctx, torsoW - 4, icy - 14, -torsoW + 4, icy + 10, '#F8FAFC', 4);
    return;
  }

  if (id === 'she-hulk') {
    // Iconic purple-and-white athletic leotard with bold white side panels!
    symPx(ctx, torsoW - 7, icy - 14, 7, 26, '#F8FAFC');
    symPx(ctx, torsoW - 7, icy - 14, 1, 26, INK);
    return;
  }

  if (id === 'cyclops') {
    // Classic 90s Jim Lee blue X-Men suit with unmistakable golden diagonal chest harness & red-X buckle!
    symPx(ctx, 9, icy - 16, 4, 29, '#FACC15');
    pixelLine(ctx, -torsoW + 3, icy - 14, torsoW - 3, icy + 12, '#FACC15', 4);
    pixelOval(ctx, 0, icy + 15, 6, 6, makeRamp('#DC2626'));
    pixelLine(ctx, -3, icy + 12, 3, icy + 18, '#FACC15', 2);
    pixelLine(ctx, 3, icy + 12, -3, icy + 18, '#FACC15', 2);
    return;
  }

  if (id === 'magneto') {
    // Iconic crimson armor with sculpted purple shoulder yoke & metallic collar clasp!
    fillPixelPoly(
      ctx,
      [
        [-torsoW + 1, icy - 17],
        [torsoW - 1, icy - 17],
        [torsoW - 2, icy - 6],
        [0, icy + 2],
        [-torsoW + 2, icy - 6],
      ],
      makeRamp('#7E22CE'),
      { outline: true },
    );
    symPx(ctx, 10, icy - 13, 4, 4, '#E879F9');
    return;
  }

  if (id === 'groot') {
    // Sculpted gnarled tree-bark wood grain + wrapped emerald vine across chest!
    for (const gx of [-14, -6, 2, 10, 16]) {
      px(ctx, gx, icy - 14, 2, 26, '#451A03');
    }
    pixelLine(ctx, -18, icy - 10, 18, icy + 8, '#22C55E', 3);
    px(ctx, -6, icy - 6, 5, 3, '#4ADE80');
    px(ctx, 8, icy + 2, 5, 3, '#4ADE80');
    return;
  }

  if (id === 'korg') {
    // Faceted Kronan blue-grey mosaic rock torso + diagonal brown gladiator leather strap!
    px(ctx, -torsoW + 3, icy - 6, (torsoW - 3) * 2, 2, '#334155');
    px(ctx, -torsoW + 3, icy + 4, (torsoW - 3) * 2, 2, '#334155');
    px(ctx, 0, icy - 15, 2, 28, '#334155');
    pixelLine(ctx, -torsoW + 4, icy - 15, torsoW - 4, icy + 12, '#92400E', 5);
    pixelOval(ctx, 0, icy - 2, 4, 4, makeRamp('#F59E0B'), { metallic: true });
    return;
  }

  if (id === 'the-thing') {
    // Craggy burnt-orange stone boulder plates across broad chest + royal-blue F4 belt & '4' emblem!
    px(ctx, -torsoW + 4, icy - 6, (torsoW - 4) * 2, 2, '#7C2D12');
    px(ctx, -torsoW + 6, icy + 3, (torsoW - 6) * 2, 2, '#7C2D12');
    px(ctx, 0, icy - 15, 2, 22, '#7C2D12');
    symPx(ctx, 10, icy - 13, 2, 8, '#7C2D12');
    // Royal-blue F4 waist shorts top & crisp '4' buckle!
    px(ctx, -torsoW + 1, icy + 10, (torsoW - 1) * 2, 9, '#1D4ED8');
    pixelOval(ctx, 0, icy + 14, 6, 6, makeRamp('#F8FAFC'));
    px(ctx, -3, icy + 11, 2, 4, '#1D4ED8');
    px(ctx, -3, icy + 14, 6, 2, '#1D4ED8');
    px(ctx, 1, icy + 11, 2, 7, '#1D4ED8');
    return;
  }

  if (id === 'juggernaut') {
    // Massive crimson-bronze Cyttorak armor straps & glowing amber crystal rivets!
    pixelLine(ctx, -torsoW + 4, icy - 15, torsoW - 4, icy + 12, '#451A03', 5);
    pixelLine(ctx, torsoW - 4, icy - 15, -torsoW + 4, icy + 12, '#451A03', 5);
    pixelOval(ctx, 0, icy - 2, 6, 6, makeRamp('#F59E0B'), { metallic: true });
    return;
  }

  // ==================== STANDARD SIGNATURE CHEST EMBLEMS (2x HD!) ====================

  switch (emblem) {
    case 'arc_reactor': {
      // Ultron glowing crimson chest core
      pixelOval(ctx, 0, icy - 4, 7, 7, makeRamp('#1E293B'), { metallic: true });
      pixelOval(ctx, 0, icy - 4, 5, 5, makeRamp('#EF4444'), { outline: false });
      px(ctx, -2, icy - 6, 4, 4, '#FFFFFF');
      break;
    }

    case 'spider_logo': {
      // Venom's HUGE menacing white symbiote spider stretching across his entire hulking chest!
      px(ctx, -3, icy - 9, 6, 6, '#FFFFFF');
      px(ctx, -5, icy - 3, 10, 9, '#FFFFFF');
      pixelLine(ctx, 4, icy - 6, 18, icy - 14, '#FFFFFF', 3);
      pixelLine(ctx, -4, icy - 6, -18, icy - 14, '#FFFFFF', 3);
      pixelLine(ctx, 5, icy - 2, 20, icy - 4, '#FFFFFF', 3);
      pixelLine(ctx, -5, icy - 2, -20, icy - 4, '#FFFFFF', 3);
      pixelLine(ctx, 5, icy + 2, 19, icy + 7, '#FFFFFF', 3);
      pixelLine(ctx, -5, icy + 2, -19, icy + 7, '#FFFFFF', 3);
      pixelLine(ctx, 3, icy + 6, 13, icy + 14, '#FFFFFF', 3);
      pixelLine(ctx, -3, icy + 6, -13, icy + 14, '#FFFFFF', 3);
      break;
    }

    case 'punisher_skull': {
      // HUGE unmistakable bold white Punisher Skull spanning Frank Castle's entire chest!
      fillPixelPoly(
        ctx,
        [
          [-10, icy - 12],
          [10, icy - 12],
          [12, icy - 4],
          [8, icy + 2],
          [-8, icy + 2],
          [-12, icy - 4],
        ],
        makeRamp('#F8FAFC'),
        { outline: false, shade: false },
      );
      // 4 iconic elongated Punisher skull fangs!
      for (const tx of [-7, -3, 1, 5]) {
        px(ctx, tx, icy + 1, 2, 11, '#F8FAFC');
      }
      // Fierce angular black skull eye sockets + nasal triangle
      symPx(ctx, 3, icy - 7, 5, 4, '#070B14');
      px(ctx, -2, icy - 3, 4, 3, '#070B14');
      break;
    }

    case 'thor_discs': {
      // 6 gleaming metallic Asgardian chest discs (silver for Classic Thor, crackling cyan for Thor Stormbreaker!)
      const discRamp = makeRamp(id === 'thor-stormbreaker' ? '#38BDF8' : '#E2E8F0');
      for (const dy of [-10, 0, 10]) {
        pixelOval(ctx, -9, icy + dy, 4, 4, discRamp, { metallic: true });
        pixelOval(ctx, 9, icy + dy, 4, 4, discRamp, { metallic: true });
      }
      px(ctx, -1, icy - 14, 2, 26, '#0F172A');
      break;
    }

    case 'strange_eye': {
      // Doctor Strange's diagonal Kamar-Taj sash + glowing golden Eye of Agamotto!
      pixelLine(ctx, -torsoW + 3, icy - 15, torsoW - 3, icy + 12, '#1E3A8A', 5);
      pixelLine(ctx, -torsoW + 3, icy - 15, torsoW - 3, icy + 12, '#38BDF8', 1);
      shadedPixelBox(ctx, -8, icy - 8, 16, 10, makeRamp('#F59E0B'), { metallic: true });
      pixelOval(ctx, 0, icy - 3, 3, 4, makeRamp('#22C55E'));
      px(ctx, -1, icy - 4, 2, 2, '#FFFFFF');
      break;
    }

    case 'panther_necklace': {
      // Silver Vibranium claw necklace + glowing purple kinetic energy lines across chest!
      pixelLine(ctx, -13, icy - 13, 0, icy - 9, '#CBD5E1', 2);
      pixelLine(ctx, 13, icy - 13, 0, icy - 9, '#CBD5E1', 2);
      for (const cx of [-10, -5, 0, 5, 10]) {
        px(ctx, cx - 1, icy - 11, 2, 6, '#F8FAFC');
      }
      // Kinetic purple Wakandan runes
      symPx(ctx, 4, icy - 1, 7, 2, '#A855F7');
      symPx(ctx, 7, icy + 5, 5, 2, '#A855F7');
      px(ctx, -2, icy + 2, 4, 2, '#C084FC');
      break;
    }

    case 'moon_crescent': {
      // Gleaming silver Crescent Moon on snow-white chest armor!
      pixelOval(ctx, 0, icy - 3, 8, 8, makeRamp('#94A3B8'), { metallic: true });
      pixelOval(ctx, 4, icy - 4, 6, 6, makeRamp('#F8FAFC'), { outline: false });
      break;
    }

    case 'phoenix_bird': {
      // Iconic giant golden Phoenix rising emblem spanning Jean Grey's crimson torso!
      fillPixelPoly(
        ctx,
        [
          [0, icy - 14],
          [4, icy - 6],
          [15, icy - 12],
          [12, icy - 2],
          [5, icy + 2],
          [8, icy + 11],
          [0, icy + 6],
          [-8, icy + 11],
          [-5, icy + 2],
          [-12, icy - 2],
          [-15, icy - 12],
          [-4, icy - 6],
        ],
        makeRamp('#FACC15'),
        { outline: true },
      );
      break;
    }

    case 'sentry_s': {
      // Sentry's huge iconic royal-blue & golden 'S' belt emblem!
      shadedPixelBox(ctx, -9, icy + 9, 18, 11, makeRamp('#1D4ED8'));
      px(ctx, -5, icy + 11, 10, 2, '#FDE047');
      px(ctx, -5, icy + 13, 4, 2, '#FDE047');
      px(ctx, -5, icy + 14, 10, 2, '#FDE047');
      px(ctx, 1, icy + 16, 4, 2, '#FDE047');
      px(ctx, -5, icy + 17, 10, 2, '#FDE047');
      break;
    }

    case 'hulk_muscles': {
      // Sculpted heroic bare-chested pecs, deltoid lines & six-pack abs!
      const sh = shadeColor(c.suitPrimary, -56, 16);
      const hi = shadeColor(c.suitPrimary, 36, -8);
      symPx(ctx, 2, icy - 5, 11, 2, sh);
      symPx(ctx, 4, icy - 10, 7, 2, hi);
      px(ctx, -1, icy - 7, 2, 19, sh);
      px(ctx, -8, icy + 1, 16, 2, sh);
      px(ctx, -7, icy + 7, 14, 2, sh);
      // Tattered jagged purple shorts top for Hulk!
      if (id === 'hulk') {
        px(ctx, -torsoW + 1, icy + 11, (torsoW - 1) * 2, 8, '#7E22CE');
        for (let tx = -torsoW + 3; tx <= torsoW - 5; tx += 6) {
          px(ctx, tx, icy + 9, 3, 2, '#7E22CE');
        }
      }
      break;
    }

    case 'doom_clasps': {
      // Loki / Mysterio ornate golden cloak clasps & Asgardian trim
      px(ctx, -12, icy - 10, 24, 2, '#FACC15');
      pixelOval(ctx, -12, icy - 10, 4, 4, makeRamp('#FACC15'), { metallic: true });
      pixelOval(ctx, 12, icy - 10, 4, 4, makeRamp('#FACC15'), { metallic: true });
      if (id === 'loki') {
        // Golden Asgardian chest V-armor trim!
        pixelLine(ctx, -14, icy - 12, 0, icy + 6, '#FACC15', 3);
        pixelLine(ctx, 14, icy - 12, 0, icy + 6, '#FACC15', 3);
      }
      break;
    }

    case 'iron_fist_dragon': {
      // Deep-V green collar with golden trim exposing the black Shou-Lao winged dragon chest tattoo!
      fillPixelPoly(
        ctx,
        [
          [-11, icy - 16],
          [11, icy - 16],
          [0, icy + 5],
        ],
        makeRamp(c.skinColor),
        { outline: false },
      );
      pixelLine(ctx, -11, icy - 16, 0, icy + 5, '#FACC15', 2);
      pixelLine(ctx, 11, icy - 16, 0, icy + 5, '#FACC15', 2);
      // Black winged Shou-Lao dragon emblem!
      px(ctx, -2, icy - 13, 4, 13, '#0F172A');
      symPx(ctx, 2, icy - 11, 5, 4, '#0F172A');
      symPx(ctx, 2, icy - 5, 3, 2, '#0F172A');
      break;
    }

    case 'dd_logo': {
      // Interlocking bold crimson 'DD' Daredevil emblem!
      px(ctx, -8, icy - 7, 2, 11, '#EF4444');
      px(ctx, -6, icy - 7, 4, 2, '#EF4444');
      px(ctx, -6, icy + 2, 4, 2, '#EF4444');
      px(ctx, -2, icy - 5, 2, 7, '#EF4444');
      px(ctx, 2, icy - 7, 2, 11, '#EF4444');
      px(ctx, 4, icy - 7, 4, 2, '#EF4444');
      px(ctx, 4, icy + 2, 4, 2, '#EF4444');
      px(ctx, 8, icy - 5, 2, 7, '#EF4444');
      break;
    }

    case 'marvel_star': {
      // Captain Marvel's crimson upper Kree yoke + bright 8-point golden Hala Star + red waist sash!
      fillPixelPoly(
        ctx,
        [
          [-torsoW + 1, icy - 17],
          [torsoW - 1, icy - 17],
          [torsoW - 1, icy - 6],
          [0, icy + 3],
          [-torsoW + 1, icy - 6],
        ],
        makeRamp('#DC2626'),
        { outline: false },
      );
      px(ctx, -2, icy - 13, 4, 16, '#FACC15');
      px(ctx, -8, icy - 7, 16, 4, '#FACC15');
      symPx(ctx, 4, icy - 10, 2, 2, '#FEF08A');
      symPx(ctx, 4, icy - 2, 2, 2, '#FEF08A');
      // Flowing crimson waist sash!
      px(ctx, -torsoW + 1, icy + 11, (torsoW - 1) * 2, 4, '#DC2626');
      break;
    }

    case 'hydra_red': {
      // Bold crimson Hydra octopus-skull insignia on black uniform!
      pixelOval(ctx, 0, icy - 6, 5, 5, makeRamp('#DC2626'));
      symPx(ctx, 2, icy - 7, 2, 2, '#070B14');
      for (const tx of [-6, -3, 0, 3, 6]) {
        px(ctx, tx, icy - 1, 2, 8, '#DC2626');
      }
      break;
    }

    case 'avengers_v': {
      // Crisp tactical V-chevron chest armor (Hawkeye, Falcon, Ant-Man, Wasp, Vision, Kang, Galactus, Taskmaster)
      pixelLine(ctx, -12, icy - 10, 0, icy + 2, c.suitAccent, 3);
      pixelLine(ctx, 12, icy - 10, 0, icy + 2, c.suitAccent, 3);
      if (id === 'vision') {
        // Vision's iconic golden diamond chest panel!
        fillPixelPoly(
          ctx,
          [
            [0, icy - 13],
            [9, icy - 3],
            [0, icy + 7],
            [-9, icy - 3],
          ],
          makeRamp('#FACC15'),
          { outline: true },
        );
      } else if (id === 'galactus') {
        // Galactus glowing royal-blue & violet cosmic core harness!
        shadedPixelBox(ctx, -12, icy - 12, 24, 18, makeRamp('#1D4ED8'), { metallic: true });
        pixelOval(ctx, 0, icy - 3, 5, 5, makeRamp('#E879F9'));
      }
      break;
    }

    case 'drax_tattoos': {
      // Bold symmetrical crimson Kree warrior tattoos across muscular grey chest!
      symPx(ctx, 4, icy - 11, 10, 4, '#DC2626');
      symPx(ctx, 10, icy - 7, 4, 10, '#DC2626');
      symPx(ctx, 4, icy + 3, 8, 4, '#DC2626');
      px(ctx, -2, icy - 5, 4, 8, '#DC2626');
      break;
    }

    case 'sand_stripes': {
      // Iconic horizontal Sandman dark-green striped shirt!
      for (const dy of [-12, -4, 4, 11]) {
        px(ctx, -torsoW + 2, icy + dy, (torsoW - 2) * 2, 4, '#14532D');
      }
      break;
    }

    case 'f4_emblem': {
      // Crisp Fantastic Four white-collar + '4' badge (Invisible Woman)
      px(ctx, -10, icy - 17, 20, 4, '#F8FAFC');
      pixelOval(ctx, 0, icy - 3, 8, 8, makeRamp('#F8FAFC'));
      px(ctx, -4, icy - 7, 2, 5, '#1D4ED8');
      px(ctx, -4, icy - 3, 8, 2, '#1D4ED8');
      px(ctx, 1, icy - 7, 2, 9, '#1D4ED8');
      break;
    }

    case 'asgard_crest': {
      // Ornate Asgardian / Celestial royal chest emblem (Heimdall, Odin, The Watcher)
      fillPixelPoly(
        ctx,
        [
          [0, icy - 12],
          [8, icy - 3],
          [0, icy + 8],
          [-8, icy - 3],
        ],
        makeRamp('#FACC15'),
        { metallic: true },
      );
      pixelOval(ctx, 0, icy - 2, 3, 4, makeRamp(id === 'the-watcher' ? '#38BDF8' : '#DC2626'));
      break;
    }

    case 'steel_bands': {
      // Colossus's gleaming horizontal organic-steel muscle plates + classic crimson/gold X-Men singlet!
      for (const dy of [-10, -4, 2, 8]) {
        px(ctx, -torsoW + 2, icy + dy, (torsoW - 2) * 2, 2, '#64748B');
      }
      pixelLine(ctx, -15, icy - 14, -4, icy + 10, '#FACC15', 4);
      pixelLine(ctx, 15, icy - 14, 4, icy + 10, '#FACC15', 4);
      break;
    }

    case 'mystic_sash': {
      // Wong's Kamar-Taj diagonal golden mystic sash!
      pixelLine(ctx, -14, icy - 15, 14, icy + 11, '#F59E0B', 5);
      pixelLine(ctx, -13, icy - 15, 14, icy + 10, '#FEF08A', 2);
      break;
    }

    case 'jabari_fur': {
      // M'Baku's thick snow-white sculpted Jabari gorilla fur shoulder mantle!
      fillPixelPoly(
        ctx,
        [
          [-torsoW - 3, icy - 17],
          [torsoW + 3, icy - 17],
          [torsoW + 1, icy - 5],
          [14, icy - 1],
          [6, icy - 5],
          [0, icy + 2],
          [-6, icy - 5],
          [-14, icy - 1],
          [-torsoW - 1, icy - 5],
        ],
        makeRamp('#E2E8F0'),
      );
      break;
    }

    default:
      break;
  }
}

/**
 * High-Res 32-bit Pixel-Art hand props (Infinity Gauntlet with all 6 vivid stones,
 * Wolverine/Panther/Carnage razor claws, Iron Man repulsor glow, Iron Fist Chi fist,
 * Sandman sand mace, Strange/Wong Eldritch mandala, Scarlet Witch Chaos orb,
 * Green Goblin Pumpkin Bomb, Doctor Doom arcane orb, Red Skull Tesseract, Invisible Woman barrier).
 */
export function drawHandSpecialProp(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  handX: number,
  handY: number,
  isFrontHand: boolean,
  timeSec: number,
): void {
  if (isFrontHand) return;
  const c = player.costume;
  const id = player.id;
  const ix = Math.round(handX);
  const iy = Math.round(handY);

  // 1. Thanos's HUGE Golden Infinity Gauntlet with all 6 vividly glowing Infinity Stones!
  if (c.hasInfinityGauntlet) {
    shadedPixelBox(ctx, ix - 9, iy - 9, 18, 18, makeRamp('#FACC15'), { metallic: true });
    // 4 knuckle stones + center Mind Stone + thumb Time Stone!
    px(ctx, ix - 7, iy - 5, 4, 4, '#A855F7'); // Power
    px(ctx, ix - 3, iy - 6, 4, 4, '#38BDF8'); // Space
    px(ctx, ix + 1, iy - 6, 4, 4, '#EF4444'); // Reality
    px(ctx, ix + 4, iy - 3, 4, 4, '#F97316'); // Soul
    px(ctx, ix - 2, iy, 5, 5, '#FDE047'); // Mind (huge center stone!)
    px(ctx, ix - 1, iy + 1, 2, 2, '#FFFFFF');
    px(ctx, ix - 7, iy + 2, 4, 4, '#22C55E'); // Time (thumb)
  }

  // 2. Iron Man glowing cyan palm repulsor blast!
  if (id === 'iron-man') {
    pixelOval(ctx, ix, iy, 5, 5, makeRamp('#38BDF8'), { outline: false });
    px(ctx, ix - 2, iy - 2, 4, 4, '#FFFFFF');
  }

  // 3. Wolverine / Black Panther / Carnage gleaming 3-blade razor claws!
  if (c.hasClaws) {
    const col = id === 'carnage' ? '#EF4444' : id === 'black-panther' ? '#C084FC' : '#E2E8F0';
    for (const dy of [-6, 0, 6]) {
      fillPixelPoly(
        ctx,
        [
          [ix - 2, iy + dy - 1],
          [ix - 22, iy + dy],
          [ix - 2, iy + dy + 2],
        ],
        makeRamp(col),
        { metallic: true },
      );
      px(ctx, ix - 19, iy + dy, 6, 1, '#FFFFFF');
    }
  }

  // 4. Iron Fist blazing golden Chi flame fist!
  if (id === 'iron-fist') {
    const r = Math.sin(timeSec * 8) > 0 ? 10 : 8;
    pixelOval(ctx, ix, iy, r, r, makeRamp('#FACC15'));
    pixelOval(ctx, ix, iy, r - 3, r - 3, makeRamp('#FEF08A'), { outline: false });
    px(ctx, ix - 2, iy - 2, 4, 4, '#FFFFFF');
  }

  // 5. Sandman giant granular sand-mace fist!
  if (id === 'sandman') {
    pixelOval(ctx, ix - 4, iy, 12, 12, makeRamp('#D9A76A'));
    for (const [dx, dy] of [
      [-10, -4],
      [-2, -7],
      [-8, 4],
      [1, 3],
      [-5, 0],
    ]) {
      px(ctx, ix + dx, iy + dy, 2, 2, '#78350F');
    }
  }

  // 6. Doctor Strange & Wong spinning golden Eldritch Mandala shield!
  if (id === 'doctor-strange' || id === 'wong') {
    const pulse = Math.sin(timeSec * 6) > 0 ? 2 : 0;
    const r = 13 + pulse;
    // Outer ring + inner square runes
    for (let a = 0; a < 16; a++) {
      const ang = (a * Math.PI * 2) / 16 + timeSec * 1.6;
      const rx = ix + Math.round(Math.cos(ang) * r);
      const ry = iy + Math.round(Math.sin(ang) * r);
      px(ctx, rx - 1, ry - 1, 3, 3, '#F97316');
      px(ctx, rx, ry, 1, 1, '#FEF08A');
    }
    px(ctx, ix - 7, iy - 7, 14, 2, '#FACC15');
    px(ctx, ix - 7, iy + 5, 14, 2, '#FACC15');
    px(ctx, ix - 7, iy - 7, 2, 14, '#FACC15');
    px(ctx, ix + 5, iy - 7, 2, 14, '#FACC15');
  }

  // 7. Scarlet Witch crackling crimson Chaos Magic orb!
  if (id === 'scarlet-witch') {
    pixelOval(ctx, ix, iy, 10, 10, makeRamp('#E11D48'), { outline: false });
    pixelOval(ctx, ix, iy, 6, 6, makeRamp('#FB7185'), { outline: false });
    px(ctx, ix - 2, iy - 2, 4, 4, '#FFFFFF');
  }

  // 8. Green Goblin glowing orange Jack-o'-Lantern Pumpkin Bomb!
  if (id === 'green-goblin') {
    pixelOval(ctx, ix, iy, 8, 8, makeRamp('#F97316'));
    px(ctx, ix - 1, iy - 9, 2, 3, '#15803D');
    px(ctx, ix - 4, iy - 2, 2, 2, '#4ADE80');
    px(ctx, ix + 2, iy - 2, 2, 2, '#4ADE80');
    px(ctx, ix - 3, iy + 2, 6, 2, '#4ADE80');
  }

  // 9. Doctor Doom hovering emerald arcane energy sphere!
  if (id === 'doctor-doom') {
    pixelOval(ctx, ix, iy, 10, 10, makeRamp('#22C55E'), { outline: false });
    pixelOval(ctx, ix, iy, 6, 6, makeRamp('#86EFAC'), { outline: false });
    px(ctx, ix - 2, iy - 2, 4, 4, '#FFFFFF');
  }

  // 10. Red Skull glowing cosmic blue Tesseract Cube!
  if (id === 'red-skull') {
    shadedPixelBox(ctx, ix - 6, iy - 6, 12, 12, makeRamp('#38BDF8'), { metallic: true, chamfer: false });
    px(ctx, ix - 3, iy - 3, 6, 6, '#E0F2FE');
    px(ctx, ix - 1, iy - 1, 2, 2, '#FFFFFF');
  }

  // 11. Invisible Woman shimmering translucent cyan force-field barrier!
  if (id === 'invisible-woman') {
    px(ctx, ix - 14, iy - 12, 2, 24, '#38BDF8');
    px(ctx, ix + 12, iy - 12, 2, 24, '#38BDF8');
    px(ctx, ix - 12, iy - 14, 24, 2, '#7DD3FC');
    px(ctx, ix - 12, iy + 12, 24, 2, '#7DD3FC');
    px(ctx, ix - 8, iy - 8, 5, 2, '#FFFFFF');
  }
}

/**
 * High-Res 32-bit Pixel-Art Hockey Stick (with sculpted Mjolnir hammer & Stormbreaker axe blades + Goalkeeper wide paddle!).
 */
export function drawHockeyStick(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  handX: number,
  handY: number,
  swingOffset: number,
): void {
  const c = player.costume;
  const id = player.id;
  const stickRamp = makeRamp(c.stickColor || '#94A3B8');
  const ix = Math.round(handX);
  const iy = Math.round(handY);
  const sw = Math.round(swingOffset * 18);

  if (player.isGoalkeeper) {
    drawPixelSteppedCurve(
      ctx,
      [
        [ix - 6, iy - 24, 5],
        [ix + 4, iy + 6, 5],
      ],
      stickRamp,
      { mirror: false },
    );
    drawPixelSteppedCurve(
      ctx,
      [
        [ix + 4, iy + 6, 9],
        [ix + 14 + Math.round(sw * 0.4), iy + 32, 11],
      ],
      stickRamp,
      { mirror: false },
    );
    const bx = ix + 14 + Math.round(sw * 0.4);
    const by = iy + 33;
    shadedPixelBox(ctx, bx, by, 28, 9, makeRamp('#F8FAFC'));
    px(ctx, bx + 7, by, 4, 9, c.suitPrimary);
    px(ctx, bx + 17, by, 4, 9, c.suitPrimary);
    return;
  }

  // Outfield pro hockey stick shaft
  const heelX = ix + 16 + sw;
  const heelY = iy + 33 - Math.abs(Math.round(sw * 0.35));
  drawPixelSteppedCurve(
    ctx,
    [
      [ix - 10, iy - 22, 4],
      [ix + 2, iy + 2, 4],
      [heelX, heelY, 4],
    ],
    stickRamp,
    { mirror: false, metallic: id === 'iron-man' || id === 'silver-surfer' },
  );
  // Taped grip knob at top
  shadedPixelBox(ctx, ix - 13, iy - 26, 7, 6, makeRamp('#1E293B'), { chamfer: false });

  if (id === 'thor') {
    // Iconic Uru metal Mjolnir hammer-head blade glowing with Asgardian lightning runes!
    shadedPixelBox(ctx, heelX - 2, heelY - 5, 22, 14, makeRamp('#CBD5E1'), { metallic: true });
    px(ctx, heelX + 4, heelY - 1, 10, 6, '#38BDF8');
    px(ctx, heelX + 6, heelY + 1, 6, 2, '#FFFFFF');
  } else if (id === 'thor-stormbreaker') {
    // Massive glowing Stormbreaker axe-hammer head!
    fillPixelPoly(
      ctx,
      [
        [heelX - 2, heelY - 6],
        [heelX + 18, heelY - 11],
        [heelX + 24, heelY + 2],
        [heelX + 18, heelY + 13],
        [heelX - 2, heelY + 8],
      ],
      makeRamp('#94A3B8'),
      { metallic: true },
    );
    pixelLine(ctx, heelX + 18, heelY - 10, heelX + 23, heelY + 2, '#7DD3FC', 3);
    pixelLine(ctx, heelX + 23, heelY + 2, heelX + 18, heelY + 12, '#7DD3FC', 3);
    pixelLine(ctx, heelX + 20, heelY - 7, heelX + 23, heelY + 2, '#FFFFFF', 1);
  } else {
    // Sleek taped pro hockey blade!
    fillPixelPoly(
      ctx,
      [
        [heelX - 2, heelY],
        [heelX + 22, heelY],
        [heelX + 28, heelY - 4],
        [heelX + 28, heelY + 4],
        [heelX + 22, heelY + 8],
        [heelX - 2, heelY + 8],
      ],
      makeRamp('#F8FAFC'),
    );
    px(ctx, heelX + 6, heelY + 1, 4, 6, c.suitAccent || '#38BDF8');
    px(ctx, heelX + 15, heelY + 1, 4, 6, c.suitAccent || '#38BDF8');
  }
}

/**
 * High-Res 32-bit Pixel-Art Goalkeeper Catcher Mitt (trapper glove with crisp laced pocket!).
 */
export function drawGoalieCatcherMitt(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  x: number,
  y: number,
): void {
  const c = player.costume;
  const ix = Math.round(x);
  const iy = Math.round(y);
  shadedPixelBox(ctx, ix - 10, iy - 12, 20, 22, makeRamp(c.suitSecondary || '#E2E8F0'));
  px(ctx, ix - 7, iy - 8, 11, 12, '#0F172A');
  px(ctx, ix - 5, iy - 6, 7, 2, '#F8FAFC');
  px(ctx, ix - 5, iy - 2, 7, 2, '#F8FAFC');
  px(ctx, ix - 3, iy - 8, 2, 12, '#F8FAFC');
  px(ctx, ix + 1, iy - 8, 2, 12, '#F8FAFC');
  px(ctx, ix - 8, iy + 6, 16, 4, c.suitPrimary);
}
