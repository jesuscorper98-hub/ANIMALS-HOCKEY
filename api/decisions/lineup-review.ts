import { GoogleGenAI } from '@google/genai';

interface VercelReq {
  method?: string;
  body?: { players?: Array<Record<string, unknown>>; difficulty?: string };
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

const SYNERGY_CRITERIA = [
  'Desequilibrada: huecos críticos en defensa o ataque.',
  'Funcional: cubre el hielo pero con poca sinergia entre perfiles.',
  'Sólida: buena distribución de zonas y estadísticas balanceadas.',
  'Táctica de Élite: combinación ideal de posición, físico y definición.',
  'Obra Maestra Polar: formación perfecta y sinergia de campeonato.',
];

function deterministicFallback(
  players: Array<Record<string, unknown>>,
  difficulty: string,
) {
  const avgX = players.reduce((a, p) => a + Number(p.x ?? 0.5), 0) / players.length;
  const avgStat =
    players.reduce(
      (a, p) =>
        a +
        (Number(p.strength ?? 20) + Number(p.speed ?? 20) + Number(p.shooting ?? 20)) / 3,
      0,
    ) / players.length;
  const hasKeeperDeep = players.some((p) => Number(p.x ?? 0.5) <= 0.25);

  const reqMap: Record<string, number> = {
    comun: 20,
    poco_comun: 35,
    raro: 50,
    epico: 65,
    mitico: 78,
    legendario: 90,
  };
  const needed = reqMap[difficulty] ?? 30;
  const readyProb = Math.max(0.15, Math.min(0.96, 0.5 + (avgStat - needed) / 45));
  const tacticalStyle =
    avgX > 0.62
      ? 'blitz_ofensivo'
      : avgX < 0.35
        ? 'muralla_glacial'
        : 'equilibrado_clasico';
  const synergyScore = Math.min(4, Math.max(1.2, (hasKeeperDeep ? 2.4 : 1.4) + avgStat / 65));

  return {
    tacticalStyle,
    styleConfidence: 0.85,
    styleProbabilities: { [tacticalStyle]: 0.85 },
    goalProtected: hasKeeperDeep,
    goalProtectedProb: hasKeeperDeep ? 0.94 : 0.2,
    readyForDifficulty: readyProb >= 0.5,
    readyForDifficultyProb: readyProb,
    synergyScore,
    synergyMax: SYNERGY_CRITERIA.length - 1,
    synergyConfidence: 0.86,
    synergyLegend: SYNERGY_CRITERIA,
  };
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const players = req.body?.players;
  const difficulty = String(req.body?.difficulty ?? 'comun');
  if (!Array.isArray(players) || players.length !== 5) {
    res.status(400).json({ error: 'Se necesitan exactamente 5 jugadores en la alineación.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(200).json(deterministicFallback(players, difficulty));
    return;
  }

  try {
    const decisionsAi = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-2',
      input: [
        {
          type: 'text',
          text:
            'Avengers Hockey 5v5 half-rink tactical lineup:\n' +
            JSON.stringify({ difficulty, players }),
        },
      ],
      questions: {
        tactical_style: {
          type: 'choice',
          instructions: 'Classify the primary tactical identity of this 5-player hockey lineup.',
          criteria: {
            blitz_ofensivo: 'Most players pushed forward with high shooting and speed.',
            muralla_glacial: 'Deep defensive shape prioritizing strength and goal protection.',
            contraataque_veloz: 'Balanced shape relying on fast breakouts.',
            presion_fisica: 'High strength players dominating midfield.',
            equilibrado_clasico: 'Well-spaced goalie, defenders, and forwards.',
          },
        },
        goal_protected: {
          type: 'noul',
          instructions: 'Is there at least one player positioned deep near own goal (x <= 0.30)?',
          criteria: {
            true_description: 'At least one player guards the goal crease.',
            false_description: 'All 5 players pushed far up leaving the goal exposed.',
          },
        },
        ready_for_difficulty: {
          type: 'noul',
          instructions: 'Are the stats strong enough for target difficulty?',
          criteria: {
            true_description: 'Lineup matches or exceeds target difficulty.',
            false_description: 'Lineup is underpowered for target difficulty.',
          },
        },
        synergy_rating: {
          type: 'score',
          instructions: 'Score overall tactical balance and synergy.',
          criteria: SYNERGY_CRITERIA,
        },
      },
    });

    if (!result.answers) {
      res.status(200).json(deterministicFallback(players, difficulty));
      return;
    }

    const styleAns = result.answers.tactical_style;
    const goalAns = result.answers.goal_protected;
    const readyAns = result.answers.ready_for_difficulty;
    const synergyAns = result.answers.synergy_rating;

    res.status(200).json({
      tacticalStyle:
        styleAns?.type === 'choice' ? styleAns.choice : 'equilibrado_clasico',
      styleConfidence: styleAns?.type === 'choice' ? styleAns.confidence : 0,
      styleProbabilities: styleAns?.type === 'choice' ? styleAns.probabilities : {},
      goalProtected: goalAns?.type === 'noul' ? goalAns.noul >= 0.5 : false,
      goalProtectedProb: goalAns?.type === 'noul' ? goalAns.noul : 0,
      readyForDifficulty: readyAns?.type === 'noul' ? readyAns.noul >= 0.5 : false,
      readyForDifficultyProb: readyAns?.type === 'noul' ? readyAns.noul : 0,
      synergyScore: synergyAns?.type === 'score' ? synergyAns.score : 0,
      synergyMax: SYNERGY_CRITERIA.length - 1,
      synergyConfidence: synergyAns?.type === 'score' ? synergyAns.confidence : 0,
      synergyLegend: SYNERGY_CRITERIA,
    });
  } catch {
    res.status(200).json(deterministicFallback(players, difficulty));
  }
}
