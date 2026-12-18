import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Home,
  Zap,
  ShieldAlert,
  Snowflake,
  ArrowUpCircle,
  RefreshCw,
  Gamepad2,
} from 'lucide-react';
import { RARITY_META } from '../data/animals';
import type {
  AnimalPlayer,
  LineupSlot,
  MatchSummaryData,
  Rarity,
  RefereeVerdict,
} from '../types/game';
import { drawAnimalHockeySprite, type SpriteAction } from '../game/pixelSpriteEngine';
import { soundEngine } from '../game/soundEngine';

interface HockeyMatchScreenProps {
  playerTeam: AnimalPlayer[];
  playerLineup: LineupSlot[];
  aiTeam: AnimalPlayer[];
  difficulty: Rarity;
  forcePaused?: boolean;
  onFinishMatch: (summary: MatchSummaryData) => void;
  onExitToMenu: () => void;
}

// Large ice rink world dimensions (intentionally larger than camera view)
const WORLD_W = 2000;
const WORLD_H = 1040;
const RINK_PAD_X = 90;
const RINK_PAD_Y = 70;
const ICE_LEFT = RINK_PAD_X;
const ICE_RIGHT = WORLD_W - RINK_PAD_X;
const ICE_TOP = RINK_PAD_Y;
const ICE_BOTTOM = WORLD_H - RINK_PAD_Y;
const GOAL_DEPTH = 48;
const GOAL_HALF_H = 92;
const GOAL_LINE_LEFT = ICE_LEFT + 95;
const GOAL_LINE_RIGHT = ICE_RIGHT - 95;

// Wider horizontal logical camera view => shows more of the rink in mandatory landscape while keeping identical FOV across PC, Tablet & Mobile!
const CAM_VIEW_W = 1240;
const CAM_VIEW_H = 670;

const MATCH_TOTAL_SEC = 180; // 3:00 total
const HALFTIME_SEC = 90; // 1:30 automatic break

interface SkaterEntity {
  id: string;
  data: AnimalPlayer;
  team: 'player' | 'ai';
  slotIdx: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  homeX: number;
  homeY: number;
  stamina: number; // 0..100
  abilityCharge: number; // 0..100
  abilityUntil: number;
  shieldUntil: number;
  frozenUntil: number;
  stunUntil: number;
  tackleUntil: number;
  tackleCooldownUntil: number;
  tackleDirX: number;
  tackleDirY: number;
  tackleHitDone: boolean;
  shootAnimUntil: number;
  penalizedUntil: number;
  pickupLockUntil: number;
  warnings: number;
}

interface PuckEntity {
  x: number;
  y: number;
  z: number; // elevation height above ice!
  vx: number;
  vy: number;
  vz: number;
  ownerId: string | null;
  lastTouchTeam: 'player' | 'ai' | null;
  lastTouchName: string;
  trail: Array<{ x: number; y: number; z: number; color: string }>;
}

interface IceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface JoystickState {
  active: boolean;
  pointerId: number | null;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
  dx: number; // -1..1
  dy: number; // -1..1
  magnitude: number;
  chargeStart: number;
}

interface RefereeBanner {
  status: 'reviewing' | 'foul' | 'clean' | 'error';
  headline: string;
  detail: string;
  expiresAt: number;
}

const INFRACTION_LABELS: Record<string, string> = {
  clean_check: 'Entrada Limpia',
  tripping: 'Zancadilla (Tripping)',
  boarding: 'Carga contra la Valla',
  charging: 'Carga Excesiva',
  interference: 'Interferencia sin Disco',
};

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function HockeyMatchScreen({
  playerTeam,
  playerLineup,
  aiTeam,
  difficulty,
  forcePaused = false,
  onFinishMatch,
  onExitToMenu,
}: HockeyMatchScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Device detection (touch mobile/tablet vs PC keyboard+mouse) with optional preview toggle
  const [isTouchMode, setIsTouchMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0 ||
      window.innerWidth < 860
    );
  });

  // React UI overlays synced from game loop
  const [paused, setPaused] = useState(false);
  const [halftimeOpen, setHalftimeOpen] = useState(false);
  const [hudState, setHudState] = useState({
    clockSec: MATCH_TOTAL_SEC,
    half: 1 as 1 | 2,
    playerSide: 'left' as 'left' | 'right',
    playerGoals: 0,
    aiGoals: 0,
    controlledName: playerTeam[0]?.name ?? '',
    controlledAbilityName: playerTeam[0]?.ability.name ?? '',
    controlledAbilityCharge: 0,
    controlledAbilityColor: '#38BDF8',
    controlledStamina: 100,
    hasPuck: false,
    lobMode: false,
    goalBanner: null as { scorer: string; team: 'player' | 'ai' } | null,
    refereeBanner: null as RefereeBanner | null,
  });

  // Virtual joystick visual state for mobile overlay
  const [leftJoyVis, setLeftJoyVis] = useState<JoystickState>({
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    currX: 0,
    currY: 0,
    dx: 0,
    dy: 0,
    magnitude: 0,
    chargeStart: 0,
  });
  const [rightJoyVis, setRightJoyVis] = useState<JoystickState>({
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    currX: 0,
    currY: 0,
    dx: 0,
    dy: 0,
    magnitude: 0,
    chargeStart: 0,
  });

  // Mutable simulation state stored in ref for rock-solid 60fps loop
  const simRef = useRef<{
    skaters: SkaterEntity[];
    puck: PuckEntity;
    particles: IceParticle[];
    controlledId: string;
    clockSec: number;
    half: 1 | 2;
    halftimeTriggered: boolean;
    playerSide: 'left' | 'right';
    playerGoals: number;
    aiGoals: number;
    goalFreezeUntil: number;
    goalBanner: { scorer: string; team: 'player' | 'ai' } | null;
    refereeBanner: RefereeBanner | null;
    refereeBusy: boolean;
    camX: number;
    camY: number;
    // Input state
    keys: Set<string>;
    sprintHeld: boolean;
    lobToggle: boolean;
    mouseAiming: boolean;
    mouseAimStart: number;
    mouseWorldX: number;
    mouseWorldY: number;
    mouseScreenX: number;
    mouseScreenY: number;
    leftJoy: JoystickState;
    rightJoy: JoystickState;
    // Match telemetry
    shotsTaken: number;
    cleanTackles: number;
    foulsCommitted: number;
    abilitiesUsed: number;
    playerPossessionTicks: number;
    totalPossessionTicks: number;
    goalScorers: Array<{ playerName: string; team: 'player' | 'ai'; clock: string }>;
    finished: boolean;
    paused: boolean;
    halftimeOpen: boolean;
  } | null>(null);

  // Sync React pause/halftime/portrait-lock into simRef
  useEffect(() => {
    if (simRef.current) {
      simRef.current.paused = paused || forcePaused;
      simRef.current.halftimeOpen = halftimeOpen;
    }
  }, [paused, forcePaused, halftimeOpen]);

  // Build home positions for a side ('left' or 'right') using player's tactical Lineup coordinates!
  const computeHomePositions = useCallback(
    (side: 'left' | 'right', isPlayerTeam: boolean, idx: number) => {
      const halfSpan = (WORLD_W / 2 - (GOAL_LINE_LEFT + 18));
      let normX = 0.25;
      let normY = 0.5;
      if (isPlayerTeam && playerLineup[idx]) {
        normX = playerLineup[idx].x;
        normY = playerLineup[idx].y;
      } else {
        // Balanced AI formation mirroring classic 1-1-1-2 hockey structure
        const aiDefaults = [
          { x: 0.12, y: 0.5 },
          { x: 0.34, y: 0.3 },
          { x: 0.38, y: 0.72 },
          { x: 0.66, y: 0.35 },
          { x: 0.72, y: 0.65 },
        ];
        normX = aiDefaults[idx]?.x ?? 0.5;
        normY = aiDefaults[idx]?.y ?? 0.5;
      }

      const x =
        side === 'left'
          ? GOAL_LINE_LEFT + 22 + normX * halfSpan
          : GOAL_LINE_RIGHT - 22 - normX * halfSpan;
      const y = ICE_TOP + 60 + normY * (ICE_BOTTOM - ICE_TOP - 120);
      return { x, y };
    },
    [playerLineup],
  );

  // Reset skaters & puck to faceoff positions
  const resetFaceoff = useCallback(
    (side: 'left' | 'right', clearPenalties = false) => {
      const sim = simRef.current;
      if (!sim) return;
      const aiSide = side === 'left' ? 'right' : 'left';
      for (const s of sim.skaters) {
        const teamSide = s.team === 'player' ? side : aiSide;
        const pos = computeHomePositions(teamSide, s.team === 'player', s.slotIdx);
        s.homeX = pos.x;
        s.homeY = pos.y;
        s.x = pos.x;
        s.y = pos.y;
        s.vx = 0;
        s.vy = 0;
        s.facing = teamSide === 'left' ? 1 : -1;
        s.stunUntil = 0;
        s.tackleUntil = 0;
        if (clearPenalties) s.penalizedUntil = 0;
      }
      sim.puck.x = WORLD_W / 2;
      sim.puck.y = WORLD_H / 2;
      sim.puck.z = 0;
      sim.puck.vx = 0;
      sim.puck.vy = 0;
      sim.puck.vz = 0;
      sim.puck.ownerId = null;
      sim.puck.trail = [];
    },
    [computeHomePositions],
  );

  // Initialize simulation once
  const initSimulation = useCallback(() => {
    const startSide: 'left' | 'right' = 'left';
    const skaters: SkaterEntity[] = [];

    playerTeam.forEach((p, idx) => {
      const pos = computeHomePositions(startSide, true, idx);
      skaters.push({
        id: `p-${idx}-${p.id}`,
        data: p,
        team: 'player',
        slotIdx: idx,
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        facing: 1,
        homeX: pos.x,
        homeY: pos.y,
        stamina: 100,
        abilityCharge: 35,
        abilityUntil: 0,
        shieldUntil: 0,
        frozenUntil: 0,
        stunUntil: 0,
        tackleUntil: 0,
        tackleCooldownUntil: 0,
        tackleDirX: 1,
        tackleDirY: 0,
        tackleHitDone: false,
        shootAnimUntil: 0,
        penalizedUntil: 0,
        pickupLockUntil: 0,
        warnings: 0,
      });
    });

    aiTeam.forEach((p, idx) => {
      const pos = computeHomePositions('right', false, idx);
      skaters.push({
        id: `ai-${idx}-${p.id}`,
        data: p,
        team: 'ai',
        slotIdx: idx,
        x: pos.x,
        y: pos.y,
        vx: 0,
        vy: 0,
        facing: -1,
        homeX: pos.x,
        homeY: pos.y,
        stamina: 100,
        abilityCharge: 25,
        abilityUntil: 0,
        shieldUntil: 0,
        frozenUntil: 0,
        stunUntil: 0,
        tackleUntil: 0,
        tackleCooldownUntil: 0,
        tackleDirX: -1,
        tackleDirY: 0,
        tackleHitDone: false,
        shootAnimUntil: 0,
        penalizedUntil: 0,
        pickupLockUntil: 0,
        warnings: 0,
      });
    });

    // Pick forward-most player initially
    const initialControlled =
      skaters
        .filter((s) => s.team === 'player')
        .sort((a, b) => b.x - a.x)[0]?.id ?? skaters[0].id;

    const emptyJoy: JoystickState = {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      currX: 0,
      currY: 0,
      dx: 0,
      dy: 0,
      magnitude: 0,
      chargeStart: 0,
    };

    simRef.current = {
      skaters,
      puck: {
        x: WORLD_W / 2,
        y: WORLD_H / 2,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        ownerId: null,
        lastTouchTeam: null,
        lastTouchName: '',
        trail: [],
      },
      particles: [],
      controlledId: initialControlled,
      clockSec: MATCH_TOTAL_SEC,
      half: 1,
      halftimeTriggered: false,
      playerSide: startSide,
      playerGoals: 0,
      aiGoals: 0,
      goalFreezeUntil: 0,
      goalBanner: null,
      refereeBanner: null,
      refereeBusy: false,
      camX: WORLD_W / 2,
      camY: WORLD_H / 2,
      keys: new Set(),
      sprintHeld: false,
      lobToggle: false,
      mouseAiming: false,
      mouseAimStart: 0,
      mouseWorldX: WORLD_W / 2,
      mouseWorldY: WORLD_H / 2,
      mouseScreenX: 0,
      mouseScreenY: 0,
      leftJoy: { ...emptyJoy },
      rightJoy: { ...emptyJoy },
      shotsTaken: 0,
      cleanTackles: 0,
      foulsCommitted: 0,
      abilitiesUsed: 0,
      playerPossessionTicks: 0,
      totalPossessionTicks: 0,
      goalScorers: [],
      finished: false,
      paused: false,
      halftimeOpen: false,
    };
  }, [playerTeam, aiTeam, computeHomePositions]);

  useEffect(() => {
    initSimulation();
  }, [initSimulation]);

  // Spawn snow/ice burst particles
  const spawnParticles = useCallback(
    (x: number, y: number, color: string, count = 10, speed = 130) => {
      const sim = simRef.current;
      if (!sim) return;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.5;
        const spd = speed * (0.4 + Math.random() * 0.7);
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color,
          size: 3 + Math.floor(Math.random() * 4),
        });
      }
    },
    [],
  );

  // Trigger Gemini Decision 2 Referee Review on hard slide tackles!
  const requestRefereeDecision = useCallback(
    async (
      tackler: SkaterEntity,
      victim: SkaterEntity,
      victimHadPuck: boolean,
      hitFromBehind: boolean,
      hitNearBoards: boolean,
      touchedPuckFirst: boolean,
      impactSpeedRatio: number,
    ) => {
      const sim = simRef.current;
      if (!sim || sim.refereeBusy) return;
      sim.refereeBusy = true;

      const now = performance.now();
      sim.refereeBanner = {
        status: 'reviewing',
        headline: 'ÁRBITRO REVISANDO ENTRADA...',
        detail: `${tackler.data.name} sobre ${victim.data.name}`,
        expiresAt: now + 5000,
      };

      try {
        const res = await fetch('/api/decisions/referee-foul', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tacklerName: tackler.data.name,
            tacklerStrength: tackler.data.stats.strength,
            victimName: victim.data.name,
            victimHadPuck,
            hitFromBehind,
            hitNearBoards,
            touchedPuckFirst,
            impactSpeedRatio: Number(impactSpeedRatio.toFixed(2)),
            priorWarnings: tackler.warnings,
            matchClock: formatClock(sim.clockSec),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Error del árbitro de decisiones.');
        }

        const verdict = data as RefereeVerdict;
        const doneNow = performance.now();

        if (verdict.isFoul) {
          soundEngine.playWhistle();
          if (tackler.team === 'player') {
            sim.foulsCommitted += 1;
          }
          const penaltySec = verdict.severityScore >= 2.4 ? 9 : 5;
          tackler.penalizedUntil = doneNow + penaltySec * 1000;
          tackler.warnings += 1;

          // Award free hit / falta to the victim's team at the infraction spot
          sim.puck.ownerId = victim.id;
          if (victim.team === 'player') {
            sim.controlledId = victim.id;
            sim.mouseAiming = false;
          }
          sim.puck.x = victim.x;
          sim.puck.y = victim.y;
          sim.puck.z = 0;
          sim.puck.vx = 0;
          sim.puck.vy = 0;
          sim.puck.vz = 0;
          victim.stunUntil = 0;

          // Push tackler team back slightly for the free hit
          for (const s of sim.skaters) {
            if (s.team === tackler.team) {
              const d = Math.hypot(s.x - victim.x, s.y - victim.y);
              if (d < 150) {
                const ang = Math.atan2(s.y - victim.y, s.x - victim.x);
                s.x = Math.max(ICE_LEFT + 30, Math.min(ICE_RIGHT - 30, victim.x + Math.cos(ang) * 165));
                s.y = Math.max(ICE_TOP + 30, Math.min(ICE_BOTTOM - 30, victim.y + Math.sin(ang) * 165));
              }
            }
          }

          sim.refereeBanner = {
            status: 'foul',
            headline: `¡FALTA! ${INFRACTION_LABELS[verdict.infractionType] ?? verdict.infractionType}`,
            detail: `${tackler.data.name} penalizado ${penaltySec}s · Certeza ${Math.round(verdict.foulProbability * 100)}%`,
            expiresAt: doneNow + 3600,
          };
        } else {
          if (tackler.team === 'player') {
            sim.cleanTackles += 1;
            tackler.abilityCharge = Math.min(100, tackler.abilityCharge + 18);
          }
          sim.refereeBanner = {
            status: 'clean',
            headline: 'ENTRADA LIMPIA · ¡SIGUE EL JUEGO!',
            detail: `Árbitro: ${INFRACTION_LABELS[verdict.infractionType] ?? 'Limpia'} (${Math.round((1 - verdict.foulProbability) * 100)}% legal)`,
            expiresAt: doneNow + 2400,
          };
        }
      } catch (err) {
        const errNow = performance.now();
        sim.refereeBanner = {
          status: 'error',
          headline: 'REVISIÓN ARBITRAL NO DISPONIBLE',
          detail: err instanceof Error ? err.message : 'Error al contactar con el árbitro.',
          expiresAt: errNow + 3000,
        };
      } finally {
        if (simRef.current) simRef.current.refereeBusy = false;
      }
    },
    [],
  );

  // Execute Shot or Pass with Power Ratio [0..1] and optional Elevation (lob)
  const firePuck = useCallback(
    (
      shooter: SkaterEntity,
      dirX: number,
      dirY: number,
      powerRatio: number,
      elevate: boolean,
    ) => {
      const sim = simRef.current;
      if (!sim || sim.puck.ownerId !== shooter.id) return;
      const now = performance.now();

      const len = Math.hypot(dirX, dirY) || 1;
      let nx = dirX / len;
      let ny = dirY / len;

      // Shooting stat reduces scatter (placement accuracy) and increases speed
      const shootStat = shooter.data.stats.shooting; // 40..99
      const maxScatter = ((105 - shootStat) / 100) * 0.14;
      const angle = Math.atan2(ny, nx) + (Math.random() - 0.5) * maxScatter;
      nx = Math.cos(angle);
      ny = Math.sin(angle);

      const isAbilityShot =
        now < shooter.abilityUntil &&
        (shooter.data.ability.effectType === 'power_shot' ||
          shooter.data.ability.effectType === 'high_lob' ||
          shooter.data.ability.effectType === 'team_aura');

      const baseMin = 420;
      const baseMax = 680 + shootStat * 4.4;
      const clampedPower = Math.max(0.18, Math.min(1, powerRatio));
      let speed = baseMin + (baseMax - baseMin) * clampedPower;

      if (isAbilityShot) {
        speed *= shooter.data.ability.powerMult;
      }

      sim.puck.ownerId = null;
      sim.puck.vx = nx * speed;
      sim.puck.vy = ny * speed;
      // Elevation (lobbed shot or high power lift!)
      const shouldLob =
        elevate ||
        clampedPower >= 0.74 ||
        (now < shooter.abilityUntil && shooter.data.ability.effectType === 'high_lob');
      sim.puck.vz = shouldLob ? 260 + clampedPower * 160 : 0;
      sim.puck.z = shouldLob ? 4 : 0;
      sim.puck.lastTouchTeam = shooter.team;
      sim.puck.lastTouchName = shooter.data.name;

      shooter.pickupLockUntil = now + 280;
      shooter.shootAnimUntil = now + 260;

      if (shooter.team === 'player') {
        if (clampedPower > 0.35) {
          sim.shotsTaken += 1;
          shooter.abilityCharge = Math.min(100, shooter.abilityCharge + 12);
          soundEngine.playShot(clampedPower);
        } else {
          shooter.abilityCharge = Math.min(100, shooter.abilityCharge + 7);
          soundEngine.playPass();
        }
      } else {
        soundEngine.playShot(clampedPower * 0.7);
      }

      spawnParticles(
        sim.puck.x,
        sim.puck.y,
        isAbilityShot ? shooter.data.ability.color : '#E0F2FE',
        isAbilityShot ? 16 : 8,
        170,
      );
    },
    [spawnParticles],
  );

  // Trigger Slide Tackle / Racha lunge
  const triggerSlideTackle = useCallback(
    (skater: SkaterEntity, dirX?: number, dirY?: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const now = performance.now();
      if (now < skater.tackleCooldownUntil || now < skater.stunUntil || now < skater.penalizedUntil) {
        return;
      }
      let dx = dirX ?? skater.vx;
      let dy = dirY ?? skater.vy;
      if (Math.hypot(dx, dy) < 10) {
        dx = skater.facing;
        dy = 0;
      }
      const len = Math.hypot(dx, dy) || 1;
      skater.tackleDirX = dx / len;
      skater.tackleDirY = dy / len;
      skater.tackleUntil = now + 380;
      skater.tackleCooldownUntil = now + 1350;
      skater.tackleHitDone = false;
      skater.facing = skater.tackleDirX >= 0 ? 1 : -1;

      const lungeSpeed = 450 + skater.data.stats.speed * 2.5 + skater.data.stats.strength * 1.4;
      skater.vx = skater.tackleDirX * lungeSpeed;
      skater.vy = skater.tackleDirY * lungeSpeed;

      soundEngine.playTackle();
      spawnParticles(skater.x, skater.y + 14, '#BAE6FD', 10, 120);
    },
    [spawnParticles],
  );

  // Activate Unique Animal Ability!
  const triggerUniqueAbility = useCallback(
    (skater: SkaterEntity) => {
      const sim = simRef.current;
      if (!sim) return;
      const now = performance.now();
      if (skater.abilityCharge < 100 || now < skater.penalizedUntil) return;

      skater.abilityCharge = 0;
      skater.abilityUntil = now + skater.data.ability.durationMs;
      if (skater.team === 'player') sim.abilitiesUsed += 1;

      soundEngine.playAbility();
      spawnParticles(skater.x, skater.y, skater.data.ability.color, 22, 220);

      const eff = skater.data.ability.effectType;
      if (eff === 'shield') {
        skater.shieldUntil = now + skater.data.ability.durationMs;
      } else if (eff === 'freeze_wave') {
        for (const other of sim.skaters) {
          if (other.team !== skater.team) {
            const d = Math.hypot(other.x - skater.x, other.y - skater.y);
            if (d < 290) {
              other.frozenUntil = now + 2600;
              spawnParticles(other.x, other.y, '#7DD3FC', 12, 90);
            }
          }
        }
      } else if (eff === 'titan_push' || eff === 'whirlwind') {
        skater.shieldUntil = now + 2000;
        for (const other of sim.skaters) {
          if (other.team !== skater.team) {
            const d = Math.hypot(other.x - skater.x, other.y - skater.y);
            if (d < 250) {
              const ang = Math.atan2(other.y - skater.y, other.x - skater.x);
              const push = 480 + skater.data.stats.strength * 3;
              other.vx = Math.cos(ang) * push;
              other.vy = Math.sin(ang) * push;
              other.stunUntil = now + 900;
              if (sim.puck.ownerId === other.id) {
                sim.puck.ownerId = eff === 'whirlwind' ? skater.id : null;
              }
            }
          }
        }
      } else if (eff === 'puck_magnet') {
        const dPuck = Math.hypot(sim.puck.x - skater.x, sim.puck.y - skater.y);
        if (dPuck < 360) {
          sim.puck.ownerId = skater.id;
          sim.puck.z = 0;
          sim.puck.vz = 0;
          sim.puck.lastTouchTeam = skater.team;
          sim.puck.lastTouchName = skater.data.name;
        }
      } else if (eff === 'team_aura') {
        for (const mate of sim.skaters) {
          if (mate.team === skater.team) {
            mate.abilityUntil = Math.max(mate.abilityUntil, now + 4000);
            mate.stamina = 100;
          }
        }
      } else if (eff === 'power_shot' || eff === 'high_lob') {
        // Immediate super shot if holding the puck!
        if (sim.puck.ownerId === skater.id) {
          const oppGoalX =
            (skater.team === 'player' ? sim.playerSide === 'left' : sim.playerSide === 'right')
              ? GOAL_LINE_RIGHT
              : GOAL_LINE_LEFT;
          firePuck(
            skater,
            oppGoalX - skater.x,
            WORLD_H / 2 - skater.y,
            1,
            eff === 'high_lob',
          );
        }
      }
    },
    [spawnParticles, firePuck],
  );

  // Switch controlled player to teammate nearest to the puck
  const switchControlledPlayer = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    const now = performance.now();
    const candidates = sim.skaters.filter(
      (s) => s.team === 'player' && s.id !== sim.controlledId && now >= s.penalizedUntil,
    );
    if (candidates.length === 0) return;
    candidates.sort(
      (a, b) =>
        Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
        Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
    );
    sim.controlledId = candidates[0].id;
    soundEngine.playClick();
  }, []);

  // Keyboard Listeners (PC: WASD + Arrows + Shift + Space + Q/E + Tab/C + J/K/X + Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;
      const code = e.code;

      if (code === 'Escape' || code === 'KeyP') {
        if (!sim.halftimeOpen && !sim.finished) {
          setPaused((prev) => !prev);
        }
        return;
      }

      if (sim.paused || sim.halftimeOpen || sim.finished) return;

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)
      ) {
        e.preventDefault();
      }

      sim.keys.add(code);

      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        sim.sprintHeld = true;
      } else if (code === 'Space') {
        const ctrl = sim.skaters.find((s) => s.id === sim.controlledId);
        if (ctrl) triggerSlideTackle(ctrl);
      } else if (code === 'KeyQ' || code === 'KeyE') {
        const ctrl = sim.skaters.find((s) => s.id === sim.controlledId);
        if (ctrl) triggerUniqueAbility(ctrl);
      } else if (code === 'Tab' || code === 'KeyC') {
        switchControlledPlayer();
      } else if (code === 'KeyJ' || code === 'Enter') {
        if (!sim.mouseAiming) {
          sim.mouseAiming = true;
          sim.mouseAimStart = performance.now();
        }
      } else if (code === 'KeyK') {
        sim.lobToggle = !sim.lobToggle;
      } else if (code === 'KeyX') {
        // Cancel shot charge
        sim.mouseAiming = false;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;
      const code = e.code;
      sim.keys.delete(code);

      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        sim.sprintHeld = false;
      } else if (code === 'KeyJ' || code === 'Enter') {
        if (sim.mouseAiming) {
          const ctrl = sim.skaters.find((s) => s.id === sim.controlledId);
          const heldMs = performance.now() - sim.mouseAimStart;
          const power = Math.min(1, heldMs / 950);
          sim.mouseAiming = false;
          if (ctrl && sim.puck.ownerId === ctrl.id) {
            let dx = 0;
            let dy = 0;
            if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) dx -= 1;
            if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) dx += 1;
            if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) dy -= 1;
            if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) dy += 1;
            if (dx === 0 && dy === 0) dx = ctrl.facing;
            firePuck(ctrl, dx, dy, power, sim.lobToggle);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [firePuck, triggerSlideTackle, triggerUniqueAbility, switchControlledPlayer]);

  // Resume 2nd half after automatic 1:30 break (swaps rink sides & scoreboard!)
  const handleStartSecondHalf = () => {
    const sim = simRef.current;
    if (!sim) return;
    soundEngine.playWhistle();
    sim.half = 2;
    sim.playerSide = sim.playerSide === 'left' ? 'right' : 'left';
    resetFaceoff(sim.playerSide, true);
    setHalftimeOpen(false);
  };

  // Main 60fps Game Physics, AI & Pixel-Art Rink Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    const aiSkill = RARITY_META[difficulty].aiSkill;

    const step = (now: number) => {
      const dt = Math.min(0.04, (now - lastTime) / 1000);
      lastTime = now;

      const sim = simRef.current;
      if (!sim) {
        rafId = requestAnimationFrame(step);
        return;
      }

      // Match resize to crisp viewport pixels
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.max(320, Math.round(rect.width * dpr));
      const targetH = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const activePlay = !sim.paused && !sim.halftimeOpen && !sim.finished;
      const inGoalFreeze = now < sim.goalFreezeUntil;

      if (activePlay) {
        // 1. Match Clock & Automatic Halftime at 1:30
        if (!inGoalFreeze) {
          sim.clockSec -= dt;
          if (!sim.halftimeTriggered && sim.clockSec <= HALFTIME_SEC) {
            sim.clockSec = HALFTIME_SEC;
            sim.halftimeTriggered = true;
            sim.halftimeOpen = true;
            soundEngine.playWhistle();
            setHalftimeOpen(true);
          } else if (sim.clockSec <= 0) {
            sim.clockSec = 0;
            sim.finished = true;
            soundEngine.playWhistle();
            const meta = RARITY_META[difficulty];
            const won = sim.playerGoals > sim.aiGoals;
            const draw = sim.playerGoals === sim.aiGoals;
            const coinsEarned = won
              ? meta.rewardWin + sim.playerGoals * 15
              : draw
                ? Math.round((meta.rewardWin + meta.rewardLoss) / 2)
                : meta.rewardLoss + sim.playerGoals * 10;
            const poss =
              sim.totalPossessionTicks > 0
                ? Math.round((sim.playerPossessionTicks / sim.totalPossessionTicks) * 100)
                : 50;

            onFinishMatch({
              playerGoals: sim.playerGoals,
              aiGoals: sim.aiGoals,
              difficulty,
              playerTeam,
              aiTeam,
              shotsTaken: sim.shotsTaken,
              cleanTackles: sim.cleanTackles,
              foulsCommitted: sim.foulsCommitted,
              abilitiesUsed: sim.abilitiesUsed,
              possessionPct: poss,
              goalScorers: sim.goalScorers,
              coinsEarned,
            });
            return;
          }
        } else if (sim.goalBanner && now >= sim.goalFreezeUntil - 40) {
          sim.goalBanner = null;
          resetFaceoff(sim.playerSide);
        }

        // Expire referee banner
        if (sim.refereeBanner && now > sim.refereeBanner.expiresAt) {
          sim.refereeBanner = null;
        }

        // Instant auto-switch control whenever any teammate on the player's team holds the puck!
        if (sim.puck.ownerId) {
          const owner = sim.skaters.find((s) => s.id === sim.puck.ownerId);
          if (owner) {
            sim.totalPossessionTicks += 1;
            if (owner.team === 'player') {
              sim.playerPossessionTicks += 1;
              if (sim.controlledId !== owner.id) {
                sim.controlledId = owner.id;
                sim.mouseAiming = false;
                spawnParticles(owner.x, owner.y, '#FBBF24', 8, 95);
              }
            }
          }
        }

        // 2. Update all 10 skaters
        if (!inGoalFreeze) {
          const playerGoalX = sim.playerSide === 'left' ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
          const aiGoalX = sim.playerSide === 'left' ? GOAL_LINE_RIGHT : GOAL_LINE_LEFT;

          for (const s of sim.skaters) {
            // Passive ability trickle
            s.abilityCharge = Math.min(100, s.abilityCharge + dt * 2.1);

            // Penalty box timeout (player sits out on sideline briefly)
            if (now < s.penalizedUntil) {
              s.vx *= 0.85;
              s.vy *= 0.85;
              s.y += (ICE_TOP + 22 - s.y) * dt * 4;
              continue;
            }

            // Frozen or stunned slowdown
            const isFrozen = now < s.frozenUntil;
            const isStunned = now < s.stunUntil;
            const isTackling = now < s.tackleUntil;
            const isSpeedAbility =
              now < s.abilityUntil &&
              (s.data.ability.effectType === 'speed_boost' ||
                s.data.ability.effectType === 'ghost_dribble' ||
                s.data.ability.effectType === 'team_aura');

            // Stat-driven speed calculation!
            let maxSpeed = 165 + s.data.stats.speed * 2.05;
            if (isSpeedAbility) maxSpeed *= 1.32;
            if (isFrozen) maxSpeed *= 0.42;

            let moveX = 0;
            let moveY = 0;
            let wantSprint = false;

            if (s.id === sim.controlledId && !isStunned && !isTackling) {
              // Human controlled input (Keyboard + Left Virtual Joystick)
              if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) moveX -= 1;
              if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) moveX += 1;
              if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) moveY -= 1;
              if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) moveY += 1;

              if (sim.leftJoy.active && sim.leftJoy.magnitude > 0.08) {
                moveX = sim.leftJoy.dx;
                moveY = sim.leftJoy.dy;
              }
              wantSprint = sim.sprintHeld;
            } else if (!isStunned && !isTackling) {
              // Autonomous teammate & rival AI logic
              const isOwnPlayerTeam = s.team === 'player';
              const ownGoalX = isOwnPlayerTeam ? playerGoalX : aiGoalX;
              const oppGoalX = isOwnPlayerTeam ? aiGoalX : playerGoalX;
              const teamHasPuck =
                sim.puck.ownerId !== null &&
                sim.skaters.find((x) => x.id === sim.puck.ownerId)?.team === s.team;

              // Find closest non-goalie teammate to puck
              const teammates = sim.skaters.filter(
                (m) => m.team === s.team && now >= m.penalizedUntil,
              );
              const closestToPuck = [...teammates].sort(
                (a, b) =>
                  Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                  Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
              )[0];

              if (sim.puck.ownerId === s.id) {
                // AI Skater with puck: drive to opponent goal, use ability or shoot!
                const distToGoal = Math.hypot(oppGoalX - s.x, WORLD_H / 2 - s.y);
                moveX = oppGoalX - s.x;
                moveY = WORLD_H / 2 + Math.sin(now / 700 + s.slotIdx) * 90 - s.y;
                wantSprint = distToGoal > 240;

                if (s.abilityCharge >= 100 && Math.random() < 0.025 * aiSkill) {
                  triggerUniqueAbility(s);
                }

                // Shoot when in range!
                if (distToGoal < 370 + s.data.stats.shooting * 1.6) {
                  const shootChance = (0.02 + 0.045 * aiSkill) * (distToGoal < 240 ? 2 : 1);
                  if (Math.random() < shootChance) {
                    const targetY = WORLD_H / 2 + (Math.random() - 0.5) * (GOAL_HALF_H * 1.45);
                    firePuck(
                      s,
                      oppGoalX - s.x,
                      targetY - s.y,
                      0.55 + Math.random() * 0.42,
                      Math.random() < 0.25,
                    );
                  }
                }
              } else if (s.slotIdx === 0 && Math.abs(s.homeX - ownGoalX) < 260) {
                // Goalie / deep anchor protects the crease
                const guardX = ownGoalX + (ownGoalX < WORLD_W / 2 ? 42 : -42);
                const guardY = Math.max(
                  WORLD_H / 2 - GOAL_HALF_H + 16,
                  Math.min(WORLD_H / 2 + GOAL_HALF_H - 16, sim.puck.y),
                );
                moveX = guardX - s.x;
                moveY = guardY - s.y;
                // Clear puck if very close
                if (Math.hypot(sim.puck.x - s.x, sim.puck.y - s.y) < 95 && !sim.puck.ownerId) {
                  moveX = sim.puck.x - s.x;
                  moveY = sim.puck.y - s.y;
                }
              } else if (!teamHasPuck && closestToPuck?.id === s.id) {
                // Chase puck or puck carrier
                moveX = sim.puck.x - s.x;
                moveY = sim.puck.y - s.y;
                wantSprint = s.team === 'ai' && aiSkill > 0.65;

                // AI occasional slide tackle on carrier
                if (
                  s.team === 'ai' &&
                  sim.puck.ownerId &&
                  Math.hypot(sim.puck.x - s.x, sim.puck.y - s.y) < 110 &&
                  Math.random() < 0.012 * aiSkill
                ) {
                  triggerSlideTackle(s, sim.puck.x - s.x, sim.puck.y - s.y);
                }
              } else {
                // Support tactical position shifted dynamically with puck X
                const shiftX = ((sim.puck.x - WORLD_W / 2) / (WORLD_W / 2)) * 270;
                const targetX = Math.max(
                  ICE_LEFT + 90,
                  Math.min(ICE_RIGHT - 90, s.homeX + shiftX),
                );
                const targetY =
                  s.homeY + ((sim.puck.y - WORLD_H / 2) / (WORLD_H / 2)) * 80;
                moveX = targetX - s.x;
                moveY = targetY - s.y;
              }

              // Scale AI speed slightly by difficulty tier on rival team
              if (s.team === 'ai') {
                maxSpeed *= 0.8 + aiSkill * 0.24;
              }
            }

            // Apply sprint stamina
            if (wantSprint && s.stamina > 8 && Math.hypot(moveX, moveY) > 0.1) {
              maxSpeed *= 1.34;
              s.stamina = Math.max(0, s.stamina - dt * 34);
            } else {
              s.stamina = Math.min(100, s.stamina + dt * 19);
            }

            // Ice physics acceleration & glide friction
            if (isTackling) {
              s.vx *= Math.pow(0.22, dt);
              s.vy *= Math.pow(0.22, dt);
            } else if (isStunned) {
              s.vx *= Math.pow(0.08, dt);
              s.vy *= Math.pow(0.08, dt);
            } else {
              const mag = Math.hypot(moveX, moveY);
              if (mag > 0.08) {
                const norm = Math.min(1, mag > 1 ? 1 : mag);
                const dirX = moveX / mag;
                const dirY = moveY / mag;
                const accel = 760 + s.data.stats.speed * 5.2;
                s.vx += dirX * accel * norm * dt;
                s.vy += dirY * accel * norm * dt;
                if (Math.abs(dirX) > 0.15) s.facing = dirX >= 0 ? 1 : -1;
              }
              // Smooth ice glide damping
              const drag = Math.pow(0.09, dt);
              s.vx *= drag;
              s.vy *= drag;
              const spd = Math.hypot(s.vx, s.vy);
              if (spd > maxSpeed) {
                s.vx = (s.vx / spd) * maxSpeed;
                s.vy = (s.vy / spd) * maxSpeed;
              }
            }

            s.x += s.vx * dt;
            s.y += s.vy * dt;

            // Keep inside ice rink boards
            if (s.x < ICE_LEFT + 22) {
              s.x = ICE_LEFT + 22;
              s.vx = Math.abs(s.vx) * 0.4;
            }
            if (s.x > ICE_RIGHT - 22) {
              s.x = ICE_RIGHT - 22;
              s.vx = -Math.abs(s.vx) * 0.4;
            }
            if (s.y < ICE_TOP + 22) {
              s.y = ICE_TOP + 22;
              s.vy = Math.abs(s.vy) * 0.4;
            }
            if (s.y > ICE_BOTTOM - 22) {
              s.y = ICE_BOTTOM - 22;
              s.vy = -Math.abs(s.vy) * 0.4;
            }
          }

          // 3. Skater-vs-Skater Physical Collisions, Strength Pushing & Referee Foul Detection!
          for (let i = 0; i < sim.skaters.length; i++) {
            const a = sim.skaters[i];
            if (now < a.penalizedUntil) continue;
            for (let j = i + 1; j < sim.skaters.length; j++) {
              const b = sim.skaters[j];
              if (now < b.penalizedUntil) continue;

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy);
              const minDist = 42;

              if (dist > 0.1 && dist < minDist) {
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;

                // Strength stat determines who pushes whom harder!
                const aGhost =
                  now < a.abilityUntil && a.data.ability.effectType === 'ghost_dribble';
                const bGhost =
                  now < b.abilityUntil && b.data.ability.effectType === 'ghost_dribble';
                if (aGhost || bGhost) continue;

                const aStr = a.data.stats.strength + (now < a.shieldUntil ? 45 : 0);
                const bStr = b.data.stats.strength + (now < b.shieldUntil ? 45 : 0);
                const totalStr = aStr + bStr;
                const pushA = bStr / totalStr;
                const pushB = aStr / totalStr;

                a.x -= nx * overlap * pushA;
                a.y -= ny * overlap * pushA;
                b.x += nx * overlap * pushB;
                b.y += ny * overlap * pushB;

                // Body-check / Slide Tackle resolution between opposing teams
                if (a.team !== b.team) {
                  const aTackling = now < a.tackleUntil && !a.tackleHitDone;
                  const bTackling = now < b.tackleUntil && !b.tackleHitDone;

                  const handleTackleImpact = (
                    tackler: SkaterEntity,
                    victim: SkaterEntity,
                    dirX: number,
                    dirY: number,
                  ) => {
                    tackler.tackleHitDone = true;
                    const victimShielded = now < victim.shieldUntil;
                    const victimHadPuck = sim.puck.ownerId === victim.id;
                    const strengthAdvantage =
                      (tackler.data.stats.strength - victim.data.stats.strength) / 100;
                    const knock = victimShielded
                      ? 110
                      : Math.max(220, 390 + strengthAdvantage * 240);

                    victim.vx += dirX * knock;
                    victim.vy += dirY * knock;
                    if (!victimShielded) {
                      victim.stunUntil = now + 750;
                      if (victimHadPuck) {
                        sim.puck.ownerId = null;
                        sim.puck.vx = dirX * 220;
                        sim.puck.vy = dirY * 220;
                        victim.pickupLockUntil = now + 650;
                      }
                    }

                    soundEngine.playBoardHit();
                    spawnParticles(victim.x, victim.y, '#E0F2FE', 12, 180);

                    // Compute objective hockey foul indicators for Gemini Decision 2 Referee!
                    const victimMoveDot =
                      victim.facing * dirX; // > 0 means tackler hit from behind victim's facing direction
                    const hitFromBehind = victimMoveDot > 0.45;
                    const hitNearBoards =
                      victim.y < ICE_TOP + 85 ||
                      victim.y > ICE_BOTTOM - 85 ||
                      victim.x < ICE_LEFT + 85 ||
                      victim.x > ICE_RIGHT - 85;
                    const distToPuck = Math.hypot(
                      sim.puck.x - tackler.x,
                      sim.puck.y - tackler.y,
                    );
                    const touchedPuckFirst = distToPuck < 34 && victimHadPuck;
                    const impactSpeedRatio = Math.min(
                      1,
                      Math.hypot(tackler.vx, tackler.vy) / 520,
                    );

                    // Call Gemini Decision 2 Referee whenever tackle is contested/hard
                    if (
                      !victimShielded &&
                      (hitFromBehind || !victimHadPuck || hitNearBoards || impactSpeedRatio > 0.52)
                    ) {
                      requestRefereeDecision(
                        tackler,
                        victim,
                        victimHadPuck,
                        hitFromBehind,
                        hitNearBoards,
                        touchedPuckFirst,
                        impactSpeedRatio,
                      );
                    } else if (tackler.team === 'player') {
                      sim.cleanTackles += 1;
                      tackler.abilityCharge = Math.min(100, tackler.abilityCharge + 14);
                    }
                  };

                  if (aTackling) handleTackleImpact(a, b, nx, ny);
                  else if (bTackling) handleTackleImpact(b, a, -nx, -ny);
                  else {
                    // Normal shoulder-to-shoulder strength push!
                    const diff = aStr - bStr;
                    if (Math.abs(diff) > 10) {
                      const stronger = diff > 0 ? a : b;
                      const weaker = diff > 0 ? b : a;
                      const dir = diff > 0 ? 1 : -1;
                      weaker.vx += nx * dir * Math.abs(diff) * 3.2;
                      weaker.vy += ny * dir * Math.abs(diff) * 3.2;
                      if (sim.puck.ownerId === weaker.id && Math.random() < 0.08) {
                        sim.puck.ownerId = stronger.id;
                        weaker.pickupLockUntil = now + 450;
                      }
                    }
                  }
                }
              }
            }
          }

          // 4. Puck Physics (with 3D elevation Z arc, board rebounds, goalie blocks & GOAL detection)
          const puck = sim.puck;
          if (puck.ownerId) {
            const owner = sim.skaters.find((s) => s.id === puck.ownerId);
            if (!owner || now < owner.penalizedUntil) {
              puck.ownerId = null;
            } else {
              // Puck sits neatly on the skater's hockey blade
              puck.x = owner.x + owner.facing * 24;
              puck.y = owner.y + 12;
              puck.z = 0;
              puck.vx = owner.vx;
              puck.vy = owner.vy;
              puck.vz = 0;
            }
          } else {
            puck.x += puck.vx * dt;
            puck.y += puck.vy * dt;

            // Vertical elevation arc (lobbed puck!)
            if (puck.z > 0 || puck.vz !== 0) {
              puck.z += puck.vz * dt;
              puck.vz -= 780 * dt; // gravity
              if (puck.z <= 0) {
                puck.z = 0;
                puck.vz = Math.abs(puck.vz) > 95 ? -puck.vz * 0.42 : 0;
                if (puck.vz > 0) soundEngine.playBoardHit();
              }
            }

            // Ice friction (less drag while airborne!)
            const puckDrag = puck.z > 2 ? Math.pow(0.84, dt) : Math.pow(0.42, dt);
            puck.vx *= puckDrag;
            puck.vy *= puckDrag;

            // Trail visual
            if (Math.hypot(puck.vx, puck.vy) > 300) {
              puck.trail.push({
                x: puck.x,
                y: puck.y,
                z: puck.z,
                color: puck.z > 8 ? '#FBBF24' : '#38BDF8',
              });
              if (puck.trail.length > 12) puck.trail.shift();
            } else if (puck.trail.length > 0) {
              puck.trail.shift();
            }

            // Goal check! (Left goal mouth vs Right goal mouth)
            const inGoalMouthY =
              puck.y > WORLD_H / 2 - GOAL_HALF_H + 6 &&
              puck.y < WORLD_H / 2 + GOAL_HALF_H - 6 &&
              puck.z < 52;

            const scoredInLeft =
              inGoalMouthY && puck.x < GOAL_LINE_LEFT && puck.x > GOAL_LINE_LEFT - GOAL_DEPTH;
            const scoredInRight =
              inGoalMouthY && puck.x > GOAL_LINE_RIGHT && puck.x < GOAL_LINE_RIGHT + GOAL_DEPTH;

            if (scoredInLeft || scoredInRight) {
              const scoringTeam: 'player' | 'ai' = scoredInLeft
                ? sim.playerSide === 'left'
                  ? 'ai'
                  : 'player'
                : sim.playerSide === 'right'
                  ? 'ai'
                  : 'player';

              if (scoringTeam === 'player') sim.playerGoals += 1;
              else sim.aiGoals += 1;

              // Charge unique abilities for the scoring team!
              for (const sk of sim.skaters) {
                if (sk.team === scoringTeam) {
                  sk.abilityCharge = Math.min(100, sk.abilityCharge + 45);
                }
              }

              const scorerName =
                puck.lastTouchTeam === scoringTeam && puck.lastTouchName
                  ? puck.lastTouchName
                  : scoringTeam === 'player'
                    ? playerTeam[0].name
                    : aiTeam[0].name;

              sim.goalScorers.push({
                playerName: scorerName,
                team: scoringTeam,
                clock: formatClock(sim.clockSec),
              });
              sim.goalBanner = { scorer: scorerName, team: scoringTeam };
              sim.goalFreezeUntil = now + 2200;
              puck.vx *= 0.15;
              puck.vy *= 0.15;
              soundEngine.playGoalHorn();
              spawnParticles(puck.x, puck.y, '#FBBF24', 28, 260);
              spawnParticles(puck.x, puck.y, '#38BDF8', 22, 220);
            } else {
              // Rink boards bounce
              if (puck.x < ICE_LEFT + 10) {
                puck.x = ICE_LEFT + 10;
                puck.vx = Math.abs(puck.vx) * 0.78;
                soundEngine.playBoardHit();
              }
              if (puck.x > ICE_RIGHT - 10) {
                puck.x = ICE_RIGHT - 10;
                puck.vx = -Math.abs(puck.vx) * 0.78;
                soundEngine.playBoardHit();
              }
              if (puck.y < ICE_TOP + 10) {
                puck.y = ICE_TOP + 10;
                puck.vy = Math.abs(puck.vy) * 0.78;
                soundEngine.playBoardHit();
              }
              if (puck.y > ICE_BOTTOM - 10) {
                puck.y = ICE_BOTTOM - 10;
                puck.vy = -Math.abs(puck.vy) * 0.78;
                soundEngine.playBoardHit();
              }

              // Bounce off back/posts of goals
              const hitLeftBack =
                puck.x < GOAL_LINE_LEFT &&
                puck.x > GOAL_LINE_LEFT - GOAL_DEPTH - 8 &&
                Math.abs(puck.y - WORLD_H / 2) < GOAL_HALF_H + 8 &&
                !inGoalMouthY;
              if (hitLeftBack) {
                puck.vy = -puck.vy * 0.75;
              }

              // Skater puck pickup (if puck isn't flying too high above sticks!)
              if (puck.z < 24) {
                for (const s of sim.skaters) {
                  if (now < s.pickupLockUntil || now < s.stunUntil || now < s.penalizedUntil) {
                    continue;
                  }
                  const d = Math.hypot(s.x - puck.x, s.y - puck.y);
                  const pickupRadius = now < s.shieldUntil ? 44 : 33;
                  if (d < pickupRadius) {
                    puck.ownerId = s.id;
                    puck.lastTouchTeam = s.team;
                    puck.lastTouchName = s.data.name;
                    puck.z = 0;
                    puck.vz = 0;
                    // Immediately switch player control on pickup so teammate never acts as AI with the puck
                    if (s.team === 'player' && sim.controlledId !== s.id) {
                      sim.controlledId = s.id;
                      sim.mouseAiming = false;
                      spawnParticles(s.x, s.y, '#FBBF24', 8, 95);
                    }
                    break;
                  }
                }
              }
            }
          }
        }

        // Update particles
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 0.94;
          pt.vy *= 0.94;
          pt.life -= dt;
          if (pt.life <= 0) sim.particles.splice(i, 1);
        }
      }

      // 5. Smooth Camera Following the Controlled Player (with subtle puck look-ahead)
      const controlled =
        sim.skaters.find((s) => s.id === sim.controlledId) ?? sim.skaters[0];
      const desiredCamX = controlled.x * 0.78 + sim.puck.x * 0.22;
      const desiredCamY = controlled.y * 0.78 + sim.puck.y * 0.22;
      sim.camX += (desiredCamX - sim.camX) * Math.min(1, dt * 7.5);
      sim.camY += (desiredCamY - sim.camY) * Math.min(1, dt * 7.5);

      // Wider uniform landscape FOV: guarantees identical visible rink width/height across mobile landscape & desktop!
      const scale = Math.min(targetW / CAM_VIEW_W, targetH / CAM_VIEW_H);
      const visibleW = targetW / scale;
      const visibleH = targetH / scale;

      const clampedCamX =
        visibleW >= WORLD_W
          ? WORLD_W / 2
          : Math.max(visibleW / 2, Math.min(WORLD_W - visibleW / 2, sim.camX));
      const clampedCamY =
        visibleH >= WORLD_H
          ? WORLD_H / 2
          : Math.max(visibleH / 2, Math.min(WORLD_H - visibleH / 2, sim.camY));

      // Update mouse world coords if PC aiming
      sim.mouseWorldX = clampedCamX + (sim.mouseScreenX * dpr - targetW / 2) / scale;
      sim.mouseWorldY = clampedCamY + (sim.mouseScreenY * dpr - targetH / 2) / scale;

      // ==================== RENDER RETRO 2D ICE RINK ====================
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#071324';
      ctx.fillRect(0, 0, targetW, targetH);

      // Apply camera transform
      ctx.translate(targetW / 2, targetH / 2);
      ctx.scale(scale, scale);
      ctx.translate(-clampedCamX, -clampedCamY);

      // Stadium outer bleachers surrounding the large rink
      ctx.fillStyle = '#0C1E36';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.fillStyle = '#152F52';
      for (let bx = 40; bx < WORLD_W - 40; bx += 34) {
        ctx.fillRect(bx, 18, 16, 16);
        ctx.fillRect(bx + 10, WORLD_H - 36, 16, 16);
      }

      // Rink dasher boards (blue rail + white wall)
      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(ICE_LEFT - 14, ICE_TOP - 14, ICE_RIGHT - ICE_LEFT + 28, ICE_BOTTOM - ICE_TOP + 28);
      ctx.fillStyle = '#E2F1FC';
      ctx.fillRect(ICE_LEFT - 7, ICE_TOP - 7, ICE_RIGHT - ICE_LEFT + 14, ICE_BOTTOM - ICE_TOP + 14);

      // Main Ice Surface
      ctx.fillStyle = '#CFEAFF';
      ctx.fillRect(ICE_LEFT, ICE_TOP, ICE_RIGHT - ICE_LEFT, ICE_BOTTOM - ICE_TOP);

      // Glossy ice stripes
      ctx.fillStyle = '#DDF3FF';
      for (let gx = ICE_LEFT + 60; gx < ICE_RIGHT - 60; gx += 260) {
        ctx.fillRect(gx, ICE_TOP, 96, ICE_BOTTOM - ICE_TOP);
      }

      // Goal lines (red)
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(GOAL_LINE_LEFT, ICE_TOP, 4, ICE_BOTTOM - ICE_TOP);
      ctx.fillRect(GOAL_LINE_RIGHT - 4, ICE_TOP, 4, ICE_BOTTOM - ICE_TOP);

      // Blue Zone Lines
      const blue1 = ICE_LEFT + (ICE_RIGHT - ICE_LEFT) * 0.34;
      const blue2 = ICE_LEFT + (ICE_RIGHT - ICE_LEFT) * 0.66;
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(blue1, ICE_TOP, 8, ICE_BOTTOM - ICE_TOP);
      ctx.fillRect(blue2, ICE_TOP, 8, ICE_BOTTOM - ICE_TOP);

      // Center red dashed line
      ctx.fillStyle = '#EF4444';
      for (let ry = ICE_TOP; ry < ICE_BOTTOM; ry += 20) {
        ctx.fillRect(WORLD_W / 2 - 4, ry, 8, 12);
      }

      // Center faceoff circle
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, WORLD_H / 2, 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath();
      ctx.arc(WORLD_W / 2, WORLD_H / 2, 12, 0, Math.PI * 2);
      ctx.fill();

      // 4 Offensive/Defensive faceoff circles
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 3;
      const fSpots = [
        [GOAL_LINE_LEFT + 240, ICE_TOP + 210],
        [GOAL_LINE_LEFT + 240, ICE_BOTTOM - 210],
        [GOAL_LINE_RIGHT - 240, ICE_TOP + 210],
        [GOAL_LINE_RIGHT - 240, ICE_BOTTOM - 210],
      ];
      for (const [fx, fy] of fSpots) {
        ctx.beginPath();
        ctx.arc(fx, fy, 78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(fx - 5, fy - 5, 10, 10);
      }

      // Goal Creases
      ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.beginPath();
      ctx.arc(GOAL_LINE_LEFT, WORLD_H / 2, 76, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(GOAL_LINE_RIGHT, WORLD_H / 2, 76, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.fill();

      // Left & Right Pixel-Art Goals
      const drawGoalNet = (isLeft: boolean) => {
        const gx = isLeft ? GOAL_LINE_LEFT - GOAL_DEPTH : GOAL_LINE_RIGHT;
        const gy = WORLD_H / 2 - GOAL_HALF_H;
        ctx.fillStyle = '#991B1B';
        ctx.fillRect(gx, gy, GOAL_DEPTH, GOAL_HALF_H * 2);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(gx + 5, gy + 5, GOAL_DEPTH - 10, GOAL_HALF_H * 2 - 10);
        // Mesh pattern
        ctx.fillStyle = '#CBD5E1';
        for (let my = gy + 12; my < gy + GOAL_HALF_H * 2 - 6; my += 14) {
          ctx.fillRect(gx + 5, my, GOAL_DEPTH - 10, 2);
        }
        for (let mx = gx + 12; mx < gx + GOAL_DEPTH - 6; mx += 12) {
          ctx.fillRect(mx, gy + 5, 2, GOAL_HALF_H * 2 - 10);
        }
        // Bright red goal posts
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(
          isLeft ? GOAL_LINE_LEFT - 5 : GOAL_LINE_RIGHT,
          gy - 4,
          6,
          10,
        );
        ctx.fillRect(
          isLeft ? GOAL_LINE_LEFT - 5 : GOAL_LINE_RIGHT,
          gy + GOAL_HALF_H * 2 - 6,
          6,
          10,
        );
      };
      drawGoalNet(true);
      drawGoalNet(false);

      // Draw Puck Trail
      for (let i = 0; i < sim.puck.trail.length; i++) {
        const tr = sim.puck.trail[i];
        ctx.fillStyle = tr.color;
        ctx.globalAlpha = (i + 1) / (sim.puck.trail.length * 2.2);
        ctx.beginPath();
        ctx.arc(tr.x, tr.y - tr.z * 0.75, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Draw Aiming Arrow & Power Charge Gauge on Controlled Player (Touch Right Joystick OR PC Mouse/Key)
      const isTouchAiming = sim.rightJoy.active && sim.rightJoy.magnitude > 0.14;
      const isPcAiming = sim.mouseAiming && sim.puck.ownerId === controlled.id;
      if ((isTouchAiming || isPcAiming) && sim.puck.ownerId === controlled.id) {
        let aimX = 1;
        let aimY = 0;
        let chargeRatio = 0;
        if (isTouchAiming) {
          aimX = sim.rightJoy.dx;
          aimY = sim.rightJoy.dy;
          chargeRatio = Math.min(1, (now - sim.rightJoy.chargeStart) / 950);
        } else {
          aimX = sim.mouseWorldX - controlled.x;
          aimY = sim.mouseWorldY - controlled.y;
          if (Math.hypot(aimX, aimY) < 8) aimX = controlled.facing;
          chargeRatio = Math.min(1, (now - sim.mouseAimStart) / 950);
        }
        const len = Math.hypot(aimX, aimY) || 1;
        const ax = aimX / len;
        const ay = aimY / len;
        const lineLen = 58 + chargeRatio * 95;
        const willElevate = sim.lobToggle || chargeRatio >= 0.74;

        // Aim arrow
        ctx.save();
        ctx.strokeStyle = willElevate ? '#FBBF24' : '#0284C7';
        ctx.lineWidth = 4;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(controlled.x, controlled.y + 8);
        ctx.lineTo(controlled.x + ax * lineLen, controlled.y + 8 + ay * lineLen);
        ctx.stroke();
        ctx.setLineDash([]);

        // Power bar above skater
        const bw = 64;
        const bh = 8;
        ctx.fillStyle = '#081322';
        ctx.fillRect(controlled.x - bw / 2, controlled.y - 54, bw, bh);
        ctx.fillStyle =
          chargeRatio > 0.74 ? '#FBBF24' : chargeRatio > 0.4 ? '#38BDF8' : '#34D399';
        ctx.fillRect(
          controlled.x - bw / 2 + 1,
          controlled.y - 53,
          (bw - 2) * chargeRatio,
          bh - 2,
        );
        ctx.restore();
      }

      // Draw all 10 Skaters + Puck depth-sorted by Y
      const renderList = [
        ...sim.skaters.map((s) => ({ kind: 'skater' as const, y: s.y, s })),
        { kind: 'puck' as const, y: sim.puck.y, s: null },
      ].sort((a, b) => a.y - b.y);

      const tSec = now / 1000;
      for (const item of renderList) {
        if (item.kind === 'puck') {
          const p = sim.puck;
          // Ground shadow shows elevation clearly!
          ctx.fillStyle = 'rgba(7, 22, 42, 0.35)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y + 4, 11, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // Elevated puck body
          const py = p.y - p.z * 0.75;
          const pScale = 1 + Math.min(0.45, p.z / 110);
          ctx.fillStyle = '#09111E';
          ctx.beginPath();
          ctx.ellipse(p.x, py, 10 * pScale, 6.5 * pScale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = p.z > 8 ? '#FBBF24' : '#38BDF8';
          ctx.fillRect(p.x - 4 * pScale, py - 2 * pScale, 8 * pScale, 2 * pScale);
        } else {
          const s = item.s;
          const isCtrl = s.id === sim.controlledId;
          const isMoving = Math.hypot(s.vx, s.vy) > 22;

          let action: SpriteAction = isMoving ? 'skate' : 'idle';
          if (inGoalFreeze) action = 'celebrate';
          else if (now < s.tackleUntil) action = 'tackle';
          else if (now < s.shootAnimUntil) action = 'shoot';

          // Team indicator ring on ice (Blue/Cyan = Player team, Rose/Red = AI team, Gold = Controlled)
          ctx.save();
          ctx.strokeStyle = isCtrl
            ? '#FBBF24'
            : s.team === 'player'
              ? '#0284C7'
              : '#E11D48';
          ctx.lineWidth = isCtrl ? 4 : 2.5;
          ctx.beginPath();
          ctx.ellipse(s.x, s.y + 20, 22, 9, 0, 0, Math.PI * 2);
          ctx.stroke();

          // Controlled player triangle pointer overhead
          if (isCtrl) {
            ctx.fillStyle = '#FBBF24';
            ctx.beginPath();
            ctx.moveTo(s.x, s.y - 36);
            ctx.lineTo(s.x - 7, s.y - 46);
            ctx.lineTo(s.x + 7, s.y - 46);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          // High-res pixel-art animal hockey sprite!
          drawAnimalHockeySprite(ctx, s.data, s.x, s.y, 1.85, tSec, {
            action,
            facing: s.facing,
            abilityActive: now < s.abilityUntil,
            hasShield: now < s.shieldUntil,
            frozen: now < s.frozenUntil,
            penalized: now < s.penalizedUntil,
          });
        }
      }

      // Draw ice & ability particles
      for (const pt of sim.particles) {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      ctx.restore();

      // ==================== OFF-SCREEN PUCK DIRECTION INDICATOR ====================
      const puckRenderY = sim.puck.y - sim.puck.z * 0.75;
      const puckScreenX = targetW / 2 + (sim.puck.x - clampedCamX) * scale;
      const puckScreenY = targetH / 2 + (puckRenderY - clampedCamY) * scale;
      const edgePadX = 36 * dpr;
      const edgePadTop = 64 * dpr;
      const edgePadBottom = 52 * dpr;

      const isPuckOffScreen =
        puckScreenX < 12 * dpr ||
        puckScreenX > targetW - 12 * dpr ||
        puckScreenY < 12 * dpr ||
        puckScreenY > targetH - 12 * dpr;

      if (isPuckOffScreen) {
        const cxScr = targetW / 2;
        const cyScr = targetH / 2;
        const dxScr = puckScreenX - cxScr;
        const dyScr = puckScreenY - cyScr;
        const ang = Math.atan2(dyScr, dxScr);

        // Intersect ray from screen center with padded screen rectangle
        const halfW = targetW / 2 - edgePadX;
        const halfHTop = targetH / 2 - edgePadTop;
        const halfHBot = targetH / 2 - edgePadBottom;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const tx = Math.abs(cosA) > 0.0001 ? halfW / Math.abs(cosA) : Infinity;
        const ty =
          Math.abs(sinA) > 0.0001
            ? (sinA < 0 ? halfHTop : halfHBot) / Math.abs(sinA)
            : Infinity;
        const tEdge = Math.min(tx, ty);
        const indX = cxScr + cosA * tEdge;
        const indY = cyScr + sinA * tEdge;

        const puckOwner = sim.puck.ownerId
          ? sim.skaters.find((s) => s.id === sim.puck.ownerId)
          : null;
        const ringColor =
          puckOwner?.team === 'ai'
            ? '#FB7185'
            : puckOwner?.team === 'player'
              ? '#38BDF8'
              : '#FBBF24';

        const pulse = 1 + Math.sin(now / 140) * 0.08;
        const worldDistMeters = Math.max(
          1,
          Math.round(Math.hypot(sim.puck.x - controlled.x, sim.puck.y - controlled.y) / 36),
        );

        ctx.save();
        ctx.translate(indX, indY);

        // Directional pointer arrow pointing toward the puck
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = ringColor;
        ctx.strokeStyle = '#071324';
        ctx.lineWidth = 2.5 * dpr;
        ctx.beginPath();
        ctx.moveTo(27 * dpr * pulse, 0);
        ctx.lineTo(15 * dpr, -9 * dpr);
        ctx.lineTo(15 * dpr, 9 * dpr);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Retro badge housing with pixel hockey puck inside
        const r = 17 * dpr;
        ctx.fillStyle = 'rgba(8, 21, 38, 0.94)';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.5 * dpr;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp puck icon inside marker
        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(0, -2 * dpr, 8.5 * dpr, 5 * dpr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ringColor;
        ctx.fillRect(-4 * dpr, -4 * dpr, 8 * dpr, 2 * dpr);

        // Distance label (meters)
        ctx.fillStyle = '#F8FAFC';
        ctx.font = `bold ${Math.round(9 * dpr)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`${worldDistMeters}m`, 0, 11 * dpr);
        ctx.restore();
      }

      // 6. Sync React HUD ~12 times/sec (avoid unnecessary React re-renders!)
      hudSyncAcc += dt;
      if (hudSyncAcc > 0.08) {
        hudSyncAcc = 0;
        setHudState({
          clockSec: sim.clockSec,
          half: sim.half,
          playerSide: sim.playerSide,
          playerGoals: sim.playerGoals,
          aiGoals: sim.aiGoals,
          controlledName: controlled.data.name,
          controlledAbilityName: controlled.data.ability.name,
          controlledAbilityCharge: Math.floor(controlled.abilityCharge),
          controlledAbilityColor: controlled.data.ability.color,
          controlledStamina: Math.floor(controlled.stamina),
          hasPuck: sim.puck.ownerId === controlled.id,
          lobMode: sim.lobToggle,
          goalBanner: sim.goalBanner,
          refereeBanner: sim.refereeBanner,
        });
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    difficulty,
    playerTeam,
    aiTeam,
    onFinishMatch,
    resetFaceoff,
    firePuck,
    triggerSlideTackle,
    triggerUniqueAbility,
    requestRefereeDecision,
    spawnParticles,
  ]);

  // ==================== UNIFIED POINTER / DUAL FLOATING JOYSTICK HANDLERS ====================
  const JOY_MAX_RADIUS = 58;
  const JOY_CANCEL_DEADZONE = 0.16;

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim || sim.paused || sim.halftimeOpen || sim.finished) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isTouchMode || e.pointerType === 'touch') {
      if (!isTouchMode) setIsTouchMode(true);
      e.currentTarget.setPointerCapture(e.pointerId);

      // Left half -> Floating Movement Joystick (follows finger wherever placed!)
      if (x < rect.width * 0.5 && !sim.leftJoy.active) {
        const joy: JoystickState = {
          active: true,
          pointerId: e.pointerId,
          originX: x,
          originY: y,
          currX: x,
          currY: y,
          dx: 0,
          dy: 0,
          magnitude: 0,
          chargeStart: performance.now(),
        };
        sim.leftJoy = joy;
        setLeftJoyVis({ ...joy });
      }
      // Right half -> Floating Aim/Shoot/Pass Joystick (with charge meter & return-to-center cancel!)
      else if (x >= rect.width * 0.5 && !sim.rightJoy.active) {
        const joy: JoystickState = {
          active: true,
          pointerId: e.pointerId,
          originX: x,
          originY: y,
          currX: x,
          currY: y,
          dx: 0,
          dy: 0,
          magnitude: 0,
          chargeStart: performance.now(),
        };
        sim.rightJoy = joy;
        setRightJoyVis({ ...joy });
      }
    } else {
      // Desktop PC mouse controls: Left click aims & charges, Right click cancels or toggles elevation
      sim.mouseScreenX = x;
      sim.mouseScreenY = y;
      if (e.button === 2) {
        if (sim.mouseAiming) {
          sim.mouseAiming = false; // Right-click cancels shot!
        } else {
          sim.lobToggle = !sim.lobToggle;
        }
      } else if (e.button === 0) {
        sim.mouseAiming = true;
        sim.mouseAimStart = performance.now();
      }
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    sim.mouseScreenX = x;
    sim.mouseScreenY = y;

    if (sim.leftJoy.active && sim.leftJoy.pointerId === e.pointerId) {
      const rawDx = x - sim.leftJoy.originX;
      const rawDy = y - sim.leftJoy.originY;
      const dist = Math.hypot(rawDx, rawDy);
      const clamped = Math.min(JOY_MAX_RADIUS, dist);
      const ang = Math.atan2(rawDy, rawDx);
      sim.leftJoy.currX = sim.leftJoy.originX + Math.cos(ang) * clamped;
      sim.leftJoy.currY = sim.leftJoy.originY + Math.sin(ang) * clamped;
      sim.leftJoy.dx = dist > 2 ? Math.cos(ang) * (clamped / JOY_MAX_RADIUS) : 0;
      sim.leftJoy.dy = dist > 2 ? Math.sin(ang) * (clamped / JOY_MAX_RADIUS) : 0;
      sim.leftJoy.magnitude = clamped / JOY_MAX_RADIUS;
      setLeftJoyVis({ ...sim.leftJoy });
    } else if (sim.rightJoy.active && sim.rightJoy.pointerId === e.pointerId) {
      const rawDx = x - sim.rightJoy.originX;
      const rawDy = y - sim.rightJoy.originY;
      const dist = Math.hypot(rawDx, rawDy);
      const clamped = Math.min(JOY_MAX_RADIUS, dist);
      const ang = Math.atan2(rawDy, rawDx);
      sim.rightJoy.currX = sim.rightJoy.originX + Math.cos(ang) * clamped;
      sim.rightJoy.currY = sim.rightJoy.originY + Math.sin(ang) * clamped;
      sim.rightJoy.dx = dist > 2 ? Math.cos(ang) : 0;
      sim.rightJoy.dy = dist > 2 ? Math.sin(ang) : 0;
      const prevMag = sim.rightJoy.magnitude;
      sim.rightJoy.magnitude = clamped / JOY_MAX_RADIUS;
      // Reset power charge timer if joystick just left deadzone
      if (prevMag <= JOY_CANCEL_DEADZONE && sim.rightJoy.magnitude > JOY_CANCEL_DEADZONE) {
        sim.rightJoy.chargeStart = performance.now();
      }
      setRightJoyVis({ ...sim.rightJoy });
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim) return;

    if (sim.leftJoy.active && sim.leftJoy.pointerId === e.pointerId) {
      sim.leftJoy.active = false;
      sim.leftJoy.pointerId = null;
      sim.leftJoy.dx = 0;
      sim.leftJoy.dy = 0;
      sim.leftJoy.magnitude = 0;
      setLeftJoyVis({ ...sim.leftJoy });
    } else if (sim.rightJoy.active && sim.rightJoy.pointerId === e.pointerId) {
      // Release shot ONLY if joystick was NOT returned to center (cancel zone)!
      if (sim.rightJoy.magnitude > JOY_CANCEL_DEADZONE) {
        const ctrl = sim.skaters.find((s) => s.id === sim.controlledId);
        const heldMs = performance.now() - sim.rightJoy.chargeStart;
        const power = Math.min(1, Math.max(0.22, heldMs / 950));
        if (ctrl && sim.puck.ownerId === ctrl.id) {
          firePuck(ctrl, sim.rightJoy.dx, sim.rightJoy.dy, power, sim.lobToggle);
        }
      }
      sim.rightJoy.active = false;
      sim.rightJoy.pointerId = null;
      sim.rightJoy.dx = 0;
      sim.rightJoy.dy = 0;
      sim.rightJoy.magnitude = 0;
      setRightJoyVis({ ...sim.rightJoy });
    } else if (!isTouchMode && sim.mouseAiming && e.button === 0) {
      const ctrl = sim.skaters.find((s) => s.id === sim.controlledId);
      const heldMs = performance.now() - sim.mouseAimStart;
      const power = Math.min(1, heldMs / 950);
      sim.mouseAiming = false;
      if (ctrl && sim.puck.ownerId === ctrl.id) {
        const dx = sim.mouseWorldX - ctrl.x;
        const dy = sim.mouseWorldY - ctrl.y;
        firePuck(ctrl, dx, dy, power, sim.lobToggle);
      }
    }
  };

  // Determine left/right scoreboard alignment matching the user's side of the rink!
  const leftTeamLabel = hudState.playerSide === 'left' ? 'TÚ' : 'IA';
  const leftTeamScore =
    hudState.playerSide === 'left' ? hudState.playerGoals : hudState.aiGoals;
  const rightTeamLabel = hudState.playerSide === 'right' ? 'TÚ' : 'IA';
  const rightTeamScore =
    hudState.playerSide === 'right' ? hudState.playerGoals : hudState.aiGoals;

  return (
    <div
      className="relative w-full h-full bg-[#071324] overflow-hidden select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Full-viewport Ice Rink Canvas (identical FOV on every device) */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className="pixel-art block w-full h-full touch-none"
      />

      {/* ==================== TOP SCOREBOARD HUD ==================== */}
      <div className="pointer-events-none fixed top-0 inset-x-0 z-20 flex items-start justify-between px-3 pt-2.5 sm:px-5 sm:pt-3">
        {/* Left Control Hint / Mode Toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setIsTouchMode((v) => !v)}
            title="Cambiar vista controles Táctil / PC"
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#09182D]/90 border border-sky-400/35 text-[11px] font-mono text-sky-200 hover:text-white rounded-sm cursor-pointer"
          >
            <Gamepad2 className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">{isTouchMode ? 'MÓVIL' : 'PC'}</span>
          </button>
        </div>

        {/* Center Scoreboard: Score on Left — 3:00 Timer — Score on Right (matches your field side!) */}
        <div className="flex items-center bg-[#081526]/95 border-2 border-sky-400/50 rounded-sm shadow-xl overflow-hidden">
          <div
            className={`px-3 sm:px-4 py-1.5 flex items-center gap-2 ${
              hudState.playerSide === 'left' ? 'bg-sky-600/30' : 'bg-rose-600/30'
            }`}
          >
            <span
              className={`font-pixel text-[10px] sm:text-xs ${
                hudState.playerSide === 'left' ? 'text-sky-300' : 'text-rose-300'
              }`}
            >
              {leftTeamLabel}
            </span>
            <span className="font-pixel text-lg sm:text-2xl text-white tabular-nums">
              {leftTeamScore}
            </span>
          </div>

          <div className="px-3 sm:px-4 py-1 text-center border-x border-sky-400/25">
            <div className="font-mono font-bold text-base sm:text-xl text-amber-300 tabular-nums leading-none">
              {formatClock(hudState.clockSec)}
            </div>
            <div className="text-[9px] font-mono text-sky-300/80 mt-0.5">
              {hudState.half}ª PARTE
            </div>
          </div>

          <div
            className={`px-3 sm:px-4 py-1.5 flex items-center gap-2 ${
              hudState.playerSide === 'right' ? 'bg-sky-600/30' : 'bg-rose-600/30'
            }`}
          >
            <span className="font-pixel text-lg sm:text-2xl text-white tabular-nums">
              {rightTeamScore}
            </span>
            <span
              className={`font-pixel text-[10px] sm:text-xs ${
                hudState.playerSide === 'right' ? 'text-sky-300' : 'text-rose-300'
              }`}
            >
              {rightTeamLabel}
            </span>
          </div>
        </div>

        {/* Pause Button */}
        <div className="pointer-events-auto">
          <button
            onClick={() => {
              soundEngine.playClick();
              setPaused((p) => !p);
            }}
            aria-label="Pausar partido"
            className="flex items-center gap-1.5 px-3 py-2 bg-[#09182D]/90 hover:bg-[#132C4E] border border-sky-400/40 text-sky-100 rounded-sm cursor-pointer"
          >
            <Pause className="w-4 h-4" />
            <span className="hidden sm:inline font-pixel text-[10px]">PAUSA</span>
          </button>
        </div>
      </div>

      {/* ==================== GEMINI DECISION 2 REFEREE BANNER ==================== */}
      {hudState.refereeBanner && (
        <div className="pointer-events-none fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-30 w-[92%] max-w-md">
          <div
            className={`px-4 py-2.5 border-2 rounded-sm shadow-xl text-center ${
              hudState.refereeBanner.status === 'foul'
                ? 'bg-rose-950/95 border-rose-400 text-rose-100'
                : hudState.refereeBanner.status === 'clean'
                  ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                  : hudState.refereeBanner.status === 'error'
                    ? 'bg-amber-950/95 border-amber-400 text-amber-100'
                    : 'bg-[#0A1D36]/95 border-sky-400 text-sky-100'
            }`}
          >
            <div className="font-pixel text-xs">{hudState.refereeBanner.headline}</div>
            <div className="text-[11px] opacity-90 mt-0.5">{hudState.refereeBanner.detail}</div>
          </div>
        </div>
      )}

      {/* ==================== GOAL CELEBRATION BANNER ==================== */}
      {hudState.goalBanner && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <div
            className={`px-8 py-5 border-4 rounded-sm shadow-2xl text-center ${
              hudState.goalBanner.team === 'player'
                ? 'bg-sky-950/95 border-amber-400'
                : 'bg-rose-950/95 border-rose-400'
            }`}
          >
            <div className="font-pixel text-3xl sm:text-5xl text-amber-300 tracking-wider">
              ¡GOOOOL!
            </div>
            <div className="font-pixel text-xs sm:text-sm text-white mt-2">
              {hudState.goalBanner.scorer}
            </div>
          </div>
        </div>
      )}

      {/* ==================== FLOATING VIRTUAL JOYSTICKS (MOBILE / TABLET) ==================== */}
      {leftJoyVis.active && (
        <div className="pointer-events-none fixed inset-0 z-20">
          <div
            style={{
              left: leftJoyVis.originX - JOY_MAX_RADIUS,
              top: leftJoyVis.originY - JOY_MAX_RADIUS,
              width: JOY_MAX_RADIUS * 2,
              height: JOY_MAX_RADIUS * 2,
            }}
            className="absolute rounded-full border-2 border-sky-300/60 bg-sky-950/35"
          />
          <div
            style={{
              left: leftJoyVis.currX - 24,
              top: leftJoyVis.currY - 24,
            }}
            className="absolute w-12 h-12 rounded-full bg-sky-400/85 border-2 border-white shadow-lg"
          />
        </div>
      )}

      {rightJoyVis.active && (
        <div className="pointer-events-none fixed inset-0 z-20">
          <div
            style={{
              left: rightJoyVis.originX - JOY_MAX_RADIUS,
              top: rightJoyVis.originY - JOY_MAX_RADIUS,
              width: JOY_MAX_RADIUS * 2,
              height: JOY_MAX_RADIUS * 2,
            }}
            className={`absolute rounded-full border-2 ${
              rightJoyVis.magnitude <= JOY_CANCEL_DEADZONE
                ? 'border-rose-400/80 bg-rose-950/30'
                : 'border-amber-300/80 bg-amber-950/30'
            }`}
          />
          <div
            style={{
              left: rightJoyVis.currX - 24,
              top: rightJoyVis.currY - 24,
            }}
            className={`absolute w-12 h-12 rounded-full border-2 border-white shadow-lg ${
              rightJoyVis.magnitude <= JOY_CANCEL_DEADZONE
                ? 'bg-rose-400/85'
                : 'bg-amber-400/90'
            }`}
          />
          <div
            style={{
              left: rightJoyVis.originX - 58,
              top: rightJoyVis.originY + JOY_MAX_RADIUS + 8,
            }}
            className="absolute w-28 text-center font-pixel text-[9px] text-white drop-shadow"
          >
            {rightJoyVis.magnitude <= JOY_CANCEL_DEADZONE ? 'CANCELAR' : 'SUELTA PARA TIRAR'}
          </div>
        </div>
      )}

      {/* ==================== BOTTOM HUD: CONTROLLED PLAYER & ACTION BUTTONS ==================== */}
      <div className="pointer-events-none fixed bottom-3 inset-x-3 sm:inset-x-5 z-20 flex items-end justify-between gap-3">
        {/* Bottom-left: Controlled Skater Status + Stamina + Controls Guide */}
        <div className="bg-[#081526]/90 border border-sky-400/35 px-3 py-2 rounded-sm max-w-xs">
          <div className="flex items-center justify-between gap-3 text-xs">
            <span className="font-pixel text-[11px] text-white truncate">
              {hudState.controlledName}
            </span>
            <span className="font-mono text-[10px] text-sky-300 tabular-nums">
              ENERGÍA {hudState.controlledStamina}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-900 mt-1 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-all duration-100"
              style={{ width: `${hudState.controlledStamina}%` }}
            />
          </div>
          {!isTouchMode ? (
            <div className="mt-1.5 text-[10px] text-sky-200/80 leading-snug">
              WASD/Flechas mover · Clic Izq/J apuntar+cargar · Clic Der/X cancelar · Shift sprint · Espacio racha · Q habilidad · Tab cambiar
            </div>
          ) : (
            <div className="mt-1.5 text-[10px] text-sky-200/80">
              Izq: Mover · Der: Apuntar/Cargar (vuelve al centro para cancelar)
            </div>
          )}
        </div>

        {/* Bottom-right: Dedicated Action Buttons (Sprint above right joystick, Racha/Tackle, Elevate, Ability, Switch) */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {/* Top action row above right thumb zone: SPRINT + RACHA */}
          <div className="flex items-center gap-2">
            {/* Elevate / Lob toggle */}
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                if (simRef.current) {
                  simRef.current.lobToggle = !simRef.current.lobToggle;
                  soundEngine.playClick();
                }
              }}
              className={`flex flex-col items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-sm border-2 transition-transform active:scale-95 cursor-pointer ${
                hudState.lobMode
                  ? 'bg-amber-400 text-slate-950 border-white'
                  : 'bg-[#0C213B]/92 text-amber-200 border-amber-400/50'
              }`}
            >
              <ArrowUpCircle className="w-5 h-5" />
              <span className="font-pixel text-[8px] mt-0.5">ELEVAR</span>
            </button>

            {/* Slide Tackle / Racha Button */}
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                const sim = simRef.current;
                const ctrl = sim?.skaters.find((s) => s.id === sim.controlledId);
                if (ctrl) triggerSlideTackle(ctrl);
              }}
              className="flex flex-col items-center justify-center w-16 h-16 sm:w-18 sm:h-18 rounded-sm bg-rose-600/90 hover:bg-rose-500 active:scale-95 text-white border-2 border-rose-200 shadow-lg cursor-pointer"
            >
              <ShieldAlert className="w-6 h-6" />
              <span className="font-pixel text-[9px] mt-0.5">RACHA</span>
            </button>

            {/* Sprint Button (distinct iconic design placed above right joystick!) */}
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                if (simRef.current) simRef.current.sprintHeld = true;
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                if (simRef.current) simRef.current.sprintHeld = false;
              }}
              onPointerLeave={() => {
                if (simRef.current) simRef.current.sprintHeld = false;
              }}
              className="flex flex-col items-center justify-center w-16 h-16 sm:w-18 sm:h-18 rounded-sm bg-sky-500 hover:bg-sky-400 active:scale-95 text-slate-950 border-2 border-white shadow-lg cursor-pointer"
            >
              <Zap className="w-6 h-6 fill-slate-950" />
              <span className="font-pixel text-[9px] mt-0.5">SPRINT</span>
            </button>
          </div>

          {/* Bottom row: Switch Player + Unique Ability Button */}
          <div className="flex items-center gap-2">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                switchControlledPlayer();
              }}
              className="flex items-center gap-1.5 px-3 py-2.5 bg-[#0C213B]/92 hover:bg-[#143359] text-sky-100 border border-sky-400/50 rounded-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-sky-300" />
              <span className="font-pixel text-[9px]">CAMBIAR</span>
            </button>

            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                const sim = simRef.current;
                const ctrl = sim?.skaters.find((s) => s.id === sim.controlledId);
                if (ctrl) triggerUniqueAbility(ctrl);
              }}
              disabled={hudState.controlledAbilityCharge < 100}
              style={{
                borderColor:
                  hudState.controlledAbilityCharge >= 100
                    ? hudState.controlledAbilityColor
                    : '#334155',
              }}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-sm border-2 transition-transform active:scale-95 ${
                hudState.controlledAbilityCharge >= 100
                  ? 'bg-amber-400 text-slate-950 cursor-pointer shadow-lg'
                  : 'bg-[#09172A]/90 text-sky-300/75 cursor-not-allowed'
              }`}
            >
              <Snowflake className="w-4 h-4 shrink-0" />
              <div className="text-left leading-tight">
                <div className="font-pixel text-[9px] truncate max-w-[115px]">
                  {hudState.controlledAbilityName}
                </div>
                <div className="font-mono text-[10px] font-bold tabular-nums">
                  {hudState.controlledAbilityCharge >= 100
                    ? '¡LISTA!'
                    : `${hudState.controlledAbilityCharge}%`}
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== AUTOMATIC HALFTIME MODAL (AT 1:30) ==================== */}
      {halftimeOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/82 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#0D1E34] border-2 border-sky-400 rounded-sm p-6 text-center space-y-4 shadow-2xl">
            <div className="font-mono text-xs text-amber-300">MINUTO 1:30 CUMPLIDO</div>
            <h2 className="font-pixel text-2xl text-white">DESCANSO · 1ª PARTE</h2>
            <p className="text-xs text-sky-200/85">
              Los equipos cambian de lado de la pista para la segunda parte. ¡Tu marcador también se ajustará a tu nuevo campo!
            </p>
            <div className="flex items-center justify-center gap-6 py-3 bg-[#081424] border border-sky-400/25 rounded-sm">
              <div>
                <div className="text-[10px] font-mono text-sky-300">TÚ</div>
                <div className="font-pixel text-3xl text-white tabular-nums">
                  {hudState.playerGoals}
                </div>
              </div>
              <div className="font-pixel text-xl text-sky-400/60">-</div>
              <div>
                <div className="text-[10px] font-mono text-rose-300">IA</div>
                <div className="font-pixel text-3xl text-white tabular-nums">
                  {hudState.aiGoals}
                </div>
              </div>
            </div>
            <button
              onClick={handleStartSecondHalf}
              className="w-full flex items-center justify-center gap-2 py-3 px-5 font-pixel text-xs bg-sky-500 hover:bg-sky-400 text-slate-950 border-2 border-sky-200 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>COMENZAR 2ª PARTE</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== PAUSE MODAL ==================== */}
      {paused && !halftimeOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-[#0D1E34] border-2 border-sky-400/70 rounded-sm p-6 text-center space-y-3 shadow-2xl">
            <h2 className="font-pixel text-xl text-white mb-2">PARTIDO EN PAUSA</h2>
            <button
              onClick={() => {
                soundEngine.playClick();
                setPaused(false);
              }}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 font-pixel text-xs bg-sky-500 hover:bg-sky-400 text-slate-950 border-2 border-sky-200 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>SEGUIR JUGANDO</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                initSimulation();
                setPaused(false);
                setHalftimeOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 font-pixel text-xs bg-[#142C4A] hover:bg-[#1C3D66] text-sky-100 border border-sky-400/35 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>REINICIAR PARTIDO</span>
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                onExitToMenu();
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 font-pixel text-xs bg-rose-950/80 hover:bg-rose-900 text-rose-200 border border-rose-400/40 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>VOLVER AL MENÚ</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
