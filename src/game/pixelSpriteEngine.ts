import type { AnimalPlayer } from '../types/game';
import {
  INK,
  drawPixelSteppedCurve,
  fillPixelPoly,
  makeRamp,
  pixelLine,
  pixelOval,
  px,
  shadedPixelBox,
  symPx,
} from './spriteArtPrimitives';
import {
  drawBackGear,
  drawChestEmblem,
  drawGoalieCatcherMitt,
  drawHandSpecialProp,
  drawHockeyStick,
  drawUnderSkateVehicle,
} from './spriteBackAndGear';
import { drawArmoredOrMaskedHead } from './spriteHeadsArmored';
import { drawGoalkeeperHead } from './spriteHeadsGoalkeepers';
import { drawOrganicOrHumanHead } from './spriteHeadsOrganic';

export type SpriteAction =
  | 'idle'
  | 'showcase'
  | 'skate'
  | 'shoot'
  | 'tackle'
  | 'celebrate'
  | 'look_at_user'
  | 'dive';

export interface SpriteRenderOptions {
  action?: SpriteAction;
  facing?: 1 | -1;
  abilityActive?: boolean;
  hasShield?: boolean;
  paralyzeShield?: boolean;
  frozen?: boolean;
  shocked?: boolean;
  webbed?: boolean;
  penalized?: boolean;
  /** When true, caches quantized animation frames in an offscreen LRU canvas atlas for 60fps mobile performance */
  useFastCache?: boolean;
}

interface CachedSpriteFrame {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
}

const SPRITE_FRAME_CACHE = new Map<string, CachedSpriteFrame>();
const SPRITE_CACHE_MAX = 180;

export function clearSpriteFrameCache(): void {
  SPRITE_FRAME_CACHE.clear();
}

const FEMALE_IDS = new Set([
  'black-widow',
  'wasp',
  'gamora',
  'storm',
  'she-hulk',
  'scarlet-witch',
  'captain-marvel',
  'phoenix-force',
  'hela',
  'invisible-woman',
]);

const METALLIC_SUIT_IDS = new Set([
  'iron-man',
  'war-machine',
  'iron-spider',
  'ultron',
  'silver-surfer',
  'colossus',
  'doctor-doom',
  'heimdall',
  'odin',
  'juggernaut',
  'rhino',
]);

// Characters whose custom chest/torso design already paints their own waist/belt/tunic
const CUSTOM_WAIST_IDS = new Set([
  'hulk',
  'abomination',
  'drax',
  'black-widow',
  'luke-cage',
  'deadpool',
  'wolverine',
  'cyclops',
  'sentry',
  'the-thing',
  'captain-marvel',
  'thanos',
  'doctor-doom',
  'spider-man',
  'miles-morales',
  'iron-spider',
  'iron-man',
  'war-machine',
  'venom',
  'carnage',
  'groot',
  'korg',
  'colossus',
  'silver-surfer',
]);

// Characters wearing a full enclosed suit/mask where the neck should match suitPrimary (not bare skin)
const SUITED_NECK_IDS = new Set([
  'spider-man',
  'miles-morales',
  'iron-spider',
  'black-panther',
  'deadpool',
  'venom',
  'carnage',
  'iron-man',
  'war-machine',
  'ant-man',
  'wasp',
  'ultron',
  'mysterio',
  'shocker',
  'rhino',
  'juggernaut',
  'vision',
  'doctor-doom',
  'moon-knight',
  'daredevil',
  'cyclops',
  'silver-surfer',
  'green-goblin',
  'vulture',
  'taskmaster',
  'crossbones',
  'captain-america',
  'black-widow',
  'captain-marvel',
  'invisible-woman',
  'phoenix-force',
  'magneto',
  'hela',
  'loki',
  'thor',
  'thor-stormbreaker',
  'heimdall',
  'odin',
  'galactus',
  'kang',
  'electro',
  'scarlet-witch',
  'doctor-strange',
  'wong',
  'the-watcher',
]);

// Characters with bare muscular arms matching their skin color
const BARE_ARM_IDS = new Set([
  'hulk',
  'she-hulk',
  'drax',
  'the-thing',
  'abomination',
  'colossus',
  'korg',
  'groot',
  'blob',
  'luke-cage',
  'hawkeye',
  'wolverine',
  'namor',
  'mbaku',
]);

/**
 * Direct 4K-Crisp 32-bit 2D HD Pixel-Art Marvel Hockey Sprite Engine (2x HD grid).
 * Draws pure integer-grid square pixel art with 100% mathematical symmetry, sculpted heroic
 * proportions, connected shoulder-anchored limbs, and unmistakable character silhouettes.
 */
export function drawAnimalHockeySprite(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cx: number,
  cy: number,
  pixelSize: number,
  timeSec: number,
  options: SpriteRenderOptions = {},
): void {
  const {
    action = 'idle',
    facing = 1,
    abilityActive = false,
    hasShield = false,
    paralyzeShield = false,
    frozen = false,
    shocked = false,
    webbed = false,
    penalized = false,
    useFastCache = false,
  } = options;

  // Fast offscreen frame-cache path for live 5v5 matches (turns ~150 draw calls/skater into 1 blit!)
  if (useFastCache && typeof document !== 'undefined') {
    const rawU = pixelSize * 0.195;
    const u = rawU >= 2 ? Math.round(rawU) : rawU;
    const flip = facing < 0 ? -1 : 1;

    // Quantize animation phase into crisp retro sprite frames
    let frameIdx = 0;
    let quantizedTime = 0;
    if (action === 'skate') {
      const cycle = 6;
      frameIdx = ((Math.floor((timeSec * 10.5 * cycle) / (Math.PI * 2)) % cycle) + cycle) % cycle;
      quantizedTime = (frameIdx / cycle) * ((Math.PI * 2) / 10.5);
    } else if (action === 'idle') {
      const cycle = 4;
      const spd = (player.animation.speed || 1) * 3.4;
      frameIdx = ((Math.floor(((timeSec * spd + player.number * 0.7) * cycle) / (Math.PI * 2)) % cycle) + cycle) % cycle;
      quantizedTime = ((frameIdx / cycle) * (Math.PI * 2) - player.number * 0.7) / spd;
    } else if (action === 'celebrate') {
      const cycle = 4;
      frameIdx = ((Math.floor((timeSec * 8.0 * cycle) / (Math.PI * 2)) % cycle) + cycle) % cycle;
      quantizedTime = (frameIdx / cycle) * ((Math.PI * 2) / 8.0);
    } else {
      frameIdx = 0;
      quantizedTime = 0;
    }

    const sizeKey = Math.round(pixelSize * 100);
    const cacheKey = `${player.id}|${action}|${frameIdx}|${sizeKey}`;
    let entry = SPRITE_FRAME_CACHE.get(cacheKey);
    if (!entry) {
      const oversample = 1.5;
      const localLeft = 124;
      const localRight = 136;
      const localTop = 122;
      const localBottom = 86;
      const worldW = (localLeft + localRight) * u;
      const worldH = (localTop + localBottom) * u;
      const off = document.createElement('canvas');
      off.width = Math.max(16, Math.ceil(worldW * oversample));
      off.height = Math.max(16, Math.ceil(worldH * oversample));
      const octx = off.getContext('2d');
      if (octx) {
        octx.imageSmoothingEnabled = false;
        octx.scale(oversample, oversample);
        drawAnimalHockeySprite(
          octx,
          player,
          localLeft * u,
          localTop * u,
          pixelSize,
          quantizedTime,
          {
            action,
            facing: 1,
            useFastCache: false,
          },
        );
        entry = {
          canvas: off,
          w: worldW,
          h: worldH,
          anchorX: localLeft * u,
          anchorY: localTop * u,
        };
        if (SPRITE_FRAME_CACHE.size >= SPRITE_CACHE_MAX) {
          const oldestKey = SPRITE_FRAME_CACHE.keys().next().value;
          if (oldestKey !== undefined) SPRITE_FRAME_CACHE.delete(oldestKey);
        }
        SPRITE_FRAME_CACHE.set(cacheKey, entry);
      }
    }

    if (entry) {
      ctx.save();
      ctx.translate(Math.round(cx), Math.round(cy));
      if (flip < 0) ctx.scale(-1, 1);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(entry.canvas, -entry.anchorX, -entry.anchorY, entry.w, entry.h);

      // Draw dynamic active status/ability VFX overlays only when active
      if (
        abilityActive ||
        hasShield ||
        paralyzeShield ||
        frozen ||
        shocked ||
        webbed ||
        penalized
      ) {
        ctx.scale(u, u);
        if (abilityActive) {
          drawHeroPixelAura(ctx, player, timeSec, 0, true);
        }
        drawPixelStatusAndActionVfx(ctx, {
          action,
          timeSec,
          hasShield,
          paralyzeShield,
          frozen,
          shocked,
          webbed,
          penalized,
          abilityColor: player.ability?.color ?? '#38BDF8',
        });
      }
      ctx.restore();
      return;
    }
  }

  const c = player.costume;
  const id = player.id;
  const bulky = Boolean(c.bulky);
  const isFemale = FEMALE_IDS.has(id);
  const isMetallic = METALLIC_SUIT_IDS.has(id);
  const isGk = player.isGoalkeeper;

  // 2x HD pixel density: exact half of legacy unit (0.195 vs 0.39) so rendered on-screen size
  // stays 100% identical across rink/cards/lineup while delivering 4x the pixel detail!
  const rawU = pixelSize * 0.195;
  const u = rawU >= 2 ? Math.round(rawU) : rawU;
  const flip = facing < 0 ? -1 : 1;

  // Crisp pixel-snapped kinematic animation offsets (2x HD units)
  const animPhase = timeSec * (player.animation.speed || 1) * 3.8 + player.number * 0.7;
  let bob = Math.round(Math.sin(animPhase) * 3.2);
  let stride = Math.round(Math.sin(animPhase * 0.5) * 1.4);
  let armSwing = Math.round(Math.sin(animPhase) * 3.6);
  let armRaise = 0;
  let stickSwing = Math.sin(animPhase * 0.95) * 0.14;
  let diveLean = 0;

  if (action === 'showcase') {
    // Expressive Brawl-Stars-style hero showcase cycle: heroic bounce, stick flourish & power flex!
    const cycle = (timeSec * 0.65 + player.number * 0.37) % 1;
    const flexPulse = cycle > 0.62 && cycle < 0.92 ? Math.sin(((cycle - 0.62) / 0.3) * Math.PI) : 0;
    bob = Math.round(Math.sin(animPhase * 1.15) * 3.5 - flexPulse * 7);
    stride = Math.round(Math.sin(animPhase * 0.65) * 3.2);
    armSwing = Math.round(Math.sin(animPhase * 1.15) * 4.5);
    armRaise = Math.round(flexPulse * 18);
    stickSwing = Math.sin(animPhase * 1.2) * 0.24 - flexPulse * 0.85;
  } else if (action === 'skate') {
    const sk = timeSec * 10.5;
    bob = Math.round(-Math.abs(Math.sin(sk)) * 4);
    stride = Math.round(Math.sin(sk) * 8);
    armSwing = Math.round(Math.sin(sk) * 6);
    stickSwing = 0.25 + Math.sin(sk) * 0.14;
  } else if (action === 'shoot') {
    const slapshot = Math.sin(timeSec * 9.5);
    bob = Math.round(-2 - Math.abs(slapshot) * 2);
    stride = 6;
    armSwing = Math.round(-8 + slapshot * 3);
    armRaise = 6;
    stickSwing = -0.65 + slapshot * 0.22;
  } else if (action === 'tackle') {
    bob = 2;
    stride = 8;
    armSwing = 6;
    stickSwing = 0.4;
  } else if (action === 'celebrate') {
    const hop = Math.abs(Math.sin(timeSec * 8.0));
    bob = Math.round(-hop * 12);
    armRaise = 24;
    stickSwing = -1.1;
  } else if (action === 'dive') {
    bob = 4;
    armRaise = 12;
    diveLean = 0.32;
    stickSwing = -0.45;
  } else if (action === 'look_at_user') {
    bob = Math.round(Math.sin(timeSec * 4.6) * 3.2);
    armSwing = Math.round(Math.sin(timeSec * 7.2) * 5.5);
    armRaise = Math.round(10 + Math.sin(timeSec * 7.2) * 6);
    stickSwing = -0.3 + Math.sin(timeSec * 6.5) * 0.22;
  }

  // Heroic 2x HD proportions (bulky widens torso & limbs cleanly WITHOUT distorting head!)
  const torsoW = isFemale ? 17 : bulky ? 26 : 21;
  const shoulderX = torsoW + 2;
  const hipX = bulky ? 12 : isFemale ? 8 : 10;
  const armThick = bulky ? 10 : isFemale ? 7 : 8;
  const headY = -44 + bob;
  const torsoTopY = -20 + bob;
  const torsoH = 38;

  const suitRamp = makeRamp(c.suitPrimary);
  const secRamp = makeRamp(c.suitSecondary);
  const pantsRamp = makeRamp(c.pantsColor);
  const bootRamp = makeRamp(getCharacterBootColor(player));
  const gloveRamp = makeRamp(getCharacterGloveColor(player));

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.scale(flip * u, u);
  ctx.imageSmoothingEnabled = false;

  // 1. Pixel-crisp Ice Floor Shadow
  ctx.fillStyle = 'rgba(8, 18, 38, 0.34)';
  const shadowW = bulky ? 34 : 28;
  ctx.fillRect(-shadowW, 56, shadowW * 2, 6);
  ctx.fillRect(-shadowW + 6, 54, (shadowW - 6) * 2, 10);

  // 2. Signature Hero Aura / Active Ability Super-Aura / Showcase Power Sparkles
  drawHeroPixelAura(ctx, player, timeSec, bob, abilityActive, action === 'showcase');

  // 3. Under-Skate Hover Vehicles (Silver Surfer board / Green Goblin glider)
  drawUnderSkateVehicle(ctx, player, timeSec, bob);

  if (diveLean !== 0) {
    ctx.save();
    ctx.rotate(diveLean);
  }

  // 4. Back Layer Gear (capes, collars, wings, Doc Ock arms, Iron Spider legs, shield, katanas, quiver, tail, minigun)
  drawBackGear(ctx, player, timeSec, bob, bulky);

  // 5. Back Arm (anchored directly from back shoulder joint!)
  const backShoulderX = -shoulderX;
  const backShoulderY = -16 + bob;
  const backHandX = backShoulderX - 8 - Math.round(armSwing * 0.5);
  const backHandY = backShoulderY + 22 - armRaise;

  const backArmRamp = getCharacterArmRamp(player, true, suitRamp);
  const backArmMetallic = Boolean(c.hasMetalArm) || isMetallic || id === 'thor' || id === 'thor-stormbreaker';

  drawPixelSteppedCurve(
    ctx,
    [
      [backShoulderX - 3, backShoulderY, armThick],
      [Math.round((backShoulderX + backHandX) * 0.5) - 3, Math.round((backShoulderY + backHandY) * 0.5), armThick],
      [backHandX - 3, backHandY - 3, armThick - 1],
    ],
    backArmRamp,
    { mirror: false, metallic: backArmMetallic },
  );

  // Shoulder pauldron seamlessly anchoring back arm to torso
  drawShoulderPauldron(ctx, player, backShoulderX, backShoulderY, true, secRamp, isMetallic);

  // Back arm signature sleeve/forearm accents (Spider-Man red gloves, Shocker gauntlets, Iron Man gold bicep, etc.)
  drawForearmAccent(ctx, player, backShoulderX, backShoulderY, backHandX, backHandY, true);

  // Back hand: Goalkeeper Catcher Mitt OR Hero Gloved Fist + Special Hand Prop
  if (isGk) {
    drawGoalieCatcherMitt(ctx, player, backHandX - 4, backHandY);
    drawHandSpecialProp(ctx, player, backHandX - 4, backHandY, false, timeSec);
  } else {
    shadedPixelBox(
      ctx,
      backHandX - 6,
      backHandY - 6,
      12,
      12,
      c.hasMetalArm ? makeRamp('#94A3B8') : gloveRamp,
      { metallic: Boolean(c.hasMetalArm) || isMetallic },
    );
    // Crisp knuckle line
    px(ctx, backHandX - 4, backHandY, 8, 1, INK);
    drawHandSpecialProp(ctx, player, backHandX, backHandY, false, timeSec);
  }

  // 6. Connected Sculpted Legs, Hockey Boots & Steel Skate Blades (or Pro Goalkeeper Leg Pads!)
  drawPixelLegsAndSkates(ctx, player, {
    hipX,
    stride,
    bob,
    bulky,
    isFemale,
    isGk,
    pantsRamp,
    bootRamp,
    suitRamp,
    secRamp,
    isMetallic,
  });

  // 7. Heroic Sculpted 32-bit 2D Pixel-Art Torso + Utility Belt + Bespoke Suit & Chest Emblem!
  drawSculptedTorso(ctx, player, {
    torsoW,
    torsoTopY,
    torsoH,
    bulky,
    isFemale,
    isMetallic,
    suitRamp,
    secRamp,
  });

  // Bespoke character suit plating & crisp chest emblem!
  drawChestEmblem(ctx, player, torsoTopY + 18, torsoW);

  // Connected pixel neck collar joining torso & head cleanly (ZERO floating heads!)
  const neckColor =
    id === 'iron-man'
      ? '#DC2626'
      : id === 'thanos'
        ? '#7E22CE'
        : SUITED_NECK_IDS.has(id)
          ? c.suitPrimary
          : c.skinColor;
  shadedPixelBox(ctx, -7, headY + 18, 14, 10, makeRamp(neckColor), {
    chamfer: false,
    metallic: isMetallic && SUITED_NECK_IDS.has(id),
  });

  // 8. Front Arm (anchored directly from front shoulder joint!) + Hockey Stick / Goalie Paddle
  const frontShoulderX = shoulderX;
  const frontShoulderY = -16 + bob;
  const frontHandX = frontShoulderX + 8 + Math.round(armSwing * 0.5);
  const frontHandY = frontShoulderY + 22 - armRaise;

  // Draw hockey stick behind front fist so grip wraps authentically around shaft!
  drawHockeyStick(ctx, player, frontHandX, frontHandY, stickSwing);

  const frontArmRamp = getCharacterArmRamp(player, false, suitRamp);
  const frontArmMetallic = isMetallic || id === 'thor' || id === 'thor-stormbreaker';

  drawPixelSteppedCurve(
    ctx,
    [
      [frontShoulderX - 3, frontShoulderY, armThick],
      [Math.round((frontShoulderX + frontHandX) * 0.5) - 3, Math.round((frontShoulderY + frontHandY) * 0.5), armThick],
      [frontHandX - 3, frontHandY - 3, armThick - 1],
    ],
    frontArmRamp,
    { mirror: false, metallic: frontArmMetallic },
  );

  // Front shoulder pauldron
  drawShoulderPauldron(ctx, player, frontShoulderX, frontShoulderY, false, secRamp, isMetallic);

  // Front arm signature sleeve/forearm accents
  drawForearmAccent(ctx, player, frontShoulderX, frontShoulderY, frontHandX, frontHandY, false);

  // Front hand: Pro Goalkeeper Blocker Pad OR Gloved Fist
  if (isGk) {
    shadedPixelBox(ctx, frontHandX - 8, frontHandY - 10, 17, 20, secRamp, { metallic: isMetallic });
    px(ctx, frontHandX - 5, frontHandY - 6, 11, 4, c.suitPrimary);
    px(ctx, frontHandX - 5, frontHandY + 3, 11, 4, c.suitPrimary);
    px(ctx, frontHandX - 5, frontHandY - 1, 11, 2, c.suitAccent || '#FACC15');
  } else {
    shadedPixelBox(ctx, frontHandX - 6, frontHandY - 6, 12, 12, gloveRamp, {
      metallic: isMetallic,
    });
    px(ctx, frontHandX - 4, frontHandY, 8, 1, INK);
  }

  // 9. Handcrafted Unmistakable 32-bit 2D HD Pixel-Art Marvel Head Portrait!
  const handledGk = drawGoalkeeperHead(ctx, player, headY, timeSec);
  if (!handledGk) {
    const handledArmored = drawArmoredOrMaskedHead(ctx, player, headY, timeSec);
    if (!handledArmored) {
      drawOrganicOrHumanHead(ctx, player, headY, timeSec);
    }
  }

  if (diveLean !== 0) {
    ctx.restore();
  }

  // 10. Crisp Match Action & Status VFX Overlays
  drawPixelStatusAndActionVfx(ctx, {
    action,
    timeSec,
    hasShield,
    paralyzeShield,
    frozen,
    shocked,
    webbed,
    penalized,
    abilityColor: player.ability?.color || c.auraColor || '#38BDF8',
  });

  ctx.restore();
}

function getCharacterArmRamp(
  player: AnimalPlayer,
  isBackArm: boolean,
  suitRamp: ReturnType<typeof makeRamp>,
): ReturnType<typeof makeRamp> {
  const id = player.id;
  const c = player.costume;
  if (isBackArm && c.hasMetalArm) return makeRamp('#CBD5E1');
  if (BARE_ARM_IDS.has(id)) return makeRamp(c.skinColor);
  if (id === 'iron-man') return makeRamp('#FACC15'); // Classic golden Iron Man bicep armor!
  if (id === 'thor' || id === 'thor-stormbreaker') return makeRamp('#94A3B8'); // Asgardian chainmail arms!
  if (id === 'spider-man') return makeRamp('#1D4ED8');
  if (id === 'green-goblin') return makeRamp('#22C55E');
  if (id === 'doctor-doom') return makeRamp('#94A3B8');
  if (id === 'thanos') return makeRamp('#7E22CE'); // Purple Titan muscular arms
  return suitRamp;
}

function getCharacterGloveColor(player: AnimalPlayer): string {
  const id = player.id;
  const c = player.costume;
  if (id === 'hulk' || id === 'abomination' || id === 'the-thing' || id === 'korg' || id === 'groot' || id === 'drax' || id === 'luke-cage' || id === 'blob') {
    return c.skinColor;
  }
  if (id === 'spider-man' || id === 'captain-america' || id === 'iron-man' || id === 'scarlet-witch') {
    return '#DC2626';
  }
  if (id === 'vision' || id === 'iron-fist' || id === 'cyclops' || id === 'shocker') {
    return '#FACC15';
  }
  if (id === 'green-goblin' || id === 'magneto') return '#7E22CE';
  if (id === 'wolverine') return '#1D4ED8';
  if (id === 'doctor-doom') return '#94A3B8';
  return c.suitSecondary || c.suitPrimary;
}

function getCharacterBootColor(player: AnimalPlayer): string {
  const id = player.id;
  const c = player.costume;
  if (id === 'hulk' || id === 'abomination' || id === 'the-thing' || id === 'korg' || id === 'groot') {
    return c.skinColor;
  }
  if (id === 'spider-man' || id === 'captain-america' || id === 'iron-man' || id === 'captain-marvel') {
    return '#DC2626';
  }
  if (id === 'vision' || id === 'cyclops' || id === 'sentry' || id === 'thanos' || id === 'odin' || id === 'heimdall') {
    return '#FACC15';
  }
  if (id === 'wolverine') return '#1D4ED8';
  if (id === 'green-goblin') return '#7E22CE';
  return c.suitSecondary || '#1E293B';
}

function drawShoulderPauldron(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  sx: number,
  sy: number,
  isBackArm: boolean,
  secRamp: ReturnType<typeof makeRamp>,
  isMetallic: boolean,
): void {
  const id = player.id;
  const c = player.costume;

  if (id === 'hulk' || id === 'abomination' || id === 'drax' || id === 'the-thing' || id === 'blob' || id === 'korg' || id === 'groot') {
    // Organic sculpted deltoid muscle/rock cap instead of an armor pad
    pixelOval(ctx, sx, sy + 1, 7, 7, makeRamp(c.skinColor));
    return;
  }

  if (isBackArm && c.hasMetalArm) {
    // Winter Soldier's iconic chrome bionic shoulder with vivid crimson star!
    shadedPixelBox(ctx, sx - 6, sy - 4, 12, 12, makeRamp('#CBD5E1'), { metallic: true });
    px(ctx, sx - 2, sy, 4, 4, '#EF4444');
    px(ctx, sx - 3, sy + 1, 6, 2, '#EF4444');
    px(ctx, sx - 1, sy - 1, 2, 6, '#EF4444');
    return;
  }

  if (id === 'wolverine') {
    // Wolverine's iconic flared blue comic-book shoulder fins!
    const dir = isBackArm ? -1 : 1;
    fillPixelPoly(
      ctx,
      [
        [sx - dir * 2, sy - 6],
        [sx + dir * 10, sy - 8],
        [sx + dir * 8, sy + 5],
        [sx - dir * 3, sy + 4],
      ],
      makeRamp('#1D4ED8'),
    );
    return;
  }

  if (id === 'thanos' || id === 'odin' || id === 'heimdall' || id === 'thor' || id === 'thor-stormbreaker') {
    // Monumental sculpted Asgardian / Titan golden-armored shoulder pauldrons!
    const pauldronColor = id === 'thor' || id === 'thor-stormbreaker' ? '#94A3B8' : '#FACC15';
    shadedPixelBox(ctx, sx - 7, sy - 5, 14, 12, makeRamp(pauldronColor), { metallic: true });
    px(ctx, sx - 5, sy + 5, 10, 2, INK);
    return;
  }

  if (id === 'spider-man') {
    shadedPixelBox(ctx, sx - 5, sy - 4, 10, 10, makeRamp('#DC2626'));
    px(ctx, sx - 4, sy, 8, 1, INK);
    return;
  }

  if (id === 'iron-man') {
    shadedPixelBox(ctx, sx - 6, sy - 5, 12, 11, makeRamp('#DC2626'), { metallic: true });
    px(ctx, sx - 4, sy + 4, 8, 2, '#FACC15');
    return;
  }

  if (id === 'juggernaut') {
    shadedPixelBox(ctx, sx - 7, sy - 5, 14, 13, makeRamp('#92400E'), { metallic: true });
    px(ctx, sx - 5, sy + 1, 10, 3, '#D97706');
    return;
  }

  const padRamp = id === 'black-widow' || id === 'punisher' || id === 'venom' ? makeRamp(c.suitPrimary) : secRamp;
  shadedPixelBox(ctx, sx - 5, sy - 4, 10, 10, padRamp, { metallic: isMetallic });
}

function drawForearmAccent(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  isBackArm: boolean,
): void {
  const id = player.id;
  const mx = Math.round((sx + hx) * 0.5);
  const my = Math.round((sy + hy) * 0.5);

  if (id === 'black-widow') {
    // Iconic golden Widow's Bite electro-stinger wrist gauntlets!
    shadedPixelBox(ctx, hx - 5, hy - 10, 10, 5, makeRamp('#FACC15'), { metallic: true, chamfer: false });
    px(ctx, hx - 3, hy - 8, 2, 2, '#38BDF8');
    px(ctx, hx + 1, hy - 8, 2, 2, '#38BDF8');
  } else if (id === 'shocker') {
    // Chunky metallic Vibro-Shock gauntlets!
    shadedPixelBox(ctx, hx - 6, hy - 11, 12, 8, makeRamp('#94A3B8'), { metallic: true });
    px(ctx, hx - 4, hy - 9, 8, 2, '#FACC15');
  } else if (id === 'iron-man') {
    // Crimson armored forearm gauntlets over gold bicep
    shadedPixelBox(ctx, mx - 4, my, 9, 10, makeRamp('#DC2626'), { metallic: true, chamfer: false });
  } else if (id === 'captain-america') {
    // Flared red cuffed gauntlets
    shadedPixelBox(ctx, hx - 5, hy - 10, 10, 5, makeRamp('#DC2626'), { chamfer: false });
  } else if (id === 'spider-man') {
    // Red webbed forearm cuff
    shadedPixelBox(ctx, hx - 4, hy - 10, 9, 6, makeRamp('#DC2626'), { chamfer: false });
    px(ctx, hx - 3, hy - 7, 7, 1, INK);
  } else if (id === 'colossus') {
    // Iconic horizontal organic-steel armor rib bands on arms!
    for (let dy = -4; dy <= 8; dy += 4) {
      px(ctx, mx - 4, my + dy, 8, 1, INK);
    }
  } else if (id === 'drax') {
    // Vivid crimson tribal tattoos on Drax's arms!
    px(ctx, mx - 3, my - 3, 6, 2, '#DC2626');
    px(ctx, mx - 2, my + 2, 5, 2, '#DC2626');
  } else if (id === 'winter-soldier' && isBackArm) {
    // Segmented silver cybernetic plates along Bucky's bionic arm
    px(ctx, mx - 4, my - 2, 8, 1, INK);
    px(ctx, mx - 4, my + 3, 8, 1, INK);
  } else if (id === 'doctor-strange' || id === 'wong') {
    // Golden mystic sash wrappings at cuffs
    px(ctx, hx - 4, hy - 9, 8, 3, '#F59E0B');
  }
}

function drawSculptedTorso(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cfg: {
    torsoW: number;
    torsoTopY: number;
    torsoH: number;
    bulky: boolean;
    isFemale: boolean;
    isMetallic: boolean;
    suitRamp: ReturnType<typeof makeRamp>;
    secRamp: ReturnType<typeof makeRamp>;
  },
): void {
  const { torsoW, torsoTopY, torsoH, bulky, isFemale, isMetallic, suitRamp, secRamp } = cfg;
  const id = player.id;
  const c = player.costume;

  const waistW = isFemale
    ? torsoW - 4
    : bulky
      ? torsoW - 3
      : torsoW - 4;

  // Sculpted 32-bit heroic V-taper torso polygon (far more dynamic than a plain rectangle!)
  const torsoPts: Array<[number, number]> = bulky
    ? [
        [-torsoW + 3, torsoTopY],
        [torsoW - 3, torsoTopY],
        [torsoW + 2, torsoTopY + 10],
        [waistW + 2, torsoTopY + torsoH],
        [-waistW - 2, torsoTopY + torsoH],
        [-torsoW - 2, torsoTopY + 10],
      ]
    : isFemale
      ? [
          [-torsoW + 2, torsoTopY],
          [torsoW - 2, torsoTopY],
          [torsoW, torsoTopY + 10],
          [waistW, torsoTopY + 24],
          [torsoW - 2, torsoTopY + torsoH],
          [-torsoW + 2, torsoTopY + torsoH],
          [-waistW, torsoTopY + 24],
          [-torsoW, torsoTopY + 10],
        ]
      : [
          [-torsoW + 2, torsoTopY],
          [torsoW - 2, torsoTopY],
          [torsoW + 1, torsoTopY + 9],
          [waistW, torsoTopY + torsoH],
          [-waistW, torsoTopY + torsoH],
          [-torsoW - 1, torsoTopY + 9],
        ];

  fillPixelPoly(ctx, torsoPts, suitRamp, { outline: true, shade: true, metallic: isMetallic });

  // Subtle heroic pec / ribcage shading for muscular readability
  if (!isFemale) {
    symPx(ctx, 2, torsoTopY + 14, Math.max(6, torsoW - 9), 1, suitRamp.dark);
  }

  // Standard tactical utility belt & metallic buckle (for heroes without custom waist details)
  if (!CUSTOM_WAIST_IDS.has(id)) {
    const beltW = waistW + 1;
    shadedPixelBox(ctx, -beltW, torsoTopY + torsoH - 7, beltW * 2, 7, secRamp, {
      chamfer: false,
      metallic: isMetallic,
    });
    // Crisp golden/accent belt buckle
    px(ctx, -5, torsoTopY + torsoH - 7, 10, 7, INK);
    px(ctx, -4, torsoTopY + torsoH - 6, 8, 5, c.suitAccent || '#FACC15');
    px(ctx, -2, torsoTopY + torsoH - 5, 4, 2, '#FFFFFF');
  }

  // Hulk / Abomination / She-Hulk iconic torn purple/dark trunks waistline
  if (id === 'hulk' || id === 'abomination') {
    const shortCol = id === 'hulk' ? '#7E22CE' : '#365314';
    shadedPixelBox(ctx, -waistW - 2, torsoTopY + torsoH - 8, (waistW + 2) * 2, 10, makeRamp(shortCol), {
      chamfer: false,
    });
    // Jagged torn bottom hem!
    for (let tx = -waistW; tx < waistW; tx += 6) {
      px(ctx, tx, torsoTopY + torsoH + 1, 3, 3, shortCol);
      px(ctx, tx, torsoTopY + torsoH + 4, 3, 1, INK);
    }
  }
}

function drawPixelLegsAndSkates(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cfg: {
    hipX: number;
    stride: number;
    bob: number;
    bulky: boolean;
    isFemale: boolean;
    isGk: boolean;
    pantsRamp: ReturnType<typeof makeRamp>;
    bootRamp: ReturnType<typeof makeRamp>;
    suitRamp: ReturnType<typeof makeRamp>;
    secRamp: ReturnType<typeof makeRamp>;
    isMetallic: boolean;
  },
): void {
  const {
    hipX,
    stride,
    bob,
    bulky,
    isFemale,
    isGk,
    pantsRamp,
    bootRamp,
    suitRamp,
    secRamp,
    isMetallic,
  } = cfg;
  const id = player.id;
  const c = player.costume;

  const legs = [
    { x0: -hipX, x1: -hipX - stride, y0: 16 + bob, y1: 44 },
    { x0: hipX, x1: hipX + stride, y0: 16 + bob, y1: 44 },
  ];

  const legW = bulky ? 12 : isFemale ? 8 : 9;
  const thighRamp = id === 'iron-man' ? makeRamp('#FACC15') : pantsRamp;

  for (const leg of legs) {
    // Crisp stepped pixel leg
    drawPixelSteppedCurve(
      ctx,
      [
        [leg.x0 - Math.floor(legW / 2), leg.y0, legW],
        [leg.x1 - Math.floor(legW / 2), leg.y1 - 6, legW],
      ],
      thighRamp,
      { mirror: false, metallic: isMetallic },
    );

    // Character-specific knee / shin details (Iron Man red greaves, Wolverine blue boots, Colossus steel bands)
    if (id === 'iron-man') {
      shadedPixelBox(ctx, leg.x1 - 5, leg.y1 - 15, 11, 14, makeRamp('#DC2626'), {
        metallic: true,
        chamfer: false,
      });
    } else if (id === 'captain-america' || id === 'spider-man' || id === 'wolverine') {
      const cuffCol = id === 'wolverine' ? '#1D4ED8' : '#DC2626';
      shadedPixelBox(ctx, leg.x1 - 5, leg.y1 - 13, 11, 12, makeRamp(cuffCol), { chamfer: false });
      if (id === 'captain-america') {
        px(ctx, leg.x1 - 6, leg.y1 - 14, 13, 3, '#DC2626');
        px(ctx, leg.x1 - 6, leg.y1 - 15, 13, 1, INK);
      }
    } else if (id === 'colossus') {
      for (let dy = 20; dy <= 38; dy += 5) {
        px(ctx, leg.x1 - 5, dy, 10, 1, INK);
      }
    }

    if (isGk) {
      // Wide authentic 32-bit Pro Hockey Goalkeeper Leg Pads with knee rolls & stripes!
      const px0 = leg.x1 - 9;
      const py0 = leg.y1 - 22;
      shadedPixelBox(ctx, px0, py0, 18, 27, secRamp, { metallic: isMetallic });
      px(ctx, px0 + 2, py0 + 7, 14, 10, suitRamp.base);
      px(ctx, px0 + 2, py0 + 6, 14, 2, INK);
      px(ctx, px0 + 2, py0 + 18, 14, 2, INK);
      px(ctx, px0 + 4, py0 + 10, 10, 3, c.suitAccent || '#FACC15');
    }

    // Sculpted Hockey Boot + Gleaming Steel Skate Chassis & Blade
    const bx = leg.x1;
    const by = leg.y1;
    shadedPixelBox(ctx, bx - 8, by - 2, 20, 10, bootRamp, { metallic: isMetallic });
    // White hockey laces on toe box
    if (id !== 'hulk' && id !== 'abomination' && id !== 'the-thing') {
      px(ctx, bx + 2, by, 5, 1, '#F8FAFC');
      px(ctx, bx + 3, by + 2, 5, 1, '#F8FAFC');
    }
    // Skate holder risers
    px(ctx, bx - 6, by + 8, 4, 4, '#94A3B8');
    px(ctx, bx + 6, by + 8, 4, 4, '#94A3B8');
    // Razor-sharp gleaming steel ice blade!
    px(ctx, bx - 10, by + 12, 26, 4, INK);
    px(ctx, bx - 8, by + 13, 22, 2, '#E2E8F0');
    px(ctx, bx + 11, by + 11, 4, 3, '#FFFFFF');
  }
}

function drawHeroPixelAura(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  timeSec: number,
  bob: number,
  abilityActive: boolean,
  isShowcase = false,
): void {
  const style = player.costume.auraStyle;
  const col =
    player.costume.auraColor ||
    player.ability?.color ||
    player.costume.suitAccent ||
    '#38BDF8';
  if ((!style || style === 'none') && !abilityActive && !isShowcase) return;

  ctx.save();
  const pulse = Math.round(Math.sin(timeSec * (abilityActive ? 7.2 : 3.6)) * 4);
  // Crisp stepped pixel-art energy aura behind character
  const r = (abilityActive ? 56 : isShowcase ? 46 : 42) + pulse;
  ctx.fillStyle = `${col}${abilityActive ? '38' : isShowcase ? '22' : '1C'}`;
  ctx.fillRect(-r, -14 - r + bob, r * 2, r * 2);
  ctx.fillRect(-r + 8, -22 - r + bob, (r - 8) * 2, (r + 8) * 2);

  // Orbiting razor-sharp pixel energy sparks + rising energy flecks!
  const count = abilityActive ? 8 : isShowcase ? 6 : 5;
  for (let i = 0; i < count; i++) {
    const a = timeSec * (abilityActive ? 5.2 : 3.0) + (i * Math.PI * 2) / count;
    const radX = abilityActive ? 48 : isShowcase ? 42 : 38;
    const radY = abilityActive ? 44 : isShowcase ? 36 : 34;
    const ox = Math.round(Math.cos(a) * radX);
    const oy = Math.round(-12 + Math.sin(a) * radY + bob);
    px(ctx, ox - 2, oy - 2, 4, 4, col);
    if (abilityActive || (isShowcase && i % 2 === 0)) {
      px(ctx, ox - 1, oy - 1, 2, 2, '#FFFFFF');
    }
  }

  // Rising vertical energy embers during showcase or active ability
  if (abilityActive || isShowcase) {
    const embers = abilityActive ? 5 : 3;
    for (let j = 0; j < embers; j++) {
      const prog = (timeSec * 0.9 + j * (1 / embers) + player.number * 0.13) % 1;
      const ex = Math.round(Math.sin(j * 2.4 + timeSec * 2.5) * 32);
      const ey = Math.round(46 - prog * 116);
      const sz = prog < 0.7 ? 3 : 2;
      px(ctx, ex, ey, sz, sz, j % 2 === 0 ? col : '#FFFFFF');
    }
  }
  ctx.restore();
}

function drawPixelStatusAndActionVfx(
  ctx: CanvasRenderingContext2D,
  vfx: {
    action: SpriteAction;
    timeSec: number;
    hasShield: boolean;
    paralyzeShield: boolean;
    frozen: boolean;
    shocked: boolean;
    webbed: boolean;
    penalized: boolean;
    abilityColor: string;
  },
): void {
  const {
    action,
    timeSec,
    hasShield,
    paralyzeShield,
    frozen,
    shocked,
    webbed,
    penalized,
    abilityColor,
  } = vfx;

  if (action === 'shoot') {
    px(ctx, 44, -12, 6, 28, abilityColor);
    px(ctx, 50, -4, 6, 24, '#FFFFFF');
    px(ctx, 40, 16, 10, 6, abilityColor);
  }

  if (hasShield || paralyzeShield) {
    const col = paralyzeShield ? '#22C55E' : '#38BDF8';
    const r = 52 + (Math.sin(timeSec * 6) > 0 ? 2 : 0);
    px(ctx, -r, -8 - r, r * 2, 4, col);
    px(ctx, -r, -8 + r, r * 2, 4, col);
    px(ctx, -r, -8 - r, 4, r * 2 + 4, col);
    px(ctx, r - 4, -8 - r, 4, r * 2 + 4, col);
  }

  if (shocked) {
    const j = Math.round(Math.sin(timeSec * 18) * 4);
    pixelLine(ctx, -34, -40 + j, -24, -22 + j, '#FDE047', 3);
    pixelLine(ctx, -24, -22 + j, -30, -8 + j, '#FFFFFF', 2);
    pixelLine(ctx, 32, -26 - j, 22, -10 - j, '#FDE047', 3);
    pixelLine(ctx, 22, -10 - j, 30, 4 - j, '#FFFFFF', 2);
  }

  if (webbed) {
    pixelLine(ctx, -30, -30, 30, 30, '#F8FAFC', 2);
    pixelLine(ctx, -30, 30, 30, -30, '#F8FAFC', 2);
    px(ctx, -32, -1, 64, 3, '#F8FAFC');
    px(ctx, -1, -32, 3, 64, '#F8FAFC');
  }

  if (frozen) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.fillRect(-36, -68, 72, 120);
    px(ctx, -36, -68, 72, 4, '#E0F2FE');
    px(ctx, -36, 48, 72, 4, '#E0F2FE');
    px(ctx, -36, -68, 4, 120, '#E0F2FE');
    px(ctx, 32, -68, 4, 120, '#E0F2FE');
  }

  if (penalized) {
    shadedPixelBox(ctx, -12, -96, 24, 28, makeRamp('#EF4444'));
  }
}
