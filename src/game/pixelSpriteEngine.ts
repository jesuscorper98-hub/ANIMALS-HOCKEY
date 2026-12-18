import type { AnimalPlayer } from '../types/game';

export type SpriteAction =
  | 'idle'
  | 'skate'
  | 'shoot'
  | 'tackle'
  | 'celebrate'
  | 'look_at_user'
  | 'ability';

const OUTLINE = '#09111F';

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
 * High-resolution 40x40 16-bit retro pixel-art animal hockey player renderer.
 * Features multi-tone shading, expressive eyes & brows, sculpted species traits,
 * V-neck laced hockey jerseys, padded gloves, reflective visors/cages, steel skate blades,
 * and unique animated motion per character.
 */
export function drawAnimalHockeySprite(
  ctx: CanvasRenderingContext2D,
  player: AnimalPlayer,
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
  const a = player.anatomy;
  const speed = player.animation.speed;
  const t = timeSec * speed;

  // Scale down unit slightly so 40x40 grid fits the exact same visual footprint with 35% higher detail!
  const p = pixelSize * 0.82;

  // Unique animation kinematics
  let bobY = 0;
  let leanX = 0;
  let stickAngle = 0.08;
  let skateStep = 0;
  let wingOffset = 0;
  let tailWag = 0;
  let headTiltY = 0;
  let pulseGlow = options?.abilityActive ? 1 : 0;
  const lookFront = action === 'look_at_user' || action === 'celebrate';
  const happyEyes = action === 'celebrate' || action === 'look_at_user';
  const fierceEyes = action === 'shoot' || action === 'tackle' || action === 'ability';

  if (action === 'skate') {
    skateStep = Math.sin(t * 14);
    bobY = -Math.abs(Math.sin(t * 14)) * 1.6;
    leanX = 1.2;
    stickAngle = Math.sin(t * 7) * 0.16;
    tailWag = Math.sin(t * 12) * 1.8;
    wingOffset = Math.sin(t * 14) * 1.8;
  } else if (action === 'shoot') {
    leanX = 2.4;
    stickAngle = -0.95;
    bobY = -1.2;
  } else if (action === 'tackle') {
    leanX = 3.5;
    bobY = 2.2;
    stickAngle = 0.72;
  } else if (action === 'celebrate') {
    bobY = -Math.abs(Math.sin(t * 10)) * 4.5;
    stickAngle = -1.28 + Math.sin(t * 14) * 0.28;
    wingOffset = Math.sin(t * 16) * 2.8;
  } else if (action === 'look_at_user') {
    bobY = -Math.abs(Math.sin(t * 8)) * 2.8;
    stickAngle = -0.82 + Math.sin(t * 12) * 0.34;
    headTiltY = -0.6;
    tailWag = Math.sin(t * 14) * 2.2;
    wingOffset = Math.sin(t * 14) * 2.2;
  } else {
    switch (player.animation.style) {
      case 'hop_cheer':
        bobY = -Math.max(0, Math.sin(t * 5)) * 3.6;
        stickAngle = -0.22 - Math.max(0, Math.sin(t * 5)) * 0.45;
        break;
      case 'stick_spin':
        bobY = Math.sin(t * 3.5) * 1;
        stickAngle = (t * 4.6) % (Math.PI * 2);
        break;
      case 'chest_beat':
        bobY = Math.sin(t * 6) * 1.3;
        headTiltY = Math.sin(t * 6) * 0.7;
        stickAngle = -0.45 + Math.sin(t * 12) * 0.24;
        break;
      case 'wing_flap':
        wingOffset = Math.sin(t * 9) * 2.8;
        bobY = -Math.abs(Math.sin(t * 4.5)) * 2.3;
        break;
      case 'tail_whip':
        tailWag = Math.sin(t * 9) * 2.8;
        bobY = Math.sin(t * 4) * 1.1;
        break;
      case 'roar_shake':
        leanX = Math.sin(t * 15) * (Math.sin(t * 2.1) > 0.35 ? 1.3 : 0);
        headTiltY = Math.sin(t * 2.1) > 0.35 ? -1.4 : 0;
        break;
      case 'ice_moonwalk':
        skateStep = Math.sin(t * 6.5);
        leanX = Math.sin(t * 3.2) * 1.8;
        break;
      case 'one_skate_balance':
        skateStep = 1;
        bobY = Math.sin(t * 3.5) * 1.5;
        stickAngle = Math.sin(t * 3.5) * 0.38;
        break;
      case 'puck_juggle':
        bobY = Math.sin(t * 5) * 0.9;
        stickAngle = -0.1 + Math.sin(t * 9) * 0.28;
        break;
      case 'frost_pulse':
        bobY = Math.sin(t * 3) * 1.4;
        pulseGlow = 0.5 + 0.35 * Math.sin(t * 4);
        break;
      case 'horn_charge':
        leanX = Math.max(0, Math.sin(t * 4.5)) * 2.4;
        headTiltY = Math.max(0, Math.sin(t * 4.5)) * 1.2;
        break;
      case 'slide_pose':
        leanX = Math.sin(t * 3.5) * 2.2;
        bobY = 1 + Math.sin(t * 7) * 0.7;
        break;
      case 'backflip_hop':
        bobY = -Math.abs(Math.sin(t * 4.2)) * 3.8;
        stickAngle = Math.sin(t * 8.4) * 0.52;
        break;
      case 'shadow_dash':
        leanX = Math.sin(t * 7) * 2;
        bobY = Math.cos(t * 7) * 0.9;
        break;
      case 'crown_glow':
        bobY = Math.sin(t * 3.2) * 1.6;
        pulseGlow = 0.65 + 0.3 * Math.sin(t * 5);
        stickAngle = -0.3 + Math.sin(t * 3.2) * 0.16;
        break;
      case 'tail_bounce':
        tailWag = Math.sin(t * 10) * 2.4;
        bobY = -Math.abs(Math.sin(t * 6.5)) * 2.5;
        break;
    }
  }

  // Rich 4-tone color ramps
  const jerseyBase = options?.teamTint ?? a.jerseyPrimary;
  const jerseyHi = tintHex(jerseyBase, 0.3);
  const jerseyMid = jerseyBase;
  const jerseyShd = shadeHex(jerseyBase, 0.7);
  const jerseyDeep = shadeHex(jerseyBase, 0.48);

  const furHi = tintHex(a.furPrimary, 0.28);
  const furMid = a.furPrimary;
  const furShd = shadeHex(a.furPrimary, 0.74);

  const helmetHi = tintHex(a.helmetColor, 0.36);
  const helmetMid = a.helmetColor;
  const helmetShd = shadeHex(a.helmetColor, 0.68);
  const helmetDeep = shadeHex(a.helmetColor, 0.46);

  const eyeHi = tintHex(a.eyeColor, 0.35);

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));

  // Crisp oval ice shadow + subtle skate ice glint
  ctx.fillStyle = 'rgba(7, 22, 44, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 15.5 * p, 11.5 * p, 3.8 * p, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ice spray pixels behind skates when skating fast
  if (action === 'skate') {
    const sprayX = -facing * 10 * p;
    ctx.fillStyle = 'rgba(240, 249, 255, 0.85)';
    ctx.fillRect(Math.round(sprayX), Math.round(13 * p), Math.round(2 * p), Math.round(2 * p));
    ctx.fillRect(
      Math.round(sprayX - facing * 3 * p),
      Math.round((11 + Math.sin(t * 20)) * p),
      Math.round(1.6 * p),
      Math.round(1.6 * p),
    );
  }

  // Ability / Legendary / Shield aura halo
  if (pulseGlow > 0 || options?.hasShield) {
    const auraColor = options?.hasShield ? '#38BDF8' : player.ability.color;
    ctx.save();
    ctx.globalAlpha = options?.abilityActive ? 0.42 : 0.22 * pulseGlow;
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * p, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Horizontal mirror based on facing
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

  // ==================== 1. TAIL & WINGS (BEHIND TORSO) ====================
  const ty = Math.round(tailWag);
  if (a.tailType === 'bushy') {
    px(-15, 1 + ty, 7, 7, OUTLINE);
    px(-14, 2 + ty, 5, 5, furMid);
    px(-14, 2 + ty, 3, 2, furHi);
    px(-13, 4 + ty, 3, 2, a.furSecondary);
  } else if (a.tailType === 'cat') {
    px(-15, 2 + ty, 6, 3, OUTLINE);
    px(-14, 3 + ty, 4, 2, furMid);
    px(-16, -2 + ty, 3, 5, OUTLINE);
    px(-15, -1 + ty, 2, 3, furHi);
  } else if (a.tailType === 'beaver') {
    px(-16, 4 + ty, 8, 5, OUTLINE);
    px(-15, 5 + ty, 6, 3, '#57534E');
    px(-14, 6 + ty, 1, 1, '#78716C');
    px(-12, 6 + ty, 1, 1, '#78716C');
  } else if (a.tailType === 'fin') {
    px(-16, 1 + ty, 7, 7, OUTLINE);
    px(-15, 2 + ty, 5, 5, furMid);
    px(-16, 0 + ty, 3, 3, a.furSecondary);
  } else if (a.tailType === 'feathers') {
    px(-15, 2 + ty, 7, 6, OUTLINE);
    px(-14, 3 + ty, 5, 4, a.furAccent);
    px(-15, 2 + ty, 3, 2, furHi);
  } else if (a.tailType === 'reptile' || a.tailType === 'dragon') {
    px(-17, 4 + ty, 9, 4, OUTLINE);
    px(-16, 5 + ty, 7, 2, furMid);
    px(-15, 3 + ty, 2, 2, a.furAccent);
    px(-12, 3 + ty, 2, 2, a.furAccent);
  } else if (a.tailType === 'tentacles') {
    px(-14, 5 + ty, 4, 7, OUTLINE);
    px(-13, 6 + ty, 2, 5, furMid);
    px(-10, 7 - ty, 3, 6, furHi);
    px(8, 6 + ty, 4, 6, furMid);
  } else if (a.tailType === 'short') {
    px(-12, 5 + ty, 4, 4, OUTLINE);
    px(-11, 6 + ty, 2, 2, a.furSecondary);
  }

  if (a.hasWings) {
    const wy = Math.round(wingOffset);
    // Layered feathered/ice back wing
    px(-16, -5 + wy, 7, 10, OUTLINE);
    px(-15, -4 + wy, 5, 8, furMid);
    px(-15, -4 + wy, 4, 3, furHi);
    px(-14, 1 + wy, 4, 3, a.furSecondary);
    // Front wing flare
    px(9, -4 - wy, 5, 8, OUTLINE);
    px(9, -3 - wy, 4, 6, furMid);
    px(10, -2 - wy, 2, 3, furHi);
  }

  // ==================== 2. HOCKEY SOCKS, BOOTS & STEEL SKATES ====================
  const leftLegY = skateStep > 0.22 ? -1.5 : 0;
  const rightLegY = skateStep < -0.22 ? -1.5 : 0;

  // Left leg & skate
  px(-8, 8 + leftLegY, 6, 7, OUTLINE);
  px(-7, 8 + leftLegY, 4, 3, jerseyMid); // sock
  px(-7, 9 + leftLegY, 4, 1, a.jerseySecondary); // sock stripe
  px(-7, 11 + leftLegY, 5, 3, '#1E293B'); // skate boot
  px(-6, 11 + leftLegY, 2, 1, '#F8FAFC'); // white laces
  px(-8, 14 + leftLegY, 7, 1, '#E2E8F0'); // holder
  px(-8, 15 + leftLegY, 8, 1, '#BAE6FD'); // gleaming steel blade

  // Right leg & skate
  px(2, 8 + rightLegY, 6, 7, OUTLINE);
  px(3, 8 + rightLegY, 4, 3, jerseyMid);
  px(3, 9 + rightLegY, 4, 1, a.jerseySecondary);
  px(3, 11 + rightLegY, 5, 3, '#1E293B');
  px(4, 11 + rightLegY, 2, 1, '#F8FAFC');
  px(2, 14 + rightLegY, 7, 1, '#E2E8F0');
  px(2, 15 + rightLegY, 8, 1, '#BAE6FD');

  // ==================== 3. PADDED HOCKEY PANTS & DETAILED JERSEY ====================
  // Padded hockey breezers (pants)
  px(-9, 4, 18, 5, OUTLINE);
  px(-8, 5, 16, 3, '#0F172A');
  px(-7, 5, 14, 1, '#1E293B');
  px(-8, 5, 1, 3, a.jerseySecondary); // side trim
  px(7, 5, 1, 3, a.jerseySecondary);

  // Full Hockey Jersey with broad shoulder pads
  px(-10, -4, 20, 9, OUTLINE);
  px(-9, -3, 18, 7, jerseyMid);
  // Sculpted shoulder pads highlight
  px(-9, -3, 18, 2, jerseyHi);
  px(-9, -1, 2, 5, jerseyShd);
  px(7, -1, 2, 5, jerseyShd);
  px(-8, 3, 16, 1, jerseyDeep);
  // Classic double hockey hem stripe
  px(-9, 1, 18, 2, a.jerseySecondary);
  px(-9, 2, 18, 1, a.helmetColor);
  // V-neck collar + laces
  px(-3, -3, 6, 2, a.jerseySecondary);
  px(-2, -3, 4, 2, '#0F172A');
  px(-1, -2, 2, 1, '#F8FAFC');
  // Center jersey crest / badge
  px(-3, -1, 6, 3, OUTLINE);
  px(-2, -1, 4, 2, a.jerseySecondary);
  px(-1, 0, 2, 1, a.helmetColor);

  // Back glove & sleeve
  px(-11, -1, 4, 5, OUTLINE);
  px(-10, 0, 2, 2, jerseyShd);
  px(-10, 2, 2, 2, helmetMid); // padded glove
  px(-10, 2, 1, 1, helmetHi);

  // ==================== 4. MANE (IF APPLICABLE) ====================
  const hy = Math.round(headTiltY);
  if (a.hasMane) {
    px(-11, -14 + hy, 22, 12, OUTLINE);
    px(-10, -13 + hy, 20, 10, a.furAccent);
    px(-9, -12 + hy, 18, 8, furMid);
    px(-9, -13 + hy, 4, 2, furHi);
    px(5, -13 + hy, 4, 2, furHi);
  }

  // ==================== 5. SCULPTED ANIMAL HEAD ====================
  // Rounded pixel head silhouette
  px(-9, -15 + hy, 18, 12, OUTLINE);
  px(-8, -14 + hy, 16, 10, furMid);
  // Top & cheek highlight + chin shadow
  px(-7, -14 + hy, 14, 2, furHi);
  px(-8, -6 + hy, 16, 2, furShd);
  // Subtle fluffy cheek accents
  px(-7, -8 + hy, 2, 2, a.furSecondary);
  px(5, -8 + hy, 2, 2, a.furSecondary);

  // Fur markings
  if (a.pattern === 'stripes') {
    px(-8, -11 + hy, 3, 1, a.furAccent);
    px(5, -11 + hy, 3, 1, a.furAccent);
    px(-8, -9 + hy, 3, 1, a.furAccent);
    px(5, -9 + hy, 3, 1, a.furAccent);
  } else if (a.pattern === 'spots') {
    px(-7, -11 + hy, 2, 2, a.furAccent);
    px(5, -10 + hy, 2, 2, a.furAccent);
    px(-6, -7 + hy, 2, 1, a.furAccent);
  } else if (a.pattern === 'mask') {
    px(-7, -11 + hy, 14, 4, a.furAccent);
  } else if (a.pattern === 'belly') {
    px(-5, -8 + hy, 10, 4, a.furSecondary);
  } else if (a.pattern === 'scar') {
    px(3, -12 + hy, 1, 5, '#EF4444');
    px(4, -10 + hy, 1, 2, '#FCA5A5');
  }

  // ==================== 6. SPECIES EARS ====================
  if (a.earType === 'round') {
    px(-10, -19 + hy, 5, 5, OUTLINE);
    px(-9, -18 + hy, 3, 3, furMid);
    px(-8, -17 + hy, 2, 2, a.furSecondary);
    px(5, -19 + hy, 5, 5, OUTLINE);
    px(6, -18 + hy, 3, 3, furMid);
    px(6, -17 + hy, 2, 2, a.furSecondary);
  } else if (a.earType === 'pointed' || a.earType === 'cat') {
    px(-9, -20 + hy, 5, 6, OUTLINE);
    px(-8, -19 + hy, 3, 4, furMid);
    px(-7, -18 + hy, 2, 3, a.furSecondary);
    px(4, -20 + hy, 5, 6, OUTLINE);
    px(5, -19 + hy, 3, 4, furMid);
    px(5, -18 + hy, 2, 3, a.furSecondary);
  } else if (a.earType === 'long_rabbit') {
    px(-8, -25 + hy, 4, 10, OUTLINE);
    px(-7, -24 + hy, 2, 8, furHi);
    px(-7, -22 + hy, 1, 5, a.furAccent);
    px(4, -25 + hy, 4, 10, OUTLINE);
    px(5, -24 + hy, 2, 8, furHi);
    px(5, -22 + hy, 1, 5, a.furAccent);
  } else if (a.earType === 'floppy') {
    px(-12, -13 + hy, 4, 8, OUTLINE);
    px(-11, -12 + hy, 2, 6, furMid);
    px(-11, -12 + hy, 1, 3, furHi);
    px(8, -13 + hy, 4, 8, OUTLINE);
    px(9, -12 + hy, 2, 6, furMid);
    px(9, -12 + hy, 1, 3, furHi);
  } else if (a.earType === 'tufted') {
    px(-9, -20 + hy, 4, 6, OUTLINE);
    px(-8, -19 + hy, 2, 4, furMid);
    px(-9, -22 + hy, 2, 2, a.furAccent);
    px(5, -20 + hy, 4, 6, OUTLINE);
    px(6, -19 + hy, 2, 4, furMid);
    px(7, -22 + hy, 2, 2, a.furAccent);
  } else if (a.earType === 'fin') {
    px(-3, -22 + hy, 6, 7, OUTLINE);
    px(-2, -21 + hy, 4, 5, furMid);
    px(-1, -21 + hy, 2, 3, furHi);
  }

  // ==================== 7. CUSTOMIZED PRO HOCKEY HELMET ====================
  // Rounded helmet shell
  px(-10, -18 + hy, 20, 6, OUTLINE);
  px(-9, -17 + hy, 18, 5, helmetMid);
  // Glossy specular top band & vents
  px(-8, -17 + hy, 16, 1, helmetHi);
  px(-6, -16 + hy, 3, 1, helmetHi);
  px(-7, -15 + hy, 2, 1, helmetDeep); // air vent left
  px(5, -15 + hy, 2, 1, helmetDeep); // air vent right
  // Lower helmet shadow rim
  px(-9, -13 + hy, 18, 1, helmetShd);
  // Center racing stripe on helmet
  px(-2, -18 + hy, 4, 5, a.jerseySecondary);
  px(-1, -17 + hy, 2, 1, '#FFFFFF');
  // Side ear shields + chinstrap
  px(-10, -13 + hy, 2, 5, helmetDeep);
  px(8, -13 + hy, 2, 5, helmetDeep);

  // ==================== 8. EXPRESSIVE EYES & SNOUT ====================
  const eyeShift = lookFront ? 0 : 1;

  if (happyEyes) {
    // Cheerful sparkling eyes when looking at user or celebrating!
    px(-6 + eyeShift, -11 + hy, 4, 4, OUTLINE);
    px(2 + eyeShift, -11 + hy, 4, 4, OUTLINE);
    px(-5 + eyeShift, -10 + hy, 3, 3, '#FFFFFF');
    px(2 + eyeShift, -10 + hy, 3, 3, '#FFFFFF');
    px(-4 + eyeShift, -10 + hy, 2, 2, a.eyeColor);
    px(3 + eyeShift, -10 + hy, 2, 2, a.eyeColor);
    px(-5 + eyeShift, -10 + hy, 1, 1, '#FFFFFF');
    px(2 + eyeShift, -10 + hy, 1, 1, '#FFFFFF');
    px(-3 + eyeShift, -8 + hy, 1, 1, eyeHi);
    px(4 + eyeShift, -8 + hy, 1, 1, eyeHi);
  } else {
    // Sharp 2-tone eyes with double specular pixel glint
    px(-6 + eyeShift, -11 + hy, 4, 4, OUTLINE);
    px(2 + eyeShift, -11 + hy, 4, 4, OUTLINE);
    px(-5 + eyeShift, -10 + hy, 3, 3, '#FFFFFF');
    px(2 + eyeShift, -10 + hy, 3, 3, '#FFFFFF');
    px(-4 + eyeShift, -10 + hy, 2, 3, a.eyeColor);
    px(3 + eyeShift, -10 + hy, 2, 3, a.eyeColor);
    px(-4 + eyeShift, -9 + hy, 1, 1, '#09111F'); // pupil
    px(3 + eyeShift, -9 + hy, 1, 1, '#09111F');
    px(-5 + eyeShift, -10 + hy, 1, 1, '#FFFFFF'); // glint
    px(2 + eyeShift, -10 + hy, 1, 1, '#FFFFFF');

    // Determined eyebrows when shooting / tackling!
    if (fierceEyes) {
      px(-6 + eyeShift, -12 + hy, 4, 1, OUTLINE);
      px(2 + eyeShift, -12 + hy, 4, 1, OUTLINE);
    }
  }

  // Sculpted Snout / Beak / Trunk / Tusks
  const sx = lookFront ? 0 : 1;
  if (a.snoutType === 'duck_bill') {
    px(-3 + sx, -7 + hy, 8, 4, OUTLINE);
    px(-2 + sx, -6 + hy, 6, 2, '#F59E0B');
    px(-1 + sx, -6 + hy, 4, 1, '#FDE047');
  } else if (a.snoutType === 'beak_short' || a.snoutType === 'beak_hook') {
    px(-3 + sx, -7 + hy, 6, 4, OUTLINE);
    px(-2 + sx, -6 + hy, 4, 2, '#FACC15');
    px(-1 + sx, -6 + hy, 2, 1, '#FEF08A');
    if (a.snoutType === 'beak_hook') px(1 + sx, -5 + hy, 2, 2, '#EA580C');
  } else if (a.snoutType === 'snout_pig') {
    px(-4 + sx, -7 + hy, 8, 4, OUTLINE);
    px(-3 + sx, -6 + hy, 6, 2, '#F472B6');
    px(-2 + sx, -6 + hy, 1, 1, '#831843');
    px(1 + sx, -6 + hy, 1, 1, '#831843');
  } else if (a.snoutType === 'trunk') {
    px(-2 + sx, -7 + hy, 5, 8, OUTLINE);
    px(-1 + sx, -6 + hy, 3, 6, furMid);
    px(-5 + sx, -5 + hy, 3, 5, OUTLINE);
    px(-4 + sx, -4 + hy, 2, 4, '#FEF3C7');
    px(2 + sx, -5 + hy, 3, 5, OUTLINE);
    px(3 + sx, -4 + hy, 2, 4, '#FEF3C7');
  } else if (a.snoutType === 'tusks') {
    px(-4 + sx, -7 + hy, 8, 3, a.furSecondary);
    px(-4 + sx, -5 + hy, 2, 5, '#F8FAFC');
    px(2 + sx, -5 + hy, 2, 5, '#F8FAFC');
    px(-1 + sx, -7 + hy, 2, 1, '#0F172A');
  } else if (a.snoutType === 'fangs' || a.snoutType === 'shark') {
    px(-4 + sx, -7 + hy, 8, 4, a.furSecondary);
    px(-3 + sx, -5 + hy, 1, 2, '#FFFFFF');
    px(2 + sx, -5 + hy, 1, 2, '#FFFFFF');
    px(-1 + sx, -7 + hy, 2, 2, '#0F172A');
  } else if (a.snoutType === 'reptile') {
    px(-3 + sx, -7 + hy, 9, 4, OUTLINE);
    px(-2 + sx, -6 + hy, 7, 2, furMid);
    px(-1 + sx, -5 + hy, 1, 1, '#FFFFFF');
    px(2 + sx, -5 + hy, 1, 1, '#FFFFFF');
  } else {
    px(-4 + sx, -7 + hy, 8, 4, a.furSecondary);
    px(-1 + sx, -7 + hy, 2, 2, '#0F172A');
    px(-1 + sx, -7 + hy, 1, 1, '#64748B'); // nose highlight
  }

  // Helmet Visor / Cage overlay over eyes
  if (a.helmetStyle === 'visor' || a.helmetStyle === 'pro_aero') {
    ctx.save();
    ctx.globalAlpha = 0.36;
    px(-7, -12 + hy, 14, 4, a.visorColor);
    ctx.restore();
    px(-6, -12 + hy, 4, 1, '#FFFFFF');
    px(-5, -11 + hy, 2, 1, '#E0F2FE');
  } else if (a.helmetStyle === 'cage') {
    px(-7, -10 + hy, 14, 1, '#CBD5E1');
    px(-7, -7 + hy, 14, 1, '#94A3B8');
    px(-4, -12 + hy, 1, 7, '#E2E8F0');
    px(0, -12 + hy, 1, 7, '#E2E8F0');
    px(4, -12 + hy, 1, 7, '#E2E8F0');
  }

  // Horns / Antlers / Crown / Crest poking cleanly through helmet
  if (a.hornType === 'bull') {
    px(-14, -20 + hy, 5, 4, OUTLINE);
    px(-13, -19 + hy, 4, 2, '#F8FAFC');
    px(-13, -19 + hy, 2, 1, '#CBD5E1');
    px(9, -20 + hy, 5, 4, OUTLINE);
    px(9, -19 + hy, 4, 2, '#F8FAFC');
  } else if (a.hornType === 'antlers') {
    px(-11, -24 + hy, 3, 7, '#78350F');
    px(-14, -22 + hy, 4, 2, '#B45309');
    px(8, -24 + hy, 3, 7, '#78350F');
    px(10, -22 + hy, 4, 2, '#B45309');
  } else if (a.hornType === 'ram') {
    px(-13, -18 + hy, 4, 6, OUTLINE);
    px(-12, -17 + hy, 2, 4, '#E2E8F0');
    px(9, -18 + hy, 4, 6, OUTLINE);
    px(10, -17 + hy, 2, 4, '#E2E8F0');
  } else if (a.hornType === 'rhino') {
    px(2, -21 + hy, 4, 6, OUTLINE);
    px(3, -20 + hy, 2, 5, '#F1F5F9');
  } else if (a.hornType === 'narwhal') {
    px(-1, -26 + hy, 3, 10, OUTLINE);
    px(0, -25 + hy, 1, 8, '#FDE047');
    px(0, -23 + hy, 1, 1, '#FFFFFF');
    px(0, -20 + hy, 1, 1, '#FFFFFF');
    px(0, -17 + hy, 1, 1, '#FFFFFF');
  } else if (a.hornType === 'dragon') {
    px(-10, -23 + hy, 4, 7, OUTLINE);
    px(-9, -22 + hy, 2, 5, '#FBBF24');
    px(-9, -22 + hy, 1, 2, '#FEF08A');
    px(6, -23 + hy, 4, 7, OUTLINE);
    px(7, -22 + hy, 2, 5, '#FBBF24');
  } else if (a.hornType === 'crown') {
    px(-6, -22 + hy, 12, 5, OUTLINE);
    px(-5, -21 + hy, 10, 3, '#F59E0B');
    px(-5, -23 + hy, 2, 3, '#FDE047');
    px(-1, -24 + hy, 2, 4, '#FDE047');
    px(3, -23 + hy, 2, 3, '#FDE047');
    px(-1, -20 + hy, 2, 1, '#38BDF8');
  } else if (a.hornType === 'crest') {
    px(-3, -22 + hy, 6, 5, OUTLINE);
    px(-2, -21 + hy, 4, 4, a.furAccent);
    px(-1, -21 + hy, 2, 2, '#FFFFFF');
  }

  // ==================== 9. PRO HOCKEY STICK & FRONT GLOVE ====================
  ctx.save();
  ctx.translate(Math.round((8 + leanX) * p), Math.round((2 + bobY) * p));
  ctx.rotate(stickAngle);
  // Top grip tape
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-1.5 * p, -4 * p, 3.5 * p, 17 * p);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-0.5 * p, -3 * p, 1.8 * p, 3 * p);
  // Shaft with highlight
  ctx.fillStyle = a.stickColor;
  ctx.fillRect(-0.5 * p, 0, 1.8 * p, 12 * p);
  ctx.fillStyle = tintHex(a.stickColor, 0.35);
  ctx.fillRect(-0.5 * p, 0, 0.7 * p, 11 * p);
  // Curved hockey blade with white grip tape stripes
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-0.5 * p, 11.5 * p, 9 * p, 3.8 * p);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(0.2 * p, 12.2 * p, 7.6 * p, 2.3 * p);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(2.5 * p, 12.2 * p, 1.5 * p, 2.3 * p);
  ctx.fillRect(5.2 * p, 12.2 * p, 1.4 * p, 2.3 * p);
  ctx.restore();

  // Front hockey glove gripping stick
  px(6, -1, 5, 5, OUTLINE);
  px(7, 0, 3, 3, helmetMid);
  px(7, 0, 2, 1, helmetHi);
  px(7, 2, 3, 1, a.jerseySecondary);

  // Juggling mini puck during idle animation
  if (action === 'idle' && player.animation.style === 'puck_juggle') {
    const puckBounce = -Math.abs(Math.sin(t * 9)) * 4.5;
    px(10, 9 + puckBounce, 4, 2.5, OUTLINE);
    px(11, 9.5 + puckBounce, 2, 1, '#38BDF8');
  }

  // Frozen ice-block overlay
  if (options?.frozen) {
    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.fillRect(-11 * p, -18 * p, 22 * p, 33 * p);
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = Math.max(1, p * 0.9);
    ctx.strokeRect(-11 * p, -18 * p, 22 * p, 33 * p);
  }

  // Active shield ring
  if (options?.hasShield) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = Math.max(2, p * 1.2);
    ctx.beginPath();
    ctx.arc(0, -1 * p, 17.5 * p, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Penalty indicator
  if (options?.penalized) {
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-2.5 * p, -27 * p, 5 * p, 7 * p);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-0.8 * p, -26 * p, 1.6 * p, 3.5 * p);
    ctx.fillRect(-0.8 * p, -21.5 * p, 1.6 * p, 1.4 * p);
  }

  ctx.restore();
}
