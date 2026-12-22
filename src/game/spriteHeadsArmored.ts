import type { AnimalPlayer } from '../types/game';
import {
  INK,
  celShape,
  drawEars,
  drawGlowingLenses,
  drawHeroEyes,
  drawHeroMouth,
  headContourPath,
  makeRamp,
  roundRectPath,
} from './spriteArtPrimitives';

/**
 * Renders masked, helmeted, armored, and visor outfield Marvel heroes & villains.
 * Returns true if handled.
 */
export function drawArmoredOrMaskedHead(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cy: number,
  timeSec: number,
): boolean {
  const c = player.costume;
  const id = player.id;
  const skinRamp = makeRamp(c.skinColor);
  const hairRamp = makeRamp(c.hairColor);
  const suitRamp = makeRamp(c.suitPrimary);
  const secRamp = makeRamp(c.suitSecondary);

  switch (c.headStyle) {
    case 'iron_man': {
      // Iron Man Mk85 (crimson + gold faceplate + cyan eyes) & War Machine (gunmetal + silver + red eyes)
      const isWM = id === 'war-machine';
      const domeRamp = makeRamp(isWM ? '#334155' : '#B91C1C');
      const plateRamp = makeRamp(isWM ? '#94A3B8' : '#FACC15');
      // Metallic sculpted armored helmet dome
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.8, 12.6, 'heroic'),
        domeRamp,
        { lineWidth: 2.0, metallic: true, lightX: -4, lightY: cy - 6, lightRx: 4.2, lightRy: 2.8 },
      );
      // Iconic Iron Man sculpted faceplate silhouette (forehead notch -> cheek planes -> chin plate!)
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-4.8, cy - 11.4);
          ctx.lineTo(-2.2, cy - 8.6);
          ctx.lineTo(2.2, cy - 8.6);
          ctx.lineTo(4.8, cy - 11.4);
          ctx.lineTo(8.8, cy - 5.2);
          ctx.lineTo(9.4, cy + 2.5);
          ctx.lineTo(5.8, cy + 10.6);
          ctx.lineTo(3.4, cy + 11.8);
          ctx.lineTo(-3.4, cy + 11.8);
          ctx.lineTo(-5.8, cy + 10.6);
          ctx.lineTo(-9.4, cy + 2.5);
          ctx.lineTo(-8.8, cy - 5.2);
          ctx.closePath();
        },
        plateRamp,
        { lineWidth: 1.55, metallic: true },
      );
      // Glowing sharp trapezoid eyes
      drawGlowingLenses(ctx, {
        cy: cy - 1.5,
        spacing: 4.4,
        w: 3.1,
        h: 1.55,
        color: isWM ? '#EF4444' : '#7DD3FC',
        tilt: 0.14,
      });
      // Sleek armored mouth slit
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-3.6, cy + 6.4);
      ctx.lineTo(3.6, cy + 6.4);
      ctx.stroke();
      return true;
    }

    case 'spider_mask': {
      // Spider-Man (classic red/black webs/huge white lenses), Miles Morales (black/red webs), Iron Spider (crimson-gold/blue glowing lenses)
      const isMiles = id === 'miles-morales';
      const isIron = id === 'iron-spider';
      const maskRamp = makeRamp(isMiles ? '#0F172A' : isIron ? '#B91C1C' : '#DC2626');
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.6, 12.6, 'heroic'),
        maskRamp,
        {
          lineWidth: 2.0,
          metallic: isIron,
          lightX: -3.5,
          lightY: cy - 6.5,
          lightRx: 4,
          lightRy: 2.6,
        },
      );
      // Delicate symmetrical web pattern radiating from nose bridge
      ctx.save();
      headContourPath(ctx, 0, cy, 11.0, 12.0, 'heroic');
      ctx.clip();
      ctx.strokeStyle = isMiles ? '#EF4444' : isIron ? '#FACC15' : '#090D1A';
      ctx.globalAlpha = isIron ? 0.68 : 0.48;
      ctx.lineWidth = 0.85;
      const webCenterY = cy + 0.5;
      // Radial spokes
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, webCenterY);
        ctx.lineTo(Math.cos(a) * 15, webCenterY + Math.sin(a) * 15);
        ctx.stroke();
      }
      // Concentric web rings
      for (const r of [4.8, 8.6, 12.2]) {
        ctx.beginPath();
        ctx.arc(0, webCenterY, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // HUGE iconic sweeping Spider teardrop lenses!
      drawGlowingLenses(ctx, {
        cy: cy - 0.8,
        spacing: 4.5,
        w: 4.2,
        h: 3.3,
        color: isIron ? '#7DD3FC' : '#FFFFFF',
        rimColor: isIron ? '#FACC15' : isMiles ? '#DC2626' : INK,
        teardrop: true,
      });
      return true;
    }

    case 'cap_helm': {
      // Captain America: Sleek royal-blue cowl, crisp white side wings, bold forehead 'A', exposed heroic jaw & leather chinstrap!
      // Delicate curved white temple wings
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(10.8, cy - 3.0);
            ctx.quadraticCurveTo(16.2, cy - 7.8, 17.5, cy - 11.5);
            ctx.quadraticCurveTo(14.5, cy - 5.2, 15.2, cy - 3.8);
            ctx.quadraticCurveTo(13.2, cy - 1.5, 11.0, cy - 0.2);
            ctx.closePath();
          },
          makeRamp('#F8FAFC'),
          { lineWidth: 1.4 },
        );
        ctx.restore();
      }
      // Head base (skin lower face)
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.6, 12.4, 'square'),
        skinRamp,
        { lineWidth: 2.0 },
      );
      // Royal-blue helmet cowl covering upper head & sides
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.8, cy + 3.2);
          ctx.bezierCurveTo(-12.6, cy - 8.5, -7.2, cy - 13.0, 0, cy - 13.2);
          ctx.bezierCurveTo(7.2, cy - 13.0, 12.6, cy - 8.5, 11.8, cy + 3.2);
          ctx.lineTo(8.2, cy + 2.8);
          ctx.quadraticCurveTo(6.0, cy + 1.2, 0, cy + 2.2);
          ctx.quadraticCurveTo(-6.0, cy + 1.2, -8.2, cy + 2.8);
          ctx.closePath();
        },
        suitRamp,
        { lineWidth: 1.9, lightX: -3.5, lightY: cy - 8, lightRx: 4, lightRy: 2.5 },
      );
      // Brown leather chinstrap along jaw edge
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-9.2, cy + 3.2);
      ctx.quadraticCurveTo(-7.2, cy + 9.8, -4.5, cy + 11.0);
      ctx.moveTo(9.2, cy + 3.2);
      ctx.quadraticCurveTo(7.2, cy + 9.8, 4.5, cy + 11.0);
      ctx.stroke();

      // Crisp white forehead 'A'
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 7.2px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', 0, cy - 7.8);

      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.4,
        rx: 2.3,
        ry: 1.9,
        irisColor: '#38BDF8',
        brows: false,
      });
      drawHeroMouth(ctx, 'smirk', cy + 6.8);
      return true;
    }

    case 'panther_mask': {
      // Black Panther: Sleek obsidian Vibranium helmet, sharp pointed cat ears, silver tribal etchings, luminous violet feline lenses!
      const obsRamp = makeRamp('#111827');
      // Sharp symmetrical triangular panther ears
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(4.2, cy - 10.5);
            ctx.lineTo(10.8, cy - 18.2);
            ctx.lineTo(11.6, cy - 7.2);
            ctx.closePath();
          },
          obsRamp,
          { lineWidth: 1.85, metallic: true },
        );
        ctx.restore();
      }
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.5, 12.2, 'heroic'),
        obsRamp,
        { lineWidth: 2.0, metallic: true, lightX: -3.5, lightY: cy - 6, lightRx: 3.5, lightRy: 2.5 },
      );
      // Sleek silver & violet Wakandan Vibranium mask circuit lines
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(0, cy - 11.2);
      ctx.lineTo(0, cy - 3.2);
      ctx.moveTo(-7.5, cy + 4.5);
      ctx.lineTo(-2.5, cy + 2.5);
      ctx.lineTo(2.5, cy + 2.5);
      ctx.lineTo(7.5, cy + 4.5);
      ctx.stroke();
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-6.2, cy - 7.5);
      ctx.lineTo(-2.2, cy - 4.8);
      ctx.moveTo(6.2, cy - 7.5);
      ctx.lineTo(2.2, cy - 4.8);
      ctx.stroke();

      drawGlowingLenses(ctx, {
        cy: cy - 1.0,
        spacing: 4.5,
        w: 3.5,
        h: 1.85,
        color: '#E9D5FF',
        rimColor: '#A855F7',
        tilt: 0.25,
      });
      return true;
    }

    case 'wolverine_mask': {
      // Wolverine: Vibrant yellow cowl + HUGE sweeping curved sharp jet-black cowl fins + fierce white slit eyes + snarling lower jaw!
      const blackRamp = makeRamp('#0F172A');
      const yellowRamp = makeRamp('#EAB308');
      // Iconic sweeping curved jet-black side cowl fins flaring upward & outward!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(6.5, cy - 4.0);
            ctx.bezierCurveTo(13.5, cy - 8.2, 18.8, cy - 17.5, 20.5, cy - 22.8);
            ctx.bezierCurveTo(14.0, cy - 18.5, 9.8, cy - 14.2, 5.2, cy - 8.5);
            ctx.closePath();
          },
          blackRamp,
          { lineWidth: 1.9 },
        );
        ctx.restore();
      }
      // Face base
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.8, 12.2, 'square'),
        skinRamp,
        { lineWidth: 2.0 },
      );
      // Yellow upper mask cowl
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.8, cy + 2.8);
          ctx.bezierCurveTo(-12.5, cy - 8.5, -7.2, cy - 12.8, 0, cy - 13.0);
          ctx.bezierCurveTo(7.2, cy - 12.8, 12.5, cy - 8.5, 11.8, cy + 2.8);
          ctx.lineTo(7.2, cy + 2.2);
          ctx.lineTo(0, cy + 0.5);
          ctx.lineTo(-7.2, cy + 2.2);
          ctx.closePath();
        },
        yellowRamp,
        { lineWidth: 1.9 },
      );
      // Black mask eye-patch wings sweeping inward to nose bridge!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(1.2, cy - 0.5);
        ctx.lineTo(10.8, cy - 5.5);
        ctx.lineTo(11.4, cy + 1.8);
        ctx.lineTo(2.4, cy + 1.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawGlowingLenses(ctx, {
        cy: cy - 1.2,
        spacing: 5.0,
        w: 3.1,
        h: 1.35,
        color: '#FFFFFF',
        tilt: 0.22,
      });
      // Gritty dark jaw stubble + fierce snarl!
      ctx.fillStyle = 'rgba(30, 41, 59, 0.25)';
      ctx.beginPath();
      ctx.ellipse(0, cy + 7.5, 7.6, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      drawHeroMouth(ctx, 'roar', cy + 6.6);
      return true;
    }

    case 'doom_hood': {
      // Doctor Doom: Iconic draped pointed emerald hood + sculpted riveted steel faceplate + cold glowing eyes + steel mouth grille!
      const hoodRamp = makeRamp('#15803D');
      const steelRamp = makeRamp('#CBD5E1');
      // Outer pointed emerald velvet hood framing entire head
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, cy - 17.5);
          ctx.bezierCurveTo(10.5, cy - 15.2, 15.6, cy - 6.8, 14.5, cy + 9.5);
          ctx.quadraticCurveTo(8.5, cy + 14.0, 0, cy + 13.8);
          ctx.quadraticCurveTo(-8.5, cy + 14.0, -14.5, cy + 9.5);
          ctx.bezierCurveTo(-15.6, cy - 6.8, -10.5, cy - 15.2, 0, cy - 17.5);
          ctx.closePath();
        },
        hoodRamp,
        { lineWidth: 2.1, lightX: -5, lightY: cy - 9, lightRx: 4, lightRy: 3 },
      );
      // Deep inner hood shadow recess
      ctx.fillStyle = '#052E16';
      ctx.beginPath();
      ctx.ellipse(0, cy + 1.2, 10.6, 11.4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sculpted riveted steel Doctor Doom faceplate!
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 1.2, 9.2, 10.4, 'square'),
        steelRamp,
        { lineWidth: 1.75, metallic: true },
      );
      // Rivets along faceplate rim
      ctx.fillStyle = '#475569';
      for (const [rx, ry] of [
        [-6.5, -5.5],
        [6.5, -5.5],
        [-7.2, 3.0],
        [7.2, 3.0],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, cy + ry, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
      // Dark eye sockets + piercing cold glowing eyes
      for (const side of [-1, 1] as const) {
        ctx.fillStyle = '#090D1A';
        ctx.beginPath();
        ctx.ellipse(side * 3.8, cy - 0.6, 2.7, 1.5, side * -0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      drawGlowingLenses(ctx, {
        cy: cy - 0.6,
        spacing: 3.8,
        w: 2.0,
        h: 0.95,
        color: '#F8FAFC',
        tilt: 0.18,
      });
      // Signature vertical-slotted iron mouth grille!
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, -4.6, cy + 4.4, 9.2, 4.4, 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1.0;
      for (const gx of [-2.8, -1.0, 1.0, 2.8]) {
        ctx.beginPath();
        ctx.moveTo(gx, cy + 4.8);
        ctx.lineTo(gx, cy + 8.4);
        ctx.stroke();
      }
      return true;
    }

    case 'loki_horns': {
      // Loki: Sleek jet-black hair, sly smirking face, golden Asgardian crown with HUGE smoothly sweeping S-curved golden horns!
      const goldRamp = makeRamp('#FACC15');
      // Back jet-black hair framing sides
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.2, cy - 3.5);
          ctx.quadraticCurveTo(-13.8, cy + 6.5, -9.2, cy + 12.2);
          ctx.lineTo(9.2, cy + 12.2);
          ctx.quadraticCurveTo(13.8, cy + 6.5, 12.2, cy - 3.5);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.85 },
      );
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 10.6, 11.8, 'sleek'),
        skinRamp,
        { lineWidth: 1.9 },
      );
      // Golden Asgardian brow circlet crown
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.4, cy - 3.5);
          ctx.quadraticCurveTo(-8.5, cy - 12.5, 0, cy - 13.5);
          ctx.quadraticCurveTo(8.5, cy - 12.5, 11.4, cy - 3.5);
          ctx.lineTo(8.8, cy - 3.2);
          ctx.lineTo(0, cy - 6.8);
          ctx.lineTo(-8.8, cy - 3.2);
          ctx.closePath();
        },
        goldRamp,
        { lineWidth: 1.85, metallic: true },
      );
      // Iconic sweeping S-curved golden Loki horns rising gracefully!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(5.8, cy - 9.2);
            ctx.bezierCurveTo(13.5, cy - 11.5, 18.8, cy - 22.0, 12.2, cy - 29.5);
            ctx.bezierCurveTo(13.2, cy - 21.5, 9.5, cy - 15.8, 3.2, cy - 12.0);
            ctx.closePath();
          },
          goldRamp,
          { lineWidth: 1.8, metallic: true },
        );
        ctx.restore();
      }
      drawHeroEyes(ctx, {
        cy: cy - 0.5,
        spacing: 4.1,
        rx: 2.3,
        ry: 1.85,
        irisColor: '#34D399',
        fierce: true,
        browColor: '#0F172A',
      });
      drawHeroMouth(ctx, 'smirk', cy + 6.4);
      return true;
    }

    case 'thor_helm': {
      // Classic Thor (gleaming silver winged helmet + flowing golden hair) vs Thor Stormbreaker (helmetless + full Nordic beard + blazing cyan lightning eyes!)
      const isStorm = id === 'thor-stormbreaker';
      // Flowing Asgardian hair behind head
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.5, cy - 3.0);
          ctx.bezierCurveTo(-15.5, cy + 5.5, -13.5, cy + 13.5, -8.5, cy + 13.8);
          ctx.lineTo(8.5, cy + 13.8);
          ctx.bezierCurveTo(13.5, cy + 13.5, 15.5, cy + 5.5, 12.5, cy - 3.0);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.85 },
      );

      if (!isStorm) {
        // Classic Thor gleaming silver feathered helmet wings!
        const wingRamp = makeRamp('#E2E8F0');
        for (const side of [-1, 1] as const) {
          ctx.save();
          ctx.scale(side, 1);
          celShape(
            ctx,
            () => {
              ctx.beginPath();
              ctx.moveTo(10.5, cy - 4.5);
              ctx.bezierCurveTo(17.5, cy - 10.5, 22.8, cy - 20.5, 21.5, cy - 24.5);
              ctx.quadraticCurveTo(17.2, cy - 18.5, 18.8, cy - 15.2);
              ctx.quadraticCurveTo(15.2, cy - 11.5, 16.5, cy - 8.5);
              ctx.quadraticCurveTo(13.5, cy - 5.2, 10.8, cy - 1.5);
              ctx.closePath();
            },
            wingRamp,
            { lineWidth: 1.8, metallic: true },
          );
          ctx.restore();
        }
      }

      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.4, 11.4, 12.0, 'square'),
        skinRamp,
        { lineWidth: 1.95 },
      );

      if (isStorm) {
        // Thor Stormbreaker: Tousled dark-blond battle hair + full sculpted Nordic beard + blazing lightning eyes!
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-11.8, cy - 2.0);
            ctx.bezierCurveTo(-12.5, cy - 12.5, -5.5, cy - 15.8, 0, cy - 15.2);
            ctx.bezierCurveTo(6.5, cy - 15.8, 12.5, cy - 12.5, 11.8, cy - 2.0);
            ctx.quadraticCurveTo(6.0, cy - 8.5, 1.5, cy - 6.5);
            ctx.lineTo(-1.8, cy - 9.0);
            ctx.quadraticCurveTo(-7.2, cy - 7.8, -11.8, cy - 2.0);
            ctx.closePath();
          },
          hairRamp,
          { lineWidth: 1.85 },
        );
        // Sculpted full Nordic beard
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-10.5, cy + 2.5);
            ctx.quadraticCurveTo(-10.5, cy + 11.2, 0, cy + 13.8);
            ctx.quadraticCurveTo(10.5, cy + 11.2, 10.5, cy + 2.5);
            ctx.quadraticCurveTo(5.8, cy + 6.5, 0, cy + 6.0);
            ctx.quadraticCurveTo(-5.8, cy + 6.5, -10.5, cy + 2.5);
            ctx.closePath();
          },
          hairRamp,
          { lineWidth: 1.5 },
        );
        drawHeroEyes(ctx, {
          cy: cy - 0.8,
          spacing: 4.4,
          rx: 2.5,
          ry: 2.0,
          irisColor: '#7DD3FC',
          glow: true,
          fierce: true,
          browColor: '#92400E',
        });
        // Crackling lightning arc across Stormbreaker Thor's eyes!
        ctx.save();
        ctx.strokeStyle = '#E0F2FE';
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 7;
        ctx.lineWidth = 1.3;
        const j = Math.sin(timeSec * 16) * 1.4;
        ctx.beginPath();
        ctx.moveTo(-11.5, cy - 2.5 + j);
        ctx.lineTo(-7.0, cy - 0.8);
        ctx.moveTo(11.5, cy - 2.5 - j);
        ctx.lineTo(7.0, cy - 0.8);
        ctx.stroke();
        ctx.restore();
        drawHeroMouth(ctx, 'roar', cy + 7.4);
      } else {
        // Classic Thor gleaming silver dome helmet + golden chin stubble
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-12.2, cy - 2.2);
            ctx.bezierCurveTo(-12.5, cy - 11.5, -7.2, cy - 15.6, 0, cy - 16.0);
            ctx.bezierCurveTo(7.2, cy - 15.6, 12.5, cy - 11.5, 12.2, cy - 2.2);
            ctx.lineTo(9.5, cy + 3.2);
            ctx.lineTo(7.8, cy - 2.8);
            ctx.quadraticCurveTo(0, cy - 5.2, -7.8, cy - 2.8);
            ctx.lineTo(-9.5, cy + 3.2);
            ctx.closePath();
          },
          makeRamp('#CBD5E1'),
          { lineWidth: 1.9, metallic: true },
        );
        drawHeroEyes(ctx, {
          cy: cy - 0.5,
          spacing: 4.4,
          rx: 2.35,
          ry: 2.0,
          irisColor: '#38BDF8',
          fierce: true,
          browColor: '#B45309',
        });
        drawHeroMouth(ctx, 'grin', cy + 6.6);
      }
      return true;
    }

    case 'thanos_helm': {
      // Thanos: Monumental purple Titan head + iconic VERTICALLY RIBBED CHIN + royal-gold warlord battle helmet + glowing golden eyes!
      const goldRamp = makeRamp('#FACC15');
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 12.8, 13.0, 'square'),
        skinRamp,
        { lineWidth: 2.05, lightX: -4, lightY: cy - 4, lightRx: 4, lightRy: 2.5 },
      );
      // Iconic Thanos vertical purple chin grooves (instantly unmistakable!)
      ctx.strokeStyle = '#581C87';
      ctx.lineWidth = 1.25;
      for (const cx of [-4.2, -2.1, 0, 2.1, 4.2]) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + 7.2);
        ctx.lineTo(cx * 0.85, cy + 12.6);
        ctx.stroke();
      }
      // Sculpted Golden Titan Warlord Helmet with cheekguards & brow ridge
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-13.4, cy + 4.5);
          ctx.bezierCurveTo(-14.2, cy - 8.5, -8.5, cy - 16.0, 0, cy - 16.6);
          ctx.bezierCurveTo(8.5, cy - 16.0, 14.2, cy - 8.5, 13.4, cy + 4.5);
          ctx.lineTo(9.4, cy + 5.2);
          ctx.lineTo(9.0, cy - 3.5);
          ctx.lineTo(1.6, cy - 4.8);
          ctx.lineTo(0, cy - 1.5);
          ctx.lineTo(-1.6, cy - 4.8);
          ctx.lineTo(-9.0, cy - 3.5);
          ctx.lineTo(-9.4, cy + 5.2);
          ctx.closePath();
        },
        goldRamp,
        { lineWidth: 2.0, metallic: true, lightX: -3.5, lightY: cy - 11, lightRx: 4.5, lightRy: 2.5 },
      );
      // Blue Infinity crest diamond on helmet forehead
      ctx.fillStyle = '#38BDF8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, cy - 13.5);
      ctx.lineTo(2.4, cy - 10.2);
      ctx.lineTo(0, cy - 7.0);
      ctx.lineTo(-2.4, cy - 10.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawHeroEyes(ctx, {
        cy: cy - 1.2,
        spacing: 4.8,
        rx: 2.4,
        ry: 1.75,
        irisColor: '#FDE047',
        glow: true,
        fierce: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'smirk', cy + 5.4);
      return true;
    }

    case 'mysterio_dome': {
      // Mysterio: Perfectly smooth circular pearl-cyan glass fishbowl with glossy specular crescent & swirling mystical green mist inside!
      const domeR = 13.5;
      // Outer glass sphere with rich mystical cyan-emerald radial gradient
      ctx.save();
      const grad = ctx.createRadialGradient(-4, cy - 5, 2, 0, cy, domeR);
      grad.addColorStop(0, '#F0FDF4');
      grad.addColorStop(0.45, '#BAE6FD');
      grad.addColorStop(0.82, '#34D399');
      grad.addColorStop(1, '#0F766E');
      ctx.beginPath();
      ctx.arc(0, cy, domeR, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Swirling animated emerald smoke tendrils inside glass bowl!
      ctx.save();
      ctx.clip();
      const swirl = Math.sin(timeSec * 2.5) * 3.0;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-10, cy + 5 + swirl * 0.4);
      ctx.bezierCurveTo(-4, cy - 4, 4, cy + 6, 10, cy - 2 - swirl * 0.4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-9, cy - 3 - swirl * 0.3);
      ctx.bezierCurveTo(-2, cy + 4, 5, cy - 6, 10, cy + 4 + swirl * 0.3);
      ctx.stroke();
      ctx.restore();

      // Bold comic ink rim around glass bowl
      ctx.beginPath();
      ctx.arc(0, cy, domeR, 0, Math.PI * 2);
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Glossy top-left curved glass specular highlight!
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.ellipse(-5.2, cy - 5.8, 3.6, 1.8, -0.7, 0, Math.PI * 2);
      ctx.fill();

      // Golden metallic neck collar ring sealing the fishbowl
      celShape(
        ctx,
        () => roundRectPath(ctx, -9.5, cy + 10.2, 19.0, 3.8, 1.8),
        makeRamp('#FACC15'),
        { lineWidth: 1.6, metallic: true },
      );
      ctx.restore();
      return true;
    }

    case 'magneto_helm': {
      // Magneto: Iconic sculpted crimson-and-violet Master of Magnetism helmet with distinctive curved brow peak & cheek-hugging guards!
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 11.4, 12.0, 'square'),
        skinRamp,
        { lineWidth: 1.9 },
      );
      // Iconic Magneto crimson battle helmet framing face in a sweeping M-window
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.2, cy + 8.5);
          ctx.bezierCurveTo(-13.8, cy - 8.0, -8.5, cy - 15.6, 0, cy - 16.2);
          ctx.bezierCurveTo(8.5, cy - 15.6, 13.8, cy - 8.0, 12.2, cy + 8.5);
          ctx.lineTo(7.4, cy + 10.2);
          ctx.lineTo(7.2, cy + 1.5);
          ctx.quadraticCurveTo(8.0, cy - 4.2, 3.5, cy - 5.2);
          ctx.lineTo(0, cy - 2.2); // central Magneto brow peak!
          ctx.lineTo(-3.5, cy - 5.2);
          ctx.quadraticCurveTo(-8.0, cy - 4.2, -7.2, cy + 1.5);
          ctx.lineTo(-7.4, cy + 10.2);
          ctx.closePath();
        },
        suitRamp,
        { lineWidth: 2.0, metallic: true, lightX: -4, lightY: cy - 10, lightRx: 4, lightRy: 2.6 },
      );
      // Violet forehead & cheek trim band
      ctx.strokeStyle = '#A855F7';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-10.5, cy - 6.8);
      ctx.quadraticCurveTo(0, cy - 9.8, 10.5, cy - 6.8);
      ctx.stroke();

      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.1,
        rx: 2.3,
        ry: 1.7,
        irisColor: '#E879F9',
        glow: true,
        fierce: true,
        browColor: '#F8FAFC',
      });
      drawHeroMouth(ctx, 'stern', cy + 6.5);
      return true;
    }

    case 'galactus_helm': {
      // Galactus: Iconic giant symmetrical purple tuning-fork cosmic crown rising from both temples + celestial glowing eyes!
      const galRamp = makeRamp('#7E22CE');
      // Towering symmetrical Galactus tuning-fork cosmic horns!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(9.5, cy - 2.0);
            ctx.lineTo(19.5, cy - 4.5);
            ctx.lineTo(19.5, cy - 26.5);
            ctx.lineTo(15.2, cy - 26.5);
            ctx.lineTo(15.2, cy - 10.5);
            ctx.lineTo(9.2, cy - 8.5);
            ctx.closePath();
          },
          galRamp,
          { lineWidth: 1.9, metallic: true },
        );
        // Inner vertical cosmic line detail on fork
        ctx.strokeStyle = '#E879F9';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(17.4, cy - 7.0);
        ctx.lineTo(17.4, cy - 24.0);
        ctx.stroke();
        ctx.restore();
      }
      // Pale cosmic face base
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 11.4, 12.2, 'square'),
        skinRamp,
        { lineWidth: 1.9 },
      );
      // Purple helmet dome + side chin guards
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.2, cy + 8.5);
          ctx.bezierCurveTo(-12.8, cy - 8.5, -7.8, cy - 16.5, 0, cy - 17.2);
          ctx.bezierCurveTo(7.8, cy - 16.5, 12.8, cy - 8.5, 12.2, cy + 8.5);
          ctx.lineTo(7.8, cy + 8.5);
          ctx.lineTo(7.8, cy - 4.2);
          ctx.lineTo(-7.8, cy - 4.2);
          ctx.lineTo(-7.8, cy + 8.5);
          ctx.closePath();
        },
        galRamp,
        { lineWidth: 2.0, metallic: true },
      );
      // Signature rectangular chin piece
      celShape(
        ctx,
        () => roundRectPath(ctx, -4.5, cy + 8.5, 9.0, 4.4, 1.4),
        galRamp,
        { lineWidth: 1.6, metallic: true },
      );
      drawHeroEyes(ctx, {
        cy: cy - 0.6,
        spacing: 4.1,
        rx: 2.6,
        ry: 1.7,
        irisColor: '#F8FAFC',
        glow: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'stern', cy + 5.6);
      return true;
    }

    case 'hela_crown': {
      // Hela: Unmistakable sweeping 6-branch obsidian antler crown fanning gracefully symmetrically above pale fierce Asgardian goddess face!
      const hornRamp = makeRamp('#0F172A');
      const antlers = [
        // Inner tall sweeping spikes
        { bx: 3.5, by: -10.5, cx: 8.5, cy: -22.5, tx: 10.5, ty: -31.5, w: 2.6 },
        // Mid wide sweeping antlers
        { bx: 7.5, by: -8.5, cx: 17.5, cy: -18.5, tx: 23.5, ty: -25.2, w: 2.8 },
        // Outer low razor horns
        { bx: 10.2, by: -4.5, cx: 19.5, cy: -10.2, tx: 25.2, ty: -12.8, w: 2.5 },
      ];
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        for (const a of antlers) {
          celShape(
            ctx,
            () => {
              ctx.beginPath();
              ctx.moveTo(a.bx, cy + a.by);
              ctx.quadraticCurveTo(a.cx, cy + a.cy, a.tx, cy + a.ty);
              ctx.quadraticCurveTo(a.cx + 1.2, cy + a.cy + a.w * 1.4, a.bx + a.w, cy + a.by + 3.2);
              ctx.closePath();
            },
            hornRamp,
            { lineWidth: 1.75, metallic: true },
          );
        }
        ctx.restore();
      }

      // Pale fierce face
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 10.6, 11.8, 'sleek'),
        skinRamp,
        { lineWidth: 1.9 },
      );
      // Sculpted obsidian-emerald horned brow cowl
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.4, cy + 2.5);
          ctx.bezierCurveTo(-12.2, cy - 8.5, -6.5, cy - 13.8, 0, cy - 14.2);
          ctx.bezierCurveTo(6.5, cy - 13.8, 12.2, cy - 8.5, 11.4, cy + 2.5);
          ctx.lineTo(8.5, cy - 3.2);
          ctx.lineTo(0, cy - 5.8);
          ctx.lineTo(-8.5, cy - 3.2);
          ctx.closePath();
        },
        hornRamp,
        { lineWidth: 1.85 },
      );
      // Emerald glowing rune accent on crown brow
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6.2, cy - 6.8);
      ctx.lineTo(0, cy - 9.2);
      ctx.lineTo(6.2, cy - 6.8);
      ctx.stroke();

      drawHeroEyes(ctx, {
        cy: cy - 0.5,
        spacing: 4.1,
        rx: 2.35,
        ry: 1.85,
        irisColor: '#34D399',
        glow: true,
        fierce: true,
        eyelashes: true,
        browColor: '#09090B',
      });
      drawHeroMouth(ctx, 'lip', cy + 6.4, '#065F46');
      return true;
    }

    case 'antman_helm': {
      // Ant-Man (silver/crimson dome + sweeping antennae + glowing ruby lenses + metallic respirator) & Wasp (dark-gold helmet + gold antennae + glowing cyan/gold lenses)
      const isWasp = id === 'wasp';
      const domeRamp = makeRamp(isWasp ? '#1E293B' : '#CBD5E1');
      const accentCol = isWasp ? '#FACC15' : '#DC2626';
      // Twin sleek sweeping curved insect antennae!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(4.2, cy - 10.5);
        ctx.quadraticCurveTo(10.5, cy - 20.5, 15.2, cy - 18.8);
        ctx.stroke();
        ctx.strokeStyle = isWasp ? '#FACC15' : '#E2E8F0';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.6, 12.2, 'heroic'),
        domeRamp,
        { lineWidth: 2.0, metallic: true, lightX: -4, lightY: cy - 6, lightRx: 4, lightRy: 2.6 },
      );
      // Center racing crest stripe on helmet dome
      ctx.fillStyle = accentCol;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      roundRectPath(ctx, -2.2, cy - 12.0, 4.4, 7.6, 1.4);
      ctx.fill();
      ctx.stroke();
      // Large wrap-around insect visor lenses
      drawGlowingLenses(ctx, {
        cy: cy - 1.2,
        spacing: 4.8,
        w: 4.0,
        h: 2.4,
        color: isWasp ? '#FDE047' : '#EF4444',
        rimColor: INK,
        tilt: 0.16,
      });
      // Segmented metallic Pym respirator mouthpiece
      celShape(
        ctx,
        () => roundRectPath(ctx, -5.4, cy + 4.4, 10.8, 5.2, 2.2),
        makeRamp(isWasp ? '#FACC15' : '#475569'),
        { lineWidth: 1.5, metallic: true },
      );
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2.5, cy + 5.2);
      ctx.lineTo(-2.5, cy + 8.8);
      ctx.moveTo(2.5, cy + 5.2);
      ctx.lineTo(2.5, cy + 8.8);
      ctx.stroke();
      return true;
    }

    case 'ultron_head': {
      // Ultron: Gleaming chrome-titanium robot skull, flared side ear-antennae, glowing crimson slit eyes & iconic jagged gaping glowing crimson mouth grille!
      const chromeRamp = makeRamp('#CBD5E1');
      // Flared robotic ear-antennae
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(10.5, cy - 2.0);
            ctx.lineTo(16.2, cy - 6.5);
            ctx.lineTo(15.2, cy + 2.5);
            ctx.lineTo(10.2, cy + 4.2);
            ctx.closePath();
          },
          chromeRamp,
          { lineWidth: 1.7, metallic: true },
        );
        ctx.restore();
      }
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.8, 12.6, 'heroic'),
        chromeRamp,
        { lineWidth: 2.0, metallic: true, lightX: -3.5, lightY: cy - 6.5, lightRx: 4, lightRy: 2.5 },
      );
      // Forehead armor crest notch
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, cy - 12.2);
      ctx.lineTo(0, cy - 4.2);
      ctx.stroke();
      // Glowing angry crimson optic slits
      drawGlowingLenses(ctx, {
        cy: cy - 1.5,
        spacing: 4.5,
        w: 3.4,
        h: 1.45,
        color: '#EF4444',
        tilt: 0.24,
      });
      // Iconic jagged glowing crimson Ultron mouth cavity with vertical steel teeth struts!
      ctx.save();
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 7;
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(-6.2, cy + 3.8);
      ctx.lineTo(0, cy + 2.6);
      ctx.lineTo(6.2, cy + 3.8);
      ctx.lineTo(5.0, cy + 9.2);
      ctx.lineTo(0, cy + 8.0);
      ctx.lineTo(-5.0, cy + 9.2);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Vertical titanium struts across glowing maw
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.3;
      for (const mx of [-2.8, 0, 2.8]) {
        ctx.beginPath();
        ctx.moveTo(mx, cy + 3.0);
        ctx.lineTo(mx, cy + 8.4);
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }

    case 'cyclops_visor': {
      // Cyclops: Blue head cowl exposing windswept brown hair on top + iconic sleek RUBY-QUARTZ golden-rimmed visor!
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 11.4, 12.0, 'heroic'),
        skinRamp,
        { lineWidth: 1.95 },
      );
      // Royal-blue X-Men cowl covering cheeks & neck
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.5, cy + 2.8);
          ctx.bezierCurveTo(-12.2, cy - 6.5, -9.8, cy - 11.2, 0, cy - 11.5);
          ctx.bezierCurveTo(9.8, cy - 11.2, 12.2, cy - 6.5, 11.5, cy + 2.8);
          ctx.lineTo(7.4, cy + 3.0);
          ctx.quadraticCurveTo(0, cy + 1.2, -7.4, cy + 3.0);
          ctx.closePath();
        },
        suitRamp,
        { lineWidth: 1.85 },
      );
      // Exposed windswept brown hair puff on top of cowl!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-9.2, cy - 7.8);
          ctx.bezierCurveTo(-10.5, cy - 15.2, -2.5, cy - 17.5, 4.5, cy - 15.5);
          ctx.bezierCurveTo(10.5, cy - 14.5, 11.8, cy - 10.5, 9.2, cy - 7.8);
          ctx.quadraticCurveTo(2.0, cy - 10.5, -9.2, cy - 7.8);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.8 },
      );
      // Iconic golden-rimmed Ruby-Quartz panoramic optic visor!
      celShape(
        ctx,
        () => roundRectPath(ctx, -11.2, cy - 4.8, 22.4, 6.2, 2.5),
        makeRamp('#FACC15'),
        { lineWidth: 1.75, metallic: true },
      );
      ctx.save();
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#EF4444';
      roundRectPath(ctx, -9.4, cy - 3.3, 18.8, 3.2, 1.4);
      ctx.fill();
      ctx.fillStyle = '#FCA5A5';
      ctx.fillRect(-7.5, cy - 2.3, 15.0, 1.1);
      ctx.restore();

      drawHeroMouth(ctx, 'stern', cy + 6.8);
      return true;
    }

    case 'electro_star': {
      // Electro: Iconic bright golden 5-point lightning-bolt star mask framing fierce glowing cyan eyes!
      const starRamp = makeRamp('#FACC15');
      // 5 dramatic smooth golden lightning spikes radiating around face
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, cy - 24.5); // top tall bolt
          ctx.lineTo(4.2, cy - 12.2);
          ctx.lineTo(18.5, cy - 16.5); // top-right bolt
          ctx.lineTo(11.5, cy - 4.5);
          ctx.lineTo(20.2, cy + 3.2); // lower-right bolt
          ctx.lineTo(10.2, cy + 5.8);
          ctx.lineTo(6.2, cy + 12.0);
          ctx.lineTo(-6.2, cy + 12.0);
          ctx.lineTo(-10.2, cy + 5.8);
          ctx.lineTo(-20.2, cy + 3.2); // lower-left bolt
          ctx.lineTo(-11.5, cy - 4.5);
          ctx.lineTo(-18.5, cy - 16.5); // top-left bolt
          ctx.lineTo(-4.2, cy - 12.2);
          ctx.closePath();
        },
        starRamp,
        { lineWidth: 1.9 },
      );
      // Exposed fierce face window inside golden mask
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 9.6, 10.6, 'heroic'),
        skinRamp,
        { lineWidth: 1.75 },
      );
      // Inner emerald mask bridge
      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.0,
        rx: 2.35,
        ry: 1.85,
        irisColor: '#38BDF8',
        glow: true,
        fierce: true,
        browColor: '#15803D',
      });
      drawHeroMouth(ctx, 'roar', cy + 5.8);
      return true;
    }

    case 'rhino_helm': {
      // Rhino: Heavy gunmetal-grey armored rhinoceros cowl + HUGE unmistakable curved ivory-grey battle horn + upper nose horn!
      const rhinoRamp = makeRamp('#64748B');
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 13.0, 13.2, 'square'),
        rhinoRamp,
        { lineWidth: 2.1, metallic: true, lightX: -4, lightY: cy - 6, lightRx: 4.5, lightRy: 2.8 },
      );
      // Armored rhino ear stubs
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(9.5, cy - 8.5);
            ctx.lineTo(13.8, cy - 13.5);
            ctx.lineTo(12.8, cy - 5.2);
            ctx.closePath();
          },
          rhinoRamp,
          { lineWidth: 1.65 },
        );
        ctx.restore();
      }
      // Recessed skin face opening
      celShape(
        ctx,
        () => roundRectPath(ctx, -7.8, cy - 3.6, 15.6, 12.2, 4.2),
        makeRamp('#E5B293'),
        { lineWidth: 1.6 },
      );
      drawHeroEyes(ctx, {
        cy: cy - 0.5,
        spacing: 4.0,
        rx: 2.1,
        ry: 1.65,
        irisColor: '#1E293B',
        fierce: true,
        browColor: '#334155',
      });
      drawHeroMouth(ctx, 'roar', cy + 5.2);
      // Iconic HUGE curved Rhino forehead horn + smaller upper horn!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-4.0, cy - 5.2);
          ctx.quadraticCurveTo(-2.0, cy - 22.5, 2.5, cy - 25.2);
          ctx.quadraticCurveTo(5.2, cy - 15.0, 4.0, cy - 5.2);
          ctx.closePath();
        },
        makeRamp('#E2E8F0'),
        { lineWidth: 1.9, metallic: true },
      );
      return true;
    }

    case 'moon_hood': {
      // Moon Knight: Draped snow-white crescent hood casting deep shadow over face so ONLY two fierce glowing ice-blue eyes shine out!
      const whiteRamp = makeRamp('#F8FAFC');
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, cy - 17.5);
          ctx.bezierCurveTo(10.5, cy - 15.0, 15.2, cy - 6.5, 14.0, cy + 9.5);
          ctx.quadraticCurveTo(7.5, cy + 13.5, 0, cy + 13.2);
          ctx.quadraticCurveTo(-7.5, cy + 13.5, -14.0, cy + 9.5);
          ctx.bezierCurveTo(-15.2, cy - 6.5, -10.5, cy - 15.0, 0, cy - 17.5);
          ctx.closePath();
        },
        whiteRamp,
        { lineWidth: 2.0 },
      );
      // Deep obsidian dramatic cowl shadow inside hood
      ctx.fillStyle = '#090D1A';
      ctx.beginPath();
      ctx.ellipse(0, cy + 1.5, 9.8, 10.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Subtle silver crescent emblem stitched on hood forehead
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, cy - 10.2, 2.3, 0.5, Math.PI * 2 - 0.5);
      ctx.stroke();
      // Piercing glowing ice-blue Moon Knight eyes!
      drawGlowingLenses(ctx, {
        cy: cy - 0.4,
        spacing: 4.2,
        w: 3.1,
        h: 1.45,
        color: '#7DD3FC',
        rimColor: '#38BDF8',
        tilt: 0.24,
      });
      return true;
    }

    case 'kang_helm': {
      // Kang the Conqueror: Royal-purple conqueror dome helmet + luminous electric-blue face visor with iconic dark vertical cheek scars!
      const purpRamp = makeRamp('#6B21A8');
      const blueRamp = makeRamp('#38BDF8');
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 12.2, 12.8, 'square'),
        purpRamp,
        { lineWidth: 2.0, metallic: true, lightX: -4, lightY: cy - 7, lightRx: 4.5, lightRy: 2.6 },
      );
      // Glowing electric-blue Kang face shield!
      celShape(
        ctx,
        () => roundRectPath(ctx, -8.5, cy - 4.8, 17.0, 14.2, 4.8),
        blueRamp,
        { lineWidth: 1.65, metallic: true },
      );
      // Iconic twin dark vertical lines down Kang's blue face!
      ctx.strokeStyle = '#1E3A8A';
      ctx.lineWidth = 1.25;
      for (const lx of [-5.2, -2.5, 2.5, 5.2]) {
        ctx.beginPath();
        ctx.moveTo(lx, cy - 4.2);
        ctx.lineTo(lx, cy + 8.6);
        ctx.stroke();
      }
      drawHeroEyes(ctx, {
        cy: cy - 0.6,
        spacing: 4.0,
        rx: 2.3,
        ry: 1.65,
        irisColor: '#FFFFFF',
        glow: true,
        fierce: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'stern', cy + 5.8);
      return true;
    }

    case 'vision_head': {
      // Vision: Smooth crimson synthezoid head + emerald-green cheek trim + gleaming golden Mind Stone on forehead!
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.4, 12.4, 'heroic'),
        skinRamp,
        { lineWidth: 2.0, metallic: true, lightX: -3.5, lightY: cy - 6, lightRx: 3.8, lightRy: 2.4 },
      );
      // Emerald synthezoid side temple & ear panels
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.fillStyle = '#15803D';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(11.4, cy - 4.5);
        ctx.lineTo(8.2, cy - 3.2);
        ctx.lineTo(7.8, cy + 5.5);
        ctx.lineTo(10.5, cy + 6.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      // Iconic gleaming golden Mind Stone diamond embedded in forehead!
      ctx.save();
      ctx.shadowColor = '#FACC15';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#FEF08A';
      ctx.strokeStyle = '#CA8A04';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, cy - 10.6);
      ctx.lineTo(2.4, cy - 7.4);
      ctx.lineTo(0, cy - 4.2);
      ctx.lineTo(-2.4, cy - 7.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawHeroEyes(ctx, {
        cy: cy - 0.5,
        spacing: 4.2,
        rx: 2.3,
        ry: 1.8,
        irisColor: '#FDE047',
        glow: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'stern', cy + 6.4);
      return true;
    }

    case 'iron_fist_mask': {
      // Iron Fist: Crisp golden ninja mask with flowing golden tail-ribbons behind head & glowing eyes!
      const goldRamp = makeRamp('#FACC15');
      // Flowing ninja mask tail-ribbons fluttering behind right side
      const flutter = Math.sin(timeSec * 5.0) * 2.0;
      for (const dy of [-1.8, 1.5]) {
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(-9.5, cy - 4.5 + dy);
            ctx.quadraticCurveTo(-18.5, cy - 9.5 + dy + flutter, -23.5, cy - 5.5 + dy + flutter * 1.4);
            ctx.quadraticCurveTo(-17.5, cy - 3.0 + dy + flutter, -9.5, cy - 1.5 + dy);
            ctx.closePath();
          },
          goldRamp,
          { lineWidth: 1.5 },
        );
      }
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.4, 12.2, 'heroic'),
        goldRamp,
        { lineWidth: 2.0, lightX: -3.5, lightY: cy - 6, lightRx: 4, lightRy: 2.5 },
      );
      // Black mask eye band + blazing white/gold eyes
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(-10.5, cy - 3.6);
      ctx.lineTo(0, cy - 1.8);
      ctx.lineTo(10.5, cy - 3.6);
      ctx.lineTo(10.5, cy + 1.4);
      ctx.lineTo(0, cy + 0.4);
      ctx.lineTo(-10.5, cy + 1.4);
      ctx.closePath();
      ctx.fill();
      drawGlowingLenses(ctx, {
        cy: cy - 0.8,
        spacing: 4.5,
        w: 3.1,
        h: 1.35,
        color: '#FFFFFF',
        tilt: 0.22,
      });
      // Faint fabric seam over mouth
      ctx.strokeStyle = '#CA8A04';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-4, cy + 6.5);
      ctx.quadraticCurveTo(0, cy + 5.6, 4, cy + 6.5);
      ctx.stroke();
      return true;
    }

    case 'daredevil_mask': {
      // Daredevil: Deep-crimson devil cowl + two sharp little curved horns + red lenses + exposed determined jaw!
      const redRamp = makeRamp('#991B1B');
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.4, 12.2, 'square'),
        skinRamp,
        { lineWidth: 1.95 },
      );
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.5, cy + 3.2);
          ctx.bezierCurveTo(-12.2, cy - 8.5, -7.2, cy - 13.0, 0, cy - 13.2);
          ctx.bezierCurveTo(7.2, cy - 13.0, 12.2, cy - 8.5, 11.5, cy + 3.2);
          ctx.lineTo(7.2, cy + 2.8);
          ctx.lineTo(0, cy + 0.8);
          ctx.lineTo(-7.2, cy + 2.8);
          ctx.closePath();
        },
        redRamp,
        { lineWidth: 1.9, lightX: -3.5, lightY: cy - 8, lightRx: 4, lightRy: 2.5 },
      );
      // Iconic twin small devil horns on forehead!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(3.8, cy - 11.2);
            ctx.quadraticCurveTo(6.2, cy - 17.0, 8.2, cy - 16.5);
            ctx.quadraticCurveTo(7.8, cy - 12.2, 6.8, cy - 9.5);
            ctx.closePath();
          },
          makeRamp('#DC2626'),
          { lineWidth: 1.55 },
        );
        ctx.restore();
      }
      drawGlowingLenses(ctx, {
        cy: cy - 1.2,
        spacing: 4.4,
        w: 3.1,
        h: 1.55,
        color: '#EF4444',
        rimColor: '#450A0A',
        tilt: 0.2,
      });
      drawHeroMouth(ctx, 'stern', cy + 6.8);
      return true;
    }

    case 'deadpool_mask': {
      // Deadpool: Bright crimson full mask + iconic bold black teardrop eye patches + expressive white eyes!
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.6, 12.4, 'heroic'),
        makeRamp('#DC2626'),
        { lineWidth: 2.0, lightX: -3.5, lightY: cy - 6.5, lightRx: 4, lightRy: 2.5 },
      );
      // Signature bold black teardrop eye patches!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(1.8, cy - 0.5);
        ctx.bezierCurveTo(2.5, cy - 6.8, 7.5, cy - 7.6, 9.6, cy - 3.6);
        ctx.bezierCurveTo(10.5, cy + 1.5, 6.8, cy + 5.2, 2.2, cy + 3.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Expressive Deadpool cheeky squinting white eyes (one slightly narrower = classic comic personality!)
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-5.4, cy - 1.0, 2.4, 1.55, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(5.4, cy - 1.2, 2.5, 1.15, 0.22, 0, Math.PI * 2);
      ctx.fill();
      return true;
    }

    case 'starlord_helm': {
      // Star-Lord: Sleek silver Ravager helmet exposing tousled brown hair on top + glowing crimson circular lenses + ribbed respirator!
      const silverRamp = makeRamp('#CBD5E1');
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 11.5, 12.0, 'heroic'),
        silverRamp,
        { lineWidth: 2.0, metallic: true },
      );
      // Exposed tousled brown hair crest on top!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-10.2, cy - 6.5);
          ctx.bezierCurveTo(-11.5, cy - 15.2, -3.5, cy - 17.5, 3.8, cy - 15.5);
          ctx.bezierCurveTo(10.5, cy - 14.5, 12.2, cy - 9.8, 10.2, cy - 6.5);
          ctx.quadraticCurveTo(3.5, cy - 9.5, -1.5, cy - 7.8);
          ctx.quadraticCurveTo(-6.2, cy - 9.5, -10.2, cy - 6.5);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.85 },
      );
      // Iconic glowing crimson circular Ravager eye lenses!
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        ctx.arc(side * 4.6, cy - 0.8, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#EF4444';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = '#334155';
        ctx.stroke();
        ctx.fillStyle = '#FCA5A5';
        ctx.beginPath();
        ctx.arc(side * 4.6 - 0.7, cy - 1.5, 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Ribbed dual-vent metallic respirator mouthpiece
      celShape(
        ctx,
        () => roundRectPath(ctx, -6.2, cy + 4.0, 12.4, 5.6, 2.2),
        makeRamp('#64748B'),
        { lineWidth: 1.5, metallic: true },
      );
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      for (const gx of [-3.2, 0, 3.2]) {
        ctx.beginPath();
        ctx.moveTo(gx, cy + 4.8);
        ctx.lineTo(gx, cy + 8.8);
        ctx.stroke();
      }
      return true;
    }

    case 'falcon_goggles': {
      // Falcon (Sam Wilson): Clean short fade + crisp goatee + unmistakable sleek crimson wrap-around EXO-7 tactical goggles!
      drawEars(ctx, 11.2, cy + 0.5, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.4, 11.4, 12.0, 'heroic'),
        skinRamp,
        { lineWidth: 1.95 },
      );
      // Crisp short fade hairline
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.2, cy - 3.5);
          ctx.bezierCurveTo(-11.5, cy - 12.0, -5.5, cy - 13.5, 0, cy - 13.5);
          ctx.bezierCurveTo(5.5, cy - 13.5, 11.5, cy - 12.0, 11.2, cy - 3.5);
          ctx.quadraticCurveTo(5.2, cy - 8.2, 0, cy - 7.8);
          ctx.quadraticCurveTo(-5.2, cy - 8.2, -11.2, cy - 3.5);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.75 },
      );
      // Sleek crimson-tinted wrap-around EXO-7 tactical flight goggles!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-10.8, cy - 3.8);
          ctx.quadraticCurveTo(-5.5, cy - 5.2, 0, cy - 3.2);
          ctx.quadraticCurveTo(5.5, cy - 5.2, 10.8, cy - 3.8);
          ctx.lineTo(10.2, cy + 1.5);
          ctx.quadraticCurveTo(5.5, cy + 3.2, 0, cy + 0.5);
          ctx.quadraticCurveTo(-5.5, cy + 3.2, -10.2, cy + 1.5);
          ctx.closePath();
        },
        makeRamp('#EF4444'),
        { lineWidth: 1.65, metallic: true },
      );
      // Crisp goatee + confident grin
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, cy + 7.2, 3.6, 0.25, Math.PI - 0.25);
      ctx.stroke();
      drawHeroMouth(ctx, 'grin', cy + 6.6);
      return true;
    }

    case 'bucky_mask': {
      // Winter Soldier (Bucky): Tousled shoulder-length dark-brown hair + iconic black tactical domino eye mask + fierce blue eyes!
      // Shoulder-length dark hair framing back of head
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.2, cy - 3.0);
          ctx.bezierCurveTo(-14.8, cy + 4.8, -13.2, cy + 12.5, -8.5, cy + 13.0);
          ctx.lineTo(8.5, cy + 13.0);
          ctx.bezierCurveTo(13.2, cy + 12.5, 14.8, cy + 4.8, 12.2, cy - 3.0);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.85 },
      );
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.4, 11.2, 12.0, 'square'),
        skinRamp,
        { lineWidth: 1.95 },
      );
      // Black tactical eye-shadow domino mask across eyes
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.moveTo(-10.5, cy - 3.2);
      ctx.lineTo(10.5, cy - 3.2);
      ctx.lineTo(9.8, cy + 1.8);
      ctx.lineTo(1.2, cy + 1.2);
      ctx.lineTo(0, cy + 2.4);
      ctx.lineTo(-1.2, cy + 1.2);
      ctx.lineTo(-9.8, cy + 1.8);
      ctx.closePath();
      ctx.fill();
      // Swept dark front bangs
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.4, cy - 2.2);
          ctx.bezierCurveTo(-12.0, cy - 12.5, -4.5, cy - 14.8, 2.5, cy - 13.8);
          ctx.bezierCurveTo(9.8, cy - 12.8, 12.0, cy - 8.2, 11.2, cy - 2.2);
          ctx.quadraticCurveTo(5.2, cy - 7.8, -1.5, cy - 5.2);
          ctx.quadraticCurveTo(-7.2, cy - 6.8, -11.4, cy - 2.2);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.8 },
      );
      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.3,
        rx: 2.3,
        ry: 1.75,
        irisColor: '#60A5FA',
        fierce: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'stern', cy + 6.8);
      return true;
    }

    case 'doc_ock_goggles': {
      // Doctor Octopus: Iconic dark-brown bowl-cut hair + HUGE round gleaming amber-gold scientific goggles + wicked smirk!
      drawEars(ctx, 11.4, cy + 1.0, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 11.6, 12.0, 'square'),
        skinRamp,
        { lineWidth: 1.95 },
      );
      // Iconic Otto Octavius brown bowl-cut fringe!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.2, cy - 2.0);
          ctx.bezierCurveTo(-13.2, cy - 12.5, -6.5, cy - 15.2, 0, cy - 15.2);
          ctx.bezierCurveTo(6.5, cy - 15.2, 13.2, cy - 12.5, 12.2, cy - 2.0);
          ctx.lineTo(10.5, cy - 5.8);
          ctx.lineTo(-10.5, cy - 5.8);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.9 },
      );
      // Wide glowing amber-gold scientific goggles!
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-11.2, cy - 1.0);
      ctx.lineTo(11.2, cy - 1.0);
      ctx.stroke();
      for (const side of [-1, 1] as const) {
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.arc(side * 4.7, cy - 0.8, 4.1, 0, Math.PI * 2);
          },
          makeRamp('#FACC15'),
          { lineWidth: 1.85, metallic: true, lightX: side * 4.7 - 1.2, lightY: cy - 2.2, lightRx: 1.4, lightRy: 1.0 },
        );
      }
      drawHeroMouth(ctx, 'smirk', cy + 6.8);
      return true;
    }

    case 'vulture_visor': {
      // Vulture: Sleek dark-armored flight helmet + luminous toxic-green dual-lens visor + fluffy pale-grey aviator shearling collar!
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.6, 12.2, 'heroic'),
        makeRamp('#1E293B'),
        { lineWidth: 2.0, metallic: true },
      );
      // Toxic-green glowing aviator goggles visor
      drawGlowingLenses(ctx, {
        cy: cy - 1.2,
        spacing: 4.6,
        w: 3.8,
        h: 2.3,
        color: '#4ADE80',
        rimColor: '#14532D',
        tilt: 0.14,
      });
      // Beaked metallic respirator mask
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-4.8, cy + 3.2);
          ctx.lineTo(4.8, cy + 3.2);
          ctx.lineTo(2.8, cy + 10.8);
          ctx.lineTo(-2.8, cy + 10.8);
          ctx.closePath();
        },
        makeRamp('#475569'),
        { lineWidth: 1.5, metallic: true },
      );
      // Fluffy pale-grey shearling aviator collar around neck!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.ellipse(0, cy + 12.0, 12.5, 4.0, 0, 0, Math.PI * 2);
        },
        makeRamp('#E2E8F0'),
        { lineWidth: 1.75 },
      );
      return true;
    }

    case 'shocker_mask': {
      // Shocker: Unmistakable golden-yellow diamond-quilted mask with crisp brown lattice & clean white oval lenses!
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.6, 12.4, 'heroic'),
        makeRamp('#EAB308'),
        { lineWidth: 2.0 },
      );
      // Signature brown quilted diamond lattice clipped cleanly inside mask
      ctx.save();
      headContourPath(ctx, 0, cy, 11.0, 11.8, 'heroic');
      ctx.clip();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let d = -18; d <= 18; d += 5.2) {
        ctx.moveTo(d - 12, cy - 14);
        ctx.lineTo(d + 12, cy + 14);
        ctx.moveTo(d + 12, cy - 14);
        ctx.lineTo(d - 12, cy + 14);
      }
      ctx.stroke();
      ctx.restore();
      // Crisp white oval eye lenses with dark brown frame
      drawGlowingLenses(ctx, {
        cy: cy - 1.0,
        spacing: 4.6,
        w: 3.3,
        h: 2.1,
        color: '#FFFFFF',
        rimColor: '#451A03',
        tilt: 0.12,
      });
      return true;
    }

    default:
      return false;
  }
}
