import { GoogleGenAI } from '@google/genai';

interface VercelReq {
  method?: string;
  body?: Record<string, unknown>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

const SEVERITY_CRITERIA = [
  'Entrada limpia y reglamentaria: contacto hombro con hombro por el disco, el juego continúa.',
  'Juego brusco límite: advertencia verbal del árbitro sin sanción.',
  'Falta menor de hockey: tiro libre para el equipo rival y 5 segundos de castigo.',
  'Falta grave y excesiva: tiro libre peligroso y 10 segundos en el banco de penalización.',
];

function deterministicFallback(incident: Record<string, unknown>) {
  const hitFromBehind = Boolean(incident.hitFromBehind);
  const victimHadPuck = Boolean(incident.victimHadPuck);
  const hitNearBoards = Boolean(incident.hitNearBoards);
  const touchedPuckFirst = Boolean(incident.touchedPuckFirst);
  const speed = Number(incident.impactSpeedRatio ?? 0.5);

  let foulProb = 0.22;
  if (hitFromBehind) foulProb += 0.38;
  if (!victimHadPuck) foulProb += 0.34;
  if (hitNearBoards) foulProb += 0.24;
  if (speed > 0.72) foulProb += 0.14;
  if (touchedPuckFirst) foulProb -= 0.42;
  foulProb = Math.max(0.05, Math.min(0.96, foulProb));

  const isFoul = foulProb >= 0.55;
  const infractionType = !isFoul
    ? 'clean_check'
    : !victimHadPuck
      ? 'interference'
      : hitNearBoards
        ? 'boarding'
        : hitFromBehind
          ? 'tripping'
          : 'charging';

  const severityScore = !isFoul ? 0.3 : foulProb > 0.8 ? 2.7 : 1.9;

  return {
    isFoul,
    foulProbability: foulProb,
    foulConfidence: 0.86,
    infractionType,
    infractionProbabilities: { [infractionType]: 0.85 },
    severityScore,
    severityMax: SEVERITY_CRITERIA.length - 1,
    severityConfidence: 0.84,
    severityLegend: SEVERITY_CRITERIA,
  };
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const incident = req.body;
  if (!incident || typeof incident !== 'object') {
    res.status(400).json({ error: 'Datos de jugada inválidos.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(200).json(deterministicFallback(incident));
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
            'Ice hockey 5v5 slide-tackle / body-check incident telemetry:\n' +
            JSON.stringify(incident),
        },
      ],
      questions: {
        is_foul: {
          type: 'noul',
          instructions:
            'Based on ice hockey rules, was this tackle excessive or an illegal foul that must be whistled against the tackler?',
          criteria: {
            true_description:
              'Excessive force, hit from behind, hit on a player without the puck, boarding near walls, or tripping without touching the puck first.',
            false_description:
              'Clean shoulder-to-shoulder check on the puck carrier or touching the puck cleanly first at controlled speed.',
          },
        },
        infraction_type: {
          type: 'choice',
          instructions: 'Classify the exact hockey referee call for this contact incident.',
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
          instructions: 'Rate the disciplinary severity of this hockey check.',
          criteria: SEVERITY_CRITERIA,
        },
      },
    });

    if (!result.answers) {
      res.status(200).json(deterministicFallback(incident));
      return;
    }

    const isFoulAns = result.answers.is_foul;
    const infractionAns = result.answers.infraction_type;
    const severityAns = result.answers.severity;

    res.status(200).json({
      isFoul: isFoulAns?.type === 'noul' ? isFoulAns.noul >= 0.55 : false,
      foulProbability: isFoulAns?.type === 'noul' ? isFoulAns.noul : 0,
      foulConfidence: isFoulAns?.type === 'noul' ? isFoulAns.confidence : 0,
      infractionType:
        infractionAns?.type === 'choice' ? infractionAns.choice : 'clean_check',
      infractionProbabilities:
        infractionAns?.type === 'choice' ? infractionAns.probabilities : {},
      severityScore: severityAns?.type === 'score' ? severityAns.score : 0,
      severityMax: SEVERITY_CRITERIA.length - 1,
      severityConfidence: severityAns?.type === 'score' ? severityAns.confidence : 0,
      severityLegend: SEVERITY_CRITERIA,
    });
  } catch {
    res.status(200).json(deterministicFallback(incident));
  }
}
