import type { AnimalPlayer } from '../types/game';
import {
  INK,
  celCapsule,
  celShape,
  makeRamp,
  roundRectPath,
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

const PIXEL_GRID_W = 88;
const PIXEL_GRID_H = 92;
const PIXEL_ORIGIN_X = 44;
const PIXEL_ORIGIN_Y = 56;

let pixelBufferCanvas: HTMLCanvasElement | null = null;
let pixelBufferCtx: CanvasRenderingContext2D | null = null;

function getPixelArtBuffer(): {
  canvas: HTMLCanvasElement;
  pctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  if (!pixelBufferCanvas) {
    pixelBufferCanvas = document.createElement('canvas');
    pixelBufferCanvas.width = PIXEL_GRID_W;
    pixelBufferCanvas.height = PIXEL_GRID_H;
    pixelBufferCtx = pixelBufferCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!pixelBufferCtx) return null;
  return { canvas: pixelBufferCanvas, pctx: pixelBufferCtx };
}

/**
 * Snaps antialiased canvas edges to razor-sharp opaque 2D pixel art and quantizes tones
 * into crisp 16-bit/32-bit retro pixel ramps while keeping 100% symmetrical non-deformed geometry.
 */
function quantizeToCrispPixelArt(pctx: CanvasRenderingContext2D): void {
  const img = pctx.getImageData(0, 0, PIXEL_GRID_W, PIXEL_GRID_H);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 118) {
      d[i + 3] = 0;
      continue;
    }
    // Crisp opaque retro pixel + subtle 16-bit color step quantization
    d[i] = Math.min(255, Math.round(d[i] / 12) * 12);
    d[i + 1] = Math.min(255, Math.round(d[i + 1] / 12) * 12);
    d[i + 2] = Math.min(255, Math.round(d[i + 2] / 12) * 12);
    d[i + 3] = 255;
  }
  pctx.putImageData(img, 0, 0);
}

/**
 * Crisp 2D Retro Pixel-Art Marvel Hockey Sprite Renderer.
 * Combines 100% symmetrical, non-deformed heroic geometry with an authentic 88x92 pixel-art rasterizer.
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
  } = options;

  const c = player.costume;
  const id = player.id;
  const bulky = Boolean(c.bulky);
  const isFemale = FEMALE_IDS.has(id);
  const isMetallic = METALLIC_SUIT_IDS.has(id);
  const isGk = player.isGoalkeeper;

  // Logical coordinate scale (identical footprint to legacy u = pixelSize * 0.39)
  const u = pixelSize * 0.39;
  const flip = facing < 0 ? -1 : 1;

  // Smooth kinematic animation curves (connected pivots, zero floating limbs!)
  const animPhase = timeSec * (player.animation.speed || 1) * 3.4 + player.number * 0.7;
  let bob = Math.sin(animPhase) * 1.15;
  let stride = 0;
  let bodyTilt = 0;
  let backArmAngle = 0.22 + Math.sin(animPhase) * 0.08;
  let frontArmAngle = -0.18 - Math.sin(animPhase) * 0.08;
  let stickSwing = 0.14 + Math.sin(animPhase * 0.9) * 0.06;
  let squashX = 1;
  let squashY = 1;

  if (action === 'skate') {
    const sk = timeSec * 10.5;
    bob = Math.abs(Math.sin(sk)) * -1.8;
    stride = Math.sin(sk) * 4.5;
    bodyTilt = 0.09;
    backArmAngle = 0.32 + Math.sin(sk) * 0.25;
    frontArmAngle = -0.25 - Math.sin(sk) * 0.18;
    stickSwing = 0.24 + Math.sin(sk) * 0.12;
  } else if (action === 'shoot') {
    bob = -1.2;
    stride = 3.2;
    bodyTilt = 0.14;
    backArmAngle = 0.65;
    frontArmAngle = -0.62;
    stickSwing = -0.68;
    squashX = 1.05;
    squashY = 0.96;
  } else if (action === 'tackle') {
    bob = 1.4;
    stride = 4.0;
    bodyTilt = 0.22;
    backArmAngle = 0.72;
    frontArmAngle = -0.32;
    stickSwing = 0.4;
    squashX = 1.08;
    squashY = 0.93;
  } else if (action === 'celebrate') {
    const hop = Math.abs(Math.sin(timeSec * 8.0));
    bob = -hop * 6.0;
    backArmAngle = -1.45 - Math.sin(timeSec * 9.0) * 0.22;
    frontArmAngle = -1.55 + Math.sin(timeSec * 9.0) * 0.22;
    stickSwing = -1.2;
    squashX = 1 - hop * 0.05;
    squashY = 1 + hop * 0.05;
  } else if (action === 'dive') {
    bob = 1.5;
    bodyTilt = 0.42;
    backArmAngle = -1.2;
    frontArmAngle = -0.75;
    stickSwing = -0.45;
    squashX = 1.1;
    squashY = 0.9;
  } else if (action === 'look_at_user') {
    bob = Math.sin(timeSec * 3.8) * 1.1;
    backArmAngle = -0.25 + Math.sin(timeSec * 5.2) * 0.15;
    frontArmAngle = -0.15;
    stickSwing = 0.1;
  }

  // Heroic anatomical dimensions (Notice: bulky widens torso & legs cleanly WITHOUT distorting the head!)
  const torsoTopW = isFemale ? 9.4 : bulky ? 13.8 : 11.2;
  const torsoBotW = isFemale ? 7.2 : bulky ? 11.4 : 8.8;
  const shoulderX = torsoTopW + 1.4;
  const hipX = bulky ? 6.2 : isFemale ? 4.4 : 5.0;
  const legRadius = bulky ? 3.5 : isFemale ? 2.6 : 3.0;
  const armRadius = bulky ? 3.3 : isFemale ? 2.3 : 2.75;
  const headY = -22.5 + bob * 0.85;

  const suitRamp = makeRamp(c.suitPrimary);
  const secRamp = makeRamp(c.suitSecondary);
  const pantsRamp = makeRamp(c.pantsColor);
  const bootRamp = makeRamp(c.suitSecondary || '#1E293B');

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip * u * squashX, u * squashY);
  ctx.imageSmoothingEnabled = false;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Ice Floor Contact Shadow (soft translucent shadow under skates)
  ctx.save();
  ctx.fillStyle = 'rgba(8, 18, 38, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 29.5, bulky ? 18 : 14.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Subtle Character Signature Aura / Active Ability Super-Aura
  drawHeroAura(ctx, player, timeSec, bob, abilityActive);

  // Route the character body, gear, stick & head through our crisp 88x92 2D Pixel-Art buffer!
  const pixBuf = getPixelArtBuffer();
  const sctx = pixBuf ? pixBuf.pctx : ctx;
  if (pixBuf) {
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, PIXEL_GRID_W, PIXEL_GRID_H);
    sctx.save();
    sctx.translate(PIXEL_ORIGIN_X, PIXEL_ORIGIN_Y);
    sctx.lineJoin = 'round';
    sctx.lineCap = 'round';
  }

  // 3. Under-Skate Hover Vehicles (Silver Surfer board / Green Goblin glider)
  drawUnderSkateVehicle(sctx, player, timeSec, bob);

  // Apply gentle dynamic action lean from hips/center
  sctx.save();
  sctx.rotate(bodyTilt);

  // 4. Back Layer Gear (capes, collars, wings, Doc Ock arms, Iron Spider legs, shield, katanas, tail, quiver, cannon)
  drawBackGear(sctx, player, timeSec, bob, bulky);

  // 5. Back Arm (Pivoted cleanly from back shoulder joint!)
  const backShoulderX = -shoulderX;
  const backShoulderY = -7.2 + bob;
  const backArmLen = bulky ? 12.2 : 11.0;
  const backHandX = backShoulderX - Math.sin(backArmAngle) * backArmLen - 2.2;
  const backHandY = backShoulderY + Math.cos(backArmAngle) * backArmLen;

  // Bucky's iconic gleaming chrome-silver bionic arm with crimson star!
  const backArmRamp = c.hasMetalArm
    ? makeRamp('#CBD5E1')
    : id === 'hulk' || id === 'drax' || id === 'the-thing' || id === 'abomination' || id === 'colossus'
      ? makeRamp(c.skinColor)
      : suitRamp;

  celCapsule(
    sctx,
    backShoulderX,
    backShoulderY,
    backHandX,
    backHandY,
    armRadius,
    backArmRamp,
    1.85,
    Boolean(c.hasMetalArm) || isMetallic,
  );
  // Rounded shoulder pauldron seamlessly anchoring arm to torso
  celShape(
    sctx,
    () => {
      sctx.beginPath();
      sctx.arc(backShoulderX + 0.6, backShoulderY, armRadius + 1.15, 0, Math.PI * 2);
    },
    c.hasMetalArm ? makeRamp('#94A3B8') : secRamp,
    { lineWidth: 1.7, metallic: Boolean(c.hasMetalArm) || isMetallic },
  );
  if (c.hasMetalArm) {
    // Crisp crimson Winter Soldier star on metal shoulder!
    sctx.fillStyle = '#EF4444';
    sctx.beginPath();
    sctx.arc(backShoulderX + 0.6, backShoulderY, 1.5, 0, Math.PI * 2);
    sctx.fill();
  }

  // Back hand: Goalkeeper Catcher Mitt OR Hero Gloved Fist + Special Hand Prop
  if (isGk) {
    drawGoalieCatcherMitt(sctx, player, backHandX - 1.5, backHandY);
    drawHandSpecialProp(sctx, player, backHandX - 1.5, backHandY, false, timeSec);
  } else {
    celShape(
      sctx,
      () => {
        sctx.beginPath();
        sctx.arc(backHandX, backHandY, armRadius + 0.6, 0, Math.PI * 2);
      },
      c.hasMetalArm ? makeRamp('#94A3B8') : secRamp,
      { lineWidth: 1.7, metallic: Boolean(c.hasMetalArm) || isMetallic },
    );
    drawHandSpecialProp(sctx, player, backHandX, backHandY, false, timeSec);
  }

  // 6. Connected Legs, Hockey Boots & Steel Skate Blades (or Pro Goalkeeper Leg Pads!)
  drawLegsAndSkates(sctx, player, {
    hipX,
    legRadius,
    stride,
    bob,
    bulky,
    isGk,
    pantsRamp,
    bootRamp,
    suitRamp,
    secRamp,
    isMetallic,
  });

  // 7. Heroic Sculpted Torso + Collar + Utility Belt + Chest Emblem
  const torsoTopY = -10.5 + bob;
  const torsoBotY = 10.2 + bob;
  const torsoCenterY = (torsoTopY + torsoBotY) * 0.5;

  celShape(
    sctx,
    () => {
      sctx.beginPath();
      sctx.moveTo(-torsoTopW, torsoTopY + 1.2);
      sctx.quadraticCurveTo(0, torsoTopY - 2.0, torsoTopW, torsoTopY + 1.2);
      sctx.bezierCurveTo(
        torsoTopW + 1.2,
        torsoTopY + 7.5,
        torsoBotW + 0.8,
        torsoBotY - 4.0,
        torsoBotW,
        torsoBotY,
      );
      sctx.quadraticCurveTo(0, torsoBotY + 2.4, -torsoBotW, torsoBotY);
      sctx.bezierCurveTo(
        -torsoBotW - 0.8,
        torsoBotY - 4.0,
        -torsoTopW - 1.2,
        torsoTopY + 7.5,
        -torsoTopW,
        torsoTopY + 1.2,
      );
      sctx.closePath();
    },
    suitRamp,
    {
      lineWidth: 2.0,
      metallic: isMetallic,
      rimIce: true,
      lightX: -torsoTopW * 0.3,
      lightY: torsoTopY + 4.5,
      lightRx: torsoTopW * 0.35,
      lightRy: 3.0,
    },
  );

  // Sleek heroic waist belt (skip for bare-chest Hulk/Drax/Thing/Abomination who have iconic shorts/emblems)
  if (id !== 'hulk' && id !== 'abomination' && id !== 'drax') {
    celShape(
      sctx,
      () => roundRectPath(sctx, -torsoBotW - 0.4, torsoBotY - 3.6, (torsoBotW + 0.4) * 2, 3.6, 1.4),
      secRamp,
      { lineWidth: 1.5, metallic: isMetallic },
    );
    // Belt buckle
    sctx.fillStyle = c.suitAccent || '#FACC15';
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.1;
    roundRectPath(sctx, -2.5, torsoBotY - 3.3, 5.0, 3.0, 0.9);
    sctx.fill();
    sctx.stroke();
  }

  // Crisp signature chest emblem!
  drawChestEmblem(sctx, player, torsoCenterY - 0.6, torsoTopW);

  // Smooth connected neck cylinder joining torso & head cleanly (ZERO floating heads!)
  celShape(
    sctx,
    () => roundRectPath(sctx, -4.2, headY + 9.2, 8.4, 5.8, 2.2),
    makeRamp(c.skinColor),
    { lineWidth: 1.65 },
  );

  // 8. Front Arm (Pivoted cleanly from front shoulder joint!) + Hockey Stick / Goalie Paddle
  const frontShoulderX = shoulderX;
  const frontShoulderY = -7.2 + bob;
  const frontArmLen = bulky ? 12.2 : 11.0;
  const frontHandX = frontShoulderX + Math.sin(frontArmAngle) * frontArmLen + 2.4;
  const frontHandY = frontShoulderY + Math.cos(frontArmAngle) * frontArmLen;

  // Draw hockey stick behind front fist so grip wraps authentically around the shaft!
  drawHockeyStick(sctx, player, frontHandX, frontHandY, stickSwing);

  const frontArmRamp =
    id === 'hulk' || id === 'drax' || id === 'the-thing' || id === 'abomination' || id === 'colossus'
      ? makeRamp(c.skinColor)
      : suitRamp;

  celCapsule(
    sctx,
    frontShoulderX,
    frontShoulderY,
    frontHandX,
    frontHandY,
    armRadius,
    frontArmRamp,
    1.85,
    isMetallic,
  );
  // Rounded front shoulder pauldron
  celShape(
    sctx,
    () => {
      sctx.beginPath();
      sctx.arc(frontShoulderX - 0.6, frontShoulderY, armRadius + 1.15, 0, Math.PI * 2);
    },
    secRamp,
    { lineWidth: 1.7, metallic: isMetallic },
  );
  // Front gloved fist / goalie blocker pad!
  if (isGk) {
    // Authentic rectangular curved Goalkeeper Blocker Pad over front hand!
    celShape(
      sctx,
      () => roundRectPath(sctx, frontHandX - 3.5, frontHandY - 5.0, 8.2, 10.5, 2.4),
      secRamp,
      { lineWidth: 1.85 },
    );
    sctx.strokeStyle = c.suitPrimary;
    sctx.lineWidth = 1.6;
    sctx.beginPath();
    sctx.moveTo(frontHandX - 1.5, frontHandY - 3.2);
    sctx.lineTo(frontHandX + 2.5, frontHandY - 3.2);
    sctx.moveTo(frontHandX - 1.5, frontHandY + 3.2);
    sctx.lineTo(frontHandX + 2.5, frontHandY + 3.2);
    sctx.stroke();
  } else {
    celShape(
      sctx,
      () => {
        sctx.beginPath();
        sctx.arc(frontHandX, frontHandY, armRadius + 0.65, 0, Math.PI * 2);
      },
      secRamp,
      { lineWidth: 1.7, metallic: isMetallic },
    );
  }
  // Black Widow golden Widow's Bite wrist gauntlets!
  if (id === 'black-widow') {
    sctx.fillStyle = '#FACC15';
    sctx.strokeStyle = INK;
    sctx.lineWidth = 1.0;
    sctx.beginPath();
    sctx.arc(frontHandX - 1.0, frontHandY - 2.0, 1.9, 0, Math.PI * 2);
    sctx.arc(backHandX + 1.0, backHandY - 2.0, 1.9, 0, Math.PI * 2);
    sctx.fill();
    sctx.stroke();
  }

  // 9. Unmistakable Sculpted Marvel Hero / Villain / Goalkeeper Head Portrait!
  // Undo slight bodyTilt slightly on head so character stays fiercely locked onto target/viewer
  sctx.save();
  sctx.rotate(-bodyTilt * 0.45);
  const handledGk = drawGoalkeeperHead(sctx, player, headY, timeSec);
  if (!handledGk) {
    const handledArmored = drawArmoredOrMaskedHead(sctx, player, headY, timeSec);
    if (!handledArmored) {
      drawOrganicOrHumanHead(sctx, player, headY, timeSec);
    }
  }
  sctx.restore();

  sctx.restore(); // end bodyTilt

  if (pixBuf) {
    sctx.restore(); // end pixel-grid origin translate
    quantizeToCrispPixelArt(sctx);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      pixBuf.canvas,
      -PIXEL_ORIGIN_X,
      -PIXEL_ORIGIN_Y,
      PIXEL_GRID_W,
      PIXEL_GRID_H,
    );
  }

  // 10. Action & Status Match VFX Overlays (shoot arc, shields, shocked, webbed, frozen, penalized)
  drawStatusAndActionVfx(ctx, {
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

function drawLegsAndSkates(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  cfg: {
    hipX: number;
    legRadius: number;
    stride: number;
    bob: number;
    bulky: boolean;
    isGk: boolean;
    pantsRamp: ReturnType<typeof makeRamp>;
    bootRamp: ReturnType<typeof makeRamp>;
    suitRamp: ReturnType<typeof makeRamp>;
    secRamp: ReturnType<typeof makeRamp>;
    isMetallic: boolean;
  },
): void {
  const { hipX, legRadius, stride, bob, isGk, pantsRamp, bootRamp, suitRamp, secRamp, isMetallic } =
    cfg;

  const legs = [
    { side: -1, x0: -hipX, x1: -hipX - stride * 0.75, y0: 9.0 + bob, y1: 23.0 + bob * 0.25 },
    { side: 1, x0: hipX, x1: hipX + stride * 0.75, y0: 9.0 + bob, y1: 23.0 + bob * 0.25 },
  ];

  for (const leg of legs) {
    // Sculpted thigh/leg capsule
    celCapsule(ctx, leg.x0, leg.y0, leg.x1, leg.y1, legRadius, pantsRamp, 1.85, isMetallic);

    if (isGk) {
      // Authentic Pro Hockey Goalkeeper Leg Pads (wide curved knee rolls, color stripes & side bolsters!)
      const padW = 7.4;
      const padH = 14.5;
      const px = leg.x1 - padW * 0.5;
      const py = leg.y1 - 11.2;
      celShape(
        ctx,
        () => roundRectPath(ctx, px, py, padW, padH, 2.6),
        secRamp,
        { lineWidth: 1.85 },
      );
      // Team accent chevron & knee-roll stitching lines across goalie pad
      ctx.fillStyle = suitRamp.base;
      roundRectPath(ctx, px + 1.2, py + 4.5, padW - 2.4, 5.2, 1.0);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(px + 0.8, py + 3.2);
      ctx.lineTo(px + padW - 0.8, py + 3.2);
      ctx.moveTo(px + 0.8, py + 11.2);
      ctx.lineTo(px + padW - 0.8, py + 11.2);
      ctx.stroke();
    }

    // Gleaming Steel Ice-Hockey Skate Blade + Holder
    const bx = leg.x1;
    const by = leg.y1 + 2.0;
    // Steel runner blade
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(bx - 4.4, by + 3.5);
    ctx.lineTo(bx + 6.4, by + 3.5);
    ctx.quadraticCurveTo(bx + 8.0, by + 3.3, bx + 8.4, by + 1.8);
    ctx.stroke();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Skate chassis risers
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx - 2.2, by + 1.2);
    ctx.lineTo(bx - 2.2, by + 3.2);
    ctx.moveTo(bx + 3.6, by + 1.2);
    ctx.lineTo(bx + 3.6, by + 3.2);
    ctx.stroke();

    // Curved Hockey Boot
    celShape(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(bx - 4.2, by - 3.2);
        ctx.lineTo(bx + 2.8, by - 3.2);
        ctx.quadraticCurveTo(bx + 7.2, by - 2.4, bx + 7.2, by + 0.8);
        ctx.quadraticCurveTo(bx + 7.0, by + 2.2, bx + 4.8, by + 2.2);
        ctx.lineTo(bx - 3.6, by + 2.2);
        ctx.quadraticCurveTo(bx - 5.2, by + 2.0, bx - 4.2, by - 3.2);
        ctx.closePath();
      },
      player.id === 'hulk' || player.id === 'abomination'
        ? makeRamp(player.costume.skinColor)
        : bootRamp,
      { lineWidth: 1.75, metallic: isMetallic },
    );
  }
}

function drawHeroAura(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
  timeSec: number,
  bob: number,
  abilityActive: boolean,
): void {
  const style = player.costume.auraStyle;
  const col = player.costume.auraColor || player.ability?.color || '#38BDF8';
  if ((!style || style === 'none') && !abilityActive) return;

  ctx.save();
  const pulse = 1 + Math.sin(timeSec * 5.2) * 0.08;

  // Soft radial hero glow halo behind silhouette
  const r = (abilityActive ? 34 : 25) * pulse;
  const grad = ctx.createRadialGradient(0, -6 + bob, 4, 0, -6 + bob, r);
  grad.addColorStop(0, `${col}${abilityActive ? '55' : '28'}`);
  grad.addColorStop(1, `${col}00`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -6 + bob, r, 0, Math.PI * 2);
  ctx.fill();

  // Animated crackling arcs / energy motes for elite aura styles
  if (style === 'lightning' || abilityActive) {
    ctx.strokeStyle = col;
    ctx.lineWidth = abilityActive ? 1.8 : 1.25;
    ctx.globalAlpha = abilityActive ? 0.85 : 0.55;
    for (let i = 0; i < (abilityActive ? 3 : 2); i++) {
      const a = timeSec * 3.8 + i * 2.1;
      const sx = Math.cos(a) * 18;
      const sy = -6 + Math.sin(a) * 20;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(a + 0.5) * 6, sy - 4);
      ctx.lineTo(sx + Math.cos(a + 1.0) * 9, sy + 2);
      ctx.stroke();
    }
  } else if (style === 'fire' || style === 'chaos' || style === 'cosmic' || style === 'magic') {
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 4; i++) {
      const a = timeSec * 2.4 + i * 1.57;
      const ox = Math.cos(a) * 20;
      const oy = -8 + Math.sin(a * 1.3) * 18 + bob;
      ctx.beginPath();
      ctx.arc(ox, oy, 1.5 + Math.sin(timeSec * 6 + i) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawStatusAndActionVfx(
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
    ctx.save();
    ctx.strokeStyle = abilityColor;
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.arc(14, 6, 20, -0.7, 0.9);
    ctx.stroke();
    ctx.restore();
  }

  if (hasShield || paralyzeShield) {
    ctx.save();
    const shieldCol = paralyzeShield ? '#22C55E' : '#38BDF8';
    const r = 27 + Math.sin(timeSec * 6) * 1.2;
    ctx.strokeStyle = shieldCol;
    ctx.fillStyle = paralyzeShield ? 'rgba(34, 197, 94, 0.14)' : 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -4, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (shocked) {
    ctx.save();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 3; i++) {
      const a = timeSec * 14 + i * 2.1;
      const x1 = Math.cos(a) * 14;
      const y1 = -6 + Math.sin(a) * 18;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + 5, y1 - 5);
      ctx.lineTo(x1 - 3, y1 - 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (webbed) {
    ctx.save();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-16, -12);
    ctx.lineTo(16, 14);
    ctx.moveTo(16, -12);
    ctx.lineTo(-16, 14);
    ctx.moveTo(-18, 2);
    ctx.lineTo(18, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 1, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (frozen) {
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2.0;
    roundRectPath(ctx, -18, -32, 36, 58, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (penalized) {
    ctx.save();
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    roundRectPath(ctx, -6, -46, 12, 14, 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
