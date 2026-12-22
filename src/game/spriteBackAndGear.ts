import type { AnimalPlayer } from '../types/game';
import {
  INK,
  celCapsule,
  celShape,
  makeRamp,
  roundRectPath,
  shadeColor,
} from './spriteArtPrimitives';

/**
 * Draws the back-layer gear behind the character's torso (capes, wings, tentacles,
 * Iron Spider waldoes, shield, katanas, Rocket's ringed tail, quiver, War Machine cannon).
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
  const sway = Math.sin(timeSec * 3.2 + player.number * 0.6) * 2.2;

  // 1. Billowing comic cape with pleated curves
  if (c.capeColor) {
    const capeRamp = makeRamp(c.capeColor);
    const capeW = bulky ? 19 : 16.5;
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-capeW * 0.72, -10 + bob);
        ctx.lineTo(capeW * 0.72, -10 + bob);
        ctx.bezierCurveTo(
          capeW * 1.08 + sway * 0.4,
          4 + bob,
          capeW * 1.18 + sway,
          18 + bob,
          capeW * 0.94 + sway * 1.15,
          25 + bob,
        );
        // Sculpted bottom hem wave
        ctx.quadraticCurveTo(
          capeW * 0.35 + sway * 0.7,
          22.5 + bob,
          sway * 0.5,
          26 + bob,
        );
        ctx.quadraticCurveTo(
          -capeW * 0.45 + sway * 0.3,
          22.5 + bob,
          -capeW * 1.05 + sway * 0.85,
          25.5 + bob,
        );
        ctx.bezierCurveTo(
          -capeW * 1.2 + sway * 0.5,
          16 + bob,
          -capeW * 1.06 + sway * 0.2,
          2 + bob,
          -capeW * 0.72,
          -10 + bob,
        );
        ctx.closePath();
      },
      capeRamp,
      { lineWidth: 2.0 },
    );

    // Subtle interior cape fold shadow lines
    ctx.save();
    ctx.strokeStyle = capeRamp.dark;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(-capeW * 0.38, -2 + bob);
    ctx.quadraticCurveTo(-capeW * 0.55 + sway * 0.5, 12 + bob, -capeW * 0.42 + sway * 0.8, 22 + bob);
    ctx.moveTo(capeW * 0.34, -2 + bob);
    ctx.quadraticCurveTo(capeW * 0.48 + sway * 0.5, 12 + bob, capeW * 0.4 + sway * 0.8, 22 + bob);
    ctx.stroke();
    ctx.restore();

    // Doctor Strange & The Watcher high upturned mystical collar
    if (c.capeCollar) {
      const collarTrim = id === 'the-watcher' ? '#FACC15' : '#F59E0B';
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(5.5, -10 + bob);
            ctx.quadraticCurveTo(13.5, -13 + bob, 16.5, -24 + bob);
            ctx.quadraticCurveTo(11.5, -22.5 + bob, 7.2, -16 + bob);
            ctx.closePath();
          },
          capeRamp,
          { lineWidth: 1.8 },
        );
        // Gold mystic edge trim
        ctx.beginPath();
        ctx.moveTo(16.0, -23.4 + bob);
        ctx.quadraticCurveTo(12.8, -14.2 + bob, 6.2, -10.5 + bob);
        ctx.lineWidth = 1.45;
        ctx.strokeStyle = collarTrim;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // 2. Phoenix Force blazing layered fire wings!
  if (id === 'phoenix-force') {
    const flap = Math.sin(timeSec * 5.2) * 0.14;
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * 6, -5 + bob);
      ctx.scale(side, 1);
      ctx.rotate(flap);
      // Outer fiery crimson-orange feathers
      ctx.shadowColor = '#F97316';
      ctx.shadowBlur = 10;
      const wingGrad = ctx.createLinearGradient(0, -24, 34, 6);
      wingGrad.addColorStop(0, '#FEF08A');
      wingGrad.addColorStop(0.45, '#F97316');
      wingGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.bezierCurveTo(10, -22, 26, -30, 35, -24);
      ctx.bezierCurveTo(28, -15, 29, -12, 33, -10);
      ctx.bezierCurveTo(24, -4, 24, -1, 28, 3);
      ctx.bezierCurveTo(18, 5, 16, 8, 20, 12);
      ctx.bezierCurveTo(10, 11, 5, 9, 0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#7C2D12';
      ctx.stroke();

      // Inner bright yellow flame feathers
      ctx.fillStyle = '#FEF08A';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(2, 2);
      ctx.bezierCurveTo(10, -14, 20, -20, 26, -16);
      ctx.bezierCurveTo(19, -7, 17, -2, 21, 2);
      ctx.bezierCurveTo(12, 5, 6, 4, 2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // 3. Mechanical / Insect Wings (Falcon, Vulture, Wasp)
  if (c.hasWings) {
    const flap = Math.sin(timeSec * (id === 'wasp' ? 18 : 4.5)) * (id === 'wasp' ? 0.22 : 0.12);
    const wingRamp = makeRamp(c.wingColor || '#94A3B8');
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * 6, -5 + bob);
      ctx.scale(side, 1);
      ctx.rotate(flap);

      if (id === 'wasp') {
        // Translucent iridescent golden-cyan insect wings (upper + lower)
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = '#FEF08A';
        ctx.strokeStyle = '#CA8A04';
        ctx.lineWidth = 1.5;
        // Upper wing
        ctx.beginPath();
        ctx.moveTo(0, -1);
        ctx.bezierCurveTo(10, -20, 28, -22, 30, -12);
        ctx.bezierCurveTo(31, -4, 15, 2, 0, 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Lower smaller wing
        ctx.beginPath();
        ctx.moveTo(0, 2);
        ctx.bezierCurveTo(12, 0, 24, 5, 22, 12);
        ctx.bezierCurveTo(19, 17, 7, 12, 0, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Delicate wing veins
        ctx.beginPath();
        ctx.moveTo(2, -1);
        ctx.quadraticCurveTo(14, -10, 26, -12);
        ctx.moveTo(4, 3);
        ctx.quadraticCurveTo(13, 6, 19, 9);
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      } else {
        // Falcon crimson-silver swept jet-feathers / Vulture emerald turbine wings
        const accentColor = id === 'falcon' ? '#DC2626' : '#4ADE80';
        // 3 layered sweeping wing blades
        const blades = [
          { y0: -2, tipX: 33, tipY: -22, midX: 16, midY: -19, h: 7.5 },
          { y0: 2, tipX: 29, tipY: -8, midX: 15, midY: -7, h: 6.5 },
          { y0: 5, tipX: 23, tipY: 4, midX: 12, midY: 3, h: 5.5 },
        ];
        for (const b of blades) {
          celShape(
            ctx,
            () => {
              ctx.beginPath();
              ctx.moveTo(0, b.y0);
              ctx.quadraticCurveTo(b.midX, b.midY, b.tipX, b.tipY);
              ctx.quadraticCurveTo(b.midX + 4, b.midY + b.h * 0.9, 0, b.y0 + b.h);
              ctx.closePath();
            },
            wingRamp,
            { lineWidth: 1.65, metallic: true },
          );
        }
        // Bright leading edge trim (Falcon red / Vulture neon green)
        ctx.beginPath();
        ctx.moveTo(1, -2);
        ctx.quadraticCurveTo(16, -18, 32, -21);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = accentColor;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 4. Doctor Octopus — 4 smoothly curving segmented titanium tentacles with pincers!
  if (c.hasDocOckArms) {
    const steelRamp = makeRamp('#94A3B8');
    const arms = [
      { side: -1, y0: -6, cx1: -19, cy1: -24, tipX: -32, tipY: -18, phase: 0 },
      { side: 1, y0: -6, cx1: 19, cy1: -24, tipX: 32, tipY: -18, phase: 1.7 },
      { side: -1, y0: 2, cx1: -22, cy1: -3, tipX: -31, tipY: 11, phase: 3.1 },
      { side: 1, y0: 2, cx1: 22, cy1: -3, tipX: 31, tipY: 11, phase: 4.5 },
    ];
    for (const a of arms) {
      const wave = Math.sin(timeSec * 3.4 + a.phase) * 3.2;
      const tx = a.tipX;
      const ty = a.tipY + wave;
      const cx1 = a.cx1;
      const cy1 = a.cy1 + wave * 0.5;

      // Dark outer tube ink + metallic core
      ctx.save();
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.side * 6, a.y0 + bob);
      ctx.quadraticCurveTo(cx1, cy1 + bob, tx, ty + bob);
      ctx.lineWidth = 7.0;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.lineWidth = 4.2;
      ctx.strokeStyle = steelRamp.base;
      ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = steelRamp.spec;
      ctx.stroke();

      // Articulated segment rings along Bezier curve
      for (const t of [0.28, 0.52, 0.76]) {
        const mt = 1 - t;
        const px = mt * mt * (a.side * 6) + 2 * mt * t * cx1 + t * t * tx;
        const py = mt * mt * (a.y0 + bob) + 2 * mt * t * (cy1 + bob) + t * t * (ty + bob);
        ctx.beginPath();
        ctx.arc(px, py, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#334155';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }

      // 3-prong mechanical claw pincer at tip
      const ang = Math.atan2(ty - cy1, tx - cx1);
      ctx.translate(tx, ty + bob);
      ctx.rotate(ang);
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      for (const clawDir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(4.5, clawDir * 4.2, 8.2, clawDir * 2.2);
        ctx.lineTo(4.5, clawDir * 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Glowing amber claw core
      ctx.beginPath();
      ctx.arc(1.2, 0, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // 5. Iron Spider — 4 gleaming articulated golden nanotech waldo legs!
  if (c.hasIronSpiderLegs) {
    const goldRamp = makeRamp('#FACC15');
    const legs = [
      { side: -1, y0: -7, kneeX: -20, kneeY: -33, tipX: -34, tipY: -12, phase: 0 },
      { side: 1, y0: -7, kneeX: 20, kneeY: -33, tipX: 34, tipY: -12, phase: 1.5 },
      { side: -1, y0: -2, kneeX: -23, kneeY: -18, tipX: -32, tipY: 9, phase: 2.8 },
      { side: 1, y0: -2, kneeX: 23, kneeY: -18, tipX: 32, tipY: 9, phase: 4.1 },
    ];
    for (const l of legs) {
      const w = Math.sin(timeSec * 3.8 + l.phase) * 2.2;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Bold ink silhouette
      ctx.beginPath();
      ctx.moveTo(l.side * 5, l.y0 + bob);
      ctx.lineTo(l.kneeX, l.kneeY + bob + w * 0.5);
      ctx.lineTo(l.tipX, l.tipY + bob + w);
      ctx.lineWidth = 5.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Gleaming gold nanotech limb
      ctx.lineWidth = 2.9;
      ctx.strokeStyle = goldRamp.base;
      ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.strokeStyle = goldRamp.spec;
      ctx.stroke();
      // Crimson-gold joint pivot dot
      ctx.beginPath();
      ctx.arc(l.kneeX, l.kneeY + bob + w * 0.5, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = '#B91C1C';
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 6. Captain America / Taskmaster iconic circular Vibranium Shield on back!
  if (c.hasShieldBack) {
    const isTask = id === 'taskmaster';
    const sx = -11.5;
    const sy = -1 + bob;
    const r = 12.2;
    ctx.save();
    // Outer ring
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fillStyle = isTask ? '#F97316' : '#DC2626';
    ctx.fill();
    ctx.lineWidth = 2.0;
    ctx.strokeStyle = INK;
    ctx.stroke();
    // White ring
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.76, 0, Math.PI * 2);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    // Inner red/blue ring
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.54, 0, Math.PI * 2);
    ctx.fillStyle = isTask ? '#1D4ED8' : '#DC2626';
    ctx.fill();
    // Center circle
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = isTask ? '#F8FAFC' : '#1D4ED8';
    ctx.fill();
    // Crisp 5-point star / T crest
    ctx.fillStyle = isTask ? '#1D4ED8' : '#FFFFFF';
    drawStarPath(ctx, sx, sy, 5, r * 0.27, r * 0.12);
    ctx.fill();
    // Specular metallic sheen arc
    ctx.beginPath();
    ctx.arc(sx, sy, r * 0.88, -2.5, -1.2);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.stroke();
    ctx.restore();
  }

  // 7. Deadpool's iconic crossed silver katanas behind shoulders!
  if (c.hasKatanas) {
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(side * 10, -13 + bob);
      ctx.rotate(side * 0.52);
      // Scabbard / blade
      celCapsule(ctx, 0, -9, 0, 12, 1.8, makeRamp('#CBD5E1'), 1.5, true);
      // Crossguard (tsuba)
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, -3.5, -10.5, 7, 2.2, 1);
      ctx.fill();
      ctx.stroke();
      // Wrapped hilt
      celCapsule(ctx, 0, -17, 0, -11, 1.7, makeRamp('#1E293B'), 1.4);
      ctx.restore();
    }
  }

  // 8. Hawkeye's purple arrow quiver with fletched arrows on back!
  if (id === 'hawkeye') {
    ctx.save();
    ctx.translate(-9.5, -9 + bob);
    ctx.rotate(-0.42);
    celShape(
      ctx,
      () => roundRectPath(ctx, -3.2, -5, 6.4, 18, 2.4),
      makeRamp('#4C1D95'),
      { lineWidth: 1.7 },
    );
    // 3 arrow shafts + purple fletching feathers
    for (const ax of [-1.8, 0, 1.8]) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ax, -5);
      ctx.lineTo(ax, -12.5);
      ctx.stroke();
      ctx.fillStyle = '#C084FC';
      ctx.beginPath();
      ctx.moveTo(ax, -13.2);
      ctx.lineTo(ax - 1.8, -9.5);
      ctx.lineTo(ax + 1.8, -9.5);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 9. War Machine's signature shoulder-mounted rotary minigun!
  if (id === 'war-machine') {
    ctx.save();
    ctx.translate(-12.5, -15 + bob);
    // Articulated turret mount
    celCapsule(ctx, 4, 7, 0, 0, 2.2, makeRamp('#475569'), 1.5, true);
    // Cannon housing
    celShape(
      ctx,
      () => roundRectPath(ctx, -7, -3.5, 11, 6.5, 2.0),
      makeRamp('#334155'),
      { lineWidth: 1.6, metallic: true },
    );
    // Twin rotary barrels pointing forward-up
    celCapsule(ctx, 3, -2.0, 10.5, -3.5, 1.3, makeRamp('#94A3B8'), 1.3, true);
    celCapsule(ctx, 3, 1.2, 10.5, -0.3, 1.3, makeRamp('#94A3B8'), 1.3, true);
    // Glowing red laser sight dot
    ctx.beginPath();
    ctx.arc(4, -3.4, 1.3, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.restore();
  }

  // 10. Rocket Raccoon's big fluffy curved brown-and-black ringed tail!
  if (id === 'rocket') {
    const wag = Math.sin(timeSec * 5.4) * 3.0;
    const furRamp = makeRamp('#78350F');
    ctx.save();
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-6, 12 + bob);
        ctx.bezierCurveTo(-18, 14 + bob, -28, 6 + bob + wag, -25, -4 + bob + wag);
        ctx.bezierCurveTo(-22, -10 + bob + wag, -14, -7 + bob + wag * 0.6, -15, 2 + bob + wag * 0.4);
        ctx.bezierCurveTo(-15, 7 + bob, -10, 8 + bob, -5, 7 + bob);
        ctx.closePath();
      },
      furRamp,
      { lineWidth: 1.9 },
    );
    // Iconic dark charcoal rings on Rocket's fluffy tail
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 10.5 + bob);
    ctx.lineTo(-16.5, 5.5 + bob);
    ctx.moveTo(-20.5, 6.5 + bob + wag * 0.5);
    ctx.lineTo(-23.5, 2.0 + bob + wag * 0.6);
    ctx.moveTo(-22.5, -1.5 + bob + wag * 0.9);
    ctx.lineTo(-18.5, -4.5 + bob + wag * 0.9);
    ctx.stroke();
    ctx.restore();
  }

  // 11. Venom & Carnage undulating symbiote tendrils behind shoulders!
  if (id === 'venom' || id === 'carnage') {
    const isVenom = id === 'venom';
    const tendrilColor = isVenom ? '#09090B' : '#991B1B';
    const highlight = isVenom ? '#475569' : '#EF4444';
    for (const side of [-1, 1] as const) {
      const w = Math.sin(timeSec * 4.6 + side * 1.4) * 3.5;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(side * 10, -4 + bob);
      ctx.bezierCurveTo(
        side * 22,
        -12 + bob + w,
        side * 26,
        -24 + bob - w * 0.6,
        side * 29,
        -16 + bob + w,
      );
      ctx.bezierCurveTo(
        side * 24,
        -16 + bob - w * 0.3,
        side * 20,
        -5 + bob + w * 0.4,
        side * 9,
        2 + bob,
      );
      ctx.closePath();
      ctx.fillStyle = tendrilColor;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = highlight;
      ctx.stroke();
      ctx.restore();
    }
  }
}

/**
 * Draws special under-skate vehicles (Silver Surfer's gleaming board, Green Goblin's bat glider).
 */
export function drawUnderSkateVehicle(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  timeSec: number,
  bob: number,
): void {
  const id = player.id;
  if (id === 'silver-surfer') {
    const hover = Math.sin(timeSec * 4) * 1.2;
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.ellipse(1, 28.5 + bob * 0.3 + hover, 23, 4.4, -0.04, 0, Math.PI * 2);
      },
      makeRamp('#CBD5E1'),
      { lineWidth: 1.9, metallic: true, lightX: -5, lightY: 27 + hover, lightRx: 11, lightRy: 1.5 },
    );
  } else if (id === 'green-goblin') {
    const hover = Math.sin(timeSec * 5.2) * 1.5;
    const gy = 28 + bob * 0.3 + hover;
    // Glowing orange thruster jets
    ctx.save();
    ctx.fillStyle = '#F97316';
    ctx.shadowColor = '#F97316';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(-6, gy + 3.2, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(6, gy + 3.2, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Bat-winged purple-silver glider
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, gy - 3.2);
        ctx.lineTo(13, gy - 1.5);
        ctx.lineTo(24, gy - 4.5);
        ctx.lineTo(18, gy + 2.8);
        ctx.lineTo(0, gy + 3.5);
        ctx.lineTo(-18, gy + 2.8);
        ctx.lineTo(-24, gy - 4.5);
        ctx.lineTo(-13, gy - 1.5);
        ctx.closePath();
      },
      makeRamp('#64748B'),
      { lineWidth: 1.8, metallic: true },
    );
  }
}

/**
 * Draws crisp vector chest emblems on the character's torso.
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

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Special character torso details independent of chestEmblem
  if (id === 'black-widow') {
    // Crimson hourglass buckle at waist + gold chest zipper highlight
    ctx.beginPath();
    ctx.moveTo(0, cy - 5.5);
    ctx.lineTo(0, cy + 5.5);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#374151';
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-2.6, cy + 5.0);
    ctx.lineTo(2.6, cy + 5.0);
    ctx.lineTo(0, cy + 7.4);
    ctx.lineTo(2.6, cy + 9.8);
    ctx.lineTo(-2.6, cy + 9.8);
    ctx.lineTo(0, cy + 7.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (id === 'luke-cage') {
    // Signature heavy silver chain belt
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([2.8, 1.4]);
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.8, cy + 8.0);
    ctx.lineTo(torsoW * 0.8, cy + 8.0);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (id === 'shocker') {
    // Iconic brown diamond-quilted lattice across torso
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let dx = -8; dx <= 8; dx += 5.5) {
      ctx.moveTo(dx - 4, cy - 6);
      ctx.lineTo(dx + 4, cy + 6);
      ctx.moveTo(dx + 4, cy - 6);
      ctx.lineTo(dx - 4, cy + 6);
    }
    ctx.stroke();
  }

  if (id === 'thanos') {
    // Monumental sculpted golden warlord chest plates
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(-torsoW * 0.85, cy - 6.5);
        ctx.lineTo(torsoW * 0.85, cy - 6.5);
        ctx.lineTo(torsoW * 0.65, cy + 3.5);
        ctx.lineTo(0, cy + 6.5);
        ctx.lineTo(-torsoW * 0.65, cy + 3.5);
        ctx.closePath();
      },
      makeRamp('#FACC15'),
      { lineWidth: 1.5, metallic: true },
    );
    ctx.restore();
    return;
  }

  if (id === 'wolverine') {
    // Iconic jet-black tiger stripes on sides of yellow chest!
    ctx.fillStyle = '#0F172A';
    for (const side of [-1, 1] as const) {
      for (const dy of [-3.2, 0.8, 4.4]) {
        ctx.beginPath();
        ctx.moveTo(side * (torsoW * 0.88), cy + dy - 1.1);
        ctx.lineTo(side * (torsoW * 0.34), cy + dy + 0.2);
        ctx.lineTo(side * (torsoW * 0.84), cy + dy + 1.4);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  switch (emblem) {
    case 'arc_reactor': {
      const glowCol = id === 'war-machine' || id === 'ultron' ? '#EF4444' : '#38BDF8';
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, cy - 0.5, 4.0, 0, Math.PI * 2);
      ctx.fillStyle = glowCol;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, cy - 0.5, 2.0, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      break;
    }

    case 'spider_logo': {
      const col =
        id === 'venom'
          ? '#FFFFFF'
          : id === 'iron-spider'
            ? '#FACC15'
            : id === 'miles-morales'
              ? '#EF4444'
              : '#090D1A';
      // Red/Blue torso paneling for Spider-Man / Iron Spider
      if (id === 'spider-man') {
        // Blue side ribs on red torso
        ctx.fillStyle = '#1D4ED8';
        for (const side of [-1, 1] as const) {
          ctx.beginPath();
          ctx.moveTo(side * (torsoW * 0.55), cy - 3);
          ctx.lineTo(side * (torsoW * 0.92), cy - 1);
          ctx.lineTo(side * (torsoW * 0.82), cy + 7.5);
          ctx.lineTo(side * (torsoW * 0.45), cy + 7.5);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineWidth = id === 'venom' || id === 'iron-spider' ? 1.55 : 1.25;
      // Spider body
      ctx.beginPath();
      ctx.ellipse(0, cy + 0.8, 1.8, 2.6, 0, 0, Math.PI * 2);
      ctx.ellipse(0, cy - 2.1, 1.2, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();
      // 8 crisp symmetrical spider legs
      const spread = id === 'venom' || id === 'iron-spider' ? 1.35 : 1.0;
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        // Upper 2 legs
        ctx.moveTo(side * 1.2, cy - 1.5);
        ctx.lineTo(side * 3.8 * spread, cy - 4.4 * spread);
        ctx.lineTo(side * 5.2 * spread, cy - 2.4);
        ctx.moveTo(side * 1.4, cy - 0.5);
        ctx.lineTo(side * 4.8 * spread, cy - 1.5);
        ctx.lineTo(side * 6.0 * spread, cy + 0.2);
        // Lower 2 legs
        ctx.moveTo(side * 1.4, cy + 0.8);
        ctx.lineTo(side * 4.8 * spread, cy + 1.8);
        ctx.lineTo(side * 5.8 * spread, cy + 4.4);
        ctx.moveTo(side * 1.2, cy + 2.0);
        ctx.lineTo(side * 3.6 * spread, cy + 4.6);
        ctx.lineTo(side * 4.4 * spread, cy + 6.8);
        ctx.stroke();
      }
      break;
    }

    case 'cap_star': {
      // Iconic white & red vertical abdomen stripes below chest star
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#F8FAFC';
        ctx.fillRect(i * 2.5 - 1.25, cy + 3.2, 2.5, 4.6);
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.0;
      drawStarPath(ctx, 0, cy - 1.2, 5, 4.4, 1.9);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'punisher_skull': {
      // Bold iconic white Punisher skull (or Crossbones X-skull)
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      // Cranium
      ctx.beginPath();
      ctx.ellipse(0, cy - 1.8, 4.8, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Elongated 4-tooth skull jaw
      for (const tx of [-2.4, -0.8, 0.8, 2.4]) {
        ctx.fillRect(tx - 0.65, cy + 1.2, 1.3, 4.6);
      }
      // Sunken angry eye sockets + nose
      ctx.fillStyle = '#09090B';
      ctx.beginPath();
      ctx.ellipse(-1.9, cy - 1.8, 1.3, 1.1, 0.25, 0, Math.PI * 2);
      ctx.ellipse(1.9, cy - 1.8, 1.3, 1.1, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, cy - 0.6);
      ctx.lineTo(-0.8, cy + 0.9);
      ctx.lineTo(0.8, cy + 0.9);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'thor_discs': {
      const discCol = id === 'thor-stormbreaker' ? '#38BDF8' : '#CBD5E1';
      for (const dx of [-4.2, 4.2]) {
        for (const dy of [-3.4, 2.0]) {
          ctx.beginPath();
          ctx.arc(dx, cy + dy, 2.4, 0, Math.PI * 2);
          ctx.fillStyle = discCol;
          if (id === 'thor-stormbreaker') {
            ctx.shadowColor = '#38BDF8';
            ctx.shadowBlur = 5;
          }
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = INK;
          ctx.stroke();
        }
      }
      break;
    }

    case 'strange_eye': {
      // Golden Eye of Agamotto pendant with glowing green Time Stone
      ctx.fillStyle = '#F59E0B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, cy - 1.2, 4.4, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.shadowColor = '#4ADE80';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.arc(0, cy - 1.2, 1.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      break;
    }

    case 'panther_necklace': {
      // Curved Vibranium claw necklace with subtle purple kinetic glow
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, cy - 6.5, 6.8, 0.35, Math.PI - 0.35);
      ctx.stroke();
      for (const a of [-0.95, -0.5, 0, 0.5, 0.95]) {
        const px = Math.sin(a) * 6.8;
        const py = cy - 6.5 + Math.cos(a) * 6.8;
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(px - 0.8, py);
        ctx.lineTo(px + 0.8, py);
        ctx.lineTo(px, py + 2.8);
        ctx.closePath();
        ctx.fill();
      }
      // Purple kinetic circuit lines
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.moveTo(-5, cy + 1);
      ctx.lineTo(-2, cy + 4);
      ctx.moveTo(5, cy + 1);
      ctx.lineTo(2, cy + 4);
      ctx.stroke();
      break;
    }

    case 'moon_crescent': {
      ctx.fillStyle = '#CBD5E1';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, cy - 0.5, 4.2, 0.55, Math.PI * 2 - 0.55);
      ctx.arc(2.0, cy - 0.5, 3.2, Math.PI * 2 - 0.85, 0.85, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'phoenix_bird': {
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(0, cy - 4.5);
      ctx.quadraticCurveTo(3, cy - 2, 7.5, cy - 4.2);
      ctx.quadraticCurveTo(5.5, cy + 1, 2.2, cy + 1.5);
      ctx.lineTo(0, cy + 5.5);
      ctx.lineTo(-2.2, cy + 1.5);
      ctx.quadraticCurveTo(-5.5, cy + 1, -7.5, cy - 4.2);
      ctx.quadraticCurveTo(-3, cy - 2, 0, cy - 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sentry_s': {
      // Bold royal-blue & golden 'S' shield belt buckle + chest lines
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(0, cy + 7.2, 4.2, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.font = 'bold 5.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S', 0, cy + 7.5);
      break;
    }

    case 'hulk_muscles': {
      // Sculpted heroic pectoral & abdominal comic linework
      ctx.strokeStyle = shadeColor(c.suitPrimary, -52);
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-6.2, cy - 2.2);
      ctx.quadraticCurveTo(-3, cy + 0.6, -0.5, cy - 1.2);
      ctx.moveTo(6.2, cy - 2.2);
      ctx.quadraticCurveTo(3, cy + 0.6, 0.5, cy - 1.2);
      ctx.moveTo(0, cy - 1.0);
      ctx.lineTo(0, cy + 5.8);
      ctx.moveTo(-3.2, cy + 2.4);
      ctx.lineTo(3.2, cy + 2.4);
      ctx.moveTo(-2.6, cy + 4.8);
      ctx.lineTo(2.6, cy + 4.8);
      ctx.stroke();
      break;
    }

    case 'doom_clasps': {
      // Twin golden cloak clasps connected by chain (Doctor Doom, Loki, Mysterio)
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5.8, cy - 4.2);
      ctx.quadraticCurveTo(0, cy - 2.2, 5.8, cy - 4.2);
      ctx.stroke();
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        ctx.arc(side * 5.8, cy - 4.2, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = '#FACC15';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = INK;
        ctx.stroke();
      }
      break;
    }

    case 'iron_fist_dragon': {
      // Deep-V skin opening showing black Shou-Lao winged dragon emblem
      ctx.fillStyle = c.skinColor;
      ctx.beginPath();
      ctx.moveTo(-4.8, cy - 6.5);
      ctx.lineTo(4.8, cy - 6.5);
      ctx.lineTo(0, cy + 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = '#FACC15';
      ctx.stroke();
      // Winged black dragon silhouette
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(0, cy - 4.2);
      ctx.lineTo(3.4, cy - 2.8);
      ctx.lineTo(1.2, cy - 0.5);
      ctx.lineTo(0, cy + 3.4);
      ctx.lineTo(-1.2, cy - 0.5);
      ctx.lineTo(-3.4, cy - 2.8);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'dd_logo': {
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      ctx.font = '900 7.2px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('DD', 0, cy - 0.4);
      ctx.fillText('DD', 0, cy - 0.4);
      break;
    }

    case 'marvel_star': {
      // Red upper chest yoke + gleaming 8-point golden Hala Star + red sash
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.88, cy - 6.5);
      ctx.lineTo(torsoW * 0.88, cy - 6.5);
      ctx.lineTo(torsoW * 0.65, cy - 0.8);
      ctx.lineTo(0, cy + 2.2);
      ctx.lineTo(-torsoW * 0.65, cy - 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      drawStarPath(ctx, 0, cy - 1.5, 8, 4.5, 1.7);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'x_belt': {
      // Iconic red-and-gold circular X-Men belt buckle
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(0, cy + 7.2, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-1.8, cy + 5.4);
      ctx.lineTo(1.8, cy + 9.0);
      ctx.moveTo(1.8, cy + 5.4);
      ctx.lineTo(-1.8, cy + 9.0);
      ctx.stroke();
      break;
    }

    case 'hydra_red': {
      // Crisp crimson Hydra octopus-skull crest on dark officer tunic
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(0, cy - 1.5, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(side * 1.2, cy + 0.6);
        ctx.quadraticCurveTo(side * 4.8, cy + 1.5, side * 4.2, cy + 4.4);
        ctx.moveTo(side * 0.5, cy + 1.2);
        ctx.quadraticCurveTo(side * 2.2, cy + 3.0, side * 1.8, cy + 5.2);
        ctx.stroke();
      }
      break;
    }

    case 'avengers_v': {
      // Clean heroic V-chevron armor accent
      ctx.strokeStyle = c.suitAccent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.62, cy - 4.2);
      ctx.lineTo(0, cy + 1.8);
      ctx.lineTo(torsoW * 0.62, cy - 4.2);
      ctx.stroke();
      break;
    }

    case 'drax_tattoos': {
      // Bold symmetrical crimson Kree warrior chest tattoos
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.0;
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(side * 2.0, cy - 4.8);
        ctx.quadraticCurveTo(side * 7.5, cy - 2.2, side * 5.8, cy + 3.5);
        ctx.moveTo(side * 2.4, cy + 0.8);
        ctx.lineTo(side * 6.8, cy + 4.8);
        ctx.stroke();
      }
      break;
    }

    case 'sand_stripes': {
      // Classic green-and-dark-green horizontal Sandman tee stripes
      ctx.fillStyle = '#14532D';
      for (const dy of [-4.5, -0.5, 3.5]) {
        ctx.fillRect(-torsoW * 0.82, cy + dy, torsoW * 1.64, 2.0);
      }
      break;
    }

    case 'f4_emblem': {
      // Iconic white circle with bold cobalt '4' (The Thing & Invisible Woman)
      const ey = id === 'the-thing' ? cy + 7.2 : cy - 0.8;
      const r = id === 'the-thing' ? 3.2 : 3.8;
      ctx.beginPath();
      ctx.arc(0, ey, r, 0, Math.PI * 2);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.font = `900 ${r * 1.65}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('4', 0, ey + 0.4);
      break;
    }

    case 'asgard_crest': {
      // Ornate golden Asgardian / Watcher geometric chest medallion
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, cy - 4.8);
      ctx.lineTo(4.2, cy - 0.5);
      ctx.lineTo(0, cy + 3.8);
      ctx.lineTo(-4.2, cy - 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, cy - 0.5, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = id === 'the-watcher' ? '#38BDF8' : '#DC2626';
      ctx.fill();
      break;
    }

    case 'steel_bands': {
      // Colossus iconic horizontal metallic chrome muscle ridges + yellow X-Men shoulder straps
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.2;
      for (const dy of [-3.5, -0.5, 2.5, 5.5]) {
        ctx.beginPath();
        ctx.moveTo(-torsoW * 0.72, cy + dy);
        ctx.lineTo(torsoW * 0.72, cy + dy);
        ctx.stroke();
      }
      // Yellow chest V straps
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.62, cy - 6.8);
      ctx.lineTo(-2.5, cy + 6.5);
      ctx.moveTo(torsoW * 0.62, cy - 6.8);
      ctx.lineTo(2.5, cy + 6.5);
      ctx.stroke();
      break;
    }

    case 'mystic_sash': {
      // Wong's diagonal golden Kamar-Taj sorcerer sash
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.7, cy - 6.5);
      ctx.lineTo(torsoW * 0.65, cy + 7.2);
      ctx.stroke();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      break;
    }

    case 'jabari_fur': {
      // M'Baku's thick shaggy snow-white Jabari gorilla fur shoulder mantle!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-torsoW * 1.1, cy - 7.5);
          ctx.quadraticCurveTo(0, cy - 5.2, torsoW * 1.1, cy - 7.5);
          ctx.quadraticCurveTo(torsoW * 1.25, cy - 1.0, torsoW * 0.75, cy + 1.2);
          ctx.lineTo(torsoW * 0.35, cy - 1.0);
          ctx.lineTo(0, cy + 1.8);
          ctx.lineTo(-torsoW * 0.35, cy - 1.0);
          ctx.lineTo(-torsoW * 0.75, cy + 1.2);
          ctx.quadraticCurveTo(-torsoW * 1.25, cy - 1.0, -torsoW * 1.1, cy - 7.5);
          ctx.closePath();
        },
        makeRamp('#E2E8F0'),
        { lineWidth: 1.7 },
      );
      break;
    }

    default:
      break;
  }

  ctx.restore();
}

/**
 * Draws iconic hand weapons / accessories (Infinity Gauntlet, Claws, Chi Fist,
 * Sandman's Sand Mace, Eldritch Mandala, Chaos Orbs, Pumpkin Bomb, Doom Orb).
 */
export function drawHandSpecialProp(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  handX: number,
  handY: number,
  isFrontHand: boolean,
  timeSec: number,
): void {
  const c = player.costume;
  const id = player.id;

  ctx.save();
  ctx.translate(handX, handY);

  // 1. Thanos's Golden Infinity Gauntlet with all 6 faceted glowing Infinity Stones!
  if (c.hasInfinityGauntlet && !isFrontHand) {
    celShape(
      ctx,
      () => roundRectPath(ctx, -4.6, -4.6, 9.2, 9.2, 3.2),
      makeRamp('#FACC15'),
      { lineWidth: 1.8, metallic: true },
    );
    const stones = [
      { x: -2.6, y: -1.8, col: '#A855F7' }, // Power
      { x: -0.9, y: -2.2, col: '#38BDF8' }, // Space
      { x: 0.9, y: -2.2, col: '#EF4444' }, // Reality
      { x: 2.6, y: -1.8, col: '#F97316' }, // Soul
      { x: 0.0, y: 0.6, col: '#FDE047' }, // Mind (center big)
      { x: -2.6, y: 1.6, col: '#22C55E' }, // Time (thumb)
    ];
    for (const s of stones) {
      ctx.shadowColor = s.col;
      ctx.shadowBlur = 5;
      ctx.fillStyle = s.col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.y === 0.6 ? 1.45 : 1.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  // 2. Wolverine / Black Panther / Carnage razor claws on front/back fist!
  if (c.hasClaws && !isFrontHand) {
    const clawCol =
      id === 'carnage' ? '#DC2626' : id === 'black-panther' ? '#C084FC' : '#E2E8F0';
    for (const dy of [-2.4, 0, 2.4]) {
      ctx.beginPath();
      ctx.moveTo(-2, dy);
      ctx.quadraticCurveTo(-8.5, dy - 0.6, -12.2, dy + 1.2);
      ctx.lineTo(-8.0, dy + 1.7);
      ctx.closePath();
      ctx.fillStyle = clawCol;
      ctx.fill();
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  }

  // 3. Iron Fist blazing golden Chi fist!
  if (id === 'iron-fist' && !isFrontHand) {
    const pulse = 1 + Math.sin(timeSec * 8) * 0.14;
    ctx.shadowColor = '#FACC15';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(0, 0, 5.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#CA8A04';
    ctx.stroke();
  }

  // 4. Sandman giant granular sand-mace fist!
  if (id === 'sandman' && !isFrontHand) {
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(-2, 0, 6.8, 0, Math.PI * 2);
      },
      makeRamp('#D9A76A'),
      { lineWidth: 1.8 },
    );
    // Spiky sand-mace bumps
    ctx.fillStyle = '#92400E';
    for (const [dx, dy] of [
      [-5, -3],
      [-1, -4],
      [-6, 1],
      [-3, 3.5],
      [1, 1],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Doctor Strange & Wong spinning golden Eldritch Magic Mandala!
  if ((id === 'doctor-strange' || id === 'wong') && !isFrontHand) {
    ctx.save();
    ctx.rotate(timeSec * 2.4);
    ctx.shadowColor = '#F59E0B';
    ctx.shadowBlur = 8;
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.stroke();
    // Inscribed rotating square runes
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-4.7, -4.7, 9.4, 9.4);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-4.7, -4.7, 9.4, 9.4);
    ctx.restore();
  }

  // 6. Scarlet Witch floating glowing Chaos Magic sphere!
  if (id === 'scarlet-witch' && !isFrontHand) {
    const pulse = 1 + Math.sin(timeSec * 6) * 0.16;
    ctx.shadowColor = '#F43F5E';
    ctx.shadowBlur = 10;
    ctx.fillStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, 6.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FDA4AF';
    ctx.beginPath();
    ctx.arc(0, 0, 3.0 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // 7. Green Goblin glowing orange Pumpkin Bomb!
  if (id === 'green-goblin' && !isFrontHand) {
    ctx.shadowColor = '#F97316';
    ctx.shadowBlur = 7;
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
      },
      makeRamp('#F97316'),
      { lineWidth: 1.5 },
    );
    ctx.shadowBlur = 0;
    // Glowing green jack-o-lantern eyes
    ctx.fillStyle = '#4ADE80';
    ctx.fillRect(-2.1, -1.2, 1.4, 1.2);
    ctx.fillRect(0.7, -1.2, 1.4, 1.2);
    ctx.fillRect(-1.5, 1.0, 3.0, 1.0);
  }

  // 8. Doctor Doom hovering emerald arcane energy sphere!
  if (id === 'doctor-doom' && !isFrontHand) {
    const pulse = 1 + Math.sin(timeSec * 5.2) * 0.14;
    ctx.shadowColor = '#22C55E';
    ctx.shadowBlur = 9;
    ctx.fillStyle = 'rgba(34, 197, 94, 0.42)';
    ctx.beginPath();
    ctx.arc(0, 0, 5.8 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#BBF7D0';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // 9. Invisible Woman shimmering translucent cyan force-field barrier!
  if (id === 'invisible-woman' && !isFrontHand) {
    ctx.strokeStyle = '#38BDF8';
    ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

/**
 * Draws either a sleek curved hockey stick (outfielders) or wide goalie paddle stick (goalkeepers),
 * anchored cleanly in the character's front hand!
 */
export function drawHockeyStick(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  handX: number,
  handY: number,
  swingAngle: number,
): void {
  const c = player.costume;
  const id = player.id;
  const stickRamp = makeRamp(c.stickColor || '#94A3B8');

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(swingAngle);

  if (player.isGoalkeeper) {
    // Pro Goalkeeper Stick: upper shaft -> wide paddle -> heavy flat curved blade!
    // Upper grip shaft
    celCapsule(ctx, -3, -12, 3.5, 4, 1.5, stickRamp, 1.6);
    // Wide goalie paddle
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(1.2, 2);
        ctx.lineTo(5.8, 2);
        ctx.lineTo(10.8, 17.5);
        ctx.lineTo(5.2, 18.8);
        ctx.closePath();
      },
      stickRamp,
      { lineWidth: 1.8 },
    );
    // Thick curved goalie blade with crisp white hockey tape
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(5.2, 18.0);
        ctx.lineTo(10.8, 17.2);
        ctx.quadraticCurveTo(18.5, 17.2, 22.8, 15.6);
        ctx.quadraticCurveTo(23.8, 18.8, 21.8, 21.4);
        ctx.quadraticCurveTo(14.5, 22.8, 6.2, 21.8);
        ctx.closePath();
      },
      makeRamp('#F8FAFC'),
      { lineWidth: 1.9 },
    );
    // Diagonal grip tape stripes on blade
    ctx.strokeStyle = c.suitPrimary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(13.5, 17.5);
    ctx.lineTo(12.2, 21.8);
    ctx.moveTo(17.5, 17.0);
    ctx.lineTo(16.2, 21.5);
    ctx.stroke();
  } else {
    // Sleek Pro Carbon/Hero Hockey Stick
    // Shaft from top butt-end through hand down to heel
    celCapsule(ctx, -6, -12, 8.5, 18.5, 1.45, stickRamp, 1.65, id === 'iron-man' || id === 'silver-surfer');

    // Top tape butt grip
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(-6, -12, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Signature blade: Thor Mjolnir hammer-head blade / Stormbreaker axe-blade / standard curved blade
    if (id === 'thor') {
      celShape(
        ctx,
        () => roundRectPath(ctx, 6.5, 14.5, 12.5, 7.6, 2.0),
        makeRamp('#CBD5E1'),
        { lineWidth: 1.85, metallic: true },
      );
      // Glowing cyan rune line on Mjolnir head
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(8.5, 16.5, 8.5, 3.6);
    } else if (id === 'thor-stormbreaker') {
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(6.5, 15.5);
          ctx.lineTo(18.5, 13.0);
          ctx.quadraticCurveTo(22.5, 17.8, 19.2, 22.8);
          ctx.lineTo(7.2, 21.0);
          ctx.closePath();
        },
        makeRamp('#94A3B8'),
        { lineWidth: 1.85, metallic: true },
      );
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(18.2, 13.8);
      ctx.quadraticCurveTo(21.2, 17.8, 18.8, 22.0);
      ctx.stroke();
    } else {
      // Classic curved hockey stick blade
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(7.2, 17.2);
          ctx.quadraticCurveTo(14.5, 18.2, 21.2, 15.2);
          ctx.quadraticCurveTo(22.8, 17.6, 20.6, 20.4);
          ctx.quadraticCurveTo(13.5, 22.6, 6.8, 20.8);
          ctx.closePath();
        },
        makeRamp('#F8FAFC'),
        { lineWidth: 1.85 },
      );
      // Colored blade tape strips
      ctx.strokeStyle = c.suitAccent || '#38BDF8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(12.2, 17.8);
      ctx.lineTo(11.4, 21.3);
      ctx.moveTo(16.2, 17.2);
      ctx.lineTo(15.4, 20.9);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws a sculpted, authentic hockey goalkeeper catcher mitt (trapper glove with laced pocket!).
 */
export function drawGoalieCatcherMitt(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  x: number,
  y: number,
): void {
  const c = player.costume;
  const mittRamp = makeRamp(c.suitSecondary || '#E2E8F0');
  const trimCol = c.suitPrimary || '#1D4ED8';

  ctx.save();
  ctx.translate(x, y);
  // Outer padded trapper cuff & thumb
  celShape(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-6.2, -3.5);
      ctx.bezierCurveTo(-9.2, -7.2, -2.0, -10.0, 3.2, -6.5);
      ctx.bezierCurveTo(6.4, -3.8, 6.0, 2.5, 2.5, 5.2);
      ctx.bezierCurveTo(-1.8, 7.2, -7.2, 4.2, -6.2, -3.5);
      ctx.closePath();
    },
    mittRamp,
    { lineWidth: 1.9 },
  );
  // Deep catching pocket webbing (dark recess + crossed leather laces)
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(-1.2, -2.2, 3.4, 3.8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 1.25;
  ctx.stroke();
  // Crossed webbing laces
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-3.4, -3.6);
  ctx.lineTo(1.2, -0.8);
  ctx.moveTo(-3.4, -0.8);
  ctx.lineTo(1.2, -3.6);
  ctx.stroke();
  ctx.restore();
}

export function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number,
): void {
  let rot = -Math.PI / 2;
  const step = Math.PI / spikes;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(rot) * r;
    const y = cy + Math.sin(rot) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    rot += step;
  }
  ctx.closePath();
}
