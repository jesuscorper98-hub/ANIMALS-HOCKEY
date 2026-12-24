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
  SlidersHorizontal,
  Check,
  Minus,
  Plus,
  Sparkles,
  Wifi,
  Flag,
} from 'lucide-react';
import { RARITY_META } from '../data/animals';
import {
  dealModifierDraft,
  MODIFIER_CARD_BY_ID,
  pickAiModifierFromDraft,
  type ModifierCardDef,
  type ModifierCardId,
} from '../data/modifierCards';
import type {
  AnimalPlayer,
  ControlButtonId,
  ControlsLayout,
  HeroMatchContribution,
  LineupSlot,
  MatchSummaryData,
  OnlineMatchSession,
  Rarity,
  RefereeVerdict,
} from '../types/game';
import {
  CONTROL_BUTTON_LABELS,
  getDefaultControlsLayout,
} from '../game/controlsLayout';
import {
  createOnlineMatchChannel,
  type OnlineActionEvent,
  type OnlineGuestInputPacket,
  type OnlineMatchChannel,
  type OnlineMatchFinishPayload,
  type OnlineWorldSnapshot,
  type TransportMode,
} from '../game/onlineMatchService';
import { drawAnimalHockeySprite, type SpriteAction } from '../game/pixelSpriteEngine';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';
import { ModifierCardView } from './ModifierCardView';
import { CardRevealShowcase } from './CardRevealShowcase';
import { ThorDoubleGoalsOverlay } from './ThorDoubleGoalsOverlay';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import {
  InteractiveTutorialOverlay,
  TUTORIAL_STEPS,
  type TutorialActionType,
} from './InteractiveTutorialOverlay';
import {
  buildFifaStadiumCache,
  drawFifaTacticalRadar,
  drawRealisticGoalNets,
  drawSkateMarks,
  drawStadiumCameraFlashes,
  type GoalNetRipple,
  type RadarSkaterDot,
  type SkateMark,
  type StadiumDimensions,
} from '../game/fifaMatchRenderer';

interface HockeyMatchScreenProps {
  mode?: 'match' | 'training' | 'tutorial';
  playerTeam: AnimalPlayer[];
  playerLineup: LineupSlot[];
  opponentLineup?: LineupSlot[];
  aiTeam: AnimalPlayer[];
  difficulty: Rarity;
  onlineSession?: OnlineMatchSession | null;
  forcePaused?: boolean;
  controlsLayout: ControlsLayout;
  onSaveControlsLayout: (layout: ControlsLayout) => void;
  onFinishMatch: (summary: MatchSummaryData) => void;
  onExitToMenu: () => void;
  onCompleteTutorial?: () => void;
  onAbruptOnlineLeave?: () => void;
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
const GOAL_HALF_H = 94;
const GOAL_LINE_LEFT = ICE_LEFT + 95;
const GOAL_LINE_RIGHT = ICE_RIGHT - 95;

// Out-of-bounds playing field lines (Líneas de banda y líneas de fondo)
const FIELD_LEFT = GOAL_LINE_LEFT;
const FIELD_RIGHT = GOAL_LINE_RIGHT;
const FIELD_TOP = ICE_TOP + 22;
const FIELD_BOTTOM = ICE_BOTTOM - 22;

// Goalkeeper Penalty Area ("el área") — strictly enforced for both human & AI goalkeepers
const GK_BOX_W = 220;
const GK_BOX_HALF_H = 195;
const GK_BOX_PAD = 14;

const STADIUM_DIMS: StadiumDimensions = {
  WORLD_W,
  WORLD_H,
  ICE_LEFT,
  ICE_RIGHT,
  ICE_TOP,
  ICE_BOTTOM,
  FIELD_LEFT,
  FIELD_RIGHT,
  FIELD_TOP,
  FIELD_BOTTOM,
  GOAL_LINE_LEFT,
  GOAL_LINE_RIGHT,
  GOAL_DEPTH,
  GOAL_HALF_H,
  GK_BOX_W,
  GK_BOX_HALF_H,
};

// Wider horizontal logical camera view => shows more of the rink in mandatory landscape while keeping identical FOV across PC, Tablet & Mobile!
const CAM_VIEW_W = 1240;
const CAM_VIEW_H = 670;

const MATCH_TOTAL_SEC = 180; // 3:00 total
const HALFTIME_SEC = 90; // 1:30 automatic break
const FIRST_TO_GOALS = 3; // Match ends automatically when either team reaches 3+ goals!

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
  paralyzeShieldUntil: number;
  frozenUntil: number;
  shockedUntil: number;
  webbedUntil: number;
  stunUntil: number;
  tackleUntil: number;
  tackleCooldownUntil: number;
  tackleDirX: number;
  tackleDirY: number;
  tackleHitDone: boolean;
  shootAnimUntil: number;
  diveUntil: number;
  gkHoldSince: number;
  penalizedUntil: number;
  pickupLockUntil: number;
  receivedCrossUntil: number;
  lastMissedShotAt: number;
  warnings: number;
}

/** Hard boundary: goalkeepers can NEVER leave their own penalty area under any circumstances. */
function clampGoalkeeperToArea(s: SkaterEntity, playerSide: 'left' | 'right'): void {
  if (!s.data.isGoalkeeper) return;
  const gkSide: 'left' | 'right' =
    s.team === 'player' ? playerSide : playerSide === 'left' ? 'right' : 'left';
  const minX = gkSide === 'left' ? FIELD_LEFT + GK_BOX_PAD : FIELD_RIGHT - GK_BOX_W + GK_BOX_PAD;
  const maxX = gkSide === 'left' ? FIELD_LEFT + GK_BOX_W - GK_BOX_PAD : FIELD_RIGHT - GK_BOX_PAD;
  const minY = WORLD_H / 2 - GK_BOX_HALF_H + GK_BOX_PAD;
  const maxY = WORLD_H / 2 + GK_BOX_HALF_H - GK_BOX_PAD;

  if (s.x < minX) {
    s.x = minX;
    if (s.vx < 0) s.vx = 0;
  } else if (s.x > maxX) {
    s.x = maxX;
    if (s.vx > 0) s.vx = 0;
  }

  if (s.y < minY) {
    s.y = minY;
    if (s.vy < 0) s.vy = 0;
  } else if (s.y > maxY) {
    s.y = maxY;
    if (s.vy > 0) s.vy = 0;
  }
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
  shotOriginX: number;
  shotOriginY: number;
  shotPower: number;
  shotAt: number;
  shotWasCutback: boolean;
  passFromTeam: 'player' | 'ai' | null;
  passFromX: number;
  passFromY: number;
  passFromTime: number;
  spin: number;
  timedPerfect: boolean;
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

interface AbilityVfx {
  kind: 'ring' | 'bolt' | 'beam' | 'portal' | 'web' | 'nova';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  color: string;
  color2?: string;
  radius: number;
  createdAt: number;
  expiresAt: number;
}

interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  bg: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface GoalConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  color: string;
  w: number;
  h: number;
  life: number;
  maxLife: number;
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
  mode = 'match',
  playerTeam,
  playerLineup,
  opponentLineup,
  aiTeam,
  difficulty,
  onlineSession = null,
  forcePaused = false,
  controlsLayout,
  onSaveControlsLayout,
  onFinishMatch,
  onExitToMenu,
  onCompleteTutorial,
  onAbruptOnlineLeave,
}: HockeyMatchScreenProps) {
  const isTraining = mode === 'training';
  const isTutorial = mode === 'tutorial';
  const isOnline = Boolean(onlineSession);
  const isOnlineHost = onlineSession?.role === 'host';
  const isOnlineGuest = onlineSession?.role === 'guest';
  const localTeam: 'player' | 'ai' = isOnlineGuest ? 'ai' : 'player';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const compact = useIsCompactMobile();
  const compactRef = useRef(compact);
  useEffect(() => {
    compactRef.current = compact;
  }, [compact]);

  // Interactive Doctor Doom & Thor live tutorial state
  const [tutorialStepIdx, setTutorialStepIdx] = useState(0);
  const [tutorialStepDone, setTutorialStepDone] = useState(false);
  const tutorialStepIdxRef = useRef(0);
  const tutorialStepDoneRef = useRef(false);
  const tutorialMoveAccumRef = useRef(0);
  const tutorialAutoTimerRef = useRef<number | null>(null);

  const finishTutorialNow = useCallback(() => {
    if (tutorialAutoTimerRef.current !== null) {
      window.clearTimeout(tutorialAutoTimerRef.current);
      tutorialAutoTimerRef.current = null;
    }
    if (onCompleteTutorial) {
      onCompleteTutorial();
    } else {
      onExitToMenu();
    }
  }, [onCompleteTutorial, onExitToMenu]);

  const advanceTutorialStep = useCallback(() => {
    if (tutorialAutoTimerRef.current !== null) {
      window.clearTimeout(tutorialAutoTimerRef.current);
      tutorialAutoTimerRef.current = null;
    }
    const nextIdx = tutorialStepIdxRef.current + 1;
    if (nextIdx >= TUTORIAL_STEPS.length) {
      finishTutorialNow();
      return;
    }
    tutorialStepIdxRef.current = nextIdx;
    tutorialStepDoneRef.current = false;
    tutorialMoveAccumRef.current = 0;
    setTutorialStepIdx(nextIdx);
    setTutorialStepDone(false);

    const step = TUTORIAL_STEPS[nextIdx];
    const sim = simRef.current;
    if (sim && step) {
      const now = performance.now();
      const makeSkater = (
        id: string,
        data: AnimalPlayer,
        team: 'player' | 'ai',
        slotIdx: number,
        x: number,
        y: number,
        facing: 1 | -1,
        abilityCharge = 35,
      ): SkaterEntity => ({
        id,
        data,
        team,
        slotIdx,
        x,
        y,
        vx: 0,
        vy: 0,
        facing,
        homeX: x,
        homeY: y,
        stamina: 100,
        abilityCharge,
        abilityUntil: 0,
        shieldUntil: 0,
        paralyzeShieldUntil: 0,
        frozenUntil: 0,
        shockedUntil: 0,
        webbedUntil: 0,
        stunUntil: 0,
        tackleUntil: 0,
        tackleCooldownUntil: 0,
        tackleDirX: facing,
        tackleDirY: 0,
        tackleHitDone: false,
        shootAnimUntil: 0,
        diveUntil: 0,
        gkHoldSince: 0,
        penalizedUntil: 0,
        pickupLockUntil: 0,
        receivedCrossUntil: 0,
        lastMissedShotAt: 0,
        warnings: 0,
      });

      const burstAt = (x: number, y: number, color: string) => {
        sim.activeVfx.push({
          kind: 'ring',
          x,
          y,
          color,
          radius: 95,
          createdAt: now,
          expiresAt: now + 650,
        });
        for (let i = 0; i < 16; i++) {
          const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.3;
          const spd = 90 + Math.random() * 120;
          sim.particles.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.55 + Math.random() * 0.25,
            maxLife: 0.8,
            color,
            size: 4 + Math.random() * 3,
          });
        }
      };

      const ctrl =
        sim.skaters.find((s) => s.id === sim.controlledId && !s.data.isGoalkeeper) ??
        sim.skaters.find((s) => s.team === 'player' && !s.data.isGoalkeeper);

      const ensureTeammate = () => {
        const already = sim.skaters.filter((s) => s.team === 'player' && !s.data.isGoalkeeper);
        if (already.length >= 2) return already[1];
        const existingDataIds = new Set(already.map((s) => s.data.id));
        const mateData =
          playerTeam.find((p) => !p.isGoalkeeper && !existingDataIds.has(p.id)) ??
          playerTeam[2] ??
          playerTeam[1];
        if (!mateData) return null;
        const slotIdx = Math.max(1, playerTeam.findIndex((p) => p.id === mateData.id));
        const spawnX = Math.max(
          FIELD_LEFT + 220,
          Math.min(FIELD_RIGHT - 180, (ctrl?.x ?? WORLD_W / 2 - 120) + 220),
        );
        const spawnY = Math.max(
          FIELD_TOP + 110,
          Math.min(FIELD_BOTTOM - 110, (ctrl?.y ?? WORLD_H / 2) + ((ctrl?.y ?? WORLD_H / 2) > WORLD_H / 2 ? -95 : 95)),
        );
        const mate = makeSkater(`p-tut-mate-${mateData.id}`, mateData, 'player', slotIdx, spawnX, spawnY, 1, 50);
        sim.skaters.push(mate);
        burstAt(spawnX, spawnY, '#38BDF8');
        soundEngine.playAbility();
        return mate;
      };

      const ensureOwnGk = () => {
        const existing = sim.skaters.find((s) => s.team === 'player' && s.data.isGoalkeeper);
        if (existing) return existing;
        const gkData = playerTeam.find((p) => p.isGoalkeeper) ?? playerTeam[0];
        if (!gkData) return null;
        const gk = makeSkater(`p-tut-gk-${gkData.id}`, gkData, 'player', 0, GOAL_LINE_LEFT + 72, WORLD_H / 2, 1, 0);
        clampGoalkeeperToArea(gk, sim.playerSide);
        gk.homeX = gk.x;
        gk.homeY = gk.y;
        sim.skaters.push(gk);
        burstAt(gk.x, gk.y, '#FACC15');
        soundEngine.playAbility();
        return gk;
      };

      const ensureOneRival = () => {
        const existing = sim.skaters.find((s) => s.team === 'ai' && !s.data.isGoalkeeper);
        if (existing) return existing;
        const rivalData = aiTeam.find((p) => !p.isGoalkeeper) ?? aiTeam[1] ?? aiTeam[0];
        if (!rivalData) return null;
        const slotIdx = Math.max(1, aiTeam.findIndex((p) => p.id === rivalData.id));
        const spawnX = Math.max(
          FIELD_LEFT + 260,
          Math.min(FIELD_RIGHT - 190, (ctrl?.x ?? WORLD_W / 2 - 100) + 210),
        );
        const spawnY = WORLD_H / 2;
        const rival = makeSkater(`ai-tut-1-${rivalData.id}`, rivalData, 'ai', slotIdx, spawnX, spawnY, -1, 15);
        sim.skaters.push(rival);
        burstAt(spawnX, spawnY, '#10B981');
        soundEngine.playWhistle();
        return rival;
      };

      const ensureRivalGk = () => {
        const existing = sim.skaters.find((s) => s.team === 'ai' && s.data.isGoalkeeper);
        if (existing) return existing;
        const gkData = aiTeam.find((p) => p.isGoalkeeper) ?? aiTeam[0];
        if (!gkData) return null;
        const gk = makeSkater(`ai-tut-gk-${gkData.id}`, gkData, 'ai', 0, GOAL_LINE_RIGHT - 72, WORLD_H / 2, -1, 0);
        clampGoalkeeperToArea(gk, sim.playerSide);
        gk.homeX = gk.x;
        gk.homeY = gk.y;
        sim.skaters.push(gk);
        burstAt(gk.x, gk.y, '#F43F5E');
        soundEngine.playAbility();
        return gk;
      };

      if (step.id === 'pickup') {
        const px = Math.max(
          FIELD_LEFT + 180,
          Math.min(FIELD_RIGHT - 180, (ctrl?.x ?? WORLD_W / 2 - 140) + 185),
        );
        const py = WORLD_H / 2;
        sim.puck.ownerId = null;
        sim.puck.x = px;
        sim.puck.y = py;
        sim.puck.z = 0;
        sim.puck.vx = 0;
        sim.puck.vy = 0;
        sim.puck.vz = 0;
        burstAt(px, py, '#38BDF8');
      } else if (step.id === 'pass') {
        ensureTeammate();
        if (ctrl) {
          sim.puck.ownerId = ctrl.id;
          sim.puck.x = ctrl.x + ctrl.facing * 24;
          sim.puck.y = ctrl.y + 10;
          sim.puck.z = 0;
          sim.puck.vx = 0;
          sim.puck.vy = 0;
          sim.puck.vz = 0;
        }
      } else if (step.id === 'lob') {
        ensureTeammate();
        if (ctrl && !sim.puck.ownerId) {
          sim.puck.ownerId = ctrl.id;
        }
      } else if (step.id === 'switch_gk') {
        ensureTeammate();
        ensureOwnGk();
      } else if (step.id === 'tackle') {
        ensureTeammate();
        ensureOwnGk();
        const rival = ensureOneRival();
        if (rival) {
          sim.puck.ownerId = rival.id;
          sim.puck.x = rival.x - 24;
          sim.puck.y = rival.y + 10;
          sim.puck.z = 0;
          sim.puck.vx = 0;
          sim.puck.vy = 0;
          sim.puck.vz = 0;
        }
      } else if (step.id === 'set_pieces') {
        ensureTeammate();
        ensureOwnGk();
        ensureOneRival();
      } else if (step.id === 'ability') {
        ensureTeammate();
        ensureOwnGk();
        ensureOneRival();
        for (const s of sim.skaters) {
          if (s.team === 'player' && !s.data.isGoalkeeper) {
            s.abilityCharge = 100;
          }
        }
      } else if (step.id === 'cards_double') {
        ensureTeammate();
        ensureOwnGk();
        ensureOneRival();
        playerCardUsedRef.current = false;
        setPlayerCardUsed(false);
        if (!playerCardRef.current) {
          const demoCard = MODIFIER_CARD_BY_ID['canon_gamma'];
          playerCardRef.current = demoCard;
          setPlayerCard(demoCard);
        }
      } else if (step.id === 'score_goal') {
        ensureTeammate();
        ensureOwnGk();
        ensureOneRival();
        ensureRivalGk();
        if (ctrl) {
          ctrl.x = WORLD_W / 2 - 40;
          ctrl.y = WORLD_H / 2;
          ctrl.vx = 0;
          ctrl.vy = 0;
          ctrl.facing = 1;
          sim.controlledId = ctrl.id;
          sim.puck.ownerId = ctrl.id;
          sim.puck.x = ctrl.x + 26;
          sim.puck.y = ctrl.y;
          sim.puck.z = 0;
          sim.puck.vx = 0;
          sim.puck.vy = 0;
          sim.puck.vz = 0;
          burstAt(ctrl.x, ctrl.y, '#FACC15');
        }
      } else if (step.id === 'progression_final') {
        // Fill remaining 5v5 squads for the finale celebration!
        const playerSlots: Array<[number, number]> = [
          [GOAL_LINE_LEFT + 72, WORLD_H / 2],
          [WORLD_W / 2 - 280, WORLD_H / 2 - 140],
          [WORLD_W / 2 - 280, WORLD_H / 2 + 140],
          [WORLD_W / 2 - 120, WORLD_H / 2 - 90],
          [WORLD_W / 2 - 120, WORLD_H / 2 + 90],
        ];
        const aiSlots: Array<[number, number]> = [
          [GOAL_LINE_RIGHT - 72, WORLD_H / 2],
          [WORLD_W / 2 + 280, WORLD_H / 2 - 140],
          [WORLD_W / 2 + 280, WORLD_H / 2 + 140],
          [WORLD_W / 2 + 120, WORLD_H / 2 - 90],
          [WORLD_W / 2 + 120, WORLD_H / 2 + 90],
        ];
        const existingPlayerIds = new Set(sim.skaters.filter((s) => s.team === 'player').map((s) => s.data.id));
        playerTeam.forEach((p, idx) => {
          if (existingPlayerIds.has(p.id)) return;
          const [px, py] = playerSlots[idx] ?? [WORLD_W / 2 - 180, WORLD_H / 2];
          const sk = makeSkater(`p-tut-full-${idx}-${p.id}`, p, 'player', idx, px, py, 1, 80);
          if (p.isGoalkeeper) clampGoalkeeperToArea(sk, sim.playerSide);
          sim.skaters.push(sk);
          burstAt(sk.x, sk.y, '#38BDF8');
        });
        const existingAiIds = new Set(sim.skaters.filter((s) => s.team === 'ai').map((s) => s.data.id));
        aiTeam.forEach((p, idx) => {
          if (existingAiIds.has(p.id)) return;
          const [ax, ay] = aiSlots[idx] ?? [WORLD_W / 2 + 180, WORLD_H / 2];
          const sk = makeSkater(`ai-tut-full-${idx}-${p.id}`, p, 'ai', idx, ax, ay, -1, 30);
          if (p.isGoalkeeper) clampGoalkeeperToArea(sk, sim.playerSide);
          sim.skaters.push(sk);
          burstAt(sk.x, sk.y, '#10B981');
        });
      }
    }
  }, [finishTutorialNow, playerTeam, aiTeam]);

  const notifyTutorialAction = useCallback(
    (action: TutorialActionType) => {
      if (!isTutorial) return;
      const step = TUTORIAL_STEPS[tutorialStepIdxRef.current];
      if (!step || step.requiredAction !== action || tutorialStepDoneRef.current) return;
      tutorialStepDoneRef.current = true;
      setTutorialStepDone(true);
      soundEngine.playAbility();
      if (tutorialAutoTimerRef.current !== null) {
        window.clearTimeout(tutorialAutoTimerRef.current);
      }
      tutorialAutoTimerRef.current = window.setTimeout(() => {
        advanceTutorialStep();
      }, 1550);
    },
    [isTutorial, advanceTutorialStep],
  );

  useEffect(() => {
    return () => {
      if (tutorialAutoTimerRef.current !== null) {
        window.clearTimeout(tutorialAutoTimerRef.current);
      }
    };
  }, []);

  // Online channel & live transport state
  const onlineChannelRef = useRef<OnlineMatchChannel | null>(null);
  const [onlineTransport, setOnlineTransport] = useState<TransportMode>('connecting');
  const [forfeitConfirmOpen, setForfeitConfirmOpen] = useState(false);
  const remoteInputRef = useRef<{
    mx: number;
    my: number;
    sprint: boolean;
    pendingActions: OnlineActionEvent[];
    processedActionIds: Set<number>;
  }>({
    mx: 0,
    my: 0,
    sprint: false,
    pendingActions: [],
    processedActionIds: new Set<number>(),
  });
  const guestActionSeqRef = useRef(0);
  const guestInputSeqRef = useRef(0);
  const guestRecentActionsRef = useRef<Array<{ ev: OnlineActionEvent; sentAt: number }>>([]);
  const guestLatestSnapRef = useRef<OnlineWorldSnapshot | null>(null);
  const guestSnapRxAtRef = useRef<number>(0);
  const guestSnapIntervalMsRef = useRef<number>(45);
  const guestSwitchLockRef = useRef<{ id: string; until: number }>({ id: '', until: 0 });
  const guestShotLockRef = useRef<{ oldOwnerId: string; until: number }>({ oldOwnerId: '', until: 0 });
  const guestLastSentInputRef = useRef<{ mx: number; my: number; sprint: boolean }>({
    mx: 0,
    my: 0,
    sprint: false,
  });
  const guestLastEventIdRef = useRef(0);
  const guestOptimisticSfxRef = useRef<{ sfx: string; at: number }>({ sfx: '', at: 0 });
  const hostSnapSeqRef = useRef(0);
  const hostNetEventRef = useRef<OnlineWorldSnapshot['ev'] | undefined>(undefined);
  const hostNetEventSeqRef = useRef(0);
  const hostForceSyncRef = useRef(false);
  const onlineMatchBootMsRef = useRef<number>(Date.now());
  const onlineFinishHandledRef = useRef(false);
  const perfTierRef = useRef<0 | 1 | 2>(0);
  const rinkCacheRef = useRef<HTMLCanvasElement | null>(null);

  const emitNetSfx = useCallback(
    (
      sfx: NonNullable<OnlineWorldSnapshot['ev']>['sfx'],
      px?: number,
      py?: number,
      col?: string,
    ) => {
      if (!isOnlineHost) return;
      hostNetEventSeqRef.current += 1;
      hostNetEventRef.current = {
        id: hostNetEventSeqRef.current,
        sfx,
        px: px !== undefined ? Math.round(px) : undefined,
        py: py !== undefined ? Math.round(py) : undefined,
        col,
      };
      hostForceSyncRef.current = true;
    },
    [isOnlineHost],
  );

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
  // Live Control Layout Editor state (available inside Training Mode)
  const [editingControls, setEditingControls] = useState(false);
  const editingControlsRef = useRef(editingControls);
  useEffect(() => {
    editingControlsRef.current = editingControls;
  }, [editingControls]);
  const [draftLayout, setDraftLayout] = useState<ControlsLayout>(controlsLayout);
  const [selectedControl, setSelectedControl] = useState<ControlButtonId | 'joysticks'>('sprint');
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const dragControlRef = useRef<{
    id: ControlButtonId;
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  useEffect(() => {
    if (!editingControls) {
      setDraftLayout(controlsLayout);
    }
  }, [controlsLayout, editingControls]);

  // Modifier Cards (1-of-3 pre-match draft + in-match CARTA pause/reveal + AI secret card)
  // Disabled in Online mode because real-time online matches cannot be paused!
  // In Tutorial mode, pre-equip Cañón Gamma so Doctor Doom can let the player try activating a real Modifier Card!
  const [playerDraftOptions, setPlayerDraftOptions] = useState<ModifierCardDef[]>(() =>
    isTraining || isTutorial || isOnline ? [] : dealModifierDraft(3),
  );
  const [cardDraftOpen, setCardDraftOpen] = useState<boolean>(
    () => !isTraining && !isTutorial && !isOnline,
  );
  const [playerCard, setPlayerCard] = useState<ModifierCardDef | null>(() =>
    isTutorial ? MODIFIER_CARD_BY_ID['canon_gamma'] : null,
  );
  const [playerCardUsed, setPlayerCardUsed] = useState<boolean>(false);
  const [aiCard, setAiCard] = useState<ModifierCardDef | null>(() =>
    isTraining || isTutorial || isOnline ? null : pickAiModifierFromDraft(dealModifierDraft(3)),
  );
  const [aiCardUsed, setAiCardUsed] = useState<boolean>(false);
  const [cardReveal, setCardReveal] = useState<{
    card: ModifierCardDef;
    team: 'player' | 'ai';
    openedAt: number;
  } | null>(null);
  const [thorBannerVisible, setThorBannerVisible] = useState<boolean>(false);
  const [draftTimeLeftMs, setDraftTimeLeftMs] = useState<number>(5000);

  const playerCardRef = useRef<ModifierCardDef | null>(playerCard);
  const playerCardUsedRef = useRef<boolean>(playerCardUsed);
  const aiCardRef = useRef<ModifierCardDef | null>(aiCard);
  const aiCardUsedRef = useRef<boolean>(aiCardUsed);
  const cardRevealRef = useRef<typeof cardReveal>(cardReveal);
  const cardRevealTimerRef = useRef<number | null>(null);
  const thorTimerRef = useRef<number | null>(null);

  useEffect(() => {
    playerCardRef.current = playerCard;
  }, [playerCard]);
  useEffect(() => {
    playerCardUsedRef.current = playerCardUsed;
  }, [playerCardUsed]);
  useEffect(() => {
    aiCardRef.current = aiCard;
  }, [aiCard]);
  useEffect(() => {
    aiCardUsedRef.current = aiCardUsed;
  }, [aiCardUsed]);
  useEffect(() => {
    cardRevealRef.current = cardReveal;
  }, [cardReveal]);

  useEffect(() => {
    return () => {
      if (cardRevealTimerRef.current !== null) window.clearTimeout(cardRevealTimerRef.current);
      if (thorTimerRef.current !== null) window.clearTimeout(thorTimerRef.current);
    };
  }, []);

  const activeLayout = editingControls ? draftLayout : controlsLayout;
  const [hudState, setHudState] = useState({
    clockSec: MATCH_TOTAL_SEC,
    half: 1 as 1 | 2,
    playerSide: 'left' as 'left' | 'right',
    playerGoals: 0,
    aiGoals: 0,
    controlledName: playerTeam[1]?.name ?? playerTeam[0]?.name ?? '',
    controlledRole: playerTeam[1]?.role ?? playerTeam[0]?.role ?? 'Delantero',
    controlledIsGk: false,
    controlledAbilityName: playerTeam[1]?.ability?.name ?? 'Portero',
    controlledAbilityCharge: 0,
    controlledAbilityColor: '#38BDF8',
    controlledStamina: 100,
    possessionPct: 50,
    hasPuck: false,
    lobMode: false,
    doubleGoalsActive: false,
    clockFrozen: false,
    penaltyBanner: null as { kind: 'penalti' | 'penalti_campo'; team: 'player' | 'ai'; secLeft: number } | null,
    activeModifiers: [] as Array<{ cardId: ModifierCardId; team: 'player' | 'ai'; secLeft: number }>,
    goalBanner: null as { scorer: string; team: 'player' | 'ai'; pointsAwarded?: number } | null,
    setPieceBanner: null as { title: string; subtitle: string; team: 'player' | 'ai' } | null,
    setPieceWait: null as {
      kind: 'goal_kick' | 'corner' | 'throw_in' | 'free_hit';
      isMine: boolean;
      waitSecLeft: number;
      canPass: boolean;
    } | null,
    onlineHalftimeSec: 0,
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
    activeVfx: AbilityVfx[];
    controlledId: string;
    remoteControlledId: string;
    clockSec: number;
    half: 1 | 2;
    halftimeTriggered: boolean;
    onlineHalftimeUntil: number;
    playerSide: 'left' | 'right';
    playerGoals: number;
    aiGoals: number;
    goalFreezeUntil: number;
    goalPendingReset: boolean;
    goalBanner: { scorer: string; team: 'player' | 'ai'; pointsAwarded?: number } | null;
    setPieceFreezeUntil: number;
    setPieceLock: null | {
      kind: 'goal_kick' | 'corner' | 'throw_in' | 'free_hit';
      team: 'player' | 'ai';
      takerId: string;
      spotX: number;
      spotY: number;
      waitEndsAt: number;
      autoPassAt: number;
    };
    setPieceBanner: { title: string; subtitle: string; team: 'player' | 'ai'; expiresAt: number } | null;
    refereeBanner: RefereeBanner | null;
    refereeBusy: boolean;
    doubleGoalsAnnounced: boolean;
    activeModifiers: Array<{ cardId: ModifierCardId; team: 'player' | 'ai'; expiresAt: number }>;
    clockFrozenUntil: number;
    penaltyMode: null | {
      kind: 'penalti' | 'penalti_campo';
      team: 'player' | 'ai';
      takerId: string;
      gkId: string;
      expiresAt: number;
      aiShootAt: number;
      shotFired: boolean;
    };
    aiCardNextCheckAt: number;
    camX: number;
    camY: number;
    camZoom: number;
    camShake: number;
    lastExciteAt: number;
    skateMarks: SkateMark[];
    goalRipple: GoalNetRipple | null;
    floatingCallouts: FloatingCallout[];
    goalConfetti: GoalConfettiPiece[];
    screenFlash: { color: string; alpha: number; decay: number } | null;
    timedFinishFlash: { x: number; y: number; until: number } | null;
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
    heroStats: Record<string, { goals: number; shots: number; tackles: number; abilities: number; saves: number }>;
    lastGuestPuckCharId: string | null;
    finished: boolean;
    paused: boolean;
    halftimeOpen: boolean;
  } | null>(null);

  // Sync React pause/halftime/portrait-lock/control-editor/card-draft/card-reveal into simRef
  // ONLINE MATCHES CAN NEVER BE PAUSED!
  useEffect(() => {
    if (simRef.current) {
      if (isOnline) {
        simRef.current.paused = false;
        simRef.current.halftimeOpen = false;
      } else {
        simRef.current.paused =
          paused || forcePaused || editingControls || cardDraftOpen || Boolean(cardReveal);
        simRef.current.halftimeOpen = halftimeOpen;
      }
    }
  }, [isOnline, paused, forcePaused, halftimeOpen, editingControls, cardDraftOpen, cardReveal]);

  // Build home positions for a side ('left' or 'right') using player's tactical Lineup coordinates!
  const computeHomePositions = useCallback(
    (side: 'left' | 'right', isPlayerTeam: boolean, idx: number) => {
      const halfSpan = (WORLD_W / 2 - (GOAL_LINE_LEFT + 18));
      let normX = 0.25;
      let normY = 0.5;
      if (isPlayerTeam && playerLineup[idx]) {
        normX = playerLineup[idx].x;
        normY = playerLineup[idx].y;
      } else if (!isPlayerTeam && opponentLineup && opponentLineup[idx]) {
        normX = opponentLineup[idx].x;
        normY = opponentLineup[idx].y;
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
    [playerLineup, opponentLineup],
  );

  // Reset skaters & puck to faceoff positions
  const resetFaceoff = useCallback(
    (side: 'left' | 'right', clearPenalties = false) => {
      const sim = simRef.current;
      if (!sim) return;
      const aiSide = side === 'left' ? 'right' : 'left';
      if (isTraining || (isTutorial && sim.skaters.length === 1)) {
        const solo = sim.skaters[0];
        if (solo) {
          solo.x = WORLD_W / 2 - 140;
          solo.y = WORLD_H / 2;
          solo.homeX = WORLD_W / 2 - 140;
          solo.homeY = WORLD_H / 2;
          solo.vx = 0;
          solo.vy = 0;
          solo.facing = 1;
          solo.stunUntil = 0;
          solo.tackleUntil = 0;
          solo.receivedCrossUntil = 0;
          solo.abilityCharge = isTraining ? 100 : solo.abilityCharge;
        }
      } else {
        for (const s of sim.skaters) {
          const teamSide = s.team === 'player' ? side : aiSide;
          const pos = computeHomePositions(teamSide, s.team === 'player', s.slotIdx);
          s.homeX = pos.x;
          s.homeY = pos.y;
          s.x = pos.x;
          s.y = pos.y;
          s.vx = 0;
          s.vy = 0;
          if (s.data.isGoalkeeper) {
            clampGoalkeeperToArea(s, side);
            s.homeX = s.x;
            s.homeY = s.y;
          }
          s.facing = teamSide === 'left' ? 1 : -1;
          s.stunUntil = 0;
          s.tackleUntil = 0;
          s.receivedCrossUntil = 0;
          s.lastMissedShotAt = 0;
          if (clearPenalties) s.penalizedUntil = 0;
        }
      }
      sim.puck.x = WORLD_W / 2;
      sim.puck.y = WORLD_H / 2;
      sim.puck.z = 0;
      sim.puck.vx = 0;
      sim.puck.vy = 0;
      sim.puck.vz = 0;
      sim.puck.ownerId = null;
      sim.puck.shotOriginX = WORLD_W / 2;
      sim.puck.shotOriginY = WORLD_H / 2;
      sim.puck.shotPower = 0;
      sim.puck.shotAt = 0;
      sim.puck.shotWasCutback = false;
      sim.puck.passFromTeam = null;
      sim.puck.spin = 0;
      sim.puck.timedPerfect = false;
      sim.puck.trail = [];
      sim.goalRipple = null;
      sim.setPieceLock = null;
      sim.setPieceFreezeUntil = 0;
      sim.goalPendingReset = false;
      sim.goalFreezeUntil = 0;
      sim.goalBanner = null;
    },
    [computeHomePositions, isTraining, isTutorial],
  );

  // Initialize simulation once
  const initSimulation = useCallback(() => {
    const startSide: 'left' | 'right' = 'left';
    const skaters: SkaterEntity[] = [];

    if (isTraining || isTutorial) {
      // SOLO START: Both Training & the initial steps of the Tutorial start with ONLY your 1 Avenger on the rink!
      // In Tutorial mode, teammate, goalkeeper, rivals, and rival GK appear progressively step-by-step.
      const soloHero = playerTeam.find((p) => !p.isGoalkeeper) ?? playerTeam[0];
      if (soloHero) {
        const startX = isTutorial ? WORLD_W / 2 - 140 : WORLD_W / 2 - 90;
        skaters.push({
          id: `p-solo-${soloHero.id}`,
          data: soloHero,
          team: 'player',
          slotIdx: 1,
          x: startX,
          y: WORLD_H / 2,
          vx: 0,
          vy: 0,
          facing: 1,
          homeX: startX,
          homeY: WORLD_H / 2,
          stamina: 100,
          abilityCharge: isTraining ? 100 : 35,
          abilityUntil: 0,
          shieldUntil: 0,
          paralyzeShieldUntil: 0,
          frozenUntil: 0,
          shockedUntil: 0,
          webbedUntil: 0,
          stunUntil: 0,
          tackleUntil: 0,
          tackleCooldownUntil: 0,
          tackleDirX: 1,
          tackleDirY: 0,
          tackleHitDone: false,
          shootAnimUntil: 0,
          diveUntil: 0,
          gkHoldSince: 0,
          penalizedUntil: 0,
          pickupLockUntil: 0,
          receivedCrossUntil: 0,
          lastMissedShotAt: 0,
          warnings: 0,
        });
      }
    } else {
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
          paralyzeShieldUntil: 0,
          frozenUntil: 0,
          shockedUntil: 0,
          webbedUntil: 0,
          stunUntil: 0,
          tackleUntil: 0,
          tackleCooldownUntil: 0,
          tackleDirX: 1,
          tackleDirY: 0,
          tackleHitDone: false,
          shootAnimUntil: 0,
          diveUntil: 0,
          gkHoldSince: 0,
          penalizedUntil: 0,
          pickupLockUntil: 0,
          receivedCrossUntil: 0,
          lastMissedShotAt: 0,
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
          paralyzeShieldUntil: 0,
          frozenUntil: 0,
          shockedUntil: 0,
          webbedUntil: 0,
          stunUntil: 0,
          tackleUntil: 0,
          tackleCooldownUntil: 0,
          tackleDirX: -1,
          tackleDirY: 0,
          tackleHitDone: false,
          shootAnimUntil: 0,
          diveUntil: 0,
          gkHoldSince: 0,
          penalizedUntil: 0,
          pickupLockUntil: 0,
          receivedCrossUntil: 0,
          lastMissedShotAt: 0,
          warnings: 0,
        });
      });

      for (const s of skaters) {
        if (s.data.isGoalkeeper) {
          clampGoalkeeperToArea(s, startSide);
          s.homeX = s.x;
          s.homeY = s.y;
        }
      }
    }

    // Pick forward-most OUTFIELD player initially (never start on the goalkeeper!)
    const initialControlled =
      skaters
        .filter((s) => s.team === 'player' && !s.data.isGoalkeeper)
        .sort((a, b) => b.x - a.x)[0]?.id ?? skaters[1]?.id ?? skaters[0].id;
    const initialRemoteControlled =
      skaters
        .filter((s) => s.team === 'ai' && !s.data.isGoalkeeper)
        .sort((a, b) => a.x - b.x)[0]?.id ?? skaters[6]?.id ?? skaters[0].id;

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
        shotOriginX: WORLD_W / 2,
        shotOriginY: WORLD_H / 2,
        shotPower: 0,
        shotAt: 0,
        shotWasCutback: false,
        passFromTeam: null,
        passFromX: WORLD_W / 2,
        passFromY: WORLD_H / 2,
        passFromTime: 0,
        spin: 0,
        timedPerfect: false,
        trail: [],
      },
      particles: [],
      activeVfx: [],
      controlledId: initialControlled,
      remoteControlledId: initialRemoteControlled,
      clockSec: MATCH_TOTAL_SEC,
      half: 1,
      halftimeTriggered: false,
      onlineHalftimeUntil: 0,
      playerSide: startSide,
      playerGoals: 0,
      aiGoals: 0,
      goalFreezeUntil: 0,
      goalPendingReset: false,
      goalBanner: null,
      setPieceFreezeUntil: 0,
      setPieceLock: null,
      setPieceBanner: null,
      refereeBanner: null,
      refereeBusy: false,
      doubleGoalsAnnounced: false,
      activeModifiers: [],
      clockFrozenUntil: 0,
      penaltyMode: null,
      aiCardNextCheckAt: performance.now() + 9000,
      camX: WORLD_W / 2,
      camY: WORLD_H / 2,
      camZoom: 1,
      camShake: 0,
      lastExciteAt: 0,
      skateMarks: [],
      goalRipple: null,
      floatingCallouts: [],
      goalConfetti: [],
      screenFlash: null,
      timedFinishFlash: null,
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
      heroStats: {},
      lastGuestPuckCharId: null,
      finished: false,
      paused: !isTraining && !isTutorial && !isOnline,
      halftimeOpen: false,
    };
  }, [playerTeam, aiTeam, computeHomePositions, isTraining, isTutorial, isOnline]);

  useEffect(() => {
    initSimulation();
  }, [initSimulation]);

  // Spawn snow/ice burst particles (auto-throttled on low-end devices to keep 60fps locked!)
  const spawnParticles = useCallback(
    (x: number, y: number, color: string, count = 10, speed = 130) => {
      const sim = simRef.current;
      if (!sim) return;
      const tier = perfTierRef.current;
      const maxPool = tier === 0 ? 85 : tier === 1 ? 42 : 20;
      const scaledCount =
        tier === 0 ? count : tier === 1 ? Math.max(3, Math.ceil(count * 0.55)) : Math.max(2, Math.ceil(count * 0.3));
      const available = maxPool - sim.particles.length;
      if (available <= 0) return;
      const emitCount = Math.min(scaledCount, available);
      for (let i = 0; i < emitCount; i++) {
        const ang = (Math.PI * 2 * i) / emitCount + Math.random() * 0.5;
        const spd = speed * (0.4 + Math.random() * 0.7);
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.42 + Math.random() * 0.32,
          maxLife: 0.74,
          color,
          size: 3 + Math.floor(Math.random() * 4),
        });
      }
    },
    [],
  );

  // Spawn punchy arcade-broadcast callout above the ice (strictly capped for 60fps!)
  const spawnCallout = useCallback(
    (x: number, y: number, text: string, color: string, bg = '#07101F', scale = 1) => {
      const sim = simRef.current;
      if (!sim) return;
      if (sim.floatingCallouts.length >= 10) {
        sim.floatingCallouts.shift();
      }
      sim.floatingCallouts.push({
        x,
        y: y - 42,
        vy: -56,
        text,
        color,
        bg,
        life: 1.05,
        maxLife: 1.05,
        scale,
      });
    },
    [],
  );

  // Explosive stadium confetti & triple shockwave celebration on GOALS!
  const spawnGoalCelebration = useCallback((x: number, y: number, isFriendlyScore: boolean) => {
    const sim = simRef.current;
    if (!sim) return;
    const now = performance.now();
    const tier = perfTierRef.current;
    const palette = isFriendlyScore
      ? ['#FACC15', '#38BDF8', '#34D399', '#FFFFFF', '#F59E0B']
      : ['#FB7185', '#FACC15', '#FFFFFF', '#F43F5E', '#38BDF8'];

    // Triple expanding goal-mouth shockwave rings
    sim.activeVfx.push(
      {
        kind: 'nova',
        x,
        y,
        color: isFriendlyScore ? '#FACC15' : '#FB7185',
        color2: '#FFFFFF',
        radius: 240,
        createdAt: now,
        expiresAt: now + 760,
      },
      {
        kind: 'ring',
        x,
        y,
        color: isFriendlyScore ? '#38BDF8' : '#F43F5E',
        radius: 340,
        createdAt: now + 70,
        expiresAt: now + 920,
      },
    );

    sim.screenFlash = {
      color: isFriendlyScore ? '#FACC15' : '#FB7185',
      alpha: 0.34,
      decay: 1.15,
    };

    const maxConfetti = tier === 0 ? 68 : tier === 1 ? 34 : 16;
    const inwardX = x < WORLD_W / 2 ? 1 : -1;
    const emit = Math.min(maxConfetti, Math.max(0, maxConfetti - sim.goalConfetti.length));
    for (let i = 0; i < emit; i++) {
      const spread = (Math.random() - 0.5) * Math.PI * 1.15;
      const spd = 190 + Math.random() * 380;
      sim.goalConfetti.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 90,
        vx: inwardX * Math.cos(spread) * spd * 0.85 + (Math.random() - 0.5) * 160,
        vy: Math.sin(spread) * spd - 90 - Math.random() * 140,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
        color: palette[i % palette.length],
        w: 5 + Math.floor(Math.random() * 5),
        h: 3 + Math.floor(Math.random() * 4),
        life: 1.55 + Math.random() * 0.85,
        maxLife: 2.4,
      });
    }
  }, []);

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

          // Auto-switch immediately if the user's controlled skater just got sent to the penalty box!
          if (tackler.team === 'player' && sim.controlledId === tackler.id) {
            const activeMate = sim.skaters
              .filter(
                (m) =>
                  m.team === 'player' &&
                  !m.data.isGoalkeeper &&
                  m.id !== tackler.id &&
                  doneNow >= m.penalizedUntil,
              )
              .sort(
                (a, b) =>
                  Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                  Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
              )[0];
            if (activeMate) {
              sim.controlledId = activeMate.id;
              sim.mouseAiming = false;
            }
          }

          // Award free hit / falta to the victim's team at the infraction spot with 3s mandatory-pass set-piece lock!
          const spotX = Math.max(FIELD_LEFT + 32, Math.min(FIELD_RIGHT - 32, victim.x));
          const spotY = Math.max(FIELD_TOP + 28, Math.min(FIELD_BOTTOM - 28, victim.y));
          victim.x = spotX;
          victim.y = spotY;
          victim.vx = 0;
          victim.vy = 0;
          victim.stunUntil = 0;
          sim.puck.ownerId = victim.id;
          if (victim.team === 'player') {
            sim.controlledId = victim.id;
            sim.mouseAiming = false;
          } else if (isOnline) {
            sim.remoteControlledId = victim.id;
          }
          sim.puck.x = spotX;
          sim.puck.y = spotY;
          sim.puck.z = 0;
          sim.puck.vx = 0;
          sim.puck.vy = 0;
          sim.puck.vz = 0;

          // Push tackler team back cleanly for the free hit (never push a goalkeeper outside their area!)
          for (const s of sim.skaters) {
            if (s.team === tackler.team && !s.data.isGoalkeeper) {
              const d = Math.hypot(s.x - spotX, s.y - spotY);
              if (d < 165) {
                const ang = Math.atan2(s.y - spotY, s.x - spotX);
                s.x = Math.max(ICE_LEFT + 30, Math.min(ICE_RIGHT - 30, spotX + Math.cos(ang) * 175));
                s.y = Math.max(ICE_TOP + 30, Math.min(ICE_BOTTOM - 30, spotY + Math.sin(ang) * 175));
              }
            }
          }

          sim.setPieceLock = {
            kind: 'free_hit',
            team: victim.team,
            takerId: victim.id,
            spotX,
            spotY,
            waitEndsAt: doneNow,
            autoPassAt: doneNow + 7000,
          };
          sim.setPieceBanner = {
            title: '¡FALTA · BALÓN PARADO!',
            subtitle: `${victim.data.name} · Pasa sin moverte para sacar`,
            team: victim.team,
            expiresAt: doneNow + 2400,
          };
          emitNetSfx('whistle', spotX, spotY);

          sim.refereeBanner = {
            status: 'foul',
            headline: `¡FALTA! ${INFRACTION_LABELS[verdict.infractionType] ?? verdict.infractionType}`,
            detail: `${tackler.data.name} penalizado ${penaltySec}s · Certeza ${Math.round(verdict.foulProbability * 100)}%`,
            expiresAt: doneNow + 3600,
          };
        } else {
          const tStat =
            sim.heroStats[tackler.data.id] ??
            (sim.heroStats[tackler.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
          tStat.tackles += 1;
          if (tackler.team === 'player') {
            sim.cleanTackles += 1;
          }
          if (tackler.team === 'player' || isOnline) {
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
    [emitNetSfx, isOnline],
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

      // MANDATORY PASS ON SET-PIECES (no wait countdown — instant pass allowed, no dribbling away!)
      const isSetPieceTaker =
        sim.setPieceLock !== null && sim.setPieceLock.takerId === shooter.id;
      if (isSetPieceTaker) {
        sim.setPieceLock = null;
      }

      const len = Math.hypot(dirX, dirY) || 1;
      let nx = dirX / len;
      let ny = dirY / len;

      // Shooting stat reduces scatter (placement accuracy) and increases speed
      const clampedPower = Math.max(0.18, Math.min(1, powerRatio));
      // FIFA Timed Finishing sweet-spot: releasing between 72% and 89% power on a shot gives crisp precision & zip!
      const isTimedPerfect =
        !isSetPieceTaker &&
        !shooter.data.isGoalkeeper &&
        (shooter.team === 'player' || isOnline) &&
        clampedPower >= 0.72 &&
        clampedPower <= 0.89;

      const shootStat = shooter.data.stats.shooting; // 40..99
      const maxScatter = ((105 - shootStat) / 100) * (isTimedPerfect ? 0.055 : 0.14);
      const angle = Math.atan2(ny, nx) + (Math.random() - 0.5) * maxScatter;
      nx = Math.cos(angle);
      ny = Math.sin(angle);

      const isAbilityShot =
        now < shooter.abilityUntil &&
        shooter.data.ability !== null &&
        (shooter.data.ability.effectType === 'power_shot' ||
          shooter.data.ability.effectType === 'high_lob' ||
          shooter.data.ability.effectType === 'optic_laser' ||
          shooter.data.ability.effectType === 'mjolnir_thunder' ||
          shooter.data.ability.effectType === 'phoenix_nova' ||
          shooter.data.ability.effectType === 'solar_supernova' ||
          shooter.data.ability.effectType === 'hellfire_vortex' ||
          shooter.data.ability.effectType === 'team_aura');

      const baseMin = 420;
      const baseMax = 685 + shootStat * 4.0;
      let speed = baseMin + (baseMax - baseMin) * clampedPower;
      if (isTimedPerfect) {
        speed *= 1.09;
      }

      if (isAbilityShot && shooter.data.ability) {
        speed *= shooter.data.ability.powerMult;
      }

      // Modifier Card shot boosts (Cañón Gamma & Disco Fantasma)
      const hasGammaShot = sim.activeModifiers.some(
        (m) => m.cardId === 'canon_gamma' && m.team === shooter.team && now < m.expiresAt,
      );
      const hasGhostPuck = sim.activeModifiers.some(
        (m) => m.cardId === 'disco_fantasma' && m.team === shooter.team && now < m.expiresAt,
      );
      if (hasGammaShot) speed *= 1.45;
      else if (hasGhostPuck) speed *= 1.3;

      const wasCutbackFinish = now < shooter.receivedCrossUntil;
      shooter.receivedCrossUntil = 0;

      sim.puck.ownerId = null;
      sim.puck.vx = nx * speed;
      sim.puck.vy = ny * speed;
      // Realistic FIFA finesse curve ("efecto") on angled high-power shots toward goal!
      const shotSpin =
        !isSetPieceTaker && clampedPower > 0.48 && Math.abs(ny) > 0.22
          ? -Math.sign(ny) * Math.min(1, clampedPower) * (isTimedPerfect ? 0.58 : 0.34)
          : 0;
      sim.puck.spin = shotSpin;
      sim.puck.timedPerfect = isTimedPerfect;
      // STRICT Elevation: stays 100% flat on ice unless ELEVAR is pressed (or high_lob ability is active)!
      const shouldLob =
        elevate ||
        (now < shooter.abilityUntil && shooter.data.ability?.effectType === 'high_lob');
      sim.puck.vz = shouldLob ? 255 + clampedPower * 170 : 0;
      sim.puck.z = shouldLob ? 5 : 0;
      sim.puck.lastTouchTeam = shooter.team;
      sim.puck.lastTouchName = shooter.data.name;
      sim.puck.shotOriginX = shooter.x;
      sim.puck.shotOriginY = shooter.y;
      sim.puck.shotPower =
        isAbilityShot || hasGammaShot || hasGhostPuck
          ? Math.min(1.3, clampedPower + 0.25)
          : isTimedPerfect
            ? Math.min(1.15, clampedPower + 0.12)
            : clampedPower;
      sim.puck.shotAt = now;
      sim.puck.shotWasCutback = wasCutbackFinish || Boolean(sim.penaltyMode);
      sim.puck.passFromTeam = shooter.team;
      sim.puck.passFromX = shooter.x;
      sim.puck.passFromY = shooter.y;
      sim.puck.passFromTime = now;

      if (sim.penaltyMode && sim.penaltyMode.takerId === shooter.id) {
        sim.penaltyMode.shotFired = true;
        sim.penaltyMode.expiresAt = Math.min(sim.penaltyMode.expiresAt, now + 1350);
      }

      if (isTimedPerfect) {
        sim.timedFinishFlash = { x: shooter.x, y: shooter.y, until: now + 520 };
        sim.camShake = Math.max(sim.camShake, 3.8);
        sim.lastExciteAt = now;
        sim.screenFlash = { color: '#34D399', alpha: 0.2, decay: 1.8 };
        sim.activeVfx.push({
          kind: 'ring',
          x: shooter.x,
          y: shooter.y,
          color: '#34D399',
          radius: 110,
          createdAt: now,
          expiresAt: now + 380,
        });
        soundEngine.playTimedFinish();
        spawnParticles(shooter.x, shooter.y, '#34D399', 14, 180);
      } else if (clampedPower > 0.72 || isAbilityShot || hasGammaShot) {
        sim.camShake = Math.max(sim.camShake, isAbilityShot || hasGammaShot ? 5.6 : 2.8);
        sim.lastExciteAt = now;
        sim.activeVfx.push({
          kind: 'ring',
          x: shooter.x,
          y: shooter.y,
          color: hasGammaShot ? '#22C55E' : isAbilityShot && shooter.data.ability ? shooter.data.ability.color : '#FACC15',
          radius: isAbilityShot || hasGammaShot ? 130 : 88,
          createdAt: now,
          expiresAt: now + 340,
        });
        if (clampedPower > 0.82 || isAbilityShot || hasGammaShot) {
          spawnCallout(
            shooter.x,
            shooter.y,
            hasGammaShot ? '¡TIRO GAMMA!' : isAbilityShot ? '¡SUPER TIRO!' : '¡BOMBAZO!',
            hasGammaShot ? '#4ADE80' : '#FDE047',
            '#07101F',
            1.02,
          );
        }
      }

      if (wasCutbackFinish && clampedPower > 0.32) {
        spawnParticles(shooter.x, shooter.y, '#FACC15', 14, 170);
      }

      shooter.pickupLockUntil = now + (hasGhostPuck ? 160 : 300);
      shooter.shootAnimUntil = now + 260;

      if (clampedPower > 0.35 && !isSetPieceTaker) {
        const sStat =
          sim.heroStats[shooter.data.id] ??
          (sim.heroStats[shooter.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
        sStat.shots += 1;
      }

      if (shooter.team === 'player') {
        notifyTutorialAction('pass');
        notifyTutorialAction('pass_or_shoot');
        if (clampedPower > 0.35 && !isSetPieceTaker) {
          sim.shotsTaken += 1;
          if (!shooter.data.isGoalkeeper) {
            shooter.abilityCharge = Math.min(100, shooter.abilityCharge + 12);
          }
          soundEngine.playShot(clampedPower);
          emitNetSfx('shoot', shooter.x, shooter.y);
        } else {
          if (!shooter.data.isGoalkeeper) {
            shooter.abilityCharge = Math.min(100, shooter.abilityCharge + 7);
          }
          soundEngine.playPass();
          emitNetSfx('pass', shooter.x, shooter.y);
        }

        // Immediately hand control back to an outfield player once the Goalkeeper passes/clears the puck!
        if (shooter.data.isGoalkeeper) {
          const targetX = shooter.x + nx * 320;
          const targetY = shooter.y + ny * 320;
          const fieldMates = sim.skaters.filter(
            (m) => m.team === 'player' && !m.data.isGoalkeeper && now >= m.penalizedUntil,
          );
          if (fieldMates.length > 0) {
            fieldMates.sort(
              (a, b) =>
                Math.hypot(a.x - targetX, a.y - targetY) -
                Math.hypot(b.x - targetX, b.y - targetY),
            );
            sim.controlledId = fieldMates[0].id;
            sim.mouseAiming = false;
          }
        }
      } else {
        if (clampedPower > 0.35 && !isSetPieceTaker) {
          if (isOnline && !shooter.data.isGoalkeeper) {
            shooter.abilityCharge = Math.min(100, shooter.abilityCharge + 12);
          }
          soundEngine.playShot(clampedPower * 0.7);
          emitNetSfx('shoot', shooter.x, shooter.y);
        } else {
          if (isOnline && !shooter.data.isGoalkeeper) {
            shooter.abilityCharge = Math.min(100, shooter.abilityCharge + 7);
          }
          soundEngine.playPass();
          emitNetSfx('pass', shooter.x, shooter.y);
        }
        // In Online mode, hand control back from Guest's Goalkeeper to nearest outfield teammate!
        if (isOnline && shooter.data.isGoalkeeper) {
          const targetX = shooter.x + nx * 320;
          const targetY = shooter.y + ny * 320;
          const fieldMates = sim.skaters.filter(
            (m) => m.team === 'ai' && !m.data.isGoalkeeper && now >= m.penalizedUntil,
          );
          if (fieldMates.length > 0) {
            fieldMates.sort(
              (a, b) =>
                Math.hypot(a.x - targetX, a.y - targetY) -
                Math.hypot(b.x - targetX, b.y - targetY),
            );
            sim.remoteControlledId = fieldMates[0].id;
          }
        }
      }

      spawnParticles(
        sim.puck.x,
        sim.puck.y,
        hasGammaShot
          ? '#22C55E'
          : hasGhostPuck
            ? '#818CF8'
            : isAbilityShot && shooter.data.ability
              ? shooter.data.ability.color
              : '#E0F2FE',
        isAbilityShot || hasGammaShot || hasGhostPuck ? 18 : 8,
        180,
      );
    },
    [spawnParticles, spawnCallout, emitNetSfx, isOnline, notifyTutorialAction],
  );

  // Trigger Slide Tackle / Racha lunge
  const triggerSlideTackle = useCallback(
    (skater: SkaterEntity, dirX?: number, dirY?: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const now = performance.now();
      // Cannot tackle while locked on a set piece!
      if (sim.setPieceLock && sim.setPieceLock.takerId === skater.id) return;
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
      const hasTotalPress = sim.activeModifiers.some(
        (m) => m.cardId === 'presion_total' && m.team === skater.team && now < m.expiresAt,
      );
      const hasGiant = sim.activeModifiers.some(
        (m) => m.cardId === 'modo_gigante' && m.team === skater.team && now < m.expiresAt,
      );
      skater.tackleCooldownUntil = now + (hasTotalPress ? 420 : 1350);
      skater.tackleHitDone = false;
      skater.facing = skater.tackleDirX >= 0 ? 1 : -1;

      const lungeSpeed =
        (450 + skater.data.stats.speed * 2.5 + skater.data.stats.strength * 1.4) *
        (hasGiant ? 1.25 : 1);
      skater.vx = skater.tackleDirX * lungeSpeed;
      skater.vy = skater.tackleDirY * lungeSpeed;

      soundEngine.playTackle();
      emitNetSfx('tackle', skater.x, skater.y);
      spawnParticles(skater.x, skater.y + 14, hasGiant ? '#F59E0B' : '#BAE6FD', 10, 120);
      if (skater.team === 'player') notifyTutorialAction('tackle');
    },
    [spawnParticles, emitNetSfx, notifyTutorialAction],
  );

  // Activate Unique Marvel Ability! (Goalkeepers have NO active ability)
  const triggerUniqueAbility = useCallback(
    (skater: SkaterEntity) => {
      const sim = simRef.current;
      if (!sim) return;
      const now = performance.now();
      if (
        sim.setPieceLock !== null ||
        sim.penaltyMode !== null ||
        now < sim.goalFreezeUntil ||
        now < sim.onlineHalftimeUntil
      ) {
        return;
      }
      if (skater.data.isGoalkeeper || !skater.data.ability) return;
      if (skater.abilityCharge < 100 || now < skater.penalizedUntil) return;

      const ab = skater.data.ability;
      skater.abilityCharge = 0;
      skater.abilityUntil = now + ab.durationMs;
      const abStat =
        sim.heroStats[skater.data.id] ??
        (sim.heroStats[skater.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
      abStat.abilities += 1;
      if (skater.team === 'player') {
        sim.abilitiesUsed += 1;
        notifyTutorialAction('ability');
      }

      soundEngine.playAbility();
      emitNetSfx('ability', skater.x, skater.y, ab.color);
      spawnParticles(skater.x, skater.y, ab.color, 24, 235);
      sim.camShake = Math.max(sim.camShake, 4.6);
      sim.lastExciteAt = now;
      sim.screenFlash = { color: ab.color, alpha: 0.24, decay: 1.5 };
      spawnCallout(skater.x, skater.y - 10, `¡${ab.name.toUpperCase()}!`, '#FFFFFF', ab.color, 1.12);

      const eff = ab.effectType;
      const oppGoalX =
        (skater.team === 'player' ? sim.playerSide === 'left' : sim.playerSide === 'right')
          ? GOAL_LINE_RIGHT
          : GOAL_LINE_LEFT;
      const rivals = sim.skaters.filter(
        (other) => other.team !== skater.team && now >= other.penalizedUntil,
      );

      // Default double activation shockwave ring VFX
      sim.activeVfx.push(
        {
          kind: 'ring',
          x: skater.x,
          y: skater.y,
          color: ab.color,
          radius: 175,
          createdAt: now,
          expiresAt: now + 520,
        },
        {
          kind: 'ring',
          x: skater.x,
          y: skater.y,
          color: '#FFFFFF',
          radius: 115,
          createdAt: now + 45,
          expiresAt: now + 420,
        },
      );

      if (eff === 'shield') {
        skater.shieldUntil = now + ab.durationMs;
      } else if (eff === 'paralyze_shield') {
        // LEGENDARY PARALYZING SHIELD: protects skater AND paralyzes any approaching rival!
        skater.shieldUntil = now + ab.durationMs;
        skater.paralyzeShieldUntil = now + ab.durationMs;
        sim.activeVfx.push({
          kind: 'nova',
          x: skater.x,
          y: skater.y,
          color: ab.color,
          color2: '#FACC15',
          radius: 220,
          createdAt: now,
          expiresAt: now + 700,
        });
        for (const other of rivals) {
          const d = Math.hypot(other.x - skater.x, other.y - skater.y);
          if (d < 210) {
            other.shockedUntil = now + 2200;
            other.stunUntil = now + 1500;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = skater.id;
            sim.activeVfx.push({
              kind: 'bolt',
              x: skater.x,
              y: skater.y,
              x2: other.x,
              y2: other.y,
              color: '#FACC15',
              color2: '#38BDF8',
              radius: 10,
              createdAt: now,
              expiresAt: now + 650,
            });
          }
        }
      } else if (eff === 'freeze_wave') {
        for (const other of rivals) {
          if (Math.hypot(other.x - skater.x, other.y - skater.y) < 310) {
            other.frozenUntil = now + 2700;
            spawnParticles(other.x, other.y, '#7DD3FC', 12, 95);
          }
        }
      } else if (eff === 'chain_lightning') {
        const targets = [...rivals]
          .sort(
            (a, b) =>
              Math.hypot(a.x - skater.x, a.y - skater.y) -
              Math.hypot(b.x - skater.x, b.y - skater.y),
          )
          .filter((o) => Math.hypot(o.x - skater.x, o.y - skater.y) < 380)
          .slice(0, 2);
        let fromX = skater.x;
        let fromY = skater.y;
        for (const t of targets) {
          t.shockedUntil = now + 1850;
          t.stunUntil = now + 1150;
          if (sim.puck.ownerId === t.id) sim.puck.ownerId = null;
          sim.activeVfx.push({
            kind: 'bolt',
            x: fromX,
            y: fromY,
            x2: t.x,
            y2: t.y,
            color: '#FDE047',
            color2: '#38BDF8',
            radius: 10,
            createdAt: now,
            expiresAt: now + 620,
          });
          spawnParticles(t.x, t.y, '#FDE047', 12, 140);
          fromX = t.x;
          fromY = t.y;
        }
      } else if (eff === 'web_snare' || eff === 'symbiote_tendrils') {
        const webCol = eff === 'symbiote_tendrils' ? '#EF4444' : '#F8FAFC';
        for (const other of rivals) {
          if (Math.hypot(other.x - skater.x, other.y - skater.y) < 330) {
            other.webbedUntil = now + 2800;
            other.vx *= 0.25;
            other.vy *= 0.25;
            sim.activeVfx.push({
              kind: 'web',
              x: skater.x,
              y: skater.y,
              x2: other.x,
              y2: other.y,
              color: webCol,
              radius: 12,
              createdAt: now,
              expiresAt: now + 750,
            });
            if (sim.puck.ownerId === other.id) {
              sim.puck.ownerId = skater.id;
            }
          }
        }
        if (Math.hypot(sim.puck.x - skater.x, sim.puck.y - skater.y) < 360) {
          sim.puck.ownerId = skater.id;
          sim.puck.z = 0;
          sim.puck.vz = 0;
        }
      } else if (eff === 'optic_laser') {
        const ang = Math.atan2(WORLD_H / 2 - skater.y, oppGoalX - skater.x);
        const endX = skater.x + Math.cos(ang) * 560;
        const endY = skater.y + Math.sin(ang) * 560;
        sim.activeVfx.push({
          kind: 'beam',
          x: skater.x,
          y: skater.y - 6,
          x2: endX,
          y2: endY,
          color: ab.color,
          color2: '#FFFFFF',
          radius: 18,
          createdAt: now,
          expiresAt: now + 620,
        });
        for (const other of rivals) {
          const toO = Math.hypot(other.x - skater.x, other.y - skater.y);
          const angDiff = Math.abs(
            Math.atan2(
              Math.sin(Math.atan2(other.y - skater.y, other.x - skater.x) - ang),
              Math.cos(Math.atan2(other.y - skater.y, other.x - skater.x) - ang),
            ),
          );
          if (toO < 540 && angDiff < 0.34) {
            other.stunUntil = now + 1150;
            other.vx += Math.cos(ang) * 420;
            other.vy += Math.sin(ang) * 420;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = null;
          }
        }
        if (sim.puck.ownerId === skater.id) {
          firePuck(skater, oppGoalX - skater.x, WORLD_H / 2 - skater.y, 1, false);
        }
      } else if (eff === 'gamma_quake' || eff === 'titan_push' || eff === 'whirlwind') {
        skater.shieldUntil = now + 2200;
        sim.activeVfx.push({
          kind: 'nova',
          x: skater.x,
          y: skater.y,
          color: ab.color,
          color2: '#FFFFFF',
          radius: eff === 'gamma_quake' ? 310 : 250,
          createdAt: now,
          expiresAt: now + 640,
        });
        const range = eff === 'gamma_quake' ? 310 : 250;
        for (const other of rivals) {
          const d = Math.hypot(other.x - skater.x, other.y - skater.y);
          if (d < range) {
            const ang = Math.atan2(other.y - skater.y, other.x - skater.x);
            const push = 520 + skater.data.stats.strength * 3.2;
            other.vx = Math.cos(ang) * push;
            other.vy = Math.sin(ang) * push;
            other.stunUntil = now + 1050;
            if (sim.puck.ownerId === other.id) {
              sim.puck.ownerId = eff === 'whirlwind' || eff === 'gamma_quake' ? skater.id : null;
            }
          }
        }
      } else if (eff === 'mjolnir_thunder') {
        skater.shieldUntil = now + 2000;
        for (const other of rivals) {
          if (Math.hypot(other.x - skater.x, other.y - skater.y) < 360) {
            other.shockedUntil = now + 2100;
            other.stunUntil = now + 1300;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = null;
            sim.activeVfx.push({
              kind: 'bolt',
              x: other.x,
              y: other.y - 260,
              x2: other.x,
              y2: other.y,
              color: '#38BDF8',
              color2: '#FFFFFF',
              radius: 14,
              createdAt: now,
              expiresAt: now + 720,
            });
            spawnParticles(other.x, other.y, '#7DD3FC', 14, 180);
          }
        }
        if (sim.puck.ownerId === skater.id) {
          firePuck(skater, oppGoalX - skater.x, WORLD_H / 2 - skater.y, 1, false);
        }
      } else if (eff === 'eldritch_portal') {
        const oldX = skater.x;
        const oldY = skater.y;
        const dir = oppGoalX > skater.x ? 1 : -1;
        const newX = Math.max(FIELD_LEFT + 70, Math.min(FIELD_RIGHT - 70, oldX + dir * 215));
        const newY = Math.max(FIELD_TOP + 55, Math.min(FIELD_BOTTOM - 55, oldY));
        sim.activeVfx.push({
          kind: 'portal',
          x: oldX,
          y: oldY,
          color: '#F97316',
          color2: '#FEF08A',
          radius: 42,
          createdAt: now,
          expiresAt: now + 900,
        });
        sim.activeVfx.push({
          kind: 'portal',
          x: newX,
          y: newY,
          color: '#F97316',
          color2: '#FEF08A',
          radius: 42,
          createdAt: now,
          expiresAt: now + 900,
        });
        skater.x = newX;
        skater.y = newY;
        skater.shieldUntil = now + 1500;
        spawnParticles(newX, newY, '#F59E0B', 18, 170);
      } else if (eff === 'chaos_hex') {
        sim.activeVfx.push({
          kind: 'nova',
          x: skater.x,
          y: skater.y,
          color: '#E11D48',
          color2: '#FDA4AF',
          radius: 340,
          createdAt: now,
          expiresAt: now + 720,
        });
        for (const other of rivals) {
          if (Math.hypot(other.x - skater.x, other.y - skater.y) < 350) {
            other.vx = -other.vx * 1.4;
            other.vy = -other.vy * 1.4;
            other.stunUntil = now + 1350;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = skater.id;
          }
        }
        if (Math.hypot(sim.puck.x - skater.x, sim.puck.y - skater.y) < 390) {
          sim.puck.ownerId = skater.id;
          sim.puck.z = 0;
        }
      } else if (eff === 'hellfire_vortex') {
        skater.shieldUntil = now + 2600;
        sim.activeVfx.push({
          kind: 'nova',
          x: skater.x,
          y: skater.y,
          color: '#F97316',
          color2: '#FEF08A',
          radius: 280,
          createdAt: now,
          expiresAt: now + 720,
        });
        for (const other of rivals) {
          const d = Math.hypot(other.x - skater.x, other.y - skater.y);
          if (d < 290) {
            const ang = Math.atan2(other.y - skater.y, other.x - skater.x);
            other.vx = Math.cos(ang) * 560;
            other.vy = Math.sin(ang) * 560;
            other.stunUntil = now + 1150;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = skater.id;
          }
        }
      } else if (eff === 'time_freeze') {
        sim.activeVfx.push({
          kind: 'nova',
          x: skater.x,
          y: skater.y,
          color: '#10B981',
          color2: '#6EE7B7',
          radius: 560,
          createdAt: now,
          expiresAt: now + 820,
        });
        for (const other of rivals) {
          other.frozenUntil = now + 3200;
          spawnParticles(other.x, other.y, '#34D399', 10, 95);
        }
      } else if (eff === 'infinity_snap') {
        sim.activeVfx.push({
          kind: 'nova',
          x: skater.x,
          y: skater.y,
          color: '#A855F7',
          color2: '#FACC15',
          radius: 520,
          createdAt: now,
          expiresAt: now + 860,
        });
        for (const other of rivals) {
          const d = Math.hypot(other.x - skater.x, other.y - skater.y);
          if (d < 520) {
            const ang = Math.atan2(other.y - skater.y, other.x - skater.x);
            other.vx = Math.cos(ang) * 620;
            other.vy = Math.sin(ang) * 620;
            other.shockedUntil = now + 2200;
            other.stunUntil = now + 1450;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = skater.id;
          }
        }
        for (const mate of sim.skaters) {
          if (mate.team === skater.team) mate.stamina = 100;
        }
      } else if (eff === 'phoenix_nova' || eff === 'solar_supernova') {
        skater.shieldUntil = now + 3000;
        sim.activeVfx.push({
          kind: 'nova',
          x: skater.x,
          y: skater.y,
          color: eff === 'phoenix_nova' ? '#F97316' : '#FACC15',
          color2: '#FFFFFF',
          radius: 420,
          createdAt: now,
          expiresAt: now + 800,
        });
        for (const other of rivals) {
          const d = Math.hypot(other.x - skater.x, other.y - skater.y);
          if (d < 410) {
            const ang = Math.atan2(other.y - skater.y, other.x - skater.x);
            other.vx = Math.cos(ang) * 600;
            other.vy = Math.sin(ang) * 600;
            other.shockedUntil = now + 2000;
            other.stunUntil = now + 1350;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = null;
          }
        }
        if (sim.puck.ownerId === skater.id) {
          firePuck(skater, oppGoalX - skater.x, WORLD_H / 2 - skater.y, 1, false);
        }
      } else if (eff === 'bifrost_strike') {
        const dir = oppGoalX > skater.x ? 1 : -1;
        const targetX = Math.max(FIELD_LEFT + 70, Math.min(FIELD_RIGHT - 70, skater.x + dir * 220));
        skater.x = targetX;
        skater.shieldUntil = now + 2400;
        sim.activeVfx.push({
          kind: 'bolt',
          x: targetX,
          y: skater.y - 320,
          x2: targetX,
          y2: skater.y + 15,
          color: '#38BDF8',
          color2: '#FACC15',
          radius: 26,
          createdAt: now,
          expiresAt: now + 780,
        });
        sim.activeVfx.push({
          kind: 'nova',
          x: targetX,
          y: skater.y,
          color: '#38BDF8',
          color2: '#F472B6',
          radius: 300,
          createdAt: now,
          expiresAt: now + 700,
        });
        for (const other of rivals) {
          if (Math.hypot(other.x - targetX, other.y - skater.y) < 310) {
            other.shockedUntil = now + 2200;
            other.stunUntil = now + 1300;
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = skater.id;
          }
        }
      } else if (eff === 'nanotech_swarm') {
        skater.shieldUntil = now + ab.durationMs;
        for (const other of rivals) {
          if (Math.hypot(other.x - skater.x, other.y - skater.y) < 360) {
            other.webbedUntil = now + 3000;
            other.shockedUntil = now + 1600;
            sim.activeVfx.push({
              kind: 'web',
              x: skater.x,
              y: skater.y,
              x2: other.x,
              y2: other.y,
              color: '#FACC15',
              radius: 14,
              createdAt: now,
              expiresAt: now + 780,
            });
            if (sim.puck.ownerId === other.id) sim.puck.ownerId = skater.id;
          }
        }
        if (Math.hypot(sim.puck.x - skater.x, sim.puck.y - skater.y) < 420) {
          sim.puck.ownerId = skater.id;
          sim.puck.z = 0;
        }
      } else if (eff === 'puck_magnet') {
        const dPuck = Math.hypot(sim.puck.x - skater.x, sim.puck.y - skater.y);
        if (dPuck < 380) {
          sim.puck.ownerId = skater.id;
          sim.puck.z = 0;
          sim.puck.vz = 0;
          sim.puck.lastTouchTeam = skater.team;
          sim.puck.lastTouchName = skater.data.name;
        }
      } else if (eff === 'team_aura') {
        for (const mate of sim.skaters) {
          if (mate.team === skater.team && !mate.data.isGoalkeeper) {
            mate.abilityUntil = Math.max(mate.abilityUntil, now + 4500);
            mate.stamina = 100;
          }
        }
      } else if (eff === 'power_shot' || eff === 'high_lob') {
        if (sim.puck.ownerId === skater.id) {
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
    [spawnParticles, spawnCallout, firePuck, emitNetSfx],
  );

  // Guest action queue helper (reliable ring-buffer + instant optimistic local animation!)
  const enqueueGuestAction = useCallback(
    (action: Omit<OnlineActionEvent, 'id'>) => {
      if (!isOnlineGuest) return;
      const now = performance.now();
      guestActionSeqRef.current += 1;
      const ev: OnlineActionEvent = { ...action, id: guestActionSeqRef.current };
      // Keep recent actions for 460ms so UDP packet loss never drops a shot, pass, tackle, or ability
      const activeRecent = guestRecentActionsRef.current.filter((item) => now - item.sentAt < 460);
      activeRecent.push({ ev, sentAt: now });
      guestRecentActionsRef.current = activeRecent.slice(-5);

      const sim = simRef.current;
      const rttMs = onlineChannelRef.current?.getEstimatedRttMs() ?? 65;
      if (sim) {
        // Instant 0ms optimistic visual animation & local physics release on Guest's own skater!
        const mySkater = sim.skaters.find((sk) => sk.id === sim.remoteControlledId);
        if (mySkater) {
          if (action.type === 'shoot') {
            mySkater.shootAnimUntil = now + 220;
            const pwr = Math.max(0.25, Math.min(1, action.power ?? 0.55));
            soundEngine.playShot(Math.max(0.35, pwr));
            guestOptimisticSfxRef.current = { sfx: 'shoot', at: now };
            // 0ms optimistic puck release so passing & shooting feel identical to offline bot matches!
            if (sim.puck.ownerId === mySkater.id) {
              const dirX = action.dx ?? mySkater.facing;
              const dirY = action.dy ?? 0;
              const len = Math.hypot(dirX, dirY) || 1;
              const nx = dirX / len;
              const ny = dirY / len;
              const shotSpeed = 460 + pwr * 470 + mySkater.data.stats.shooting * 2.1;
              sim.puck.ownerId = null;
              sim.puck.x = mySkater.x + nx * 26;
              sim.puck.y = mySkater.y + ny * 18;
              sim.puck.vx = nx * shotSpeed;
              sim.puck.vy = ny * shotSpeed;
              sim.puck.vz = action.lob ? 240 + pwr * 140 : pwr > 0.65 ? 95 : 22;
              guestShotLockRef.current = {
                oldOwnerId: mySkater.id,
                until: now + Math.min(340, rttMs + 110),
              };
            }
          } else if (action.type === 'tackle') {
            mySkater.tackleUntil = now + 260;
            soundEngine.playTackle();
            guestOptimisticSfxRef.current = { sfx: 'tackle', at: now };
          } else if (action.type === 'ability' && mySkater.abilityCharge >= 100) {
            mySkater.abilityUntil = now + 450;
            soundEngine.playAbility();
            guestOptimisticSfxRef.current = { sfx: 'ability', at: now };
          } else if (action.type === 'switch') {
            // 0ms optimistic skater switch so changing defenders never waits for a cross-ocean round-trip!
            const currentCtrl = sim.skaters.find((s) => s.id === sim.remoteControlledId);
            if (!(currentCtrl?.data.isGoalkeeper && sim.puck.ownerId === currentCtrl.id)) {
              const cands = sim.skaters.filter(
                (s) =>
                  s.team === 'ai' &&
                  !s.data.isGoalkeeper &&
                  s.id !== sim.remoteControlledId &&
                  now >= s.penalizedUntil,
              );
              cands.sort(
                (a, b) =>
                  Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                  Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
              );
              if (cands[0]) {
                sim.remoteControlledId = cands[0].id;
                guestSwitchLockRef.current = {
                  id: cands[0].id,
                  until: now + Math.min(420, rttMs + 140),
                };
              }
            }
          }
        }
      }

      if (sim && onlineChannelRef.current) {
        let mx = 0;
        let my = 0;
        if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) mx -= 1;
        if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) mx += 1;
        if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) my -= 1;
        if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) my += 1;
        if (sim.leftJoy.active && sim.leftJoy.magnitude > 0.08) {
          mx = sim.leftJoy.dx;
          my = sim.leftJoy.dy;
        }
        guestInputSeqRef.current += 1;
        const rMx = Number(mx.toFixed(2));
        const rMy = Number(my.toFixed(2));
        guestLastSentInputRef.current = { mx: rMx, my: rMy, sprint: sim.sprintHeld };
        const packet: OnlineGuestInputPacket = {
          seq: guestInputSeqRef.current,
          mx: rMx,
          my: rMy,
          sprint: sim.sprintHeld,
          actions: guestRecentActionsRef.current.map((item) => item.ev),
        };
        onlineChannelRef.current.sendGuestInput(packet, true);
      }
    },
    [isOnlineGuest],
  );

  // Switch controlled player to OUTFIELD teammate nearest to the puck (NEVER manually select Goalkeeper!)
  const switchControlledPlayer = useCallback(() => {
    if (isOnlineGuest) {
      const sim = simRef.current;
      if (sim?.setPieceLock && sim.setPieceLock.team === 'ai') return;
      enqueueGuestAction({ type: 'switch' });
      soundEngine.playClick();
      return;
    }
    const sim = simRef.current;
    if (!sim) return;
    if (sim.setPieceLock && sim.setPieceLock.team === 'player') return;
    const now = performance.now();
    // If Goalkeeper currently holds the puck, keep control on GK until they distribute
    const currentCtrl = sim.skaters.find((s) => s.id === sim.controlledId);
    if (currentCtrl?.data.isGoalkeeper && sim.puck.ownerId === currentCtrl.id) return;

    const candidates = sim.skaters.filter(
      (s) =>
        s.team === 'player' &&
        !s.data.isGoalkeeper &&
        s.id !== sim.controlledId &&
        now >= s.penalizedUntil,
    );
    if (candidates.length === 0) return;
    candidates.sort(
      (a, b) =>
        Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
        Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
    );
    sim.controlledId = candidates[0].id;
    soundEngine.playClick();
    notifyTutorialAction('switch');
  }, [isOnlineGuest, enqueueGuestAction, notifyTutorialAction]);

  // Switch remote Guest's controlled skater on Host (for Online mode)
  const switchRemoteControlledPlayer = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    if (sim.setPieceLock && sim.setPieceLock.team === 'ai') return;
    const now = performance.now();
    const currentRemote = sim.skaters.find((s) => s.id === sim.remoteControlledId);
    if (currentRemote?.data.isGoalkeeper && sim.puck.ownerId === currentRemote.id) return;

    const candidates = sim.skaters.filter(
      (s) =>
        s.team === 'ai' &&
        !s.data.isGoalkeeper &&
        s.id !== sim.remoteControlledId &&
        now >= s.penalizedUntil,
    );
    if (candidates.length === 0) return;
    candidates.sort(
      (a, b) =>
        Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
        Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
    );
    sim.remoteControlledId = candidates[0].id;
  }, []);

  // Out-of-bounds Set-Piece Handler: Saque de Banda (throw_in), Córner (corner), Saque de Puerta (goal_kick)
  const triggerSetPiece = useCallback(
    (
      kind: 'throw_in' | 'corner' | 'goal_kick',
      takingTeam: 'player' | 'ai',
      outX: number,
      outY: number,
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      const now = performance.now();
      soundEngine.playWhistle();

      const teamLabel = takingTeam === 'player' ? 'TU EQUIPO' : 'EQUIPO IA';
      const title =
        kind === 'corner'
          ? '¡CÓRNER!'
          : kind === 'goal_kick'
            ? 'SAQUE DE PUERTA'
            : 'SAQUE DE BANDA';

      let spotX = Math.max(FIELD_LEFT + 28, Math.min(FIELD_RIGHT - 28, outX));
      let spotY = Math.max(FIELD_TOP + 22, Math.min(FIELD_BOTTOM - 22, outY));
      let taker: SkaterEntity | undefined;

      if (kind === 'goal_kick') {
        // Goalkeeper takes Saque de Puerta from their crease!
        const defLeft =
          (takingTeam === 'player' && sim.playerSide === 'left') ||
          (takingTeam === 'ai' && sim.playerSide === 'right');
        spotX = defLeft ? FIELD_LEFT + 44 : FIELD_RIGHT - 44;
        spotY = WORLD_H / 2;
        taker = sim.skaters.find((s) => s.team === takingTeam && s.data.isGoalkeeper);
        // Move outfield players into clean build-up positions out of the box
        for (const s of sim.skaters) {
          if (s.id === taker?.id) continue;
          s.vx = 0;
          s.vy = 0;
          if (s.data.isGoalkeeper) continue;
          if (s.team === takingTeam) {
            s.x = defLeft
              ? Math.max(FIELD_LEFT + 260, s.homeX + 120)
              : Math.min(FIELD_RIGHT - 260, s.homeX - 120);
            s.y = s.homeY;
          } else {
            s.x = defLeft
              ? Math.max(FIELD_LEFT + 430, s.x)
              : Math.min(FIELD_RIGHT - 430, s.x);
          }
        }
      } else if (kind === 'corner') {
        const isLeftCorner = outX < WORLD_W / 2;
        const isTopCorner = outY < WORLD_H / 2;
        spotX = isLeftCorner ? FIELD_LEFT + 22 : FIELD_RIGHT - 22;
        spotY = isTopCorner ? FIELD_TOP + 22 : FIELD_BOTTOM - 22;
        const fieldTakers = sim.skaters.filter(
          (s) => s.team === takingTeam && !s.data.isGoalkeeper && now >= s.penalizedUntil,
        );
        fieldTakers.sort(
          (a, b) => Math.hypot(a.x - spotX, a.y - spotY) - Math.hypot(b.x - spotX, b.y - spotY),
        );
        taker = fieldTakers[0];

        // Position teammates & defenders around the penalty box for a real corner play!
        const boxCenterX = isLeftCorner ? FIELD_LEFT + 195 : FIELD_RIGHT - 195;
        let attIdx = 0;
        let defIdx = 0;
        for (const s of sim.skaters) {
          if (s.id === taker?.id || s.data.isGoalkeeper) continue;
          s.vx = 0;
          s.vy = 0;
          if (s.team === takingTeam) {
            s.x = boxCenterX + (isLeftCorner ? 40 : -40) * (attIdx % 2);
            s.y = WORLD_H / 2 - 120 + attIdx * 110;
            attIdx++;
          } else {
            s.x = boxCenterX + (isLeftCorner ? -45 : 45);
            s.y = WORLD_H / 2 - 110 + defIdx * 80;
            defIdx++;
          }
        }
      } else {
        // Saque de Banda (Throw-in) at sideline
        spotX = Math.max(FIELD_LEFT + 70, Math.min(FIELD_RIGHT - 70, outX));
        spotY = outY < WORLD_H / 2 ? FIELD_TOP + 20 : FIELD_BOTTOM - 20;
        const fieldTakers = sim.skaters.filter(
          (s) => s.team === takingTeam && !s.data.isGoalkeeper && now >= s.penalizedUntil,
        );
        fieldTakers.sort(
          (a, b) => Math.hypot(a.x - spotX, a.y - spotY) - Math.hypot(b.x - spotX, b.y - spotY),
        );
        taker = fieldTakers[0];
        // Space opponents back cleanly from the sideline throw-in
        for (const s of sim.skaters) {
          if (s.team !== takingTeam && !s.data.isGoalkeeper) {
            const d = Math.hypot(s.x - spotX, s.y - spotY);
            if (d < 165) {
              const ang = Math.atan2(WORLD_H / 2 - spotY, WORLD_W / 2 - spotX);
              s.x = Math.max(FIELD_LEFT + 60, Math.min(FIELD_RIGHT - 60, spotX + Math.cos(ang) * 175));
              s.y = Math.max(FIELD_TOP + 45, Math.min(FIELD_BOTTOM - 45, spotY + Math.sin(ang) * 175));
            }
          }
          s.vx = 0;
          s.vy = 0;
        }
      }

      if (taker) {
        taker.x = spotX;
        taker.y = spotY;
        taker.vx = 0;
        taker.vy = 0;
        taker.stunUntil = 0;
        taker.facing = spotX < WORLD_W / 2 ? 1 : -1;
        taker.gkHoldSince = now;
        sim.puck.ownerId = taker.id;
        sim.puck.x = taker.x + taker.facing * 20;
        sim.puck.y = taker.y + 8;
        sim.puck.z = 0;
        sim.puck.vx = 0;
        sim.puck.vy = 0;
        sim.puck.vz = 0;
        sim.puck.trail = [];
        sim.puck.lastTouchTeam = takingTeam;
        sim.puck.lastTouchName = taker.data.name;

        if (takingTeam === 'player') {
          sim.controlledId = taker.id;
          sim.mouseAiming = false;
        } else if (isOnline) {
          sim.remoteControlledId = taker.id;
        }

        // MANDATORY PASS + ZERO MOVEMENT ON ALL SET PIECES (no 3s wait — pass immediately!)
        sim.setPieceLock = {
          kind,
          team: takingTeam,
          takerId: taker.id,
          spotX,
          spotY,
          waitEndsAt: now,
          autoPassAt: now + 7000,
        };
      }

      sim.setPieceFreezeUntil = 0;
      const onlineTeamLabel = isOnline
        ? takingTeam === 'player'
          ? `@${onlineSession?.role === 'host' ? onlineSession.localPlayer.username : onlineSession?.opponent.username}`
          : `@${onlineSession?.role === 'guest' ? onlineSession.localPlayer.username : onlineSession?.opponent.username}`
        : teamLabel;
      sim.setPieceBanner = {
        title,
        subtitle: `${onlineTeamLabel}${taker ? ` · ${taker.data.name}` : ''} · Pasa para sacar`,
        team: takingTeam,
        expiresAt: now + 2200,
      };
      emitNetSfx('whistle', spotX, spotY);
      spawnParticles(spotX, spotY, takingTeam === 'player' ? '#38BDF8' : '#FB7185', 14, 140);
    },
    [spawnParticles, emitNetSfx, isOnline, onlineSession],
  );

  // ==================== 20 AVENGERS HOCKEY MODIFIER CARDS ENGINE ====================
  const applyModifierEffect = useCallback(
    (team: 'player' | 'ai', card: ModifierCardDef) => {
      const sim = simRef.current;
      if (!sim) return;
      const now = performance.now();
      const enemyTeam: 'player' | 'ai' = team === 'player' ? 'ai' : 'player';
      const teamSide =
        team === 'player' ? sim.playerSide : sim.playerSide === 'left' ? 'right' : 'left';
      const ownGoalX = teamSide === 'left' ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
      const oppGoalX = teamSide === 'left' ? GOAL_LINE_RIGHT : GOAL_LINE_LEFT;
      const attackDir = teamSide === 'left' ? 1 : -1;

      // Register timed modifier (for HUD countdown + active gameplay buffs/debuffs)
      if (card.durationSec > 0 && card.id !== 'penalti_campo') {
        sim.activeModifiers = sim.activeModifiers.filter(
          (m) => !(m.cardId === card.id && m.team === team),
        );
        sim.activeModifiers.push({
          cardId: card.id,
          team,
          expiresAt: now + card.durationSec * 1000,
        });
      }

      const teamOutfield = sim.skaters.filter(
        (s) => s.team === team && !s.data.isGoalkeeper && now >= s.penalizedUntil,
      );
      const enemyOutfield = sim.skaters.filter(
        (s) => s.team === enemyTeam && !s.data.isGoalkeeper && now >= s.penalizedUntil,
      );
      const enemyGk = sim.skaters.find((s) => s.team === enemyTeam && s.data.isGoalkeeper);

      switch (card.id) {
        case 'penalti':
        case 'penalti_campo': {
          const isFieldRun = card.id === 'penalti_campo';
          const taker =
            (team === 'player'
              ? teamOutfield.find((s) => s.id === sim.controlledId)
              : null) ??
            [...teamOutfield].sort((a, b) => b.data.stats.shooting - a.data.stats.shooting)[0] ??
            sim.skaters.find((s) => s.team === team && !s.data.isGoalkeeper);

          if (taker && enemyGk) {
            const spotX = isFieldRun ? WORLD_W / 2 : oppGoalX - attackDir * 290;
            const spotY = WORLD_H / 2;

            // Park all other skaters cleanly behind own line during 1v1 penalty/shootout
            for (const s of sim.skaters) {
              if (s.id === taker.id || s.id === enemyGk.id) continue;
              s.vx = 0;
              s.vy = 0;
              if (!s.data.isGoalkeeper) {
                const holdX = isFieldRun
                  ? ownGoalX + attackDir * 260
                  : ownGoalX + attackDir * 440;
                s.x = holdX + (s.slotIdx - 2) * 32 * attackDir;
                s.y = ICE_TOP + 130 + s.slotIdx * 135;
              }
            }

            taker.x = spotX;
            taker.y = spotY;
            taker.vx = 0;
            taker.vy = 0;
            taker.stunUntil = 0;
            taker.frozenUntil = 0;
            taker.webbedUntil = 0;
            taker.facing = attackDir;

            enemyGk.x = oppGoalX - attackDir * 28;
            enemyGk.y = WORLD_H / 2;
            enemyGk.vx = 0;
            enemyGk.vy = 0;
            enemyGk.stunUntil = 0;
            enemyGk.facing = (attackDir === 1 ? -1 : 1) as 1 | -1;

            sim.puck.ownerId = taker.id;
            sim.puck.x = taker.x + attackDir * 22;
            sim.puck.y = taker.y + 6;
            sim.puck.z = 0;
            sim.puck.vx = 0;
            sim.puck.vy = 0;
            sim.puck.vz = 0;
            sim.puck.trail = [];
            sim.puck.lastTouchTeam = team;
            sim.puck.lastTouchName = taker.data.name;

            if (team === 'player') {
              sim.controlledId = taker.id;
              sim.mouseAiming = false;
            } else if (!isFieldRun) {
              // Enemy classic penalty: YOU become the Goalkeeper to dive left/right and try to save it!
              sim.controlledId = enemyGk.id;
              sim.mouseAiming = false;
            }

            sim.penaltyMode = {
              kind: card.id,
              team,
              takerId: taker.id,
              gkId: enemyGk.id,
              expiresAt: now + (isFieldRun ? 7200 : 7500),
              aiShootAt: now + (isFieldRun ? 2300 : 1650),
              shotFired: false,
            };
            spawnParticles(spotX, spotY, '#FACC15', 22, 200);
          }
          break;
        }
        case 'expulsion_rival': {
          const target = [...enemyOutfield].sort(
            (a, b) => b.data.stats.shooting - a.data.stats.shooting,
          )[0];
          if (target) {
            target.penalizedUntil = now + 15000;
            if (sim.puck.ownerId === target.id) sim.puck.ownerId = null;
            spawnParticles(target.x, target.y, '#EF4444', 24, 210);
          }
          break;
        }
        case 'recarga_rapida': {
          for (const s of teamOutfield) {
            s.abilityCharge = Math.min(100, s.abilityCharge + 40);
            spawnParticles(s.x, s.y, '#38BDF8', 10, 140);
          }
          break;
        }
        case 'sprint_infinito': {
          for (const s of teamOutfield) {
            s.stamina = 100;
            spawnParticles(s.x, s.y, '#10B981', 10, 140);
          }
          break;
        }
        case 'muro_vibranium': {
          const ownGk = sim.skaters.find((s) => s.team === team && s.data.isGoalkeeper);
          if (ownGk) {
            spawnParticles(ownGk.x, ownGk.y, '#A855F7', 22, 180);
          }
          break;
        }
        case 'hielo_cero': {
          for (const rival of enemyOutfield) {
            rival.frozenUntil = now + 6000;
            rival.vx *= 0.25;
            rival.vy *= 0.25;
            spawnParticles(rival.x, rival.y, '#67E8F9', 16, 160);
          }
          sim.activeVfx.push({
            kind: 'ring',
            x: WORLD_W / 2,
            y: WORLD_H / 2,
            color: '#06B6D4',
            radius: 420,
            createdAt: now,
            expiresAt: now + 700,
          });
          break;
        }
        case 'canon_gamma':
        case 'disco_fantasma':
        case 'gol_doble_carta':
        case 'velocidad_luz': {
          for (const s of teamOutfield) {
            spawnParticles(s.x, s.y, card.accentColor, 12, 150);
          }
          break;
        }
        case 'robo_habilidad': {
          for (const rival of enemyOutfield) {
            rival.abilityCharge = 0;
            spawnParticles(rival.x, rival.y, '#EC4899', 12, 140);
          }
          for (const s of teamOutfield) {
            s.abilityCharge = Math.min(100, s.abilityCharge + 60);
            spawnParticles(s.x, s.y, '#F472B6', 12, 140);
          }
          break;
        }
        case 'modo_gigante': {
          for (const s of teamOutfield) {
            s.shieldUntil = Math.max(s.shieldUntil, now + 15000);
            spawnParticles(s.x, s.y, '#F59E0B', 14, 160);
          }
          break;
        }
        case 'terremoto_hielo': {
          for (const rival of enemyOutfield) {
            rival.stunUntil = now + 2200;
            rival.vx = -attackDir * 220;
            rival.vy = (Math.random() - 0.5) * 180;
            if (sim.puck.ownerId === rival.id) {
              sim.puck.ownerId = null;
              sim.puck.vx = attackDir * 240;
              sim.puck.vy = (Math.random() - 0.5) * 120;
            }
            spawnParticles(rival.x, rival.y, '#EA580C', 16, 190);
          }
          sim.activeVfx.push({
            kind: 'ring',
            x: sim.puck.x,
            y: sim.puck.y,
            color: '#EA580C',
            radius: 340,
            createdAt: now,
            expiresAt: now + 680,
          });
          break;
        }
        case 'portero_aturdido': {
          if (enemyGk) {
            enemyGk.stunUntil = now + 900;
            spawnParticles(enemyGk.x, enemyGk.y, '#F43F5E', 22, 190);
          }
          break;
        }
        case 'escudo_total': {
          for (const s of teamOutfield) {
            s.shieldUntil = Math.max(s.shieldUntil, now + 14000);
            s.paralyzeShieldUntil = Math.max(s.paralyzeShieldUntil, now + 14000);
            spawnParticles(s.x, s.y, '#2563EB', 14, 160);
          }
          break;
        }
        case 'telarana_trampa': {
          const nearestRivals = [...enemyOutfield]
            .sort(
              (a, b) =>
                Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
            )
            .slice(0, 2);
          for (const rival of nearestRivals) {
            rival.webbedUntil = now + 5000;
            spawnParticles(rival.x, rival.y, '#E2E8F0', 16, 150);
          }
          if (!sim.puck.ownerId && teamOutfield[0]) {
            const closestAlly = [...teamOutfield].sort(
              (a, b) =>
                Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
            )[0];
            if (closestAlly) {
              const ang = Math.atan2(closestAlly.y - sim.puck.y, closestAlly.x - sim.puck.x);
              sim.puck.vx = Math.cos(ang) * 420;
              sim.puck.vy = Math.sin(ang) * 420;
            }
          }
          break;
        }
        case 'tiro_habilidad_ya': {
          for (const s of teamOutfield) {
            s.abilityCharge = 100;
            spawnParticles(s.x, s.y, '#EAB308', 14, 160);
          }
          break;
        }
        case 'reloj_congelado': {
          sim.clockFrozenUntil = now + 15000;
          spawnParticles(WORLD_W / 2, WORLD_H / 2, '#0EA5E9', 26, 210);
          break;
        }
        case 'presion_total': {
          for (const s of teamOutfield) {
            s.tackleCooldownUntil = 0;
            spawnParticles(s.x, s.y, '#E11D48', 12, 150);
          }
          break;
        }
      }

      sim.setPieceBanner = {
        title: `CARTA: ${card.name}`,
        subtitle: `${team === 'player' ? 'ACTIVADA POR TÚ' : 'ACTIVADA POR LA IA'} · ${card.shortEffect}`,
        team,
        expiresAt: now + 2400,
      };
    },
    [spawnParticles],
  );

  const closeCardRevealAndApply = useCallback(() => {
    const current = cardRevealRef.current;
    if (!current) return;
    if (cardRevealTimerRef.current !== null) {
      window.clearTimeout(cardRevealTimerRef.current);
      cardRevealTimerRef.current = null;
    }
    cardRevealRef.current = null;
    setCardReveal(null);
    applyModifierEffect(current.team, current.card);
    soundEngine.playWhistle();
  }, [applyModifierEffect]);

  const triggerModifierCard = useCallback(
    (team: 'player' | 'ai') => {
      if (isTraining || isOnline) return;
      const sim = simRef.current;
      if (!sim || sim.finished || sim.halftimeOpen || cardRevealRef.current) return;

      const card = team === 'player' ? playerCardRef.current : aiCardRef.current;
      const alreadyUsed = team === 'player' ? playerCardUsedRef.current : aiCardUsedRef.current;
      if (!card || alreadyUsed) return;

      // Prevent double-goal bug if a modifier card is triggered during a goal celebration before kickoff!
      if (sim.goalPendingReset) {
        if (!isTraining && !isTutorial && (sim.playerGoals >= FIRST_TO_GOALS || sim.aiGoals >= FIRST_TO_GOALS)) {
          return;
        }
        resetFaceoff(sim.playerSide);
      }

      if (team === 'player') {
        playerCardUsedRef.current = true;
        setPlayerCardUsed(true);
        notifyTutorialAction('card');
      } else {
        aiCardUsedRef.current = true;
        setAiCardUsed(true);
      }

      // Immediately pause the match for BOTH teams and reveal the card dramatically!
      sim.paused = true;
      sim.mouseAiming = false;
      const revealObj = { card, team, openedAt: Date.now() };
      cardRevealRef.current = revealObj;
      setCardReveal(revealObj);
      soundEngine.playAbility();
      soundEngine.playGoalHorn();

      if (cardRevealTimerRef.current !== null) {
        window.clearTimeout(cardRevealTimerRef.current);
      }
      cardRevealTimerRef.current = window.setTimeout(() => {
        closeCardRevealAndApply();
      }, 2800);
    },
    [isTraining, isOnline, closeCardRevealAndApply, resetFaceoff],
  );

  // Trigger human Goalkeeper dive during an enemy classic Penalty!
  const triggerHumanGkPenaltyDive = useCallback(
    (dirY: number) => {
      const sim = simRef.current;
      if (
        !sim ||
        !sim.penaltyMode ||
        sim.penaltyMode.kind !== 'penalti' ||
        sim.penaltyMode.team !== 'ai'
      ) {
        return;
      }
      const gk = sim.skaters.find((s) => s.id === sim.penaltyMode?.gkId);
      if (!gk) return;
      const now = performance.now();
      if (now < gk.diveUntil) return;
      const signY = dirY < 0 ? -1 : 1;
      gk.diveUntil = now + 560;
      gk.vx = 0;
      gk.vy = signY * 620;
      soundEngine.playTackle();
      spawnParticles(gk.x, gk.y, '#38BDF8', 14, 170);
    },
    [spawnParticles],
  );

  const handleSelectDraftCard = useCallback((card: ModifierCardDef) => {
    soundEngine.playAbility();
    playerCardRef.current = card;
    setPlayerCard(card);
    setCardDraftOpen(false);
    soundEngine.playWhistle();
  }, []);

  // Strict 5-second countdown for the pre-match 1-of-3 Modifier Card draft!
  useEffect(() => {
    if (!cardDraftOpen || isTraining) return;
    setDraftTimeLeftMs(5000);
    const startAt = Date.now();
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, 5000 - (Date.now() - startAt));
      setDraftTimeLeftMs(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        if (!playerCardRef.current && playerDraftOptions.length > 0) {
          const autoPick =
            playerDraftOptions[Math.floor(Math.random() * playerDraftOptions.length)] ??
            playerDraftOptions[0];
          handleSelectDraftCard(autoPick);
        }
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [cardDraftOpen, isTraining, playerDraftOptions, handleSelectDraftCard]);

  const resetModifierCardsForRematch = () => {
    if (cardRevealTimerRef.current !== null) {
      window.clearTimeout(cardRevealTimerRef.current);
      cardRevealTimerRef.current = null;
    }
    if (thorTimerRef.current !== null) {
      window.clearTimeout(thorTimerRef.current);
      thorTimerRef.current = null;
    }
    setThorBannerVisible(false);
    setCardReveal(null);
    cardRevealRef.current = null;
    if (isTraining) return;
    const pOpts = dealModifierDraft(3);
    const nextAi = pickAiModifierFromDraft(dealModifierDraft(3));
    setPlayerDraftOptions(pOpts);
    setPlayerCard(null);
    playerCardRef.current = null;
    setPlayerCardUsed(false);
    playerCardUsedRef.current = false;
    setAiCard(nextAi);
    aiCardRef.current = nextAi;
    setAiCardUsed(false);
    aiCardUsedRef.current = false;
    setDraftTimeLeftMs(5000);
    setCardDraftOpen(true);
  };

  // Finish Online match cleanly from either authoritative Host or Firestore finished event
  const completeOnlineMatch = useCallback(
    (payload: OnlineMatchFinishPayload) => {
      if (!onlineSession || onlineFinishHandledRef.current) return;
      onlineFinishHandledRef.current = true;
      const sim = simRef.current;
      if (sim) sim.finished = true;
      soundEngine.playWhistle();

      const myGoals = isOnlineHost ? payload.finalHostGoals : payload.finalGuestGoals;
      const oppGoals = isOnlineHost ? payload.finalGuestGoals : payload.finalHostGoals;
      const iWon =
        (isOnlineHost && payload.winnerSide === 'host') ||
        (isOnlineGuest && payload.winnerSide === 'guest');
      const isDraw = payload.winnerSide === 'draw';
      const isFriendly = Boolean(onlineSession.isFriendly);
      const forcedOutcome: 'win' | 'loss' | 'draw' = iWon ? 'win' : isDraw ? 'draw' : 'loss';
      const coinsEarned = isFriendly
        ? 0
        : iWon
          ? 260 + myGoals * 20
          : isDraw
            ? 140 + myGoals * 10
            : 80 + myGoals * 10;

      let forfeitReason: string | undefined;
      if (payload.forfeitBy === 'host') {
        forfeitReason = isFriendly
          ? isOnlineHost
            ? 'Saliste del partido amistoso (sin pérdida de copas).'
            : `@${onlineSession.opponent.username} salió o se desconectó del partido amistoso.`
          : isOnlineHost
            ? 'Te rendiste o perdiste la conexión. Derrota automática.'
            : `@${onlineSession.opponent.username} se rindió o se desconectó. ¡Victoria automática!`;
      } else if (payload.forfeitBy === 'guest') {
        forfeitReason = isFriendly
          ? isOnlineGuest
            ? 'Saliste del partido amistoso (sin pérdida de copas).'
            : `@${onlineSession.opponent.username} salió o se desconectó del partido amistoso.`
          : isOnlineGuest
            ? 'Te rendiste o perdiste la conexión. Derrota automática.'
            : `@${onlineSession.opponent.username} se rindió o se desconectó. ¡Victoria automática!`;
      }

      const mySquad = isOnlineHost ? playerTeam : aiTeam;
      const oppSquad = isOnlineHost ? aiTeam : playerTeam;
      const poss =
        sim && sim.totalPossessionTicks > 0
          ? Math.round((sim.playerPossessionTicks / sim.totalPossessionTicks) * 100)
          : 50;

      const heroContributions: HeroMatchContribution[] = mySquad.map((char) => {
        const st = sim?.heroStats[char.id];
        return {
          playerId: char.id,
          goals: st?.goals ?? 0,
          shots: st?.shots ?? 0,
          tackles: st?.tackles ?? 0,
          abilities: st?.abilities ?? 0,
          saves: st?.saves ?? 0,
          isGoalkeeper: char.isGoalkeeper,
        };
      });

      onFinishMatch({
        playerGoals: myGoals,
        aiGoals: oppGoals,
        difficulty,
        playerTeam: mySquad,
        aiTeam: oppSquad,
        shotsTaken: sim?.shotsTaken ?? 0,
        cleanTackles: sim?.cleanTackles ?? 0,
        foulsCommitted: sim?.foulsCommitted ?? 0,
        abilitiesUsed: sim?.abilitiesUsed ?? 0,
        possessionPct: isOnlineHost ? poss : 100 - poss,
        goalScorers: sim?.goalScorers ?? [],
        heroContributions,
        coinsEarned,
        isOnline: true,
        isFriendly,
        friendlyRoomId: onlineSession.friendlyRoomId,
        opponentName: onlineSession.opponent.username,
        opponentTag: onlineSession.opponent.playerTag,
        opponentAvatarType: onlineSession.opponent.avatarType,
        opponentAvatarValue: onlineSession.opponent.avatarValue,
        opponentIsGuest: onlineSession.opponent.isGuest,
        forfeitReason,
        forcedOutcome,
        matchId: onlineSession.matchId,
      });
    },
    [onlineSession, isOnlineHost, isOnlineGuest, playerTeam, aiTeam, difficulty, onFinishMatch],
  );

  // Forfeit / Abandon Online Match (never pauses — notifies rival instantly & commits normal defeat!)
  const handleForfeitOnline = useCallback(() => {
    if (!onlineSession || onlineFinishHandledRef.current) return;
    soundEngine.playWhistle();
    const sim = simRef.current;
    const mySide: 'host' | 'guest' = isOnlineHost ? 'host' : 'guest';
    const winnerSide: 'host' | 'guest' = isOnlineHost ? 'guest' : 'host';
    const payload: OnlineMatchFinishPayload = {
      winnerSide,
      finalHostGoals: sim?.playerGoals ?? 0,
      finalGuestGoals: sim?.aiGoals ?? 0,
      forfeitBy: mySide,
    };
    onlineChannelRef.current?.sendForfeitImmediate(payload);
    void onlineChannelRef.current?.commitMatchFinished(payload);
    completeOnlineMatch(payload);
  }, [onlineSession, isOnlineHost, completeOnlineMatch]);

  // Keep latest callbacks/session in refs so parent re-renders NEVER close or recreate the live online match channel mid-game
  const onlineSessionRef = useRef(onlineSession);
  onlineSessionRef.current = onlineSession;
  const completeOnlineMatchRef = useRef(completeOnlineMatch);
  completeOnlineMatchRef.current = completeOnlineMatch;
  const spawnParticlesRef = useRef(spawnParticles);
  spawnParticlesRef.current = spawnParticles;
  const spawnGoalCelebrationRef = useRef(spawnGoalCelebration);
  spawnGoalCelebrationRef.current = spawnGoalCelebration;
  const onAbruptOnlineLeaveRef = useRef(onAbruptOnlineLeave);
  onAbruptOnlineLeaveRef.current = onAbruptOnlineLeave;
  const aiTeamRef = useRef(aiTeam);
  aiTeamRef.current = aiTeam;

  // Mount real-time P2P WebRTC / WebSocket / Firestore sync channel when playing Online!
  const activeOnlineMatchId = onlineSession?.matchId ?? null;
  const activeOnlineRole = onlineSession?.role ?? null;
  useEffect(() => {
    const currentSession = onlineSessionRef.current;
    if (!currentSession || !activeOnlineMatchId || !activeOnlineRole) return;
    const isHostRole = activeOnlineRole === 'host';
    const isGuestRole = activeOnlineRole === 'guest';
    onlineMatchBootMsRef.current = Date.now();
    onlineFinishHandledRef.current = false;

    const channel = createOnlineMatchChannel({
      session: currentSession,
      onTransportChange: (mode) => {
        setOnlineTransport(mode);
      },
      onGuestInput: (input) => {
        if (!isHostRole) return;
        const r = remoteInputRef.current;
        r.mx = input.mx;
        r.my = input.my;
        r.sprint = input.sprint;
        if (Array.isArray(input.actions)) {
          // Out-of-order UDP-safe deduplication using bounded Set (never drops reordered buttons!)
          for (const a of input.actions) {
            if (!r.processedActionIds.has(a.id)) {
              r.processedActionIds.add(a.id);
              if (r.processedActionIds.size > 80) {
                const oldest = r.processedActionIds.values().next().value;
                if (oldest !== undefined) r.processedActionIds.delete(oldest);
              }
              r.pendingActions.push(a);
            }
          }
        }
      },
      onWorldSnapshot: (snap) => {
        if (!isGuestRole) return;
        const now = performance.now();
        if (guestSnapRxAtRef.current > 0) {
          const gapMs = Math.max(16, Math.min(450, now - guestSnapRxAtRef.current));
          guestSnapIntervalMsRef.current = guestSnapIntervalMsRef.current * 0.78 + gapMs * 0.22;
        }
        guestSnapRxAtRef.current = now;
        guestLatestSnapRef.current = snap;
        const sim = simRef.current;
        if (!sim) return;
        const prevGuestGoals = sim.aiGoals;
        // Keep local 60fps clock smooth; only snap if drift > 0.35s or during freeze/halftime
        if (snap.gf > 0 || snap.ht > 0 || Math.abs(sim.clockSec - snap.clk) > 0.35) {
          sim.clockSec = snap.clk;
        }
        sim.half = snap.h;
        sim.playerSide = snap.ps;
        sim.playerGoals = snap.sh;
        sim.aiGoals = snap.sg;
        sim.controlledId = snap.ch;
        // Respect Guest's optimistic skater switch briefly so in-flight packets don't yank control back!
        const swLock = guestSwitchLockRef.current;
        const puckOwnedByGuest = Boolean(
          snap.pk.ow && sim.skaters.some((sk) => sk.id === snap.pk.ow && sk.team === 'ai'),
        );
        if (puckOwnedByGuest || now >= swLock.until || snap.cg === swLock.id) {
          sim.remoteControlledId = snap.cg;
          if (snap.cg === swLock.id) {
            guestSwitchLockRef.current.until = 0;
          }
        }
        if (snap.pk.ow) {
          const ownerSkater = sim.skaters.find((sk) => sk.id === snap.pk.ow);
          if (ownerSkater && ownerSkater.team === 'ai') {
            sim.lastGuestPuckCharId = ownerSkater.data.id;
            if (ownerSkater.data.isGoalkeeper && snap.ev?.sfx === 'tackle') {
              const gkSt =
                sim.heroStats[ownerSkater.data.id] ??
                (sim.heroStats[ownerSkater.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
              gkSt.saves += 1;
            }
          }
        }
        if (snap.sg > prevGuestGoals) {
          const deltaGoals = snap.sg - prevGuestGoals;
          const activeGuest = sim.skaters.find((sk) => sk.id === snap.cg);
          const latestAiTeam = aiTeamRef.current;
          const scorerId = sim.lastGuestPuckCharId ?? activeGuest?.data.id ?? latestAiTeam[latestAiTeam.length - 1]?.id;
          if (scorerId) {
            const gSt =
              sim.heroStats[scorerId] ??
              (sim.heroStats[scorerId] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
            gSt.goals += deltaGoals;
          }
        }
        sim.goalFreezeUntil = snap.gf > 0 ? now + snap.gf : 0;
        sim.onlineHalftimeUntil = snap.ht > 0 ? now + snap.ht : 0;
        if (snap.sp) {
          const taker = sim.skaters.find((s) => s.id === snap.sp?.takerId);
          sim.setPieceLock = {
            kind: snap.sp.kind,
            team: snap.sp.team,
            takerId: snap.sp.takerId,
            spotX: taker?.x ?? sim.puck.x,
            spotY: taker?.y ?? sim.puck.y,
            waitEndsAt: now + snap.sp.waitLeftMs,
            autoPassAt: now + snap.sp.waitLeftMs + 6500,
          };
        } else {
          sim.setPieceLock = null;
        }
        sim.setPieceBanner = snap.bn
          ? { ...snap.bn, expiresAt: now + 900 }
          : null;

        if (snap.ev && snap.ev.id > guestLastEventIdRef.current) {
          guestLastEventIdRef.current = snap.ev.id;
          const opt = guestOptimisticSfxRef.current;
          const isRecentEcho = opt.sfx === snap.ev.sfx && now - opt.at < 340;
          if (!isRecentEcho) {
            if (snap.ev.sfx === 'goal') {
              soundEngine.playGoalHorn();
              sim.camShake = 9.8;
              sim.lastExciteAt = now;
              const gx = snap.ev.px ?? sim.puck.x;
              const gy = snap.ev.py ?? WORLD_H / 2;
              sim.goalRipple = {
                side: gx < WORLD_W / 2 ? 'left' : 'right',
                impactY: gy,
                startedAt: now,
              };
              spawnGoalCelebrationRef.current(gx, gy, snap.sg > prevGuestGoals);
            }
            else if (snap.ev.sfx === 'pass') soundEngine.playPass();
            else if (snap.ev.sfx === 'shoot') soundEngine.playShot(0.75);
            else if (snap.ev.sfx === 'tackle') soundEngine.playTackle();
            else if (snap.ev.sfx === 'whistle') soundEngine.playWhistle();
            else if (snap.ev.sfx === 'ability') soundEngine.playAbility();
            else if (snap.ev.sfx === 'board') soundEngine.playBoardHit();
          }
          if (snap.ev.px !== undefined && snap.ev.py !== undefined) {
            spawnParticlesRef.current(snap.ev.px, snap.ev.py, snap.ev.col ?? '#38BDF8', 14, 175);
          }
        }
      },
      onMatchFinished: (payload) => {
        completeOnlineMatchRef.current(payload);
      },
      onPeerDisconnected: () => {
        if (onlineFinishHandledRef.current) return;
        const sim = simRef.current;
        const mySide: 'host' | 'guest' = isHostRole ? 'host' : 'guest';
        const oppSide: 'host' | 'guest' = isHostRole ? 'guest' : 'host';
        const payload: OnlineMatchFinishPayload = {
          winnerSide: mySide,
          finalHostGoals: sim?.playerGoals ?? 0,
          finalGuestGoals: sim?.aiGoals ?? 0,
          forfeitBy: oppSide,
        };
        void onlineChannelRef.current?.commitMatchFinished(payload);
        completeOnlineMatchRef.current(payload);
      },
      onLocalDisconnected: () => {
        if (onlineFinishHandledRef.current) return;
        const sim = simRef.current;
        const mySide: 'host' | 'guest' = isHostRole ? 'host' : 'guest';
        const oppSide: 'host' | 'guest' = isHostRole ? 'guest' : 'host';
        const payload: OnlineMatchFinishPayload = {
          winnerSide: oppSide,
          finalHostGoals: sim?.playerGoals ?? 0,
          finalGuestGoals: sim?.aiGoals ?? 0,
          forfeitBy: mySide,
        };
        void onlineChannelRef.current?.commitMatchFinished(payload);
        completeOnlineMatchRef.current(payload);
      },
    });

    onlineChannelRef.current = channel;

    // Immediately notify rival & apply abrupt-leave penalty if user closes tab or refreshes mid-match (once only)
    let abruptLeaveSent = false;
    const handleAbruptPageLeave = () => {
      if (abruptLeaveSent || onlineFinishHandledRef.current) return;
      abruptLeaveSent = true;
      const sim = simRef.current;
      const mySide: 'host' | 'guest' = isHostRole ? 'host' : 'guest';
      const oppSide: 'host' | 'guest' = isHostRole ? 'guest' : 'host';
      channel.notifyTabLeave({
        winnerSide: oppSide,
        finalHostGoals: sim?.playerGoals ?? 0,
        finalGuestGoals: sim?.aiGoals ?? 0,
        forfeitBy: mySide,
      });
      onAbruptOnlineLeaveRef.current?.();
    };
    window.addEventListener('pagehide', handleAbruptPageLeave);
    window.addEventListener('beforeunload', handleAbruptPageLeave);

    return () => {
      window.removeEventListener('pagehide', handleAbruptPageLeave);
      window.removeEventListener('beforeunload', handleAbruptPageLeave);
      channel.close();
      onlineChannelRef.current = null;
    };
  }, [activeOnlineMatchId, activeOnlineRole]);

  // Keyboard Listeners (PC: WASD + Arrows + Shift + Space + Q/E + R + Tab/C + J/K/X + Esc)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;
      const code = e.code;

      if (code === 'Escape' || code === 'KeyP') {
        // ONLINE MATCHES CAN NEVER BE PAUSED!
        if (isOnline) return;
        if (!sim.halftimeOpen && !sim.finished && !cardDraftOpen && !cardRevealRef.current) {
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

      // During an enemy classic penalty, W/Up or S/Down immediately dives your Goalkeeper to that corner!
      if (
        !isOnline &&
        sim.penaltyMode &&
        sim.penaltyMode.kind === 'penalti' &&
        sim.penaltyMode.team === 'ai'
      ) {
        if (code === 'KeyW' || code === 'ArrowUp') {
          triggerHumanGkPenaltyDive(-1);
          return;
        }
        if (code === 'KeyS' || code === 'ArrowDown') {
          triggerHumanGkPenaltyDive(1);
          return;
        }
      }

      const myCtrlId = isOnlineGuest ? sim.remoteControlledId : sim.controlledId;

      if (code === 'ShiftLeft' || code === 'ShiftRight') {
        sim.sprintHeld = true;
      } else if (code === 'Space') {
        if (isOnlineGuest) {
          enqueueGuestAction({ type: 'tackle' });
        } else {
          const ctrl = sim.skaters.find((s) => s.id === myCtrlId);
          if (ctrl) triggerSlideTackle(ctrl);
        }
      } else if (code === 'KeyQ' || code === 'KeyE') {
        if (isOnlineGuest) {
          enqueueGuestAction({ type: 'ability' });
        } else {
          const ctrl = sim.skaters.find((s) => s.id === myCtrlId);
          if (ctrl) triggerUniqueAbility(ctrl);
        }
      } else if (code === 'KeyR') {
        if (!isOnline) triggerModifierCard('player');
      } else if (code === 'Tab' || code === 'KeyC') {
        switchControlledPlayer();
      } else if (code === 'KeyJ' || code === 'Enter') {
        if (!sim.mouseAiming) {
          sim.mouseAiming = true;
          sim.mouseAimStart = performance.now();
        }
      } else if (code === 'KeyK') {
        sim.lobToggle = !sim.lobToggle;
        notifyTutorialAction('lob');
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
          const myCtrlId = isOnlineGuest ? sim.remoteControlledId : sim.controlledId;
          const ctrl = sim.skaters.find((s) => s.id === myCtrlId);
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
            if (isOnlineGuest) {
              if (
                sim.setPieceLock &&
                sim.setPieceLock.takerId === ctrl.id &&
                performance.now() < sim.setPieceLock.waitEndsAt
              ) {
                return;
              }
              enqueueGuestAction({
                type: 'shoot',
                dx: Number(dx.toFixed(2)),
                dy: Number(dy.toFixed(2)),
                power: Number(power.toFixed(2)),
                lob: sim.lobToggle,
              });
            } else {
              firePuck(ctrl, dx, dy, power, sim.lobToggle);
            }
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
  }, [
    isOnline,
    isOnlineGuest,
    enqueueGuestAction,
    firePuck,
    triggerSlideTackle,
    triggerUniqueAbility,
    switchControlledPlayer,
    triggerModifierCard,
    triggerHumanGkPenaltyDive,
    notifyTutorialAction,
    cardDraftOpen,
  ]);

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
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Build photorealistic FIFA / EA FC Broadcast Stadium offscreen cache ONCE (1 GPU blit per frame!)
    const getOrBuildRinkCache = (): HTMLCanvasElement => {
      if (rinkCacheRef.current) return rinkCacheRef.current;
      const off = buildFifaStadiumCache(STADIUM_DIMS);
      rinkCacheRef.current = off;
      return off;
    };

    const rinkCache = getOrBuildRinkCache();

    // Cache canvas CSS dimensions via ResizeObserver (ZERO getBoundingClientRect() layout thrashing inside rAF!)
    let cachedRectW = Math.max(320, canvas.clientWidth || window.innerWidth);
    let cachedRectH = Math.max(240, canvas.clientHeight || window.innerHeight);
    const updateCachedRect = () => {
      const r = canvas.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        cachedRectW = r.width;
        cachedRectH = r.height;
      }
    };
    updateCachedRect();
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => updateCachedRect());
      resizeObserver.observe(canvas);
    }
    window.addEventListener('resize', updateCachedRect);

    // Pre-allocated render sort list (zero per-frame array/object allocation!)
    const renderItems: Array<
      { kind: 'skater'; y: number; s: SkaterEntity } | { kind: 'puck'; y: number; s: null }
    > = [];

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;
    let netSyncAcc = 0;
    let lastHudSig = '';

    // Adaptive Performance Governor (automatically adapts DPR & particles on weaker phones for silky 60fps!)
    const isCoarseDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
    let emaFrameMs = 16.6;
    let slowAccumSec = 0;
    let fastAccumSec = 0;
    let guestTrailAcc = 0;

    const aiSkill = RARITY_META[difficulty].aiSkill;

    const step = (now: number) => {
      const rawFrameMs = now - lastTime;
      // Allow up to 65ms per tick (~15fps floor) so slower devices NEVER run the match in slow motion!
      const dt = Math.min(0.065, Math.max(0.001, rawFrameMs / 1000));
      lastTime = now;

      // Update adaptive performance governor (ignore background tab pauses > 110ms)
      if (rawFrameMs > 4 && rawFrameMs < 110) {
        emaFrameMs = emaFrameMs * 0.92 + rawFrameMs * 0.08;
        if (emaFrameMs > 23.5) {
          slowAccumSec += dt;
          fastAccumSec = 0;
          if (slowAccumSec > 1.2 && perfTierRef.current < 2) {
            perfTierRef.current = (perfTierRef.current + 1) as 0 | 1 | 2;
            slowAccumSec = 0;
          }
        } else if (emaFrameMs < 17.5) {
          fastAccumSec += dt;
          slowAccumSec = 0;
          if (fastAccumSec > 4.5 && perfTierRef.current > 0) {
            perfTierRef.current = (perfTierRef.current - 1) as 0 | 1 | 2;
            fastAccumSec = 0;
          }
        } else {
          slowAccumSec = Math.max(0, slowAccumSec - dt * 0.5);
        }
      }

      const sim = simRef.current;
      if (!sim) {
        rafId = requestAnimationFrame(step);
        return;
      }

      // Adaptive DPR cap keeps pixel-art razor-crisp while eliminating GPU fill-rate bottlenecks on weak devices
      const nativeDpr = window.devicePixelRatio || 1;
      const dprLimit =
        perfTierRef.current === 2
          ? 1
          : perfTierRef.current === 1
            ? 1.15
            : isCoarseDevice
              ? 1.45
              : 1.75;
      const dpr = Math.min(dprLimit, nativeDpr);
      const targetW = Math.max(320, Math.round(cachedRectW * dpr));
      const targetH = Math.max(240, Math.round(cachedRectH * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const activePlay = isOnline
        ? !sim.finished
        : !sim.paused && !sim.halftimeOpen && !sim.finished;
      const inGoalFreeze = now < sim.goalFreezeUntil;
      const inOnlineHalftime = now < sim.onlineHalftimeUntil;
      const inSetPieceFreeze = now < sim.setPieceFreezeUntil;

      const finishMatchNow = (curSim: NonNullable<typeof simRef.current>) => {
        if (curSim.finished) return;
        curSim.finished = true;

        if (isOnline && isOnlineHost) {
          const winnerSide: 'host' | 'guest' | 'draw' =
            curSim.playerGoals > curSim.aiGoals
              ? 'host'
              : curSim.aiGoals > curSim.playerGoals
                ? 'guest'
                : 'draw';
          const payload: OnlineMatchFinishPayload = {
            winnerSide,
            finalHostGoals: curSim.playerGoals,
            finalGuestGoals: curSim.aiGoals,
            forfeitBy: '',
          };
          void onlineChannelRef.current?.commitMatchFinished(payload);
          completeOnlineMatch(payload);
          return;
        }

        soundEngine.playWhistle();
        const meta = RARITY_META[difficulty];
        const won = curSim.playerGoals > curSim.aiGoals;
        const draw = curSim.playerGoals === curSim.aiGoals;
        const coinsEarned = won
          ? meta.rewardWin + curSim.playerGoals * 15
          : draw
            ? Math.round((meta.rewardWin + meta.rewardLoss) / 2)
            : meta.rewardLoss + curSim.playerGoals * 10;
        const poss =
          curSim.totalPossessionTicks > 0
            ? Math.round((curSim.playerPossessionTicks / curSim.totalPossessionTicks) * 100)
            : 50;

        const heroContributions: HeroMatchContribution[] = playerTeam.map((char) => {
          const st = curSim.heroStats[char.id];
          return {
            playerId: char.id,
            goals: st?.goals ?? 0,
            shots: st?.shots ?? 0,
            tackles: st?.tackles ?? 0,
            abilities: st?.abilities ?? 0,
            saves: st?.saves ?? 0,
            isGoalkeeper: char.isGoalkeeper,
          };
        });

        onFinishMatch({
          playerGoals: curSim.playerGoals,
          aiGoals: curSim.aiGoals,
          difficulty,
          playerTeam,
          aiTeam,
          shotsTaken: curSim.shotsTaken,
          cleanTackles: curSim.cleanTackles,
          foulsCommitted: curSim.foulsCommitted,
          abilitiesUsed: curSim.abilitiesUsed,
          possessionPct: poss,
          goalScorers: curSim.goalScorers,
          heroContributions,
          coinsEarned,
        });
      };

      // ==================== ONLINE GUEST: CLIENT-SIDE PREDICTION + DEAD-RECKONING INTERPOLATION ====================
      if (activePlay && isOnlineGuest) {
        // Read live local controls once per frame (used for BOTH 0ms local prediction AND 30Hz input stream!)
        let localMx = 0;
        let localMy = 0;
        if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) localMx -= 1;
        if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) localMx += 1;
        if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) localMy -= 1;
        if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) localMy += 1;
        if (sim.leftJoy.active && sim.leftJoy.magnitude > 0.08) {
          localMx = sim.leftJoy.dx;
          localMy = sim.leftJoy.dy;
        }
        const localSprint = sim.sprintHeld;

        const snap = guestLatestSnapRef.current;
        if (snap && snap.sk.length === sim.skaters.length) {
          // Tick local broadcast clock smoothly at 60fps between Host snapshots
          if (!inGoalFreeze && !inOnlineHalftime && sim.clockSec > 0) {
            sim.clockSec = Math.max(0, sim.clockSec - dt);
          }

          // Live cross-region one-way latency compensation (measured via real ping/pong!)
          const rttMs = onlineChannelRef.current?.getEstimatedRttMs() ?? 65;
          const halfRttSec = Math.min(0.22, (rttMs / 1000) * 0.5);
          const rawAgeSec =
            guestSnapRxAtRef.current > 0 ? Math.max(0, (now - guestSnapRxAtRef.current) / 1000) : 0;
          // Smoothly damped extrapolation horizon (up to 0.34s) so distant links NEVER freeze between packets!
          const extrapSec =
            inGoalFreeze || inOnlineHalftime
              ? 0
              : rawAgeSec <= 0.14
                ? rawAgeSec + halfRttSec * 0.35
                : Math.min(0.34, 0.14 + halfRttSec * 0.35 + (rawAgeSec - 0.14) * 0.52);

          // Adaptive frame-rate-independent convergence rate
          const estGapMs = guestSnapIntervalMsRef.current;
          const remoteSmoothK = estGapMs > 120 ? 11.5 : estGapMs > 65 ? 14.5 : 18.5;
          const remoteAlpha = 1 - Math.exp(-remoteSmoothK * dt);
          const puckAlpha = 1 - Math.exp(-(remoteSmoothK + 5.0) * dt);

          for (let i = 0; i < sim.skaters.length; i++) {
            const s = sim.skaters[i];
            const ns = snap.sk[i];
            const isStunned = (ns.fl & 1) !== 0;
            const isTackling = (ns.fl & 2) !== 0;
            const isDiving = (ns.fl & 4) !== 0;
            const isPenalized = (ns.fl & 32) !== 0;
            const isFrozen = (ns.fl & 64) !== 0;
            const isWebbed = (ns.fl & 128) !== 0;

            s.stunUntil = isStunned ? now + 220 : 0;
            if (isTackling) s.tackleUntil = Math.max(s.tackleUntil, now + 200);
            else if (now > s.tackleUntil) s.tackleUntil = 0;
            s.diveUntil = isDiving ? now + 220 : 0;
            if ((ns.fl & 8) !== 0) s.abilityUntil = Math.max(s.abilityUntil, now + 220);
            else if (now > s.abilityUntil) s.abilityUntil = 0;
            if ((ns.fl & 16) !== 0) s.shootAnimUntil = Math.max(s.shootAnimUntil, now + 200);
            else if (now > s.shootAnimUntil) s.shootAnimUntil = 0;
            s.penalizedUntil = isPenalized ? now + 220 : 0;
            s.frozenUntil = isFrozen ? now + 220 : 0;
            s.webbedUntil = isWebbed ? now + 220 : 0;
            s.shieldUntil = (ns.fl & 256) !== 0 ? now + 220 : 0;
            s.abilityCharge = ns.ab;

            // Extrapolated authoritative Host position (clamped cleanly inside rink boards)
            const authX = Math.max(ICE_LEFT + 22, Math.min(ICE_RIGHT - 22, ns.x + ns.vx * extrapSec));
            const authY = Math.max(ICE_TOP + 22, Math.min(ICE_BOTTOM - 22, ns.y + ns.vy * extrapSec));

            const isMyPredictedSkater =
              s.id === sim.remoteControlledId &&
              (!s.data.isGoalkeeper || snap.pk.ow === s.id) &&
              !inGoalFreeze &&
              !inOnlineHalftime &&
              !(sim.setPieceLock && sim.setPieceLock.takerId === s.id) &&
              !isStunned &&
              !isTackling &&
              !isDiving &&
              !isFrozen &&
              !isPenalized;

            if (isMyPredictedSkater) {
              // 1) CLIENT-SIDE PREDICTION: 0ms instant movement feel matching Host physics 1:1 (eliminates rubber-banding!)
              const predSpeedStat = s.data.isGoalkeeper
                ? s.data.gkStats?.speed ?? s.data.stats.speed
                : s.data.stats.speed;
              let maxSpeed = s.data.isGoalkeeper
                ? 248 + predSpeedStat * 1.95
                : 168 + predSpeedStat * 2.15;
              const isPredSpeedAbility =
                now < s.abilityUntil &&
                (s.data.ability?.effectType === 'speed_boost' ||
                  s.data.ability?.effectType === 'ghost_dribble' ||
                  s.data.ability?.effectType === 'hellfire_vortex' ||
                  s.data.ability?.effectType === 'solar_supernova' ||
                  s.data.ability?.effectType === 'bifrost_strike' ||
                  s.data.ability?.effectType === 'team_aura');
              if (isPredSpeedAbility) maxSpeed *= 1.34;
              if (isWebbed) maxSpeed *= 0.34;
              if (localSprint && s.stamina > 8 && Math.hypot(localMx, localMy) > 0.1) {
                maxSpeed *= 1.34;
                s.stamina = Math.max(0, s.stamina - dt * 34);
              } else {
                s.stamina = Math.min(100, s.stamina + dt * 19);
              }
              // Softly keep stamina aligned with authoritative Host
              s.stamina += (ns.st - s.stamina) * Math.min(1, dt * 6);

              const mag = Math.hypot(localMx, localMy);
              if (mag > 0.08) {
                const norm = Math.min(1, mag > 1 ? 1 : mag);
                const dirX = localMx / mag;
                const dirY = localMy / mag;
                const accel = s.data.isGoalkeeper
                  ? 1480 + s.data.stats.speed * 9.5
                  : 760 + s.data.stats.speed * 5.2;
                s.vx += dirX * accel * norm * dt;
                s.vy += dirY * accel * norm * dt;
                if (Math.abs(dirX) > 0.15) s.facing = dirX >= 0 ? 1 : -1;
              }
              const drag = Math.pow(0.09, dt);
              s.vx *= drag;
              s.vy *= drag;
              const spd = Math.hypot(s.vx, s.vy);
              if (spd > maxSpeed) {
                s.vx = (s.vx / spd) * maxSpeed;
                s.vy = (s.vy / spd) * maxSpeed;
              }
              s.x += s.vx * dt;
              s.y += s.vy * dt;

              // Rink bounds, goal cage barrier & goalkeeper area clamp (identical to Host physics)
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
              const goalPadY = GOAL_HALF_H + (s.data.isGoalkeeper ? 8 : 20);
              if (Math.abs(s.y - WORLD_H / 2) < goalPadY) {
                const leftBarrierX = GOAL_LINE_LEFT + (s.data.isGoalkeeper ? 14 : 28);
                const rightBarrierX = GOAL_LINE_RIGHT - (s.data.isGoalkeeper ? 14 : 28);
                if (s.x < leftBarrierX) s.x = leftBarrierX;
                if (s.x > rightBarrierX) s.x = rightBarrierX;
              }
              if (s.data.isGoalkeeper) {
                clampGoalkeeperToArea(s, sim.playerSide);
              }

              // RTT-aware elastic reconciliation: deadband scales with ping so high-ping prediction NEVER fights your joystick!
              const errX = authX - s.x;
              const errY = authY - s.y;
              const errDist = Math.hypot(errX, errY);
              const rttDeadband = 16 + halfRttSec * 85;
              if (errDist > 215) {
                // Major teleport (faceoff / portal / goal reset) -> crisp instant snap
                s.x = authX;
                s.y = authY;
                s.vx = ns.vx;
                s.vy = ns.vy;
              } else if (errDist > rttDeadband) {
                const blendRate = errDist > 95 ? 9.5 : 4.2;
                const corr = 1 - Math.exp(-blendRate * dt);
                s.x += errX * corr;
                s.y += errY * corr;
              }
            } else {
              // 2) CONTINUOUS 60FPS PHYSICS CO-SIMULATION + SMOOTH CONVERGENCE for all other 9 skaters!
              // Integrates velocity every frame so distant players NEVER freeze or stutter between packets!
              if (!inGoalFreeze && !inOnlineHalftime) {
                s.vx += (ns.vx - s.vx) * Math.min(1, dt * 15);
                s.vy += (ns.vy - s.vy) * Math.min(1, dt * 15);
                s.x = Math.max(ICE_LEFT + 22, Math.min(ICE_RIGHT - 22, s.x + s.vx * dt));
                s.y = Math.max(ICE_TOP + 22, Math.min(ICE_BOTTOM - 22, s.y + s.vy * dt));
              }
              const dist = Math.hypot(authX - s.x, authY - s.y);
              if (dist > 205 || inGoalFreeze) {
                s.x = authX;
                s.y = authY;
              } else {
                s.x += (authX - s.x) * remoteAlpha;
                s.y += (authY - s.y) * remoteAlpha;
              }
              s.facing = ns.f;
              s.stamina = ns.st;
            }
          }

          // Smooth 3D Puck 60FPS Physics Co-Simulation & Optimistic Shot Release on Guest!
          const shotLock = guestShotLockRef.current;
          const ignoreStaleOldOwner =
            now < shotLock.until && snap.pk.ow === shotLock.oldOwnerId;
          const effectiveOwnerId = ignoreStaleOldOwner ? null : snap.pk.ow;
          if (!snap.pk.ow || snap.pk.ow !== shotLock.oldOwnerId) {
            guestShotLockRef.current.until = 0;
          }

          sim.puck.ownerId = effectiveOwnerId;
          if (effectiveOwnerId) {
            const ow = sim.skaters.find((sk) => sk.id === effectiveOwnerId);
            if (ow) {
              sim.puck.x = ow.x + ow.facing * 24;
              sim.puck.y = ow.y + 12;
              sim.puck.z = 0;
              sim.puck.vx = ow.vx;
              sim.puck.vy = ow.vy;
              sim.puck.vz = 0;
            }
            if (sim.puck.trail.length > 0) sim.puck.trail.length = 0;
          } else {
            // Run continuous 60fps puck flight + bounce locally between packets!
            if (!inGoalFreeze && !inOnlineHalftime) {
              sim.puck.x += sim.puck.vx * dt;
              sim.puck.y += sim.puck.vy * dt;
              const iceDrag = sim.puck.z > 2 ? Math.pow(0.84, dt) : Math.pow(0.46, dt);
              sim.puck.vx *= iceDrag;
              sim.puck.vy *= iceDrag;
              if (sim.puck.z > 0 || sim.puck.vz !== 0) {
                sim.puck.vz -= 780 * dt;
                sim.puck.z += sim.puck.vz * dt;
                if (sim.puck.z <= 0) {
                  sim.puck.z = 0;
                  sim.puck.vz = Math.abs(sim.puck.vz) > 95 ? -sim.puck.vz * 0.42 : 0;
                }
              }
              if (sim.puck.x < ICE_LEFT + 8) {
                sim.puck.x = ICE_LEFT + 8;
                sim.puck.vx = Math.abs(sim.puck.vx) * 0.72;
              } else if (sim.puck.x > ICE_RIGHT - 8) {
                sim.puck.x = ICE_RIGHT - 8;
                sim.puck.vx = -Math.abs(sim.puck.vx) * 0.72;
              }
              if (sim.puck.y < ICE_TOP + 8) {
                sim.puck.y = ICE_TOP + 8;
                sim.puck.vy = Math.abs(sim.puck.vy) * 0.72;
              } else if (sim.puck.y > ICE_BOTTOM - 8) {
                sim.puck.y = ICE_BOTTOM - 8;
                sim.puck.vy = -Math.abs(sim.puck.vy) * 0.72;
              }
            }

            // Reconcile smoothly against Host's extrapolated puck (skip while optimistic shot is awaiting confirmation)
            if (!ignoreStaleOldOwner) {
              const pkExtrap = Math.min(0.28, extrapSec);
              const targetPkX = Math.max(
                ICE_LEFT + 8,
                Math.min(ICE_RIGHT - 8, snap.pk.x + snap.pk.vx * pkExtrap),
              );
              const targetPkY = Math.max(
                ICE_TOP + 8,
                Math.min(ICE_BOTTOM - 8, snap.pk.y + snap.pk.vy * pkExtrap),
              );
              const targetPkZ = Math.max(
                0,
                snap.pk.z + snap.pk.vz * pkExtrap - 0.5 * 780 * pkExtrap * pkExtrap,
              );
              if (Math.hypot(targetPkX - sim.puck.x, targetPkY - sim.puck.y) > 260) {
                sim.puck.x = targetPkX;
                sim.puck.y = targetPkY;
                sim.puck.z = targetPkZ;
                sim.puck.vx = snap.pk.vx;
                sim.puck.vy = snap.pk.vy;
                sim.puck.vz = snap.pk.vz;
              } else {
                sim.puck.x += (targetPkX - sim.puck.x) * puckAlpha;
                sim.puck.y += (targetPkY - sim.puck.y) * puckAlpha;
                sim.puck.z += (targetPkZ - sim.puck.z) * puckAlpha;
                sim.puck.vx += (snap.pk.vx - sim.puck.vx) * puckAlpha;
                sim.puck.vy += (snap.pk.vy - sim.puck.vy) * puckAlpha;
                sim.puck.vz += (snap.pk.vz - sim.puck.vz) * puckAlpha;
              }
            }

            // Crisp puck trail on fast shots (auto-shortened on weak devices)
            const pkSpd = Math.hypot(sim.puck.vx, sim.puck.vy);
            guestTrailAcc += dt;
            if (pkSpd > 320 && guestTrailAcc >= 0.025) {
              guestTrailAcc = 0;
              const maxTrail = perfTierRef.current === 0 ? 9 : perfTierRef.current === 1 ? 5 : 3;
              sim.puck.trail.push({
                x: sim.puck.x,
                y: sim.puck.y,
                z: sim.puck.z,
                color: sim.puck.z > 10 ? '#FBBF24' : '#38BDF8',
              });
              if (sim.puck.trail.length > maxTrail) sim.puck.trail.shift();
            } else if (pkSpd <= 220 && sim.puck.trail.length > 0) {
              sim.puck.trail.shift();
            }
          }
          if (sim.setPieceLock) {
            const taker = sim.skaters.find((sk) => sk.id === sim.setPieceLock?.takerId);
            if (taker) {
              sim.setPieceLock.spotX = taker.x;
              sim.setPieceLock.spotY = taker.y;
            }
          }
        }

        // Prune expired recent actions from ring-buffer (>460ms)
        if (guestRecentActionsRef.current.length > 0) {
          guestRecentActionsRef.current = guestRecentActionsRef.current.filter(
            (item) => now - item.sentAt < 460,
          );
        }

        // Stream Guest live movement at 30Hz OR immediately on sharp direction/sprint change!
        netSyncAcc += dt;
        const rMx = Number(localMx.toFixed(2));
        const rMy = Number(localMy.toFixed(2));
        const lastSent = guestLastSentInputRef.current;
        const sharpInputChange =
          Math.abs(rMx - lastSent.mx) > 0.16 ||
          Math.abs(rMy - lastSent.my) > 0.16 ||
          localSprint !== lastSent.sprint;
        const sendInterval = sharpInputChange ? 0.016 : 0.033;

        if (netSyncAcc >= sendInterval && onlineChannelRef.current) {
          netSyncAcc = 0;
          guestInputSeqRef.current += 1;
          guestLastSentInputRef.current = { mx: rMx, my: rMy, sprint: localSprint };
          const recentActs = guestRecentActionsRef.current.map((item) => item.ev);
          onlineChannelRef.current.sendGuestInput(
            {
              seq: guestInputSeqRef.current,
              mx: rMx,
              my: rMy,
              sprint: localSprint,
              actions: recentActs,
            },
            recentActs.length > 0,
          );
        }

        // Detect Host disconnect timeout (>8.5s silence while OUR OWN connection is healthy)
        if (
          onlineChannelRef.current &&
          onlineChannelRef.current.isLocalConnected() &&
          Date.now() - onlineMatchBootMsRef.current > 8000 &&
          Date.now() - onlineChannelRef.current.getLastPeerActivityMs() > 8500
        ) {
          const payload: OnlineMatchFinishPayload = {
            winnerSide: 'guest',
            finalHostGoals: sim.playerGoals,
            finalGuestGoals: sim.aiGoals,
            forfeitBy: 'host',
          };
          void onlineChannelRef.current.commitMatchFinished(payload);
          completeOnlineMatch(payload);
          return;
        }

        // Update visual particles, confetti, callouts & flash on Guest
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 0.94;
          pt.vy *= 0.94;
          pt.life -= dt;
          if (pt.life <= 0) sim.particles.splice(i, 1);
        }
        for (let i = sim.activeVfx.length - 1; i >= 0; i--) {
          if (now >= sim.activeVfx[i].expiresAt) {
            sim.activeVfx.splice(i, 1);
          }
        }
        for (let i = sim.goalConfetti.length - 1; i >= 0; i--) {
          const cf = sim.goalConfetti[i];
          cf.x += cf.vx * dt;
          cf.y += cf.vy * dt;
          cf.vx *= 0.965;
          cf.vy += 280 * dt;
          cf.rot += cf.vRot * dt;
          cf.life -= dt;
          if (cf.life <= 0) sim.goalConfetti.splice(i, 1);
        }
        for (let i = sim.floatingCallouts.length - 1; i >= 0; i--) {
          const fc = sim.floatingCallouts[i];
          fc.y += fc.vy * dt;
          fc.vy *= 0.93;
          fc.life -= dt;
          if (fc.life <= 0) sim.floatingCallouts.splice(i, 1);
        }
        if (sim.screenFlash) {
          sim.screenFlash.alpha -= sim.screenFlash.decay * dt;
          if (sim.screenFlash.alpha <= 0) sim.screenFlash = null;
        }
        if (sim.setPieceBanner && now > sim.setPieceBanner.expiresAt) {
          sim.setPieceBanner = null;
        }
      }

      if (activePlay && !isOnlineGuest) {
        // Expire finished timed modifier cards & penalty mode
        sim.activeModifiers = sim.activeModifiers.filter((m) => now < m.expiresAt);
        if (sim.penaltyMode && now >= sim.penaltyMode.expiresAt) {
          sim.penaltyMode = null;
        }

        // ONLINE HOST: Process incoming live actions from the real remote Guest human!
        if (isOnlineHost && remoteInputRef.current.pendingActions.length > 0) {
          const queued = remoteInputRef.current.pendingActions.splice(0);
          for (const act of queued) {
            const remoteCtrl = sim.skaters.find((sk) => sk.id === sim.remoteControlledId);
            if (act.type === 'switch') {
              switchRemoteControlledPlayer();
            } else if (act.type === 'tackle' && remoteCtrl) {
              triggerSlideTackle(remoteCtrl, act.dx, act.dy);
            } else if (act.type === 'ability' && remoteCtrl) {
              triggerUniqueAbility(remoteCtrl);
            } else if (act.type === 'shoot') {
              // Latency-forgiving shot check: allow whichever Guest skater owns the puck OR a close one-timer!
              const guestOwner = sim.puck.ownerId
                ? sim.skaters.find((sk) => sk.id === sim.puck.ownerId && sk.team === 'ai')
                : null;
              const shooter =
                guestOwner ??
                (!sim.puck.ownerId &&
                remoteCtrl &&
                Math.hypot(sim.puck.x - remoteCtrl.x, sim.puck.y - remoteCtrl.y) < 48
                  ? remoteCtrl
                  : null);
              if (shooter) {
                if (sim.puck.ownerId !== shooter.id) {
                  sim.puck.ownerId = shooter.id;
                }
                firePuck(
                  shooter,
                  act.dx ?? shooter.facing,
                  act.dy ?? 0,
                  act.power ?? 0.6,
                  Boolean(act.lob),
                );
              }
            }
          }
        }

        // 1. Match Clock, Last-30s Thor GOLES x2 Announcement, AI Card Usage & Automatic Halftime
        if (!inGoalFreeze && !inSetPieceFreeze && !inOnlineHalftime) {
          if (isTraining || isTutorial) {
            // Fast ability recharge in training & tutorial so players can practice superpowers freely!
            for (const sk of sim.skaters) {
              if (sk.team === 'player' && !sk.data.isGoalkeeper && sk.abilityCharge < 100) {
                sk.abilityCharge = Math.min(100, sk.abilityCharge + dt * (isTraining ? 32 : 16));
              }
            }
          } else {
            // Tick clock unless RELOJ CONGELADO card is active
            if (now >= sim.clockFrozenUntil) {
              sim.clockSec -= dt;
            }

            // LAST 30 SECONDS OF 2ND HALF -> NON-BLOCKING THOR LIGHTNING "GOLES x2"!
            if (sim.half === 2 && sim.clockSec <= 30 && !sim.doubleGoalsAnnounced) {
              sim.doubleGoalsAnnounced = true;
              soundEngine.playAbility();
              emitNetSfx('ability', WORLD_W / 2, WORLD_H / 2, '#FACC15');
              setThorBannerVisible(true);
              if (thorTimerRef.current !== null) window.clearTimeout(thorTimerRef.current);
              thorTimerRef.current = window.setTimeout(() => {
                setThorBannerVisible(false);
              }, 2600);
            }

            // AI autonomous Modifier Card activation (offline vs AI only — disabled in Online!)
            if (
              !isOnline &&
              !aiCardUsedRef.current &&
              aiCardRef.current &&
              !sim.penaltyMode &&
              sim.clockSec < 156 &&
              now >= sim.aiCardNextCheckAt
            ) {
              sim.aiCardNextCheckAt = now + 2600;
              const aiTrailing = sim.aiGoals < sim.playerGoals;
              const urgentLate = sim.half === 2 && sim.clockSec < 48;
              const triggerChance = urgentLate
                ? 0.55
                : aiTrailing
                  ? 0.34
                  : sim.half === 2
                    ? 0.25
                    : 0.14;
              if (Math.random() < triggerChance) {
                triggerModifierCard('ai');
                rafId = requestAnimationFrame(step);
                return;
              }
            }

            if (!sim.halftimeTriggered && sim.clockSec <= HALFTIME_SEC) {
              sim.clockSec = HALFTIME_SEC;
              sim.halftimeTriggered = true;
              sim.penaltyMode = null;
              sim.setPieceLock = null;
              soundEngine.playWhistle();
              emitNetSfx('whistle', WORLD_W / 2, WORLD_H / 2);
              if (isOnline) {
                // ONLINE: Automatic 3.5-second side-swap intermission (NEVER pauses indefinitely!)
                sim.half = 2;
                sim.playerSide = sim.playerSide === 'left' ? 'right' : 'left';
                resetFaceoff(sim.playerSide, true);
                sim.onlineHalftimeUntil = now + 3500;
                sim.setPieceBanner = {
                  title: 'DESCANSO · CAMBIO DE CAMPO',
                  subtitle: '2ª parte comienza automáticamente en 3 segundos',
                  team: 'player',
                  expiresAt: now + 3400,
                };
              } else {
                sim.halftimeOpen = true;
                setHalftimeOpen(true);
              }
            } else if (sim.clockSec <= 0) {
              sim.clockSec = 0;
              finishMatchNow(sim);
              return;
            }
          }
        }

        // Always complete any pending post-goal faceoff reset once the freeze expires
        // (even if the match was paused or a modifier card was revealed mid-celebration!)
        if (sim.goalPendingReset && now >= sim.goalFreezeUntil - 40) {
          sim.goalBanner = null;
          sim.goalPendingReset = false;
          sim.goalFreezeUntil = 0;
          if (
            !isTraining &&
            !isTutorial &&
            (sim.playerGoals >= FIRST_TO_GOALS || sim.aiGoals >= FIRST_TO_GOALS)
          ) {
            finishMatchNow(sim);
            return;
          }
          resetFaceoff(sim.playerSide);
        }

        // Expire referee & set-piece banners
        if (sim.refereeBanner && now > sim.refereeBanner.expiresAt) {
          sim.refereeBanner = null;
        }
        if (sim.setPieceBanner && now > sim.setPieceBanner.expiresAt) {
          sim.setPieceBanner = null;
        }

        // Instant auto-switch control whenever any teammate (including GK!) holds the puck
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
            } else if (isOnline && owner.team === 'ai' && sim.remoteControlledId !== owner.id) {
              sim.remoteControlledId = owner.id;
            }
          }
        }

        // Auto-switch if controlled skater is PENALIZED (sent off) OR is Goalkeeper without puck
        // (EXCEPT during an enemy classic penalty when YOU actively control the Goalkeeper!)
        const isHumanPenaltyGk = Boolean(
          sim.penaltyMode &&
            sim.penaltyMode.kind === 'penalti' &&
            sim.penaltyMode.team === 'ai' &&
            sim.controlledId === sim.penaltyMode.gkId,
        );
        const currentCtrl = sim.skaters.find((s) => s.id === sim.controlledId);
        if (
          currentCtrl &&
          !isHumanPenaltyGk &&
          (now < currentCtrl.penalizedUntil ||
            (currentCtrl.data.isGoalkeeper && sim.puck.ownerId !== currentCtrl.id))
        ) {
          const outfield = sim.skaters
            .filter(
              (m) =>
                m.team === 'player' &&
                !m.data.isGoalkeeper &&
                now >= m.penalizedUntil,
            )
            .sort(
              (a, b) =>
                Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
            );
          if (outfield[0]) {
            sim.controlledId = outfield[0].id;
            sim.mouseAiming = false;
          }
        }

        // Same auto-switch for Online Guest's active skater on Host
        if (isOnlineHost) {
          const currentRemote = sim.skaters.find((s) => s.id === sim.remoteControlledId);
          if (
            currentRemote &&
            (now < currentRemote.penalizedUntil ||
              (currentRemote.data.isGoalkeeper && sim.puck.ownerId !== currentRemote.id))
          ) {
            const outfield = sim.skaters
              .filter(
                (m) =>
                  m.team === 'ai' &&
                  !m.data.isGoalkeeper &&
                  now >= m.penalizedUntil,
              )
              .sort(
                (a, b) =>
                  Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                  Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
              );
            if (outfield[0]) {
              sim.remoteControlledId = outfield[0].id;
            }
          }
        }

        // 2. Update all 10 skaters
        if (!inGoalFreeze && !inSetPieceFreeze && !inOnlineHalftime) {
          const playerGoalX = sim.playerSide === 'left' ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
          const aiGoalX = sim.playerSide === 'left' ? GOAL_LINE_RIGHT : GOAL_LINE_LEFT;

          for (const s of sim.skaters) {
            // Modifier Card team flags for this skater
            const hasFastCharge = sim.activeModifiers.some(
              (m) => m.cardId === 'recarga_rapida' && m.team === s.team && now < m.expiresAt,
            );
            const hasInfSprint = sim.activeModifiers.some(
              (m) => m.cardId === 'sprint_infinito' && m.team === s.team && now < m.expiresAt,
            );
            const hasLightSpeed = sim.activeModifiers.some(
              (m) => m.cardId === 'velocidad_luz' && m.team === s.team && now < m.expiresAt,
            );
            const hasGiantMode = sim.activeModifiers.some(
              (m) => m.cardId === 'modo_gigante' && m.team === s.team && now < m.expiresAt,
            );
            const hasTotalPress = sim.activeModifiers.some(
              (m) => m.cardId === 'presion_total' && m.team === s.team && now < m.expiresAt,
            );
            const enemyTeamOfS: 'player' | 'ai' = s.team === 'player' ? 'ai' : 'player';
            const gkDazedByRival =
              s.data.isGoalkeeper &&
              sim.activeModifiers.some(
                (m) => m.cardId === 'portero_aturdido' && m.team === enemyTeamOfS && now < m.expiresAt,
              );

            // Passive ability trickle (outfield players only; goalkeepers have no active ability)
            if (!s.data.isGoalkeeper && s.data.ability) {
              s.abilityCharge = Math.min(100, s.abilityCharge + dt * (hasFastCharge ? 6.8 : 2.1));
            } else {
              s.abilityCharge = 0;
            }

            // During active PENALTI / PENALTI EN CARRERA, non-participating skaters wait cleanly
            if (
              sim.penaltyMode &&
              s.id !== sim.penaltyMode.takerId &&
              s.id !== sim.penaltyMode.gkId
            ) {
              s.vx *= 0.78;
              s.vy *= 0.78;
              continue;
            }

            // Penalty box timeout (outfield player sits out on sideline briefly; GK stays in area)
            if (now < s.penalizedUntil) {
              s.vx *= 0.85;
              s.vy *= 0.85;
              if (s.data.isGoalkeeper) {
                clampGoalkeeperToArea(s, sim.playerSide);
              } else {
                s.y += (ICE_TOP + 22 - s.y) * dt * 4;
              }
              continue;
            }

            // Active Legendary Paralyze Shield proximity aura: shocks approaching rivals!
            if (now < s.paralyzeShieldUntil) {
              for (const rival of sim.skaters) {
                if (
                  rival.team !== s.team &&
                  now >= rival.penalizedUntil &&
                  now >= rival.shockedUntil
                ) {
                  if (Math.hypot(rival.x - s.x, rival.y - s.y) < 126) {
                    rival.shockedUntil = now + 1800;
                    rival.stunUntil = now + 1100;
                    if (sim.puck.ownerId === rival.id) sim.puck.ownerId = null;
                    sim.activeVfx.push({
                      kind: 'bolt',
                      x: s.x,
                      y: s.y,
                      x2: rival.x,
                      y2: rival.y,
                      color: '#FACC15',
                      color2: '#38BDF8',
                      radius: 9,
                      createdAt: now,
                      expiresAt: now + 380,
                    });
                    spawnParticles(rival.x, rival.y, '#FACC15', 8, 130);
                  }
                }
              }
            }

            // Status effects: frozen, shocked (paralyzed), webbed, stunned
            const isFrozen = now < s.frozenUntil;
            const isShocked = now < s.shockedUntil;
            const isWebbed = now < s.webbedUntil;
            const isStunned = now < s.stunUntil || isShocked;
            const isTackling = now < s.tackleUntil;
            const isDiving = now < s.diveUntil;
            const isSpeedAbility =
              now < s.abilityUntil &&
              (s.data.ability?.effectType === 'speed_boost' ||
                s.data.ability?.effectType === 'ghost_dribble' ||
                s.data.ability?.effectType === 'hellfire_vortex' ||
                s.data.ability?.effectType === 'solar_supernova' ||
                s.data.ability?.effectType === 'bifrost_strike' ||
                s.data.ability?.effectType === 'team_aura');

            // Stat-driven speed calculation (Goalkeepers have elite lateral crease speed even at Lv.1!)
            const baseSpeedStat = s.data.isGoalkeeper
              ? Math.max(25, (s.data.gkStats?.speed ?? s.data.stats.speed) - (gkDazedByRival ? 35 : 0))
              : s.data.stats.speed;
            let maxSpeed = s.data.isGoalkeeper
              ? 248 + baseSpeedStat * 1.95
              : 168 + baseSpeedStat * 2.15;
            if (isSpeedAbility) maxSpeed *= 1.34;
            if (hasLightSpeed) maxSpeed *= 1.32;
            if (hasGiantMode) maxSpeed *= 1.14;
            if (hasTotalPress) maxSpeed *= 1.2;
            if (isFrozen) maxSpeed *= 0.38;
            if (isWebbed) maxSpeed *= 0.34;

            let moveX = 0;
            let moveY = 0;
            let wantSprint = false;

            // 0) MANDATORY-PASS SET-PIECE LOCK: Taker CANNOT MOVE and MUST PASS (instant pass, no 3s wait!)
            if (sim.setPieceLock && sim.setPieceLock.takerId === s.id) {
              s.x = sim.setPieceLock.spotX;
              s.y = sim.setPieceLock.spotY;
              s.vx = 0;
              s.vy = 0;
              moveX = 0;
              moveY = 0;
              wantSprint = false;
              sim.puck.ownerId = s.id;
              s.facing = s.x < WORLD_W / 2 ? 1 : -1;

              // AI (offline) passes smoothly right after placement; Human auto-passes only if idle > 7s
              const shouldAutoPass =
                (!isOnline && s.team === 'ai' && now >= sim.setPieceLock.waitEndsAt + 650) ||
                now >= sim.setPieceLock.autoPassAt;
              if (shouldAutoPass) {
                const openMates = sim.skaters
                  .filter(
                    (m) =>
                      m.team === s.team &&
                      m.id !== s.id &&
                      !m.data.isGoalkeeper &&
                      now >= m.penalizedUntil,
                  )
                  .sort(
                    (a, b) =>
                      Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y),
                  );
                const target = openMates[0];
                if (target) {
                  firePuck(s, target.x - s.x, target.y - s.y, 0.45, false);
                } else {
                  firePuck(s, s.facing, 0, 0.45, false);
                }
              }
            }
            // 1) Classic Penalty for PLAYER: shooter stands planted at the penalty spot & only aims with Right Stick!
            else if (
              sim.penaltyMode &&
              sim.penaltyMode.kind === 'penalti' &&
              sim.penaltyMode.team === 'player' &&
              sim.penaltyMode.takerId === s.id &&
              !sim.penaltyMode.shotFired
            ) {
              moveX = 0;
              moveY = 0;
              s.vx = 0;
              s.vy = 0;
              s.facing = sim.playerSide === 'left' ? 1 : -1;
            }
            // 2) Classic Penalty for AI: PLAYER controls their Goalkeeper and dives left/right to save it!
            else if (
              sim.penaltyMode &&
              sim.penaltyMode.kind === 'penalti' &&
              sim.penaltyMode.team === 'ai' &&
              sim.penaltyMode.gkId === s.id
            ) {
              const ownGoalX = sim.playerSide === 'left' ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
              const inwardDir = ownGoalX < WORLD_W / 2 ? 1 : -1;
              // Keep GK anchored on goal line horizontally while diving vertically (up/down)
              s.x = ownGoalX + inwardDir * 28;
              s.vx = 0;
              s.facing = inwardDir as 1 | -1;

              // Left stick subtle positioning before diving
              if (!isDiving && sim.leftJoy.active && Math.abs(sim.leftJoy.dy) > 0.35) {
                triggerHumanGkPenaltyDive(sim.leftJoy.dy);
              }

              // Direct glove/pad collision save check when you guessed the right corner!
              if (!sim.puck.ownerId && sim.puck.vx * inwardDir < -60) {
                const segDx = sim.puck.vx * dt;
                const segDy = sim.puck.vy * dt;
                const segLenSq = segDx * segDx + segDy * segDy;
                const segT =
                  segLenSq > 0.001
                    ? Math.max(
                        0,
                        Math.min(
                          1,
                          ((s.x - sim.puck.x) * segDx + (s.y - sim.puck.y) * segDy) / segLenSq,
                        ),
                      )
                    : 0;
                const cpX = sim.puck.x + segDx * segT;
                const cpY = sim.puck.y + segDy * segT;
                const dToShot = Math.min(
                  Math.hypot(sim.puck.x - s.x, sim.puck.y - s.y),
                  Math.hypot(cpX - s.x, cpY - s.y),
                );
                if (dToShot <= 76 && now >= s.pickupLockUntil) {
                  // HEROIC HUMAN PENALTY SAVE!
                  const gkPenStat =
                    sim.heroStats[s.data.id] ??
                    (sim.heroStats[s.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
                  gkPenStat.saves += 1;
                  sim.puck.vx = inwardDir * 440;
                  sim.puck.vy = (sim.puck.y - s.y) * 5.2;
                  sim.puck.vz = 35;
                  sim.puck.lastTouchTeam = 'player';
                  sim.puck.lastTouchName = s.data.name;
                  s.pickupLockUntil = now + 400;
                  sim.penaltyMode = null;
                  sim.setPieceBanner = {
                    title: '¡PARADÓN DE PENALTI!',
                    subtitle: `${s.data.name} adivinó el lado y detuvo el disparo`,
                    team: 'player',
                    expiresAt: now + 2200,
                  };
                  soundEngine.playWhistle();
                  spawnParticles(s.x, s.y, '#34D399', 26, 230);
                }
              }

              // Clamp GK inside goalmouth during dive
              s.y = Math.max(
                WORLD_H / 2 - GOAL_HALF_H + 14,
                Math.min(WORLD_H / 2 + GOAL_HALF_H - 14, s.y),
              );
            }
            // 3) AI Penalty / Shootout taker logic!
            else if (
              sim.penaltyMode &&
              sim.penaltyMode.team === 'ai' &&
              sim.penaltyMode.takerId === s.id &&
              !sim.penaltyMode.shotFired
            ) {
              const targetGoalX = sim.playerSide === 'left' ? GOAL_LINE_LEFT : GOAL_LINE_RIGHT;
              if (sim.penaltyMode.kind === 'penalti_campo') {
                moveX = targetGoalX - s.x;
                moveY = WORLD_H / 2 + Math.sin(now / 260) * 95 - s.y;
                wantSprint = true;
              }
              if (
                sim.puck.ownerId === s.id &&
                (now >= sim.penaltyMode.aiShootAt || Math.abs(targetGoalX - s.x) < 250)
              ) {
                const aimY = WORLD_H / 2 + (Math.random() < 0.5 ? -66 : 66);
                firePuck(s, targetGoalX - s.x, aimY - s.y, 0.94, Math.random() < 0.25);
              }
            } else if (
              s.id === sim.controlledId &&
              (!s.data.isGoalkeeper || sim.puck.ownerId === s.id) &&
              !isStunned &&
              !isTackling &&
              !isDiving
            ) {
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
              if (isTutorial && Math.hypot(moveX, moveY) > 0.15) {
                tutorialMoveAccumRef.current += dt;
                if (tutorialMoveAccumRef.current >= 0.4) {
                  notifyTutorialAction('move');
                }
                if (wantSprint) {
                  notifyTutorialAction('sprint');
                }
              }
            } else if (
              isOnlineHost &&
              s.id === sim.remoteControlledId &&
              (!s.data.isGoalkeeper || sim.puck.ownerId === s.id) &&
              !isStunned &&
              !isTackling &&
              !isDiving
            ) {
              // REAL REMOTE ONLINE HUMAN OPPONENT INPUT (Guest player — ZERO AI bots!)
              moveX = remoteInputRef.current.mx;
              moveY = remoteInputRef.current.my;
              wantSprint = remoteInputRef.current.sprint;
            } else if (!isStunned && !isTackling && !isDiving) {
              // Autonomous teammate, rival, and Smart Goalkeeper AI logic
              const isOwnPlayerTeam = s.team === 'player';
              const ownGoalX = isOwnPlayerTeam ? playerGoalX : aiGoalX;
              const oppGoalX = isOwnPlayerTeam ? aiGoalX : playerGoalX;
              const inwardDir = ownGoalX < WORLD_W / 2 ? 1 : -1;
              const puckOwner = sim.puck.ownerId
                ? sim.skaters.find((x) => x.id === sim.puck.ownerId)
                : null;
              const teamHasPuck = puckOwner?.team === s.team;

              // Find closest outfield (non-GK) teammate to puck
              const outfieldTeammates = sim.skaters.filter(
                (m) => m.team === s.team && !m.data.isGoalkeeper && now >= m.penalizedUntil,
              );
              const closestToPuck = [...outfieldTeammates].sort(
                (a, b) =>
                  Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                  Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
              )[0];

              if (s.data.isGoalkeeper) {
                // ==================== ELITE SMART GOALKEEPER AI (VELOCIDAD / PARADA / REFLEJOS) ====================
                const rawGk = s.data.gkStats ?? { speed: 60, diving: 60, reflexes: 60 };
                const hasVibraniumWall = sim.activeModifiers.some(
                  (m) => m.cardId === 'muro_vibranium' && m.team === s.team && now < m.expiresAt,
                );
                const gkModDelta = (hasVibraniumWall ? 35 : 0) - (gkDazedByRival ? 35 : 0);
                const gkStats = {
                  speed: Math.max(25, Math.min(110, rawGk.speed + gkModDelta)),
                  diving: Math.max(25, Math.min(115, rawGk.diving + gkModDelta)),
                  reflexes: Math.max(25, Math.min(115, rawGk.reflexes + gkModDelta)),
                };
                const puckSpd = Math.hypot(sim.puck.vx, sim.puck.vy);
                const distToPuck = Math.hypot(sim.puck.x - s.x, sim.puck.y - s.y);
                const puckDistToGoal = Math.hypot(
                  sim.puck.x - ownGoalX,
                  sim.puck.y - WORLD_H / 2,
                );

                // Shortest distance from GK to puck's next-frame swept segment (prevents fast rockets from tunneling!)
                const segDx = sim.puck.vx * dt;
                const segDy = sim.puck.vy * dt;
                const segLenSq = segDx * segDx + segDy * segDy;
                const segT =
                  segLenSq > 0.001
                    ? Math.max(
                        0,
                        Math.min(
                          1,
                          ((s.x - sim.puck.x) * segDx + (s.y - sim.puck.y) * segDy) / segLenSq,
                        ),
                      )
                    : 0;
                const closestPuckX = sim.puck.x + segDx * segT;
                const closestPuckY = sim.puck.y + segDy * segT;
                const effectivePuckDist = Math.min(
                  distToPuck,
                  Math.hypot(closestPuckX - s.x, closestPuckY - s.y),
                );

                if (sim.puck.ownerId === s.id) {
                  // AI Goalkeeper holding puck: distribute smartly to an open outfield teammate! (Offline AI only)
                  moveX = ownGoalX + inwardDir * 72 - s.x;
                  moveY = WORLD_H / 2 - s.y;
                  if (!isOnline && s.team === 'ai' && now - s.gkHoldSince > 460) {
                    const targetMate = [...outfieldTeammates].sort((a, b) => {
                      const aForward = (a.x - ownGoalX) * inwardDir;
                      const bForward = (b.x - ownGoalX) * inwardDir;
                      return bForward - aForward;
                    })[0];
                    if (targetMate) {
                      firePuck(
                        s,
                        targetMate.x - s.x,
                        targetMate.y - s.y,
                        0.62,
                        Math.random() < 0.25,
                      );
                    } else {
                      firePuck(s, inwardDir, (Math.random() - 0.5) * 0.5, 0.72, false);
                    }
                  }
                } else {
                  // 1) Incoming shot interception & distance/power/cutback calibrated SAVE!
                  const incomingShot =
                    !sim.puck.ownerId &&
                    sim.puck.vx * inwardDir < -85 &&
                    puckDistToGoal < 820;

                  if (incomingShot) {
                    const shotOriginDist = Math.hypot(
                      sim.puck.shotOriginX - ownGoalX,
                      sim.puck.shotOriginY - WORLD_H / 2,
                    );
                    const isCutbackShot = sim.puck.shotWasCutback;
                    const shotPower = sim.puck.shotPower || 0.55;
                    const isLongRangeShot = shotOriginDist >= 460;
                    const isCloseRangeShot = shotOriginDist <= 380;

                    const interceptX = ownGoalX + inwardDir * 30;
                    const tToLine = Math.max(
                      0.01,
                      Math.min(
                        0.85,
                        Math.abs(interceptX - sim.puck.x) / Math.max(90, Math.abs(sim.puck.vx)),
                      ),
                    );
                    const predY = Math.max(
                      WORLD_H / 2 - GOAL_HALF_H + 6,
                      Math.min(
                        WORLD_H / 2 + GOAL_HALF_H - 6,
                        sim.puck.y + sim.puck.vy * tToLine,
                      ),
                    );
                    moveX = interceptX - s.x;
                    moveY = predY - s.y;
                    wantSprint = true;

                    // Fast, alert goalkeeper tracking so the keeper gets gloves/pads on ~8-9 of 10 close shots!
                    const reactionMult = isLongRangeShot
                      ? 1.58 + (gkStats.reflexes / 100) * 0.45
                      : isCutbackShot
                        ? 1.24 + (gkStats.reflexes / 100) * 0.34
                        : 1.38 + (gkStats.reflexes / 100) * 0.38;
                    maxSpeed *= reactionMult;

                    // Generous diving reach across the goalmouth so close shots are tested by the calibrated roll
                    const saveReach = isLongRangeShot
                      ? 66 + gkStats.diving * 0.34
                      : 54 + gkStats.diving * 0.30;
                    const diveReach = saveReach + (isLongRangeShot ? 44 : 40);
                    const maxReachZ = isLongRangeShot ? 68 : 62;

                    if (
                      effectivePuckDist <= diveReach &&
                      sim.puck.z <= maxReachZ &&
                      now >= s.pickupLockUntil &&
                      (sim.puck.shotAt === 0 || s.lastMissedShotAt !== sim.puck.shotAt)
                    ) {
                      const gkAvg = gkStats.diving * 0.55 + gkStats.reflexes * 0.45;
                      const offCenterRatio = Math.min(
                        1,
                        Math.abs(closestPuckY - s.y) / Math.max(1, diveReach),
                      );
                      // Meaningful GK rarity gap: Common GK (~45) vs Legendary GK (~97)
                      const gkStatShift = ((68 - gkAvg) / 100) * 0.22;

                      // Calibrated Goal Probability:
                      // - Close shots (<=380px): ~1-2 goals per 10 shots on average, clearly harder vs Legendary GKs
                      // - Cutback shots ("centro atrás"): slightly higher
                      // - Long-range shots (>=460px): super tough (~2%-5% even at full power)
                      let goalChance: number;
                      if (isLongRangeShot) {
                        goalChance =
                          0.02 +
                          Math.pow(shotPower, 1.5) * 0.022 +
                          offCenterRatio * 0.012 +
                          gkStatShift * 0.28;
                        goalChance = Math.max(0.01, Math.min(0.07, goalChance));
                      } else if (isCloseRangeShot) {
                        goalChance =
                          0.075 +
                          Math.pow(shotPower, 1.25) * 0.075 +
                          offCenterRatio * 0.035 +
                          (isCutbackShot ? 0.055 : 0) +
                          gkStatShift;
                        goalChance = Math.max(0.05, Math.min(isCutbackShot ? 0.30 : 0.25, goalChance));
                      } else {
                        // Mid-range transition (380px - 460px)
                        const midT = (shotOriginDist - 380) / 80;
                        const closeVal =
                          0.075 +
                          Math.pow(shotPower, 1.25) * 0.075 +
                          offCenterRatio * 0.035 +
                          (isCutbackShot ? 0.05 : 0);
                        const farVal = 0.035 + Math.pow(shotPower, 1.4) * 0.02;
                        goalChance = closeVal * (1 - midT) + farVal * midT + gkStatShift * 0.65;
                        goalChance = Math.max(0.02, Math.min(0.20, goalChance));
                      }

                      const shotBeatsKeeper = Math.random() < goalChance;

                      if (shotBeatsKeeper) {
                        // Shot beats the goalkeeper! Mark this shot so it is not re-checked on the next frame
                        s.lastMissedShotAt = sim.puck.shotAt;
                        s.diveUntil = now + 420;
                        s.pickupLockUntil = now + 360;
                        s.vy = (closestPuckY >= s.y ? 1 : -1) * (195 + gkStats.diving);
                      } else if (
                        !isCloseRangeShot &&
                        effectivePuckDist <= saveReach * 0.72 &&
                        puckSpd < 640 &&
                        Math.random() < 0.48
                      ) {
                        // CLEAN GLOVE CATCH (mostly on weaker / long-range shots)
                        const gkCatchStat =
                          sim.heroStats[s.data.id] ??
                          (sim.heroStats[s.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
                        gkCatchStat.saves += 1;
                        sim.puck.ownerId = s.id;
                        sim.puck.z = 0;
                        sim.puck.vz = 0;
                        sim.puck.shotWasCutback = false;
                        sim.puck.lastTouchTeam = s.team;
                        sim.puck.lastTouchName = s.data.name;
                        s.gkHoldSince = now;
                        soundEngine.playPass();
                        spawnParticles(s.x, s.y, '#38BDF8', 16, 145);
                        sim.activeVfx.push({
                          kind: 'ring',
                          x: s.x,
                          y: s.y,
                          color: '#38BDF8',
                          radius: 82,
                          createdAt: now,
                          expiresAt: now + 380,
                        });
                        spawnCallout(s.x, s.y, '¡ATRAPADA!', '#7DD3FC', '#07101F', 0.96);
                        if (s.team === 'player') {
                          sim.controlledId = s.id;
                          sim.mouseAiming = false;
                        }
                      } else {
                        // EXPLOSIVE GOALKEEPER REJECTION / PARRY (always clears cleanly outward!)
                        const gkParryStat =
                          sim.heroStats[s.data.id] ??
                          (sim.heroStats[s.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
                        gkParryStat.saves += 1;
                        s.diveUntil = now + 380;
                        s.pickupLockUntil = now + 240;
                        const deflectY =
                          closestPuckY === s.y
                            ? Math.random() < 0.5
                              ? 1
                              : -1
                            : closestPuckY > s.y
                              ? 1
                              : -1;
                        const deflectForward = 0.72 + Math.random() * 0.28;
                        const deflectLateral = 0.55 + Math.random() * 0.45;
                        const deflectSpd = Math.max(460, puckSpd * 0.72);
                        const dLen = Math.hypot(inwardDir * deflectForward, deflectY * deflectLateral) || 1;
                        sim.puck.x = s.x + inwardDir * 28;
                        sim.puck.vx = ((inwardDir * deflectForward) / dLen) * deflectSpd;
                        sim.puck.vy = ((deflectY * deflectLateral) / dLen) * deflectSpd;
                        sim.puck.vz = 65;
                        sim.puck.shotWasCutback = false;
                        sim.puck.lastTouchTeam = s.team;
                        sim.puck.lastTouchName = s.data.name;
                        s.vx = inwardDir * 85;
                        s.vy = deflectY * (240 + gkStats.diving * 1.4);
                        sim.camShake = Math.max(sim.camShake, 4.2);
                        sim.lastExciteAt = now;
                        soundEngine.playBoardHit();
                        spawnParticles(s.x, s.y, '#FBBF24', 24, 250);
                        sim.activeVfx.push({
                          kind: 'ring',
                          x: s.x,
                          y: s.y,
                          color: '#FACC15',
                          radius: 120,
                          createdAt: now,
                          expiresAt: now + 420,
                        });
                        spawnCallout(s.x, s.y, '¡PARADÓN!', '#FDE047', '#07101F', 1.1);
                      }
                    }
                  } else {
                    // 2) Smart Sweeper & Tight Crease Protection (allows close-range shots, blocks walking into net!)
                    const opponents = sim.skaters.filter(
                      (op) => op.team !== s.team && now >= op.penalizedUntil,
                    );
                    const nearestOpp = [...opponents].sort(
                      (a, b) =>
                        Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                        Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
                    )[0];

                    const loosePuckRelX = (sim.puck.x - ownGoalX) * inwardDir;
                    const looseInBox =
                      !sim.puck.ownerId &&
                      loosePuckRelX >= 0 &&
                      loosePuckRelX <= GK_BOX_W - GK_BOX_PAD &&
                      Math.abs(sim.puck.y - WORLD_H / 2) <= GK_BOX_HALF_H - GK_BOX_PAD;

                    const gkTimeToPuck = distToPuck / Math.max(150, maxSpeed * 1.25);
                    const oppTimeToPuck = nearestOpp
                      ? Math.hypot(sim.puck.x - nearestOpp.x, sim.puck.y - nearestOpp.y) /
                        (175 + nearestOpp.data.stats.speed * 2.0)
                      : 99;

                    // Only charge & smother if attacker tries to dribble RIGHT into the goalmouth crease (<135px)!
                    const enemyCarrierNearCrease =
                      puckOwner != null &&
                      puckOwner.team !== s.team &&
                      (puckDistToGoal < 135 ||
                        ((puckOwner.x - ownGoalX) * inwardDir < 120 &&
                          Math.abs(puckOwner.y - WORLD_H / 2) < GOAL_HALF_H + 28));

                    const enemyCarrierThreat =
                      puckOwner != null &&
                      puckOwner.team !== s.team &&
                      puckDistToGoal < 480;

                    if (looseInBox && gkTimeToPuck < oppTimeToPuck * 1.02) {
                      // SMART RUSH OUT: Grab loose puck inside the box!
                      moveX = sim.puck.x - s.x;
                      moveY = sim.puck.y - s.y;
                      wantSprint = true;
                      maxSpeed *= 1.14;
                    } else if (enemyCarrierNearCrease && puckOwner) {
                      // CREASE TAKEAWAY: Stop attackers from carrying the puck into the net!
                      moveX = sim.puck.x - s.x;
                      moveY = sim.puck.y - s.y;
                      wantSprint = true;
                      maxSpeed *= 1.2;

                      const distToCarrier = Math.hypot(puckOwner.x - s.x, puckOwner.y - s.y);
                      if (
                        (distToPuck < 62 || distToCarrier < 60) &&
                        now >= s.pickupLockUntil
                      ) {
                        // CREASE SMOTHER & KNOCKBACK!
                        sim.puck.ownerId = s.id;
                        sim.puck.z = 0;
                        sim.puck.vz = 0;
                        sim.puck.shotWasCutback = false;
                        sim.puck.lastTouchTeam = s.team;
                        sim.puck.lastTouchName = s.data.name;
                        s.gkHoldSince = now;
                        puckOwner.vx = inwardDir * 270;
                        puckOwner.vy = (puckOwner.y >= s.y ? 1 : -1) * 135;
                        puckOwner.pickupLockUntil = now + 720;
                        puckOwner.stunUntil = now + 240;
                        soundEngine.playBoardHit();
                        spawnParticles(s.x, s.y, '#38BDF8', 20, 195);
                        spawnParticles(s.x, s.y, '#FBBF24', 10, 150);
                        if (s.team === 'player') {
                          sim.controlledId = s.id;
                          sim.mouseAiming = false;
                        }
                      }
                    } else if (enemyCarrierThreat && puckOwner) {
                      // SMART ANGLE-CUT: Follow winger toward near post (opens cutback lane if they pass across!)
                      const advance = Math.min(72, Math.max(32, puckDistToGoal * 0.2));
                      const targetX = ownGoalX + inwardDir * advance;
                      const targetY = Math.max(
                        WORLD_H / 2 - GOAL_HALF_H + 10,
                        Math.min(
                          WORLD_H / 2 + GOAL_HALF_H - 10,
                          WORLD_H / 2 + (puckOwner.y - WORLD_H / 2) * 0.64,
                        ),
                      );
                      moveX = targetX - s.x;
                      moveY = targetY - s.y;
                      wantSprint = true;
                    } else {
                      // STAY DISCIPLINED ON CREASE ARC
                      const depthOut = 30 + Math.min(32, (puckDistToGoal / 680) * 32);
                      const guardX = ownGoalX + inwardDir * depthOut;
                      const guardY = Math.max(
                        WORLD_H / 2 - GOAL_HALF_H + 12,
                        Math.min(
                          WORLD_H / 2 + GOAL_HALF_H - 12,
                          WORLD_H / 2 + (sim.puck.y - WORLD_H / 2) * 0.46,
                        ),
                      );
                      moveX = guardX - s.x;
                      moveY = guardY - s.y;
                    }
                  }
                }
              } else if (sim.puck.ownerId === s.id && !isOnline) {
                // AI Outfield Skater with puck: drive to opponent goal, use ability or shoot!
                const distToGoal = Math.hypot(oppGoalX - s.x, WORLD_H / 2 - s.y);
                moveX = oppGoalX - s.x;
                moveY = WORLD_H / 2 + Math.sin(now / 700 + s.slotIdx) * 90 - s.y;
                wantSprint = distToGoal > 240;

                if (s.data.ability && s.abilityCharge >= 100 && Math.random() < 0.038 * aiSkill) {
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
              } else {
                // ==================== DYNAMIC POSITION-AWARE TEAMMATE & OUTFIELD AI ====================
                const attackDir = oppGoalX > WORLD_W / 2 ? 1 : -1;
                const distToPuck = Math.hypot(sim.puck.x - s.x, sim.puck.y - s.y);
                const opponents = sim.skaters.filter(
                  (op) => op.team !== s.team && !op.data.isGoalkeeper && now >= op.penalizedUntil,
                );

                // Exclude the human-controlled skater (and Guest's controlled skater in Online!) when picking autonomous chasers
                const aiOutfieldMates = outfieldTeammates.filter(
                  (m) =>
                    !(isOwnPlayerTeam && m.id === sim.controlledId) &&
                    !(isOnline && !isOwnPlayerTeam && m.id === sim.remoteControlledId),
                );
                const sortedByPuckDist = [...aiOutfieldMates].sort(
                  (a, b) =>
                    Math.hypot(a.x - sim.puck.x, a.y - sim.puck.y) -
                    Math.hypot(b.x - sim.puck.x, b.y - sim.puck.y),
                );
                const closestAiMate = sortedByPuckDist[0];
                const secondClosestAiMate = sortedByPuckDist[1];

                // Check if a teammate pass is travelling toward this skater so they run to meet it!
                const isIncomingTeamPass =
                  !sim.puck.ownerId &&
                  sim.puck.passFromTeam === s.team &&
                  now - sim.puck.passFromTime < 1450 &&
                  now >= s.pickupLockUntil;
                const puckSpdNow = Math.hypot(sim.puck.vx, sim.puck.vy);
                let alignedWithPass = false;
                if (isIncomingTeamPass && puckSpdNow > 70) {
                  const toMateX = s.x - sim.puck.x;
                  const toMateY = s.y - sim.puck.y;
                  const toMateDist = Math.hypot(toMateX, toMateY) || 1;
                  const dot = (toMateX * sim.puck.vx + toMateY * sim.puck.vy) / (toMateDist * puckSpdNow);
                  alignedWithPass = dot > 0.45 && toMateDist < 520;
                }

                // 1) IMMEDIATE PUCK PURSUIT: Always sprint after loose / nearby pucks & incoming passes!
                const shouldChaseLoosePuck =
                  !sim.puck.ownerId &&
                  now >= s.pickupLockUntil &&
                  (closestAiMate?.id === s.id ||
                    distToPuck < 260 ||
                    (alignedWithPass && (closestAiMate?.id === s.id || secondClosestAiMate?.id === s.id)));

                const shouldPressEnemyCarrier =
                  !teamHasPuck &&
                  puckOwner != null &&
                  puckOwner.team !== s.team &&
                  ((closestAiMate?.id === s.id && (s.team === 'ai' || distToPuck < 360)) ||
                    (secondClosestAiMate?.id === s.id && distToPuck < 210) ||
                    distToPuck < 165);

                if (shouldChaseLoosePuck || shouldPressEnemyCarrier) {
                  // Predict puck trajectory slightly on loose pucks for crisp interceptions
                  const leadT = !sim.puck.ownerId ? Math.min(0.22, distToPuck / 950) : 0.08;
                  const chaseX = Math.max(
                    FIELD_LEFT + 32,
                    Math.min(FIELD_RIGHT - 32, sim.puck.x + sim.puck.vx * leadT),
                  );
                  const chaseY = Math.max(
                    FIELD_TOP + 32,
                    Math.min(FIELD_BOTTOM - 32, sim.puck.y + sim.puck.vy * leadT),
                  );
                  moveX = chaseX - s.x;
                  moveY = chaseY - s.y;
                  wantSprint =
                    shouldChaseLoosePuck ||
                    (s.team === 'player' && distToPuck > 55 && s.stamina > 18) ||
                    (s.team === 'ai' && aiSkill > 0.58);

                  // AI defensive/disruptive ability use when closing in on puck! (Offline AI only — never fire for Online Guest)
                  if (
                    !isOnline &&
                    s.team === 'ai' &&
                    s.data.ability &&
                    s.abilityCharge >= 100 &&
                    distToPuck < 260 &&
                    Math.random() < 0.024 * aiSkill
                  ) {
                    triggerUniqueAbility(s);
                  }

                  // AI occasional slide tackle on carrier (Offline AI only — never auto-tackle/foul for Online Guest)
                  if (
                    !isOnline &&
                    s.team === 'ai' &&
                    sim.puck.ownerId &&
                    distToPuck < 110 &&
                    Math.random() < 0.012 * aiSkill
                  ) {
                    triggerSlideTackle(s, sim.puck.x - s.x, sim.puck.y - s.y);
                  }
                } else {
                  // 2) TACTICAL DEPTH CLASSIFICATION (combines player's Lineup homeX + Character Role)
                  const roleDepthBias = (role: AnimalPlayer['role']) => {
                    if (role === 'Defensa') return -270;
                    if (role === 'Centro') return 0;
                    if (role === 'Extremo') return 140;
                    if (role === 'Delantero') return 250;
                    return 0;
                  };
                  const depthScore = (m: SkaterEntity) =>
                    (m.homeX - ownGoalX) * attackDir + roleDepthBias(m.data.role);

                  const rankedTeam = [...outfieldTeammates].sort(
                    (a, b) => depthScore(a) - depthScore(b),
                  );
                  const myRank = Math.max(0, rankedTeam.findIndex((m) => m.id === s.id));
                  const hasExplicitDef = outfieldTeammates.some((m) => m.data.role === 'Defensa');
                  const isDefenderRole =
                    s.data.role === 'Defensa' || (!hasExplicitDef && myRank === 0);

                  let targetX = s.homeX;
                  let targetY = s.homeY;
                  let allowDefOverlap = false;

                  if (teamHasPuck && puckOwner && puckOwner.id !== s.id) {
                    // ==================== OFF-BALL ATTACKING RUNS, WING OVERLAPS, CUTBACKS & SWAPS ====================
                    const otherMates = rankedTeam.filter((m) => m.id !== puckOwner.id);
                    const myOtherIdx = Math.max(0, otherMates.findIndex((m) => m.id === s.id));
                    const carrierProg = (puckOwner.x - ownGoalX) * attackDir; // ~0 own goal .. ~1630 opp goal
                    const carrierDistToOppGoal = Math.abs(oppGoalX - puckOwner.x);
                    const carrierOnTopWing = puckOwner.y < WORLD_H / 2 - 110;
                    const carrierOnBotWing = puckOwner.y > WORLD_H / 2 + 110;
                    const carrierOnWing = carrierOnTopWing || carrierOnBotWing;
                    const carrierDeepInAttack = carrierDistToOppGoal < 640;

                    const carrierRank = rankedTeam.findIndex((m) => m.id === puckOwner.id);
                    const carrierIsForwardOrWinger =
                      puckOwner.data.role === 'Delantero' ||
                      puckOwner.data.role === 'Extremo' ||
                      carrierRank >= Math.max(1, rankedTeam.length - 2);
                    const carrierIsDefender =
                      puckOwner.data.role === 'Defensa' || (!hasExplicitDef && carrierRank === 0);

                    // Positional Rotation Triggers:
                    // A) Forward dropped deep (< midfield) -> Defender/deepest steps up into midfield/flank space!
                    const forwardDroppedDeep = carrierIsForwardOrWinger && carrierProg < 790;
                    // B) Defender surged past midfield -> Deepest remaining mate drops into defensive cover!
                    const defenderPushedHigh = carrierIsDefender && carrierProg > 840;

                    if (carrierOnWing && carrierDeepInAttack) {
                      // -------- WING CROSS & CUTBACK BOX FORMATION ("centro atrás" + 2º palo + cierre atrás) --------
                      const boxScorers = [...otherMates].sort((a, b) => depthScore(b) - depthScore(a));
                      const cutbackStriker = boxScorers[0];
                      const farPostRunner = boxScorers[1];

                      if (cutbackStriker?.id === s.id) {
                        // Prime cutback sweet spot in the penalty area!
                        targetX = oppGoalX - attackDir * 212;
                        targetY = WORLD_H / 2 + (carrierOnTopWing ? 36 : -36);
                      } else if (farPostRunner?.id === s.id) {
                        // Far-post attacking run ready for across-the-box pass!
                        targetX = oppGoalX - attackDir * 150;
                        targetY = WORLD_H / 2 + (carrierOnTopWing ? 148 : -148);
                      } else {
                        // Defensive balance / edge-of-box recycle option (never crowds the 6-yard box!)
                        targetX = oppGoalX - attackDir * 475;
                        targetY = WORLD_H / 2 + (puckOwner.y - WORLD_H / 2) * 0.34;
                      }
                    } else if (defenderPushedHigh && myOtherIdx === 0) {
                      // -------- POSITIONAL SWAP: Cover behind the attacking defender! --------
                      targetX = ownGoalX + attackDir * Math.max(360, Math.min(620, carrierProg - 380));
                      targetY = WORLD_H / 2 + (puckOwner.y - WORLD_H / 2) * 0.25;
                    } else if (forwardDroppedDeep && myOtherIdx === 0) {
                      // -------- POSITIONAL SWAP: Forward dropped deep -> Defender steps up & gets open! --------
                      allowDefOverlap = true;
                      const openFlankSign = puckOwner.y < WORLD_H / 2 ? 1 : -1;
                      const overlapProg = Math.max(680, Math.min(1220, carrierProg + 310));
                      targetX = ownGoalX + attackDir * overlapProg;
                      targetY = WORLD_H / 2 + openFlankSign * 245;
                    } else {
                      // -------- DYNAMIC 3-LANE ATTACK: WIDE WING RUNNER + DIAGONAL DESMARQUE + SUPPORT PIVOT --------
                      // Pick which off-ball teammate runs the wide touchline (prefer Extremo, else most flank-oriented)
                      const wingCandidates = otherMates.filter(
                        (m) => !(m.data.role === 'Defensa' && !forwardDroppedDeep),
                      );
                      const wingRunner =
                        wingCandidates.find((m) => m.data.role === 'Extremo') ??
                        wingCandidates[wingCandidates.length - 1] ??
                        otherMates[otherMates.length - 1];

                      const remainingAfterWing = otherMates.filter((m) => m.id !== wingRunner?.id);
                      const strikerRunner =
                        remainingAfterWing.find((m) => m.data.role === 'Delantero') ??
                        remainingAfterWing[remainingAfterWing.length - 1];

                      // Decide open flank: count defenders on top vs bottom half so winger runs into FREE space!
                      const topOppCount = opponents.filter((op) => op.y < WORLD_H / 2).length;
                      const botOppCount = opponents.length - topOppCount;
                      const preferredWingSign =
                        Math.abs(puckOwner.y - WORLD_H / 2) > 95
                          ? puckOwner.y < WORLD_H / 2
                            ? 1
                            : -1
                          : topOppCount <= botOppCount
                            ? -1
                            : 1;

                      const weave = Math.sin(now / 950 + s.slotIdx * 1.9) * 38;

                      if (wingRunner?.id === s.id) {
                        // WIDE WING RUN ("se vayan por la banda para darle pases")
                        const desiredX = puckOwner.x + attackDir * (carrierProg < 650 ? 340 : 270);
                        const capX = oppGoalX - attackDir * 145;
                        targetX =
                          attackDir > 0 ? Math.min(capX, desiredX) : Math.max(capX, desiredX);
                        targetY =
                          preferredWingSign < 0
                            ? FIELD_TOP + 68 + Math.abs(weave) * 0.5
                            : FIELD_BOTTOM - 68 - Math.abs(weave) * 0.5;
                      } else if (strikerRunner?.id === s.id) {
                        // DIAGONAL DESMARQUE RUN (stretches defense & opens space behind!)
                        const desiredX = puckOwner.x + attackDir * (carrierProg < 650 ? 390 : 310);
                        const capX = oppGoalX - attackDir * 155;
                        targetX =
                          attackDir > 0 ? Math.min(capX, desiredX) : Math.max(capX, desiredX);
                        // Opposite channel from the wide winger so both flanks stay dangerous!
                        targetY = WORLD_H / 2 - preferredWingSign * 145 + weave;
                      } else if (isDefenderRole) {
                        // DISCIPLINED DEFENDER SUPPORT: moves up dynamically to offer a safe passing triangle,
                        // NEVER wanders into the opponent's penalty box!
                        const desiredProg = Math.max(
                          340,
                          Math.min(960, carrierProg - 180 + (carrierProg < 520 ? 290 : 0)),
                        );
                        targetX = ownGoalX + attackDir * desiredProg;
                        const oppSideFromCarrier = puckOwner.y < WORLD_H / 2 ? 1 : -1;
                        targetY = WORLD_H / 2 + oppSideFromCarrier * 165 + weave * 0.4;
                      } else {
                        // DYNAMIC MIDFIELDER / SUPPORT TRIANGLE
                        const desiredX = puckOwner.x + attackDir * 145;
                        const capX = oppGoalX - attackDir * 250;
                        targetX =
                          attackDir > 0 ? Math.min(capX, desiredX) : Math.max(capX, desiredX);
                        targetY =
                          WORLD_H / 2 +
                          (puckOwner.y < WORLD_H / 2 ? 125 : -125) +
                          weave * 0.6;
                      }
                    }

                    // -------- ACTIVE DESMARQUE STEERING: PEEL AWAY FROM MARKERS & OPEN PASS LANES --------
                    for (const opp of opponents) {
                      const dOppX = targetX - opp.x;
                      const dOppY = targetY - opp.y;
                      const dOpp = Math.hypot(dOppX, dOppY);
                      if (dOpp < 195 && dOpp > 1) {
                        const push = ((195 - dOpp) / 195) * 95;
                        targetX += (dOppX / dOpp) * push * 0.45;
                        targetY += (dOppY / dOpp) * push * 0.95;
                      }

                      // Check if opponent sits on the pass line between puckOwner and target -> shift laterally!
                      const ldx = targetX - puckOwner.x;
                      const ldy = targetY - puckOwner.y;
                      const lSq = ldx * ldx + ldy * ldy;
                      if (lSq > 4000) {
                        const tProj = Math.max(
                          0.12,
                          Math.min(0.92, ((opp.x - puckOwner.x) * ldx + (opp.y - puckOwner.y) * ldy) / lSq),
                        );
                        const projX = puckOwner.x + ldx * tProj;
                        const projY = puckOwner.y + ldy * tProj;
                        const perpDist = Math.hypot(opp.x - projX, opp.y - projY);
                        if (perpDist < 72) {
                          const escapeDir = targetY >= opp.y ? 1 : -1;
                          targetY += escapeDir * (78 - perpDist);
                        }
                      }
                    }

                    // Anti-clumping separation from other teammates
                    for (const mate of outfieldTeammates) {
                      if (mate.id === s.id) continue;
                      const mdx = targetX - mate.x;
                      const mdy = targetY - mate.y;
                      const md = Math.hypot(mdx, mdy);
                      if (md < 145 && md > 1) {
                        const sep = ((145 - md) / 145) * 75;
                        targetX += (mdx / md) * sep;
                        targetY += (mdy / md) * sep;
                      }
                    }

                    // Enforce strict positional discipline for Defensa (never camped high up in enemy box!)
                    if (isDefenderRole && !allowDefOverlap) {
                      const defCeilingX = oppGoalX - attackDir * 520;
                      targetX =
                        attackDir > 0
                          ? Math.min(defCeilingX, targetX)
                          : Math.max(defCeilingX, targetX);
                    }
                  } else {
                    // ==================== SMART DEFENSIVE SHAPE & COUNTER-ATTACK POISE ====================
                    const puckProgFromOwn = (sim.puck.x - ownGoalX) * attackDir;
                    if (isDefenderRole) {
                      // Stay between puck and own goal, tracking the deepest opponent threat!
                      const defDepth = Math.max(210, Math.min(540, puckProgFromOwn * 0.44));
                      targetX = ownGoalX + attackDir * defDepth;
                      const dangerOpp = [...opponents].sort(
                        (a, b) =>
                          (a.x - ownGoalX) * attackDir - (b.x - ownGoalX) * attackDir,
                      )[0];
                      targetY = dangerOpp
                        ? WORLD_H / 2 + (dangerOpp.y - WORLD_H / 2) * 0.55 + (sim.puck.y - WORLD_H / 2) * 0.22
                        : WORLD_H / 2 + (sim.puck.y - WORLD_H / 2) * 0.52;
                    } else if (s.data.role === 'Centro' || myRank === 1) {
                      // Midfield shield: cuts central passing lanes
                      const midDepth = Math.max(360, Math.min(820, puckProgFromOwn * 0.62));
                      targetX = ownGoalX + attackDir * midDepth;
                      targetY = WORLD_H / 2 + (sim.puck.y - WORLD_H / 2) * 0.48;
                    } else {
                      // Attackers drop moderately to help, while staying ready on the flank to counter-attack!
                      const counterDepth = Math.max(540, Math.min(1060, puckProgFromOwn * 0.72 + 120));
                      targetX = ownGoalX + attackDir * counterDepth;
                      const flankBias = s.homeY < WORLD_H / 2 ? -180 : 180;
                      targetY = WORLD_H / 2 + flankBias * 0.65 + (sim.puck.y - WORLD_H / 2) * 0.26;
                    }
                  }

                  // Keep all tactical targets cleanly inside the rink boundaries
                  targetX = Math.max(FIELD_LEFT + 58, Math.min(FIELD_RIGHT - 58, targetX));
                  targetY = Math.max(FIELD_TOP + 48, Math.min(FIELD_BOTTOM - 48, targetY));

                  moveX = targetX - s.x;
                  moveY = targetY - s.y;
                  const distToTarget = Math.hypot(moveX, moveY);
                  wantSprint =
                    (teamHasPuck && distToTarget > 88 && s.stamina > 22) ||
                    (!teamHasPuck && distToTarget > 135 && s.stamina > 28);
                }
              }

              // Scale AI speed slightly by difficulty tier on rival team (ONLY offline vs AI — Online 1v1 is 100% fair!)
              // In Tutorial mode, rivals skate gently so brand-new players can practice every mechanic comfortably!
              if (!isOnline && s.team === 'ai') {
                if (isTutorial) {
                  maxSpeed *= s.data.isGoalkeeper ? 0.58 : 0.54;
                } else {
                  maxSpeed *= s.data.isGoalkeeper
                    ? 0.94 + aiSkill * 0.1
                    : 0.8 + aiSkill * 0.24;
                }
              }
            }

            // Apply sprint stamina (SPRINT INFINITO card keeps stamina locked at 100%!)
            if (hasInfSprint) {
              s.stamina = 100;
              if (Math.hypot(moveX, moveY) > 0.1) {
                maxSpeed *= 1.34;
              }
            } else if (wantSprint && s.stamina > 8 && Math.hypot(moveX, moveY) > 0.1) {
              maxSpeed *= 1.34;
              s.stamina = Math.max(0, s.stamina - dt * 34);
            } else {
              s.stamina = Math.min(100, s.stamina + dt * 19);
            }

            // Ice physics acceleration & glide friction
            if (sim.setPieceLock && sim.setPieceLock.takerId === s.id) {
              // Strictly immobile during set-piece!
              s.vx = 0;
              s.vy = 0;
              s.x = sim.setPieceLock.spotX;
              s.y = sim.setPieceLock.spotY;
            } else if (isTackling || isDiving) {
              s.vx *= Math.pow(0.22, dt);
              s.vy *= Math.pow(0.22, dt);
            } else if (isStunned) {
              s.vx *= Math.pow(0.08, dt);
              s.vy *= Math.pow(0.08, dt);
            } else {
              const isHumanCtrl =
                (s.id === sim.controlledId || (isOnlineHost && s.id === sim.remoteControlledId)) &&
                (!s.data.isGoalkeeper || sim.puck.ownerId === s.id);
              const mag = Math.hypot(moveX, moveY);
              const minThreshold = isHumanCtrl ? 0.08 : 5;
              if (mag > minThreshold) {
                const norm = isHumanCtrl
                  ? Math.min(1, mag > 1 ? 1 : mag)
                  : Math.min(1, mag / 28);
                const dirX = moveX / mag;
                const dirY = moveY / mag;
                const accel = s.data.isGoalkeeper
                  ? 1480 + baseSpeedStat * 9.5
                  : 760 + s.data.stats.speed * 5.2;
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

            const prevX = s.x;
            const prevY = s.y;
            s.x += s.vx * dt;
            s.y += s.vy * dt;

            // Realistic skate-blade ice grooves when sprinting hard, cutting sharply, or slide-tackling!
            if (perfTierRef.current < 2) {
              const stepDist = Math.hypot(s.x - prevX, s.y - prevY);
              if ((isTackling && stepDist > 2.2) || (wantSprint && stepDist > 3.6 && Math.random() < 0.28)) {
                sim.skateMarks.push({
                  x1: prevX,
                  y1: prevY + 18,
                  x2: s.x,
                  y2: s.y + 18,
                  createdAt: now,
                  alpha: isTackling ? 0.44 : 0.24,
                  width: isTackling ? 3.2 : 1.7,
                });
                if (sim.skateMarks.length > 72) sim.skateMarks.shift();
              }
            }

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

            // PHYSICAL GOAL-CAGE BARRIER: No skater can skate inside either goal net!
            const goalPadY = GOAL_HALF_H + (s.data.isGoalkeeper ? 8 : 20);
            const inGoalCageY = Math.abs(s.y - WORLD_H / 2) < goalPadY;
            const leftBarrierX = GOAL_LINE_LEFT + (s.data.isGoalkeeper ? 14 : 28);
            const rightBarrierX = GOAL_LINE_RIGHT - (s.data.isGoalkeeper ? 14 : 28);
            if (inGoalCageY) {
              if (s.x < leftBarrierX) {
                s.x = leftBarrierX;
                if (s.vx < 0) s.vx = Math.abs(s.vx) * 0.25;
              }
              if (s.x > rightBarrierX) {
                s.x = rightBarrierX;
                if (s.vx > 0) s.vx = -Math.abs(s.vx) * 0.25;
              }
            }

            // HARD GOALKEEPER AREA LOCK: Neither human input, AI, sprint, tackle, nor knockback can exit the box!
            if (s.data.isGoalkeeper) {
              clampGoalkeeperToArea(s, sim.playerSide);
            }

            // Keep opposing non-GK skaters spaced cleanly away from an active set-piece spot!
            if (sim.setPieceLock && s.team !== sim.setPieceLock.team && !s.data.isGoalkeeper) {
              const dSp = Math.hypot(s.x - sim.setPieceLock.spotX, s.y - sim.setPieceLock.spotY);
              if (dSp < 152 && dSp > 0.1) {
                const ang = Math.atan2(s.y - sim.setPieceLock.spotY, s.x - sim.setPieceLock.spotX);
                s.x = Math.max(
                  ICE_LEFT + 26,
                  Math.min(ICE_RIGHT - 26, sim.setPieceLock.spotX + Math.cos(ang) * 155),
                );
                s.y = Math.max(
                  ICE_TOP + 26,
                  Math.min(ICE_BOTTOM - 26, sim.setPieceLock.spotY + Math.sin(ang) * 155),
                );
                s.vx = 0;
                s.vy = 0;
              }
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
                  now < a.abilityUntil && a.data.ability?.effectType === 'ghost_dribble';
                const bGhost =
                  now < b.abilityUntil && b.data.ability?.effectType === 'ghost_dribble';
                if (aGhost || bGhost) continue;

                const aStr = a.data.stats.strength + (now < a.shieldUntil ? 45 : 0);
                const bStr = b.data.stats.strength + (now < b.shieldUntil ? 45 : 0);
                const totalStr = aStr + bStr;
                const pushA = bStr / totalStr;
                const pushB = aStr / totalStr;

                if (!(sim.setPieceLock && sim.setPieceLock.takerId === a.id)) {
                  a.x -= nx * overlap * pushA;
                  a.y -= ny * overlap * pushA;
                }
                if (!(sim.setPieceLock && sim.setPieceLock.takerId === b.id)) {
                  b.x += nx * overlap * pushB;
                  b.y += ny * overlap * pushB;
                }

                // Body-check / Slide Tackle resolution between opposing teams (blocked during active set-piece!)
                if (a.team !== b.team && !sim.setPieceLock) {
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
                    } else {
                      const tStat =
                        sim.heroStats[tackler.data.id] ??
                        (sim.heroStats[tackler.data.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
                      tStat.tackles += 1;
                      sim.camShake = Math.max(sim.camShake, 3.2);
                      sim.activeVfx.push({
                        kind: 'ring',
                        x: victim.x,
                        y: victim.y,
                        color: '#38BDF8',
                        radius: 85,
                        createdAt: now,
                        expiresAt: now + 340,
                      });
                      spawnCallout(victim.x, victim.y, '¡PLACAJE!', '#7DD3FC', '#07101F', 0.95);
                      if (tackler.team === 'player') {
                        sim.cleanTackles += 1;
                      }
                      if (tackler.team === 'player' || isOnline) {
                        tackler.abilityCharge = Math.min(100, tackler.abilityCharge + 14);
                      }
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

          // Re-enforce Goalkeeper Area Lock after physical collisions so nobody can shove a GK outside the box!
          for (const s of sim.skaters) {
            if (s.data.isGoalkeeper) {
              clampGoalkeeperToArea(s, sim.playerSide);
            }
          }

          // 4. Puck Physics (with 3D elevation Z arc, board rebounds, goalie blocks & GOAL detection)
          const puck = sim.puck;
          if (puck.ownerId) {
            const owner = sim.skaters.find((s) => s.id === puck.ownerId);
            if (!owner || now < owner.penalizedUntil) {
              puck.ownerId = null;
            } else {
              // Puck sits neatly on the skater's hockey blade (clamped outside goal line so you must shoot to score!)
              let nextPuckX = owner.x + owner.facing * 24;
              const nextPuckY = owner.y + 12;
              if (Math.abs(nextPuckY - WORLD_H / 2) < GOAL_HALF_H + 14) {
                nextPuckX = Math.max(
                  GOAL_LINE_LEFT + 8,
                  Math.min(GOAL_LINE_RIGHT - 8, nextPuckX),
                );
              }
              puck.x = nextPuckX;
              puck.y = nextPuckY;
              puck.z = 0;
              puck.vx = owner.vx;
              puck.vy = owner.vy;
              puck.vz = 0;
            }
          } else {
            // Realistic FIFA finesse curve (Magnus bend perpendicular to velocity)
            if (Math.abs(puck.spin) > 0.015) {
              const spdNow = Math.hypot(puck.vx, puck.vy);
              if (spdNow > 150) {
                const perpX = -puck.vy / spdNow;
                const perpY = puck.vx / spdNow;
                const curveAccel = puck.spin * spdNow * 0.42;
                puck.vx += perpX * curveAccel * dt;
                puck.vy += perpY * curveAccel * dt;
                puck.spin *= Math.pow(0.45, dt);
              } else {
                puck.spin = 0;
              }
            }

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
                color: puck.timedPerfect ? '#34D399' : puck.z > 8 ? '#FBBF24' : '#38BDF8',
              });
              if (puck.trail.length > 12) puck.trail.shift();
            } else if (puck.trail.length > 0) {
              puck.trail.shift();
            }

            // Goal check! (Left goal mouth vs Right goal mouth — unbounded beyond goal line so high-speed shots NEVER tunnel through net!)
            const inGoalMouthY =
              puck.y > WORLD_H / 2 - GOAL_HALF_H + 6 &&
              puck.y < WORLD_H / 2 + GOAL_HALF_H - 6 &&
              puck.z < 52;

            const scoredInLeft = inGoalMouthY && puck.x < GOAL_LINE_LEFT;
            const scoredInRight = inGoalMouthY && puck.x > GOAL_LINE_RIGHT;

            if (scoredInLeft) {
              puck.x = Math.max(GOAL_LINE_LEFT - GOAL_DEPTH + 6, puck.x);
            } else if (scoredInRight) {
              puck.x = Math.min(GOAL_LINE_RIGHT + GOAL_DEPTH - 6, puck.x);
            }

            if (!sim.goalPendingReset && (scoredInLeft || scoredInRight)) {
              sim.goalPendingReset = true;
              puck.vx *= 0.22;
              puck.vy *= 0.22;
              const scoringTeam: 'player' | 'ai' = scoredInLeft
                ? sim.playerSide === 'left'
                  ? 'ai'
                  : 'player'
                : sim.playerSide === 'right'
                  ? 'ai'
                  : 'player';

              const isLast30Double = !isTraining && sim.half === 2 && sim.clockSec <= 30;
              const hasDoubleCard =
                !isTraining &&
                sim.activeModifiers.some(
                  (m) => m.cardId === 'gol_doble_carta' && m.team === scoringTeam && now < m.expiresAt,
                );
              const pointsAwarded =
                isLast30Double && hasDoubleCard ? 3 : isLast30Double || hasDoubleCard ? 2 : 1;

              if (scoringTeam === 'player') {
                sim.playerGoals += pointsAwarded;
                notifyTutorialAction('goal');
              } else {
                sim.aiGoals += pointsAwarded;
              }

              sim.penaltyMode = null;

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

              const scoringSquad = scoringTeam === 'player' ? playerTeam : aiTeam;
              const scorerChar =
                scoringSquad.find((c) => c.name === scorerName) ?? scoringSquad[scoringSquad.length - 1];
              if (scorerChar) {
                const gStat =
                  sim.heroStats[scorerChar.id] ??
                  (sim.heroStats[scorerChar.id] = { goals: 0, shots: 0, tackles: 0, abilities: 0, saves: 0 });
                gStat.goals += pointsAwarded;
              }

              sim.goalScorers.push({
                playerName: pointsAwarded > 1 ? `${scorerName} (x${pointsAwarded})` : scorerName,
                team: scoringTeam,
                clock: formatClock(sim.clockSec),
              });
              sim.goalBanner = { scorer: scorerName, team: scoringTeam, pointsAwarded };
              const reachedGoalLimit =
                !isTraining &&
                !isTutorial &&
                (sim.playerGoals >= FIRST_TO_GOALS || sim.aiGoals >= FIRST_TO_GOALS);
              sim.goalFreezeUntil = now + (reachedGoalLimit ? 1550 : 2200);
              puck.vx *= 0.15;
              puck.vy *= 0.15;
              puck.spin = 0;
              puck.timedPerfect = false;
              sim.setPieceLock = null;
              sim.goalRipple = {
                side: scoredInLeft ? 'left' : 'right',
                impactY: puck.y,
                startedAt: now,
              };
              sim.camShake = 10.5;
              sim.lastExciteAt = now;
              soundEngine.playGoalHorn();
              emitNetSfx('goal', puck.x, puck.y, '#FBBF24');
              spawnParticles(puck.x, puck.y, '#FBBF24', 32, 275);
              spawnParticles(puck.x, puck.y, '#38BDF8', 24, 235);
              spawnGoalCelebration(puck.x, puck.y, scoringTeam === localTeam);
              spawnCallout(
                puck.x + (scoredInLeft ? 60 : -60),
                puck.y - 20,
                pointsAwarded > 1 ? `¡GOL x${pointsAwarded}!` : '¡GOOOOL!',
                '#FDE047',
                '#07101F',
                1.35,
              );
            } else {
              // ==================== OUT-OF-BOUNDS LINES: SAQUE DE BANDA / CÓRNER / SAQUE DE PUERTA ====================
              const outTopOrBottom = puck.y < FIELD_TOP - 4 || puck.y > FIELD_BOTTOM + 4;
              const outLeftEndline = !inGoalMouthY && puck.x < FIELD_LEFT - 6;
              const outRightEndline = !inGoalMouthY && puck.x > FIELD_RIGHT + 6;

              const bounceOffBoards = isTraining || isTutorial;
              if (bounceOffBoards) {
                // In Training & Tutorial modes, puck bounces cleanly off boards so step-by-step practice never locks!
                if (puck.y < FIELD_TOP) {
                  puck.y = FIELD_TOP;
                  puck.vy = Math.abs(puck.vy) * 0.72;
                  soundEngine.playBoardHit();
                } else if (puck.y > FIELD_BOTTOM) {
                  puck.y = FIELD_BOTTOM;
                  puck.vy = -Math.abs(puck.vy) * 0.72;
                  soundEngine.playBoardHit();
                }
                if (outLeftEndline) {
                  puck.x = FIELD_LEFT;
                  puck.vx = Math.abs(puck.vx) * 0.72;
                  soundEngine.playBoardHit();
                } else if (outRightEndline) {
                  puck.x = FIELD_RIGHT;
                  puck.vx = -Math.abs(puck.vx) * 0.72;
                  soundEngine.playBoardHit();
                }
              }

              if (!bounceOffBoards && outTopOrBottom) {
                const takingTeam: 'player' | 'ai' =
                  puck.lastTouchTeam === 'player' ? 'ai' : 'player';
                triggerSetPiece('throw_in', takingTeam, puck.x, puck.y);
              } else if (!bounceOffBoards && outLeftEndline) {
                const defendingTeam: 'player' | 'ai' =
                  sim.playerSide === 'left' ? 'player' : 'ai';
                const attackingTeam: 'player' | 'ai' =
                  defendingTeam === 'player' ? 'ai' : 'player';
                if (puck.lastTouchTeam === defendingTeam) {
                  triggerSetPiece('corner', attackingTeam, FIELD_LEFT, puck.y);
                } else {
                  triggerSetPiece('goal_kick', defendingTeam, FIELD_LEFT, WORLD_H / 2);
                }
              } else if (!bounceOffBoards && outRightEndline) {
                const defendingTeam: 'player' | 'ai' =
                  sim.playerSide === 'right' ? 'player' : 'ai';
                const attackingTeam: 'player' | 'ai' =
                  defendingTeam === 'player' ? 'ai' : 'player';
                if (puck.lastTouchTeam === defendingTeam) {
                  triggerSetPiece('corner', attackingTeam, FIELD_RIGHT, puck.y);
                } else {
                  triggerSetPiece('goal_kick', defendingTeam, FIELD_RIGHT, WORLD_H / 2);
                }
              } else {
                // Bounce off goal posts / exterior of net
                const hitLeftPost =
                  puck.x < GOAL_LINE_LEFT &&
                  puck.x > GOAL_LINE_LEFT - GOAL_DEPTH - 8 &&
                  Math.abs(puck.y - WORLD_H / 2) < GOAL_HALF_H + 8 &&
                  !inGoalMouthY;
                const hitRightPost =
                  puck.x > GOAL_LINE_RIGHT &&
                  puck.x < GOAL_LINE_RIGHT + GOAL_DEPTH + 8 &&
                  Math.abs(puck.y - WORLD_H / 2) < GOAL_HALF_H + 8 &&
                  !inGoalMouthY;
                if (hitLeftPost || hitRightPost) {
                  puck.vy = -puck.vy * 0.78;
                  puck.vx = -puck.vx * 0.35;
                  puck.spin = 0;
                  sim.camShake = Math.max(sim.camShake, 6.4);
                  sim.lastExciteAt = now;
                  sim.screenFlash = { color: '#FDE047', alpha: 0.2, decay: 2.2 };
                  sim.activeVfx.push({
                    kind: 'ring',
                    x: puck.x,
                    y: puck.y,
                    color: '#FDE047',
                    radius: 105,
                    createdAt: now,
                    expiresAt: now + 380,
                  });
                  spawnCallout(puck.x, puck.y, '¡AL PALO!', '#FDE047', '#07101F', 1.06);
                  soundEngine.playPostClang();
                  soundEngine.playCrowdOoh();
                  spawnParticles(puck.x, puck.y, '#FDE047', 16, 200);
                }

                // Absolute safety clamp so the puck can never escape the rink arena under any circumstance
                if (puck.x < ICE_LEFT + 6) {
                  puck.x = ICE_LEFT + 6;
                  puck.vx = Math.abs(puck.vx) * 0.55;
                } else if (puck.x > ICE_RIGHT - 6) {
                  puck.x = ICE_RIGHT - 6;
                  puck.vx = -Math.abs(puck.vx) * 0.55;
                }
                if (puck.y < ICE_TOP + 6) {
                  puck.y = ICE_TOP + 6;
                  puck.vy = Math.abs(puck.vy) * 0.55;
                } else if (puck.y > ICE_BOTTOM - 6) {
                  puck.y = ICE_BOTTOM - 6;
                  puck.vy = -Math.abs(puck.vy) * 0.55;
                }

                // Skater puck pickup (if puck isn't flying too high above sticks!)
                if (puck.z < 24) {
                  const freePuckSpd = Math.hypot(puck.vx, puck.vy);
                  for (const s of sim.skaters) {
                    if (
                      now < s.pickupLockUntil ||
                      now < s.stunUntil ||
                      now < s.penalizedUntil ||
                      now < s.diveUntil
                    ) {
                      continue;
                    }
                    // Fast shots on Goalkeepers are resolved by stat-driven Diving/Reflexes Save logic above!
                    if (s.data.isGoalkeeper && freePuckSpd > 250) {
                      continue;
                    }
                    const d = Math.hypot(s.x - puck.x, s.y - puck.y);
                    const pickupRadius = s.data.isGoalkeeper
                      ? 38
                      : now < s.shieldUntil
                        ? 44
                        : 33;
                    if (d < pickupRadius) {
                      // Detect wing cross / cutback pass ("centro atrás" / pase cruzado al área!)
                      if (
                        !s.data.isGoalkeeper &&
                        puck.passFromTeam === s.team &&
                        now - puck.passFromTime < 2300
                      ) {
                        const targetGoalX =
                          s.team === 'player'
                            ? sim.playerSide === 'left'
                              ? GOAL_LINE_RIGHT
                              : GOAL_LINE_LEFT
                            : sim.playerSide === 'left'
                              ? GOAL_LINE_LEFT
                              : GOAL_LINE_RIGHT;
                        const inAttackingThird = Math.abs(targetGoalX - s.x) < 560;
                        const cameFromWing = Math.abs(puck.passFromY - WORLD_H / 2) > 120;
                        const bigLateralSwitch = Math.abs(s.y - puck.passFromY) > 72;
                        const pulledBackCutback =
                          Math.abs(targetGoalX - s.x) >
                          Math.abs(targetGoalX - puck.passFromX) - 25;

                        if (
                          inAttackingThird &&
                          (cameFromWing || bigLateralSwitch || pulledBackCutback)
                        ) {
                          s.receivedCrossUntil = now + 1850;
                          spawnParticles(s.x, s.y, '#38BDF8', 10, 115);
                        }
                      }

                      puck.ownerId = s.id;
                      puck.lastTouchTeam = s.team;
                      puck.lastTouchName = s.data.name;
                      puck.z = 0;
                      puck.vz = 0;
                      puck.shotWasCutback = false;
                      if (s.data.isGoalkeeper) s.gkHoldSince = now;
                      if (s.team === 'player') {
                        notifyTutorialAction('pickup');
                        if (puck.passFromTeam === 'player') {
                          notifyTutorialAction('pass');
                        }
                      }
                      // Immediately switch player control on pickup (including when GK catches the puck!)
                      if (s.team === 'player' && sim.controlledId !== s.id) {
                        sim.controlledId = s.id;
                        sim.mouseAiming = false;
                        spawnParticles(s.x, s.y, '#FBBF24', 8, 95);
                      } else if (isOnline && s.team === 'ai' && sim.remoteControlledId !== s.id) {
                        sim.remoteControlledId = s.id;
                      }
                      break;
                    }
                  }
                }
              }
            }
          }
        }

        // Update particles & expire ability VFX
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 0.94;
          pt.vy *= 0.94;
          pt.life -= dt;
          if (pt.life <= 0) sim.particles.splice(i, 1);
        }
        for (let i = sim.activeVfx.length - 1; i >= 0; i--) {
          if (now >= sim.activeVfx[i].expiresAt) {
            sim.activeVfx.splice(i, 1);
          }
        }
        for (let i = sim.goalConfetti.length - 1; i >= 0; i--) {
          const cf = sim.goalConfetti[i];
          cf.x += cf.vx * dt;
          cf.y += cf.vy * dt;
          cf.vx *= 0.965;
          cf.vy += 280 * dt;
          cf.rot += cf.vRot * dt;
          cf.life -= dt;
          if (cf.life <= 0) sim.goalConfetti.splice(i, 1);
        }
        for (let i = sim.floatingCallouts.length - 1; i >= 0; i--) {
          const fc = sim.floatingCallouts[i];
          fc.y += fc.vy * dt;
          fc.vy *= 0.93;
          fc.life -= dt;
          if (fc.life <= 0) sim.floatingCallouts.splice(i, 1);
        }
        if (sim.screenFlash) {
          sim.screenFlash.alpha -= sim.screenFlash.decay * dt;
          if (sim.screenFlash.alpha <= 0) sim.screenFlash = null;
        }

        // ONLINE HOST: Adaptive 30Hz broadcast over WebRTC or WebSocket Relay (instant flush on goals/shots/tackles!)
        if (isOnlineHost && onlineChannelRef.current) {
          netSyncAcc += dt;
          const tMode = onlineChannelRef.current.getTransportMode();
          const isFastLink = tMode === 'webrtc' || tMode === 'ws';
          const isCongested = onlineChannelRef.current.isCongested();
          const hostTickInterval = !isFastLink
            ? 0.085
            : isCongested || perfTierRef.current >= 2
              ? 0.048
              : 0.033;
          const hasPriorityEvent = hostForceSyncRef.current;

          if (hasPriorityEvent || netSyncAcc >= hostTickInterval) {
            netSyncAcc = 0;
            hostForceSyncRef.current = false;
            hostSnapSeqRef.current += 1;
            const snap: OnlineWorldSnapshot = {
              seq: hostSnapSeqRef.current,
              clk: Number(sim.clockSec.toFixed(1)),
              h: sim.half,
              ps: sim.playerSide,
              sh: sim.playerGoals,
              sg: sim.aiGoals,
              ch: sim.controlledId,
              cg: sim.remoteControlledId,
              gf: Math.max(0, Math.round(sim.goalFreezeUntil - now)),
              ht: Math.max(0, Math.round(sim.onlineHalftimeUntil - now)),
              sk: sim.skaters.map((sk) => {
                let fl = 0;
                if (now < sk.stunUntil) fl |= 1;
                if (now < sk.tackleUntil) fl |= 2;
                if (now < sk.diveUntil) fl |= 4;
                if (now < sk.abilityUntil) fl |= 8;
                if (now < sk.shootAnimUntil) fl |= 16;
                if (now < sk.penalizedUntil) fl |= 32;
                if (now < sk.frozenUntil) fl |= 64;
                if (now < sk.webbedUntil) fl |= 128;
                if (now < sk.shieldUntil) fl |= 256;
                return {
                  x: Math.round(sk.x),
                  y: Math.round(sk.y),
                  vx: Math.round(sk.vx),
                  vy: Math.round(sk.vy),
                  f: sk.facing,
                  st: Math.round(sk.stamina),
                  ab: Math.round(sk.abilityCharge),
                  fl,
                };
              }),
              pk: {
                x: Math.round(sim.puck.x),
                y: Math.round(sim.puck.y),
                z: Math.round(sim.puck.z),
                vx: Math.round(sim.puck.vx),
                vy: Math.round(sim.puck.vy),
                vz: Math.round(sim.puck.vz),
                ow: sim.puck.ownerId,
              },
              sp: sim.setPieceLock
                ? {
                    kind: sim.setPieceLock.kind,
                    team: sim.setPieceLock.team,
                    takerId: sim.setPieceLock.takerId,
                    waitLeftMs: Math.max(0, Math.round(sim.setPieceLock.waitEndsAt - now)),
                  }
                : null,
              bn: sim.setPieceBanner
                ? {
                    title: sim.setPieceBanner.title,
                    subtitle: sim.setPieceBanner.subtitle,
                    team: sim.setPieceBanner.team,
                  }
                : null,
              ev: hostNetEventRef.current,
            };
            hostNetEventRef.current = undefined;
            onlineChannelRef.current.sendWorldSnapshot(snap, hasPriorityEvent);
          }

          if (
            onlineChannelRef.current.isLocalConnected() &&
            Date.now() - onlineMatchBootMsRef.current > 8000 &&
            Date.now() - onlineChannelRef.current.getLastPeerActivityMs() > 8500
          ) {
            const payload: OnlineMatchFinishPayload = {
              winnerSide: 'host',
              finalHostGoals: sim.playerGoals,
              finalGuestGoals: sim.aiGoals,
              forfeitBy: 'guest',
            };
            void onlineChannelRef.current.commitMatchFinished(payload);
            completeOnlineMatch(payload);
            return;
          }
        }
      }

      // 5. FIFA Tele Broadcast Camera (smooth velocity look-ahead, dynamic penalty/goal zoom & impact micro-shake!)
      const localControlledId = isOnlineGuest ? sim.remoteControlledId : sim.controlledId;
      const controlled =
        sim.skaters.find((s) => s.id === localControlledId) ?? sim.skaters[0];

      // Subtle velocity lead just like FIFA Tele Broadcast so attacking passes & runs feel wide open
      const leadX = Math.max(-90, Math.min(90, sim.puck.vx * 0.12));
      const leadY = Math.max(-45, Math.min(45, sim.puck.vy * 0.08));
      const desiredCamX = inGoalFreeze
        ? sim.puck.x * 0.7 + controlled.x * 0.3
        : controlled.x * 0.72 + (sim.puck.x + leadX) * 0.28;
      const desiredCamY = inGoalFreeze
        ? sim.puck.y * 0.7 + controlled.y * 0.3
        : controlled.y * 0.74 + (sim.puck.y + leadY) * 0.26;
      sim.camX += (desiredCamX - sim.camX) * Math.min(1, dt * 6.8);
      sim.camY += (desiredCamY - sim.camY) * Math.min(1, dt * 6.8);

      const inPenaltyDanger =
        Boolean(sim.penaltyMode) ||
        sim.puck.x < FIELD_LEFT + GK_BOX_W + 40 ||
        sim.puck.x > FIELD_RIGHT - GK_BOX_W - 40;
      const targetZoom = inGoalFreeze ? 1.09 : sim.penaltyMode ? 1.07 : inPenaltyDanger ? 1.025 : 1.0;
      sim.camZoom += (targetZoom - sim.camZoom) * Math.min(1, dt * 4.2);

      // Decay camera shake smoothly
      if (sim.camShake > 0.08) {
        sim.camShake *= Math.pow(0.015, dt);
      } else {
        sim.camShake = 0;
      }
      const shakeOffX = sim.camShake > 0 ? (Math.random() - 0.5) * sim.camShake * 2 : 0;
      const shakeOffY = sim.camShake > 0 ? (Math.random() - 0.5) * sim.camShake * 2 : 0;

      // Wider uniform landscape FOV with smooth broadcast zoom!
      const baseScale = Math.min(targetW / CAM_VIEW_W, targetH / CAM_VIEW_H);
      const scale = baseScale * sim.camZoom;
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

      // ==================== RENDER FIFA / EA FC BROADCAST ARENA ====================
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.fillStyle = '#040811';
      ctx.fillRect(0, 0, targetW, targetH);

      // Apply broadcast camera transform + micro impact shake
      ctx.translate(targetW / 2 + shakeOffX * dpr, targetH / 2 + shakeOffY * dpr);
      ctx.scale(scale, scale);
      ctx.translate(-clampedCamX, -clampedCamY);

      // 1. Blit pre-rendered FIFA stadium, stands, LED boards, lighting & ice surface in 1 GPU call!
      ctx.drawImage(rinkCache, 0, 0);

      // 2. Subtle live stadium camera flashes in the stands (heightens on shots & goals!)
      if (perfTierRef.current < 2) {
        drawStadiumCameraFlashes(ctx, STADIUM_DIMS, now, inGoalFreeze || now - sim.lastExciteAt < 1800);
      }

      // 3. Persistent fading skate-blade carve marks on ice
      if (sim.skateMarks.length > 0) {
        while (sim.skateMarks.length > 0 && now - sim.skateMarks[0].createdAt > 5600) {
          sim.skateMarks.shift();
        }
        drawSkateMarks(ctx, sim.skateMarks, now);
      }

      // 4. FIFA Timed Finish burst ring on ice
      if (sim.timedFinishFlash && now < sim.timedFinishFlash.until) {
        const prog = 1 - (sim.timedFinishFlash.until - now) / 520;
        ctx.save();
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 4 * (1 - prog * 0.5);
        ctx.globalAlpha = 1 - prog;
        ctx.beginPath();
        ctx.ellipse(
          sim.timedFinishFlash.x,
          sim.timedFinishFlash.y + 18,
          24 + prog * 36,
          10 + prog * 15,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        ctx.fillStyle = '#A7F3D0';
        ctx.font = '800 12px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TIRO PERFECTO', sim.timedFinishFlash.x, sim.timedFinishFlash.y - 54 - prog * 14);
        ctx.restore();
      }

      // 5. Realistic Multi-Layer Glowing Puck Comet Trail
      if (sim.puck.trail.length > 1) {
        ctx.save();
        for (let i = 0; i < sim.puck.trail.length; i++) {
          const tr = sim.puck.trail[i];
          const frac = (i + 1) / sim.puck.trail.length;
          // Outer soft energy aura
          ctx.fillStyle = tr.color;
          ctx.globalAlpha = frac * 0.24;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y - tr.z * 0.75, 6.5 + frac * 6.5, 0, Math.PI * 2);
          ctx.fill();
          // Crisp hot inner streak core
          ctx.fillStyle = '#FFFFFF';
          ctx.globalAlpha = frac * 0.44;
          ctx.beginPath();
          ctx.arc(tr.x, tr.y - tr.z * 0.75, 2.2 + frac * 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      // 6. FIFA Smart Aiming Lane, Receiver Pass-Target Lock & Segmented Timed-Finishing Power Gauge
      const isTouchAiming = sim.rightJoy.active && sim.rightJoy.magnitude > 0.14;
      const isPcAiming = sim.mouseAiming && sim.puck.ownerId === controlled.id;
      const isAimingNow = (isTouchAiming || isPcAiming) && sim.puck.ownerId === controlled.id;

      let aimDirX: number = controlled.facing;
      let aimDirY = 0;
      let chargeRatio = 0;

      if (isAimingNow) {
        if (isTouchAiming) {
          aimDirX = sim.rightJoy.dx;
          aimDirY = sim.rightJoy.dy;
          chargeRatio = Math.min(1, (now - sim.rightJoy.chargeStart) / 950);
        } else {
          aimDirX = sim.mouseWorldX - controlled.x;
          aimDirY = sim.mouseWorldY - controlled.y;
          if (Math.hypot(aimDirX, aimDirY) < 8) aimDirX = controlled.facing;
          chargeRatio = Math.min(1, (now - sim.mouseAimStart) / 950);
        }
        const len = Math.hypot(aimDirX, aimDirY) || 1;
        aimDirX /= len;
        aimDirY /= len;

        // Detect best FIFA pass-target teammate along the aim cone!
        let bestMate: SkaterEntity | null = null;
        let bestScore = Infinity;
        for (let i = 0; i < sim.skaters.length; i++) {
          const m = sim.skaters[i];
          if (m.team !== controlled.team || m.id === controlled.id || now < m.penalizedUntil) continue;
          const dx = m.x - controlled.x;
          const dy = m.y - controlled.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 45 || dist > 780) continue;
          const dot = (dx * aimDirX + dy * aimDirY) / dist;
          if (dot > 0.84) {
            const score = dist * (1.25 - dot);
            if (score < bestScore) {
              bestScore = score;
              bestMate = m;
            }
          }
        }

        const lineLen = 70 + chargeRatio * 120;
        const willElevate = sim.lobToggle;
        const inSweetSpot = chargeRatio >= 0.72 && chargeRatio <= 0.89;

        ctx.save();
        // FIFA translucent aiming cone & crisp ground trajectory line
        const laneColor = inSweetSpot
          ? '#34D399'
          : willElevate
            ? '#FBBF24'
            : bestMate && chargeRatio < 0.52
              ? '#38BDF8'
              : '#FFFFFF';
        ctx.strokeStyle = laneColor;
        ctx.globalAlpha = 0.78;
        ctx.lineWidth = 3.2;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        ctx.moveTo(controlled.x, controlled.y + 16);
        if (bestMate && chargeRatio < 0.55) {
          ctx.lineTo(bestMate.x, bestMate.y + 18);
        } else {
          ctx.lineTo(controlled.x + aimDirX * lineLen, controlled.y + 16 + aimDirY * lineLen);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Target lock ring under open teammate (EA FC receiver lock!)
        if (bestMate && chargeRatio < 0.65) {
          const pulseR = 23 + Math.sin(now / 110) * 3;
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.6;
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.ellipse(bestMate.x, bestMate.y + 20, pulseR, pulseR * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // FIFA Segmented Power Bar with Green -> Yellow -> Sweet-Spot Emerald -> Red zones
        const bw = 72;
        const bh = 8;
        const bx = controlled.x - bw / 2;
        const by = controlled.y - 62;
        ctx.globalAlpha = 0.94;
        ctx.fillStyle = 'rgba(7, 15, 29, 0.9)';
        ctx.beginPath();
        ctx.roundRect(bx - 1, by - 1, bw + 2, bh + 2, 3);
        ctx.fill();

        // Sweet-spot marker window (72% - 89%)
        ctx.fillStyle = 'rgba(52, 211, 153, 0.28)';
        ctx.fillRect(bx + bw * 0.72, by, bw * 0.17, bh);

        const barColor =
          chargeRatio > 0.89
            ? '#F43F5E'
            : chargeRatio >= 0.72
              ? '#34D399'
              : chargeRatio > 0.42
                ? '#FBBF24'
                : '#38BDF8';
        ctx.fillStyle = barColor;
        ctx.beginPath();
        ctx.roundRect(bx, by, Math.max(3, bw * chargeRatio), bh, 2);
        ctx.fill();

        // Crisp 4-bar FIFA segments overlay
        ctx.fillStyle = 'rgba(7, 15, 29, 0.75)';
        for (let seg = 1; seg < 4; seg++) {
          ctx.fillRect(bx + (bw * seg) / 4 - 0.5, by, 1.2, bh);
        }
        ctx.restore();
      }

      // 7. Depth-Sorted 10 Skaters + Realistic Broadcast Shadows + FIFA On-Pitch Indicators + Puck
      renderItems.length = 0;
      for (let i = 0; i < sim.skaters.length; i++) {
        const sk = sim.skaters[i];
        renderItems.push({ kind: 'skater', y: sk.y, s: sk });
      }
      renderItems.push({ kind: 'puck', y: sim.puck.y, s: null });
      renderItems.sort((a, b) => a.y - b.y);

      const tSec = now / 1000;
      for (let rIdx = 0; rIdx < renderItems.length; rIdx++) {
        const item = renderItems[rIdx];
        if (item.kind === 'puck') {
          const p = sim.puck;
          // Realistic multi-layered elliptical shadow showing exact elevation above ice!
          const heightFactor = Math.max(0.45, 1 - p.z / 130);
          ctx.fillStyle = `rgba(7, 15, 29, ${(0.42 * heightFactor).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(p.x + 2, p.y + 5, 11.5 * heightFactor, 5.5 * heightFactor, 0, 0, Math.PI * 2);
          ctx.fill();

          // Elevated puck/ball body with specular top rim
          const py = p.y - p.z * 0.75;
          const pScale = 1 + Math.min(0.42, p.z / 115);
          ctx.fillStyle = '#09111E';
          ctx.beginPath();
          ctx.ellipse(p.x, py, 10 * pScale, 6.5 * pScale, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = p.timedPerfect ? '#34D399' : p.z > 8 ? '#FBBF24' : '#38BDF8';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          // Crisp light specular highlight on top face
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.beginPath();
          ctx.ellipse(p.x - 2 * pScale, py - 2 * pScale, 3.8 * pScale, 1.8 * pScale, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const s = item.s;
          const isCtrl = s.id === localControlledId;
          const isRemoteCtrl = isOnline && s.id === (isOnlineGuest ? sim.controlledId : sim.remoteControlledId);
          const spd = Math.hypot(s.vx, s.vy);
          const isMoving = spd > 22;

          let action: SpriteAction = isMoving ? 'skate' : 'idle';
          if (inGoalFreeze) action = 'celebrate';
          else if (now < s.diveUntil) action = 'dive';
          else if (now < s.tackleUntil) action = 'tackle';
          else if (now < s.shootAnimUntil) action = 'shoot';

          ctx.save();
          // Grounded stadium broadcast shadow directly beneath player (shifts subtly from center stadium rig)
          const shadowDx = ((s.x - WORLD_W / 2) / WORLD_W) * 14;
          ctx.fillStyle = 'rgba(7, 15, 29, 0.34)';
          ctx.beginPath();
          ctx.ellipse(s.x + shadowDx, s.y + 21, 21, 8.5, 0, 0, Math.PI * 2);
          ctx.fill();

          // FIFA / EA FC Sleek Under-Foot Ring + Stamina Arc + Directional Arrow!
          if (isCtrl) {
            // Outer crisp translucent FIFA control ring
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(s.x, s.y + 20, 26, 10.5, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Live curved Stamina Arc directly on the foot ring (Green -> Amber -> Crimson)
            const stamFrac = Math.max(0.05, s.stamina / 100);
            const stamColor =
              s.stamina > 50 ? '#34D399' : s.stamina > 24 ? '#FBBF24' : '#F43F5E';
            ctx.strokeStyle = stamColor;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.ellipse(
              s.x,
              s.y + 20,
              26,
              10.5,
              0,
              Math.PI * 0.5 - Math.PI * stamFrac,
              Math.PI * 0.5 + Math.PI * stamFrac,
            );
            ctx.stroke();

            // Subtle FIFA directional chevron on the ring rim pointing where player is moving/aiming
            const dirAng = isAimingNow
              ? Math.atan2(aimDirY, aimDirX)
              : isMoving
                ? Math.atan2(s.vy, s.vx)
                : s.facing > 0
                  ? 0
                  : Math.PI;
            const tipX = s.x + Math.cos(dirAng) * 33;
            const tipY = s.y + 20 + Math.sin(dirAng) * 14;
            ctx.fillStyle = '#FACC15';
            ctx.beginPath();
            ctx.arc(tipX, tipY, 3.2, 0, Math.PI * 2);
            ctx.fill();

            // Clean FIFA Broadcast Triangle Indicator + Compact Name above controlled skater
            ctx.fillStyle = '#FACC15';
            ctx.strokeStyle = '#07101F';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(s.x, s.y - 43);
            ctx.lineTo(s.x - 6.5, s.y - 52);
            ctx.lineTo(s.x + 6.5, s.y - 52);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Subtle clean team ring for teammates & opponents
            ctx.strokeStyle =
              s.team === localTeam ? 'rgba(56, 189, 248, 0.55)' : 'rgba(244, 63, 94, 0.62)';
            ctx.lineWidth = isRemoteCtrl ? 2.6 : 1.8;
            ctx.beginPath();
            ctx.ellipse(s.x, s.y + 20, 21, 8.5, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Rival active indicator arrow (crimson FIFA cursor!)
            if (isRemoteCtrl || (!isOnline && s.team === 'ai' && sim.puck.ownerId === s.id)) {
              ctx.fillStyle = '#F43F5E';
              ctx.strokeStyle = '#07101F';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(s.x, s.y - 43);
              ctx.lineTo(s.x - 5.5, s.y - 51);
              ctx.lineTo(s.x + 5.5, s.y - 51);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }

          // MANDATORY-PASS SET-PIECE RING OVER TAKER (instant pass ready!)
          if (sim.setPieceLock && sim.setPieceLock.takerId === s.id) {
            const ringY = s.y - 68;
            ctx.fillStyle = 'rgba(7, 19, 36, 0.9)';
            ctx.beginPath();
            ctx.arc(s.x, ringY, 17, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#34D399';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(s.x, ringY, 17, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#34D399';
            ctx.font = 'bold 9px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('PASA', s.x, ringY + 1);
          }
          ctx.restore();

          // Keep pixel-art hero sprites razor-crisp inside the realistic broadcast arena!
          const prevSmooth: boolean = ctx.imageSmoothingEnabled;
          ctx.imageSmoothingEnabled = false;
          drawAnimalHockeySprite(ctx, s.data, s.x, s.y - 5, 2.05, tSec, {
            action,
            facing: s.facing,
            abilityActive: now < s.abilityUntil,
            hasShield: now < s.shieldUntil,
            paralyzeShield: now < s.paralyzeShieldUntil,
            frozen: now < s.frozenUntil,
            shocked: now < s.shockedUntil,
            webbed: now < s.webbedUntil,
            penalized: now < s.penalizedUntil,
            useFastCache: true,
          });
          ctx.imageSmoothingEnabled = prevSmooth;
        }
      }

      // 8. Draw Realistic 3D Goal Cages & Elastic Rippling Nets OVER skaters/puck!
      drawRealisticGoalNets(ctx, STADIUM_DIMS, now, sim.goalRipple);

      // Draw Live Interactive 2D Ability VFX (Portals, Lightning Bolts, Optic Beams, Spider Webs, Cosmic Novas!)
      for (const vfx of sim.activeVfx) {
        const prog = Math.max(
          0,
          Math.min(1, (now - vfx.createdAt) / Math.max(1, vfx.expiresAt - vfx.createdAt)),
        );
        const alpha = 1 - prog;
        ctx.save();
        ctx.globalAlpha = alpha;
        if (vfx.kind === 'ring' || vfx.kind === 'nova') {
          const r = 24 + prog * vfx.radius;
          ctx.strokeStyle = vfx.color;
          ctx.lineWidth = vfx.kind === 'nova' ? 9 * (1 - prog * 0.5) : 5;
          ctx.beginPath();
          ctx.arc(vfx.x, vfx.y, r, 0, Math.PI * 2);
          ctx.stroke();
          if (vfx.kind === 'nova') {
            ctx.fillStyle = vfx.color;
            ctx.globalAlpha = alpha * 0.22;
            ctx.fill();
            if (vfx.color2) {
              ctx.globalAlpha = alpha * 0.9;
              ctx.strokeStyle = vfx.color2;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.arc(vfx.x, vfx.y, r * 0.72, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        } else if (vfx.kind === 'bolt' && vfx.x2 !== undefined && vfx.y2 !== undefined) {
          const segs = 6;
          ctx.strokeStyle = vfx.color;
          ctx.lineWidth = Math.max(4, vfx.radius * 0.45);
          ctx.beginPath();
          ctx.moveTo(vfx.x, vfx.y);
          for (let k = 1; k < segs; k++) {
            const f = k / segs;
            const jx = Math.sin(now * 0.04 + k * 7) * 18;
            const jy = Math.cos(now * 0.05 + k * 5) * 14;
            ctx.lineTo(vfx.x + (vfx.x2 - vfx.x) * f + jx, vfx.y + (vfx.y2 - vfx.y) * f + jy);
          }
          ctx.lineTo(vfx.x2, vfx.y2);
          ctx.stroke();
          if (vfx.color2) {
            ctx.strokeStyle = vfx.color2;
            ctx.lineWidth = 2.5;
            ctx.stroke();
          }
        } else if (vfx.kind === 'beam' && vfx.x2 !== undefined && vfx.y2 !== undefined) {
          ctx.strokeStyle = vfx.color;
          ctx.lineWidth = vfx.radius * (1 - prog * 0.4);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(vfx.x, vfx.y);
          ctx.lineTo(vfx.x2, vfx.y2);
          ctx.stroke();
          ctx.strokeStyle = vfx.color2 ?? '#FFFFFF';
          ctx.lineWidth = Math.max(3, vfx.radius * 0.35);
          ctx.stroke();
        } else if (vfx.kind === 'web' && vfx.x2 !== undefined && vfx.y2 !== undefined) {
          ctx.strokeStyle = vfx.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(vfx.x, vfx.y);
          ctx.lineTo(vfx.x2, vfx.y2);
          ctx.stroke();
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(vfx.x2, vfx.y2, 22, 0, Math.PI * 2);
          ctx.stroke();
        } else if (vfx.kind === 'portal') {
          const rot = now * 0.012;
          ctx.strokeStyle = vfx.color;
          ctx.lineWidth = 6;
          ctx.setLineDash([12, 6]);
          ctx.beginPath();
          ctx.arc(vfx.x, vfx.y, vfx.radius, rot, rot + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = vfx.color2 ?? '#FEF08A';
          ctx.globalAlpha = alpha * 0.32;
          ctx.beginPath();
          ctx.arc(vfx.x, vfx.y, vfx.radius * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw ice & ability particles
      for (const pt of sim.particles) {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
      }
      ctx.globalAlpha = 1;

      // Draw tumbling multi-color stadium goal confetti
      for (const cf of sim.goalConfetti) {
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.globalAlpha = Math.min(1, cf.life / 0.45);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.w / 2, -cf.h / 2, cf.w, cf.h);
        ctx.restore();
      }

      // Draw punchy arcade-broadcast floating callouts (¡PARADÓN!, ¡PLACAJE!, ¡BOMBAZO!, abilities!)
      for (const fc of sim.floatingCallouts) {
        const lifeFrac = Math.max(0, fc.life / fc.maxLife);
        const popScale = lifeFrac > 0.82 ? 1 + (1 - lifeFrac) * 1.4 : 1;
        ctx.save();
        ctx.translate(fc.x, fc.y);
        ctx.scale(fc.scale * popScale, fc.scale * popScale);
        ctx.globalAlpha = Math.min(1, lifeFrac * 2.2);
        ctx.font = '900 13px "Barlow Condensed", sans-serif';
        const tw = ctx.measureText(fc.text).width + 14;
        ctx.fillStyle = fc.bg;
        ctx.strokeStyle = fc.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-tw / 2, -11, tw, 20, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fc.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fc.text, 0, -0.5);
        ctx.restore();
      }

      ctx.restore();

      // ==================== GOAL CELEBRATION SWEEPING STADIUM SIREN LIGHTS ====================
      if (inGoalFreeze && sim.goalBanner && perfTierRef.current < 2) {
        const isLocalGoal = sim.goalBanner.team === localTeam;
        const sirenA = 0.14 + Math.sin(now * 0.018) * 0.08;
        ctx.save();
        const beamSweepX = targetW * (0.5 + Math.sin(now * 0.0055) * 0.36);
        const beamGrad = ctx.createRadialGradient(
          beamSweepX,
          0,
          10,
          beamSweepX,
          targetH * 0.55,
          targetW * 0.48,
        );
        beamGrad.addColorStop(
          0,
          isLocalGoal ? `rgba(250, 204, 21, ${sirenA.toFixed(2)})` : `rgba(244, 63, 94, ${sirenA.toFixed(2)})`,
        );
        beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.restore();
      }

      // ==================== IMPACT / ABILITY / GOAL SCREEN FLASH ====================
      if (sim.screenFlash && sim.screenFlash.alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.42, sim.screenFlash.alpha);
        ctx.fillStyle = sim.screenFlash.color;
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.restore();
      }

      // ==================== SUBTLE BROADCAST LENS VIGNETTE (TV CAMERA DEPTH) ====================
      if (perfTierRef.current < 2) {
        const vig = ctx.createRadialGradient(
          targetW / 2,
          targetH / 2,
          Math.min(targetW, targetH) * 0.38,
          targetW / 2,
          targetH / 2,
          Math.max(targetW, targetH) * 0.72,
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(3, 8, 18, 0.32)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, targetW, targetH);
      }

      // ==================== FIFA LIVE TACTICAL RADAR (BOTTOM-CENTER MINIMAP) ====================
      if (!isTraining && (!isTutorial || sim.skaters.length > 2) && !editingControlsRef.current) {
        const radarDots: RadarSkaterDot[] = sim.skaters.map((sk) => ({
          x: sk.x,
          y: sk.y,
          team: sk.team,
          isGoalkeeper: sk.data.isGoalkeeper,
          isControlled: sk.id === localControlledId,
          penalized: now < sk.penalizedUntil,
        }));
        drawFifaTacticalRadar(
          ctx,
          targetW,
          targetH,
          dpr,
          compactRef.current,
          STADIUM_DIMS,
          radarDots,
          sim.puck,
          localTeam,
          now,
        );
      }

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

        const r = 17 * dpr;
        ctx.fillStyle = 'rgba(8, 21, 38, 0.94)';
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2.5 * dpr;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#020617';
        ctx.beginPath();
        ctx.ellipse(0, -2 * dpr, 8.5 * dpr, 5 * dpr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ringColor;
        ctx.fillRect(-4 * dpr, -4 * dpr, 8 * dpr, 2 * dpr);

        ctx.fillStyle = '#F8FAFC';
        ctx.font = `bold ${Math.round(9 * dpr)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(`${worldDistMeters}m`, 0, 11 * dpr);
        ctx.restore();
      }

      // 6. Diff-gated React HUD sync (~10Hz max, skips redundant React re-renders when unchanged!)
      hudSyncAcc += dt;
      if (hudSyncAcc > 0.1) {
        hudSyncAcc = 0;
        const spLock = sim.setPieceLock;
        const spWaitLeftMs = spLock ? Math.max(0, spLock.waitEndsAt - now) : 0;
        const clkDisplay = Math.ceil(sim.clockSec);
        const abFloor = Math.floor(controlled.abilityCharge);
        const stFloor = Math.floor(controlled.stamina / 2) * 2;
        const hasPuckNow = sim.puck.ownerId === controlled.id;
        const doubleGoalsNow = !isTraining && sim.half === 2 && sim.clockSec <= 30;
        const clockFrozenNow = now < sim.clockFrozenUntil;
        const onlineHtSec = Math.max(0, Math.ceil((sim.onlineHalftimeUntil - now) / 1000));
        const possPct =
          sim.totalPossessionTicks > 0
            ? Math.round((sim.playerPossessionTicks / sim.totalPossessionTicks) * 100)
            : 50;
        const penSec = sim.penaltyMode
          ? Math.max(0, Math.ceil((sim.penaltyMode.expiresAt - now) / 1000))
          : -1;
        const activeMods = sim.activeModifiers
          .filter((m) => now < m.expiresAt)
          .map((m) => ({
            cardId: m.cardId,
            team: m.team,
            secLeft: Math.max(1, Math.ceil((m.expiresAt - now) / 1000)),
          }));
        const modSig = activeMods.map((m) => `${m.cardId}:${m.team}:${m.secLeft}`).join(',');
        const spWaitSec = spLock ? Math.ceil(spWaitLeftMs / 1000) : -1;
        const hudSig = `${clkDisplay}|${sim.half}|${sim.playerSide}|${sim.playerGoals}|${sim.aiGoals}|${controlled.id}|${abFloor}|${stFloor}|${possPct}|${hasPuckNow ? 1 : 0}|${sim.lobToggle ? 1 : 0}|${doubleGoalsNow ? 1 : 0}|${clockFrozenNow ? 1 : 0}|${penSec}|${modSig}|${sim.goalBanner?.team ?? ''}|${sim.setPieceBanner?.title ?? ''}|${spLock?.kind ?? ''}:${spWaitSec}|${onlineHtSec}|${sim.refereeBanner?.headline ?? ''}:${sim.refereeBanner?.status ?? ''}`;

        if (hudSig !== lastHudSig) {
          lastHudSig = hudSig;
          setHudState({
            clockSec: sim.clockSec,
            half: sim.half,
            playerSide: sim.playerSide,
            playerGoals: sim.playerGoals,
            aiGoals: sim.aiGoals,
            controlledName: controlled.data.name,
            controlledRole: controlled.data.role,
            controlledIsGk: controlled.data.isGoalkeeper,
            controlledAbilityName: controlled.data.ability?.name ?? 'Portero',
            controlledAbilityCharge: abFloor,
            controlledAbilityColor: controlled.data.ability?.color ?? '#FBBF24',
            controlledStamina: stFloor,
            possessionPct: possPct,
            hasPuck: hasPuckNow,
            lobMode: sim.lobToggle,
            doubleGoalsActive: doubleGoalsNow,
            clockFrozen: clockFrozenNow,
            penaltyBanner: sim.penaltyMode
              ? {
                  kind: sim.penaltyMode.kind,
                  team: sim.penaltyMode.team,
                  secLeft: Math.max(0, penSec),
                }
              : null,
            activeModifiers: activeMods,
            goalBanner: sim.goalBanner,
            setPieceBanner: sim.setPieceBanner
              ? {
                  title: sim.setPieceBanner.title,
                  subtitle: sim.setPieceBanner.subtitle,
                  team: sim.setPieceBanner.team,
                }
              : null,
            setPieceWait: spLock
              ? {
                  kind: spLock.kind,
                  isMine: spLock.team === localTeam,
                  waitSecLeft: Math.max(0, spWaitSec),
                  canPass: spWaitLeftMs <= 0,
                }
              : null,
            onlineHalftimeSec: onlineHtSec,
            refereeBanner: sim.refereeBanner,
          });
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', updateCachedRect);
    };
  }, [
    difficulty,
    isTraining,
    isOnline,
    isOnlineHost,
    isOnlineGuest,
    localTeam,
    playerTeam,
    aiTeam,
    onFinishMatch,
    completeOnlineMatch,
    resetFaceoff,
    triggerSetPiece,
    triggerModifierCard,
    firePuck,
    triggerSlideTackle,
    triggerUniqueAbility,
    switchRemoteControlledPlayer,
    triggerHumanGkPenaltyDive,
    requestRefereeDecision,
    spawnParticles,
    emitNetSfx,
  ]);

  // ==================== UNIFIED POINTER / DUAL FLOATING JOYSTICK HANDLERS ====================
  const JOY_MAX_RADIUS = Math.round((compact ? 44 : 58) * activeLayout.joystickScale);
  const JOY_CANCEL_DEADZONE = 0.16;

  // Helpers for Live Control Layout Editor (drag position & resize buttons/joysticks!)
  const updateDraftButton = (
    id: ControlButtonId,
    patch: Partial<{ xPct: number; yPct: number; scale: number }>,
  ) => {
    setDraftLayout((prev) => ({
      ...prev,
      buttons: {
        ...prev.buttons,
        [id]: {
          ...prev.buttons[id],
          ...patch,
        },
      },
    }));
  };

  const handleControlDragStart = (
    id: ControlButtonId,
    e: React.PointerEvent<HTMLElement>,
  ) => {
    e.stopPropagation();
    e.preventDefault();
    setSelectedControl(id);
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    dragControlRef.current = {
      id,
      pointerId: e.pointerId,
      offsetX: e.clientX - centerX,
      offsetY: e.clientY - centerY,
    };
  };

  const handleControlDragMove = (
    id: ControlButtonId,
    e: React.PointerEvent<HTMLElement>,
  ) => {
    const drag = dragControlRef.current;
    if (!drag || drag.id !== id || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const xPct = Math.max(6, Math.min(94, ((e.clientX - drag.offsetX) / vw) * 100));
    const yPct = Math.max(16, Math.min(93, ((e.clientY - drag.offsetY) / vh) * 100));
    updateDraftButton(id, { xPct, yPct });
  };

  const handleControlDragEnd = (
    id: ControlButtonId,
    e: React.PointerEvent<HTMLElement>,
  ) => {
    const drag = dragControlRef.current;
    if (drag && drag.id === id && drag.pointerId === e.pointerId) {
      dragControlRef.current = null;
    }
  };

  const selectedScale =
    selectedControl === 'joysticks'
      ? draftLayout.joystickScale
      : draftLayout.buttons[selectedControl].scale;

  const setSelectedScale = (nextScale: number) => {
    if (selectedControl === 'joysticks') {
      const clamped = Math.max(0.7, Math.min(1.5, Number(nextScale.toFixed(2))));
      setDraftLayout((prev) => ({ ...prev, joystickScale: clamped }));
    } else {
      const clamped = Math.max(0.65, Math.min(1.65, Number(nextScale.toFixed(2))));
      updateDraftButton(selectedControl, { scale: clamped });
    }
  };

  const handleSaveEditedControls = () => {
    soundEngine.playClick();
    onSaveControlsLayout(draftLayout);
    setEditingControls(false);
    setSavedToast('¡Controles guardados solo en este dispositivo!');
    window.setTimeout(() => setSavedToast(null), 2600);
  };

  const handleRecallPuckTraining = () => {
    const sim = simRef.current;
    if (!sim) return;
    const target = sim.skaters.find((s) => s.id === sim.controlledId) ?? sim.skaters[0];
    if (!target) return;
    soundEngine.playPass();
    sim.puck.ownerId = target.id;
    sim.puck.x = target.x + target.facing * 24;
    sim.puck.y = target.y + 12;
    sim.puck.vx = 0;
    sim.puck.vy = 0;
    sim.puck.z = 0;
    sim.puck.vz = 0;
    target.abilityCharge = 100;
    spawnParticles(target.x, target.y, '#38BDF8', 12, 130);
  };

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
      // Release shot OR dive as Goalkeeper during an enemy penalty!
      if (sim.rightJoy.magnitude > JOY_CANCEL_DEADZONE) {
        if (
          !isOnline &&
          sim.penaltyMode &&
          sim.penaltyMode.kind === 'penalti' &&
          sim.penaltyMode.team === 'ai'
        ) {
          triggerHumanGkPenaltyDive(sim.rightJoy.dy);
        } else {
          const myCtrlId = isOnlineGuest ? sim.remoteControlledId : sim.controlledId;
          const ctrl = sim.skaters.find((s) => s.id === myCtrlId);
          const heldMs = performance.now() - sim.rightJoy.chargeStart;
          const power = Math.min(1, Math.max(0.22, heldMs / 950));
          if (ctrl && sim.puck.ownerId === ctrl.id) {
            if (isOnlineGuest) {
              if (
                !(
                  sim.setPieceLock &&
                  sim.setPieceLock.takerId === ctrl.id &&
                  performance.now() < sim.setPieceLock.waitEndsAt
                )
              ) {
                enqueueGuestAction({
                  type: 'shoot',
                  dx: Number(sim.rightJoy.dx.toFixed(2)),
                  dy: Number(sim.rightJoy.dy.toFixed(2)),
                  power: Number(power.toFixed(2)),
                  lob: sim.lobToggle,
                });
              }
            } else {
              firePuck(ctrl, sim.rightJoy.dx, sim.rightJoy.dy, power, sim.lobToggle);
            }
          }
        }
      }
      sim.rightJoy.active = false;
      sim.rightJoy.pointerId = null;
      sim.rightJoy.dx = 0;
      sim.rightJoy.dy = 0;
      sim.rightJoy.magnitude = 0;
      setRightJoyVis({ ...sim.rightJoy });
    } else if (!isTouchMode && sim.mouseAiming && e.button === 0) {
      const myCtrlId = isOnlineGuest ? sim.remoteControlledId : sim.controlledId;
      const ctrl = sim.skaters.find((s) => s.id === myCtrlId);
      const heldMs = performance.now() - sim.mouseAimStart;
      const power = Math.min(1, heldMs / 950);
      sim.mouseAiming = false;
      if (
        !isOnline &&
        sim.penaltyMode &&
        sim.penaltyMode.kind === 'penalti' &&
        sim.penaltyMode.team === 'ai' &&
        ctrl
      ) {
        triggerHumanGkPenaltyDive(sim.mouseWorldY - ctrl.y);
      } else if (ctrl && sim.puck.ownerId === ctrl.id) {
        const dx = sim.mouseWorldX - ctrl.x;
        const dy = sim.mouseWorldY - ctrl.y;
        if (isOnlineGuest) {
          if (
            !(
              sim.setPieceLock &&
              sim.setPieceLock.takerId === ctrl.id &&
              performance.now() < sim.setPieceLock.waitEndsAt
            )
          ) {
            enqueueGuestAction({
              type: 'shoot',
              dx: Number(dx.toFixed(2)),
              dy: Number(dy.toFixed(2)),
              power: Number(power.toFixed(2)),
              lob: sim.lobToggle,
            });
          }
        } else {
          firePuck(ctrl, dx, dy, power, sim.lobToggle);
        }
      }
    }
  };

  // Determine left/right scoreboard alignment matching each team's side of the rink!
  const hostShortName = isOnline
    ? onlineSession?.role === 'host'
      ? `@${onlineSession.localPlayer.username}`
      : `@${onlineSession?.opponent.username}`
    : 'TÚ';
  const guestShortName = isOnline
    ? onlineSession?.role === 'guest'
      ? `@${onlineSession.localPlayer.username}`
      : `@${onlineSession?.opponent.username}`
    : 'IA';
  const leftIsMine = isOnlineGuest
    ? hudState.playerSide === 'right'
    : hudState.playerSide === 'left';
  const leftTeamLabel = hudState.playerSide === 'left' ? hostShortName : guestShortName;
  const leftTeamScore =
    hudState.playerSide === 'left' ? hudState.playerGoals : hudState.aiGoals;
  const rightTeamLabel = hudState.playerSide === 'right' ? hostShortName : guestShortName;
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

      {/* ==================== TOP FIFA / EA FC TV BROADCAST SCOREBUG & MATCH HUD ==================== */}
      {!editingControls && (
        <div
          className={`pointer-events-none fixed top-0 inset-x-0 z-20 flex items-start justify-between ${
            compact ? 'px-2 pt-1.5' : 'px-3 pt-2.5 sm:px-5 sm:pt-3'
          }`}
        >
          {/* Left Utility: Input Mode Toggle + Modifier CARTA Trigger */}
          <div className="pointer-events-auto flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setIsTouchMode((v) => !v)}
              title="Cambiar vista controles Táctil / PC"
              className={`flex items-center gap-1.5 bg-[#080F1D]/88 backdrop-blur-md border border-white/15 font-broadcast font-bold tracking-wider text-slate-200 hover:text-white hover:border-white/35 rounded-xs cursor-pointer transition-colors ${
                compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-1.5 text-xs'
              }`}
            >
              <Gamepad2 className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">{isTouchMode ? 'TÁCTIL' : 'PC'}</span>
            </button>

            {!isTraining && playerCard && (
              <button
                type="button"
                disabled={playerCardUsed || cardDraftOpen || Boolean(cardReveal)}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerModifierCard('player');
                }}
                title={
                  playerCardUsed
                    ? 'Carta ya usada en este partido'
                    : `${playerCard.name}: ${playerCard.description} (Tecla R)`
                }
                className={`flex items-center gap-1.5 rounded-xs border transition-all ${
                  compact ? 'px-2 py-1' : 'px-2.5 py-1.5 sm:px-3'
                } ${
                  playerCardUsed
                    ? 'bg-[#080F1D]/75 border-white/10 text-slate-500 cursor-not-allowed opacity-70'
                    : 'bg-gradient-to-r from-[#B91C1C] via-[#1D4ED8] to-[#0B1324] hover:brightness-115 border-amber-300/80 text-white shadow-[0_0_16px_rgba(56,189,248,0.45)] cursor-pointer'
                }`}
              >
                <Sparkles
                  className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} ${
                    playerCardUsed ? 'text-slate-500' : 'text-amber-300'
                  } shrink-0`}
                />
                <div className="text-left leading-none">
                  <div className={`font-broadcast font-extrabold tracking-wider uppercase ${compact ? 'text-[10px]' : 'text-xs'}`}>
                    {playerCardUsed ? 'Carta usada' : 'Carta'}
                  </div>
                  {!playerCardUsed && (
                    <div
                      className={`font-sans font-semibold text-amber-200 truncate mt-0.5 ${
                        compact ? 'text-[8px] max-w-[74px]' : 'text-[10px] max-w-[125px]'
                      }`}
                    >
                      {playerCard.name}
                    </div>
                  )}
                </div>
              </button>
            )}

            {isTraining && (
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setDraftLayout(controlsLayout);
                  setEditingControls(true);
                }}
                className={`flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-broadcast font-extrabold tracking-wide rounded-xs shadow-lg cursor-pointer ${
                  compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-sm'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>EDITAR CONTROLES</span>
              </button>
            )}
          </div>

          {/* Center Authentic FIFA / EA FC TV Broadcast Scorebug */}
          {isTraining ? (
            <div className="flex items-center gap-2.5 bg-[#080F1D]/90 backdrop-blur-md border border-emerald-400/40 rounded-xs shadow-2xl px-3.5 py-1">
              <span className={`font-broadcast font-extrabold tracking-wider text-emerald-300 ${compact ? 'text-xs' : 'text-sm'}`}>
                CAMPO DE ENTRENAMIENTO
              </span>
              <span className="text-slate-500">·</span>
              <span className={`font-mono font-bold text-white tabular-nums ${compact ? 'text-xs' : 'text-sm'}`}>
                {hudState.playerGoals} GOLES
              </span>
            </div>
          ) : isTutorial ? (
            <div className="flex items-center gap-2 bg-[#080F1D]/90 backdrop-blur-md border border-sky-400/50 rounded-xs shadow-2xl px-3.5 py-1">
              <span className={`font-broadcast font-extrabold tracking-wider text-sky-300 ${compact ? 'text-xs' : 'text-sm'}`}>
                TUTORIAL EN VIVO
              </span>
              <span className="text-slate-500">·</span>
              <span className={`font-mono font-bold text-amber-300 tabular-nums ${compact ? 'text-xs' : 'text-sm'}`}>
                {hudState.playerGoals} GOLES
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              {/* EA FC Broadcast Scorebug Strip */}
              <div className="flex items-stretch bg-[#070D19]/92 backdrop-blur-md border border-white/15 rounded-xs shadow-[0_10px_28px_rgba(0,0,0,0.55)] overflow-hidden">
                {/* Match Clock & Half Block (Broadcast Left Anchor) */}
                <div
                  className={`flex items-center gap-1.5 border-r border-white/10 ${
                    compact ? 'px-2 py-0.5' : 'px-3 py-1'
                  } ${
                    hudState.clockFrozen
                      ? 'bg-cyan-950/90'
                      : hudState.doubleGoalsActive
                        ? 'bg-amber-500/20'
                        : 'bg-[#0F1A2E]/95'
                  }`}
                >
                  <span
                    className={`font-broadcast font-extrabold tracking-wider ${
                      compact ? 'text-[10px]' : 'text-xs'
                    } ${hudState.doubleGoalsActive ? 'text-amber-300' : 'text-sky-300'}`}
                  >
                    {hudState.half}T
                  </span>
                  <span
                    className={`font-mono font-bold tabular-nums leading-none ${
                      compact ? 'text-xs' : 'text-base sm:text-lg'
                    } ${
                      hudState.clockFrozen
                        ? 'text-cyan-300'
                        : hudState.doubleGoalsActive
                          ? 'text-amber-300'
                          : 'text-white'
                    }`}
                  >
                    {formatClock(hudState.clockSec)}
                  </span>
                </div>

                {/* Left Side Team Block */}
                <div className={`flex items-center gap-1.5 ${compact ? 'pl-2 pr-1.5 py-0.5' : 'pl-3 pr-2 py-1'}`}>
                  <span
                    className={`w-1 self-stretch rounded-full ${
                      leftIsMine ? 'bg-sky-400' : 'bg-rose-500'
                    }`}
                  />
                  <span
                    className={`font-broadcast font-extrabold uppercase tracking-wider truncate ${
                      compact ? 'text-xs max-w-[68px]' : 'text-sm sm:text-base max-w-[115px]'
                    } ${leftIsMine ? 'text-white' : 'text-slate-200'}`}
                  >
                    {leftTeamLabel}
                  </span>
                </div>

                {/* Central High-Contrast Score Plates */}
                <div className="flex items-center bg-white text-slate-950 font-broadcast font-extrabold tabular-nums">
                  <span className={`${compact ? 'px-2 text-base' : 'px-2.5 sm:px-3 text-xl sm:text-2xl'} leading-none`}>
                    {leftTeamScore}
                  </span>
                  <span className="text-slate-400 text-xs font-bold leading-none">-</span>
                  <span className={`${compact ? 'px-2 text-base' : 'px-2.5 sm:px-3 text-xl sm:text-2xl'} leading-none`}>
                    {rightTeamScore}
                  </span>
                </div>

                {/* Right Side Team Block */}
                <div className={`flex items-center gap-1.5 ${compact ? 'pl-1.5 pr-2 py-0.5' : 'pl-2 pr-3 py-1'}`}>
                  <span
                    className={`font-broadcast font-extrabold uppercase tracking-wider truncate ${
                      compact ? 'text-xs max-w-[68px]' : 'text-sm sm:text-base max-w-[115px]'
                    } ${!leftIsMine ? 'text-white' : 'text-slate-200'}`}
                  >
                    {rightTeamLabel}
                  </span>
                  <span
                    className={`w-1 self-stretch rounded-full ${
                      !leftIsMine ? 'bg-sky-400' : 'bg-rose-500'
                    }`}
                  />
                </div>

                {/* Compact Live Possession Bar (Desktop & Tablet) */}
                {!compact && (
                  <div className="hidden md:flex items-center gap-1.5 px-2.5 border-l border-white/10 bg-[#0B1426]/80 text-[10px] font-mono text-slate-300 tabular-nums">
                    <span className="text-sky-300 font-bold">{hudState.possessionPct}%</span>
                    <span className="text-slate-500">POS</span>
                  </div>
                )}
              </div>

              {/* Clean Broadcast Status Strip (Active Modifiers, Double Goals x2, Freeze, Penalty) */}
              {(hudState.doubleGoalsActive ||
                hudState.clockFrozen ||
                Boolean(hudState.penaltyBanner) ||
                hudState.activeModifiers.length > 0) && (
                <div className="flex items-center justify-center gap-1.5 flex-wrap max-w-[380px]">
                  {hudState.doubleGoalsActive && (
                    <span className="px-2 py-0.5 bg-amber-400 text-slate-950 font-broadcast font-extrabold text-[11px] tracking-wider rounded-xs shadow">
                      GOLES x2 · TIEMPO FINAL
                    </span>
                  )}
                  {hudState.clockFrozen && (
                    <span className="px-2 py-0.5 bg-cyan-400 text-slate-950 font-broadcast font-extrabold text-[11px] tracking-wider rounded-xs">
                      RELOJ CONGELADO
                    </span>
                  )}
                  {hudState.penaltyBanner && (
                    <span className="px-2 py-0.5 bg-rose-600 text-white font-broadcast font-extrabold text-[11px] tracking-wider rounded-xs border border-rose-300/60">
                      {hudState.penaltyBanner.kind === 'penalti' ? 'PENALTI 1V1' : 'PENALTI EN CARRERA'} · {hudState.penaltyBanner.secLeft}S
                    </span>
                  )}
                  {hudState.activeModifiers.map((m) => {
                    const def = MODIFIER_CARD_BY_ID[m.cardId];
                    return (
                      <span
                        key={`${m.team}-${m.cardId}`}
                        className={`px-2 py-0.5 font-mono font-bold text-[10px] rounded-xs border ${
                          m.team === 'player'
                            ? 'bg-sky-950/90 border-sky-400/60 text-sky-100'
                            : 'bg-rose-950/90 border-rose-400/60 text-rose-100'
                        }`}
                      >
                        {m.team === 'player' ? 'TÚ' : 'IA'} · {def.name} ({m.secLeft}s)
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Right Action: Online Live Badge + Abandon OR Pause OR Training Controls */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            {isTraining || isTutorial ? (
              <>
                <button
                  onClick={handleRecallPuckTraining}
                  title="Traer el disco a tu stick"
                  className={`flex items-center gap-1 bg-sky-600/90 hover:bg-sky-500 border border-sky-300/50 text-white rounded-xs cursor-pointer ${
                    compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className={`font-broadcast font-bold tracking-wider ${compact ? 'text-[11px]' : 'text-xs'}`}>
                    DISCO
                  </span>
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    if (isTutorial) {
                      finishTutorialNow();
                    } else {
                      onExitToMenu();
                    }
                  }}
                  className={`flex items-center gap-1 bg-rose-700/92 hover:bg-rose-600 border border-rose-300/50 text-white rounded-xs cursor-pointer ${
                    compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" />
                  <span className={`font-broadcast font-bold tracking-wider ${compact ? 'text-[11px]' : 'text-xs'}`}>
                    {isTutorial ? 'SALTAR' : 'SALIR'}
                  </span>
                </button>
              </>
            ) : isOnline ? (
              <div className="flex items-center gap-1.5 relative">
                <div
                  className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs border font-broadcast font-bold tracking-wider text-xs ${
                    onlineTransport === 'webrtc' || onlineTransport === 'ws'
                      ? 'bg-[#081915]/90 border-emerald-400/50 text-emerald-300'
                      : 'bg-[#081529]/90 border-sky-400/50 text-sky-200'
                  }`}
                >
                  <Wifi className="w-3.5 h-3.5 shrink-0" />
                  <span>{onlineSession?.isFriendly ? 'AMISTOSO' : 'EN DIRECTO'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setForfeitConfirmOpen((v) => !v);
                  }}
                  title={
                    onlineSession?.isFriendly
                      ? 'Salir del partido amistoso (sin pérdida de copas)'
                      : 'Abandonar partido online (derrota automática)'
                  }
                  className={`flex items-center gap-1 bg-rose-900/90 hover:bg-rose-700 border border-rose-300/50 text-rose-100 rounded-xs cursor-pointer ${
                    compact ? 'px-2 py-1' : 'px-2.5 py-1.5'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span className={`font-broadcast font-bold tracking-wider ${compact ? 'text-[11px]' : 'text-xs'}`}>
                    SALIR
                  </span>
                </button>
                {forfeitConfirmOpen && (
                  <div className="absolute right-0 top-full mt-1.5 w-60 bg-[#080F1D]/98 border border-rose-400/70 rounded-xs p-3 shadow-2xl z-40">
                    <div className="font-broadcast font-extrabold text-sm tracking-wide text-rose-300">
                      {onlineSession?.isFriendly
                        ? '¿SALIR DEL PARTIDO AMISTOSO?'
                        : '¿ABANDONAR PARTIDO ONLINE?'}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                      {onlineSession?.isFriendly
                        ? 'Este es un partido amistoso sin copas ni monedas. Si sales ahora, el partido terminará automáticamente.'
                        : 'El partido no se pausa. Si te rindes o te desconectas, el rival gana automáticamente y perderás copas como en una derrota normal.'}
                    </p>
                    <div className="flex items-center gap-1.5 mt-2.5">
                      <button
                        type="button"
                        onClick={() => setForfeitConfirmOpen(false)}
                        className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-broadcast font-bold text-xs tracking-wider rounded-xs cursor-pointer"
                      >
                        SEGUIR
                      </button>
                      <button
                        type="button"
                        onClick={handleForfeitOnline}
                        className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-broadcast font-bold text-xs tracking-wider rounded-xs cursor-pointer"
                      >
                        {onlineSession?.isFriendly ? 'SALIR' : 'RENDIRSE'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {aiCard && (
                  <div
                    className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xs border font-broadcast font-bold tracking-wider text-xs ${
                      aiCardUsed
                        ? 'bg-[#080F1D]/75 border-white/10 text-slate-500'
                        : 'bg-[#1D0B14]/88 border-rose-400/45 text-rose-200'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 text-rose-300" />
                    <span>{aiCardUsed ? 'IA · USADA' : 'IA · CARTA LISTA'}</span>
                  </div>
                )}
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setPaused((p) => !p);
                  }}
                  aria-label="Pausar partido"
                  className={`flex items-center gap-1.5 bg-[#080F1D]/88 backdrop-blur-md hover:bg-[#13203B] border border-white/15 text-slate-100 rounded-xs cursor-pointer ${
                    compact ? 'px-2 py-1' : 'px-3 py-1.5'
                  }`}
                >
                  <Pause className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                  <span className="hidden sm:inline font-broadcast font-bold tracking-wider text-xs">PAUSA</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== SAVED CONTROLS CONFIRMATION TOAST ==================== */}
      {savedToast && !editingControls && (
        <div className="pointer-events-none fixed top-14 left-1/2 -translate-x-1/2 z-40">
          <div className="flex items-center gap-2 px-4 py-2 bg-emerald-950/95 border-2 border-emerald-400 text-emerald-100 rounded-sm shadow-2xl">
            <Check className="w-4 h-4 text-emerald-300" />
            <span className="font-pixel text-[10px] sm:text-xs">{savedToast}</span>
          </div>
        </div>
      )}

      {/* ==================== LIVE DRAG & RESIZE CONTROL EDITOR OVERLAY (TRAINING MODE) ==================== */}
      {editingControls && (
        <>
          {/* Semi-transparent alignment grid */}
          <div
            className="fixed inset-0 z-30 bg-slate-950/55 pointer-events-auto"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(56,189,248,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.14) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
            }}
          />

          {/* Joystick Size Preview Rings (tap to select & resize virtual joysticks!) */}
          <button
            type="button"
            onClick={() => setSelectedControl('joysticks')}
            style={{
              left: '16%',
              top: '72%',
              width: JOY_MAX_RADIUS * 2,
              height: JOY_MAX_RADIUS * 2,
              transform: 'translate(-50%, -50%)',
            }}
            className={`fixed z-35 rounded-full border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-colors ${
              selectedControl === 'joysticks'
                ? 'border-amber-300 bg-amber-400/20 text-amber-200 ring-4 ring-amber-400/40'
                : 'border-sky-300/70 bg-sky-950/35 text-sky-200'
            }`}
          >
            <span className="font-pixel text-[8px] leading-tight text-center px-1">
              JOYSTICK MOVER
            </span>
            <span className="font-mono text-[9px] mt-0.5">
              {Math.round(draftLayout.joystickScale * 100)}%
            </span>
          </button>

          {/* Compact Top Control Editor Toolbar */}
          <div className="fixed top-2 left-1/2 -translate-x-1/2 z-50 w-[96%] max-w-3xl bg-[#10142C]/96 border-2 border-amber-400 rounded-sm shadow-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-amber-300 shrink-0" />
              <div className="leading-tight">
                <div className="font-pixel text-[9px] sm:text-[10px] text-amber-300">
                  EDITANDO:{' '}
                  <span className="text-white">
                    {selectedControl === 'joysticks'
                      ? 'JOYSTICKS'
                      : CONTROL_BUTTON_LABELS[selectedControl]}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300/85">
                  Arrastra cualquier botón para moverlo · Ajusta su tamaño aquí
                </div>
              </div>
            </div>

            {/* Size Slider & +/- buttons */}
            <div className="flex items-center gap-1.5 bg-[#0A0E20] border border-sky-400/35 rounded-sm px-2 py-1">
              <span className="font-pixel text-[8px] text-sky-300">TAMAÑO</span>
              <button
                type="button"
                onClick={() => setSelectedScale(selectedScale - 0.1)}
                className="p-1 bg-[#1A2245] hover:bg-sky-600 text-white rounded-xs cursor-pointer"
                aria-label="Reducir tamaño"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={selectedControl === 'joysticks' ? 0.7 : 0.65}
                max={selectedControl === 'joysticks' ? 1.5 : 1.65}
                step={0.05}
                value={selectedScale}
                onChange={(e) => setSelectedScale(parseFloat(e.target.value))}
                className="w-20 sm:w-28 accent-amber-400 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setSelectedScale(selectedScale + 0.1)}
                className="p-1 bg-[#1A2245] hover:bg-sky-600 text-white rounded-xs cursor-pointer"
                aria-label="Aumentar tamaño"
              >
                <Plus className="w-3 h-3" />
              </button>
              <span className="font-mono text-[10px] text-amber-300 w-9 text-right tabular-nums">
                {Math.round(selectedScale * 100)}%
              </span>
            </div>

            {/* Action buttons: Reset / Save */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDraftLayout(getDefaultControlsLayout(compact));
                }}
                className="flex items-center gap-1 px-2.5 py-1.5 font-pixel text-[8px] bg-[#1B2344] hover:bg-[#273361] text-sky-200 border border-sky-400/40 rounded-sm cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>POR DEFECTO</span>
              </button>
              <button
                type="button"
                onClick={handleSaveEditedControls}
                className="flex items-center gap-1 px-3 py-1.5 font-pixel text-[9px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-2 border-white rounded-sm shadow-lg cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>GUARDAR</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* ==================== FIFA VAR / REFEREE BROADCAST OVERLAY ==================== */}
      {hudState.refereeBanner && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 ${
            compact ? 'top-10 max-w-[290px]' : 'top-16 sm:top-20 w-[92%] max-w-md'
          }`}
        >
          <div
            className={`rounded-xs shadow-2xl backdrop-blur-md text-center border ${
              compact ? 'px-3 py-1' : 'px-4 py-2'
            } ${
              hudState.refereeBanner.status === 'foul'
                ? 'bg-[#1F0912]/92 border-rose-400/70 text-rose-100'
                : hudState.refereeBanner.status === 'clean'
                  ? 'bg-[#071F18]/92 border-emerald-400/70 text-emerald-100'
                  : hudState.refereeBanner.status === 'error'
                    ? 'bg-[#1F1607]/92 border-amber-400/70 text-amber-100'
                    : 'bg-[#071122]/92 border-sky-400/70 text-sky-100'
            }`}
          >
            <div className={`font-broadcast font-extrabold tracking-wider uppercase leading-tight ${compact ? 'text-xs' : 'text-base sm:text-lg'}`}>
              VAR · {hudState.refereeBanner.headline}
            </div>
            <div className={`text-slate-200/90 leading-tight ${compact ? 'text-[9px] mt-0.5 truncate' : 'text-[11px] sm:text-xs mt-0.5'}`}>
              {hudState.refereeBanner.detail}
            </div>
          </div>
        </div>
      )}

      {/* ==================== FIFA SET-PIECE TV STRIP (SAQUE DE BANDA / CÓRNER / SAQUE DE PUERTA / FALTA) ==================== */}
      {hudState.setPieceBanner && !hudState.goalBanner && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 ${
            compact ? 'top-10 max-w-[280px]' : 'top-16 sm:top-20'
          }`}
        >
          <div
            className={`rounded-xs shadow-2xl backdrop-blur-md text-center border ${
              compact ? 'px-3 py-0.5' : 'px-5 py-1.5'
            } ${
              hudState.setPieceBanner.team === localTeam
                ? 'bg-[#071326]/92 border-sky-400/75 text-white'
                : 'bg-[#1E0A14]/92 border-rose-400/75 text-rose-100'
            }`}
          >
            <div
              className={`font-broadcast font-extrabold text-amber-300 tracking-wider uppercase leading-tight ${
                compact ? 'text-xs' : 'text-base sm:text-lg'
              }`}
            >
              {hudState.setPieceBanner.title}
            </div>
            <div
              className={`text-slate-200 leading-tight ${
                compact ? 'text-[9px] truncate' : 'text-[11px] sm:text-xs'
              }`}
            >
              {hudState.setPieceBanner.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* ==================== MANDATORY-PASS SET-PIECE PROMPT (NO WAIT, COMPACT ON MOBILE!) ==================== */}
      {hudState.setPieceWait && !hudState.goalBanner && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 ${
            compact ? 'top-[68px] max-w-[270px]' : 'bottom-32 w-[92%] max-w-md'
          }`}
        >
          <div
            className={`rounded-xs shadow-xl backdrop-blur-md text-center border ${
              compact ? 'px-2.5 py-0.5' : 'px-4 py-1.5'
            } ${
              hudState.setPieceWait.isMine
                ? 'bg-[#071F18]/92 border-emerald-400/75 text-white'
                : 'bg-[#090F1E]/92 border-rose-400/65 text-rose-100'
            }`}
          >
            <div
              className={`font-broadcast font-extrabold tracking-wider uppercase text-amber-300 leading-tight ${
                compact ? 'text-[11px]' : 'text-sm sm:text-base'
              }`}
            >
              {hudState.setPieceWait.isMine
                ? 'BALÓN PARADO · PASA PARA SACAR'
                : 'EL RIVAL ESTÁ SACANDO'}
            </div>
            {!compact && (
              <div className="text-[11px] text-slate-200/90 mt-0.5">
                {hudState.setPieceWait.isMine
                  ? 'Sin moverte: apunta hacia un compañero y suelta para pasar'
                  : 'Prepárate para interceptar el pase del rival'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== ONLINE AUTOMATIC HALFTIME COUNTDOWN (NON-BLOCKING!) ==================== */}
      {isOnline && hudState.onlineHalftimeSec > 0 && !hudState.goalBanner && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 ${
            compact ? 'top-11' : 'inset-0 flex items-center justify-center'
          }`}
        >
          <div
            className={`bg-[#070E1C]/92 backdrop-blur-md border border-sky-400/70 rounded-xs shadow-2xl text-center ${
              compact ? 'px-3 py-1' : 'px-6 py-3'
            }`}
          >
            <div className={`font-broadcast font-extrabold tracking-wider uppercase text-amber-300 ${compact ? 'text-xs' : 'text-base'}`}>
              DESCANSO · CAMBIO DE CAMPO {compact ? `(${hudState.onlineHalftimeSec}s)` : ''}
            </div>
            {!compact && (
              <>
                <div className="font-broadcast font-extrabold text-3xl text-white mt-0.5 tabular-nums">
                  {hudState.onlineHalftimeSec}
                </div>
                <div className="text-xs text-sky-200 mt-0.5">
                  La 2ª parte comienza automáticamente
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== THOR LAST-30s NON-BLOCKING "GOLES x2" OVERLAY ==================== */}
      <ThorDoubleGoalsOverlay visible={thorBannerVisible} />

      {/* ==================== INTERACTIVE PENALTY CONTROL PROMPT ==================== */}
      {hudState.penaltyBanner && hudState.penaltyBanner.kind === 'penalti' && !hudState.goalBanner && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 ${
            compact ? 'top-11 max-w-[290px]' : 'bottom-32 w-[92%] max-w-lg'
          }`}
        >
          <div
            className={`rounded-xs shadow-xl backdrop-blur-md text-center border ${
              compact ? 'px-2.5 py-0.5' : 'px-4 py-1.5'
            } ${
              hudState.penaltyBanner.team === 'player'
                ? 'bg-[#071F18]/92 border-amber-400/80 text-white'
                : 'bg-[#07172E]/92 border-cyan-300/80 text-white'
            }`}
          >
            <div className={`font-broadcast font-extrabold tracking-wider text-amber-300 leading-tight ${compact ? 'text-xs' : 'text-base'}`}>
              {hudState.penaltyBanner.team === 'player'
                ? 'PENALTI · APUNTA Y SUELTA'
                : 'PENALTI · DESLIZA PARA PARAR'}
            </div>
            {!compact && (
              <div className="text-xs text-sky-100 mt-0.5">
                {hudState.penaltyBanner.team === 'player'
                  ? 'Apunta a una esquina con el stick derecho (o ratón) y suelta para tirar'
                  : 'Desliza el stick derecho arriba/abajo (o flechas / clic) para lanzarte'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== FIFA TV BROADCAST GOAL RIBBON WITH CELEBRATING SCORER ==================== */}
      {hudState.goalBanner && (() => {
        const scoringSquad = hudState.goalBanner.team === 'player' ? playerTeam : aiTeam;
        const scorerSprite =
          scoringSquad.find((c) => c.name === hudState.goalBanner?.scorer) ??
          scoringSquad[scoringSquad.length - 1];
        const isMyGoal = hudState.goalBanner.team === localTeam;
        return (
          <div
            className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 ${
              compact ? 'top-9' : 'top-14 sm:top-18'
            }`}
          >
            <div
              key={`goal-${hudState.playerGoals}-${hudState.aiGoals}`}
              className={`animate-goal-slam relative flex items-center rounded-xs shadow-[0_14px_42px_rgba(0,0,0,0.75)] overflow-hidden border-2 ${
                isMyGoal
                  ? 'bg-[#071324]/96 border-amber-400 shadow-[0_0_28px_rgba(250,204,21,0.45)]'
                  : 'bg-[#1D0812]/96 border-rose-400 shadow-[0_0_28px_rgba(244,63,94,0.45)]'
              }`}
            >
              {/* Sweeping metallic highlight across goal ribbon */}
              <span
                aria-hidden="true"
                className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              />
              <div
                className={`relative z-10 font-broadcast font-extrabold italic tracking-wider text-slate-950 ${
                  compact ? 'px-2.5 py-1 text-sm' : 'px-4 py-2 text-2xl sm:text-3xl'
                } ${isMyGoal ? 'bg-amber-400' : 'bg-rose-400'}`}
              >
                {hudState.goalBanner.pointsAwarded && hudState.goalBanner.pointsAwarded > 1
                  ? `¡GOL x${hudState.goalBanner.pointsAwarded}!`
                  : '¡GOOOOL!'}
              </div>
              {scorerSprite && (
                <div className="relative z-10 pl-2 shrink-0">
                  <PixelAnimalCanvas
                    player={scorerSprite}
                    size={compact ? 30 : 48}
                    animate
                    action="celebrate"
                  />
                </div>
              )}
              <div className={`relative z-10 ${compact ? 'px-2.5 py-0.5' : 'px-4 py-1.5'} text-left`}>
                <div
                  className={`font-broadcast font-extrabold uppercase tracking-wide text-white leading-tight ${
                    compact ? 'text-xs' : 'text-lg sm:text-xl'
                  }`}
                >
                  {hudState.goalBanner.scorer}
                </div>
                {!isTraining &&
                  !isTutorial &&
                  (hudState.playerGoals >= FIRST_TO_GOALS || hudState.aiGoals >= FIRST_TO_GOALS) && (
                    <div
                      className={`font-broadcast font-bold tracking-wider text-emerald-300 leading-tight ${
                        compact ? 'text-[9px]' : 'text-xs'
                      }`}
                    >
                      FINAL DEL PARTIDO · {FIRST_TO_GOALS} GOLES
                    </div>
                  )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== INTERACTIVE DOCTOR DOOM & THOR SPEECH BUBBLE TUTORIAL ==================== */}
      {isTutorial && !cardReveal && (
        <InteractiveTutorialOverlay
          stepIndex={tutorialStepIdx}
          stepCompleted={tutorialStepDone}
          isTouchMode={isTouchMode}
          onNext={advanceTutorialStep}
          onSkip={finishTutorialNow}
        />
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
            {rightJoyVis.magnitude <= JOY_CANCEL_DEADZONE
              ? 'CANCELAR'
              : hudState.penaltyBanner?.kind === 'penalti' &&
                  hudState.penaltyBanner.team === 'ai'
                ? 'SUELTA PARA TIRARTE'
                : 'SUELTA PARA TIRAR'}
          </div>
        </div>
      )}

      {/* ==================== BOTTOM-LEFT: FIFA / EA FC PLAYER NAMEPLATE + STAMINA & ABILITY ==================== */}
      {!editingControls && (
        <div
          className={`pointer-events-none fixed z-20 ${
            compact ? 'bottom-1.5 left-2' : 'bottom-3 left-3 sm:left-5'
          }`}
        >
          <div
            className={`bg-[#070E1C]/88 backdrop-blur-md border border-white/15 rounded-xs shadow-xl ${
              compact ? 'px-2.5 py-1.5 min-w-[138px] max-w-[162px]' : 'px-3.5 py-2 min-w-[205px] max-w-xs'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span
                  className={`font-broadcast font-extrabold uppercase tracking-wide text-white truncate ${
                    compact ? 'text-xs' : 'text-base'
                  }`}
                >
                  {hudState.controlledName}
                </span>
                {!compact && (
                  <span className="text-[10px] font-semibold text-sky-300/85 shrink-0">
                    {hudState.controlledRole}
                  </span>
                )}
              </div>
              <span
                className={`font-mono font-bold tabular-nums shrink-0 ${
                  compact ? 'text-[9px]' : 'text-[11px]'
                } ${
                  hudState.controlledStamina > 50
                    ? 'text-emerald-300'
                    : hudState.controlledStamina > 24
                      ? 'text-amber-300'
                      : 'text-rose-400'
                }`}
              >
                {hudState.controlledStamina}%
              </span>
            </div>

            {/* EA FC Segmented Stamina Bar */}
            <div className="w-full h-1.5 bg-slate-900/95 rounded-xs mt-1 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  hudState.controlledStamina > 50
                    ? 'bg-emerald-400'
                    : hudState.controlledStamina > 24
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                }`}
                style={{ width: `${hudState.controlledStamina}%` }}
              />
            </div>

            {/* Compact Ability Charge Meter right under stamina */}
            {!hudState.controlledIsGk && (
              <div className="flex items-center gap-1.5 mt-1">
                <div className="flex-1 h-1 bg-slate-900/95 rounded-xs overflow-hidden">
                  <div
                    className="h-full transition-all duration-150"
                    style={{
                      width: `${hudState.controlledAbilityCharge}%`,
                      backgroundColor: hudState.controlledAbilityColor,
                    }}
                  />
                </div>
                <span className="font-mono text-[8px] text-slate-300 tabular-nums shrink-0">
                  {hudState.controlledAbilityCharge >= 100 ? 'LISTA' : `${hudState.controlledAbilityCharge}%`}
                </span>
              </div>
            )}

            {!compact &&
              (!isTouchMode ? (
                <div className="mt-1.5 text-[10px] text-slate-400 leading-snug">
                  WASD mover · Clic Izq tirar (zona verde = tiro perfecto) · K elevar · Shift sprint · Espacio racha · Q habilidad · R carta · Tab cambiar
                </div>
              ) : (
                <div className="mt-1 text-[10px] text-slate-400">
                  Izq: Mover · Der: Apuntar y cargar (zona verde = tiro perfecto)
                </div>
              ))}
          </div>
        </div>
      )}

      {/* ==================== CUSTOMIZABLE POSITION & SIZE ACTION BUTTONS (MATCH & TRAINING!) ==================== */}
      {/* 1) ELEVAR */}
      <button
        style={{
          left: `${activeLayout.buttons.elevar.xPct}%`,
          top: `${activeLayout.buttons.elevar.yPct}%`,
          transform: `translate(-50%, -50%) scale(${activeLayout.buttons.elevar.scale})`,
        }}
        onPointerDown={(e) => {
          if (editingControls) {
            handleControlDragStart('elevar', e);
            return;
          }
          e.stopPropagation();
          if (simRef.current) {
            simRef.current.lobToggle = !simRef.current.lobToggle;
            soundEngine.playClick();
            notifyTutorialAction('lob');
          }
        }}
        onPointerMove={(e) => editingControls && handleControlDragMove('elevar', e)}
        onPointerUp={(e) => editingControls && handleControlDragEnd('elevar', e)}
        onPointerCancel={(e) => editingControls && handleControlDragEnd('elevar', e)}
        className={`fixed touch-none flex flex-col items-center justify-center rounded-sm border-2 transition-colors ${
          editingControls ? 'z-40 cursor-grab active:cursor-grabbing' : 'z-20 active:brightness-110 cursor-pointer'
        } ${compact ? 'w-11 h-11' : 'w-14 h-14 sm:w-16 sm:h-16'} ${
          hudState.lobMode
            ? 'bg-amber-400 text-slate-950 border-white shadow-md'
            : 'bg-[#131830]/92 text-amber-200 border-amber-400/55'
        } ${
          editingControls && selectedControl === 'elevar'
            ? 'ring-4 ring-amber-300 shadow-amber-400/50 shadow-xl'
            : ''
        }`}
      >
        <ArrowUpCircle className={compact ? 'w-4 h-4' : 'w-5 h-5'} />
        <span className={`font-pixel mt-0.5 ${compact ? 'text-[6px]' : 'text-[8px]'}`}>
          ELEVAR
        </span>
      </button>

      {/* 2) RACHA */}
      <button
        style={{
          left: `${activeLayout.buttons.racha.xPct}%`,
          top: `${activeLayout.buttons.racha.yPct}%`,
          transform: `translate(-50%, -50%) scale(${activeLayout.buttons.racha.scale})`,
        }}
        onPointerDown={(e) => {
          if (editingControls) {
            handleControlDragStart('racha', e);
            return;
          }
          e.stopPropagation();
          if (isOnlineGuest) {
            enqueueGuestAction({ type: 'tackle' });
            return;
          }
          const sim = simRef.current;
          const ctrl = sim?.skaters.find((s) => s.id === sim.controlledId);
          if (ctrl) triggerSlideTackle(ctrl);
        }}
        onPointerMove={(e) => editingControls && handleControlDragMove('racha', e)}
        onPointerUp={(e) => editingControls && handleControlDragEnd('racha', e)}
        onPointerCancel={(e) => editingControls && handleControlDragEnd('racha', e)}
        className={`fixed touch-none flex flex-col items-center justify-center rounded-sm bg-rose-600/92 hover:bg-rose-500 text-white border-2 border-rose-200 shadow-lg ${
          editingControls ? 'z-40 cursor-grab active:cursor-grabbing' : 'z-20 cursor-pointer'
        } ${compact ? 'w-12 h-12' : 'w-16 h-16 sm:w-18 sm:h-18'} ${
          editingControls && selectedControl === 'racha'
            ? 'ring-4 ring-amber-300 shadow-amber-400/50 shadow-xl'
            : ''
        }`}
      >
        <ShieldAlert className={compact ? 'w-4 h-4' : 'w-6 h-6'} />
        <span className={`font-pixel mt-0.5 ${compact ? 'text-[7px]' : 'text-[9px]'}`}>
          RACHA
        </span>
      </button>

      {/* 3) SPRINT */}
      <button
        style={{
          left: `${activeLayout.buttons.sprint.xPct}%`,
          top: `${activeLayout.buttons.sprint.yPct}%`,
          transform: `translate(-50%, -50%) scale(${activeLayout.buttons.sprint.scale})`,
        }}
        onPointerDown={(e) => {
          if (editingControls) {
            handleControlDragStart('sprint', e);
            return;
          }
          e.stopPropagation();
          if (simRef.current) simRef.current.sprintHeld = true;
        }}
        onPointerMove={(e) => editingControls && handleControlDragMove('sprint', e)}
        onPointerUp={(e) => {
          if (editingControls) {
            handleControlDragEnd('sprint', e);
            return;
          }
          e.stopPropagation();
          if (simRef.current) simRef.current.sprintHeld = false;
        }}
        onPointerCancel={(e) => {
          if (editingControls) {
            handleControlDragEnd('sprint', e);
            return;
          }
          if (simRef.current) simRef.current.sprintHeld = false;
        }}
        onPointerLeave={() => {
          if (!editingControls && simRef.current) simRef.current.sprintHeld = false;
        }}
        className={`fixed touch-none flex flex-col items-center justify-center rounded-sm bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-2 border-white shadow-lg ${
          editingControls ? 'z-40 cursor-grab active:cursor-grabbing' : 'z-20 cursor-pointer'
        } ${compact ? 'w-12 h-12' : 'w-16 h-16 sm:w-18 sm:h-18'} ${
          editingControls && selectedControl === 'sprint'
            ? 'ring-4 ring-amber-300 shadow-amber-400/50 shadow-xl'
            : ''
        }`}
      >
        <Zap className={compact ? 'w-4 h-4 fill-slate-950' : 'w-6 h-6 fill-slate-950'} />
        <span className={`font-pixel mt-0.5 ${compact ? 'text-[7px]' : 'text-[9px]'}`}>
          SPRINT
        </span>
      </button>

      {/* 4) CAMBIAR */}
      <button
        style={{
          left: `${activeLayout.buttons.cambiar.xPct}%`,
          top: `${activeLayout.buttons.cambiar.yPct}%`,
          transform: `translate(-50%, -50%) scale(${activeLayout.buttons.cambiar.scale})`,
        }}
        onPointerDown={(e) => {
          if (editingControls) {
            handleControlDragStart('cambiar', e);
            return;
          }
          e.stopPropagation();
          switchControlledPlayer();
        }}
        onPointerMove={(e) => editingControls && handleControlDragMove('cambiar', e)}
        onPointerUp={(e) => editingControls && handleControlDragEnd('cambiar', e)}
        onPointerCancel={(e) => editingControls && handleControlDragEnd('cambiar', e)}
        className={`fixed touch-none flex items-center gap-1 bg-[#131830]/92 hover:bg-[#1F274D] text-sky-100 border-2 border-sky-400/55 rounded-sm ${
          editingControls ? 'z-40 cursor-grab active:cursor-grabbing' : 'z-20 cursor-pointer'
        } ${compact ? 'px-2 py-1.5' : 'px-3 py-2.5'} ${
          editingControls && selectedControl === 'cambiar'
            ? 'ring-4 ring-amber-300 shadow-amber-400/50 shadow-xl'
            : ''
        }`}
      >
        <RefreshCw className={compact ? 'w-3 h-3 text-sky-300' : 'w-4 h-4 text-sky-300'} />
        <span className={`font-pixel ${compact ? 'text-[7px]' : 'text-[9px]'}`}>CAMBIAR</span>
      </button>

      {/* 5) HABILIDAD (o indicador PORTERO) */}
      {hudState.controlledIsGk && !editingControls ? (
        <div
          style={{
            left: `${activeLayout.buttons.habilidad.xPct}%`,
            top: `${activeLayout.buttons.habilidad.yPct}%`,
            transform: `translate(-50%, -50%) scale(${activeLayout.buttons.habilidad.scale})`,
          }}
          className={`fixed z-20 flex items-center gap-1.5 rounded-sm border-2 border-amber-400/75 bg-amber-950/88 text-amber-200 ${
            compact ? 'px-2 py-1' : 'px-3.5 py-2'
          }`}
        >
          <ShieldAlert className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <div className="text-left leading-tight">
            <div className={`font-pixel text-amber-300 ${compact ? 'text-[7px]' : 'text-[9px]'}`}>
              PORTERO
            </div>
            <div className={`font-mono text-amber-100/90 ${compact ? 'text-[8px]' : 'text-[10px]'}`}>
              DESPEJA
            </div>
          </div>
        </div>
      ) : (
        <button
          style={{
            left: `${activeLayout.buttons.habilidad.xPct}%`,
            top: `${activeLayout.buttons.habilidad.yPct}%`,
            transform: `translate(-50%, -50%) scale(${activeLayout.buttons.habilidad.scale})`,
            borderColor:
              editingControls || hudState.controlledAbilityCharge >= 100
                ? hudState.controlledAbilityColor
                : '#334155',
          }}
          onPointerDown={(e) => {
            if (editingControls) {
              handleControlDragStart('habilidad', e);
              return;
            }
            e.stopPropagation();
            if (isOnlineGuest) {
              enqueueGuestAction({ type: 'ability' });
              return;
            }
            const sim = simRef.current;
            const ctrl = sim?.skaters.find((s) => s.id === sim.controlledId);
            if (ctrl) triggerUniqueAbility(ctrl);
          }}
          onPointerMove={(e) => editingControls && handleControlDragMove('habilidad', e)}
          onPointerUp={(e) => editingControls && handleControlDragEnd('habilidad', e)}
          onPointerCancel={(e) => editingControls && handleControlDragEnd('habilidad', e)}
          disabled={!editingControls && hudState.controlledAbilityCharge < 100}
          className={`fixed touch-none flex items-center gap-1.5 rounded-sm border-2 ${
            editingControls ? 'z-40 cursor-grab active:cursor-grabbing' : 'z-20'
          } ${compact ? 'px-2 py-1.5' : 'px-3.5 py-2.5'} ${
            editingControls || hudState.controlledAbilityCharge >= 100
              ? 'bg-amber-400 text-slate-950 cursor-pointer shadow-lg'
              : 'bg-[#101326]/92 text-slate-300/80 cursor-not-allowed'
          } ${
            editingControls && selectedControl === 'habilidad'
              ? 'ring-4 ring-amber-300 shadow-amber-400/50 shadow-xl'
              : ''
          }`}
        >
          <Snowflake className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
          <div className="text-left leading-tight">
            <div
              className={`font-pixel truncate ${
                compact ? 'text-[7px] max-w-[82px]' : 'text-[9px] max-w-[115px]'
              }`}
            >
              {hudState.controlledAbilityName}
            </div>
            <div
              className={`font-mono font-bold tabular-nums ${
                compact ? 'text-[8px]' : 'text-[10px]'
              }`}
            >
              {hudState.controlledAbilityCharge >= 100
                ? '¡LISTA!'
                : `${hudState.controlledAbilityCharge}%`}
            </div>
          </div>
        </button>
      )}

      {/* ==================== AUTOMATIC HALFTIME MODAL (AT 1:30 — OFFLINE ONLY) ==================== */}
      {!isOnline && halftimeOpen && (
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

      {/* ==================== PRE-MATCH 1-OF-3 MODIFIER CARD DRAFT MODAL (5s COUNTDOWN!) ==================== */}
      {cardDraftOpen && !isTraining && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#040915]/92 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-4xl bg-gradient-to-b from-[#111D3D] to-[#081022] border-2 border-red-500/85 rounded-sm p-3 sm:p-5 text-center shadow-[0_0_55px_rgba(37,99,235,0.5)]">
            {/* Top header row with 5-second countdown badge */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-red-600/95 border border-white/90 rounded-xs">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="font-pixel text-[8px] sm:text-[10px] text-white tracking-wider">
                  AVENGERS HOCKEY · ELIGE 1 CARTA
                </span>
              </div>

              <div
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xs border-2 font-pixel tabular-nums ${
                  draftTimeLeftMs <= 2000
                    ? 'bg-rose-600 border-white text-white animate-pulse'
                    : 'bg-amber-400 border-white text-slate-950'
                } ${compact ? 'text-xs' : 'text-sm sm:text-base'}`}
              >
                <span>⏱ {Math.max(1, Math.ceil(draftTimeLeftMs / 1000))}s</span>
              </div>
            </div>

            {/* Smooth 5-second visual countdown bar */}
            <div className="w-full h-2 bg-slate-900/90 border border-white/25 rounded-xs overflow-hidden mb-2.5">
              <div
                style={{ width: `${Math.max(0, Math.min(100, (draftTimeLeftMs / 5000) * 100))}%` }}
                className={`h-full transition-all duration-75 ${
                  draftTimeLeftMs <= 2000
                    ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                    : 'bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400'
                }`}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-4 items-stretch">
              {playerDraftOptions.map((card) => (
                <ModifierCardView
                  key={card.id}
                  card={card}
                  compact={compact}
                  selectable
                  onClick={() => handleSelectDraftCard(card)}
                />
              ))}
            </div>

            <p className="text-[10px] sm:text-xs text-sky-200/85 mt-2.5">
              Pulsa <span className="font-bold text-amber-300">CARTA</span> (o tecla <span className="font-bold text-amber-300">R</span>) durante el partido · Primero a {FIRST_TO_GOALS} goles gana
            </p>
          </div>
        </div>
      )}

      {/* ==================== EPIC SUPERHERO CARD REVEAL SHOWCASE (THOR, IRON MAN, HULK...) ==================== */}
      {cardReveal && (
        <CardRevealShowcase
          card={cardReveal.card}
          team={cardReveal.team}
          onContinue={closeCardRevealAndApply}
        />
      )}

      {/* ==================== PAUSE MODAL (OFFLINE ONLY — ONLINE MATCHES NEVER PAUSE!) ==================== */}
      {!isOnline && paused && !halftimeOpen && !cardDraftOpen && !cardReveal && (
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
                resetModifierCardsForRematch();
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
