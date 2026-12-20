import type { MarvelCharacter } from '../types/game';

export type SpriteAction =
  | 'idle'
  | 'skate'
  | 'shoot'
  | 'tackle'
  | 'celebrate'
  | 'look_at_user'
  | 'ability';

const OUTLINE = '#070D19';

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [180, 200, 220];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function shadeHex(hex: string, factor: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgb(${Math.max(0, Math.min(255, Math.round(r * factor)))},${Math.max(
    0,
    Math.min(255, Math.round(g * factor)),
  )},${Math.max(0, Math.min(255, Math.round(b * factor)))})`;
}

function tintHex(hex: string, amount: number): string {
  const [r, g, b] = parseHex(hex);
  return `rgb(${Math.min(255, Math.round(r + (255 - r) * amount))},${Math.min(
    255,
    Math.round(g + (255 - g) * amount),
  )},${Math.min(255, Math.round(b + (255 - b) * amount))})`;
}

/**
 * Ultra-defined 48x48 retro pixel-art Marvel Avengers & Villains hockey sprite renderer.
 * Renders authentic Marvel costumes (masks, helmets, crowns, capes, emblems, weapons, auras)
 * combined with pro ice hockey skates and custom sticks with crisp 4-tone shading.
 */
export function drawAnimalHockeySprite(
  ctx: CanvasRenderingContext2D,
  hero: MarvelCharacter,
  cx: number,
  cy: number,
  pixelSize: number,
  timeSec: number,
  options?: {
    action?: SpriteAction;
    facing?: 1 | -1;
    teamTint?: string;
    abilityActive?: boolean;
    hasShield?: boolean;
    frozen?: boolean;
    penalized?: boolean;
  },
) {
  const action = options?.action ?? 'idle';
  const facing = options?.facing ?? 1;
  const c = hero.costume;
  const speed = hero.animation.speed;
  const t = timeSec * speed;

  // High-definition 48x48 pixel grid unit scaled to fit cleanly
  const p = pixelSize * 0.72;
  const bulkW = c.bulky ? 2 : 0;

  // Kinematics per character animation & state
  let bobY = 0;
  let leanX = 0;
  let stickAngle = 0.08;
  let skateStep = 0;
  let capeWave = Math.sin(t * 6.5) * 1.6;
  let wingOffset = 0;
  let headTiltY = 0;
  let pulseGlow = options?.abilityActive ? 1 : c.auraStyle && c.auraStyle !== 'none' ? 0.55 : 0;
  const lookFront = action === 'look_at_user' || action === 'celebrate';

  if (action === 'skate') {
    skateStep = Math.sin(t * 14);
    bobY = -Math.abs(Math.sin(t * 14)) * 1.8;
    leanX = 1.4;
    stickAngle = Math.sin(t * 7) * 0.16;
    capeWave = -3 + Math.sin(t * 14) * 1.5;
    wingOffset = Math.sin(t * 14) * 2.2;
  } else if (action === 'shoot') {
    leanX = 2.6;
    stickAngle = -0.98;
    bobY = -1.2;
  } else if (action === 'tackle') {
    leanX = 3.8;
    bobY = 2.4;
    stickAngle = 0.75;
  } else if (action === 'celebrate') {
    bobY = -Math.abs(Math.sin(t * 10)) * 4.8;
    stickAngle = -1.32 + Math.sin(t * 14) * 0.28;
    wingOffset = Math.sin(t * 16) * 3;
  } else if (action === 'look_at_user') {
    bobY = -Math.abs(Math.sin(t * 8)) * 3;
    stickAngle = -0.84 + Math.sin(t * 12) * 0.34;
    headTiltY = -0.6;
    wingOffset = Math.sin(t * 14) * 2.4;
  } else {
    switch (hero.animation.style) {
      case 'hop_cheer':
        bobY = -Math.max(0, Math.sin(t * 5)) * 3.8;
        stickAngle = -0.22 - Math.max(0, Math.sin(t * 5)) * 0.45;
        break;
      case 'stick_spin':
        bobY = Math.sin(t * 3.5) * 1.1;
        stickAngle = (t * 4.8) % (Math.PI * 2);
        break;
      case 'chest_beat':
        bobY = Math.sin(t * 6) * 1.4;
        headTiltY = Math.sin(t * 6) * 0.8;
        stickAngle = -0.45 + Math.sin(t * 12) * 0.25;
        break;
      case 'wing_flap':
        wingOffset = Math.sin(t * 9) * 3.2;
        bobY = -Math.abs(Math.sin(t * 4.5)) * 2.6;
        break;
      case 'tail_whip':
        bobY = Math.sin(t * 4.2) * 1.3;
        break;
      case 'roar_shake':
        leanX = Math.sin(t * 15) * (Math.sin(t * 2.1) > 0.35 ? 1.4 : 0);
        headTiltY = Math.sin(t * 2.1) > 0.35 ? -1.4 : 0;
        break;
      case 'ice_moonwalk':
        skateStep = Math.sin(t * 6.5);
        leanX = Math.sin(t * 3.2) * 2;
        break;
      case 'one_skate_balance':
        skateStep = 1;
        bobY = Math.sin(t * 3.5) * 1.6;
        stickAngle = Math.sin(t * 3.5) * 0.38;
        break;
      case 'puck_juggle':
        bobY = Math.sin(t * 5) * 1;
        stickAngle = -0.1 + Math.sin(t * 9) * 0.28;
        break;
      case 'frost_pulse':
        bobY = Math.sin(t * 3) * 1.5;
        pulseGlow = 0.65 + 0.35 * Math.sin(t * 4.5);
        break;
      case 'horn_charge':
        leanX = Math.max(0, Math.sin(t * 4.5)) * 2.6;
        headTiltY = Math.max(0, Math.sin(t * 4.5)) * 1.3;
        break;
      case 'slide_pose':
        leanX = Math.sin(t * 3.5) * 2.4;
        bobY = 1 + Math.sin(t * 7) * 0.8;
        break;
      case 'backflip_hop':
        bobY = -Math.abs(Math.sin(t * 4.2)) * 4.2;
        stickAngle = Math.sin(t * 8.4) * 0.52;
        break;
      case 'shadow_dash':
        leanX = Math.sin(t * 7) * 2.2;
        bobY = Math.cos(t * 7) * 1;
        break;
      case 'crown_glow':
        bobY = Math.sin(t * 3.2) * 1.8;
        pulseGlow = 0.72 + 0.28 * Math.sin(t * 5.2);
        stickAngle = -0.3 + Math.sin(t * 3.2) * 0.16;
        break;
      case 'tail_bounce':
        bobY = -Math.abs(Math.sin(t * 6.5)) * 2.6;
        break;
    }
  }

  // 4-tone shading ramps
  const suitBase = c.suitPrimary;
  const suitHi = tintHex(suitBase, 0.3);
  const suitShd = shadeHex(suitBase, 0.68);
  const suitDeep = shadeHex(suitBase, 0.45);
  const secHi = tintHex(c.suitSecondary, 0.28);
  const secShd = shadeHex(c.suitSecondary, 0.7);
  const skinHi = tintHex(c.skinColor, 0.22);
  const skinShd = shadeHex(c.skinColor, 0.74);

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));

  // Crisp oval ice shadow
  ctx.fillStyle = 'rgba(7, 22, 44, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 18.5 * p, (12.5 + bulkW) * p, 4 * p, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ice spray pixels when skating
  if (action === 'skate') {
    const sprayX = -facing * 11 * p;
    ctx.fillStyle = 'rgba(240, 249, 255, 0.88)';
    ctx.fillRect(Math.round(sprayX), Math.round(15 * p), Math.round(2.4 * p), Math.round(2.4 * p));
    ctx.fillRect(
      Math.round(sprayX - facing * 3.5 * p),
      Math.round((13 + Math.sin(t * 20)) * p),
      Math.round(1.8 * p),
      Math.round(1.8 * p),
    );
  }

  // Hero / Villain Power Aura (lightning, fire, chaos, magic, cosmic, gamma)
  if (pulseGlow > 0 || options?.hasShield) {
    const auraColor = options?.hasShield
      ? '#38BDF8'
      : options?.abilityActive
        ? hero.ability.color
        : c.auraColor ?? hero.ability.color;
    ctx.save();
    ctx.globalAlpha = options?.abilityActive ? 0.42 : 0.2 * pulseGlow;
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.arc(0, -1 * p, (18 + bulkW) * p, 0, Math.PI * 2);
    ctx.fill();

    // Animated energy sparks around hero!
    if (c.auraStyle === 'lightning' || c.auraStyle === 'fire' || c.auraStyle === 'chaos' || c.auraStyle === 'magic' || c.auraStyle === 'cosmic') {
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 4; i++) {
        const ang = t * 3.2 + i * (Math.PI / 2);
        const rx = Math.cos(ang) * (15 + Math.sin(t * 8 + i) * 2) * p;
        const ry = Math.sin(ang) * 14 * p - 2 * p;
        ctx.fillStyle = i % 2 === 0 ? auraColor : '#FFFFFF';
        ctx.fillRect(Math.round(rx), Math.round(ry), Math.round(2 * p), Math.round(2 * p));
      }
    }
    ctx.restore();
  }

  const dir = lookFront ? 1 : facing;
  ctx.scale(dir, 1);

  const px = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(
      Math.round((x + leanX) * p),
      Math.round((y + bobY) * p),
      Math.round(w * p),
      Math.round(h * p),
    );
  };

  // ==================== 1. BACK LAYER: CAPES, WINGS, KATANAS, MECHANICAL ARMS ====================
  if (c.capeColor) {
    const cw = Math.round(capeWave);
    const capeShd = shadeHex(c.capeColor, 0.66);
    const capeHi = tintHex(c.capeColor, 0.22);
    px(-14 - bulkW + Math.min(0, cw), -4, 24 + bulkW * 2, 18, OUTLINE);
    px(-13 - bulkW + Math.min(0, cw), -3, 22 + bulkW * 2, 16, c.capeColor);
    px(-13 - bulkW + Math.min(0, cw), -3, 5, 15, capeShd);
    px(5 + bulkW, -3, 4, 15, capeHi);
    // Flowing hem pixels
    px(-15 - bulkW + cw, 11, 7, 4, OUTLINE);
    px(-14 - bulkW + cw, 11, 5, 3, capeShd);
    // Doctor Strange high mystical collar
    if (c.capeCollar) {
      px(-11, -13, 4, 9, OUTLINE);
      px(-10, -12, 3, 7, c.capeColor);
      px(-10, -12, 1, 6, '#FACC15');
      px(7, -13, 4, 9, OUTLINE);
      px(7, -12, 3, 7, c.capeColor);
      px(9, -12, 1, 6, '#FACC15');
    }
  }

  if (c.hasWings) {
    const wy = Math.round(wingOffset);
    const wc = c.wingColor ?? '#CBD5E1';
    const wcHi = tintHex(wc, 0.35);
    // Left mechanical/hero wing
    px(-20, -7 + wy, 10, 11, OUTLINE);
    px(-19, -6 + wy, 8, 9, wc);
    px(-18, -5 + wy, 6, 3, wcHi);
    px(-19, 1 + wy, 5, 2, c.suitPrimary);
    // Right wing
    px(10, -7 - wy, 9, 11, OUTLINE);
    px(10, -6 - wy, 7, 9, wc);
    px(11, -5 - wy, 5, 3, wcHi);
  }

  if (c.hasKatanas) {
    // Deadpool's iconic crossed katana hilts behind shoulders!
    px(-13, -15, 4, 8, OUTLINE);
    px(-12, -14, 2, 6, '#1E293B');
    px(-12, -14, 2, 1, '#FACC15');
    px(9, -15, 4, 8, OUTLINE);
    px(10, -14, 2, 6, '#1E293B');
    px(10, -14, 2, 1, '#FACC15');
  }

  if (c.hasDocOckArms) {
    // 4 animated metallic mechanical tentacles!
    const w1 = Math.round(Math.sin(t * 7) * 3);
    const w2 = Math.round(Math.cos(t * 6) * 3);
    px(-19, -12 + w1, 10, 3, OUTLINE);
    px(-18, -11 + w1, 8, 2, '#94A3B8');
    px(-20, -13 + w1, 3, 5, '#4ADE80'); // claw
    px(-18, 3 + w2, 9, 3, OUTLINE);
    px(-17, 4 + w2, 7, 2, '#94A3B8');
    px(9, -11 - w1, 10, 3, OUTLINE);
    px(10, -10 - w1, 8, 2, '#CBD5E1');
    px(17, -12 - w1, 3, 5, '#4ADE80');
    px(9, 4 - w2, 9, 3, OUTLINE);
    px(10, 5 - w2, 7, 2, '#94A3B8');
  }

  if (c.hasIronSpiderLegs) {
    // 4 gleaming golden nanotecnology spider legs!
    const w1 = Math.round(Math.sin(t * 8) * 2.5);
    px(-18, -14 + w1, 3, 12, OUTLINE);
    px(-17, -13 + w1, 2, 10, '#FACC15');
    px(-16, -5 + w1, 7, 3, '#FACC15');
    px(15, -14 - w1, 3, 12, OUTLINE);
    px(15, -13 - w1, 2, 10, '#FACC15');
    px(9, -5 - w1, 7, 3, '#FACC15');
    px(-15, -18 - w1, 3, 9, '#FDE047');
    px(12, -18 + w1, 3, 9, '#FDE047');
  }

  if (c.hasShieldBack) {
    // Iconic Vibranium round shield peeking behind left shoulder!
    px(-15, -6, 9, 12, OUTLINE);
    px(-14, -5, 7, 10, '#DC2626');
    px(-13, -3, 5, 6, '#F8FAFC');
    px(-12, -2, 3, 4, '#1D4ED8');
    px(-11, -1, 1, 2, '#FFFFFF');
  }

  // ==================== 2. LEGS, HOCKEY BOOTS & GLEAMING STEEL SKATES ====================
  const leftLegY = skateStep > 0.22 ? -2 : 0;
  const rightLegY = skateStep < -0.22 ? -2 : 0;
  const pantsShd = shadeHex(c.pantsColor, 0.68);

  // Left leg & skate
  px(-8 - Math.floor(bulkW / 2), 9 + leftLegY, 7, 8, OUTLINE);
  px(-7 - Math.floor(bulkW / 2), 9 + leftLegY, 5, 4, c.pantsColor);
  px(-7 - Math.floor(bulkW / 2), 11 + leftLegY, 5, 1, c.suitAccent);
  px(-7 - Math.floor(bulkW / 2), 13 + leftLegY, 6, 3, '#1E293B'); // hockey boot
  px(-6 - Math.floor(bulkW / 2), 13 + leftLegY, 2, 1, '#F8FAFC'); // laces
  px(-8 - Math.floor(bulkW / 2), 16 + leftLegY, 8, 1, '#E2E8F0');
  px(-8 - Math.floor(bulkW / 2), 17 + leftLegY, 9, 1, '#7DD3FC'); // steel blade

  // Right leg & skate
  px(1 + Math.floor(bulkW / 2), 9 + rightLegY, 7, 8, OUTLINE);
  px(2 + Math.floor(bulkW / 2), 9 + rightLegY, 5, 4, c.pantsColor);
  px(2 + Math.floor(bulkW / 2), 11 + rightLegY, 5, 1, c.suitAccent);
  px(2 + Math.floor(bulkW / 2), 13 + rightLegY, 6, 3, '#1E293B');
  px(3 + Math.floor(bulkW / 2), 13 + rightLegY, 2, 1, '#F8FAFC');
  px(1 + Math.floor(bulkW / 2), 16 + rightLegY, 8, 1, '#E2E8F0');
  px(1 + Math.floor(bulkW / 2), 17 + rightLegY, 9, 1, '#7DD3FC');

  // ==================== 3. HERO SUIT TORSO, BELT & AUTHENTIC MARVEL EMBLEM ====================
  // Lower torso / belt / shorts
  px(-9 - bulkW, 5, 18 + bulkW * 2, 5, OUTLINE);
  px(-8 - bulkW, 6, 16 + bulkW * 2, 3, c.pantsColor);
  px(-8 - bulkW, 6, 16 + bulkW * 2, 1, pantsShd);
  // Hero utility belt
  px(-8 - bulkW, 5, 16 + bulkW * 2, 2, c.suitSecondary);
  px(-2, 5, 4, 2, c.suitAccent);

  // Main upper torso & heroic shoulders
  px(-11 - bulkW, -5, 22 + bulkW * 2, 11, OUTLINE);
  px(-10 - bulkW, -4, 20 + bulkW * 2, 9, suitBase);
  // Top armor/muscle highlight + side shading
  px(-10 - bulkW, -4, 20 + bulkW * 2, 2, suitHi);
  px(-10 - bulkW, -2, 3, 7, suitShd);
  px(7 + bulkW, -2, 3, 7, suitShd);
  px(-9 - bulkW, 4, 18 + bulkW * 2, 1, suitDeep);

  // Shoulder armor/trim accents
  px(-10 - bulkW, -4, 4, 3, c.suitSecondary);
  px(6 + bulkW, -4, 4, 3, c.suitSecondary);

  // Authentic Marvel Chest Emblems!
  switch (c.chestEmblem) {
    case 'arc_reactor':
      // Iron Man / War Machine / Ultron glowing Arc Reactor + gold chest plates
      px(-7, -3, 14, 2, c.suitSecondary);
      px(-3, -2, 6, 5, OUTLINE);
      px(-2, -1, 4, 3, c.suitAccent);
      px(-1, 0, 2, 1, '#FFFFFF');
      break;
    case 'spider_logo':
      // Spider-Man / Miles / Venom / Iron Spider chest spider!
      px(-4, -3, 8, 6, suitBase);
      px(-2, -2, 4, 4, c.suitAccent);
      px(-4, -2, 2, 1, c.suitAccent);
      px(2, -2, 2, 1, c.suitAccent);
      px(-5, 0, 3, 1, c.suitAccent);
      px(2, 0, 3, 1, c.suitAccent);
      px(-4, 2, 2, 1, c.suitAccent);
      px(2, 2, 2, 1, c.suitAccent);
      break;
    case 'cap_star':
      // Captain America white star + iconic red & white waist stripes!
      px(-7, 1, 14, 3, '#F8FAFC');
      px(-6, 1, 2, 3, '#DC2626');
      px(-1, 1, 2, 3, '#DC2626');
      px(4, 1, 2, 3, '#DC2626');
      px(-2, -3, 4, 3, '#FFFFFF');
      px(-1, -4, 2, 4, '#FFFFFF');
      break;
    case 'punisher_skull':
      // Iconic white Punisher skull on chest!
      px(-4, -3, 8, 5, '#F8FAFC');
      px(-3, -2, 2, 2, '#09090B');
      px(1, -2, 2, 2, '#09090B');
      px(-3, 2, 1, 2, '#F8FAFC');
      px(-1, 2, 2, 2, '#F8FAFC');
      px(2, 2, 1, 2, '#F8FAFC');
      break;
    case 'thor_discs':
      // Asgardian 6 metallic armor discs!
      px(-5, -3, 3, 2, c.suitSecondary);
      px(2, -3, 3, 2, c.suitSecondary);
      px(-5, 0, 3, 2, c.suitSecondary);
      px(2, 0, 3, 2, c.suitSecondary);
      px(-5, 3, 3, 1, c.suitAccent);
      px(2, 3, 3, 1, c.suitAccent);
      break;
    case 'strange_eye':
      // Eye of Agamotto glowing green amulet + blue sash
      px(-6, -3, 12, 1, '#F59E0B');
      px(-3, -2, 6, 4, '#F59E0B');
      px(-2, -1, 4, 2, '#22C55E');
      px(-1, -1, 2, 2, '#BBF7D0');
      break;
    case 'panther_necklace':
      // Wakandan silver tooth necklace + glowing purple vibranium ribs
      px(-6, -4, 12, 2, '#CBD5E1');
      px(-5, -2, 2, 2, '#F8FAFC');
      px(-1, -2, 2, 2, '#F8FAFC');
      px(3, -2, 2, 2, '#F8FAFC');
      px(-6, 1, 12, 1, '#A855F7');
      px(-4, 3, 8, 1, '#C084FC');
      break;
    case 'moon_crescent':
      px(-3, -2, 6, 5, '#0F172A');
      px(-1, -2, 4, 4, '#F8FAFC');
      px(-3, -1, 2, 3, '#94A3B8');
      break;
    case 'phoenix_bird':
      px(-6, -3, 12, 2, '#FDE047');
      px(-4, -1, 8, 3, '#FACC15');
      px(-1, -4, 2, 7, '#FFFFFF');
      break;
    case 'sentry_s':
      px(-4, -3, 8, 6, '#1D4ED8');
      px(-3, -2, 6, 1, '#FDE047');
      px(-3, 0, 6, 1, '#FDE047');
      px(-3, 2, 6, 1, '#FDE047');
      break;
    case 'hulk_muscles':
      px(-7, -2, 6, 3, suitHi);
      px(1, -2, 6, 3, suitHi);
      px(-1, -3, 2, 6, suitShd);
      px(-5, 2, 4, 2, suitShd);
      px(1, 2, 4, 2, suitShd);
      break;
    case 'doom_clasps':
      // Doctor Doom / Loki / Mysterio golden cape clasps + metallic chest plate
      px(-7, -3, 3, 3, '#FACC15');
      px(4, -3, 3, 3, '#FACC15');
      px(-4, -1, 8, 4, secShd);
      px(-3, -1, 6, 2, secHi);
      break;
    case 'iron_fist_dragon':
      px(-3, -3, 6, 6, '#FACC15');
      px(-1, -2, 2, 4, '#15803D');
      px(-4, -1, 2, 2, '#FDE047');
      px(2, -1, 2, 2, '#FDE047');
      break;
    case 'dd_logo':
      px(-4, -2, 3, 4, '#EF4444');
      px(1, -2, 3, 4, '#EF4444');
      px(-3, -1, 1, 2, suitBase);
      px(2, -1, 1, 2, suitBase);
      break;
    case 'marvel_star':
      px(-8, -3, 16, 4, '#DC2626');
      px(-3, -2, 6, 4, '#FACC15');
      px(-1, -3, 2, 6, '#FDE047');
      break;
    case 'x_belt':
      // Wolverine / Cyclops / Deadpool X-stripes & X-buckle
      px(-8, -2, 3, 1, c.suitAccent);
      px(5, -2, 3, 1, c.suitAccent);
      px(-8, 1, 3, 1, c.suitAccent);
      px(5, 1, 3, 1, c.suitAccent);
      px(-3, 4, 6, 3, '#DC2626');
      px(-2, 5, 4, 1, '#F8FAFC');
      break;
    case 'hydra_red':
      px(-3, -2, 6, 4, '#DC2626');
      px(-2, -1, 4, 2, '#09090B');
      break;
    case 'drax_tattoos':
      px(-7, -3, 3, 5, '#DC2626');
      px(4, -3, 3, 5, '#DC2626');
      px(-2, 0, 4, 2, '#EF4444');
      break;
    case 'sand_stripes':
      px(-9 - bulkW, -2, 18 + bulkW * 2, 2, '#14532D');
      px(-9 - bulkW, 2, 18 + bulkW * 2, 2, '#14532D');
      break;
    case 'avengers_v':
      px(-6, -3, 12, 2, c.suitSecondary);
      px(-3, -1, 6, 2, c.suitAccent);
      px(-1, 1, 2, 2, c.suitAccent);
      break;
  }

  // Back arm (Winter Soldier silver bionic arm with red star OR Thanos Infinity Gauntlet!)
  px(-13 - bulkW, -2, 4, 7, OUTLINE);
  if (c.hasMetalArm) {
    px(-12 - bulkW, -1, 2, 5, '#CBD5E1');
    px(-12 - bulkW, 0, 2, 1, '#EF4444'); // red star!
  } else if (c.hasInfinityGauntlet) {
    px(-13 - bulkW, 0, 4, 5, '#F59E0B'); // Gold Infinity Gauntlet!
    px(-13 - bulkW, 1, 1, 1, '#EF4444'); // Reality
    px(-12 - bulkW, 1, 1, 1, '#38BDF8'); // Space
    px(-11 - bulkW, 1, 1, 1, '#A855F7'); // Power
    px(-12 - bulkW, 2, 1, 1, '#22C55E'); // Time
    px(-11 - bulkW, 2, 1, 1, '#FDE047'); // Mind
  } else {
    px(-12 - bulkW, -1, 2, 3, suitShd);
    px(-12 - bulkW, 2, 2, 2, c.suitSecondary);
  }

  // ==================== 4. AUTHENTIC MARVEL HEADS, HELMETS, MASKS & CROWNS ====================
  const hy = Math.round(headTiltY);
  const es = lookFront ? 0 : 1; // eye shift toward facing direction

  // Base head silhouette
  const drawHeadBase = (baseColor: string, hiColor: string, shdColor: string) => {
    px(-9, -18 + hy, 18, 14, OUTLINE);
    px(-8, -17 + hy, 16, 12, baseColor);
    px(-7, -17 + hy, 14, 2, hiColor);
    px(-8, -7 + hy, 16, 2, shdColor);
  };

  const drawStandardEyes = (eyeCol: string, sclera = '#FFFFFF') => {
    px(-6 + es, -12 + hy, 4, 3, OUTLINE);
    px(2 + es, -12 + hy, 4, 3, OUTLINE);
    px(-5 + es, -11 + hy, 3, 2, sclera);
    px(2 + es, -11 + hy, 3, 2, sclera);
    px(-4 + es, -11 + hy, 2, 2, eyeCol);
    px(3 + es, -11 + hy, 2, 2, eyeCol);
    px(-5 + es, -11 + hy, 1, 1, '#FFFFFF');
    px(2 + es, -11 + hy, 1, 1, '#FFFFFF');
  };

  switch (c.headStyle) {
    case 'iron_man':
      // Iconic Iron Man / War Machine armored helmet + faceplate + glowing eyes!
      drawHeadBase(suitBase, suitHi, suitShd);
      px(-6, -15 + hy, 12, 9, c.suitSecondary); // Gold/Silver faceplate
      px(-5, -15 + hy, 10, 2, secHi);
      px(-3, -17 + hy, 6, 3, suitBase); // forehead notch
      // Glowing slit eyes
      px(-6 + es, -12 + hy, 5, 2, OUTLINE);
      px(1 + es, -12 + hy, 5, 2, OUTLINE);
      px(-5 + es, -12 + hy, 4, 2, c.eyeColor);
      px(2 + es, -12 + hy, 4, 2, c.eyeColor);
      px(-4 + es, -12 + hy, 2, 1, '#FFFFFF');
      px(3 + es, -12 + hy, 2, 1, '#FFFFFF');
      // Jaw slit
      px(-4 + es, -8 + hy, 8, 1, OUTLINE);
      break;

    case 'spider_mask':
      // Spider-Man / Miles Morales / Iron Spider web mask & giant angled expressive eyes!
      drawHeadBase(suitBase, suitHi, suitShd);
      // Subtle pixel web lines
      px(0, -17 + hy, 1, 12, 'rgba(9,17,31,0.38)');
      px(-8, -13 + hy, 16, 1, 'rgba(9,17,31,0.35)');
      px(-8, -8 + hy, 16, 1, 'rgba(9,17,31,0.35)');
      // Giant iconic black-rimmed white/cyan spider lenses!
      px(-7 + es, -14 + hy, 6, 5, OUTLINE);
      px(1 + es, -14 + hy, 6, 5, OUTLINE);
      px(-6 + es, -13 + hy, 4, 3, c.eyeColor);
      px(2 + es, -13 + hy, 4, 3, c.eyeColor);
      px(-5 + es, -13 + hy, 2, 1, '#FFFFFF');
      px(3 + es, -13 + hy, 2, 1, '#FFFFFF');
      break;

    case 'cap_helm':
      // Captain America blue cowl + white "A" + side wings + exposed chin!
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-9, -18 + hy, 18, 9, OUTLINE);
      px(-8, -17 + hy, 16, 7, '#1D4ED8');
      px(-7, -17 + hy, 14, 2, '#3B82F6');
      // White "A" on forehead
      px(-2, -16 + hy, 4, 4, '#FFFFFF');
      px(-1, -15 + hy, 2, 1, '#1D4ED8');
      px(-1, -13 + hy, 2, 1, '#1D4ED8');
      // Little white side wings!
      px(-10, -16 + hy, 2, 3, '#FFFFFF');
      px(8, -16 + hy, 2, 3, '#FFFFFF');
      drawStandardEyes(c.eyeColor);
      // Chin strap
      px(-5, -6 + hy, 10, 1, '#1E3A8A');
      break;

    case 'panther_mask':
      // Black Panther sleek feline vibranium mask + sharp ears + glowing purple accents!
      drawHeadBase('#0F172A', '#334155', '#020617');
      // Sharp panther ears
      px(-8, -22 + hy, 4, 5, OUTLINE);
      px(-7, -21 + hy, 2, 4, '#1E293B');
      px(4, -22 + hy, 4, 5, OUTLINE);
      px(5, -21 + hy, 2, 4, '#1E293B');
      // Vibranium cheek/brow lines
      px(-7, -14 + hy, 14, 1, '#A855F7');
      px(-5 + es, -12 + hy, 4, 2, '#E9D5FF');
      px(1 + es, -12 + hy, 4, 2, '#E9D5FF');
      px(-3 + es, -8 + hy, 6, 1, '#9333EA');
      break;

    case 'wolverine_mask':
      // Classic Wolverine yellow cowl with huge swept black ear-fins!
      drawHeadBase('#EAB308', '#FDE047', '#CA8A04');
      // Huge pointed black mask wings
      px(-12, -22 + hy, 6, 10, OUTLINE);
      px(-11, -21 + hy, 4, 8, '#0F172A');
      px(6, -22 + hy, 6, 10, OUTLINE);
      px(7, -21 + hy, 4, 8, '#0F172A');
      // Exposed jaw & fierce snarl
      px(-5, -9 + hy, 10, 4, c.skinColor);
      px(-3 + es, -7 + hy, 6, 1, '#FFFFFF');
      // White fierce mask eyes
      px(-6 + es, -13 + hy, 4, 2, '#FFFFFF');
      px(2 + es, -13 + hy, 4, 2, '#FFFFFF');
      break;

    case 'doom_hood':
      // Doctor Doom emerald hood + gleaming silver iron mask + fierce eyes!
      px(-11, -21 + hy, 22, 17, OUTLINE);
      px(-10, -20 + hy, 20, 15, '#15803D');
      px(-9, -20 + hy, 18, 2, '#22C55E');
      // Deep hooded shadow around silver mask
      px(-7, -16 + hy, 14, 11, '#09111F');
      // Gleaming iron mask with rivets & mouth grille!
      px(-6, -15 + hy, 12, 9, '#94A3B8');
      px(-5, -15 + hy, 10, 2, '#E2E8F0');
      px(-5 + es, -12 + hy, 4, 2, '#09111F');
      px(1 + es, -12 + hy, 4, 2, '#09111F');
      px(-4 + es, -12 + hy, 2, 1, '#FFFFFF');
      px(2 + es, -12 + hy, 2, 1, '#FFFFFF');
      // Iron mouth vents
      px(-4 + es, -8 + hy, 1, 2, '#334155');
      px(-2 + es, -8 + hy, 1, 2, '#334155');
      px(0 + es, -8 + hy, 1, 2, '#334155');
      px(2 + es, -8 + hy, 1, 2, '#334155');
      break;

    case 'thor_helm':
      // Thor Asgardian winged helm + flowing golden hair + thunder eyes!
      drawHeadBase(c.skinColor, skinHi, skinShd);
      // Golden hair flowing down sides
      px(-10, -13 + hy, 3, 8, c.hairColor);
      px(7, -13 + hy, 3, 8, c.hairColor);
      // Silver Asgardian helm + side wings!
      px(-9, -19 + hy, 18, 7, OUTLINE);
      px(-8, -18 + hy, 16, 5, '#CBD5E1');
      px(-7, -18 + hy, 14, 2, '#F8FAFC');
      px(-13, -22 + hy, 5, 7, OUTLINE);
      px(-12, -21 + hy, 3, 5, '#F8FAFC');
      px(8, -22 + hy, 5, 7, OUTLINE);
      px(9, -21 + hy, 3, 5, '#F8FAFC');
      drawStandardEyes(c.eyeColor);
      // Short beard
      px(-5, -7 + hy, 10, 2, c.hairColor);
      break;

    case 'loki_horns':
      // Loki golden horned helmet + dark hair!
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-10, -13 + hy, 2, 7, '#0F172A');
      px(8, -13 + hy, 2, 7, '#0F172A');
      // Gold helm
      px(-9, -18 + hy, 18, 6, OUTLINE);
      px(-8, -17 + hy, 16, 4, '#EAB308');
      px(-7, -17 + hy, 14, 1, '#FEF08A');
      // Giant curved golden Loki horns!
      px(-13, -25 + hy, 4, 10, OUTLINE);
      px(-12, -24 + hy, 2, 8, '#FACC15');
      px(-15, -26 + hy, 4, 3, '#FDE047');
      px(9, -25 + hy, 4, 10, OUTLINE);
      px(10, -24 + hy, 2, 8, '#FACC15');
      px(11, -26 + hy, 4, 3, '#FDE047');
      drawStandardEyes(c.eyeColor);
      break;

    case 'thanos_helm':
      // Thanos purple face + striated chin + golden battle helmet!
      drawHeadBase('#9333EA', '#C084FC', '#6B21A8');
      // Gold helmet
      px(-10, -19 + hy, 20, 7, OUTLINE);
      px(-9, -18 + hy, 18, 5, '#EAB308');
      px(-8, -18 + hy, 16, 2, '#FEF08A');
      px(-2, -16 + hy, 4, 4, '#EAB308'); // nose guard
      drawStandardEyes('#FDE047', '#FEF08A');
      // Iconic striated purple chin lines!
      px(-4 + es, -7 + hy, 1, 2, '#4C1D95');
      px(-1 + es, -7 + hy, 1, 2, '#4C1D95');
      px(2 + es, -7 + hy, 1, 2, '#4C1D95');
      break;

    case 'venom_head':
    case 'carnage_head':
      // Venom / Carnage symbiote head + huge jagged white eyes + fanged mouth + red tongue!
      drawHeadBase(c.skinColor, c.headStyle === 'carnage_head' ? '#EF4444' : '#27272A', '#020617');
      if (c.headStyle === 'carnage_head') {
        px(-7, -16 + hy, 2, 4, '#09090B');
        px(5, -16 + hy, 2, 5, '#09090B');
      }
      // Huge jagged white symbiote eyes
      px(-7 + es, -15 + hy, 5, 5, '#FFFFFF');
      px(-6 + es, -14 + hy, 2, 2, c.skinColor);
      px(2 + es, -15 + hy, 5, 5, '#FFFFFF');
      px(4 + es, -14 + hy, 2, 2, c.skinColor);
      // Giant fanged grin + long red tongue (Venom)
      px(-6 + es, -9 + hy, 12, 4, '#7F1D1D');
      for (let tx = -5; tx <= 4; tx += 2) {
        px(tx + es, -9 + hy, 1, 2, '#FFFFFF');
      }
      if (c.headStyle === 'venom_head') {
        px(1 + es, -7 + hy, 3, 5, '#EF4444');
        px(2 + es, -6 + hy, 1, 3, '#FCA5A5');
      }
      break;

    case 'mysterio_dome':
      // Iconic gleaming crystal fishbowl helmet!
      px(-10, -20 + hy, 20, 16, OUTLINE);
      px(-9, -19 + hy, 18, 14, '#BAE6FD');
      px(-8, -18 + hy, 16, 12, '#E0F2FE');
      px(-6, -17 + hy, 5, 4, '#FFFFFF'); // glossy glass reflection!
      px(-4, -12 + hy, 8, 5, '#7DD3FC'); // swirling mist inside
      break;

    case 'magneto_helm':
      // Magneto crimson/purple helmet wrapping cheeks!
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-10, -19 + hy, 20, 8, OUTLINE);
      px(-9, -18 + hy, 18, 6, '#991B1B');
      px(-9, -12 + hy, 4, 6, '#991B1B'); // cheek guards
      px(5, -12 + hy, 4, 6, '#991B1B');
      px(-3, -18 + hy, 6, 4, '#7E22CE'); // forehead crest
      drawStandardEyes(c.eyeColor);
      break;

    case 'galactus_helm':
      // Giant iconic purple Galactus helmet with towering twin horn plates!
      drawHeadBase('#E2E8F0', '#F8FAFC', '#94A3B8');
      px(-10, -20 + hy, 20, 8, OUTLINE);
      px(-9, -19 + hy, 18, 6, '#7E22CE');
      // Towering side horns
      px(-16, -26 + hy, 6, 12, OUTLINE);
      px(-15, -25 + hy, 4, 10, '#9333EA');
      px(-15, -21 + hy, 4, 2, '#E879F9');
      px(10, -26 + hy, 6, 12, OUTLINE);
      px(11, -25 + hy, 4, 10, '#9333EA');
      px(11, -21 + hy, 4, 2, '#E879F9');
      drawStandardEyes('#FFFFFF', '#E0F2FE');
      break;

    case 'hela_crown':
      // Hela's massive black antler crown!
      drawHeadBase(c.skinColor, '#FFFFFF', '#CBD5E1');
      px(-9, -19 + hy, 18, 6, '#09090B');
      px(-14, -26 + hy, 3, 10, '#09090B');
      px(-9, -27 + hy, 3, 10, '#09090B');
      px(-2, -26 + hy, 4, 8, '#09090B');
      px(6, -27 + hy, 3, 10, '#09090B');
      px(11, -26 + hy, 3, 10, '#09090B');
      drawStandardEyes('#34D399');
      break;

    case 'skull_flame': {
      // Ghost Rider flaming skull with animated fire!
      const fl = Math.round(Math.sin(t * 18) * 2);
      px(-11, -26 + hy + fl, 22, 12, '#EA580C');
      px(-8, -28 + hy - fl, 16, 10, '#FACC15');
      px(-4, -29 + hy + fl, 8, 6, '#FEF08A');
      drawHeadBase('#F8FAFC', '#FFFFFF', '#CBD5E1');
      px(-6 + es, -13 + hy, 4, 4, '#09090B');
      px(2 + es, -13 + hy, 4, 4, '#09090B');
      px(-5 + es, -12 + hy, 2, 2, '#FACC15');
      px(3 + es, -12 + hy, 2, 2, '#FACC15');
      px(-4 + es, -7 + hy, 8, 2, '#09090B');
      px(-3 + es, -7 + hy, 1, 2, '#FFFFFF');
      px(0 + es, -7 + hy, 1, 2, '#FFFFFF');
      px(3 + es, -7 + hy, 1, 2, '#FFFFFF');
      break;
    }

    case 'skull_red':
    case 'skull_mask':
      // Red Skull / Taskmaster / Crossbones skull face
      if (c.capeColor) {
        px(-10, -20 + hy, 20, 15, c.capeColor);
      }
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-6 + es, -13 + hy, 4, 3, '#09090B');
      px(2 + es, -13 + hy, 4, 3, '#09090B');
      px(-5 + es, -12 + hy, 2, 1, c.eyeColor);
      px(3 + es, -12 + hy, 2, 1, c.eyeColor);
      px(-1 + es, -10 + hy, 2, 2, '#09090B');
      px(-4 + es, -7 + hy, 8, 2, '#09090B');
      px(-3 + es, -7 + hy, 1, 2, '#F8FAFC');
      px(0 + es, -7 + hy, 1, 2, '#F8FAFC');
      px(2 + es, -7 + hy, 1, 2, '#F8FAFC');
      break;

    case 'antman_helm':
      // Ant-Man / Wasp chrome helmet + twin antennae + glowing visor
      drawHeadBase('#94A3B8', '#E2E8F0', '#475569');
      px(-7, -23 + hy, 2, 6, '#CBD5E1');
      px(5, -23 + hy, 2, 6, '#CBD5E1');
      px(-7 + es, -13 + hy, 14, 4, OUTLINE);
      px(-6 + es, -12 + hy, 12, 2, c.eyeColor);
      px(-4 + es, -12 + hy, 3, 1, '#FFFFFF');
      px(-4 + es, -8 + hy, 8, 2, '#334155');
      break;

    case 'ultron_head':
      // Ultron metallic robotic head + glowing red eyes & energy mouth!
      drawHeadBase('#94A3B8', '#E2E8F0', '#475569');
      px(-11, -15 + hy, 2, 5, '#EF4444');
      px(9, -15 + hy, 2, 5, '#EF4444');
      px(-6 + es, -13 + hy, 4, 2, '#EF4444');
      px(2 + es, -13 + hy, 4, 2, '#EF4444');
      px(-5 + es, -9 + hy, 10, 3, '#EF4444');
      px(-3 + es, -8 + hy, 6, 1, '#FCA5A5');
      break;

    case 'scarlet_tiara':
      // Scarlet Witch flowing auburn hair + iconic crimson M-shaped tiara!
      px(-11, -17 + hy, 22, 16, OUTLINE);
      px(-10, -16 + hy, 20, 14, c.hairColor);
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-10, -14 + hy, 3, 10, c.hairColor);
      px(7, -14 + hy, 3, 10, c.hairColor);
      // Iconic crimson M-tiara
      px(-8, -19 + hy, 16, 4, '#DC2626');
      px(-7, -21 + hy, 3, 4, '#EF4444');
      px(4, -21 + hy, 3, 4, '#EF4444');
      px(-1, -18 + hy, 2, 3, '#EF4444');
      drawStandardEyes('#FB7185');
      break;

    case 'cyclops_visor':
      // Cyclops blue cowl + gleaming ruby-quartz optical visor!
      drawHeadBase('#1D4ED8', '#3B82F6', '#1E3A8A');
      px(-6, -18 + hy, 12, 4, c.hairColor); // hair poking out top!
      px(-5, -9 + hy, 10, 4, c.skinColor);
      px(-8 + es, -13 + hy, 16, 4, OUTLINE);
      px(-7 + es, -12 + hy, 14, 2, '#EF4444');
      px(-5 + es, -12 + hy, 6, 1, '#FCA5A5');
      break;

    case 'electro_star':
      // Electro classic yellow lightning-star mask!
      drawHeadBase('#15803D', '#22C55E', '#14532D');
      px(-12, -16 + hy, 5, 3, '#FACC15');
      px(7, -16 + hy, 5, 3, '#FACC15');
      px(-2, -23 + hy, 4, 6, '#FACC15');
      px(-11, -10 + hy, 4, 3, '#FACC15');
      px(7, -10 + hy, 4, 3, '#FACC15');
      px(-5, -13 + hy, 10, 7, c.skinColor);
      drawStandardEyes('#38BDF8');
      break;

    case 'goblin_hood':
      // Green Goblin purple cap + pointed green ears + yellow eyes!
      drawHeadBase('#22C55E', '#4ADE80', '#15803D');
      px(-13, -13 + hy, 5, 3, '#22C55E');
      px(8, -13 + hy, 5, 3, '#22C55E');
      px(-10, -20 + hy, 19, 6, '#7E22CE');
      px(-14, -18 + hy, 6, 4, '#6B21A8'); // trailing hood tail
      drawStandardEyes('#FACC15');
      px(-4 + es, -7 + hy, 8, 2, '#0F172A');
      break;

    case 'strange_hair':
      // Doctor Strange dark hair with white temples + goatee!
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-9, -19 + hy, 18, 5, '#0F172A');
      px(-9, -15 + hy, 2, 4, '#E2E8F0'); // iconic white temples!
      px(7, -15 + hy, 2, 4, '#E2E8F0');
      drawStandardEyes(c.eyeColor);
      // Goatee
      px(-3 + es, -7 + hy, 6, 2, '#0F172A');
      px(-1 + es, -6 + hy, 2, 2, '#0F172A');
      break;

    case 'groot_head':
      // Groot textured bark head + leafy green sprouts!
      drawHeadBase('#78350F', '#92400E', '#451A03');
      px(-7, -21 + hy, 3, 4, '#78350F');
      px(-2, -22 + hy, 4, 5, '#92400E');
      px(4, -21 + hy, 3, 4, '#78350F');
      px(-5, -22 + hy, 3, 2, '#22C55E');
      px(2, -23 + hy, 4, 2, '#4ADE80');
      px(-5 + es, -12 + hy, 3, 3, '#09090B');
      px(2 + es, -12 + hy, 3, 3, '#09090B');
      px(-4 + es, -12 + hy, 1, 1, '#FFFFFF');
      px(3 + es, -12 + hy, 1, 1, '#FFFFFF');
      break;

    case 'rocket_head':
      // Rocket Raccoon ears + mask + snout!
      drawHeadBase('#78350F', '#A16207', '#451A03');
      px(-9, -21 + hy, 4, 5, OUTLINE);
      px(-8, -20 + hy, 2, 3, '#CBD5E1');
      px(5, -21 + hy, 4, 5, OUTLINE);
      px(6, -20 + hy, 2, 3, '#CBD5E1');
      px(-7, -13 + hy, 14, 4, '#1E293B'); // raccoon mask
      drawStandardEyes('#F59E0B');
      px(-3 + es, -8 + hy, 6, 3, '#E2E8F0');
      px(-1 + es, -8 + hy, 2, 1, '#09090B');
      break;

    case 'rhino_helm':
      drawHeadBase('#64748B', '#94A3B8', '#334155');
      px(-1, -24 + hy, 4, 8, OUTLINE);
      px(0, -23 + hy, 2, 7, '#F1F5F9'); // huge rhino horn!
      px(-5, -12 + hy, 10, 6, '#EAC0A2');
      drawStandardEyes('#0F172A');
      break;

    case 'moon_hood':
      // Moon Knight stark white hood + shadowed face + glowing cyan/white eyes!
      px(-11, -21 + hy, 22, 17, OUTLINE);
      px(-10, -20 + hy, 20, 15, '#F8FAFC');
      px(-7, -16 + hy, 14, 10, '#0F172A');
      px(-5 + es, -12 + hy, 4, 2, '#38BDF8');
      px(1 + es, -12 + hy, 4, 2, '#38BDF8');
      px(-4 + es, -12 + hy, 2, 1, '#FFFFFF');
      px(2 + es, -12 + hy, 2, 1, '#FFFFFF');
      break;

    case 'kang_helm':
      // Kang blue face inside futuristic green/purple helm!
      drawHeadBase('#15803D', '#22C55E', '#14532D');
      px(-6, -15 + hy, 12, 9, '#38BDF8');
      px(-5, -15 + hy, 10, 2, '#BAE6FD');
      px(-6, -11 + hy, 12, 1, '#0284C7');
      drawStandardEyes('#FFFFFF', '#E0F2FE');
      break;

    case 'vision_head':
      // Vision crimson synthezoid face + yellow Mind Stone on forehead!
      drawHeadBase('#DC2626', '#EF4444', '#991B1B');
      px(-9, -17 + hy, 3, 8, '#15803D');
      px(6, -17 + hy, 3, 8, '#15803D');
      px(-2, -17 + hy, 4, 3, '#FDE047'); // Mind Stone!
      px(-1, -16 + hy, 2, 1, '#FFFFFF');
      drawStandardEyes('#38BDF8');
      break;

    case 'iron_fist_mask':
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-9, -18 + hy, 18, 9, '#EAB308');
      px(-13, -15 + hy, 5, 2, '#FACC15'); // flowing yellow mask ties
      px(-5 + es, -12 + hy, 4, 2, '#09090B');
      px(1 + es, -12 + hy, 4, 2, '#09090B');
      px(-4 + es, -12 + hy, 2, 1, '#FEF08A');
      px(2 + es, -12 + hy, 2, 1, '#FEF08A');
      break;

    case 'daredevil_mask':
      drawHeadBase('#991B1B', '#DC2626', '#450A0A');
      px(-6, -21 + hy, 2, 4, '#EF4444'); // little devil horns
      px(4, -21 + hy, 2, 4, '#EF4444');
      px(-5, -9 + hy, 10, 4, c.skinColor);
      px(-5 + es, -13 + hy, 4, 2, '#EF4444');
      px(1 + es, -13 + hy, 4, 2, '#EF4444');
      break;

    case 'deadpool_mask':
      drawHeadBase('#DC2626', '#EF4444', '#991B1B');
      px(-7 + es, -14 + hy, 6, 5, '#09090B');
      px(1 + es, -14 + hy, 6, 5, '#09090B');
      px(-5 + es, -13 + hy, 3, 2, '#FFFFFF');
      px(2 + es, -13 + hy, 3, 2, '#FFFFFF');
      break;

    case 'starlord_helm':
      drawHeadBase('#94A3B8', '#E2E8F0', '#475569');
      px(-7, -20 + hy, 14, 4, c.hairColor);
      px(-6 + es, -13 + hy, 4, 3, '#EF4444');
      px(2 + es, -13 + hy, 4, 3, '#EF4444');
      px(-5 + es, -8 + hy, 10, 3, '#334155');
      break;

    case 'falcon_goggles':
    case 'bucky_mask':
    case 'doc_ock_goggles':
    case 'vulture_visor':
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-9, -19 + hy, 18, 5, c.hairColor);
      if (c.headStyle === 'bucky_mask') {
        px(-8, -14 + hy, 16, 4, '#0F172A');
        drawStandardEyes(c.eyeColor);
      } else {
        px(-7 + es, -13 + hy, 14, 4, OUTLINE);
        px(-6 + es, -12 + hy, 5, 2, c.eyeColor);
        px(1 + es, -12 + hy, 5, 2, c.eyeColor);
      }
      break;

    case 'shocker_mask':
      drawHeadBase('#CA8A04', '#FACC15', '#854D0E');
      px(-8, -15 + hy, 16, 1, '#78350F');
      px(-8, -10 + hy, 16, 1, '#78350F');
      px(-5 + es, -13 + hy, 4, 2, '#FFFFFF');
      px(1 + es, -13 + hy, 4, 2, '#FFFFFF');
      break;

    case 'hulk_head':
      drawHeadBase('#22C55E', '#4ADE80', '#15803D');
      // Wild black Hulk hair
      px(-10, -20 + hy, 20, 5, '#09090B');
      px(-8, -16 + hy, 3, 2, '#09090B');
      px(5, -16 + hy, 3, 2, '#09090B');
      // Heavy brow + fierce eyes + roaring mouth
      px(-7 + es, -14 + hy, 14, 2, '#14532D');
      drawStandardEyes('#0F172A', '#FFFFFF');
      px(-5 + es, -8 + hy, 10, 3, '#09090B');
      px(-4 + es, -8 + hy, 8, 1, '#FFFFFF');
      break;

    case 'silver_head':
      drawHeadBase('#CBD5E1', '#FFFFFF', '#64748B');
      px(-6, -16 + hy, 4, 3, '#FFFFFF');
      px(-5 + es, -12 + hy, 4, 2, '#FFFFFF');
      px(1 + es, -12 + hy, 4, 2, '#FFFFFF');
      break;

    case 'human_long_hair':
      px(-11, -17 + hy, 22, 16, OUTLINE);
      px(-10, -16 + hy, 20, 14, c.hairColor);
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-10, -16 + hy, 3, 12, c.hairColor);
      px(7, -16 + hy, 3, 12, c.hairColor);
      px(-8, -18 + hy, 16, 4, c.hairColor);
      drawStandardEyes(c.eyeColor);
      break;

    default:
      // human_hero (Hawkeye, Punisher, Luke Cage, Drax, Sandman)
      drawHeadBase(c.skinColor, skinHi, skinShd);
      px(-9, -19 + hy, 18, 5, c.hairColor);
      drawStandardEyes(c.eyeColor);
      break;
  }

  // ==================== 5. CUSTOM HERO HOCKEY STICK & FRONT GLOVE (+ CLAWS) ====================
  ctx.save();
  ctx.translate(Math.round((9 + bulkW + leanX) * p), Math.round((2 + bobY) * p));
  ctx.rotate(stickAngle);
  // Grip & shaft
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-1.5 * p, -4.5 * p, 3.8 * p, 19 * p);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-0.5 * p, -3.5 * p, 1.8 * p, 3 * p);
  ctx.fillStyle = c.stickColor;
  ctx.fillRect(-0.5 * p, 0, 1.8 * p, 13.5 * p);
  ctx.fillStyle = tintHex(c.stickColor, 0.36);
  ctx.fillRect(-0.5 * p, 0, 0.7 * p, 12.5 * p);
  // Blade with crisp hockey tape
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-0.5 * p, 13 * p, 9.5 * p, 4 * p);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0.2 * p, 13.6 * p, 8 * p, 2.5 * p);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(2.6 * p, 13.6 * p, 1.6 * p, 2.5 * p);
  ctx.fillRect(5.6 * p, 13.6 * p, 1.4 * p, 2.5 * p);
  ctx.restore();

  // Front hand / glove
  px(7 + bulkW, -1, 5, 5, OUTLINE);
  px(8 + bulkW, 0, 3, 3, c.suitSecondary);
  px(8 + bulkW, 0, 2, 1, secHi);

  // Wolverine / Black Panther / Carnage claws!
  if (c.hasClaws) {
    px(12 + bulkW, -1, 4, 1, '#F8FAFC');
    px(12 + bulkW, 1, 5, 1, '#E2E8F0');
    px(12 + bulkW, 3, 4, 1, '#F8FAFC');
  }

  // Juggling mini puck in idle
  if (action === 'idle' && hero.animation.style === 'puck_juggle') {
    const puckBounce = -Math.abs(Math.sin(t * 9)) * 5;
    px(12, 10 + puckBounce, 4, 2.5, OUTLINE);
    px(13, 10.5 + puckBounce, 2, 1, '#38BDF8');
  }

  // Frozen crystal overlay
  if (options?.frozen) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.fillRect(-13 * p, -22 * p, 26 * p, 40 * p);
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = Math.max(1, p * 0.9);
    ctx.strokeRect(-13 * p, -22 * p, 26 * p, 40 * p);
  }

  // Shield dome overlay
  if (options?.hasShield) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = Math.max(2, p * 1.2);
    ctx.beginPath();
    ctx.arc(0, -1 * p, (19 + bulkW) * p, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Penalty exclamation badge
  if (options?.penalized) {
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-2.5 * p, -31 * p, 5 * p, 7 * p);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-0.8 * p, -30 * p, 1.6 * p, 3.5 * p);
    ctx.fillRect(-0.8 * p, -25.5 * p, 1.6 * p, 1.4 * p);
  }

  ctx.restore();
}
