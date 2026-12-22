import type { AnimalPlayer } from '../types/game';
import {
  INK,
  drawPixelEars,
  drawPixelEyes,
  drawPixelHeadBase,
  drawPixelLenses,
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
 * for all armored, masked, helmeted, and visor Marvel heroes & villains.
 */
export function drawArmoredOrMaskedHead(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cy: number,
  timeSec: number,
): boolean {
  const c = player.costume;
  const id = player.id;
  const icy = Math.round(cy);
  const skinRamp = makeRamp(c.skinColor);
  const hairRamp = makeRamp(c.hairColor);
  const suitRamp = makeRamp(c.suitPrimary);

  switch (c.headStyle) {
    case 'iron_man': {
      // Iron Man Mk85 (crimson + sculpted gold faceplate + glowing cyan optics) & War Machine (gunmetal + silver + crimson optics)
      const isWM = id === 'war-machine';
      const domeRamp = makeRamp(isWM ? '#334155' : '#B91C1C');
      const plateRamp = makeRamp(isWM ? '#94A3B8' : '#FACC15');

      drawPixelHeadBase(ctx, icy, 21, 23, domeRamp, 'heroic', true);

      // Iconic sculpted angular Iron Man faceplate with central forehead notch & beveled cheeks!
      fillPixelPoly(
        ctx,
        [
          [-15, icy - 18],
          [-6, icy - 18],
          [-5, icy - 12],
          [5, icy - 12],
          [6, icy - 18],
          [15, icy - 18],
          [18, icy - 8],
          [17, icy + 6],
          [12, icy + 15],
          [9, icy + 21],
          [-9, icy + 21],
          [-12, icy + 15],
          [-17, icy + 6],
          [-18, icy - 8],
        ],
        plateRamp,
        { outline: true, metallic: true },
      );

      // Cheekbone armor contour lines & chin plate seam
      pixelLine(ctx, 17, icy + 4, 11, icy + 9, INK, 1);
      pixelLine(ctx, -17, icy + 4, -11, icy + 9, INK, 1);
      pixelLine(ctx, 11, icy + 9, 8, icy + 14, INK, 1);
      pixelLine(ctx, -11, icy + 9, -8, icy + 14, INK, 1);
      // Center nose ridge subtle highlight
      px(ctx, -2, icy - 6, 4, 11, plateRamp.light);
      px(ctx, 1, icy - 6, 1, 11, plateRamp.dark);

      // Sharp glowing trapezoid Iron Man optic lenses!
      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 4,
        w: 10,
        h: 4,
        color: isWM ? '#EF4444' : '#7DD3FC',
        slanted: true,
      });

      // Armored mouth slit & jaw vent
      px(ctx, -8, icy + 12, 16, 2, INK);
      px(ctx, -6, icy + 14, 12, 1, plateRamp.dark);
      return true;
    }

    case 'spider_mask': {
      // Spider-Man (vibrant crimson + black web lines + HUGE sweeping white lenses),
      // Miles Morales (jet-black + red web lines + crimson-rimmed white lenses),
      // Iron Spider (metallic crimson-gold + glowing cyan lenses!)
      const isMiles = id === 'miles-morales';
      const isIron = id === 'iron-spider';
      const maskRamp = makeRamp(isMiles ? '#0F172A' : isIron ? '#B91C1C' : '#DC2626');

      drawPixelHeadBase(ctx, icy, 21, 23, maskRamp, 'heroic', isIron);

      // Crisp radial + concentric Spider-Man mask web pattern!
      const webCol = isMiles ? '#EF4444' : isIron ? '#FACC15' : '#090D1A';
      px(ctx, 0, icy - 22, 1, 44, webCol);
      px(ctx, -20, icy + 1, 40, 1, webCol);
      pixelLine(ctx, 0, icy + 1, 16, icy - 17, webCol, 1);
      pixelLine(ctx, 0, icy + 1, -16, icy - 17, webCol, 1);
      pixelLine(ctx, 0, icy + 1, 16, icy + 17, webCol, 1);
      pixelLine(ctx, 0, icy + 1, -16, icy + 17, webCol, 1);
      // Concentric web rings across forehead & chin
      px(ctx, -8, icy - 14, 16, 1, webCol);
      px(ctx, -14, icy - 9, 28, 1, webCol);
      px(ctx, -12, icy + 10, 24, 1, webCol);
      px(ctx, -8, icy + 16, 16, 1, webCol);

      // HUGE iconic sweeping Spider-Man comic-book teardrop lenses!
      drawPixelLenses(ctx, {
        cy: icy - 2,
        spacing: 3,
        w: 14,
        h: 11,
        color: isIron ? '#7DD3FC' : '#FFFFFF',
        rimColor: isIron ? '#FACC15' : isMiles ? '#DC2626' : INK,
        teardrop: true,
      });
      return true;
    }

    case 'cap_helm': {
      // Captain America: Royal-blue winged helmet, bold crisp white 'A', feathered white temple wings, brown chinstrap & heroic jaw!
      // Sweeping feathered white pixel wings on both temples!
      fillPixelPoly(
        ctx,
        [
          [20, icy - 2],
          [32, icy - 12],
          [36, icy - 19],
          [28, icy - 15],
          [32, icy - 8],
          [24, icy - 6],
          [28, icy - 1],
          [20, icy + 2],
        ],
        makeRamp('#F8FAFC'),
        { mirror: true },
      );

      drawPixelHeadBase(ctx, icy, 21, 23, skinRamp, 'square');

      // Royal-blue helmet cowl covering dome, temples & cheekbones!
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 4],
          [-21, icy - 12],
          [-16, icy - 20],
          [-7, icy - 23],
          [7, icy - 23],
          [16, icy - 20],
          [21, icy - 12],
          [21, icy - 4],
          [18, icy + 6],
          [15, icy + 6],
          [14, icy - 5],
          [6, icy - 7],
          [0, icy - 2],
          [-6, icy - 7],
          [-14, icy - 5],
          [-15, icy + 6],
          [-18, icy + 6],
        ],
        suitRamp,
        { outline: true },
      );

      // Brown leather chinstrap framing jaw
      symPx(ctx, 14, icy + 6, 4, 10, '#78350F');
      symPx(ctx, 11, icy + 15, 5, 4, '#78350F');
      symPx(ctx, 14, icy + 6, 1, 10, INK);

      // Bold crisp white pixel 'A' on forehead!
      px(ctx, -3, icy - 19, 6, 2, '#FFFFFF');
      px(ctx, -5, icy - 17, 3, 9, '#FFFFFF');
      px(ctx, 2, icy - 17, 3, 9, '#FFFFFF');
      px(ctx, -3, icy - 13, 6, 2, '#FFFFFF');

      drawPixelEyes(ctx, { cy: icy - 2, spacing: 5, w: 7, h: 4, irisColor: '#38BDF8', brows: false });
      drawPixelMouth(ctx, 'smirk', icy + 12);
      return true;
    }

    case 'panther_mask': {
      // Black Panther: Obsidian Vibranium helmet + sharp pointed cat ears + silver/violet Wakandan tribal circuits + feline lenses!
      const obsRamp = makeRamp('#111827');
      // Sharp triangular Vibranium panther ears
      fillPixelPoly(
        ctx,
        [
          [10, icy - 19],
          [18, icy - 33],
          [21, icy - 14],
        ],
        obsRamp,
        { mirror: true, metallic: true },
      );
      fillPixelPoly(
        ctx,
        [
          [13, icy - 20],
          [17, icy - 28],
          [18, icy - 18],
        ],
        makeRamp('#334155'),
        { outline: false, mirror: true },
      );

      drawPixelHeadBase(ctx, icy, 21, 23, obsRamp, 'heroic', true);

      // Silver & glowing purple Wakandan tribal circuit etchings!
      px(ctx, -1, icy - 21, 2, 13, '#94A3B8');
      pixelLine(ctx, 4, icy - 16, 13, icy - 12, '#A855F7', 2);
      pixelLine(ctx, -4, icy - 16, -13, icy - 12, '#A855F7', 2);
      pixelLine(ctx, 14, icy + 4, 7, icy + 11, '#94A3B8', 2);
      pixelLine(ctx, -14, icy + 4, -7, icy + 11, '#94A3B8', 2);
      px(ctx, -6, icy + 8, 12, 2, '#64748B');
      px(ctx, -5, icy + 13, 10, 2, '#A855F7');

      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 4,
        w: 11,
        h: 5,
        color: '#E9D5FF',
        rimColor: '#A855F7',
        slanted: true,
      });
      return true;
    }

    case 'wolverine_mask': {
      // Wolverine: Vibrant yellow cowl + MASSIVE iconic sweeping curved jet-black side fins + white fierce slits + snarling stubbled jaw!
      const blackRamp = makeRamp('#0F172A');
      const yellowRamp = makeRamp('#EAB308');

      // MASSIVE unmistakable sweeping curved Wolverine mask fins!
      fillPixelPoly(
        ctx,
        [
          [16, icy - 6],
          [28, icy - 22],
          [40, icy - 42],
          [42, icy - 34],
          [32, icy - 10],
          [20, icy + 4],
        ],
        blackRamp,
        { mirror: true },
      );

      drawPixelHeadBase(ctx, icy, 21, 23, skinRamp, 'square');

      // Yellow cowl dome covering upper face & nose bridge
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 2],
          [-21, icy - 12],
          [-16, icy - 20],
          [-7, icy - 23],
          [7, icy - 23],
          [16, icy - 20],
          [21, icy - 12],
          [21, icy - 2],
          [18, icy + 5],
          [10, icy + 3],
          [0, icy + 1],
          [-10, icy + 3],
          [-18, icy + 5],
        ],
        yellowRamp,
        { outline: true },
      );

      // Iconic jet-black flared eye mask wings sweeping from nose to side fins!
      fillPixelPoly(
        ctx,
        [
          [2, icy - 4],
          [14, icy - 13],
          [21, icy - 10],
          [21, icy + 2],
          [6, icy + 2],
        ],
        blackRamp,
        { outline: false, mirror: true },
      );

      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 5,
        w: 10,
        h: 4,
        color: '#FFFFFF',
        slanted: true,
      });

      // Gritty dark jaw stubble + furious roaring snarl!
      px(ctx, -14, icy + 8, 28, 12, 'rgba(15, 23, 42, 0.22)');
      drawPixelMouth(ctx, 'roar', icy + 11);
      return true;
    }

    case 'doom_hood': {
      // Doctor Doom: Draped pointed emerald velvet hood + deep shadow + sculpted riveted steel Iron Mask + vertical slotted mouth grille!
      const hoodRamp = makeRamp('#15803D');
      const steelRamp = makeRamp('#CBD5E1');

      // Sculpted draped emerald medieval hood with pointed peak!
      fillPixelPoly(
        ctx,
        [
          [0, icy - 35],
          [14, icy - 28],
          [27, icy - 16],
          [28, icy + 12],
          [22, icy + 24],
          [-22, icy + 24],
          [-28, icy + 12],
          [-27, icy - 16],
          [-14, icy - 28],
        ],
        hoodRamp,
      );
      // Hood cloth folds
      pixelLine(ctx, -16, icy - 22, -23, icy + 14, hoodRamp.light, 2);
      pixelLine(ctx, 16, icy - 22, 23, icy + 14, hoodRamp.dark, 2);

      // Deep dark shadow recess inside hood
      fillPixelPoly(
        ctx,
        [
          [0, icy - 24],
          [18, icy - 14],
          [19, icy + 18],
          [0, icy + 22],
          [-19, icy + 18],
          [-18, icy - 14],
        ],
        makeRamp('#052E16'),
        { outline: false, shade: false },
      );

      // Sculpted riveted steel Doctor Doom faceplate!
      drawPixelHeadBase(ctx, icy + 2, 16, 18, steelRamp, 'square', true);
      // Iconic armored brow ridge & rivets along steel mask cheeks
      px(ctx, -13, icy - 8, 26, 2, '#64748B');
      symPx(ctx, 12, icy - 10, 2, 2, '#475569');
      symPx(ctx, 13, icy + 4, 2, 2, '#475569');
      symPx(ctx, 11, icy + 13, 2, 2, '#475569');

      // Deep angular dark eye slits + piercing pale-emerald/white glowing eyes!
      symPx(ctx, 3, icy - 4, 9, 5, INK);
      symPx(ctx, 5, icy - 2, 5, 2, '#F8FAFC');
      symPx(ctx, 6, icy - 2, 2, 2, '#86EFAC');

      // Signature vertical-slotted iron Doctor Doom mouth grille!
      shadedPixelBox(ctx, -10, icy + 8, 20, 9, makeRamp('#475569'), { metallic: true, chamfer: false });
      px(ctx, -8, icy + 10, 16, 5, INK);
      for (const gx of [-6, -3, 0, 3, 6]) {
        px(ctx, gx, icy + 10, 1, 5, '#E2E8F0');
      }
      return true;
    }

    case 'loki_horns': {
      // Loki: Flowing raven-black hair + sly emerald smirk + gleaming golden Asgardian crown + HUGE sweeping S-curved golden horns!
      const goldRamp = makeRamp('#FACC15');

      // Flowing shoulder-length jet-black hair behind ears
      fillPixelPoly(
        ctx,
        [
          [-23, icy - 14],
          [23, icy - 14],
          [26, icy + 18],
          [18, icy + 26],
          [-18, icy + 26],
          [-26, icy + 18],
        ],
        hairRamp,
      );

      drawPixelHeadBase(ctx, icy + 2, 19, 21, skinRamp, 'sleek');

      // Sculpted golden Asgardian crown circlet framing brow & cheeks
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 12],
          [-18, icy - 22],
          [0, icy - 25],
          [18, icy - 22],
          [21, icy - 12],
          [19, icy + 2],
          [16, icy + 2],
          [15, icy - 11],
          [0, icy - 7],
          [-15, icy - 11],
          [-16, icy + 2],
          [-19, icy + 2],
        ],
        goldRamp,
        { metallic: true },
      );

      // HUGE unmistakable sweeping S-curved golden Loki horns!
      drawPixelSteppedCurve(
        ctx,
        [
          [8, icy - 22, 8],
          [22, icy - 31, 8],
          [31, icy - 44, 6],
          [24, icy - 57, 4],
          [15, icy - 62, 2],
        ],
        goldRamp,
        { mirror: true, metallic: true },
      );

      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 4,
        w: 8,
        h: 4,
        irisColor: '#10B981',
        fierce: true,
        browColor: '#0F172A',
      });
      drawPixelMouth(ctx, 'smirk', icy + 12);
      return true;
    }

    case 'thor_helm': {
      // Classic Thor (silver winged Asgardian helmet + flowing golden locks) vs Thor Stormbreaker (helmetless + full Nordic beard + blazing lightning eyes!)
      const isStorm = id === 'thor-stormbreaker';

      // Flowing golden / battle-weathered hair behind head
      fillPixelPoly(
        ctx,
        [
          [-24, icy - 14],
          [24, icy - 14],
          [27, icy + (isStorm ? 14 : 24)],
          [19, icy + (isStorm ? 22 : 30)],
          [-19, icy + (isStorm ? 22 : 30)],
          [-27, icy + (isStorm ? 14 : 24)],
        ],
        hairRamp,
      );

      if (!isStorm) {
        // Sweeping feathered silver wings on Classic Thor's helmet!
        fillPixelPoly(
          ctx,
          [
            [19, icy - 6],
            [34, icy - 22],
            [45, icy - 44],
            [39, icy - 22],
            [44, icy - 26],
            [34, icy - 12],
            [39, icy - 12],
            [26, icy - 2],
            [19, icy + 2],
          ],
          makeRamp('#E2E8F0'),
          { mirror: true, metallic: true },
        );
      }

      drawPixelHeadBase(ctx, icy + 2, 20, 21, skinRamp, 'square');

      if (isStorm) {
        // Sculpted windswept blonde Viking hair!
        fillPixelPoly(
          ctx,
          [
            [-21, icy - 10],
            [-22, icy - 22],
            [-12, icy - 28],
            [-2, icy - 26],
            [8, icy - 29],
            [20, icy - 23],
            [22, icy - 10],
            [14, icy - 15],
            [6, icy - 10],
            [-4, icy - 15],
            [-14, icy - 10],
          ],
          hairRamp,
        );
        // Full sculpted Nordic beard & mustache!
        fillPixelPoly(
          ctx,
          [
            [-19, icy + 6],
            [-12, icy + 10],
            [12, icy + 10],
            [19, icy + 6],
            [17, icy + 18],
            [9, icy + 26],
            [-9, icy + 26],
            [-17, icy + 18],
          ],
          hairRamp,
        );
        px(ctx, -9, icy + 10, 18, 6, skinRamp.base);
        drawPixelEyes(ctx, {
          cy: icy - 2,
          spacing: 5,
          w: 8,
          h: 4,
          irisColor: '#7DD3FC',
          glow: true,
          fierce: true,
          browColor: '#92400E',
        });
        // Crackling lightning bolts arcing off eyes!
        const j = Math.sin(timeSec * 14) > 0 ? 2 : 0;
        pixelLine(ctx, 14, icy - 2, 22, icy - 6 + j, '#7DD3FC', 2);
        pixelLine(ctx, -14, icy - 2, -22, icy - 6 + j, '#7DD3FC', 2);
        symPx(ctx, 19, icy - 5 + j, 3, 2, '#FFFFFF');
        drawPixelMouth(ctx, 'roar', icy + 11);
      } else {
        // Gleaming silver Asgardian winged helmet!
        fillPixelPoly(
          ctx,
          [
            [-22, icy - 8],
            [-20, icy - 22],
            [-10, icy - 27],
            [10, icy - 27],
            [20, icy - 22],
            [22, icy - 8],
            [21, icy + 6],
            [16, icy + 6],
            [15, icy - 9],
            [-15, icy - 9],
            [-16, icy + 6],
            [-21, icy + 6],
          ],
          makeRamp('#CBD5E1'),
          { metallic: true },
        );
        px(ctx, -18, icy - 14, 36, 3, '#94A3B8');
        drawPixelEyes(ctx, {
          cy: icy - 2,
          spacing: 5,
          w: 8,
          h: 4,
          irisColor: '#38BDF8',
          fierce: true,
          browColor: '#B45309',
        });
        drawPixelMouth(ctx, 'grin', icy + 12);
      }
      return true;
    }

    case 'thanos_helm': {
      // Thanos: Monumental purple Mad Titan head + iconic VERTICALLY RIBBED CHIN + sculpted golden warlord battle helmet + blue gem!
      const goldRamp = makeRamp('#FACC15');
      drawPixelHeadBase(ctx, icy + 2, 23, 23, skinRamp, 'square');

      // Iconic unmistakable Thanos vertical chin grooves!
      for (const cx of [-9, -5, -1, 3, 7]) {
        px(ctx, cx, icy + 14, 2, 10, '#581C87');
        px(ctx, cx + 2, icy + 15, 1, 8, skinRamp.light);
      }

      // Gleaming sculpted golden Titan battle helmet + cheekguards + central crest!
      fillPixelPoly(
        ctx,
        [
          [-25, icy - 8],
          [-23, icy - 22],
          [-12, icy - 29],
          [0, icy - 31],
          [12, icy - 29],
          [23, icy - 22],
          [25, icy - 8],
          [24, icy + 12],
          [17, icy + 12],
          [16, icy - 8],
          [0, icy - 11],
          [-16, icy - 8],
          [-17, icy + 12],
          [-24, icy + 12],
        ],
        goldRamp,
        { metallic: true },
      );
      // Glowing blue forehead gem on helmet
      shadedPixelBox(ctx, -4, icy - 24, 8, 10, makeRamp('#38BDF8'), { metallic: true });
      px(ctx, -2, icy - 22, 3, 4, '#FFFFFF');

      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#FDE047',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'smirk', icy + 9);
      return true;
    }

    case 'mysterio_dome': {
      // Mysterio: Perfectly circular glowing pearl-cyan glass fishbowl + swirling animated emerald smoke + glossy reflection + golden ring!
      pixelOval(ctx, 0, icy, 25, 25, makeRamp('#BAE6FD'), { metallic: true });
      const sw = Math.round(Math.sin(timeSec * 3) * 4);
      pixelOval(ctx, -8 + sw, icy - 3, 10, 5, makeRamp('#34D399'), { outline: false });
      pixelOval(ctx, 7 - sw, icy + 5, 11, 5, makeRamp('#10B981'), { outline: false });
      pixelOval(ctx, -2 + Math.round(sw * 0.5), icy - 10, 9, 4, makeRamp('#A7F3D0'), { outline: false });
      // Crisp curved white glass specular highlight crescent!
      fillPixelPoly(
        ctx,
        [
          [-17, icy - 13],
          [-9, icy - 19],
          [-5, icy - 16],
          [-14, icy - 8],
        ],
        makeRamp('#FFFFFF'),
        { outline: false, shade: false },
      );
      px(ctx, -18, icy - 5, 3, 6, '#FFFFFF');
      // Golden metallic collar ring sealing dome
      shadedPixelBox(ctx, -20, icy + 19, 40, 8, makeRamp('#FACC15'), { metallic: true });
      return true;
    }

    case 'magneto_helm': {
      // Magneto: Iconic sculpted crimson-and-violet Master of Magnetism helmet with distinctive central brow peak & cheek-hugging guards!
      drawPixelHeadBase(ctx, icy + 2, 20, 21, skinRamp, 'square');

      fillPixelPoly(
        ctx,
        [
          [-23, icy - 8],
          [-21, icy - 22],
          [-11, icy - 28],
          [11, icy - 28],
          [21, icy - 22],
          [23, icy - 8],
          [22, icy + 18],
          [13, icy + 20],
          [14, icy + 4],
          [14, icy - 8],
          [4, icy - 9],
          [0, icy - 2],
          [-4, icy - 9],
          [-14, icy - 8],
          [-14, icy + 4],
          [-13, icy + 20],
          [-22, icy + 18],
        ],
        suitRamp,
        { metallic: true },
      );
      // Iconic violet metallic brow & cheek trim!
      px(ctx, -19, icy - 18, 38, 4, '#A855F7');
      px(ctx, -19, icy - 14, 38, 1, INK);

      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 4,
        w: 8,
        h: 4,
        irisColor: '#E879F9',
        glow: true,
        fierce: true,
        browColor: '#F8FAFC',
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'galactus_helm': {
      // Galactus: Iconic giant symmetrical purple tuning-fork cosmic crown rising dramatically above both temples!
      const galRamp = makeRamp('#7E22CE');
      // Towering tuning-fork cosmic horn pylons!
      fillPixelPoly(
        ctx,
        [
          [20, icy - 16],
          [38, icy - 18],
          [38, icy - 52],
          [30, icy - 52],
          [30, icy - 24],
          [20, icy - 22],
        ],
        galRamp,
        { mirror: true, metallic: true },
      );
      symPx(ctx, 33, icy - 50, 2, 32, '#E879F9'); // glowing cosmic trim
      symPx(ctx, 22, icy - 19, 14, 2, '#E879F9');

      drawPixelHeadBase(ctx, icy + 2, 21, 21, skinRamp, 'square');

      // Sculpted purple cosmic dome + side guards + square chin guard
      fillPixelPoly(
        ctx,
        [
          [-23, icy - 10],
          [-21, icy - 24],
          [-10, icy - 30],
          [10, icy - 30],
          [21, icy - 24],
          [23, icy - 10],
          [22, icy + 16],
          [15, icy + 16],
          [15, icy - 10],
          [-15, icy - 10],
          [-15, icy + 16],
          [-22, icy + 16],
        ],
        galRamp,
        { metallic: true },
      );
      shadedPixelBox(ctx, -10, icy + 16, 20, 8, galRamp, { metallic: true });

      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#FFFFFF',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'stern', icy + 10);
      return true;
    }

    case 'hela_crown': {
      // Hela: MASSIVE unmistakable 6-branch obsidian antler crown fanning symmetrically above pale fierce face!
      const hornRamp = makeRamp('#0F172A');

      // 3 sweeping symmetrical pairs of sharp obsidian necro-antlers!
      drawPixelSteppedCurve(
        ctx,
        [
          [5, icy - 24, 6],
          [14, icy - 42, 5],
          [19, icy - 60, 3],
          [17, icy - 66, 2],
        ],
        hornRamp,
        { mirror: true, metallic: true },
      );
      drawPixelSteppedCurve(
        ctx,
        [
          [14, icy - 20, 6],
          [32, icy - 36, 5],
          [46, icy - 48, 3],
          [52, icy - 52, 2],
        ],
        hornRamp,
        { mirror: true, metallic: true },
      );
      drawPixelSteppedCurve(
        ctx,
        [
          [19, icy - 12, 5],
          [38, icy - 20, 4],
          [50, icy - 24, 2],
        ],
        hornRamp,
        { mirror: true, metallic: true },
      );

      drawPixelHeadBase(ctx, icy + 2, 19, 21, skinRamp, 'sleek');

      // Obsidian brow crown with glowing emerald Asgardian rune band
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 10],
          [-19, icy - 23],
          [0, icy - 27],
          [19, icy - 23],
          [21, icy - 10],
          [16, icy - 12],
          [0, icy - 8],
          [-16, icy - 12],
        ],
        hornRamp,
      );
      px(ctx, -12, icy - 15, 24, 3, '#34D399');

      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 4,
        w: 8,
        h: 4,
        irisColor: '#34D399',
        glow: true,
        fierce: true,
        eyelashes: true,
      });
      drawPixelMouth(ctx, 'lip', icy + 12, '#065F46');
      return true;
    }

    case 'antman_helm': {
      // Ant-Man (silver/crimson Pym helmet + sweeping antennae + glowing ruby eyes + metallic respirator)
      // & Wasp (dark-gold helmet + gold antennae + yellow lenses!)
      const isWasp = id === 'wasp';
      const domeRamp = makeRamp(isWasp ? '#1E293B' : '#CBD5E1');
      // Twin sleek sweeping insect antennae!
      drawPixelSteppedCurve(
        ctx,
        [
          [8, icy - 21, 4],
          [18, icy - 35, 3],
          [28, icy - 33, 2],
        ],
        makeRamp(isWasp ? '#FACC15' : '#E2E8F0'),
        { mirror: true, metallic: true },
      );

      drawPixelHeadBase(ctx, icy, 21, 23, domeRamp, 'heroic', true);
      // Center racing crest stripe
      px(ctx, -4, icy - 23, 8, 13, isWasp ? '#FACC15' : '#DC2626');
      px(ctx, -4, icy - 23, 1, 13, INK);
      px(ctx, 3, icy - 23, 1, 13, INK);

      // Wrap-around glowing insect visor lenses!
      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 3,
        w: 12,
        h: 8,
        color: isWasp ? '#FDE047' : '#EF4444',
        slanted: false,
      });

      // Segmented metallic Pym respirator mouthpiece!
      shadedPixelBox(ctx, -12, icy + 8, 24, 11, makeRamp(isWasp ? '#FACC15' : '#475569'), {
        metallic: true,
      });
      for (const vx of [-7, -2, 3, 7]) {
        px(ctx, vx, icy + 10, 2, 7, INK);
      }
      return true;
    }

    case 'ultron_head': {
      // Ultron: Chrome-titanium robot skull + flared robotic ear-antennae + glowing crimson optics + iconic gaping crimson vertical-grille mouth!
      const chromeRamp = makeRamp('#CBD5E1');
      // Iconic flared robot ear-antennae!
      fillPixelPoly(
        ctx,
        [
          [20, icy - 8],
          [32, icy - 14],
          [30, icy + 4],
          [20, icy + 6],
        ],
        chromeRamp,
        { mirror: true, metallic: true },
      );

      drawPixelHeadBase(ctx, icy, 21, 23, chromeRamp, 'heroic', true);
      px(ctx, -1, icy - 22, 2, 14, '#475569');
      // Sculpted robot brow ridge
      pixelLine(ctx, -16, icy - 8, 0, icy - 3, '#475569', 2);
      pixelLine(ctx, 16, icy - 8, 0, icy - 3, '#475569', 2);

      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 4,
        w: 10,
        h: 4,
        color: '#EF4444',
        slanted: true,
      });

      // Iconic glowing crimson Ultron mouth cavity with vertical titanium struts!
      fillPixelPoly(
        ctx,
        [
          [-14, icy + 6],
          [14, icy + 6],
          [11, icy + 18],
          [-11, icy + 18],
        ],
        makeRamp('#EF4444'),
        { outline: true, shade: false },
      );
      px(ctx, -10, icy + 9, 20, 6, '#FCA5A5');
      for (const sx of [-7, -2, 3, 7]) {
        px(ctx, sx, icy + 6, 2, 12, '#94A3B8');
      }
      return true;
    }

    case 'cyclops_visor': {
      // Cyclops: Blue X-Men cowl exposing windswept brown hair + iconic wide golden-rimmed glowing RUBY-QUARTZ visor!
      drawPixelHeadBase(ctx, icy + 2, 20, 21, skinRamp, 'heroic');
      // Blue cowl covering cheeks & ears
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 14],
          [21, icy - 14],
          [21, icy + 4],
          [14, icy + 4],
          [13, icy - 1],
          [-13, icy - 1],
          [-14, icy + 4],
          [-21, icy + 4],
        ],
        suitRamp,
      );
      // Sculpted windswept brown hair tuft on top of cowl!
      fillPixelPoly(
        ctx,
        [
          [-20, icy - 14],
          [-19, icy - 25],
          [-8, icy - 31],
          [6, icy - 30],
          [18, icy - 25],
          [21, icy - 14],
          [10, icy - 16],
          [-2, icy - 13],
          [-12, icy - 17],
        ],
        hairRamp,
      );
      // Iconic wide golden-rimmed Ruby-Quartz visor!
      shadedPixelBox(ctx, -22, icy - 10, 44, 12, makeRamp('#FACC15'), { metallic: true });
      px(ctx, -18, icy - 6, 36, 4, '#EF4444');
      px(ctx, -15, icy - 5, 30, 2, '#FCA5A5');
      px(ctx, -10, icy - 5, 16, 1, '#FFFFFF');
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'electro_star': {
      // Electro: Iconic bright golden 5-point lightning-bolt star mask radiating around fierce electric-cyan eyes!
      const starRamp = makeRamp('#FACC15');
      // 5 dramatic sharp golden star spikes!
      fillPixelPoly(
        ctx,
        [
          [-7, icy - 20],
          [0, icy - 44],
          [7, icy - 20],
        ],
        starRamp,
      );
      fillPixelPoly(
        ctx,
        [
          [14, icy - 18],
          [38, icy - 32],
          [21, icy - 4],
        ],
        starRamp,
        { mirror: true },
      );
      fillPixelPoly(
        ctx,
        [
          [18, icy + 0],
          [40, icy + 8],
          [16, icy + 14],
        ],
        starRamp,
        { mirror: true },
      );

      drawPixelHeadBase(ctx, icy, 21, 22, starRamp, 'heroic');
      // Exposed face window inside golden lightning mask
      pixelOval(ctx, 0, icy + 3, 15, 14, skinRamp);
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 4,
        w: 8,
        h: 4,
        irisColor: '#38BDF8',
        glow: true,
        fierce: true,
        browColor: '#15803D',
      });
      drawPixelMouth(ctx, 'roar', icy + 10);
      return true;
    }

    case 'rhino_helm': {
      // Rhino: Heavy gunmetal-grey armored rhinoceros cowl + exposed roaring face + HUGE unmistakable curved battle horn!
      const rhinoRamp = makeRamp('#64748B');
      // Small armored rhino ears
      fillPixelPoly(
        ctx,
        [
          [17, icy - 18],
          [24, icy - 28],
          [24, icy - 13],
        ],
        rhinoRamp,
        { mirror: true, metallic: true },
      );
      drawPixelHeadBase(ctx, icy, 23, 23, rhinoRamp, 'square', true);
      // Recessed exposed roaring face opening
      pixelOval(ctx, 0, icy + 4, 15, 13, makeRamp('#E5B293'));
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 4,
        w: 7,
        h: 4,
        irisColor: '#1E293B',
        fierce: true,
        browColor: '#334155',
      });
      drawPixelMouth(ctx, 'roar', icy + 10);
      // HUGE curved ivory-steel Rhino battle horn jutting prominently from brow!
      fillPixelPoly(
        ctx,
        [
          [-6, icy - 10],
          [-4, icy - 30],
          [3, icy - 46],
          [8, icy - 28],
          [6, icy - 10],
        ],
        makeRamp('#E2E8F0'),
        { metallic: true },
      );
      return true;
    }

    case 'moon_hood': {
      // Moon Knight: Draped snow-white pointed hood casting deep obsidian shadow + silver forehead crescent + glowing ice-blue eyes!
      const whiteRamp = makeRamp('#F8FAFC');
      fillPixelPoly(
        ctx,
        [
          [0, icy - 35],
          [15, icy - 27],
          [27, icy - 14],
          [28, icy + 14],
          [21, icy + 24],
          [-21, icy + 24],
          [-28, icy + 14],
          [-27, icy - 14],
          [-15, icy - 27],
        ],
        whiteRamp,
      );
      // Deep obsidian shadow inside hood
      fillPixelPoly(
        ctx,
        [
          [0, icy - 22],
          [17, icy - 12],
          [18, icy + 18],
          [0, icy + 22],
          [-18, icy + 18],
          [-17, icy - 12],
        ],
        makeRamp('#070B14'),
        { outline: false, shade: false },
      );
      // Silver crescent emblem on forehead of white hood
      pixelOval(ctx, 0, icy - 26, 4, 4, makeRamp('#94A3B8'), { outline: false });
      pixelOval(ctx, 2, icy - 27, 3, 3, makeRamp('#F8FAFC'), { outline: false });

      drawPixelLenses(ctx, {
        cy: icy - 2,
        spacing: 4,
        w: 10,
        h: 4,
        color: '#7DD3FC',
        rimColor: '#38BDF8',
        slanted: true,
      });
      return true;
    }

    case 'kang_helm': {
      // Kang: Royal-purple conqueror helmet + luminous electric-blue face visor with iconic dark vertical cheek stripes!
      const purpRamp = makeRamp('#6B21A8');
      drawPixelHeadBase(ctx, icy, 23, 23, purpRamp, 'square', true);
      shadedPixelBox(ctx, -16, icy - 10, 32, 26, makeRamp('#38BDF8'), { metallic: true });
      // Iconic vertical dark blue Kang face stripes!
      for (const lx of [-11, -5, 5, 11]) {
        px(ctx, lx, icy - 9, 2, 24, '#1E3A8A');
      }
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 4,
        w: 8,
        h: 4,
        irisColor: '#FFFFFF',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'stern', icy + 10);
      return true;
    }

    case 'vision_head': {
      // Vision: Smooth crimson synthezoid head + emerald cheek trim + gleaming golden Mind Stone diamond on forehead!
      drawPixelHeadBase(ctx, icy, 21, 23, skinRamp, 'heroic', true);
      // Iconic emerald side cheek framing
      fillPixelPoly(
        ctx,
        [
          [14, icy - 15],
          [21, icy - 10],
          [20, icy + 10],
          [14, icy + 14],
          [15, icy - 2],
        ],
        makeRamp('#15803D'),
        { outline: false, mirror: true },
      );
      // Gleaming golden Mind Stone diamond embedded in forehead!
      fillPixelPoly(
        ctx,
        [
          [0, icy - 21],
          [5, icy - 15],
          [0, icy - 9],
          [-5, icy - 15],
        ],
        makeRamp('#FACC15'),
        { metallic: true },
      );
      px(ctx, -1, icy - 17, 2, 3, '#FFFFFF');
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#FDE047',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'iron_fist_mask': {
      // Iron Fist: Crisp golden ninja mask with animated flowing twin ribbons, dark eye band & blazing white eyes!
      const goldRamp = makeRamp('#FACC15');
      const fl = Math.round(Math.sin(timeSec * 5) * 4);
      drawPixelSteppedCurve(
        ctx,
        [
          [-18, icy - 8, 6],
          [-34, icy - 14 + fl, 5],
          [-46, icy - 8 + fl, 3],
        ],
        goldRamp,
        { mirror: false },
      );
      drawPixelSteppedCurve(
        ctx,
        [
          [-18, icy - 2, 5],
          [-32, icy - 2 - fl, 4],
          [-42, icy + 6 - fl, 2],
        ],
        goldRamp,
        { mirror: false },
      );

      drawPixelHeadBase(ctx, icy, 21, 23, goldRamp, 'heroic');
      px(ctx, -20, icy - 8, 40, 10, '#0F172A');
      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 4,
        w: 10,
        h: 4,
        color: '#FFFFFF',
        slanted: true,
      });
      return true;
    }

    case 'daredevil_mask': {
      // Daredevil: Deep-crimson devil cowl + twin sharp curved devil horns + glowing red lenses + determined jaw!
      const redRamp = makeRamp('#991B1B');
      drawPixelHeadBase(ctx, icy, 21, 23, skinRamp, 'square');
      // Crimson devil cowl covering upper head & nose
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 2],
          [-21, icy - 12],
          [-16, icy - 20],
          [-7, icy - 23],
          [7, icy - 23],
          [16, icy - 20],
          [21, icy - 12],
          [21, icy - 2],
          [17, icy + 6],
          [10, icy + 3],
          [0, icy + 2],
          [-10, icy + 3],
          [-17, icy + 6],
        ],
        redRamp,
      );
      // Iconic twin sharp curved crimson devil horns!
      fillPixelPoly(
        ctx,
        [
          [7, icy - 20],
          [11, icy - 32],
          [15, icy - 20],
        ],
        makeRamp('#DC2626'),
        { mirror: true },
      );
      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 4,
        w: 10,
        h: 4,
        color: '#EF4444',
        rimColor: '#450A0A',
        slanted: true,
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'deadpool_mask': {
      // Deadpool: Bright crimson full mask + iconic large teardrop black eye patches + cheeky asymmetric squinting white eyes!
      drawPixelHeadBase(ctx, icy, 21, 23, makeRamp('#DC2626'), 'heroic');
      // Iconic bold black teardrop eye patches!
      fillPixelPoly(
        ctx,
        [
          [3, icy + 4],
          [5, icy - 9],
          [15, icy - 13],
          [19, icy - 6],
          [17, icy + 8],
          [9, icy + 10],
        ],
        makeRamp('#0F172A'),
        { outline: false, shade: false, mirror: true },
      );
      // Expressive cheeky asymmetric squinting Deadpool white eyes!
      px(ctx, -14, icy - 4, 8, 5, '#FFFFFF');
      px(ctx, -13, icy - 5, 6, 1, '#FFFFFF');
      px(ctx, 6, icy - 3, 8, 3, '#FFFFFF');
      return true;
    }

    case 'starlord_helm': {
      // Star-Lord: Sleek silver Ravager helmet exposing sculpted tousled brown hair on top + glowing crimson round lenses + dual-vent respirator!
      drawPixelHeadBase(ctx, icy + 2, 21, 21, makeRamp('#CBD5E1'), 'heroic', true);
      // Tousled windswept brown hair poking above open helmet crown!
      fillPixelPoly(
        ctx,
        [
          [-19, icy - 13],
          [-20, icy - 24],
          [-10, icy - 31],
          [2, icy - 29],
          [14, icy - 31],
          [20, icy - 23],
          [19, icy - 13],
          [8, icy - 16],
          [-4, icy - 12],
          [-13, icy - 16],
        ],
        hairRamp,
      );
      // Iconic glowing round crimson Ravager lenses!
      pixelOval(ctx, -9, icy - 2, 6, 6, makeRamp('#EF4444'));
      pixelOval(ctx, 9, icy - 2, 6, 6, makeRamp('#EF4444'));
      px(ctx, -11, icy - 4, 3, 2, '#FCA5A5');
      px(ctx, 7, icy - 4, 3, 2, '#FCA5A5');
      // Ribbed dual-vent silver metallic respirator
      shadedPixelBox(ctx, -12, icy + 8, 24, 10, makeRamp('#64748B'), { metallic: true });
      for (const vx of [-7, -2, 3, 7]) {
        px(ctx, vx, icy + 10, 2, 6, INK);
      }
      return true;
    }

    case 'falcon_goggles': {
      // Falcon (Sam Wilson): Clean short fade + crisp goatee + sleek crimson wrap-around EXO-7 flight goggles!
      drawPixelEars(ctx, 21, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy + 2, 21, 21, skinRamp, 'heroic');
      // Clean fade haircut
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 10],
          [-19, icy - 21],
          [-8, icy - 25],
          [8, icy - 25],
          [19, icy - 21],
          [21, icy - 10],
          [14, icy - 14],
          [-14, icy - 14],
        ],
        hairRamp,
      );
      // Sleek crimson wrap-around EXO-7 flight goggles!
      shadedPixelBox(ctx, -20, icy - 8, 40, 10, makeRamp('#EF4444'), { metallic: true });
      px(ctx, -3, icy - 1, 6, 4, skinRamp.base);
      px(ctx, -16, icy - 6, 10, 2, '#FCA5A5');
      px(ctx, 6, icy - 6, 10, 2, '#FCA5A5');
      // Neat Sam Wilson goatee & confident grin
      px(ctx, -7, icy + 17, 14, 4, '#111827');
      drawPixelMouth(ctx, 'grin', icy + 11);
      return true;
    }

    case 'bucky_mask': {
      // Winter Soldier (Bucky): Flowing shoulder-length dark hair with swept bangs + black tactical domino mask + steel-blue eyes!
      fillPixelPoly(
        ctx,
        [
          [-24, icy - 14],
          [24, icy - 14],
          [26, icy + 20],
          [18, icy + 28],
          [-18, icy + 28],
          [-26, icy + 20],
        ],
        hairRamp,
      );
      drawPixelHeadBase(ctx, icy + 2, 20, 21, skinRamp, 'square');
      // Black tactical domino eye-shadow mask
      px(ctx, -19, icy - 8, 38, 10, '#0F172A');
      // Tousled dark bangs sweeping across forehead
      fillPixelPoly(
        ctx,
        [
          [-22, icy - 10],
          [-19, icy - 23],
          [0, icy - 27],
          [19, icy - 23],
          [22, icy - 10],
          [10, icy - 14],
          [0, icy - 8],
          [-12, icy - 14],
        ],
        hairRamp,
      );
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#60A5FA',
        brows: false,
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      return true;
    }

    case 'doc_ock_goggles': {
      // Doctor Octopus: Iconic dark-brown bowl-cut hair + HUGE round gleaming amber-gold scientific goggles!
      drawPixelEars(ctx, 21, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy + 2, 21, 21, skinRamp, 'square');
      // Iconic Otto Octavius sculpted brown bowl-cut fringe!
      fillPixelPoly(
        ctx,
        [
          [-23, icy - 8],
          [-22, icy - 21],
          [-10, icy - 27],
          [10, icy - 27],
          [22, icy - 21],
          [23, icy - 8],
          [19, icy - 10],
          [-19, icy - 10],
        ],
        hairRamp,
      );
      // Huge round gleaming amber-gold scientific goggles!
      px(ctx, -22, icy - 4, 44, 4, '#334155');
      pixelOval(ctx, -10, icy - 2, 8, 8, makeRamp('#FACC15'), { metallic: true });
      pixelOval(ctx, 10, icy - 2, 8, 8, makeRamp('#FACC15'), { metallic: true });
      px(ctx, -13, icy - 5, 4, 2, '#FFFFFF');
      px(ctx, 7, icy - 5, 4, 2, '#FFFFFF');
      drawPixelMouth(ctx, 'smirk', icy + 12);
      return true;
    }

    case 'vulture_visor': {
      // Vulture: Dark flight helmet + big glowing toxic-green aviator lenses + metallic beak + fluffy white shearling collar!
      drawPixelHeadBase(ctx, icy, 21, 23, makeRamp('#1E293B'), 'heroic', true);
      pixelOval(ctx, -9, icy - 3, 7, 6, makeRamp('#4ADE80'), { metallic: true });
      pixelOval(ctx, 9, icy - 3, 7, 6, makeRamp('#4ADE80'), { metallic: true });
      px(ctx, -12, icy - 5, 4, 2, '#FFFFFF');
      px(ctx, 6, icy - 5, 4, 2, '#FFFFFF');
      // Metallic respirator beak
      fillPixelPoly(
        ctx,
        [
          [-8, icy + 6],
          [8, icy + 6],
          [5, icy + 20],
          [-5, icy + 20],
        ],
        makeRamp('#475569'),
        { metallic: true },
      );
      // Fluffy pale-grey shearling aviator collar!
      fillPixelPoly(
        ctx,
        [
          [-26, icy + 19],
          [26, icy + 19],
          [24, icy + 29],
          [12, icy + 27],
          [0, icy + 31],
          [-12, icy + 27],
          [-24, icy + 29],
        ],
        makeRamp('#E2E8F0'),
      );
      return true;
    }

    case 'shocker_mask': {
      // Shocker: Golden-yellow quilted diamond-mesh mask with crisp brown crosshatch & clean white oval lenses!
      drawPixelHeadBase(ctx, icy, 21, 23, makeRamp('#EAB308'), 'heroic');
      for (let dy = -18; dy <= 16; dy += 7) {
        for (let dx = -16; dx <= 16; dx += 8) {
          const ox = dy % 14 === 0 ? 0 : 4;
          pixelLine(ctx, dx + ox, icy + dy, dx + ox + 4, icy + dy + 4, '#78350F', 1);
          pixelLine(ctx, dx + ox + 4, icy + dy, dx + ox, icy + dy + 4, '#78350F', 1);
        }
      }
      drawPixelLenses(ctx, {
        cy: icy - 4,
        spacing: 4,
        w: 10,
        h: 6,
        color: '#FFFFFF',
        rimColor: '#451A03',
        slanted: false,
      });
      return true;
    }

    default:
      return false;
  }
}
