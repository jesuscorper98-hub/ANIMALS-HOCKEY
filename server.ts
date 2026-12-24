import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getDecisionsClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleDecisionError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  if (message === 'GEMINI_API_KEY_MISSING') {
    return res.status(503).json({
      error: 'GEMINI_API_KEY no configurada en el servidor.',
      code: 'API_KEY_MISSING',
    });
  }
  const status =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : 500;
  return res.status(status >= 400 && status < 600 ? status : 500).json({
    error: message || 'Error al consultar Gemini Decision 2.',
    code: 'DECISION_API_ERROR',
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // 1. Referee Foul Evaluation via Gemini Decision 2
  app.post('/api/decisions/referee-foul', async (req, res) => {
    try {
      const incident = req.body;
      if (!incident || typeof incident !== 'object') {
        return res.status(400).json({ error: 'Datos de jugada inválidos.' });
      }

      const decisionsAi = getDecisionsClient();
      const payload = {
        tackler: String(incident.tacklerName ?? 'Jugador'),
        tacklerStrength: Number(incident.tacklerStrength ?? 50),
        victim: String(incident.victimName ?? 'Rival'),
        victimHadPuck: Boolean(incident.victimHadPuck),
        hitFromBehind: Boolean(incident.hitFromBehind),
        hitNearBoards: Boolean(incident.hitNearBoards),
        touchedPuckFirst: Boolean(incident.touchedPuckFirst),
        impactSpeedRatio: Number(incident.impactSpeedRatio ?? 0.5),
        priorWarnings: Number(incident.priorWarnings ?? 0),
        matchMinute: String(incident.matchClock ?? '1:30'),
      };

      const severityCriteria = [
        'Entrada limpia y reglamentaria: contacto hombro con hombro por el disco, el juego continúa.',
        'Juego brusco límite: advertencia verbal del árbitro sin sanción.',
        'Falta menor de hockey: tiro libre para el equipo rival y 5 segundos de castigo.',
        'Falta grave y excesiva: tiro libre peligroso y 10 segundos en el banco de penalización.',
      ];

      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-2',
        input: [
          {
            type: 'text',
            text:
              'Ice hockey 5v5 slide-tackle / body-check incident telemetry:\n' +
              JSON.stringify(payload),
          },
        ],
        questions: {
          is_foul: {
            type: 'noul',
            instructions:
              'Based on ice hockey rules, was this tackle excessive or an illegal foul that must be whistled against the tackler? Consider hitFromBehind, victimHadPuck, touchedPuckFirst, hitNearBoards, and impactSpeedRatio.',
            criteria: {
              true_description:
                'Excessive force, hit from behind, hit on a player without the puck, boarding near walls, or tripping without touching the puck first.',
              false_description:
                'Clean shoulder-to-shoulder check on the puck carrier or touching the puck cleanly first at controlled speed.',
            },
          },
          infraction_type: {
            type: 'choice',
            instructions:
              'Classify the exact hockey referee call for this contact incident.',
            criteria: {
              clean_check: 'Legal body check or clean poke check winning the puck.',
              tripping: 'Sliding into the opponent legs without touching the puck first.',
              boarding: 'Violent hit driving an opponent into the rink boards.',
              charging: 'Excessive high-speed lunge into a player from distance.',
              interference: 'Tackling an opponent who did not have possession of the puck.',
            },
          },
          severity: {
            type: 'score',
            instructions:
              'Rate the disciplinary severity of this hockey check from legal play to major penalty.',
            criteria: severityCriteria,
          },
        },
      });

      if (!result.answers) {
        return res.status(400).json({
          error: 'El árbitro de decisiones no devolvió veredicto.',
          feedback: result.prompt_feedback ?? null,
        });
      }

      const isFoulAns = result.answers.is_foul;
      const infractionAns = result.answers.infraction_type;
      const severityAns = result.answers.severity;

      return res.json({
        isFoul: isFoulAns?.type === 'noul' ? isFoulAns.noul >= 0.55 : false,
        foulProbability: isFoulAns?.type === 'noul' ? isFoulAns.noul : 0,
        foulConfidence: isFoulAns?.type === 'noul' ? isFoulAns.confidence : 0,
        infractionType:
          infractionAns?.type === 'choice' ? infractionAns.choice : 'clean_check',
        infractionProbabilities:
          infractionAns?.type === 'choice' ? infractionAns.probabilities : {},
        severityScore: severityAns?.type === 'score' ? severityAns.score : 0,
        severityMax: severityCriteria.length - 1,
        severityConfidence:
          severityAns?.type === 'score' ? severityAns.confidence : 0,
        severityLegend: severityCriteria,
      });
    } catch (err) {
      return handleDecisionError(res, err);
    }
  });

  // 2. Tactical Lineup Evaluation via Gemini Decision 2
  app.post('/api/decisions/lineup-review', async (req, res) => {
    try {
      const { players, difficulty } = req.body ?? {};
      if (!Array.isArray(players) || players.length !== 5) {
        return res
          .status(400)
          .json({ error: 'Se necesitan exactamente 5 jugadores en la alineación.' });
      }

      const decisionsAi = getDecisionsClient();
      const summary = {
        targetAiDifficulty: String(difficulty ?? 'comun'),
        formation: players.map((p: Record<string, unknown>) => ({
          name: String(p.name ?? ''),
          alias: String(p.alias ?? p.species ?? ''),
          alignment: String(p.alignment ?? ''),
          rarity: String(p.rarity ?? ''),
          strength: Number(p.strength ?? 50),
          speed: Number(p.speed ?? 50),
          shooting: Number(p.shooting ?? 50),
          ability: String(p.abilityName ?? ''),
          zoneX: Number(p.x ?? 0.5), // 0 = near own goal, 1 = near midfield
          zoneY: Number(p.y ?? 0.5), // 0 = top wing, 1 = bottom wing
        })),
      };

      const synergyCriteria = [
        'Desequilibrada: huecos críticos en defensa o ataque.',
        'Funcional: cubre el hielo pero con poca sinergia entre perfiles.',
        'Sólida: buena distribución de zonas y estadísticas balanceadas.',
        'Táctica de Élite: combinación ideal de posición, físico y definición.',
        'Obra Maestra Polar: formación perfecta y sinergia de campeonato.',
      ];

      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-2',
        input: [
          {
            type: 'text',
            text:
              'Avengers Hockey 5v5 half-rink tactical lineup (zoneX=0 is own goal crease, zoneX=1 is center line):\n' +
              JSON.stringify(summary),
          },
        ],
        questions: {
          tactical_style: {
            type: 'choice',
            instructions:
              'Classify the primary tactical identity of this 5-player hockey lineup based on their positions (zoneX/zoneY) and stats.',
            criteria: {
              blitz_ofensivo: 'Most players pushed forward (high zoneX) with high shooting and speed.',
              muralla_glacial: 'Deep defensive shape (low zoneX) prioritizing strength and goal protection.',
              contraataque_veloz: 'Balanced shape relying on high speed wingers to break out quickly.',
              presion_fisica: 'High strength players positioned to dominate midfield battles.',
              equilibrado_clasico: 'Well-spaced goalie/defender, midfielders, and forwards.',
            },
          },
          goal_protected: {
            type: 'noul',
            instructions:
              'Is there at least one player positioned deep near the own goal (zoneX <= 0.30) to guard the net?',
            criteria: {
              true_description: 'At least one player anchors the goal crease or deep defensive zone.',
              false_description: 'All 5 players are pushed too far up the ice leaving the goal exposed.',
            },
          },
          ready_for_difficulty: {
            type: 'noul',
            instructions:
              'Are the average stats and rarities of this 5-player lineup strong enough to compete evenly against targetAiDifficulty?',
            criteria: {
              true_description: 'Lineup stats and rarities match or exceed the target AI rarity tier.',
              false_description: 'Lineup is noticeably underpowered relative to the selected AI rarity tier.',
            },
          },
          synergy_rating: {
            type: 'score',
            instructions:
              'Score the overall tactical balance, spatial spacing across zoneX/zoneY, and stat synergy of this 5v5 hockey lineup.',
            criteria: synergyCriteria,
          },
        },
      });

      if (!result.answers) {
        return res.status(400).json({
          error: 'No se recibió evaluación táctica.',
          feedback: result.prompt_feedback ?? null,
        });
      }

      const styleAns = result.answers.tactical_style;
      const goalAns = result.answers.goal_protected;
      const readyAns = result.answers.ready_for_difficulty;
      const synergyAns = result.answers.synergy_rating;

      return res.json({
        tacticalStyle:
          styleAns?.type === 'choice' ? styleAns.choice : 'equilibrado_clasico',
        styleConfidence: styleAns?.type === 'choice' ? styleAns.confidence : 0,
        styleProbabilities:
          styleAns?.type === 'choice' ? styleAns.probabilities : {},
        goalProtected: goalAns?.type === 'noul' ? goalAns.noul >= 0.5 : false,
        goalProtectedProb: goalAns?.type === 'noul' ? goalAns.noul : 0,
        readyForDifficulty:
          readyAns?.type === 'noul' ? readyAns.noul >= 0.5 : false,
        readyForDifficultyProb: readyAns?.type === 'noul' ? readyAns.noul : 0,
        synergyScore: synergyAns?.type === 'score' ? synergyAns.score : 0,
        synergyMax: synergyCriteria.length - 1,
        synergyConfidence:
          synergyAns?.type === 'score' ? synergyAns.confidence : 0,
        synergyLegend: synergyCriteria,
      });
    } catch (err) {
      return handleDecisionError(res, err);
    }
  });

  // 3. Post-Match Performance Grading via Gemini Decision 2
  app.post('/api/decisions/match-grade', async (req, res) => {
    try {
      const stats = req.body;
      if (!stats || typeof stats !== 'object') {
        return res.status(400).json({ error: 'Estadísticas de partido inválidas.' });
      }

      const decisionsAi = getDecisionsClient();
      const gradeCriteria = [
        'Novato del Hielo (C)',
        'Patinador Competitivo (B)',
        'Figura de la Pista (A)',
        'Estrella Polar (S)',
        'Leyenda Inmortal del Hielo (S+)',
      ];

      const result = await decisionsAi.decisions.create({
        model: 'gemini-decision-2',
        input: [
          {
            type: 'text',
            text:
              'Avengers Hockey 5v5 finished match summary:\n' +
              JSON.stringify({
                playerGoals: Number(stats.playerGoals ?? 0),
                aiGoals: Number(stats.aiGoals ?? 0),
                difficulty: String(stats.difficulty ?? 'comun'),
                shotsTaken: Number(stats.shotsTaken ?? 0),
                cleanTackles: Number(stats.cleanTackles ?? 0),
                foulsCommitted: Number(stats.foulsCommitted ?? 0),
                abilitiesUsed: Number(stats.abilitiesUsed ?? 0),
                possessionPct: Number(stats.possessionPct ?? 50),
              }),
          },
        ],
        questions: {
          match_grade: {
            type: 'score',
            instructions:
              'Grade the player overall performance considering goal differential, difficulty tier, shot efficiency, and discipline.',
            criteria: gradeCriteria,
          },
          playstyle_award: {
            type: 'choice',
            instructions:
              'Select the single best post-match playstyle distinction for the player.',
            criteria: {
              francotirador_polar: 'High goals scored and lethal shooting accuracy.',
              muro_invencible: 'Conceded very few goals with strong clean defensive tackles.',
              maestro_tactico: 'Dominated possession and timed unique abilities effectively.',
              guerrero_imparable: 'High physical intensity with frequent tackles and duels.',
              espiritu_deportivo: 'Played cleanly with zero fouls and steady team play.',
            },
          },
          fair_play: {
            type: 'noul',
            instructions:
              'Did the player earn the Fair Play distinction (minimal fouls relative to clean tackles)?',
            criteria: {
              true_description: 'Zero or at most one foul with disciplined play.',
              false_description: 'Multiple fouls committed during the 3-minute match.',
            },
          },
        },
      });

      if (!result.answers) {
        return res.status(400).json({
          error: 'No se pudo calificar el partido.',
          feedback: result.prompt_feedback ?? null,
        });
      }

      const gradeAns = result.answers.match_grade;
      const awardAns = result.answers.playstyle_award;
      const fairAns = result.answers.fair_play;

      return res.json({
        gradeScore: gradeAns?.type === 'score' ? gradeAns.score : 0,
        gradeMax: gradeCriteria.length - 1,
        gradeConfidence: gradeAns?.type === 'score' ? gradeAns.confidence : 0,
        gradeLegend: gradeCriteria,
        playstyleAward:
          awardAns?.type === 'choice' ? awardAns.choice : 'espiritu_deportivo',
        playstyleConfidence:
          awardAns?.type === 'choice' ? awardAns.confidence : 0,
        fairPlay: fairAns?.type === 'noul' ? fairAns.noul >= 0.5 : false,
        fairPlayProb: fairAns?.type === 'noul' ? fairAns.noul : 0,
      });
    } catch (err) {
      return handleDecisionError(res, err);
    }
  });

  // Instant sendBeacon endpoint registered BEFORE Vite/static middleware so abrupt tab closes reach the match relay
  let onOnlineLeaveBeacon: ((matchId: string, role: 'host' | 'guest') => void) | null = null;
  app.post('/api/online/leave', express.text({ type: '*/*', limit: '2kb' }), (req, res) => {
    try {
      let bodyObj: Record<string, unknown> | null = null;
      if (typeof req.body === 'string' && req.body.trim().length > 0) {
        bodyObj = JSON.parse(req.body) as Record<string, unknown>;
      } else if (req.body && typeof req.body === 'object') {
        bodyObj = req.body as Record<string, unknown>;
      }
      const matchId = String(bodyObj?.matchId ?? '');
      const role = String(bodyObj?.role ?? '');
      if (onOnlineLeaveBeacon && (role === 'host' || role === 'guest')) {
        onOnlineLeaveBeacon(matchId, role);
      }
    } catch {
      // Ignore malformed beacon
    }
    return res.status(204).end();
  });

  if (!IS_PROD) {
    // Serve a WebSocket-free /@vite/client shim (HMR is disabled in AI Studio)
    // so CSS injection and module hot contexts work without opening failing WebSockets.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (!req.path.startsWith('/assets/')) {
        res.setHeader('Cache-Control', 'no-store');
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // ==================== ULTRA-LOW-LATENCY WEBSOCKET MATCH RELAY (/ws/match) ====================
  // Eliminates cross-region NAT/firewall failures & Firestore write-contention lag during 1v1 online matches!
  type LiveWs = WebSocket & { isAlive?: boolean };

  interface MatchWsRoom {
    host?: LiveWs;
    guest?: LiveWs;
    hostGraceTimer?: ReturnType<typeof setTimeout>;
    guestGraceTimer?: ReturnType<typeof setTimeout>;
    lastActivity: number;
  }

  const wsRooms = new Map<string, MatchWsRoom>();
  const wss = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false, // Zero compression latency for tiny 60Hz game packets
    maxPayload: 20_480,
  });

  const MATCH_ID_RE = /^[a-zA-Z0-9_-]{8,128}$/;

  const sendSafe = (ws: WebSocket | undefined, data: string, critical = false) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    // Server-side backpressure drop for non-critical frames; NEVER drop forfeit/disconnect control events!
    if (!critical && ws.bufferedAmount > 16_384) return;
    try {
      ws.send(data);
    } catch {
      // Ignore transient socket errors
    }
  };

  const notifyPeerLeft = (matchId: string, leavingRole: 'host' | 'guest', reason: 'leave' | 'disconnect') => {
    const activeRoom = wsRooms.get(matchId);
    if (!activeRoom) return;
    if (leavingRole === 'host' && activeRoom.hostGraceTimer) {
      clearTimeout(activeRoom.hostGraceTimer);
      activeRoom.hostGraceTimer = undefined;
    }
    if (leavingRole === 'guest' && activeRoom.guestGraceTimer) {
      clearTimeout(activeRoom.guestGraceTimer);
      activeRoom.guestGraceTimer = undefined;
    }
    const peer = leavingRole === 'host' ? activeRoom.guest : activeRoom.host;
    sendSafe(peer, JSON.stringify({ t: 'peer_left', role: leavingRole, reason }), true);
    if (!activeRoom.host && !activeRoom.guest) {
      wsRooms.delete(matchId);
    }
  };

  onOnlineLeaveBeacon = (matchId, role) => {
    if (!MATCH_ID_RE.test(matchId)) return;
    const room = wsRooms.get(matchId);
    if (!room) return;
    const leavingWs = role === 'host' ? room.host : room.guest;
    if (role === 'host') room.host = undefined;
    else room.guest = undefined;
    if (leavingWs) {
      try {
        leavingWs.close(4001, 'player_left');
      } catch {
        // Ignore
      }
    }
    notifyPeerLeft(matchId, role, 'leave');
  };

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
      if (url.pathname !== '/ws/match') {
        socket.destroy();
        return;
      }
      const matchId = url.searchParams.get('matchId') ?? '';
      const role = url.searchParams.get('role') ?? '';
      if (!MATCH_ID_RE.test(matchId) || (role !== 'host' && role !== 'guest')) {
        socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (rawWs) => {
        const ws = rawWs as LiveWs;
        ws.isAlive = true;

        let room = wsRooms.get(matchId);
        if (!room) {
          room = { lastActivity: Date.now() };
          wsRooms.set(matchId, room);
        }
        room.lastActivity = Date.now();

        // Cancel any pending disconnect grace timer if this player reconnected quickly
        if (role === 'host' && room.hostGraceTimer) {
          clearTimeout(room.hostGraceTimer);
          room.hostGraceTimer = undefined;
        }
        if (role === 'guest' && room.guestGraceTimer) {
          clearTimeout(room.guestGraceTimer);
          room.guestGraceTimer = undefined;
        }

        const prev = role === 'host' ? room.host : room.guest;
        if (prev && prev !== ws) {
          try {
            prev.close(1000, 'replaced');
          } catch {
            // Ignore
          }
        }
        if (role === 'host') room.host = ws;
        else room.guest = ws;

        const bothReady =
          room.host?.readyState === WebSocket.OPEN &&
          room.guest?.readyState === WebSocket.OPEN;
        sendSafe(ws, JSON.stringify({ t: 'ready', peer: bothReady }), true);
        const other = role === 'host' ? room.guest : room.host;
        if (other && other.readyState === WebSocket.OPEN) {
          sendSafe(other, JSON.stringify({ t: 'peer', ready: true }), true);
        }

        ws.on('pong', () => {
          ws.isAlive = true;
        });

        ws.on('message', (rawData) => {
          ws.isAlive = true;
          const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
          if (!text || text.length > 16_384) return;
          const activeRoom = wsRooms.get(matchId);
          if (!activeRoom) return;
          activeRoom.lastActivity = Date.now();

          // Fast-path RTT ping/pong right at relay edge OR forward peer packets directly
          if (text.length < 64 && text.startsWith('{"t":"ping"')) {
            sendSafe(ws, text.replace('"ping"', '"pong"'));
            return;
          }

          const isCritical = text.startsWith('{"f":1');
          const peer = role === 'host' ? activeRoom.guest : activeRoom.host;
          sendSafe(peer, text, isCritical);
        });

        let cleaned = false;
        const cleanup = (code?: number, reasonBuf?: Buffer) => {
          if (cleaned) return;
          cleaned = true;
          const reason = reasonBuf ? reasonBuf.toString('utf8') : '';
          const activeRoom = wsRooms.get(matchId);
          if (!activeRoom) return;

          const wasActiveSlot =
            (role === 'host' && activeRoom.host === ws) ||
            (role === 'guest' && activeRoom.guest === ws);
          if (!wasActiveSlot) return;

          if (role === 'host') activeRoom.host = undefined;
          else activeRoom.guest = undefined;

          // Normal match end or replaced connection -> no forfeit alert
          if (code === 1000 && (reason === 'match_end' || reason === 'replaced')) {
            if (!activeRoom.host && !activeRoom.guest) {
              wsRooms.delete(matchId);
            }
            return;
          }

          // Explicit surrender or tab close -> notify rival IMMEDIATELY!
          if (code === 4001 || reason === 'player_left') {
            notifyPeerLeft(matchId, role, 'leave');
            return;
          }

          // Abrupt connection drop -> allow brief 4.5s reconnect grace, then declare disconnect!
          const peer = role === 'host' ? activeRoom.guest : activeRoom.host;
          sendSafe(peer, JSON.stringify({ t: 'peer', ready: false }), true);

          const timer = setTimeout(() => {
            const r = wsRooms.get(matchId);
            if (!r) return;
            const stillGone = role === 'host' ? !r.host : !r.guest;
            if (stillGone) {
              notifyPeerLeft(matchId, role, 'disconnect');
            }
          }, 4500);
          timer.unref();

          if (role === 'host') activeRoom.hostGraceTimer = timer;
          else activeRoom.guestGraceTimer = timer;
        };

        ws.on('close', (code, reason) => cleanup(code, reason));
        ws.on('error', () => cleanup(1006));
      });
    } catch {
      socket.destroy();
    }
  });

  // Fast 4s TCP liveness ping/pong so hard network drops (airplane mode / Wi-Fi cut) are detected within seconds!
  setInterval(() => {
    for (const room of wsRooms.values()) {
      for (const sock of [room.host, room.guest]) {
        if (!sock || sock.readyState !== WebSocket.OPEN) continue;
        if (sock.isAlive === false) {
          try {
            sock.terminate();
          } catch {
            // Ignore
          }
          continue;
        }
        sock.isAlive = false;
        try {
          sock.ping();
        } catch {
          // Ignore
        }
      }
    }
  }, 4_000).unref();

  // Periodic cleanup of idle match rooms (>15 minutes)
  setInterval(() => {
    const cutoff = Date.now() - 15 * 60 * 1000;
    for (const [id, room] of wsRooms.entries()) {
      if (room.lastActivity < cutoff) {
        if (room.hostGraceTimer) clearTimeout(room.hostGraceTimer);
        if (room.guestGraceTimer) clearTimeout(room.guestGraceTimer);
        try {
          room.host?.close(1000, 'match_end');
          room.guest?.close(1000, 'match_end');
        } catch {
          // Ignore
        }
        wsRooms.delete(id);
      }
    }
  }, 60_000).unref();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AVENGERS HOCKEY server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
