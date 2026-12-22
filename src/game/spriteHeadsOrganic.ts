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
 * for symbiotes, monsters, skulls, mystics, and bespoke human Marvel heroes & villains.
 */
export function drawOrganicOrHumanHead(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cy: number,
  timeSec: number,
): void {
  const c = player.costume;
  const id = player.id;
  const icy = Math.round(cy);
  const skinRamp = makeRamp(c.skinColor);
  const hairRamp = makeRamp(c.hairColor);

  switch (c.headStyle) {
    case 'venom_head':
    case 'carnage_head': {
      // Venom (massive glossy black symbiote + huge sweeping jagged white eyes + fanged roaring maw & long animated pink tongue!)
      // Carnage (veined crimson-and-black symbiote + jagged white eyes + black fanged grin!)
      const isVenom = c.headStyle === 'venom_head';
      drawPixelHeadBase(
        ctx,
        icy,
        isVenom ? 23 : 21,
        23,
        makeRamp(isVenom ? '#111827' : '#DC2626'),
        isVenom ? 'square' : 'heroic',
      );

      if (!isVenom) {
        // Carnage swirling jet-black symbiote veins across crimson head!
        pixelLine(ctx, 10, icy - 20, 14, icy - 6, '#09090B', 3);
        pixelLine(ctx, -10, icy - 20, -14, icy - 6, '#09090B', 3);
        pixelLine(ctx, 0, icy - 22, 0, icy - 10, '#09090B', 2);
        pixelLine(ctx, 16, icy - 2, 12, icy + 10, '#09090B', 2);
        pixelLine(ctx, -16, icy - 2, -12, icy + 10, '#09090B', 2);
      } else {
        // Glossy blue-grey symbiote cranium highlight
        px(ctx, -12, icy - 18, 10, 3, '#334155');
        px(ctx, -14, icy - 15, 6, 2, '#475569');
      }

      // HUGE iconic sweeping jagged pearly-white symbiote eyes!
      fillPixelPoly(
        ctx,
        [
          [3, icy + 2],
          [6, icy - 6],
          [18, icy - 17],
          [21, icy - 11],
          [16, icy - 1],
          [13, icy - 4],
          [8, icy + 3],
        ],
        makeRamp('#FFFFFF'),
        { outline: false, shade: false, mirror: true },
      );

      // HUGE roaring fanged symbiote maw!
      fillPixelPoly(
        ctx,
        [
          [-18, icy + 6],
          [0, icy + 9],
          [18, icy + 6],
          [15, icy + 21],
          [0, icy + 23],
          [-15, icy + 21],
        ],
        makeRamp(isVenom ? '#7F1D1D' : '#09090B'),
        { outline: true, shade: false },
      );
      // Razor-sharp jagged white symbiote fangs top & bottom!
      for (const fx of [-13, -7, -1, 5, 11]) {
        fillPixelPoly(
          ctx,
          [
            [fx, icy + 7],
            [fx + 4, icy + 7],
            [fx + 2, icy + 14],
          ],
          makeRamp('#F8FAFC'),
          { outline: false, shade: false },
        );
      }
      for (const fx of [-11, -5, 1, 7]) {
        fillPixelPoly(
          ctx,
          [
            [fx, icy + 21],
            [fx + 4, icy + 21],
            [fx + 2, icy + 15],
          ],
          makeRamp('#F8FAFC'),
          { outline: false, shade: false },
        );
      }

      // Venom's iconic long curling animated pink-red symbiote tongue!
      if (isVenom) {
        const wag = Math.round(Math.sin(timeSec * 5) * 2);
        drawPixelSteppedCurve(
          ctx,
          [
            [-2, icy + 16, 6],
            [4, icy + 26, 6],
            [14 + wag, icy + 30, 5],
            [20 + wag, icy + 26, 3],
          ],
          makeRamp('#F43F5E'),
          { mirror: false },
        );
      }
      return;
    }

    case 'hulk_head': {
      // Hulk: Massive square-jawed gamma-green titan + shaggy jagged jet-black hair + furious overhanging brow + roaring teeth!
      drawPixelEars(ctx, 23, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy, 23, 23, skinRamp, 'square');
      // Sculpted shaggy jagged jet-black Hulk hair!
      fillPixelPoly(
        ctx,
        [
          [-24, icy - 10],
          [-23, icy - 23],
          [-14, icy - 29],
          [0, icy - 31],
          [14, icy - 29],
          [23, icy - 23],
          [24, icy - 10],
          [17, icy - 14],
          [11, icy - 8],
          [4, icy - 15],
          [-3, icy - 8],
          [-10, icy - 15],
          [-16, icy - 9],
        ],
        hairRamp,
      );
      drawPixelEyes(ctx, {
        cy: icy - 3,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#22C55E',
        fierce: true,
        browColor: '#0F172A',
      });
      drawPixelMouth(ctx, 'roar', icy + 11);
      return;
    }

    case 'groot_head': {
      // Groot: Sculpted living tree-bark head + natural jagged wooden crown spires + fresh green leaf sprout + big adorable dark glossy eyes!
      drawPixelHeadBase(ctx, icy + 2, 20, 21, skinRamp, 'heroic');
      // Natural jagged wooden bark crown spires!
      fillPixelPoly(
        ctx,
        [
          [-20, icy - 12],
          [-21, icy - 29],
          [-14, icy - 25],
          [-11, icy - 36],
          [-4, icy - 26],
          [2, icy - 34],
          [8, icy - 25],
          [14, icy - 30],
          [20, icy - 26],
          [20, icy - 12],
        ],
        skinRamp,
      );
      // Crisp dark bark wood-grain grooves
      for (const gx of [-12, -3, 6, 13]) {
        px(ctx, gx, icy - 24, 2, 13, '#451A03');
      }
      // Fresh green pixel leaf sprout growing from crown!
      fillPixelPoly(
        ctx,
        [
          [12, icy - 28],
          [22, icy - 38],
          [28, icy - 32],
          [20, icy - 24],
        ],
        makeRamp('#4ADE80'),
      );
      pixelLine(ctx, 14, icy - 29, 24, icy - 34, '#15803D', 1);
      // Big adorable glossy dark wooden Groot eyes!
      pixelOval(ctx, -9, icy - 2, 5, 6, makeRamp('#0F172A'));
      pixelOval(ctx, 9, icy - 2, 5, 6, makeRamp('#0F172A'));
      px(ctx, -11, icy - 4, 3, 3, '#FFFFFF');
      px(ctx, 7, icy - 4, 3, 3, '#FFFFFF');
      // Warm gentle Groot smile
      px(ctx, -6, icy + 12, 12, 2, '#291002');
      symPx(ctx, 6, icy + 10, 2, 2, '#291002');
      return;
    }

    case 'rocket_head': {
      // Rocket Raccoon: Pointed tufted furry raccoon ears, fluffy side cheek fur, dark bandit mask, bright white muzzle & glossy black nose!
      const furRamp = makeRamp('#854D0E');
      // Pointed tufted raccoon ears with cream inner ear!
      fillPixelPoly(
        ctx,
        [
          [10, icy - 18],
          [20, icy - 35],
          [22, icy - 14],
        ],
        furRamp,
        { mirror: true },
      );
      fillPixelPoly(
        ctx,
        [
          [13, icy - 19],
          [18, icy - 29],
          [19, icy - 17],
        ],
        makeRamp('#FDE68A'),
        { outline: false, mirror: true },
      );

      drawPixelHeadBase(ctx, icy, 21, 21, furRamp, 'heroic');

      // Fluffy side cheek fur tufts!
      fillPixelPoly(
        ctx,
        [
          [20, icy - 2],
          [29, icy + 2],
          [26, icy + 8],
          [29, icy + 11],
          [19, icy + 13],
        ],
        furRamp,
        { mirror: true },
      );

      // Iconic dark charcoal raccoon bandit mask!
      fillPixelPoly(
        ctx,
        [
          [3, icy - 7],
          [18, icy - 9],
          [20, icy + 3],
          [6, icy + 4],
        ],
        makeRamp('#1C1917'),
        { outline: false, shade: false, mirror: true },
      );
      // White brow stripes & bright white cheek/snout muzzle!
      symPx(ctx, 5, icy - 10, 11, 2, '#F8FAFC');
      pixelOval(ctx, 0, icy + 10, 12, 9, makeRamp('#F8FAFC'), { outline: false });
      drawPixelEyes(ctx, {
        cy: icy - 4,
        spacing: 5,
        w: 8,
        h: 5,
        irisColor: '#F59E0B',
        fierce: true,
        brows: false,
      });
      // Glossy black raccoon nose + confident smirk/grin!
      pixelOval(ctx, 0, icy + 6, 4, 3, makeRamp('#070B14'));
      px(ctx, -2, icy + 5, 2, 1, '#FFFFFF');
      drawPixelMouth(ctx, 'grin', icy + 12);
      return;
    }

    case 'goblin_hood': {
      // Green Goblin: Pointed royal-purple medieval goblin hood sweeping cleanly left + long pointed green ears + glowing yellow eyes + manic roar!
      const hoodRamp = makeRamp('#7E22CE');
      // Pointed purple medieval goblin cap tail sweeping dramatically to side!
      fillPixelPoly(
        ctx,
        [
          [-10, icy - 24],
          [-32, icy - 28],
          [-50, icy - 14],
          [-44, icy - 4],
          [-26, icy - 14],
          [-14, icy - 10],
        ],
        hoodRamp,
      );
      drawPixelEars(ctx, 19, icy + 2, skinRamp, true);
      drawPixelHeadBase(ctx, icy + 2, 19, 21, skinRamp, 'sleek');
      // Purple hood brow cuff
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 10],
          [-19, icy - 24],
          [0, icy - 28],
          [19, icy - 24],
          [21, icy - 10],
          [14, icy - 14],
          [0, icy - 10],
          [-14, icy - 14],
        ],
        hoodRamp,
      );
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 4,
        w: 8,
        h: 4,
        irisColor: '#FACC15',
        glow: true,
        fierce: true,
        browColor: '#14532D',
      });
      drawPixelMouth(ctx, 'roar', icy + 11);
      return;
    }

    case 'skull_flame': {
      // Ghost Rider: Blazing animated multi-layered pixel Hellfire mane roaring dramatically above crisp anatomical ivory skull!
      const f1 = Math.round(Math.sin(timeSec * 12) * 4);
      const f2 = Math.round(Math.cos(timeSec * 10) * 3);
      // Outer blazing crimson-orange Hellfire silhouette!
      fillPixelPoly(
        ctx,
        [
          [-24, icy - 4],
          [-28, icy - 24],
          [-18, icy - 46 + f2],
          [-10, icy - 34],
          [0, icy - 58 + f1],
          [10, icy - 35],
          [19, icy - 48 - f2],
          [28, icy - 24],
          [24, icy - 4],
        ],
        makeRamp('#EA580C'),
      );
      // Mid bright golden-orange flame tongues
      fillPixelPoly(
        ctx,
        [
          [-18, icy - 8],
          [-14, icy - 36 + f2],
          [-6, icy - 26],
          [0, icy - 48 + f1],
          [7, icy - 27],
          [14, icy - 38 - f2],
          [18, icy - 8],
        ],
        makeRamp('#FACC15'),
        { outline: false },
      );
      // White-hot inner flame core
      fillPixelPoly(
        ctx,
        [
          [-7, icy - 14],
          [0, icy - 38 + f1],
          [7, icy - 14],
        ],
        makeRamp('#FEF9C3'),
        { outline: false, shade: false },
      );
      drawPixelAnatomicalSkull(ctx, icy + 3, '#F8FAFC', '#FACC15');
      return;
    }

    case 'skull_red': {
      // Red Skull: Crisp anatomical crimson-red skull with sharp sunken cheekbones, black sockets & yellow eyes!
      drawPixelAnatomicalSkull(ctx, icy + 2, '#DC2626', '#FACC15');
      return;
    }

    case 'skull_mask': {
      // Crossbones (matte-black tactical ski mask with bold painted white skull teeth & brow + glowing red eyes)
      // vs Taskmaster (white draped hood + ivory skull mask + glowing orange eyes!)
      const isTask = id === 'taskmaster';
      if (isTask) {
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
          makeRamp('#F8FAFC'),
        );
        fillPixelPoly(
          ctx,
          [
            [0, icy - 22],
            [18, icy - 12],
            [18, icy + 18],
            [-18, icy + 18],
            [-18, icy - 12],
          ],
          makeRamp('#1E293B'),
          { outline: false, shade: false },
        );
        drawPixelAnatomicalSkull(ctx, icy + 2, '#F1F5F9', '#F97316', true);
      } else {
        drawPixelHeadBase(ctx, icy, 21, 23, makeRamp('#18181B'), 'square');
        // Bold painted white skull brow & jaw teeth print!
        fillPixelPoly(
          ctx,
          [
            [-13, icy + 6],
            [13, icy + 6],
            [11, icy + 19],
            [-11, icy + 19],
          ],
          makeRamp('#F8FAFC'),
          { outline: false, shade: false },
        );
        for (const tx of [-8, -3, 2, 7]) {
          px(ctx, tx, icy + 8, 2, 11, '#09090B');
        }
        symPx(ctx, 4, icy - 10, 12, 4, '#F8FAFC');
        drawPixelEyes(ctx, {
          cy: icy - 4,
          spacing: 5,
          w: 8,
          h: 4,
          irisColor: '#EF4444',
          glow: true,
          brows: false,
        });
      }
      return;
    }

    case 'silver_head': {
      // Silver Surfer: Gleaming mirror-chrome bald head with sky-blue cosmic specular bands & pure-white glowing eyes!
      drawPixelEars(ctx, 21, icy + 2, makeRamp('#CBD5E1'));
      drawPixelHeadBase(ctx, icy, 21, 23, makeRamp('#E2E8F0'), 'heroic', true);
      px(ctx, -12, icy - 17, 13, 3, '#FFFFFF');
      px(ctx, -15, icy - 13, 7, 3, '#7DD3FC');
      px(ctx, 10, icy - 6, 4, 14, '#94A3B8');
      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#FFFFFF',
        glow: true,
        brows: false,
      });
      drawPixelMouth(ctx, 'stern', icy + 12);
      return;
    }

    case 'scarlet_tiara': {
      // Scarlet Witch (Wanda): Lush wavy flowing auburn hair + unmistakable crimson M-shaped Chaos Tiara + glowing rose eyes!
      // Flowing wavy silhouette back hair (ZERO brick rectangles!)
      fillPixelPoly(
        ctx,
        [
          [-20, icy - 20],
          [0, icy - 26],
          [20, icy - 20],
          [28, icy - 4],
          [30, icy + 16],
          [23, icy + 29],
          [14, icy + 24],
          [-14, icy + 24],
          [-23, icy + 29],
          [-30, icy + 16],
          [-28, icy - 4],
        ],
        hairRamp,
      );
      drawPixelHeadBase(ctx, icy + 2, 19, 21, skinRamp, 'sleek');

      // Sweeping parted auburn side bangs framing face
      fillPixelPoly(
        ctx,
        [
          [-19, icy - 12],
          [-14, icy - 21],
          [14, icy - 21],
          [19, icy - 12],
          [17, icy + 4],
          [14, icy - 8],
          [0, icy - 14],
          [-14, icy - 8],
          [-17, icy + 4],
        ],
        hairRamp,
        { outline: false },
      );

      // Iconic unmistakable Scarlet Witch crimson M-shaped Chaos Tiara!
      fillPixelPoly(
        ctx,
        [
          [-21, icy - 8],
          [-21, icy - 27],
          [-13, icy - 16],
          [0, icy - 26],
          [13, icy - 16],
          [21, icy - 27],
          [21, icy - 8],
          [12, icy - 10],
          [0, icy - 6],
          [-12, icy - 10],
        ],
        makeRamp('#DC2626'),
      );

      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 7,
        h: 5,
        irisColor: '#FB7185',
        glow: true,
        eyelashes: true,
        browColor: '#7C2D12',
      });
      drawPixelMouth(ctx, 'lip', icy + 12, '#DC2626');
      return;
    }

    case 'strange_hair': {
      // Doctor Strange: Slicked dark hair with unmistakable SILVER-WHITE TEMPLE STREAKS + neat sculpted sorcerer goatee!
      drawPixelEars(ctx, 21, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy + 2, 21, 21, skinRamp, 'heroic');
      // Sculpted slicked-back sorcerer hair with subtle widow's peak
      fillPixelPoly(
        ctx,
        [
          [-22, icy - 8],
          [-21, icy - 22],
          [-10, icy - 27],
          [10, icy - 27],
          [21, icy - 22],
          [22, icy - 8],
          [16, icy - 12],
          [6, icy - 14],
          [0, icy - 9],
          [-6, icy - 14],
          [-16, icy - 12],
        ],
        hairRamp,
      );
      // Iconic Doctor Strange SILVER-WHITE TEMPLE STREAKS!
      symPx(ctx, 15, icy - 21, 6, 12, '#E2E8F0');
      symPx(ctx, 17, icy - 19, 3, 7, '#FFFFFF');

      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 8,
        h: 4,
        irisColor: '#38BDF8',
        fierce: true,
        browColor: '#1E293B',
      });
      // Sculpted Doctor Strange goatee & thin mustache!
      px(ctx, -8, icy + 10, 16, 2, '#1E293B');
      fillPixelPoly(
        ctx,
        [
          [-6, icy + 15],
          [6, icy + 15],
          [3, icy + 23],
          [-3, icy + 23],
        ],
        makeRamp('#1E293B'),
        { outline: false, shade: false },
      );
      drawPixelMouth(ctx, 'stern', icy + 12);
      return;
    }

    case 'human_hero': {
      // Bespoke unmistakable 32-bit HD portraits for Hawkeye, Punisher, Luke Cage, Drax & Sandman!
      const isWide = id === 'drax' || id === 'sandman';
      drawPixelEars(ctx, isWide ? 23 : 21, icy + 2, skinRamp);
      drawPixelHeadBase(ctx, icy + 2, isWide ? 23 : 21, 21, skinRamp, 'square');

      if (id === 'hawkeye') {
        // Spiky swept archer hair + sleek purple tactical shades!
        fillPixelPoly(
          ctx,
          [
            [-21, icy - 10],
            [-22, icy - 22],
            [-12, icy - 31],
            [-4, icy - 25],
            [4, icy - 32],
            [14, icy - 26],
            [22, icy - 20],
            [21, icy - 10],
            [12, icy - 15],
            [-12, icy - 15],
          ],
          hairRamp,
        );
        shadedPixelBox(ctx, -20, icy - 8, 40, 10, makeRamp('#9333EA'), { metallic: true });
        px(ctx, -16, icy - 6, 10, 2, '#E9D5FF');
        px(ctx, 6, icy - 6, 10, 2, '#E9D5FF');
        drawPixelMouth(ctx, 'smirk', icy + 12);
      } else if (id === 'punisher') {
        // Slick jet-black swept military hair with iconic Frank Castle widow's peak + gritty jaw stubble + intense glare!
        fillPixelPoly(
          ctx,
          [
            [-21, icy - 10],
            [-20, icy - 22],
            [-10, icy - 27],
            [10, icy - 27],
            [20, icy - 22],
            [21, icy - 10],
            [14, icy - 15],
            [4, icy - 15],
            [0, icy - 8],
            [-4, icy - 15],
            [-14, icy - 15],
          ],
          hairRamp,
        );
        px(ctx, -14, icy + 10, 28, 11, 'rgba(15, 23, 42, 0.24)');
        drawPixelEyes(ctx, {
          cy: icy - 2,
          spacing: 5,
          w: 8,
          h: 4,
          irisColor: '#475569',
          fierce: true,
          browColor: '#0F172A',
        });
        drawPixelMouth(ctx, 'stern', icy + 12);
      } else if (id === 'luke-cage') {
        // Clean shaved bald head with warm shine + sculpted dark goatee + confident Power Man grin!
        px(ctx, -10, icy - 17, 10, 3, skinRamp.spec);
        px(ctx, -8, icy + 10, 16, 2, '#1F1612');
        px(ctx, -6, icy + 16, 12, 6, '#1F1612');
        drawPixelEyes(ctx, {
          cy: icy - 2,
          spacing: 5,
          w: 8,
          h: 4,
          irisColor: '#1E293B',
          fierce: true,
          browColor: '#1F1612',
        });
        drawPixelMouth(ctx, 'grin', icy + 11);
      } else if (id === 'drax') {
        // Bald slate-grey head with bold symmetrical crimson Kree warrior tattoos!
        symPx(ctx, 5, icy - 18, 12, 4, '#DC2626');
        symPx(ctx, 13, icy - 14, 6, 8, '#DC2626');
        symPx(ctx, 9, icy + 6, 10, 4, '#DC2626');
        px(ctx, -3, icy - 13, 6, 3, '#DC2626');
        drawPixelEyes(ctx, {
          cy: icy - 2,
          spacing: 5,
          w: 8,
          h: 4,
          irisColor: '#94A3B8',
          fierce: true,
          browColor: '#334155',
        });
        drawPixelMouth(ctx, 'roar', icy + 11);
      } else if (id === 'sandman') {
        // Iconic brown wavy flat-top ridged Sandman haircut!
        shadedPixelBox(ctx, -23, icy - 28, 46, 15, hairRamp, { chamfer: false });
        for (const ry of [-24, -20, -16]) {
          px(ctx, -19, icy + ry, 38, 2, '#451A03');
        }
        drawPixelEyes(ctx, {
          cy: icy - 2,
          spacing: 5,
          w: 8,
          h: 4,
          irisColor: '#78350F',
          fierce: true,
          browColor: '#78350F',
        });
        drawPixelMouth(ctx, 'smirk', icy + 12);
      }
      return;
    }

    case 'human_long_hair': {
      // Bespoke unmistakable sculpted flowing hairstyles for Black Widow, Gamora, Storm, She-Hulk, Captain Marvel, Phoenix Force & Sentry!
      const isMale = id === 'sentry';
      const isPhoenix = id === 'phoenix-force';
      const isStorm = id === 'storm';
      const isCarol = id === 'captain-marvel';
      const isGamora = id === 'gamora';
      const isSheHulk = id === 'she-hulk';
      const isWidow = id === 'black-widow';
      const lift = isPhoenix || isStorm ? Math.round(Math.sin(timeSec * 4.5) * 2) : 0;

      // Sculpted wavy/billowing silhouette back hair (unique per character!)
      const wideBoost = isPhoenix || isStorm ? 6 : isWidow ? 2 : 0;
      const bottomY = isWidow ? icy + 20 : isCarol ? icy + 22 : icy + 30;
      fillPixelPoly(
        ctx,
        [
          [-20 - wideBoost, icy - 18 + lift],
          [0, icy - 28 + lift],
          [20 + wideBoost, icy - 18 + lift],
          [28 + wideBoost, icy - 2 + lift],
          [30 + wideBoost, icy + 14 + lift],
          [22 + wideBoost, bottomY],
          [12, bottomY - 5],
          [-12, bottomY - 5],
          [-22 - wideBoost, bottomY],
          [-30 - wideBoost, icy + 14 + lift],
          [-28 - wideBoost, icy - 2 + lift],
        ],
        hairRamp,
      );

      // Gamora's signature vivid magenta hair tips!
      if (isGamora) {
        fillPixelPoly(
          ctx,
          [
            [18, icy + 12],
            [29, icy + 14],
            [23, bottomY],
            [14, bottomY - 4],
          ],
          makeRamp('#C026D3'),
          { outline: false, mirror: true },
        );
      }

      drawPixelHeadBase(
        ctx,
        icy + 2,
        isMale ? 21 : 19,
        21,
        skinRamp,
        isMale ? 'square' : 'sleek',
      );

      // Sweeping parted front bangs framing face cleanly!
      fillPixelPoly(
        ctx,
        [
          [-20, icy - 10],
          [-17, icy - 22],
          [0, icy - 25],
          [17, icy - 22],
          [20, icy - 10],
          [16, icy + 2],
          [12, icy - 10],
          [2, icy - 15],
          [-6, icy - 9],
          [-14, icy - 11],
          [-16, icy + 2],
        ],
        hairRamp,
        { outline: false },
      );

      if (isStorm) {
        // Storm's iconic golden X-Men forehead tiara headband!
        px(ctx, -19, icy - 14, 38, 5, '#FACC15');
        px(ctx, -19, icy - 9, 38, 1, INK);
        fillPixelPoly(
          ctx,
          [
            [-5, icy - 14],
            [5, icy - 14],
            [0, icy - 6],
          ],
          makeRamp('#FACC15'),
        );
      } else if (isGamora) {
        // Silver cybernetic cheek markings!
        symPx(ctx, 10, icy + 6, 5, 2, '#E2E8F0');
        symPx(ctx, 13, icy + 8, 3, 2, '#CBD5E1');
      } else if (isCarol) {
        // Captain Marvel golden binary glow sparks around hair!
        symPx(ctx, 22, icy - 20, 4, 4, '#FEF08A');
        symPx(ctx, 26, icy - 10, 3, 3, '#FFFFFF');
      } else if (isPhoenix) {
        // Fiery golden streaks shimmering in Jean Grey's hair!
        symPx(ctx, 20, icy - 10 + lift, 4, 14, '#FACC15');
        symPx(ctx, 24, icy - 4 + lift, 3, 10, '#FEF08A');
      }

      drawPixelEyes(ctx, {
        cy: icy - 2,
        spacing: 5,
        w: 7,
        h: isMale ? 4 : 5,
        irisColor: c.eyeColor,
        glow: isStorm || isPhoenix || isCarol || isMale,
        fierce: isGamora || isPhoenix || isMale,
        eyelashes: !isMale,
        browColor: isStorm ? '#E2E8F0' : isSheHulk ? '#064E3B' : isCarol || isMale ? '#B45309' : INK,
      });

      if (isMale) {
        drawPixelMouth(ctx, 'stern', icy + 12);
      } else {
        const lipCol = isWidow
          ? '#DC2626'
          : isGamora
            ? '#A21CAF'
            : isSheHulk
              ? '#15803D'
              : '#E11D48';
        drawPixelMouth(ctx, 'lip', icy + 12, lipCol);
      }
      return;
    }

    default: {
      drawPixelHeadBase(ctx, icy, 21, 21, skinRamp, 'heroic');
      drawPixelEyes(ctx, { cy: icy - 2, irisColor: c.eyeColor });
      drawPixelMouth(ctx, 'smirk', icy + 12);
    }
  }
}

function drawPixelAnatomicalSkull(
  ctx: CanvasRenderingContext2D,
  cy: number,
  boneColor: string,
  eyeGlowColor: string,
  compact = false,
): void {
  const icy = Math.round(cy);
  const hw = compact ? 17 : 21;
  const hh = compact ? 19 : 22;
  drawPixelHeadBase(ctx, icy, hw, hh, makeRamp(boneColor), 'skull');

  // Deep sunken obsidian eye sockets + piercing glowing pupils!
  pixelOval(ctx, -7, icy - 4, 5, 5, makeRamp('#070B14'), { outline: false });
  pixelOval(ctx, 7, icy - 4, 5, 5, makeRamp('#070B14'), { outline: false });
  symPx(ctx, 5, icy - 5, 4, 3, eyeGlowColor);
  symPx(ctx, 6, icy - 5, 2, 1, '#FFFFFF');

  // Dark inverted-heart nasal cavity!
  fillPixelPoly(
    ctx,
    [
      [0, icy + 1],
      [3, icy + 7],
      [-3, icy + 7],
    ],
    makeRamp('#070B14'),
    { outline: false, shade: false },
  );

  // Crisp exposed skeletal teeth grille!
  shadedPixelBox(ctx, -10, icy + 10, 20, 9, makeRamp('#F8FAFC'), { chamfer: false });
  px(ctx, -9, icy + 14, 18, 1, INK);
  for (const tx of [-6, -2, 2, 6]) {
    px(ctx, tx, icy + 10, 1, 9, INK);
  }
}
