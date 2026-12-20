import { GoogleGenAI } from '@google/genai';

interface VercelReq {
  method?: string;
  body?: Record<string, unknown>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
}

const GRADE_CRITERIA = [
  'Novato del Hielo (C)',
  'Patinador Competitivo (B)',
  'Figura de la Pista (A)',
  'Estrella Polar (S)',
  'Leyenda Inmortal del Hielo (S+)',
];

function deterministicFallback(stats: Record<string, unknown>) {
  const pg = Number(stats.playerGoals ?? 0);
  const ag = Number(stats.aiGoals ?? 0);
  const fouls = Number(stats.foulsCommitted ?? 0);
  const tackles = Number(stats.cleanTackles ?? 0);
  const diff = pg - ag;
  const gradeScore = Math.max(0.4, Math.min(4, 1.8 + diff * 0.65 + (fouls === 0 ? 0.35 : -0.2)));
  const playstyleAward =
    pg >= 4
      ? 'francotirador_polar'
      : ag <= 1 && tackles >= 2
        ? 'muro_invencible'
        : fouls === 0
          ? 'espiritu_deportivo'
          : 'maestro_tactico';
  const fairPlay = fouls <= 1;

  return {
    gradeScore,
    gradeMax: GRADE_CRITERIA.length - 1,
    gradeConfidence: 0.88,
    gradeLegend: GRADE_CRITERIA,
    playstyleAward,
    playstyleConfidence: 0.85,
    fairPlay,
    fairPlayProb: fairPlay ? 0.92 : 0.25,
  };
}

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const stats = req.body;
  if (!stats || typeof stats !== 'object') {
    res.status(400).json({ error: 'Estadísticas de partido inválidas.' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(200).json(deterministicFallback(stats));
    return;
  }

  try {
    const decisionsAi = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
    const result = await decisionsAi.decisions.create({
      model: 'gemini-decision-2',
      input: [
        {
          type: 'text',
          text: 'Avengers Hockey 5v5 finished match summary:\n' + JSON.stringify(stats),
        },
      ],
      questions: {
        match_grade: {
          type: 'score',
          instructions: 'Grade the player overall performance.',
          criteria: GRADE_CRITERIA,
        },
        playstyle_award: {
          type: 'choice',
          instructions: 'Select the best post-match playstyle distinction.',
          criteria: {
            francotirador_polar: 'High goals scored and lethal shooting accuracy.',
            muro_invencible: 'Conceded very few goals with strong clean tackles.',
            maestro_tactico: 'Dominated possession and timed unique abilities effectively.',
            guerrero_imparable: 'High physical intensity with frequent tackles.',
            espiritu_deportivo: 'Played cleanly with zero fouls.',
          },
        },
        fair_play: {
          type: 'noul',
          instructions: 'Did the player earn the Fair Play distinction?',
          criteria: {
            true_description: 'Zero or at most one foul with disciplined play.',
            false_description: 'Multiple fouls committed during the match.',
          },
        },
      },
    });

    if (!result.answers) {
      res.status(200).json(deterministicFallback(stats));
      return;
    }

    const gradeAns = result.answers.match_grade;
    const awardAns = result.answers.playstyle_award;
    const fairAns = result.answers.fair_play;

    res.status(200).json({
      gradeScore: gradeAns?.type === 'score' ? gradeAns.score : 0,
      gradeMax: GRADE_CRITERIA.length - 1,
      gradeConfidence: gradeAns?.type === 'score' ? gradeAns.confidence : 0,
      gradeLegend: GRADE_CRITERIA,
      playstyleAward:
        awardAns?.type === 'choice' ? awardAns.choice : 'espiritu_deportivo',
      playstyleConfidence: awardAns?.type === 'choice' ? awardAns.confidence : 0,
      fairPlay: fairAns?.type === 'noul' ? fairAns.noul >= 0.5 : false,
      fairPlayProb: fairAns?.type === 'noul' ? fairAns.noul : 0,
    });
  } catch {
    res.status(200).json(deterministicFallback(stats));
  }
}
