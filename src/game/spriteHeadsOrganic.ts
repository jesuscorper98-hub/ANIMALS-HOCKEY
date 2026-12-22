import type { AnimalPlayer } from '../types/game';
import {
  INK,
  celShape,
  drawEars,
  drawHeroEyes,
  drawHeroMouth,
  headContourPath,
  makeRamp,
  roundRectPath,
} from './spriteArtPrimitives';

/**
 * Renders organic, monster, symbiote, skull, mystic, and bespoke human Marvel outfield heads.
 */
export function drawOrganicOrHumanHead(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cy: number,
  timeSec: number,
): void {
  const c = player.costume;
  const id = player.id;
  const skinRamp = makeRamp(c.skinColor);
  const hairRamp = makeRamp(c.hairColor);

  switch (c.headStyle) {
    case 'venom_head':
    case 'carnage_head': {
      // Venom (pitch-black massive alien symbiote + huge sweeping pearly-white jagged eyes + fanged roaring maw & curling long pink tongue!)
      // Carnage (veined crimson-and-black symbiote + blazing jagged flame-white eyes + wide fanged black-veined grin!)
      const isVenom = c.headStyle === 'venom_head';
      const headRamp = makeRamp(isVenom ? '#111827' : '#DC2626');
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, isVenom ? 12.8 : 11.8, 12.8, isVenom ? 'square' : 'heroic'),
        headRamp,
        { lineWidth: 2.1, lightX: -4, lightY: cy - 6, lightRx: 4, lightRy: 2.6 },
      );

      // Carnage swirling black symbiote bio-veins
      if (!isVenom) {
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-8, cy - 10);
        ctx.quadraticCurveTo(-2, cy - 5, -9, cy + 2);
        ctx.moveTo(8, cy - 10);
        ctx.quadraticCurveTo(2, cy - 5, 9, cy + 2);
        ctx.moveTo(0, cy - 12);
        ctx.lineTo(0, cy - 6);
        ctx.stroke();
      }

      // Huge sweeping jagged symbiote pearly-white eyes (clean & symmetrical!)
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(1.4, cy - 0.2);
        ctx.bezierCurveTo(3.2, cy - 6.8, 8.2, cy - 9.2, 11.2, cy - 7.8);
        ctx.lineTo(9.2, cy - 4.4);
        ctx.lineTo(10.8, cy - 2.6);
        ctx.bezierCurveTo(8.5, cy + 1.2, 4.5, cy + 2.2, 1.4, cy - 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Massive roaring fanged symbiote maw!
      ctx.fillStyle = isVenom ? '#7F1D1D' : '#09090B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8.8, cy + 3.2);
      ctx.quadraticCurveTo(0, cy + 1.4, 8.8, cy + 3.2);
      ctx.quadraticCurveTo(9.0, cy + 11.2, 0, cy + 12.2);
      ctx.quadraticCurveTo(-9.0, cy + 11.2, -8.8, cy + 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Razor-sharp white upper & lower fangs
      ctx.fillStyle = '#F8FAFC';
      for (const fx of [-6.4, -3.8, -1.2, 1.2, 3.8, 6.4]) {
        ctx.beginPath();
        ctx.moveTo(fx - 1.0, cy + 3.0);
        ctx.lineTo(fx, cy + 6.4);
        ctx.lineTo(fx + 1.0, cy + 3.0);
        ctx.closePath();
        ctx.fill();
      }
      for (const fx of [-4.8, -2.0, 2.0, 4.8]) {
        ctx.beginPath();
        ctx.moveTo(fx - 0.9, cy + 10.6);
        ctx.lineTo(fx, cy + 7.6);
        ctx.lineTo(fx + 0.9, cy + 10.6);
        ctx.closePath();
        ctx.fill();
      }

      // Venom's iconic curling long pink-red tongue!
      if (isVenom) {
        const wag = Math.sin(timeSec * 5.0) * 1.4;
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-2.4, cy + 7.2);
            ctx.bezierCurveTo(-1.0, cy + 13.5, 4.5 + wag, cy + 17.5, 9.2 + wag, cy + 14.5);
            ctx.bezierCurveTo(6.2 + wag, cy + 13.2, 2.5, cy + 11.8, 2.4, cy + 7.2);
            ctx.closePath();
          },
          makeRamp('#F43F5E'),
          { lineWidth: 1.4 },
        );
      }
      return;
    }

    case 'hulk_head': {
      // Hulk: Massive square-jawed gamma-green titan head + tousled jagged black hair + heavy furious brow + roaring teeth!
      drawEars(ctx, 13.0, cy + 1.0, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 13.2, 13.0, 'square'),
        skinRamp,
        { lineWidth: 2.1, lightX: -4, lightY: cy - 5, lightRx: 4.5, lightRy: 2.5 },
      );
      // Iconic shaggy jet-black Hulk hair
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-13.2, cy - 2.5);
          ctx.bezierCurveTo(-14.2, cy - 12.2, -7.2, cy - 16.0, 0, cy - 15.6);
          ctx.bezierCurveTo(7.2, cy - 16.0, 14.2, cy - 12.2, 13.2, cy - 2.5);
          ctx.lineTo(9.8, cy - 6.8);
          ctx.lineTo(6.2, cy - 4.2);
          ctx.lineTo(2.4, cy - 7.8);
          ctx.lineTo(-1.8, cy - 4.8);
          ctx.lineTo(-5.8, cy - 7.5);
          ctx.lineTo(-9.6, cy - 4.6);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.9 },
      );
      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.9,
        rx: 2.4,
        ry: 1.85,
        irisColor: '#22C55E',
        fierce: true,
        browColor: '#0F172A',
      });
      drawHeroMouth(ctx, 'roar', cy + 6.8);
      return;
    }

    case 'groot_head': {
      // Groot: Sculpted living tree-bark head + natural jagged wooden crown crest + sprouting fresh green leaves + big adorable dark glossy eyes!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          // Jagged organic tree-bark crown at top
          ctx.moveTo(-10.8, cy - 6.5);
          ctx.lineTo(-11.2, cy - 15.8);
          ctx.lineTo(-6.2, cy - 12.6);
          ctx.lineTo(-3.2, cy - 18.2);
          ctx.lineTo(0.8, cy - 13.8);
          ctx.lineTo(4.8, cy - 17.5);
          ctx.lineTo(8.2, cy - 12.5);
          ctx.lineTo(11.4, cy - 15.2);
          ctx.lineTo(11.2, cy - 6.2);
          // Smooth sculpted wooden cheeks & chin
          ctx.bezierCurveTo(12.0, cy + 4.5, 8.2, cy + 12.0, 0, cy + 12.4);
          ctx.bezierCurveTo(-8.2, cy + 12.0, -12.0, cy + 4.5, -10.8, cy - 6.5);
          ctx.closePath();
        },
        skinRamp,
        { lineWidth: 2.0, lightX: -3.5, lightY: cy - 8, lightRx: 3.5, lightRy: 2.5 },
      );
      // Subtle vertical wood-grain bark grooves
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.15;
      for (const gx of [-6.2, -1.8, 3.2, 7.2]) {
        ctx.beginPath();
        ctx.moveTo(gx, cy - 12.5);
        ctx.quadraticCurveTo(gx + 0.8, cy - 5.5, gx - 0.4, cy - 2.0);
        ctx.stroke();
      }
      // Fresh bright-green leaf sprouts popping out of crown!
      const leafRamp = makeRamp('#4ADE80');
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(5.8, cy - 13.5);
          ctx.quadraticCurveTo(12.2, cy - 20.2, 15.5, cy - 15.2);
          ctx.quadraticCurveTo(11.2, cy - 11.0, 5.8, cy - 13.5);
          ctx.closePath();
        },
        leafRamp,
        { lineWidth: 1.4 },
      );
      // Big warm adorable glossy dark wooden Groot eyes!
      for (const side of [-1, 1] as const) {
        const ex = side * 4.5;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(ex, cy + 0.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 0.8, cy - 0.6, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 0.9, cy + 1.1, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Gentle happy Groot smile
      ctx.strokeStyle = '#291002';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3.6, cy + 6.6);
      ctx.quadraticCurveTo(0, cy + 8.6, 3.6, cy + 6.6);
      ctx.stroke();
      return;
    }

    case 'rocket_head': {
      // Rocket Raccoon: Super cute-yet-fierce furry raccoon head + pointed tufted ears + dark charcoal bandit mask + bright white muzzle & black nose!
      const furRamp = makeRamp('#854D0E');
      const whiteRamp = makeRamp('#F8FAFC');
      // Pointed furry raccoon ears with cream inner ear
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(4.2, cy - 9.2);
            ctx.lineTo(11.8, cy - 18.0);
            ctx.lineTo(12.2, cy - 5.2);
            ctx.closePath();
          },
          furRamp,
          { lineWidth: 1.85 },
        );
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.moveTo(6.2, cy - 9.2);
        ctx.lineTo(10.5, cy - 14.8);
        ctx.lineTo(10.8, cy - 7.0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Furry raccoon head with fluffy side cheek tufts!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, cy - 12.2);
          ctx.bezierCurveTo(8.5, cy - 12.2, 12.2, cy - 6.8, 11.8, cy - 1.5);
          ctx.lineTo(15.2, cy + 1.2); // right cheek fur tuft
          ctx.lineTo(12.5, cy + 4.8);
          ctx.lineTo(13.8, cy + 6.8);
          ctx.quadraticCurveTo(6.5, cy + 12.0, 0, cy + 12.2);
          ctx.quadraticCurveTo(-6.5, cy + 12.0, -13.8, cy + 6.8);
          ctx.lineTo(-12.5, cy + 4.8);
          ctx.lineTo(-15.2, cy + 1.2); // left cheek fur tuft
          ctx.lineTo(-11.8, cy - 1.5);
          ctx.bezierCurveTo(-12.2, cy - 6.8, -8.5, cy - 12.2, 0, cy - 12.2);
          ctx.closePath();
        },
        furRamp,
        { lineWidth: 1.95 },
      );

      // Iconic dark charcoal raccoon bandit eye mask!
      for (const side of [-1, 1] as const) {
        ctx.fillStyle = '#1C1917';
        ctx.beginPath();
        ctx.ellipse(side * 5.2, cy - 0.8, 4.4, 3.2, side * -0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      // Bright white raccoon cheek stripes + snout muzzle!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.ellipse(0, cy + 5.8, 6.2, 4.6, 0, 0, Math.PI * 2);
        },
        whiteRamp,
        { lineWidth: 1.45 },
      );
      // White eyebrow tufts
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7.8, cy - 4.4);
      ctx.lineTo(-2.5, cy - 3.6);
      ctx.moveTo(7.8, cy - 4.4);
      ctx.lineTo(2.5, cy - 3.6);
      ctx.stroke();

      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.8,
        rx: 2.35,
        ry: 2.0,
        irisColor: '#F59E0B',
        fierce: true,
        brows: false,
      });

      // Cute glossy black raccoon button nose + cheeky smirk!
      ctx.fillStyle = '#090D1A';
      ctx.beginPath();
      ctx.ellipse(0, cy + 3.6, 2.3, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-0.7, cy + 3.1, 0.55, 0, Math.PI * 2);
      ctx.fill();
      drawHeroMouth(ctx, 'grin', cy + 7.6);
      return;
    }

    case 'goblin_hood': {
      // Green Goblin: Pointed royal-purple medieval goblin hood sweeping cleanly to one side + wicked emerald goblin face + pointed ears + glowing yellow eyes + fanged maniacal grin!
      const hoodRamp = makeRamp('#7E22CE');
      // Pointed sweeping purple goblin cap tail behind head
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-4.5, cy - 11.5);
          ctx.bezierCurveTo(-15.5, cy - 16.5, -24.5, cy - 9.5, -25.5, cy - 2.0);
          ctx.quadraticCurveTo(-17.5, cy - 4.5, -10.5, cy - 2.2);
          ctx.closePath();
        },
        hoodRamp,
        { lineWidth: 1.9 },
      );
      // Sharp pointed green goblin ears!
      drawEars(ctx, 10.6, cy + 0.5, skinRamp, true);
      // Emerald goblin face
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.6, 10.8, 12.0, 'sleek'),
        skinRamp,
        { lineWidth: 1.95 },
      );
      // Purple goblin hood brow cuff
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.8, cy - 3.0);
          ctx.bezierCurveTo(-12.2, cy - 12.2, -5.8, cy - 15.2, 0, cy - 15.2);
          ctx.bezierCurveTo(5.8, cy - 15.2, 12.2, cy - 12.2, 11.8, cy - 3.0);
          ctx.quadraticCurveTo(0, cy - 6.8, -11.8, cy - 3.0);
          ctx.closePath();
        },
        hoodRamp,
        { lineWidth: 1.9 },
      );
      drawHeroEyes(ctx, {
        cy: cy - 0.5,
        spacing: 4.2,
        rx: 2.5,
        ry: 1.9,
        irisColor: '#FACC15',
        glow: true,
        fierce: true,
        browColor: '#14532D',
      });
      drawHeroMouth(ctx, 'roar', cy + 6.4);
      return;
    }

    case 'skull_flame': {
      // Ghost Rider: Blazing multi-layered animated orange-gold-white Hellfire flame mane roaring smoothly around a crisp anatomical ivory skull!
      const flicker = Math.sin(timeSec * 11) * 2.2;
      const flicker2 = Math.cos(timeSec * 9.5) * 2.0;

      // Outer crimson-orange hellfire flame corona
      ctx.save();
      ctx.shadowColor = '#F97316';
      ctx.shadowBlur = 12;
      const outerGrad = ctx.createLinearGradient(0, cy - 30, 0, cy + 6);
      outerGrad.addColorStop(0, '#FEF08A');
      outerGrad.addColorStop(0.42, '#F97316');
      outerGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = outerGrad;
      ctx.beginPath();
      ctx.moveTo(-12.5, cy + 2.5);
      ctx.bezierCurveTo(-18.5, cy - 8.5, -14.5, cy - 18.5, -9.5 + flicker2 * 0.5, cy - 23.5);
      ctx.quadraticCurveTo(-6.5, cy - 16.5, -3.5, cy - 19.5);
      ctx.bezierCurveTo(-2.5, cy - 26.5, 1.5 + flicker, cy - 31.5, 3.5 + flicker, cy - 30.5);
      ctx.bezierCurveTo(6.5, cy - 23.5, 5.5, cy - 18.5, 9.5 - flicker2 * 0.5, cy - 24.5);
      ctx.bezierCurveTo(15.5, cy - 17.5, 18.5, cy - 7.5, 12.5, cy + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.65;
      ctx.strokeStyle = '#9A3412';
      ctx.stroke();

      // Inner bright yellow flame core
      ctx.fillStyle = '#FEF08A';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(-8.5, cy - 2);
      ctx.bezierCurveTo(-10.5, cy - 14, -4.5, cy - 18, 0 + flicker * 0.6, cy - 24);
      ctx.bezierCurveTo(4.5, cy - 18, 10.5, cy - 14, 8.5, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Clean sculpted ivory skull!
      drawAnatomicalSkull(ctx, cy + 0.8, '#F8FAFC', '#FACC15', true);
      return;
    }

    case 'skull_red': {
      // Red Skull: Crisp anatomical crimson-red skull with sharp cheekbones, sunken black sockets, piercing yellow eyes & menacing teeth!
      drawAnatomicalSkull(ctx, cy + 0.5, '#DC2626', '#FACC15', false);
      return;
    }

    case 'skull_mask': {
      // Crossbones (black tactical ski mask with crisp painted white skull print + glowing red eyes) vs Taskmaster (white draped hood + ivory skull mask + glowing orange eyes!)
      const isTask = id === 'taskmaster';
      if (isTask) {
        // Taskmaster white draped hood framing sinister ivory skull face!
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(0, cy - 17.0);
            ctx.bezierCurveTo(10.5, cy - 14.8, 15.2, cy - 6.2, 14.0, cy + 9.2);
            ctx.quadraticCurveTo(0, cy + 13.5, -14.0, cy + 9.2);
            ctx.bezierCurveTo(-15.2, cy - 6.2, -10.5, cy - 14.8, 0, cy - 17.0);
            ctx.closePath();
          },
          makeRamp('#F8FAFC'),
          { lineWidth: 2.0 },
        );
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.ellipse(0, cy + 1.2, 10.0, 10.8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawAnatomicalSkull(ctx, cy + 1.4, '#F1F5F9', '#F97316', true, 0.84);
      } else {
        // Crossbones matte-black tactical ski mask + bold white painted skull faceprint + red eyes!
        celShape(
          ctx,
          () => headContourPath(ctx, 0, cy, 11.8, 12.4, 'square'),
          makeRamp('#18181B'),
          { lineWidth: 2.0 },
        );
        // Painted white skull nose & bone-teeth jaw overlay on black balaclava
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(-7.2, cy + 3.2);
        ctx.quadraticCurveTo(0, cy + 1.2, 7.2, cy + 3.2);
        ctx.lineTo(6.0, cy + 9.6);
        ctx.quadraticCurveTo(0, cy + 11.2, -6.0, cy + 9.6);
        ctx.closePath();
        ctx.fill();
        // Vertical painted skull teeth lines
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 1.25;
        for (const tx of [-3.6, -1.2, 1.2, 3.6]) {
          ctx.beginPath();
          ctx.moveTo(tx, cy + 3.5);
          ctx.lineTo(tx, cy + 9.8);
          ctx.stroke();
        }
        // White brow ridges over fierce glowing crimson eyes
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8.2, cy - 4.2);
        ctx.lineTo(-2.2, cy - 2.6);
        ctx.moveTo(8.2, cy - 4.2);
        ctx.lineTo(2.2, cy - 2.6);
        ctx.stroke();
        drawHeroEyes(ctx, {
          cy: cy - 0.8,
          spacing: 4.5,
          rx: 2.3,
          ry: 1.65,
          irisColor: '#EF4444',
          glow: true,
          fierce: true,
          brows: false,
        });
      }
      return;
    }

    case 'silver_head': {
      // Silver Surfer: Gleaming liquid-chrome sculpted bald head with mirror reflections & pure glowing white cosmic eyes!
      drawEars(ctx, 11.0, cy + 0.5, makeRamp('#CBD5E1'));
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.2, 12.2, 'heroic'),
        makeRamp('#E2E8F0'),
        { lineWidth: 2.0, metallic: true, lightX: -4.2, lightY: cy - 6.2, lightRx: 4.4, lightRy: 2.8 },
      );
      // Mirror-chrome icy-cyan highlight curve
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, cy, 9.6, -2.5, -1.4);
      ctx.stroke();
      drawHeroEyes(ctx, {
        cy: cy - 0.6,
        spacing: 4.3,
        rx: 2.5,
        ry: 1.75,
        irisColor: '#FFFFFF',
        glow: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'stern', cy + 6.4);
      return;
    }

    case 'scarlet_tiara': {
      // Scarlet Witch (Wanda): Flowing lush auburn waves + unmistakable sculpted SCARLET M-SHAPED CHAOS TIARA + glowing rose-crimson eyes!
      // Flowing rich auburn back hair
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-13.2, cy - 5.0);
          ctx.bezierCurveTo(-16.5, cy + 4.5, -14.5, cy + 13.5, -8.5, cy + 14.5);
          ctx.lineTo(8.5, cy + 14.5);
          ctx.bezierCurveTo(14.5, cy + 13.5, 16.5, cy + 4.5, 13.2, cy - 5.0);
          ctx.bezierCurveTo(12.2, cy - 14.5, -12.2, cy - 14.5, -13.2, cy - 5.0);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.9 },
      );
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 10.6, 11.6, 'sleek'),
        skinRamp,
        { lineWidth: 1.9 },
      );
      // Side hair framing cheeks
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.2, cy - 2.5);
          ctx.bezierCurveTo(-11.8, cy - 12.2, -4.5, cy - 14.6, 0, cy - 14.6);
          ctx.bezierCurveTo(4.5, cy - 14.6, 11.8, cy - 12.2, 11.2, cy - 2.5);
          ctx.quadraticCurveTo(6.0, cy - 7.8, 0, cy - 7.5);
          ctx.quadraticCurveTo(-6.0, cy - 7.8, -11.2, cy - 2.5);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.7 },
      );
      // Iconic Scarlet Witch M-shaped crimson Chaos Tiara!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.0, cy - 4.2);
          ctx.lineTo(-10.2, cy - 14.5);
          ctx.lineTo(-5.2, cy - 9.2);
          ctx.lineTo(0, cy - 13.5);
          ctx.lineTo(5.2, cy - 9.2);
          ctx.lineTo(10.2, cy - 14.5);
          ctx.lineTo(11.0, cy - 4.2);
          ctx.lineTo(5.0, cy - 5.8);
          ctx.lineTo(0, cy - 3.6);
          ctx.lineTo(-5.0, cy - 5.8);
          ctx.closePath();
        },
        makeRamp('#DC2626'),
        { lineWidth: 1.75, metallic: true },
      );
      drawHeroEyes(ctx, {
        cy: cy - 0.2,
        spacing: 4.1,
        rx: 2.35,
        ry: 2.1,
        irisColor: '#FB7185',
        glow: true,
        eyelashes: true,
        browColor: '#7C2D12',
      });
      drawHeroMouth(ctx, 'lip', cy + 6.4, '#DC2626');
      return;
    }

    case 'strange_hair': {
      // Doctor Strange: Distinguished slicked dark hair with unmistakable SILVER-WHITE TEMPLE STREAKS + neat sculpted goatee & mustache!
      drawEars(ctx, 11.0, cy + 0.5, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.4, 11.2, 12.0, 'heroic'),
        skinRamp,
        { lineWidth: 1.95 },
      );
      // Distinguished swept-back sorcerer hair
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.5, cy - 2.2);
          ctx.bezierCurveTo(-12.8, cy - 12.8, -5.5, cy - 15.8, 0, cy - 15.6);
          ctx.bezierCurveTo(5.5, cy - 15.8, 12.8, cy - 12.8, 11.5, cy - 2.2);
          ctx.quadraticCurveTo(6.5, cy - 8.2, 0, cy - 6.8); // classic slight widow's peak
          ctx.quadraticCurveTo(-6.5, cy - 8.2, -11.5, cy - 2.2);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.85 },
      );
      // Iconic Doctor Strange SILVER TEMPLE STREAKS!
      ctx.fillStyle = '#E2E8F0';
      for (const side of [-1, 1] as const) {
        ctx.beginPath();
        ctx.moveTo(side * 11.4, cy - 3.0);
        ctx.quadraticCurveTo(side * 10.8, cy - 9.2, side * 7.2, cy - 10.6);
        ctx.lineTo(side * 8.6, cy - 5.5);
        ctx.closePath();
        ctx.fill();
      }
      drawHeroEyes(ctx, {
        cy: cy - 0.6,
        spacing: 4.2,
        rx: 2.3,
        ry: 1.95,
        irisColor: '#38BDF8',
        fierce: true,
        browColor: '#1E293B',
      });
      // Iconic sculpted Doctor Strange sorcerer goatee & thin mustache!
      ctx.strokeStyle = '#1E293B';
      ctx.fillStyle = '#1E293B';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      // Mustache
      ctx.beginPath();
      ctx.moveTo(-4.0, cy + 5.8);
      ctx.quadraticCurveTo(0, cy + 4.4, 4.0, cy + 5.8);
      ctx.stroke();
      // Pointed chin goatee
      ctx.beginPath();
      ctx.moveTo(-2.6, cy + 8.5);
      ctx.lineTo(2.6, cy + 8.5);
      ctx.lineTo(0, cy + 12.2);
      ctx.closePath();
      ctx.fill();
      drawHeroMouth(ctx, 'stern', cy + 7.0);
      return;
    }

    case 'human_hero': {
      // Bespoke unmistakable portraits for Hawkeye, Punisher, Luke Cage, Drax & Sandman!
      drawEars(ctx, id === 'drax' || id === 'sandman' ? 12.2 : 11.2, cy + 0.5, skinRamp);
      celShape(
        ctx,
        () =>
          headContourPath(
            ctx,
            0,
            cy + 0.4,
            id === 'drax' || id === 'sandman' ? 12.4 : 11.4,
            12.2,
            id === 'drax' || id === 'sandman' || id === 'punisher' || id === 'luke-cage' ? 'square' : 'heroic',
          ),
        skinRamp,
        { lineWidth: 1.95, lightX: -3.5, lightY: cy - 5, lightRx: 3.8, lightRy: 2.4 },
      );

      if (id === 'hawkeye') {
        // Windswept spiky-swept archer hair + sleek purple tactical visor shades!
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-11.4, cy - 3.0);
            ctx.bezierCurveTo(-12.5, cy - 12.5, -5.0, cy - 16.2, 2.5, cy - 15.8);
            ctx.lineTo(7.5, cy - 14.5);
            ctx.bezierCurveTo(12.2, cy - 12.5, 12.2, cy - 6.8, 11.2, cy - 2.8);
            ctx.quadraticCurveTo(4.5, cy - 8.5, -1.5, cy - 6.2);
            ctx.quadraticCurveTo(-7.2, cy - 8.2, -11.4, cy - 3.0);
            ctx.closePath();
          },
          hairRamp,
          { lineWidth: 1.85 },
        );
        // Sleek purple Hawkeye tactical archer shades!
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-10.2, cy - 3.2);
            ctx.lineTo(10.2, cy - 3.2);
            ctx.lineTo(8.8, cy + 1.4);
            ctx.lineTo(1.5, cy + 1.4);
            ctx.lineTo(0, cy - 0.5);
            ctx.lineTo(-1.5, cy + 1.4);
            ctx.lineTo(-8.8, cy + 1.4);
            ctx.closePath();
          },
          makeRamp('#9333EA'),
          { lineWidth: 1.55, metallic: true },
        );
        drawHeroMouth(ctx, 'smirk', cy + 6.6);
      } else if (id === 'punisher') {
        // Slick jet-black swept military hair with sharp widow's peak + gritty 5-o'clock jaw stubble + intense glare!
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-11.4, cy - 2.8);
            ctx.bezierCurveTo(-12.2, cy - 12.8, -5.5, cy - 15.0, 0, cy - 14.8);
            ctx.bezierCurveTo(5.5, cy - 15.0, 12.2, cy - 12.8, 11.4, cy - 2.8);
            ctx.lineTo(8.5, cy - 7.5);
            ctx.lineTo(0, cy - 5.2); // classic Frank Castle widow's peak!
            ctx.lineTo(-8.5, cy - 7.5);
            ctx.closePath();
          },
          hairRamp,
          { lineWidth: 1.85 },
        );
        ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.beginPath();
        ctx.ellipse(0, cy + 7.8, 7.6, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        drawHeroEyes(ctx, {
          cy: cy - 0.8,
          spacing: 4.3,
          rx: 2.3,
          ry: 1.75,
          irisColor: '#475569',
          fierce: true,
          browColor: '#0F172A',
        });
        drawHeroMouth(ctx, 'stern', cy + 6.8);
      } else if (id === 'luke-cage') {
        // Clean shaved head with warm specular sheen + sculpted goatee beard + confident smile!
        ctx.fillStyle = '#1F1612';
        ctx.beginPath();
        ctx.moveTo(-4.2, cy + 5.6);
        ctx.quadraticCurveTo(0, cy + 4.4, 4.2, cy + 5.6);
        ctx.lineTo(3.4, cy + 11.8);
        ctx.quadraticCurveTo(0, cy + 13.0, -3.4, cy + 11.8);
        ctx.closePath();
        ctx.fill();
        drawHeroEyes(ctx, {
          cy: cy - 1.0,
          spacing: 4.4,
          rx: 2.3,
          ry: 1.9,
          irisColor: '#1E293B',
          fierce: true,
          browColor: '#1F1612',
        });
        drawHeroMouth(ctx, 'grin', cy + 7.2);
      } else if (id === 'drax') {
        // Bald slate-grey warrior head with bold symmetrical crimson Kree tattoos over brow & cheeks!
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        for (const side of [-1, 1] as const) {
          ctx.beginPath();
          ctx.moveTo(side * 2.5, cy - 11.2);
          ctx.quadraticCurveTo(side * 8.2, cy - 8.5, side * 9.8, cy - 3.8);
          ctx.moveTo(side * 8.8, cy + 2.5);
          ctx.lineTo(side * 4.5, cy + 5.2);
          ctx.stroke();
        }
        drawHeroEyes(ctx, {
          cy: cy - 0.8,
          spacing: 4.8,
          rx: 2.3,
          ry: 1.75,
          irisColor: '#94A3B8',
          fierce: true,
          browColor: '#334155',
        });
        drawHeroMouth(ctx, 'roar', cy + 6.8);
      } else if (id === 'sandman') {
        // Iconic brown wavy flat-top ridged Sandman haircut!
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-12.2, cy - 3.0);
            ctx.lineTo(-11.8, cy - 14.5);
            ctx.quadraticCurveTo(0, cy - 16.0, 11.8, cy - 14.5);
            ctx.lineTo(12.2, cy - 3.0);
            ctx.lineTo(9.2, cy - 7.4);
            ctx.lineTo(-9.2, cy - 7.4);
            ctx.closePath();
          },
          hairRamp,
          { lineWidth: 1.9 },
        );
        // Classic horizontal Sandman hair wave ridges
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 1.25;
        for (const hy of [-12.5, -10.2]) {
          ctx.beginPath();
          ctx.moveTo(-9.5, cy + hy);
          ctx.quadraticCurveTo(-4.5, cy + hy - 1.2, 0, cy + hy);
          ctx.quadraticCurveTo(4.5, cy + hy + 1.2, 9.5, cy + hy);
          ctx.stroke();
        }
        drawHeroEyes(ctx, {
          cy: cy - 0.8,
          spacing: 4.6,
          rx: 2.3,
          ry: 1.85,
          irisColor: '#78350F',
          fierce: true,
          browColor: '#78350F',
        });
        drawHeroMouth(ctx, 'smirk', cy + 6.8);
      }
      return;
    }

    case 'human_long_hair': {
      // Bespoke unmistakable portraits for Black Widow, Gamora, Storm, She-Hulk, Captain Marvel, Phoenix Force & Sentry!
      const isMale = id === 'sentry';
      const isPhoenix = id === 'phoenix-force';
      const isStorm = id === 'storm';
      const isCarol = id === 'captain-marvel';
      const isGamora = id === 'gamora';
      const isSheHulk = id === 'she-hulk';

      // Flowing voluminous back hair (lifted dramatically by energy for Phoenix, Storm & Sentry!)
      const lift = isPhoenix || isStorm ? Math.sin(timeSec * 4.5) * 1.6 : 0;
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-13.4, cy - 5.2);
          ctx.bezierCurveTo(
            -17.5 - (isPhoenix || isStorm ? 2.5 : 0),
            cy + 2.5 + lift,
            -15.8,
            cy + 13.5,
            -8.8,
            cy + 14.8,
          );
          ctx.lineTo(8.8, cy + 14.8);
          ctx.bezierCurveTo(
            15.8,
            cy + 13.5,
            17.5 + (isPhoenix || isStorm ? 2.5 : 0),
            cy + 2.5 - lift,
            13.4,
            cy - 5.2,
          );
          ctx.bezierCurveTo(12.2, cy - 15.2, -12.2, cy - 15.2, -13.4, cy - 5.2);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.95 },
      );

      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, isMale ? 11.4 : 10.8, 11.8, isMale ? 'square' : 'sleek'),
        skinRamp,
        { lineWidth: 1.9, lightX: -3, lightY: cy - 3.5, lightRx: 3.5, lightRy: 2.4 },
      );

      // Sweeping front bangs customized per character!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.4, cy - 1.8);
          ctx.bezierCurveTo(-12.2, cy - 12.8, -4.5, cy - 15.6, 1.5, cy - 15.2);
          ctx.bezierCurveTo(9.2, cy - 14.6, 12.4, cy - 9.2, 11.2, cy - 1.8);
          ctx.quadraticCurveTo(5.5, cy - 8.2, -2.2, cy - 5.6);
          ctx.quadraticCurveTo(-7.8, cy - 6.8, -11.4, cy - 1.8);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.8, lightX: -2, lightY: cy - 10.5, lightRx: 4.5, lightRy: 1.8 },
      );

      // Character-specific iconic head details!
      if (isStorm) {
        // Storm's iconic golden X-Men forehead tiara headband!
        ctx.fillStyle = '#FACC15';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-10.5, cy - 6.5);
        ctx.quadraticCurveTo(0, cy - 4.0, 10.5, cy - 6.5);
        ctx.lineTo(10.5, cy - 8.6);
        ctx.quadraticCurveTo(0, cy - 6.4, -10.5, cy - 8.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (isGamora) {
        // Gamora's signature delicate silver cheekbone markings + magenta-tipped hair accent!
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = 1.1;
        for (const side of [-1, 1] as const) {
          ctx.beginPath();
          ctx.moveTo(side * 6.8, cy + 2.2);
          ctx.lineTo(side * 4.5, cy + 4.4);
          ctx.stroke();
        }
      } else if (isCarol) {
        // Captain Marvel golden binary energy shimmer crown halo
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.3;
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.arc(0, cy - 4.5, 13.5, -2.6, -0.55);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      drawHeroEyes(ctx, {
        cy: cy - 0.2,
        spacing: 4.2,
        rx: 2.35,
        ry: isMale ? 1.95 : 2.2,
        irisColor: c.eyeColor,
        glow: isStorm || isPhoenix || isCarol || isMale,
        fierce: isGamora || isPhoenix || isMale,
        eyelashes: !isMale,
        browColor: isStorm ? '#E2E8F0' : isSheHulk ? '#064E3B' : '#1E1B24',
      });

      if (isMale) {
        drawHeroMouth(ctx, 'stern', cy + 6.6);
      } else {
        const lipCol =
          id === 'black-widow'
            ? '#DC2626'
            : isGamora
              ? '#A21CAF'
              : isSheHulk
                ? '#15803D'
                : '#E11D48';
        drawHeroMouth(ctx, 'lip', cy + 6.4, lipCol);
      }
      return;
    }

    default: {
      // Safe symmetrical fallback (all 56 headStyles are explicitly handled above!)
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.4, 12.0, 'heroic'),
        skinRamp,
        { lineWidth: 2.0 },
      );
      drawHeroEyes(ctx, { cy: cy - 0.8, irisColor: c.eyeColor });
      drawHeroMouth(ctx, 'smirk', cy + 6.5);
    }
  }
}

/**
 * Shared clean anatomical comic skull renderer (Ghost Rider, Red Skull, Taskmaster).
 */
function drawAnatomicalSkull(
  ctx: CanvasRenderingContext2D,
  cy: number,
  boneColor: string,
  eyeGlowColor: string,
  glowEyes: boolean,
  scale = 1,
): void {
  const boneRamp = makeRamp(boneColor);
  ctx.save();
  ctx.translate(0, cy);
  ctx.scale(scale, scale);

  // Sculpted cranium + tapered cheekbone + skull jaw
  celShape(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(0, -12.6);
      ctx.bezierCurveTo(9.5, -12.6, 12.2, -6.2, 11.2, 0.8);
      ctx.quadraticCurveTo(10.2, 4.2, 7.2, 5.2);
      ctx.lineTo(6.4, 11.2);
      ctx.quadraticCurveTo(0, 12.8, -6.4, 11.2);
      ctx.lineTo(-7.2, 5.2);
      ctx.quadraticCurveTo(-10.2, 4.2, -11.2, 0.8);
      ctx.bezierCurveTo(-12.2, -6.2, -9.5, -12.6, 0, -12.6);
      ctx.closePath();
    },
    boneRamp,
    { lineWidth: 2.0, lightX: -3.5, lightY: -6.5, lightRx: 4, lightRy: 2.5 },
  );

  // Deep recessed obsidian eye sockets
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = '#090D1A';
    ctx.beginPath();
    ctx.ellipse(side * 4.4, -0.8, 3.2, 2.7, side * -0.18, 0, Math.PI * 2);
    ctx.fill();
    // Piercing glowing pinprick pupils inside sockets!
    ctx.save();
    if (glowEyes) {
      ctx.shadowColor = eyeGlowColor;
      ctx.shadowBlur = 7;
    }
    ctx.fillStyle = eyeGlowColor;
    ctx.beginPath();
    ctx.arc(side * 4.4, -0.8, 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Inverted-heart nasal cavity
  ctx.fillStyle = '#090D1A';
  ctx.beginPath();
  ctx.moveTo(0, 1.2);
  ctx.lineTo(1.5, 4.0);
  ctx.lineTo(-1.5, 4.0);
  ctx.closePath();
  ctx.fill();

  // Articulated skull jaw teeth grille
  ctx.fillStyle = boneColor === '#DC2626' ? '#F8FAFC' : '#E2E8F0';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, -5.0, 5.8, 10.0, 4.4, 1.2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-5.0, 8.0);
  ctx.lineTo(5.0, 8.0);
  for (const tx of [-2.5, 0, 2.5]) {
    ctx.moveTo(tx, 5.8);
    ctx.lineTo(tx, 10.2);
  }
  ctx.stroke();

  ctx.restore();
}
