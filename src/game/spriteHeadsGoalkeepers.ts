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
  shadeColor,
} from './spriteArtPrimitives';

/**
 * Renders all 12 dedicated Marvel Goalkeeper heads with unmistakable iconic comic silhouettes.
 * Returns true if the headStyle was handled, false otherwise.
 */
export function drawGoalkeeperHead(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cy: number,
  timeSec: number,
): boolean {
  const c = player.costume;
  const skinRamp = makeRamp(c.skinColor);
  const hairRamp = makeRamp(c.hairColor);
  const suitRamp = makeRamp(c.suitPrimary);
  const secRamp = makeRamp(c.suitSecondary);

  switch (c.headStyle) {
    case 'mbaku_mask': {
      // M'Baku: Strong heroic face + full Jabari beard + majestic white Gorilla fur headdress resting on crown!
      drawEars(ctx, 11.8, cy + 1, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 12.2, 12.6, 'square'),
        skinRamp,
        { lineWidth: 2.0, lightX: -3.5, lightY: cy - 4, lightRx: 4, lightRy: 3 },
      );
      // Thick sculpted dark Jabari beard & mustache
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.2, cy + 1.5);
          ctx.quadraticCurveTo(-11.5, cy + 10.5, -5.0, cy + 12.6);
          ctx.quadraticCurveTo(0, cy + 14.0, 5.0, cy + 12.6);
          ctx.quadraticCurveTo(11.5, cy + 10.5, 11.2, cy + 1.5);
          ctx.quadraticCurveTo(7.5, cy + 6.5, 0, cy + 6.2);
          ctx.quadraticCurveTo(-7.5, cy + 6.5, -11.2, cy + 1.5);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.5 },
      );
      drawHeroEyes(ctx, {
        cy: cy + 0.5,
        spacing: 4.5,
        rx: 2.3,
        ry: 2.0,
        irisColor: '#FEF3C7',
        fierce: true,
        browColor: '#1E1B18',
      });
      drawHeroMouth(ctx, 'stern', cy + 7.6);

      // Iconic carved ivory-white Jabari Gorilla Headdress crowning the forehead!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.5, cy - 2.2);
          ctx.bezierCurveTo(-13.8, cy - 11.5, -7.8, cy - 17.5, 0, cy - 17.8);
          ctx.bezierCurveTo(7.8, cy - 17.5, 13.8, cy - 11.5, 12.5, cy - 2.2);
          ctx.quadraticCurveTo(6.0, cy - 4.8, 0, cy - 4.0);
          ctx.quadraticCurveTo(-6.0, cy - 4.8, -12.5, cy - 2.2);
          ctx.closePath();
        },
        makeRamp('#E2E8F0'),
        { lineWidth: 2.0, lightX: -3, lightY: cy - 12, lightRx: 4.5, lightRy: 3 },
      );
      // Carved dark tribal brow & gorilla snout details on headdress
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(-4.0, cy - 10.2, 2.0, 1.3, 0.2, 0, Math.PI * 2);
      ctx.ellipse(4.0, cy - 10.2, 2.0, 1.3, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10.5, cy - 4.5);
      ctx.quadraticCurveTo(0, cy - 7.5, 10.5, cy - 4.5);
      ctx.stroke();
      return true;
    }

    case 'korg_rock': {
      // Korg: Cleanly faceted blue-grey Kronan stone mosaic boulder head + warm amber eyes & friendly grin!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, cy - 14.5);
          ctx.lineTo(8.5, cy - 12.2);
          ctx.lineTo(13.2, cy - 4.5);
          ctx.lineTo(12.2, cy + 5.8);
          ctx.lineTo(6.8, cy + 12.2);
          ctx.lineTo(-6.8, cy + 12.2);
          ctx.lineTo(-12.2, cy + 5.8);
          ctx.lineTo(-13.2, cy - 4.5);
          ctx.lineTo(-8.5, cy - 12.2);
          ctx.closePath();
        },
        skinRamp,
        { lineWidth: 2.1, lightX: -4, lightY: cy - 7, lightRx: 4, lightRy: 3 },
      );
      // Clean symmetrical stone mosaic plate seams
      ctx.save();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-8.5, cy - 12.2);
      ctx.lineTo(-4.5, cy - 5.2);
      ctx.lineTo(4.5, cy - 5.2);
      ctx.lineTo(8.5, cy - 12.2);
      ctx.moveTo(0, cy - 14.5);
      ctx.lineTo(0, cy - 5.2);
      ctx.moveTo(-13.0, cy - 4.5);
      ctx.lineTo(-6.5, cy - 3.5);
      ctx.moveTo(13.0, cy - 4.5);
      ctx.lineTo(6.5, cy - 3.5);
      ctx.moveTo(-11.0, cy + 5.2);
      ctx.lineTo(-5.8, cy + 3.8);
      ctx.moveTo(11.0, cy + 5.2);
      ctx.lineTo(5.8, cy + 3.8);
      ctx.stroke();
      ctx.restore();
      drawHeroEyes(ctx, {
        cy: cy - 1.2,
        spacing: 4.8,
        rx: 2.5,
        ry: 2.2,
        irisColor: '#FDE047',
        glow: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'grin', cy + 6.5);
      return true;
    }

    case 'wong_head': {
      // Wong: Clean heroic bald sorcerer head, determined brows, neat goatee!
      drawEars(ctx, 11.4, cy + 0.5, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.8, 12.4, 'heroic'),
        skinRamp,
        { lineWidth: 2.0, lightX: -3.5, lightY: cy - 6.5, lightRx: 4.2, lightRy: 2.8 },
      );
      // Subtle shaved scalp shadow + determined expression
      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.5,
        rx: 2.3,
        ry: 2.0,
        irisColor: '#451A03',
        fierce: true,
        browColor: '#1E293B',
      });
      // Neat sorcerer goatee & mustache
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(-3.4, cy + 5.5);
      ctx.quadraticCurveTo(0, cy + 4.4, 3.4, cy + 5.5);
      ctx.lineTo(2.4, cy + 11.2);
      ctx.quadraticCurveTo(0, cy + 12.6, -2.4, cy + 11.2);
      ctx.closePath();
      ctx.fill();
      drawHeroMouth(ctx, 'stern', cy + 7.2);
      return true;
    }

    case 'blob_head': {
      // Blob: Huge wide heavy-set jowled face + messy brown fringe + cheeky smirk!
      drawEars(ctx, 13.6, cy + 1.0, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 14.0, 13.0, 'wide'),
        skinRamp,
        { lineWidth: 2.1, lightX: -4, lightY: cy - 5, lightRx: 5, lightRy: 3 },
      );
      // Messy brown hair tuft on top
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.5, cy - 3.5);
          ctx.bezierCurveTo(-13.5, cy - 12.5, -6.5, cy - 15.2, 0, cy - 14.6);
          ctx.bezierCurveTo(6.5, cy - 15.2, 13.5, cy - 12.5, 12.5, cy - 3.5);
          ctx.quadraticCurveTo(7.5, cy - 8.8, 2.0, cy - 7.0);
          ctx.lineTo(-1.0, cy - 9.2);
          ctx.quadraticCurveTo(-7.2, cy - 8.5, -12.5, cy - 3.5);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.85 },
      );
      drawHeroEyes(ctx, {
        cy: cy - 1.5,
        spacing: 4.8,
        rx: 2.2,
        ry: 1.9,
        irisColor: '#1E293B',
        fierce: true,
        browColor: '#451A03',
      });
      // Double-chin crease line
      ctx.strokeStyle = skinRamp.dark;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, cy + 7.8, 6.2, 0.35, Math.PI - 0.35);
      ctx.stroke();
      drawHeroMouth(ctx, 'smirk', cy + 5.6);
      return true;
    }

    case 'colossus_steel': {
      // Colossus: Gleaming organic-steel silver head + crisp square metallic jaw + flat-top black hair!
      drawEars(ctx, 12.0, cy + 0.5, skinRamp);
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 12.4, 12.8, 'square'),
        skinRamp,
        { lineWidth: 2.0, metallic: true, lightX: -4, lightY: cy - 4, lightRx: 3.8, lightRy: 3 },
      );
      // Crisp metallic jaw ridge lines
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-10.5, cy + 4.0);
      ctx.lineTo(-6.2, cy + 6.0);
      ctx.moveTo(10.5, cy + 4.0);
      ctx.lineTo(6.2, cy + 6.0);
      ctx.stroke();
      // Iconic Russian flat-top jet-black haircut
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.8, cy - 3.5);
          ctx.lineTo(-11.2, cy - 13.8);
          ctx.quadraticCurveTo(0, cy - 15.2, 11.2, cy - 13.8);
          ctx.lineTo(11.8, cy - 3.5);
          ctx.lineTo(9.2, cy - 7.8);
          ctx.lineTo(-9.2, cy - 7.8);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.9 },
      );
      drawHeroEyes(ctx, {
        cy: cy - 1.2,
        spacing: 4.8,
        rx: 2.4,
        ry: 1.9,
        irisColor: '#E0F2FE',
        glow: true,
        fierce: true,
        browColor: '#0F172A',
      });
      drawHeroMouth(ctx, 'stern', cy + 6.8);
      return true;
    }

    case 'thing_rock': {
      // The Thing (Ben Grimm): Unmistakable craggy burnt-orange stone head, heavy overhanging rocky brow, warm sky-blue eyes!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(0, cy - 13.6);
          ctx.lineTo(9.2, cy - 11.5);
          ctx.lineTo(13.6, cy - 3.8);
          ctx.lineTo(13.0, cy + 6.8);
          ctx.lineTo(7.4, cy + 12.6);
          ctx.lineTo(-7.4, cy + 12.6);
          ctx.lineTo(-13.0, cy + 6.8);
          ctx.lineTo(-13.6, cy - 3.8);
          ctx.lineTo(-9.2, cy - 11.5);
          ctx.closePath();
        },
        skinRamp,
        { lineWidth: 2.1, lightX: -4, lightY: cy - 7, lightRx: 4.5, lightRy: 2.8 },
      );
      // Heavy overhanging Ben Grimm rocky brow plate!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.8, cy - 4.8);
          ctx.quadraticCurveTo(-5.5, cy - 7.2, 0, cy - 4.2);
          ctx.quadraticCurveTo(5.5, cy - 7.2, 12.8, cy - 4.8);
          ctx.lineTo(11.6, cy - 1.5);
          ctx.quadraticCurveTo(5.2, cy - 3.2, 0, cy - 1.4);
          ctx.quadraticCurveTo(-5.2, cy - 3.2, -11.6, cy - 1.5);
          ctx.closePath();
        },
        makeRamp('#C2410C'),
        { lineWidth: 1.65 },
      );
      // Clean orange stone plate crack lines
      ctx.strokeStyle = '#7C2D12';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-6.5, cy - 12.0);
      ctx.lineTo(-4.0, cy - 6.2);
      ctx.moveTo(6.5, cy - 12.0);
      ctx.lineTo(4.0, cy - 6.2);
      ctx.moveTo(0, cy - 13.4);
      ctx.lineTo(0, cy - 5.2);
      ctx.moveTo(-11.5, cy + 4.0);
      ctx.lineTo(-6.5, cy + 2.8);
      ctx.moveTo(11.5, cy + 4.0);
      ctx.lineTo(6.5, cy + 2.8);
      ctx.stroke();

      drawHeroEyes(ctx, {
        cy: cy + 0.2,
        spacing: 4.8,
        rx: 2.4,
        ry: 1.9,
        irisColor: '#38BDF8',
        brows: false,
      });
      drawHeroMouth(ctx, 'roar', cy + 7.4);
      return true;
    }

    case 'invisible_woman': {
      // Invisible Woman (Sue Storm): Lush golden-blonde wavy hair + shimmering cyan psychic rim + confident smile!
      // Back golden hair volume
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-13.2, cy - 5.5);
          ctx.bezierCurveTo(-16.2, cy + 3.5, -14.8, cy + 12.5, -9.2, cy + 14.5);
          ctx.lineTo(9.2, cy + 14.5);
          ctx.bezierCurveTo(14.8, cy + 12.5, 16.2, cy + 3.5, 13.2, cy - 5.5);
          ctx.bezierCurveTo(12.2, cy - 14.5, -12.2, cy - 14.5, -13.2, cy - 5.5);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.95 },
      );
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy + 0.5, 10.8, 11.6, 'sleek'),
        skinRamp,
        { lineWidth: 1.9, lightX: -3, lightY: cy - 3, lightRx: 3.5, lightRy: 2.5 },
      );
      // Sweeping blonde bangs framing forehead
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.2, cy - 2.0);
          ctx.bezierCurveTo(-11.6, cy - 12.8, 0, cy - 15.2, 10.5, cy - 10.2);
          ctx.bezierCurveTo(12.4, cy - 6.8, 11.6, cy - 1.8, 10.6, cy - 1.2);
          ctx.quadraticCurveTo(4.2, cy - 8.2, -3.5, cy - 5.5);
          ctx.quadraticCurveTo(-8.4, cy - 4.2, -11.2, cy - 2.0);
          ctx.closePath();
        },
        hairRamp,
        { lineWidth: 1.8, lightX: -2, lightY: cy - 10, lightRx: 4.5, lightRy: 2.0 },
      );
      drawHeroEyes(ctx, {
        cy: cy - 0.2,
        spacing: 4.2,
        rx: 2.35,
        ry: 2.25,
        irisColor: '#38BDF8',
        eyelashes: true,
        browColor: '#A16207',
      });
      drawHeroMouth(ctx, 'lip', cy + 6.4, '#EC4899');
      // Subtle animated cyan invisible force halo around head
      ctx.save();
      ctx.strokeStyle = '#7DD3FC';
      ctx.globalAlpha = 0.45 + Math.sin(timeSec * 4) * 0.2;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, cy, 16.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'juggernaut_dome': {
      // Juggernaut: Iconic HUGE smooth hemispherical crimson-bronze Cytorak battle dome with recessed face slot & metal rivets!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-15.5, cy + 11.2);
          ctx.bezierCurveTo(-16.8, cy - 7.5, -11.5, cy - 16.8, 0, cy - 17.2);
          ctx.bezierCurveTo(11.5, cy - 16.8, 16.8, cy - 7.5, 15.5, cy + 11.2);
          ctx.quadraticCurveTo(0, cy + 13.8, -15.5, cy + 11.2);
          ctx.closePath();
        },
        suitRamp,
        { lineWidth: 2.2, metallic: true, lightX: -5, lightY: cy - 9, lightRx: 5.5, lightRy: 4 },
      );
      // Heavy vertical brow seam + steel rivets along helmet rim
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, cy - 17.0);
      ctx.lineTo(0, cy - 4.2);
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      for (const rx of [-12.2, -8.0, 8.0, 12.2]) {
        ctx.beginPath();
        ctx.arc(rx, cy + 8.5, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Deep recessed dark armored T-window revealing fierce glowing eyes & snarling teeth!
      ctx.fillStyle = '#18100C';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      roundRectPath(ctx, -8.2, cy - 4.2, 16.4, 11.5, 2.5);
      ctx.fill();
      ctx.stroke();
      // Face skin showing inside lower slot
      ctx.fillStyle = c.skinColor;
      roundRectPath(ctx, -5.8, cy + 2.0, 11.6, 4.8, 1.5);
      ctx.fill();
      drawHeroEyes(ctx, {
        cy: cy - 1.0,
        spacing: 4.2,
        rx: 2.4,
        ry: 1.5,
        irisColor: '#FEF08A',
        glow: true,
        fierce: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'roar', cy + 4.4);
      return true;
    }

    case 'heimdall_helm': {
      // Heimdall: Regal gleaming golden Asgardian helmet with sweeping ram horns & blazing all-seeing orange-gold eyes!
      // Sweeping golden horns behind crown
      const goldRamp = makeRamp('#F59E0B');
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(9.5, cy - 6.5);
            ctx.bezierCurveTo(18.5, cy - 11.5, 22.5, cy - 22.5, 15.5, cy - 26.2);
            ctx.bezierCurveTo(16.8, cy - 19.5, 13.5, cy - 14.5, 7.2, cy - 11.2);
            ctx.closePath();
          },
          goldRamp,
          { lineWidth: 1.85, metallic: true },
        );
        ctx.restore();
      }
      // Head face base
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.6, 12.2, 'square'),
        skinRamp,
        { lineWidth: 1.9 },
      );
      // Golden Asgardian winged brow dome + cheekguards
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.2, cy + 6.5);
          ctx.bezierCurveTo(-13.4, cy - 8.5, -7.8, cy - 16.2, 0, cy - 16.5);
          ctx.bezierCurveTo(7.8, cy - 16.2, 13.4, cy - 8.5, 12.2, cy + 6.5);
          ctx.lineTo(8.0, cy + 7.2);
          ctx.lineTo(7.8, cy - 3.8);
          ctx.lineTo(1.8, cy - 5.2);
          ctx.lineTo(0, cy + 0.8); // nose guard
          ctx.lineTo(-1.8, cy - 5.2);
          ctx.lineTo(-7.8, cy - 3.8);
          ctx.lineTo(-8.0, cy + 7.2);
          ctx.closePath();
        },
        goldRamp,
        { lineWidth: 1.95, metallic: true },
      );
      // Blazing All-Seeing Orange-Gold Eyes!
      drawHeroEyes(ctx, {
        cy: cy - 0.8,
        spacing: 4.3,
        rx: 2.3,
        ry: 1.8,
        irisColor: '#FB923C',
        glow: true,
        fierce: true,
        brows: false,
      });
      drawHeroMouth(ctx, 'stern', cy + 7.0);
      return true;
    }

    case 'abomination_head': {
      // Abomination: Monstrous olive-green scaly gamma titan with iconic finned amphibian ears, brow ridges & jagged snarl!
      // Signature flared amphibian finned ears
      const finRamp = makeRamp('#65A30D');
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(10.5, cy - 4.0);
            ctx.quadraticCurveTo(18.5, cy - 9.5, 19.2, cy - 3.5);
            ctx.quadraticCurveTo(17.5, cy + 2.5, 10.5, cy + 3.5);
            ctx.closePath();
          },
          finRamp,
          { lineWidth: 1.8 },
        );
        // Fin ribs
        ctx.strokeStyle = '#365314';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(11.5, cy - 1.2);
        ctx.lineTo(17.5, cy - 4.2);
        ctx.moveTo(11.5, cy + 0.8);
        ctx.lineTo(17.2, cy + 0.2);
        ctx.stroke();
        ctx.restore();
      }
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 13.0, 12.8, 'square'),
        skinRamp,
        { lineWidth: 2.05, lightX: -4, lightY: cy - 6, lightRx: 4.5, lightRy: 2.5 },
      );
      // Center reptilian spine crest on forehead
      ctx.fillStyle = '#BEF264';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      for (const sy of [-12.5, -9.2, -6.2]) {
        ctx.beginPath();
        ctx.ellipse(0, cy + sy, 1.8, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawHeroEyes(ctx, {
        cy: cy - 1.5,
        spacing: 4.9,
        rx: 2.6,
        ry: 1.8,
        irisColor: '#FEF08A',
        glow: true,
        fierce: true,
        browColor: '#365314',
      });
      drawHeroMouth(ctx, 'roar', cy + 6.5);
      return true;
    }

    case 'odin_helm': {
      // Odin (Allfather): Regal golden winged-horn helmet, unmistakable GOLDEN EYEPATCH, glowing blue left eye & majestic white beard!
      const goldRamp = makeRamp('#FACC15');
      // Twin majestic curved golden wing-horns
      for (const side of [-1, 1] as const) {
        ctx.save();
        ctx.scale(side, 1);
        celShape(
          ctx,
          () => {
            ctx.beginPath();
            ctx.moveTo(10.0, cy - 6.0);
            ctx.bezierCurveTo(18.0, cy - 10.5, 22.8, cy - 21.5, 19.2, cy - 25.8);
            ctx.bezierCurveTo(14.5, cy - 21.5, 12.5, cy - 15.5, 7.5, cy - 11.5);
            ctx.closePath();
          },
          goldRamp,
          { lineWidth: 1.85, metallic: true },
        );
        ctx.restore();
      }
      celShape(
        ctx,
        () => headContourPath(ctx, 0, cy, 11.8, 12.2, 'square'),
        skinRamp,
        { lineWidth: 1.9 },
      );
      // Majestic flowing snow-white Allfather Nordic beard!
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-11.2, cy + 2.5);
          ctx.bezierCurveTo(-12.5, cy + 12.5, -5.5, cy + 18.0, 0, cy + 18.8);
          ctx.bezierCurveTo(5.5, cy + 18.0, 12.5, cy + 12.5, 11.2, cy + 2.5);
          ctx.quadraticCurveTo(6.0, cy + 6.5, 0, cy + 5.8);
          ctx.quadraticCurveTo(-6.0, cy + 6.5, -11.2, cy + 2.5);
          ctx.closePath();
        },
        makeRamp('#F8FAFC'),
        { lineWidth: 1.85 },
      );
      // Regal gold helmet crown
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.moveTo(-12.5, cy - 2.0);
          ctx.bezierCurveTo(-12.8, cy - 11.5, -7.2, cy - 16.5, 0, cy - 17.0);
          ctx.bezierCurveTo(7.2, cy - 16.5, 12.8, cy - 11.5, 12.5, cy - 2.0);
          ctx.lineTo(0, cy - 5.2);
          ctx.closePath();
        },
        goldRamp,
        { lineWidth: 1.95, metallic: true },
      );
      // Crimson royal forehead gem
      ctx.fillStyle = '#DC2626';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(0, cy - 9.8, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Left eye: piercing glowing Odinforce sky-blue eye
      ctx.save();
      ctx.shadowColor = '#38BDF8';
      ctx.shadowBlur = 6;
      ctx.fillStyle = '#7DD3FC';
      ctx.beginPath();
      ctx.ellipse(-4.4, cy - 0.5, 2.4, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();

      // Right eye: iconic GOLDEN EYEPATCH + diagonal strap!
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0.8, cy - 4.8);
      ctx.lineTo(10.8, cy + 2.2);
      ctx.stroke();
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          ctx.ellipse(4.6, cy - 0.5, 3.1, 2.4, -0.1, 0, Math.PI * 2);
        },
        goldRamp,
        { lineWidth: 1.4, metallic: true },
      );
      return true;
    }

    case 'watcher_head': {
      // The Watcher (Uatu): Iconic towering noble pale-silver celestial cranium + calm luminous white cosmic eyes!
      drawEars(ctx, 11.8, cy + 2.0, skinRamp);
      celShape(
        ctx,
        () => {
          ctx.beginPath();
          // Extra-noble lofty Watcher cranium dome
          ctx.moveTo(0, cy - 17.5);
          ctx.bezierCurveTo(10.8, cy - 17.5, 14.5, cy - 9.5, 12.6, cy + 1.5);
          ctx.bezierCurveTo(11.6, cy + 8.5, 6.2, cy + 12.4, 0, cy + 12.8);
          ctx.bezierCurveTo(-6.2, cy + 12.4, -11.6, cy + 8.5, -12.6, cy + 1.5);
          ctx.bezierCurveTo(-14.5, cy - 9.5, -10.8, cy - 17.5, 0, cy - 17.5);
          ctx.closePath();
        },
        skinRamp,
        { lineWidth: 2.0, metallic: true, lightX: -4.2, lightY: cy - 10.5, lightRx: 5.0, lightRy: 3.2 },
      );
      // Calm, radiant glowing pure-white cosmic eyes
      drawHeroEyes(ctx, {
        cy: cy + 0.5,
        spacing: 4.8,
        rx: 2.9,
        ry: 2.2,
        irisColor: '#E0F2FE',
        glow: true,
        brows: true,
        browColor: shadeColor(c.skinColor, -48),
      });
      drawHeroMouth(ctx, 'stern', cy + 7.5);
      // Subtle starry cosmic shimmer on temple
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.65 + Math.sin(timeSec * 3.5) * 0.3;
      ctx.beginPath();
      ctx.arc(5.5, cy - 11.5, 1.1, 0, Math.PI * 2);
      ctx.arc(-6.2, cy - 8.5, 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      return true;
    }

    default:
      return false;
  }
}
