import type { AnimalPlayer } from '../types/game';
import {
  INK,
  drawPixelEars,
  drawPixelEyes,
  drawPixelHeadBase,
  drawPixelMouth,
  drawPixelSteppedCurve,
  fillPixelPoly,
  makeRamp,
  pixelLine,
  pixelOval,
  px,
  shadedPixelBox,
  symPx,
} from './spriteArtPrimitives';

/**
 * High-Res 32-bit 2D Pixel-Art portraits (2x HD grid, ~44x48px per head)
 * for all 12 dedicated Marvel Goalkeepers.
 */
export function drawGoalkeeperHead(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cy: number,
  timeSec: number,
): boolean {
  const c = player.costume;
  const icy = Math.round(cy);
  const skinRamp = makeRamp(c.skinColor);
  const hairRamp = makeRamp(c.hairColor);
  const suitRamp = makeRamp(c.suitPrimary);

  switch (c.headStyle) {
    case 'mbaku_mask': {
      // M'Baku: Strong heroic square face + full Jabari warrior beard + iconic carved white Gorilla headdress!
      drawPixelEars(ctx, 21, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy, 21, 22, skinRamp, 'square');
      // Full Jabari beard framing jaw
      fillPixelPoly(
        ctx,
        [
          [-20, icy + 6],
          [-12, icy + 10],
          [12, icy + 10],
          [20, icy + 6],
          [17, icy + 19],
          [8, icy + 25],
          [-8, icy + 25],
          [-17, icy + 19],
        ],
        hairRamp,
      );
      px(ctx, -10, icy + 10, 20, 6, skinRamp.base);
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#FEF3C7',
        fierce: true,
        browColor: '#1E1B18',
      });
      drawPixelMouth(ctx, 'stern', icy + 11);

      // Iconic carved snow-white Jabari Gorilla Headdress crowning forehead!
      fillPixelPoly(
        ctx,
        [
          [-23, icy - 10],
          [-22, icy - 25],
          [-12, icy - 34],
          [12, icy - 34],
          [22, icy - 25],
          [23, icy - 10],
        ],
        makeRamp('#E2E8F0'),
      );
      symPx(ctx, 5, icy - 24, 6, 4, '#334155');
      px(ctx, -3, icy - 19, 6, 3, '#475569');
      px(ctx, -20, icy - 14, 40, 4, '#D97706');
      return true;
    }

    case 'korg_rock': {
      // Korg: Crisp faceted blue-grey Kronan mosaic boulder head + glowing amber eyes & friendly grin!
      drawPixelHeadBase(ctx, icy, 23, 23, skinRamp, 'square');
      // Faceted Kronan stone mosaic seams!
      px(ctx, -1, icy - 22, 2, 13, '#334155');
      px(ctx, -21, icy - 11, 42, 2, '#334155');
      symPx(ctx, 10, icy - 21, 2, 10, '#334155');
      symPx(ctx, 13, icy + 5, 8, 2, '#334155');
      px(ctx, -16, icy - 18, 6, 2, skinRamp.light);
      px(ctx, 6, icy - 18, 6, 2, skinRamp.light);
      drawPixelEyes(ctx, {
        cy: icy - 4,
        spacing: 5,
        w: 8,
        h: 5,
        irisColor: '#FDE047',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'grin', icy + 10);
      return true;
    }

    case 'wong_head': {
      // Wong: Clean bald sorcerer head + determined brows + neat Kamar-Taj goatee!
      drawPixelEars(ctx, 21, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy, 21, 22, skinRamp, 'heroic');
      px(ctx, -10, icy - 18, 10, 3, skinRamp.spec);
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#451A03',
        fierce: true,
        browColor: '#1E293B',
      });
      px(ctx, -8, icy + 10, 16, 2, '#1E293B');
      px(ctx, -6, icy + 16, 12, 6, '#1E293B');
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'blob_head': {
      // Blob: Huge wide heavy-set face + messy brown fringe + double-chin smirk!
      drawPixelEars(ctx, 25, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy, 25, 22, skinRamp, 'wide');
      fillPixelPoly(
        ctx,
        [
          [-23, icy - 10],
          [-21, icy - 23],
          [-10, icy - 27],
          [10, icy - 27],
          [21, icy - 23],
          [23, icy - 10],
          [14, icy - 14],
          [5, icy - 9],
          [-6, icy - 14],
          [-15, icy - 9],
        ],
        hairRamp,
      );
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 7,
        w: 7,
        h: 4,
        irisColor: '#1E293B',
        fierce: true,
        browColor: '#451A03',
      });
      px(ctx, -12, icy + 17, 24, 2, skinRamp.dark); // double chin crease
      drawPixelMouth(ctx, 'smirk', icy + 10);
      return true;
    }

    case 'colossus_steel': {
      // Colossus: Gleaming organic-steel chrome square head + iconic flat-top jet-black haircut!
      drawPixelEars(ctx, 21, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy, 21, 22, skinRamp, 'square', true);
      // Iconic Russian flat-top jet-black hair!
      shadedPixelBox(ctx, -21, icy - 29, 42, 14, hairRamp, { chamfer: false });
      symPx(ctx, 17, icy - 15, 4, 8, hairRamp.base);
      // Metallic cheekbone panel seams
      symPx(ctx, 13, icy + 7, 6, 2, '#64748B');
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#E0F2FE',
        glow: true,
        fierce: true,
        browColor: '#0F172A',
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'thing_rock': {
      // The Thing (Ben Grimm): Craggy burnt-orange stone head + massive overhanging rocky brow ridge + bright blue eyes!
      drawPixelHeadBase(ctx, icy, 23, 23, skinRamp, 'square');
      // Heavy overhanging Ben Grimm rocky brow plate!
      shadedPixelBox(ctx, -24, icy - 13, 48, 8, makeRamp('#C2410C'), { chamfer: false });
      px(ctx, -1, icy - 23, 2, 10, '#7C2D12');
      symPx(ctx, 10, icy - 21, 2, 8, '#7C2D12');
      symPx(ctx, 13, icy + 7, 8, 2, '#7C2D12');
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 8,
        h: 5,
        irisColor: '#38BDF8',
        brows: false,
      });
      drawPixelMouth(ctx, 'roar', icy + 11);
      return true;
    }

    case 'invisible_woman': {
      // Invisible Woman (Sue Storm): Lush golden-blonde wavy hair + bright blue eyes + shimmering cyan force sparkles!
      fillPixelPoly(
        ctx,
        [
          [-20, icy - 20],
          [0, icy - 26],
          [20, icy - 20],
          [28, icy - 4],
          [29, icy + 14],
          [22, icy + 27],
          [12, icy + 22],
          [-12, icy + 22],
          [-22, icy + 27],
          [-29, icy + 14],
          [-28, icy - 4],
        ],
        hairRamp,
      );
      drawPixelHeadBase(ctx, icy + 2, 19, 21, skinRamp, 'sleek');
      fillPixelPoly(
        ctx,
        [
          [-20, icy - 10],
          [-17, icy - 22],
          [0, icy - 25],
          [17, icy - 22],
          [20, icy - 10],
          [15, icy + 2],
          [12, icy - 10],
          [0, icy - 14],
          [-12, icy - 10],
          [-15, icy + 2],
        ],
        hairRamp,
        { outline: false },
      );
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 7,
        h: 5,
        irisColor: '#38BDF8',
        eyelashes: true,
        browColor: '#A16207',
      });
      drawPixelMouth(ctx, 'lip', icy + 12, '#EC4899');
      const sp = Math.sin(timeSec * 4) > 0 ? 2 : 0;
      symPx(ctx, 29, icy - 15 + sp, 4, 4, '#7DD3FC');
      return true;
    }

    case 'juggernaut_dome': {
      // Juggernaut: ENORMOUS smooth hemispherical crimson-bronze Cyttorak battle dome + brass rivets + recessed dark face slot!
      pixelOval(ctx, 0, icy - 2, 29, 29, suitRamp, { metallic: true });
      px(ctx, -1, icy - 30, 2, 19, '#451A03');
      // Brass Cyttorak rivets along lower helmet rim
      for (const rx of [-21, -13, 11, 19]) {
        shadedPixelBox(ctx, rx, icy + 16, 4, 4, makeRamp('#F59E0B'), { metallic: true, chamfer: false });
      }
      // Deep recessed dark armored T-window revealing fierce glowing yellow eyes & roaring jaw!
      px(ctx, -16, icy - 9, 32, 21, INK);
      px(ctx, -14, icy - 7, 28, 17, '#1C110B');
      px(ctx, -10, icy + 2, 20, 8, c.skinColor);
      drawPixelEyes(ctx, {
        cy: icy - 5,
        spacing: 4,
        w: 8,
        h: 4,
        irisColor: '#FEF08A',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'roar', icy + 5);
      return true;
    }

    case 'heimdall_helm': {
      // Heimdall: Gleaming golden Asgardian horned helmet + sweeping golden horns + nose bridge + blazing all-seeing orange-gold eyes!
      const goldRamp = makeRamp('#F59E0B');
      drawPixelSteppedCurve(
        ctx,
        [
          [18, icy - 13, 8],
          [32, icy - 25, 8],
          [38, icy - 39, 6],
          [28, icy - 47, 4],
        ],
        goldRamp,
        { mirror: true, metallic: true },
      );
      drawPixelHeadBase(ctx, icy, 21, 22, skinRamp, 'square');
      fillPixelPoly(
        ctx,
        [
          [-23, icy - 9],
          [-21, icy - 24],
          [-10, icy - 29],
          [10, icy - 29],
          [21, icy - 24],
          [23, icy - 9],
          [22, icy + 14],
          [15, icy + 14],
          [15, icy - 9],
          [2, icy - 9],
          [2, icy + 4],
          [-2, icy + 4],
          [-2, icy - 9],
          [-15, icy - 9],
          [-15, icy + 14],
          [-22, icy + 14],
        ],
        goldRamp,
        { metallic: true },
      );
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#FB923C',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'abomination_head': {
      // Abomination: Olive-green scaly gamma titan + large flared amphibian finned ears + dorsal forehead spikes + roaring snarl!
      const finRamp = makeRamp('#65A30D');
      fillPixelPoly(
        ctx,
        [
          [21, icy - 6],
          [36, icy - 14],
          [36, icy + 6],
          [21, icy + 8],
        ],
        finRamp,
        { mirror: true },
      );
      pixelLine(ctx, 22, icy - 2, 34, icy - 6, '#BEF264', 1);
      pixelLine(ctx, -22, icy - 2, -34, icy - 6, '#BEF264', 1);

      drawPixelHeadBase(ctx, icy, 23, 23, skinRamp, 'square');
      // Central reptilian spine crest running down forehead!
      for (const sy of [-23, -17, -11]) {
        shadedPixelBox(ctx, -3, icy + sy, 6, 4, makeRamp('#BEF264'), { chamfer: false });
      }
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#FEF08A',
        glow: true,
        fierce: true,
        browColor: '#365314',
      });
      drawPixelMouth(ctx, 'roar', icy + 11);
      return true;
    }

    case 'odin_helm': {
      // Odin (Allfather): Regal golden horned helmet, GOLDEN EYEPATCH on right eye, glowing blue left eye & majestic snow-white beard!
      const goldRamp = makeRamp('#FACC15');
      drawPixelSteppedCurve(
        ctx,
        [
          [18, icy - 13, 8],
          [34, icy - 27, 8],
          [40, icy - 43, 6],
          [36, icy - 50, 4],
        ],
        goldRamp,
        { mirror: true, metallic: true },
      );
      drawPixelHeadBase(ctx, icy, 21, 22, skinRamp, 'square');
      // Majestic long snow-white Allfather Nordic beard!
      fillPixelPoly(
        ctx,
        [
          [-20, icy + 6],
          [20, icy + 6],
          [17, icy + 25],
          [8, icy + 35],
          [0, icy + 38],
          [-8, icy + 35],
          [-17, icy + 25],
        ],
        makeRamp('#F8FAFC'),
      );
      // Beard hair strands
      px(ctx, -8, icy + 16, 2, 16, '#CBD5E1');
      px(ctx, 0, icy + 18, 2, 18, '#CBD5E1');
      px(ctx, 8, icy + 16, 2, 16, '#CBD5E1');

      // Golden royal helmet dome + crimson jewel
      fillPixelPoly(
        ctx,
        [
          [-23, icy - 9],
          [-21, icy - 24],
          [-10, icy - 30],
          [10, icy - 30],
          [21, icy - 24],
          [23, icy - 9],
        ],
        goldRamp,
        { metallic: true },
      );
      shadedPixelBox(ctx, -4, icy - 23, 8, 8, makeRamp('#DC2626'), { metallic: true });
      px(ctx, -2, icy - 21, 3, 3, '#FCA5A5');

      // Left eye: glowing Odinforce sky-blue eye
      px(ctx, -14, icy - 6, 9, 6, INK);
      px(ctx, -12, icy - 4, 6, 4, '#38BDF8');
      px(ctx, -10, icy - 4, 2, 2, '#FFFFFF');
      // Right eye: iconic GOLDEN EYEPATCH + diagonal strap!
      shadedPixelBox(ctx, 4, icy - 7, 12, 9, goldRamp, { metallic: true });
      pixelLine(ctx, 16, icy - 4, 22, icy - 9, '#92400E', 2);
      return true;
    }

    case 'watcher_head': {
      // The Watcher (Uatu): Towering noble bald pale-silver celestial cranium + calm glowing pure-white cosmic eyes!
      drawPixelEars(ctx, 22, icy + 4, skinRamp);
      drawPixelHeadBase(ctx, icy - 4, 23, 27, skinRamp, 'heroic', true);
      px(ctx, -12, icy - 26, 13, 3, '#FFFFFF');
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 8,
        h: 5,
        irisColor: '#E0F2FE',
        glow: true,
        brows: true,
        browColor: '#64748B',
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      if (Math.sin(timeSec * 3.5) > -0.3) {
        px(ctx, 10, icy - 22, 3, 3, '#FFFFFF');
        px(ctx, -14, icy - 15, 2, 2, '#7DD3FC');
      }
      return true;
    }

    default:
      return false;
  }
}
